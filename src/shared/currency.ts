/**
 * Moedas do jogo. Nenhuma delas pode ser sacada, transferida, vendida ou
 * convertida em dinheiro.
 *
 * - QUARTZO: moeda cosmética principal, ganha jogando e treinando.
 *   (A compra com dinheiro real está DESATIVADA — ver src/services/payments.ts.)
 * - LOUROS: pontos de temporada/torneio, mantidos em saldo separado e
 *   que nunca podem ser trocados por Quartzo nem por dinheiro.
 */
export const CURRENCY = {
  name: 'Quartzo',
  plural: 'Quartzos',
  symbol: '◆',
} as const;

export const SEASON_POINTS = {
  name: 'Louro',
  plural: 'Louros',
} as const;

export function formatQuartzo(n: number): string {
  return `${CURRENCY.symbol} ${n.toLocaleString('pt-BR')}`;
}
