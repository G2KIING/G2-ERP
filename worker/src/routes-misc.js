// ═══════════════════════════════════════════════════════════
// ROUTES-MISC (Worker) — categorias, lojas (multiloja), estoque
// virtual, configurações e vendas.
//
//  GET    /api/categories          -> lista categorias do usuário
//  POST   /api/categories          -> cria/atualiza (upsert por id)
//  DELETE /api/categories/:id      -> remove
//
//  GET    /api/stores              -> lista lojas
//  POST   /api/stores              -> cria/atualiza (upsert por id)
//  DELETE /api/stores/:id          -> remove
//
//  GET    /api/stock-links?productId=...  -> vínculos de um produto
//  POST   /api/stock-links                -> upsert (productId+storeId)
//
//  GET    /api/settings/:key       -> valor salvo
//  PUT    /api/settings/:key       -> salva valor
//  GET    /api/settings            -> todas as configurações
//
//  GET    /api/sales                -> lista vendas
// ═══════════════════════════════════════════════════════════

import { json, badRequest, notFound } from './http.js';
import { categoryFromRow, storeFromRow, stockLinkFromRow, saleFromRow } from './mappers.js';
import { generateId } from './helpers.js';

export async function handleMiscRoutes(request, env, path, userId, url) {
  // ── categorias ──
  if (path === '/api/categories' || path.startsWith('/api/categories/')) {
    const id = path === '/api/categories' ? null : decodeURIComponent(path.slice('/api/categories/'.length));
    if (!id) {
      if (request.method === 'GET') return listCategories(env, userId);
      if (request.method === 'POST') return saveCategory(request, env, userId);
    } else {
      if (request.method === 'DELETE') return deleteCategory(env, userId, id);
    }
  }

  // ── lojas ──
  if (path === '/api/stores' || path.startsWith('/api/stores/')) {
    const id = path === '/api/stores' ? null : decodeURIComponent(path.slice('/api/stores/'.length));
    if (!id) {
      if (request.method === 'GET') return listStores(env, userId);
      if (request.method === 'POST') return saveStore(request, env, userId);
    } else {
      if (request.method === 'GET') return getStore(env, userId, id);
      if (request.method === 'DELETE') return deleteStore(env, userId, id);
    }
  }

  // ── estoque virtual ──
  if (path === '/api/stock-links' || path.startsWith('/api/stock-links/')) {
    const id = path === '/api/stock-links' ? null : decodeURIComponent(path.slice('/api/stock-links/'.length));
    if (!id) {
      if (request.method === 'GET') return listStockLinks(env, userId, url);
      if (request.method === 'POST') return saveStockLink(request, env, userId);
    } else {
      if (request.method === 'DELETE') return deleteStockLink(env, userId, id);
    }
  }

  // ── configurações ──
  if (path === '/api/settings' && request.method === 'GET') return listSettings(env, userId);
  if (path.startsWith('/api/settings/')) {
    const key = decodeURIComponent(path.slice('/api/settings/'.length));
    if (request.method === 'GET') return getSetting(env, userId, key);
    if (request.method === 'PUT') return setSetting(request, env, userId, key);
  }

  // ── vendas ──
  if (path === '/api/sales' && request.method === 'GET') return listSales(env, userId);

  // ── limpar todos os dados do ERP do usuário (mantém login e ml_auth) ──
  if (path === '/api/wipe' && request.method === 'POST') return wipeUserData(env, userId);

  return null;
}

async function wipeUserData(env, userId) {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM movements WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM ads WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM sales WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM stock_links WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM inventory WHERE user_id = ?').bind(userId),
    env.DB.prepare('DELETE FROM products WHERE user_id = ?').bind(userId),
  ]);
  return json({ ok: true });
}

// ─────────────────────────────────────────
// CATEGORIES
// ─────────────────────────────────────────

async function listCategories(env, userId) {
  const { results } = await env.DB.prepare('SELECT * FROM categories WHERE user_id = ? ORDER BY nome').bind(userId).all();
  return json(results.map(categoryFromRow));
}

async function saveCategory(request, env, userId) {
  let body;
  try { body = await request.json(); } catch { return badRequest('JSON inválido.'); }
  const nome = String(body.nome || '').trim();
  if (!nome) return badRequest('Informe o nome da categoria.');

  const id = body.id || generateId('CAT_');
  await env.DB.prepare(`
    INSERT INTO categories (id, user_id, nome) VALUES (?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET nome = excluded.nome
  `).bind(id, userId, nome).run();

  return json({ id, nome }, 201);
}

async function deleteCategory(env, userId, id) {
  await env.DB.prepare('DELETE FROM categories WHERE user_id = ? AND id = ?').bind(userId, id).run();
  return json({ ok: true });
}

// ─────────────────────────────────────────
// STORES
// ─────────────────────────────────────────

