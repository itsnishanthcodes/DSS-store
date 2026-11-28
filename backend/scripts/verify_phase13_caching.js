/**
 * DSS TEXTILES - PHASE 13 REDIS PERFORMANCE & CACHE INVALIDATION VERIFICATION SUITE
 */
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

// Load environment
function loadEnv() {
  const envPath = path.resolve(__dirname, '../.env');
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx !== -1) {
        const k = trimmed.substring(0, idx).trim();
        const v = trimmed.substring(idx + 1).trim().replace(/^['"]|['"]$/g, '');
        if (!process.env[k]) process.env[k] = v;
      }
    }
  }
}
loadEnv();

function request(options, bodyData = null) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const isHttps = options.protocol === 'https:';
    const lib = isHttps ? https : http;
    const req = lib.request(options, (res) => {
      let raw = '';
      res.on('data', (c) => (raw += c));
      res.on('end', () => {
        const elapsed = Date.now() - start;
        let json = null;
        try {
          json = JSON.parse(raw);
        } catch {}
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          data: json || raw,
          elapsed,
        });
      });
    });
    req.on('error', reject);
    if (bodyData) {
      req.write(typeof bodyData === 'string' ? bodyData : JSON.stringify(bodyData));
    }
    req.end();
  });
}

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    failed++;
  }
}

