/**
 * Pagamentos com dinheiro real: feitos inteiramente no servidor
 * (server/payments.ts), com checkout do Stripe e webhook assinado. O navegador
 * nunca vê chave secreta, preço "de verdade" ou dados de cartão; a entrega só
 * acontece depois que o Stripe confirma o pagamento para o servidor.
 *
 * Caixas-surpresa pagas, apostas, saque e conversão em dinheiro estão fora
 * do escopo do produto e não devem ser implementados.
 */
export const PAYMENTS_STATUS = 'Quartzo também pode ser comprado com dinheiro real, pelo Stripe. A compra só é liberada depois que o pagamento é confirmado.';
