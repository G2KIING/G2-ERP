// ═══════════════════════════════════════════════════════════
// NAVIGATION — controla a sidebar (Módulo 10) e a troca entre
// as "páginas" do app (Dashboard, Publicar, Produtos, Estoque,
// Movimentações, Anúncios, Relatórios, Configurações).
//
// Cada página é uma <section class="page" data-page="..."> dentro
// de #mainScreen. A tela "publisher" é o antigo #mainScreen do v19,
// preservado integralmente.
// ═══════════════════════════════════════════════════════════

import { $ } from '../core/helpers.js';

const PAGES = ['dashboard','publisher','products','movements','ads','reports','team','settings','errors','tutorial'];

// Carregadores "lazy" — cada módulo de página expõe um render(container)
const loaders = {
  dashboard: () => import('../dashboard/dashboard.js').then(m => m.renderDashboard()),
  products:  () => import('../products/products-page.js').then(m => m.renderProducts()),
  movements: () => import('../movements/movements.js').then(m => m.renderMovements()),
  ads:       () => import('../ads/ads.js').then(m => m.renderAds()),
  reports:   () => import('../reports/reports.js').then(m => m.renderReports()),
  team:      () => import('../team/team-page.js').then(m => m.renderTeam()),
  settings:  () => import('../ml/settings.js').then(m => m.renderSettings()),
  errors:    () => import('../errors/errors-page.js').then(m => m.renderErrors()),
  tutorial:  () => import('../tutorial/tutorial-page.js').then(m => m.renderTutorial()),
};

let _initialized = false;

export function initNavigation() {
  if (_initialized) return;
  _initialized = true;

  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => showScreen(btn.dataset.page));
  });
}

export async function showScreen(page) {
  if (!PAGES.includes(page)) page = 'dashboard';

  // esconde todas as páginas
  PAGES.forEach(p => {
    const el = $('page-' + p);
    if (el) el.style.display = 'none';
  });

  // marca item ativo na sidebar
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.page === page);
  });

  // mainScreen precisa estar visível para qualquer página != auth
  $('mainScreen').style.display = 'block';

  const target = $('page-' + page);
  if (target) {
    target.style.display = 'block';
    // (re)carrega o conteúdo da página, exceto o publisher que é estático
    if (loaders[page]) {
      try { await loaders[page](); }
      catch (e) { console.error('[Hayai] erro ao carregar página', page, e); }
    }
  }
}
