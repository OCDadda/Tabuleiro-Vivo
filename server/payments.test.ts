/**
 * Pagamentos: checkout montado pelo servidor, webhook assinado, entrega única
 * (mesmo com avisos repetidos), Pix que confirma depois, assinatura com
 * renovação e cancelamento, passe da temporada e reembolso.
 *
 * Usa a biblioteca oficial do Stripe apontada para um Stripe falso local, e
 * avisos de webhook assinados de verdade.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import Stripe from 'stripe';
import { FileBackend, Store, type Account, type PlayerRecord } from './db';
import { createPayments, isSubscriber, hasActivePass, PaymentError, type Payments } from './payments';
import { getBundle } from '../src/shared/catalog';
import { CURRENT_SEASON } from '../src/shared/season';

const SECRET = 'whsec_teste';
let fake: Server;
let port = 0;
/** O que o Stripe falso recebeu. */
const calls: { method: string; path: string; body: URLSearchParams }[] = [];
/** Assinaturas que o Stripe falso devolve em GET /v1/subscriptions/:id. */
const subs = new Map<string, Record<string, unknown>>();
/** Faturas que o Stripe falso devolve em GET /v1/invoices/:id (na versão fixa da API). */
const invoices = new Map<string, Record<string, unknown>>();

beforeAll(async () => {
  fake = createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const path = (req.url ?? '').split('?')[0];
      calls.push({ method: req.method!, path, body: new URLSearchParams(raw) });
      const json = (status: number, body: unknown) => {
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(body));
      };
      if (path === '/v1/customers') return json(200, { id: `cus_${calls.length}`, object: 'customer' });
      if (path === '/v1/checkout/sessions') return json(200, { id: `cs_test_${calls.length}`, object: 'checkout.session', url: 'https://checkout.stripe.test/pagar' });
      if (path === '/v1/billing_portal/sessions') return json(200, { id: 'bps_1', object: 'billing_portal.session', url: 'https://billing.stripe.test/portal' });
      const m = /^\/v1\/subscriptions\/(.+)$/.exec(path);
      if (m && subs.has(m[1])) return json(200, subs.get(m[1]));
      const inv = /^\/v1\/invoices\/(.+)$/.exec(path);
      if (inv && invoices.has(inv[1])) return json(200, invoices.get(inv[1]));
      json(404, { error: { type: 'invalid_request_error', message: 'não existe' } });
    });
  });
  await new Promise<void>((r) => fake.listen(0, '127.0.0.1', r));
  port = (fake.address() as { port: number }).port;
});
afterAll(() => fake.close());

const dirs: string[] = [];
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

let store: Store;
let payments: Payments;
let stripe: Stripe;
let account: Account;

function newPlayer(id: string): PlayerRecord {
  return { id, balance: 100, seasonPoints: 0, owned: [], ledger: [], solvedPuzzles: [], daily: {}, createdAt: Date.now() };
}

beforeEach(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tv-pay-'));
  dirs.push(dir);
  store = new Store(new FileBackend(join(dir, 'db.json')));
  await store.init();
  calls.length = 0;
  stripe = new Stripe('sk_test_falso', { apiVersion: '2025-02-24.acacia', host: '127.0.0.1', port, protocol: 'http', maxNetworkRetries: 0 });
  const getPlayer = (id: string) => store.ensurePlayer(id, () => newPlayer(id));
  const credit = (p: PlayerRecord, amount: number, reason: string, ref?: string) => {
    p.balance += amount;
    const entry = { id: randomUUID(), ts: Date.now(), amount, reason, ref };
    p.ledger.unshift(entry);
    store.addLedger(p.id, entry);
  };
  payments = createPayments({ store, getPlayer, credit, stripe, webhookSecret: SECRET, siteUrl: 'https://tabuleiro.test' });
  account = { id: 'acc-1', username: 'Ana', usernameLower: 'ana', passHash: '', salt: '', playerId: 'pl-ana', createdAt: Date.now(), public: false, ratings: {} };
  store.saveAccount(account);
});

/** Monta e assina um aviso como o Stripe faria. */
function signed(type: string, object: Record<string, unknown>, id = `evt_${randomUUID()}`) {
  const payload = JSON.stringify({ id, object: 'event', type, data: { object }, api_version: '2025-02-24.acacia', created: Math.floor(Date.now() / 1000) });
  return { raw: Buffer.from(payload), sig: stripe.webhooks.generateTestHeaderString({ payload, secret: SECRET }) };
}
async function send(type: string, object: Record<string, unknown>, id?: string) {
  if (type === 'invoice.paid' && object.subscription) invoices.set(String(object.id), object);
  const { raw, sig } = signed(type, object, id);
  return payments.webhook(raw, sig);
}
const player = () => store.ensurePlayer('pl-ana', () => newPlayer('pl-ana'));

