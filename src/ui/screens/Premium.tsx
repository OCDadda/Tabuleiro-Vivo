/**
 * Compras com dinheiro real: vitrine (assinatura, passe da temporada, Quartzo),
 * botão de compra que leva ao checkout do Stripe, páginas de volta do checkout
 * e o painel "Assinatura e compras" da conta.
 *
 * O preço exibido vem do servidor; a entrega só acontece quando o Stripe
 * confirma o pagamento para o servidor (webhook). Aqui só mostramos.
 */
import { useCallback, useEffect, useState } from 'react';
import type { BillingState, StoreCatalog, StoreProduct } from '../../shared/api-types';
import { premium } from '../../services/economy';
import { useStore } from '../../state/store';
import { getLang, locale, t, tServer } from '../../i18n';
import { navigate, hrefFor } from '../router';
import { Avatar, Modal } from '../components/common';

type Currency = 'brl' | 'usd';
const CURRENCY_KEY = 'tv.currency';

function defaultCurrency(): Currency {
  try {
    const saved = localStorage.getItem(CURRENCY_KEY);
    if (saved === 'brl' || saved === 'usd') return saved;
  } catch {
    /* sem armazenamento */
  }
  return getLang() === 'pt' ? 'brl' : 'usd';
}

export function money(cents: number, currency: string): string {
  return new Intl.NumberFormat(locale(), { style: 'currency', currency: currency.toUpperCase() }).format(cents / 100);
}

/** Vitrine do servidor na moeda escolhida (com recarga). */
export function usePremiumCatalog() {
  const [currency, setCurrencyState] = useState<Currency>(defaultCurrency);
  const [catalog, setCatalog] = useState<StoreCatalog | null>(null);
  const [failed, setFailed] = useState(false);
  const { wallet } = useStore();

  useEffect(() => {
    let alive = true;
    premium
      .catalog(currency)
      .then((c) => alive && (setCatalog(c), setFailed(false)))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
    // Recarrega quando a carteira muda (ex.: depois de uma compra).
  }, [currency, wallet?.owned.length, wallet?.seasonPass]);

  const setCurrency = (c: Currency) => {
    try {
      localStorage.setItem(CURRENCY_KEY, c);
    } catch {
      /* sem armazenamento */
    }
    setCurrencyState(c);
  };
  return { catalog, currency, setCurrency, failed };
}

/** Botão de compra: pede login, abre o checkout do Stripe e mostra erros. */
export function BuyButton({ product, currency, enabled, className = 'btn primary', label }: { product: StoreProduct; currency: Currency; enabled: boolean; className?: string; label?: string }) {
  const { account } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needLogin, setNeedLogin] = useState(false);

  if (!enabled) {
    return (
      <button type="button" className={className} disabled>
        {t('Em breve')}
      </button>
    );
  }
  if (product.owned) {
    return (
      <button type="button" className={className} disabled>
        {t('Você já tem')}
      </button>
    );
  }

  async function go() {
    if (!account) return setNeedLogin(true);
    setBusy(true);
    setError(null);
    try {
      const { url } = await premium.checkout(product.id, currency);
      location.href = url;
    } catch (e) {
      setError(tServer((e as Error).message));
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className={className} disabled={busy} onClick={go}>
        {busy ? t('Abrindo pagamento…') : label ?? money(product.amount, currency)}
      </button>
      {error && <p className="error-text small">{error}</p>}
      {needLogin && (
        <Modal
          title={t('Entre na sua conta para comprar')}
          onClose={() => setNeedLogin(false)}
          actions={
            <>
              <button type="button" className="btn" onClick={() => setNeedLogin(false)}>
                {t('Agora não')}
              </button>
              <button type="button" className="btn primary" onClick={() => navigate('/conta')}>
                {t('Entrar ou criar conta')}
              </button>
            </>
          }
        >
          <p>{t('Compras ficam ligadas à sua conta, para você não perder nada ao trocar de navegador ou de aparelho. Seu Quartzo e seus itens de visitante vão junto para a conta.')}</p>
        </Modal>
      )}
    </>
  );
}

function CurrencySwitch({ currency, setCurrency }: { currency: Currency; setCurrency(c: Currency): void }) {
  return (
    <div className="pm-currency" role="group" aria-label={t('Moeda')}>
      {(['brl', 'usd'] as const).map((c) => (
        <button key={c} type="button" className={currency === c ? 'on' : ''} aria-pressed={currency === c} onClick={() => setCurrency(c)}>
          {c === 'brl' ? 'R$' : 'US$'}
        </button>
      ))}
    </div>
  );
}

