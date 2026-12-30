import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../config/env.js';
import { dbAll, dbExec, dbGet, dbRun } from '../db/adapter.js';
import { requireAdmin } from '../middleware/auth.js';
import { isAllowedUploadMime, processAndSaveFolderImage } from '../services/imageService.js';
import { hydrateProducts } from './collectionRoutes.js';

export const publicCategoryRouter = Router();
export const adminCategoryRouter = Router();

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

interface CategoryRow {
  id: number;
  name: string;
  slug: string;
  parent_id: number | null;
  image_url: string;
  description?: string;
  seo_title?: string;
  meta_description?: string;
  display_order: number;
  is_active: number;
  created_at: string;
}

let categorySeoColumnsEnsured = false;

export async function ensureCategorySeoColumns(): Promise<void> {
  if (categorySeoColumnsEnsured) return;
  const cols = [
    "ALTER TABLE categories ADD COLUMN description TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE categories ADD COLUMN seo_title TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE categories ADD COLUMN meta_description TEXT NOT NULL DEFAULT ''",
  ];
  for (const sql of cols) {
    try {
      await dbExec(sql);
    } catch {
      // Column already exists
    }
  }
  categorySeoColumnsEnsured = true;
}

publicCategoryRouter.get('/', async (_req, res) => {
  await ensureCategorySeoColumns();
  const rows = await dbAll<CategoryRow>(
    'SELECT * FROM categories WHERE is_active = 1 ORDER BY parent_id ASC, display_order ASC, id ASC'
  );

  const parents = rows
    .filter((r) => r.parent_id === null)
    .map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      image_url: p.image_url || '',
      description: p.description || '',
      seo_title: p.seo_title || '',
      meta_description: p.meta_description || '',
      display_order: p.display_order,
      subcategories: rows
        .filter((c) => c.parent_id === p.id)
        .map((c) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          parent_id: c.parent_id,
          image_url: c.image_url || '',
          description: c.description || '',
          seo_title: c.seo_title || '',
          meta_description: c.meta_description || '',
          display_order: c.display_order,
        })),
    }));

  res.json({ success: true, data: parents });
});

publicCategoryRouter.get('/sizes', async (_req, res) => {
  const sizes = await dbAll(
    'SELECT id, name, display_order FROM product_sizes WHERE is_active = 1 ORDER BY display_order ASC, id ASC'
  );
  res.json({ success: true, data: sizes });
});

publicCategoryRouter.get('/:slug', async (req, res) => {
  await ensureCategorySeoColumns();
  const slug = req.params.slug;
  const cat = await dbGet<CategoryRow>(
    'SELECT * FROM categories WHERE slug = ? AND is_active = 1',
    [slug]
  );
  if (!cat) {
    res.status(404).json({ success: false, error: 'Category not found.' });
    return;
  }

  const children = await dbAll<CategoryRow>(
    'SELECT * FROM categories WHERE parent_id = ? AND is_active = 1 ORDER BY display_order ASC, id ASC',
    [cat.id]
  );
  const catIds = [cat.id, ...children.map((c) => c.id)];
  const placeholders = catIds.map(() => '?').join(',');

  const rows = await dbAll<Parameters<typeof hydrateProducts>[0][0]>(
    `SELECT * FROM products
     WHERE is_active = 1
       AND (primary_category_id IN (${placeholders}) OR subcategory_id IN (${placeholders}) OR lower(category) = lower(?))
     ORDER BY is_featured DESC, id DESC`,
    [...catIds, ...catIds, cat.name]
  );

  const products = await hydrateProducts(rows);
  res.json({
    success: true,
    data: {
      category: { ...cat, is_active: Boolean(cat.is_active), subcategories: children },
      products,
    },
  });
});

// ---------------- ADMIN CATEGORY & SIZE ROUTES ----------------

const categorySchema = z.object({
  name: z.string().trim().min(1).max(80),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9-]+$/),
  parent_id: z.number().int().positive().nullable().optional().default(null),
  image_url: z.string().trim().optional().default(''),
  description: z.string().trim().max(2000).optional().default(''),
  seo_title: z.string().trim().max(160).optional().default(''),
  meta_description: z.string().trim().max(320).optional().default(''),
  display_order: z.coerce.number().int().min(0).optional().default(0),
  is_active: z.boolean().optional().default(true),
});

adminCategoryRouter.use(requireAdmin);

