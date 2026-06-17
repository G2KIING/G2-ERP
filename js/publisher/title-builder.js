// ═══════════════════════════════════════════════════════════
// TITLE-BUILDER — monta o título do anúncio (máx 60 chars) e
// atualiza a prévia visual (barra de progresso, contagem etc.)
// Migração 1:1 de buildTitulo() e updateTituloPreview() do v19.
// ═══════════════════════════════════════════════════════════

import { $ } from '../core/helpers.js';

export function buildTitulo() {
  const nome = ($('f-nome').value || '').trim().toUpperCase();
  const marca = ($('f-marca').value || '').trim().toUpperCase();
  if (!nome) return '';
  const jatem = marca && nome.includes(marca);
  let t = jatem ? nome : (nome + (marca ? ' ORIGINAL ' + marca : ''));
  if (t.length > 60) {
    const c = t.slice(0, 60);
    const u = c.lastIndexOf(' ');
    t = u > 35 ? c.slice(0, u) : c;
  }
  return t.trim();
}

export function updateTituloPreview() {
  const t = buildTitulo();
  const box = $('tBox');
  if (!t) {
    box.textContent = 'Aguardando nome da peça...';
    box.classList.add('empty');
    $('tFill').style.width = '0%';
    $('tChars').textContent = '0 / 60';
    $('tStatus').textContent = '';
    return;
  }
  box.textContent = t;
  box.classList.remove('empty');
  const n = t.length;
  const pct = Math.min((n / 60) * 100, 100);
  $('tFill').style.width = pct + '%';
  $('tFill').style.background = n > 55 ? 'var(--red)' : n > 45 ? 'var(--amber)' : 'var(--green)';
  $('tChars').textContent = n + ' / 60';
  const st = $('tStatus');
  st.textContent = n <= 60 ? '✓ OK' : '⚠ longo';
  st.style.color = n <= 60 ? 'var(--green)' : 'var(--red)';
}
