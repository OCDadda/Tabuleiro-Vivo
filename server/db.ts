/**
 * Persistência.
 *
 * Produção (DATABASE_URL definido): Postgres com uma tabela por tipo de dado
 * (players, accounts, sessions, games, ledger), com índices. Contas e sessões
 * são pequenas e ficam todas em memória; jogadores são lidos sob demanda e
 * ficam num cache limitado (os menos usados saem da memória). Só o que mudou
 * é gravado, em lotes, numa transação.
 *
 * Desenvolvimento e testes: um arquivo JSON local (DATA_DIR/db.json).
 *
 * Visitantes só viram registro no banco quando algo muda para eles (ganham ou
 * gastam Quartzo, abrem um problema...). Visitantes parados há muito tempo, sem
 * conta, são apagados.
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
  /** Última mudança gravada (para apagar visitantes abandonados). */
  updatedAt?: number;
  /** Assinatura paga válida até (ms). */
  subscriberUntil?: number;
  /** Passes de temporada comprados (ids das temporadas). */
  passes?: string[];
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
  /** Cliente no Stripe (criado na primeira compra). */
  stripeCustomerId?: string;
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

/** Uma compra com dinheiro real (pagamento único ou fatura de assinatura). */
export interface PurchaseRecord {
  /** ID no provedor: sessão de checkout (pagamento único) ou fatura (assinatura). */
  id: string;
  accountId: string;
  playerId: string;
  productId: string;
  amount: number;
  currency: string;
  status: 'paid' | 'refunded';
  createdAt: number;
  /** Quando o produto foi entregue (Quartzo creditado, itens liberados...). */
  fulfilledAt?: number;
  refundedAt?: number;
  /** Pagamento no provedor (para casar reembolsos). */
  paymentIntent?: string;
  /** O que foi entregue, para desfazer certinho num reembolso. */
  granted?: { quartzo?: number; items?: string[]; seasonId?: string; subscriberUntil?: number };
}

export interface SubscriptionRecord {
  /** ID da assinatura no provedor. */
  id: string;
  accountId: string;
  productId: string;
  /** active, trialing, past_due, canceled, unpaid, incomplete... (como o provedor manda). */
  status: string;
  currentPeriodEnd: number;
  cancelAtPeriodEnd: boolean;
  updatedAt: number;
}

/** Formato do arquivo JSON (desenvolvimento) e da tabela antiga `kv`. */
export interface Db {
  version: 2;
  players: Record<string, PlayerRecord>;
  accounts: Record<string, Account>;
  sessions: Record<string, Session>;
  games: Record<string, OnlineGameRecord>;
  purchases?: Record<string, PurchaseRecord>;
  subscriptions?: Record<string, SubscriptionRecord>;
  paymentEvents?: Record<string, { type: string; at: number }>;
}

export function emptyDb(): Db {
  return { version: 2, players: {}, accounts: {}, sessions: {}, games: {}, purchases: {}, subscriptions: {}, paymentEvents: {} };
}

/** Lote de mudanças gravado de uma vez. */
interface Batch {
  players: PlayerRecord[];
  accounts: Account[];
  sessions: Session[];
  deletedSessions: string[];
  ledger: { playerId: string; entry: LedgerEntry }[];
  games: OnlineGameRecord[];
}

interface Backend {
  readonly kind: 'postgres' | 'arquivo';
  init(): Promise<{ accounts: Account[]; sessions: Session[] }>;
  loadPlayer(id: string): Promise<PlayerRecord | null>;
  write(b: Batch): Promise<void>;
  accountGames(accountId: string, limit: number): Promise<OnlineGameRecord[]>;
  /**
   * Apaga visitantes (sem conta) sem mudanças desde `before` e o histórico de
   * Quartzo mais velho que `ledgerBefore`. Devolve quantos visitantes saíram.
   */
  purgeGuests(before: number, accountPlayerIds: Set<string>, ledgerBefore: number): Promise<number>;
  close(): Promise<void>;
  // Pagamentos: gravados na hora (não esperam o lote).
  savePurchase(p: PurchaseRecord): Promise<void>;
  purchase(id: string): Promise<PurchaseRecord | null>;
  purchaseByPaymentIntent(id: string): Promise<PurchaseRecord | null>;
  purchasesOf(accountId: string, limit: number): Promise<PurchaseRecord[]>;
  saveSubscription(s: SubscriptionRecord): Promise<void>;
  subscription(id: string): Promise<SubscriptionRecord | null>;
  subscriptionsOf(accountId: string): Promise<SubscriptionRecord[]>;
  /** Evento do provedor já processado? */
  eventSeen(id: string): Promise<boolean>;
  markEvent(id: string, type: string): Promise<void>;
}

