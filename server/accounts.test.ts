/**
 * Teste de ponta a ponta das contas: sobe o servidor de verdade (porta e pasta
 * de dados temporárias) e usa HTTP + WebSocket como o navegador usaria.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import WebSocket from 'ws';
import type { RoomSnapshot, ServerMessage } from '../src/shared/online-protocol';

const PORT = 18000 + Math.floor(Math.random() * 2000);
const BASE = `http://127.0.0.1:${PORT}`;
let proc: ChildProcess;
let dataDir: string;

beforeAll(async () => {
  dataDir = mkdtempSync(join(tmpdir(), 'tv-teste-'));
  proc = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], {
    env: { ...process.env, ECONOMY_PORT: String(PORT), DATA_DIR: dataDir, DATABASE_URL: '' },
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
});
