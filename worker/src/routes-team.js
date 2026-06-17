// ═══════════════════════════════════════════════════════════
// ROUTES-TEAM (Worker) — /api/team
//
// Painel ADM: o "dono" da conta (role = 'owner') cria, lista,
// edita e desativa contas de funcionários (role = 'staff').
// Funcionários compartilham os mesmos dados do dono (produtos,
// estoque, conexão com o Mercado Livre etc.) — o vínculo é feito
// por users.owner_id, resolvido em auth.js (resolveDataOwner) e
// usado pelas demais rotas em index.js.
//
// IMPORTANTE: estas rotas recebem o userId de quem está LOGADO de
// verdade (não o "dono dos dados" resolvido) — é justamente aqui
// que se decide se essa pessoa é o dono ou não. Um funcionário
// nunca chega a entrar nestas funções: a checagem de role abaixo
// devolve 401 antes de qualquer leitura/escrita na tabela users.
// ═══════════════════════════════════════════════════════════

import { hashPassword, generateId, getUserById } from './auth.js';
import { json, badRequest, unauthorized, notFound } from './http.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function handleTeamRoutes(request, env, path, userId) {
  if (path !== '/api/team' && !/^\/api\/team\/[^/]+$/.test(path)) return null;

  const requester = await getUserById(env, userId);
  if (!requester || requester.role !== 'owner') {
    return unauthorized('Apenas o dono da conta pode gerenciar a equipe.');
  }

  if (path === '/api/team') {
    if (request.method === 'GET') return listTeam(env, userId);
    if (request.method === 'POST') return createTeamMember(request, env, userId);
  }

  const m = /^\/api\/team\/([^/]+)$/.exec(path);
  if (m) {
    const targetId = m[1];
    if (request.method === 'PUT') return updateTeamMember(request, env, userId, targetId);
    if (request.method === 'DELETE') return removeTeamMember(env, userId, targetId);
  }

  return null;
}

// ─────────────────────────────────────────
// LISTAR
// ─────────────────────────────────────────

async function listTeam(env, ownerId) {
  const { results } = await env.DB.prepare(
    'SELECT id, email, name, active, permissions, created_at FROM users WHERE owner_id = ? ORDER BY created_at'
  ).bind(ownerId).all();

  return json({
    team: (results || []).map(r => ({
      id: r.id,
      email: r.email,
      name: r.name,
      active: !!r.active,
      permissions: safeParsePerms(r.permissions),
      createdAt: r.created_at,
    })),
  });
}

// ─────────────────────────────────────────
// CRIAR
// ─────────────────────────────────────────

async function createTeamMember(request, env, ownerId) {
  let body;
  try { body = await request.json(); } catch { return badRequest('JSON inválido.'); }

  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const name = String(body.name || '').trim();
  const permissions = Array.isArray(body.permissions) ? body.permissions : [];

  if (!EMAIL_RE.test(email)) return badRequest('E-mail inválido.');
  if (password.length < 6) return badRequest('A senha deve ter pelo menos 6 caracteres.');
  if (!name) return badRequest('Informe o nome do funcionário.');

  const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
  if (existing) return badRequest('Este e-mail já está cadastrado.');

  const id = generateId('usr_');
  const passwordHash = await hashPassword(password);

  await env.DB.prepare(`
    INSERT INTO users (id, email, password_hash, name, role, owner_id, permissions, active)
    VALUES (?, ?, ?, ?, 'staff', ?, ?, 1)
  `).bind(id, email, passwordHash, name, ownerId, JSON.stringify(permissions)).run();

  return json({ id, email, name, active: true, permissions }, 201);
}

// ─────────────────────────────────────────
// EDITAR (nome, permissões, ativo/inativo, redefinir senha)
// ─────────────────────────────────────────

async function updateTeamMember(request, env, ownerId, targetId) {
  const target = await env.DB.prepare('SELECT id FROM users WHERE id = ? AND owner_id = ?').bind(targetId, ownerId).first();
  if (!target) return notFound('Funcionário não encontrado.');

  let body;
  try { body = await request.json(); } catch { return badRequest('JSON inválido.'); }

  const fields = [];
  const values = [];

  if (body.name !== undefined) {
    fields.push('name = ?');
    values.push(String(body.name).trim());
  }
  if (body.permissions !== undefined) {
    fields.push('permissions = ?');
    values.push(JSON.stringify(Array.isArray(body.permissions) ? body.permissions : []));
  }
  if (body.active !== undefined) {
    fields.push('active = ?');
    values.push(body.active ? 1 : 0);
  }
  if (body.password) {
    if (String(body.password).length < 6) return badRequest('A senha deve ter pelo menos 6 caracteres.');
    fields.push('password_hash = ?');
    values.push(await hashPassword(String(body.password)));
  }

  if (!fields.length) return badRequest('Nada para atualizar.');

  await env.DB.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).bind(...values, targetId).run();
  return json({ ok: true });
}

// ─────────────────────────────────────────
// REMOVER
// ─────────────────────────────────────────

async function removeTeamMember(env, ownerId, targetId) {
  const target = await env.DB.prepare('SELECT id FROM users WHERE id = ? AND owner_id = ?').bind(targetId, ownerId).first();
  if (!target) return notFound('Funcionário não encontrado.');

  await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(targetId).run();
  return json({ ok: true });
}

function safeParsePerms(raw) {
  try { return JSON.parse(raw || '[]'); } catch { return []; }
}
