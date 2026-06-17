// ═══════════════════════════════════════════════════════════
// INDEX (Worker) — ponto de entrada do G2-ERP Worker.
//
// Quatro grupos de rotas:
//  1. /auth/*   -> registro/login/logout/me (sem token necessário,
//                  exceto /auth/me)
//  2. /api/team -> Painel ADM: o dono da conta cria/gerencia
//                  funcionários e permissões. Só "owner" acessa.
//  3. /api/*    -> CRUD do mini-ERP (produtos, estoque, etc.) —
//                  TODAS exigem Authorization: Bearer <token de
//                  sessão do G2-ERP>. Funcionários (role = staff)
//                  acessam os MESMOS dados do dono da conta
//                  (ver resolveDataOwner em auth.js).
//  4. tudo o mais -> proxy para a API do Mercado Livre, IDÊNTICO
//                  ao cloudflare_worker.js original (preservado
//                  100%, incluindo /oauth/token com client_secret).
// ═══════════════════════════════════════════════════════════

import { CORS_HEADERS, json, unauthorized, serverError, notFound } from './http.js';
import { getUserIdFromRequest, resolveDataOwner } from './auth.js';
import { handleAuthRoutes } from './routes-auth.js';
import { handleTeamRoutes } from './routes-team.js';
import { handleProductRoutes } from './routes-products.js';
import { handleMovementsAdsRoutes } from './routes-movements-ads.js';
import { handleMiscRoutes } from './routes-misc.js';
import { handleMlAuthRoutes } from './routes-ml-auth.js';
import { handleWebhookRoutes } from './routes-webhooks.js';
import { proxyMercadoLivre } from './ml-proxy.js';

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    try {
      // ── 1. Rotas de autenticação do G2-ERP (/auth/*) ──
      if (path.startsWith('/auth/')) {
        const res = await handleAuthRoutes(request, env, path);
        if (res) return res;
        return notFound('Rota de autenticação não encontrada.');
      }

      // ── 2/3. Rotas da API do mini-ERP (/api/*) — exigem login ──
      if (path.startsWith('/api/')) {
        const userId = await getUserIdFromRequest(request, env);
        if (!userId) return unauthorized('Faça login no G2-ERP para acessar esta funcionalidade.');

        // Painel ADM (gerenciar equipe) — usa o id de quem está
        // logado de verdade, não o "dono dos dados" resolvido abaixo,
        // já que é aqui que se decide se essa pessoa é o dono ou não.
        const teamRes = await handleTeamRoutes(request, env, path, userId);
        if (teamRes) return teamRes;

        // a partir daqui, todas as rotas trabalham com os dados do
        // dono da conta — se quem logou for um funcionário, ownerId
        // aponta pros dados de quem criou o login dela.
        const ownerId = await resolveDataOwner(env, userId);

        const handlers = [handleProductRoutes, handleMovementsAdsRoutes, handleMiscRoutes, handleMlAuthRoutes];
        for (const handler of handlers) {
          const res = await handler(request, env, path, ownerId, url);
          if (res) return res;
        }
        return notFound('Rota da API não encontrada.');
      }

      // ── 4. Webhooks do Mercado Livre (público — sem Auth) ──
      if (path.startsWith('/webhooks/')) {
        const res = await handleWebhookRoutes(request, env, path);
        if (res) return res;
      }

      // ── 5. Proxy Mercado Livre (preservado do v19) ──
      return await proxyMercadoLivre(request, env, url);

    } catch (err) {
      return serverError(err);
    }
  }
};
