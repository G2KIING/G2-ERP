// ═══════════════════════════════════════════════════════════
// STOCK-LINKS — Estoque virtual por loja (Módulo Multiloja).
//
// O estoque FÍSICO de um produto é único (tabela `inventory`).
// O estoque VIRTUAL é a fatia desse total reservada/exposta para
// cada loja/canal — é o que permite, por exemplo, anunciar 5 un.
// na Loja A e 10 un. na Loja B a partir de 15 un. físicas.
//
// stock-sync.js usa esta camada (quando houver mais de 1 loja)
// para decidir quanto enviar para cada anúncio.
// ═══════════════════════════════════════════════════════════

import { TABLES, getAll, getByIndex, put, remove } from '../core/database.js';
import { getInventory } from './inventory.js';
import { DEFAULT_STORE_ID } from './stores.js';

/** Lista os vínculos de estoque virtual de um produto. */
export async function listStockLinks(productId) {
  return getByIndex(TABLES.STOCK_LINKS, 'productId', productId);
}

/** Define (cria/atualiza) o estoque virtual de um produto numa loja. */
export async function setStockLink(productId, storeId, quantity) {
  const links = await listStockLinks(productId);
  const existing = links.find(l => l.storeId === storeId);
  const record = {
    id: existing?.id,
    productId,
    storeId,
    quantity: Math.max(0, parseInt(quantity, 10) || 0),
    updatedAt: new Date().toISOString(),
  };
  await put(TABLES.STOCK_LINKS, record);
  return record;
}

export async function removeStockLink(id) {
  return remove(TABLES.STOCK_LINKS, id);
}

/**
 * Retorna o estoque que deve ser exposto para uma loja específica.
 * - Se existir um vínculo de estoque virtual para essa loja, usa ele.
 * - Caso contrário (modo padrão / loja única), usa o estoque físico total.
 */
export async function getEffectiveStock(productId, storeId = DEFAULT_STORE_ID) {
  const links = await listStockLinks(productId);
  const link = links.find(l => l.storeId === storeId);
  if (link) return link.quantity;
  const inv = await getInventory(productId);
  return inv?.quantity || 0;
}

/** Soma de todo estoque virtual já alocado para um produto (todas as lojas). */
export async function getTotalAllocated(productId) {
  const links = await listStockLinks(productId);
  return links.reduce((sum, l) => sum + (l.quantity || 0), 0);
}
