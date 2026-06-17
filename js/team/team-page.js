// ═══════════════════════════════════════════════════════════
// TEAM-PAGE — tela "Painel ADM": lista os funcionários da conta,
// permite incluir um novo (nome, e-mail, senha) e editar o que
// cada um pode fazer, agrupado por área (estilo Bling).
//
// Só é alcançável por quem é dono da conta — o item de menu já
// fica escondido para funcionários (ver js/app.js), e o backend
// também recusa (worker/src/routes-team.js) caso alguém tente
// chamar a API direto.
// ═══════════════════════════════════════════════════════════

import { escapeHtml } from '../core/helpers.js';
import { renderTable } from '../ui/tables.js';
import { toast } from '../ui/toast.js';
import { openModal, closeModal } from '../ui/modal.js';
import { openRowMenu } from '../ui/row-menu.js';
import {
  listTeam, createTeamMember, updateTeamMember, removeTeamMember, PERMISSION_GROUPS,
} from './team.js';

const TOTAL_PERMS = PERMISSION_GROUPS.reduce((n, g) => n + g.items.length, 0);

export async function renderTeam() {
  const container = document.getElementById('page-team');
  if (!container) return;

  try {
    const team = await listTeam();
    const rows = team.map(buildRow);

    container.innerHTML = `
      <div class="sey">Painel ADM</div>
      <div class="sti">Equipe</div>
      <div class="sde">
        Crie logins para quem trabalha com você e escolha exatamente o que cada pessoa pode fazer.
        Ela usa os mesmos produtos, estoque e conexão com o Mercado Livre da sua conta — sem precisar
        conectar o ML dela.
      </div>

      <div class="card card-full">
        <div class="cttl" style="justify-content:space-between">
          <span>Funcionários (${team.length})</span>
          <button class="btn-auth" id="btnNewStaff" style="padding:6px 14px;font-size:13px">+ Incluir funcionário</button>
        </div>
        <div class="table-scroll">
          ${renderTable(
            ['Nome', 'E-mail', 'Status', 'Permissões', ''],
            rows,
            'Nenhum funcionário cadastrado ainda. Clique em "Incluir funcionário" para criar o primeiro login da sua equipe.'
          )}
        </div>
      </div>
    `;

    wireEvents(container, team);
  } catch (e) {
    console.error('[Hayai] renderTeam falhou:', e);
    container.innerHTML = `<div class="card"><div class="cttl">Equipe</div><div class="table-empty">Erro ao carregar a equipe. Veja o console para detalhes.</div></div>`;
  }
}

function buildRow(t) {
  return [
    escapeHtml(t.name || '—'),
    escapeHtml(t.email),
    `<span class="badge ${t.active ? 'badge-ok' : 'badge-mu'}">${t.active ? 'Ativo' : 'Desativado'}</span>`,
    `${t.permissions.length} de ${TOTAL_PERMS}`,
    `<button class="btn-sm row-menu-btn" data-staff="${escapeHtml(t.id)}" title="Ações">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg>
    </button>`,
  ];
}

function wireEvents(container, team) {
  container.querySelector('#btnNewStaff').onclick = () => openStaffModal(null);

  container.querySelectorAll('[data-staff]').forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const t = team.find(x => x.id === btn.dataset.staff);
      if (!t) return;

      openRowMenu(btn, [
        {
          icon: svgEdit(),
          label: 'Editar permissões',
          onClick: () => openStaffModal(t),
        },
        {
          icon: t.active ? svgLock() : svgUnlock(),
          label: t.active ? 'Desativar' : 'Reativar',
          onClick: async () => {
            try {
              await updateTeamMember(t.id, { active: !t.active });
              toast(t.active ? 'Funcionário desativado.' : 'Funcionário reativado.', 'ok');
              renderTeam();
            } catch (err) {
              toast('Erro ao atualizar: ' + err.message, 'err');
            }
          },
        },
        { separator: true },
        {
          icon: svgTrash(),
          label: 'Remover',
          danger: true,
          onClick: async () => {
            if (!confirm(`Remover ${t.name || t.email} da equipe? Essa pessoa perde o acesso imediatamente.`)) return;
            try {
              await removeTeamMember(t.id);
              toast('Funcionário removido.', 'ok');
              renderTeam();
            } catch (err) {
              toast('Erro ao remover: ' + err.message, 'err');
            }
          },
        },
      ]);
    };
  });
}

