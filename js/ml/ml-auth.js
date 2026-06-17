// ═══════════════════════════════════════════════════════════
// ML-AUTH — re-exporta o fluxo OAuth do módulo auth/auth.js
// para manter a convenção de pastas pedida (js/ml/ml-auth.js)
// sem duplicar lógica. auth/auth.js permanece a fonte da verdade
// (migração 1:1 do v19).
// ═══════════════════════════════════════════════════════════

export {
  onCodeInput,
  extrairCodigo,
  conectar,
  initAuth,
  whoami,
  entrar,
  mostrarAuth,
  pedirReconexao,
} from '../auth/auth.js';

export { renovarToken, trocarCodigoPorToken } from './ml-api.js';
