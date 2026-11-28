-- ==============================================================================
-- PHASE 8 MIGRATION: SEARCH & DISCOVERY GIN & TRIGRAM INDEXES
-- DSS Textiles Production Transformation
-- ==============================================================================

-- 1. Enable pg_trgm extension for fuzzy typo-tolerant full text search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 2. Create Trigram GIN indexes on products for ultra-fast text search
CREATE INDEX IF NOT EXISTS idx_products_title_trgm ON products USING gin (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_products_desc_trgm ON products USING gin (description gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_products_sku_trgm ON products USING gin (sku gin_trgm_ops);

-- 3. Composite indexes for high-frequency filtering & sorting
CREATE INDEX IF NOT EXISTS idx_products_status_category ON products(status, category_slug);
CREATE INDEX IF NOT EXISTS idx_products_status_price ON products(status, price);
