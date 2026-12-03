/**
 * Formulários do login por e-mail (Supabase): entrar, criar conta, esqueci a
 * senha, nova senha, escolher nome de usuário e ligar e-mail a conta antiga.
 */
import { useState, type FormEvent, type ReactNode } from 'react';
import { useStore } from '../../state/store';
import { AccountError } from '../../services/account';
import { supaAuth, useSupaAuth } from '../../services/supabaseAuth';
import { Toggle } from '../components/common';

import { t, tServer } from '../../i18n';
function errMsg(e: unknown) {
  return e instanceof AccountError ? tServer(e.message) : t('Algo deu errado. Tente de novo.');
}

/** Envio com estado de "aguarde" e mensagem de erro/sucesso. */
function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function run(fn: () => Promise<string | void>) {
    setBusy(true);
    setMsg(null);
    try {
      const ok = await fn();
      if (ok) setMsg({ ok: true, text: ok });
    } catch (e) {
      setMsg({ ok: false, text: errMsg(e) });
    } finally {
      setBusy(false);
    }
  }
  return { busy, msg, run, setMsg };
}

function Msg({ msg }: { msg: { ok: boolean; text: string } | null }) {
  if (!msg) return null;
  return (
    <p className={msg.ok ? 'ok-text' : 'error-text'} role={msg.ok ? 'status' : 'alert'}>
      {msg.text}
    </p>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

const USERNAME_PROPS = {
  autoComplete: 'nickname',
  minLength: 3,
  maxLength: 20,
  pattern: '[A-Za-z0-9_.\\-]{3,20}',
  required: true,
  title: '3 a 20 caracteres: letras, números, ponto, hífen ou sublinhado',
} as const;

export function SupaNotice() {
  const { notice } = useSupaAuth();
  if (!notice) return null;
  return (
    <div className={`notice ${notice.ok ? 'info' : 'warn'} row wrap`} role="status">
      <span>{notice.text}</span>
      <button type="button" className="btn small" onClick={() => supaAuth.clearNotice()}>
        {t('Ok')}
      </button>
    </div>
  );
}

export function EmailAuthForms({ onLegacy }: { onLegacy(): void }) {
  const { wallet } = useStore();
  const { google } = useSupaAuth();
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [username, setUsername] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const { busy, msg, run, setMsg } = useSubmit();

  function switchTo(m: typeof mode) {
    setMode(m);
    setMsg(null);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    run(async () => {
      if (mode === 'login') {
        await supaAuth.signIn(email.trim(), password);
        return;
      }
      if (mode === 'reset') {
        await supaAuth.sendReset(email.trim());
        return t('Se esse e-mail tiver conta, chega um link para criar uma senha nova. Abra o link neste mesmo navegador.');
      }
      if (password !== confirm) throw new AccountError(t('As senhas não são iguais.'), 'mismatch');
      const r = await supaAuth.signUp(email.trim(), password, username.trim(), isPublic);
      if (r === 'check_email') {
        setPassword('');
        setConfirm('');
        return t('Quase lá! Enviamos um link de confirmação para o seu e-mail. Abra o link neste mesmo navegador para terminar.');
      }
    });
  }

  return (
    <section className="panel-block account-forms">
      {mode !== 'reset' && (
        <div className="seg" role="tablist" aria-label={t('Entrar ou criar conta')}>
          <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} onClick={() => switchTo('login')}>
            {t('Entrar')}
          </button>
          <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'on' : ''} onClick={() => switchTo('signup')}>
            {t('Criar conta')}
          </button>
        </div>
      )}
      {mode === 'reset' && <h2>{t('Esqueci a senha')}</h2>}

      {google && mode !== 'reset' && (
        <>
          <button type="button" className="btn google-btn" disabled={busy} onClick={() => run(() => supaAuth.signInWithGoogle())}>
            <span aria-hidden="true" className="google-g">
              G
            </span>
            {mode === 'signup' ? t('Criar conta com Google') : t('Entrar com Google')}
          </button>
          <div className="or-line" aria-hidden="true">
            <span>{t('ou com e-mail')}</span>
          </div>
        </>
      )}

      <form className="stack" onSubmit={submit}>
        {mode === 'signup' && (
          <Field label={t('Nome de usuário (aparece no jogo)')}>
            <input value={username} onChange={(e) => setUsername(e.target.value)} {...USERNAME_PROPS} />
          </Field>
        )}
        <Field label="E-mail">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={254} required />
        </Field>
        {mode !== 'reset' && (
          <Field label={t('Senha')}>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              minLength={mode === 'signup' ? 8 : 1}
              maxLength={128}
              required
            />
          </Field>
        )}
        {mode === 'signup' && (
          <>
            <Field label={t('Repita a senha')}>
              <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" minLength={8} maxLength={128} required />
            </Field>
            <Toggle label={t('Aparecer no ranking público')} checked={isPublic} onChange={setIsPublic} hint={t('Mostra só o nome de usuário e o rating, nunca o e-mail.')} />
            <p className="muted small">
              {t('O e-mail serve só para entrar e recuperar a senha; ele fica no serviço de login (Supabase) e não aparece no jogo.')}
              {wallet && wallet.balance > 0 ? t(' O Quartzo e os itens deste navegador passam para a conta nova.') : ''}
            </p>
          </>
        )}
        <Msg msg={msg} />
        <button type="submit" className="btn primary" disabled={busy}>
          {busy ? t('Aguarde…') : mode === 'login' ? t('Entrar') : mode === 'signup' ? t('Criar conta') : t('Enviar link')}
        </button>
      </form>

      <div className="row wrap account-links">
        {mode === 'login' && (
          <button type="button" className="link" onClick={() => switchTo('reset')}>
            {t('Esqueci a senha')}
          </button>
        )}
        {mode === 'reset' && (
          <button type="button" className="link" onClick={() => switchTo('login')}>
            {t('Voltar para entrar')}
          </button>
        )}
        <button type="button" className="link" onClick={onLegacy}>
          {t('Tenho conta antiga (só nome de usuário)')}
        </button>
      </div>
    </section>
  );
}

