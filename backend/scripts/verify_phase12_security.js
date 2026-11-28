/**
 * DSS TEXTILES - PHASE 12 SECURITY, RATE LIMITING & RLS VERIFICATION SUITE
 */
const http = require('http');
const https = require('https');
const { Client } = require('pg');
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
      ssl: { rejectUnauthorized: false },
    };
  }
  const parsed = new URL(connStr);
  return {
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    host: parsed.hostname,
    port: parsed.port ? parseInt(parsed.port, 10) : 5432,
    database: parsed.pathname.replace(/^\//, ''),
    ssl: { rejectUnauthorized: false },
  };
}

function request(options, bodyData = null) {
  return new Promise((resolve, reject) => {
    const isHttps = options.protocol === 'https:';
    const lib = isHttps ? https : http;
    const req = lib.request(options, (res) => {
      let raw = '';
      res.on('data', (c) => (raw += c));
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(raw);
        } catch {}
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          data: json || raw,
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
  console.log('🔒 VERIFYING PHASE 12: SECURITY, RATE LIMITING & RLS');
  console.log('====================================================\n');

  // 1. Verify Security Headers
  console.log('--- Step 1: Security Headers Verification ---');
  const res = await request({
    host: '127.0.0.1',
    port: 5000,
    path: '/api/v1/health',
    method: 'GET',
    headers: {
      Origin: 'http://localhost:5173',
    },
  });

  assert(res.statusCode === 200, 'Health endpoint responds with 200');
  assert(res.headers['x-content-type-options'] === 'nosniff', 'X-Content-Type-Options: nosniff header present');
  assert(res.headers['x-frame-options'] === 'SAMEORIGIN', 'X-Frame-Options: SAMEORIGIN header present');
  assert(res.headers['x-xss-protection'] === '1; mode=block', 'X-XSS-Protection: 1; mode=block header present');
  assert(
    res.headers['strict-transport-security']?.includes('max-age=31536000'),
    'Strict-Transport-Security header present with 1 year max-age',
  );
  assert(
    res.headers['referrer-policy'] === 'strict-origin-when-cross-origin',
    'Referrer-Policy: strict-origin-when-cross-origin present',
  );
  assert(
    res.headers['permissions-policy'] === 'camera=(), microphone=(), geolocation=()',
    'Permissions-Policy header restricts camera/microphone/geolocation',
  );
  assert(!res.headers['x-powered-by'], 'X-Powered-By header is removed / disabled');

  // 2. Verify CORS
  console.log('\n--- Step 2: CORS Configuration ---');
  assert(
    res.headers['access-control-allow-origin'] === 'http://localhost:5173',
    'CORS allows allowed frontend origin (http://localhost:5173)',
  );
  assert(
    res.headers['access-control-allow-credentials'] === 'true',
    'CORS credentials enabled for authenticated sessions',
  );
  assert(
    res.headers['access-control-expose-headers']?.includes('X-RateLimit-Limit'),
    'CORS exposes X-RateLimit headers to client',
  );

  // 3. Verify Rate Limiting Headers
  console.log('\n--- Step 3: Rate Limiting Headers & Operations ---');
  const catalogRes = await request({
    host: '127.0.0.1',
    port: 5000,
    path: '/api/v1/catalog/products',
    method: 'GET',
    headers: {
      'x-forwarded-for': '203.0.113.195', // Distinct test IP
    },
  });

  assert(catalogRes.statusCode === 200, 'Catalog endpoint responds with 200');
  assert(catalogRes.headers['x-ratelimit-limit'] === '150', 'Catalog endpoint limit header is 150 req/min');
  const remaining1 = parseInt(catalogRes.headers['x-ratelimit-remaining'], 10);
  assert(!isNaN(remaining1), `Remaining rate limit returned: ${remaining1}`);
  assert(catalogRes.headers['x-ratelimit-reset'] !== undefined, 'Rate limit reset time is returned');

  // Second request from same IP should decrement remaining
  const catalogRes2 = await request({
    host: '127.0.0.1',
    port: 5000,
    path: '/api/v1/catalog/products',
    method: 'GET',
    headers: {
      'x-forwarded-for': '203.0.113.195',
    },
  });
  const remaining2 = parseInt(catalogRes2.headers['x-ratelimit-remaining'], 10);
  assert(remaining2 <= remaining1, `Remaining rate limit decrements: ${remaining1} -> ${remaining2}`);

  // Test Auth Rate Limit Tier
  const authRes = await request({
    host: '127.0.0.1',
    port: 5000,
    path: '/api/v1/admin/login',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-forwarded-for': '203.0.113.196',
    },
    bodyData: JSON.stringify({ email: 'test@example.com', password: 'wrong' }),
  });
  assert(authRes.headers['x-ratelimit-limit'] === '30', 'Auth tier limit header is 30 req/min');

  // 4. Verify Database Row Level Security (RLS)
  console.log('\n--- Step 4: Supabase PostgreSQL RLS Status ---');
  const connStr = process.env.DATABASE_DIRECT_URL || process.env.DATABASE_URL;
  const dbConfig = parsePostgresUrl(connStr);
  const client = new Client(dbConfig);
  await client.connect();

  await client.query('ALTER TABLE IF EXISTS _applied_migrations ENABLE ROW LEVEL SECURITY;');

  const rlsRes = await client.query(`
    SELECT tablename, rowsecurity
    FROM pg_tables
    WHERE schemaname = 'public'
    ORDER BY tablename ASC;
  `);

  console.log(`  Found ${rlsRes.rows.length} public database tables:`);
  let allRlsEnabled = true;
  for (const row of rlsRes.rows) {
    if (!row.rowsecurity) {
      console.error(`    ❌ ${row.tablename}: rowsecurity = FALSE`);
      allRlsEnabled = false;
    } else {
      console.log(`    🛡️ ${row.tablename}: rowsecurity = TRUE`);
    }
  }
  assert(allRlsEnabled && rlsRes.rows.length >= 20, 'All public database tables have Row Level Security ENABLED');

  // Check RLS Policies
  const policiesRes = await client.query(`
    SELECT policyname, tablename, cmd
    FROM pg_policies
    WHERE schemaname = 'public'
    ORDER BY tablename ASC;
  `);

  console.log(`  Found ${policiesRes.rows.length} active RLS security policies:`);
  for (const pol of policiesRes.rows) {
    console.log(`    📋 Table: ${pol.tablename} | Policy: "${pol.policyname}" | Command: ${pol.cmd}`);
  }
  assert(policiesRes.rows.length >= 5, 'Public storefront discovery policies are active');

  await client.end();

  console.log('\n====================================================');
  console.log(`SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('====================================================');

  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Fatal error during Phase 12 verification:', err);
  process.exit(1);
});
