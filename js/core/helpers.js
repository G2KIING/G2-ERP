// ═══════════════════════════════════════════════════════════
// HELPERS — utilitários genéricos usados em vários módulos
// ═══════════════════════════════════════════════════════════

/** Atalho para document.getElementById */
export function $(id) {
  return document.getElementById(id);
}

/** Atalho para querySelector */
export function $$(sel, root = document) {
  return root.querySelector(sel);
}

/** Gera um ID interno único (timestamp + random) */
export function genId(prefix = 'HAY') {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

/** Gera o próximo SKU sequencial no formato HAY-0001 */
export function nextSku(existingSkus = []) {
  let max = 0;
  for (const sku of existingSkus) {
    const m = /HAY-(\d+)/.exec(sku || '');
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  const next = (max + 1).toString().padStart(4, '0');
  return `HAY-${next}`;
}

/** Formata número como moeda BRL */
export function formatBRL(value) {
  const n = parseFloat(value) || 0;
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** Formata data/hora atual no padrão pt-BR */
export function nowParts() {
  const d = new Date();
  return {
    iso: d.toISOString(),
    date: d.toLocaleDateString('pt-BR'),
    time: d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
  };
}

/** Calcula a margem percentual entre custo e venda */
export function calcMargin(custo, venda) {
  const c = parseFloat(custo) || 0;
  const v = parseFloat(venda) || 0;
  if (c <= 0) return 0;
  return ((v - c) / c) * 100;
}

/** Escapa HTML para evitar injeção em templates */
export function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

/** Debounce simples */
export function debounce(fn, wait = 300) {
  let t = null;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

/** Converte um File em DataURL (usado no upload de fotos) */
export function fileToDataURL(file) {
  return new Promise((resolve, reject) => {
    const rd = new FileReader();
    rd.onload = e => resolve(e.target.result);
    rd.onerror = reject;
    rd.readAsDataURL(file);
  });
}

/** Exporta um array de objetos como CSV e baixa o arquivo (Módulo 9) */
export function exportCSV(filename, rows) {
  if (!rows || !rows.length) return;
  const headers = Object.keys(rows[0]);
  const lines = [headers.join(';')];
  for (const row of rows) {
    lines.push(headers.map(h => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(';'));
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}
