import { Router } from 'express';
import { z } from 'zod';
import { dbAll, dbGet, dbRun } from '../db/adapter.js';
import { requireAdmin } from '../middleware/auth.js';

export const adminColorLibraryRouter = Router();

const colorSchema = z.object({
  name: z.string().trim().min(1, 'Color name is required').max(60),
  hex: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Valid 6-digit HEX code (e.g. #DC2626) is required'),
  display_order: z.coerce.number().int().min(0).optional().default(99),
});

adminColorLibraryRouter.use(requireAdmin);

adminColorLibraryRouter.get('/', async (_req, res) => {
  const rows = await dbAll(
    'SELECT id, name, hex, display_order, created_at FROM color_library ORDER BY display_order ASC, name ASC'
  );
  res.json({ success: true, data: rows });
});

adminColorLibraryRouter.post('/', async (req, res) => {
  const parsed = colorSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message || 'Invalid color data.',
    });
    return;
  }
  const { name, hex, display_order } = parsed.data;
  try {
    const result = await dbRun(
      'INSERT INTO color_library (name, hex, display_order) VALUES (?, ?, ?)',
      [name, hex.toUpperCase(), display_order]
    );
    const created = await dbGet('SELECT * FROM color_library WHERE id = ?', [
      Number(result.lastInsertRowid),
    ]);
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    res.status(400).json({
      success: false,
      error: err instanceof Error ? err.message : 'Color already exists.',
    });
  }
});

adminColorLibraryRouter.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const parsed = colorSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message || 'Invalid color data.',
    });
    return;
  }
  const { name, hex, display_order } = parsed.data;
  await dbRun(
    'UPDATE color_library SET name = ?, hex = ?, display_order = ? WHERE id = ?',
    [name, hex.toUpperCase(), display_order, id]
  );
  const updated = await dbGet('SELECT * FROM color_library WHERE id = ?', [id]);
  if (!updated) {
    res.status(404).json({ success: false, error: 'Color not found.' });
    return;
  }
  res.json({ success: true, data: updated });
});

adminColorLibraryRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const existing = await dbGet<{ id: number; name: string }>(
    'SELECT id, name FROM color_library WHERE id = ?',
    [id]
  );
  if (!existing) {
    res.status(404).json({ success: false, error: 'Color not found.' });
    return;
  }
  const inUse = await dbGet<{ cnt: number | string }>(
    'SELECT COUNT(*) as cnt FROM product_colors WHERE lower(name) = lower(?)',
    [existing.name]
  );
  if (Number(inUse?.cnt || 0) > 0) {
    res.status(400).json({
      success: false,
      error: `Cannot delete "${existing.name}" because it is assigned to existing products.`,
    });
    return;
  }
  await dbRun('DELETE FROM color_library WHERE id = ?', [id]);
  res.json({ success: true, data: { id } });
});
