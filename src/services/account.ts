/**
 * Cliente das contas (nome de usuário + senha). A sessão fica num cookie
 * HttpOnly que o navegador envia sozinho — o JavaScript da página nunca vê o token.
 */
import type { RatingCategory } from '../shared/rating';
import { authProvider } from './auth';
import { ECONOMY_DISABLED } from './economy';

import { t } from '../i18n';
export interface PublicRating {
  rating: number;
  games: number;
  provisional: boolean;
}

export interface MeResponse {
  account: {
    username: string;
    public: boolean;
    createdAt: number;
    ratings: Partial<Record<RatingCategory, PublicRating>>;
    /** Formas de entrar: e-mail (Supabase) e/ou senha antiga. */
    methods: { email: boolean; password: boolean };
  } | null;
  playerId: string | null;
  storage: 'postgres' | 'arquivo';
  persistent: boolean;
  /** Entrou pelo Supabase, mas ainda falta escolher o nome de usuário. */
  needsUsername?: boolean;
}

export interface AccountGame {
  id: string;
  at: number;
  color: 'w' | 'b';
  opponent: string;
  opponentIsAccount: boolean;
  result: '1-0' | '0-1' | '1/2-1/2';
  reason: string;
  rated: boolean;
  category: RatingCategory | null;
  ratingBefore: number | null;
  ratingAfter: number | null;
  timeControlId: string;
  moves: string[];
}

export interface LeaderboardRow extends PublicRating {
  username: string;
}

export class AccountError extends Error {
  constructor(message: string, public code: string) {
    super(message);
  }
}

export const ACCOUNTS_AVAILABLE = !ECONOMY_DISABLED;

async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...authProvider.authHeaders() },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new AccountError(t('Não foi possível falar com o servidor.'), 'offline');
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* sem corpo */
  }
  if (!res.ok) {
    const err = data as { error?: string; code?: string } | null;
    throw new AccountError(err?.error ?? t('Erro {status}', { status: res.status }), err?.code ?? 'http');
  }
  return data as T;
}

export const accountApi = {
  me: () => call<MeResponse>('GET', '/auth/me'),
  signup: (username: string, password: string, isPublic: boolean) => call<MeResponse>('POST', '/auth/signup', { username, password, public: isPublic }),
  login: (username: string, password: string) => call<MeResponse>('POST', '/auth/login', { username, password }),
  supabase: (accessToken: string, username?: string, isPublic?: boolean) =>
    call<MeResponse>('POST', '/auth/supabase', { accessToken, username, public: isPublic }),
  logout: () => call<MeResponse>('POST', '/auth/logout'),
  settings: (patch: { public?: boolean }) => call<MeResponse>('POST', '/account/settings', patch),
  changePassword: (current: string, next: string) => call<{ ok: true }>('POST', '/account/password', { current, next }),
  games: () => call<AccountGame[]>('GET', '/account/games'),
  leaderboard: (cat: RatingCategory) => call<LeaderboardRow[]>('GET', `/leaderboard?cat=${cat}`),
};
