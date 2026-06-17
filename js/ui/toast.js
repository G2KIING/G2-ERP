// ═══════════════════════════════════════════════════════════
// TOAST / STATUS — controla a barra de status do topo e o
// aviso de WORKER_URL não configurada.
// Migração direta de setStatus() do v19.
// ═══════════════════════════════════════════════════════════

import { $ } from '../core/helpers.js';

export function setStatus(t, m) {
  const dot = $('sDot');
  const txt = $('sTxt');
  if (dot) dot.className = 'sdot ' + (t === 'ok' ? 'ok' : t === 'err' ? 'err' : 'spin');
  if (txt) txt.innerHTML = m;
}

export function showConfigWarning(show) {
  const el = $('cfgWarn');
  if (el) el.classList.toggle('on', !!show);
}

/**
 * Toast simples de feedback (novo — usado pelos módulos do ERP
 * para confirmar ações como "Produto salvo", "Estoque atualizado" etc.)
 */
export function toast(msg, type = 'info') {
  let box = document.getElementById('toastBox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toastBox';
    box.style.position = 'fixed';
    box.style.bottom = '16px';
    box.style.right = '16px';
    box.style.zIndex = '9999';
    box.style.display = 'flex';
    box.style.flexDirection = 'column';
    box.style.gap = '8px';
    document.body.appendChild(box);
  }
  const el = document.createElement('div');
  const colors = { info: 'var(--blue)', ok: 'var(--green)', err: 'var(--red)', warn: 'var(--amber)' };
  el.style.background = 'var(--s2)';
  el.style.border = `1px solid ${colors[type] || colors.info}`;
  el.style.color = 'var(--tx)';
  el.style.padding = '10px 14px';
  el.style.borderRadius = '8px';
  el.style.fontSize = '12px';
  el.style.maxWidth = '280px';
  el.style.boxShadow = '0 4px 12px rgba(0,0,0,.4)';
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}