// ---------------------------------------------------------------------------
// Arquivo JSON (desenvolvimento e testes)
// ---------------------------------------------------------------------------
export class FileBackend implements Backend {
  readonly kind = 'arquivo' as const;
  private db: Db = emptyDb();
  constructor(private file: string) {}

  async init() {
    try {
      if (existsSync(this.file)) this.db = { ...emptyDb(), ...JSON.parse(readFileSync(this.file, 'utf8')), version: 2 };
    } catch (err) {
      console.error('[dados] não foi possível ler o arquivo; começando vazio.', err);
    }
    return { accounts: Object.values(this.db.accounts), sessions: Object.values(this.db.sessions) };
  }
  async loadPlayer(id: string) {
    const p = this.db.players[id];
    return p ? structuredClone(p) : null;
  }
  async write(b: Batch) {
    for (const p of b.players) this.db.players[p.id] = structuredClone(p);
    for (const a of b.accounts) this.db.accounts[a.id] = structuredClone(a);
    for (const s of b.sessions) this.db.sessions[s.id] = { ...s };
    for (const id of b.deletedSessions) delete this.db.sessions[id];
    for (const g of b.games) this.db.games[g.id] = g;
    const games = Object.values(this.db.games);
    if (games.length > 5000) {
      games.sort((x, y) => x.at - y.at);
      for (const g of games.slice(0, games.length - 5000)) delete this.db.games[g.id];
    }
    mkdirSync(dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.db));
    renameSync(tmp, this.file);
  }
  async accountGames(accountId: string, limit: number) {
    return Object.values(this.db.games)
      .filter((g) => g.white.accountId === accountId || g.black.accountId === accountId)
      .sort((a, b) => b.at - a.at)
      .slice(0, limit);
  }
  async purgeGuests(before: number, accountPlayerIds: Set<string>) {
    // No arquivo o histórico completo nem existe (só os últimos no registro do jogador).
    let n = 0;
    for (const p of Object.values(this.db.players)) {
      if ((p.updatedAt ?? p.createdAt) < before && !accountPlayerIds.has(p.id)) {
        delete this.db.players[p.id];
        n++;
      }
    }
    if (n) await this.write({ players: [], accounts: [], sessions: [], deletedSessions: [], ledger: [], games: [] });
    return n;
  }
  async close() {}

  private save() {
    mkdirSync(dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.db));
    renameSync(tmp, this.file);
  }
  async savePurchase(p: PurchaseRecord) {
    (this.db.purchases ??= {})[p.id] = structuredClone(p);
    this.save();
  }
  async purchase(id: string) {
    const p = this.db.purchases?.[id];
    return p ? structuredClone(p) : null;
  }
  async purchaseByPaymentIntent(id: string) {
    const p = Object.values(this.db.purchases ?? {}).find((x) => x.paymentIntent === id);
    return p ? structuredClone(p) : null;
  }
  async purchasesOf(accountId: string, limit: number) {
    return Object.values(this.db.purchases ?? {})
      .filter((p) => p.accountId === accountId)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, limit)
      .map((p) => structuredClone(p));
  }
  async saveSubscription(s: SubscriptionRecord) {
    (this.db.subscriptions ??= {})[s.id] = { ...s };
    this.save();
  }
  async subscription(id: string) {
    const s = this.db.subscriptions?.[id];
    return s ? { ...s } : null;
  }
  async subscriptionsOf(accountId: string) {
    return Object.values(this.db.subscriptions ?? {})
      .filter((s) => s.accountId === accountId)
      .map((s) => ({ ...s }));
  }
  async eventSeen(id: string) {
    return !!this.db.paymentEvents?.[id];
  }
  async markEvent(id: string, type: string) {
    (this.db.paymentEvents ??= {})[id] = { type, at: Date.now() };
    this.save();
  }
}

