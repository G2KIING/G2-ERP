// ═══════════════════════════════════════════════════════════
// MOBILE-UI — controle do botão "Celular/PC" e do menu
// hambúrguer da sidebar em modo mobile.
//
// Em telas pequenas (≤720px) o modo mobile fica ativo
// automaticamente via media query. O botão permite FORÇAR o
// modo mobile mesmo em telas grandes (para testar/visualizar).
//
// O modo escolhido é persistido em localStorage.
// ═══════════════════════════════════════════════════════════

const PREF_KEY = 'g2erp_view_mode'; // 'mobile' | 'desktop'

export function initMobileUi() {
  const desktopBtn = document.getElementById('viewModeDesktop');
  const mobileBtn = document.getElementById('viewModeMobile');
  const menuBtn = document.getElementById('mobileMenuBtn');

  if (!desktopBtn || !mobileBtn || !menuBtn) return;

  // Aplica preferência salva
  const saved = (() => { try { return localStorage.getItem(PREF_KEY); } catch { return null; } })();
  if (saved === 'mobile') applyMode('mobile');
  else applyMode('desktop');

  desktopBtn.onclick = () => applyMode('desktop');
  mobileBtn.onclick = () => applyMode('mobile');

  // Hambúrguer abre/fecha sidebar
  menuBtn.onclick = (e) => {
    e.stopPropagation();
    document.body.classList.toggle('sidebar-open');
  };

  // Fecha sidebar ao clicar fora ou ao clicar em um item do menu
  document.addEventListener('click', (e) => {
    if (!document.body.classList.contains('sidebar-open')) return;
    if (e.target.closest('#mobileMenuBtn')) return;
    // clique em item do menu -> fecha (deixa navigation.js processar antes)
    if (e.target.closest('.nav-item')) {
      setTimeout(() => document.body.classList.remove('sidebar-open'), 50);
      return;
    }
    // clique dentro da sidebar (sem ser num nav-item) -> mantém aberta
    if (e.target.closest('.sidebar')) return;
    document.body.classList.remove('sidebar-open');
  });
}

function applyMode(mode) {
  const desktopBtn = document.getElementById('viewModeDesktop');
  const mobileBtn = document.getElementById('viewModeMobile');

  if (mode === 'mobile') {
    document.body.classList.add('mobile-mode');
    desktopBtn?.classList.remove('active');
    mobileBtn?.classList.add('active');
  } else {
    document.body.classList.remove('mobile-mode');
    document.body.classList.remove('sidebar-open');
    desktopBtn?.classList.add('active');
    mobileBtn?.classList.remove('active');
  }

  try { localStorage.setItem(PREF_KEY, mode); } catch {}

  // dispara evento para módulos que querem re-renderizar (tabela -> cards)
  window.dispatchEvent(new CustomEvent('viewmodechange', { detail: { mode } }));
}

/** Retorna 'mobile' ou 'desktop' baseado no estado atual (manual ou auto). */
export function currentViewMode() {
  if (document.body.classList.contains('mobile-mode')) return 'mobile';
  if (window.matchMedia('(max-width: 720px)').matches) return 'mobile';
  return 'desktop';
}