function LegalNote() {
  return (
    <p className="muted small pm-legal">
      {t('Pagamento processado pelo Stripe. Ao comprar, você concorda com os')}{' '}
      <a href={hrefFor('/termos')}>{t('Termos de Uso')}</a> {t('e a')}{' '}
      <a href={hrefFor('/reembolso')}>{t('Política de Reembolso')}</a>.
    </p>
  );
}

/** Vitrine premium, no topo da loja. */
export function PremiumShop({ catalog, currency, setCurrency }: { catalog: StoreCatalog | null; currency: Currency; setCurrency(c: Currency): void }) {
  if (!catalog) return null;
  const subs = catalog.products.filter((p) => p.kind === 'subscription');
  const pass = catalog.products.find((p) => p.kind === 'seasonPass');
  const packs = catalog.products.filter((p) => p.kind === 'quartzo');
  const end = new Date(catalog.season.endsAt - 1).toLocaleDateString(locale(), { day: 'numeric', month: 'long' });

  return (
    <section className="pm" aria-labelledby="pm-title">
      <div className="pm-head">
        <div>
          <h2 id="pm-title" className="section-title">
            {t('Apoie o jogo')}
          </h2>
          <p className="muted small">{t('Só cosméticos e conveniência. Nada muda a força das peças nem o resultado de uma partida.')}</p>
        </div>
        <CurrencySwitch currency={currency} setCurrency={setCurrency} />
      </div>
      {!catalog.enabled && <p className="notice info">{t('As compras com dinheiro real abrem em breve. Por enquanto, tudo segue sendo ganho jogando.')}</p>}

      <div className="pm-grid">
        {pass && (
          <article className="pm-card pm-card--pass">
            <div className="pm-pass-art" aria-hidden="true">
              <Avatar avatarId="avatar.torre" frameId={catalog.season.frameId} size={64} />
            </div>
            <h3>{t(pass.name)}</h3>
            <p className="small">{t('Moldura exclusiva da temporada e 50% a mais de Quartzo em partidas e problemas até {date}.', { date: end })}</p>
            <div className="pm-foot">
              <strong className="pm-price">{money(pass.amount, currency)}</strong>
              <BuyButton product={pass} currency={currency} enabled={catalog.enabled} label={t('Comprar passe')} />
            </div>
          </article>
        )}
        {subs.map((s) => (
          <article key={s.id} className={`pm-card ${s.badge ? 'pm-card--best' : ''}`}>
            {s.badge && <span className="pm-badge">{t(s.badge)}</span>}
            <h3>{t(s.name)}</h3>
            <p className="small">{t(s.description)}</p>
            <div className="pm-foot">
              <strong className="pm-price">
                {money(s.amount, currency)}
                <span className="muted small"> / {s.interval === 'year' ? t('ano') : t('mês')}</span>
              </strong>
              <BuyButton product={s} currency={currency} enabled={catalog.enabled} label={t('Assinar')} />
            </div>
          </article>
        ))}
      </div>

      <h3 className="pm-sub">{t('Quartzo')}</h3>
      <div className="pm-packs">
        {packs.map((p) => (
          <article key={p.id} className="pm-pack">
            {p.badge && <span className="pm-badge">{t(p.badge)}</span>}
            <span className="pm-pack__gem" aria-hidden="true">
              ◆
            </span>
            <strong>{p.quartzo?.toLocaleString(locale())}</strong>
            <span className="muted small">{t(p.description)}</span>
            <BuyButton product={p} currency={currency} enabled={catalog.enabled} className="btn small primary" />
          </article>
        ))}
      </div>
      <LegalNote />
    </section>
  );
}

/** Botão "comprar com dinheiro" no cartão de um pacote de skins. */
export function BundleMoneyButton({ bundleId, catalog, currency }: { bundleId: string; catalog: StoreCatalog | null; currency: Currency }) {
  const product = catalog?.products.find((p) => p.bundleId === bundleId);
  if (!catalog?.enabled || !product || product.owned) return null;
  return <BuyButton product={product} currency={currency} enabled={catalog.enabled} className="btn small" label={t('ou {price}', { price: money(product.amount, currency) })} />;
}

