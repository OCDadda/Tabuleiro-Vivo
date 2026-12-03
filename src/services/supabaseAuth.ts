/**
 * Login por e-mail/Google usando o Supabase Auth.
 *
 * O Supabase confirma o e-mail e cuida de "esqueci a senha"; em seguida o
 * token dele é trocado no NOSSO servidor (/api/auth/supabase) por uma sessão
 * em cookie — conta, rating e Quartzo continuam no nosso servidor.
 *
 * A configuração (URL e chave pública "anon") vem de GET /api/config, então
 * basta definir as variáveis no Render. A biblioteca só é baixada se o login
 * por e-mail estiver configurado.
 */
import { useSyncExternalStore } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { accountApi, AccountError, ACCOUNTS_AVAILABLE, type MeResponse } from './account';
import { load, save } from './storage';

import { t } from '../i18n';
export interface SupaState {
  status: 'loading' | 'ready' | 'off';
  google: boolean;
  /** Entrou pelo Supabase mas ainda não escolheu o nome de usuário do jogo. */
  needsUsername: boolean;
  /** Abriu o link de "esqueci a senha": mostra o formulário de nova senha. */
  recovery: boolean;
  /** Recado para a tela da conta (ex.: erro vindo do link do e-mail). */
  notice: { ok: boolean; text: string } | null;
}

interface PendingSignup {
  username: string;
  public: boolean;
}

const PENDING_KEY = 'pendingSignup';

