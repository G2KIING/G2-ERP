// ═══════════════════════════════════════════════════════════
// PUBLISHER — orquestrador da tela "Publicar anúncio" (Módulo
// principal, preservado do v19).
//
// Reúne: identificação automática (onNome), validação (check),
// toggles (flex/edição), reset (limpar) e publicação (publicar).
// Migração 1:1 das funções homônimas do v19, agora delegando a
// title-builder, description-builder, category-detector,
// product-detector e ml-pictures/ml-products.
// ═══════════════════════════════════════════════════════════

import { $ } from '../core/helpers.js';
import { isAuthenticated } from '../auth/session.js';
import { buildTitulo, updateTituloPreview } from './title-builder.js';
import { buildDesc, setDesc, setEditMode, getEditMode } from './description-builder.js';
import { detectarMarcaModelo } from './product-detector.js';
import { identificarCategoriaReal } from './category-detector.js';
import { photos, resetPhotos, upPhoto } from '../ml/ml-pictures.js';
import { criarAnuncio } from '../ml/ml-products.js';
import { registrarAnuncioLocal } from '../products/products.js';
import { showMlErrorPanel, traduzirErroML } from '../ui/ml-error-panel.js';

let flexOn = false;
let idTimer = null;

// ─────────────────────────────────────────
// IDENTIFICAÇÃO EM TEMPO REAL (onNome)
// ─────────────────────────────────────────
export function onNome() {
  buildAll();
  clearTimeout(idTimer);
  idTimer = setTimeout(() => {
    identificar();
    identificarCategoriaReal(buildTitulo());
  }, 350);
}

function identificar() {
  const nome = $('f-nome').value;
  if (!nome || nome.trim().length < 3) return;

  $('nScan').classList.add('on');

  const { marcas, modelos } = detectarMarcaModelo(nome);

  const mEl = $('f-marca');
  if (marcas.length > 0 && !mEl.dataset.manual) {
    mEl.value = marcas[0];
    mEl.classList.add('ai-in');
    $('tag-marca').classList.add('on');
  }

  const cEl = $('f-compat');
  if (modelos.length > 0 && !cEl.dataset.manual) {
    cEl.value = modelos.join(' / ');
    cEl.classList.add('ai-in');
    $('tag-compat').classList.add('on');
  }

  // categoria: fallback local (DB_PECAS hoje vazio) — a identificação
  // real acontece via identificarCategoriaReal() (API ML)
  const sel = $('f-cat');
  if (!sel.dataset.manual) {
    sel.classList.remove('ai-in');
    $('tag-cat').classList.remove('on');
    $('warn-cat').classList.add('on');
  }

  setTimeout(() => $('nScan').classList.remove('on'), 300);
  buildAll();
}

// ─────────────────────────────────────────
// CAMPOS MANUAIS
// ─────────────────────────────────────────
export function onManual(fid, tid) {
  const el = $(fid);
  el.dataset.manual = '1';
  el.classList.remove('ai-in');
  $(tid).classList.remove('on');
  buildAll();
}

export function onCatManual(e) {
  if (e && !e.isTrusted) return runChecks();
  const s = $('f-cat');
  s.dataset.manual = '1';
  s.classList.remove('ai-in');
  $('tag-cat').classList.remove('on');
  $('warn-cat').classList.remove('on');
  runChecks();
}

// ─────────────────────────────────────────
// BUILD ALL / QUANTIDADE / TOGGLES
// ─────────────────────────────────────────
export function buildAll() {
  updateTituloPreview();
  buildDesc();
  runChecks();
}

export function onQtd() {
  const v = parseInt($('f-qtd').value) || 0;
  const sub = $('qtd-sub');
  if (!v) { sub.textContent = ''; }
  else if (v === 1) { sub.textContent = '⚠ Último em estoque'; sub.style.color = 'var(--amber)'; }
  else if (v <= 3) { sub.textContent = '⚠ Estoque baixo — ' + v + ' un.'; sub.style.color = 'var(--amber)'; }
  else { sub.textContent = '✓ ' + v + ' unidades disponíveis'; sub.style.color = 'var(--green)'; }
  runChecks();
}

