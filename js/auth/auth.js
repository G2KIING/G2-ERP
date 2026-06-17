// ═══════════════════════════════════════════════════════════
// AUTH — fluxo de autenticação OAuth Mercado Livre
//
// Migração 1:1 das funções do v19: onCodeInput, extrairCodigo,
// conectar, init, whoami, entrar, mostrarAuth, pedirReconexao.
// O fluxo, as rotas e o storage usados são EXATAMENTE os mesmos.
// ═══════════════════════════════════════════════════════════

import { $ } from '../core/helpers.js';
import { workerConfigured } from '../core/config.js';
import { setTokens, getRefreshToken, clearTokens } from './session.js';
import { saveAuth, loadAuth, clearAuth } from '../core/storage.js';
import { mlFetch, mlRequest, renovarToken, trocarCodigoPorToken } from '../ml/ml-api.js';
import { setStatus, showConfigWarning } from '../ui/toast.js';
import { showScreen } from '../ui/navigation.js';
import { runChecks } from '../publisher/publisher.js';
import { AuthError } from '../core/api-client.js';
import { showG2Auth } from '../auth-erp/g2auth.js';
import { ML_AUTH_URL } from '../core/constants.js';

/**
 * Inicia a conexão automática com o Mercado Livre (estilo Bling):
 * redireciona a própria aba para a tela de autorização do ML.
 * O ML retorna para oauth-callback.html?code=..., que troca o
 * código pelo token e volta para esta página já conectado.
 */
export function iniciarConexaoML() {
  window.location.href = ML_AUTH_URL;
}

/** Mostra/esconde o bloco de código manual (fallback). */
export function toggleManualAuth() {
  const box = $('manualAuthBox');
  const link = $('manualAuthLink');
  const isHidden = box.style.display === 'none' || !box.style.display;
  box.style.display = isHidden ? 'block' : 'none';
  if (isHidden) link.href = ML_AUTH_URL;
}

export function onCodeInput() {
  const val = $('codeInput').value.trim();
  $('btnConectar').disabled = val.length < 5;
  $('authErr').classList.remove('on');
}

export function extrairCodigo(input) {
  input = input.trim();
  if (input.includes('code=')) {
    let code = input.split('code=')[1];
    if (code.includes('&')) code = code.split('&')[0];
    return code.trim();
  }
  return input;
}

export async function conectar() {
  const btn = $('btnConectar');
  btn.disabled = true;
  btn.textContent = '...';
  const errEl = $('authErr');
  errEl.classList.remove('on');

  const rawInput = $('codeInput').value.trim();
  const code = extrairCodigo(rawInput);

  try {
    setStatus('spin', 'Autenticando...');
    const d = await trocarCodigoPorToken(code);
    if (!d.access_token) throw new Error(d.message || 'Código inválido ou já utilizado');
    setTokens(d.access_token, d.refresh_token);
    await saveAuth(d);
    await entrar();
  } catch (e) {
    errEl.textContent = 'Erro: ' + (e.message || 'código inválido ou erro de rede');
    errEl.classList.add('on');
    setStatus('err', 'Falha na autenticação');
    btn.disabled = false;
    btn.textContent = 'CONECTAR';
  }
}

export async function initAuth() {
  setStatus('spin', 'Verificando sessão...');

  if (!workerConfigured()) {
    showConfigWarning(true);
  }

  try {
    const saved = await loadAuth();
    if (saved && saved.access_token) {
      setTokens(saved.access_token, saved.refresh_token);
      try {
        await whoami();
        return;
      } catch (e) {
        if (saved.refresh_token) {
          setStatus('spin', 'Renovando sessão...');
          const ok = await renovarToken(saved.refresh_token);
          if (ok) { await entrar(); return; }
        }
      }
    }
    mostrarAuth();
  } catch (e) {
    if (e instanceof AuthError) {
      showG2Auth();
      return;
    }
    mostrarAuth();
  }
}

export async function whoami() {
  const r = await mlFetch('/users/me');
  const u = await r.json();
  if (!u.id) throw new Error('Token inválido');
  await entrar(u.nickname || 'Hayai Motos');
}

export async function entrar(nickname) {
  if (!nickname) {
    const r = await mlFetch('/users/me');
    const u = await r.json();
    nickname = u.nickname || 'Hayai Motos';
  }
  setStatus('ok', 'Conectado como <b>' + nickname + '</b>');
  $('authScreen').style.display = 'none';
  $('btnRecon').style.display = 'block';
  showScreen('publisher');
  runChecks();
}

export function mostrarAuth() {
  setStatus('err', 'Não autenticado — faça login abaixo');
  $('authScreen').style.display = 'block';
  $('mainScreen').style.display = 'none';
  $('btnRecon').style.display = 'none';
}

export async function pedirReconexao() {
  if (!confirm('Desconectar da conta atual?')) return;
  await clearAuth();
  clearTokens();
  mostrarAuth();
}
