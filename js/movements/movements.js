// ═══════════════════════════════════════════════════════════
// MOVEMENTS — Módulo 4: histórico completo de movimentações.
//
// Tipos: ENTRADA, SAÍDA, AJUSTE, DEVOLUÇÃO, PERDA, TRANSFERÊNCIA.
// Campos: data, hora, produto, SKU, quantidade, motivo, usuário,
// observação.
// ═══════════════════════════════════════════════════════════

import { TABLES, getAll, put } from '../core/database.js';
import { escapeHtml, exportCSV, nowParts } from '../core/helpers.js';
import { renderTable } from '../ui/tables.js';
import { MOVEMENT_TYPES } from '../core/constants.js';

/**
 * Registra uma movimentação no histórico. Chamado por
 * inventory.js, stock-sync.js e products.js (publicação inicial).
 */
export async function registrarMovimento({ productId, sku, tipo, quantidade, motivo = '', observacao = '', usuario = 'Sistema' }) {
  const { date, time, iso } = nowParts();
  const record = {
    productId, sku, tipo, quantidade,
    motivo, observacao, usuario,
    date, time, dateIso: iso,
  };
  await put(TABLES.MOVEMENTS, record);
  return record;
}

export async function listMovements() {
  const all = await getAll(TABLES.MOVEMENTS);
  // mais recentes primeiro
  return all.sort((a, b) => (b.dateIso || '').localeCompare(a.dateIso || ''));
}

const TYPE_LABELS = Object.fromEntries(MOVEMENT_TYPES.map(t => [t.id, t.label]));

// ─────────────────────────────────────────
// RENDER — tela de Movimentações (Módulo 4)
// ─────────────────────────────────────────

export async function renderMovements() {
  const container = document.getElementById('page-movements');
  const products = await getAll(TABLES.PRODUCTS);
  const nameMap = new Map(products.map(p => [p.id, p.nome]));
  const movements = await listMovements();

  const rows = movements.map(m => [
    escapeHtml(m.date), escapeHtml(m.time),
    escapeHtml(nameMap.get(m.productId) || '—'),
    escapeHtml(m.sku || '—'),
    `<span class="badge ${badgeClass(m.tipo)}">${escapeHtml(TYPE_LABELS[m.tipo] || m.tipo)}</span>`,
    String(m.quantidade),
    escapeHtml(m.motivo || '—'),
    escapeHtml(m.usuario || '—'),
    escapeHtml(m.observacao || ''),
  ]);

  container.innerHTML = `
    <div class="sey">Mini ERP</div>
    <div class="sti">Movimentações</div>
    <div class="sde">Histórico completo de entradas, saídas, ajustes e devoluções.</div>
    <div class="card">
      <div class="cttl" style="justify-content:space-between">
        <span>Histórico (${movements.length})</span>
        <button class="btn-sm" id="btnExportMov">Exportar CSV</button>
      </div>
      ${renderTable(['Data','Hora','Produto','SKU','Tipo','Qtd.','Motivo','Usuário','Observação'], rows, 'Nenhuma movimentação registrada ainda.')}
    </div>`;

  container.querySelector('#btnExportMov').onclick = () => {
    exportCSV('movimentacoes.csv', movements.map(m => ({
      data: m.date, hora: m.time, produto: nameMap.get(m.productId) || '', sku: m.sku,
      tipo: TYPE_LABELS[m.tipo] || m.tipo, quantidade: m.quantidade, motivo: m.motivo,
      usuario: m.usuario, observacao: m.observacao,
    })));
  };
}

function badgeClass(tipo) {
  if (tipo === 'ENTRADA' || tipo === 'DEVOLUCAO') return 'badge-ok';
  if (tipo === 'SAIDA' || tipo === 'PERDA') return 'badge-err';
  return 'badge-mu';
}
