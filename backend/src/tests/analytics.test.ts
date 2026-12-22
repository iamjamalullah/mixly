import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

// Isolate test database in temp directory before importing server/db modules
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mixly-analytics-test-'));
process.env.DATABASE_PATH = path.join(tmpDir, 'test.db');
process.env.DATABASE_URL = '';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-for-analytics-suite-32chars';

const { app } = await import('../server.js');
const { ensureDbInitialized, dbGet, dbAll, dbRun } = await import('../db/adapter.js');
const { ensureCoreDefaults } = await import('../db/seed.js');
const { classifyTrafficSource } = await import('../services/analyticsService.js');
const { signAdminToken } = await import('../middleware/auth.js');

await ensureDbInitialized(ensureCoreDefaults);

const server = app.listen(0);
const address = server.address();
const port = typeof address === 'object' && address ? address.port : 4099;
const baseUrl = `http://127.0.0.1:${port}`;
const adminToken = signAdminToken({
  sub: 1,
  email: 'admin@mixly.pk',
  name: 'Test Admin',
  role: 'admin',
});

test.after(() => {
  server.close();
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup lock
  }
});

test('Traffic source & AI referral classification rules', () => {
  assert.equal(classifyTrafficSource({ referrer: 'https://chatgpt.com/' }), 'ChatGPT');
  assert.equal(classifyTrafficSource({ referrer: 'https://gemini.google.com/app' }), 'Gemini');
  assert.equal(classifyTrafficSource({ referrer: 'https://www.perplexity.ai/search' }), 'Perplexity');
  assert.equal(classifyTrafficSource({ referrer: 'https://claude.ai/chat' }), 'Other AI Referrals');
  assert.equal(classifyTrafficSource({ utm_source: 'google', utm_medium: 'cpc', gclid: 'abc' }), 'Google Ads');
  assert.equal(classifyTrafficSource({ referrer: 'https://www.google.com.pk/' }), 'Google Organic');
  assert.equal(classifyTrafficSource({ utm_source: 'facebook', utm_medium: 'paid_social' }), 'Facebook Ads');
  assert.equal(classifyTrafficSource({ referrer: 'https://l.instagram.com/' }), 'Instagram');
  assert.equal(classifyTrafficSource({ referrer: 'https://wa.me/' }), 'WhatsApp');
  // Direct must NEVER be classified as AI
  assert.equal(classifyTrafficSource({ referrer: '', utm_source: '' }), 'Direct');
});

