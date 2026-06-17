// ═══════════════════════════════════════════════════════════
// PRODUCT-WIZARD — cadastro de produto em etapas, estilo Bling.
//
// Etapas:
//  1. Dados básicos (nome, SKU, preço, categoria, condição)
//  2. Características (marca, fornecedor, código original, descrição)
//  3. Imagens (até 6 fotos, reaproveitando product-photos.js)
//  4. Estoque (quantidade, mínimo, localização)
//  5. Tributação (custo, NCM — campos de referência fiscal)
//  (Variações — em breve)
//
// O wizard abre numa div #wizardOverlay que cobre o app inteiro,
// igual ao Bling faz (não é um modal pequeno, é tela cheia).
// ═══════════════════════════════════════════════════════════

import { escapeHtml, nextSku } from '../core/helpers.js';
import { toast } from '../ui/toast.js';
import { DEFAULT_MIN_QTY } from '../core/constants.js';
import { saveProduct, listProducts } from './products.js';
import { listCategories, saveCategory } from './categories.js';
import { renderPhotoGrid } from './product-photos.js';

const STEPS = [
  { id: 1, label: 'Dados básicos',     optional: false },
  { id: 2, label: 'Características',   optional: true },
  { id: 3, label: 'Imagens',           optional: true },
  { id: 4, label: 'Estoque',           optional: true },
  { id: 5, label: 'Tributação',        optional: true },
  { id: 6, label: 'Variações',         optional: true, soon: true },
];

let _overlay = null;
let _currentStep = 1;
let _data = {};
let _fotos = [];
let _onDone = null;

