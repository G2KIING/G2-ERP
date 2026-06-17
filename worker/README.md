# G2-ERP Worker — backend (Cloudflare Workers + D1)

Este Worker substitui o `cloudflare_worker.js` original, adicionando:

- **Login/cadastro do G2-ERP** (e-mail + senha, sem verificação de e-mail por
  enquanto) — rotas `/auth/register`, `/auth/login`, `/auth/logout`, `/auth/me`.
- **API do mini-ERP** (`/api/products`, `/api/inventory`, `/api/movements`,
  `/api/ads`, `/api/categories`, `/api/stores`, `/api/stock-links`,
  `/api/settings`, `/api/sales`, `/api/ml-auth`, `/api/wipe`) — todas exigem
  `Authorization: Bearer <token>` retornado pelo login. Cada usuário só vê
  os próprios dados.
- **Proxy do Mercado Livre** — preservado 100% do worker original
  (`worker/src/ml-proxy.js`), incluindo `/oauth/token` com `client_secret`
  injetado no servidor.

## 1. Aplicar o schema no D1

Você já criou o banco `g2erp-db` e vinculou como `DB` no seu Worker. Agora
crie as tabelas:

**Opção A — Dashboard Cloudflare:**
1. Workers & Pages > D1 > `g2erp-db` > aba Console
2. Cole todo o conteúdo de `worker/schema/schema.sql` e execute.

**Opção B — Wrangler CLI:**
```
cd worker
wrangler d1 execute g2erp-db --file=schema/schema.sql
```

## 2. Ajustar wrangler.toml

Abra `worker/wrangler.toml` e ajuste:

- `name` -> o nome do seu Worker JA EXISTENTE (o que hoje serve o proxy do
  ML), para que o deploy ATUALIZE esse Worker em vez de criar um novo.
- `database_id` -> pegue em Workers & Pages > D1 > g2erp-db > "Database ID"
  e cole no lugar de COLOQUE_AQUI_O_DATABASE_ID.

O binding DB já deve existir (você criou no passo anterior) — o
wrangler.toml só precisa bater com o que está configurado no dashboard.

## 3. Verificar a variável CLIENT_SECRET

O proxy do Mercado Livre depende de env.CLIENT_SECRET (client secret do seu
app no Mercado Livre). Se o Worker atual já tem essa variável configurada
como secret, nada a fazer. Caso precise recriar:

```
wrangler secret put CLIENT_SECRET
```

## 4. Deploy

```
cd worker
npm install -g wrangler
wrangler login
wrangler deploy
```

Isso publica src/index.js (e os módulos que ele importa) no Worker
configurado em "name". A URL do Worker continua a mesma de antes — não
precisa mudar nada no frontend (a URL já está em Configurações > Worker
Cloudflare).

## Rotas adicionadas

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| POST | /auth/register | não | Cria conta (nome, email, senha) |
| POST | /auth/login | não | Login, retorna token de sessão |
| POST | /auth/logout | Bearer | Invalida o token atual |
| GET | /auth/me | Bearer | Dados do usuário logado |
| GET/POST | /api/products | Bearer | Lista / cria-atualiza produtos |
| GET/DELETE | /api/products/:id | Bearer | Um produto / remove |
| POST | /api/products/bulk-category | Bearer | Aplica categoria a vários ids |
| GET | /api/inventory | Bearer | Lista estoque |
| GET/PUT | /api/inventory/:productId | Bearer | Lê/define estoque de um produto |
| GET/POST | /api/movements | Bearer | Histórico / registra movimentação |
| GET/POST | /api/ads | Bearer | Lista / vincula anúncio |
| PUT | /api/ads/:mlId | Bearer | Atualiza campos do anúncio vinculado |
| GET/POST/DELETE | /api/categories(/:id) | Bearer | Categorias personalizadas |
| GET/POST/DELETE | /api/stores(/:id) | Bearer | Lojas (multiloja) |
| GET/POST/DELETE | /api/stock-links(/:id) | Bearer | Estoque virtual por loja |
| GET/PUT | /api/settings(/:key) | Bearer | Configurações do usuário |
| GET | /api/sales | Bearer | Vendas |
| GET/PUT/DELETE | /api/ml-auth | Bearer | Sessão OAuth do Mercado Livre do usuário |
| POST | /api/wipe | Bearer | Apaga produtos/estoque/movimentações/anúncios/vendas do usuário |
| * | (qualquer outra rota) | — | Proxy para api.mercadolibre.com (igual ao worker original) |
