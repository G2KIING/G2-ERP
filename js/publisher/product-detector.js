// ═══════════════════════════════════════════════════════════
// PRODUCT-DETECTOR — identifica marca e modelos compatíveis a
// partir do nome digitado, usando DB_MODELOS (constants.js).
// Migração 1:1 da lógica de identificar() do v19 (somente a
// parte de marca/modelo — categoria fica em category-detector.js).
// ═══════════════════════════════════════════════════════════

import { DB_MODELOS } from '../core/constants.js';

/**
 * @param {string} nome - texto digitado no campo "Nome da peça"
 * @returns {{ marcas: string[], modelos: string[] }}
 */
export function detectarMarcaModelo(nome) {
  if (!nome || nome.trim().length < 3) return { marcas: [], modelos: [] };

  const low = nome.toLowerCase();
  const limpo = ' ' + low.replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ') + ' ';

  const marcasSet = new Set();
  const modelosSet = new Set();

  const entries = DB_MODELOS.slice().sort(
    (a, b) => Math.max(...b.k.map(x => x.length)) - Math.max(...a.k.map(x => x.length))
  );

  for (const entry of entries) {
    for (const kw of entry.k) {
      const exato = low.includes(kw);
      const unido = low.includes(kw.replace(/\s+/g, ''));
      const palavras = kw.split(/\s+/);
      const porPalavra = palavras.every(p => limpo.includes(' ' + p + ' '));
      if (exato || unido || porPalavra) {
        marcasSet.add(entry.m);
        const fmt = kw.toUpperCase().replace(/([A-Z]+)([0-9]+)/g, '$1 $2').replace(/\s+/g, ' ').trim();
        modelosSet.add(fmt);
      }
    }
  }

  const arr = [...modelosSet];
  const filtrados = arr.filter(m => !arr.some(o => o !== m && o.includes(m)));

  return { marcas: [...marcasSet], modelos: filtrados };
}
