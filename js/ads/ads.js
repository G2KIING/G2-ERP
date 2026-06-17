// ═══════════════════════════════════════════════════════════
// ADS — Módulo 5 (Anúncios) + Módulo 6 (Vinculação SKU).
//
// Tabela: título, ID Mercado Livre, produto vinculado, SKU,
// preço, estoque, status, loja (multiloja), data de criação.
// Também mostra quantidade de anúncios vinculados por produto.
// ═══════════════════════════════════════════════════════════

import { TABLES, getAll } from '../core/database.js';
import { escapeHtml, formatBRL } from '../core/helpers.js';
import { renderTable, statusBadge } from '../ui/tables.js';
import { sincronizarTudo } from '../inventory/stock-sync.js';
import { toast } from '../ui/toast.js';
import { listStores, DEFAULT_STORE_ID } from '../inventory/stores.js';

export async function renderAds() {
  const container = document.getElementById('page-ads');
  if (!container) return;

  try {
    const [ads, products, stores] = await Promise.all([
      getAll(TABLES.ADS), getAll(TABLES.PRODUCTS), listStores(),
    ]);
    const nameMap = new Map(products.map(p => [p.id, p.nome]));
    const storeMap = new Map(stores.map(s => [s.id, s.nome]));

    // agrupamento: quantidade de anúncios por produto (Módulo 6)
    const countByProduct = {};
    ads.forEach(a => { countByProduct[a.productId] = (countByProduct[a.productId] || 0) + 1; });

    const rows = ads.map(a => [
      escapeHtml(a.title),
      escapeHtml(String(a.mlId)),
      escapeHtml(nameMap.get(a.productId) || '—'),
      escapeHtml(a.sku),
      formatBRL(a.price),
      String(a.quantity),
      statusBadge(a.status),
      escapeHtml(storeMap.get(a.storeId || DEFAULT_STORE_ID) || '—'),
      escapeHtml((a.createdAt || '').slice(0, 10)),
    ]);

    const groupRows = Object.entries(countByProduct).map(([productId, count]) => [
      escapeHtml(nameMap.get(productId) || '—'),
      `${count} anúncio${count > 1 ? 's' : ''} vinculado${count > 1 ? 's' : ''}`,
    ]);

    container.innerHTML = `
      <div class="sey">Mini ERP</div>
      <div class="sti">Anúncios</div>
      <div class="sde">Controle de anúncios publicados no Mercado Livre e vínculo com produtos locais.</div>

      <div class="card">
        <div class="cttl" style="justify-content:space-between">
          <span>Anúncios vinculados (${ads.length})</span>
          <button class="btn-auth" id="btnSyncNow" style="padding:6px 14px;font-size:13px">Sincronizar estoque agora</button>
        </div>
        ${renderTable(['Título','ID ML','Produto','SKU','Preço','Estoque','Status','Loja','Criado em'], rows, 'Nenhum anúncio vinculado ainda. Publique pela tela "Publicar" ou importe pela tela "Estoque".')}
      </div>

      <div class="card">
        <div class="cttl">Vinculação por produto</div>
        ${renderTable(['Produto','Anúncios vinculados'], groupRows, 'Sem vínculos ainda.')}
      </div>`;

    container.querySelector('#btnSyncNow').onclick = async () => {
      const btn = container.querySelector('#btnSyncNow');
      btn.disabled = true;
      btn.textContent = 'Sincronizando...';
      try {
        await sincronizarTudo();
      } catch (e) {
        console.error('[Hayai] erro ao sincronizar:', e);
        toast('Erro ao sincronizar.', 'err');
      }
      renderAds();
    };
  } catch (e) {
    console.error('[Hayai] renderAds falhou:', e);
    container.innerHTML = `<div class="card"><div class="cttl">Anúncios</div><div class="table-empty">Erro ao carregar anúncios. Veja o console.</div></div>`;
  }
}
