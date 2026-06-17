// ═══════════════════════════════════════════════════════════
// MODAL — modal genérico reutilizável pelos módulos do ERP
// (cadastro/edição de produto, movimentação de estoque, etc.)
// ═══════════════════════════════════════════════════════════

let _root = null;

function ensureRoot() {
  if (_root) return _root;
  _root = document.createElement('div');
  _root.id = 'modalRoot';
  _root.className = 'modal-overlay';
  _root.style.display = 'none';
  _root.innerHTML = `
    <div class="modal-box">
      <div class="modal-hdr">
        <span class="modal-title" id="modalTitle"></span>
        <button class="modal-close" id="modalClose">&times;</button>
      </div>
      <div class="modal-body" id="modalBody"></div>
    </div>`;
  document.body.appendChild(_root);
  _root.querySelector('#modalClose').addEventListener('click', closeModal);
  _root.addEventListener('click', e => { if (e.target === _root) closeModal(); });
  return _root;
}

/**
 * Abre o modal com um título e HTML de corpo.
 * @param {string} title
 * @param {string} bodyHtml
 * @param {(body: HTMLElement) => void} [onMount] callback após inserir o HTML, para anexar listeners
 */
export function openModal(title, bodyHtml, onMount) {
  const root = ensureRoot();
  root.querySelector('#modalTitle').textContent = title;
  const body = root.querySelector('#modalBody');
  body.innerHTML = bodyHtml;
  root.style.display = 'flex';
  if (typeof onMount === 'function') onMount(body);
}

export function closeModal() {
  if (_root) _root.style.display = 'none';
}
