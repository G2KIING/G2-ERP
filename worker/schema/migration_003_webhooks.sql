-- ═══════════════════════════════════════════════════════════
-- MIGRATION 003 — suporte a webhooks do Mercado Livre.
-- Adiciona ext_order_id em sales (para deduplicar quando o ML
-- envia o mesmo webhook mais de uma vez).
--
-- Rode UMA VEZ no console do D1 (g2erp-db).
-- ═══════════════════════════════════════════════════════════

ALTER TABLE sales ADD COLUMN ext_order_id TEXT;
CREATE INDEX IF NOT EXISTS idx_sales_order ON sales(user_id, ext_order_id);
