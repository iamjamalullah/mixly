import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mixly-seo-test-'));
process.env.DATABASE_PATH = path.join(tmpDir, 'seo_test.db');
process.env.DATABASE_URL = '';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-for-seo-suite-32chars';

const { app } = await import('../server.js');
const { ensureDbInitialized, dbGet, dbRun } = await import('../db/adapter.js');
const { ensureCoreDefaults } = await import('../db/seed.js');
const { signAdminToken } = await import('../middleware/auth.js');
const { buildProductJsonLdSchemas, resolveSafeProductCanonical } = await import(
  '../services/productSeoService.js'
);
const { renderProductHtmlHandler } = await import('../routes/seoRoutes.js');

await ensureDbInitialized(ensureCoreDefaults);

// Seed a multi-variant product with XSS-like characters in description to test escaping + ProductGroup
await dbRun(
  "INSERT OR IGNORE INTO categories (name, slug, is_active) VALUES ('Wallets', 'wallets', 1)"
);
const cat = await dbGet<{ id: number }>("SELECT id FROM categories WHERE slug = 'wallets'");

await dbRun(
  `INSERT OR IGNORE INTO products
   (name, slug, product_code, subtitle, description, price, is_active, is_in_stock, primary_category_id, seo_title, meta_description, canonical_url)
   VALUES ('SEO Luxury Wallet', 'seo-luxury-wallet', 'MX-SEO-1', 'Pure leather', '<p>Crafted leather </script><script>alert(1)</script></p>', 2500, 1, 1, ?, 'SEO Luxury Wallet — Mixly', '100% pure leather wallet in PKR.', 'https://evil.com/phish')`,
  [cat!.id]
);
const prod = await dbGet<{ id: number }>("SELECT id FROM products WHERE slug = 'seo-luxury-wallet'");
await dbRun(
  "INSERT OR IGNORE INTO product_images (product_id, image_url, alt_text, is_primary, display_order) VALUES (?, '/api/media/test-wallet.webp', 'SEO Luxury Wallet front view', 1, 0)",
  [prod!.id]
);
await dbRun(
  "INSERT OR IGNORE INTO product_colors (product_id, name, hex, is_active) VALUES (?, 'Black', '#111111', 1)",
  [prod!.id]
);
await dbRun(
  "INSERT OR IGNORE INTO product_colors (product_id, name, hex, is_active) VALUES (?, 'Brown', '#4A2C2A', 1)",
  [prod!.id]
);
const colBlk = await dbGet<{ id: number }>(
  "SELECT id FROM product_colors WHERE product_id = ? AND name = 'Black'",
  [prod!.id]
);
const colBrn = await dbGet<{ id: number }>(
  "SELECT id FROM product_colors WHERE product_id = ? AND name = 'Brown'",
  [prod!.id]
);
await dbRun("INSERT OR IGNORE INTO product_sizes (name, is_active) VALUES ('Standard', 1)");
const sz = await dbGet<{ id: number }>("SELECT id FROM product_sizes WHERE name = 'Standard'");

await dbRun(
  "INSERT OR IGNORE INTO product_variants (product_id, color_id, size_id, sku, regular_price, stock_quantity, is_active) VALUES (?, ?, ?, 'MX-SEO-BLK', 2500, 5, 1)",
  [prod!.id, colBlk!.id, sz!.id]
);
await dbRun(
  "INSERT OR IGNORE INTO product_variants (product_id, color_id, size_id, sku, regular_price, stock_quantity, is_active) VALUES (?, ?, ?, 'MX-SEO-BRN', 2700, 0, 1)",
  [prod!.id, colBrn!.id, sz!.id]
);

const server = app.listen(0);
const port = (server.address() as { port: number }).port;
const baseUrl = `http://127.0.0.1:${port}`;
const adminToken = signAdminToken({ sub: 1, email: 'admin@mixly.pk', name: 'Admin', role: 'admin' });

test.after(() => {
  server.close();
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    // ignore
  }
});

test('Canonical URL validation rejects external URLs', () => {
  assert.equal(
    resolveSafeProductCanonical('seo-luxury-wallet', 'https://evil.com/phish'),
    'https://mixly.pk/products/seo-luxury-wallet'
  );
  assert.equal(
    resolveSafeProductCanonical('seo-luxury-wallet', '/products/custom-slug'),
    'https://mixly.pk/products/custom-slug'
  );
});

