// ═══════════════════════════════════════════════════════════
// PRODUCTS-PAGE — tela unificada "Estoque" (Módulos 2 + 3, estilo
// Bling): lista de produtos com colunas configuráveis, busca,
// filtros (categoria própria, status, estoque baixo), seleção em
// massa + aplicar categoria, importar do ML, exportar CSV.
//
// Mudanças desta rodada:
//  - Filtros (busca/categoria/status/estoque baixo) saíram da barra
//    horizontal e foram para a gaveta lateral "Filtrar"
//    (js/ui/drawer.js), estilo Bling.
//  - Ações (novo produto, exportar, importar do ML, aplicar
//    categoria, colunas) ficam na gaveta lateral "Ações", com lista
//    de ícones + bloco "Informações" (quantidade de produtos).
//  - Categorias 100% personalizadas (js/products/categories.js),
//    sem nenhuma categoria pré-definida.
//  - Coluna "Status" agora é um indicador de ESTOQUE
//    (vermelho = 0, laranja = 1, verde = 2+), não mais Ativo/Inativo.
//  - Colunas visíveis configuráveis, persistido.
//  - Ações da linha agrupadas num menu "⋮" no canto direito.
//
// try/catch em toda chamada assíncrona para não travar a UI.
// ═══════════════════════════════════════════════════════════

import { TABLES, getAll } from '../core/database.js';
import { formatBRL, calcMargin, escapeHtml, exportCSV, debounce } from '../core/helpers.js';
import { renderTable } from '../ui/tables.js';
import { toast } from '../ui/toast.js';
import { DEFAULT_MIN_QTY } from '../core/constants.js';
import {
  listProducts, getProduct, removeProduct, setCategoriaEmMassa, clonarProduto,
} from './products.js';
import {
  ajustarQuantidade, statusFor, openMoveModal, stockBadgeClass, stockBadgeLabel,
} from '../inventory/inventory.js';
import { openProductModal } from './product-modal.js';
import { openProductWizard } from './product-wizard.js';
import { imprimirEtiqueta } from './product-label.js';
import { isAuthenticated } from '../auth/session.js';
import { importarTudo } from '../inventory/ml-import.js';
import { openNfeImportModal } from '../inventory/nfe-modal.js';
import { listStores } from '../inventory/stores.js';
import { sincronizarProdutos } from '../inventory/stock-sync.js';
import { openAdLinkModal } from '../ads/ad-link.js';
import { listCategories, categoryLabel } from './categories.js';
import { COLUMNS, getVisibleColumns, setVisibleColumns } from './column-prefs.js';
import { openDrawer, closeDrawer } from '../ui/drawer.js';
import { openRowMenu } from '../ui/row-menu.js';

// estado de filtros/seleção em memória (some ao trocar de página, ok para uso atual)
const state = {
  busca: '',
  categoria: '',
  status: '',
  apenasBaixo: false,
  selecionados: new Set(),
  pagina: 1,
};

