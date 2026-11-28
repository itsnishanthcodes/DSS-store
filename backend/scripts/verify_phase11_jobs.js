/**
 * Verification Script for Phase 11: Asynchronous Background Jobs & Outbox Pattern
 */
const http = require('http');
const path = require('path');
const fs = require('fs');
const { Pool } = require('pg');

function loadEnv() {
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

function request(options, data = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(body) });
        } catch {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });
    req.on('error', reject);
    if (data) req.write(typeof data === 'string' ? data : JSON.stringify(data));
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
  console.log('--- Starting Phase 11 Verification Suite: Background Jobs & Outbox ---');

  // 1. Authenticate Super Admin
  console.log('\n1. Super Admin Authentication:');
  const loginRes = await request(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    { email: 'admin@dsstextiles.in', password: 'admin@db123' },
  );

  assert(loginRes.status === 201 || loginRes.status === 200, 'Super admin login succeeded');
  const token = loginRes.data.token;
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  // 2. Jobs Worker Status Inspection
  console.log('\n2. Background Jobs Worker Status (/admin/jobs/status):');
  const statusRes = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/admin/jobs/status',
    method: 'GET',
    headers: authHeaders,
  });

  assert(statusRes.status === 200, 'GET /admin/jobs/status returns HTTP 200');
  assert(statusRes.data.status === 'active', 'Worker scheduler is active');
  assert(statusRes.data.cycleSeconds === 60, 'Worker scheduler cycle is configured at 60s');

  // 3. Outbox Events Polling & Retrieval
  console.log('\n3. Outbox Events Inspection (/admin/jobs/outbox):');
  const outboxRes = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/admin/jobs/outbox?limit=20',
    method: 'GET',
    headers: authHeaders,
  });

  assert(outboxRes.status === 200, 'GET /admin/jobs/outbox returns HTTP 200');
  assert(Array.isArray(outboxRes.data.events), 'Outbox events returned as array');
  assert(typeof outboxRes.data.total === 'number', `Total outbox events: ${outboxRes.data.total}`);

  // 4. Test Expired Inventory Reservation Sweep
  console.log('\n4. Expired Inventory Reservation Release Simulation:');
  const catalogRes = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/catalog/products',
    method: 'GET',
  });
  const products = catalogRes.data?.data || catalogRes.data || [];
  assert(products.length > 0, 'Catalog products available');
  const targetProduct = products[0];

  const invRes = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/admin/inventory/overview',
    method: 'GET',
    headers: authHeaders,
  });
  assert(invRes.data?.variants?.length > 0, 'Inventory variants found');
  const testVariant = invRes.data.variants[0];

  // Create test order
  const createOrderRes = await request(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/orders',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    {
      items: [
        {
          productId: targetProduct.id,
          variantId: testVariant.id,
          sku: testVariant.sku,
          title: targetProduct.title,
          size: testVariant.size || 'M',
          color: 'Black',
          price: Number(targetProduct.price || 999),
          quantity: 2,
        },
      ],
      shippingAddress: {
        fullName: 'Phase 11 Tester',
        email: 'phase11@dsstextiles.in',
        phone: '9840123456',
        city: 'Coimbatore',
        state: 'Tamil Nadu',
        pincode: '641012',
      },
      paymentMethod: 'razorpay',
    },
  );

  assert(createOrderRes.status === 201 || createOrderRes.status === 200, 'Test order created');
  const realOrderNumber = createOrderRes.data?.orderNumber;
  assert(!!realOrderNumber, `Obtained order number: ${realOrderNumber}`);

  const connStr = process.env.DATABASE_DIRECT_URL || process.env.DATABASE_URL;
  const poolConfig = parsePostgresUrl(connStr);
  const pool = new Pool({ ...poolConfig, ssl: { rejectUnauthorized: false } });

  // Backdate reservation_expires_at on this order to simulate abandoned checkout expiration
  await pool.query(
    `UPDATE orders SET
      reservation_expires_at = NOW() - INTERVAL '10 minutes',
      order_status = 'created',
      payment_status = 'pending'
     WHERE order_number = $1`,
    [realOrderNumber],
  );

  // Increment reserved_quantity on the variant to verify automatic release
  await pool.query(
    `UPDATE product_variants SET reserved_quantity = reserved_quantity + 2 WHERE id = $1`,
    [testVariant.id],
  );

  console.log(`  Backdated reservation_expires_at for order ${realOrderNumber} and reserved 2 units.`);

  // 5. Trigger Reconciliation Sweeper
  console.log('\n5. Triggering Scheduled Jobs Sweep (/admin/jobs/trigger-reconciliation):');
  const triggerRes = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/admin/jobs/trigger-reconciliation',
    method: 'POST',
    headers: authHeaders,
  });

  assert(triggerRes.status === 201 || triggerRes.status === 200, 'POST /admin/jobs/trigger-reconciliation succeeded');
  assert(triggerRes.data?.reservationSweep !== undefined, 'Response contains reservationSweep report');
  assert(triggerRes.data?.reservationSweep?.sweptOrdersCount >= 1, `Swept expired orders: ${triggerRes.data?.reservationSweep?.sweptOrdersCount}`);

  // Verify the order transitioned to cancelled
  const orderCheck = await pool.query(
    `SELECT order_status, reservation_expires_at FROM orders WHERE order_number = $1`,
    [realOrderNumber],
  );
  assert(orderCheck.rows[0]?.order_status === 'cancelled', `Order status transitioned to "cancelled": ${orderCheck.rows[0]?.order_status}`);
  assert(orderCheck.rows[0]?.reservation_expires_at === null, 'Order reservation_expires_at cleared');

  // Verify stock movement recorded in inventory_history
  const historyCheck = await pool.query(
    `SELECT action_type, change_quantity, reason FROM inventory_history
     WHERE variant_id = $1 AND action_type = 'reservation_release'
     ORDER BY created_at DESC LIMIT 1`,
    [testVariant.id],
  );
  assert(historyCheck.rows.length > 0, 'Audit record created in inventory_history for reservation_release');
  assert(Number(historyCheck.rows[0]?.change_quantity) === 2, 'Released quantity recorded as 2');

  // Verify Outbox Event created
  const outboxCheck = await pool.query(
    `SELECT event_type, status FROM outbox_events
     WHERE event_type = 'INVENTORY_RESERVATION_EXPIRED'
     ORDER BY created_at DESC LIMIT 1`,
  );
  assert(outboxCheck.rows.length > 0, 'Outbox event INVENTORY_RESERVATION_EXPIRED published');
  assert(outboxCheck.rows[0]?.status === 'completed', `Outbox event processed successfully (status: ${outboxCheck.rows[0]?.status})`);

  await pool.end();

  // 6. Security: Granular RBAC Protection on Background Jobs Endpoints
  console.log('\n6. Security: RBAC Protection on Jobs Endpoints:');
  const unauthRes = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/admin/jobs/trigger-reconciliation',
    method: 'POST',
  });
  assert(unauthRes.status === 401, 'Unauthenticated request to trigger-reconciliation returns HTTP 401 Unauthorized');

  // Summary
  console.log(`\n========================================`);
  console.log(`Phase 11 Verification Summary:`);
  console.log(`  Passed: ${passed}`);
  console.log(`  Failed: ${failed}`);
  console.log(`========================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Fatal error in Phase 11 verification:', err);
  process.exit(1);
});
