const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// 1. Load env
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

async function runTests() {
  console.log('================================================================');
  console.log('🚀 PHASE 4 CART & CHECKOUT RELIABILITY VERIFICATION');
  console.log('================================================================\n');

  try {
    // Fetch a published product for testing
    const catRes = await fetch(`${API_BASE}/catalog/products?limit=5`);
    const catData = await catRes.json();
    const testProduct = catData.data?.[0];
    assert(Boolean(testProduct), `Catalog product available for testing: ${testProduct?.title}`);

    // -------------------------------------------------------------
    // TEST 1: Server-Side Cart Validation (POST /cart/validate)
    // -------------------------------------------------------------
    console.log('\nTEST 1: Server-Side Cart Validation');
    const valRes = await fetch(`${API_BASE}/cart/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [
          {
            productId: testProduct.id,
            title: testProduct.title,
            price: 5, // Client attempts sending fake price of ₹5
            quantity: 1,
            size: 'M',
          },
        ],
        pincode: '600001',
      }),
    });
    assert(valRes.status === 201, 'POST /cart/validate responded with 201');
    const valData = await valRes.json();
    assert(valData.isValid === true, 'Cart with in-stock item is valid');
    assert(valData.warnings.length > 0, 'Server flagged client price tampering with a warning');
    assert(valData.pricing.subtotal === Number(testProduct.price), `Server charged authoritative catalog price ₹${testProduct.price} instead of fake ₹5`);

    // Test excessive quantity out of stock detection
    const oosRes = await fetch(`${API_BASE}/cart/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [
          {
            productId: testProduct.id,
            title: testProduct.title,
            price: testProduct.price,
            quantity: 99999, // Exceeds available stock
            size: 'M',
          },
        ],
        pincode: '600001',
      }),
    });
    const oosData = await oosRes.json();
    assert(oosData.isValid === false, 'Excessive quantity correctly marked cart as invalid');
    assert(oosData.errors.length > 0, `Server returned clear stock error: "${oosData.errors[0]}"`);

    // -------------------------------------------------------------
    // TEST 2: Persistent Cart Sessions & Merging
    // -------------------------------------------------------------
    console.log('\nTEST 2: Persistent Cart Sessions & Merging');
    const sessionId = `test_sess_${Date.now()}`;
    const cartItems = [
      {
        productId: testProduct.id,
        title: testProduct.title,
        price: testProduct.price,
        quantity: 2,
        size: 'L',
      },
    ];

    // Save guest cart session
    const saveSessRes = await fetch(`${API_BASE}/cart/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        items: cartItems,
        couponCode: 'WELCOME10',
      }),
    });
    assert(saveSessRes.status === 201, 'POST /cart/session saved session');

    // Retrieve saved cart session
    const getSessRes = await fetch(`${API_BASE}/cart/session/${sessionId}`);
    assert(getSessRes.status === 200, 'GET /cart/session/:id retrieved session');
    const retrievedSess = await getSessRes.json();
    assert(retrievedSess?.items?.length === 1, 'Retrieved 1 item in cart session');
    assert(retrievedSess?.couponCode === 'WELCOME10', 'Retrieved coupon code in cart session');

    // -------------------------------------------------------------
    // TEST 3: Idempotency Key Protection
    // -------------------------------------------------------------
    console.log('\nTEST 3: Order Creation Idempotency Key');
    const testIdempotencyKey = `idem_test_${Date.now()}`;
    const orderPayload = {
      items: [
        {
          productId: testProduct.id,
          title: testProduct.title,
          price: testProduct.price,
          quantity: 1,
          size: 'M',
        },
      ],
      shippingAddress: {
        fullName: 'Rajesh Kumar',
        email: 'rajesh.kumar@example.com',
        phone: '9876543210',
        street: '12 Anna Salai, Mount Road',
        address: '12 Anna Salai, Mount Road',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pincode: '600002',
      },
      paymentMethod: 'cod',
      idempotencyKey: testIdempotencyKey,
    };

    // First attempt: creates the order
    const firstOrderRes = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderPayload),
    });
    assert(firstOrderRes.status === 201, 'Initial order creation returned HTTP 201');
    const firstOrderData = await firstOrderRes.json();
    const createdOrderNumber = firstOrderData.orderNumber;
    assert(Boolean(createdOrderNumber), `Created order ${createdOrderNumber}`);

    // Second attempt: identical idempotencyKey (network retry simulation)
    const secondOrderRes = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderPayload),
    });
    assert(secondOrderRes.status === 201, 'Duplicate request with same idempotencyKey returns HTTP 201');
    const secondOrderData = await secondOrderRes.json();
    assert(secondOrderData.orderNumber === createdOrderNumber, 'Idempotent response returned exact same orderNumber');
    assert(secondOrderData.isIdempotentReplay === true, 'Response flagged as isIdempotentReplay: true');

    // Verify DB does not contain duplicate orders
    const countRes = await pool.query(
      'SELECT COUNT(*)::int as count FROM orders WHERE idempotency_key = $1',
      [testIdempotencyKey],
    );
    assert(countRes.rows[0].count === 1, 'PostgreSQL confirmed exactly 1 order row exists for idempotency key');

    // -------------------------------------------------------------
    // TEST 4: Authoritative Order Items Relational Snapshot
    // -------------------------------------------------------------
    console.log('\nTEST 4: Authoritative order_items Snapshot');
    const itemsRes = await pool.query(
      'SELECT * FROM order_items WHERE order_number = $1',
      [createdOrderNumber],
    );
    assert(itemsRes.rows.length === 1, `order_items has 1 relational row for ${createdOrderNumber}`);
    const lineItem = itemsRes.rows[0];
    assert(lineItem.product_id === testProduct.id, `order_item product_id matched ${testProduct.id}`);
    assert(Number(lineItem.unit_price) === Number(testProduct.price), `order_item recorded authoritative price snapshot ₹${testProduct.price}`);
    assert(lineItem.size === 'M', 'order_item size recorded as M');
    assert(lineItem.quantity === 1, 'order_item quantity recorded as 1');

    // -------------------------------------------------------------
    // TEST 5: Inventory Reservation for Online Checkout
    // -------------------------------------------------------------
    console.log('\nTEST 5: Razorpay Checkout Inventory Reservation');
    const prepaidIdempotencyKey = `idem_prepaid_${Date.now()}`;
    const prepaidRes = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...orderPayload,
        paymentMethod: 'razorpay',
        idempotencyKey: prepaidIdempotencyKey,
      }),
    });
    assert(prepaidRes.status === 201, 'Prepaid Razorpay order creation returned HTTP 201');
    const prepaidData = await prepaidRes.json();
    const prepaidOrderNumber = prepaidData.orderNumber;
    assert(Boolean(prepaidData.razorpay?.orderId), `Razorpay gateway order generated: ${prepaidData.razorpay?.orderId}`);

    // Verify reservation_expires_at is set in database
    const prepOrderDb = await pool.query(
      'SELECT reservation_expires_at, payment_status, order_status FROM orders WHERE order_number = $1',
      [prepaidOrderNumber],
    );
    const dbOrderRow = prepOrderDb.rows[0];
    assert(dbOrderRow.payment_status === 'pending', 'Order payment status is pending');
    assert(dbOrderRow.order_status === 'created', 'Order status is created');
    assert(Boolean(dbOrderRow.reservation_expires_at), `Reservation expires at: ${dbOrderRow.reservation_expires_at}`);

    // -------------------------------------------------------------
    // SUMMARY
    // -------------------------------------------------------------
    console.log('\n================================================================');
    console.log(`🏁 PHASE 4 VERIFICATION COMPLETED: ${passed} PASSED, ${failed} FAILED`);
    console.log('================================================================');
    await pool.end();
    if (failed > 0) process.exit(1);
  } catch (err) {
    console.error('Test execution error:', err);
    await pool.end();
    process.exit(1);
  }
}

runTests();
