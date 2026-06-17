// ═══════════════════════════════════════════════════════════
// AD-LINK — modal para vincular um produto do estoque a um
// anúncio existente no Mercado Livre (item 6 da lista de melhorias).
//
// Fluxo:
//  1. Usuário clica em "Vincular ao ML" no menu ⋮ do produto.
//  2. Modal abre com campo de busca por título ou campo de ID (MLB...).
//  3. Busca na API ML (GET /users/{id}/items/search ou GET /items/{id}).
//  4. Usuário escolhe o anúncio da lista e confirma.
//  5. Salva o vínculo na tabela ADS local (D1) vinculando
//     product_id → ml_id, para que a sincronização funcione.
// ═══════════════════════════════════════════════════════════

import { mlFetch } from '../ml/ml-api.js';
import { isAuthenticated } from '../auth/session.js';
import { openModal, closeModal } from '../ui/modal.js';
import { toast } from '../ui/toast.js';
import { escapeHtml, formatBRL } from '../core/helpers.js';
import { getAll, put, TABLES } from '../core/database.js';
import { DEFAULT_STORE_ID } from '../inventory/stores.js';

/**
 * Abre o modal de vinculação produto ↔ anúncio ML.
 * @param {object} product - produto do estoque a ser vinculado
 * @param {() => void} onDone - callback após vincular com sucesso
 */
export async function openAdLinkModal(product, onDone) {
  if (!isAuthenticated()) {
    toast('Conecte-se ao Mercado Livre para vincular anúncios.', 'warn');
    return;
  }

  // Verifica se já existe vínculo
  const ads = await getAll(TABLES.ADS);
  const vinculoAtual = ads.find(a => a.productId === product.id);

  openModal(`Vincular ao Mercado Livre — ${product.nome}`, `
    ${vinculoAtual ? `
      <div class="alert alert-warn" style="margin-bottom:12px">
        Já vinculado ao anúncio <b>${escapeHtml(vinculoAtual.mlId)}</b>: "${escapeHtml(vinculoAtual.title || '')}".<br>
        Se vincular a outro, o vínculo anterior será substituído.
      </div>` : ''}

    <div class="g1"><div class="fl">
      <label>Buscar por título do anúncio</label>
      <div style="display:flex;gap:8px">
        <input id="al-busca" placeholder="Ex: Manete freio CG 160..." style="flex:1">
        <button class="btn-sm" id="al-buscar">Buscar</button>
      </div>
    </div></div>

    <div class="g1"><div class="fl">
      <label>Ou digitar o ID do anúncio (MLB...)</label>
      <div style="display:flex;gap:8px">
        <input id="al-id" placeholder="MLB123456789" style="flex:1">
        <button class="btn-sm" id="al-buscar-id">Buscar ID</button>
      </div>
    </div></div>

    <div id="al-resultado" style="margin-top:12px"></div>
  `, (body) => {
    const resultDiv = body.querySelector('#al-resultado');

    // ── busca por título ──
    body.querySelector('#al-buscar').onclick = async () => {
      const termo = body.querySelector('#al-busca').value.trim();
      if (!termo) { toast('Digite um termo para buscar.', 'warn'); return; }
      resultDiv.innerHTML = '<div class="sub">Buscando...</div>';
      try {
        const meR = await mlFetch('/users/me');
        const me = await meR.json();
        if (!me.id) throw new Error('Não foi possível identificar o usuário ML.');

        const r = await mlFetch(`/users/${me.id}/items/search?q=${encodeURIComponent(termo)}&limit=20`);
        const data = await r.json();

        if (!data.results || !data.results.length) {
          resultDiv.innerHTML = '<div class="table-empty">Nenhum anúncio encontrado com este título.</div>';
          return;
        }

        // busca detalhes em lote
        const detR = await mlFetch(`/items?ids=${data.results.slice(0, 20).join(',')}`);
        const detalhes = await detR.json();
        const itens = detalhes.filter(e => e.code === 200).map(e => e.body);
        renderResultados(itens, resultDiv, product, ads, onDone);
      } catch (e) {
        resultDiv.innerHTML = `<div class="auth-err on">Erro ao buscar: ${escapeHtml(e.message)}</div>`;
      }
    };

    // ── busca por ID ──
    body.querySelector('#al-buscar-id').onclick = async () => {
      const mlId = body.querySelector('#al-id').value.trim().toUpperCase();
      if (!mlId.startsWith('MLB')) { toast('O ID deve começar com MLB.', 'warn'); return; }
      resultDiv.innerHTML = '<div class="sub">Buscando...</div>';
      try {
        const r = await mlFetch(`/items/${mlId}`);
        const item = await r.json();
        if (item.error) throw new Error(item.message || `Anúncio "${mlId}" não encontrado.`);
        renderResultados([item], resultDiv, product, ads, onDone);
      } catch (e) {
        resultDiv.innerHTML = `<div class="auth-err on">Erro: ${escapeHtml(e.message)}</div>`;
      }
    };

    // Enter nas buscas
    body.querySelector('#al-busca').onkeydown = (e) => { if (e.key === 'Enter') body.querySelector('#al-buscar').click(); };
    body.querySelector('#al-id').onkeydown = (e) => { if (e.key === 'Enter') body.querySelector('#al-buscar-id').click(); };
  });
}

