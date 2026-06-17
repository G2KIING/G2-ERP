// ═══════════════════════════════════════════════════════════
// DRAWER — gaveta lateral retrátil, estilo Bling (painéis
// "Filtrar" e "Ações" que deslizam da direita com overlay).
//
// Genérico e reutilizável: qualquer tela pode abrir uma gaveta
// com título + conteúdo HTML. Fecha pelo "✕", clicando no overlay
// ou pressionando Esc.
// ═══════════════════════════════════════════════════════════

let _root = null;
let _closeTimer = null;

function ensureRoot() {
  if (_root) return _root;
  _root = document.createElement('div');
  _root.id = 'drawerRoot';
  _root.className = 'drawer-overlay';
  _root.style.display = 'none';
  _root.innerHTML = `
    <div class="drawer-panel">
      <div class="drawer-hdr">
        <span class="drawer-title" id="drawerTitle"></span>
        <button class="drawer-close" id="drawerClose">&times;</button>
      </div>
      <div class="drawer-body" id="drawerBody"></div>
    </div>`;
  document.body.appendChild(_root);
  _root.querySelector('#drawerClose').addEventListener('click', closeDrawer);
  _root.addEventListener('click', e => { if (e.target === _root) closeDrawer(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });
  return _root;
}

/**
 * Abre a gaveta lateral com um título e HTML de corpo.
 * @param {string} title
 * @param {string} bodyHtml
 * @param {(body: HTMLElement) => void} [onMount] callback após inserir o HTML, para anexar listeners
 */
export function openDrawer(title, bodyHtml, onMount) {
  const root = ensureRoot();
  // cancela qualquer fechamento pendente (evita que uma gaveta recém-aberta
  // seja escondida pelo timeout de uma gaveta anterior — ex: Ações → Colunas)
  if (_closeTimer) { clearTimeout(_closeTimer); _closeTimer = null; }
  root.querySelector('#drawerTitle').textContent = title;
  const body = root.querySelector('#drawerBody');
  body.innerHTML = bodyHtml;
  root.style.display = 'flex';
  requestAnimationFrame(() => root.classList.add('open'));
  if (typeof onMount === 'function') onMount(body);
}

export function closeDrawer() {
  if (!_root) return;
  _root.classList.remove('open');
  if (_closeTimer) clearTimeout(_closeTimer);
  _closeTimer = setTimeout(() => {
    if (_root) _root.style.display = 'none';
    _closeTimer = null;
  }, 200);
}
