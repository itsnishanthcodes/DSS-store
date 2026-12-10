-- ====================================================================
-- DSS TEXTILES - SITE ANALYTICS (daily visitors + add-to-cart counts)
-- ====================================================================
-- First-party, privacy-friendly tracking. No IP addresses or user agents are
-- stored: visitors are identified only by a salted HMAC of a random browser id.
-- Dates are stored in the store's time zone (ANALYTICS_TIMEZONE, default Asia/Kolkata).

-- 1. One row per visitor ever seen (used to tell new visitors from returning ones)
CREATE TABLE IF NOT EXISTS site_visitors (
  visitor_hash     VARCHAR(64) PRIMARY KEY,
  first_visit_date DATE NOT NULL,
  last_visit_date  DATE NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_site_visitors_first_visit ON site_visitors(first_visit_date);

-- 2. One row per visitor per day (unique daily visitors + page views)
CREATE TABLE IF NOT EXISTS site_visits_daily (
  visit_date   DATE NOT NULL,
  visitor_hash VARCHAR(64) NOT NULL,
  page_views   INT NOT NULL DEFAULT 1 CHECK (page_views >= 0),
  first_seen   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (visit_date, visitor_hash)
);
CREATE INDEX IF NOT EXISTS idx_site_visits_daily_date ON site_visits_daily(visit_date);

-- 3. One row per add-to-cart action
CREATE TABLE IF NOT EXISTS product_cart_events (
  id            BIGSERIAL PRIMARY KEY,
  product_id    VARCHAR(64) NOT NULL,
  product_title VARCHAR(255),
  size          VARCHAR(30),
  quantity      INT NOT NULL DEFAULT 1 CHECK (quantity > 0),
  visitor_hash  VARCHAR(64),
  event_date    DATE NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_product_cart_events_date ON product_cart_events(event_date);
CREATE INDEX IF NOT EXISTS idx_product_cart_events_product_date ON product_cart_events(product_id, event_date);

-- 4. Lock the tables down: only the backend (service role / postgres) can read or write.
ALTER TABLE site_visitors ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_visits_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_cart_events ENABLE ROW LEVEL SECURITY;

GRANT ALL ON site_visitors, site_visits_daily, product_cart_events TO service_role;
GRANT ALL ON site_visitors, site_visits_daily, product_cart_events TO postgres;
GRANT USAGE, SELECT ON SEQUENCE product_cart_events_id_seq TO service_role;

-- 5. Retention helper: SELECT purge_site_analytics();  (keeps the last 13 months by default)
CREATE OR REPLACE FUNCTION purge_site_analytics(keep_months INT DEFAULT 13)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  cutoff DATE := (CURRENT_DATE - make_interval(months => keep_months))::date;
BEGIN
  DELETE FROM site_visits_daily WHERE visit_date < cutoff;
  DELETE FROM product_cart_events WHERE event_date < cutoff;
  DELETE FROM site_visitors WHERE last_visit_date < cutoff;
END;
$$;
REVOKE ALL ON FUNCTION purge_site_analytics(INT) FROM PUBLIC;
