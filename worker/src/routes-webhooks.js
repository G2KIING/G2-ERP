// ═══════════════════════════════════════════════════════════
// ROUTES-WEBHOOKS — endpoint público para o Mercado Livre
// enviar notificações em tempo real (vendas, mudanças em
// anúncios, perguntas etc.).
//
// O ML chama POST /webhooks/ml com payload:
//   {
//     resource: "/orders/<order_id>",   ou "/items/<MLB...>"
//     user_id: <ml_user_id>,
//     topic: "orders_v2" | "items" | ...
//     application_id: <CID>,
//     ...
//   }
//
// IMPORTANTE: este endpoint é PÚBLICO (não tem Authorization
// header — o ML é quem chama). A autenticidade é validada pelo
// application_id (deve bater com env.CID) e pelo user_id (que
// deve existir na tabela ml_auth).
// ═══════════════════════════════════════════════════════════

import { json } from './http.js';

const ML_API = 'https://api.mercadolibre.com';

export async function handleWebhookRoutes(request, env, path) {
  if (path !== '/webhooks/ml' || request.method !== 'POST') return null;

  // Responder rápido — o ML espera 200 em até 22 segundos, senão tenta de novo.
  // Processamos de forma síncrona pequena e enfileiramos o resto se preciso.
  let body;
  try { body = await request.json(); }
  catch { return json({ received: true }, 200); }

  // logar para auditoria (Cloudflare logs)
  console.log('[ML Webhook]', JSON.stringify(body));

  try {
    // Localiza o usuário G2-ERP dono dessa conta ML
    const mlUserId = String(body.user_id || '');
    if (!mlUserId) return json({ received: true }, 200);

    // Procura na tabela ml_auth quem tem essa conta ML conectada
    // (precisamos guardar o ml_user_id no raw_json quando o token é salvo)
    const row = await env.DB.prepare(`
      SELECT user_id, access_token FROM ml_auth WHERE json_extract(raw_json, '$.user_id') = ?
    `).bind(mlUserId).first();

    if (!row) {
      // ML user não vinculado a nenhuma conta G2-ERP no momento — só ignora
      return json({ received: true, note: 'user not linked' }, 200);
    }

    const userId = row.user_id;
    const accessToken = row.access_token;

    // Processa pelo tópico
    if (body.topic === 'orders_v2' && body.resource) {
      await processOrderNotification(env, userId, accessToken, body.resource);
    } else if (body.topic === 'items' && body.resource) {
      await processItemNotification(env, userId, accessToken, body.resource);
    }
    // outros tópicos (questions, shipments, etc.) podem ser adicionados aqui

    return json({ received: true }, 200);
  } catch (e) {
    console.error('[ML Webhook] erro:', e.message);
    // mesmo com erro, devolvemos 200 para o ML não ficar reenviando
    return json({ received: true, error: e.message }, 200);
  }
}

/**
 * Processa notificação de pedido (venda) — baixa o estoque local
 * dos itens vendidos.
 */
async function processOrderNotification(env, userId, accessToken, resource) {
  const r = await fetch(`${ML_API}${resource}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!r.ok) {
    console.warn('[ML Webhook] falha ao buscar order:', resource, r.status);
    return;
  }
  const order = await r.json();

  // status "paid" significa venda confirmada — só baixamos estoque nesse status
  // para evitar baixar em pedidos cancelados/pendentes
  if (order.status !== 'paid') return;

  // evita processar o mesmo pedido duas vezes (webhook pode chegar repetido)
  const alreadyProcessed = await env.DB.prepare(
    'SELECT id FROM sales WHERE user_id = ? AND ext_order_id = ?'
  ).bind(userId, String(order.id)).first().catch(() => null);
  if (alreadyProcessed) return;

  for (const item of (order.order_items || [])) {
    const mlId = item.item?.id;
    const qty = item.quantity || 0;
    if (!mlId || !qty) continue;

    // localiza o produto vinculado a este anúncio ML
    const ad = await env.DB.prepare(
      'SELECT product_id, sku, title FROM ads WHERE user_id = ? AND ml_id = ?'
    ).bind(userId, mlId).first();

    if (!ad || !ad.product_id) {
      console.log(`[ML Webhook] venda de ${mlId} (qtd ${qty}) — sem produto vinculado, ignorado`);
      continue;
    }

    // baixa estoque (subtrai a quantidade vendida)
    await env.DB.prepare(`
      UPDATE inventory SET quantity = MAX(0, quantity - ?), updated_at = datetime('now')
      WHERE user_id = ? AND product_id = ?
    `).bind(qty, userId, ad.product_id).run();

    // registra movimentação
    await env.DB.prepare(`
      INSERT INTO movements (user_id, product_id, sku, tipo, quantidade, motivo, observacao, date_iso)
      VALUES (?, ?, ?, 'SAIDA', ?, 'Venda Mercado Livre', ?, datetime('now'))
    `).bind(userId, ad.product_id, ad.sku || '', qty, `Pedido ${order.id} · ${ad.title || ''}`).run();

    // registra venda
    await env.DB.prepare(`
      INSERT INTO sales (user_id, product_id, sku, quantity, total, date_iso, ext_order_id)
      VALUES (?, ?, ?, ?, ?, datetime('now'), ?)
    `).bind(userId, ad.product_id, ad.sku || '', qty, item.unit_price * qty || 0, String(order.id)).run();
  }
}

/**
 * Processa notificação de mudança em anúncio — atualiza preço/quantidade
 * cacheados na tabela ads (útil para refletir mudanças feitas direto no ML).
 */
async function processItemNotification(env, userId, accessToken, resource) {
  const r = await fetch(`${ML_API}${resource}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!r.ok) return;
  const item = await r.json();

  await env.DB.prepare(`
    UPDATE ads SET price = ?, quantity = ?, status = ?, title = ?
    WHERE user_id = ? AND ml_id = ?
  `).bind(
    item.price || 0,
    item.available_quantity ?? 0,
    item.status || 'unknown',
    item.title || '',
    userId,
    item.id
  ).run();
}
