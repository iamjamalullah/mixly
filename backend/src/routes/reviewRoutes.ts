import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../config/env.js';
import { dbAll, dbGet, dbRun } from '../db/adapter.js';
import { type AuthenticatedRequest, requireAdmin } from '../middleware/auth.js';
import {
  isAllowedUploadMime,
  processAndSaveFolderImage,
} from '../services/imageService.js';

export const publicReviewRouter = Router();
export const adminReviewRouter = Router();

interface ReviewRow {
  id: number;
  product_id: number;
  order_item_id: number | null;
  customer_name: string;
  customer_email: string;
  rating: number;
  review_title: string;
  review_body: string;
  review_images_json: string;
  status: 'pending' | 'approved' | 'rejected';
  verified_purchase: number;
  helpful_count: number;
  admin_reply: string;
  moderation_history_json: string;
  created_at: string;
  updated_at: string;
}

function safeJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function serializePublicReview(r: ReviewRow) {
  return {
    id: r.id,
    product_id: r.product_id,
    customer_name: r.customer_name,
    rating: r.rating,
    review_title: r.review_title,
    review_body: r.review_body,
    review_images: safeJson<string[]>(r.review_images_json, []),
    verified_purchase: Boolean(r.verified_purchase),
    helpful_count: r.helpful_count,
    admin_reply: r.admin_reply,
    created_at: r.created_at,
  };
}

