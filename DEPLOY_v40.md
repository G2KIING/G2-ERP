# Notas do Deploy v40 — Tour, Erros, Webhooks

## ⚠️ Antes de subir, faça ESSAS 3 coisas (em ordem):

### 1. Migração D1 (banco)

No console do D1 (`g2erp-db`), cole e execute:

```sql
ALTER TABLE sales ADD COLUMN ext_order_id TEXT;
CREATE INDEX IF NOT EXISTS idx_sales_order ON sales(user_id, ext_order_id);
```

(Está em `worker/schema/migration_003_webhooks.sql`)

### 2. Deploy do Worker

```
cd worker
wrangler deploy
```

### 3. Cadastrar URL de Webhook no Mercado Livre

1. Acesse [Mercado Livre Developers](https://developers.mercadolivre.com.br) → sua aplicação → "Notificações"
2. URL de notificações:
   ```
   https://g2-erp.patrickdyck20.workers.dev/webhooks/ml
   ```
3. Tópicos a ativar:
   - **orders_v2** (vendas — vai baixar estoque automaticamente)
   - **items** (mudanças em anúncios — opcional)
4. Salvar.

Pronto — agora, sempre que houver uma venda paga, o ML chama esse endpoint do Worker e o estoque baixa **em tempo real**.

### 4. Deploy do Frontend

```
cd ..   (volta para hayai/)
npx wrangler pages deploy . --project-name=g2-erp
```

## Como testar

1. Faça login no app
2. Em **Anúncios**, confirme que tem produto vinculado a um anúncio MLB ativo
3. Faça uma compra de teste no ML (ou peça pra alguém comprar)
4. Em até 30 segundos, o estoque deve baixar automaticamente
5. Se o webhook falhar, o polling pega em até 5 minutos

## Como ver se está funcionando

- No Cloudflare Worker, acompanhe os logs em **Workers & Pages → g2-erp → Logs**
- Cada webhook recebido aparece como `[ML Webhook] {...}` nos logs
- Vendas processadas aparecem em **Movimentações** com tipo "SAÍDA — Venda Mercado Livre"
