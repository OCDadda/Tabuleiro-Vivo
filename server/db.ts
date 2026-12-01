/**
 * Persistência. Os dados ficam em memória e são salvos:
 * - em Postgres, se a variável DATABASE_URL existir (recomendado em produção —
 *   ex.: Neon ou Supabase gratuitos). Só os registros que mudaram são gravados.
 * - senão, num arquivo JSON local (desenvolvimento). Em hospedagens sem disco
 *   persistente (Render gratuito) o arquivo some a cada deploy.
 *
 * Tabela única: kv(collection, id, data jsonb).
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import type { LedgerEntry } from '../src/shared/api-types';
import type { RatingCategory } from '../src/shared/rating';

export interface DailyCounters {
  puzzles: number;
  aiWinsL2: number;
  finished: number;
  gameRewards: number;
  /** Recompensas de partidas online hoje (limite diário). */
  onlineRewards?: number;
  claimed: string[];
  /** Problemas abertos hoje (limite diário sem assinatura). */
  puzzleIds?: string[];
}

export interface PlayerRecord {
  id: string;
  balance: number;
  /** Louros — saldo separado; nunca convertido em Quartzo ou dinheiro. */
  seasonPoints: number;
  owned: string[];
  ledger: LedgerEntry[];
  solvedPuzzles: string[];
  daily: Record<string, DailyCounters>;
  createdAt: number;
  /** Assinatura ativa: problemas sem limite diário. */
  subscriber?: boolean;
}

export interface Rating {
  r: number;
  rd: number;
  vol: number;
  games: number;
  lastAt: number;
}

export interface Account {
  id: string;
  username: string;
  usernameLower: string;
  /** Hash scrypt da senha (nunca a senha). Vazio em contas só com e-mail (Supabase). */
  passHash: string;
  salt: string;
  /** Registro de economia (saldo, itens) ligado a esta conta. */
  playerId: string;
  /** ID do usuário no Supabase Auth, quando a conta tem e-mail ligado. */
  supabaseId?: string;
  createdAt: number;
  /** Aparece no ranking público? (opt-in) */
  public: boolean;
  ratings: Partial<Record<RatingCategory, Rating>>;
}

export interface Session {
  /** SHA-256 do token (o token em si só existe no cookie do jogador). */
  id: string;
  accountId: string;
  createdAt: number;
  expiresAt: number;
}

export interface GameSide {
  accountId: string | null;
  name: string;
  ratingBefore?: number;
  ratingAfter?: number;
}

export interface OnlineGameRecord {
  id: string;
  at: number;
  timeControlId: string;
  category: RatingCategory | null;
  rated: boolean;
  white: GameSide;
  black: GameSide;
  result: '1-0' | '0-1' | '1/2-1/2';
  reason: string;
  moves: string[];
}

export interface Db {
  version: 2;
  players: Record<string, PlayerRecord>;
  accounts: Record<string, Account>;
  sessions: Record<string, Session>;
  games: Record<string, OnlineGameRecord>;
}

type Collection = 'players' | 'accounts' | 'sessions' | 'games';
const COLLECTIONS: Collection[] = ['players', 'accounts', 'sessions', 'games'];

const here = dirname(fileURLToPath(import.meta.url));
// DATA_DIR permite apontar para um disco persistente no servidor de produção.
const FILE = join(process.env.DATA_DIR ?? join(here, 'data'), 'db.json');
const DATABASE_URL = process.env.DATABASE_URL;

export const STORAGE_KIND: 'postgres' | 'arquivo' = DATABASE_URL ? 'postgres' : 'arquivo';

export function emptyDb(): Db {
  return { version: 2, players: {}, accounts: {}, sessions: {}, games: {} };
}

function upgrade(raw: Partial<Db> & { version?: number }): Db {
  return { ...emptyDb(), ...raw, version: 2 } as Db;
}

let pool: pg.Pool | null = null;

/**
 * Alguns provedores (ex.: pooler do Supabase) usam um certificado próprio que o
 * Node não conhece. Em vez de desligar a verificação, aceitamos o certificado
 * do provedor em DATABASE_CA_CERT (conteúdo PEM) e a conexão segue verificada.
 */
function poolConfig(url: string): pg.PoolConfig {
  // Aceita o PEM com quebras reais ou escritas como \n (campo de uma linha só).
  const ca = process.env.DATABASE_CA_CERT?.replace(/\\n/g, '\n').trim();
  if (!ca) return { connectionString: url, max: 4 };
  const u = new URL(url);
  u.searchParams.delete('sslmode');
  return { connectionString: u.toString(), max: 4, ssl: { ca, rejectUnauthorized: true } };
}
/** Última versão gravada de cada registro (para gravar só o que mudou). */
const saved = new Map<string, string>();

export async function loadDb(): Promise<Db> {
  if (DATABASE_URL) {
    pool = new pg.Pool(poolConfig(DATABASE_URL));
    await pool.query('create table if not exists kv (collection text not null, id text not null, data jsonb not null, primary key (collection, id))');
    const db = emptyDb();
    const { rows } = await pool.query<{ collection: Collection; id: string; data: unknown }>('select collection, id, data from kv');
    for (const row of rows) {
      if (!COLLECTIONS.includes(row.collection)) continue;
      (db[row.collection] as Record<string, unknown>)[row.id] = row.data;
      saved.set(`${row.collection}/${row.id}`, JSON.stringify(row.data));
    }
    console.log(`[dados] Postgres: ${rows.length} registros carregados`);
    return db;
  }
  try {
    if (existsSync(FILE)) return upgrade(JSON.parse(readFileSync(FILE, 'utf8')));
  } catch (err) {
    console.error('[dados] não foi possível ler o arquivo; começando vazio.', err);
  }
  return emptyDb();
}

let timer: ReturnType<typeof setTimeout> | null = null;
let flushing: Promise<void> = Promise.resolve();

/** Agenda a gravação (agrupa várias mudanças em uma escrita). */
export function saveDb(db: Db) {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    flushing = flushing.then(() => flush(db)).catch((err) => console.error('[dados] erro ao salvar', err));
  }, 200);
}

/** Grava imediatamente (usado ao desligar). */
export async function flushNow(db: Db) {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  await flushing;
  await flush(db);
}

async function flush(db: Db) {
  if (!pool) {
    mkdirSync(dirname(FILE), { recursive: true });
    const tmp = `${FILE}.tmp`;
    writeFileSync(tmp, JSON.stringify(db));
    renameSync(tmp, FILE);
    return;
  }
  const seen = new Set<string>();
  const writes: Promise<unknown>[] = [];
  for (const c of COLLECTIONS) {
    for (const [id, data] of Object.entries(db[c])) {
      const key = `${c}/${id}`;
      seen.add(key);
      const json = JSON.stringify(data);
      if (saved.get(key) === json) continue;
      saved.set(key, json);
      writes.push(
        pool.query('insert into kv (collection, id, data) values ($1, $2, $3) on conflict (collection, id) do update set data = excluded.data', [c, id, json]),
      );
    }
  }
  // Registros apagados (ex.: sessões expiradas).
  for (const key of [...saved.keys()]) {
    if (seen.has(key)) continue;
    saved.delete(key);
    const slash = key.indexOf('/');
    writes.push(pool.query('delete from kv where collection = $1 and id = $2', [key.slice(0, slash), key.slice(slash + 1)]));
  }
  await Promise.all(writes);
}