export async function renderProducts() {
  const container = document.getElementById('page-products');
  if (!container) return;

  try {
    const [products, inventories, categories, visibleCols] = await Promise.all([
      listProducts(),
      getAll(TABLES.INVENTORY),
      listCategories(),
      getVisibleColumns(),
    ]);
    const invMap = new Map(inventories.map(i => [i.productId, i]));

    // ── aplica filtros ──
    let filtrados = products.filter(p => {
      if (state.busca) {
        const termo = state.busca.toLowerCase();
        const alvo = `${p.sku} ${p.nome} ${p.codigoOriginal} ${p.codigoInterno}`.toLowerCase();
        if (!alvo.includes(termo)) return false;
      }
      if (state.categoria && p.categoria !== state.categoria) return false;
      if (state.status && p.status !== state.status) return false;
      if (state.apenasBaixo) {
        const inv = invMap.get(p.id) || { quantity: 0, minQuantity: DEFAULT_MIN_QTY };
        if (inv.quantity > inv.minQuantity) return false;
      }
      return true;
    });

    // ── contadores para alertas ──
    let baixos = 0, semEstoque = 0;
    for (const p of products) {
      const inv = invMap.get(p.id) || { quantity: 0, minQuantity: DEFAULT_MIN_QTY };
      const st = statusFor(inv.quantity, inv.minQuantity);
      if (st === 'Estoque baixo') baixos++;
      if (st === 'Sem estoque') semEstoque++;
    }

    const rows = filtrados.map(p => buildRow(p, invMap, categories, visibleCols));
    const headers = buildHeaders(visibleCols);

    const ITEMS_PER_PAGE = 100;
    const totalPages = Math.max(1, Math.ceil(filtrados.length / ITEMS_PER_PAGE));
    if (state.pagina > totalPages) state.pagina = totalPages;
    const pageStart = (state.pagina - 1) * ITEMS_PER_PAGE;
    const pageRows = rows.slice(pageStart, pageStart + ITEMS_PER_PAGE);
    const pageProducts = filtrados.slice(pageStart, pageStart + ITEMS_PER_PAGE);

    const paginacaoHtml = totalPages > 1 ? `
      <div class="pagination">
        ${state.pagina > 1 ? `<button class="page-btn" data-page="${state.pagina - 1}">‹</button>` : '<button class="page-btn" disabled>‹</button>'}
        ${Array.from({length: totalPages}, (_, i) => i + 1).map(n =>
          `<button class="page-btn ${n === state.pagina ? 'active' : ''}" data-page="${n}">${n}</button>`
        ).join('')}
        ${state.pagina < totalPages ? `<button class="page-btn" data-page="${state.pagina + 1}">›</button>` : '<button class="page-btn" disabled>›</button>'}
      </div>` : `<div class="pagination"><button class="page-btn active">1</button></div>`;

    container.innerHTML = `
      <div class="sey">Mini ERP</div>
      <div class="sti">Estoque</div>
      <div class="sde">Produtos, preços, categorias e controle de quantidades — tudo em um lugar.</div>

      ${semEstoque ? `<div class="alert alert-err">⚠ ${semEstoque} produto(s) sem estoque</div>` : ''}
      ${baixos ? `<div class="alert alert-warn">⚠ ${baixos} produto(s) com estoque baixo</div>` : ''}

      <div class="card card-full">
        <div class="toolbar">
          <div class="toolbar-search">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input id="tableSearch" placeholder="Pesquisar por nome, SKU ou código..." value="${escapeHtml(state.busca)}">
            ${state.busca ? `<button class="toolbar-search-clear" id="tableSearchClear" title="Limpar">&times;</button>` : ''}
          </div>
          <button class="btn-sm toolbar-btn" id="btnReload" title="Recarregar produtos">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
          </button>
          <button class="btn-sm toolbar-btn" id="btnOpenFilters">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>
            Filtrar ${activeFilterCount() ? `<span class="toolbar-badge">${activeFilterCount()}</span>` : ''}
          </button>
          <button class="btn-auth toolbar-btn-primary" id="btnOpenActions" style="padding:6px 14px;font-size:13px">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
            Ações
          </button>
          <span class="toolbar-count">Produtos (${filtrados.length}${filtrados.length !== products.length ? ` de ${products.length}` : ''})</span>
          ${state.selecionados.size ? `<span class="toolbar-selected">${state.selecionados.size} selecionado(s) <button class="toolbar-selected-clear" id="clearSelected" title="Limpar seleção">&times;</button></span>` : ''}
        </div>
        <div class="table-scroll">
        ${renderTable(
          headers,
          pageRows,
          'Nenhum produto encontrado. Publique um anúncio, clique em "Novo produto" (gaveta Ações) ou "Importar do ML".'
        )}
        </div>
        <div class="mobile-cards">${buildMobileCards(pageProducts, invMap, categories)}</div>
        ${paginacaoHtml}
      </div>

      <div id="importProgress"></div>`;

    wireEvents(container, categories, products, filtrados);
  } catch (e) {
    console.error('[Hayai] renderProducts falhou:', e);
    container.innerHTML = `<div class="card"><div class="cttl">Estoque</div><div class="table-empty">Erro ao carregar produtos. Veja o console para detalhes.</div></div>`;
  }
}

function activeFilterCount() {
  let n = 0;
  if (state.busca) n++;
  if (state.categoria) n++;
  if (state.status) n++;
  if (state.apenasBaixo) n++;
  return n;
}

function buildHeaders(visibleCols) {
  const headers = ['<input type="checkbox" class="row-check" id="selectAllRows" title="Selecionar todos da página">'];
  for (const col of COLUMNS) {
    if (visibleCols.has(col.id)) headers.push(col.label);
  }
  headers.push('');
  return headers;
}

