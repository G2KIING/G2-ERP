// ═══════════════════════════════════════════════════════════
// CHARTS — gráficos simples (SVG inline, sem dependências) para
// o Dashboard. Preparado para uso futuro com mais dados de
// vendas/estoque ao longo do tempo.
// ═══════════════════════════════════════════════════════════

/**
 * Gera um mini gráfico de barras em SVG a partir de um array
 * de { label, value }.
 */
export function barChartSVG(data, { width = 320, height = 140, color = 'var(--or)' } = {}) {
  if (!data.length) {
    return `<div class="chart-empty">Sem dados suficientes para exibir o gráfico ainda.</div>`;
  }
  const max = Math.max(...data.map(d => d.value), 1);
  const barWidth = width / data.length;
  const bars = data.map((d, i) => {
    const h = (d.value / max) * (height - 24);
    const x = i * barWidth + barWidth * 0.15;
    const w = barWidth * 0.7;
    const y = height - 20 - h;
    return `
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${color}" />
      <text x="${x + w / 2}" y="${height - 6}" text-anchor="middle" font-size="9" fill="var(--mu)">${d.label}</text>`;
  }).join('');

  return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" xmlns="http://www.w3.org/2000/svg">${bars}</svg>`;
}

/**
 * Gera os últimos N dias (rótulos curtos) — útil para montar
 * séries de vendas diárias quando o módulo de vendas existir.
 */
export function lastNDays(n = 7) {
  const days = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }));
  }
  return days;
}
