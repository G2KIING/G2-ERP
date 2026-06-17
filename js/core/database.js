// ═══════════════════════════════════════════════════════════
// DATABASE — camada de acesso a dados do G2-ERP.
//
// Migrado de IndexedDB para o backend (Cloudflare Worker + D1).
// Mantém EXATAMENTE a mesma assinatura das funções usadas em todo
// o app (getAll, getById, put, remove, getByIndex, clearTable),
// para que nenhum outro módulo precise mudar — apenas a
// implementação interna passou a fazer chamadas HTTP autenticadas
// via core/api-client.js.
//
// Cada tabela (TABLES.X) é roteada para o endpoint /api/... certo
// no Worker. Tabelas com chaves compostas ou geradas no servidor
// (movements, ads, stock_links) têm tratamento específico dentro
// de put()/getByIndex().
// ═══════════════════════════════════════════════════════════

import { apiFetch } from './api-client.js';

export const TABLES = {
  AUTH: 'auth',               // sessão OAuth ML -> /api/ml-auth
  PRODUCTS: 'products',
  INVENTORY: 'inventory',
  MOVEMENTS: 'movements',
  ADS: 'ads',
  SALES: 'sales',
  SETTINGS: 'settings',
  LOGS: 'logs',
  STORES: 'stores',
  STOCK_LINKS: 'stock_links',
  CATEGORIES: 'categories',
};

// ─────────────────────────────────────────
// getAll(table) -> array de registros do usuário logado
// ─────────────────────────────────────────

export async function getAll(table) {
  switch (table) {
    case TABLES.PRODUCTS:    return apiFetch('/api/products');
    case TABLES.INVENTORY:   return apiFetch('/api/inventory');
    case TABLES.MOVEMENTS:   return apiFetch('/api/movements');
    case TABLES.ADS:         return apiFetch('/api/ads');
    case TABLES.STORES:      return apiFetch('/api/stores');
    case TABLES.CATEGORIES:  return apiFetch('/api/categories');
    case TABLES.STOCK_LINKS: return apiFetch('/api/stock-links');
    case TABLES.SALES:       return apiFetch('/api/sales');
    case TABLES.SETTINGS: {
      const map = await apiFetch('/api/settings');
      return Object.entries(map || {}).map(([key, value]) => ({ key, value }));
    }
    case TABLES.LOGS:
      return []; // sem endpoint dedicado ainda; não usado pelo frontend hoje
    default:
      throw new Error(`getAll: tabela desconhecida "${table}"`);
  }
}

// ─────────────────────────────────────────
// getById(table, key) -> registro ou null
// ─────────────────────────────────────────

export async function getById(table, key) {
  switch (table) {
    case TABLES.PRODUCTS:
      try { return await apiFetch(`/api/products/${encodeURIComponent(key)}`); }
      catch (e) { if (isNotFound(e)) return null; throw e; }

    case TABLES.INVENTORY:
      return apiFetch(`/api/inventory/${encodeURIComponent(key)}`); // já retorna null se não existir

    case TABLES.STORES:
      try { return await apiFetch(`/api/stores/${encodeURIComponent(key)}`); }
      catch (e) { if (isNotFound(e)) return null; throw e; }

    case TABLES.SETTINGS: {
      const { value } = await apiFetch(`/api/settings/${encodeURIComponent(key)}`);
      return value === null || value === undefined ? null : { key, value };
    }

    case TABLES.AUTH: {
      // sessão OAuth do Mercado Livre (vinculada ao usuário logado do G2-ERP)
      const data = await apiFetch('/api/ml-auth');
      return data || null;
    }

    default:
      throw new Error(`getById: tabela desconhecida "${table}"`);
  }
}

// ─────────────────────────────────────────
// put(table, value) -> registro salvo
// ─────────────────────────────────────────

