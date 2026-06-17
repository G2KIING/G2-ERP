// ═══════════════════════════════════════════════════════════
// TUTORIAL-PAGE — aba "Tutorial" no menu lateral.
// Página estática com explicações de cada função do sistema,
// ilustrações SVG das telas, e um botão para reiniciar o tour
// guiado interativo.
// ═══════════════════════════════════════════════════════════

import { startMainTour } from '../ui/welcome-tour.js';

export function renderTutorial() {
  const container = document.getElementById('page-tutorial');
  if (!container) return;

  container.innerHTML = `
    <div class="sey">Mini ERP</div>
    <div class="sti">Tutorial</div>
    <div class="sde">Aprenda a usar o G2-ERP no seu ritmo. Veja explicações de cada função ou inicie o tour guiado.</div>

    <div class="card">
      <div class="tut-hero">
        <div>
          <div class="cttl" style="margin-bottom:6px">Tour interativo</div>
          <div class="sub" style="margin-bottom:14px">Faça um passeio guiado pelas principais funções, com destaque visual em cada elemento.</div>
          <button class="btn-auth" id="tutStart" style="padding:10px 22px">▶ Iniciar tour guiado</button>
        </div>
        <svg width="120" height="120" viewBox="0 0 120 120" fill="none" style="flex-shrink:0">
          <rect x="10" y="20" width="100" height="80" rx="6" fill="var(--s2)" stroke="var(--bd)" stroke-width="2"/>
          <rect x="20" y="30" width="30" height="60" rx="3" fill="var(--s3)"/>
          <circle cx="80" cy="60" r="14" fill="none" stroke="var(--or)" stroke-width="3"/>
          <path d="M80 54v6M80 64v.01" stroke="var(--or)" stroke-width="3" stroke-linecap="round"/>
        </svg>
      </div>
    </div>

    ${section('Conectar com o Mercado Livre',
      'Em Configurações, clique em <b>Conectar com Mercado Livre</b>. Você será direcionado para o login do ML e, após autorizar, voltará automaticamente para o sistema.',
      svgConectarML())}

    ${section('Cadastrar um produto',
      'Vá em <b>Estoque → Ações → Incluir produto</b>. O cadastro é em 5 etapas (dados básicos, características, imagens, estoque, tributação). Você pode pular as etapas opcionais.',
      svgCadastro())}

    ${section('Importar anúncios do ML',
      'Em <b>Ações → Importar anúncios</b>, o sistema busca os anúncios da sua conta ML e cria os produtos correspondentes no estoque.',
      svgImportar())}

    ${section('Importar por NF-e',
      'Tem uma nota fiscal de compra? Suba o XML em <b>Ações → Importar por NF-e</b>. O sistema lê os produtos e dá entrada automática no estoque. Produtos com mesmo SKU têm o estoque <b>somado</b> (não duplicado).',
      svgNfe())}

    ${section('Vincular produto a anúncio existente',
      'No menu <b>⋮</b> de um produto, clique em <b>Vincular ao ML</b>. Você pode buscar por nome ou digitar o ID do anúncio (MLB...).',
      svgVincular())}

    ${section('Sincronizar estoque',
      'Selecione produtos e use <b>Ações → Sincronizar estoque para selecionados</b>. O sistema atualiza no ML a quantidade que está aqui no ERP. Se algum falhar, o painel de erros explica o porquê.',
      svgSync())}

    ${section('Imprimir etiquetas',
      'No menu <b>⋮</b>, escolha <b>Imprimir etiqueta</b>. Você escolhe quantas etiquetas quer (com nome, SKU, preço e código de barras Code128) e manda imprimir.',
      svgEtiqueta())}

    ${section('Histórico de erros',
      'A aba <b>Erros</b> guarda todos os problemas que aconteceram (sincronização, publicação, importação), com data, causa e como resolver. Útil para auditoria.',
      svgErros())}
  `;

  container.querySelector('#tutStart').onclick = () => startMainTour();
}

function section(titulo, texto, svg) {
  return `
    <div class="card tut-card">
      <div class="tut-content">
        <div class="cttl">${titulo}</div>
        <div class="sub" style="line-height:1.6">${texto}</div>
      </div>
      <div class="tut-illustration">${svg}</div>
    </div>`;
}

// ─── Ilustrações SVG das telas ───

