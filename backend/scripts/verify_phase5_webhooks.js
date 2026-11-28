/**
 * Comprehensive Verification Script for Phase 5:
 * Authoritative Razorpay Webhooks & Payment State Machine
 */

const crypto = require('crypto');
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
const WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || 'qwertyuiop';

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

function generateSignature(payloadObj, secret) {
  const payloadStr = JSON.stringify(payloadObj);
  return crypto.createHmac('sha256', secret).update(payloadStr).digest('hex');
}

async function runVerification() {
  console.log('\n======================================================');
  console.log('🚀 DSS TEXTILES - PHASE 5 VERIFICATION: PAYMENT WEBHOOKS & STATE MACHINE');
  console.log('======================================================\n');

  try {
    // 1. Fetch catalog to obtain active product for order creation
    console.log('[TEST GROUP 1] Product & Cart Preparation');
    const catalogRes = await fetch(`${API_BASE}/catalog/products?limit=5`);
    assert(catalogRes.status === 200, 'Catalog endpoint returns 200 OK');
    const catalogData = await catalogRes.json();
    const testProduct = catalogData.data?.[0];
    assert(Boolean(testProduct), `Found active catalog product: ${testProduct?.title} (ID: ${testProduct?.id})`);

    const testItem = {
      productId: testProduct.id,
      title: testProduct.title,
      price: Number(testProduct.price),
      quantity: 1,
      size: 'M',
      color: 'Default',
    };

    // 2. Create Order 1: For Payment Captured flow
    console.log('\n[TEST GROUP 2] Create Order for Captured Webhook');
    const order1Payload = {
      items: [testItem],
      shippingAddress: {
        fullName: 'Phase5 Captured Test',
        phone: '9876543210',
        email: 'captured@example.com',
        addressLine1: '456 Webhook Ave',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560001',
      },
      paymentMethod: 'razorpay',
      idempotencyKey: `idem_p5_cap_${Date.now()}`,
    };

    const order1Res = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order1Payload),
    });
    assert(order1Res.status === 201, 'Order 1 created successfully (201 Created)');
    const order1Data = await order1Res.json();
    assert(order1Data.orderStatus === 'created', 'Order 1 initial status is "created"');
    assert(order1Data.paymentStatus === 'pending', 'Order 1 initial paymentStatus is "pending"');
    const order1Number = order1Data.orderNumber;
    const rzpOrderId1 = order1Data.razorpayOrderId;
    assert(Boolean(order1Number), `Order 1 assigned orderNumber: ${order1Number}`);

    // 3. Webhook Security - Forged Signature Rejection
    console.log('\n[TEST GROUP 3] Webhook Security & Signature Verification');
    const dummyWebhookPayload = {
      event: 'payment.captured',
      payload: { payment: { entity: { id: 'pay_test_dummy' } } },
    };
    const invalidSigRes = await fetch(`${API_BASE}/orders/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': 'invalid_forged_signature_123',
      },
      body: JSON.stringify(dummyWebhookPayload),
    });
    assert(invalidSigRes.status === 400, 'Forged webhook signature is rejected with 400 Bad Request');

    // 4. Send Valid payment.captured Webhook
    console.log('\n[TEST GROUP 4] Authoritative payment.captured State Transition');
    const capturePaymentId = `pay_p5_${Date.now()}`;
    const captureEventId = `evt_p5_cap_${Date.now()}`;
    const capturePayload = {
      id: captureEventId,
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: capturePaymentId,
            order_id: rzpOrderId1,
            amount: Math.round(order1Data.totalAmount * 100),
            currency: 'INR',
            status: 'captured',
            notes: {
              orderNumber: order1Number,
            },
          },
        },
      },
    };
    const validCaptureSig = generateSignature(capturePayload, WEBHOOK_SECRET);
    const captureRes = await fetch(`${API_BASE}/orders/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': validCaptureSig,
      },
      body: JSON.stringify(capturePayload),
    });
    assert(captureRes.status === 200 || captureRes.status === 201, 'Valid payment.captured webhook processed successfully');
    const captureData = await captureRes.json();
    assert(captureData.status === 'confirmed', 'Webhook returns status "confirmed"');

    // Verify order in lookup / getOrder
    const lookup1Res = await fetch(`${API_BASE}/orders/${order1Number}`);
    assert(lookup1Res.status === 200, 'Order 1 retrieved via GET /orders/:id');
    const lookup1 = await lookup1Res.json();
    assert(lookup1.paymentStatus === 'paid', 'Order 1 paymentStatus transitioned to "paid"');
    assert(lookup1.orderStatus === 'confirmed', 'Order 1 orderStatus transitioned to "confirmed"');

    // Verify PostgreSQL payment_transactions record
    const p1Txn = await pool.query(
      `SELECT * FROM payment_transactions WHERE event_id = $1`,
      [captureEventId],
    );
    assert(p1Txn.rows.length === 1, 'payment_transactions table recorded the capture event');
    assert(p1Txn.rows[0].status === 'captured', 'payment_transactions recorded status is "captured"');
    assert(p1Txn.rows[0].gateway_payment_id === capturePaymentId, 'payment_transactions recorded gateway_payment_id correctly');

    // 5. Test Webhook Idempotency (Duplicate Delivery)
    console.log('\n[TEST GROUP 5] Webhook Idempotency (Duplicate Delivery)');
    const duplicateCaptureRes = await fetch(`${API_BASE}/orders/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': validCaptureSig,
      },
      body: JSON.stringify(capturePayload),
    });
    assert(duplicateCaptureRes.status === 200 || duplicateCaptureRes.status === 201, 'Duplicate webhook returns HTTP 200');
    const duplicateData = await duplicateCaptureRes.json();
    assert(duplicateData.duplicate === true, 'Duplicate webhook recognized as duplicate (idempotent skip)');

    // 6. Test payment.failed State Transition & Stock Release
    console.log('\n[TEST GROUP 6] Authoritative payment.failed State Transition');
    const order2Payload = {
      items: [testItem],
      shippingAddress: {
        fullName: 'Phase5 Failed Test',
        phone: '9876543210',
        email: 'failed@example.com',
        addressLine1: '789 Failed Way',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pincode: '600001',
      },
      paymentMethod: 'razorpay',
      idempotencyKey: `idem_p5_fail_${Date.now()}`,
    };
    const order2Res = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order2Payload),
    });
    assert(order2Res.status === 201, 'Order 2 created for failed payment scenario');
    const order2Data = await order2Res.json();
    const order2Number = order2Data.orderNumber;
    const rzpOrderId2 = order2Data.razorpayOrderId;

    const failedPaymentId = `pay_fail_${Date.now()}`;
    const failedEventId = `evt_fail_${Date.now()}`;
    const failedPayload = {
      id: failedEventId,
      event: 'payment.failed',
      payload: {
        payment: {
          entity: {
            id: failedPaymentId,
            order_id: rzpOrderId2,
            amount: Math.round(order2Data.totalAmount * 100),
            currency: 'INR',
            status: 'failed',
            error_code: 'BAD_REQUEST_ERROR',
            error_description: 'Payment was declined by issuing bank',
            notes: {
              orderNumber: order2Number,
            },
          },
        },
      },
    };
    const failedSig = generateSignature(failedPayload, WEBHOOK_SECRET);
    const failedRes = await fetch(`${API_BASE}/orders/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': failedSig,
      },
      body: JSON.stringify(failedPayload),
    });
    assert(failedRes.status === 200 || failedRes.status === 201, 'payment.failed webhook accepted');
    const failedData = await failedRes.json();
    assert(failedData.status === 'failed', 'Returned status is "failed"');

    const lookup2Res = await fetch(`${API_BASE}/orders/${order2Number}`);
    const lookup2 = await lookup2Res.json();
    assert(lookup2.paymentStatus === 'failed', 'Order 2 paymentStatus transitioned to "failed"');
    assert(lookup2.orderStatus === 'cancelled', 'Order 2 orderStatus transitioned to "cancelled"');

    // Verify PostgreSQL payment_transactions record for failure
    const p2Txn = await pool.query(
      `SELECT * FROM payment_transactions WHERE event_id = $1`,
      [failedEventId],
    );
    assert(p2Txn.rows.length === 1, 'payment_transactions table recorded the failure event');
    assert(p2Txn.rows[0].status === 'failed', 'payment_transactions recorded status is "failed"');
    assert(p2Txn.rows[0].error_code === 'BAD_REQUEST_ERROR', 'payment_transactions captured error_code');

    // 7. Test refund.processed State Transition
    console.log('\n[TEST GROUP 7] Authoritative refund.processed State Transition');
    const refundEventId = `evt_ref_${Date.now()}`;
    const refundPayload = {
      id: refundEventId,
      event: 'refund.processed',
      payload: {
        payment: {
          entity: {
            id: capturePaymentId,
            order_id: rzpOrderId1,
            amount: Math.round(order1Data.totalAmount * 100),
            currency: 'INR',
            notes: { orderNumber: order1Number },
          },
        },
        refund: {
          entity: {
            id: `rfnd_${Date.now()}`,
            payment_id: capturePaymentId,
            amount: Math.round(order1Data.totalAmount * 100), // full refund
            currency: 'INR',
            status: 'processed',
            notes: { orderNumber: order1Number },
          },
        },
      },
    };
    const refundSig = generateSignature(refundPayload, WEBHOOK_SECRET);
    const refundRes = await fetch(`${API_BASE}/orders/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': refundSig,
      },
      body: JSON.stringify(refundPayload),
    });
    assert(refundRes.status === 200 || refundRes.status === 201, 'refund.processed webhook processed');
    const refundData = await refundRes.json();
    assert(refundData.status === 'refunded', 'State transitioned to "refunded"');

    const lookupRefundRes = await fetch(`${API_BASE}/orders/${order1Number}`);
    const lookupRefund = await lookupRefundRes.json();
    assert(lookupRefund.paymentStatus === 'refunded', 'Order 1 paymentStatus updated to "refunded"');

    // Verify PostgreSQL payment_transactions record for refund
    const p3Txn = await pool.query(
      `SELECT * FROM payment_transactions WHERE event_id = $1`,
      [refundEventId],
    );
    assert(p3Txn.rows.length === 1, 'payment_transactions table recorded the refund event');
    assert(p3Txn.rows[0].status === 'refunded', 'payment_transactions recorded status is "refunded"');

    // Final Summary
    console.log('\n======================================================');
    console.log(`🏁 PHASE 5 VERIFICATION COMPLETE:`);
    console.log(`   Passed: ${testsPassed}`);
    console.log(`   Failed: ${testsFailed}`);
    console.log('======================================================\n');

    await pool.end();
    if (testsFailed > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error('Unexpected test error:', err);
    await pool.end();
    process.exit(1);
  }
}

runVerification();
