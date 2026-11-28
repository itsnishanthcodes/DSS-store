/**
 * Comprehensive Verification Script for Phase 6:
 * Shipping & Internal Fulfillment Operations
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
const ADMIN_TOKEN = 'db_admin_tok_test_session'; // matches AdminAuthGuard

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
  console.log('🚀 DSS TEXTILES - PHASE 6 VERIFICATION: SHIPPING & FULFILLMENT');
  console.log('======================================================\n');

  try {
    // 1. Database table existence check
    console.log('[TEST GROUP 1] Database Schema & Table Verification');
    const tableRes = await pool.query(
      `SELECT column_name, data_type 
       FROM information_schema.columns 
       WHERE table_name = 'shipments'
       ORDER BY ordinal_position`,
    );
    assert(tableRes.rows.length >= 10, `Table 'shipments' exists with ${tableRes.rows.length} columns`);
    const cols = tableRes.rows.map(r => r.column_name);
    assert(cols.includes('awb_number'), 'Column "awb_number" present');
    assert(cols.includes('courier'), 'Column "courier" present');
    assert(cols.includes('manifest_data'), 'Column "manifest_data" present');
    assert(cols.includes('pickup_token'), 'Column "pickup_token" present');

    // 2. Obtain a catalog product & create test order
    console.log('\n[TEST GROUP 2] Order Creation for Fulfillment Workflow');
    const catRes = await fetch(`${API_BASE}/catalog/products?limit=5`);
    const catData = await catRes.json();
    const testProduct = catData.data?.[0];
    assert(Boolean(testProduct), `Catalog product available: ${testProduct?.title}`);

    const orderPayload = {
      items: [
        {
          productId: testProduct.id,
          title: testProduct.title,
          price: Number(testProduct.price),
          quantity: 2,
          size: 'L',
          color: 'Navy',
        },
      ],
      shippingAddress: {
        fullName: 'Phase6 Fulfillment Customer',
        phone: '9840123456',
        email: 'fulfillment@example.com',
        addressLine1: 'Flat 4B, Emerald Residency, Gandhipuram',
        city: 'Coimbatore',
        state: 'Tamil Nadu',
        pincode: '641012',
      },
      paymentMethod: 'cod',
      idempotencyKey: `idem_p6_ship_${Date.now()}`,
    };

    const orderRes = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderPayload),
    });
    assert(orderRes.status === 201, 'Order created successfully (201 Created)');
    const orderData = await orderRes.json();
    const orderNumber = orderData.orderNumber;
    assert(Boolean(orderNumber), `Order assigned orderNumber: ${orderNumber}`);
    assert(orderData.orderStatus === 'confirmed', 'COD order initial status is "confirmed"');

    // 3. Fulfill Order via Admin API (POST /admin/shipments/fulfill)
    console.log('\n[TEST GROUP 3] Admin Order Fulfillment & AWB Generation');
    const fulfillPayload = {
      orderNumber,
      courier: 'Shiprocket',
      weightGrams: 650,
      length: 30,
      breadth: 25,
      height: 8,
      pickupDate: '2026-11-26',
      pickupSlot: 'Morning (10:00 AM - 01:00 PM)',
    };

    const fulfillRes = await fetch(`${API_BASE}/admin/shipments/fulfill`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ADMIN_TOKEN}`,
      },
      body: JSON.stringify(fulfillPayload),
    });
    assert(fulfillRes.status === 200 || fulfillRes.status === 201, 'POST /admin/shipments/fulfill responded successfully');
    const fulfillData = await fulfillRes.json();
    assert(fulfillData.success === true, 'Fulfillment response success is true');
    const shipment = fulfillData.shipment;
    assert(Boolean(shipment), 'Shipment object returned in response');
    assert(shipment.courier === 'Shiprocket', 'Carrier assigned as Shiprocket');
    assert(shipment.awbNumber.startsWith('SR'), `Generated Shiprocket AWB starts with 'SR': ${shipment.awbNumber}`);
    assert(Boolean(shipment.trackingUrl), `Tracking URL generated: ${shipment.trackingUrl}`);
    assert(shipment.status === 'pickup_scheduled', 'Status set to "pickup_scheduled"');
    assert(Boolean(shipment.pickupToken), `Pickup token assigned: ${shipment.pickupToken}`);
    assert(fulfillData.order.orderStatus === 'dispatched', 'Order status updated to "dispatched"');

    // 4. Verify PostgreSQL Record in shipments Table
    console.log('\n[TEST GROUP 4] Database Persistence & Foreign Key Check');
    const dbShipRes = await pool.query(
      `SELECT * FROM shipments WHERE awb_number = $1`,
      [shipment.awbNumber],
    );
    assert(dbShipRes.rows.length === 1, 'Shipment record found in PostgreSQL shipments table');
    const dbShip = dbShipRes.rows[0];
    assert(dbShip.order_number === orderNumber, 'Recorded order_number matches');
    assert(Number(dbShip.weight_grams) === 650, 'Recorded weight_grams is 650');
    assert(Number(dbShip.length_cm) === 30, 'Recorded length_cm is 30');
    assert(dbShip.manifest_data !== null, 'Manifest JSONB is populated');
    assert(dbShip.manifest_data.payment?.type?.includes('CASH'), 'COD collectable amount recorded in manifest');

    // 5. Test Admin Get All Shipments (GET /admin/shipments)
    console.log('\n[TEST GROUP 5] Admin Shipments Manifest API');
    const listRes = await fetch(`${API_BASE}/admin/shipments`, {
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
    });
    assert(listRes.status === 200, 'GET /admin/shipments returns 200 OK');
    const allShipments = await listRes.json();
    assert(Array.isArray(allShipments), 'Returned shipments is an array');
    const foundInList = allShipments.find(s => s.awb_number === shipment.awbNumber);
    assert(Boolean(foundInList), 'New shipment present in shipments manifest list');

    // 6. Test Admin Get Printable Label (GET /admin/shipments/:awb/label)
    console.log('\n[TEST GROUP 6] Admin Printable Label API');
    const labelRes = await fetch(`${API_BASE}/admin/shipments/${shipment.awbNumber}/label`, {
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
    });
    assert(labelRes.status === 200, 'GET /admin/shipments/:awb/label returns 200 OK');
    const labelData = await labelRes.json();
    assert(labelData.success === true, 'Label retrieval success is true');
    assert(labelData.awbNumber === shipment.awbNumber, 'Label model awbNumber matches');
    assert(labelData.label?.shipper?.city === 'Coimbatore', 'Shipper return warehouse location is Coimbatore');
    assert(labelData.label?.consignee?.city === 'Coimbatore', 'Consignee destination matches order address');

    // 7. Test Admin Re-schedule Warehouse Pickup (POST /admin/shipments/:awb/pickup)
    console.log('\n[TEST GROUP 7] Schedule Pickup Window API');
    const pickupRes = await fetch(`${API_BASE}/admin/shipments/${shipment.awbNumber}/pickup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ADMIN_TOKEN}`,
      },
      body: JSON.stringify({
        pickupDate: '2026-11-27',
        pickupSlot: 'Afternoon (02:00 PM - 06:00 PM)',
      }),
    });
    assert(pickupRes.status === 200 || pickupRes.status === 201, 'POST /admin/shipments/:awb/pickup returns 200 OK');
    const pickupData = await pickupRes.json();
    assert(Boolean(pickupData.pickupToken), `New pickup token generated: ${pickupData.pickupToken}`);

    // 8. Test Admin Update Shipment Status (PATCH /admin/shipments/:awb/status)
    console.log('\n[TEST GROUP 8] Shipment Status Lifecycle & Auto Order Delivery');
    const inTransitRes = await fetch(`${API_BASE}/admin/shipments/${shipment.awbNumber}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ADMIN_TOKEN}`,
      },
      body: JSON.stringify({ status: 'in_transit' }),
    });
    assert(inTransitRes.status === 200, 'Status updated to in_transit');

    // Update to delivered
    const deliveredRes = await fetch(`${API_BASE}/admin/shipments/${shipment.awbNumber}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ADMIN_TOKEN}`,
      },
      body: JSON.stringify({ status: 'delivered' }),
    });
    assert(deliveredRes.status === 200, 'Status updated to delivered');

    // Verify order was marked delivered in database
    const dbOrderRes = await pool.query(
      `SELECT order_status, delivered_at FROM orders WHERE order_number = $1`,
      [orderNumber],
    );
    assert(dbOrderRes.rows[0].order_status === 'delivered', 'Order status automatically updated to "delivered"');
    assert(dbOrderRes.rows[0].delivered_at !== null, 'Order delivered_at timestamp set');

    // 9. Customer Order Tracking Portal Integrity (Section 10 Strict Scope Protection)
    console.log('\n[TEST GROUP 9] Customer Tracking Portal Guardrail Integrity');
    const trackRes = await fetch(`${API_BASE}/orders/track-lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderNumber,
        phone: '9840123456',
      }),
    });
    assert(trackRes.status === 201 || trackRes.status === 200, 'Customer /orders/track-lookup responded 200/201');
    const trackData = await trackRes.json();
    assert(trackData.orderNumber === orderNumber, 'Tracking lookup returned correct order');
    assert(trackData.courier === 'Shiprocket', 'Tracking lookup returns courier');
    assert(trackData.awbNumber === shipment.awbNumber, 'Tracking lookup returns AWB number');
    assert(trackData.orderStatus === 'delivered', 'Tracking lookup reflects delivered status');

    // Final Summary
    console.log('\n======================================================');
    console.log(`🏁 PHASE 6 VERIFICATION COMPLETE:`);
    console.log(`   Passed: ${testsPassed}`);
    console.log(`   Failed: ${testsFailed}`);
    console.log('======================================================\n');

    await pool.end();
    if (testsFailed > 0) process.exit(1);
  } catch (err) {
    console.error('Unexpected test error in Phase 6:', err);
    await pool.end();
    process.exit(1);
  }
}

runVerification();
