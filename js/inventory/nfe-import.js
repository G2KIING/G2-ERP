// ═══════════════════════════════════════════════════════════
// NFE-IMPORT — importação de produtos a partir do XML da NF-e
// (Nota Fiscal Eletrônica), igual ao Bling.
//
// O XML da NF-e segue o layout oficial da SEFAZ. Cada produto
// está em um elemento <det><prod>...</prod></det> com tags
// padronizadas: cProd (código), xProd (descrição), qCom
// (quantidade), vUnCom (valor unitário), uCom (unidade),
// NCM, cEAN (código de barras).
//
// Fluxo:
//  1. Usuário sobe o arquivo .xml da nota de compra.
//  2. Lemos os produtos e mostramos uma prévia.
//  3. Usuário confirma; cadastramos/atualizamos produtos e
//     somamos as quantidades ao estoque (entrada por compra).
// ═══════════════════════════════════════════════════════════

/**
 * Faz o parse do XML da NF-e e extrai os produtos.
 * @param {string} xmlText - conteúdo do arquivo .xml
 * @returns {{ emitente: string, numero: string, itens: Array }}
 */
export function parseNfeXml(xmlText) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');

  // erro de parse?
  if (doc.querySelector('parsererror')) {
    throw new Error('Arquivo XML inválido ou corrompido.');
  }

  // funciona com ou sem namespace
  const getText = (parent, tag) => {
    const el = parent.getElementsByTagName(tag)[0] || parent.getElementsByTagName('nfe:' + tag)[0];
    return el ? el.textContent.trim() : '';
  };

  // dados do emitente (fornecedor)
  const emit = doc.getElementsByTagName('emit')[0];
  const emitente = emit ? (getText(emit, 'xNome') || 'Fornecedor não identificado') : 'Fornecedor não identificado';

  const ide = doc.getElementsByTagName('ide')[0];
  const numero = ide ? getText(ide, 'nNF') : '';

  // itens (cada <det> tem um <prod>)
  const dets = doc.getElementsByTagName('det');
  if (!dets.length) {
    throw new Error('Nenhum produto encontrado no XML. Verifique se é o arquivo XML da NF-e (não o DANFE em PDF).');
  }

  const itens = [];
  for (const det of dets) {
    const prod = det.getElementsByTagName('prod')[0];
    if (!prod) continue;

    const cEAN = getText(prod, 'cEAN');
    itens.push({
      codigo: getText(prod, 'cProd'),
      ean: (cEAN && cEAN !== 'SEM GTIN') ? cEAN : '',
      nome: getText(prod, 'xProd'),
      ncm: getText(prod, 'NCM'),
      unidade: getText(prod, 'uCom') || 'UN',
      quantidade: parseFloat(getText(prod, 'qCom')) || 0,
      valorUnitario: parseFloat(getText(prod, 'vUnCom')) || 0,
    });
  }

  return { emitente, numero, itens };
}
