// ═══════════════════════════════════════════════════════════
// DESCRIPTION-BUILDER — gera a descrição automática do anúncio.
// Migração 1:1 de buildDesc() e setDesc() do v19.
// ═══════════════════════════════════════════════════════════

import { $ } from '../core/helpers.js';

/** Indica se o modo de edição manual está ativo (controlado por publisher.js) */
let _editMode = false;
export function setEditMode(v) { _editMode = v; }
export function getEditMode() { return _editMode; }

export function buildDesc() {
  if (_editMode) return;
  const nome = ($('f-nome').value || '').trim().toUpperCase();
  const cod = ($('f-cod').value || '').trim().toUpperCase();
  const marca = ($('f-marca').value || '').trim().toUpperCase();
  const compat = ($('f-compat').value || '').trim().toUpperCase();
  const cond = $('f-cond').value === 'new' ? 'NOVO' : 'USADO';

  if (!nome) { setDesc('Preencha o nome da peça para gerar a descrição...'); return; }

  const jatem = marca && nome.includes(marca);
  const L = [];
  L.push(nome + (jatem ? '' : (marca ? ' ORIGINAL ' + marca : '')));
  if (cod) L.push('COD. PEÇA: ' + cod);
  if (marca) L.push('MARCA: ' + marca);
  if (compat) L.push('APLICAÇÃO: ' + compat);
  L.push('CONDIÇÃO: ' + cond);
  L.push('');
  L.push('PEÇAS NOVAS E ORIGINAIS');
  L.push('GARANTIA DE FÁBRICA');
  L.push('ENVIAMOS PARA TODO O BRASIL');
  setDesc(L.join('\n'));
}

export function setDesc(t) {
  $('dPrev').textContent = t;
  $('f-desc').value = t;
}
