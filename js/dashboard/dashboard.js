// ═══════════════════════════════════════════════════════════
// DASHBOARD — Módulo 1: resumo geral da operação.
//
// Cards: produtos cadastrados, estoque total, estoque baixo,
// anúncios ativos, anúncios pausados, vendas do dia, vendas do
// mês, faturamento do mês. Também inclui gráficos preparados
// para uso futuro (charts.js).
// ═══════════════════════════════════════════════════════════

import { computeMetrics } from './metrics.js';
import { barChartSVG, lastNDays } from './charts.js';
import { kpiCard } from '../ui/tables.js';
import { formatBRL } from '../core/helpers.js';

const ICONS = {
  products: '📦', stock: '📊', low: '⚠️', adsOn: '🟢', adsOff: '⏸️',
  salesDay: '🛒', salesMonth: '📅', revenue: '💰',
};

export async function renderDashboard() {
  const container = document.getElementById('page-dashboard');
  const m = await computeMetrics();

  container.innerHTML = `
    <div class="sey">Mini ERP</div>
    <div class="sti">Dashboard</div>
    <div class="sde">Resumo geral da operação Hayai Motos.</div>

    <div class="kpi-grid">
      ${kpiCard('Produtos cadastrados', m.produtosCadastrados, ICONS.products)}
      ${kpiCard('Estoque total', m.estoqueTotal, ICONS.stock)}
      ${kpiCard('Estoque baixo', m.estoqueBaixo, ICONS.low)}
      ${kpiCard('Anúncios ativos', m.anunciosAtivos, ICONS.adsOn)}
      ${kpiCard('Anúncios pausados', m.anunciosPausados, ICONS.adsOff)}
      ${kpiCard('Vendas do dia', m.vendasHoje, ICONS.salesDay)}
      ${kpiCard('Vendas do mês', m.vendasMes, ICONS.salesMonth)}
      ${kpiCard('Faturamento do mês', formatBRL(m.faturamentoMes), ICONS.revenue)}
    </div>

    <div class="card">
      <div class="cttl">Estoque por status</div>
      ${barChartSVG([
        { label: 'OK', value: Math.max(m.produtosCadastrados - m.estoqueBaixo, 0) },
        { label: 'Baixo', value: m.estoqueBaixo },
      ], { color: 'var(--green)' })}
    </div>

    <div class="card">
      <div class="cttl">Vendas — últimos 7 dias (preparado para uso futuro)</div>
      ${barChartSVG(lastNDays(7).map(label => ({ label, value: 0 })), { color: 'var(--blue)' })}
    </div>`;
}
