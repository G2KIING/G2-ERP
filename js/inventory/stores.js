// ═══════════════════════════════════════════════════════════
// STORES — Módulo Multiloja (preparado).
//
// Cada "loja" representa uma conta/canal de venda. Hoje o app
// tem apenas uma conta Mercado Livre conectada (a sessão OAuth
// existente), então criamos automaticamente uma loja padrão
// "Mercado Livre — Principal" na primeira execução.
//
// O restante do sistema (anúncios, estoque virtual) já referencia
// `storeId`, então quando uma segunda loja for adicionada no
// futuro, basta cadastrar aqui e vincular os anúncios — nenhuma
// outra tabela precisa mudar de formato.
// ═══════════════════════════════════════════════════════════

import { TABLES, getAll, getById, put, remove } from '../core/database.js';
import { genId } from '../core/helpers.js';

export const DEFAULT_STORE_ID = 'STORE-ML-DEFAULT';

/** Garante que exista pelo menos a loja padrão (ML — Principal). */
export async function ensureDefaultStore() {
  const existing = await getById(TABLES.STORES, DEFAULT_STORE_ID);
  if (existing) return existing;
  const store = {
    id: DEFAULT_STORE_ID,
    nome: 'Mercado Livre — Principal',
    canal: 'mercado_livre',
    ativo: true,
    criadoEm: new Date().toISOString(),
  };
  await put(TABLES.STORES, store);
  return store;
}

export async function listStores() {
  const stores = await getAll(TABLES.STORES);
  if (!stores.length) return [await ensureDefaultStore()];
  return stores;
}

export async function getStore(id) {
  return getById(TABLES.STORES, id);
}

export async function saveStore(data) {
  const store = {
    id: data.id || genId('STORE'),
    nome: data.nome,
    canal: data.canal || 'mercado_livre',
    ativo: data.ativo !== false,
    criadoEm: data.criadoEm || new Date().toISOString(),
  };
  await put(TABLES.STORES, store);
  return store;
}

export async function removeStore(id) {
  if (id === DEFAULT_STORE_ID) throw new Error('A loja padrão não pode ser removida.');
  return remove(TABLES.STORES, id);
}
