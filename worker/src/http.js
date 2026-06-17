// ═══════════════════════════════════════════════════════════
// HTTP (Worker) — helpers de resposta JSON com CORS.
// ═══════════════════════════════════════════════════════════

export const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

export function badRequest(message) {
  return json({ error: message }, 400);
}

export function unauthorized(message = 'Não autenticado.') {
  return json({ error: message }, 401);
}

export function notFound(message = 'Não encontrado.') {
  return json({ error: message }, 404);
}

export function serverError(err) {
  console.error('[G2-ERP Worker]', err);
  return json({ error: err.message || 'Erro interno.' }, 500);
}
