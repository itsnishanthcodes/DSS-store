-- ==============================================================================
-- Migration 004: Phase 4 — Customer Cart & Checkout Reliability
-- ==============================================================================

-- 1. Extend orders table with idempotency_key, reservation_expires_at, and tax_amount
ALTER TABLE orders 
  ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(100) UNIQUE,
  ADD COLUMN IF NOT EXISTS reservation_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS tax_amount NUMERIC(10, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_orders_idempotency ON orders(idempotency_key);
CREATE INDEX IF NOT EXISTS idx_orders_reservation ON orders(reservation_expires_at) 
  WHERE payment_status = 'pending' AND reservation_expires_at IS NOT NULL;

-- 2. Create authoritative, normalized order_items table for immutable purchase snapshots
CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
  order_number VARCHAR(100) NOT NULL REFERENCES orders(order_number) ON DELETE CASCADE,
  product_id VARCHAR(50) NOT NULL,
  variant_id UUID REFERENCES product_variants(id) ON DELETE SET NULL,
  sku VARCHAR(100),
  title VARCHAR(255) NOT NULL,
  size VARCHAR(50),
  color VARCHAR(50),
  unit_price NUMERIC(10, 2) NOT NULL,
  original_price NUMERIC(10, 2),
  quantity INT NOT NULL CHECK (quantity > 0),
  discount_amount NUMERIC(10, 2) DEFAULT 0,
  total_price NUMERIC(10, 2) NOT NULL,
  image_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_items_order_number ON order_items(order_number);
CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON order_items(product_id);
CREATE INDEX IF NOT EXISTS idx_order_items_variant_id ON order_items(variant_id);

-- 3. Create cart_sessions table for guest and customer persistent carts
CREATE TABLE IF NOT EXISTS cart_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id VARCHAR(100) UNIQUE NOT NULL,
  customer_id UUID,
  customer_email VARCHAR(255),
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  coupon_code VARCHAR(50),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '30 days')
);

CREATE INDEX IF NOT EXISTS idx_cart_sessions_session_id ON cart_sessions(session_id);
CREATE INDEX IF NOT EXISTS idx_cart_sessions_customer_email ON cart_sessions(customer_email);

-- 4. Backfill order_items from existing orders.items JSONB
INSERT INTO order_items (order_id, order_number, product_id, sku, title, size, color, unit_price, quantity, total_price, image_url, created_at)
SELECT 
  o.id,
  o.order_number,
  COALESCE(item->>'productId', item->>'id', 'unknown'),
  item->>'sku',
  COALESCE(item->>'title', 'Clothing Item'),
  item->>'size',
  item->>'color',
  COALESCE((item->>'price')::numeric, 0),
  GREATEST(1, COALESCE((item->>'quantity')::int, 1)),
  COALESCE((item->>'price')::numeric, 0) * GREATEST(1, COALESCE((item->>'quantity')::int, 1)),
  item->>'image',
  o.created_at
FROM orders o,
LATERAL jsonb_array_elements(
  CASE 
    WHEN jsonb_typeof(o.items) = 'array' THEN o.items 
    ELSE '[]'::jsonb 
  END
) AS item
WHERE NOT EXISTS (
  SELECT 1 FROM order_items oi WHERE oi.order_number = o.order_number
);
