// ═══════════════════════════════════════════════════════════
// ML-STOCK — operações de estoque no Mercado Livre.
// Hoje é uma camada fina sobre ml-products.js; existe como
// módulo próprio para que stock-sync.js e futuras integrações
// (ex: múltiplas contas, múltiplos canais) tenham um único ponto
// de entrada para leitura/escrita de estoque no ML.
// ═══════════════════════════════════════════════════════════

import { buscarItem, atualizarEstoqueItem } from './ml-products.js';

/** Lê o estoque atual de um anúncio no ML. */
export async function lerEstoqueML(mlId) {
  const item = await buscarItem(mlId);
  return typeof item.available_quantity === 'number' ? item.available_quantity : null;
}

/** Atualiza o estoque de um anúncio no ML. */
export async function escreverEstoqueML(mlId, quantidade) {
  return atualizarEstoqueItem(mlId, quantidade);
}