function serializeAdminReview(r: ReviewRow & { product_name?: string; product_slug?: string }) {
  return {
    id: r.id,
    product_id: r.product_id,
    product_name: r.product_name || '',
    product_slug: r.product_slug || '',
    order_item_id: r.order_item_id,
    customer_name: r.customer_name,
    customer_email: r.customer_email,
    rating: r.rating,
    review_title: r.review_title,
    review_body: r.review_body,
    review_images: safeJson<string[]>(r.review_images_json, []),
    status: r.status,
    verified_purchase: Boolean(r.verified_purchase),
    helpful_count: r.helpful_count,
    admin_reply: r.admin_reply,
    moderation_history: safeJson<unknown[]>(r.moderation_history_json, []),
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

export async function getReviewSummaryForProduct(productId: number) {
  const rows = await dbAll<{ rating: number }>(
    `SELECT rating FROM product_reviews WHERE product_id = ? AND status = 'approved'`,
    [productId]
  );

  const breakdown: Record<1 | 2 | 3 | 4 | 5, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let sum = 0;
  for (const r of rows) {
    const star = Math.max(1, Math.min(5, r.rating)) as 1 | 2 | 3 | 4 | 5;
    breakdown[star] += 1;
    sum += star;
  }

  const totalApproved = rows.length;
  const averageRating = totalApproved > 0 ? Number((sum / totalApproved).toFixed(1)) : 0;

  return {
    averageRating,
    totalApproved,
    breakdown,
  };
}

const createReviewSchema = z.object({
  customer_name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  customer_email: z.string().trim().email('Valid email address is required').max(150),
  rating: z.coerce.number().int().min(1).max(5),
  review_title: z.string().trim().min(2, 'Review title is required').max(120),
  review_body: z.string().trim().min(5, 'Review must be at least 5 characters').max(2000),
  review_images: z.array(z.string().trim().min(1)).max(4).optional().default([]),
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

// ---------------- PUBLIC REVIEW ROUTES ----------------

publicReviewRouter.post(
  '/upload-review-image',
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
      res.status(400).json({ success: false, error: 'No image file provided.' });
      return;
    }
    try {
      const result = await processAndSaveFolderImage(req.file.buffer, 'reviews');
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      res.status(400).json({
        success: false,
        error: err instanceof Error ? err.message : 'Image processing failed.',
      });
    }
  }
);

publicReviewRouter.get('/:slug/reviews', async (req, res) => {
  const prod = await dbGet<{ id: number }>(
    'SELECT id FROM products WHERE slug = ? AND is_active = 1',
    [req.params.slug]
  );

  if (!prod) {
    res.status(404).json({ success: false, error: 'Product not found.' });
    return;
  }

  const sort = String(req.query.sort || 'recent');
  let orderBy = 'created_at DESC, id DESC';
  if (sort === 'highest') orderBy = 'rating DESC, created_at DESC';
  else if (sort === 'lowest') orderBy = 'rating ASC, created_at DESC';
  else if (sort === 'helpful') orderBy = 'helpful_count DESC, created_at DESC';

  const rows = await dbAll<ReviewRow>(
    `SELECT * FROM product_reviews
     WHERE product_id = ? AND status = 'approved'
     ORDER BY ${orderBy}`,
    [prod.id]
  );

  res.json({
    success: true,
    data: {
      summary: await getReviewSummaryForProduct(prod.id),
      reviews: rows.map(serializePublicReview),
    },
  });
});

publicReviewRouter.post('/:slug/reviews', async (req, res) => {
  const prod = await dbGet<{ id: number }>(
    'SELECT id FROM products WHERE slug = ? AND is_active = 1',
    [req.params.slug]
  );

  if (!prod) {
    res.status(404).json({ success: false, error: 'Product not found.' });
    return;
  }

  const parsed = createReviewSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message || 'Validation failed.',
    });
    return;
  }

  const d = parsed.data;
  // Verified Purchase is only assigned when backed by an actual order record (none exists in this phase)
  const verifiedPurchase = 0;

  const result = await dbRun(
    `INSERT INTO product_reviews (
      product_id, order_item_id, customer_name, customer_email,
      rating, review_title, review_body, review_images_json,
      status, verified_purchase
    ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
    [
      prod.id,
      d.customer_name,
      d.customer_email.toLowerCase(),
      d.rating,
      d.review_title,
      d.review_body,
      JSON.stringify(d.review_images),
      verifiedPurchase,
    ]
  );

  res.status(201).json({
    success: true,
    data: {
      id: Number(result.lastInsertRowid),
      status: 'pending',
      message: 'Thank you! Your review has been submitted and is awaiting moderation.',
    },
  });
});

publicReviewRouter.post('/:slug/reviews/:id/helpful', async (req, res) => {
  const reviewId = Number(req.params.id);
  const row = await dbGet<{ id: number; helpful_count: number }>(
    "SELECT id, helpful_count FROM product_reviews WHERE id = ? AND status = 'approved'",
    [reviewId]
  );

  if (!row) {
    res.status(404).json({ success: false, error: 'Review not found.' });
    return;
  }

  await dbRun('UPDATE product_reviews SET helpful_count = helpful_count + 1 WHERE id = ?', [
    reviewId,
  ]);

  res.json({ success: true, data: { id: reviewId, helpful_count: row.helpful_count + 1 } });
});

// ---------------- ADMIN REVIEW MODERATION ROUTES ----------------

adminReviewRouter.use(requireAdmin);

adminReviewRouter.get('/', async (req, res) => {
  const statusFilter = String(req.query.status || '').trim();
  const ratingFilter = req.query.rating ? Number(req.query.rating) : null;
  const productIdFilter = req.query.productId ? Number(req.query.productId) : null;
  const q = String(req.query.q || '').trim().toLowerCase();

  const allRows = await dbAll<ReviewRow & { product_name: string; product_slug: string }>(
    `SELECT r.*, p.name as product_name, p.slug as product_slug
     FROM product_reviews r
     JOIN products p ON p.id = r.product_id
     ORDER BY r.created_at DESC, r.id DESC`
  );

  // Stats across all reviews
  let pending = 0;
  let approved = 0;
  let rejected = 0;
  let approvedRatingSum = 0;
  for (const r of allRows) {
    if (r.status === 'pending') pending += 1;
    else if (r.status === 'approved') {
      approved += 1;
      approvedRatingSum += r.rating;
    } else if (r.status === 'rejected') rejected += 1;
  }

  const filtered = allRows.filter((r) => {
    if (statusFilter && r.status !== statusFilter) return false;
    if (ratingFilter && r.rating !== ratingFilter) return false;
    if (productIdFilter && r.product_id !== productIdFilter) return false;
    if (
      q &&
      !r.customer_name.toLowerCase().includes(q) &&
      !r.product_name.toLowerCase().includes(q) &&
      !r.review_title.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  res.json({
    success: true,
    data: {
      stats: {
        total: allRows.length,
        pending,
        approved,
        rejected,
        averageRating: approved > 0 ? Number((approvedRatingSum / approved).toFixed(1)) : 0,
      },
      reviews: filtered.map(serializeAdminReview),
    },
  });
});

const moderateSchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected']).optional(),
  review_title: z.string().trim().min(1).max(120).optional(),
  review_body: z.string().trim().min(1).max(2000).optional(),
  admin_reply: z.string().trim().max(1000).optional(),
});

adminReviewRouter.patch('/:id/moderate', async (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const parsed = moderateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message || 'Invalid moderation payload.',
    });
    return;
  }

  const existing = await dbGet<ReviewRow>('SELECT * FROM product_reviews WHERE id = ?', [id]);
  if (!existing) {
    res.status(404).json({ success: false, error: 'Review not found.' });
    return;
  }

  const d = parsed.data;
  const history = safeJson<unknown[]>(existing.moderation_history_json, []);
  history.push({
    adminEmail: req.admin?.email || 'admin',
    timestamp: new Date().toISOString(),
    changes: d,
  });

  await dbRun(
    `UPDATE product_reviews SET
      status = ?,
      review_title = ?,
      review_body = ?,
      admin_reply = ?,
      moderation_history_json = ?,
      updated_at = datetime('now')
     WHERE id = ?`,
    [
      d.status ?? existing.status,
      d.review_title ?? existing.review_title,
      d.review_body ?? existing.review_body,
      d.admin_reply ?? existing.admin_reply,
      JSON.stringify(history),
      id,
    ]
  );

  const updated = await dbGet<ReviewRow & { product_name: string; product_slug: string }>(
    `SELECT r.*, p.name as product_name, p.slug as product_slug
     FROM product_reviews r JOIN products p ON p.id = r.product_id WHERE r.id = ?`,
    [id]
  );
  if (!updated) {
    res.status(404).json({ success: false, error: 'Review not found.' });
    return;
  }

  res.json({ success: true, data: serializeAdminReview(updated) });
});

adminReviewRouter.post('/bulk', async (req: AuthenticatedRequest, res) => {
  const ids = z.array(z.number().int().positive()).min(1).safeParse(req.body?.ids);
  const status = z.enum(['approved', 'rejected']).safeParse(req.body?.status);
  if (!ids.success || !status.success) {
    res.status(400).json({ success: false, error: 'Valid ids array and status required.' });
    return;
  }

  const placeholders = ids.data.map(() => '?').join(',');
  await dbRun(
    `UPDATE product_reviews SET status = ?, updated_at = datetime('now') WHERE id IN (${placeholders})`,
    [status.data, ...ids.data]
  );

  res.json({ success: true, data: { updatedCount: ids.data.length, status: status.data } });
});

adminReviewRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  await dbRun('DELETE FROM product_reviews WHERE id = ?', [id]);
  res.json({ success: true, data: { id } });
});
