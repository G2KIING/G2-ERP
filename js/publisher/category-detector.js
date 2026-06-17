// ═══════════════════════════════════════════════════════════
// CATEGORY-DETECTOR — identifica a categoria ML em tempo real
// via API domain_discovery (sempre prioritária e válida) e,
// como fallback local, via DB_PECAS (hoje vazio, preservado por
// compatibilidade).
//
// Migração 1:1 de identificarCategoriaReal() do v19.
// ═══════════════════════════════════════════════════════════

import { $ } from '../core/helpers.js';
import { mlRequest } from '../ml/ml-api.js';
import { workerConfigured } from '../core/config.js';
import { DB_PECAS } from '../core/constants.js';
import { runChecks } from './publisher.js';

/** Fallback local — hoje DB_PECAS está vazio, função preservada por compat. */
export function detectarCategoriaLocal(nome) {
  const low = nome.toLowerCase();
  for (const p of DB_PECAS) {
    for (const kw of p.kw) {
      if (low.includes(kw)) return p.c;
    }
  }
  return '';
}

/**
 * Consulta a API domain_discovery do ML (via Worker, sem token) e
 * atualiza o select de categoria automaticamente, a menos que o
 * usuário já tenha escolhido manualmente (dataset.manual).
 */
export async function identificarCategoriaReal(titulo) {
  if (!titulo || titulo.trim() === '') return;
  if (!workerConfigured()) return;

  const sel = $('f-cat');
  if (sel.dataset.manual) return; // respeita escolha manual

  try {
    const r = await mlRequest(`/sites/MLB/domain_discovery/search?q=${encodeURIComponent(titulo)}`);
    if (!r.ok) throw new Error('status ' + r.status);
    const data = await r.json();

    if (!data || !data.length) {
      limparCategoria(sel);
      return;
    }

    const { category_id: catId, category_name: catNome } = data[0];
    if (!catId) return;

    if (!Array.from(sel.options).find(o => o.value === catId)) {
      const op = new Option(`✨ ${catNome}`, catId);
      sel.add(op);
    }
    sel.value = catId;
    sel.classList.add('ai-in');
    const tagCat = $('tag-cat');
    tagCat.classList.add('on');
    tagCat.title = `API ML: ${catNome} (${catId})`;
    $('warn-cat').classList.remove('on');
    sel.dispatchEvent(new Event('change'));
    runChecks();
    console.log(`[Hayai] Categoria via API ML: ${catNome} (${catId})`);
  } catch (e) {
    console.warn('[Hayai] domain_discovery falhou:', e.message);
    limparCategoria(sel);
  }
}

function limparCategoria(sel) {
  if (sel.dataset.manual) return;
  sel.value = '';
  sel.classList.remove('ai-in');
  $('tag-cat').classList.remove('on');
  $('warn-cat').classList.add('on');
  runChecks();
}