function paidSession(productId: string, extra: Record<string, unknown> = {}) {
  return {
    id: `cs_${randomUUID()}`,
    object: 'checkout.session',
    mode: 'payment',
    payment_status: 'paid',
    amount_total: 990,
    currency: 'brl',
    payment_intent: `pi_${randomUUID()}`,
    metadata: { accountId: 'acc-1', productId },
    ...extra,
  };
}

describe('checkout', () => {
  it('desligado sem chaves', async () => {
    const off = createPayments({ store, getPlayer: async (id) => newPlayer(id), credit: () => {} });
    expect(off.enabled).toBe(false);
    await expect(off.checkout(account, 'quartzo.900', 'brl')).rejects.toMatchObject({ status: 503 });
  });

  it('preço vem do catálogo; cliente do Stripe é criado uma vez só', async () => {
    const r = await payments.checkout(account, 'quartzo.900', 'brl');
    expect(r.url).toBe('https://checkout.stripe.test/pagar');
    await payments.checkout(account, 'sub.mensal', 'usd');
    expect(calls.filter((c) => c.path === '/v1/customers')).toHaveLength(1);
    const [one, sub] = calls.filter((c) => c.path === '/v1/checkout/sessions').map((c) => c.body);
    expect(one.get('mode')).toBe('payment');
    expect(one.get('line_items[0][price_data][unit_amount]')).toBe('990');
    expect(one.get('line_items[0][price_data][currency]')).toBe('brl');
    expect(one.get('metadata[productId]')).toBe('quartzo.900');
    expect(one.get('success_url')).toBe('https://tabuleiro.test/#compra--sucesso');
    expect(sub.get('mode')).toBe('subscription');
    expect(sub.get('line_items[0][price_data][unit_amount]')).toBe('299');
    expect(sub.get('line_items[0][price_data][recurring][interval]')).toBe('month');
    expect(sub.get('subscription_data[metadata][accountId]')).toBe('acc-1');
  });

  it('produto inexistente e pacote que já tem tudo são recusados', async () => {
    await expect(payments.checkout(account, 'quartzo.999999', 'brl')).rejects.toBeInstanceOf(PaymentError);
    const p = await player();
    p.owned.push(...getBundle('bundle.vulcao')!.items);
    await expect(payments.checkout(account, 'pack.vulcao', 'brl')).rejects.toMatchObject({ code: 'already_owned' });
  });
});

