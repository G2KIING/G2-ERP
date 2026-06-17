// ═══════════════════════════════════════════════════════════
// PRODUCTS (data layer) — Módulo 2: CRUD de produtos.
//
// Campos: SKU, código interno, nome, descrição, marca, fornecedor,
// categoria, código original, preço de custo, preço de venda,
// margem (calculada), quantidade/qtd. mínima (tabela inventory),
// localização física, status, fotos (catálogo interno).
//
// A TELA (lista, filtros, ações em massa) está em
// js/products/products-page.js. Este arquivo é só dados, para que
// outros módulos (publisher, ml-import, ads) importem sem trazer
// a UI inteira.
//
// registrarAnuncioLocal() é chamado pelo publisher.js após publicar
// com sucesso no ML — cria/atualiza o produto local e vincula o
// anúncio na tabela ADS (Módulo 6), sem alterar nada no ML.
// ═══════════════════════════════════════════════════════════

import { TABLES, getAll, getById, put, remove } from '../core/database.js';
import { genId, nextSku } from '../core/helpers.js';
import { DEFAULT_MIN_QTY } from '../core/constants.js';
import { registrarMovimento } from '../movements/movements.js';
import { setInventory, getInventory } from '../inventory/inventory.js';

// ─────────────────────────────────────────
// CRUD
// ─────────────────────────────────────────

export async function listProducts() {
  try {
    return await getAll(TABLES.PRODUCTS);
  } catch (e) {
    console.error('[Hayai] listProducts falhou:', e);
    return [];
  }
}

export async function getProduct(id) {
  try {
    return await getById(TABLES.PRODUCTS, id);
  } catch (e) {
    console.error('[Hayai] getProduct falhou:', e);
    return null;
  }
}

export async function saveProduct(data) {
  try {
    const product = {
      id: data.id || genId('PRD'),
      sku: data.sku || nextSku((await listProducts()).map(p => p.sku)),
      codigoInterno: data.codigoInterno || '',
      nome: data.nome,
      descricao: data.descricao || '',
      marca: data.marca || '',
      fornecedor: data.fornecedor || '',
      categoria: data.categoria || '',
      codigoOriginal: data.codigoOriginal || '',
      precoCusto: parseFloat(data.precoCusto) || 0,
      precoVenda: parseFloat(data.precoVenda) || 0,
      quantidadeMinima: parseInt(data.quantidadeMinima, 10) || DEFAULT_MIN_QTY,
      localizacao: data.localizacao || '',
      status: data.status || 'Ativo',
      condicao: data.condicao || 'new',
      ncm: data.ncm || '',
      fotos: Array.isArray(data.fotos) ? data.fotos : [],
    };
    await put(TABLES.PRODUCTS, product);

    // garante registro de estoque associado
    const existingInv = await getInventory(product.id);
    const qty = data.quantidade !== undefined ? (parseInt(data.quantidade, 10) || 0) : (existingInv?.quantity || 0);
    await setInventory(product.id, qty, product.quantidadeMinima);

    return product;
  } catch (e) {
    console.error('[Hayai] saveProduct falhou:', e);
    throw e;
  }
}

export async function removeProduct(id) {
  try {
    await remove(TABLES.PRODUCTS, id);
    await remove(TABLES.INVENTORY, id);
    return true;
  } catch (e) {
    console.error('[Hayai] removeProduct falhou:', e);
    return false;
  }
}

/**
 * Clona um produto existente: cria uma cópia com novo ID e novo SKU
 * (sufixo -COPIA), mesmo restante dos dados, estoque zerado.
 * Não copia vínculo de anúncio ML (cada anúncio é único).
 */
export async function clonarProduto(id) {
  try {
    const orig = await getProduct(id);
    if (!orig) throw new Error('Produto original não encontrado.');

    const todos = await listProducts();
    const skusExistentes = new Set(todos.map(p => p.sku));
    let novoSku = `${orig.sku}-COPIA`;
    let n = 2;
    while (skusExistentes.has(novoSku)) novoSku = `${orig.sku}-COPIA${n++}`;

    const clone = {
      ...orig,
      id: genId('PRD'),
      sku: novoSku,
      nome: `${orig.nome} (cópia)`,
      quantidade: 0,
    };

    await saveProduct(clone);
    return clone;
  } catch (e) {
    console.error('[Hayai] clonarProduto falhou:', e);
    throw e;
  }
}

/** Atualiza apenas a categoria de vários produtos de uma vez (ação em massa). */
export async function setCategoriaEmMassa(productIds, categoria) {
  let ok = 0;
  for (const id of productIds) {
    try {
      const p = await getProduct(id);
      if (!p) continue;
      p.categoria = categoria;
      await put(TABLES.PRODUCTS, p);
      ok++;
    } catch (e) {
      console.error('[Hayai] falha ao definir categoria em massa para', id, e);
    }
  }
  return ok;
}

/**
 * Chamado pelo publisher.js após publicar com sucesso no ML.
 * Cria um produto local (se não existir um com o mesmo código) e
 * vincula o anúncio na tabela ADS (Módulo 6 - vinculação SKU).
 */
export async function registrarAnuncioLocal({ mlId, title, price, quantity, codigo, marca, compat, categoryId }) {
  try {
    const products = await listProducts();
    let product = products.find(p => p.codigoOriginal && codigo && p.codigoOriginal === codigo);

    if (!product) {
      product = await saveProduct({
        nome: title,
        marca,
        categoria: categoryId,
        codigoOriginal: codigo,
        precoVenda: price,
        quantidade: quantity,
        descricao: compat ? `Aplicação: ${compat}` : '',
        status: 'Ativo',
      });
      await registrarMovimento({
        productId: product.id, sku: product.sku, tipo: 'ENTRADA',
        quantidade: quantity, motivo: 'Publicação inicial no Mercado Livre', usuario: 'Sistema',
      });
    }

    await put(TABLES.ADS, {
      mlId,
      sku: product.sku,
      productId: product.id,
      title,
      price,
      quantity,
      status: 'active',
      createdAt: new Date().toISOString(),
    });

    return product;
  } catch (e) {
    console.error('[Hayai] registrarAnuncioLocal falhou (não afeta o ML):', e);
    return null;
  }
}
