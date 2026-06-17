-- ═══════════════════════════════════════════════════════════
-- MIGRATION 002 — adiciona colunas condicao e ncm em products.
--
-- Rode UMA VEZ no console do D1 (g2erp-db) se você já tinha
-- criado as tabelas antes desta versão. Se for criar o banco do
-- zero com o schema.sql atualizado, NÃO precisa rodar isto.
--
-- O SQLite ignora "IF NOT EXISTS" em ADD COLUMN, então se a
-- coluna já existir vai dar erro — nesse caso pode ignorar.
-- ═══════════════════════════════════════════════════════════

ALTER TABLE products ADD COLUMN condicao TEXT DEFAULT 'new';
ALTER TABLE products ADD COLUMN ncm TEXT DEFAULT '';