// ---------------------------------------------------------------------------
// Postgres (produção)
// ---------------------------------------------------------------------------
const SCHEMA = `
create table if not exists players (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists players_updated_at on players (updated_at);

create table if not exists accounts (
  id text primary key,
  username_lower text not null unique,
  player_id text not null,
  supabase_id text unique,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists accounts_player_id on accounts (player_id);

create table if not exists sessions (
  id text primary key,
  account_id text not null,
  expires_at timestamptz not null,
  data jsonb not null
);
create index if not exists sessions_account on sessions (account_id);
create index if not exists sessions_expires on sessions (expires_at);

create table if not exists games (
  id text primary key,
  at timestamptz not null,
  white_account text,
  black_account text,
  data jsonb not null
);
create index if not exists games_white on games (white_account, at desc);
create index if not exists games_black on games (black_account, at desc);

-- Histórico completo de Quartzo (o registro do jogador guarda só os últimos).
create table if not exists ledger (
  id text primary key,
  player_id text not null,
  ts timestamptz not null,
  amount integer not null,
  reason text not null,
  ref text
);
create index if not exists ledger_player on ledger (player_id, ts desc);

-- Pagamentos com dinheiro real. Nunca são apagados pela limpeza automática.
create table if not exists purchases (
  id text primary key,
  account_id text not null,
  product_id text not null,
  status text not null,
  payment_intent text,
  created_at timestamptz not null,
  data jsonb not null
);
create index if not exists purchases_account on purchases (account_id, created_at desc);
create index if not exists purchases_payment_intent on purchases (payment_intent);

create table if not exists subscriptions (
  id text primary key,
  account_id text not null,
  status text not null,
  current_period_end timestamptz not null,
  data jsonb not null
);
create index if not exists subscriptions_account on subscriptions (account_id);

-- Eventos do provedor já processados (o provedor pode mandar o mesmo mais de uma vez).
create table if not exists payment_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);
`;

/**
 * Só o servidor acessa estas tabelas. No Supabase, a chave pública ("anon") vai
 * para o navegador e, por padrão, pode ler e alterar tabelas do schema public
 * pela API REST. Aqui o RLS fica ligado sem nenhuma política e as permissões
 * dos papéis públicos são retiradas. O servidor entra como dono das tabelas,
 * que não é afetado pelo RLS.
 */
const LOCKDOWN = `
do $$
declare t text;
begin
  foreach t in array array['players', 'accounts', 'sessions', 'games', 'ledger', 'purchases', 'subscriptions', 'payment_events', 'kv', 'kv_legado'] loop
    if to_regclass(t) is null then continue; end if;
    execute format('alter table %I enable row level security', t);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on %I from anon', t); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('revoke all on %I from authenticated', t); end if;
  end loop;
end $$;
`;

/** Copia os dados da tabela antiga `kv` (uma tabela só, JSON) para as novas, uma única vez. */
const MIGRATE_KV = `
insert into players (id, data, updated_at)
  select id, data, to_timestamp(coalesce((data->>'createdAt')::bigint, 0) / 1000.0) from kv where collection = 'players'
  on conflict (id) do nothing;
insert into accounts (id, username_lower, player_id, supabase_id, data)
  select id, data->>'usernameLower', data->>'playerId', nullif(data->>'supabaseId', ''), data from kv where collection = 'accounts'
  on conflict (id) do nothing;
insert into sessions (id, account_id, expires_at, data)
  select id, data->>'accountId', to_timestamp((data->>'expiresAt')::bigint / 1000.0), data from kv where collection = 'sessions'
  on conflict (id) do nothing;
insert into games (id, at, white_account, black_account, data)
  select id, to_timestamp((data->>'at')::bigint / 1000.0), data->'white'->>'accountId', data->'black'->>'accountId', data from kv where collection = 'games'
  on conflict (id) do nothing;
insert into ledger (id, player_id, ts, amount, reason, ref)
  select e->>'id', kv.id, to_timestamp((e->>'ts')::bigint / 1000.0), (e->>'amount')::integer, e->>'reason', e->>'ref'
  from kv, jsonb_array_elements(kv.data->'ledger') e where kv.collection = 'players'
  on conflict (id) do nothing;
alter table kv rename to kv_legado;
`;

