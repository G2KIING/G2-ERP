// ═══════════════════════════════════════════════════════════
// G2AUTH — login/cadastro da conta G2-ERP (e-mail/senha,
// separado do OAuth do Mercado Livre).
//
// Controla a tela #g2AuthScreen: troca de abas Entrar/Criar conta,
// envio dos formulários, exibição de erros. Em caso de sucesso,
// chama onSuccess() (definido por app.js) para seguir o boot do app.
// ═══════════════════════════════════════════════════════════

import { $ } from '../core/helpers.js';
import { registerAccount, loginAccount, isLoggedIn } from '../core/api-client.js';
import { workerConfigured } from '../core/config.js';
import { showWelcomeIfNew } from '../ui/welcome-tour.js';

let _onSuccess = null;

export function initG2Auth(onSuccess) {
  _onSuccess = onSuccess;

  $('g2TabLogin').addEventListener('click', () => switchTab('login'));
  $('g2TabRegister').addEventListener('click', () => switchTab('register'));

  $('g2FormLogin').addEventListener('submit', onLoginSubmit);
  $('g2FormRegister').addEventListener('submit', onRegisterSubmit);
}

function switchTab(tab) {
  const isLogin = tab === 'login';
  $('g2TabLogin').classList.toggle('active', isLogin);
  $('g2TabRegister').classList.toggle('active', !isLogin);
  $('g2FormLogin').style.display = isLogin ? 'block' : 'none';
  $('g2FormRegister').style.display = isLogin ? 'none' : 'block';
  clearError();
}

/** Mostra a tela de login (chamado por app.js se não houver sessão). */
export function showG2Auth() {
  $('g2AuthScreen').style.display = 'flex';
  $('appShell').style.display = 'none';
}

export function hideG2Auth() {
  $('g2AuthScreen').style.display = 'none';
  $('appShell').style.display = 'flex';
}

async function onLoginSubmit(e) {
  e.preventDefault();
  clearError();

  if (!workerConfigured()) {
    showError('Worker não configurado. Configure a URL do Worker antes de entrar (peça ao administrador).');
    return;
  }

  const btn = $('g2-login-submit');
  const email = $('g2-login-email').value.trim();
  const password = $('g2-login-password').value;

  btn.disabled = true;
  btn.textContent = 'Entrando...';
  try {
    await loginAccount(email, password);
    if (_onSuccess) await _onSuccess();
  } catch (err) {
    showError(err.message || 'Não foi possível entrar.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Entrar';
  }
}

async function onRegisterSubmit(e) {
  e.preventDefault();
  clearError();

  if (!workerConfigured()) {
    showError('Worker não configurado. Configure a URL do Worker antes de criar a conta (peça ao administrador).');
    return;
  }

  const btn = $('g2-reg-submit');
  const name = $('g2-reg-name').value.trim();
  const email = $('g2-reg-email').value.trim();
  const password = $('g2-reg-password').value;

  if (password.length < 6) {
    showError('A senha deve ter pelo menos 6 caracteres.');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Criando conta...';
  try {
    const user = await registerAccount(email, password, name);
    if (_onSuccess) await _onSuccess();
    // Após o login do app inicializar, exibe a boas-vindas / tour
    showWelcomeIfNew(user?.name || name);
  } catch (err) {
    showError(err.message || 'Não foi possível criar a conta.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Criar conta';
  }
}

function showError(msg) {
  const el = $('g2AuthErr');
  el.textContent = msg;
  el.classList.add('on');
}

function clearError() {
  const el = $('g2AuthErr');
  el.textContent = '';
  el.classList.remove('on');
}

export { isLoggedIn };