// ─────────────────────────────────────────
// MODAL DE CRIAR/EDITAR FUNCIONÁRIO
// ─────────────────────────────────────────

function openStaffModal(existing) {
  const isEdit = !!existing;

  openModal(isEdit ? `Editar — ${existing.name || existing.email}` : 'Incluir funcionário', formHtml(existing), (body) => {
    body.querySelector('#tm-save').onclick = async () => {
      const name = body.querySelector('#tm-nome').value.trim();
      const email = body.querySelector('#tm-email').value.trim();
      const senha = body.querySelector('#tm-senha').value;
      const permissions = [...body.querySelectorAll('[data-perm]')].filter(i => i.checked).map(i => i.dataset.perm);

      if (!name) { toast('Informe o nome.', 'warn'); return; }
      if (!isEdit && (!email || senha.length < 6)) {
        toast('Informe e-mail e uma senha com pelo menos 6 caracteres.', 'warn');
        return;
      }
      if (isEdit && senha && senha.length < 6) {
        toast('A nova senha deve ter pelo menos 6 caracteres.', 'warn');
        return;
      }

      const btn = body.querySelector('#tm-save');
      btn.disabled = true;
      try {
        if (isEdit) {
          const changes = { name, permissions };
          if (senha) changes.password = senha;
          await updateTeamMember(existing.id, changes);
          toast('Funcionário atualizado.', 'ok');
        } else {
          await createTeamMember({ name, email, password: senha, permissions });
          toast('Funcionário criado. Já pode passar o e-mail e a senha para essa pessoa entrar.', 'ok');
        }
        closeModal();
        renderTeam();
      } catch (err) {
        toast('Erro: ' + err.message, 'err');
      } finally {
        btn.disabled = false;
      }
    };
  });
}

function formHtml(existing) {
  const isEdit = !!existing;
  const perms = existing ? existing.permissions : [];

  return `
    <div class="g2">
      <div class="fl"><label>Nome *</label><input id="tm-nome" value="${existing ? escapeHtml(existing.name || '') : ''}"></div>
      <div class="fl"><label>E-mail *</label><input id="tm-email" type="email" value="${existing ? escapeHtml(existing.email) : ''}" ${isEdit ? 'disabled' : ''}></div>
    </div>
    <div class="g1"><div class="fl">
      <label>${isEdit ? 'Nova senha (deixe em branco para manter a atual)' : 'Senha *'}</label>
      <input id="tm-senha" type="password" placeholder="Mínimo 6 caracteres" autocomplete="new-password">
    </div></div>

    <div class="cttl" style="margin-top:8px">O que essa pessoa pode fazer</div>
    ${PERMISSION_GROUPS.map(g => `
      <div class="tm-perm-group">
        <div class="tm-perm-group-title">${escapeHtml(g.label)}</div>
        ${g.items.map(it => `
          <label class="col-toggle">
            <span class="col-toggle-label">${escapeHtml(it.label)}</span>
            <span class="switch">
              <input type="checkbox" data-perm="${it.key}" ${perms.includes(it.key) ? 'checked' : ''}>
              <span class="switch-slider"></span>
            </span>
          </label>`).join('')}
      </div>`).join('')}

    <button class="btn-auth" id="tm-save" style="width:100%;margin-top:16px">${isEdit ? 'Salvar alterações' : 'Criar funcionário'}</button>
  `;
}

// ─────────────────────────────────────────
// ÍCONES (mesmo estilo dos usados no menu "⋮" de Estoque)
// ─────────────────────────────────────────

function svgEdit() {
  return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`;
}
function svgLock() {
  return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;
}
function svgUnlock() {
  return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>`;
}
function svgTrash() {
  return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`;
}