adminCategoryRouter.post('/upload', (req: Request, res: Response, next: NextFunction) => {
  upload.single('image')(req, res, async (err: unknown) => {
    if (err) {
      res.status(400).json({
        success: false,
        error: err instanceof Error ? err.message : 'Invalid upload.',
      });
      return;
    }
    if (!req.file) {
      res.status(400).json({ success: false, error: 'Image file is required.' });
      return;
    }
    try {
      const saved = await processAndSaveFolderImage(req.file.buffer, 'categories');
      res.status(201).json({ success: true, data: { url: saved.url } });
    } catch (processErr) {
      next(processErr);
    }
  });
});

adminCategoryRouter.get('/', async (_req, res) => {
  await ensureCategorySeoColumns();
  const rows = await dbAll<CategoryRow>(
    'SELECT * FROM categories ORDER BY COALESCE(parent_id, 0) ASC, display_order ASC, id ASC'
  );
  res.json({
    success: true,
    data: rows.map((r) => ({
      ...r,
      image_url: r.image_url || '',
      description: r.description || '',
      seo_title: r.seo_title || '',
      meta_description: r.meta_description || '',
      is_active: Boolean(r.is_active),
    })),
  });
});

adminCategoryRouter.post('/', async (req, res) => {
  await ensureCategorySeoColumns();
  const parsed = categorySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid category.' });
    return;
  }
  const d = parsed.data;
  try {
    const resDb = await dbRun(
      'INSERT INTO categories (name, slug, parent_id, image_url, description, seo_title, meta_description, display_order, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [d.name, d.slug, d.parent_id, d.image_url || '', d.description || '', d.seo_title || '', d.meta_description || '', d.display_order, d.is_active ? 1 : 0]
    );
    const created = await dbGet<CategoryRow>('SELECT * FROM categories WHERE id = ?', [Number(resDb.lastInsertRowid)]);
    if (!created) {
      res.status(500).json({ success: false, error: 'Failed to load created category.' });
      return;
    }
    res.status(201).json({ success: true, data: { ...created, image_url: created.image_url || '', is_active: Boolean(created.is_active) } });
  } catch (err) {
    res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Failed to create category.' });
  }
});

adminCategoryRouter.put('/:id', async (req, res) => {
  await ensureCategorySeoColumns();
  const id = Number(req.params.id);
  const parsed = categorySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid category.' });
    return;
  }
  const d = parsed.data;
  await dbRun(
    'UPDATE categories SET name = ?, slug = ?, parent_id = ?, image_url = ?, description = ?, seo_title = ?, meta_description = ?, display_order = ?, is_active = ? WHERE id = ?',
    [d.name, d.slug, d.parent_id, d.image_url || '', d.description || '', d.seo_title || '', d.meta_description || '', d.display_order, d.is_active ? 1 : 0, id]
  );
  const updated = await dbGet<CategoryRow>('SELECT * FROM categories WHERE id = ?', [id]);
  if (!updated) {
    res.status(404).json({ success: false, error: 'Category not found.' });
    return;
  }
  res.json({ success: true, data: { ...updated, image_url: updated.image_url || '', is_active: Boolean(updated.is_active) } });
});

adminCategoryRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const children = await dbAll<{ id: number }>('SELECT id FROM categories WHERE parent_id = ?', [id]);
  const allIds = [id, ...children.map((c) => c.id)];
  const placeholders = allIds.map(() => '?').join(',');
  await dbRun(`UPDATE products SET primary_category_id = NULL WHERE primary_category_id IN (${placeholders})`, allIds);
  await dbRun(`UPDATE products SET subcategory_id = NULL WHERE subcategory_id IN (${placeholders})`, allIds);
  await dbRun('DELETE FROM categories WHERE parent_id = ?', [id]);
  await dbRun('DELETE FROM categories WHERE id = ?', [id]);
  res.json({ success: true, data: { id } });
});

adminCategoryRouter.get('/sizes', async (_req, res) => {
  const sizes = await dbAll('SELECT * FROM product_sizes ORDER BY display_order ASC, id ASC');
  res.json({ success: true, data: sizes });
});

adminCategoryRouter.post('/sizes', async (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) {
    res.status(400).json({ success: false, error: 'Size name is required.' });
    return;
  }
  const max = await dbGet<{ m: number }>('SELECT COALESCE(MAX(display_order), -1) as m FROM product_sizes');
  try {
    const r = await dbRun('INSERT INTO product_sizes (name, display_order, is_active) VALUES (?, ?, 1)', [
      name,
      Number(max?.m ?? -1) + 1,
    ]);
    const created = await dbGet('SELECT * FROM product_sizes WHERE id = ?', [Number(r.lastInsertRowid)]);
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Size already exists.' });
  }
});
