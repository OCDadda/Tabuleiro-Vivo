/**
 * Identidade do jogador.
 *
 * Ainda NÃO há autenticação configurada. Usamos um perfil local de
 * demonstração com um ID aleatório gerado no navegador. Nenhuma senha,
 * e-mail ou dado pessoal é coletado.
 *
 * Para conectar um provedor real (OAuth/OIDC, contas próprias etc.),
 * implemente `AuthProvider` e troque `authProvider` abaixo. O servidor deve
 * então validar um token de sessão em vez do cabeçalho X-Player-Id.
 */
import { load, save } from './storage';

export interface PlayerIdentity {
  playerId: string;
  displayName: string;
  /** true enquanto for o perfil local de demonstração. */
  isLocalDemo: boolean;
}

export interface AuthProvider {
  readonly configured: boolean;
  current(): PlayerIdentity;
  /** Cabeçalhos para autenticar chamadas ao backend. */
  authHeaders(): Record<string, string>;
  rename(name: string): PlayerIdentity;
  signIn?(): Promise<PlayerIdentity>;
  signOut?(): Promise<void>;
}

function randomId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }
}

class LocalDemoAuth implements AuthProvider {
  readonly configured = false;
  private identity: PlayerIdentity;

  constructor() {
    const stored = load<Partial<PlayerIdentity>>('identity', {});
    this.identity = {
      playerId: stored.playerId ?? randomId(),
      displayName: stored.displayName ?? 'Jogador visitante',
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
    this.identity = { ...this.identity, displayName: clean || 'Jogador visitante' };
    save('identity', this.identity);
    return this.identity;
  }
}

export const authProvider: AuthProvider = new LocalDemoAuth();