class SupabaseAuth {
  state: SupaState = { status: ACCOUNTS_AVAILABLE ? 'loading' : 'off', google: false, needsUsername: false, recovery: false, notice: null };
  private client: SupabaseClient | null = null;
  private listeners = new Set<() => void>();
  private onMe: ((me: MeResponse) => void) | null = null;
  private hasAccount = () => false;
  private exchanging = false;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getState = () => this.state;
  private set(patch: Partial<SupaState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  /** Chamado uma vez pelo StoreProvider. */
  async init(onMe: (me: MeResponse) => void, hasAccount: () => boolean) {
    this.onMe = onMe;
    this.hasAccount = hasAccount;
    if (this.client || !ACCOUNTS_AVAILABLE) return;
    type Config = { url: string; anonKey: string; google: boolean } | null;
    let cfg: Config = null;
    try {
      const res = await fetch('/api/config');
      cfg = ((await res.json()) as { supabase: Config }).supabase;
    } catch {
      cfg = null;
    }
    if (!cfg) return this.set({ status: 'off' });

    // Erro vindo do link do e-mail (ex.: link expirado).
    const params = new URLSearchParams(location.search);
    const linkError = params.get('error_description');
    const { createClient } = await import('@supabase/supabase-js');
    this.client = createClient(cfg.url, cfg.anonKey, {
      auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true },
    });
    this.client.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        this.set({ recovery: true });
        location.hash = '#conta';
      }
      if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session && !this.hasAccount()) {
        // Fora do callback: o Supabase pede para não esperar outras chamadas aqui dentro.
        setTimeout(() => this.exchange(session), 0);
      }
    });
    if (params.has('code') || linkError) {
      // Limpa ?code=... da barra de endereço e vai para a tela da conta.
      history.replaceState(null, '', `${location.pathname}#conta`);
      dispatchEvent(new HashChangeEvent('hashchange'));
    }
    this.set({
      status: 'ready',
      google: cfg.google,
      notice: linkError ? { ok: false, text: t('O link não funcionou: {linkError}. Peça outro.', { linkError: linkError }) } : this.state.notice,
    });
  }

  private requireClient() {
    if (!this.client) throw new AccountError(t('Login por e-mail indisponível agora.'), 'off');
    return this.client;
  }

  /** Troca a sessão do Supabase pela nossa (cria a conta se vier nome de usuário). */
  private async exchange(session: Session, pending?: PendingSignup) {
    if (this.exchanging) return;
    this.exchanging = true;
    try {
      const wanted = pending ?? load<PendingSignup | null>(PENDING_KEY, null) ?? undefined;
      const me = await accountApi.supabase(session.access_token, wanted?.username, wanted?.public);
      if (me.needsUsername) return this.set({ needsUsername: true });
      save(PENDING_KEY, null);
      this.set({ needsUsername: false });
      this.onMe?.(me);
    } catch (e) {
      if (e instanceof AccountError && e.code === 'taken') {
        // O nome guardado no cadastro foi ocupado nesse meio-tempo: pede outro.
        save(PENDING_KEY, null);
        this.set({ needsUsername: true, notice: { ok: false, text: e.message } });
      } else {
        this.set({ notice: { ok: false, text: e instanceof AccountError ? e.message : t('Não foi possível entrar.') } });
      }
    } finally {
      this.exchanging = false;
    }
  }

  private redirectTo() {
    return `${location.origin}/`;
  }

  async signUp(email: string, password: string, username: string, isPublic: boolean): Promise<'done' | 'check_email'> {
    const c = this.requireClient();
    // Guarda o nome escolhido para terminar o cadastro quando o e-mail for confirmado.
    save(PENDING_KEY, { username, public: isPublic });
    const { data, error } = await c.auth.signUp({ email, password, options: { emailRedirectTo: this.redirectTo() } });
    if (error) throw new AccountError(translate(error.message), 'supabase');
    if (data.session) {
      await this.exchange(data.session, { username, public: isPublic });
      return 'done';
    }
    return 'check_email';
  }

  /** Conta antiga (usuário + senha) ganhando um e-mail. */
  async linkEmail(email: string, password: string): Promise<'done' | 'check_email'> {
    const c = this.requireClient();
    save(PENDING_KEY, null);
    const { data, error } = await c.auth.signUp({ email, password, options: { emailRedirectTo: this.redirectTo() } });
    if (error) throw new AccountError(translate(error.message), 'supabase');
    if (data.session) {
      const me = await accountApi.supabase(data.session.access_token);
      this.onMe?.(me);
      return 'done';
    }
    return 'check_email';
  }

  async signIn(email: string, password: string) {
    const c = this.requireClient();
    const { data, error } = await c.auth.signInWithPassword({ email, password });
    if (error) throw new AccountError(translate(error.message), 'supabase');
    await this.exchange(data.session);
  }

  async signInWithGoogle() {
    const c = this.requireClient();
    const { error } = await c.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: this.redirectTo() } });
    if (error) throw new AccountError(translate(error.message), 'supabase');
  }

  async sendReset(email: string) {
    const c = this.requireClient();
    const { error } = await c.auth.resetPasswordForEmail(email, { redirectTo: this.redirectTo() });
    if (error) throw new AccountError(translate(error.message), 'supabase');
  }

  /** Nova senha (depois do link de recuperação ou logado por e-mail). */
  async updatePassword(password: string) {
    const c = this.requireClient();
    const { data } = await c.auth.getSession();
    if (!data.session) throw new AccountError(t('Para trocar a senha, use "Esqueci a senha" na tela de entrar.'), 'no_session');
    const { error } = await c.auth.updateUser({ password });
    if (error) throw new AccountError(translate(error.message), 'supabase');
    this.set({ recovery: false, notice: { ok: true, text: t('Senha trocada.') } });
  }

  async chooseUsername(username: string, isPublic: boolean) {
    const c = this.requireClient();
    const { data } = await c.auth.getSession();
    if (!data.session) throw new AccountError(t('Sua sessão expirou. Entre de novo.'), 'no_session');
    const me = await accountApi.supabase(data.session.access_token, username, isPublic);
    this.set({ needsUsername: false });
    this.onMe?.(me);
  }

  async signOut() {
    this.set({ needsUsername: false, recovery: false });
    save(PENDING_KEY, null);
    try {
      await this.client?.auth.signOut({ scope: 'local' });
    } catch {
      /* ignora */
    }
  }

  clearNotice() {
    this.set({ notice: null });
  }
}

/** Mensagens do Supabase (em inglês) para português. */
function translate(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes('invalid login credentials')) return t('E-mail ou senha incorretos.');
  if (m.includes('email not confirmed')) return t('Confirme o e-mail pelo link que enviamos antes de entrar.');
  if (m.includes('already registered')) return t('Esse e-mail já tem conta. Use "Entrar".');
  if (m.includes('password should be') || m.includes('weak')) return t('Senha fraca: use pelo menos 8 caracteres, misturando letras e números.');
  if (m.includes('rate limit') || m.includes('security purposes')) return t('Muitos pedidos seguidos. Espere um pouco e tente de novo.');
  if (m.includes('not authorized')) return t('O envio de e-mail deste servidor ainda está em modo de teste e só aceita endereços da equipe do projeto.');
  if (m.includes('invalid') && m.includes('email')) return t('E-mail inválido (endereços de exemplo ou temporários não são aceitos).');
  if (m.includes('same') && m.includes('password')) return t('A nova senha precisa ser diferente da atual.');
  if (m.includes('provider is not enabled')) return t('Esse tipo de login não está ligado no Supabase.');
  return msg;
}

export const supaAuth = new SupabaseAuth();

export function useSupaAuth() {
  return useSyncExternalStore(supaAuth.subscribe, supaAuth.getState);
}
