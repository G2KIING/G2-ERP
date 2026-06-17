// ═══════════════════════════════════════════════════════════
// ROUTES-PRODUCTS (Worker) — /api/products, /api/inventory
//
// Espelha products.js + inventory.js do frontend:
//  GET    /api/products              -> lista produtos do usuário
//  GET    /api/products/:id          -> um produto
//  POST   /api/products              -> cria/atualiza (upsert por id)
//  DELETE /api/products/:id          -> remove produto + estoque
//
//  GET    /api/inventory             -> lista todo o estoque do usuário
//  GET    /api/inventory/:productId  -> estoque de um produto
//  PUT    /api/inventory/:productId  -> define quantidade/mínimo
//
//  POST   /api/products/bulk-category -> aplica categoria a vários ids
// ═══════════════════════════════════════════════════════════

import { json, badRequest, notFound } from './http.js';
import { productFromRow, inventoryFromRow } from './mappers.js';
import { generateId, nextSkuFor } from './helpers.js';

export async function handleProductRoutes(request, env, path, userId) {
  if (path === '/api/products/bulk-category' && request.method === 'POST') {
    return bulkCategory(request, env, userId);
  }

  if (path === '/api/products' || path.startsWith('/api/products/')) {
    const id = path === '/api/products' ? null : decodeURIComponent(path.slice('/api/products/'.length));

    if (!id) {
      if (request.method === 'GET') return listProducts(env, userId);
      if (request.method === 'POST') return saveProduct(request, env, userId);
    } else {
      if (request.method === 'GET') return getProduct(env, userId, id);
      if (request.method === 'DELETE') return deleteProduct(env, userId, id);
    }
  }

  if (path === '/api/inventory' || path.startsWith('/api/inventory/')) {
    const productId = path === '/api/inventory' ? null : decodeURIComponent(path.slice('/api/inventory/'.length));

    if (!productId) {
      if (request.method === 'GET') return listInventory(env, userId);
    } else {
      if (request.method === 'GET') return getInventory(env, userId, productId);
      if (request.method === 'PUT') return setInventory(request, env, userId, productId);
    }
  }

  return null;
}

// ─────────────────────────────────────────
// PRODUCTS
// ─────────────────────────────────────────

async function listProducts(env, userId) {
  const { results } = await env.DB.prepare('SELECT * FROM products WHERE user_id = ? ORDER BY nome').bind(userId).all();
  return json(results.map(productFromRow));
}

async function getProduct(env, userId, id) {
  const row = await env.DB.prepare('SELECT * FROM products WHERE user_id = ? AND id = ?').bind(userId, id).first();
  if (!row) return notFound('Produto não encontrado.');
  return json(productFromRow(row));
}

async function saveProduct(request, env, userId) {
  let body;
  try { body = await request.json(); } catch { return badRequest('JSON inválido.'); }

  if (!body.nome || !String(body.nome).trim()) return badRequest('Informe o nome do produto.');

  const id = body.id || generateId('PRD_');
  let sku = (body.sku || '').trim();
  if (!sku) {
    sku = await nextSkuFor(env, userId);
  }

  const quantidadeMinima = parseInt(body.quantidadeMinima, 10) || 3;

  try {
    await env.DB.prepare(`
      INSERT INTO products (id, user_id, sku, codigo_interno, nome, descricao, marca, fornecedor, categoria, codigo_original, preco_custo, preco_venda, quantidade_minima, localizacao, status, condicao, ncm, fotos, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(id) DO UPDATE SET
        sku=excluded.sku, codigo_interno=excluded.codigo_interno, nome=excluded.nome,
        descricao=excluded.descricao, marca=excluded.marca, fornecedor=excluded.fornecedor,
        categoria=excluded.categoria, codigo_original=excluded.codigo_original,
        preco_custo=excluded.preco_custo, preco_venda=excluded.preco_venda,
        quantidade_minima=excluded.quantidade_minima, localizacao=excluded.localizacao,
        status=excluded.status, condicao=excluded.condicao, ncm=excluded.ncm,
        fotos=excluded.fotos, updated_at=datetime('now')
    `).bind(
      id, userId, sku,
      body.codigoInterno || '', body.nome, body.descricao || '',
      body.marca || '', body.fornecedor || '', body.categoria || '',
      body.codigoOriginal || '', parseFloat(body.precoCusto) || 0, parseFloat(body.precoVenda) || 0,
      quantidadeMinima, body.localizacao || '', body.status || 'Ativo',
      body.condicao || 'new', body.ncm || '',
      JSON.stringify(Array.isArray(body.fotos) ? body.fotos : [])
    ).run();
  } catch (e) {
    if (String(e.message || '').includes('UNIQUE')) {
      return badRequest(`O SKU "${sku}" já está em uso por outro produto.`);
    }
    throw e;
  }

  const existingInv = await env.DB.prepare('SELECT quantity FROM inventory WHERE product_id = ?').bind(id).first();
  const qty = body.quantidade !== undefined ? (parseInt(body.quantidade, 10) || 0) : (existingInv?.quantity ?? 0);

  await env.DB.prepare(`
    INSERT INTO inventory (product_id, user_id, quantity, min_quantity, updated_at)
    VALUES (?, ?, ?, ?, datetime('now'))
    ON CONFLICT(product_id) DO UPDATE SET quantity=excluded.quantity, min_quantity=excluded.min_quantity, updated_at=datetime('now')
  `).bind(id, userId, qty, quantidadeMinima).run();

  const row = await env.DB.prepare('SELECT * FROM products WHERE id = ?').bind(id).first();
  return json(productFromRow(row), 201);
}

