// ═══════════════════════════════════════════════════════════
// SESSION — estado de sessão em memória (token / refresh token)
//
// Migração direta das variáveis globais `token` e `rfToken` do v19.
// Outros módulos importam getToken()/setTokens() em vez de acessar
// globais diretamente.
// ═══════════════════════════════════════════════════════════

let _token = null;
let _rfToken = null;

export function getToken() {
  return _token;
}

export function getRefreshToken() {
  return _rfToken;
}

export function setTokens(token, refreshToken) {
  _token = token;
  _rfToken = refreshToken;
}

export function clearTokens() {
  _token = null;
  _rfToken = null;
}

export function isAuthenticated() {
  return !!_token;
}
