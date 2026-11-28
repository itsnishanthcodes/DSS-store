-- ====================================================================
-- DSS TEXTILES - COMPLETE SUPABASE POSTGRESQL DATABASE SCHEMA
-- ====================================================================

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. CATEGORIES TABLE
CREATE TABLE IF NOT EXISTS categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    description TEXT,
    image_url TEXT,
    is_active BOOLEAN DEFAULT true,
    sort_order INT DEFAULT 0,
    parent_categories TEXT[] DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure parent_categories exists if table was created previously
ALTER TABLE categories ADD COLUMN IF NOT EXISTS parent_categories TEXT[] DEFAULT '{}';

-- Index for category slug lookups
CREATE INDEX IF NOT EXISTS idx_categories_slug ON categories(slug);

-- 3. PRODUCTS TABLE (WITH FULL CLOTHING APPAREL ATTRIBUTES)
CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(500) NOT NULL,
    handle VARCHAR(500) UNIQUE NOT NULL,
    description TEXT,
    category_slug VARCHAR(255) REFERENCES categories(slug) ON UPDATE CASCADE ON DELETE SET NULL,
    price NUMERIC(10, 2) NOT NULL,
    original_price NUMERIC(10, 2) NOT NULL,
    discount_percentage INT GENERATED ALWAYS AS (
        CASE 
            WHEN original_price > price THEN ROUND(((original_price - price) / original_price) * 100)
            ELSE 0
        END
    ) STORED,
    images TEXT[] DEFAULT '{}',
    featured_image TEXT,
    sizes VARCHAR(50)[] DEFAULT ARRAY['S', 'M', 'L', 'XL', '2XL'],
    colors VARCHAR(100)[] DEFAULT ARRAY['Black', 'White'],
    fabric VARCHAR(255) DEFAULT '100% Cotton',
    fit VARCHAR(100) DEFAULT 'Oversized Fit',
    care_instructions TEXT DEFAULT 'Machine wash cold with like colors, inside out. Do not bleach. Tumble dry low.',
    stock_quantity INT NOT NULL DEFAULT 50,
    size_stock JSONB DEFAULT '{"S": 10, "M": 15, "L": 15, "XL": 10}'::jsonb,
    in_stock BOOLEAN DEFAULT true,
    sku VARCHAR(100),
    tags VARCHAR(100)[] DEFAULT ARRAY['New Arrival'],
    vendor VARCHAR(100) DEFAULT 'DSS TEXTILES',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for product queries
CREATE INDEX IF NOT EXISTS idx_products_handle ON products(handle);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_slug);
CREATE INDEX IF NOT EXISTS idx_products_price ON products(price);
CREATE INDEX IF NOT EXISTS idx_products_in_stock ON products(in_stock);

-- 4. ORDERS TABLE
CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number VARCHAR(100) UNIQUE NOT NULL,
    customer_name VARCHAR(255) NOT NULL,
    customer_email VARCHAR(255) NOT NULL,
    customer_phone VARCHAR(50) NOT NULL,
    shipping_address JSONB NOT NULL,
    items JSONB NOT NULL,
    subtotal NUMERIC(10, 2) NOT NULL,
    discount NUMERIC(10, 2) DEFAULT 0,
    shipping_fee NUMERIC(10, 2) DEFAULT 0,
    total_amount NUMERIC(10, 2) NOT NULL,
    payment_method VARCHAR(50) NOT NULL, -- 'razorpay' | 'cod'
    payment_status VARCHAR(50) NOT NULL, -- 'pending' | 'paid' | 'failed' | 'cod_pending'
    order_status VARCHAR(50) NOT NULL,   -- 'created' | 'confirmed' | 'dispatched' | 'delivered' | 'cancelled'
    courier VARCHAR(50),                 -- 'Shiprocket' | 'Delhivery'
    awb_number VARCHAR(100),
    tracking_url TEXT,
    dispatched_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for customer order tracking lookups
CREATE INDEX IF NOT EXISTS idx_orders_lookup ON orders(order_number, customer_phone);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(order_status);

-- 5. ADMINS TABLE
CREATE TABLE IF NOT EXISTS admins (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    role VARCHAR(50) DEFAULT 'superadmin',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. SEED SUPERADMIN USER
INSERT INTO admins (email, role)
VALUES ('admin@dsstextiles.in', 'superadmin')
ON CONFLICT (email) DO NOTHING;