/**
 * Alguns provedores (ex.: pooler do Supabase) usam um certificado próprio que o
 * Node não conhece. Em vez de desligar a verificação, aceitamos o certificado
 * do provedor em DATABASE_CA_CERT (conteúdo PEM) e a conexão segue verificada.
 */
function poolConfig(url: string): pg.PoolConfig {
  const max = Number(process.env.DATABASE_POOL_MAX) || 8;
  // Aceita o PEM com quebras reais ou escritas como \n (campo de uma linha só).
  const ca = process.env.DATABASE_CA_CERT?.replace(/\\n/g, '\n').trim();
  if (!ca) return { connectionString: url, max };
  const u = new URL(url);
  u.searchParams.delete('sslmode');
  return { connectionString: u.toString(), max, ssl: { ca, rejectUnauthorized: true } };
}

const ms = (t: number) => t / 1000;

export class PgBackend implements Backend {
  readonly kind = 'postgres' as const;
  private pool: pg.Pool;
  constructor(url: string) {
    this.pool = new pg.Pool(poolConfig(url));
    this.pool.on('error', (err) => console.error('[dados] conexão do Postgres caiu', err));
  }

  async init() {
    await this.pool.query(SCHEMA);
    const { rows } = await this.pool.query<{ legacy: boolean }>("select to_regclass('kv') is not null as legacy");
    if (rows[0].legacy) await this.tx(async (c) => {
      await c.query(MIGRATE_KV);
      console.log('[dados] tabela antiga kv copiada para as tabelas novas (backup em kv_legado)');
    });
    await this.pool.query(LOCKDOWN);
    const accounts = await this.pool.query<{ data: Account }>('select data from accounts');
    // Sessões vencidas nem entram na memória.
    const sessions = await this.pool.query<{ data: Session }>('select data from sessions where expires_at > now()');
    console.log(`[dados] Postgres: ${accounts.rowCount} contas, ${sessions.rowCount} sessões`);
    return { accounts: accounts.rows.map((r) => r.data), sessions: sessions.rows.map((r) => r.data) };
  }