describe('webhook', () => {
  it('recusa assinatura inválida', async () => {
    const { raw } = signed('checkout.session.completed', paidSession('quartzo.900'));
    await expect(payments.webhook(raw, 't=1,v1=falsa')).rejects.toMatchObject({ status: 400 });
    // Corpo alterado depois de assinado também não passa.
    const { sig } = signed('checkout.session.completed', paidSession('quartzo.900'));
    await expect(payments.webhook(Buffer.from('{"adulterado":true}'), sig)).rejects.toMatchObject({ status: 400 });
    expect((await player()).balance).toBe(100);
  });

  it('pacote de Quartzo: entregue uma vez, mesmo com aviso repetido ou outro aviso da mesma compra', async () => {
    const s = paidSession('quartzo.900');
    await send('checkout.session.completed', s, 'evt_a');
    expect((await player()).balance).toBe(1000);
    expect(await send('checkout.session.completed', s, 'evt_a')).toMatchObject({ duplicate: true });
    await send('checkout.session.async_payment_succeeded', s, 'evt_b');
    // Dois avisos chegando ao mesmo tempo também não entregam duas vezes.
    await Promise.all([send('checkout.session.completed', s, 'evt_c'), send('checkout.session.completed', s, 'evt_d')]);
    expect((await player()).balance).toBe(1000);
    const bill = await payments.billing(account);
    expect(bill.purchases).toHaveLength(1);
    expect(bill.purchases[0]).toMatchObject({ productId: 'quartzo.900', status: 'paid' });
  });

  it('Pix: nada até o pagamento confirmar', async () => {
    const s = paidSession('quartzo.400', { payment_status: 'unpaid' });
    await send('checkout.session.completed', s);
    expect((await player()).balance).toBe(100);
    await send('checkout.session.async_payment_succeeded', { ...s, payment_status: 'paid' });
    expect((await player()).balance).toBe(500);
  });

  it('pacote de skins entrega só o que falta; reembolso total tira de volta', async () => {
    const items = getBundle('bundle.inverno')!.items;
    (await player()).owned.push(items[0]);
    const s = paidSession('pack.inverno');
    await send('checkout.session.completed', s);
    expect(new Set((await player()).owned)).toEqual(new Set(items));
    await send('charge.refunded', { id: 'ch_1', object: 'charge', refunded: true, payment_intent: s.payment_intent });
    // O item que ela já tinha antes continua; os comprados saem.
    expect((await player()).owned).toEqual([items[0]]);
    expect((await payments.billing(account)).purchases[0].status).toBe('refunded');
  });

  it('reembolso de Quartzo já gasto: tira o que sobrou, sem saldo negativo', async () => {
    const s = paidSession('quartzo.400');
    await send('checkout.session.completed', s);
    (await player()).balance = 150; // gastou quase tudo
    await send('charge.refunded', { id: 'ch_2', object: 'charge', refunded: true, payment_intent: s.payment_intent });
    expect((await player()).balance).toBe(0);
  });

  it('passe da temporada: moldura exclusiva e bônus valendo', async () => {
    await send('checkout.session.completed', paidSession(`pass.${CURRENT_SEASON.id}`));
    const p = await player();
    expect(p.owned).toContain(CURRENT_SEASON.frameId);
    expect(p.passes).toEqual([CURRENT_SEASON.id]);
    expect(hasActivePass(p, CURRENT_SEASON.startsAt + 1000)).toBe(true);
    expect(hasActivePass(p, CURRENT_SEASON.endsAt + 1000)).toBe(false);
  });

  it('assinatura: fatura paga libera e dá bônus; renovação soma; cancelamento encerra', async () => {
    const periodEnd = Math.floor(Date.now() / 1000) + 30 * 86400;
    const sub = {
      id: 'sub_1',
      object: 'subscription',
      status: 'active',
      current_period_end: periodEnd,
      cancel_at_period_end: false,
      ended_at: null,
      metadata: { accountId: 'acc-1', productId: 'sub.mensal' },
    };
    subs.set('sub_1', sub);
    await send('invoice.paid', { id: 'in_1', object: 'invoice', subscription: 'sub_1', amount_paid: 990, currency: 'brl', payment_intent: 'pi_in_1' });
    let p = await player();
    expect(isSubscriber(p)).toBe(true);
    expect(p.balance).toBe(400);
    expect((await payments.billing(account)).subscription).toMatchObject({ status: 'active', productId: 'sub.mensal' });

    // Renovação: outra fatura, mais um mês e mais bônus.
    subs.set('sub_1', { ...sub, current_period_end: periodEnd + 30 * 86400 });
    await send('invoice.paid', { id: 'in_2', object: 'invoice', subscription: 'sub_1', amount_paid: 990, currency: 'brl', payment_intent: 'pi_in_2' });
    p = await player();
    expect(p.balance).toBe(700);
    expect(p.subscriberUntil!).toBeGreaterThan((periodEnd + 29 * 86400) * 1000);

    // Já assinante: não deixa abrir outro checkout de assinatura.
    await expect(payments.checkout(account, 'sub.anual', 'brl')).rejects.toMatchObject({ code: 'already_subscribed' });

    // Cancelada (encerrada de vez): acesso acaba.
    const ended = { ...sub, status: 'canceled', ended_at: Math.floor(Date.now() / 1000) };
    subs.set('sub_1', ended);
    await send('customer.subscription.deleted', ended);
    expect(isSubscriber(await player())).toBe(false);
  });

  it('assinatura com eventos da API nova (campos movidos) também libera', async () => {
    // Contas novas mandam eventos numa versão em que a fatura não tem subscription
    // e o fim do período fica no item. O servidor busca de novo e entende os dois.
    const periodEnd = Math.floor(Date.now() / 1000) + 30 * 86400;
    subs.set('sub_9', {
      id: 'sub_9',
      object: 'subscription',
      status: 'active',
      cancel_at_period_end: false,
      ended_at: null,
      items: { object: 'list', data: [{ id: 'si_1', object: 'subscription_item', current_period_end: periodEnd }] },
      metadata: { accountId: 'acc-1', productId: 'sub.mensal' },
    });
    invoices.set('in_9', { id: 'in_9', object: 'invoice', subscription: 'sub_9', amount_paid: 990, currency: 'brl', payment_intent: 'pi_in_9' });
    await send('invoice.paid', { id: 'in_9', object: 'invoice', amount_paid: 990, currency: 'brl', parent: { subscription_details: { subscription: 'sub_9' } } });
    const p = await player();
    expect(isSubscriber(p)).toBe(true);
    expect(p.subscriberUntil!).toBeGreaterThan((periodEnd + 86400) * 1000);
    expect((await payments.billing(account)).subscription?.currentPeriodEnd).toBe(periodEnd * 1000);
    expect((await store.payments.purchaseByPaymentIntent('pi_in_9'))?.productId).toBe('sub.mensal');
  });

  it('portal do cliente só para quem já comprou', async () => {
    await expect(payments.portal(account)).rejects.toMatchObject({ code: 'no_customer' });
    await payments.checkout(account, 'quartzo.400', 'brl');
    expect((await payments.portal(account)).url).toBe('https://billing.stripe.test/portal');
  });
});