export async function openProductWizard(existing, onDone) {
  _onDone = onDone;
  _currentStep = 1;
  _fotos = Array.isArray(existing?.fotos) ? [...existing.fotos] : [];
  _data = existing ? { ...existing } : {};

  const categories = await listCategories();
  const products = await listProducts();
  const nextSkuVal = existing?.sku || nextSku(products.map(p => p.sku));

  _overlay = document.getElementById('wizardOverlay') || createOverlay();
  renderWizard(categories, nextSkuVal, existing);
  _overlay.style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function closeWizard() {
  if (_overlay) _overlay.style.display = 'none';
  document.body.style.overflow = '';
}

function createOverlay() {
  const el = document.createElement('div');
  el.id = 'wizardOverlay';
  el.className = 'wizard-overlay';
  document.body.appendChild(el);
  return el;
}

function renderWizard(categories, nextSkuVal, existing) {
  _overlay.innerHTML = `
    <div class="wizard-container">
      <!-- Sidebar de etapas -->
      <aside class="wizard-aside">
        <div class="wizard-aside-title">${existing ? 'Editar produto' : 'Cadastrar novo produto'}</div>
        <div class="wizard-aside-sub">Navegue entre as etapas do cadastro</div>
        <nav class="wizard-steps">
          ${STEPS.map(s => `
            <button class="wizard-step ${s.id === _currentStep ? 'active' : ''} ${s.soon ? 'soon' : ''}" data-step="${s.id}" ${s.soon ? 'disabled' : ''}>
              <span class="wizard-step-num ${s.id < _currentStep ? 'done' : s.id === _currentStep ? 'current' : ''}">
                ${s.id < _currentStep
                  ? `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>`
                  : s.id}
              </span>
              <span class="wizard-step-label">${s.label}${s.optional ? ' <span class="wizard-optional">(opcional)</span>' : ''}</span>
            </button>
          `).join('')}
        </nav>
        <button class="wizard-btn-outline" id="wzSaveNow">Salvar e fechar</button>
      </aside>

      <!-- Conteúdo da etapa -->
      <main class="wizard-main">
        <div class="wizard-topbar">
          <div class="wizard-topbar-title">${STEPS[_currentStep - 1].label}</div>
          <button class="wizard-close" id="wzClose">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <div class="wizard-body" id="wizardBody">
          ${renderStep(_currentStep, categories, nextSkuVal, existing)}
        </div>

        <div class="wizard-footer">
          ${_currentStep > 1 ? `<button class="wizard-btn-outline" id="wzPrev">← Anterior</button>` : '<div></div>'}
          ${_currentStep < STEPS.filter(s => !s.soon).length
            ? `<button class="btn-auth wizard-btn-next" id="wzNext">Próxima etapa →</button>`
            : `<button class="btn-auth wizard-btn-next" id="wzFinish">Salvar produto</button>`}
        </div>
      </main>
    </div>`;

  // fotos: monta o grid na etapa 3
  if (_currentStep === 3) {
    const photoContainer = document.getElementById('wzPhotos');
    if (photoContainer) renderPhotoGrid(photoContainer, _fotos);
  }

  wireWizardEvents(categories, nextSkuVal, existing);
}

function renderStep(step, categories, nextSkuVal, existing) {
  switch (step) {
    case 1: return renderStep1(categories, nextSkuVal, existing);
    case 2: return renderStep2(existing);
    case 3: return renderStep3();
    case 4: return renderStep4(existing);
    case 5: return renderStep5(existing);
    default: return '';
  }
}

function renderStep1(categories, nextSkuVal, existing) {
  const p = existing || {};
  return `
    <div class="wz-section">
      <div class="wz-section-title">Identificação <span class="wz-required">(*) Campos obrigatórios</span></div>
      <div class="wz-grid-3">
        <div class="wz-field wz-span-2">
          <label class="wz-label">Nome <span class="wz-req">*</span></label>
          <input id="wz-nome" class="wz-input" value="${escapeHtml(p.nome || '')}" placeholder="Nome do produto">
        </div>
        <div class="wz-field">
          <label class="wz-label">Código (SKU)</label>
          <input id="wz-sku" class="wz-input" value="${escapeHtml(p.sku || '')}" placeholder="${escapeHtml(nextSkuVal)}">
        </div>
      </div>
      <div class="wz-grid-3">
        <div class="wz-field">
          <label class="wz-label">Preço de venda</label>
          <input id="wz-preco" class="wz-input" type="number" step="0.01" value="${p.precoVenda || ''}">
        </div>
        <div class="wz-field">
          <label class="wz-label">Unidade</label>
          <select id="wz-unidade" class="wz-select">
            ${['UN','PC','KG','MT','CX','PAR','LT','M2'].map(u => `<option ${(p.localizacao === u || u === 'UN') ? 'selected' : ''}>${u}</option>`).join('')}
          </select>
        </div>
        <div class="wz-field">
          <label class="wz-label">Condição</label>
          <select id="wz-condicao" class="wz-select">
            <option value="new" ${!p.condicao || p.condicao === 'new' ? 'selected' : ''}>Novo</option>
            <option value="used" ${p.condicao === 'used' ? 'selected' : ''}>Usado</option>
            <option value="not_specified" ${p.condicao === 'not_specified' ? 'selected' : ''}>Não Especificado</option>
          </select>
        </div>
      </div>
      <div class="wz-grid-2">
        <div class="wz-field">
          <label class="wz-label">Categoria</label>
          <div style="display:flex;gap:8px">
            <select id="wz-categoria" class="wz-select" style="flex:1">
              <option value="">Sem categoria</option>
              ${categories.map(c => `<option value="${escapeHtml(c.id)}" ${p.categoria === c.id ? 'selected' : ''}>${escapeHtml(c.nome)}</option>`).join('')}
              <option value="__new__">+ Criar nova categoria...</option>
            </select>
          </div>
          <div id="wz-cat-new" style="display:none;margin-top:6px">
            <input id="wz-cat-new-input" class="wz-input" placeholder="Nome da nova categoria">
          </div>
        </div>
        <div class="wz-field">
          <label class="wz-label">Código interno</label>
          <input id="wz-codint" class="wz-input" value="${escapeHtml(p.codigoInterno || '')}" placeholder="Código interno ou de barras">
        </div>
      </div>
    </div>`;
}

function renderStep2(existing) {
  const p = existing || {};
  return `
    <div class="wz-section">
      <div class="wz-section-title">Características do produto</div>
      <div class="wz-grid-2">
        <div class="wz-field">
          <label class="wz-label">Marca</label>
          <input id="wz-marca" class="wz-input" value="${escapeHtml(p.marca || '')}" placeholder="Ex: Honda, Yamaha...">
        </div>
        <div class="wz-field">
          <label class="wz-label">Fornecedor</label>
          <input id="wz-fornecedor" class="wz-input" value="${escapeHtml(p.fornecedor || '')}" placeholder="Nome do fornecedor">
        </div>
      </div>
      <div class="wz-grid-2">
        <div class="wz-field">
          <label class="wz-label">Código original (fabricante)</label>
          <input id="wz-codorig" class="wz-input" value="${escapeHtml(p.codigoOriginal || '')}" placeholder="Ex: 12345-KCB-000">
        </div>
        <div class="wz-field">
          <label class="wz-label">Localização física</label>
          <input id="wz-loc" class="wz-input" value="${escapeHtml(p.localizacao || '')}" placeholder="Ex: Prateleira A3">
        </div>
      </div>
      <div class="wz-field">
        <label class="wz-label">Descrição</label>
        <textarea id="wz-desc" class="wz-textarea" rows="5" placeholder="Descrição detalhada do produto...">${escapeHtml(p.descricao || '')}</textarea>
      </div>
    </div>`;
}

function renderStep3() {
  return `
    <div class="wz-section">
      <div class="wz-section-title">Imagens do produto</div>
      <div class="sub" style="margin-bottom:14px">Adicione até 6 fotos. Essas imagens ficam no catálogo interno do G2-ERP, independente das fotos enviadas ao Mercado Livre.</div>
      <div id="wzPhotos"></div>
    </div>`;
}

function renderStep4(existing) {
  const p = existing || {};
  return `
    <div class="wz-section">
      <div class="wz-section-title">Controle de estoque</div>
      <div class="wz-grid-3">
        <div class="wz-field">
          <label class="wz-label">Quantidade inicial</label>
          <input id="wz-qtd" class="wz-input" type="number" min="0" step="1" value="${p.quantidade || 0}">
        </div>
        <div class="wz-field">
          <label class="wz-label">Quantidade mínima</label>
          <input id="wz-qtdmin" class="wz-input" type="number" min="0" step="1" value="${p.quantidadeMinima || DEFAULT_MIN_QTY}">
          <div class="sub" style="margin-top:4px">Alerta de estoque baixo abaixo desse valor.</div>
        </div>
        <div class="wz-field">
          <label class="wz-label">Status</label>
          <select id="wz-status" class="wz-select">
            <option value="Ativo" ${!p.status || p.status === 'Ativo' ? 'selected' : ''}>Ativo</option>
            <option value="Inativo" ${p.status === 'Inativo' ? 'selected' : ''}>Inativo</option>
          </select>
        </div>
      </div>
    </div>`;
}

function renderStep5(existing) {
  const p = existing || {};
  return `
    <div class="wz-section">
      <div class="wz-section-title">Tributação e custos</div>
      <div class="wz-grid-2">
        <div class="wz-field">
          <label class="wz-label">Preço de custo</label>
          <input id="wz-custo" class="wz-input" type="number" step="0.01" value="${p.precoCusto || ''}">
        </div>
        <div class="wz-field">
          <label class="wz-label">NCM</label>
          <input id="wz-ncm" class="wz-input" value="${escapeHtml(p.ncm || '')}" placeholder="Ex: 8714.99.00">
          <div class="sub" style="margin-top:4px">Código de Nomenclatura Comum do Mercosul (para nota fiscal).</div>
        </div>
      </div>
    </div>`;
}

function collectCurrentStepData() {
  const get = id => document.getElementById(id);
  switch (_currentStep) {
    case 1:
      _data.nome = get('wz-nome')?.value.trim() || '';
      _data.sku = get('wz-sku')?.value.trim() || '';
      _data.precoVenda = parseFloat(get('wz-preco')?.value) || 0;
      _data.unidade = get('wz-unidade')?.value || 'UN';
      _data.condicao = get('wz-condicao')?.value || 'new';
      _data.codigoInterno = get('wz-codint')?.value.trim() || '';
      _data.categoria = get('wz-categoria')?.value || '';
      _data._newCat = get('wz-cat-new-input')?.value.trim() || '';
      break;
    case 2:
      _data.marca = get('wz-marca')?.value.trim() || '';
      _data.fornecedor = get('wz-fornecedor')?.value.trim() || '';
      _data.codigoOriginal = get('wz-codorig')?.value.trim() || '';
      _data.localizacao = get('wz-loc')?.value.trim() || '';
      _data.descricao = get('wz-desc')?.value.trim() || '';
      break;
    case 3:
      _data.fotos = [..._fotos];
      break;
    case 4:
      _data.quantidade = parseInt(get('wz-qtd')?.value, 10) || 0;
      _data.quantidadeMinima = parseInt(get('wz-qtdmin')?.value, 10) || DEFAULT_MIN_QTY;
      _data.status = get('wz-status')?.value || 'Ativo';
      break;
    case 5:
      _data.precoCusto = parseFloat(get('wz-custo')?.value) || 0;
      _data.ncm = get('wz-ncm')?.value.trim() || '';
      break;
  }
}

async function salvarProduto() {
  collectCurrentStepData();

  if (!_data.nome) {
    toast('Informe o nome do produto (etapa 1).', 'warn');
    return false;
  }

  // cria categoria nova se necessário
  if (_data.categoria === '__new__') {
    if (!_data._newCat) { toast('Digite o nome da nova categoria.', 'warn'); return false; }
    const novacat = await saveCategory(_data._newCat);
    _data.categoria = novacat.id;
  }

  try {
    await saveProduct({
      id: _data.id,
      sku: _data.sku || undefined,
      codigoInterno: _data.codigoInterno,
      nome: _data.nome,
      descricao: _data.descricao,
      marca: _data.marca,
      fornecedor: _data.fornecedor,
      categoria: _data.categoria,
      codigoOriginal: _data.codigoOriginal,
      precoCusto: _data.precoCusto,
      precoVenda: _data.precoVenda,
      quantidade: _data.quantidade,
      quantidadeMinima: _data.quantidadeMinima,
      localizacao: _data.localizacao,
      status: _data.status || 'Ativo',
      fotos: _data.fotos || [],
      condicao: _data.condicao,
      ncm: _data.ncm,
    });
    toast('Produto salvo com sucesso.', 'ok');
    closeWizard();
    if (_onDone) _onDone();
    return true;
  } catch (e) {
    console.error('[Hayai] erro ao salvar produto:', e);
    toast('Erro ao salvar produto: ' + e.message, 'err');
    return false;
  }
}

function wireWizardEvents(categories, nextSkuVal, existing) {
  document.getElementById('wzClose').onclick = () => {
    if (confirm('Fechar sem salvar?')) closeWizard();
  };

  document.getElementById('wzSaveNow').onclick = () => salvarProduto();

  // navegação por etapa na sidebar
  _overlay.querySelectorAll('[data-step]').forEach(btn => {
    btn.onclick = () => {
      collectCurrentStepData();
      _currentStep = parseInt(btn.dataset.step, 10);
      renderWizard(categories, nextSkuVal, existing);
    };
  });

  const wzNext = document.getElementById('wzNext');
  if (wzNext) {
    wzNext.onclick = () => {
      if (_currentStep === 1 && !document.getElementById('wz-nome')?.value.trim()) {
        toast('Informe o nome do produto para continuar.', 'warn');
        return;
      }
      collectCurrentStepData();
      _currentStep++;
      renderWizard(categories, nextSkuVal, existing);
    };
  }

  const wzPrev = document.getElementById('wzPrev');
  if (wzPrev) {
    wzPrev.onclick = () => {
      collectCurrentStepData();
      _currentStep--;
      renderWizard(categories, nextSkuVal, existing);
    };
  }

  const wzFinish = document.getElementById('wzFinish');
  if (wzFinish) wzFinish.onclick = () => salvarProduto();

  // categoria: campo nova
  const catSel = document.getElementById('wz-categoria');
  const catNew = document.getElementById('wz-cat-new');
  if (catSel && catNew) {
    catSel.onchange = () => {
      catNew.style.display = catSel.value === '__new__' ? 'block' : 'none';
    };
    if (_data.categoria === '__new__') catNew.style.display = 'block';
  }
}
