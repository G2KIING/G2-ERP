// ═══════════════════════════════════════════════════════════
// STOCK-SYNC — Módulo 7: sincronização de estoque local <-> ML.
//
// Funções: buscar anúncios ML, ler estoque local (ou virtual, se
// houver mais de uma loja cadastrada), comparar valores, atualizar
// automaticamente (manual ou automática).
//
// IMPORTANTE: usa mlFetch/ml-products.js (mesma autenticação e
// rotas do v19) — não introduz novos endpoints fora do Worker.
// ═══════════════════════════════════════════════════════════

import { TABLES, getAll, put } from '../core/database.js';
import { getInventory } from './inventory.js';
import { getEffectiveStock } from './stock-links.js';
import { DEFAULT_STORE_ID } from './stores.js';
import { atualizarEstoqueItem, buscarItem } from '../ml/ml-products.js';
import { toast } from '../ui/toast.js';
import { showMlErrorPanel } from '../ui/ml-error-panel.js';
import { isAuthenticated } from '../auth/session.js';

/**
 * Compara o estoque "alvo" de cada anúncio vinculado (tabela ADS)
 * com o estoque no ML e retorna a lista de diferenças encontradas.
 *
 * O estoque "alvo" é:
 *  - o estoque virtual da loja do anúncio, se configurado
 *    (js/inventory/stock-links.js); ou
 *  - o estoque físico total do produto, caso contrário.
 *
 * @param {Set<string>|string[]|null} productIds - se informado,
 *   considera apenas anúncios vinculados a esses produtos (usado
 *   por "Sincronizar estoque para selecionados").
 */
export async function compararEstoques(productIds = null) {
  const filtro = productIds ? new Set(productIds) : null;
  const ads = await getAll(TABLES.ADS);
  const diffs = [];

  for (const ad of ads) {
    if (filtro && !filtro.has(ad.productId)) continue;

    const inv = await getInventory(ad.productId);
    if (!inv) continue;

    const storeId = ad.storeId || DEFAULT_STORE_ID;
    const targetQty = await getEffectiveStock(ad.productId, storeId);

    let mlQty = ad.quantity;
    if (isAuthenticated()) {
      try {
        const item = await buscarItem(ad.mlId);
        if (typeof item.available_quantity === 'number') mlQty = item.available_quantity;
      } catch (e) {
        diffs.push({ ...ad, localQty: targetQty, mlQty: ad.quantity, error: 'Falha ao consultar ML' });
        continue;
      }
    }

    if (mlQty !== targetQty) {
      diffs.push({ ...ad, localQty: targetQty, mlQty });
    }
  }

  return diffs;
}

/**
 * Extrai a mensagem de erro mais útil da resposta da API ML.
 * O ML retorna erros em formatos variados — tentamos cobrir todos.
 */
function mlErrorMessage(response) {
  if (!response) return 'Resposta vazia da API.';
  // Formato padrão ML: { error, message, cause: [{code, description}] }
  const parts = [];
  if (response.message) parts.push(response.message);
  if (response.error) parts.push(`(${response.error})`);
  if (Array.isArray(response.cause) && response.cause.length) {
    const causas = response.cause.map(c => c.description || c.code).filter(Boolean);
    if (causas.length) parts.push('Causa: ' + causas.join('; '));
  }
  return parts.length ? parts.join(' ') : JSON.stringify(response);
}

/**
 * Aplica a sincronização: atualiza o anúncio no ML para refletir
 * o estoque local/virtual (regra do Módulo 7: local é a fonte da
 * verdade). Retorna { ok: true } ou lança erro com mensagem do ML.
 */
export async function sincronizarAnuncio(ad, localQty) {
  if (!isAuthenticated()) throw new Error('Não conectado ao Mercado Livre.');
  const d = await atualizarEstoqueItem(ad.mlId, localQty);
  if (d.error) throw new Error(mlErrorMessage(d));
  await put(TABLES.ADS, { ...ad, quantity: localQty });
  return d;
}

/**
 * Sincronização manual de todos os anúncios divergentes.
 */
export async function sincronizarTudo() {
  try {
    const diffs = await compararEstoques();
    const erros = [];
    let ok = 0;

    for (const d of diffs) {
      if (d.error) { erros.push(`${d.mlId}: ${d.error}`); continue; }
      try {
        await sincronizarAnuncio(d, d.localQty);
        ok++;
      } catch (e) {
        erros.push(`${d.mlId}: ${e.message}`);
      }
    }

    if (!diffs.length) {
      toast('Estoque já está sincronizado.', 'ok');
    } else if (erros.length) {
      toast(`${ok} atualizado(s), ${erros.length} com erro.`, 'warn');
      showMlErrorPanel('Sincronização de estoque', erros);
    } else {
      toast(`Sincronização concluída: ${ok} atualizado(s).`, 'ok');
    }

    return { ok, fail: erros.length, total: diffs.length, erros };
  } catch (e) {
    console.error('[Hayai] sincronizarTudo falhou:', e);
    toast('Erro ao sincronizar estoque: ' + e.message, 'err');
    return { ok: 0, fail: 0, total: 0, erros: [e.message] };
  }
}

/**
 * Sincroniza apenas os anúncios vinculados aos produtos informados.
 */
export async function sincronizarProdutos(productIds) {
  try {
    const ids = [...productIds];
    if (!ids.length) {
      toast('Nenhum produto selecionado.', 'warn');
      return { ok: 0, fail: 0, total: 0, semAnuncio: 0 };
    }

    const diffs = await compararEstoques(ids);
    const ads = await getAll(TABLES.ADS);
    const vinculados = new Set(ads.map(a => a.productId));
    const semAnuncio = ids.filter(id => !vinculados.has(id)).length;

    const erros = [];
    let ok = 0;

    for (const d of diffs) {
      if (d.error) { erros.push(`${d.mlId}: ${d.error}`); continue; }
      try {
        await sincronizarAnuncio(d, d.localQty);
        ok++;
      } catch (e) {
        erros.push(`${d.mlId}: ${e.message}`);
      }
    }

    const partes = [];
    if (ok) partes.push(`${ok} atualizado(s)`);
    if (erros.length) partes.push(`${erros.length} erro(s): ${erros[0]}${erros.length > 1 ? ` (+${erros.length - 1})` : ''}`);
    if (semAnuncio) partes.push(`${semAnuncio} sem anúncio vinculado`);

    if (!partes.length) {
      toast('Estoque já sincronizado para os selecionados.', 'ok');
    } else {
      toast(partes.filter(p => !p.includes('erro')).join(' | ') || 'Concluído com erros.', erros.length ? 'warn' : 'ok');
      if (erros.length) showMlErrorPanel('Sincronização para selecionados', erros);
    }

    return { ok, fail: erros.length, total: diffs.length, semAnuncio, erros };
  } catch (e) {
    console.error('[Hayai] sincronizarProdutos falhou:', e);
    toast('Erro ao sincronizar: ' + e.message, 'err');
    return { ok: 0, fail: 0, total: 0, semAnuncio: 0, erros: [e.message] };
  }
}
