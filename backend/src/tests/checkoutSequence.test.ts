import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mixly-checkout-seq-test-'));
process.env.DATABASE_PATH = path.join(tmpDir, 'seq_test.db');
process.env.DATABASE_URL = '';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-for-checkout-seq-suite-32chars';

const { app } = await import('../server.js');
const { ensureDbInitialized, dbGet, dbRun } = await import('../db/adapter.js');
const { ensureCoreDefaults } = await import('../db/seed.js');

await ensureDbInitialized(ensureCoreDefaults);

// Seed a test product with ample stock for concurrent checkout tests
await dbRun(
  "INSERT OR IGNORE INTO products (name, slug, product_code, price, is_active, is_in_stock) VALUES ('Concurrent Test Wallet', 'concurrent-test-wallet', 'MX-CONC-1', 2500, 1, 1)"
);
const prod = await dbGet<{ id: number }>("SELECT id FROM products WHERE slug = 'concurrent-test-wallet'");
await dbRun(
  "INSERT OR IGNORE INTO product_colors (product_id, name, hex, is_active) VALUES (?, 'Obsidian', '#181615', 1)",
  [prod!.id]
);
const col = await dbGet<{ id: number }>('SELECT id FROM product_colors WHERE product_id = ?', [prod!.id]);
await dbRun("INSERT OR IGNORE INTO product_sizes (name, is_active) VALUES ('Standard', 1)");
const sz = await dbGet<{ id: number }>("SELECT id FROM product_sizes WHERE name = 'Standard'");
await dbRun(
  "INSERT OR IGNORE INTO product_variants (product_id, color_id, size_id, sku, regular_price, stock_quantity, is_active) VALUES (?, ?, ?, 'MX-CONC-OBS', 2500, 50, 1)",
  [prod!.id, col!.id, sz!.id]
);
const variant = await dbGet<{ id: number }>("SELECT id FROM product_variants WHERE sku = 'MX-CONC-OBS'");

const server = app.listen(0);
const port = (server.address() as { port: number }).port;
const baseUrl = `http://127.0.0.1:${port}`;

test.after(() => {
  server.close();
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    // ignore
  }
});

async function seedCartAndPlaceOrder(idx: number, idemOverride?: string) {
  const cartSess = `cart_seq_${idx}_${Date.now()}`;
  const addRes = await fetch(`${baseUrl}/api/cart/items`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId: cartSess, variantId: variant!.id, quantity: 1 }),
  });
  assert.equal(addRes.status, 201);

  return fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      idempotencyKey: idemOverride || `idem_seq_${idx}_${Date.now()}_${Math.random()}`,
      sessionId: cartSess,
      customerName: `Customer ${idx}`,
      customerPhone: '03001234567',
      city: 'Karachi',
      shippingAddress: 'House 1, DHA Phase 6',
      paymentMethod: 'COD',
      isTest: true,
    }),
  });
}

test('Normal COD checkout, consecutive orders, idempotency, rollback & 10 concurrent checkouts', async () => {
  const year = new Date().getFullYear();

  // 1. Set existing sequence row to 10 to simulate existing production sequence continuation
  await dbRun(
    'INSERT INTO order_sequences (year, last_seq) VALUES (?, 10) ON CONFLICT (year) DO UPDATE SET last_seq = 10',
    [year]
  );

  // 2. Normal COD checkout (should be 11)
  const r1 = await seedCartAndPlaceOrder(1, 'idem_fixed_dup_check');
  assert.equal(r1.status, 201);
  const j1 = await r1.json();
  assert.equal(j1.data.order_number, `SS-${year}-000011`);

  // 3. Duplicate submission protection (same idempotencyKey must return same order_number, not increment)
  const rDup = await seedCartAndPlaceOrder(1, 'idem_fixed_dup_check');
  assert.equal(rDup.status, 200);
  const jDup = await rDup.json();
  assert.equal(jDup.data.order_number, `SS-${year}-000011`);

  // 4. Consecutive order (should be 12)
  const r2 = await seedCartAndPlaceOrder(2);
  assert.equal(r2.status, 201);
  const j2 = await r2.json();
  assert.equal(j2.data.order_number, `SS-${year}-000012`);

  // 5. Failed order rollback (empty cart -> 400, sequence must stay 12)
  const failRes = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      idempotencyKey: 'idem_empty_cart_fail',
      sessionId: 'non_existent_empty_cart',
      customerName: 'Fail Customer',
      customerPhone: '03001234567',
      city: 'Karachi',
      shippingAddress: 'House 2, DHA',
      paymentMethod: 'COD',
      isTest: true,
    }),
  });
  assert.equal(failRes.status, 400);
  const seqAfterFail = await dbGet<{ last_seq: number }>(
    'SELECT last_seq FROM order_sequences WHERE year = ?',
    [year]
  );
  assert.equal(seqAfterFail?.last_seq, 12);

  // 6. 10 simultaneous order creation requests
  const concurrentResults = await Promise.all(
    Array.from({ length: 10 }, (_, i) => seedCartAndPlaceOrder(100 + i))
  );
  const orderNumbers = new Set<string>();
  for (const res of concurrentResults) {
    assert.equal(res.status, 201);
    const body = await res.json();
    orderNumbers.add(body.data.order_number);
  }
  assert.equal(orderNumbers.size, 10, 'All 10 concurrent orders must have unique order numbers');
  const seqAfter10 = await dbGet<{ last_seq: number }>(
    'SELECT last_seq FROM order_sequences WHERE year = ?',
    [year]
  );
  assert.equal(seqAfter10?.last_seq, 22);
});
