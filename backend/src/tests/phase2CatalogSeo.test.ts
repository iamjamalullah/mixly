import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mixly-phase2-seo-'));
process.env.DATABASE_PATH = path.join(tmpDir, 'phase2.db');
process.env.DATABASE_URL = '';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'phase2-test-secret-for-suite-32chars';

const { ensureDbInitialized, dbAll, dbGet, dbRun } = await import('../db/adapter.js');
const { ensureCoreDefaults } = await import('../db/seed.js');
const { applyPhase2CatalogSeo } = await import('../scripts/applyPhase2CatalogSeo.js');
const { renderProductHtmlHandler } = await import('../routes/seoRoutes.js');

await ensureDbInitialized(ensureCoreDefaults);

test('Phase 2 Catalog SEO & Brand Cleanup updates products, categories, collections, and image ALTs idempotently', async () => {
  const catSeeds = [
    ['Electronic Items', 'electronic-items'],
    ['Bags', 'bags'],
    ['House Hold', 'house-hold'],
    ['Men Wallet', 'men-wallet'],
  ];
  for (const [name, slug] of catSeeds) {
    await dbRun(
      'INSERT INTO categories (name, slug, image_url, display_order, is_active) VALUES (?, ?, ?, ?, ?)',
      [name, slug, '', 0, 1]
    );
  }

  await dbRun(
    'INSERT INTO collections (name, slug, description, seo_title, seo_description, is_active) VALUES (?, ?, ?, ?, ?, ?)',
    ['Signature Collection', 'signature', 'Curated by Save & Smile', 'Signature | Save & Smile', 'Shop Save & Smile Pakistan', 1]
  );

  const prodSeeds = [
    {
      slug: 'miss-cat-galaxy-planet-print-quilted-kids-backpack',
      name: 'Miss Cat Galaxy Planet-Print Quilted Kids Backpack',
      category: 'Bags',
      price: 999,
      seo_title: '',
      meta_description: '',
      description: 'Miss Cat Galaxy Backpack',
      alts: ['Multipurpose Premium Bag for Children', 'Multipurpose Premium Bag for Children', 'Multipurpose Premium Bag for Children'],
    },
    {
      slug: 'arabic-aura-matte-black-watch',
      name: 'Arabic Aura Matte Black Watch – Butterfly Clasp',
      category: 'House Hold',
      price: 600,
      seo_title: 'Arabic Aura Matte Black Watch | Save & Smile',
      meta_description: 'Shop the Arabic Aura Matte Black Watch at Save & Smile Pakistan.',
      description: 'Available at Save & Smile Pakistan.',
      alts: ['Arabic Aura Matte Black Watch', 'Arabic Aura Matte Black Watch'],
    },
    {
      slug: '5-in-1-data-cable-set-all-solutions-in-one-data-cable-set-60w-fast-charging',
      name: '5 In 1 Data Cable Set 60W Fast Charging',
      category: 'Electronic Items',
      price: 750,
      seo_title: '5 In 1 Data Cable Set | Save & Smile',
      meta_description: '',
      description: '60W cable set from Save & Smile.',
      alts: ['5 In 1 Data Cable Set', '5 In 1 Data Cable Set'],
    },
  ];

  for (const p of prodSeeds) {
    const res = await dbRun(
      `INSERT INTO products (name, slug, product_code, subtitle, description, category, price, stock_quantity, is_in_stock, is_active, seo_title, meta_description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [p.name, p.slug, p.slug.slice(0, 12), '', p.description, p.category, p.price, 5, 1, 1, p.seo_title, p.meta_description]
    );
    const pid = Number(res.lastInsertRowid);
    for (let i = 0; i < p.alts.length; i++) {
      await dbRun(
        'INSERT INTO product_images (product_id, image_url, alt_text, display_order) VALUES (?, ?, ?, ?)',
        [pid, `/api/media/${p.slug}-${i + 1}.webp`, p.alts[i], i]
      );
    }
  }

  const firstRun = await applyPhase2CatalogSeo();
  assert.ok(firstRun.categoriesUpdated >= 4);
  assert.ok(firstRun.collectionsUpdated >= 1);
  assert.ok(firstRun.productsUpdated >= 3);
  assert.ok(firstRun.imagesUpdated >= 4);

  // Verify zero legacy brand occurrences in DB
  const legacyProds = await dbAll(
    "SELECT slug FROM products WHERE lower(name || ' ' || description || ' ' || seo_title || ' ' || meta_description) LIKE '%save%smile%'"
  );
  assert.equal(legacyProds.length, 0);

  const legacyCols = await dbAll(
    "SELECT slug FROM collections WHERE lower(description || ' ' || seo_title || ' ' || seo_description) LIKE '%save%smile%'"
  );
  assert.equal(legacyCols.length, 0);

  // Verify all 4 categories have seo_title, meta_description, description
  const cats = await dbAll<{ slug: string; seo_title: string; meta_description: string; description: string }>(
    'SELECT slug, seo_title, meta_description, description FROM categories WHERE is_active = 1'
  );
  assert.ok(cats.length >= 4);
  for (const c of cats) {
    assert.ok(c.seo_title.includes('Mixly Pakistan'));
    assert.ok(c.meta_description.length >= 50);
    assert.ok(c.description.length > 0);
  }

  // Verify unique image ALTs per product
  const imgs = await dbAll<{ product_id: number; alt_text: string }>('SELECT product_id, alt_text FROM product_images');
  const byProd = new Map<number, string[]>();
  for (const im of imgs) {
    const arr = byProd.get(im.product_id) || [];
    arr.push(im.alt_text.toLowerCase());
    byProd.set(im.product_id, arr);
  }
  for (const [, arr] of byProd) {
    assert.equal(new Set(arr).size, arr.length, 'Gallery ALTs must be unique per product');
  }

  // Verify SSR HTML for updated watch has zero Save & Smile and valid Product JSON-LD
  const watchRow = await dbGet<{ slug: string }>('SELECT slug FROM products WHERE slug = ?', ['arabic-aura-matte-black-watch']);
  assert.ok(watchRow);
  const ssr = await renderProductHtmlHandler(watchRow.slug);
  assert.equal(ssr.status, 200);
  assert.equal(/save\s*(&amp;|&|and)\s*smile/i.test(ssr.html), false);
  assert.ok(ssr.html.includes('Mixly Pakistan'));

  // Verify idempotency
  const secondRun = await applyPhase2CatalogSeo();
  assert.equal(secondRun.productsUpdated, 0);
  assert.equal(secondRun.categoriesUpdated, 0);
  assert.equal(secondRun.collectionsUpdated, 0);
  assert.equal(secondRun.imagesUpdated, 0);
});
