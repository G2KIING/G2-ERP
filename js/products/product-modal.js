// ═══════════════════════════════════════════════════════════
// PRODUCT-MODAL — modal de criar/editar produto (Módulo 2),
// com fotos do catálogo, categorias 100% personalizadas
// (js/products/categories.js) e estoque virtual por loja
// (Multiloja — preparado, edita apenas se houver mais de 1 loja).
// ═══════════════════════════════════════════════════════════

import { escapeHtml, nextSku } from '../core/helpers.js';
import { openModal, closeModal } from '../ui/modal.js';
import { toast } from '../ui/toast.js';
import { DEFAULT_MIN_QTY } from '../core/constants.js';
import { saveProduct, listProducts } from './products.js';
import { getInventory } from '../inventory/inventory.js';
import { renderPhotoGrid } from './product-photos.js';
import { listStores, DEFAULT_STORE_ID } from '../inventory/stores.js';
import { listStockLinks, setStockLink } from '../inventory/stock-links.js';
import { listCategories, saveCategory } from './categories.js';

const NEW_CATEGORY_VALUE = '__new__';

/**
 * @param {object|null} product - null para "novo produto"
 * @param {() => void} onSaved - callback após salvar com sucesso (ex: renderProducts)
 */
export async function openProductModal(product, onSaved) {
  try {
    const isEdit = !!product;
    let qtdAtual = 0;
    let fotos = [];
    if (isEdit) {
      const inv = await getInventory(product.id);
      qtdAtual = inv?.quantity || 0;
      fotos = Array.isArray(product.fotos) ? [...product.fotos] : [];
    }
    const p = product || {
      sku: '', codigoInterno: '', nome: '', descricao: '', marca: '', fornecedor: '',
      categoria: '', codigoOriginal: '', precoCusto: '', precoVenda: '',
      quantidadeMinima: DEFAULT_MIN_QTY, localizacao: '', status: 'Ativo',
    };

    const [stores, categories] = await Promise.all([listStores(), listCategories()]);
    const showMultiStore = stores.length > 1;
    let stockLinks = [];
    if (isEdit && showMultiStore) {
      stockLinks = await listStockLinks(product.id);
    }

    openModal(isEdit ? `Editar produto — ${p.sku}` : 'Novo produto', `
      <div class="g1"><div class="fl"><label>Fotos do produto</label><div id="pm-photos"></div></div></div>
      <div class="g2">
        <div class="fl"><label>SKU</label><input id="pm-sku" value="${escapeHtml(p.sku)}" placeholder="auto-gerado se vazio"></div>
        <div class="fl"><label>Código interno</label><input id="pm-codint" value="${escapeHtml(p.codigoInterno)}"></div>
      </div>
      <div class="g1"><div class="fl"><label>Nome *</label><input id="pm-nome" value="${escapeHtml(p.nome)}"></div></div>
      <div class="g1"><div class="fl"><label>Descrição</label><textarea id="pm-desc">${escapeHtml(p.descricao)}</textarea></div></div>
      <div class="g3">
        <div class="fl"><label>Marca</label><input id="pm-marca" value="${escapeHtml(p.marca)}"></div>
        <div class="fl"><label>Fornecedor</label><input id="pm-fornecedor" value="${escapeHtml(p.fornecedor)}"></div>
        <div class="fl"><label>Categoria</label>
          <select id="pm-categoria">
            <option value="">— sem categoria —</option>
            ${categories.map(c => `<option value="${escapeHtml(c.id)}" ${p.categoria === c.id ? 'selected' : ''}>${escapeHtml(c.nome)}</option>`).join('')}
            <option value="${NEW_CATEGORY_VALUE}">+ Criar nova categoria...</option>
          </select>
        </div>
      </div>
      <div id="pm-cat-new-row" class="g1" style="display:none">
        <div class="fl"><label>Nome da nova categoria</label><input id="pm-cat-new-input" placeholder="Ex: Pisca, Suspensão, Filtros..."></div>
      </div>
      <div class="g3">
        <div class="fl"><label>Código original</label><input id="pm-codorig" value="${escapeHtml(p.codigoOriginal)}"></div>
        <div class="fl"><label>Preço de custo (R$)</label><input id="pm-custo" type="number" step="0.01" value="${p.precoCusto}"></div>
        <div class="fl"><label>Preço de venda (R$)</label><input id="pm-venda" type="number" step="0.01" value="${p.precoVenda}"></div>
      </div>
      <div class="g3">
        <div class="fl"><label>Quantidade (estoque físico)</label><input id="pm-qtd" type="number" step="1" value="${qtdAtual}"></div>
        <div class="fl"><label>Quantidade mínima</label><input id="pm-qtdmin" type="number" step="1" value="${p.quantidadeMinima}"></div>
        <div class="fl"><label>Localização física</label><input id="pm-loc" value="${escapeHtml(p.localizacao)}"></div>
      </div>
      <div class="g1"><div class="fl"><label>Status</label>
        <select id="pm-status"><option ${p.status === 'Ativo' ? 'selected' : ''}>Ativo</option><option ${p.status === 'Inativo' ? 'selected' : ''}>Inativo</option></select>
      </div></div>

      ${showMultiStore ? renderMultiStoreSection(stores, stockLinks) : ''}

      <button class="btn-auth" id="pm-save" style="width:100%;margin-top:8px">Salvar produto</button>
    `, (body) => {
      // fotos
      const photosContainer = body.querySelector('#pm-photos');
      renderPhotoGrid(photosContainer, fotos);

      // categoria: campo "nova categoria" só aparece quando selecionado
      const catSelect = body.querySelector('#pm-categoria');
      const catNewWrap = body.querySelector('#pm-cat-new-row');
      const catNewInput = body.querySelector('#pm-cat-new-input');
      catSelect.onchange = () => {
        catNewWrap.style.display = catSelect.value === NEW_CATEGORY_VALUE ? 'block' : 'none';
        if (catSelect.value === NEW_CATEGORY_VALUE) catNewInput.focus();
      };

      body.querySelector('#pm-save').onclick = async () => {
        try {
          const nome = body.querySelector('#pm-nome').value.trim();
          if (!nome) { toast('Informe o nome do produto.', 'warn'); return; }

          // resolve categoria: cria uma nova se for o caso
          let categoriaId = catSelect.value;
          if (categoriaId === NEW_CATEGORY_VALUE) {
            const novoNome = catNewInput.value.trim();
            if (!novoNome) { toast('Digite o nome da nova categoria.', 'warn'); return; }
            const novaCategoria = await saveCategory(novoNome);
            categoriaId = novaCategoria.id;
          }

          const saved = await saveProduct({
            id: p.id,
            sku: body.querySelector('#pm-sku').value.trim() || undefined,
            codigoInterno: body.querySelector('#pm-codint').value.trim(),
            nome,
            descricao: body.querySelector('#pm-desc').value.trim(),
            marca: body.querySelector('#pm-marca').value.trim(),
            fornecedor: body.querySelector('#pm-fornecedor').value.trim(),
            categoria: categoriaId,
            codigoOriginal: body.querySelector('#pm-codorig').value.trim(),
            precoCusto: body.querySelector('#pm-custo').value,
            precoVenda: body.querySelector('#pm-venda').value,
            quantidade: body.querySelector('#pm-qtd').value,
            quantidadeMinima: body.querySelector('#pm-qtdmin').value,
            localizacao: body.querySelector('#pm-loc').value.trim(),
            status: body.querySelector('#pm-status').value,
            fotos,
          });

          // salva estoque virtual por loja (multiloja)
          if (showMultiStore) {
            for (const store of stores) {
              const input = body.querySelector(`[data-store-qty="${store.id}"]`);
              if (input) await setStockLink(saved.id, store.id, input.value);
            }
          }

          toast('Produto salvo com sucesso.', 'ok');
          closeModal();
          if (onSaved) onSaved();
        } catch (e) {
          console.error('[Hayai] erro ao salvar produto:', e);
          toast('Erro ao salvar produto.', 'err');
        }
      };
    });

    if (!isEdit) {
      const skuInput = document.getElementById('pm-sku');
      if (skuInput) skuInput.placeholder = nextSku((await listProducts()).map(x => x.sku));
    }
  } catch (e) {
    console.error('[Hayai] openProductModal falhou:', e);
    toast('Erro ao abrir o formulário de produto.', 'err');
  }
}

function renderMultiStoreSection(stores, stockLinks) {
  const linkMap = new Map(stockLinks.map(l => [l.storeId, l]));
  return `
    <div class="g1"><div class="fl">
      <label>Estoque virtual por loja (Multiloja)</label>
      <div class="store-stock-list">
        ${stores.map(s => {
          const link = linkMap.get(s.id);
          const isDefault = s.id === DEFAULT_STORE_ID;
          return `
            <div class="store-stock-row">
              <span>${escapeHtml(s.nome)}${isDefault ? ' <span class="badge badge-mu">padrão</span>' : ''}</span>
              <input type="number" min="0" step="1" data-store-qty="${s.id}" value="${link ? link.quantity : ''}" placeholder="usar estoque físico">
            </div>`;
        }).join('')}
      </div>
      <div class="sub">Deixe em branco para usar o estoque físico total nessa loja.</div>
    </div></div>`;
}