async function deleteProduct(env, userId, id) {
  const existing = await env.DB.prepare('SELECT id FROM products WHERE user_id = ? AND id = ?').bind(userId, id).first();
  if (!existing) return notFound('Produto não encontrado.');

  await env.DB.batch([
    env.DB.prepare('DELETE FROM inventory WHERE product_id = ?').bind(id),
    env.DB.prepare('DELETE FROM stock_links WHERE product_id = ?').bind(id),
    env.DB.prepare('DELETE FROM products WHERE id = ?').bind(id),
  ]);
  return json({ ok: true });
}

async function bulkCategory(request, env, userId) {
  let body;
  try { body = await request.json(); } catch { return badRequest('JSON inválido.'); }
  const ids = Array.isArray(body.productIds) ? body.productIds : [];
  const categoria = body.categoria || '';
  if (!ids.length) return badRequest('Nenhum produto informado.');

  let updated = 0;
  for (const id of ids) {
    const r = await env.DB.prepare("UPDATE products SET categoria = ?, updated_at = datetime('now') WHERE user_id = ? AND id = ?")
      .bind(categoria, userId, id).run();
    if (r.meta && r.meta.changes) updated += r.meta.changes;
  }
  return json({ updated });
}

// ─────────────────────────────────────────
// INVENTORY
// ─────────────────────────────────────────

async function listInventory(env, userId) {
  const { results } = await env.DB.prepare('SELECT * FROM inventory WHERE user_id = ?').bind(userId).all();
  return json(results.map(inventoryFromRow));
}

async function getInventory(env, userId, productId) {
  const row = await env.DB.prepare('SELECT * FROM inventory WHERE user_id = ? AND product_id = ?').bind(userId, productId).first();
  if (!row) return json(null);
  return json(inventoryFromRow(row));
}

async function setInventory(request, env, userId, productId) {
  let body;
  try { body = await request.json(); } catch { return badRequest('JSON inválido.'); }

  const product = await env.DB.prepare('SELECT id FROM products WHERE user_id = ? AND id = ?').bind(userId, productId).first();
  if (!product) return notFound('Produto não encontrado.');

  const existing = await env.DB.prepare('SELECT quantity, min_quantity FROM inventory WHERE product_id = ?').bind(productId).first();
  const quantity = body.quantity !== undefined ? (parseInt(body.quantity, 10) || 0) : (existing?.quantity ?? 0);
  const minQuantity = body.minQuantity !== undefined ? (parseInt(body.minQuantity, 10) || 0) : (existing?.min_quantity ?? 3);

  await env.DB.prepare(`
    INSERT INTO inventory (product_id, user_id, quantity, min_quantity, updated_at)
    VALUES (?, ?, ?, ?, datetime('now'))
    ON CONFLICT(product_id) DO UPDATE SET quantity=excluded.quantity, min_quantity=excluded.min_quantity, updated_at=datetime('now')
  `).bind(productId, userId, quantity, minQuantity).run();

  const row = await env.DB.prepare('SELECT * FROM inventory WHERE product_id = ?').bind(productId).first();
  return json(inventoryFromRow(row));
}
