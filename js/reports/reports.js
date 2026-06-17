// ═══════════════════════════════════════════════════════════
// REPORTS — Módulo 9: estrutura para relatórios.
//
// Relatórios: Produtos, Estoque, Movimentações, Anúncios, Vendas.
// Exportação preparada: CSV (funcional), Excel/PDF (placeholders
// para implementação futura, conforme solicitado).
// ═══════════════════════════════════════════════════════════

import { TABLES, getAll } from '../core/database.js';
import { exportCSV, formatBRL, escapeHtml } from '../core/helpers.js';
import { renderTable } from '../ui/tables.js';
import { listMovements } from '../movements/movements.js';
import { toast } from '../ui/toast.js';

const REPORTS = [
  { id: 'products',  label: 'Produtos' },
  { id: 'inventory', label: 'Estoque' },
  { id: 'movements', label: 'Movimentações' },
  { id: 'ads',       label: 'Anúncios' },
  { id: 'sales',     label: 'Vendas' },
];

export async function renderReports() {
  const container = document.getElementById('page-reports');

  container.innerHTML = `
    <div class="sey">Mini ERP</div>
    <div class="sti">Relatórios</div>
    <div class="sde">Selecione um relatório para visualizar e exportar.</div>
    <div class="card">
      <div class="cttl">Relatórios disponíveis</div>
      <div class="report-list">
        ${REPORTS.map(r => `<button class="btn-sm report-btn" data-report="${r.id}">${r.label}</button>`).join('')}
      </div>
    </div>
    <div id="reportOutput"></div>`;

  container.querySelectorAll('[data-report]').forEach(btn => {
    btn.onclick = () => loadReport(btn.dataset.report);
  });
}

async function loadReport(id) {
  const out = document.getElementById('reportOutput');
  out.innerHTML = '<div class="card">Carregando...</div>';

  let columns = [], rows = [], data = [], filename = `${id}.csv`;

  if (id === 'products') {
    data = await getAll(TABLES.PRODUCTS);
    columns = ['SKU','Nome','Marca','Categoria','Custo','Venda','Status'];
    rows = data.map(p => [p.sku, escapeHtml(p.nome), escapeHtml(p.marca), escapeHtml(p.categoria), formatBRL(p.precoCusto), formatBRL(p.precoVenda), p.status]
      .map(escapeMaybe));
  } else if (id === 'inventory') {
    const products = await getAll(TABLES.PRODUCTS);
    const inventories = await getAll(TABLES.INVENTORY);
    const nameMap = new Map(products.map(p => [p.id, p]));
    data = inventories.map(i => ({ ...i, produto: nameMap.get(i.productId)?.nome, sku: nameMap.get(i.productId)?.sku }));
    columns = ['Produto','SKU','Quantidade','Qtd. mínima'];
    rows = data.map(i => [escapeHtml(i.produto || '—'), escapeHtml(i.sku || '—'), String(i.quantity), String(i.minQuantity)]);
  } else if (id === 'movements') {
    data = await listMovements();
    columns = ['Data','Hora','SKU','Tipo','Qtd.','Motivo'];
    rows = data.map(m => [m.date, m.time, escapeHtml(m.sku || '—'), m.tipo, String(m.quantidade), escapeHtml(m.motivo || '—')]);
  } else if (id === 'ads') {
    data = await getAll(TABLES.ADS);
    columns = ['Título','ID ML','SKU','Preço','Estoque','Status'];
    rows = data.map(a => [escapeHtml(a.title), String(a.mlId), escapeHtml(a.sku), formatBRL(a.price), String(a.quantity), a.status]);
  } else if (id === 'sales') {
    data = await getAll(TABLES.SALES);
    columns = ['Data','SKU','Quantidade','Total'];
    rows = data.map(s => [s.date || '—', escapeHtml(s.sku || '—'), String(s.quantity || 0), formatBRL(s.total)]);
  }

  out.innerHTML = `
    <div class="card">
      <div class="cttl" style="justify-content:space-between">
        <span>${REPORTS.find(r => r.id === id)?.label} (${data.length})</span>
        <div style="display:flex;gap:8px">
          <button class="btn-sm" id="btnCSV">Exportar CSV</button>
          <button class="btn-sm" id="btnExcel" title="Em breve">Exportar Excel</button>
          <button class="btn-sm" id="btnPDF" title="Em breve">Exportar PDF</button>
        </div>
      </div>
      ${renderTable(columns, rows, 'Nenhum dado disponível para este relatório ainda.')}
    </div>`;

  document.getElementById('btnCSV').onclick = () => {
    if (!data.length) { toast('Nada para exportar.', 'warn'); return; }
    const plainRows = data.map(d => stripForCSV(d));
    exportCSV(filename, plainRows);
  };
  document.getElementById('btnExcel').onclick = () => toast('Exportação Excel será adicionada em uma próxima atualização.', 'info');
  document.getElementById('btnPDF').onclick = () => toast('Exportação PDF será adicionada em uma próxima atualização.', 'info');
}

function escapeMaybe(v) { return v; }

/** Remove campos internos (ids longos) antes de exportar CSV */
function stripForCSV(obj) {
  const { id, productId, ...rest } = obj;
  return rest;
}
