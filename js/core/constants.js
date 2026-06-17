// ═══════════════════════════════════════════════════════════
// CONSTANTS — valores fixos do sistema (não mudam em runtime)
// Migrado 1:1 do v19 (CID, RURI, SKEY, categorias ML, dicionário
// de marcas/modelos usado pela identificação automática).
// ═══════════════════════════════════════════════════════════

// --- OAuth Mercado Livre ---
export const CID  = '6083368174438339';
// Redirect URI cadastrada no app do Mercado Livre Developers — deve
// apontar para oauth-callback.html no mesmo domínio do Cloudflare Pages.
// Usar sempre a URL FIXA do projeto (g2-erp.pages.dev), nunca o hash
// de deploy (f724572e.g2-erp.pages.dev) — assim o ML sempre aceita
// independente de quantos novos deploys forem feitos.
export const RURI = 'https://g2-erp.pages.dev/oauth-callback.html';
export const SKEY = 'hayai_v14'; // mantém o mesmo key do IndexedDB para não perder sessões salvas

// URL de autorização do Mercado Livre (fluxo automático, estilo Bling)
export const ML_AUTH_URL = `https://auth.mercadolivre.com.br/authorization?response_type=code&client_id=${CID}&redirect_uri=${encodeURIComponent(RURI)}`;

// --- Categorias ML (fallback manual, exibidas no select) ---
export const ML_CATEGORIES = [
  { id: 'MLB43827',  label: 'Freios' },
  { id: 'MLB43831',  label: 'Motor' },
  { id: 'MLB43829',  label: 'Suspensão' },
  { id: 'MLB43830',  label: 'Transmissão' },
  { id: 'MLB43826',  label: 'Elétrica' },
  { id: 'MLB43832',  label: 'Filtros' },
  { id: 'MLB180010', label: 'Carenagem' },
  { id: 'MLB1749',   label: 'Acessórios' },
  { id: 'MLB43828',  label: 'Direção' },
];

// --- Dicionário de marcas/modelos para identificação automática ---
// (idêntico ao DB_MODELOS do v19 — usado por js/publisher/product-detector.js)
export const DB_MODELOS = [
  { k: ['cg 160','cg160','fan 160','fan160','fan 125','fan125','titan 160','titan160','titan 150','titan150','titan 125','titan125','start 160'], m: 'HONDA' },
  { k: ['biz 125','biz125','biz 110','biz110','pop 110','pop110','pop 100'], m: 'HONDA' },
  { k: ['nxr 160','nxr160','bros 160','nxr 150','nxr150','bros 150','xre 300','xre300','xre 190'], m: 'HONDA' },
  { k: ['cbr 600','cbr600','cbr 1000','cbr1000','cbr 500','cbr500','cb 500','cb500','cb 300','cb300','cb 250','cb250'], m: 'HONDA' },
  { k: ['twister','hornet','africa twin','crf 300','crf300','crf 250','crf250'], m: 'HONDA' },
  { k: ['pcx 150','pcx150','pcx 160','pcx160','sh 300','sh300','elite 125','lead 110'], m: 'HONDA' },
  { k: ['fazer 250','fazer250','fz 250','fz250','fazer 150','fazer150'], m: 'YAMAHA' },
  { k: ['ybr 125','ybr125','ybr 150','ybr150','factor 125','factor125','factor 150','factor150'], m: 'YAMAHA' },
  { k: ['lander 250','lander250','tenere 250','tenere250','teneré 250','crosser 150','crosser150'], m: 'YAMAHA' },
  { k: ['mt-03','mt03','mt 03','mt-07','mt07','mt 07','mt-09','mt09','mt 09'], m: 'YAMAHA' },
  { k: ['yzf r3','nmax 160','nmax160','nmax 125','xmax 250','neo 125','neo125','fluo 115','crypton'], m: 'YAMAHA' },
  { k: ['burgman 400','burgman400','burgman 650','burgman 200','burgman200','burgman 125','burgman125','burgman'], m: 'SUZUKI' },
  { k: ['yes 125','yes125','intruder 125','intruder125','gsx-r','gsxr','gsx-s','gsxs','en 125','en125','dl 650','v-strom','vstrom'], m: 'SUZUKI' },
  { k: ['ninja 300','ninja300','ninja 400','ninja400','ninja 650','ninja650'], m: 'KAWASAKI' },
  { k: ['z 300','z300','z 400','z400','z 650','z650','z 900','z900','versys 650','versys650','versys 300','klx 150','klx150'], m: 'KAWASAKI' },
  { k: ['r 1200','r1200','r 1250','r1250','s 1000','s1000','f 800','f800','f 850','g 310','g310'], m: 'BMW' },
  { k: ['street triple','tiger 800','tiger800','bonneville','speed triple','thruxton'], m: 'TRIUMPH' },
  { k: ['duke 200','duke200','duke 390','duke390','duke 690','rc 390','rc390'], m: 'KTM' },
  { k: ['sportster','softail','street 750','iron 883','fat boy','road king'], m: 'HARLEY-DAVIDSON' },
  { k: ['himalayan','meteor 350','classic 350','interceptor 650','continental gt'], m: 'ROYAL ENFIELD' },
  { k: ['dafra 150','speed 150','riva 150','apache dafra','laser 150'], m: 'DAFRA' },
  { k: ['shineray','xy 50'], m: 'SHINERAY' },
];

// IDs removidos — a API domain_discovery do ML sempre retorna a categoria real e válida.
// O dicionário local serve só para identificar MARCA e MODELO (não categoria).
export const DB_PECAS = [];

// --- Tipos de movimentação de estoque (Módulo 4) ---
export const MOVEMENT_TYPES = [
  { id: 'ENTRADA',      label: 'Entrada',      sign: +1 },
  { id: 'SAIDA',        label: 'Saída',        sign: -1 },
  { id: 'AJUSTE',       label: 'Ajuste',       sign: 0  },
  { id: 'DEVOLUCAO',    label: 'Devolução',    sign: +1 },
  { id: 'PERDA',        label: 'Perda',        sign: -1 },
  { id: 'TRANSFERENCIA',label: 'Transferência',sign: 0  },
];

// --- Status de produto/anúncio ---
export const PRODUCT_STATUS = ['Ativo', 'Inativo'];
export const AD_STATUS = ['active', 'paused', 'closed'];

// --- Limites de estoque (defaults) ---
export const DEFAULT_MIN_QTY = 3;
