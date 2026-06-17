// ═══════════════════════════════════════════════════════════
// COLUMN-PREFS — preferências de colunas visíveis na tela
// Estoque (estilo Bling: o usuário escolhe o que aparece na
// tabela). Persistido em core/storage.js (tabela settings).
// ═══════════════════════════════════════════════════════════

import { getSetting, setSetting } from '../core/storage.js';

// Colunas disponíveis. `always: true` = não pode ser ocultada
// (seleção e ações ficam sempre visíveis).
export const COLUMNS = [
  { id: 'foto',     label: 'Imagem',   always: false, default: true },
  { id: 'sku',      label: 'Código',   always: false, default: true },
  { id: 'nome',     label: 'Nome',     always: true,  default: true },
  { id: 'categoria',label: 'Categoria',always: false, default: true },
  { id: 'custo',    label: 'Custo',    always: false, default: true },
  { id: 'venda',    label: 'Preço',    always: false, default: true },
  { id: 'margem',   label: 'Margem',   always: false, default: true },
  { id: 'estoque',  label: 'Estoque',  always: false, default: true },
  { id: 'status',   label: 'Status',   always: false, default: true },
  { id: 'marca',    label: 'Marca',    always: false, default: false },
  { id: 'ncm',      label: 'NCM',      always: false, default: false },
  { id: 'estoqueMin', label: 'Estoque mínimo', always: false, default: false },
];

const STORAGE_KEY = 'estoque_colunas';

let _cache = null;

/** Retorna o conjunto de colunas visíveis (Set de ids). */
export async function getVisibleColumns() {
  if (_cache) return _cache;
  try {
    const saved = await getSetting(STORAGE_KEY);
    if (saved && Array.isArray(saved)) {
      _cache = new Set(saved);
    } else {
      _cache = new Set(COLUMNS.filter(c => c.default).map(c => c.id));
    }
  } catch (e) {
    console.error('[Hayai] getVisibleColumns falhou:', e);
    _cache = new Set(COLUMNS.filter(c => c.default).map(c => c.id));
  }
  // colunas "always" sempre presentes
  COLUMNS.filter(c => c.always).forEach(c => _cache.add(c.id));
  return _cache;
}

/** Define quais colunas devem ficar visíveis (array de ids) e persiste. */
export async function setVisibleColumns(ids) {
  try {
    const set = new Set(ids);
    COLUMNS.filter(c => c.always).forEach(c => set.add(c.id));
    _cache = set;
    await setSetting(STORAGE_KEY, [...set]);
    return set;
  } catch (e) {
    console.error('[Hayai] setVisibleColumns falhou:', e);
    return _cache;
  }
}

export function isColumnVisible(visibleSet, id) {
  return visibleSet.has(id);
}
