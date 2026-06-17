// ═══════════════════════════════════════════════════════════
// ML-ERROR-PANEL — painel de erro persistente para operações
// com o Mercado Livre. Diferente do toast (some em segundos),
// este painel fica visível até o usuário clicar em "✕" ou
// em "Ver detalhes", garantindo que erros importantes não
// passem despercebidos.
//
// Uso:
//   showMlError({ titulo, erro, explicacao, solucao })
//   clearMlError()
// ═══════════════════════════════════════════════════════════

import { openModal } from './modal.js';

// Dicionário de erros ML com explicações em português simples.
// Chave = código de erro ou substring da mensagem da API.
const ML_ERROS = {
  // ── Estoque / quantidade ──
  'item.available_quantity.invalid': {
    titulo: 'Quantidade inválida para este anúncio',
    explicacao: 'O Mercado Livre rejeitou a atualização de estoque porque a quantidade enviada não é válida para este anúncio.',
    solucao: [
      'Se o anúncio está pausado ou encerrado no ML, reative-o primeiro e tente sincronizar novamente.',
      'Se o estoque local está em 0 e o anúncio é do tipo "Clássico", o ML exige pelo menos 1 unidade para manter o anúncio ativo.',
      'Se o anúncio possui variações (cor, tamanho etc.), a quantidade precisa ser alterada por variação diretamente no ML — o G2-ERP ainda não suporta variações.',
    ],
  },
  'available_quantity': {
    titulo: 'Quantidade inválida para este anúncio',
    explicacao: 'O Mercado Livre rejeitou a atualização de estoque porque a quantidade enviada não é válida para este anúncio.',
    solucao: [
      'Verifique se o anúncio está ativo no Mercado Livre.',
      'Anúncios pausados ou com variações não aceitam atualização de quantidade pelo G2-ERP.',
    ],
  },
  // ── Anúncio encerrado / pausado ──
  'item_not_active': {
    titulo: 'Anúncio inativo no Mercado Livre',
    explicacao: 'Não é possível atualizar um anúncio que está pausado ou encerrado no ML.',
    solucao: [
      'Acesse o Mercado Livre e reative o anúncio.',
      'Depois disso, sincronize novamente pelo G2-ERP.',
    ],
  },
  'closed_item': {
    titulo: 'Anúncio encerrado',
    explicacao: 'Este anúncio foi encerrado no Mercado Livre e não pode mais ser atualizado.',
    solucao: [
      'Se quiser continuar vendendo este produto, crie um novo anúncio no ML.',
      'No G2-ERP, desvincule este produto do anúncio encerrado usando o botão "Vincular ao ML" e aponte para o novo anúncio.',
    ],
  },
  'paused_item': {
    titulo: 'Anúncio pausado',
    explicacao: 'O anúncio está pausado no Mercado Livre — algumas operações ficam bloqueadas até a reativação.',
    solucao: [
      'Reative o anúncio no painel do ML.',
      'Verifique a quantidade local: se estiver em 0, o ML pode ter pausado automaticamente.',
    ],
  },
  // ── Autorização / token ──
  'invalid_token': {
    titulo: 'Sessão do Mercado Livre expirada',
    explicacao: 'O token de acesso ao Mercado Livre expirou ou foi revogado.',
    solucao: [
      'Vá em Configurações e clique em "Desconectar conta" do Mercado Livre.',
      'Reconecte clicando em "Conectar com Mercado Livre".',
    ],
  },
  'unauthorized': {
    titulo: 'Sem permissão no Mercado Livre',
    explicacao: 'Sua conta não tem permissão para realizar esta operação neste anúncio.',
    solucao: [
      'Verifique se você está conectado com a conta correta do ML.',
      'Anúncios de outras contas (mesmo que apareçam na listagem) não podem ser alterados por você.',
      'Se trocou de conta ML recentemente, os anúncios antigos vão precisar ser revinculados.',
    ],
  },
  'forbidden': {
    titulo: 'Operação proibida pelo Mercado Livre',
    explicacao: 'O ML bloqueou esta operação para a sua conta. Pode ser limitação do tipo de conta, regra da categoria, ou conta com restrições.',
    solucao: [
      'Acesse o anúncio diretamente no ML para verificar se há avisos ou pendências.',
      'Verifique se sua conta está com reputação verde e sem restrições.',
    ],
  },
  // ── Erros de validação genéricos ──
  'validation_error': {
    titulo: 'Erro de validação no Mercado Livre',
    explicacao: 'O Mercado Livre recusou os dados enviados porque algum campo não passou na validação interna deles.',
    solucao: [
      'Verifique a causa específica exibida junto ao erro (ex: quantidade inválida, preço fora do permitido).',
      'Se o problema persistir, tente editar o anúncio diretamente no site do ML para ver se há alguma restrição pendente.',
    ],
  },
  // ── Limite / capacidade ──
  'max_allowed_variations': {
    titulo: 'Limite de variações atingido',
    explicacao: 'O anúncio atingiu o limite máximo de variações permitido pelo Mercado Livre.',
    solucao: ['Gerencie as variações diretamente no painel do Mercado Livre.'],
  },
  // ── Categoria / atributos ──
  'category_invalid': {
    titulo: 'Categoria inválida',
    explicacao: 'A categoria escolhida para o anúncio não é válida ou não aceita o tipo de produto enviado.',
    solucao: [
      'Escolha uma categoria mais específica na tela "Publicar".',
      'Verifique se a categoria existe no ML acessando https://www.mercadolivre.com.br/categorias',
    ],
  },
  'missing.attributes': {
    titulo: 'Atributos obrigatórios faltando',
    explicacao: 'A categoria escolhida exige atributos (marca, modelo, etc.) que não foram informados.',
    solucao: [
      'Volte à tela "Publicar" e preencha todos os campos obrigatórios da categoria.',
      'A mensagem original (abaixo) indica quais atributos faltam.',
    ],
  },
  // ── Imagens ──
  'item.pictures.invalid': {
    titulo: 'Imagem inválida',
    explicacao: 'Uma ou mais imagens do anúncio foram rejeitadas pelo ML. Pode ser tamanho, formato ou conteúdo proibido.',
    solucao: [
      'Use imagens JPG ou PNG com pelo menos 500x500 pixels.',
      'Evite fundos coloridos chamativos, logos sobrepostos ou texto na imagem (regras do ML).',
    ],
  },
  // ── Preço ──
  'item.price.invalid': {
    titulo: 'Preço inválido',
    explicacao: 'O preço informado está fora dos limites aceitos pelo ML para essa categoria.',
    solucao: [
      'Verifique se o preço é maior que zero.',
      'Algumas categorias têm preço mínimo/máximo — consulte o anúncio diretamente no ML.',
    ],
  },
  // ── Rate limit ──
  'too_many_requests': {
    titulo: 'Muitas requisições — limite temporário',
    explicacao: 'Você fez muitas chamadas seguidas para a API do ML e atingiu o limite de taxa temporário.',
    solucao: [
      'Aguarde alguns minutos antes de tentar de novo.',
      'Para sincronizações em massa, considere fazer em lotes menores.',
    ],
  },
  // ── Rede ──
  'network': {
    titulo: 'Falha de rede',
    explicacao: 'Não foi possível conectar à API do Mercado Livre. Pode ser problema de conexão ou indisponibilidade do ML.',
    solucao: [
      'Verifique sua conexão com a internet.',
      'Tente novamente em alguns minutos — o ML pode estar com instabilidade.',
    ],
  },
  // ── Fallback genérico ──
  '_default': {
    titulo: 'Erro na comunicação com o Mercado Livre',
    explicacao: 'Ocorreu um erro ao se comunicar com a API do Mercado Livre. Isso pode ser temporário ou indicar um problema específico com o anúncio.',
    solucao: [
      'Tente a operação novamente em alguns minutos.',
      'Se o erro persistir, verifique o anúncio diretamente no site do Mercado Livre.',
      'Caso o erro tenha um código específico (ex: MLB...), anote-o para facilitar o suporte.',
    ],
  },
};

