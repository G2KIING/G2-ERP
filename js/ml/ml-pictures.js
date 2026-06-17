// ═══════════════════════════════════════════════════════════
// ML-PICTURES — gerenciamento das fotos do anúncio (3 slots) e
// upload para o ML via Worker.
// Migração 1:1 de pickPhoto, onFile, drawSlot, rmPhoto, updPC,
// upPhoto do v19.
// ═══════════════════════════════════════════════════════════

import { $ } from '../core/helpers.js';
import { fileToDataURL } from '../core/helpers.js';
import { mlFetch } from './ml-api.js';
import { runChecks } from '../publisher/publisher.js';

export let photos = [null, null, null];
let curSlot = 0;

const ICON_MAIN = `<svg class="sico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--mu)" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg><span class="slbl">Principal</span>`;
const ICON_PLUS = i => `<svg class="sico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--mu)" stroke-width="1.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg><span class="slbl">Foto ${i + 1}</span>`;

export function pickPhoto(i) {
  curSlot = i;
  $('fInput').value = '';
  $('fInput').click();
}

export async function onFile(e) {
  const f = e.target.files[0];
  if (!f) return;
  if (f.size > 8 * 1024 * 1024) { alert('Máximo 8MB.'); return; }
  const dataUrl = await fileToDataURL(f);
  photos[curSlot] = { file: f, prev: dataUrl, mlId: null };
  drawSlot(curSlot);
  updPC();
  runChecks();
}

export function drawSlot(i) {
  const sl = $('sl' + i);
  const p = photos[i];
  if (!p) {
    sl.innerHTML = i === 0 ? ICON_MAIN : ICON_PLUS(i);
    sl.onclick = () => pickPhoto(i);
    return;
  }
  sl.innerHTML = `<img src="${p.prev}"><button class="xbtn" data-rm="${i}"><svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>`;
  sl.onclick = () => pickPhoto(i);
  sl.querySelector('[data-rm]').onclick = (ev) => rmPhoto(ev, i);
}

export function rmPhoto(e, i) {
  e.stopPropagation();
  photos[i] = null;
  drawSlot(i);
  updPC();
  runChecks();
}

export function updPC() {
  $('pCount').textContent = photos.filter(Boolean).length + ' / 3';
}

export function resetPhotos() {
  photos = [null, null, null];
  [0, 1, 2].forEach(drawSlot);
  updPC();
}

/** Faz upload de uma foto para o ML, mostrando overlay de loading no slot */
export async function upPhoto(p, i) {
  const sl = $('sl' + i);
  const ov = document.createElement('div');
  ov.className = 'ulov';
  ov.innerHTML = '<div class="sp"></div>';
  sl.appendChild(ov);

  const fd = new FormData();
  fd.append('file', p.file);
  // Não definir Content-Type manualmente — o browser monta o boundary do multipart
  const r = await mlFetch('/pictures/items/upload', { method: 'POST', body: fd });
  const d = await r.json();
  ov.remove();
  if (!d.id) throw new Error('Falha foto ' + (i + 1) + ': ' + (d.message || 'erro'));
  return d.id;
}
