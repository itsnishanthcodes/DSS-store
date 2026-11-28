-- ====================================================================
-- DSS TEXTILES - PHASE 11: BACKGROUND JOBS & OUTBOX PATTERN
-- ====================================================================

-- 1. Create Outbox Events Table
CREATE TABLE IF NOT EXISTS outbox_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_type VARCHAR(100) NOT NULL,
    payload JSONB NOT NULL,
    status VARCHAR(20) DEFAULT 'pending', -- 'pending' | 'processing' | 'completed' | 'failed'
    retry_count INT DEFAULT 0,
    max_retries INT DEFAULT 3,
    last_error TEXT,
    scheduled_for TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    processed_at TIMESTAMPTZ
);

-- Indexes for high-performance outbox polling
CREATE INDEX IF NOT EXISTS idx_outbox_status_scheduled ON outbox_events(status, scheduled_for);
CREATE INDEX IF NOT EXISTS idx_outbox_created_at ON outbox_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_outbox_event_type ON outbox_events(event_type);
