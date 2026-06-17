// ═══════════════════════════════════════════════════════════
// TOUR — tutorial guiado interativo (estilo Shepherd/Intro.js).
//
// Mostra um overlay escuro com um "buraco" brilhante sobre o
// elemento destacado, e um popup explicativo ao lado, com setas
// para navegar entre os passos. O usuário pode pular a qualquer
// momento. Cada passo tem opções:
//   { selector, title, content, position, navigate?, before? }
//
// - selector: CSS seletor do elemento a destacar (ou null para tela cheia)
// - title: título do popup
// - content: HTML/texto explicativo
// - position: 'top' | 'bottom' | 'left' | 'right' | 'center' (auto)
// - navigate: função opcional chamada antes de mostrar o passo
//   (ex: mudar para outra aba da sidebar)
// - before: aguarda uma promise antes de exibir
// ═══════════════════════════════════════════════════════════

import { $ } from '../core/helpers.js';

let _steps = [];
let _index = 0;
let _overlay = null;
let _onFinish = null;

export function startTour(steps, onFinish) {
  if (!steps || !steps.length) return;
  _steps = steps;
  _index = 0;
  _onFinish = onFinish || (() => {});
  ensureOverlay();
  showStep(0);
}

export function endTour() {
  if (_overlay) _overlay.style.display = 'none';
  document.body.style.overflow = '';
  if (_onFinish) { const cb = _onFinish; _onFinish = null; cb(); }
}

function ensureOverlay() {
  if (_overlay) return _overlay;
  _overlay = document.createElement('div');
  _overlay.id = 'tourOverlay';
  _overlay.className = 'tour-overlay';
  _overlay.innerHTML = `
    <div class="tour-mask" id="tourMask"></div>
    <div class="tour-popup" id="tourPopup">
      <div class="tour-popup-header">
        <span class="tour-step-counter" id="tourCounter"></span>
        <button class="tour-close" id="tourClose" title="Fechar tutorial">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
      <div class="tour-popup-title" id="tourTitle"></div>
      <div class="tour-popup-content" id="tourContent"></div>
      <div class="tour-popup-footer">
        <button class="tour-btn tour-btn-secondary" id="tourSkip">Pular tutorial</button>
        <div class="tour-nav">
          <button class="tour-btn tour-btn-outline" id="tourPrev">← Anterior</button>
          <button class="tour-btn tour-btn-primary" id="tourNext">Próximo →</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(_overlay);

  $('tourClose').onclick = endTour;
  $('tourSkip').onclick = endTour;
  $('tourPrev').onclick = () => goTo(_index - 1);
  $('tourNext').onclick = () => goTo(_index + 1);
  return _overlay;
}

async function showStep(i) {
  if (i < 0 || i >= _steps.length) { endTour(); return; }
  _index = i;
  const step = _steps[i];

  if (step.navigate) {
    try { await step.navigate(); } catch (e) { /* segue mesmo se falhar */ }
  }
  if (step.before) {
    try { await step.before(); } catch (e) { /* ignora */ }
  }

  // espera o próximo frame para o DOM atualizar (após navigate)
  await new Promise(r => setTimeout(r, 80));

  _overlay.style.display = 'block';
  document.body.style.overflow = 'hidden';

  $('tourCounter').textContent = `Passo ${i + 1} de ${_steps.length}`;
  $('tourTitle').textContent = step.title || '';
  $('tourContent').innerHTML = step.content || '';

  $('tourPrev').disabled = i === 0;
  $('tourNext').textContent = i === _steps.length - 1 ? 'Concluir ✓' : 'Próximo →';

  positionPopup(step);
}

function positionPopup(step) {
  const mask = $('tourMask');
  const popup = $('tourPopup');
  const el = step.selector ? document.querySelector(step.selector) : null;

  if (!el) {
    // centraliza na tela
    mask.style.display = 'none';
    popup.style.left = '50%';
    popup.style.top = '50%';
    popup.style.transform = 'translate(-50%, -50%)';
    return;
  }

  // garante elemento visível
  el.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'center' });

  const rect = el.getBoundingClientRect();
  const pad = 8;

  // máscara com "buraco" sobre o elemento
  mask.style.display = 'block';
  mask.style.left = `${rect.left - pad}px`;
  mask.style.top = `${rect.top - pad}px`;
  mask.style.width = `${rect.width + pad * 2}px`;
  mask.style.height = `${rect.height + pad * 2}px`;

  // posiciona o popup do lado que tiver mais espaço
  const popupW = 340, popupH = popup.offsetHeight || 200;
  const vw = window.innerWidth, vh = window.innerHeight;

  let pos = step.position;
  if (!pos) {
    // auto-escolhe baseado em espaço disponível
    if (rect.bottom + popupH + 20 < vh) pos = 'bottom';
    else if (rect.top - popupH - 20 > 0) pos = 'top';
    else if (rect.right + popupW + 20 < vw) pos = 'right';
    else pos = 'left';
  }

  let left, top;
  switch (pos) {
    case 'top':
      left = rect.left + rect.width / 2 - popupW / 2;
      top = rect.top - popupH - 16;
      break;
    case 'left':
      left = rect.left - popupW - 16;
      top = rect.top + rect.height / 2 - popupH / 2;
      break;
    case 'right':
      left = rect.right + 16;
      top = rect.top + rect.height / 2 - popupH / 2;
      break;
    case 'bottom':
    default:
      left = rect.left + rect.width / 2 - popupW / 2;
      top = rect.bottom + 16;
  }

  // clampa nas bordas
  left = Math.max(12, Math.min(vw - popupW - 12, left));
  top = Math.max(12, Math.min(vh - popupH - 12, top));

  popup.style.left = `${left}px`;
  popup.style.top = `${top}px`;
  popup.style.transform = 'none';
}

function goTo(i) {
  if (i < 0) return;
  if (i >= _steps.length) { endTour(); return; }
  showStep(i);
}

// Reposiciona ao redimensionar
window.addEventListener('resize', () => {
  if (_overlay && _overlay.style.display === 'block') {
    positionPopup(_steps[_index]);
  }
});
