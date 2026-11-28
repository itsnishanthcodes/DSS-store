/**
 * Verification Script for Phase 9: Upgraded Admin Dashboard & Financial Analytics
 */
const http = require('http');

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
  console.log('--- Starting Phase 9 Verification Suite: Admin Dashboard & Financial Analytics ---');

  // 1. Authenticate Admin
  console.log('\n1. Admin Authentication:');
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

  assert(loginRes.status === 201 || loginRes.status === 200, 'Admin login succeeded');
  assert(!!loginRes.data.token, 'Received admin authentication token');
  const token = loginRes.data.token;
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  // 2. Comprehensive Financial & Operational Analytics
  console.log('\n2. Financial & Operational Analytics (/admin/analytics):');
  const analyticsRes = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/admin/analytics',
    method: 'GET',
    headers: authHeaders,
  });

  assert(analyticsRes.status === 200, 'GET /admin/analytics returns HTTP 200');
  const overview = analyticsRes.data.overview;
  assert(overview !== undefined, 'Analytics response contains overview object');
  assert(typeof overview.netRevenue === 'number', `netRevenue is number: ₹${overview.netRevenue}`);
  assert(typeof overview.grossRevenue === 'number', `grossRevenue is number: ₹${overview.grossRevenue}`);
  assert(typeof overview.refundedRevenue === 'number', `refundedRevenue is number: ₹${overview.refundedRevenue}`);
  assert(typeof overview.cancelledRevenue === 'number', `cancelledRevenue is number: ₹${overview.cancelledRevenue}`);
  assert(typeof overview.totalRevenue === 'number', 'Backward-compatible totalRevenue exists');
  assert(typeof overview.averageOrderValue === 'number', `averageOrderValue is number: ₹${overview.averageOrderValue}`);
  assert(typeof overview.totalCustomers === 'number', `totalCustomers is number: ${overview.totalCustomers}`);
  assert(typeof overview.totalReturns === 'number', `totalReturns is number: ${overview.totalReturns}`);
  assert(typeof overview.pendingReturns === 'number', `pendingReturns is number: ${overview.pendingReturns}`);
  assert(typeof overview.totalReviews === 'number', `totalReviews is number: ${overview.totalReviews}`);
  assert(typeof overview.pendingReviews === 'number', `pendingReviews is number: ${overview.pendingReviews}`);
  assert(typeof overview.averageRating === 'number', `averageRating is number: ${overview.averageRating}`);

  // Inventory Health
  const invHealth = overview.inventoryHealth;
  assert(invHealth !== undefined, 'overview contains inventoryHealth');
  assert(typeof invHealth.totalProducts === 'number', `inventoryHealth.totalProducts: ${invHealth.totalProducts}`);
  assert(typeof invHealth.lowStockCount === 'number', `inventoryHealth.lowStockCount: ${invHealth.lowStockCount}`);
  assert(typeof invHealth.outOfStockCount === 'number', `inventoryHealth.outOfStockCount: ${invHealth.outOfStockCount}`);

  // Status and Payment Breakdown
  assert(analyticsRes.data.ordersByStatus !== undefined, 'ordersByStatus breakdown present');
  assert(analyticsRes.data.paymentBreakdown !== undefined, 'paymentBreakdown present');
  assert(analyticsRes.data.courierBreakdown !== undefined, 'courierBreakdown present');
  assert(Array.isArray(analyticsRes.data.topProducts), 'topProducts is an array');
  assert(Array.isArray(analyticsRes.data.recentOrders), 'recentOrders is an array');

  // Mathematical consistency
  const mathCorrect = overview.netRevenue === Math.max(0, overview.grossRevenue - overview.refundedRevenue);
  assert(mathCorrect, `Net revenue formula holds: ${overview.netRevenue} = Math.max(0, ${overview.grossRevenue} - ${overview.refundedRevenue})`);

  // 3. Customer Roster Management
  console.log('\n3. Customer Accounts Endpoint (/admin/customers):');
  const custRes = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/admin/customers',
    method: 'GET',
    headers: authHeaders,
  });
  assert(custRes.status === 200, 'GET /admin/customers returns HTTP 200');
  assert(Array.isArray(custRes.data), `Customers data is an array (length: ${custRes.data.length})`);

  // 4. Returns & Reverse Logistics Management
  console.log('\n4. Returns & Reverse Logistics Endpoint (/admin/returns):');
  const retRes = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/admin/returns',
    method: 'GET',
    headers: authHeaders,
  });
  assert(retRes.status === 200, 'GET /admin/returns returns HTTP 200');
  assert(Array.isArray(retRes.data), `Returns data is an array (length: ${retRes.data.length})`);

  // If there is an existing return ticket, test status update
  if (retRes.data.length > 0) {
    const targetReturn = retRes.data[0];
    console.log(`\n4b. Testing Return Status Update on Ticket ${targetReturn.id}:`);
    const updateRetRes = await request(
      {
        hostname: 'localhost',
        port: 5000,
        path: `/api/v1/admin/returns/${targetReturn.id}/status`,
        method: 'PATCH',
        headers: authHeaders,
      },
      { status: targetReturn.status, notes: 'Verification audit note' },
    );
    assert(updateRetRes.status === 200, 'PATCH /admin/returns/:id/status returns HTTP 200');
  }

  // 5. Product Reviews Moderation
  console.log('\n5. Product Reviews Endpoint (/admin/reviews):');
  const revRes = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/admin/reviews',
    method: 'GET',
    headers: authHeaders,
  });
  assert(revRes.status === 200, 'GET /admin/reviews returns HTTP 200');
  assert(Array.isArray(revRes.data), `Reviews data is an array (length: ${revRes.data.length})`);

  if (revRes.data.length > 0) {
    const targetRev = revRes.data[0];
    console.log(`\n5b. Testing Review Status Update on Review ${targetRev.id}:`);
    const updateRevRes = await request(
      {
        hostname: 'localhost',
        port: 5000,
        path: `/api/v1/admin/reviews/${targetRev.id}/status`,
        method: 'PATCH',
        headers: authHeaders,
      },
      { status: targetRev.status },
    );
    assert(updateRevRes.status === 200, 'PATCH /admin/reviews/:id/status returns HTTP 200');
  }

  // 6. Security Check: Unauthenticated Access Blocked
  console.log('\n6. Security: Unauthenticated Access Protection:');
  const unauthRes = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/admin/analytics',
    method: 'GET',
  });
  assert(unauthRes.status === 401, 'Unauthenticated request to /admin/analytics returns HTTP 401 Unauthorized');

  const unauthCustRes = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/admin/customers',
    method: 'GET',
  });
  assert(unauthCustRes.status === 401, 'Unauthenticated request to /admin/customers returns HTTP 401 Unauthorized');

  // Summary
  console.log(`\n========================================`);
  console.log(`Phase 9 Verification Summary:`);
  console.log(`  Passed: ${passed}`);
  console.log(`  Failed: ${failed}`);
  console.log(`========================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Fatal error in Phase 9 verification:', err);
  process.exit(1);
});
