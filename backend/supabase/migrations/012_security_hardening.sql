-- ====================================================================
-- DSS TEXTILES - SECURITY HARDENING
-- ====================================================================

-- 1. Store the Razorpay order id on each order so payment verification and
--    webhooks can check that a payment belongs to the order it claims to pay.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS razorpay_order_id VARCHAR(100);
CREATE INDEX IF NOT EXISTS idx_orders_razorpay_order_id ON orders(razorpay_order_id);

-- 2. New customer accounts start unverified until an email verification flow exists.
ALTER TABLE customers ALTER COLUMN is_verified SET DEFAULT false;
