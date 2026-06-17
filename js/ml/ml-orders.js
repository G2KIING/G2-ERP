// ═══════════════════════════════════════════════════════════
// ML-ORDERS — preparado para integração futura com pedidos/vendas
// do Mercado Livre (Módulo 9 - Relatórios de Vendas, Dashboard).
//
// Ainda não usado em nenhum fluxo crítico — não altera nada do
// comportamento existente. Implementação completa fica para uma
// próxima etapa, quando o escopo de "Vendas" for definido.
// ═══════════════════════════════════════════════════════════

import { mlFetch } from './ml-api.js';

/** Lista pedidos recentes do vendedor autenticado. */
export async function listarPedidos(sellerId, params = {}) {
  const qs = new URLSearchParams({ seller: sellerId, ...params }).toString();
  const r = await mlFetch(`/orders/search?${qs}`);
  return r.json();
}

/** Busca detalhes de um pedido específico. */
export async function buscarPedido(orderId) {
  const r = await mlFetch(`/orders/${orderId}`);
  return r.json();
}
