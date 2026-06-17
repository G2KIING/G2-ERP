// ═══════════════════════════════════════════════════════════
// HELPERS (Worker) — utilitários compartilhados pelas rotas /api.
// ═══════════════════════════════════════════════════════════

export { generateId } from './auth.js';

/** Gera o próximo SKU sequencial (HAY-0001, HAY-0002, ...) para o usuário. */
export async function nextSkuFor(env, userId) {
  const { results } = await env.DB.prepare('SELECT sku FROM products WHERE user_id = ?').bind(userId).all();
  let max = 0;
  for (const row of results) {
    const m = /HAY-(\d+)/.exec(row.sku || '');
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return `HAY-${(max + 1).toString().padStart(4, '0')}`;
}

/** Data/hora atual no padrão pt-BR (para movements). */
export function nowParts() {
  const d = new Date();
  return {
    iso: d.toISOString(),
    date: d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
    time: d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }),
  };
}
