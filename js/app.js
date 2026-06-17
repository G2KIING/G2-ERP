// ═══════════════════════════════════════════════════════════
// APP — ponto de entrada do sistema.
//
// Responsabilidades:
//  1. Exigir login na conta G2-ERP (e-mail/senha, na nuvem via D1)
//     antes de qualquer outra coisa — todos os dados (produtos,
//     estoque, categorias) ficam vinculados a essa conta.
//  2. Carregar configurações persistidas (Worker URL etc.)
//  3. Inicializar navegação (sidebar / Módulo 10)
//  4. Iniciar o fluxo de autenticação OAuth do Mercado Livre
//     (separado do login do G2-ERP — cada usuário conecta sua
//     própria conta ML).
//  5. Ligar os listeners da tela "Publicar" (antigo #mainScreen)
// ═══════════════════════════════════════════════════════════

import { initConfig } from './core/config.js';
import { initNavigation, showScreen } from './ui/navigation.js';
import { initAuth, onCodeInput, conectar, pedirReconexao, iniciarConexaoML, toggleManualAuth } from './auth/auth.js';
import {
  onNome, onManual, onCatManual, onQtd, toggleFlex, toggleEdit,
  publicar, buildAll, runChecks,
} from './publisher/publisher.js';
import { pickPhoto, onFile } from './ml/ml-pictures.js';
import { ensureDefaultStore } from './inventory/stores.js';
import { initG2Auth, showG2Auth, hideG2Auth } from './auth-erp/g2auth.js';
import { isLoggedIn, isOwner, getSessionToken, setSession, fetchCurrentUser } from './core/api-client.js';
import { startSalesPolling } from './inventory/sales-polling.js';
import { initMobileUi } from './ui/mobile-ui.js';

function wirePublisherEvents() {
  // Identificação automática
  document.getElementById('f-nome').addEventListener('input', onNome);
  document.getElementById('f-marca').addEventListener('input', () => onManual('f-marca', 'tag-marca'));
  document.getElementById('f-compat').addEventListener('input', () => onManual('f-compat', 'tag-compat'));
  document.getElementById('f-cod').addEventListener('input', buildAll);
  document.getElementById('f-cond').addEventListener('change', buildAll);
  document.getElementById('f-cat').addEventListener('change', onCatManual);

  // Preço / estoque / tipo
  document.getElementById('f-preco').addEventListener('input', runChecks);
  document.getElementById('f-qtd').addEventListener('input', onQtd);

  // Frete Flex
  document.getElementById('flexRow').addEventListener('click', toggleFlex);

  // Descrição
  document.getElementById('btnEd').addEventListener('click', toggleEdit);
  document.getElementById('f-desc').addEventListener('input', runChecks);

  // Fotos
  [0, 1, 2].forEach(i => document.getElementById('sl' + i).addEventListener('click', () => pickPhoto(i)));
  document.getElementById('fInput').addEventListener('change', onFile);

  // Publicar
  document.getElementById('btnPub').addEventListener('click', publicar);
}

function wireAuthEvents() {
  document.getElementById('codeInput').addEventListener('input', onCodeInput);
  document.getElementById('btnConectar').addEventListener('click', conectar);
  document.getElementById('btnRecon').addEventListener('click', pedirReconexao);
  document.getElementById('btnConectarML').addEventListener('click', iniciarConexaoML);
  document.getElementById('btnToggleManual').addEventListener('click', toggleManualAuth);
}

/** Roda depois do login bem-sucedido na conta G2-ERP (ou se já havia sessão salva). */
async function startApp() {
  hideG2Auth();
  initMobileUi();

  // "Painel ADM" só aparece pra quem é dono da conta — funcionário
  // (role = 'staff') nem vê essa opção no menu.
  const navTeam = document.getElementById('navTeam');
  if (navTeam) navTeam.style.display = isOwner() ? '' : 'none';

  try {
    await ensureDefaultStore();
    initNavigation();
    wireAuthEvents();
    wirePublisherEvents();
    await initAuth();
    startSalesPolling(); // monitora vendas a cada 5 min como fallback dos webhooks
  } catch (e) {
    console.error('[Hayai] erro ao iniciar o app:', e);
  }
}

async function bootstrap() {
  try {
    await initConfig();
    initG2Auth(startApp);

    if (isLoggedIn()) {
      // sessões salvas ANTES do Painel ADM existir guardaram o usuário
      // sem os campos "role"/"permissions" — atualiza aqui pra não
      // depender de a pessoa precisar deslogar e logar de novo.
      await refreshCurrentUser();
      await startApp();
    } else {
      showG2Auth();
    }
  } catch (e) {
    console.error('[Hayai] erro fatal na inicialização:', e);
    showG2Auth();
  }
}

async function refreshCurrentUser() {
  try {
    const user = await fetchCurrentUser();
    setSession(getSessionToken(), user);
  } catch (e) {
    // se a sessão estiver realmente expirada/invalida, o restante do
    // boot (initAuth/apiFetch) vai detectar e levar pro login de novo
    console.warn('[Hayai] não foi possível atualizar dados do usuário logado:', e.message);
  }
}

bootstrap();
