// ═══════════════════════════════════════════════════════════
// API-CLIENT — cliente HTTP para o backend do G2-ERP (Worker + D1).
//
// Gerencia o token de sessão do G2-ERP (separado do token OAuth do
// Mercado Livre — ver js/auth/session.js) e expõe um fetch genérico
// usado por core/database.js para todas as operações de dados.
//
// O token de sessão é guardado em localStorage (apenas o token —
// um valor opaco, não a senha) para persistir entre recarregamentos
// da página.
// ═══════════════════════════════════════════════════════════

import { getWorkerUrl, workerConfigured } from './config.js';

const TOKEN_KEY = 'g2erp_session_token';
const USER_KEY = 'g2erp_user';

let _token = null;
let _user = null;

export function getSessionToken() {
  if (_token) return _token;
  try { _token = localStorage.getItem(TOKEN_KEY); } catch { _token = null; }
  return _token;
}

export function getCurrentUser() {
  if (_user) return _user;
  try {
    const raw = localStorage.getItem(USER_KEY);
    _user = raw ? JSON.parse(raw) : null;
  } catch { _user = null; }
  return _user;
}

export function setSession(token, user) {
  _token = token;
  _user = user;
  try {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch { /* navegação privada etc. — sessão continua válida em memória */ }
}

export function clearSession() {
  _token = null;
  _user = null;
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch { /* silencioso */ }
}

export function isLoggedIn() {
  return !!getSessionToken();
}

/** true se o usuário logado é o dono da conta (não um funcionário). */
export function isOwner() {
  const user = getCurrentUser();
  return !!user && user.role === 'owner';
}

/**
 * Verifica se o usuário logado tem uma permissão específica.
 * O dono da conta sempre tem acesso total. Funcionários só têm
 * o que foi liberado pra eles no Painel ADM.
 */
export function hasPermission(permKey) {
  const user = getCurrentUser();
  if (!user) return false;
  if (user.role === 'owner') return true;
  return Array.isArray(user.permissions) && user.permissions.includes(permKey);
}

/**
 * Erro especial lançado quando a API responde 401 — sessão inválida
 * ou expirada. js/app.js escuta esse tipo de erro para redirecionar
 * ao login.
 */
export class AuthError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AuthError';
  }
}

/**
 * Faz uma requisição autenticada ao backend do G2-ERP.
 * @param {string} path - ex: '/api/products'
 * @param {RequestInit} [opts]
 * @returns {Promise<any>} corpo da resposta já parseado como JSON
 *   (ou null para respostas vazias).
 */
export async function apiFetch(path, opts = {}) {
  if (!workerConfigured()) {
    throw new Error('Worker não configurado. Configure a URL em Configurações.');
  }

  const headers = { ...(opts.headers || {}) };
  const token = getSessionToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opts.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${getWorkerUrl()}${path}`, { ...opts, headers });

  if (res.status === 401) {
    clearSession();
    let msg = 'Sessão expirada. Faça login novamente.';
    try { const d = await res.json(); if (d.error) msg = d.error; } catch { /* ignore */ }
    throw new AuthError(msg);
  }

  if (res.status === 204) return null;

  let data = null;
  try { data = await res.json(); } catch { /* resposta sem corpo */ }

  if (!res.ok) {
    throw new Error((data && data.error) || `Erro ${res.status} ao acessar ${path}`);
  }

  return data;
}

// ─────────────────────────────────────────
// AUTENTICAÇÃO DO G2-ERP (e-mail/senha, separado do OAuth do ML)
// ─────────────────────────────────────────

export async function registerAccount(email, password, name) {
  const data = await apiFetchPublic('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password, name }),
  });
  setSession(data.token, data.user);
  return data.user;
}

export async function loginAccount(email, password) {
  const data = await apiFetchPublic('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setSession(data.token, data.user);
  return data.user;
}

export async function logoutAccount() {
  try {
    await apiFetch('/auth/logout', { method: 'POST' });
  } catch { /* mesmo se falhar, limpamos local */ }
  clearSession();
}

export async function fetchCurrentUser() {
  const data = await apiFetch('/auth/me');
  return data.user;
}

/** Apaga todos os dados do mini-ERP do usuário logado (produtos, estoque, movimentações, anúncios, vendas, estoque virtual). Não afeta login nem sessão ML. */
export async function wipeUserData() {
  await apiFetch('/api/wipe', { method: 'POST' });
}

/** Fetch para rotas /auth/* que não exigem (ou ainda não têm) sessão. */
async function apiFetchPublic(path, opts = {}) {
  if (!workerConfigured()) {
    throw new Error('Worker não configurado. Configure a URL em Configurações.');
  }
  const headers = { ...(opts.headers || {}) };
  if (opts.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${getWorkerUrl()}${path}`, { ...opts, headers });
  let data = null;
  try { data = await res.json(); } catch { /* resposta sem corpo */ }
  if (!res.ok) throw new Error((data && data.error) || `Erro ${res.status}`);
  return data;
}
