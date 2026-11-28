/**
 * Verification Script for Phase 10: Role-Based Access Control (RBAC) & Audit Logs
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
  console.log('--- Starting Phase 10 Verification Suite: RBAC & Audit Logs ---');

  // 1. Super Admin Authentication & Cryptographic JWT
  console.log('\n1. Super Admin Login & Cryptographic JWT:');
  const superLoginRes = await request(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    { email: 'admin@dsstextiles.in', password: 'admin@db123' },
  );

  assert(superLoginRes.status === 201 || superLoginRes.status === 200, 'Super admin login succeeded');
  assert(!!superLoginRes.data.token, 'Received authentication token');
  const superToken = superLoginRes.data.token;
  assert(superLoginRes.data.admin?.role === 'super_admin' || superLoginRes.data.admin?.role === 'superadmin', 'User has super_admin role');

  // Check JWT format (3 parts separated by dots)
  const parts = superToken.split('.');
  assert(parts.length === 3, 'Token is a 3-part HMAC SHA-256 JWT (header.payload.signature)');
  const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
  assert(payload.email === 'admin@dsstextiles.in', `JWT payload contains email: ${payload.email}`);
  assert(payload.exp > Date.now(), 'JWT has future expiration timestamp');

  const superHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${superToken}`,
  };

  // 2. Super Admin User Management (Create Granular Role Accounts)
  console.log('\n2. RBAC User Provisioning by Super Admin (/admin/users):');
  const listUsersRes = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/admin/users',
    method: 'GET',
    headers: superHeaders,
  });
  assert(listUsersRes.status === 200, 'GET /admin/users returns HTTP 200');
  assert(Array.isArray(listUsersRes.data), `Admin users list returned as array (count: ${listUsersRes.data.length})`);

  // Create Catalog Manager user
  const uniqueId = Date.now().toString().slice(-6);
  const catalogEmail = `catalog.${uniqueId}@dsstextiles.in`;
  const catalogPassword = 'CatalogPass@123';

  const createCatalogUserRes = await request(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin/users',
      method: 'POST',
      headers: superHeaders,
    },
    {
      email: catalogEmail,
      password: catalogPassword,
      fullName: 'Catalog Merchandiser',
      role: 'catalog_manager',
    },
  );
  assert(createCatalogUserRes.status === 201 || createCatalogUserRes.status === 200, 'Created catalog_manager user');
  assert(createCatalogUserRes.data.role === 'catalog_manager', 'Assigned role is catalog_manager');

  // Create Operations Manager user
  const opsEmail = `ops.${uniqueId}@dsstextiles.in`;
  const opsPassword = 'OpsPass@123';

  const createOpsUserRes = await request(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin/users',
      method: 'POST',
      headers: superHeaders,
    },
    {
      email: opsEmail,
      password: opsPassword,
      fullName: 'Operations Specialist',
      role: 'operations_manager',
    },
  );
  assert(createOpsUserRes.status === 201 || createOpsUserRes.status === 200, 'Created operations_manager user');
  assert(createOpsUserRes.data.role === 'operations_manager', 'Assigned role is operations_manager');

  // 3. Login as Catalog Manager & Test Granular Permissions
  console.log('\n3. Granular RBAC Enforcement - Catalog Manager:');
  const catalogLoginRes = await request(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    { email: catalogEmail, password: catalogPassword },
  );
  assert(catalogLoginRes.status === 201 || catalogLoginRes.status === 200, 'Catalog manager login succeeded');
  const catalogToken = catalogLoginRes.data.token;
  const catalogHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${catalogToken}`,
  };

  // 3a. Catalog Manager CAN perform catalog actions
  const categoryCreateRes = await request(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin/categories',
      method: 'POST',
      headers: catalogHeaders,
    },
    {
      name: `Test RBAC Cat ${uniqueId}`,
      slug: `test-rbac-cat-${uniqueId}`,
      description: 'RBAC verification collection',
      parentCategories: ['MEN'],
    },
  );
  assert(categoryCreateRes.status === 201 || categoryCreateRes.status === 200, 'Catalog manager PERMITTED to create category (201/200)');

  // 3b. Catalog Manager CANNOT perform operations fulfillment (Fulfill Order)
  const forbiddenFulfillRes = await request(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin/shipments/fulfill',
      method: 'POST',
      headers: catalogHeaders,
    },
    {
      orderNumber: 'DB-999999',
      courier: 'Shiprocket',
    },
  );
  assert(forbiddenFulfillRes.status === 403, 'Catalog manager FORBIDDEN (HTTP 403) from fulfilling shipments');

  // 3c. Catalog Manager CANNOT manage other admin users
  const forbiddenUsersRes = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/admin/users',
    method: 'GET',
    headers: catalogHeaders,
  });
  assert(forbiddenUsersRes.status === 403, 'Catalog manager FORBIDDEN (HTTP 403) from accessing admin user management');

  // 4. Login as Operations Manager & Test Granular Permissions
  console.log('\n4. Granular RBAC Enforcement - Operations Manager:');
  const opsLoginRes = await request(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    { email: opsEmail, password: opsPassword },
  );
  assert(opsLoginRes.status === 201 || opsLoginRes.status === 200, 'Operations manager login succeeded');
  const opsToken = opsLoginRes.data.token;
  const opsHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${opsToken}`,
  };

  // 4a. Operations Manager CANNOT create categories (Product/Catalog action)
  const forbiddenCatRes = await request(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin/categories',
      method: 'POST',
      headers: opsHeaders,
    },
    {
      name: 'Illegal Cat',
      slug: `illegal-cat-${uniqueId}`,
    },
  );
  assert(forbiddenCatRes.status === 403, 'Operations manager FORBIDDEN (HTTP 403) from creating categories');

  // 4b. Operations Manager CANNOT create promotions (Marketing action)
  const forbiddenPromoRes = await request(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin/promotions',
      method: 'POST',
      headers: opsHeaders,
    },
    {
      name: 'Illegal Promo',
      promoType: 'percentage',
      value: 10,
    },
  );
  assert(forbiddenPromoRes.status === 403, 'Operations manager FORBIDDEN (HTTP 403) from creating promotions');

  // 5. Audit Logging Trail
  console.log('\n5. Immutable Audit Logs Trail (/admin/audit-logs):');
  const auditLogsRes = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/admin/audit-logs?limit=20',
    method: 'GET',
    headers: superHeaders,
  });

  assert(auditLogsRes.status === 200, 'GET /admin/audit-logs returns HTTP 200');
  assert(Array.isArray(auditLogsRes.data.logs), 'Audit logs returned as array');
  assert(typeof auditLogsRes.data.total === 'number', `Total audit log records: ${auditLogsRes.data.total}`);
  assert(auditLogsRes.data.logs.length > 0, 'Audit logs contains recorded action events');

  // Verify recent audit event details
  const recentEvents = auditLogsRes.data.logs.map((l) => l.action);
  const hasLoginEvent = recentEvents.includes('ADMIN_LOGIN_SUCCESS');
  const hasUserCreatedEvent = recentEvents.includes('ADMIN_USER_CREATED');
  assert(hasLoginEvent, 'Audit trail recorded ADMIN_LOGIN_SUCCESS');
  assert(hasUserCreatedEvent, 'Audit trail recorded ADMIN_USER_CREATED');

  // 6. Security: Non-Superadmin Blocked from Audit Logs
  console.log('\n6. Security: Audit Logs Access Restriction:');
  const nonSuperAuditRes = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/admin/audit-logs',
    method: 'GET',
    headers: catalogHeaders,
  });
  assert(nonSuperAuditRes.status === 403, 'Catalog manager FORBIDDEN (HTTP 403) from viewing audit logs');

  const unauthAuditRes = await request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/admin/audit-logs',
    method: 'GET',
  });
  assert(unauthAuditRes.status === 401, 'Unauthenticated user UNAUTHORIZED (HTTP 401) from viewing audit logs');

  // Clean up test category if created
  if (categoryCreateRes.data?.id) {
    await request({
      hostname: 'localhost',
      port: 5000,
      path: `/api/v1/admin/categories/${categoryCreateRes.data.id}`,
      method: 'DELETE',
      headers: superHeaders,
    });
  }

  // Summary
  console.log(`\n========================================`);
  console.log(`Phase 10 Verification Summary:`);
  console.log(`  Passed: ${passed}`);
  console.log(`  Failed: ${failed}`);
  console.log(`========================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Fatal error in Phase 10 verification:', err);
  process.exit(1);
});
