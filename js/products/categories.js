// ═══════════════════════════════════════════════════════════
// CATEGORIES — categorias personalizadas do usuário para o
// Estoque (Módulo 2/3), independentes das categorias do Mercado
// Livre (usadas apenas na tela Publicar, em ML_CATEGORIES).
//
// Lista começa vazia — o usuário cria as categorias que quiser
// (ex: "Freios", "Suspensão", "Elétrica"...) e elas aparecem no
// filtro e no cadastro de produto.
// ═══════════════════════════════════════════════════════════

import { TABLES, getAll, put, remove } from '../core/database.js';
import { genId } from '../core/helpers.js';

export async function listCategories() {
  try {
    const cats = await getAll(TABLES.CATEGORIES);
    return cats.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  } catch (e) {
    console.error('[Hayai] listCategories falhou:', e);
    return [];
  }
}

export async function saveCategory(nome, id) {
  try {
    const cat = { id: id || genId('CAT'), nome: nome.trim() };
    await put(TABLES.CATEGORIES, cat);
    return cat;
  } catch (e) {
    console.error('[Hayai] saveCategory falhou:', e);
    throw e;
  }
}

export async function removeCategory(id) {
  try {
    await remove(TABLES.CATEGORIES, id);
    return true;
  } catch (e) {
    console.error('[Hayai] removeCategory falhou:', e);
    return false;
  }
}

/** Retorna o nome de exibição de uma categoria pelo id (ou o próprio id, se não encontrada). */
export function categoryLabel(categories, id) {
  if (!id) return '—';
  const found = categories.find(c => c.id === id);
  return found ? found.nome : id;
}
