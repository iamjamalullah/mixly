import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../config/env.js';
import { dbAll, dbGet, dbRun, dbTransaction } from '../db/adapter.js';
import { requireAdmin } from '../middleware/auth.js';
import {
  deleteManagedUploadIfUnused,
  isAllowedUploadMime,
  processAndSaveFolderImage,
} from '../services/imageService.js';
import { scanAndGroupProductImages } from '../services/productImportService.js';
import { hydrateProducts } from './collectionRoutes.js';

export const publicProductRouter = Router();
export const adminProductRouter = Router();

// ---------------- PUBLIC ROUTES ----------------

publicProductRouter.get('/', async (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();

  const rows = await dbAll<Parameters<typeof hydrateProducts>[0][0]>(
    "SELECT * FROM products WHERE is_active = 1 AND (status IS NULL OR status = 'active') ORDER BY id DESC"
  );

  let items = await hydrateProducts(rows);
  if (q) {
    items = items.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.product_code.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }

  res.json({ success: true, data: items });
});

publicProductRouter.get('/recommendations', async (req, res) => {
  const excludeSlug = String(req.query.excludeSlug || '').trim();
  const limit = Math.min(12, Math.max(2, Number(req.query.limit || 8)));

  const rows = await dbAll<Parameters<typeof hydrateProducts>[0][0]>(
    "SELECT * FROM products WHERE is_active = 1 AND (status IS NULL OR status = 'active')"
  );

  const hydrated = (await hydrateProducts(rows)).filter(
    (p) => p.is_in_stock && p.slug !== excludeSlug
  );

  // Daily deterministic seed (YYYY-MM-DD) so recommendations rotate daily
  const today = new Date().toISOString().slice(0, 10);
  const dailyScore = (id: number) => {
    const str = `${today}-${id}`;
    let hash = 2166136261;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  };

  // Group by category & pick up to 3 per category sorted by dailyScore
  const byCategory = new Map<string, typeof hydrated>();
  for (const p of hydrated) {
    const catKey = p.primary_category?.slug || p.category || 'other';
    const arr = byCategory.get(catKey) || [];
    arr.push(p);
    byCategory.set(catKey, arr);
  }

  const picked: typeof hydrated = [];
  for (const list of byCategory.values()) {
    list.sort((a, b) => dailyScore(a.id) - dailyScore(b.id));
    picked.push(...list.slice(0, 3));
  }

  picked.sort((a, b) => dailyScore(a.id) - dailyScore(b.id));

  res.json({
    success: true,
    data: picked.slice(0, limit),
  });
});

publicProductRouter.get('/:slug', async (req, res) => {
  const slug = req.params.slug;

  const row = await dbGet<Parameters<typeof hydrateProducts>[0][0]>(
    "SELECT * FROM products WHERE slug = ? AND is_active = 1 AND (status IS NULL OR status = 'active')",
    [slug]
  );

  if (!row) {
    res.status(404).json({ success: false, error: 'Product not found.' });
    return;
  }

  const [product] = await hydrateProducts([row]);
  const collections = await dbAll(
    `SELECT c.id, c.name, c.slug
     FROM collections c
     JOIN collection_products cp ON cp.collection_id = c.id
     WHERE cp.product_id = ? AND c.is_active = 1`,
    [row.id]
  );

  res.json({
    success: true,
    data: {
      ...product,
      collections,
    },
  });
});

// ---------------- ADMIN ROUTES ----------------

const productImageInputSchema = z.object({
  image_url: z.string().trim().min(1),
  alt_text: z.string().trim().optional().default(''),
  display_order: z.coerce.number().int().min(0).optional().default(0),
  is_primary: z.boolean().optional().default(false),
  color_name: z.string().trim().optional().default(''),
});

const productColorInputSchema = z.object({
  name: z.string().trim().min(1),
  hex: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/),
  price_override: z.coerce.number().min(0).nullable().optional().default(null),
  sale_price_override: z.coerce.number().min(0).nullable().optional().default(null),
  is_active: z.boolean().optional().default(true),
  images: z.array(productImageInputSchema).optional().default([]),
});

