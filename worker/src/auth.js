// ═══════════════════════════════════════════════════════════
// AUTH (Worker) — hash de senha e gerenciamento de sessão.
//
// Sem dependências externas (apenas Web Crypto, disponível
// nativamente no runtime do Cloudflare Workers).
//
// Senha: PBKDF2-SHA256 com salt aleatório, 100k iterações.
// Sessão: token opaco aleatório (32 bytes), armazenado em D1
// com data de expiração (30 dias). Sem verificação de e-mail
// por agora — login funciona imediatamente após o cadastro.
// ═══════════════════════════════════════════════════════════

const PBKDF2_ITERATIONS = 100000;
const SESSION_DAYS = 30;

function toHex(buffer) {
  return [...new Uint8Array(buffer)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
  return bytes;
}

function randomHex(byteLength) {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

/** Gera um hash "salt:hash" para a senha informada. */
export async function hashPassword(password) {
  const salt = randomHex(16);
  const hash = await pbkdf2(password, salt);
  return `${salt}:${hash}`;
}

/** Verifica se a senha informada corresponde ao hash salvo. */
export async function verifyPassword(password, stored) {
  const [salt, hash] = (stored || '').split(':');
  if (!salt || !hash) return false;
  const candidate = await pbkdf2(password, salt);
  return timingSafeEqual(candidate, hash);
}

async function pbkdf2(password, saltHex) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: fromHex(saltHex), iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return toHex(derived);
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return result === 0;
}

/** Gera um novo token de sessão opaco. */
export function generateSessionToken() {
  return randomHex(32);
}

export function sessionExpiry() {
  const d = new Date();
  d.setDate(d.getDate() + SESSION_DAYS);
  return d.toISOString();
}

export function generateId(prefix = '') {
  return `${prefix}${randomHex(16)}`;
}

/**
 * Resolve o usuário autenticado a partir do header Authorization: Bearer <token>.
 * Retorna o user_id ou null. Remove sessões expiradas encontradas.
 * Também bloqueia contas desativadas (active = 0) — mesmo com uma
 * sessão antiga ainda válida, o funcionário desativado pelo dono
 * não consegue mais usar nenhuma rota.
 */
export async function getUserIdFromRequest(request, env) {
  const auth = request.headers.get('Authorization') || '';
  const m = /^Bearer\s+(.+)$/.exec(auth);
  if (!m) return null;
  const token = m[1].trim();
  if (!token) return null;

  const row = await env.DB.prepare(`
    SELECT sessions.user_id AS user_id, sessions.expires_at AS expires_at, users.active AS active
    FROM sessions JOIN users ON users.id = sessions.user_id
    WHERE sessions.token = ?
  `).bind(token).first();
  if (!row) return null;

  if (new Date(row.expires_at) < new Date()) {
    await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
    return null;
  }
  if (row.active === 0) return null;

  return row.user_id;
}

/**
 * Resolve o "dono dos dados" para um usuário logado: se for um
 * funcionário (tem owner_id preenchido), retorna o id de quem criou
 * o login dela; se for o próprio dono da conta, retorna o próprio id.
 * É isso que faz produtos, estoque e a conexão com o Mercado Livre
 * serem os MESMOS para o dono e para a equipe dele.
 */
export async function resolveDataOwner(env, userId) {
  const row = await env.DB.prepare('SELECT owner_id FROM users WHERE id = ?').bind(userId).first();
  if (!row) return userId;
  return row.owner_id || userId;
}

/** Retorna os dados (role, permissões, status) do usuário logado pelo id. */
export async function getUserById(env, userId) {
  return env.DB.prepare(
    'SELECT id, email, name, role, owner_id, permissions, active FROM users WHERE id = ?'
  ).bind(userId).first();
}

/**
 * Verifica se um usuário (já carregado via getUserById) tem uma
 * permissão específica. O dono da conta sempre tem acesso total.
 * Usado a partir da Fase 2, quando as ações passarem a checar
 * permissão antes de executar (hoje só a Fase 1 — banco + criação
 * de funcionário — está pronta).
 */
export function hasPermission(user, permKey) {
  if (!user) return false;
  if (user.role === 'owner') return true;
  try {
    return JSON.parse(user.permissions || '[]').includes(permKey);
  } catch {
    return false;
  }
}
