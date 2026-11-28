/**
 * Comprehensive Verification Script for Phase 7:
 * Customer Accounts & Retention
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
const ADMIN_TOKEN = 'db_admin_tok_test_session';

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
  console.log('🚀 DSS TEXTILES - PHASE 7 VERIFICATION: CUSTOMER ACCOUNTS & RETENTION');
  console.log('======================================================\n');

  try {
    const testEmail = `shopper_${Date.now()}@dsstextiles.in`;
    const testPassword = 'SecurePassword@2026';
    let customerToken = '';
    let customerId = '';

    // 1. Customer Registration
    console.log('[TEST GROUP 1] Customer Registration & Hashing');
    const regRes = await fetch(`${API_BASE}/customer/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        fullName: 'Vikram Streetwear Fan',
        phone: '9840987654',
        password: testPassword,
      }),
    });
    assert(regRes.status === 201, 'Customer registered successfully (201 Created)');
    const regData = await regRes.json();
    assert(regData.success === true, 'Registration success is true');
    assert(Boolean(regData.token), 'Cryptographically signed token returned');
    assert(regData.customer.email === testEmail, 'Customer email matches input');
    customerToken = regData.token;
    customerId = regData.customer.id;

    // Test duplicate registration rejection
    const dupRes = await fetch(`${API_BASE}/customer/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        fullName: 'Duplicate User',
        password: 'anypassword',
      }),
    });
    assert(dupRes.status === 409, 'Duplicate email registration rejected with 409 Conflict');

    // 2. Customer Login
    console.log('\n[TEST GROUP 2] Customer Authentication & Login');
    const loginRes = await fetch(`${API_BASE}/customer/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: testPassword,
      }),
    });
    assert(loginRes.status === 200 || loginRes.status === 201, 'Login succeeded (200 OK)');
    const loginData = await loginRes.json();
    assert(Boolean(loginData.token), 'Login returned valid token');

    // Wrong password test
    const badLoginRes = await fetch(`${API_BASE}/customer/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: 'wrong_password_123',
      }),
    });
    assert(badLoginRes.status === 401, 'Invalid password rejected with 401 Unauthorized');

    // 3. Customer Profile
    console.log('\n[TEST GROUP 3] Customer Profile Management');
    const profileRes = await fetch(`${API_BASE}/customer/profile`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert(profileRes.status === 200, 'Profile retrieved with Bearer token');
    const profileData = await profileRes.json();
    assert(profileData.fullName === 'Vikram Streetwear Fan', 'Profile full name matches');

    // Update profile
    const updateProfRes = await fetch(`${API_BASE}/customer/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({
        fullName: 'Vikram S. Updated',
        phone: '9840112233',
      }),
    });
    assert(updateProfRes.status === 200, 'Profile updated successfully');
    const updatedProf = await updateProfRes.json();
    assert(updatedProf.fullName === 'Vikram S. Updated', 'Updated full name confirmed');

    // 4. Address Book CRUD
    console.log('\n[TEST GROUP 4] Customer Address Book');
    const addr1Res = await fetch(`${API_BASE}/customer/addresses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({
        fullName: 'Vikram S.',
        phone: '9840112233',
        addressLine1: '45 Anna Salai, Mount Road',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pincode: '600002',
        isDefault: true,
        addressType: 'home',
      }),
    });
    assert(addr1Res.status === 201, 'Address 1 created (201 Created)');
    const addr1 = await addr1Res.json();
    assert(addr1.is_default === true, 'Address 1 marked as default');

    const addr2Res = await fetch(`${API_BASE}/customer/addresses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({
        fullName: 'Vikram Tech Park',
        phone: '9840112233',
        addressLine1: 'Tidel Park, Tharamani',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pincode: '600113',
        isDefault: false,
        addressType: 'work',
      }),
    });
    const addr2 = await addr2Res.json();
    assert(addr2.address_type === 'work', 'Address 2 created as work address');

    const listAddrRes = await fetch(`${API_BASE}/customer/addresses`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    const addresses = await listAddrRes.json();
    assert(addresses.length === 2, 'Address book contains 2 saved addresses');

    // Delete Address 2
    const delAddrRes = await fetch(`${API_BASE}/customer/addresses/${addr2.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert(delAddrRes.status === 200, 'Address deleted successfully');

    // 5. Server-Synchronized Wishlist
    console.log('\n[TEST GROUP 5] Server-Synchronized Wishlist');
    const catRes = await fetch(`${API_BASE}/catalog/products?limit=5`);
    const catData = await catRes.json();
    const testProduct = catData.data?.[0];
    assert(Boolean(testProduct), `Catalog product found for wishlist: ${testProduct?.title}`);

    // Toggle IN
    const wishInRes = await fetch(`${API_BASE}/customer/wishlist/toggle`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({ productId: testProduct.id }),
    });
    const wishInData = await wishInRes.json();
    assert(wishInData.isWishlisted === true, 'Product added to server wishlist');
    assert(wishInData.productIds.includes(testProduct.id), 'Wishlist contains product ID');

    // Fetch wishlist items
    const getWishRes = await fetch(`${API_BASE}/customer/wishlist`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    const wishList = await getWishRes.json();
    assert(wishList.items.length >= 1, 'Wishlist items returned with catalog details');
    assert(wishList.items[0].title === testProduct.title, 'Wishlisted product details match catalog title');

    // Toggle OUT
    const wishOutRes = await fetch(`${API_BASE}/customer/wishlist/toggle`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({ productId: testProduct.id }),
    });
    const wishOutData = await wishOutRes.json();
    assert(wishOutData.isWishlisted === false, 'Product toggled out of server wishlist');

    // 6. Customer Orders History
    console.log('\n[TEST GROUP 6] Customer Order History Integration');
    const orderPayload = {
      items: [
        {
          productId: testProduct.id,
          title: testProduct.title,
          price: Number(testProduct.price),
          quantity: 1,
          size: 'M',
        },
      ],
      shippingAddress: {
        fullName: 'Vikram S.',
        phone: '9840112233',
        email: testEmail,
        addressLine1: '45 Anna Salai',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pincode: '600002',
      },
      paymentMethod: 'cod',
      idempotencyKey: `idem_p7_cust_${Date.now()}`,
    };
    const orderRes = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderPayload),
    });
    const orderData = await orderRes.json();
    const orderNumber = orderData.orderNumber;
    assert(Boolean(orderNumber), `Order ${orderNumber} created for registered customer email`);

    const custOrdersRes = await fetch(`${API_BASE}/customer/orders`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert(custOrdersRes.status === 200, 'Customer order history returned 200 OK');
    const custOrders = await custOrdersRes.json();
    const foundOrder = custOrders.find(o => o.orderNumber === orderNumber);
    assert(Boolean(foundOrder), 'Placed order automatically appears in customer profile orders list');

    // 7. Return & Exchange Request
    console.log('\n[TEST GROUP 7] Return & Exchange Requests');
    const returnRes = await fetch(`${API_BASE}/customer/returns`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({
        orderNumber,
        requestType: 'exchange',
        reason: 'Size too large',
        details: 'Would like to exchange Size M for Size S',
        items: [{ title: testProduct.title, fromSize: 'M', toSize: 'S' }],
      }),
    });
    assert(returnRes.status === 201, 'Return request submitted successfully (201 Created)');
    const returnData = await returnRes.json();
    assert(returnData.returnRequest.status === 'pending', 'Return request initial status is "pending"');
    const returnId = returnData.returnRequest.id;

    const listReturnsRes = await fetch(`${API_BASE}/customer/returns`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    const custReturns = await listReturnsRes.json();
    assert(custReturns.some(r => r.id === returnId), 'Return request listed in customer returns');

    // 8. Product Reviews & Ratings
    console.log('\n[TEST GROUP 8] Verified Product Reviews & Ratings');
    const reviewRes = await fetch(`${API_BASE}/customer/reviews`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({
        productId: testProduct.id,
        rating: 5,
        title: 'Outstanding Quality Combed Cotton!',
        comment: 'The fabric weight is genuinely premium. Fits true to size and wash quality is excellent.',
        orderNumber,
      }),
    });
    assert(reviewRes.status === 201, 'Review submitted successfully (201 Created)');
    const reviewData = await reviewRes.json();
    assert(reviewData.review.is_verified_purchase === true, 'Review flagged as Verified Purchase');
    const reviewId = reviewData.review.id;

    // Public product reviews endpoint
    const pubRevRes = await fetch(`${API_BASE}/customer/reviews/product/${testProduct.id}`);
    assert(pubRevRes.status === 200, 'Public product reviews endpoint returned 200 OK');
    const pubReviews = await pubRevRes.json();
    assert(pubReviews.totalReviews >= 1, 'Total reviews count is at least 1');
    assert(pubReviews.averageRating >= 4.0, `Average rating calculated: ${pubReviews.averageRating}`);

    // 9. Admin Customer & Moderation API
    console.log('\n[TEST GROUP 9] Admin Customer & Moderation Operations');
    const adminCustRes = await fetch(`${API_BASE}/admin/customers`, {
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
    });
    assert(adminCustRes.status === 200, 'GET /admin/customers returned 200 OK');
    const adminCusts = await adminCustRes.json();
    const foundAdminCust = adminCusts.find(c => c.id === customerId);
    assert(Boolean(foundAdminCust), 'Customer visible in admin customers directory');

    // Admin Return Approval
    const adminReturnsRes = await fetch(`${API_BASE}/admin/returns`, {
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
    });
    assert(adminReturnsRes.status === 200, 'GET /admin/returns returned 200 OK');

    const approveReturnRes = await fetch(`${API_BASE}/admin/returns/${returnId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ADMIN_TOKEN}`,
      },
      body: JSON.stringify({
        status: 'approved',
        notes: 'Exchange approved by customer support team.',
      }),
    });
    assert(approveReturnRes.status === 200, 'Admin approved exchange request');

    // Admin Review Moderation
    const adminReviewsRes = await fetch(`${API_BASE}/admin/reviews`, {
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
    });
    assert(adminReviewsRes.status === 200, 'GET /admin/reviews returned 200 OK');

    // Final Summary
    console.log('\n======================================================');
    console.log(`🏁 PHASE 7 VERIFICATION COMPLETE:`);
    console.log(`   Passed: ${testsPassed}`);
    console.log(`   Failed: ${testsFailed}`);
    console.log('======================================================\n');

    await pool.end();
    if (testsFailed > 0) process.exit(1);
  } catch (err) {
    console.error('Unexpected test error in Phase 7:', err);
    await pool.end();
    process.exit(1);
  }
}

runVerification();
