// ═══════════════════════════════════════════════════════════
// VARIANTS — preparado para variações de produto (cor, medida,
// lado esquerdo/direito etc.) em expansões futuras.
//
// Hoje o sistema trata cada SKU como item único, mas esta camada
// já existe para que o Módulo 2 (Produtos) possa evoluir sem
// precisar de outra refatoração estrutural.
// ═══════════════════════════════════════════════════════════

import { TABLES, getAll, put, remove } from '../core/database.js';
import { genId } from '../core/helpers.js';

const VARIANTS_KEY_PREFIX = 'VAR-';

/**
 * Lista variações de um produto. Por ora armazenadas na própria
 * tabela PRODUCTS com campo `parentId` (sub-produtos), evitando
 * criar uma nova store no upgrade do IndexedDB.
 */
export async function listVariants(parentId) {
  const all = await getAll(TABLES.PRODUCTS);
  return all.filter(p => p.parentId === parentId);
}

export async function addVariant(parentId, attrs) {
  const variant = {
    id: genId(VARIANTS_KEY_PREFIX),
    parentId,
    sku: attrs.sku,
    nome: attrs.nome,
    atributo: attrs.atributo || '', // ex: "Cor: Preto" / "Lado: Direito"
    precoVenda: parseFloat(attrs.precoVenda) || 0,
    status: 'Ativo',
  };
  await put(TABLES.PRODUCTS, variant);
  return variant;
}

export async function removeVariant(id) {
  return remove(TABLES.PRODUCTS, id);
}