async function listStores(env, userId) {
  const { results } = await env.DB.prepare('SELECT * FROM stores WHERE user_id = ? ORDER BY created_at').bind(userId).all();
  return json(results.map(storeFromRow));
}

async function getStore(env, userId, id) {
  const row = await env.DB.prepare('SELECT * FROM stores WHERE user_id = ? AND id = ?').bind(userId, id).first();
  if (!row) return notFound('Loja não encontrada.');
  return json(storeFromRow(row));
}

async function saveStore(request, env, userId) {
  let body;
  try { body = await request.json(); } catch { return badRequest('JSON inválido.'); }
  const nome = String(body.nome || '').trim();
  if (!nome) return badRequest('Informe o nome da loja.');

  const id = body.id || generateId('STORE_');
  await env.DB.prepare(`
    INSERT INTO stores (id, user_id, nome, canal, ativo, created_at)
    VALUES (?, ?, ?, ?, ?, COALESCE(?, datetime('now')))
    ON CONFLICT(id) DO UPDATE SET nome=excluded.nome, canal=excluded.canal, ativo=excluded.ativo
  `).bind(id, userId, nome, body.canal || 'mercado_livre', body.ativo === false ? 0 : 1, body.criadoEm || null).run();

  const row = await env.DB.prepare('SELECT * FROM stores WHERE id = ?').bind(id).first();
  return json(storeFromRow(row), 201);
}

async function deleteStore(env, userId, id) {
  if (id === 'STORE-ML-DEFAULT') return badRequest('A loja padrão não pode ser removida.');
  await env.DB.prepare('DELETE FROM stores WHERE user_id = ? AND id = ?').bind(userId, id).run();
  return json({ ok: true });
}

// ─────────────────────────────────────────
// STOCK LINKS (estoque virtual por loja)
// ─────────────────────────────────────────

async function listStockLinks(env, userId, url) {
  const productId = url.searchParams.get('productId');
  if (productId) {
    const { results } = await env.DB.prepare('SELECT * FROM stock_links WHERE user_id = ? AND product_id = ?').bind(userId, productId).all();
    return json(results.map(stockLinkFromRow));
  }
  const { results } = await env.DB.prepare('SELECT * FROM stock_links WHERE user_id = ?').bind(userId).all();
  return json(results.map(stockLinkFromRow));
}

async function saveStockLink(request, env, userId) {
  let body;
  try { body = await request.json(); } catch { return badRequest('JSON inválido.'); }
  if (!body.productId || !body.storeId) return badRequest('Informe productId e storeId.');

  const quantity = Math.max(0, parseInt(body.quantity, 10) || 0);

  await env.DB.prepare(`
    INSERT INTO stock_links (user_id, product_id, store_id, quantity, updated_at)
    VALUES (?, ?, ?, ?, datetime('now'))
    ON CONFLICT(product_id, store_id) DO UPDATE SET quantity=excluded.quantity, updated_at=datetime('now')
  `).bind(userId, body.productId, body.storeId, quantity).run();

  const row = await env.DB.prepare('SELECT * FROM stock_links WHERE product_id = ? AND store_id = ?').bind(body.productId, body.storeId).first();
  return json(stockLinkFromRow(row), 201);
}

async function deleteStockLink(env, userId, id) {
  await env.DB.prepare('DELETE FROM stock_links WHERE user_id = ? AND id = ?').bind(userId, id).run();
  return json({ ok: true });
}

// ─────────────────────────────────────────
// SETTINGS
// ─────────────────────────────────────────

async function listSettings(env, userId) {
  const { results } = await env.DB.prepare('SELECT key, value FROM settings WHERE user_id = ?').bind(userId).all();
  const map = {};
  for (const row of results) map[row.key] = safeParse(row.value);
  return json(map);
}

async function getSetting(env, userId, key) {
  const row = await env.DB.prepare('SELECT value FROM settings WHERE user_id = ? AND key = ?').bind(userId, key).first();
  if (!row) return json({ value: null });
  return json({ value: safeParse(row.value) });
}

async function setSetting(request, env, userId, key) {
  let body;
  try { body = await request.json(); } catch { return badRequest('JSON inválido.'); }

  await env.DB.prepare(`
    INSERT INTO settings (user_id, key, value) VALUES (?, ?, ?)
    ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value
  `).bind(userId, key, JSON.stringify(body.value ?? null)).run();

  return json({ ok: true });
}

function safeParse(v) {
  try { return JSON.parse(v); } catch { return null; }
}

// ─────────────────────────────────────────
// SALES
// ─────────────────────────────────────────

async function listSales(env, userId) {
  const { results } = await env.DB.prepare('SELECT * FROM sales WHERE user_id = ? ORDER BY date_iso DESC').bind(userId).all();
  return json(results.map(saleFromRow));
}
