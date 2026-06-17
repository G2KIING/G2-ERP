// ═══════════════════════════════════════════════════════════
// PRODUCT-PHOTOS — widget de fotos para o cadastro de produto
// (tela Estoque/Produtos unificada).
//
// Independente do widget de 3 slots da tela "Publicar"
// (js/ml/ml-pictures.js) — aqui suportamos um número variável de
// fotos, guardadas como dataURL no próprio produto (campo
// `fotos: string[]`). Não faz upload para o ML; serve para o
// catálogo interno (igual ao Bling permite anexar fotos ao
// cadastro do produto, independente do anúncio).
//
// try/catch em toda operação de arquivo para nunca travar a UI.
// ═══════════════════════════════════════════════════════════

import { fileToDataURL, escapeHtml } from '../core/helpers.js';
import { toast } from '../ui/toast.js';

const MAX_PHOTOS = 6;
const MAX_SIZE = 8 * 1024 * 1024; // 8MB

/**
 * Renderiza o grid de fotos + botão "adicionar" dentro de um container.
 * @param {HTMLElement} container
 * @param {string[]} fotos - array de dataURLs (mutado in-place)
 * @param {() => void} [onChange] - chamado sempre que `fotos` muda
 */
export function renderPhotoGrid(container, fotos, onChange) {
  try {
    container.innerHTML = '';
    container.className = 'photo-grid';

    fotos.forEach((src, i) => {
      const cell = document.createElement('div');
      cell.className = 'photo-cell';
      cell.innerHTML = `<img src="${src}" alt="Foto ${i + 1}"><button type="button" class="photo-rm" data-i="${i}" title="Remover">&times;</button>`;
      cell.querySelector('.photo-rm').onclick = () => {
        fotos.splice(i, 1);
        renderPhotoGrid(container, fotos, onChange);
        if (onChange) onChange();
      };
      container.appendChild(cell);
    });

    if (fotos.length < MAX_PHOTOS) {
      const addCell = document.createElement('label');
      addCell.className = 'photo-cell photo-add';
      addCell.innerHTML = `+<input type="file" accept="image/jpeg,image/png,image/webp" multiple style="display:none">`;
      addCell.querySelector('input').onchange = async (e) => {
        try {
          const files = Array.from(e.target.files || []);
          for (const f of files) {
            if (fotos.length >= MAX_PHOTOS) { toast(`Máximo de ${MAX_PHOTOS} fotos.`, 'warn'); break; }
            if (f.size > MAX_SIZE) { toast(`"${escapeHtml(f.name)}" excede 8MB e foi ignorada.`, 'warn'); continue; }
            const dataUrl = await fileToDataURL(f);
            fotos.push(dataUrl);
          }
          renderPhotoGrid(container, fotos, onChange);
          if (onChange) onChange();
        } catch (err) {
          console.error('[Hayai] erro ao ler arquivo de foto:', err);
          toast('Não foi possível carregar uma das imagens.', 'err');
        }
      };
      container.appendChild(addCell);
    }
  } catch (err) {
    console.error('[Hayai] erro ao renderizar fotos do produto:', err);
    container.innerHTML = '<div class="table-empty">Erro ao carregar fotos.</div>';
  }
}
