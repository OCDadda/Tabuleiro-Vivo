/**
 * Pagamentos com dinheiro real — DESATIVADOS.
 *
 * Nesta versão não existe nenhuma forma de comprar Quartzo com dinheiro.
 * Uma integração futura precisa:
 * - rodar inteiramente no servidor (checkout do provedor + webhook assinado);
 * - creditar o saldo somente após a confirmação do provedor no servidor;
 * - nunca guardar chaves secretas no frontend;
 * - passar por revisão jurídica e de segurança antes de ser ligada.
 *
 * Caixas-surpresa pagas, apostas, saque e conversão em dinheiro estão fora
 * do escopo do produto e não devem ser implementados.
 */
export const PAYMENTS_ENABLED = false as const;

export const PAYMENTS_STATUS = 'Compra de Quartzo com dinheiro real: desativada nesta versão.';
