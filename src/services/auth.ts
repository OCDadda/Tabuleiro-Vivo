/**
 * Identidade do jogador no navegador.
 *
 * - Visitante: ID aleatório gerado aqui e enviado no cabeçalho X-Player-Id.
 * - Conta: depois de entrar, o servidor identifica o jogador pelo cookie de
 *   sessão (HttpOnly) e ignora o cabeçalho. Ao sair, este navegador ganha um
 *   NOVO ID de visitante — o antigo passou a pertencer à conta.
 *
 * Nenhuma senha, e-mail ou dado pessoal fica guardado no navegador.
 */
import { load, save } from './storage';

import { t } from '../i18n';
export interface PlayerIdentity {
  playerId: string;
  displayName: string;
  /** true enquanto for visitante (sem conta). */
  isLocalDemo: boolean;
}

function randomId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }
}

class GuestIdentity {
  private identity: PlayerIdentity;

  constructor() {
    const stored = load<Partial<PlayerIdentity>>('identity', {});
    this.identity = {
      playerId: stored.playerId ?? randomId(),
      displayName: stored.displayName ?? t('Jogador visitante'),
      isLocalDemo: true,
    };
    save('identity', this.identity);
  }

  current() {
    return this.identity;
  }

  authHeaders() {
    return { 'X-Player-Id': this.identity.playerId };
  }

  rename(name: string) {
    const clean = name.trim().replace(/\s+/g, ' ').slice(0, 24);
    this.identity = { ...this.identity, displayName: clean || t('Jogador visitante') };
    save('identity', this.identity);
    return this.identity;
  }

  /** Novo perfil de visitante (usado ao sair da conta). */
  newGuest() {
    this.identity = { playerId: randomId(), displayName: t('Jogador visitante'), isLocalDemo: true };
    save('identity', this.identity);
    return this.identity;
  }
}

export const authProvider = new GuestIdentity();