export function toggleFlex() {
  flexOn = !flexOn;
  $('flexRow').classList.toggle('on', flexOn);
}

const EDIT_ICON_ON = `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> Confirmar`;
const EDIT_ICON_OFF = `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg> Editar manualmente`;

export function toggleEdit() {
  const newMode = !getEditMode();
  setEditMode(newMode);
  const prev = $('dPrev'), area = $('dArea'), btn = $('btnEd');
  if (newMode) {
    $('f-desc').value = prev.textContent;
    prev.style.display = 'none';
    area.style.display = 'block';
    btn.innerHTML = EDIT_ICON_ON;
    btn.style.color = 'var(--green)';
    btn.style.borderColor = 'var(--green)';
  } else {
    prev.textContent = $('f-desc').value;
    prev.style.display = 'block';
    area.style.display = 'none';
    btn.innerHTML = EDIT_ICON_OFF;
    btn.style.color = '';
    btn.style.borderColor = '';
  }
  runChecks();
}

// ─────────────────────────────────────────
// VALIDAÇÃO E RESET
// ─────────────────────────────────────────
export function runChecks() {
  const nome = $('f-nome').value.trim();
  const compat = $('f-compat').value.trim();
  const preco = $('f-preco').value.trim();
  const qtd = $('f-qtd').value.trim();
  const cat = $('f-cat').value;
  const desc = getEditMode() ? $('f-desc').value.trim() : $('dPrev').textContent.trim();
  const descOk = desc && !desc.startsWith('Preencha');
  $('btnPub').disabled = !(nome && compat && preco && qtd && cat && descOk && photos.some(Boolean) && isAuthenticated());
}

export function limpar() {
  ['f-nome','f-cod','f-marca','f-compat','f-preco','f-qtd','f-desc'].forEach(id => {
    const el = $(id);
    el.value = '';
    delete el.dataset.manual;
    el.classList.remove('ai-in');
  });
  const cat = $('f-cat');
  cat.value = '';
  delete cat.dataset.manual;
  cat.classList.remove('ai-in');
  ['tag-marca','tag-compat','tag-cat'].forEach(id => $(id).classList.remove('on'));
  $('warn-cat').classList.remove('on');
  $('qtd-sub').textContent = '';
  resetPhotos();
  setDesc('Preencha o nome da peça para gerar a descrição...');
  updateTituloPreview();
  if (getEditMode()) toggleEdit();
  runChecks();
}

