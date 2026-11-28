-- ==============================================================================
-- Migration 003: Phase 3 — Homepage CMS & Dynamic Merchandising
-- ==============================================================================

-- 1. Create homepage_sections table
CREATE TABLE IF NOT EXISTS homepage_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_key VARCHAR(50) UNIQUE NOT NULL,
  title VARCHAR(255) NOT NULL,
  subtitle TEXT,
  section_type VARCHAR(50) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  display_config JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_homepage_sections_sort_active ON homepage_sections(sort_order, is_active);

-- 2. Create homepage_banners table
CREATE TABLE IF NOT EXISTS homepage_banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id UUID REFERENCES homepage_sections(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  subtitle TEXT,
  highlight_text VARCHAR(100),
  description TEXT,
  cta_text VARCHAR(100),
  cta_url VARCHAR(255),
  desktop_image_url TEXT NOT NULL,
  mobile_image_url TEXT,
  bg_gradient VARCHAR(100) DEFAULT 'from-neutral-950 via-neutral-900 to-neutral-950',
  product_id VARCHAR(50),
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_homepage_banners_section ON homepage_banners(section_id, sort_order);

-- 3. Seed Default Sections (Mirroring current HomePage.jsx for seamless backward compatibility)
INSERT INTO homepage_sections (section_key, title, subtitle, section_type, sort_order, is_active, display_config)
VALUES
  (
    'hero_slider',
    'Hero Carousel',
    'Primary visual showcase at the top of the homepage',
    'hero_slider',
    1,
    true,
    '{"autoplay": true, "interval_ms": 5000}'::jsonb
  ),
  (
    'category_circles',
    'Explore Categories',
    'Shop for the whole family',
    'category_circles',
    2,
    true,
    '{"scroll_hint": "Swipe to explore ›"}'::jsonb
  ),
  (
    'deal_of_the_day',
    'Flash Clearance: Up to 70% Off Today',
    'DEAL OF THE DAY',
    'deal_of_the_day',
    3,
    true,
    '{"badge_text": "DEAL OF THE DAY", "sub_badge": "Extra 10% Off on Prepaid", "cta_text": "Grab Deal", "cta_url": "/collection/top-sellers", "duration_hours": 6}'::jsonb
  ),
  (
    'featured_collection',
    'Handpicked DB Signatures',
    'Spotlighted apparel curated by DSS Textiles designers.',
    'product_grid',
    4,
    true,
    '{"selection_mode": "tag", "filter_tag": "featured", "badge_text": "Featured Collection", "cta_text": "Explore Collection", "cta_url": "/collection/all", "limit": 8}'::jsonb
  ),
  (
    'best_sellers',
    'India''s Most-Loved Fits',
    'Top trending pieces tagged as Best Sellers by DSS Textiles.',
    'product_grid',
    5,
    true,
    '{"selection_mode": "tag", "filter_tag": "bestseller", "badge_text": "Ranked Best Sellers", "cta_text": "View All Bestsellers", "cta_url": "/collection/top-sellers", "limit": 8}'::jsonb
  ),
  (
    'new_arrivals',
    'New Drops & Fresh Arrivals',
    'Fresh sarees, kurtis, kurtas and kids wear, just in.',
    'product_grid',
    6,
    true,
    '{"selection_mode": "tag", "filter_tag": "newarrival", "badge_text": "Fresh Off The Loom", "cta_text": "Explore All New Drops", "cta_url": "/collection/new-collections", "limit": 8}'::jsonb
  ),
  (
    'category_showcase',
    'Explore Our Collections',
    'Silks, cottons and festive wear chosen with care in Rasipuram.',
    'category_showcase',
    7,
    true,
    '{"badge_text": "Category Showcase"}'::jsonb
  ),
  (
    'trending_drops',
    'Curated For You',
    'Trending Drops',
    'product_grid',
    8,
    true,
    '{"selection_mode": "category_tabs", "badge_text": "Trending Drops", "cta_text": "View All Products", "cta_url": "/collection/all", "limit": 12}'::jsonb
  ),
  (
    'promo_banner',
    'The Festive Edit',
    'THE FESTIVE EDIT',
    'promo_banner',
    9,
    true,
    '{"badge_text": "THE FESTIVE EDIT", "headline": "Silk sarees and kurta sets", "desc": "Kanchipuram silks, veshtis and pattu pavadai for the whole family.", "cta_text": "Shop Now", "cta_url": "/collection/all", "image_url": "/assets/banners/dss/banner-festive-4x5.webp"}'::jsonb
  ),
  (
    'retail_trust',
    'One family store for every generation',
    'DSS TEXTILES RETAIL EXCELLENCE',
    'retail_trust',
    10,
    true,
    '{"badge_text": "DSS TEXTILES RETAIL EXCELLENCE", "desc": "Sarees, silks, kurtas, kurtis and kidswear, picked by hand at DSS Dubai Sundar in Rasipuram and delivered to your door at honest prices.", "stats": [{"value": "3", "label": "Departments"}, {"value": "50k+", "label": "Happy Customers"}, {"value": "₹0", "label": "Middleman Markup"}]}'::jsonb
  ),
  (
    'reviews',
    'Real Reviews From Real Buyers',
    'Rated 4.8 / 5 based on 10,000+ verified customer experiences across India',
    'reviews',
    11,
    true,
    '{"rating": 4.8, "count_text": "10,000+ verified customer experiences across India"}'::jsonb
  ),
  (
    'faq_accordion',
    'Frequently Asked Questions',
    'Got Questions?',
    'faq_accordion',
    12,
    true,
    '{"faqs": [{"q": "Are your silk sarees genuine?", "a": "Yes. Our silk sarees come directly from trusted weavers and mills, and each one is checked in store before it is packed for you."}, {"q": "How long does delivery take with Shiprocket & Delhivery?", "a": "Orders are dispatched within 24 business hours from our fulfillment hub. Deliveries to South India typically arrive in 1-2 days; Metros (Delhi, Mumbai, Bengaluru, Kolkata) take 2-3 days, and rest of India takes 3-4 days."}, {"q": "Is Cash on Delivery (COD) available pan-India?", "a": "Yes! COD is available for almost all serviceable Indian pin codes. You can pay cash or UPI to the delivery executive upon arrival at your doorstep."}, {"q": "What is your return & exchange policy?", "a": "We offer a 7-day hassle-free doorstep exchange in case of sizing mismatches or product defects. Our courier executive will pick it up directly from your address."}]}'::jsonb
  )
ON CONFLICT (section_key) DO UPDATE SET
  title = EXCLUDED.title,
  subtitle = EXCLUDED.subtitle,
  sort_order = EXCLUDED.sort_order,
  is_active = EXCLUDED.is_active,
  display_config = EXCLUDED.display_config;

-- 4. Seed Default Banners for Hero Slider
INSERT INTO homepage_banners (section_id, title, subtitle, highlight_text, description, cta_text, cta_url, desktop_image_url, bg_gradient, sort_order, is_active)
SELECT 
  s.id,
  b.title,
  b.subtitle,
  b.highlight_text,
  b.description,
  b.cta_text,
  b.cta_url,
  b.desktop_image_url,
  b.bg_gradient,
  b.sort_order,
  true
FROM homepage_sections s
CROSS JOIN (
  VALUES
    (
      'DSS DUBAI SUNDAR, RASIPURAM',
      'SILK SAREES & FESTIVE WEAR',
      'THE FESTIVE EDIT',
      'Kanchipuram silks, veshtis, kurta sets and pattu pavadai for the whole family.',
      'EXPLORE COLLECTION',
      '/collection/all',
      '/assets/banners/dss/banner-festive-16x9.webp',
      'from-neutral-950 via-neutral-900 to-neutral-950',
      1
    ),
    (
      'EVERYDAY FAMILY WEAR',
      'COTTONS FOR EVERY DAY',
      'NEW ARRIVALS',
      'Handloom shirts, block-print kurtis and soft frocks for the little ones.',
      'SHOP NEW ARRIVALS',
      '/collection/group-newarrivals',
      '/assets/banners/dss/banner-family-16x9.webp',
      'from-neutral-950 via-neutral-900 to-neutral-950',
      2
    )
) AS b(title, subtitle, highlight_text, description, cta_text, cta_url, desktop_image_url, bg_gradient, sort_order)
WHERE s.section_key = 'hero_slider'
AND NOT EXISTS (
  SELECT 1 FROM homepage_banners hb WHERE hb.section_id = s.id
);
