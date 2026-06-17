// ═══════════════════════════════════════════════════════════
// SETTINGS — Módulo 11: tela de Configurações.
//
// Seções: Mercado Livre (status da conexão), Worker Cloudflare
// (URL configurável — substitui a const fixa do v19), Lojas
// (Multiloja — preparado), Sincronização, Backup, Banco de dados,
// Preferências.
// ═══════════════════════════════════════════════════════════

import { $, exportCSV, escapeHtml } from '../core/helpers.js';
import { getWorkerUrl, setWorkerUrl, workerConfigured } from '../core/config.js';
import { isAuthenticated } from '../auth/session.js';
import { pedirReconexao } from '../auth/auth.js';
import { toast, showConfigWarning } from '../ui/toast.js';
import { sincronizarTudo } from '../inventory/stock-sync.js';
import { TABLES, getAll } from '../core/database.js';
import { wipeUserData, getCurrentUser, logoutAccount } from '../core/api-client.js';
import { listStores, saveStore, removeStore, DEFAULT_STORE_ID } from '../inventory/stores.js';
import { openModal, closeModal } from '../ui/modal.js';

export async function renderSettings() {
  const container = document.getElementById('page-settings');
  if (!container) return;

  try {
    const url = getWorkerUrl();
    const ok = workerConfigured();
    const stores = await listStores();
    const user = getCurrentUser();

    container.innerHTML = `
      <div class="sey">Mini ERP</div>
      <div class="sti">Configurações</div>
      <div class="sde">Conexões, lojas, preferências, backup e sincronização.</div>

      <div class="card">
        <div class="cttl">Conta G2-ERP</div>
        <div class="sub" style="margin-bottom:8px">
          ${user ? `Logado como <b>${escapeHtml(user.name || user.email)}</b> (${escapeHtml(user.email)})` : 'Não logado.'}
        </div>
        <div class="sub" style="margin-bottom:10px">Seus produtos, estoque e categorias ficam salvos nesta conta e podem ser acessados de qualquer computador.</div>
        <button class="btn-sm" id="btnLogoutG2" style="border-color:var(--red);color:var(--red)">Sair da conta</button>
      </div>

      <div class="card">
        <div class="cttl">Mercado Livre</div>
        <div class="sub" style="margin-bottom:8px">
          Status: ${isAuthenticated() ? '<span class="badge badge-ok">Conectado</span>' : '<span class="badge badge-err">Não conectado</span>'}
        </div>
        <button class="btn-sm" id="btnDisconnect">Desconectar conta</button>
      </div>

      <div class="card">
        <div class="cttl">Worker Cloudflare</div>
        <div class="g1"><div class="fl">
          <label>URL do Worker</label>
          <input id="cfg-worker" value="${escapeAttr(url)}" placeholder="https://seu-worker.workers.dev">
          <div class="sub">${ok ? '✓ configurada' : '⚠ não configurada — o app não consegue chamar a API do ML'}</div>
        </div></div>
        <button class="btn-auth" id="btnSaveWorker" style="padding:8px 16px">Salvar URL</button>
      </div>

      <div class="card">
        <div class="cttl" style="justify-content:space-between">
          <span>Lojas (Multiloja)</span>
          <button class="btn-sm" id="btnNewStore">+ Nova loja</button>
        </div>
        <div class="sub" style="margin-bottom:10px">Cada loja representa uma conta/canal de venda. O estoque virtual por loja pode ser definido na edição de cada produto, em Estoque.</div>
        ${renderStoresList(stores)}
      </div>

      <div class="card">
        <div class="cttl">Sincronização</div>
        <div class="sub" style="margin-bottom:8px">Compara o estoque (físico ou virtual, por loja) com os anúncios vinculados no ML e atualiza o ML quando houver diferença.</div>
        <button class="btn-sm" id="btnSyncAll">Sincronizar agora</button>
      </div>

      <div class="card">
        <div class="cttl">Backup</div>
        <div class="sub" style="margin-bottom:8px">Exporta todos os dados locais (produtos, estoque, movimentações, anúncios, lojas) em CSVs separados.</div>
        <button class="btn-sm" id="btnBackup">Exportar backup (CSV)</button>
      </div>

      <div class="card">
        <div class="cttl">Banco de dados</div>
        <div class="sub" style="margin-bottom:8px">Armazenamento atual: Cloudflare D1 (na nuvem), vinculado à sua conta G2-ERP. Acesse seus dados de qualquer computador fazendo login.</div>
        <button class="btn-sm" id="btnClearData" style="border-color:var(--red);color:var(--red)">Limpar dados do ERP (produtos, estoque, movimentações, anúncios)</button>
      </div>

      <div class="card">
        <div class="cttl">Preferências</div>
        <div class="sub">Em breve: tema, idioma, notificações.</div>
      </div>

      <div class="card">
        <div class="cttl">Sobre</div>
        <div class="sub">G2-ERP · Publisher ML v19.0 (Mini ERP)</div>
        <div class="sub">Criado por Patrick Dyck</div>
      </div>`;

    wireEvents(container);
  } catch (e) {
    console.error('[Hayai] renderSettings falhou:', e);
    container.innerHTML = `<div class="card"><div class="cttl">Configurações</div><div class="table-empty">Erro ao carregar configurações. Veja o console.</div></div>`;
  }
}

