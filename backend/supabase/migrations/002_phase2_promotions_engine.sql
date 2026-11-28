-- ============================================================================
-- MIGRATION 002: Phase 2 Centralized Pricing and Promotion Engine
-- ============================================================================

-- 1. Create promotions table
CREATE TABLE IF NOT EXISTS promotions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    code VARCHAR(50) UNIQUE,
    promo_type VARCHAR(50) NOT NULL, -- 'percentage', 'fixed_amount', 'bxgy', 'quantity_tier', 'cart_value', 'category_discount', 'product_discount', 'first_order', 'payment_method'
    is_automatic BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    priority INT DEFAULT 10,
    is_stackable BOOLEAN DEFAULT false,
    min_cart_value NUMERIC(10,2) DEFAULT 0,
    min_quantity INT DEFAULT 0,
    max_discount_amount NUMERIC(10,2),
    discount_percentage NUMERIC(5,2),
    discount_amount NUMERIC(10,2),
    bxgy_buy_qty INT DEFAULT 0,
    bxgy_get_qty INT DEFAULT 0,
    bxgy_discount_percentage NUMERIC(5,2) DEFAULT 100.00,
    eligible_categories TEXT[] DEFAULT '{}',
    eligible_products TEXT[] DEFAULT '{}',
    excluded_products TEXT[] DEFAULT '{}',
    eligible_payment_methods TEXT[] DEFAULT '{}',
    new_customer_only BOOLEAN DEFAULT false,
    total_usage_limit INT,
    per_customer_usage_limit INT DEFAULT 1,
    current_usage_count INT DEFAULT 0,
    starts_at TIMESTAMPTZ,
    ends_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for lightning fast promo matching
CREATE INDEX IF NOT EXISTS idx_promotions_code ON promotions(code);
CREATE INDEX IF NOT EXISTS idx_promotions_active_auto ON promotions(is_active, is_automatic);
CREATE INDEX IF NOT EXISTS idx_promotions_dates ON promotions(starts_at, ends_at);

-- 2. Create coupon_redemptions table to track abuse and enforce per-customer limits
CREATE TABLE IF NOT EXISTS coupon_redemptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    promotion_id UUID NOT NULL REFERENCES promotions(id) ON DELETE CASCADE,
    order_id VARCHAR(100),
    customer_email VARCHAR(255) NOT NULL,
    customer_phone VARCHAR(50),
    discount_amount NUMERIC(10,2) NOT NULL,
    redeemed_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_promo_email ON coupon_redemptions(promotion_id, customer_email);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_order ON coupon_redemptions(order_id);

-- 3. Seed migrated promotions into database
INSERT INTO promotions (
    name, description, code, promo_type, is_automatic, is_active, priority,
    is_stackable, min_cart_value, min_quantity, max_discount_amount,
    discount_percentage, discount_amount, eligible_payment_methods, new_customer_only,
    total_usage_limit, per_customer_usage_limit
) VALUES
(
    'DB10 Instant 10% Off',
    'Get 10% instant discount up to ₹500 across all apparel',
    'DB10',
    'percentage',
    false,
    true,
    10,
    false,
    0,
    0,
    500.00,
    10.00,
    NULL,
    '{}',
    false,
    10000,
    5
),
(
    'PREPAID10 Online Payment Discount',
    'Extra 10% instant discount when paying via UPI or Card online',
    'PREPAID10',
    'payment_method',
    false,
    true,
    20,
    false,
    0,
    0,
    300.00,
    10.00,
    NULL,
    ARRAY['razorpay'],
    false,
    5000,
    3
),
(
    'COMBO100 Flat ₹100 Off',
    'Flat ₹100 discount on cart value ₹999 or more',
    'COMBO100',
    'cart_value',
    false,
    true,
    15,
    false,
    999.00,
    0,
    100.00,
    NULL,
    100.00,
    '{}',
    false,
    2000,
    2
),
(
    'Buy 3 Get 1 Free Special',
    'Buy any 3 items and get the 4th item completely free!',
    'BUY3GET1',
    'bxgy',
    false,
    true,
    30,
    false,
    0,
    4,
    NULL,
    NULL,
    NULL,
    '{}',
    false,
    1000,
    1
),
(
    'Welcome ₹150 New Customer Bonus',
    'Flat ₹150 discount for first-time shoppers on orders above ₹899',
    'WELCOME150',
    'first_order',
    false,
    true,
    25,
    false,
    899.00,
    0,
    150.00,
    NULL,
    150.00,
    '{}',
    true,
    5000,
    1
)
ON CONFLICT (code) DO NOTHING;

-- Update bxgy settings for BUY3GET1
UPDATE promotions 
SET bxgy_buy_qty = 3, bxgy_get_qty = 1, bxgy_discount_percentage = 100.00 
WHERE code = 'BUY3GET1';
