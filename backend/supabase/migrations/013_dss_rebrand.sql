-- 013: replace wording left over from the original storefront template with DSS Dubai Sundar wording.
-- Safe to run more than once: every statement only touches rows that still hold the old text.

-- Promo code DB10 becomes DSS10 (only when DSS10 does not exist yet).
UPDATE promotions
SET code = 'DSS10',
    name = 'DSS10 Instant 10% Off',
    description = 'Get 10% instant discount up to ₹500 on sarees, kurtas, kidswear and more',
    updated_at = NOW()
WHERE code = 'DB10'
  AND NOT EXISTS (SELECT 1 FROM promotions WHERE code = 'DSS10');

-- Products added without a vendor get the store name.
UPDATE products SET vendor = 'DSS TEXTILES' WHERE vendor IS NULL OR vendor ILIKE 'DB CLOTHING';

-- Home page section titles from the template.
UPDATE homepage_sections SET title = 'Today''s special offers', updated_at = NOW()
WHERE section_key = 'deal_of_the_day' AND title = 'Flash Clearance: Up to 70% Off Today';

UPDATE homepage_sections SET title = 'Woven to be remembered',
       subtitle = 'Signature pieces picked by the DSS Dubai Sundar family.', updated_at = NOW()
WHERE section_key = 'featured_collection' AND title = 'Handpicked DB Signatures';

UPDATE homepage_sections SET title = 'Family favourites',
       subtitle = 'The pieces our customers come back for, again and again.', updated_at = NOW()
WHERE section_key = 'best_sellers' AND title = 'India''s Most-Loved Fits';

UPDATE homepage_sections SET title = 'New arrivals',
       display_config = jsonb_set(COALESCE(display_config, '{}'::jsonb), '{cta_text}', '"Explore new arrivals"'),
       updated_at = NOW()
WHERE section_key = 'new_arrivals' AND title = 'New Drops & Fresh Arrivals';

UPDATE homepage_sections SET title = 'Trending this week', subtitle = 'Picked for you', updated_at = NOW()
WHERE section_key = 'trending_drops' AND title = 'Curated For You';

UPDATE homepage_sections SET subtitle = 'DSS DUBAI SUNDAR, RASIPURAM', updated_at = NOW()
WHERE section_key = 'retail_trust' AND subtitle = 'DSS TEXTILES RETAIL EXCELLENCE';