function renderResultados(itens, container, product, ads, onDone) {
  if (!itens.length) {
    container.innerHTML = '<div class="table-empty">Nenhum resultado.</div>';
    return;
  }

  container.innerHTML = `
    <div class="al-lista">
      ${itens.map(item => {
        const jaVinculado = ads.find(a => a.mlId === item.id);
        return `
          <div class="al-item">
            ${item.thumbnail ? `<img src="${item.thumbnail}" class="al-thumb" alt="">` : '<div class="al-thumb al-thumb-empty">—</div>'}
            <div class="al-info">
              <div class="al-titulo">${escapeHtml(item.title)}</div>
              <div class="al-meta">
                <span>${escapeHtml(item.id)}</span>
                <span>${formatBRL(item.price)}</span>
                <span>Estoque: ${item.available_quantity ?? '?'}</span>
                <span class="badge ${item.status === 'active' ? 'badge-ok' : 'badge-mu'}">${item.status === 'active' ? 'Ativo' : item.status}</span>
                ${jaVinculado && jaVinculado.productId !== product.id ? `<span class="badge badge-warn">Vinculado a outro produto</span>` : ''}
              </div>
            </div>
            <button class="btn-auth al-vincular" data-mlid="${escapeHtml(item.id)}" data-title="${escapeHtml(item.title)}" data-price="${item.price}" data-qty="${item.available_quantity ?? 0}" data-status="${item.status}" style="padding:6px 12px;font-size:12px;white-space:nowrap">
              Vincular
            </button>
          </div>`;
      }).join('')}
    </div>`;

  container.querySelectorAll('.al-vincular').forEach(btn => {
    btn.onclick = async () => {
      const mlId = btn.dataset.mlid;
      const title = btn.dataset.title;
      const price = parseFloat(btn.dataset.price) || 0;
      const qty = parseInt(btn.dataset.qty, 10) || 0;
      const status = btn.dataset.status;

      try {
        btn.disabled = true;
        btn.textContent = 'Vinculando...';

        await put(TABLES.ADS, {
          mlId,
          sku: product.sku,
          productId: product.id,
          storeId: DEFAULT_STORE_ID,
          title,
          price,
          quantity: qty,
          status,
          createdAt: new Date().toISOString(),
        });

        toast(`Produto vinculado ao anúncio ${mlId}!`, 'ok');
        closeModal();
        if (onDone) onDone();
      } catch (e) {
        console.error('[Hayai] erro ao vincular anúncio:', e);
        toast('Erro ao salvar vínculo: ' + e.message, 'err');
        btn.disabled = false;
        btn.textContent = 'Vincular';
      }
    };
  });
}