const productDesignInputSchema = z.object({
  name: z.string().trim().min(1),
  code: z.string().trim().optional().default(''),
  thumbnail_url: z.string().trim().optional().default(''),
  images: z.array(z.string().trim().min(1)).optional().default([]),
  price_override: z.coerce.number().min(0).nullable().optional().default(null),
  is_active: z.boolean().optional().default(true),
});

const productVariantInputSchema = z.object({
  color_name: z.string().trim().optional().default('Default'),
  size_name: z.string().trim().optional().default('Default'),
  design_name: z.string().trim().optional().default(''),
  sku: z.string().trim().min(1),
  barcode: z.string().trim().optional().default(''),
  regular_price: z.coerce.number().min(0),
  sale_price: z.coerce.number().min(0).nullable().optional().default(null),
  cost_price: z.coerce.number().min(0).nullable().optional().default(null),
  stock_quantity: z.coerce.number().int().min(0).default(0),
  reserved_stock: z.coerce.number().int().min(0).optional().default(0),
  low_stock_threshold: z.coerce.number().int().min(0).optional().default(3),
  price_source: z.string().trim().optional().default('base'),
  weight: z.coerce.number().min(0).nullable().optional().default(null),
  image_url: z.string().trim().optional().default(''),
  images: z.array(z.string().trim().min(1)).optional().default([]),
  is_active: z.boolean().optional().default(true),
});

const productSchema = z.object({
  product_code: z.string().trim().min(1, 'Product code is required').max(40),
  name: z.string().trim().min(1, 'Product name is required').max(160),
  slug: z
    .string()
    .trim()
    .min(1, 'Slug is required')
    .max(160)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  subtitle: z.string().trim().max(160).optional().default(''),
  description: z.string().trim().max(5000).optional().default(''),
  category: z.string().trim().min(1).max(80).optional().default('General'),
  product_type: z.string().trim().min(1).max(80).optional().default('Standard'),
  product_mode: z.enum(['simple', 'variable', 'bulk']).optional().default('variable'),
  status: z.enum(['draft', 'active', 'scheduled', 'archived']).optional().default('active'),
  brand: z.string().trim().max(120).optional().default(''),
  vendor: z.string().trim().max(120).optional().default(''),
  tags: z.array(z.string().trim().min(1)).optional().default([]),
  video_url: z.string().trim().max(500).optional().default(''),
  enable_colors: z.boolean().optional().default(true),
  enable_sizes: z.boolean().optional().default(true),
  enable_designs: z.boolean().optional().default(false),
  is_bestseller: z.boolean().optional().default(false),
  seo_title: z.string().trim().max(160).optional().default(''),
  meta_description: z.string().trim().max(320).optional().default(''),
  canonical_url: z.string().trim().max(300).optional().default(''),
  weight: z.coerce.number().min(0).nullable().optional().default(null),
  length: z.coerce.number().min(0).nullable().optional().default(null),
  width: z.coerce.number().min(0).nullable().optional().default(null),
  height: z.coerce.number().min(0).nullable().optional().default(null),
  shipping_class: z.string().trim().max(80).optional().default(''),
  country_of_origin: z.string().trim().max(80).optional().default(''),
  shipping_within_city: z.coerce.number().min(0).nullable().optional().default(null),
  shipping_out_of_city: z.coerce.number().min(0).nullable().optional().default(null),
  primary_category_id: z.number().int().positive().nullable().optional().default(null),
  subcategory_id: z.number().int().positive().nullable().optional().default(null),
  price: z.coerce.number().min(0),
  compare_at_price: z.coerce.number().min(0).nullable().optional().default(null),
  badges: z.array(z.string().trim().min(1)).optional().default([]),
  is_new_arrival: z.boolean().optional().default(false),
  colors: z.array(productColorInputSchema).optional().default([]),
  designs: z.array(productDesignInputSchema).optional().default([]),
  sizes: z.array(z.string().trim().min(1)).optional().default([]),
  variants: z.array(productVariantInputSchema).optional().default([]),
  stock_quantity: z.coerce.number().int().min(0).optional().default(10),
  is_in_stock: z.boolean().optional().default(true),
  is_featured: z.boolean().optional().default(false),
  is_active: z.boolean().optional().default(true),
  fabric: z.string().trim().max(300).optional().default(''),
  care_instructions: z.string().trim().max(400).optional().default(''),
  fit_notes: z.string().trim().max(300).optional().default(''),
  specifications: z
    .array(z.object({ label: z.string().trim().min(1), value: z.string().trim().min(1) }))
    .optional()
    .default([]),
  images: z.array(productImageInputSchema).optional().default([]),
  collection_ids: z.array(z.number().int().positive()).optional().default([]),
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxUploadSizeMb * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedUploadMime(file.mimetype)) {
      cb(new Error('Invalid file type. Allowed formats: JPG, JPEG, PNG, and WebP.'));
      return;
    }
    cb(null, true);
  },
});