function buildRow(p, invMap, categories, visibleCols) {
  const inv = invMap.get(p.id) || { quantity: 0, minQuantity: p.quantidadeMinima || DEFAULT_MIN_QTY };
  const margem = calcMargin(p.precoCusto, p.precoVenda);

  const cells = {
    foto: (p.fotos && p.fotos[0])
      ? `<img src="${p.fotos[0]}" class="row-thumb" alt="">`
      : `<div class="row-thumb row-thumb-empty">—</div>`,
    sku: `<span class="copy-cell"><span>${escapeHtml(p.sku)}</span>${p.sku ? copyBtn(p.sku) : ''}</span>`,
    nome: escapeHtml(p.nome),
    categoria: `<span class="copy-cell"><span>${escapeHtml(categoryLabel(categories, p.categoria))}</span>${p.categoria ? copyBtn(categoryLabel(categories, p.categoria)) : ''}</span>`,
    custo: formatBRL(p.precoCusto),
    venda: formatBRL(p.precoVenda),
    margem: margem.toFixed(1) + '%',
    estoque: `<div class="qty-cell">
       <button class="btn-sm qty-btn" data-minus="${p.id}" data-sku="${escapeHtml(p.sku)}">−</button>
       <span>${inv.quantity}</span>
       <button class="btn-sm qty-btn" data-plus="${p.id}" data-sku="${escapeHtml(p.sku)}">+</button>
     </div>`,
    status: `<span class="stock-dot ${stockBadgeClass(inv.quantity)}" title="${escapeHtml(stockBadgeLabel(inv.quantity))}"></span>`,
    marca: escapeHtml(p.marca || '—'),
    ncm: escapeHtml(p.ncm || '—'),
    estoqueMin: String(inv.minQuantity ?? p.quantidadeMinima ?? DEFAULT_MIN_QTY),
  };

  const row = [`<input type="checkbox" class="row-check" data-id="${p.id}" ${state.selecionados.has(p.id) ? 'checked' : ''}>`];
  for (const col of COLUMNS) {
    if (visibleCols.has(col.id)) row.push(cells[col.id]);
  }
  row.push(buildActionsMenu(p));
  return row;
}

function buildActionsMenu(p) {
  return `<button class="btn-sm row-menu-btn" data-menu="${p.id}" data-sku="${escapeHtml(p.sku)}" title="Ações">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg>
  </button>`;
}

/** Botão pequeno de "copiar" reutilizado ao lado de código (SKU) e categoria. */
function copyBtn(value) {
  return `<button class="copy-btn" data-copy="${escapeHtml(value)}" title="Copiar">
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
  </button>`;
}

/**
 * Gera os cards mobile (uma versão alternativa à tabela para celular).
 * O CSS controla qual aparece via media query / body.mobile-mode.
 */
function buildMobileCards(products, invMap, categories) {
  if (!products.length) {
    return '<div class="table-empty">Nenhum produto encontrado.</div>';
  }
  return products.map(p => {
    const inv = invMap.get(p.id) || { quantity: 0, minQuantity: DEFAULT_MIN_QTY };
    const cat = categoryLabel(categories, p.categoria);
    const checked = state.selecionados.has(p.id) ? 'checked' : '';
    const thumb = (p.fotos && p.fotos[0])
      ? `<img class="mob-card-thumb" src="${p.fotos[0]}" alt="">`
      : '<div class="mob-card-thumb-empty">sem<br>foto</div>';

    return `
      <div class="mob-card">
        <input type="checkbox" class="row-check mob-card-check" data-id="${p.id}" ${checked}>
        ${thumb}
        <div class="mob-card-info">
          <div class="mob-card-nome">${escapeHtml(p.nome)}</div>
          <div class="mob-card-meta">
            <span><b>SKU:</b> ${escapeHtml(p.sku)}${p.sku ? copyBtn(p.sku) : ''}</span>
            ${p.categoria ? `<span><b>Cat:</b> ${escapeHtml(cat)}${copyBtn(cat)}</span>` : ''}
          </div>
          <div class="mob-card-row">
            <span class="mob-card-price">${formatBRL(p.precoVenda || 0)}</span>
            <div class="mob-card-qty">
              <button class="btn-sm qty-btn" data-minus="${p.id}" data-sku="${escapeHtml(p.sku)}">−</button>
              <span>${inv.quantity ?? 0}</span>
              <button class="btn-sm qty-btn" data-plus="${p.id}" data-sku="${escapeHtml(p.sku)}">+</button>
            </div>
          </div>
        </div>
        <div class="mob-card-actions">
          <button class="btn-sm row-menu-btn" data-menu="${p.id}" data-sku="${escapeHtml(p.sku)}" title="Ações">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg>
          </button>
        </div>
      </div>`;
  }).join('');
}