// ─────────────────────────────────────────
// PUBLICAR
// ─────────────────────────────────────────
export async function publicar() {
  if (!isAuthenticated()) { alert('Não conectado.'); return; }
  const catVal = $('f-cat').value;
  if (!catVal) { alert('Selecione a categoria antes de publicar.'); return; }

  const btn = $('btnPub');
  btn.disabled = true;
  btn.innerHTML = '<div class="sp"></div> PUBLICANDO...';

  const ra = $('rArea');
  ra.innerHTML = `<div class="rbox"><div class="rhd"><span class="rlbl info">Publicando...</span></div><div class="rbdy"><div class="steps"><div class="st act" id="st0">📷 Fotos</div><div class="st" id="st1">📝 Anúncio</div><div class="st" id="st2">✓ Pronto</div></div><div id="stM" style="font-size:12px;color:var(--mu);margin-top:6px">Enviando fotos...</div></div></div>`;

  try {
    const pids = [];
    for (let i = 0; i < 3; i++) {
      if (!photos[i]) continue;
      if (photos[i].mlId) { pids.push(photos[i].mlId); continue; }
      const pid = await upPhoto(photos[i], i);
      photos[i].mlId = pid;
      pids.push(pid);
    }
    $('st0').className = 'st done';
    $('st1').className = 'st act';
    $('stM').textContent = 'Criando anúncio...';

    const desc = getEditMode() ? $('f-desc').value.trim() : $('dPrev').textContent.trim();
    const marca = $('f-marca').value.trim();
    const cod = $('f-cod').value.trim();
    const titulo = buildTitulo();
    const preco = $('f-preco').value;
    const qtd = $('f-qtd').value;

    const d = await criarAnuncio({
      title: titulo,
      categoryId: catVal,
      price: preco,
      qty: qtd,
      listingType: $('f-tipo').value,
      condition: $('f-cond').value,
      description: desc,
      flexOn,
      marca,
      codigo: cod,
      pictureIds: pids,
    });

    console.log('[Hayai] Resposta ML POST /items:', JSON.stringify(d));

    if (d.id) {
      $('st1').className = 'st done';
      $('st2').className = 'st done';
      ra.innerHTML = `<div class="rbox"><div class="rhd"><span class="rlbl ok">✓ Anúncio publicado!</span></div><div class="rbdy">ID: <b>${d.id}</b><br>Título: <b>${d.title}</b><br>Preço: <b>R$ ${parseFloat(d.price).toFixed(2)}</b><br>Estoque: <b>${d.available_quantity} un.</b><br>Fotos: <b>${pids.length}</b><br>Envio: <b>${flexOn ? 'ME Flex' : 'Não especificado'}</b><br><br><a class="rlink" href="https://www.mercadolivre.com.br/p/${d.id}" target="_blank">→ Ver anúncio no ML</a>&nbsp;&nbsp;<a class="rlink" href="https://www.mercadolivre.com.br/vendas/anuncios" target="_blank">→ Meus anúncios</a><br><small style="color:var(--mu);font-size:10px;margin-top:6px;display:block">⏱ Pode levar alguns minutos para aparecer publicamente.</small></div></div>`;

      // NOVO: registra produto/anúncio localmente para os módulos de
      // Produtos / Estoque / Anúncios (Módulos 2, 3, 5, 6) — não afeta o ML.
      try {
        await registrarAnuncioLocal({
          mlId: d.id,
          title: d.title,
          price: d.price,
          quantity: d.available_quantity,
          codigo: cod,
          marca,
          compat: $('f-compat').value.trim(),
          categoryId: catVal,
        });
      } catch (e) { console.warn('[Hayai] registro local falhou (não afeta ML):', e); }

      limpar();
    } else {
      let erroMsg = d.message || d.error || 'Erro desconhecido';
      let detalhes = '';
      if (d.cause && d.cause.length) {
        detalhes = d.cause.map(c => `• ${c.code || ''}: ${c.message || JSON.stringify(c)}`).join('<br>');
      }
      const jsonBruto = JSON.stringify(d, null, 2).replace(/</g, '&lt;');
      throw { erroMsg, detalhes, jsonBruto };
    }
  } catch (e) {
    const erroRaw = e.erroMsg || e.message || 'Erro desconhecido';
    const msg = e.erroMsg
      ? `<b>${e.erroMsg}</b>${e.detalhes ? '<br><br>' + e.detalhes : ''}<br><br><details style="cursor:pointer"><summary style="font-size:10px;color:var(--mu)">Ver resposta completa da API</summary><pre style="font-size:10px;color:#888;white-space:pre-wrap;margin-top:6px">${e.jsonBruto}</pre></details>`
      : e.message;
    ra.innerHTML = `<div class="rbox"><div class="rhd"><span class="rlbl err">Erro ao publicar</span></div><div class="rbdy" style="color:#f87171">${msg}<br><br><small style="color:var(--mu)">Verifique os dados ou desconecte e reconecte.</small></div></div>`;
    showMlErrorPanel('Publicação de anúncio', [erroRaw]);
  }
  btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M22 2L11 13"/><path d="M22 2L15 22 11 13 2 9l20-7z"/></svg> PUBLICAR NO MERCADO LIVRE';
  runChecks();
}