export async function put(table, value) {
  switch (table) {
    case TABLES.PRODUCTS:
      return apiFetch('/api/products', { method: 'POST', body: JSON.stringify(value) });

    case TABLES.INVENTORY:
      return apiFetch(`/api/inventory/${encodeURIComponent(value.productId)}`, {
        method: 'PUT',
        body: JSON.stringify({ quantity: value.quantity, minQuantity: value.minQuantity }),
      });

    case TABLES.MOVEMENTS:
      return apiFetch('/api/movements', { method: 'POST', body: JSON.stringify(value) });

    case TABLES.ADS:
      return apiFetch('/api/ads', { method: 'POST', body: JSON.stringify(value) });

    case TABLES.STORES:
      return apiFetch('/api/stores', { method: 'POST', body: JSON.stringify(value) });

    case TABLES.CATEGORIES:
      return apiFetch('/api/categories', { method: 'POST', body: JSON.stringify(value) });

    case TABLES.STOCK_LINKS:
      return apiFetch('/api/stock-links', { method: 'POST', body: JSON.stringify(value) });

    case TABLES.SETTINGS:
      await apiFetch(`/api/settings/${encodeURIComponent(value.key)}`, {
        method: 'PUT',
        body: JSON.stringify({ value: value.value }),
      });
      return value;

    case TABLES.AUTH:
      // value = { k: SKEY, ...respostaOAuthCompleta }
      await apiFetch('/api/ml-auth', { method: 'PUT', body: JSON.stringify(value) });
      return value;

    default:
      throw new Error(`put: tabela desconhecida "${table}"`);
  }
}

// ─────────────────────────────────────────
// remove(table, key) -> true
// ─────────────────────────────────────────

export async function remove(table, key) {
  switch (table) {
    case TABLES.PRODUCTS:
      await apiFetch(`/api/products/${encodeURIComponent(key)}`, { method: 'DELETE' });
      return true;

    case TABLES.STORES:
      await apiFetch(`/api/stores/${encodeURIComponent(key)}`, { method: 'DELETE' });
      return true;

    case TABLES.CATEGORIES:
      await apiFetch(`/api/categories/${encodeURIComponent(key)}`, { method: 'DELETE' });
      return true;

    case TABLES.STOCK_LINKS:
      await apiFetch(`/api/stock-links/${encodeURIComponent(key)}`, { method: 'DELETE' });
      return true;

    case TABLES.INVENTORY:
      // removido em cascata pelo DELETE de /api/products/:id
      return true;

    case TABLES.AUTH:
      await apiFetch('/api/ml-auth', { method: 'DELETE' });
      return true;

    default:
      throw new Error(`remove: tabela desconhecida "${table}"`);
  }
}

// ─────────────────────────────────────────
// getByIndex(table, indexName, value) -> array
// ─────────────────────────────────────────

export async function getByIndex(table, indexName, value) {
  if (table === TABLES.STOCK_LINKS && indexName === 'productId') {
    return apiFetch(`/api/stock-links?productId=${encodeURIComponent(value)}`);
  }
  throw new Error(`getByIndex: combinação não suportada (${table}, ${indexName})`);
}

// ─────────────────────────────────────────
// clearTable(table) -> true
//
// Usado por "Limpar dados do ERP" em Configurações. Implementado
// buscando todos os registros e removendo um a um (sem endpoint
// de "limpar tudo" para evitar apagar dados por engano via API).
// ─────────────────────────────────────────

export async function clearTable(table) {
  switch (table) {
    case TABLES.PRODUCTS: {
      const rows = await getAll(TABLES.PRODUCTS);
      for (const row of rows) await remove(TABLES.PRODUCTS, row.id);
      return true;
    }
    case TABLES.CATEGORIES: {
      const rows = await getAll(TABLES.CATEGORIES);
      for (const row of rows) await remove(TABLES.CATEGORIES, row.id);
      return true;
    }
    case TABLES.STORES: {
      const rows = await getAll(TABLES.STORES);
      for (const row of rows) {
        if (row.id === 'STORE-ML-DEFAULT') continue;
        await remove(TABLES.STORES, row.id);
      }
      return true;
    }
    // inventory, movements, ads, sales, stock_links são removidos em
    // cascata quando os produtos são removidos, ou não possuem
    // endpoint de exclusão individual ainda (histórico é preservado).
    case TABLES.INVENTORY:
    case TABLES.MOVEMENTS:
    case TABLES.ADS:
    case TABLES.SALES:
    case TABLES.STOCK_LINKS:
    case TABLES.LOGS:
      return true;
    default:
      return true;
  }
}

function isNotFound(e) {
  return e && /não encontrad|not found|Erro 404/i.test(e.message || '');
}
