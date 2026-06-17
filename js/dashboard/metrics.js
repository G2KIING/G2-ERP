// ═══════════════════════════════════════════════════════════
// METRICS — calcula os números exibidos nos cards do Dashboard.
// ═══════════════════════════════════════════════════════════

import { TABLES, getAll } from '../core/database.js';

export async function computeMetrics() {
  const [products, inventories, ads, sales] = await Promise.all([
    getAll(TABLES.PRODUCTS),
    getAll(TABLES.INVENTORY),
    getAll(TABLES.ADS),
    getAll(TABLES.SALES),
  ]);

  const invMap = new Map(inventories.map(i => [i.productId, i]));

  let estoqueTotal = 0, estoqueBaixo = 0;
  for (const p of products) {
    const inv = invMap.get(p.id) || { quantity: 0, minQuantity: 3 };
    estoqueTotal += inv.quantity;
    if (inv.quantity <= inv.minQuantity) estoqueBaixo++;
  }

  const anunciosAtivos = ads.filter(a => a.status === 'active').length;
  const anunciosPausados = ads.filter(a => a.status === 'paused').length;

  const todayStr = new Date().toLocaleDateString('pt-BR');
  const monthStr = new Date().toISOString().slice(0, 7); // YYYY-MM

  const vendasHoje = sales.filter(s => s.date === todayStr).length;
  const vendasMes = sales.filter(s => (s.dateIso || '').startsWith(monthStr)).length;
  const faturamentoMes = sales
    .filter(s => (s.dateIso || '').startsWith(monthStr))
    .reduce((sum, s) => sum + (parseFloat(s.total) || 0), 0);

  return {
    produtosCadastrados: products.length,
    estoqueTotal,
    estoqueBaixo,
    anunciosAtivos,
    anunciosPausados,
    vendasHoje,
    vendasMes,
    faturamentoMes,
  };
}