function svgConectarML() {
  return `<svg viewBox="0 0 200 120" xmlns="http://www.w3.org/2000/svg">
    <rect x="20" y="20" width="160" height="80" rx="6" fill="var(--s2)" stroke="var(--bd)"/>
    <rect x="50" y="45" width="100" height="30" rx="4" fill="var(--or)"/>
    <text x="100" y="64" text-anchor="middle" fill="#fff" font-size="11" font-weight="700">Conectar ML</text>
    <circle cx="100" cy="60" r="32" fill="none" stroke="var(--or)" stroke-width="2" stroke-dasharray="3 3"/>
  </svg>`;
}

function svgCadastro() {
  return `<svg viewBox="0 0 200 120" xmlns="http://www.w3.org/2000/svg">
    <rect x="10" y="20" width="50" height="80" rx="4" fill="var(--s2)" stroke="var(--bd)"/>
    <circle cx="22" cy="35" r="6" fill="var(--green)"/><text x="22" y="38" text-anchor="middle" fill="#fff" font-size="7" font-weight="700">1</text>
    <circle cx="22" cy="50" r="6" fill="var(--mu)"/><text x="22" y="53" text-anchor="middle" fill="#fff" font-size="7" font-weight="700">2</text>
    <circle cx="22" cy="65" r="6" fill="var(--mu)"/><text x="22" y="68" text-anchor="middle" fill="#fff" font-size="7" font-weight="700">3</text>
    <circle cx="22" cy="80" r="6" fill="var(--mu)"/><text x="22" y="83" text-anchor="middle" fill="#fff" font-size="7" font-weight="700">4</text>
    <rect x="70" y="30" width="120" height="14" rx="3" fill="var(--s3)"/>
    <rect x="70" y="50" width="120" height="14" rx="3" fill="var(--s3)"/>
    <rect x="70" y="70" width="80" height="14" rx="3" fill="var(--s3)"/>
  </svg>`;
}

function svgImportar() {
  return `<svg viewBox="0 0 200 120" xmlns="http://www.w3.org/2000/svg">
    <rect x="20" y="20" width="80" height="80" rx="4" fill="var(--s2)" stroke="var(--bd)"/>
    <text x="60" y="50" text-anchor="middle" fill="var(--or)" font-size="10" font-weight="700">ML</text>
    <rect x="100" y="20" width="80" height="80" rx="4" fill="var(--s2)" stroke="var(--bd)"/>
    <text x="140" y="50" text-anchor="middle" fill="var(--green)" font-size="10" font-weight="700">ERP</text>
    <path d="M85 60 L115 60" stroke="var(--or)" stroke-width="2" marker-end="url(#arr)"/>
    <defs><marker id="arr" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><polygon points="0 0, 6 3, 0 6" fill="var(--or)"/></marker></defs>
  </svg>`;
}

function svgNfe() {
  return `<svg viewBox="0 0 200 120" xmlns="http://www.w3.org/2000/svg">
    <rect x="30" y="15" width="60" height="90" rx="4" fill="var(--s2)" stroke="var(--bd)"/>
    <text x="60" y="35" text-anchor="middle" fill="var(--tx)" font-size="9" font-weight="700">NF-e</text>
    <line x1="35" y1="45" x2="85" y2="45" stroke="var(--mu)" stroke-width="1"/>
    <line x1="35" y1="55" x2="85" y2="55" stroke="var(--mu)" stroke-width="1"/>
    <line x1="35" y1="65" x2="85" y2="65" stroke="var(--mu)" stroke-width="1"/>
    <line x1="35" y1="75" x2="85" y2="75" stroke="var(--mu)" stroke-width="1"/>
    <text x="60" y="98" text-anchor="middle" fill="var(--mu)" font-size="7">XML</text>
    <path d="M95 60 L120 60" stroke="var(--or)" stroke-width="2" marker-end="url(#arr2)"/>
    <rect x="125" y="35" width="60" height="55" rx="4" fill="var(--s2)" stroke="var(--bd)"/>
    <rect x="130" y="42" width="50" height="8" rx="2" fill="var(--green)"/>
    <rect x="130" y="55" width="50" height="8" rx="2" fill="var(--green)"/>
    <rect x="130" y="68" width="50" height="8" rx="2" fill="var(--green)"/>
    <defs><marker id="arr2" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><polygon points="0 0, 6 3, 0 6" fill="var(--or)"/></marker></defs>
  </svg>`;
}

