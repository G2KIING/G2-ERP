// ═══════════════════════════════════════════════════════════
// CONFIG — configurações editáveis pelo usuário (Worker URL etc.)
// Antes era uma const fixa no topo do HTML; agora vive aqui e
// também pode ser sobrescrita em runtime pela tela de Configurações
// (Módulo 11), persistida via core/storage.js.
// ═══════════════════════════════════════════════════════════

import { getSetting, setSetting } from './storage.js';

// ⚠️ Valor padrão — pode ser sobrescrito em Configurações > Worker Cloudflare
const DEFAULT_WORKER_URL = 'https://g2-erp.patrickdyck20.workers.dev';

let _workerUrl = null;

/**
 * Retorna a URL do Worker configurada (override salvo > default).
 * Lê do localStorage de forma síncrona após o primeiro init().
 */
export function getWorkerUrl() {
  if (_workerUrl !== null) return _workerUrl;
  return DEFAULT_WORKER_URL;
}

export function setWorkerUrl(url) {
  _workerUrl = (url || '').trim();
  setSetting('worker_url', _workerUrl);
}

export function workerConfigured() {
  const url = getWorkerUrl();
  return !!(url && !url.startsWith('SUA_URL') && url.trim().length > 0);
}

/**
 * Carrega configurações persistidas (chamar uma vez no boot do app).
 */
export async function initConfig() {
  const saved = await getSetting('worker_url');
  if (saved) _workerUrl = saved;
}