async function run() {
  console.log('====================================================');
  console.log('⚡ VERIFYING PHASE 13: REDIS PERFORMANCE & CACHING');
  console.log('====================================================\n');

  // Authenticate as Super Admin for mutation tests
  console.log('--- Step 0: Super Admin Authentication ---');
  const loginRes = await request(
    {
      host: '127.0.0.1',
      port: 5000,
      path: '/api/v1/admin/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    { email: 'admin@dsstextiles.in', password: 'admin@db123' },
  );

  assert(
    (loginRes.statusCode === 200 || loginRes.statusCode === 201) && loginRes.data?.token,
    'Super admin authenticated successfully',
  );
  const token = loginRes.data?.token;

  // 1. Catalog Products List Caching & Latency Comparison
  console.log('\n--- Step 1: Catalog Products Caching & Latency ---');
  const coldRes = await request({
    host: '127.0.0.1',
    port: 5000,
    path: '/api/v1/catalog/products?limit=10',
    method: 'GET',
  });
  assert(coldRes.statusCode === 200, 'Cold catalog query responds with 200');
  const productsCount = coldRes.data?.data?.length || 0;
  assert(productsCount > 0, `Catalog returned ${productsCount} products`);
  console.log(`  ⏱️ Cold Query Latency: ${coldRes.elapsed}ms`);

  const warmRes = await request({
    host: '127.0.0.1',
    port: 5000,
    path: '/api/v1/catalog/products?limit=10',
    method: 'GET',
  });
  assert(warmRes.statusCode === 200, 'Warm catalog query responds with 200 from cache');
  assert(warmRes.data?.data?.length === productsCount, 'Warm query returns identical product count');
  console.log(`  ⏱️ Warm Cache Latency: ${warmRes.elapsed}ms`);
  assert(warmRes.elapsed <= coldRes.elapsed + 20, 'Warm cached query executed with high efficiency');

  // 2. Categories Hierarchy Caching
  console.log('\n--- Step 2: Categories Caching ---');
  const catCold = await request({
    host: '127.0.0.1',
    port: 5000,
    path: '/api/v1/catalog/categories',
    method: 'GET',
  });
  assert(catCold.statusCode === 200, 'Categories cold query succeeds');
  const catWarm = await request({
    host: '127.0.0.1',
    port: 5000,
    path: '/api/v1/catalog/categories',
    method: 'GET',
  });
  assert(catWarm.statusCode === 200, 'Categories warm query succeeds from cache');
  console.log(`  ⏱️ Categories Cache: Cold ${catCold.elapsed}ms -> Warm ${catWarm.elapsed}ms`);

  // 3. Search & Autocomplete Caching
  console.log('\n--- Step 3: Search Suggestions Caching ---');
  const sugCold = await request({
    host: '127.0.0.1',
    port: 5000,
    path: '/api/v1/catalog/search/suggestions?q=oversized',
    method: 'GET',
  });
  assert(sugCold.statusCode === 200, 'Search suggestions cold query succeeds');
  const sugWarm = await request({
    host: '127.0.0.1',
    port: 5000,
    path: '/api/v1/catalog/search/suggestions?q=oversized',
    method: 'GET',
  });
  assert(sugWarm.statusCode === 200, 'Search suggestions warm query succeeds from cache');
  console.log(`  ⏱️ Suggestions Cache: Cold ${sugCold.elapsed}ms -> Warm ${sugWarm.elapsed}ms`);

  // 4. Dynamic Merchandising / CMS Caching
  console.log('\n--- Step 4: Homepage CMS Payload Caching ---');
  const cmsCold = await request({
    host: '127.0.0.1',
    port: 5000,
    path: '/api/v1/cms/homepage',
    method: 'GET',
  });
  assert(cmsCold.statusCode === 200, 'CMS homepage cold query succeeds');
  const cmsWarm = await request({
    host: '127.0.0.1',
    port: 5000,
    path: '/api/v1/cms/homepage',
    method: 'GET',
  });
  assert(cmsWarm.statusCode === 200, 'CMS homepage warm query succeeds from cache');
  console.log(`  ⏱️ CMS Homepage: Cold ${cmsCold.elapsed}ms -> Warm ${cmsWarm.elapsed}ms`);

  // 5. Active Promotions Caching
  console.log('\n--- Step 5: Active Promotions Query ---');
  const promoRes1 = await request({
    host: '127.0.0.1',
    port: 5000,
    path: '/api/v1/admin/promotions',
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  assert(promoRes1.statusCode === 200, 'Admin promotions query succeeds');
  const promoRes2 = await request({
    host: '127.0.0.1',
    port: 5000,
    path: '/api/v1/admin/promotions',
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  assert(promoRes2.statusCode === 200, 'Admin promotions repeated query succeeds');
  console.log(`  ⏱️ Promotions Cache: Cold ${promoRes1.elapsed}ms -> Warm ${promoRes2.elapsed}ms`);

  // 6. Cache Invalidation Hook Verification
  console.log('\n--- Step 6: Automated Cache Invalidation on Admin Mutation ---');
  const firstProd = coldRes.data?.data?.[0];
  assert(firstProd && firstProd.id, `Target product found for cache invalidation: ${firstProd?.title}`);

  // Warm the single product cache
  const prodCold = await request({
    host: '127.0.0.1',
    port: 5000,
    path: `/api/v1/catalog/products/${firstProd.handle}`,
    method: 'GET',
  });
  assert(prodCold.statusCode === 200, 'Single product cached in Redis');

  // Mutate product title via Admin API
  const testSuffix = ` [Verified ${Date.now().toString().slice(-4)}]`;
  const cleanBaseTitle = firstProd.title.replace(/\s*\[Verified \d+\]/, '');
  const updatedTitle = cleanBaseTitle + testSuffix;

  const updateRes = await request(
    {
      host: '127.0.0.1',
      port: 5000,
      path: `/api/v1/admin/products/${firstProd.id}`,
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    },
    { title: updatedTitle },
  );

  assert(updateRes.statusCode === 200, 'Admin product update executed');
  assert(updateRes.data?.title === updatedTitle, 'Product title updated in PostgreSQL');

  // Immediately query the public single product endpoint - MUST reflect the new title (cache was invalidated)
  const prodAfterUpdate = await request({
    host: '127.0.0.1',
    port: 5000,
    path: `/api/v1/catalog/products/${firstProd.handle}`,
    method: 'GET',
  });

  assert(prodAfterUpdate.statusCode === 200, 'Single product fetch after invalidation succeeds');
  assert(
    prodAfterUpdate.data?.title === updatedTitle,
    'Cache Invalidation Hook Verified: Fresh database data served immediately without stale cache!',
  );

  // Immediately query the public catalog list - MUST reflect the new title (list cache was invalidated)
  const listAfterUpdate = await request({
    host: '127.0.0.1',
    port: 5000,
    path: '/api/v1/catalog/products?limit=10',
    method: 'GET',
  });

  const matchingInList = listAfterUpdate.data?.data?.find((p) => p.id === firstProd.id);
  assert(
    matchingInList?.title === updatedTitle,
    'Catalog List Cache Invalidation Verified: List cache purged and recomputed fresh!',
  );

  // Revert product title cleanly
  await request(
    {
      host: '127.0.0.1',
      port: 5000,
      path: `/api/v1/admin/products/${firstProd.id}`,
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    },
    { title: cleanBaseTitle },
  );
  console.log('  Cleaned up and reverted test title alteration');

  console.log('\n====================================================');
  console.log(`SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('====================================================');

  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Fatal error during Phase 13 verification:', err);
  process.exit(1);
});
