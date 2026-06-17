// ═══════════════════════════════════════════════════════════
// ROUTES-MOVEMENTS-ADS (Worker) — /api/movements, /api/ads
//
//  GET  /api/movements        -> histórico (mais recentes primeiro)
//  POST /api/movements        -> registra movimentação
//
//  GET    /api/ads            -> lista anúncios vinculados
//  POST   /api/ads            -> cria/atualiza vínculo (upsert por ml_id)
//  PUT    /api/ads/:mlId       -> atualiza campos (ex: quantity após sync)
// ═══════════════════════════════════════════════════════════

import { json, badRequest, notFound } from './http.js';
import { movementFromRow, adFromRow } from './mappers.js';
import { nowParts } from './helpers.js';

export async function handleMovementsAdsRoutes(request, env, path, userId) {
  if (path === '/api/movements') {
    if (request.method === 'GET') return listMovements(env, userId);
    if (request.method === 'POST') return createMovement(request, env, userId);
  }

  if (path === '/api/ads' || path.startsWith('/api/ads/')) {
    const mlId = path === '/api/ads' ? null : decodeURIComponent(path.slice('/api/ads/'.length));

    if (!mlId) {
      if (request.method === 'GET') return listAds(env, userId);
      if (request.method === 'POST') return upsertAd(request, env, userId);
    } else {
      if (request.method === 'PUT') return updateAd(request, env, userId, mlId);
    }
  }

  return null;
}

// ─────────────────────────────────────────
// MOVEMENTS
// ─────────────────────────────────────────

async function listMovements(env, userId) {
  const { results } = await env.DB.prepare('SELECT * FROM movements WHERE user_id = ? ORDER BY date_iso DESC').bind(userId).all();
  return json(results.map(movementFromRow));
}

async function createMovement(request, env, userId) {
  let body;
  try { body = await request.json(); } catch { return badRequest('JSON inválido.'); }

  if (!body.tipo || body.quantidade === undefined) return badRequest('Informe tipo e quantidade.');

  const { iso, date, time } = nowParts();

  const r = await env.DB.prepare(`
    INSERT INTO movements (user_id, product_id, sku, tipo, quantidade, motivo, observacao, usuario, date, time, date_iso)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    userId, body.productId || null, body.sku || null, body.tipo,
    parseInt(body.quantidade, 10) || 0, body.motivo || '', body.observacao || '',
    body.usuario || '', date, time, iso
  ).run();

  const row = await env.DB.prepare('SELECT * FROM movements WHERE id = ?').bind(r.meta.last_row_id).first();
  return json(movementFromRow(row), 201);
}

// ─────────────────────────────────────────
// ADS
// ─────────────────────────────────────────

async function listAds(env, userId) {
  const { results } = await env.DB.prepare('SELECT * FROM ads WHERE user_id = ?').bind(userId).all();
  return json(results.map(adFromRow));
}

async function upsertAd(request, env, userId) {
  let body;
  try { body = await request.json(); } catch { return badRequest('JSON inválido.'); }

  if (!body.mlId) return badRequest('Informe mlId.');

  await env.DB.prepare(`
    INSERT INTO ads (ml_id, user_id, sku, product_id, store_id, title, price, quantity, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(ml_id) DO UPDATE SET
      sku=excluded.sku, product_id=excluded.product_id, store_id=excluded.store_id,
      title=excluded.title, price=excluded.price, quantity=excluded.quantity,
      status=excluded.status
  `).bind(
    String(body.mlId), userId, body.sku || '', body.productId || '', body.storeId || null,
    body.title || '', body.price ?? 0, body.quantity ?? 0, body.status || 'active',
    body.createdAt || new Date().toISOString()
  ).run();

  const row = await env.DB.prepare('SELECT * FROM ads WHERE ml_id = ?').bind(String(body.mlId)).first();
  return json(adFromRow(row), 201);
}

async function updateAd(request, env, userId, mlId) {
  let body;
  try { body = await request.json(); } catch { return badRequest('JSON inválido.'); }

  const existing = await env.DB.prepare('SELECT ml_id FROM ads WHERE user_id = ? AND ml_id = ?').bind(userId, mlId).first();
  if (!existing) return notFound('Anúncio não encontrado.');

  const fields = [];
  const values = [];
  for (const [key, col] of [['sku', 'sku'], ['quantity', 'quantity'], ['price', 'price'], ['status', 'status'], ['storeId', 'store_id'], ['title', 'title']]) {
    if (body[key] !== undefined) { fields.push(`${col} = ?`); values.push(body[key]); }
  }
  if (!fields.length) return badRequest('Nenhum campo para atualizar.');

  await env.DB.prepare(`UPDATE ads SET ${fields.join(', ')} WHERE ml_id = ?`).bind(...values, mlId).run();

  const row = await env.DB.prepare('SELECT * FROM ads WHERE ml_id = ?').bind(mlId).first();
  return json(adFromRow(row));
}
