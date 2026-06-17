// ═══════════════════════════════════════════════════════════
// TEAM (data layer) — Painel ADM: criar, listar, editar e
// remover funcionários vinculados à sua conta.
//
// Fala direto com /api/team no Worker — rotas que só funcionam
// para quem é "dono" da conta (ver worker/src/routes-team.js).
// Funcionários compartilham os mesmos produtos, estoque e conexão
// com o Mercado Livre do dono (resolvido no backend), então aqui
// no frontend não existe nenhuma tela de "conectar ML" separada
// para a equipe.
// ═══════════════════════════════════════════════════════════

import { apiFetch } from '../core/api-client.js';

// Permissões disponíveis, agrupadas por área — usado tanto para
// montar os toggles do formulário quanto pra contar quantas estão
// ativas na listagem. Ajuste/adicione aqui conforme novas telas do
// ERP passarem a checar permissão (Fase 2).
export const PERMISSION_GROUPS = [
  {
    label: 'Estoque',
    items: [
      { key: 'estoque_ver', label: 'Ver produtos e estoque' },
      { key: 'estoque_editar', label: 'Criar, editar e ajustar quantidade' },
      { key: 'estoque_excluir', label: 'Excluir produtos' },
    ],
  },
  {
    label: 'Sincronização com o Mercado Livre',
    items: [
      { key: 'sincronizar_estoque', label: 'Sincronizar estoque com o ML' },
    ],
  },
  {
    label: 'Movimentações',
    items: [
      { key: 'movimentacoes_ver', label: 'Ver histórico de movimentações' },
    ],
  },
  {
    label: 'Anúncios',
    items: [
      { key: 'anuncios_ver', label: 'Ver anúncios vinculados' },
      { key: 'anuncios_publicar', label: 'Publicar e vincular anúncios' },
    ],
  },
  {
    label: 'Relatórios',
    items: [
      { key: 'relatorios_ver', label: 'Ver relatórios' },
    ],
  },
];

export async function listTeam() {
  const data = await apiFetch('/api/team');
  return data.team || [];
}

export async function createTeamMember({ name, email, password, permissions }) {
  return apiFetch('/api/team', {
    method: 'POST',
    body: JSON.stringify({ name, email, password, permissions }),
  });
}

export async function updateTeamMember(id, changes) {
  return apiFetch(`/api/team/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(changes),
  });
}

export async function removeTeamMember(id) {
  return apiFetch(`/api/team/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
