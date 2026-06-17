// ═══════════════════════════════════════════════════════════
// ROUTES-AUTH (Worker) — /auth/register, /auth/login,
// /auth/logout, /auth/me.
//
// Login simples por e-mail/senha, sem verificação de e-mail
// (conforme decidido). Cada usuário tem seus próprios dados
// (products, inventory, etc.) isolados por user_id.
// ═══════════════════════════════════════════════════════════

import { hashPassword, verifyPassword, generateSessionToken, sessionExpiry, generateId, getUserIdFromRequest } from './auth.js';
import { json, badRequest, unauthorized } from './http.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function handleAuthRoutes(request, env, path) {
  if (path === '/auth/register' && request.method === 'POST') return register(request, env);
  if (path === '/auth/login' && request.method === 'POST') return login(request, env);
  if (path === '/auth/logout' && request.method === 'POST') return logout(request, env);
  if (path === '/auth/me' && request.method === 'GET') return me(request, env);
  return null; // não é uma rota de auth
}

async function register(request, env) {
  let body;
  try { body = await request.json(); } catch { return badRequest('JSON inválido.'); }

  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const name = String(body.name || '').trim();

  if (!EMAIL_RE.test(email)) return badRequest('E-mail inválido.');
  if (password.length < 6) return badRequest('A senha deve ter pelo menos 6 caracteres.');

  const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
  if (existing) return badRequest('Este e-mail já está cadastrado.');

  const id = generateId('usr_');
  const passwordHash = await hashPassword(password);

  // quem se cadastra pelo formulário público sempre é o "dono" da
  // própria conta — role/owner_id/permissions/active usam os
  // valores padrão do schema ('owner', vazio, '[]', 1).
  await env.DB.prepare('INSERT INTO users (id, email, password_hash, name) VALUES (?, ?, ?, ?)')
    .bind(id, email, passwordHash, name).run();

  const { token } = await createSession(env, id);
  return json({ token, user: { id, email, name, role: 'owner', permissions: [] } }, 201);
}

async function login(request, env) {
  let body;
  try { body = await request.json(); } catch { return badRequest('JSON inválido.'); }

  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');

  const user = await env.DB.prepare(
    'SELECT id, email, name, password_hash, role, permissions, active FROM users WHERE email = ?'
  ).bind(email).first();
  if (!user) return unauthorized('E-mail ou senha incorretos.');

  const ok = await verifyPassword(password, user.password_hash);
  if (!ok) return unauthorized('E-mail ou senha incorretos.');

  if (!user.active) return unauthorized('Sua conta foi desativada. Fale com o administrador.');

  const { token } = await createSession(env, user.id);
  return json({
    token,
    user: { id: user.id, email: user.email, name: user.name, role: user.role, permissions: safeParsePerms(user.permissions) },
  });
}

async function logout(request, env) {
  const auth = request.headers.get('Authorization') || '';
  const m = /^Bearer\s+(.+)$/.exec(auth);
  if (m) {
    await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(m[1].trim()).run();
  }
  return json({ ok: true });
}

async function me(request, env) {
  const userId = await getUserIdFromRequest(request, env);
  if (!userId) return unauthorized('Sessão inválida ou expirada.');

  const user = await env.DB.prepare('SELECT id, email, name, role, permissions FROM users WHERE id = ?').bind(userId).first();
  if (!user) return unauthorized('Usuário não encontrado.');

  return json({
    user: { id: user.id, email: user.email, name: user.name, role: user.role, permissions: safeParsePerms(user.permissions) },
  });
}

async function createSession(env, userId) {
  const token = generateSessionToken();
  const expiresAt = sessionExpiry();
  await env.DB.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(token, userId, expiresAt).run();
  return { token, expiresAt };
}

function safeParsePerms(raw) {
  try { return JSON.parse(raw || '[]'); } catch { return []; }
}
