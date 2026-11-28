-- ==============================================================================
-- PHASE 6 MIGRATION: SHIPPING & INTERNAL FULFILLMENT OPERATIONS
-- DSS Textiles Production Transformation
-- ==============================================================================

-- 1. Ensure orders table has fulfillment columns
ALTER TABLE orders ADD COLUMN IF NOT EXISTS courier VARCHAR(50);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS awb_number VARCHAR(64);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_url TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS dispatched_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;

-- 2. Create shipments table for multi-carrier logistics tracking
CREATE TABLE IF NOT EXISTS shipments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
  order_number VARCHAR(64) NOT NULL,
  courier VARCHAR(50) NOT NULL CHECK (courier IN ('Shiprocket', 'Delhivery')),
  awb_number VARCHAR(64) NOT NULL UNIQUE,
  tracking_url TEXT,
  status VARCHAR(50) NOT NULL DEFAULT 'manifested' CHECK (status IN ('manifested', 'pickup_scheduled', 'in_transit', 'out_for_delivery', 'delivered', 'rto', 'cancelled')),
  label_url TEXT,
  pickup_scheduled_at TIMESTAMPTZ,
  pickup_slot VARCHAR(64),
  pickup_token VARCHAR(64),
  weight_grams INT NOT NULL DEFAULT 500,
  length_cm NUMERIC(6,2) DEFAULT 25.0,
  breadth_cm NUMERIC(6,2) DEFAULT 20.0,
  height_cm NUMERIC(6,2) DEFAULT 5.0,
  shipping_rate NUMERIC(10,2) DEFAULT 0,
  manifest_data JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Indexes for fast lookup
CREATE INDEX IF NOT EXISTS idx_shipments_order_number ON shipments(order_number);
CREATE INDEX IF NOT EXISTS idx_shipments_awb_number ON shipments(awb_number);
CREATE INDEX IF NOT EXISTS idx_shipments_status ON shipments(status);
CREATE INDEX IF NOT EXISTS idx_shipments_courier ON shipments(courier);
