// ═══════════════════════════════════════════════════════════
// SALES-POLLING — fallback de sincronização de vendas.
//
// Se os webhooks do ML falharem (ou ainda não estiverem
// configurados), o sistema verifica periodicamente as últimas
// vendas pagas e dá baixa no estoque local. Roda apenas
// quando o app está aberto.
//
// Intervalo: 5 minutos.
// ═══════════════════════════════════════════════════════════

import { mlFetch } from '../ml/ml-api.js';
import { isAuthenticated } from '../auth/session.js';
import { getAll, TABLES } from '../core/database.js';
import { ajustarQuantidade } from './inventory.js';
import { toast } from '../ui/toast.js';

const POLL_INTERVAL_MS = 5 * 60 * 1000; // 5 minutos
const PROCESSED_KEY = 'g2erp_processed_orders';
const LAST_POLL_KEY = 'g2erp_last_poll';

let _timer = null;
let _running = false;

export function startSalesPolling() {
  stopSalesPolling();
  // primeira verificação 30s após start (dá tempo do app carregar)
  setTimeout(() => pollOnce().catch(() => {}), 30000);
  _timer = setInterval(() => pollOnce().catch(() => {}), POLL_INTERVAL_MS);
}

export function stopSalesPolling() {
  if (_timer) { clearInterval(_timer); _timer = null; }
}

async function pollOnce() {
  if (_running) return;
  if (!isAuthenticated()) return;
  _running = true;

  try {
    // pega "me" para obter o ml_user_id
    const meR = await mlFetch('/users/me');
    const me = await meR.json();
    if (!me.id) return;

    // busca pedidos pagos das últimas 24h (cobre janela ampla; deduplicamos)
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const url = `/orders/search?seller=${me.id}&order.status=paid&order.date_created.from=${encodeURIComponent(since)}&sort=date_desc&limit=50`;

    const r = await mlFetch(url);
    const data = await r.json();
    const results = data.results || [];
    if (!results.length) {
      saveLastPoll();
      return;
    }

    const processados = loadProcessed();
    const ads = await getAll(TABLES.ADS);
    const adByMlId = new Map(ads.map(a => [a.mlId, a]));

    let totalBaixados = 0;

    for (const order of results) {
      if (processados.has(String(order.id))) continue;

      for (const item of (order.order_items || [])) {
        const mlId = item.item?.id;
        const qty = item.quantity || 0;
        if (!mlId || !qty) continue;

        const ad = adByMlId.get(mlId);
        if (!ad || !ad.productId) continue;

        try {
          await ajustarQuantidade(
            ad.productId, ad.sku || '', -qty,
            `Venda ML (pedido ${order.id})`
          );
          totalBaixados += qty;
        } catch (e) {
          console.warn('[Polling] erro ao baixar estoque:', e.message);
        }
      }

      processados.add(String(order.id));
    }

    saveProcessed(processados);
    saveLastPoll();

    if (totalBaixados > 0) {
      toast(`Sincronização de vendas: ${totalBaixados} unidade(s) baixadas do estoque.`, 'ok');
      // tenta re-renderizar a página de produtos se estiver aberta
      try { (await import('../products/products-page.js')).renderProducts(); } catch {}
    }
  } catch (e) {
    console.warn('[Polling] erro:', e.message);
  } finally {
    _running = false;
  }
}

function loadProcessed() {
  try {
    const raw = localStorage.getItem(PROCESSED_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch { return new Set(); }
}

function saveProcessed(set) {
  // mantém só os últimos 500 ids (FIFO)
  const arr = [...set].slice(-500);
  try { localStorage.setItem(PROCESSED_KEY, JSON.stringify(arr)); } catch {}
}

function saveLastPoll() {
  try { localStorage.setItem(LAST_POLL_KEY, new Date().toISOString()); } catch {}
}

export function lastPollTime() {
  try { return localStorage.getItem(LAST_POLL_KEY); } catch { return null; }
}