/** Planos na página de assinatura do treino. */
export function SubscriptionPlans() {
  const { catalog, currency, setCurrency } = usePremiumCatalog();
  if (!catalog) return null;
  const subs = catalog.products.filter((p) => p.kind === 'subscription');
  return (
    <div className="pm-plans">
      <CurrencySwitch currency={currency} setCurrency={setCurrency} />
      {subs.map((s) => (
        <div key={s.id} className="pm-plan-row">
          <span>
            <strong>{money(s.amount, currency)}</strong> / {s.interval === 'year' ? t('ano') : t('mês')}
            {s.badge && <span className="pm-badge pm-badge--inline">{t(s.badge)}</span>}
          </span>
          <BuyButton product={s} currency={currency} enabled={catalog.enabled} label={t('Assinar')} />
        </div>
      ))}
      <LegalNote />
    </div>
  );
}

/** Volta do checkout: sucesso (entrega chegando) ou cancelado. */
export function PurchaseResult({ ok }: { ok: boolean }) {
  const store = useStore();
  const [tries, setTries] = useState(0);

  // O webhook costuma chegar em segundos; atualiza a carteira algumas vezes.
  useEffect(() => {
    if (!ok || tries >= 6) return;
    const id = setTimeout(() => {
      store.refreshWallet();
      setTries((n) => n + 1);
    }, tries === 0 ? 300 : 2500);
    return () => clearTimeout(id);
  }, [ok, tries]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="pm-result">
      <h1>{ok ? t('Pagamento recebido') : t('Compra cancelada')}</h1>
      <p className="lead">
        {ok
          ? t('Obrigado por apoiar o Tabuleiro Vivo! A compra é liberada assim que o Stripe confirma o pagamento, o que costuma levar poucos segundos. No Pix, pode levar alguns minutos.')
          : t('Nada foi cobrado. Se mudar de ideia, é só voltar à loja.')}
      </p>
      <div className="row wrap">
        <button type="button" className="btn primary" onClick={() => navigate('/loja')}>
          {t('Ir para a loja')}
        </button>
        {ok && (
          <button type="button" className="btn" onClick={() => navigate('/conta')}>
            {t('Ver minhas compras')}
          </button>
        )}
      </div>
    </div>
  );
}

const SUB_STATUS: Record<string, string> = {
  active: 'Ativa',
  trialing: 'Em teste',
  past_due: 'Pagamento pendente',
  canceled: 'Cancelada',
  unpaid: 'Não paga',
  incomplete: 'Aguardando pagamento',
  incomplete_expired: 'Expirada',
};

/** "Assinatura e compras", na página da conta. */
export function BillingPanel() {
  const [billing, setBilling] = useState<BillingState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    premium
      .billing()
      .then(setBilling)
      .catch((e) => setError(tServer((e as Error).message)));
  }, []);
  useEffect(load, [load]);

  async function manage() {
    setBusy(true);
    try {
      location.href = (await premium.portal()).url;
    } catch (e) {
      setError(tServer((e as Error).message));
      setBusy(false);
    }
  }

  if (!billing) return error ? <p className="error-text">{error}</p> : null;
  const sub = billing.subscription;
  const date = (ms: number) => new Date(ms).toLocaleDateString(locale());

  return (
    <section className="panel-block">
      <h2>{t('Assinatura e compras')}</h2>
      {billing.subscriber && sub ? (
        <p>
          <strong>{t(SUB_STATUS[sub.status] ?? sub.status)}</strong>{' '}
          {sub.cancelAtPeriodEnd
            ? t('Termina em {date} e não será renovada.', { date: date(sub.currentPeriodEnd) })
            : t('Renova em {date}.', { date: date(sub.currentPeriodEnd) })}
        </p>
      ) : billing.subscriber ? (
        <p>{t('Assinatura ativa.')}</p>
      ) : (
        <p className="muted">
          {t('Você não é assinante.')}{' '}
          <a href={hrefFor('/treino/assinatura')}>{t('Conhecer a assinatura')}</a>
        </p>
      )}
      {billing.canManage && (
        <button type="button" className="btn" disabled={busy} onClick={manage}>
          {t('Gerenciar assinatura e pagamentos')}
        </button>
      )}
      {billing.purchases.length > 0 && (
        <ul className="pm-history">
          {billing.purchases.map((p) => (
            <li key={p.id}>
              <span>{t(p.name)}</span>
              <span className="muted small">{date(p.createdAt)}</span>
              <span>{money(p.amount, p.currency)}</span>
              {p.status === 'refunded' && <span className="muted small">{t('Reembolsada')}</span>}
            </li>
          ))}
        </ul>
      )}
      {error && <p className="error-text small">{error}</p>}
    </section>
  );
}
