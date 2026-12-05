/**
 * Pagamentos com dinheiro real, via Stripe.
 *
 * Fluxo:
 * 1. O jogador (com conta) pede um produto. O servidor monta o checkout com o
 *    preço do catálogo (src/shared/products.ts) e devolve o link do Stripe.
 *    O navegador nunca manda preço e nunca vê dados de cartão.
 * 2. O Stripe confirma o pagamento chamando o webhook, com assinatura digital.
 *    Só aí o produto é entregue. Cada compra é entregue uma única vez, mesmo que
 *    o Stripe mande o mesmo aviso de novo.
 * 3. Reembolso total desfaz a entrega (tira o Quartzo, os itens ou o passe).
 *
 * Sem STRIPE_SECRET_KEY e STRIPE_WEBHOOK_SECRET, tudo fica desligado e a loja
 * mostra "em breve".
 */
import Stripe from 'stripe';
import type { Account, PlayerRecord, PurchaseRecord, Store, SubscriptionRecord } from './db';
import { getBundle } from '../src/shared/catalog';
import { CURRENCIES, PRODUCTS, getProduct, type Currency, type Product } from '../src/shared/products';
import { CURRENT_SEASON } from '../src/shared/season';

export class PaymentError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export interface PaymentsDeps {
  store: Store;
  getPlayer(id: string): Promise<PlayerRecord>;
  credit(p: PlayerRecord, amount: number, reason: string, ref?: string): void;
  stripe?: Stripe | null;
  webhookSecret?: string;
  /** Endereço público do site, para as páginas de volta do checkout. */
  siteUrl?: string;
}

/** Folga depois do fim do período pago (o Stripe pode levar um tempo para cobrar a renovação). */
const SUB_GRACE_MS = 2 * 86_400_000;

export function stripeFromEnv(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  // STRIPE_API_BASE só existe para os testes (um Stripe falso local).
  const base = process.env.STRIPE_API_BASE ? new URL(process.env.STRIPE_API_BASE) : null;
  return new Stripe(key, {
    apiVersion: '2025-02-24.acacia',
    maxNetworkRetries: 2,
    // Atrás de um proxy HTTP (NODE_USE_ENV_PROXY=1), o fetch do Node respeita
    // HTTPS_PROXY; o cliente http padrão do SDK, não.
    ...(process.env.NODE_USE_ENV_PROXY === '1' ? { httpClient: Stripe.createFetchHttpClient() } : {}),
    ...(base ? { host: base.hostname, port: Number(base.port), protocol: base.protocol.replace(':', '') as 'http' | 'https' } : {}),
  });
}

/** O jogador é assinante agora? (assinatura paga ou o selo antigo de testes) */
/** Fim do período pago, em ms (na API nova o campo fica no item da assinatura). */
function periodEnd(sub: Stripe.Subscription): number {
  const legacy = (sub as { current_period_end?: number }).current_period_end;
  const item = (sub.items?.data?.[0] as { current_period_end?: number } | undefined)?.current_period_end;
  return (legacy ?? item ?? 0) * 1000;
}

export function isSubscriber(p: PlayerRecord, now = Date.now()): boolean {
  return !!p.subscriber || (p.subscriberUntil ?? 0) > now;
}

/** O jogador tem o passe da temporada atual, e ela está valendo? */
export function hasActivePass(p: PlayerRecord, now = Date.now()): boolean {
  return !!p.passes?.includes(CURRENT_SEASON.id) && now >= CURRENT_SEASON.startsAt && now < CURRENT_SEASON.endsAt;
}

/** Itens que um produto entregaria a este jogador agora (os que ele ainda não tem). */
function missingItems(product: Product, p: PlayerRecord): string[] {
  if (product.bundleId) return getBundle(product.bundleId)?.items.filter((id) => !p.owned.includes(id)) ?? [];
  if (product.kind === 'seasonPass') return p.owned.includes(CURRENT_SEASON.frameId) ? [] : [CURRENT_SEASON.frameId];
  return [];
}

/** Pacote com todos os itens, ou passe desta temporada já comprado. */
function alreadyHas(product: Product, p: PlayerRecord): boolean {
  if (product.kind === 'bundle') return missingItems(product, p).length === 0;
  if (product.kind === 'seasonPass') return !!p.passes?.includes(product.seasonId!);
  return false;
}

