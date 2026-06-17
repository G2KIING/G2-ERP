// ═══════════════════════════════════════════════════════════
// MAPPERS (Worker) — conversão entre colunas SQL (snake_case)
// e o formato usado pelo frontend (camelCase, igual ao antigo
// IndexedDB), para minimizar mudanças nos módulos do app.
// ═══════════════════════════════════════════════════════════

export function productFromRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    sku: row.sku,
    codigoInterno: row.codigo_interno || '',
    nome: row.nome,
    descricao: row.descricao || '',
    marca: row.marca || '',
    fornecedor: row.fornecedor || '',
    categoria: row.categoria || '',
    codigoOriginal: row.codigo_original || '',
    precoCusto: row.preco_custo ?? 0,
    precoVenda: row.preco_venda ?? 0,
    quantidadeMinima: row.quantidade_minima ?? 3,
    localizacao: row.localizacao || '',
    status: row.status || 'Ativo',
    condicao: row.condicao || 'new',
    ncm: row.ncm || '',
    fotos: safeParseArray(row.fotos),
  };
}

export function inventoryFromRow(row) {
  if (!row) return null;
  return {
    productId: row.product_id,
    quantity: row.quantity ?? 0,
    minQuantity: row.min_quantity ?? 3,
    updatedAt: row.updated_at,
  };
}

export function movementFromRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    productId: row.product_id,
    sku: row.sku,
    tipo: row.tipo,
    quantidade: row.quantidade,
    motivo: row.motivo || '',
    observacao: row.observacao || '',
    usuario: row.usuario || '',
    date: row.date,
    time: row.time,
    dateIso: row.date_iso,
  };
}

export function adFromRow(row) {
  if (!row) return null;
  return {
    mlId: row.ml_id,
    sku: row.sku,
    productId: row.product_id,
    storeId: row.store_id,
    title: row.title,
    price: row.price,
    quantity: row.quantity,
    status: row.status,
    createdAt: row.created_at,
  };
}

export function storeFromRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    nome: row.nome,
    canal: row.canal,
    ativo: !!row.ativo,
    criadoEm: row.created_at,
  };
}

export function stockLinkFromRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    productId: row.product_id,
    storeId: row.store_id,
    quantity: row.quantity ?? 0,
    updatedAt: row.updated_at,
  };
}

export function categoryFromRow(row) {
  if (!row) return null;
  return { id: row.id, nome: row.nome };
}

export function saleFromRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    productId: row.product_id,
    sku: row.sku,
    quantity: row.quantity,
    total: row.total,
    date: row.date,
    dateIso: row.date_iso,
  };
}

function safeParseArray(json) {
  try {
    const v = JSON.parse(json || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
