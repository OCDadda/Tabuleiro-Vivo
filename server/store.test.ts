/**
 * Armazenamento (server/db.ts): cache de jogadores, visitantes que só são
 * gravados quando algo muda, dados que sobrevivem a um reinício e limpeza de
 * visitantes abandonados. Roda no arquivo JSON e, com TEST_DATABASE_URL, no
 * Postgres também.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import { FileBackend, PgBackend, Store, type Account, type PlayerRecord } from './db';

const dirs: string[] = [];
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

const player = (id: string, extra: Partial<PlayerRecord> = {}): PlayerRecord => ({
  id,
  balance: 150,
  seasonPoints: 0,
  owned: [],
  ledger: [],
  solvedPuzzles: [],
  daily: {},
  createdAt: Date.now(),
  ...extra,
});

const TEST_DB = process.env.TEST_DATABASE_URL ?? '';

async function freshPostgres() {
  const c = new pg.Client({ connectionString: TEST_DB });
  await c.connect();
  await c.query('drop table if exists kv, kv_legado, players, accounts, sessions, games, ledger, purchases, subscriptions, payment_events cascade');
  await c.end();
}

const kinds: [string, () => Promise<() => Store>][] = [
  [
    'arquivo',
    async () => {
      const dir = mkdtempSync(join(tmpdir(), 'tv-store-'));
      dirs.push(dir);
      return () => new Store(new FileBackend(join(dir, 'db.json')), 3);
    },
  ],
];
if (TEST_DB) {
  kinds.push([
    'postgres',
    async () => {
      await freshPostgres();
      return () => new Store(new PgBackend(TEST_DB), 3);
    },
  ]);
}

describe.each(kinds)('armazenamento (%s)', (_kind, setup) => {
  it('visitante só vai para o banco quando algo muda; dados sobrevivem ao reinício', async () => {
    const make = await setup();
    const a = make();
    await a.init();
    const curioso = await a.ensurePlayer('curioso-0001', () => player('curioso-0001'));
    const jogador = await a.ensurePlayer('jogador-0001', () => player('jogador-0001'));
    expect(curioso.balance).toBe(150);
    jogador.balance += 25;
    a.addLedger(jogador.id, { id: 'l-1', ts: Date.now(), amount: 25, reason: 'Vitória' });
    a.touchPlayer(jogador);
    await a.close();

    const b = make();
    await b.init();
    expect(await b.player('curioso-0001')).toBeNull();
    expect((await b.player('jogador-0001'))?.balance).toBe(175);
    await b.close();
  });

  it('cache limitado: os menos usados saem, os que têm mudança pendente não', async () => {
    const make = await setup();
    const s = make();
    await s.init();
    const first = await s.ensurePlayer('p-1', () => player('p-1'));
    first.balance = 999;
    s.touchPlayer(first);
    for (const id of ['p-2', 'p-3', 'p-4', 'p-5']) await s.ensurePlayer(id, () => player(id));
    // p-1 tem mudança pendente: continua na memória mesmo sendo o mais antigo.
    expect(s.peekPlayer('p-1')).toBe(first);
    expect(s.stats().cachedPlayers).toBeLessThanOrEqual(4);
    await s.flushNow();
    for (const id of ['p-6', 'p-7', 'p-8']) await s.ensurePlayer(id, () => player(id));
    // Já gravado, pode sair do cache — e volta do banco igual.
    expect(s.peekPlayer('p-1')).toBeUndefined();
    expect((await s.player('p-1'))?.balance).toBe(999);
    await s.close();
  });

  it('dois pedidos ao mesmo tempo recebem o mesmo jogador', async () => {
    const make = await setup();
    const s = make();
    await s.init();
    const [x, y] = await Promise.all([s.ensurePlayer('dup-1', () => player('dup-1')), s.ensurePlayer('dup-1', () => player('dup-1'))]);
    expect(x).toBe(y);
    await s.close();
  });

  it('contas, sessões e partidas', async () => {
    const make = await setup();
    const s = make();
    await s.init();
    const acc: Account = { id: 'acc-1', username: 'Ana', usernameLower: 'ana', passHash: '', salt: '', playerId: 'pl-ana', createdAt: Date.now(), public: true, ratings: {} };
    s.saveAccount(acc);
    s.saveSession({ id: 'sess-1', accountId: 'acc-1', createdAt: Date.now(), expiresAt: Date.now() + 60_000 });
    s.saveSession({ id: 'sess-velha', accountId: 'acc-1', createdAt: 0, expiresAt: Date.now() - 1 });
    s.addGame({
      id: 'g-1',
      at: Date.now(),
      timeControlId: '5+0',
      category: 'rapida',
      rated: false,
      white: { accountId: 'acc-1', name: 'Ana' },
      black: { accountId: null, name: 'Visitante' },
      result: '1-0',
      reason: 'checkmate',
      moves: ['e4'],
    });
    acc.supabaseId = 'supa-1';
    s.saveAccount(acc);
    s.purgeExpiredSessions();
    await s.close();

    const r = make();
    await r.init();
    expect(r.accountByName('ANA')?.id).toBe('acc-1');
    expect(r.accountBySupabase('supa-1')?.id).toBe('acc-1');
    expect(r.accountByPlayer('pl-ana')?.id).toBe('acc-1');
    expect(r.session('sess-1')).toBeTruthy();
    expect(r.session('sess-velha')).toBeUndefined();
    expect((await r.accountGames('acc-1')).map((g) => g.id)).toEqual(['g-1']);
    await r.close();
  });

  it('compras, assinaturas e eventos do provedor', async () => {
    const make = await setup();
    const s = make();
    await s.init();
    const pay = s.payments;
    await pay.savePurchase({ id: 'cs_1', accountId: 'acc-1', playerId: 'pl-1', productId: 'quartzo.900', amount: 990, currency: 'brl', status: 'paid', createdAt: 1000, paymentIntent: 'pi_1', fulfilledAt: 1001, granted: { quartzo: 900 } });
    await pay.savePurchase({ id: 'cs_2', accountId: 'acc-1', playerId: 'pl-1', productId: 'quartzo.400', amount: 490, currency: 'brl', status: 'paid', createdAt: 2000 });
    await pay.savePurchase({ id: 'cs_1', accountId: 'acc-1', playerId: 'pl-1', productId: 'quartzo.900', amount: 990, currency: 'brl', status: 'refunded', createdAt: 1000, paymentIntent: 'pi_1' });
    await pay.saveSubscription({ id: 'sub_1', accountId: 'acc-1', productId: 'sub.mensal', status: 'active', currentPeriodEnd: 5000, cancelAtPeriodEnd: false, updatedAt: 1 });
    expect(await pay.eventSeen('evt_1')).toBe(false);
    await pay.markEvent('evt_1', 'invoice.paid');
    await pay.markEvent('evt_1', 'invoice.paid');
    await s.close();

    const r = make();
    await r.init();
    expect((await r.payments.purchasesOf('acc-1')).map((p) => p.id)).toEqual(['cs_2', 'cs_1']);
    expect((await r.payments.purchaseByPaymentIntent('pi_1'))?.status).toBe('refunded');
    expect((await r.payments.subscriptionsOf('acc-1'))[0]).toMatchObject({ id: 'sub_1', status: 'active' });
    expect(await r.payments.eventSeen('evt_1')).toBe(true);
    await r.close();
  });

  it('apaga visitantes abandonados, mas nunca quem tem conta', async () => {
    const make = await setup();
    const s = make();
    await s.init();
    const old = Date.now() - 200 * 86_400_000;
    for (const id of ['velho-visitante', 'velho-com-conta', 'recente']) {
      const p = await s.ensurePlayer(id, () => player(id));
      s.touchPlayer(p);
    }
    s.saveAccount({ id: 'acc-v', username: 'Velho', usernameLower: 'velho', passHash: '', salt: '', playerId: 'velho-com-conta', createdAt: old, public: false, ratings: {} });
    await s.flushNow();
    // Envelhece dois deles direto no armazenamento.
    for (const id of ['velho-visitante', 'velho-com-conta']) {
      const p = (await s.player(id))!;
      p.updatedAt = old;
      (s as unknown as { dirtyPlayers: Set<string> }).dirtyPlayers.add(id);
    }
    await s.flushNow();
    expect(await s.purgeGuests(90)).toBe(1);
    await s.close();

    const r = make();
    await r.init();
    expect(await r.player('velho-visitante')).toBeNull();
    expect(await r.player('velho-com-conta')).toBeTruthy();
    expect(await r.player('recente')).toBeTruthy();
    await r.close();
  });
});