/**
 * Traduz uma mensagem de erro bruta da API ML para explicação amigável.
 */
export function traduzirErroML(mensagemBruta) {
  const msg = (mensagemBruta || '').toLowerCase();
  for (const [chave, info] of Object.entries(ML_ERROS)) {
    if (chave !== '_default' && msg.includes(chave.toLowerCase())) {
      return { ...info, erro: mensagemBruta };
    }
  }
  return { ...ML_ERROS._default, erro: mensagemBruta };
}

// ─────────────────────────────────────────
// PAINEL PERSISTENTE
// ─────────────────────────────────────────

let _painel = null;

function ensurePanel() {
  if (_painel) return _painel;
  _painel = document.createElement('div');
  _painel.id = 'mlErrorPanel';
  _painel.className = 'ml-error-panel';
  _painel.style.display = 'none';
  document.body.appendChild(_painel);
  return _painel;
}

/**
 * Exibe o painel de erro persistente.
 * @param {string} tituloOperacao - ex: "Sincronização de estoque"
 * @param {string[]} erros - lista de mensagens brutas da API ML
 */
export function showMlErrorPanel(tituloOperacao, erros) {
  if (!erros || !erros.length) return;

  // registra todos os erros no histórico para consulta posterior
  // (import dinâmico evita ciclo de imports)
  import('../errors/error-log.js').then(m => m.logErrors(tituloOperacao, erros)).catch(() => {});

  const painel = ensurePanel();

  const primeiro = traduzirErroML(erros[0]);
  const outrosCount = erros.length - 1;

  painel.innerHTML = `
    <div class="ml-error-panel-content">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0;color:var(--red)"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
      <div class="ml-error-panel-text">
        <span class="ml-error-panel-titulo">${tituloOperacao}: ${erros.length} erro(s)</span>
        <span class="ml-error-panel-sub">${primeiro.titulo}${outrosCount > 0 ? ` (+${outrosCount} mais)` : ''}</span>
      </div>
      <button class="ml-error-panel-ver" id="mlErrVer">Ver detalhes</button>
      <button class="ml-error-panel-fechar" id="mlErrFechar" title="Fechar">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </div>`;

  painel.style.display = 'block';

  painel.querySelector('#mlErrFechar').onclick = () => clearMlErrorPanel();
  painel.querySelector('#mlErrVer').onclick = () => abrirModalErros(tituloOperacao, erros);
}

export function clearMlErrorPanel() {
  const painel = ensurePanel();
  painel.style.display = 'none';
}

function abrirModalErros(tituloOperacao, erros) {
  const itens = erros.map(e => traduzirErroML(e));

  openModal(`Detalhes dos erros — ${tituloOperacao}`, `
    <div class="ml-erros-lista">
      ${itens.map((item, i) => `
        <div class="ml-erro-card">
          <div class="ml-erro-header">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            <b>${item.titulo}</b>
          </div>
          <p class="ml-erro-explicacao">${item.explicacao}</p>
          <div class="ml-erro-solucao">
            <div class="ml-erro-solucao-titulo">Como resolver:</div>
            <ul>${item.solucao.map(s => `<li>${s}</li>`).join('')}</ul>
          </div>
          <div class="ml-erro-bruto">Erro original: <code>${item.erro}</code></div>
        </div>
        ${i < itens.length - 1 ? '<hr style="border:none;border-top:1px solid var(--bd);margin:12px 0">' : ''}
      `).join('')}
    </div>
  `);
}
