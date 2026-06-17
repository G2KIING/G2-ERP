// ═══════════════════════════════════════════════════════════
// ROUTES-ML-AUTH (Worker) — /api/ml-auth
//
// Substitui a store "auth" do IndexedDB (saveAuth/loadAuth/
// clearAuth do v19/core/storage.js). Guarda o access_token e
// refresh_token do Mercado Livre vinculados ao usuário do G2-ERP
// logado — assim a sessão ML acompanha o usuário entre PCs.
//
//  GET    /api/ml-auth  -> retorna {access_token, refresh_token, ...} ou null
//  PUT    /api/ml-auth  -> salva (corpo = resposta completa do /oauth/token)
//  DELETE /api/ml-auth  -> limpa (desconectar)
// ═══════════════════════════════════════════════════════════

import { json, badRequest } from './http.js';

export async function handleMlAuthRoutes(request, env, path, userId) {
  if (path !== '/api/ml-auth') return null;

  if (request.method === 'GET') return getMlAuth(env, userId);
  if (request.method === 'PUT') return setMlAuth(request, env, userId);
  if (request.method === 'DELETE') return clearMlAuth(env, userId);

  return null;
}

async function getMlAuth(env, userId) {
  const row = await env.DB.prepare('SELECT raw_json FROM ml_auth WHERE user_id = ?').bind(userId).first();
  if (!row || !row.raw_json) return json(null);
  try {
    return json(JSON.parse(row.raw_json));
  } catch {
    return json(null);
  }
}

async function setMlAuth(request, env, userId) {
  let body;
  try { body = await request.json(); } catch { return badRequest('JSON inválido.'); }

  await env.DB.prepare(`
    INSERT INTO ml_auth (user_id, access_token, refresh_token, raw_json, updated_at)
    VALUES (?, ?, ?, ?, datetime('now'))
    ON CONFLICT(user_id) DO UPDATE SET
      access_token=excluded.access_token, refresh_token=excluded.refresh_token,
      raw_json=excluded.raw_json, updated_at=datetime('now')
  `).bind(userId, body.access_token || null, body.refresh_token || null, JSON.stringify(body)).run();

  return json({ ok: true });
}

async function clearMlAuth(env, userId) {
  await env.DB.prepare('DELETE FROM ml_auth WHERE user_id = ?').bind(userId).run();
  return json({ ok: true });
}
