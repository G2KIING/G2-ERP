// ═══════════════════════════════════════════════════════════
// ERROR-LOG — armazena os erros recentes do sistema em
// localStorage para que possam ser consultados depois na aba
// "Erros", mesmo que o painel persistente já tenha sido fechado.
//
// Estrutura de cada erro:
//   {
//     id: number,            -- auto-incremento
//     timestamp: ISO string,
//     operacao: string,      -- ex: "Sincronização de estoque"
//     mensagem: string,      -- erro original (bruto)
//     titulo: string,        -- explicação amigável
//     explicacao: string,
//     solucao: string[],
//     resolvido: boolean,    -- usuário marcou como resolvido
//   }
//
// Limite: guarda os últimos 200 erros (FIFO).
// ═══════════════════════════════════════════════════════════

import { traduzirErroML } from '../ui/ml-error-panel.js';

const STORAGE_KEY = 'g2erp_error_log';
const MAX_ENTRIES = 200;

function loadAll() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveAll(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(-MAX_ENTRIES)));
  } catch {
    /* quota cheia ou navegação privada — ignora */
  }
}

/**
 * Registra um erro no log.
 * @param {string} operacao - ex: "Sincronização de estoque"
 * @param {string} mensagemBruta - erro original da API ML
 */
export function logError(operacao, mensagemBruta) {
  const info = traduzirErroML(mensagemBruta);
  const list = loadAll();
  const entry = {
    id: Date.now() + Math.random(),
    timestamp: new Date().toISOString(),
    operacao,
    mensagem: mensagemBruta,
    titulo: info.titulo,
    explicacao: info.explicacao,
    solucao: info.solucao,
    resolvido: false,
  };
  list.push(entry);
  saveAll(list);
  return entry;
}

/** Registra vários erros de uma vez (ex: batch de sincronização). */
export function logErrors(operacao, mensagens) {
  if (!mensagens || !mensagens.length) return;
  mensagens.forEach(m => logError(operacao, m));
}

export function listErrors({ apenasNaoResolvidos = false } = {}) {
  const list = loadAll().slice().reverse(); // mais recentes primeiro
  return apenasNaoResolvidos ? list.filter(e => !e.resolvido) : list;
}

export function countUnresolved() {
  return loadAll().filter(e => !e.resolvido).length;
}

export function markResolved(id, resolvido = true) {
  const list = loadAll();
  const i = list.findIndex(e => e.id === id);
  if (i >= 0) {
    list[i].resolvido = resolvido;
    saveAll(list);
  }
}

export function deleteError(id) {
  saveAll(loadAll().filter(e => e.id !== id));
}

export function clearAllErrors() {
  saveAll([]);
}