function svgVincular() {
  return `<svg viewBox="0 0 200 120" xmlns="http://www.w3.org/2000/svg">
    <circle cx="60" cy="60" r="22" fill="var(--s2)" stroke="var(--green)" stroke-width="2"/>
    <text x="60" y="64" text-anchor="middle" fill="var(--green)" font-size="9" font-weight="700">ERP</text>
    <path d="M82 60 L118 60" stroke="var(--or)" stroke-width="3"/>
    <circle cx="100" cy="60" r="6" fill="var(--or)"/>
    <circle cx="140" cy="60" r="22" fill="var(--s2)" stroke="var(--or)" stroke-width="2"/>
    <text x="140" y="64" text-anchor="middle" fill="var(--or)" font-size="9" font-weight="700">ML</text>
  </svg>`;
}

function svgSync() {
  return `<svg viewBox="0 0 200 120" xmlns="http://www.w3.org/2000/svg">
    <circle cx="100" cy="60" r="30" fill="none" stroke="var(--mu)" stroke-width="2" stroke-dasharray="4 3"/>
    <path d="M100 30 L110 22 L110 38 Z" fill="var(--green)"/>
    <path d="M100 90 L90 98 L90 82 Z" fill="var(--green)"/>
    <text x="100" y="64" text-anchor="middle" fill="var(--tx)" font-size="10" font-weight="700">SYNC</text>
  </svg>`;
}

function svgEtiqueta() {
  return `<svg viewBox="0 0 200 120" xmlns="http://www.w3.org/2000/svg">
    <rect x="40" y="25" width="120" height="70" rx="4" fill="var(--s2)" stroke="var(--bd)"/>
    <text x="100" y="45" text-anchor="middle" fill="var(--tx)" font-size="9" font-weight="700">PRODUTO</text>
    <text x="100" y="58" text-anchor="middle" fill="var(--mu)" font-size="7">SKU: HAY-0001</text>
    <text x="100" y="72" text-anchor="middle" fill="var(--green)" font-size="11" font-weight="700">R$ 99,90</text>
    <g transform="translate(60,78)">
      <rect x="0" y="0" width="2" height="12" fill="#000"/><rect x="4" y="0" width="1" height="12" fill="#000"/>
      <rect x="7" y="0" width="3" height="12" fill="#000"/><rect x="12" y="0" width="1" height="12" fill="#000"/>
      <rect x="15" y="0" width="2" height="12" fill="#000"/><rect x="19" y="0" width="3" height="12" fill="#000"/>
      <rect x="24" y="0" width="1" height="12" fill="#000"/><rect x="27" y="0" width="2" height="12" fill="#000"/>
      <rect x="31" y="0" width="1" height="12" fill="#000"/><rect x="34" y="0" width="3" height="12" fill="#000"/>
      <rect x="39" y="0" width="2" height="12" fill="#000"/><rect x="43" y="0" width="1" height="12" fill="#000"/>
      <rect x="46" y="0" width="3" height="12" fill="#000"/><rect x="51" y="0" width="2" height="12" fill="#000"/>
      <rect x="55" y="0" width="1" height="12" fill="#000"/><rect x="58" y="0" width="3" height="12" fill="#000"/>
      <rect x="63" y="0" width="2" height="12" fill="#000"/><rect x="67" y="0" width="3" height="12" fill="#000"/>
      <rect x="72" y="0" width="1" height="12" fill="#000"/><rect x="75" y="0" width="2" height="12" fill="#000"/>
    </g>
  </svg>`;
}

function svgErros() {
  return `<svg viewBox="0 0 200 120" xmlns="http://www.w3.org/2000/svg">
    <rect x="20" y="20" width="160" height="80" rx="6" fill="var(--s2)" stroke="var(--bd)"/>
    <rect x="30" y="30" width="140" height="16" rx="3" fill="rgba(239,68,68,0.15)"/>
    <circle cx="40" cy="38" r="4" fill="var(--red)"/>
    <text x="50" y="42" fill="var(--red)" font-size="9" font-weight="600">item.available_quantity.invalid</text>
    <rect x="30" y="52" width="140" height="16" rx="3" fill="rgba(239,68,68,0.15)"/>
    <circle cx="40" cy="60" r="4" fill="var(--red)"/>
    <text x="50" y="64" fill="var(--red)" font-size="9" font-weight="600">item_not_active</text>
    <rect x="30" y="74" width="140" height="16" rx="3" fill="rgba(239,68,68,0.15)"/>
    <circle cx="40" cy="82" r="4" fill="var(--red)"/>
    <text x="50" y="86" fill="var(--red)" font-size="9" font-weight="600">invalid_token</text>
  </svg>`;
}