function wireEvents(container, categories, products, filtrados) {
  // ── busca rápida (sempre visível) ──
  const searchInput = container.querySelector('#tableSearch');
  if (searchInput) {
    const doSearch = debounce(() => {
      state.busca = searchInput.value;
      state.pagina = 1;
      renderProducts();
      // mantém foco no campo após re-render
      const novo = document.getElementById('tableSearch');
      if (novo) { novo.focus(); novo.setSelectionRange(novo.value.length, novo.value.length); }
    }, 300);
    searchInput.oninput = doSearch;
  }
  const searchClear = container.querySelector('#tableSearchClear');
  if (searchClear) {
    searchClear.onclick = () => { state.busca = ''; state.pagina = 1; renderProducts(); };
  }

  // ── reload ──
  const btnReload = container.querySelector('#btnReload');
  if (btnReload) {
    btnReload.onclick = () => {
      btnReload.classList.add('spinning');
      renderProducts();
      toast('Produtos recarregados.', 'ok');
    };
  }

  // ── limpar seleção ──
  const clearSel = container.querySelector('#clearSelected');
  if (clearSel) {
    clearSel.onclick = () => { state.selecionados.clear(); renderProducts(); };
  }

  // ── selecionar todos da página ──
  const selectAll = container.querySelector('#selectAllRows');
  if (selectAll) {
    const checks = [...container.querySelectorAll('.row-check[data-id]')];
    selectAll.checked = checks.length > 0 && checks.every(cb => cb.checked);
    selectAll.onchange = () => {
      checks.forEach(cb => {
        if (selectAll.checked) state.selecionados.add(cb.dataset.id);
        else state.selecionados.delete(cb.dataset.id);
      });
      renderProducts();
    };
  }

  // ── seleção em massa ──
  container.querySelectorAll('.row-check[data-id]').forEach(cb => {
    cb.onchange = () => {
      if (cb.checked) state.selecionados.add(cb.dataset.id);
      else state.selecionados.delete(cb.dataset.id);
      renderProducts();
    };
  });

  // ── paginação ──
  container.querySelectorAll('[data-page]').forEach(btn => {
    btn.onclick = () => {
      state.pagina = parseInt(btn.dataset.page, 10);
      renderProducts();
    };
  });

  // ── gaveta "Filtrar" (estilo Bling) ──
  container.querySelector('#btnOpenFilters').onclick = () => openFiltersDrawer(categories);

  // ── gaveta "Ações" (estilo Bling) ──
  container.querySelector('#btnOpenActions').onclick = () => openActionsDrawer(products, filtrados);

  // ── ajuste rápido de quantidade ──
  container.querySelectorAll('[data-plus]').forEach(btn => btn.onclick = async () => {
    await ajustarQuantidade(btn.dataset.plus, btn.dataset.sku, +1, 'Ajuste manual (+1)');
    toast('Estoque atualizado.', 'ok');
    renderProducts();
  });
  container.querySelectorAll('[data-minus]').forEach(btn => btn.onclick = async () => {
    await ajustarQuantidade(btn.dataset.minus, btn.dataset.sku, -1, 'Ajuste manual (-1)');
    toast('Estoque atualizado.', 'ok');
    renderProducts();
  });

  // ── copiar código/categoria (tabela e cards mobile) ──
  container.querySelectorAll('.copy-btn').forEach(btn => {
    btn.onclick = async (e) => {
      e.stopPropagation();
      const value = btn.dataset.copy || '';
      try {
        await navigator.clipboard.writeText(value);
        toast(`Copiado: ${value}`, 'ok');
      } catch (err) {
        console.error('[Hayai] erro ao copiar:', err);
        toast('Não foi possível copiar.', 'err');
      }
    };
  });

  // ── menu "⋮" de ações por linha (painel flutuante, sem cortar/rolar) ──
  container.querySelectorAll('[data-menu]').forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const id = btn.dataset.menu;
      const sku = btn.dataset.sku;
      openRowMenu(btn, [
        {
          icon: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><polyline points="23 20 23 14 17 14"/><path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15"/></svg>`,
          label: 'Movimentar',
          onClick: () => openMoveModal(id, sku, renderProducts)
        },
        {
          icon: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,
          label: 'Editar',
          onClick: async () => { const p = await getProduct(id); openProductWizard(p, renderProducts); }
        },
        {
          icon: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`,
          label: 'Vincular ao ML',
          onClick: async () => { const p = await getProduct(id); openAdLinkModal(p, renderProducts); }
        },
        { separator: true },
        {
          icon: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>`,
          label: 'Imprimir etiqueta',
          onClick: async () => { const p = await getProduct(id); imprimirEtiqueta(p); }
        },
        {
          icon: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
          label: 'Clonar produto',
          onClick: async () => {
            try {
              await clonarProduto(id);
              toast('Produto clonado.', 'ok');
              renderProducts();
            } catch (e) {
              toast('Erro ao clonar: ' + e.message, 'err');
            }
          }
        },
        { separator: true },
        {
          icon: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`,
          label: 'Excluir',
          danger: true,
          onClick: async () => {
            if (!confirm('Excluir este produto? Isso também remove o estoque associado (não afeta anúncios já publicados no ML).')) return;
            const ok = await removeProduct(id);
            if (ok) { toast('Produto excluído.', 'ok'); state.selecionados.delete(id); }
            else toast('Erro ao excluir produto.', 'err');
            renderProducts();
          }
        },
      ]);
    };
  });
}

function openBulkCategoryModal() {
  if (!state.selecionados.size) return;
  Promise.all([import('../ui/modal.js'), listCategories()]).then(([{ openModal, closeModal }, categories]) => {
    if (!categories.length) {
      toast('Crie uma categoria primeiro pelo cadastro do produto (botão "+ Novo produto" ou "Editar").', 'warn');
      return;
    }
    openModal(`Aplicar categoria a ${state.selecionados.size} produto(s)`, `
      <div class="g1"><div class="fl"><label>Categoria</label>
        <select id="bulk-cat">
          ${categories.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.nome)}</option>`).join('')}
        </select>
      </div></div>
      <button class="btn-auth" id="bulk-save" style="width:100%;margin-top:8px">Aplicar</button>
    `, (body) => {
      body.querySelector('#bulk-save').onclick = async () => {
        try {
          const cat = body.querySelector('#bulk-cat').value;
          const ok = await setCategoriaEmMassa([...state.selecionados], cat);
          toast(`Categoria aplicada a ${ok} produto(s).`, 'ok');
          state.selecionados.clear();
          closeModal();
          renderProducts();
        } catch (e) {
          console.error('[Hayai] erro ao aplicar categoria em massa:', e);
          toast('Erro ao aplicar categoria.', 'err');
        }
      };
    });
  });
}

