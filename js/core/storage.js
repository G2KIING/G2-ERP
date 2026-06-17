// ═══════════════════════════════════════════════════════════
// STORAGE — persistência de sessão (auth) e configurações.
//
// As funções saveAuth/loadAuth/clearAuth são uma migração 1:1
// das funções homônimas do v19 (mesma store "auth", mesma SKEY,
// mesmo cache em window.__hayaiAuth). Isso garante que sessões
// já salvas no navegador dos usuários continuem funcionando.
// ═══════════════════════════════════════════════════════════

import { TABLES, put, getById, remove } from './database.js';
import { SKEY } from './constants.js';
import { AuthError } from './api-client.js';

// --- Sessão OAuth (compatível 100% com v19) ---

export async function saveAuth(data) {
  window.__hayaiAuth = data;
  try {
    await put(TABLES.AUTH, { k: SKEY, ...data });
  } catch (e) { /* silencioso, como no v19 */ }
}

export async function loadAuth() {
  if (window.__hayaiAuth) return window.__hayaiAuth;
  try {
    const result = await getById(TABLES.AUTH, SKEY);
    window.__hayaiAuth = result || null;
    return window.__hayaiAuth;
  } catch (e) {
    if (e instanceof AuthError) throw e; // sessão do G2-ERP expirou — quem chamou decide o que fazer
    return null;
  }
}

export async function clearAuth() {
  window.__hayaiAuth = null;
  try {
    await remove(TABLES.AUTH, SKEY);
  } catch (e) { /* silencioso */ }
}

// --- Configurações gerais (Módulo 11) ---

export async function getSetting(key) {
  try {
    const row = await getById(TABLES.SETTINGS, key);
    return row ? row.value : null;
  } catch (e) {
    return null;
  }
}

export async function setSetting(key, value) {
  try {
    await put(TABLES.SETTINGS, { key, value });
  } catch (e) { /* silencioso */ }
}

export async function getAllSettings() {
  const { getAll } = await import('./database.js');
  try {
    const rows = await getAll(TABLES.SETTINGS);
    const map = {};
    rows.forEach(r => map[r.key] = r.value);
    return map;
  } catch (e) {
    return {};
  }
}
