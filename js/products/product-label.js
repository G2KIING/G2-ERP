// ═══════════════════════════════════════════════════════════
// PRODUCT-LABEL — geração de etiqueta imprimível (estilo
// gôndola/zebra) com nome, SKU, preço e código de barras.
//
// O código de barras é gerado em SVG com Code128 puro (sem
// dependência externa), suficiente para leitura por leitores
// comuns. Abre uma janela de impressão com a etiqueta pronta.
// ═══════════════════════════════════════════════════════════

import { formatBRL } from '../core/helpers.js';

// ─────────────────────────────────────────
// CODE128 (subset B) — gerador mínimo em SVG
// ─────────────────────────────────────────

const CODE128_PATTERNS = [
  '11011001100','11001101100','11001100110','10010011000','10010001100','10001001100','10011001000','10011000100','10001100100','11001001000',
  '11001000100','11000100100','10110011100','10011011100','10011001110','10111001100','10011101100','10011100110','11001110010','11001011100',
  '11001001110','11011100100','11001110100','11101101110','11101001100','11100101100','11100100110','11101100100','11100110100','11100110010',
  '11011011000','11011000110','11000110110','10100011000','10001011000','10001000110','10110001000','10001101000','10001100010','11010001000',
  '11000101000','11000100010','10110111000','10110001110','10001101110','10111011000','10111000110','10001110110','11101110110','11010001110',
  '11000101110','11011101000','11011100010','11011101110','11101011000','11101000110','11100010110','11101101000','11101100010','11100011010',
  '11101111010','11001000010','11110001010','10100110000','10100001100','10010110000','10010000110','10000101100','10000100110','10110010000',
  '10110000100','10011010000','10011000010','10000110100','10000110010','11000010010','11001010000','11110111010','11000010100','10001111010',
  '10100111100','10010111100','10010011110','10111100100','10011110100','10011110010','11110100100','11110010100','11110010010','11011011110',
  '11011110110','11110110110','10101111000','10100011110','10001011110','10111101000','10111100010','11110101000','11110100010','10111011110',
  '10111101110','11101011110','11110101110','11010000100','11010010000','11010011100','1100011101011'
];
const CODE128_START_B = 104;
const CODE128_STOP = 106;

function code128B(text) {
  // só caracteres ASCII 32-126
  const clean = String(text).replace(/[^\x20-\x7E]/g, '').slice(0, 20) || '000000';
  const codes = [CODE128_START_B];
  let checksum = CODE128_START_B;

  for (let i = 0; i < clean.length; i++) {
    const val = clean.charCodeAt(i) - 32;
    codes.push(val);
    checksum += val * (i + 1);
  }
  codes.push(checksum % 103);
  codes.push(CODE128_STOP);

  let bits = '';
  for (const c of codes) bits += CODE128_PATTERNS[c];

  // converte os bits numa série de barras SVG
  const barWidth = 1.6;
  let x = 0;
  let rects = '';
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] === '1') {
      rects += `<rect x="${x}" y="0" width="${barWidth}" height="48" fill="#000"/>`;
    }
    x += barWidth;
  }
  return { svg: rects, width: x, text: clean };
}

/**
 * Abre uma janela de impressão com a etiqueta do produto.
 * @param {object} product
 */
export function imprimirEtiqueta(product) {
  const codigo = product.codigoInterno || product.sku || product.id;
  const barcode = code128B(codigo);

  const html = `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8">
      <title>Etiqueta — ${escapeHtmlLocal(product.nome)}</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: Arial, Helvetica, sans-serif; padding: 10px; }
        .etiqueta {
          width: 320px; border: 1px dashed #bbb; border-radius: 4px;
          padding: 10px 12px; margin-bottom: 8px;
          display: flex; flex-direction: column; align-items: center; text-align: center;
          page-break-inside: avoid;
        }
        .et-nome { font-size: 13px; font-weight: bold; line-height: 1.2; margin-bottom: 4px; max-height: 32px; overflow: hidden; }
        .et-sku { font-size: 11px; color: #333; margin-bottom: 6px; }
        .et-preco { font-size: 20px; font-weight: bold; margin-bottom: 6px; }
        .et-barcode { margin: 2px 0; }
        .et-codigo { font-size: 11px; letter-spacing: 2px; font-family: monospace; margin-top: 2px; }
        .toolbar { margin-bottom: 14px; }
        .toolbar button {
          background: #ff6a00; color: #fff; border: none; padding: 10px 20px;
          border-radius: 6px; font-size: 14px; cursor: pointer; margin-right: 8px;
        }
        .toolbar .qty { padding: 8px; border: 1px solid #ccc; border-radius: 6px; width: 60px; }
        @media print { .toolbar { display: none; } body { padding: 0; } .etiqueta { border: none; } }
      </style>
    </head>
    <body>
      <div class="toolbar">
        Quantidade de etiquetas:
        <input type="number" id="qtd" class="qty" value="1" min="1" max="100">
        <button onclick="gerar()">Gerar</button>
        <button onclick="window.print()">Imprimir</button>
      </div>
      <div id="etiquetas"></div>

      <script>
        const tpl = ${JSON.stringify(buildEtiquetaHtml(product, barcode))};
        function gerar() {
          const n = Math.min(100, Math.max(1, parseInt(document.getElementById('qtd').value) || 1));
          document.getElementById('etiquetas').innerHTML = Array(n).fill(tpl).join('');
        }
        gerar();
      </script>
    </body>
    </html>`;

  const win = window.open('', '_blank', 'width=420,height=600');
  if (!win) {
    alert('Não foi possível abrir a janela de impressão. Verifique se o navegador bloqueou pop-ups.');
    return;
  }
  win.document.write(html);
  win.document.close();
}

function buildEtiquetaHtml(product, barcode) {
  return `
    <div class="etiqueta">
      <div class="et-nome">${escapeHtmlLocal(product.nome)}</div>
      <div class="et-sku">SKU: ${escapeHtmlLocal(product.sku || '—')}</div>
      <div class="et-preco">${formatBRL(product.precoVenda || 0)}</div>
      <svg class="et-barcode" width="${barcode.width}" height="48" viewBox="0 0 ${barcode.width} 48">${barcode.svg}</svg>
      <div class="et-codigo">${escapeHtmlLocal(barcode.text)}</div>
    </div>`;
}

function escapeHtmlLocal(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