// ─────────────────────────────────────────
// MODAL DE EXPORTAÇÃO (estilo Bling — Imagem 8)
// ─────────────────────────────────────────

async function openExportModal() {
  const { openModal, closeModal } = await import('../ui/modal.js');
  const stores = await listStores();

  openModal('Exportação de Produtos', `
    <div class="sub" style="margin-bottom:16px;line-height:1.6">
      Exporte seus produtos cadastrados no G2-ERP para usar em outras plataformas ou como backup.
    </div>

    <div class="g1"><div class="fl">
      <label>Exportar produtos para</label>
      <select id="exp-canal">
        <option value="arquivo">Arquivo (CSV / JSON)</option>
        <option value="mercado_livre" disabled>Mercado Livre — use a tela "Publicar"</option>
        <option value="shopee" disabled>Shopee — em breve</option>
        <option value="amazon" disabled>Amazon — em breve</option>
        <option value="site" disabled>Site próprio — em breve</option>
      </select>
      <div class="sub" style="margin-top:4px">Integração direta com outras plataformas (multiloja) será adicionada em breve. Por enquanto, exporte como arquivo.</div>
    </div></div>

    <div class="g1"><div class="fl">
      <label>Formato do arquivo</label>
      <select id="exp-formato">
        <option value="csv">CSV (Excel, Google Sheets)</option>
        <option value="json">JSON (backup completo)</option>
      </select>
    </div></div>

    <div class="g1"><div class="fl">
      <label>Quais produtos exportar</label>
      <select id="exp-escopo">
        <option value="todos">Todos os produtos</option>
        <option value="ativos">Apenas produtos ativos</option>
        <option value="baixo">Apenas com estoque baixo</option>
        <option value="selecionados" ${state.selecionados.size ? '' : 'disabled'}>Apenas selecionados (${state.selecionados.size})</option>
      </select>
    </div></div>

    <div class="g1"><div class="fl">
      <label>Considerar o estoque do depósito</label>
      <select id="exp-deposito">
        <option value="todos">Todos os depósitos</option>
        ${stores.map(s => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.nome)}</option>`).join('')}
      </select>
    </div></div>

    <button class="btn-auth" id="exp-go" style="width:100%;margin-top:12px">Exportar agora</button>
  `, (body) => {
    body.querySelector('#exp-go').onclick = async () => {
      try {
        const formato = body.querySelector('#exp-formato').value;
        const escopo = body.querySelector('#exp-escopo').value;

        const [allProducts, categories, invList] = await Promise.all([
          listProducts(), listCategories(), getAll(TABLES.INVENTORY),
        ]);
        const invMap = new Map(invList.map(i => [i.productId, i]));

        let lista = allProducts;
        if (escopo === 'ativos') lista = lista.filter(p => p.status === 'Ativo');
        else if (escopo === 'baixo') lista = lista.filter(p => {
          const inv = invMap.get(p.id);
          return inv && inv.quantity <= (inv.minQuantity ?? DEFAULT_MIN_QTY);
        });
        else if (escopo === 'selecionados') lista = lista.filter(p => state.selecionados.has(p.id));

        if (!lista.length) { toast('Nenhum produto no escopo selecionado.', 'warn'); return; }

        if (formato === 'json') {
          const blob = new Blob([JSON.stringify(lista, null, 2)], { type: 'application/json' });
          baixarBlob(blob, 'produtos.json');
        } else {
          exportCSV('produtos.csv', lista.map(p => {
            const inv = invMap.get(p.id) || {};
            return {
              sku: p.sku, codigo_interno: p.codigoInterno, nome: p.nome, marca: p.marca,
              categoria: categoryLabel(categories, p.categoria), ncm: p.ncm || '',
              custo: p.precoCusto, venda: p.precoVenda,
              estoque: inv.quantity ?? 0, estoque_minimo: inv.minQuantity ?? '',
              status: p.status,
            };
          }));
        }

        toast(`${lista.length} produto(s) exportado(s).`, 'ok');
        closeModal();
      } catch (e) {
        console.error('[Hayai] export falhou:', e);
        toast('Erro ao exportar: ' + e.message, 'err');
      }
    };
  });
}

function baixarBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}

async function openColumnsModal() {
  try {
    const visible = await getVisibleColumns();

    openDrawer('Informações visíveis', `
      <div class="cols-sub">Selecione abaixo quais colunas deseja que estejam visíveis na listagem.</div>

      <label class="col-toggle col-toggle-all">
        <span class="col-toggle-label">Todos</span>
        <span class="switch">
          <input type="checkbox" id="col-all" ${COLUMNS.every(c => visible.has(c.id)) ? 'checked' : ''}>
          <span class="switch-slider"></span>
        </span>
      </label>
      <div class="col-divider"></div>

      <div class="cols-list">
        ${COLUMNS.map(c => `
          <label class="col-toggle">
            <span class="col-toggle-label">${escapeHtml(c.label)}</span>
            <span class="switch">
              <input type="checkbox" data-col="${c.id}" ${visible.has(c.id) ? 'checked' : ''} ${c.always ? 'disabled' : ''}>
              <span class="switch-slider"></span>
            </span>
          </label>`).join('')}
      </div>
      <div class="cols-sub" style="margin-top:10px">A coluna "Nome" fica sempre visível.</div>
    `, (body) => {
      const salvar = async () => {
        const ids = [...body.querySelectorAll('[data-col]')].filter(i => i.checked).map(i => i.dataset.col);
        await setVisibleColumns(ids);
        renderProducts();
      };

      // toggle individual — aplica na hora
      body.querySelectorAll('[data-col]').forEach(cb => {
        cb.onchange = async () => {
          await salvar();
          // atualiza o "Todos"
          const all = body.querySelector('#col-all');
          if (all) all.checked = [...body.querySelectorAll('[data-col]')].every(i => i.checked);
        };
      });

      // toggle "Todos"
      const allToggle = body.querySelector('#col-all');
      if (allToggle) {
        allToggle.onchange = async () => {
          body.querySelectorAll('[data-col]').forEach(cb => {
            if (!cb.disabled) cb.checked = allToggle.checked;
          });
          await salvar();
        };
      }
    });
  } catch (e) {
    console.error('[Hayai] openColumnsModal falhou:', e);
    toast('Erro ao abrir configuração de colunas.', 'err');
  }
}

// ─────────────────────────────────────────
// GAVETA "FILTRAR" (estilo Bling — Imagem 1)
// ─────────────────────────────────────────

function openFiltersDrawer(categories) {
  openDrawer('Filtrar', `
    <div class="drawer-section">
      <label class="drawer-label">Busca</label>
      <input type="search" id="dr-busca" class="flt-search" placeholder="Nome, SKU ou código..." value="${escapeHtml(state.busca)}">
    </div>

    <div class="drawer-section">
      <label class="drawer-label">Categoria</label>
      <select id="dr-categoria" class="drawer-select">
        <option value="">Todas</option>
        ${categories.map(c => `<option value="${escapeHtml(c.id)}" ${state.categoria === c.id ? 'selected' : ''}>${escapeHtml(c.nome)}</option>`).join('')}
      </select>
    </div>

    <div class="drawer-section">
      <label class="drawer-label">Status</label>
      <select id="dr-status" class="drawer-select">
        <option value="">Todos</option>
        <option value="Ativo" ${state.status === 'Ativo' ? 'selected' : ''}>Ativo</option>
        <option value="Inativo" ${state.status === 'Inativo' ? 'selected' : ''}>Inativo</option>
      </select>
    </div>

    <div class="drawer-section">
      <label class="drawer-label">Estoque</label>
      <label class="flt-check"><input type="checkbox" id="dr-baixo" ${state.apenasBaixo ? 'checked' : ''}> Mostrar apenas estoque baixo</label>
    </div>

    <div class="drawer-actions">
      <button class="btn-sm" id="dr-clear">Limpar filtros</button>
      <button class="btn-auth" id="dr-apply">Filtrar</button>
    </div>
  `, (body) => {
    body.querySelector('#dr-apply').onclick = () => {
      state.busca = body.querySelector('#dr-busca').value;
      state.categoria = body.querySelector('#dr-categoria').value;
      state.status = body.querySelector('#dr-status').value;
      state.apenasBaixo = body.querySelector('#dr-baixo').checked;
      closeDrawer();
      renderProducts();
    };
    body.querySelector('#dr-clear').onclick = () => {
      state.busca = '';
      state.categoria = '';
      state.status = '';
      state.apenasBaixo = false;
      closeDrawer();
      renderProducts();
    };
    // aplica busca em tempo real (debounced), sem precisar clicar em "Filtrar"
    body.querySelector('#dr-busca').oninput = debounce((e) => {
      state.busca = e.target.value;
      renderProducts();
      // mantém a gaveta aberta após o re-render
      setTimeout(() => openFiltersDrawer(categories), 0);
    }, 400);
  });
}

// ─────────────────────────────────────────
// GAVETA "AÇÕES" (estilo Bling — Imagem 2)
// ─────────────────────────────────────────

function openActionsDrawer(products, filtrados) {
  const selCount = state.selecionados.size;
  openDrawer('Ações', `
    <button class="drawer-cta" id="act-new">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
      Incluir produto
    </button>

    <div class="drawer-list">
      <button class="drawer-item" id="act-import" ${isAuthenticated() ? '' : 'disabled title="Conecte-se ao Mercado Livre primeiro"'}>
        <svg class="drawer-item-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
        <span>Importar anúncios do Mercado Livre</span>
      </button>
      <button class="drawer-item" id="act-import-nfe">
        <svg class="drawer-item-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><polyline points="9 15 12 12 15 15"/></svg>
        <span>Importar produtos por NF-e (XML)</span>
      </button>
      <button class="drawer-item" id="act-export">
        <svg class="drawer-item-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        <span>Exportar produtos (CSV)</span>
      </button>
    </div>

    <button class="drawer-more-toggle" id="act-more-toggle">
      <span class="drawer-more-icon">+</span>
      <span>Mais ações</span>
    </button>
    <div class="drawer-more-panel" id="act-more-panel">
      <div class="drawer-more-group">
        <div class="drawer-more-group-title">Seleção</div>
        <button class="drawer-more-item" id="act-bulk-cat" ${selCount ? '' : 'disabled'}>
          Incluir categoria para selecionados ${selCount ? `(${selCount})` : ''}
        </button>
        <button class="drawer-more-item" id="act-sync-selected" ${selCount && isAuthenticated() ? '' : 'disabled'} ${!isAuthenticated() ? 'title="Conecte-se ao Mercado Livre primeiro"' : ''}>
          Sincronizar estoque para selecionados ${selCount ? `(${selCount})` : ''}
        </button>
      </div>
      <div class="drawer-more-group">
        <div class="drawer-more-group-title">Exibição</div>
        <button class="drawer-more-item" id="act-columns">
          Colunas visíveis
        </button>
      </div>
    </div>

    <div class="drawer-info">
      <div class="drawer-info-title">Informações</div>
      <div class="drawer-info-row"><span>Quantidade de produtos</span><b>${products.length}</b></div>
      ${filtrados.length !== products.length ? `<div class="drawer-info-row"><span>Exibidos com o filtro atual</span><b>${filtrados.length}</b></div>` : ''}
      <div class="drawer-info-row"><span>Selecionados</span><b>${selCount}</b></div>
    </div>
  `, (body) => {
    const moreToggle = body.querySelector('#act-more-toggle');
    const morePanel = body.querySelector('#act-more-panel');
    moreToggle.onclick = () => {
      const aberto = morePanel.classList.toggle('open');
      moreToggle.querySelector('.drawer-more-icon').textContent = aberto ? '−' : '+';
    };

    body.querySelector('#act-new').onclick = () => {
      closeDrawer();
      openProductWizard(null, renderProducts);
    };

    body.querySelector('#act-export').onclick = () => {
      closeDrawer();
      openExportModal();
    };

    body.querySelector('#act-import-nfe').onclick = () => {
      closeDrawer();
      openNfeImportModal(renderProducts);
    };

    const btnImport = body.querySelector('#act-import');
    if (btnImport) {
      btnImport.onclick = async () => {
        if (!isAuthenticated()) { toast('Conecte-se ao Mercado Livre primeiro.', 'warn'); return; }
        closeDrawer();
        const progress = document.getElementById('importProgress');
        progress.innerHTML = `<div class="card"><div class="cttl">Importando anúncios do Mercado Livre</div><div id="importMsg" class="sub">Iniciando...</div></div>`;
        const msgEl = progress.querySelector('#importMsg');
        try {
          const resumo = await importarTudo((etapa, done, total) => {
            const labels = { listando: 'Listando anúncios', detalhes: 'Buscando detalhes', importando: 'Importando produtos' };
            msgEl.textContent = `${labels[etapa] || etapa}: ${done} / ${total}`;
          });
          toast(`Importação concluída: ${resumo.novos} novo(s), ${resumo.atualizados} atualizado(s).`, 'ok');
          progress.innerHTML = '';
          renderProducts();
        } catch (e) {
          console.error('[Hayai] importação falhou:', e);
          toast('Erro ao importar do Mercado Livre: ' + (e.message || ''), 'err');
          progress.innerHTML = '';
        }
      };
    }

    body.querySelector('#act-bulk-cat').onclick = () => {
      closeDrawer();
      openBulkCategoryModal();
    };

    const btnSync = body.querySelector('#act-sync-selected');
    if (btnSync) {
      btnSync.onclick = async () => {
        if (!isAuthenticated()) { toast('Conecte-se ao Mercado Livre primeiro.', 'warn'); return; }
        if (!state.selecionados.size) { toast('Selecione ao menos um produto.', 'warn'); return; }
        closeDrawer();
        toast('Sincronizando estoque dos selecionados...', 'info');
        try {
          await sincronizarProdutos(state.selecionados);
          renderProducts();
        } catch (e) {
          console.error('[Hayai] erro ao sincronizar selecionados:', e);
          toast('Erro ao sincronizar estoque.', 'err');
        }
      };
    }

    body.querySelector('#act-columns').onclick = () => {
      openColumnsModal();
    };
  });
}
