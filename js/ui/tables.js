// ═══════════════════════════════════════════════════════════
// TABLES — helper para renderizar tabelas simples e badges de
// status, reutilizado por Produtos, Estoque, Movimentações,
// Anúncios e Relatórios.
// ═══════════════════════════════════════════════════════════

import { escapeHtml } from '../core/helpers.js';

/**
 * Renderiza uma tabela HTML simples.
 * @param {string[]} columns - títulos das colunas (HTML cru permitido —
 *   use escapeHtml no chamador se for texto vindo do usuário)
 * @param {Array<Array<string>>} rows - linhas já formatadas em HTML
 * @param {string} [emptyMsg]
 */
export function renderTable(columns, rows, emptyMsg = 'Nenhum registro encontrado.') {
  if (!rows.length) {
    return `<div class="table-empty">${escapeHtml(emptyMsg)}</div>`;
  }
  const thead = `<tr>${columns.map(c => `<th>${c}</th>`).join('')}</tr>`;
  const tbody = rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('');
  return `<table class="data-table"><thead>${thead}</thead><tbody>${tbody}</tbody></table>`;
}

/** Badge colorido de status (Ativo/Inativo, active/paused, etc.) */
export function statusBadge(status) {
  const map = {
    'Ativo': 'badge-ok', 'active': 'badge-ok',
    'Inativo': 'badge-mu', 'paused': 'badge-warn', 'closed': 'badge-err',
    'Estoque baixo': 'badge-warn', 'Sem estoque': 'badge-err', 'OK': 'badge-ok',
  };
  const cls = map[status] || 'badge-mu';
  return `<span class="badge ${cls}">${escapeHtml(status)}</span>`;
}

/** Card de KPI usado no Dashboard */
export function kpiCard(label, value, icon = '') {
  return `
    <div class="kpi-card">
      <div class="kpi-icon">${icon}</div>
      <div class="kpi-info">
        <div class="kpi-value">${escapeHtml(String(value))}</div>
        <div class="kpi-label">${escapeHtml(label)}</div>
      </div>
    </div>`;
}