adminProductRouter.use(requireAdmin);

adminProductRouter.get('/import-report', (_req, res) => {
  const report = scanAndGroupProductImages();
  res.json({ success: true, data: report });
});

adminProductRouter.get('/check-slug', async (req, res) => {
  const slug = String(req.query.slug || '').trim().toLowerCase();
  const excludeId = Number(req.query.excludeId || 0);
  if (!slug) {
    res.json({ success: true, data: { available: false } });
    return;
  }
  const existing = await dbGet<{ id: number }>(
    'SELECT id FROM products WHERE lower(slug) = lower(?) AND id != ?',
    [slug, excludeId]
  );
  res.json({ success: true, data: { available: !existing } });
});

adminProductRouter.get('/', async (_req, res) => {
  const rows = await dbAll<Parameters<typeof hydrateProducts>[0][0]>(
    'SELECT * FROM products ORDER BY id DESC'
  );

  const hydrated = await hydrateProducts(rows);
  const colLinks = await dbAll<{ product_id: number; collection_id: number }>(
    'SELECT product_id, collection_id FROM collection_products'
  );

  const colsByProd = new Map<number, number[]>();
  for (const link of colLinks) {
    const arr = colsByProd.get(link.product_id) || [];
    arr.push(link.collection_id);
    colsByProd.set(link.product_id, arr);
  }

  res.json({
    success: true,
    data: hydrated.map((p) => ({
      ...p,
      collection_ids: colsByProd.get(p.id) || [],
    })),
  });
});

