/**
 * Contas de jogador: cadastro com nome de usuário + senha (sem e-mail, sem
 * dados pessoais), sessões por cookie HttpOnly e rating Glicko-2.
 *
 * Segurança:
 * - senha guardada só como hash scrypt com sal aleatório; comparação em tempo constante;
 * - token de sessão aleatório (32 bytes); no banco fica só o SHA-256 dele;
 * - cookie HttpOnly + SameSite=Lax (+ Secure em produção);
 * - limite de tentativas de login/cadastro por IP e por usuário.
 */
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { Account, Db, Rating } from './db';
import { DEFAULT_RATING, PROVISIONAL_RD, glicko2, type RatingCategory } from '../src/shared/rating';

const scryptAsync = promisify(scrypt) as (pw: string, salt: string, len: number, opts: object) => Promise<Buffer>;
const SCRYPT_OPTS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export const SESSION_COOKIE = 'tv_sessao';
export const SESSION_DAYS = 30;
const RESERVED = new Set(['admin', 'administrador', 'moderador', 'suporte', 'sistema', 'tabuleirovivo', 'ia', 'visitante']);

export class AuthError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export function validateUsername(raw: unknown): string {
  const u = String(raw ?? '').trim();
  if (!/^[A-Za-z0-9_.-]{3,20}$/.test(u)) throw new AuthError(400, 'bad_username', 'Use de 3 a 20 caracteres: letras, números, ponto, hífen ou sublinhado.');
  if (RESERVED.has(u.toLowerCase())) throw new AuthError(400, 'reserved', 'Esse nome é reservado. Escolha outro.');
  return u;
}

export function validatePassword(raw: unknown): string {
  const p = String(raw ?? '');
  if (p.length < 8) throw new AuthError(400, 'weak_password', 'A senha precisa ter pelo menos 8 caracteres.');
  if (p.length > 128) throw new AuthError(400, 'long_password', 'Senha longa demais.');
  return p;
}

export async function hashPassword(password: string, salt = randomBytes(16).toString('hex')) {
  const key = await scryptAsync(password, salt, 64, SCRYPT_OPTS);
  return { salt, hash: key.toString('hex') };
}

export async function verifyPassword(password: string, salt: string, hash: string): Promise<boolean> {
  const key = await scryptAsync(password, salt, 64, SCRYPT_OPTS);
  const expected = Buffer.from(hash, 'hex');
  return expected.length === key.length && timingSafeEqual(key, expected);
}

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export function findAccountByName(db: Db, username: string): Account | undefined {
  const lower = username.toLowerCase();
  return Object.values(db.accounts).find((a) => a.usernameLower === lower);
}

/** password = null para contas que entram pelo Supabase (sem senha guardada aqui). */
export async function createAccount(db: Db, username: string, password: string | null, playerId: string, isPublic: boolean): Promise<Account> {
  if (findAccountByName(db, username)) throw new AuthError(409, 'taken', 'Esse nome de usuário já está em uso.');
  // O registro de economia do visitante só pode ser herdado por uma conta.
  const alreadyLinked = Object.values(db.accounts).some((a) => a.playerId === playerId);
  const { salt, hash } = password === null ? { salt: '', hash: '' } : await hashPassword(password);
  const account: Account = {
    id: randomUUID(),
    username,
    usernameLower: username.toLowerCase(),
    passHash: hash,
    salt,
    playerId: alreadyLinked ? `conta-${randomUUID()}` : playerId,
    createdAt: Date.now(),
    public: isPublic,
    ratings: {},
  };
  db.accounts[account.id] = account;
  return account;
}

export function createSession(db: Db, accountId: string, now = Date.now()): string {
  const token = randomBytes(32).toString('base64url');
  db.sessions[sha256(token)] = { id: sha256(token), accountId, createdAt: now, expiresAt: now + SESSION_DAYS * 86_400_000 };
  return token;
}

export function deleteSession(db: Db, token: string) {
  delete db.sessions[sha256(token)];
}

export function accountFromToken(db: Db, token: string | undefined, now = Date.now()): Account | null {
  if (!token) return null;
  const s = db.sessions[sha256(token)];
  if (!s) return null;
  if (s.expiresAt < now) {
    delete db.sessions[s.id];
    return null;
  }
  return db.accounts[s.accountId] ?? null;
}

export function purgeExpiredSessions(db: Db, now = Date.now()) {
  for (const s of Object.values(db.sessions)) if (s.expiresAt < now) delete db.sessions[s.id];
}

export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (header ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function sessionCookie(token: string, secure: boolean): string {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure ? '; Secure' : ''}`;
}

export function clearSessionCookie(secure: boolean): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`;
}

/** Limite de tentativas por chave (IP ou usuário) numa janela de tempo. */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  constructor(private max: number, private windowMs: number) {}
  allow(key: string, now = Date.now()): boolean {
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (list.length >= this.max) {
      this.hits.set(key, list);
      return false;
    }
    list.push(now);
    this.hits.set(key, list);
    return true;
  }
}

export function ratingOf(a: Account, cat: RatingCategory): Rating {
  return a.ratings[cat] ?? { ...DEFAULT_RATING, games: 0, lastAt: 0 };
}

export function isProvisional(r: Rating): boolean {
  return r.rd > PROVISIONAL_RD;
}

/** Atualiza o rating dos dois após uma partida. `scoreWhite`: 1, 0,5 ou 0. */
export function applyRatedGame(white: Account, black: Account, cat: RatingCategory, scoreWhite: number, now = Date.now()) {
  const rw = ratingOf(white, cat);
  const rb = ratingOf(black, cat);
  const nw = glicko2(rw, [{ opp: rb, score: scoreWhite }]);
  const nb = glicko2(rb, [{ opp: rw, score: 1 - scoreWhite }]);
  white.ratings[cat] = { ...nw, games: rw.games + 1, lastAt: now };
  black.ratings[cat] = { ...nb, games: rb.games + 1, lastAt: now };
  return {
    w: { before: Math.round(rw.r), after: Math.round(nw.r) },
    b: { before: Math.round(rb.r), after: Math.round(nb.r) },
  };
}

export function publicRatings(a: Account) {
  const out: Partial<Record<RatingCategory, { rating: number; games: number; provisional: boolean }>> = {};
  for (const [cat, r] of Object.entries(a.ratings) as [RatingCategory, Rating][]) {
    out[cat] = { rating: Math.round(r.r), games: r.games, provisional: isProvisional(r) };
  }
  return out;
}

export function findAccountBySupabaseId(db: Db, supabaseId: string): Account | undefined {
  return Object.values(db.accounts).find((a) => a.supabaseId === supabaseId);
}