/** Entrou por e-mail/Google pela primeira vez: falta o nome no jogo. */
export function ChooseUsername() {
  const [username, setUsername] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const { busy, msg, run } = useSubmit();
  return (
    <section className="panel-block account-forms">
      <h2>{t('Escolha seu nome de usuário')}</h2>
      <p className="muted small">{t('É o nome que aparece nas partidas e no ranking. Não dá para trocar depois.')}</p>
      <form className="stack" onSubmit={(e) => (e.preventDefault(), run(() => supaAuth.chooseUsername(username.trim(), isPublic)))}>
        <Field label={t('Nome de usuário')}>
          <input value={username} onChange={(e) => setUsername(e.target.value)} {...USERNAME_PROPS} />
        </Field>
        <Toggle label={t('Aparecer no ranking público')} checked={isPublic} onChange={setIsPublic} hint={t('Mostra só o nome de usuário e o rating.')} />
        <Msg msg={msg} />
        <button type="submit" className="btn primary" disabled={busy}>
          {busy ? t('Aguarde…') : t('Concluir')}
        </button>
      </form>
      <button type="button" className="link" onClick={() => supaAuth.signOut()}>
        {t('Cancelar')}
      </button>
    </section>
  );
}

/** Nova senha do login por e-mail (link de recuperação ou troca normal). */
export function EmailPasswordForm({ title, hint }: { title: string; hint?: string }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const { busy, msg, run } = useSubmit();
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          if (password !== confirm) throw new AccountError(t('As senhas não são iguais.'), 'mismatch');
          await supaAuth.updatePassword(password);
          setPassword('');
          setConfirm('');
          return t('Senha trocada.');
        });
      }}
    >
      <h3>{title}</h3>
      {hint && <p className="muted small">{hint}</p>}
      <Field label={t('Nova senha')}>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} maxLength={128} required />
      </Field>
      <Field label={t('Repita a nova senha')}>
        <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" minLength={8} maxLength={128} required />
      </Field>
      <Msg msg={msg} />
      <button type="submit" className="btn" disabled={busy}>
        {t('Salvar nova senha')}
      </button>
    </form>
  );
}

/** Conta antiga ganhando e-mail (para recuperar a senha no futuro). */
export function LinkEmailForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, msg, run } = useSubmit();
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const r = await supaAuth.linkEmail(email.trim(), password);
          setPassword('');
          return r === 'check_email' ? t('Enviamos um link de confirmação. Abra-o neste mesmo navegador, ainda logado, para terminar.') : t('E-mail ligado à conta.');
        });
      }}
    >
      <p className="muted small">{t('Com um e-mail você pode entrar por ele e recuperar a senha se esquecer. Seu nome de usuário e a senha atual continuam funcionando.')}</p>
      <Field label="E-mail">
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={254} required />
      </Field>
      <Field label={t('Senha para entrar pelo e-mail')}>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} maxLength={128} required />
      </Field>
      <Msg msg={msg} />
      <button type="submit" className="btn" disabled={busy}>
        {t('Ligar e-mail')}
      </button>
    </form>
  );
}
