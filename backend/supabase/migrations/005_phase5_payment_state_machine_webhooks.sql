-- ==============================================================================
-- Migration 005: Phase 5 — Authoritative Razorpay Webhooks & Payment State Machine
-- ==============================================================================

-- 1. Create payment_transactions table for immutable gateway event auditing & idempotency
CREATE TABLE IF NOT EXISTS payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  order_number VARCHAR(100) NOT NULL,
  gateway VARCHAR(50) NOT NULL DEFAULT 'razorpay',
  event_id VARCHAR(100) UNIQUE,
  event_type VARCHAR(100) NOT NULL,
  gateway_order_id VARCHAR(100),
  gateway_payment_id VARCHAR(100),
  gateway_signature VARCHAR(255),
  amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  currency VARCHAR(10) DEFAULT 'INR',
  status VARCHAR(50) NOT NULL,
  error_code VARCHAR(100),
  error_description TEXT,
  raw_payload JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_transactions_event_id ON payment_transactions(event_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_order_number ON payment_transactions(order_number);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_payment_id ON payment_transactions(gateway_payment_id);

-- 2. Extend orders table with gateway transaction metadata
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS payment_id VARCHAR(100),
  ADD COLUMN IF NOT EXISTS payment_transaction_id VARCHAR(100),
  ADD COLUMN IF NOT EXISTS payment_captured_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS refunded_amount NUMERIC(10, 2) DEFAULT 0;
