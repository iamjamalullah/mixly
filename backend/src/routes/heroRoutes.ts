import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../config/env.js';
import { dbAll, dbGet, dbRun, dbTransaction } from '../db/adapter.js';
import { requireAdmin } from '../middleware/auth.js';
import {
  deleteManagedUploadIfUnused,
  isAllowedUploadMime,
  processAndSaveUploadedImage,
} from '../services/imageService.js';

export const publicHeroRouter = Router();
export const adminHeroRouter = Router();

interface HeroSlideRow {
  id: number;
  title: string;
  subtitle: string;
  description: string;
  desktop_image: string;
  mobile_image: string;
  image_alt: string;
  button_text: string;
  button_url: string;
  secondary_button_text: string;
  secondary_button_url: string;
  text_alignment: 'left' | 'center' | 'right';
  text_position:
    | 'top-left'
    | 'top-center'
    | 'top-right'
    | 'center-left'
    | 'center'
    | 'center-right'
    | 'bottom-left'
    | 'bottom-center'
    | 'bottom-right';
  text_color: string;
  overlay_opacity: number;
  image_position: string;
  display_order: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

function serializeSlide(row: HeroSlideRow) {
  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle,
    description: row.description,
    desktop_image: row.desktop_image,
    mobile_image: row.mobile_image,
    image_alt: row.image_alt,
    button_text: row.button_text,
    button_url: row.button_url,
    secondary_button_text: row.secondary_button_text,
    secondary_button_url: row.secondary_button_url,
    text_alignment: row.text_alignment,
    text_position: row.text_position,
    text_color: row.text_color,
    overlay_opacity: Number(row.overlay_opacity),
    image_position: row.image_position,
    display_order: row.display_order,
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function serializePublicSlide(row: HeroSlideRow) {
  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle,
    description: row.description,
    desktop_image: row.desktop_image,
    mobile_image: row.mobile_image,
    image_alt: row.image_alt || row.title,
    button_text: row.button_text,
    button_url: row.button_url,
    secondary_button_text: row.secondary_button_text,
    secondary_button_url: row.secondary_button_url,
    text_alignment: row.text_alignment,
    text_position: row.text_position,
    text_color: row.text_color,
    overlay_opacity: Number(row.overlay_opacity),
    image_position: row.image_position,
    display_order: row.display_order,
  };
}

const textPositionEnum = z.enum([
  'top-left',
  'top-center',
  'top-right',
  'center-left',
  'center',
  'center-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
]);

const heroSlideSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(160, 'Title too long'),
  subtitle: z.string().trim().max(120).optional().default(''),
  description: z.string().trim().max(500).optional().default(''),
  desktop_image: z.string().trim().min(1, 'Desktop image is required').max(500),
  mobile_image: z.string().trim().min(1, 'Mobile image is required').max(500),
  image_alt: z.string().trim().max(200).optional().default(''),
  button_text: z.string().trim().max(60).optional().default(''),
  button_url: z.string().trim().max(300).optional().default(''),
  secondary_button_text: z.string().trim().max(60).optional().default(''),
  secondary_button_url: z.string().trim().max(300).optional().default(''),
  text_alignment: z.enum(['left', 'center', 'right']).optional().default('left'),
  text_position: textPositionEnum.optional().default('bottom-left'),
  text_color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Text color must be a valid 6-digit hex color')
    .optional()
    .default('#FFFFFF'),
  overlay_opacity: z.coerce
    .number()
    .min(0, 'Overlay opacity must be >= 0')
    .max(0.9, 'Overlay opacity must be <= 0.9')
    .optional()
    .default(0.35),
  image_position: z.string().trim().min(1).max(60).optional().default('center center'),
  display_order: z.coerce.number().int().min(0).optional().default(0),
  is_active: z.boolean().optional().default(true),
});

const statusSchema = z.object({
  is_active: z.boolean(),
});

const reorderSchema = z.object({
  orderedIds: z.array(z.number().int().positive()).min(1, 'orderedIds must not be empty'),
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxUploadSizeMb * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedUploadMime(file.mimetype)) {
      cb(new Error('Invalid file type. Allowed formats: JPG, JPEG, PNG, and WebP.'));
      return;
    }
    cb(null, true);
  },
});

