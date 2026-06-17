// ═══════════════════════════════════════════════════════════
// ROW-MENU — menu flutuante "⋮" de ações por linha de tabela.
//
// Diferente de um dropdown posicionado com `position: absolute`
// dentro da célula (que é cortado pelo `overflow-x: auto` da
// tabela), este menu é um único elemento `position: fixed`
// anexado ao <body> e posicionado via JS junto ao botão "⋮"
// clicado. Assim ele sempre aparece por cima, sem gerar barras
// de rolagem extras nem ser cortado pelo container da tabela.
// ═══════════════════════════════════════════════════════════

let _root = null;

function ensureRoot() {
  if (_root) return _root;
  _root = document.createElement('div');
  _root.id = 'rowMenuRoot';
  _root.className = 'row-menu-float';
  _root.style.display = 'none';
  document.body.appendChild(_root);
  return _root;
}

/**
 * Abre o menu flutuante ancorado a um botão "⋮".
 * @param {HTMLElement} anchorBtn - o botão "⋮" que foi clicado
 * @param {Array<{label: string, onClick: () => void, danger?: boolean}>} items
 */
export function openRowMenu(anchorBtn, items) {
  const root = ensureRoot();
  root.innerHTML = items.map((item, i) => {
    if (item.separator) return `<div class="row-menu-sep"></div>`;
    return `<button data-i="${i}" class="row-menu-item ${item.danger ? 'row-menu-danger' : ''}">
      <span class="row-menu-item-icon">${item.icon || ''}</span>
      <span>${item.label}</span>
    </button>`;
  }).join('');

  const rect = anchorBtn.getBoundingClientRect();
  root.style.display = 'flex';
  const menuWidth = root.offsetWidth || 160;
  const menuHeight = root.offsetHeight || (items.length * 40);

  let left = rect.right - menuWidth;
  let top = rect.bottom + 6;

  if (left < 8) left = 8;
  if (top + menuHeight > window.innerHeight - 8) {
    top = rect.top - menuHeight - 6;
  }

  root.style.left = `${left}px`;
  root.style.top = `${top}px`;

  items.forEach((item, i) => {
    if (item.separator) return;
    const btn = root.querySelector(`[data-i="${i}"]`);
    if (btn) btn.onclick = (e) => {
      e.stopPropagation();
      closeRowMenu();
      item.onClick();
    };
  });

  const close = () => closeRowMenu();
  setTimeout(() => {
    document.addEventListener('click', close, { once: true });
    window.addEventListener('scroll', close, { once: true, capture: true });
    window.addEventListener('resize', close, { once: true });
  }, 0);
}

export function closeRowMenu() {
  if (_root) _root.style.display = 'none';
}
