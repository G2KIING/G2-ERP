// ═══════════════════════════════════════════════════════════
// ERRORS-PAGE — aba "Erros" no menu lateral. Lista todos os
// erros registrados pelo sistema (sincronização, publicação,
// importação) com explicação, solução e ações (marcar como
// resolvido, remover).
// ═══════════════════════════════════════════════════════════

import { listErrors, markResolved, deleteError, clearAllErrors } from './error-log.js';
import { escapeHtml } from '../core/helpers.js';
import { toast } from '../ui/toast.js';

let state = { filtro: 'todos' }; // 'todos' | 'naoResolvidos' | 'resolvidos'

export function renderErrors() {
  const container = document.getElementById('page-errors');
  if (!container) return;

  const todos = listErrors();
  let lista = todos;
  if (state.filtro === 'naoResolvidos') lista = todos.filter(e => !e.resolvido);
  else if (state.filtro === 'resolvidos') lista = todos.filter(e => e.resolvido);

  const naoResolvidos = todos.filter(e => !e.resolvido).length;

  container.innerHTML = `
    <div class="sey">Diagnóstico</div>
    <div class="sti">Histórico de erros</div>
    <div class="sde">Todos os problemas que aconteceram com integrações (Mercado Livre, importações etc.) ficam registrados aqui para consulta e auditoria.</div>

    <div class="card">
      <div class="err-toolbar">
        <div class="err-tabs">
          <button class="err-tab ${state.filtro === 'todos' ? 'active' : ''}" data-filtro="todos">Todos (${todos.length})</button>
          <button class="err-tab ${state.filtro === 'naoResolvidos' ? 'active' : ''}" data-filtro="naoResolvidos">Pendentes (${naoResolvidos})</button>
          <button class="err-tab ${state.filtro === 'resolvidos' ? 'active' : ''}" data-filtro="resolvidos">Resolvidos (${todos.length - naoResolvidos})</button>
        </div>
        ${todos.length ? `<button class="btn-sm" id="err-clear" style="border-color:var(--red);color:var(--red)">Limpar tudo</button>` : ''}
      </div>

      ${!lista.length ? `<div class="table-empty" style="margin-top:14px">${todos.length ? 'Nenhum erro nesta categoria.' : 'Sem erros registrados — está tudo funcionando! 👍'}</div>` : ''}

      <div class="err-lista">
        ${lista.map(e => renderErrorCard(e)).join('')}
      </div>
    </div>`;

  wireErrorEvents(container);
}

function renderErrorCard(e) {
  const data = new Date(e.timestamp);
  const dataFmt = data.toLocaleString('pt-BR');

  return `
    <div class="err-card ${e.resolvido ? 'resolved' : ''}">
      <div class="err-card-header">
        <div class="err-card-icon">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            ${e.resolvido
              ? '<polyline points="20 6 9 17 4 12"/>'
              : '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>'}
          </svg>
        </div>
        <div class="err-card-meta">
          <div class="err-card-titulo">${escapeHtml(e.titulo)}</div>
          <div class="err-card-sub">${escapeHtml(e.operacao)} · ${dataFmt}</div>
        </div>
        <div class="err-card-actions">
          ${!e.resolvido
            ? `<button class="btn-sm" data-resolve="${e.id}" title="Marcar como resolvido">✓ Resolver</button>`
            : `<button class="btn-sm" data-unresolve="${e.id}" title="Marcar como pendente">↻ Reabrir</button>`}
          <button class="btn-sm err-delete" data-delete="${e.id}" title="Remover do histórico">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
          </button>
        </div>
      </div>
      <div class="err-card-body">
        <p>${escapeHtml(e.explicacao)}</p>
        <div class="err-card-solucao">
          <div class="err-card-solucao-titulo">Como resolver</div>
          <ul>${e.solucao.map(s => `<li>${escapeHtml(s)}</li>`).join('')}</ul>
        </div>
        <div class="err-card-bruto">
          Mensagem original: <code>${escapeHtml(e.mensagem)}</code>
        </div>
      </div>
    </div>`;
}

function wireErrorEvents(container) {
  container.querySelectorAll('[data-filtro]').forEach(btn => {
    btn.onclick = () => { state.filtro = btn.dataset.filtro; renderErrors(); };
  });

  container.querySelectorAll('[data-resolve]').forEach(btn => {
    btn.onclick = () => {
      markResolved(parseFloat(btn.dataset.resolve), true);
      renderErrors();
      toast('Erro marcado como resolvido.', 'ok');
    };
  });

  container.querySelectorAll('[data-unresolve]').forEach(btn => {
    btn.onclick = () => {
      markResolved(parseFloat(btn.dataset.unresolve), false);
      renderErrors();
    };
  });

  container.querySelectorAll('[data-delete]').forEach(btn => {
    btn.onclick = () => {
      if (!confirm('Remover este erro do histórico?')) return;
      deleteError(parseFloat(btn.dataset.delete));
      renderErrors();
    };
  });

  const clearBtn = container.querySelector('#err-clear');
  if (clearBtn) {
    clearBtn.onclick = () => {
      if (!confirm('Limpar TODOS os erros do histórico? Esta ação não pode ser desfeita.')) return;
      clearAllErrors();
      renderErrors();
      toast('Histórico de erros limpo.', 'ok');
    };
  }
}