async function syncProductRelations(
  productId: number,
  d: z.infer<typeof productSchema>
) {
  await dbRun('DELETE FROM product_variants WHERE product_id = ?', [productId]);
  await dbRun('DELETE FROM product_images WHERE product_id = ?', [productId]);
  await dbRun('DELETE FROM product_colors WHERE product_id = ?', [productId]);
  await dbRun('DELETE FROM product_designs WHERE product_id = ?', [productId]);

  const colorIdByName = new Map<string, number>();
  const designIdByName = new Map<string, number>();

  for (let dIdx = 0; dIdx < d.designs.length; dIdx += 1) {
    const des = d.designs[dIdx];
    const desRes = await dbRun(
      `INSERT INTO product_designs (product_id, name, code, thumbnail_url, images_json, price_override, is_active, display_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        productId,
        des.name,
        des.code || '',
        des.thumbnail_url || des.images[0] || '',
        JSON.stringify(des.images || []),
        des.price_override ?? null,
        des.is_active ? 1 : 0,
        dIdx,
      ]
    );
    designIdByName.set(des.name.toLowerCase(), Number(desRes.lastInsertRowid));
  }

  for (let cIdx = 0; cIdx < d.colors.length; cIdx += 1) {
    const col = d.colors[cIdx];
    const colorRes = await dbRun(
      `INSERT INTO product_colors (product_id, name, hex, price_override, sale_price_override, display_order, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        productId,
        col.name,
        col.hex,
        col.price_override ?? null,
        col.sale_price_override ?? null,
        cIdx,
        col.is_active ? 1 : 0,
      ]
    );
    const cid = Number(colorRes.lastInsertRowid);
    colorIdByName.set(col.name.toLowerCase(), cid);

    const hasPrimary = col.images.some((i) => i.is_primary);
    for (let idx = 0; idx < col.images.length; idx += 1) {
      const img = col.images[idx];
      await dbRun(
        `INSERT INTO product_images (product_id, color_id, image_url, alt_text, display_order, is_primary)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          productId,
          cid,
          img.image_url,
          img.alt_text || `${d.name} — ${col.name}`,
          img.display_order ?? idx,
          (hasPrimary ? img.is_primary : idx === 0) ? 1 : 0,
        ]
      );
    }
  }

  // Save General Product Photos (color_id = null) when provided
  if (d.images.length > 0) {
    const hasPrimary = d.images.some((i) => i.is_primary);
    for (let idx = 0; idx < d.images.length; idx += 1) {
      const img = d.images[idx];
      await dbRun(
        `INSERT INTO product_images (product_id, color_id, image_url, alt_text, display_order, is_primary)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          productId,
          null,
          img.image_url,
          img.alt_text || d.name,
          img.display_order ?? idx,
          (hasPrimary ? img.is_primary : idx === 0) ? 1 : 0,
        ]
      );
    }
  }

  // Auto-create a single Default variant for Simple products or when variants exist without explicit colors
  const effectiveVariants =
    d.variants.length > 0
      ? d.variants
      : [
          {
            color_name: 'Default',
            size_name: 'Default',
            design_name: '',
            sku: d.product_code,
            barcode: '',
            regular_price:
              d.compare_at_price !== null && d.compare_at_price > d.price
                ? d.compare_at_price
                : d.price,
            sale_price:
              d.compare_at_price !== null && d.compare_at_price > d.price ? d.price : null,
            cost_price: null,
            stock_quantity: d.stock_quantity ?? 10,
            reserved_stock: 0,
            low_stock_threshold: 3,
            price_source: 'base',
            weight: d.weight ?? null,
            image_url: d.images[0]?.image_url || '',
            images: [],
            is_active: true,
          },
        ];

  if (d.colors.length === 0 && effectiveVariants.length > 0) {
    const defaultRes = await dbRun(
      'INSERT INTO product_colors (product_id, name, hex, display_order, is_active) VALUES (?, ?, ?, ?, ?)',
      [productId, 'Default', '#1C1917', 0, 0]
    );
    colorIdByName.set('default', Number(defaultRes.lastInsertRowid));
  }

  const fallbackColorId = Array.from(colorIdByName.values())[0] ?? null;

  for (const v of effectiveVariants) {
    const colorId = colorIdByName.get((v.color_name || 'default').toLowerCase()) ?? fallbackColorId;
    if (!colorId) continue;
    const sizeLabel = v.size_name || 'Default';
    let sizeRow = await dbGet<{ id: number }>(
      'SELECT id FROM product_sizes WHERE lower(name) = lower(?)',
      [sizeLabel]
    );
    if (!sizeRow) {
      const sizeRes = await dbRun(
        'INSERT INTO product_sizes (name, display_order, is_active) VALUES (?, 99, 1)',
        [sizeLabel]
      );
      sizeRow = { id: Number(sizeRes.lastInsertRowid) };
    }
    const designId = v.design_name ? designIdByName.get(v.design_name.toLowerCase()) ?? null : null;
    const imgs = v.images && v.images.length > 0 ? v.images : v.image_url ? [v.image_url] : [];
    await dbRun(
      `INSERT INTO product_variants (
        product_id, color_id, size_id, design_id, design_name, sku, barcode,
        regular_price, sale_price, cost_price, stock_quantity, reserved_stock,
        low_stock_threshold, price_source, weight, image_url, images_json, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        productId,
        colorId,
        sizeRow.id,
        designId,
        v.design_name || '',
        v.sku,
        v.barcode || '',
        v.regular_price,
        v.sale_price,
        v.cost_price ?? null,
        v.stock_quantity,
        v.reserved_stock ?? 0,
        v.low_stock_threshold ?? 3,
        v.price_source || 'base',
        v.weight ?? null,
        imgs[0] || '',
        JSON.stringify(imgs),
        v.is_active ? 1 : 0,
      ]
    );
  }

  await dbRun('DELETE FROM collection_products WHERE product_id = ?', [productId]);
  for (const cid of d.collection_ids) {
    await dbRun(
      'INSERT OR IGNORE INTO collection_products (collection_id, product_id, display_order) VALUES (?, ?, 0)',
      [cid, productId]
    );
  }
}

adminProductRouter.post('/', async (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message || 'Validation failed.',
    });
    return;
  }

  const d = parsed.data;

  try {
    const productId = await dbTransaction(async () => {
      const result = await dbRun(
        `INSERT INTO products (
          product_code, name, slug, subtitle, description, category, product_type,
          product_mode, status, brand, vendor, tags_json, video_url,
          enable_colors, enable_sizes, enable_designs, is_bestseller,
          seo_title, meta_description, canonical_url,
          weight, length, width, height, shipping_class, country_of_origin,
          shipping_within_city, shipping_out_of_city,
          primary_category_id, subcategory_id, price, compare_at_price,
          colors_json, sizes_json, badges_json, is_new_arrival,
          fabric, care_instructions, fit_notes, specifications_json,
          stock_quantity, is_in_stock, is_featured, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          d.product_code,
          d.name,
          d.slug,
          d.subtitle,
          d.description,
          d.category,
          d.product_type,
          d.product_mode,
          d.status,
          d.brand,
          d.vendor,
          JSON.stringify(d.tags),
          d.video_url,
          d.enable_colors ? 1 : 0,
          d.enable_sizes ? 1 : 0,
          d.enable_designs ? 1 : 0,
          d.is_bestseller ? 1 : 0,
          d.seo_title,
          d.meta_description,
          d.canonical_url,
          d.weight,
          d.length,
          d.width,
          d.height,
          d.shipping_class,
          d.country_of_origin,
          d.shipping_within_city,
          d.shipping_out_of_city,
          d.primary_category_id,
          d.subcategory_id,
          d.price,
          d.compare_at_price,
          JSON.stringify(d.colors.map((c) => ({ name: c.name, hex: c.hex }))),
          JSON.stringify(d.sizes),
          JSON.stringify(d.badges),
          d.is_new_arrival ? 1 : 0,
          d.fabric,
          d.care_instructions,
          d.fit_notes,
          JSON.stringify(d.specifications),
          d.stock_quantity,
          d.is_in_stock ? 1 : 0,
          d.is_featured ? 1 : 0,
          d.status === 'active' && d.is_active ? 1 : 0,
        ]
      );

      const newId = Number(result.lastInsertRowid);
      await syncProductRelations(newId, d);
      return newId;
    });

    const created = await dbGet<Parameters<typeof hydrateProducts>[0][0]>(
      'SELECT * FROM products WHERE id = ?',
      [productId]
    );
    if (!created) {
      res.status(500).json({ success: false, error: 'Failed to load created product.' });
      return;
    }
    const [hydrated] = await hydrateProducts([created]);
    res.status(201).json({
      success: true,
      data: { ...hydrated, collection_ids: d.collection_ids },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to create product.';
    res.status(400).json({ success: false, error: msg });
  }
});