async function isImageReferenced(imageUrl: string, excludeSlideId?: number): Promise<boolean> {
  const row = excludeSlideId
    ? await dbGet<{ cnt: number }>(
        'SELECT COUNT(*) as cnt FROM hero_slides WHERE (desktop_image = ? OR mobile_image = ?) AND id != ?',
        [imageUrl, imageUrl, excludeSlideId]
      )
    : await dbGet<{ cnt: number }>(
        'SELECT COUNT(*) as cnt FROM hero_slides WHERE desktop_image = ? OR mobile_image = ?',
        [imageUrl, imageUrl]
      );
  return Number(row?.cnt ?? 0) > 0;
}

// ---------------- PUBLIC ROUTES ----------------

publicHeroRouter.get('/', async (_req, res) => {
  const rows = await dbAll<HeroSlideRow>(
    `SELECT id, title, subtitle, description, desktop_image, mobile_image, image_alt,
            button_text, button_url, secondary_button_text, secondary_button_url,
            text_alignment, text_position, text_color, overlay_opacity, image_position,
            display_order
     FROM hero_slides
     WHERE is_active = 1
     ORDER BY display_order ASC, id ASC`
  );

  res.json({
    success: true,
    data: rows.map(serializePublicSlide),
  });
});

// ---------------- ADMIN ROUTES ----------------

adminHeroRouter.use(requireAdmin);

adminHeroRouter.get('/', async (_req, res) => {
  const rows = await dbAll<HeroSlideRow>(
    'SELECT * FROM hero_slides ORDER BY display_order ASC, id ASC'
  );

  res.json({
    success: true,
    data: rows.map(serializeSlide),
  });
});

adminHeroRouter.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ success: false, error: 'Invalid slide ID.' });
    return;
  }

  const row = await dbGet<HeroSlideRow>('SELECT * FROM hero_slides WHERE id = ?', [id]);

  if (!row) {
    res.status(404).json({ success: false, error: 'Hero slide not found.' });
    return;
  }

  res.json({
    success: true,
    data: serializeSlide(row),
  });
});