export function createPayments(deps: PaymentsDeps) {
  const { store, getPlayer, credit } = deps;
  const stripe = deps.stripe ?? null;
  const enabled = !!stripe && !!deps.webhookSecret;

  /** Webhooks tratados um de cada vez: duas entregas do mesmo aviso nunca correm juntas. */
  let queue: Promise<unknown> = Promise.resolve();
  const serial = <T>(fn: () => Promise<T>): Promise<T> => {
    const run = queue.then(fn, fn);
    queue = run.catch(() => undefined);
    return run;
  };

  function siteUrl(fallbackHost?: string): string {
    if (deps.siteUrl) return deps.siteUrl.replace(/\/$/, '');
    return `https://${fallbackHost ?? 'localhost'}`;
  }

  async function playerOf(accountId: string): Promise<{ account: Account; player: PlayerRecord }> {
    const account = store.account(accountId);
    if (!account) throw new PaymentError(404, 'no_account', `Conta ${accountId} não encontrada.`);
    return { account, player: await getPlayer(account.playerId) };
  }

  /** Grava o jogador agora (pagamento não pode esperar o lote). */
  async function persist(player: PlayerRecord) {
    store.touchPlayer(player);
    await store.flushNow();
  }

  /** Entrega um produto e devolve o que foi entregue (para um eventual reembolso). */
  function grant(product: Product, player: PlayerRecord, ref: string, periodEnd?: number): NonNullable<PurchaseRecord['granted']> {
    const granted: NonNullable<PurchaseRecord['granted']> = {};
    if (product.kind === 'quartzo' && product.quartzo) {
      credit(player, product.quartzo, `Compra: ${product.name}`, ref);
      granted.quartzo = product.quartzo;
    }
    if (product.kind === 'bundle' || product.kind === 'seasonPass') {
      const items = missingItems(product, player);
      player.owned.push(...items);
      credit(player, 0, `Compra: ${product.name}`, ref);
      granted.items = items;
    }
    if (product.kind === 'seasonPass' && product.seasonId) {
      player.passes = [...new Set([...(player.passes ?? []), product.seasonId])];
      granted.seasonId = product.seasonId;
    }
    if (product.kind === 'subscription') {
      const until = (periodEnd ?? Date.now() + 31 * 86_400_000) + SUB_GRACE_MS;
      player.subscriberUntil = Math.max(player.subscriberUntil ?? 0, until);
      granted.subscriberUntil = until;
      const months = product.interval === 'year' ? 12 : 1;
      const bonus = (product.quartzo ?? 0) * months;
      if (bonus) {
        credit(player, bonus, `Bônus de assinante: ${product.name}`, ref);
        granted.quartzo = bonus;
      }
    }
    return granted;
  }

  /** Desfaz uma entrega (reembolso total). */
  function revoke(purchase: PurchaseRecord, player: PlayerRecord) {
    const g = purchase.granted ?? {};
    if (g.quartzo) {
      // O saldo não fica negativo: se já gastou, perde o que sobrou.
      const take = Math.min(g.quartzo, Math.max(0, player.balance));
      credit(player, -take, 'Reembolso de compra', purchase.id);
    }
    if (g.items?.length) {
      const gone = new Set(g.items);
      player.owned = player.owned.filter((id) => !gone.has(id));
      if (!g.quartzo) credit(player, 0, 'Reembolso de compra', purchase.id);
    }
    if (g.seasonId) player.passes = (player.passes ?? []).filter((s) => s !== g.seasonId);
    if (g.subscriberUntil) player.subscriberUntil = Math.min(player.subscriberUntil ?? 0, Date.now());
  }

  /** Entrega uma compra uma única vez. */
  async function fulfill(rec: Omit<PurchaseRecord, 'status' | 'createdAt'> & { createdAt?: number }, periodEnd?: number) {
    const existing = await store.payments.purchase(rec.id);
    if (existing?.fulfilledAt) return existing;
    const product = getProduct(rec.productId);
    if (!product) throw new PaymentError(400, 'unknown_product', `Produto ${rec.productId} desconhecido.`);
    const { player } = await playerOf(rec.accountId);
    const granted = grant(product, player, rec.id, periodEnd);
    await persist(player);
    const done: PurchaseRecord = {
      ...existing,
      ...rec,
      playerId: player.id,
      status: 'paid',
      createdAt: existing?.createdAt ?? rec.createdAt ?? Date.now(),
      fulfilledAt: Date.now(),
      granted,
    };
    await store.payments.savePurchase(done);
    return done;
  }

  async function refund(purchase: PurchaseRecord) {
    if (purchase.status === 'refunded') return;
    const { player } = await playerOf(purchase.accountId);
    revoke(purchase, player);
    await persist(player);
    await store.payments.savePurchase({ ...purchase, status: 'refunded', refundedAt: Date.now() });
  }

  async function saveSubscription(sub: Stripe.Subscription) {
    const accountId = sub.metadata?.accountId;
    const productId = sub.metadata?.productId;
    if (!accountId || !productId) return;
    const rec: SubscriptionRecord = {
      id: sub.id,
      accountId,
      productId,
      status: sub.status,
      currentPeriodEnd: periodEnd(sub),
      cancelAtPeriodEnd: sub.cancel_at_period_end,
      updatedAt: Date.now(),
    };
    await store.payments.saveSubscription(rec);
    // Assinatura encerrada (não só "vai cancelar no fim do período"): o acesso acaba agora.
    if (sub.status === 'canceled' || sub.status === 'unpaid' || sub.status === 'incomplete_expired') {
      const { player } = await playerOf(accountId);
      const end = (sub.ended_at ?? Math.floor(Date.now() / 1000)) * 1000;
      if ((player.subscriberUntil ?? 0) > end) {
        player.subscriberUntil = end;
        await persist(player);
      }
    }
  }

  async function onEvent(event: Stripe.Event) {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const s = event.data.object;
        // Assinaturas são entregues pela fatura paga (invoice.paid), inclusive as renovações.
        if (s.mode !== 'payment' || s.payment_status !== 'paid') return;
        const accountId = s.metadata?.accountId;
        const productId = s.metadata?.productId;
        if (!accountId || !productId) return;
        await fulfill({
          id: s.id,
          accountId,
          playerId: '',
          productId,
          amount: s.amount_total ?? 0,
          currency: s.currency ?? 'brl',
          paymentIntent: typeof s.payment_intent === 'string' ? s.payment_intent : s.payment_intent?.id,
        });
        return;
      }
      case 'invoice.paid': {
        if (!stripe || !event.data.object.id) return;
        // Busca de novo pela versão fixa da API: contas novas mandam eventos numa
        // versão mais recente, em que a fatura não traz mais subscription/payment_intent.
        const inv = await stripe.invoices.retrieve(event.data.object.id);
        const subId = typeof inv.subscription === 'string' ? inv.subscription : inv.subscription?.id;
        if (!subId) return;
        const sub = await stripe.subscriptions.retrieve(subId);
        await saveSubscription(sub);
        const accountId = sub.metadata?.accountId;
        const productId = sub.metadata?.productId;
        if (!accountId || !productId) return;
        await fulfill(
          {
            id: inv.id!,
            accountId,
            playerId: '',
            productId,
            amount: inv.amount_paid,
            currency: inv.currency,
            paymentIntent: typeof inv.payment_intent === 'string' ? inv.payment_intent : inv.payment_intent?.id,
          },
          periodEnd(sub),
        );
        return;
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
        // Idem: o estado atual, na versão fixa (também evita eventos fora de ordem).
        await saveSubscription(stripe ? await stripe.subscriptions.retrieve(event.data.object.id) : event.data.object);
        return;
      case 'charge.refunded': {
        const ch = event.data.object;
        // Só reembolso total desfaz a entrega; parcial fica como gesto de boa vontade.
        if (!ch.refunded) return;
        const pi = typeof ch.payment_intent === 'string' ? ch.payment_intent : ch.payment_intent?.id;
        if (!pi) return;
        const purchase = await store.payments.purchaseByPaymentIntent(pi);
        if (purchase) await refund(purchase);
        return;
      }
      default:
        return;
    }
  }

  return {
    enabled,

    /** Vitrine: produtos com preço na moeda pedida e o que o jogador já tem. */
    catalog(currency: Currency, player: PlayerRecord | null) {
      return {
        enabled,
        currency,
        currencies: CURRENCIES,
        season: { id: CURRENT_SEASON.id, name: CURRENT_SEASON.name, endsAt: CURRENT_SEASON.endsAt, frameId: CURRENT_SEASON.frameId },
        products: PRODUCTS.map((pr) => ({
          id: pr.id,
          kind: pr.kind,
          name: pr.name,
          description: pr.description,
          amount: pr.price[currency],
          interval: pr.interval ?? null,
          quartzo: pr.quartzo ?? null,
          bundleId: pr.bundleId ?? null,
          seasonId: pr.seasonId ?? null,
          badge: pr.badge ?? null,
          owned: !!player && alreadyHas(pr, player),
        })),
      };
    },

    /** Cria o checkout do Stripe e devolve o link. */
    async checkout(account: Account, productId: string, currency: Currency, host?: string): Promise<{ url: string }> {
      if (!enabled || !stripe) throw new PaymentError(503, 'payments_disabled', 'Pagamentos ainda não estão disponíveis.');
      const product = getProduct(productId);
      if (!product) throw new PaymentError(404, 'unknown_product', 'Produto não encontrado.');
      if (!CURRENCIES.includes(currency)) throw new PaymentError(400, 'bad_currency', 'Moeda inválida.');
      const player = await getPlayer(account.playerId);
      if (alreadyHas(product, player)) throw new PaymentError(409, 'already_owned', 'Você já tem tudo deste produto.');
      if (product.kind === 'subscription') {
        const subs = await store.payments.subscriptionsOf(account.id);
        if (subs.some((s) => ['active', 'trialing', 'past_due'].includes(s.status))) {
          throw new PaymentError(409, 'already_subscribed', 'Você já é assinante. Para trocar de plano, use "Gerenciar assinatura".');
        }
      }

      // Cliente no Stripe: um por conta, reaproveitado nas próximas compras.
      if (!account.stripeCustomerId) {
        const customer = await stripe.customers.create({ name: account.username, metadata: { accountId: account.id } });
        account.stripeCustomerId = customer.id;
        store.saveAccount(account);
        await store.flushNow();
      }

      const base = siteUrl(host);
      const meta = { accountId: account.id, productId: product.id };
      const sub = product.kind === 'subscription';
      const session = await stripe.checkout.sessions.create({
        mode: sub ? 'subscription' : 'payment',
        customer: account.stripeCustomerId,
        client_reference_id: account.id,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency,
              unit_amount: product.price[currency],
              product_data: { name: product.name, description: product.description, metadata: { productId: product.id } },
              ...(sub ? { recurring: { interval: product.interval! } } : {}),
            },
          },
        ],
        metadata: meta,
        ...(sub ? { subscription_data: { metadata: meta } } : { payment_intent_data: { metadata: meta } }),
        allow_promotion_codes: true,
        locale: 'auto',
        success_url: `${base}/#compra--sucesso`,
        cancel_url: `${base}/#compra--cancelada`,
      });
      if (!session.url) throw new PaymentError(502, 'stripe_error', 'O Stripe não devolveu o link de pagamento.');
      return { url: session.url };
    },

    /** Portal do Stripe: trocar cartão, cancelar assinatura, ver faturas. */
    async portal(account: Account, host?: string): Promise<{ url: string }> {
      if (!enabled || !stripe) throw new PaymentError(503, 'payments_disabled', 'Pagamentos ainda não estão disponíveis.');
      if (!account.stripeCustomerId) throw new PaymentError(404, 'no_customer', 'Você ainda não fez nenhuma compra.');
      const s = await stripe.billingPortal.sessions.create({ customer: account.stripeCustomerId, return_url: `${siteUrl(host)}/#conta` });
      return { url: s.url };
    },

    /** Situação da assinatura e histórico de compras da conta. */
    async billing(account: Account) {
      const player = await getPlayer(account.playerId);
      const subs = await store.payments.subscriptionsOf(account.id);
      const current = subs.sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? null;
      const purchases = await store.payments.purchasesOf(account.id, 50);
      return {
        enabled,
        subscriber: isSubscriber(player),
        subscriberUntil: player.subscriberUntil ?? null,
        subscription: current
          ? { productId: current.productId, status: current.status, currentPeriodEnd: current.currentPeriodEnd, cancelAtPeriodEnd: current.cancelAtPeriodEnd }
          : null,
        passes: player.passes ?? [],
        purchases: purchases.map((p) => ({
          id: p.id,
          productId: p.productId,
          name: getProduct(p.productId)?.name ?? p.productId,
          amount: p.amount,
          currency: p.currency,
          status: p.status,
          createdAt: p.createdAt,
        })),
        canManage: enabled && !!account.stripeCustomerId,
      };
    },

    /** Webhook do Stripe. `raw` é o corpo exato recebido (a assinatura é sobre ele). */
    async webhook(raw: Buffer, signature: string | undefined): Promise<{ received: true; duplicate?: boolean }> {
      if (!enabled || !stripe) throw new PaymentError(503, 'payments_disabled', 'Pagamentos desligados.');
      let event: Stripe.Event;
      try {
        event = stripe.webhooks.constructEvent(raw, signature ?? '', deps.webhookSecret!);
      } catch {
        throw new PaymentError(400, 'bad_signature', 'Assinatura do webhook inválida.');
      }
      return serial(async () => {
        if (await store.payments.eventSeen(event.id)) return { received: true as const, duplicate: true };
        await onEvent(event);
        await store.payments.markEvent(event.id, event.type);
        return { received: true as const };
      });
    },
  };
}

export type Payments = ReturnType<typeof createPayments>;