  private async tx<T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
    const c = await this.pool.connect();
    try {
      await c.query('begin');
      const out = await fn(c);
      await c.query('commit');
      return out;
    } catch (err) {
      await c.query('rollback').catch(() => {});
      throw err;
    } finally {
      c.release();
    }
  }

  async loadPlayer(id: string) {
    const { rows } = await this.pool.query<{ data: PlayerRecord }>('select data from players where id = $1', [id]);
    return rows[0]?.data ?? null;
  }

  async write(b: Batch) {
    await this.tx(async (c) => {
      if (b.players.length) {
        await c.query(
          `insert into players (id, data, updated_at)
           select id, d::jsonb, to_timestamp(t) from unnest($1::text[], $2::text[], $3::float8[]) as x(id, d, t)
           on conflict (id) do update set data = excluded.data, updated_at = excluded.updated_at`,
          [b.players.map((p) => p.id), b.players.map((p) => JSON.stringify(p)), b.players.map((p) => ms(p.updatedAt ?? Date.now()))],
        );
      }
      if (b.accounts.length) {
        await c.query(
          `insert into accounts (id, username_lower, player_id, supabase_id, data, updated_at)
           select id, u, pid, nullif(sid, ''), d::jsonb, now() from unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[]) as x(id, u, pid, sid, d)
           on conflict (id) do update set username_lower = excluded.username_lower, player_id = excluded.player_id,
             supabase_id = excluded.supabase_id, data = excluded.data, updated_at = now()`,
          [
            b.accounts.map((a) => a.id),
            b.accounts.map((a) => a.usernameLower),
            b.accounts.map((a) => a.playerId),
            b.accounts.map((a) => a.supabaseId ?? ''),
            b.accounts.map((a) => JSON.stringify(a)),
          ],
        );
      }
      if (b.sessions.length) {
        await c.query(
          `insert into sessions (id, account_id, expires_at, data)
           select id, aid, to_timestamp(t), d::jsonb from unnest($1::text[], $2::text[], $3::float8[], $4::text[]) as x(id, aid, t, d)
           on conflict (id) do update set expires_at = excluded.expires_at, data = excluded.data`,
          [b.sessions.map((s) => s.id), b.sessions.map((s) => s.accountId), b.sessions.map((s) => ms(s.expiresAt)), b.sessions.map((s) => JSON.stringify(s))],
        );
      }
      if (b.deletedSessions.length) await c.query('delete from sessions where id = any($1::text[])', [b.deletedSessions]);
      if (b.ledger.length) {
        await c.query(
          `insert into ledger (id, player_id, ts, amount, reason, ref)
           select id, pid, to_timestamp(t), a, r, nullif(ref, '') from unnest($1::text[], $2::text[], $3::float8[], $4::int[], $5::text[], $6::text[]) as x(id, pid, t, a, r, ref)
           on conflict (id) do nothing`,
          [
            b.ledger.map((l) => l.entry.id),
            b.ledger.map((l) => l.playerId),
            b.ledger.map((l) => ms(l.entry.ts)),
            b.ledger.map((l) => l.entry.amount),
            b.ledger.map((l) => l.entry.reason),
            b.ledger.map((l) => l.entry.ref ?? ''),
          ],
        );
      }
      if (b.games.length) {
        await c.query(
          `insert into games (id, at, white_account, black_account, data)
           select id, to_timestamp(t), nullif(w, ''), nullif(bl, ''), d::jsonb from unnest($1::text[], $2::float8[], $3::text[], $4::text[], $5::text[]) as x(id, t, w, bl, d)
           on conflict (id) do nothing`,
          [
            b.games.map((g) => g.id),
            b.games.map((g) => ms(g.at)),
            b.games.map((g) => g.white.accountId ?? ''),
            b.games.map((g) => g.black.accountId ?? ''),
            b.games.map((g) => JSON.stringify(g)),
          ],
        );
      }
    });
  }

  async accountGames(accountId: string, limit: number) {
    const { rows } = await this.pool.query<{ data: OnlineGameRecord }>(
      `(select data, at from games where white_account = $1 order by at desc limit $2)
       union all
       (select data, at from games where black_account = $1 order by at desc limit $2)
       order by at desc limit $2`,
      [accountId, limit],
    );
    return rows.map((r) => r.data);
  }

  async purgeGuests(before: number, _ids: Set<string>, ledgerBefore: number) {
    return this.tx(async (c) => {
      const { rows } = await c.query<{ id: string }>(
        `delete from players p where p.updated_at < to_timestamp($1)
         and not exists (select 1 from accounts a where a.player_id = p.id)
         returning p.id`,
        [ms(before)],
      );
      if (rows.length) await c.query('delete from ledger where player_id = any($1::text[])', [rows.map((r) => r.id)]);
      // O histórico de Quartzo é só para consulta do jogador: guarda os últimos meses.
      await c.query('delete from ledger where ts < to_timestamp($1)', [ms(ledgerBefore)]);
      await c.query('delete from sessions where expires_at < now()');
      return rows.length;
    });
  }

  async close() {
    await this.pool.end();
  }

  async savePurchase(p: PurchaseRecord) {
    await this.pool.query(
      `insert into purchases (id, account_id, product_id, status, payment_intent, created_at, data)
       values ($1, $2, $3, $4, $5, to_timestamp($6), $7)
       on conflict (id) do update set status = excluded.status, payment_intent = excluded.payment_intent, data = excluded.data`,
      [p.id, p.accountId, p.productId, p.status, p.paymentIntent ?? null, ms(p.createdAt), JSON.stringify(p)],
    );
  }
  async purchase(id: string) {
    const { rows } = await this.pool.query<{ data: PurchaseRecord }>('select data from purchases where id = $1', [id]);
    return rows[0]?.data ?? null;
  }
  async purchaseByPaymentIntent(id: string) {
    const { rows } = await this.pool.query<{ data: PurchaseRecord }>('select data from purchases where payment_intent = $1 limit 1', [id]);
    return rows[0]?.data ?? null;
  }
  async purchasesOf(accountId: string, limit: number) {
    const { rows } = await this.pool.query<{ data: PurchaseRecord }>(
      'select data from purchases where account_id = $1 order by created_at desc limit $2',
      [accountId, limit],
    );
    return rows.map((r) => r.data);
  }
  async saveSubscription(s: SubscriptionRecord) {
    await this.pool.query(
      `insert into subscriptions (id, account_id, status, current_period_end, data)
       values ($1, $2, $3, to_timestamp($4), $5)
       on conflict (id) do update set status = excluded.status, current_period_end = excluded.current_period_end, data = excluded.data`,
      [s.id, s.accountId, s.status, ms(s.currentPeriodEnd), JSON.stringify(s)],
    );
  }
  async subscription(id: string) {
    const { rows } = await this.pool.query<{ data: SubscriptionRecord }>('select data from subscriptions where id = $1', [id]);
    return rows[0]?.data ?? null;
  }
  async subscriptionsOf(accountId: string) {
    const { rows } = await this.pool.query<{ data: SubscriptionRecord }>('select data from subscriptions where account_id = $1', [accountId]);
    return rows.map((r) => r.data);
  }
  async eventSeen(id: string) {
    const { rowCount } = await this.pool.query('select 1 from payment_events where id = $1', [id]);
    return !!rowCount;
  }
  async markEvent(id: string, type: string) {
    await this.pool.query('insert into payment_events (id, type) values ($1, $2) on conflict (id) do nothing', [id, type]);
  }
}