adminProductRouter.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message || 'Validation failed.',
    });
    return;
  }

  const d = parsed.data;
  const existing = await dbGet<{ id: number }>('SELECT id FROM products WHERE id = ?', [id]);
  if (!existing) {
    res.status(404).json({ success: false, error: 'Product not found.' });
    return;
  }

  const oldImageRows = await dbAll<{ image_url: string }>(
    'SELECT image_url FROM product_images WHERE product_id = ?',
    [id]
  );

  try {
    await dbTransaction(async () => {
      await dbRun(
        `UPDATE products SET
          product_code = ?, name = ?, slug = ?, subtitle = ?, description = ?,
          category = ?, product_type = ?, product_mode = ?, status = ?,
          brand = ?, vendor = ?, tags_json = ?, video_url = ?,
          enable_colors = ?, enable_sizes = ?, enable_designs = ?, is_bestseller = ?,
          seo_title = ?, meta_description = ?, canonical_url = ?,
          weight = ?, length = ?, width = ?, height = ?, shipping_class = ?, country_of_origin = ?,
          shipping_within_city = ?, shipping_out_of_city = ?,
          primary_category_id = ?, subcategory_id = ?,
          price = ?, compare_at_price = ?, colors_json = ?, sizes_json = ?,
          badges_json = ?, is_new_arrival = ?, fabric = ?, care_instructions = ?,
          fit_notes = ?, specifications_json = ?, stock_quantity = ?,
          is_in_stock = ?, is_featured = ?, is_active = ?, updated_at = datetime('now')
         WHERE id = ?`,
        [
          d.product_code,
          d.name,
          d.slug,
          d.subtitle,
          d.description,
          d.category,
          d.product_type,
          d.product_mode,
          d.status,
          d.brand,
          d.vendor,
          JSON.stringify(d.tags),
          d.video_url,
          d.enable_colors ? 1 : 0,
          d.enable_sizes ? 1 : 0,
          d.enable_designs ? 1 : 0,
          d.is_bestseller ? 1 : 0,
          d.seo_title,
          d.meta_description,
          d.canonical_url,
          d.weight,
          d.length,
          d.width,
          d.height,
          d.shipping_class,
          d.country_of_origin,
          d.shipping_within_city,
          d.shipping_out_of_city,
          d.primary_category_id,
          d.subcategory_id,
          d.price,
          d.compare_at_price,
          JSON.stringify(d.colors.map((c) => ({ name: c.name, hex: c.hex }))),
          JSON.stringify(d.sizes),
          JSON.stringify(d.badges),
          d.is_new_arrival ? 1 : 0,
          d.fabric,
          d.care_instructions,
          d.fit_notes,
          JSON.stringify(d.specifications),
          d.stock_quantity,
          d.is_in_stock ? 1 : 0,
          d.is_featured ? 1 : 0,
          d.status === 'active' && d.is_active ? 1 : 0,
          id,
        ]
      );

      await syncProductRelations(id, d);
    });

    // Automatically delete replaced product images from media_assets / storage if no longer referenced
    for (const oldImg of oldImageRows) {
      const stillRef = await dbGet<{ c: number }>(
        'SELECT COUNT(*) as c FROM product_images WHERE image_url = ?',
        [oldImg.image_url]
      );
      deleteManagedUploadIfUnused(oldImg.image_url, Number(stillRef?.c || 0) > 0);
    }

    const updated = await dbGet<Parameters<typeof hydrateProducts>[0][0]>(
      'SELECT * FROM products WHERE id = ?',
      [id]
    );
    if (!updated) {
      res.status(404).json({ success: false, error: 'Product not found.' });
      return;
    }
    const [hydrated] = await hydrateProducts([updated]);
    res.json({
      success: true,
      data: { ...hydrated, collection_ids: d.collection_ids },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to update product.';
    res.status(400).json({ success: false, error: msg });
  }
});

adminProductRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const existing = await dbGet<{ id: number }>('SELECT id FROM products WHERE id = ?', [id]);
  if (!existing) {
    res.status(404).json({ success: false, error: 'Product not found.' });
    return;
  }
  const oldImageRows = await dbAll<{ image_url: string }>(
    'SELECT image_url FROM product_images WHERE product_id = ?',
    [id]
  );
  await dbRun('DELETE FROM products WHERE id = ?', [id]);
  for (const oldImg of oldImageRows) {
    const stillRef = await dbGet<{ c: number }>(
      'SELECT COUNT(*) as c FROM product_images WHERE image_url = ?',
      [oldImg.image_url]
    );
    deleteManagedUploadIfUnused(oldImg.image_url, Number(stillRef?.c || 0) > 0);
  }
  res.json({ success: true, data: { id } });
});

adminProductRouter.post(
  '/upload-image',
  (req: Request, res: Response, next: NextFunction) => {
    upload.single('image')(req, res, (err: unknown) => {
      if (err) {
        res.status(400).json({
          success: false,
          error: err instanceof Error ? err.message : 'Upload failed.',
        });
        return;
      }
      next();
    });
  },
  async (req: Request, res: Response) => {
    if (!req.file) {
      res.status(400).json({ success: false, error: 'No product image provided.' });
      return;
    }
    try {
      const result = await processAndSaveFolderImage(req.file.buffer, 'products');
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      res.status(400).json({
        success: false,
        error: err instanceof Error ? err.message : 'Image processing failed.',
      });
    }
  }
);