function renderStoresList(stores) {
  if (!stores.length) return '<div class="table-empty">Nenhuma loja cadastrada.</div>';
  return `<div class="store-stock-list">
    ${stores.map(s => `
      <div class="store-stock-row">
        <span>${escapeHtml(s.nome)}${s.id === DEFAULT_STORE_ID ? ' <span class="badge badge-mu">padrão</span>' : ''} <span class="badge ${s.ativo ? 'badge-ok' : 'badge-mu'}">${s.ativo ? 'Ativa' : 'Inativa'}</span></span>
        <div style="display:flex;gap:6px">
          <button class="btn-sm" data-edit-store="${s.id}">Editar</button>
          ${s.id !== DEFAULT_STORE_ID ? `<button class="btn-sm" data-del-store="${s.id}" style="color:var(--red);border-color:var(--red)">Remover</button>` : ''}
        </div>
      </div>`).join('')}
  </div>`;
}

function wireEvents(container) {
  container.querySelector('#btnLogoutG2').onclick = async () => {
    if (!confirm('Sair da sua conta G2-ERP neste dispositivo?')) return;
    try {
      await logoutAccount();
    } catch (e) {
      console.error('[Hayai] erro ao sair:', e);
    }
    location.reload();
  };

  container.querySelector('#btnDisconnect').onclick = pedirReconexao;

  container.querySelector('#btnSaveWorker').onclick = () => {
    try {
      const val = $('cfg-worker').value.trim();
      setWorkerUrl(val);
      showConfigWarning(!workerConfigured());
      toast('URL do Worker salva.', 'ok');
      renderSettings();
    } catch (e) {
      console.error('[Hayai] erro ao salvar Worker URL:', e);
      toast('Erro ao salvar URL.', 'err');
    }
  };

  container.querySelector('#btnSyncAll').onclick = async () => {
    const btn = container.querySelector('#btnSyncAll');
    btn.disabled = true; btn.textContent = 'Sincronizando...';
    try { await sincronizarTudo(); } catch (e) { console.error(e); toast('Erro ao sincronizar.', 'err'); }
    renderSettings();
  };

  container.querySelector('#btnBackup').onclick = async () => {
    try {
      const [products, inventories, movements, ads, stores] = await Promise.all([
        getAll(TABLES.PRODUCTS), getAll(TABLES.INVENTORY), getAll(TABLES.MOVEMENTS), getAll(TABLES.ADS), getAll(TABLES.STORES),
      ]);
      if (products.length) exportCSV('backup_produtos.csv', products.map(stripPhotos));
      if (inventories.length) exportCSV('backup_estoque.csv', inventories);
      if (movements.length) exportCSV('backup_movimentacoes.csv', movements);
      if (ads.length) exportCSV('backup_anuncios.csv', ads);
      if (stores.length) exportCSV('backup_lojas.csv', stores);
      toast('Backup exportado.', 'ok');
    } catch (e) {
      console.error('[Hayai] erro ao gerar backup:', e);
      toast('Erro ao gerar backup.', 'err');
    }
  };

  container.querySelector('#btnClearData').onclick = async () => {
    if (!confirm('Isso vai apagar todos os dados do mini-ERP (produtos, estoque, movimentações e anúncios vinculados) da sua conta G2-ERP. A sessão do Mercado Livre NÃO será afetada. Continuar?')) return;
    try {
      await wipeUserData();
      toast('Dados do ERP apagados.', 'ok');
      renderSettings();
    } catch (e) {
      console.error('[Hayai] erro ao limpar dados:', e);
      toast('Erro ao limpar dados.', 'err');
    }
  };

  // ── Lojas (multiloja) ──
  container.querySelector('#btnNewStore').onclick = () => openStoreModal(null);
  container.querySelectorAll('[data-edit-store]').forEach(btn => btn.onclick = async () => {
    const stores = await listStores();
    const store = stores.find(s => s.id === btn.dataset.editStore);
    openStoreModal(store);
  });
  container.querySelectorAll('[data-del-store]').forEach(btn => btn.onclick = async () => {
    if (!confirm('Remover esta loja? Anúncios vinculados a ela passarão a usar o estoque físico padrão.')) return;
    try {
      await removeStore(btn.dataset.delStore);
      toast('Loja removida.', 'ok');
      renderSettings();
    } catch (e) {
      console.error('[Hayai] erro ao remover loja:', e);
      toast(e.message || 'Erro ao remover loja.', 'err');
    }
  });
}

