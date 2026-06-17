// ═══════════════════════════════════════════════════════════
// ML-PRODUCTS — operações de anúncio (item) no Mercado Livre.
// Extraído de publicar() do v19 (montagem do body e POST /items),
// reaproveitável pelo módulo de Anúncios e Sincronização.
// ═══════════════════════════════════════════════════════════

import { mlFetch } from './ml-api.js';

/**
 * Cria um anúncio (item) no Mercado Livre.
 * @param {object} params
 * @returns {Promise<object>} resposta bruta da API ML
 */
export async function criarAnuncio({ title, categoryId, price, qty, listingType, condition, description, flexOn, marca, codigo, pictureIds = [] }) {
  const shipping = flexOn
    ? { mode: 'me2', free_shipping: false }
    : { mode: 'not_specified', free_shipping: false };

  const body = {
    title,
    category_id: categoryId,
    price: parseFloat(price),
    currency_id: 'BRL',
    available_quantity: parseInt(qty, 10),
    buying_mode: 'buy_it_now',
    listing_type_id: listingType,
    condition,
    description: { plain_text: description },
    shipping,
    attributes: [
      { id: 'BRAND', value_name: marca || 'Não especificado' },
      { id: 'PART_NUMBER', value_name: codigo || 'S/N' },
    ]
  };
  if (pictureIds.length) body.pictures = pictureIds.map(id => ({ id }));

  const r = await mlFetch('/items', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return r.json();
}

/** Busca um item do ML pelo ID (usado em sincronização / anúncios) */
export async function buscarItem(mlId) {
  const r = await mlFetch(`/items/${mlId}`);
  return r.json();
}

/** Atualiza o estoque (available_quantity) de um item já publicado */
export async function atualizarEstoqueItem(mlId, quantidade) {
  const r = await mlFetch(`/items/${mlId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ available_quantity: quantidade })
  });
  return r.json();
}

/** Lista os IDs dos anúncios do usuário autenticado */
export async function listarMeusAnuncios(userId) {
  const r = await mlFetch(`/users/${userId}/items/search`);
  return r.json();
}
