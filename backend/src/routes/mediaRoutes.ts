import { Router } from 'express';
import sharp from 'sharp';
import { dbExec, dbGet } from '../db/adapter.js';

export const publicMediaRouter = Router();

let mediaTableEnsured = false;

const ALLOWED_RESIZE_WIDTHS = new Set([200, 400, 640, 800, 1200]);
const RESIZED_CACHE_MAX = 60;
const resizedCache = new Map<string, Buffer>();

export async function ensureMediaAssetsTable(): Promise<void> {
  if (mediaTableEnsured) return;
  await dbExec(`
    CREATE TABLE IF NOT EXISTS media_assets (
      id TEXT PRIMARY KEY,
      mime_type TEXT NOT NULL DEFAULT 'image/webp',
      data_base64 TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  mediaTableEnsured = true;
}

publicMediaRouter.get('/:id', async (req, res) => {
  const id = String(req.params.id || '').trim();
  if (!id || id.includes('/') || id.includes('..')) {
    res.status(400).json({ success: false, error: 'Invalid media ID.' });
    return;
  }

  const rawW = Number(req.query.w);
  const targetWidth = ALLOWED_RESIZE_WIDTHS.has(rawW) ? rawW : null;
  const cacheKey = targetWidth ? `${id}:w=${targetWidth}` : null;

  if (cacheKey && resizedCache.has(cacheKey)) {
    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(resizedCache.get(cacheKey)!);
    return;
  }

  await ensureMediaAssetsTable();
  const row = await dbGet<{ mime_type: string; data_base64: string }>(
    'SELECT mime_type, data_base64 FROM media_assets WHERE id = ?',
    [id]
  );

  if (!row) {
    res.status(404).json({ success: false, error: 'Media not found.' });
    return;
  }

  const rawBuf = Buffer.from(row.data_base64, 'base64');

  if (targetWidth) {
    try {
      const quality = targetWidth <= 400 ? 78 : 82;
      const outBuf = await sharp(rawBuf)
        .rotate()
        .resize({ width: targetWidth, withoutEnlargement: true })
        .webp({ quality })
        .toBuffer();

      if (resizedCache.size >= RESIZED_CACHE_MAX) {
        const oldestKey = resizedCache.keys().next().value;
        if (oldestKey) resizedCache.delete(oldestKey);
      }
      resizedCache.set(cacheKey!, outBuf);

      res.setHeader('Content-Type', 'image/webp');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.send(outBuf);
      return;
    } catch {
      // Fallback to original buffer if sharp cannot decode
    }
  }

  res.setHeader('Content-Type', row.mime_type || 'image/webp');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.send(rawBuf);
});