test('Analytics permissions: 401 without admin token, 200 with admin token', async () => {
  const unauth = await fetch(`${baseUrl}/api/admin/analytics/dashboard`);
  assert.equal(unauth.status, 401);

  const auth = await fetch(`${baseUrl}/api/admin/analytics/dashboard?range=today`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(auth.status, 200);
  const body = await auth.json();
  assert.equal(body.success, true);
});

test('Event tracking, deduplication, first-touch/last-touch attribution & E2E order lifecycle', async () => {
  const visitorId = 'vis_test_google_001';
  const sessionId1 = 'ses_test_google_001';
  const sessionId2 = 'ses_test_direct_002';

  // 1. Page view from Google Ads UTM
  const res1 = await fetch(`${baseUrl}/api/analytics/collect`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      events: [
        {
          event_id: 'evt_pv_1',
          event_name: 'page_view',
          visitor_id: visitorId,
          session_id: sessionId1,
          page_path: '/',
          utm_source: 'google',
          utm_medium: 'cpc',
          utm_campaign: 'luxury_wallets_pk',
          gclid: 'test_gclid_123',
          device_type: 'mobile',
          browser: 'Chrome',
        },
        // 2. Product view
        {
          event_id: 'evt_vi_1',
          event_name: 'view_item',
          visitor_id: visitorId,
          session_id: sessionId1,
          page_path: '/products/pure-leather-wallet',
          product_id: 1,
          product_name: 'Pure Leather Wallet',
          category: 'Wallets',
          value: 3500,
          device_type: 'mobile',
        },
        // 3. Add to cart
        {
          event_id: 'evt_atc_1',
          event_name: 'add_to_cart',
          visitor_id: visitorId,
          session_id: sessionId1,
          page_path: '/products/pure-leather-wallet',
          product_id: 1,
          product_name: 'Pure Leather Wallet',
          quantity: 1,
          value: 3500,
        },
        // 4. Begin checkout
        {
          event_id: 'evt_chk_1',
          event_name: 'begin_checkout',
          visitor_id: visitorId,
          session_id: sessionId1,
          page_path: '/checkout',
          value: 3500,
          quantity: 1,
        },
      ],
    }),
  });
  assert.equal(res1.status, 202);
  const body1 = await res1.json();
  assert.equal(body1.processed, 4);

  // 5. Event deduplication check
  const dupRes = await fetch(`${baseUrl}/api/analytics/collect`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      event_id: 'evt_pv_1',
      event_name: 'page_view',
      visitor_id: visitorId,
      session_id: sessionId1,
      page_path: '/',
    }),
  });
  const dupBody = await dupRes.json();
  assert.equal(dupBody.results[0].deduplicated, true);

  // 6. Later Direct visit must NOT overwrite first_source
  await fetch(`${baseUrl}/api/analytics/collect`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      event_id: 'evt_pv_2',
      event_name: 'page_view',
      visitor_id: visitorId,
      session_id: sessionId2,
      page_path: '/about',
    }),
  });

  const visitorRow = await dbGet<{ first_source: string; last_non_direct_source: string }>(
    'SELECT first_source, last_non_direct_source FROM analytics_visitors WHERE visitor_id = ?',
    [visitorId]
  );
  assert.equal(visitorRow?.first_source, 'Google Ads');
  assert.equal(visitorRow?.last_non_direct_source, 'Google Ads');

  // 7. E2E Order creation (marked isTest: true so production revenue stays clean)
  await dbRun(
    "INSERT OR IGNORE INTO products (name, slug, product_code, price, is_active, is_in_stock) VALUES ('E2E Analytics Wallet', 'e2e-analytics-wallet', 'MX-E2E-1', 3500, 1, 1)"
  );
  const prod = await dbGet<{ id: number }>("SELECT id FROM products WHERE slug = 'e2e-analytics-wallet'");
  await dbRun(
    "INSERT OR IGNORE INTO product_colors (product_id, name, hex, is_active) VALUES (?, 'Obsidian', '#181615', 1)",
    [prod!.id]
  );
  const col = await dbGet<{ id: number }>('SELECT id FROM product_colors WHERE product_id = ?', [prod!.id]);
  await dbRun("INSERT OR IGNORE INTO product_sizes (name, is_active) VALUES ('Standard', 1)");
  const sz = await dbGet<{ id: number }>("SELECT id FROM product_sizes WHERE name = 'Standard'");
  await dbRun(
    "INSERT OR IGNORE INTO product_variants (product_id, color_id, size_id, sku, regular_price, stock_quantity, is_active) VALUES (?, ?, ?, 'MX-E2E-OBS', 3500, 10, 1)",
    [prod!.id, col!.id, sz!.id]
  );
  const variant = await dbGet<{ id: number }>("SELECT id FROM product_variants WHERE sku = 'MX-E2E-OBS'");
  assert.ok(variant, 'Expected test variant in isolated DB');

  const cartSess = 'cart_e2e_test_sess';
  const addCartRes = await fetch(`${baseUrl}/api/cart/items`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId: cartSess, variantId: variant.id, quantity: 1 }),
  });
  assert.equal(addCartRes.status, 201);

  const orderRes = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      idempotencyKey: 'idem_e2e_analytics_001',
      sessionId: cartSess,
      customerName: 'E2E Test Customer',
      customerPhone: '03001234567',
      city: 'Karachi',
      shippingAddress: 'Suite 10, Clifton Block 5',
      paymentMethod: 'COD',
      visitorId,
      analyticsSessionId: sessionId1,
      isTest: true,
    }),
  });
  assert.equal(orderRes.status, 201);
  const orderJson = await orderRes.json();
  const orderId = orderJson.data.id;
  assert.equal(orderJson.data.acquisition_source, 'Paid Ads');

  const orderAttr = await dbGet<{
    first_touch_source: string;
    last_non_direct_source: string;
    utm_campaign: string;
    is_test: number;
  }>('SELECT * FROM analytics_order_attributions WHERE order_id = ?', [orderId]);
  assert.equal(orderAttr?.first_touch_source, 'Google Ads');
  assert.equal(orderAttr?.last_non_direct_source, 'Google Ads');
  assert.equal(orderAttr?.utm_campaign, 'luxury_wallets_pk');
  assert.equal(orderAttr?.is_test, 1);

  // Verify test order does NOT pollute production revenue report
  const dashRes = await fetch(`${baseUrl}/api/admin/analytics/dashboard?range=today`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const dashJson = await dashRes.json();
  assert.equal(dashJson.overview.ordersPlaced, 0);
  assert.equal(dashJson.overview.grossRevenue, 0);
  assert.ok(dashJson.overview.pageViews >= 2);
  assert.ok(dashJson.overview.productViews >= 1);
  assert.ok(dashJson.overview.addToCart >= 1);

  // 8. Cancel & Refund order status sync
  const cancelRes = await fetch(`${baseUrl}/api/admin/orders/${orderId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ status: 'cancelled' }),
  });
  assert.equal(cancelRes.status, 200);

  const refundRes = await fetch(`${baseUrl}/api/admin/orders/${orderId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ status: 'returned' }),
  });
  assert.equal(refundRes.status, 200);

  const lifecycleEvents = await dbAll<{ event_name: string }>(
    "SELECT event_name FROM analytics_events WHERE event_id IN (?, ?, ?)",
    [`order_${orderId}_purchase`, `order_${orderId}_cancelled`, `order_${orderId}_refund`]
  );
  const names = new Set(lifecycleEvents.map((e) => e.event_name));
  assert.ok(names.has('purchase'));
  assert.ok(names.has('order_cancelled'));
  assert.ok(names.has('refund'));

  // 9. Date range & CSV export
  const customRes = await fetch(
    `${baseUrl}/api/admin/analytics/dashboard?range=custom&from=2026-01-01&to=2026-12-31`,
    { headers: { Authorization: `Bearer ${adminToken}` } }
  );
  assert.equal(customRes.status, 200);

  const csvRes = await fetch(`${baseUrl}/api/admin/analytics/export?range=30d`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(csvRes.status, 200);
  const csvText = await csvRes.text();
  assert.ok(csvText.includes('Order Number,Ordered At,First-Touch Source'));
});
