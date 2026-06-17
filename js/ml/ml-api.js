// ═══════════════════════════════════════════════════════════
// ML-API — cliente HTTP base que fala com o Worker Cloudflare.
//
// Migração 1:1 de mlRequest() / mlFetch() do v19.
// NÃO altera o contrato com o Worker (rotas, headers, refresh
// automático em 401) — apenas reorganiza o código em módulo.
// ═══════════════════════════════════════════════════════════

import { getWorkerUrl, workerConfigured } from '../core/config.js';
import { getToken, getRefreshToken, setTokens } from '../auth/session.js';
import { saveAuth } from '../core/storage.js';
import { setStatus, showConfigWarning } from '../ui/toast.js';
import { CID, RURI } from '../core/constants.js';

/**
 * Faz uma requisição direta ao Worker (sem injetar Authorization).
 * Usado para /oauth/token e para endpoints públicos como domain_discovery.
 */
export async function mlRequest(path, opts = {}) {
  if (!workerConfigured()) {
    setStatus('err', 'Configure a <b>WORKER_URL</b> em Configurações antes de prosseguir.');
    showConfigWarning(true);
    throw new Error('WORKER_URL não configurada.');
  }
  return fetch(`${getWorkerUrl()}${path}`, opts);
}

/**
 * Faz uma requisição autenticada (Bearer token).
 * Em caso de 401, tenta renovar o token automaticamente uma vez
 * e repete a chamada (mesmo comportamento do v19).
 */
export async function mlFetch(path, opts = {}) {
  opts.headers = { ...(opts.headers || {}), Authorization: 'Bearer ' + getToken() };
  let r = await mlRequest(path, opts);
  if (r.status === 401 && getRefreshToken()) {
    await renovarToken(getRefreshToken());
    opts.headers.Authorization = 'Bearer ' + getToken();
    r = await mlRequest(path, opts);
  }
  return r;
}

/**
 * Renova o access_token usando o refresh_token salvo.
 * Retorna true/false (sucesso) — quem chama decide o que fazer.
 */
export async function renovarToken(rf) {
  try {
    const r = await mlRequest('/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', client_id: CID, refresh_token: rf })
    });
    const d = await r.json();
    if (!d.access_token) throw new Error('Sessão expirada');
    setTokens(d.access_token, d.refresh_token);
    await saveAuth(d);
    return true;
  } catch (e) {
    return false;
  }
}

/**
 * Troca o "code" de autorização por access_token/refresh_token.
 */
export async function trocarCodigoPorToken(code) {
  const r = await mlRequest('/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', client_id: CID, code, redirect_uri: RURI })
  });
  return r.json();
}
