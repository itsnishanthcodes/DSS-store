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

const API_BASE = 'http://localhost:5000/api/v1';
const ADMIN_TOKEN = 'admin-session-dss_textiles_super_secret_jwt_key_2026';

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
  console.log('🚀 PHASE 3 HOMEPAGE CMS & DYNAMIC MERCHANDISING VERIFICATION');
  console.log('================================================================\n');

  try {
    // -------------------------------------------------------------
    // TEST 1: Public Storefront Homepage Payload
    // -------------------------------------------------------------
    console.log('TEST 1: Public GET /cms/homepage');
    const res1 = await fetch(`${API_BASE}/cms/homepage`);
    assert(res1.status === 200, 'GET /cms/homepage responds with HTTP 200');
    const data1 = await res1.json();
    assert(Array.isArray(data1.sections), 'Response contains array of sections');
    assert(data1.sections.length >= 10, `Returned ${data1.sections.length} active sections`);
    
    const heroSec = data1.sections.find((s) => s.section_key === 'hero_slider');
    assert(Boolean(heroSec), 'Found hero_slider section');
    assert(heroSec?.banners?.length >= 2, `Hero slider has ${heroSec?.banners?.length} active banners attached`);

    // -------------------------------------------------------------
    // TEST 2: Admin Sections Overview
    // -------------------------------------------------------------
    console.log('\nTEST 2: Admin GET /admin/cms/sections');
    const res2 = await fetch(`${API_BASE}/admin/cms/sections`, {
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
    });
    assert(res2.status === 200, 'Admin sections responds with HTTP 200');
    const adminSecs = await res2.json();
    assert(Array.isArray(adminSecs), 'Admin sections is array');
    assert(adminSecs.length >= 12, `Admin retrieved ${adminSecs.length} total sections`);

    // -------------------------------------------------------------
    // TEST 3: Toggle Section Visibility (Live Invalidation)
    // -------------------------------------------------------------
    console.log('\nTEST 3: Section Visibility Toggle & Live Invalidation');
    const targetSec = adminSecs.find((s) => s.section_key === 'reviews');
    assert(Boolean(targetSec), 'Found "reviews" section to test toggle');

    // Deactivate 'reviews'
    const res3Deact = await fetch(`${API_BASE}/admin/cms/sections/${targetSec.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ADMIN_TOKEN}`,
      },
      body: JSON.stringify({ is_active: false }),
    });
    assert(res3Deact.status === 200, 'PUT /admin/cms/sections/:id deactivated section');

    // Check public homepage - reviews section MUST be absent
    const res3PublicDeact = await fetch(`${API_BASE}/cms/homepage`);
    const data3Deact = await res3PublicDeact.json();
    const reviewsInPublic = data3Deact.sections.find((s) => s.section_key === 'reviews');
    assert(!reviewsInPublic, 'Deactivated "reviews" section is immediately absent from public storefront');

    // Reactivate 'reviews'
    const res3React = await fetch(`${API_BASE}/admin/cms/sections/${targetSec.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ADMIN_TOKEN}`,
      },
      body: JSON.stringify({ is_active: true }),
    });
    assert(res3React.status === 200, 'Reactivated "reviews" section');

    // Check public homepage again - reviews MUST be restored
    const res3PublicReact = await fetch(`${API_BASE}/cms/homepage`);
    const data3React = await res3PublicReact.json();
    const reviewsRestored = data3React.sections.find((s) => s.section_key === 'reviews');
    assert(Boolean(reviewsRestored), 'Reactivated "reviews" section is immediately restored on storefront');

    // -------------------------------------------------------------
    // TEST 4: Dynamic Reordering
    // -------------------------------------------------------------
    console.log('\nTEST 4: Section Reordering API');
    const currentOrder = adminSecs.map((s) => ({ id: s.id, sort_order: s.sort_order }));
    
    // Swap item 0 and item 1
    const swappedOrder = [
      { id: currentOrder[0].id, sort_order: 2 },
      { id: currentOrder[1].id, sort_order: 1 },
      ...currentOrder.slice(2),
    ];

    const res4Reorder = await fetch(`${API_BASE}/admin/cms/sections/reorder`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ADMIN_TOKEN}`,
      },
      body: JSON.stringify({ items: swappedOrder }),
    });
    assert(res4Reorder.status === 200, 'PATCH /admin/cms/sections/reorder accepted swap');

    const res4Public = await fetch(`${API_BASE}/cms/homepage`);
    const data4Public = await res4Public.json();
    assert(data4Public.sections[0].id === currentOrder[1].id, 'Section 1 now leads at index 0 after reordering');

    // Restore original order
    await fetch(`${API_BASE}/admin/cms/sections/reorder`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ADMIN_TOKEN}`,
      },
      body: JSON.stringify({ items: currentOrder }),
    });
    console.log('  ✅ Reverted order back to pristine state');

    // -------------------------------------------------------------
    // TEST 5: Banner CRUD
    // -------------------------------------------------------------
    console.log('\nTEST 5: Banner Creation, Attachment & Deletion');
    const heroId = heroSec.id;

    const res5Create = await fetch(`${API_BASE}/admin/cms/banners`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ADMIN_TOKEN}`,
      },
      body: JSON.stringify({
        section_id: heroId,
        title: 'AUTUMN LIMITED DROP 2026',
        subtitle: '100% FRENCH TERRY',
        highlight_text: 'TEST 50% OFF',
        description: 'Automated test slide for verification',
        cta_text: 'TEST NOW',
        cta_url: '/collection/all',
        desktop_image_url: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800',
        sort_order: 99,
        is_active: true,
      }),
    });
    assert(res5Create.status === 201, 'POST /admin/cms/banners created new banner slide');
    const createdBanner = await res5Create.json();
    assert(Boolean(createdBanner.id), `Banner created with id ${createdBanner.id}`);

    // Verify it appears in public homepage payload
    const res5Public = await fetch(`${API_BASE}/cms/homepage`);
    const data5Public = await res5Public.json();
    const publicHero = data5Public.sections.find((s) => s.id === heroId);
    const hasTestBanner = publicHero?.banners?.some((b) => b.id === createdBanner.id);
    assert(hasTestBanner, 'New banner slide appears live in public storefront payload');

    // Delete the test banner
    const res5Del = await fetch(`${API_BASE}/admin/cms/banners/${createdBanner.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
    });
    assert(res5Del.status === 200, 'DELETE /admin/cms/banners/:id deleted test banner');

    // Verify removed from public homepage
    const res5PublicAfter = await fetch(`${API_BASE}/cms/homepage`);
    const data5PublicAfter = await res5PublicAfter.json();
    const publicHeroAfter = data5PublicAfter.sections.find((s) => s.id === heroId);
    const stillHasTestBanner = publicHeroAfter?.banners?.some((b) => b.id === createdBanner.id);
    assert(!stillHasTestBanner, 'Deleted banner is cleanly purged from public storefront');

    // -------------------------------------------------------------
    // SUMMARY
    // -------------------------------------------------------------
    console.log('\n================================================================');
    console.log(`🏁 PHASE 3 VERIFICATION COMPLETED: ${passed} PASSED, ${failed} FAILED`);
    console.log('================================================================');
    if (failed > 0) process.exit(1);
  } catch (err) {
    console.error('Test execution error:', err);
    process.exit(1);
  }
}

runTests();
