/**
 * Teste de ponta a ponta das contas: sobe o servidor de verdade (porta e pasta
 * de dados temporárias) e usa HTTP + WebSocket como o navegador usaria.
 *
 * Com TEST_DATABASE_URL (um Postgres descartável), roda contra o Postgres:
 * o banco é zerado e recebe os dados no formato antigo (tabela kv), o que
 * também testa a migração para as tabelas novas.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer, type Server } from 'node:http';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import WebSocket from 'ws';
import pg from 'pg';
import type { RoomSnapshot, ServerMessage } from '../src/shared/online-protocol';

const PORT = 18000 + Math.floor(Math.random() * 2000);
const BASE = `http://127.0.0.1:${PORT}`;
let proc: ChildProcess;
let dataDir: string;
let fakeSupabase: Server;
const RICH_ID = 'jogador-rico-de-teste-0001';
const SUB_ID = 'jogador-assinante-teste-01';

/**
 * Supabase falso: responde GET /auth/v1/user como o real.
 * Token "ok-<id>" = e-mail confirmado; "pendente-<id>" = não confirmado; outro = inválido.
 */
function startFakeSupabase(): Promise<number> {
  fakeSupabase = createServer((req, res) => {
    const token = String(req.headers.authorization ?? '').replace('Bearer ', '');
    const ok = req.url === '/auth/v1/user' && req.headers.apikey === 'anon-teste';
    const m = /^(ok|pendente)-(.+)$/.exec(token);
    if (!ok || !m) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      return res.end('{"msg":"invalid JWT"}');
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ id: m[2], email_confirmed_at: m[1] === 'ok' ? new Date().toISOString() : null, app_metadata: { provider: 'email' } }));
  });
  return new Promise((resolve) => fakeSupabase.listen(0, '127.0.0.1', () => resolve((fakeSupabase.address() as { port: number }).port)));
}

const TEST_DB = process.env.TEST_DATABASE_URL ?? '';

/** Zera o Postgres de teste e grava os jogadores no formato antigo (tabela kv). */
async function seedPostgres(players: Record<string, unknown>) {
  const c = new pg.Client({ connectionString: TEST_DB });
  await c.connect();
  await c.query('drop table if exists kv, kv_legado, players, accounts, sessions, games, ledger, purchases, subscriptions, payment_events cascade');
  await c.query('create table kv (collection text not null, id text not null, data jsonb not null, primary key (collection, id))');
  for (const [id, data] of Object.entries(players)) {
    await c.query("insert into kv values ('players', $1, $2)", [id, JSON.stringify(data)]);
  }
  await c.end();
}

beforeAll(async () => {
  dataDir = mkdtempSync(join(tmpdir(), 'tv-teste-'));
  // Um jogador com saldo alto e um item do Pacote Vulcão, para testar a compra do pacote.
  const players = {
    [RICH_ID]: {
      id: RICH_ID,
      balance: 5000,
      seasonPoints: 0,
      owned: ['frame.magma'],
      ledger: [{ id: 'ledger-antigo-1', ts: Date.now() - 1000, amount: 5000, reason: 'Saldo de teste', ref: 'seed' }],
      solvedPuzzles: [],
      daily: {},
      createdAt: Date.now(),
    },
    [SUB_ID]: { id: SUB_ID, balance: 0, seasonPoints: 0, owned: [], ledger: [], solvedPuzzles: [], daily: {}, createdAt: Date.now(), subscriber: true },
  };
  if (TEST_DB) await seedPostgres(players);
  else writeFileSync(join(dataDir, 'db.json'), JSON.stringify({ version: 2, players, accounts: {}, sessions: {}, games: {} }));
  const supaPort = await startFakeSupabase();
  proc = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], {
    env: {
      ...process.env,
      ECONOMY_PORT: String(PORT),
      DATA_DIR: dataDir,
      DATABASE_URL: TEST_DB,
      SUPABASE_URL: `http://127.0.0.1:${supaPort}`,
      SUPABASE_ANON_KEY: 'anon-teste',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise<void>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('servidor não subiu')), 20_000);
    proc.stdout!.on('data', (d) => {
      if (String(d).includes('[servidor]')) {
        clearTimeout(t);
        resolve();
      }
    });
    proc.on('exit', (code) => reject(new Error(`servidor saiu: ${code}`)));
  });
}, 30_000);

