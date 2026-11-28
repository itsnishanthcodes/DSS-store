-- ====================================================================
-- DSS TEXTILES - MIGRATION 001: PRODUCT CATALOG, VARIANTS & INVENTORY
-- ====================================================================

-- 1. Extend products table with lifecycle, visibility and SEO attributes
ALTER TABLE products ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'published';
ALTER TABLE products ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE products ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMPTZ;
ALTER TABLE products ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
ALTER TABLE products ADD COLUMN IF NOT EXISTS seo_title VARCHAR(255);
ALTER TABLE products ADD COLUMN IF NOT EXISTS seo_description TEXT;

-- Index for product status lookups
CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);

-- 2. Create product_variants table for SKU-level inventory
CREATE TABLE IF NOT EXISTS product_variants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    sku VARCHAR(100) UNIQUE NOT NULL,
    size VARCHAR(50) NOT NULL,
    color VARCHAR(100) NOT NULL DEFAULT 'Standard',
    price NUMERIC(10, 2), -- Optional variant price override; if NULL, inherits product price
    original_price NUMERIC(10, 2), -- Optional variant compare-at override
    stock_quantity INT NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
    reserved_quantity INT NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
    low_stock_threshold INT NOT NULL DEFAULT 5,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT uq_product_size_color UNIQUE (product_id, size, color)
);

CREATE INDEX IF NOT EXISTS idx_variants_product_id ON product_variants(product_id);
CREATE INDEX IF NOT EXISTS idx_variants_sku ON product_variants(sku);
CREATE INDEX IF NOT EXISTS idx_variants_stock ON product_variants(stock_quantity);

-- 3. Create product_images table for multi-image gallery management
CREATE TABLE IF NOT EXISTS product_images (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    alt_text TEXT,
    position INT DEFAULT 0,
    is_primary BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_images_product ON product_images(product_id, position);

-- 4. Create inventory_history table for auditing every stock change
CREATE TABLE IF NOT EXISTS inventory_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    change_quantity INT NOT NULL,
    previous_stock INT NOT NULL,
    new_stock INT NOT NULL,
    action_type VARCHAR(50) NOT NULL, -- 'initial_seed', 'manual_adjustment', 'order_reservation', 'order_fulfilled', 'reservation_released', 'order_cancelled'
    reason TEXT,
    order_id UUID,
    actor_email VARCHAR(255) DEFAULT 'system',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inventory_history_variant ON inventory_history(variant_id);
CREATE INDEX IF NOT EXISTS idx_inventory_history_created ON inventory_history(created_at DESC);

-- 5. Backfill existing products into product_variants
DO $$
DECLARE
    p RECORD;
    s TEXT;
    c TEXT;
    v_stock INT;
    v_sku TEXT;
    v_color TEXT;
    v_count INT;
BEGIN
    FOR p IN SELECT id, handle, sizes, colors, size_stock, price, stock_quantity FROM products LOOP
        -- Check if variants already exist for this product
        SELECT COUNT(*) INTO v_count FROM product_variants WHERE product_id = p.id;
        IF v_count = 0 THEN
            -- If sizes are present
            IF p.sizes IS NOT NULL AND array_length(p.sizes, 1) > 0 THEN
                FOREACH s IN ARRAY p.sizes LOOP
                    -- If colors are present, use first color or Standard
                    IF p.colors IS NOT NULL AND array_length(p.colors, 1) > 0 THEN
                        v_color := p.colors[1];
                    ELSE
                        v_color := 'Standard';
                    END IF;

                    -- Determine stock for this size from size_stock jsonb or split stock_quantity
                    IF p.size_stock ? s THEN
                        v_stock := COALESCE((p.size_stock->>s)::int, 0);
                    ELSE
                        v_stock := GREATEST(0, ROUND(COALESCE(p.stock_quantity, 10)::numeric / array_length(p.sizes, 1))::int);
                    END IF;

                    v_sku := UPPER(CONCAT('DB-', REGEXP_REPLACE(p.handle, '[^a-zA-Z0-9]+', '-', 'g'), '-', SUBSTRING(REGEXP_REPLACE(v_color, '[^a-zA-Z0-9]+', '', 'g'), 1, 3), '-', s));

                    INSERT INTO product_variants (product_id, sku, size, color, stock_quantity, low_stock_threshold)
                    VALUES (p.id, v_sku, s, v_color, v_stock, 5)
                    ON CONFLICT (product_id, size, color) DO NOTHING;

                    -- Log initial stock to history
                    INSERT INTO inventory_history (variant_id, product_id, change_quantity, previous_stock, new_stock, action_type, reason, actor_email)
                    SELECT id, p.id, v_stock, 0, v_stock, 'initial_seed', 'Migration 001 variant backfill', 'system'
                    FROM product_variants
                    WHERE product_id = p.id AND size = s AND color = v_color;
                END LOOP;
            ELSE
                -- Single standard variant
                v_sku := UPPER(CONCAT('DB-', REGEXP_REPLACE(p.handle, '[^a-zA-Z0-9]+', '-', 'g'), '-STD'));
                INSERT INTO product_variants (product_id, sku, size, color, stock_quantity, low_stock_threshold)
                VALUES (p.id, v_sku, 'Free Size', 'Standard', COALESCE(p.stock_quantity, 10), 5)
                ON CONFLICT (product_id, size, color) DO NOTHING;
            END IF;
        END IF;

        -- Backfill images into product_images
        SELECT COUNT(*) INTO v_count FROM product_images WHERE product_id = p.id;
        IF v_count = 0 THEN
            INSERT INTO product_images (product_id, url, position, is_primary)
            SELECT p.id, unnest(images), row_number() over (), (row_number() over () = 1)
            FROM products WHERE id = p.id AND array_length(images, 1) > 0;
        END IF;
    END LOOP;
END $$;
