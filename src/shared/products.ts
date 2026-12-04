/**
 * Produtos vendidos com dinheiro real (Stripe). Só cosméticos e conveniência:
 * nada de caixa-surpresa, aposta, saque ou conversão de moeda em dinheiro.
 *
 * Preços em centavos, por moeda. Para mudar um preço, mude aqui: o checkout é
 * montado pelo servidor a partir desta lista (o navegador nunca manda preço).
 */
import { BUNDLES, getBundle } from './catalog';
import { CURRENT_SEASON } from './season';

export type Currency = 'brl' | 'usd';
export const CURRENCIES: Currency[] = ['brl', 'usd'];

export type ProductKind = 'subscription' | 'seasonPass' | 'bundle' | 'quartzo';

export interface Product {
  id: string;
  kind: ProductKind;
  name: string;
  description: string;
  /** Preço em centavos por moeda. */
  price: Record<Currency, number>;
  /** Assinatura: cobrança mensal ou anual. */
  interval?: 'month' | 'year';
  /** Quartzo creditado (pacote) ou bônus por período pago (assinatura). */
  quartzo?: number;
  /** Pacote de skins entregue. */
  bundleId?: string;
  /** Passe da temporada entregue. */
  seasonId?: string;
  /** Destaque na vitrine ("mais vendido", "melhor valor"). */
  badge?: string;
}

/** Bônus de Quartzo a cada mês de assinatura paga (no plano anual, por mês). */
export const SUBSCRIBER_MONTHLY_QUARTZO = 300;
/** Passe da temporada: recompensas de partida e problema rendem esta fração a mais. */
export const SEASON_PASS_BONUS = 0.5;

export const PRODUCTS: Product[] = [
  {
    id: 'sub.mensal',
    kind: 'subscription',
    name: 'Tabuleiro Vivo+ mensal',
    description: 'Problemas sem limite diário e 300 Quartzo todo mês. Cancele quando quiser.',
    price: { brl: 990, usd: 299 },
    interval: 'month',
    quartzo: SUBSCRIBER_MONTHLY_QUARTZO,
  },
  {
    id: 'sub.anual',
    kind: 'subscription',
    name: 'Tabuleiro Vivo+ anual',
    description: 'Tudo do mensal, pagando 12 meses pelo preço de 8.',
    price: { brl: 7990, usd: 2399 },
    interval: 'year',
    quartzo: SUBSCRIBER_MONTHLY_QUARTZO,
    badge: 'Melhor valor',
  },
  {
    id: `pass.${CURRENT_SEASON.id}`,
    kind: 'seasonPass',
    name: `Passe da ${CURRENT_SEASON.name}`,
    description: `Moldura exclusiva da temporada e 50% a mais de Quartzo em partidas e problemas até ${CURRENT_SEASON.endsLabel}.`,
    price: { brl: 1490, usd: 349 },
    seasonId: CURRENT_SEASON.id,
  },
  {
    id: 'quartzo.400',
    kind: 'quartzo',
    name: '400 Quartzo',
    description: 'Para um item avulso.',
    price: { brl: 490, usd: 99 },
    quartzo: 400,
  },
  {
    id: 'quartzo.900',
    kind: 'quartzo',
    name: '900 Quartzo',
    description: 'O suficiente para alguns itens.',
    price: { brl: 990, usd: 199 },
    quartzo: 900,
    badge: 'Mais vendido',
  },
  {
    id: 'quartzo.2000',
    kind: 'quartzo',
    name: '2.000 Quartzo',
    description: 'Mais Quartzo por real.',
    price: { brl: 1990, usd: 399 },
    quartzo: 2000,
  },
  // Cada pacote de skins também pode ser comprado direto, sempre mais barato
  // do que comprar o Quartzo equivalente.
  ...BUNDLES.map(
    (b): Product => ({
      id: `pack.${b.id.replace('bundle.', '')}`,
      kind: 'bundle',
      name: b.name,
      description: b.description,
      price: { brl: 990, usd: 199 },
      bundleId: b.id,
    }),
  ),
];

export function getProduct(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id);
}

export function productForBundle(bundleId: string): Product | undefined {
  return PRODUCTS.find((p) => p.bundleId === bundleId && getBundle(bundleId));
}

/** "R$ 9,90" / "US$ 2.99". */
export function formatPrice(cents: number, currency: Currency): string {
  return new Intl.NumberFormat(currency === 'brl' ? 'pt-BR' : 'en-US', { style: 'currency', currency: currency.toUpperCase() }).format(cents / 100);
}