adminHeroRouter.post('/', async (req, res) => {
  const parsed = heroSlideSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message || 'Validation failed.',
      details: parsed.error.issues,
    });
    return;
  }

  const data = parsed.data;

  let order = data.display_order;
  if (req.body.display_order === undefined) {
    const maxRow = await dbGet<{ max_order: number }>(
      'SELECT COALESCE(MAX(display_order), -1) as max_order FROM hero_slides'
    );
    order = Number(maxRow?.max_order ?? -1) + 1;
  }

  const result = await dbRun(
    `INSERT INTO hero_slides (
      title, subtitle, description, desktop_image, mobile_image, image_alt,
      button_text, button_url, secondary_button_text, secondary_button_url,
      text_alignment, text_position, text_color, overlay_opacity, image_position,
      display_order, is_active, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
    [
      data.title,
      data.subtitle,
      data.description,
      data.desktop_image,
      data.mobile_image,
      data.image_alt,
      data.button_text,
      data.button_url,
      data.secondary_button_text,
      data.secondary_button_url,
      data.text_alignment,
      data.text_position,
      data.text_color,
      data.overlay_opacity,
      data.image_position,
      order,
      data.is_active ? 1 : 0,
    ]
  );

  const created = await dbGet<HeroSlideRow>('SELECT * FROM hero_slides WHERE id = ?', [
    Number(result.lastInsertRowid),
  ]);
  if (!created) {
    res.status(500).json({ success: false, error: 'Failed to load created slide.' });
    return;
  }

  res.status(201).json({
    success: true,
    data: serializeSlide(created),
  });
});

adminHeroRouter.patch('/reorder', async (req, res) => {
  const parsed = reorderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message || 'Invalid reorder payload.',
    });
    return;
  }

  const { orderedIds } = parsed.data;
  await dbTransaction(async () => {
    for (let index = 0; index < orderedIds.length; index += 1) {
      await dbRun(`UPDATE hero_slides SET display_order = ?, updated_at = datetime('now') WHERE id = ?`, [
        index,
        orderedIds[index],
      ]);
    }
  });

  const rows = await dbAll<HeroSlideRow>(
    'SELECT * FROM hero_slides ORDER BY display_order ASC, id ASC'
  );

  res.json({
    success: true,
    data: rows.map(serializeSlide),
  });
});

adminHeroRouter.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ success: false, error: 'Invalid slide ID.' });
    return;
  }

  const existing = await dbGet<HeroSlideRow>('SELECT * FROM hero_slides WHERE id = ?', [id]);

  if (!existing) {
    res.status(404).json({ success: false, error: 'Hero slide not found.' });
    return;
  }

  const parsed = heroSlideSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message || 'Validation failed.',
      details: parsed.error.issues,
    });
    return;
  }

  const data = parsed.data;

  await dbRun(
    `UPDATE hero_slides SET
      title = ?,
      subtitle = ?,
      description = ?,
      desktop_image = ?,
      mobile_image = ?,
      image_alt = ?,
      button_text = ?,
      button_url = ?,
      secondary_button_text = ?,
      secondary_button_url = ?,
      text_alignment = ?,
      text_position = ?,
      text_color = ?,
      overlay_opacity = ?,
      image_position = ?,
      display_order = ?,
      is_active = ?,
      updated_at = datetime('now')
     WHERE id = ?`,
    [
      data.title,
      data.subtitle,
      data.description,
      data.desktop_image,
      data.mobile_image,
      data.image_alt,
      data.button_text,
      data.button_url,
      data.secondary_button_text,
      data.secondary_button_url,
      data.text_alignment,
      data.text_position,
      data.text_color,
      data.overlay_opacity,
      data.image_position,
      data.display_order,
      data.is_active ? 1 : 0,
      id,
    ]
  );

  if (existing.desktop_image !== data.desktop_image) {
    deleteManagedUploadIfUnused(
      existing.desktop_image,
      await isImageReferenced(existing.desktop_image)
    );
  }
  if (existing.mobile_image !== data.mobile_image) {
    deleteManagedUploadIfUnused(
      existing.mobile_image,
      await isImageReferenced(existing.mobile_image)
    );
  }

  const updated = await dbGet<HeroSlideRow>('SELECT * FROM hero_slides WHERE id = ?', [id]);
  if (!updated) {
    res.status(404).json({ success: false, error: 'Hero slide not found.' });
    return;
  }
  res.json({
    success: true,
    data: serializeSlide(updated),
  });
});

adminHeroRouter.patch('/:id/status', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ success: false, error: 'Invalid slide ID.' });
    return;
  }

  const parsed = statusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message || 'is_active boolean is required.',
    });
    return;
  }

  const existing = await dbGet<{ id: number }>('SELECT id FROM hero_slides WHERE id = ?', [id]);
  if (!existing) {
    res.status(404).json({ success: false, error: 'Hero slide not found.' });
    return;
  }

  await dbRun(`UPDATE hero_slides SET is_active = ?, updated_at = datetime('now') WHERE id = ?`, [
    parsed.data.is_active ? 1 : 0,
    id,
  ]);

  const updated = await dbGet<HeroSlideRow>('SELECT * FROM hero_slides WHERE id = ?', [id]);
  if (!updated) {
    res.status(404).json({ success: false, error: 'Hero slide not found.' });
    return;
  }
  res.json({
    success: true,
    data: serializeSlide(updated),
  });
});

adminHeroRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ success: false, error: 'Invalid slide ID.' });
    return;
  }

  const existing = await dbGet<HeroSlideRow>('SELECT * FROM hero_slides WHERE id = ?', [id]);

  if (!existing) {
    res.status(404).json({ success: false, error: 'Hero slide not found.' });
    return;
  }

  await dbRun('DELETE FROM hero_slides WHERE id = ?', [id]);

  deleteManagedUploadIfUnused(
    existing.desktop_image,
    await isImageReferenced(existing.desktop_image)
  );
  deleteManagedUploadIfUnused(
    existing.mobile_image,
    await isImageReferenced(existing.mobile_image)
  );

  res.json({
    success: true,
    data: { id },
  });
});

adminHeroRouter.post(
  '/upload',
  (req: Request, res: Response, next: NextFunction) => {
    upload.single('image')(req, res, (err: unknown) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          res.status(400).json({
            success: false,
            error: `File exceeds maximum upload size of ${env.maxUploadSizeMb}MB.`,
          });
          return;
        }
        const message = err instanceof Error ? err.message : 'File upload failed.';
        res.status(400).json({ success: false, error: message });
        return;
      }
      next();
    });
  },
  async (req: Request, res: Response) => {
    if (!req.file) {
      res.status(400).json({
        success: false,
        error: 'No image file provided. Please select a JPG, PNG, or WebP image.',
      });
      return;
    }

    const rawVariant = String(req.body.variant || 'desktop').toLowerCase();
    const variant = rawVariant === 'mobile' ? 'mobile' : 'desktop';

    try {
      const processed = await processAndSaveUploadedImage(req.file.buffer, variant);
      res.status(201).json({
        success: true,
        data: {
          ...processed,
          variant,
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Image processing failed.';
      res.status(400).json({ success: false, error: message });
    }
  }
);