function openStoreModal(store) {
  const s = store || { nome: '', canal: 'mercado_livre', ativo: true };
  openModal(store ? `Editar loja — ${s.nome}` : 'Nova loja', `
    <div class="g1"><div class="fl"><label>Nome da loja *</label><input id="st-nome" value="${escapeAttr(s.nome)}" placeholder="Ex: Mercado Livre — Loja 2"></div></div>
    <div class="g2">
      <div class="fl"><label>Canal</label>
        <select id="st-canal">
          <option value="mercado_livre" ${s.canal === 'mercado_livre' ? 'selected' : ''}>Mercado Livre</option>
          <option value="shopee" ${s.canal === 'shopee' ? 'selected' : ''}>Shopee</option>
          <option value="loja_propria" ${s.canal === 'loja_propria' ? 'selected' : ''}>Loja própria</option>
          <option value="outro" ${s.canal === 'outro' ? 'selected' : ''}>Outro</option>
        </select>
      </div>
      <div class="fl"><label>Status</label>
        <select id="st-ativo">
          <option value="1" ${s.ativo ? 'selected' : ''}>Ativa</option>
          <option value="0" ${!s.ativo ? 'selected' : ''}>Inativa</option>
        </select>
      </div>
    </div>
    <button class="btn-auth" id="st-save" style="width:100%;margin-top:8px">Salvar loja</button>
  `, (body) => {
    body.querySelector('#st-save').onclick = async () => {
      try {
        const nome = body.querySelector('#st-nome').value.trim();
        if (!nome) { toast('Informe o nome da loja.', 'warn'); return; }
        await saveStore({
          id: s.id,
          nome,
          canal: body.querySelector('#st-canal').value,
          ativo: body.querySelector('#st-ativo').value === '1',
          criadoEm: s.criadoEm,
        });
        toast('Loja salva.', 'ok');
        closeModal();
        renderSettings();
      } catch (e) {
        console.error('[Hayai] erro ao salvar loja:', e);
        toast('Erro ao salvar loja.', 'err');
      }
    };
  });
}

function stripPhotos(p) {
  const { fotos, ...rest } = p;
  return rest;
}

function escapeAttr(s) {
  return String(s || '').replace(/"/g, '&quot;');
}
