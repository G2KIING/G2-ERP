// ═══════════════════════════════════════════════════════════
// ML-IMPORT — importa anúncios já publicados no Mercado Livre
// para o cadastro local de produtos/estoque/anúncios.
//
// Usa apenas rotas já suportadas pelo Worker (mesma autenticação
// Bearer do restante do app): /users/me, /users/{id}/items/search
// e /items?ids=... (multiget).
// ═══════════════════════════════════════════════════════════

import { mlFetch } from '../ml/ml-api.js';
import { TABLES, getAll, put } from '../core/database.js';
import { genId, nextSku } from '../core/helpers.js';
import { setInventory } from './inventory.js';
import { registrarMovimento } from '../movements/movements.js';
import { DEFAULT_STORE_ID } from './stores.js';
import { DEFAULT_MIN_QTY } from '../core/constants.js';

/**
 * Busca todos os IDs de anúncios do vendedor autenticado
 * (paginação automática, 50 por página — limite da API ML).
 */
export async function listarTodosAnuncios(onProgress) {
  const meR = await mlFetch('/users/me');
  const me = await meR.json();
  if (!me.id) throw new Error('Não foi possível identificar o usuário (token inválido).');

  const ids = [];
  let offset = 0;
  const limit = 50;
  while (true) {
    const r = await mlFetch(`/users/${me.id}/items/search?offset=${offset}&limit=${limit}`);
    const d = await r.json();
    if (!d.results || !d.results.length) break;
    ids.push(...d.results);
    if (typeof onProgress === 'function') onProgress(ids.length, d.paging?.total || ids.length);
    offset += limit;
    if (offset >= (d.paging?.total || 0)) break;
  }
  return ids;
}

/**
 * Busca detalhes de uma lista de IDs em lotes de 20 (multiget /items?ids=).
 */
export async function buscarDetalhesEmLote(ids, onProgress) {
  const items = [];
  for (let i = 0; i < ids.length; i += 20) {
    const batch = ids.slice(i, i + 20);
    const r = await mlFetch(`/items?ids=${batch.join(',')}`);
    const d = await r.json();
    for (const entry of d) {
      if (entry.code === 200 && entry.body) items.push(entry.body);
    }
    if (typeof onProgress === 'function') onProgress(Math.min(i + 20, ids.length), ids.length);
  }
  return items;
}

/**
 * Importa um item do ML para o cadastro local:
 * - cria produto (se não existir um vinculado ao mesmo mlId)
 * - cria/atualiza estoque físico
 * - cria/atualiza vínculo em ADS
 * - registra movimentação de "ENTRADA" inicial se o produto for novo
 *
 * Não altera nada no Mercado Livre — somente leitura.
 */
export async function importarItem(item, { storeId = DEFAULT_STORE_ID } = {}) {
  const ads = await getAll(TABLES.ADS);
  let ad = ads.find(a => a.mlId === item.id);
  const products = await getAll(TABLES.PRODUCTS);
  let product = ad ? products.find(p => p.id === ad.productId) : null;

  const brandAttr = (item.attributes || []).find(a => a.id === 'BRAND');
  const partAttr = (item.attributes || []).find(a => a.id === 'PART_NUMBER');

  if (!product) {
    product = {
      id: genId('PRD'),
      sku: nextSku(products.map(p => p.sku)),
      codigoInterno: '',
      nome: item.title,
      descricao: '',
      marca: brandAttr?.value_name || '',
      fornecedor: '',
      categoria: item.category_id || '',
      codigoOriginal: partAttr?.value_name || '',
      precoCusto: 0,
      precoVenda: parseFloat(item.price) || 0,
      quantidadeMinima: DEFAULT_MIN_QTY,
      localizacao: '',
      status: item.status === 'active' ? 'Ativo' : 'Inativo',
      fotos: (item.pictures || []).map(p => p.secure_url || p.url).filter(Boolean),
    };
    await put(TABLES.PRODUCTS, product);
    await setInventory(product.id, item.available_quantity || 0, DEFAULT_MIN_QTY);
    await registrarMovimento({
      productId: product.id, sku: product.sku, tipo: 'ENTRADA',
      quantidade: item.available_quantity || 0, motivo: 'Importação do Mercado Livre', usuario: 'Sistema',
    });
  } else {
    // produto já vinculado — apenas atualiza preço/estoque/status
    product.precoVenda = parseFloat(item.price) || product.precoVenda;
    product.status = item.status === 'active' ? 'Ativo' : 'Inativo';
    await put(TABLES.PRODUCTS, product);
    await setInventory(product.id, item.available_quantity || 0);
  }

  await put(TABLES.ADS, {
    mlId: item.id,
    sku: product.sku,
    productId: product.id,
    storeId,
    title: item.title,
    price: item.price,
    quantity: item.available_quantity || 0,
    status: item.status,
    createdAt: item.date_created || new Date().toISOString(),
  });

  return product;
}

/**
 * Fluxo completo: lista todos os anúncios do vendedor, busca detalhes
 * e importa cada um. Retorna um resumo { total, novos, atualizados }.
 */
export async function importarTudo(onProgress) {
  const ids = await listarTodosAnuncios((done, total) => onProgress?.('listando', done, total));
  if (!ids.length) return { total: 0, novos: 0, atualizados: 0 };

  const itens = await buscarDetalhesEmLote(ids, (done, total) => onProgress?.('detalhes', done, total));

  const adsAntes = await getAll(TABLES.ADS);
  const mlIdsAntes = new Set(adsAntes.map(a => a.mlId));

  let novos = 0, atualizados = 0;
  for (let i = 0; i < itens.length; i++) {
    const item = itens[i];
    try {
      await importarItem(item);
      if (mlIdsAntes.has(item.id)) atualizados++; else novos++;
    } catch (e) {
      console.warn('[Hayai] falha ao importar item', item.id, e);
    }
    onProgress?.('importando', i + 1, itens.length);
  }

  return { total: itens.length, novos, atualizados };
}
