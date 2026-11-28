/** Persistência simples em arquivo JSON (somente para desenvolvimento/demonstração). */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { LedgerEntry } from '../src/shared/api-types';

export interface DailyCounters {
  puzzles: number;
  aiWinsL2: number;
  finished: number;
  gameRewards: number;
  /** Recompensas de partidas online hoje (limite diário). */
  onlineRewards?: number;
  claimed: string[];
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
}

export interface Db {
  version: 1;
  players: Record<string, PlayerRecord>;
}

const here = dirname(fileURLToPath(import.meta.url));
// DATA_DIR permite apontar para um disco persistente no servidor de produção.
const FILE = join(process.env.DATA_DIR ?? join(here, 'data'), 'db.json');

export function loadDb(): Db {
  try {
    if (existsSync(FILE)) return JSON.parse(readFileSync(FILE, 'utf8')) as Db;
  } catch (err) {
    console.error('[economia] não foi possível ler o banco; começando vazio.', err);
  }
  return { version: 1, players: {} };
}

export function saveDb(db: Db) {
  mkdirSync(dirname(FILE), { recursive: true });
  const tmp = `${FILE}.tmp`;
  writeFileSync(tmp, JSON.stringify(db, null, 2));
  renameSync(tmp, FILE);
}