afterAll(() => {
  proc?.kill();
  fakeSupabase?.close();
  try {
    rmSync(dataDir, { recursive: true, force: true });
  } catch {
    /* ignora */
  }
});

class Agent {
  cookie = '';
  constructor(public guestId: string) {}
  async req(method: string, path: string, body?: unknown, extra: Record<string, string> = {}) {
    const res = await fetch(BASE + path, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Player-Id': this.guestId, ...(this.cookie ? { Cookie: this.cookie } : {}), ...extra },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get('set-cookie');
    if (set) this.cookie = set.split(';')[0].endsWith('=') ? '' : set.split(';')[0];
    return { status: res.status, body: (await res.json()) as any };
  }
}

const unique = () => `t${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;

describe('limite diário de problemas', () => {
  const ids = ['p01-corredor', 'p02-dama-canto', 'p03-beijo', 'p04-coroacao', 'p05-garfo-peao', 'p06-garfo-cavalo'];

  it('sem assinatura: 5 problemas novos por dia; reabrir não conta; o 6º espera', async () => {
    const a = new Agent(`visitante-${unique()}`);
    const w0 = (await a.req('GET', '/api/wallet')).body;
    expect(w0.subscriber).toBe(false);
    expect(w0.puzzlesToday).toEqual({ used: 0, limit: 5, ids: [] });
    for (const id of ids.slice(0, 5)) expect((await a.req('POST', '/api/puzzles/open', { puzzleId: id })).body.allowed).toBe(true);
    const sexto = await a.req('POST', '/api/puzzles/open', { puzzleId: ids[5] });
    expect(sexto.body.allowed).toBe(false);
    expect(sexto.body.wallet.puzzlesToday.used).toBe(5);
    expect((await a.req('POST', '/api/puzzles/open', { puzzleId: ids[0] })).body.allowed).toBe(true);
    // Solução de um problema não aberto hoje é recusada.
    const semAbrir = await a.req('POST', '/api/rewards/puzzle', { puzzleId: ids[5], moves: ['a1a1'] });
    expect(semAbrir.status).toBe(422);
  });

  it('recompensa só para problema aberto hoje', async () => {
    const a = new Agent(`visitante-${unique()}`);
    const r1 = await a.req('POST', '/api/rewards/puzzle', { puzzleId: 'p01-corredor', moves: ['d1d8'] });
    expect(r1.status).toBe(403);
    expect(r1.body.code).toBe('daily_limit');
    await a.req('POST', '/api/puzzles/open', { puzzleId: 'p01-corredor' });
    const r2 = await a.req('POST', '/api/rewards/puzzle', { puzzleId: 'p01-corredor', moves: ['d1d8'] });
    expect(r2.status).toBe(200);
    expect(r2.body.granted).toBeGreaterThan(0);
  });

  it('assinante não tem limite', async () => {
    const a = new Agent(SUB_ID);
    for (const id of ids) expect((await a.req('POST', '/api/puzzles/open', { puzzleId: id })).body.allowed).toBe(true);
    const w = (await a.req('GET', '/api/wallet')).body;
    expect(w.subscriber).toBe(true);
    expect(w.puzzlesToday).toMatchObject({ used: 6, limit: null });
  });
});

describe('contas', () => {
  it('cadastro herda o saldo do visitante e o ID antigo deixa de dar acesso sem login', async () => {
    const a = new Agent(`visitante-${unique()}`);
    expect((await a.req('GET', '/api/wallet')).body.balance).toBe(150);
    await a.req('POST', '/api/purchase', { itemId: 'avatar.p-iara' });
    const name = unique();
    const signup = await a.req('POST', '/api/auth/signup', { username: name, password: 'senha-de-teste-123', public: true });
    expect(signup.status).toBe(200);
    expect(signup.body.account.username).toBe(name);
    expect(a.cookie).toContain('tv_sessao=');

    const w = await a.req('GET', '/api/wallet');
    expect(w.body.balance).toBe(100);
    expect(w.body.owned).toContain('avatar.p-iara');

    // Sem o cookie, o mesmo ID de visitante não acessa mais a carteira da conta.
    const semCookie = new Agent(a.guestId);
    expect((await semCookie.req('GET', '/api/wallet')).body.code).toBe('login_required');
  });

  it('login, senha errada, nome repetido e saída', async () => {
    const name = unique();
    const a = new Agent(`visitante-${unique()}`);
    await a.req('POST', '/api/auth/signup', { username: name, password: 'senha-de-teste-123' });
    const dup = await new Agent(`visitante-${unique()}`).req('POST', '/api/auth/signup', { username: name.toUpperCase(), password: 'outra-senha-123' });
    expect(dup.status).toBe(409);

    const b = new Agent(`visitante-${unique()}`);
    expect((await b.req('POST', '/api/auth/login', { username: name, password: 'errada-errada' })).body.code).toBe('bad_login');
    const ok = await b.req('POST', '/api/auth/login', { username: name, password: 'senha-de-teste-123' });
    expect(ok.body.account.username).toBe(name);
    expect((await b.req('GET', '/api/auth/me')).body.account.username).toBe(name);

    await b.req('POST', '/api/auth/logout');
    expect((await b.req('GET', '/api/auth/me')).body.account).toBeNull();
  });

  it('valida nome e senha e bloqueia pedidos de outra origem', async () => {
    const a = new Agent(`visitante-${unique()}`);
    expect((await a.req('POST', '/api/auth/signup', { username: 'a', password: 'senha-de-teste-123' })).body.code).toBe('bad_username');
    expect((await a.req('POST', '/api/auth/signup', { username: unique(), password: '123' })).body.code).toBe('weak_password');
    const evil = await a.req('POST', '/api/auth/login', { username: 'x', password: 'y' }, { Origin: 'https://site-malicioso.example' });
    expect(evil.status).toBe(403);
  });

  it('partida online entre duas contas vale rating, entra no histórico e no ranking', async () => {
    const ana = new Agent(`visitante-${unique()}`);
    const beto = new Agent(`visitante-${unique()}`);
    const nameA = unique();
    const nameB = unique();
    await ana.req('POST', '/api/auth/signup', { username: nameA, password: 'senha-de-teste-123', public: true });
    await beto.req('POST', '/api/auth/signup', { username: nameB, password: 'senha-de-teste-123', public: false });

    const connect = (agent: Agent) =>
      new Promise<{ ws: WebSocket; inbox: ServerMessage[] }>((resolve) => {
        const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`, { headers: { Cookie: agent.cookie, Origin: BASE } });
        const inbox: ServerMessage[] = [];
        ws.on('message', (d) => inbox.push(JSON.parse(String(d))));
        ws.on('open', () => {
          ws.send(JSON.stringify({ t: 'hello', playerId: agent.guestId, name: 'nome-ignorado', avatar: 'avatar.torre', frame: 'frame.simples' }));
          resolve({ ws, inbox });
        });
      });
    const waitRoom = async (c: { inbox: ServerMessage[] }, pred: (r: RoomSnapshot) => boolean) => {
      for (let i = 0; i < 200; i++) {
        const m = [...c.inbox].reverse().find((x) => x.t === 'room' && pred(x.room)) as Extract<ServerMessage, { t: 'room' }> | undefined;
        if (m) return m.room;
        await new Promise((r) => setTimeout(r, 20));
      }
      throw new Error('sala não chegou');
    };

    const A = await connect(ana);
    const B = await connect(beto);
    A.ws.send(JSON.stringify({ t: 'create', timeControlId: '5+0', color: 'w' }));
    const created = await waitRoom(A, (r) => r.status === 'waiting');
    B.ws.send(JSON.stringify({ t: 'join', code: created.code }));
    const start = await waitRoom(A, (r) => r.status === 'playing');
    expect(start.rated).toBe(true);
    // O nome vem da conta, não do que o navegador mandou.
    expect(start.players.w?.name).toBe(nameA);
    expect(start.players.b?.rating).toBe(1500);

    const moves = ['f2f3', 'e7e5', 'g2g4', 'd8h4'];
    for (let i = 0; i < moves.length; i++) {
      (i % 2 ? B : A).ws.send(JSON.stringify({ t: 'move', code: created.code, uci: moves[i], ply: i }));
      await waitRoom(A, (r) => r.moves.length === i + 1);
    }
    const endA = await waitRoom(A, (r) => r.status === 'over');
    const endB = await waitRoom(B, (r) => r.status === 'over');
    expect(endA.yourRatingChange!.after).toBeLessThan(1500);
    expect(endB.yourRatingChange!.after).toBeGreaterThan(1500);
    A.ws.close();
    B.ws.close();

    await new Promise((r) => setTimeout(r, 300));
    const hist = await beto.req('GET', '/api/account/games');
    expect(hist.body[0]).toMatchObject({ opponent: nameA, result: '0-1', rated: true, color: 'b' });
    const me = await beto.req('GET', '/api/auth/me');
    expect(me.body.account.ratings.rapida.rating).toBeGreaterThan(1500);

    // Ranking: só quem escolheu aparecer (Ana sim, Beto não).
    const board = await ana.req('GET', '/api/leaderboard?cat=rapida');
    const names = board.body.map((x: { username: string }) => x.username);
    expect(names).toContain(nameA);
    expect(names).not.toContain(nameB);
  });

  it('login por e-mail (Supabase): pede nome, cria a conta e entra de novo na mesma', async () => {
    const cfg = await new Agent(`visitante-${unique()}`).req('GET', '/api/config');
    expect(cfg.body.supabase.anonKey).toBe('anon-teste');

    const supaId = unique();
    const a = new Agent(`visitante-${unique()}`);
    const first = await a.req('POST', '/api/auth/supabase', { accessToken: `ok-${supaId}` });
    expect(first.body.needsUsername).toBe(true);
    expect(a.cookie).toBe('');

    const name = unique();
    const created = await a.req('POST', '/api/auth/supabase', { accessToken: `ok-${supaId}`, username: name, public: true });
    expect(created.body.account).toMatchObject({ username: name, methods: { email: true, password: false } });
    expect(a.cookie).toContain('tv_sessao=');

    // Outro navegador, mesmo usuário do Supabase: entra na mesma conta, sem pedir nome.
    const b = new Agent(`visitante-${unique()}`);
    const again = await b.req('POST', '/api/auth/supabase', { accessToken: `ok-${supaId}` });
    expect(again.body.account.username).toBe(name);

    // Conta só de e-mail não tem senha local: o login por nome não funciona.
    const legacy = await new Agent(`visitante-${unique()}`).req('POST', '/api/auth/login', { username: name, password: '' });
    expect(legacy.body.code).toBe('bad_login');
  });

  it('recusa token inválido e e-mail não confirmado', async () => {
    const a = new Agent(`visitante-${unique()}`);
    expect((await a.req('POST', '/api/auth/supabase', { accessToken: 'falso' })).body.code).toBe('bad_token');
    expect((await a.req('POST', '/api/auth/supabase', { accessToken: `pendente-${unique()}`, username: unique() })).body.code).toBe('email_unconfirmed');
  });

  it('conta antiga liga um e-mail e depois entra por ele', async () => {
    const name = unique();
    const a = new Agent(`visitante-${unique()}`);
    await a.req('POST', '/api/auth/signup', { username: name, password: 'senha-de-teste-123' });
    const supaId = unique();
    const linked = await a.req('POST', '/api/auth/supabase', { accessToken: `ok-${supaId}` });
    expect(linked.body.account).toMatchObject({ username: name, methods: { email: true, password: true } });

    const b = new Agent(`visitante-${unique()}`);
    expect((await b.req('POST', '/api/auth/supabase', { accessToken: `ok-${supaId}` })).body.account.username).toBe(name);
  });

  it('pacote: o servidor calcula o preço e recusa sem saldo', async () => {
    const a = new Agent(`visitante-${unique()}`);
    expect((await a.req('POST', '/api/purchase-bundle', { bundleId: 'bundle.nao-existe' })).status).toBe(404);
    const r = await a.req('POST', '/api/purchase-bundle', { bundleId: 'bundle.vulcao', price: 1 });
    expect(r.status).toBe(402);
    expect((await a.req('GET', '/api/wallet')).body.balance).toBe(150);
  });

  it('pacote: compra só os itens que faltam, com desconto, e não compra duas vezes', async () => {
    const { getBundle, bundleQuote } = await import('../src/shared/catalog');
    const bundle = getBundle('bundle.vulcao')!;
    const esperado = bundleQuote(bundle, ['frame.magma']);
    const rico = new Agent(RICH_ID);
    const r = await rico.req('POST', '/api/purchase-bundle', { bundleId: 'bundle.vulcao' });
    expect(r.status).toBe(200);
    expect(r.body.items).toHaveLength(bundle.items.length - 1);
    expect(r.body.wallet.balance).toBe(5000 - esperado.price);
    for (const id of bundle.items) expect(r.body.wallet.owned).toContain(id);
    expect(r.body.wallet.ledger[0].reason).toContain('Pacote Vulcão');
    const again = await rico.req('POST', '/api/purchase-bundle', { bundleId: 'bundle.vulcao' });
    expect(again.status).toBe(409);
  });
});