test('Server-side raw HTML injection returns product metadata, ProductGroup JSON-LD & 404 on invalid slug', async () => {
  const res = await fetch(`${baseUrl}/api/seo/render-product?slug=seo-luxury-wallet`);
  assert.equal(res.status, 200);
  const html = await res.text();

  assert.ok(html.includes('<title>SEO Luxury Wallet — Mixly</title>'));
  assert.ok(html.includes('content="100% pure leather wallet in PKR."'));
  assert.ok(html.includes('href="https://mixly.pk/products/seo-luxury-wallet"'));
  assert.ok(html.includes('id="root"'));
  assert.ok(!html.includes('<script>alert(1)</script>'), 'XSS script tag must be escaped/stripped');
  assert.ok(html.includes('"@type":"ProductGroup"'));
  assert.ok(html.includes('"color":"Black"'), 'Variant color Black must appear in SSR ProductGroup');
  assert.ok(html.includes('"color":"Brown"'), 'Variant color Brown must appear in SSR ProductGroup');
  assert.ok(html.includes('"priceCurrency":"PKR"'));
  assert.ok(html.includes('https://schema.org/InStock'));
  assert.ok(html.includes('https://schema.org/OutOfStock'));
  assert.ok(!html.includes('AggregateRating'), 'Must not emit fake AggregateRating when 0 reviews');

  // Invalid slug -> genuine HTTP 404
  const res404 = await fetch(`${baseUrl}/api/seo/render-product?slug=non-existent-slug-999`);
  assert.equal(res404.status, 404);
  const html404 = await res404.text();
  assert.ok(html404.includes('noindex, nofollow'));

  // Simulated DB timeout -> HTTP 503 fallback (no raw JSON 500, no homepage metadata)
  const res503 = await renderProductHtmlHandler('seo-luxury-wallet', {
    getProductRow: async () => {
      throw Object.assign(new Error('Query read timeout'), { code: 'ETIMEDOUT' });
    },
  });
  assert.equal(res503.status, 503);
  assert.ok(res503.html.includes('Product Temporarily Unavailable | Mixly Pakistan'));
  assert.ok(res503.html.includes('noindex, nofollow'));
  assert.ok(!res503.html.includes('100% Pure Leather Wallets, Ladies Purses'));
});

test('Sitemap.xml, feed.xml, robots.txt & Admin SEO Health API', async () => {
  const sm = await fetch(`${baseUrl}/sitemap.xml`);
  assert.equal(sm.status, 200);
  const smXml = await sm.text();
  assert.ok(smXml.includes('https://mixly.pk/products/seo-luxury-wallet'));
  assert.ok(smXml.includes('<image:caption>SEO Luxury Wallet front view</image:caption>'));

  const fd = await fetch(`${baseUrl}/feed.xml`);
  assert.equal(fd.status, 200);
  const fdXml = await fd.text();
  assert.ok(fdXml.includes('<g:id>MX-SEO-1</g:id>'));
  assert.ok(fdXml.includes('2500.00 PKR'));

  // robots.txt allows /api/media/ before Disallow: /api/
  const robotsPath = path.resolve(process.cwd(), '../frontend/public/robots.txt');
  const robotsTxt = fs.readFileSync(robotsPath, 'utf8');
  assert.ok(robotsTxt.indexOf('Allow: /api/media/') < robotsTxt.indexOf('Disallow: /api/'));

  // Admin SEO health auth
  const unauth = await fetch(`${baseUrl}/api/admin/seo/health`);
  assert.equal(unauth.status, 401);

  const auth = await fetch(`${baseUrl}/api/admin/seo/health`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(auth.status, 200);
  const healthJson = await auth.json();
  assert.equal(healthJson.success, true);
  assert.equal(healthJson.health.robotsAllowsMedia, true);
  assert.equal(healthJson.health.multiVariantProductGroupCount, 1);

  // Also verify single-variant Product schema builder directly
  const [singleSchema] = buildProductJsonLdSchemas(
    {
      id: 99,
      name: 'Single Variant Belt',
      slug: 'single-belt',
      product_code: 'MX-BLT-1',
      price: 1800,
      is_in_stock: true,
      variants: [
        {
          id: 1,
          sku: 'MX-BLT-1',
          effective_price: 1800,
          stock_quantity: 3,
          is_in_stock: true,
          is_active: true,
        },
      ],
    },
    { averageRating: 0, totalApproved: 0 }
  );
  assert.equal(singleSchema['@type'], 'Product');
});
