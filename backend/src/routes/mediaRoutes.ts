import { Router } from 'express';
import { dbExec, dbGet } from '../db/adapter.js';

export const publicMediaRouter = Router();

let mediaTableEnsured = false;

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

  await ensureMediaAssetsTable();
  const row = await dbGet<{ mime_type: string; data_base64: string }>(
    'SELECT mime_type, data_base64 FROM media_assets WHERE id = ?',
    [id]
  );

  if (!row) {
    res.status(404).json({ success: false, error: 'Media not found.' });
    return;
  }

  const buf = Buffer.from(row.data_base64, 'base64');
  res.setHeader('Content-Type', row.mime_type || 'image/webp');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.send(buf);
});
