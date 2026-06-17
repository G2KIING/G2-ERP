// ═══════════════════════════════════════════════════════════
// WELCOME-TOUR — modal de boas-vindas após o cadastro e
// definição dos passos do tour guiado do G2-ERP.
//
// O modal aparece UMA vez após o cadastro (controlado por
// localStorage). O usuário pode iniciar o tour, pular, ou
// acessar a aba "Tutorial" mais tarde no menu lateral.
// ═══════════════════════════════════════════════════════════

import { openModal, closeModal } from './modal.js';
import { startTour } from './tour.js';
import { showScreen } from './navigation.js';

const TUTORIAL_DONE_KEY = 'g2erp_tutorial_done';

/**
 * Mostra o modal de boas-vindas se for a primeira vez do usuário.
 */
export function showWelcomeIfNew(userName) {
  if (localStorage.getItem(TUTORIAL_DONE_KEY) === 'yes') return;

  setTimeout(() => {
    openModal('Bem-vindo ao G2-ERP', `
      <div style="text-align:center;padding:6px 4px 8px">
        <div style="font-size:42px;line-height:1;margin-bottom:8px">👋</div>
        <div style="font-size:15px;line-height:1.5;margin-bottom:18px">
          Olá${userName ? `, <b>${escapeHtml(userName)}</b>` : ''}! Que tal um tour rápido pelo sistema?
          Vou te mostrar o básico em 2 minutos: como cadastrar produtos, controlar estoque,
          publicar anúncios e configurar tudo.
        </div>
        <div class="sub" style="margin-bottom:18px">Você pode acessar o tutorial a qualquer momento pela aba <b>Tutorial</b> no menu lateral.</div>
        <div style="display:flex;gap:10px;justify-content:center">
          <button class="btn-sm" id="welcomeSkip" style="padding:10px 20px">Agora não</button>
          <button class="btn-auth" id="welcomeStart" style="padding:10px 24px">Começar tour</button>
        </div>
      </div>
    `, (body) => {
      body.querySelector('#welcomeSkip').onclick = () => {
        localStorage.setItem(TUTORIAL_DONE_KEY, 'yes');
        closeModal();
      };
      body.querySelector('#welcomeStart').onclick = () => {
        localStorage.setItem(TUTORIAL_DONE_KEY, 'yes');
        closeModal();
        startMainTour();
      };
    });
  }, 600);
}

/**
 * Inicia o tour guiado pelas principais funções do sistema.
 */
export function startMainTour() {
  startTour([
    {
      title: 'Menu lateral',
      content: `Por aqui você acessa todas as áreas do sistema: <b>Dashboard</b>, <b>Publicar</b>, <b>Estoque</b>, <b>Movimentações</b>, <b>Anúncios</b>, <b>Relatórios</b> e <b>Configurações</b>.`,
      selector: '.sidebar',
      position: 'right',
    },
    {
      title: 'Conectar ao Mercado Livre',
      content: `Antes de mais nada, vá em <b>Configurações</b> para conectar sua conta do Mercado Livre. Isso permite publicar anúncios e sincronizar estoque automaticamente.`,
      selector: '[data-page="settings"]',
      position: 'right',
      navigate: async () => showScreen('settings'),
    },
    {
      title: 'Tela Estoque',
      content: `Esta é a tela principal: aqui ficam seus produtos com SKU, preço, quantidade e status. Você pode buscar, filtrar, editar e dar baixa rapidamente.`,
      selector: '[data-page="products"]',
      position: 'right',
      navigate: async () => showScreen('products'),
    },
    {
      title: 'Pesquisar produtos',
      content: `Use a busca para encontrar produtos por <b>nome</b>, <b>SKU</b> ou <b>código</b>. É mais rápido que rolar a lista.`,
      selector: '#tableSearch',
      position: 'bottom',
    },
    {
      title: 'Filtros avançados',
      content: `Para refinar mais: categoria, status, apenas com estoque baixo, etc.`,
      selector: '#btnOpenFilters',
      position: 'bottom',
    },
    {
      title: 'Menu Ações',
      content: `Aqui ficam todas as ações em massa: <b>Incluir produto</b>, <b>Importar do ML</b>, <b>Importar por NF-e</b>, <b>Exportar</b>, sincronizar estoque dos selecionados, escolher colunas visíveis, etc.`,
      selector: '#btnOpenActions',
      position: 'bottom',
    },
    {
      title: 'Ações por linha',
      content: `Em cada produto, o botão <b>⋮</b> abre opções específicas: movimentar estoque, editar, <b>vincular ao Mercado Livre</b>, imprimir etiqueta, clonar ou excluir.`,
      selector: '.row-menu-btn',
      position: 'left',
    },
    {
      title: 'Aba Publicar',
      content: `Para criar um novo anúncio no Mercado Livre, vá em <b>Publicar</b>. O sistema gera título, descrição e categoria automaticamente.`,
      selector: '[data-page="publisher"]',
      position: 'right',
      navigate: async () => showScreen('publisher'),
    },
    {
      title: 'Anúncios vinculados',
      content: `Em <b>Anúncios</b>, você vê tudo que está publicado no ML e linkado aos seus produtos do estoque.`,
      selector: '[data-page="ads"]',
      position: 'right',
    },
    {
      title: 'Pronto!',
      content: `É isso. Se precisar rever, acesse <b>Tutorial</b> no menu a qualquer momento. Bom uso do G2-ERP!`,
      selector: null,
    },
  ]);
}

function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