// ---------------------------------------------------------------------------
// Store: o que o servidor usa
// ---------------------------------------------------------------------------
const NO_BATCH = (): Batch => ({ players: [], accounts: [], sessions: [], deletedSessions: [], ledger: [], games: [] });

export class Store {
  /** Todas as contas, com índices para as buscas que o servidor faz. */
  private accounts = new Map<string, Account>();
  private byName = new Map<string, Account>();
  private bySupabase = new Map<string, Account>();
  private byPlayer = new Map<string, Account>();
  private sessions = new Map<string, Session>();
  /** Cache de jogadores na ordem de uso (o primeiro é o mais antigo). */
  private players = new Map<string, PlayerRecord>();
  private loading = new Map<string, Promise<PlayerRecord | null>>();

  private dirtyPlayers = new Set<string>();
  private dirtyAccounts = new Set<string>();
  private dirtySessions = new Set<string>();
  private deletedSessions = new Set<string>();
  /** Histórico ainda não gravado, por jogador (vai junto com o jogador). */
  private pendingLedger = new Map<string, LedgerEntry[]>();
  private pendingGames: OnlineGameRecord[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private flushing: Promise<void> = Promise.resolve();

  constructor(private backend: Backend, private playerCap = 20_000) {}

  get kind() {
    return this.backend.kind;
  }

  async init() {
    const { accounts, sessions } = await this.backend.init();
    for (const a of accounts) this.indexAccount(a);
    for (const s of sessions) this.sessions.set(s.id, s);
  }

  // ----- jogadores -----

  /** Jogador do cache ou do banco; null se não existe. */
  async player(id: string): Promise<PlayerRecord | null> {
    const hit = this.players.get(id);
    if (hit) {
      this.players.delete(id);
      this.players.set(id, hit);
      return hit;
    }
    let pending = this.loading.get(id);
    if (!pending) {
      pending = this.backend.loadPlayer(id).finally(() => this.loading.delete(id));
      this.loading.set(id, pending);
    }
    const loaded = await pending;
    // Outro pedido pode ter criado/carregado o mesmo jogador enquanto esperávamos.
    const now = this.players.get(id);
    if (now) return now;
    if (loaded) this.remember(loaded);
    return loaded;
  }

  /** Jogador existente ou um novo, criado por `make` (ainda não gravado). */
  async ensurePlayer(id: string, make: () => PlayerRecord): Promise<PlayerRecord> {
    const found = await this.player(id);
    if (found) return found;
    const again = this.players.get(id);
    if (again) return again;
    const p = make();
    this.remember(p);
    return p;
  }

  /** Só o que já está na memória (sem ir ao banco). */
  peekPlayer(id: string): PlayerRecord | undefined {
    return this.players.get(id);
  }

  /** O jogador mudou: grava no próximo lote. */
  touchPlayer(p: PlayerRecord) {
    p.updatedAt = Date.now();
    if (this.players.get(p.id) !== p) this.remember(p);
    this.dirtyPlayers.add(p.id);
    this.schedule();
  }

  addLedger(playerId: string, entry: LedgerEntry) {
    const list = this.pendingLedger.get(playerId);
    if (list) list.push(entry);
    else this.pendingLedger.set(playerId, [entry]);
  }

  private remember(p: PlayerRecord) {
    this.players.delete(p.id);
    this.players.set(p.id, p);
    if (this.players.size <= this.playerCap) return;
    for (const [id] of this.players) {
      if (this.players.size <= this.playerCap) break;
      if (this.dirtyPlayers.has(id) || id === p.id) continue;
      this.players.delete(id);
      this.pendingLedger.delete(id);
    }
  }

  // ----- contas -----

  private indexAccount(a: Account) {
    const old = this.accounts.get(a.id);
    if (old && old !== a) {
      this.byName.delete(old.usernameLower);
      if (old.supabaseId) this.bySupabase.delete(old.supabaseId);
      this.byPlayer.delete(old.playerId);
    }
    this.accounts.set(a.id, a);
    this.byName.set(a.usernameLower, a);
    if (a.supabaseId) this.bySupabase.set(a.supabaseId, a);
    this.byPlayer.set(a.playerId, a);
  }

  account(id: string): Account | undefined {
    return this.accounts.get(id);
  }
  accountByName(username: string): Account | undefined {
    return this.byName.get(username.toLowerCase());
  }
  accountBySupabase(id: string): Account | undefined {
    return this.bySupabase.get(id);
  }
  accountByPlayer(playerId: string): Account | undefined {
    return this.byPlayer.get(playerId);
  }
  allAccounts(): IterableIterator<Account> {
    return this.accounts.values();
  }

  /** Conta nova ou alterada (nome, e-mail ligado, rating, senha...). */
  saveAccount(a: Account) {
    this.indexAccount(a);
    this.dirtyAccounts.add(a.id);
    this.schedule();
  }

  // ----- sessões -----

  session(id: string): Session | undefined {
    return this.sessions.get(id);
  }
  saveSession(s: Session) {
    this.sessions.set(s.id, s);
    this.deletedSessions.delete(s.id);
    this.dirtySessions.add(s.id);
    this.schedule();
  }
  deleteSession(id: string) {
    if (!this.sessions.delete(id)) return;
    this.dirtySessions.delete(id);
    this.deletedSessions.add(id);
    this.schedule();
  }
  deleteSessionsOf(accountId: string, except?: string) {
    for (const s of [...this.sessions.values()]) if (s.accountId === accountId && s.id !== except) this.deleteSession(s.id);
  }
  purgeExpiredSessions(now = Date.now()) {
    for (const s of [...this.sessions.values()]) if (s.expiresAt < now) this.deleteSession(s.id);
  }

  // ----- partidas -----

  addGame(g: OnlineGameRecord) {
    this.pendingGames.push(g);
    this.schedule();
  }
  async accountGames(accountId: string, limit = 30): Promise<OnlineGameRecord[]> {
    await this.flushNow();
    return this.backend.accountGames(accountId, limit);
  }

  // ----- manutenção -----

  /** Apaga visitantes sem conta parados há `days` dias e o histórico de Quartzo com mais de `ledgerDays`. */
  async purgeGuests(days = 90, ledgerDays = 120): Promise<number> {
    await this.flushNow();
    const before = Date.now() - days * 86_400_000;
    const n = await this.backend.purgeGuests(before, new Set(this.byPlayer.keys()), Date.now() - ledgerDays * 86_400_000);
    for (const [id, p] of this.players) {
      if (!this.dirtyPlayers.has(id) && (p.updatedAt ?? p.createdAt) < before && !this.byPlayer.has(id)) this.players.delete(id);
    }
    return n;
  }

  /** Números para /api/health e para os logs. */
  stats() {
    return { accounts: this.accounts.size, sessions: this.sessions.size, cachedPlayers: this.players.size, pending: this.dirtyPlayers.size };
  }

  // ----- gravação -----

  private schedule() {
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.flushing = this.flushing.then(() => this.flush()).catch((err) => console.error('[dados] erro ao salvar', err));
    }, 200);
  }

  /** Grava tudo que está pendente e espera terminar. */
  async flushNow() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.flushing = this.flushing.then(() => this.flush());
    await this.flushing;
  }

  private async flush() {
    const b = NO_BATCH();
    for (const id of this.dirtyPlayers) {
      const p = this.players.get(id);
      if (p) b.players.push(structuredClone(p));
      for (const entry of this.pendingLedger.get(id) ?? []) b.ledger.push({ playerId: id, entry });
      this.pendingLedger.delete(id);
    }
    for (const id of this.dirtyAccounts) {
      const a = this.accounts.get(id);
      if (a) b.accounts.push(structuredClone(a));
    }
    for (const id of this.dirtySessions) {
      const s = this.sessions.get(id);
      if (s) b.sessions.push({ ...s });
    }
    b.deletedSessions = [...this.deletedSessions];
    b.games = this.pendingGames;
    if (!b.players.length && !b.accounts.length && !b.sessions.length && !b.deletedSessions.length && !b.ledger.length && !b.games.length) return;

    const marks = { players: [...this.dirtyPlayers], accounts: [...this.dirtyAccounts], sessions: [...this.dirtySessions] };
    this.dirtyPlayers.clear();
    this.dirtyAccounts.clear();
    this.dirtySessions.clear();
    this.deletedSessions.clear();
    this.pendingGames = [];
    try {
      await this.backend.write(b);
    } catch (err) {
      // Falhou: tudo volta para a fila e é tentado de novo no próximo lote.
      for (const id of marks.players) this.dirtyPlayers.add(id);
      for (const id of marks.accounts) this.dirtyAccounts.add(id);
      for (const id of marks.sessions) if (this.sessions.has(id)) this.dirtySessions.add(id);
      for (const id of b.deletedSessions) if (!this.sessions.has(id)) this.deletedSessions.add(id);
      for (const l of [...b.ledger].reverse()) this.pendingLedger.set(l.playerId, [l.entry, ...(this.pendingLedger.get(l.playerId) ?? [])]);
      this.pendingGames.unshift(...b.games);
      this.timer ??= setTimeout(() => {
        this.timer = null;
        this.flushing = this.flushing.then(() => this.flush()).catch((e) => console.error('[dados] erro ao salvar', e));
      }, 2000);
      throw err;
    }
  }

  async close() {
    await this.flushNow();
    await this.backend.close();
  }

  // ----- pagamentos (gravação imediata, direto no banco) -----

  get payments() {
    const b = this.backend;
    return {
      savePurchase: (p: PurchaseRecord) => b.savePurchase(p),
      purchase: (id: string) => b.purchase(id),
      purchaseByPaymentIntent: (id: string) => b.purchaseByPaymentIntent(id),
      purchasesOf: (accountId: string, limit = 50) => b.purchasesOf(accountId, limit),
      saveSubscription: (s: SubscriptionRecord) => b.saveSubscription(s),
      subscription: (id: string) => b.subscription(id),
      subscriptionsOf: (accountId: string) => b.subscriptionsOf(accountId),
      eventSeen: (id: string) => b.eventSeen(id),
      markEvent: (id: string, type: string) => b.markEvent(id, type),
    };
  }
}

const here = dirname(fileURLToPath(import.meta.url));

/** Abre o armazenamento: Postgres se DATABASE_URL existir, senão o arquivo JSON. */
export async function openStore(): Promise<Store> {
  const url = process.env.DATABASE_URL;
  // DATA_DIR permite apontar para um disco persistente no servidor.
  const file = join(process.env.DATA_DIR ?? join(here, 'data'), 'db.json');
  const store = new Store(url ? new PgBackend(url) : new FileBackend(file), Number(process.env.PLAYER_CACHE) || 20_000);
  await store.init();
  return store;
}
