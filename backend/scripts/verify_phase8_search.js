/**
 * Comprehensive Verification Script for Phase 8:
 * High-Performance Server Search & Discovery
 */

const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

// Load environment variables
const envPaths = [
  path.join(__dirname, '../.env'),
  path.join(__dirname, '../../.env'),
  path.join(process.cwd(), '.env'),
  path.join(process.cwd(), 'backend/.env'),
];

for (const envPath of envPaths) {
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf8');
    content.split(/\r?\n/).forEach((line) => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const key = trimmed.substring(0, idx).trim();
        const val = trimmed.substring(idx + 1).trim().replace(/^["']|["']$/g, '');
        if (!process.env[key]) process.env[key] = val;
      }
    });
    break;
  }
}

function parsePostgresUrl(connStr) {
  const regex = /^(?:postgres|postgresql):\/\/([^:]+):(.*)@([^:/]+)(?::(\d+))?\/([^?]+)(?:\?.*)?$/;
  const match = connStr.match(regex);
  if (match) {
    const [, user, password, host, port, database] = match;
    return {
      user,
      password,
      host,
      port: port ? parseInt(port, 10) : 5432,
      database,
    };
  }
  const parsed = new URL(connStr);
  return {
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    host: parsed.hostname,
    port: parsed.port ? parseInt(parsed.port, 10) : 5432,
    database: parsed.pathname.replace(/^\//, ''),
  };
}

const dbConfig = parsePostgresUrl(process.env.DATABASE_DIRECT_URL || process.env.DATABASE_URL);
const pool = new Pool({ ...dbConfig, ssl: { rejectUnauthorized: false } });

const API_BASE = 'http://localhost:5000/api/v1';

let testsPassed = 0;
let testsFailed = 0;

function assert(condition, testName) {
  if (condition) {
    console.log(`  ✅ PASS: ${testName}`);
    testsPassed++;
  } else {
    console.error(`  ❌ FAIL: ${testName}`);
    testsFailed++;
  }
}

async function runVerification() {
  console.log('\n======================================================');
  console.log('🚀 DSS TEXTILES - PHASE 8 VERIFICATION: SERVER SEARCH & DISCOVERY');
  console.log('======================================================\n');

  try {
    // 1. PostgreSQL GIN Trigram Indexes Check
    console.log('[TEST GROUP 1] Database GIN Trigram Indexes');
    const idxRes = await pool.query(
      `SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'products'`,
    );
    const indexNames = idxRes.rows.map(r => r.indexname);
    assert(indexNames.includes('idx_products_title_trgm'), 'GIN trigram index "idx_products_title_trgm" active');
    assert(indexNames.includes('idx_products_desc_trgm'), 'GIN trigram index "idx_products_desc_trgm" active');
    assert(indexNames.includes('idx_products_sku_trgm'), 'GIN trigram index "idx_products_sku_trgm" active');

    // 2. Search Autocomplete Suggestions API
    console.log('\n[TEST GROUP 2] Typeahead Autocomplete & Suggestions');
    const emptySugRes = await fetch(`${API_BASE}/catalog/search/suggestions`);
    assert(emptySugRes.status === 200, 'GET /catalog/search/suggestions returned 200 OK');
    const emptySugData = await emptySugRes.json();
    assert(emptySugData.popularTags.length > 0, 'Returns popular streetwear search tags');
    assert(emptySugData.products.length > 0, 'Returns trending products for empty query');

    // Query specific keyword
    const sugRes = await fetch(`${API_BASE}/catalog/search/suggestions?q=Sleeve`);
    assert(sugRes.status === 200, 'GET /catalog/search/suggestions?q=Sleeve returned 200 OK');
    const sugData = await sugRes.json();
    assert(sugData.suggestions.some(s => s.toLowerCase().includes('sleeve')), 'Suggestions contain "Sleeve"');
    assert(sugData.products.some(p => p.title.includes('Sleeve')), 'Product recommendations contain Full Sleeve T-Shirt');

    // 3. Full-Text Search
    console.log('\n[TEST GROUP 3] Full-Text Title & Description Search');
    const searchRes = await fetch(`${API_BASE}/catalog/search?q=Sleeve`);
    assert(searchRes.status === 200, 'GET /catalog/search?q=Sleeve returned 200 OK');
    const searchData = await searchRes.json();
    assert(searchData.totalMatches >= 1, `Found ${searchData.totalMatches} match(es) for "Sleeve"`);
    assert(searchData.data[0].title.includes('Sleeve'), 'Top result title matches search query');

    // 4. SKU & Variant Search
    console.log('\n[TEST GROUP 4] SKU Search');
    const skuRes = await fetch(`${API_BASE}/catalog/search?q=DB-TSH`);
    assert(skuRes.status === 200, 'GET /catalog/search?q=DB-TSH returned 200 OK');
    const skuData = await skuRes.json();
    assert(skuData.totalMatches >= 1, 'Found product matching SKU prefix "DB-TSH"');

    // 5. Typo-Tolerance & Substring Matching
    console.log('\n[TEST GROUP 5] Typo Tolerance & Fuzzy Search');
    const typoRes = await fetch(`${API_BASE}/catalog/search?q=sleev`);
    assert(typoRes.status === 200, 'GET /catalog/search?q=sleev returned 200 OK');
    const typoData = await typoRes.json();
    assert(typoData.totalMatches >= 1, 'Typo query "sleev" successfully matched "Full Sleeve T-Shirt"');

    // 6. Faceted Filters & Metadata
    console.log('\n[TEST GROUP 6] Faceted Filters & Ranges');
    const facetRes = await fetch(`${API_BASE}/catalog/search?q=T-Shirt&minPrice=100&maxPrice=1000`);
    assert(facetRes.status === 200, 'Faceted search returned 200 OK');
    const facetData = await facetRes.json();
    assert(Boolean(facetData.facets), 'Facets object present in response');
    assert(Array.isArray(facetData.facets.sizes), 'Sizes facet array returned');
    assert(facetData.facets.priceRange.min > 0, `Price range min facet calculated: ₹${facetData.facets.priceRange.min}`);

    // 7. Zero-Result Fallback Handling
    console.log('\n[TEST GROUP 7] Zero-Result Intelligent Fallback');
    const zeroRes = await fetch(`${API_BASE}/catalog/search?q=astronaut_helmet_nonexistent_xyz`);
    assert(zeroRes.status === 200, 'Zero-result query returns 200 OK');
    const zeroData = await zeroRes.json();
    assert(zeroData.totalMatches === 0, 'Exact match count is 0');
    assert(zeroData.fallbackSuggestions === true, 'Flagged fallbackSuggestions as true');
    assert(zeroData.data.length > 0, 'Returns trending fallback catalog products to prevent dead-end');

    // Final Summary
    console.log('\n======================================================');
    console.log(`🏁 PHASE 8 VERIFICATION COMPLETE:`);
    console.log(`   Passed: ${testsPassed}`);
    console.log(`   Failed: ${testsFailed}`);
    console.log('======================================================\n');

    await pool.end();
    if (testsFailed > 0) process.exit(1);
  } catch (err) {
    console.error('Unexpected test error in Phase 8:', err);
    await pool.end();
    process.exit(1);
  }
}

runVerification();
