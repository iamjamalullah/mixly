import { Router } from 'express';
import { z } from 'zod';
import { dbAll, dbGet, dbRun } from '../db/adapter.js';

export const cartRouter = Router();

interface VariantJoinRow {
  variant_id: number;
  product_id: number;
  product_name: string;
  product_slug: string;
  color_name: string;
  color_hex: string;
  size_name: string;
  sku: string;
  regular_price: number;
  sale_price: number | null;
  stock_quantity: number;
  variant_active: number;
  product_active: number;
}

const addToCartSchema = z.object({
  sessionId: z.string().trim().min(4).max(120),
  variantId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(20).optional().default(1),
});

cartRouter.get('/', async (req, res) => {
  const sessionId = String(req.query.sessionId || '').trim();
  if (!sessionId) {
    res.json({ success: true, data: { items: [], subtotal: 0, totalItems: 0 } });
    return;
  }

  const rows = await dbAll<{
    id: number;
    product_id: number;
    variant_id: number;
    color_name: string;
    size_name: string;
    sku: string;
    unit_price: number;
    quantity: number;
    product_name: string;
    product_slug: string;
    stock_quantity: number;
    regular_price: number;
    sale_price: number | null;
    shipping_within_city: number | null;
    shipping_out_of_city: number | null;
    image_url: string | null;
  }>(
    `SELECT ci.id, ci.product_id, ci.variant_id, ci.color_name, ci.size_name, ci.sku,
            ci.unit_price, ci.quantity, p.name as product_name, p.slug as product_slug,
            p.shipping_within_city, p.shipping_out_of_city,
            pv.stock_quantity, pv.regular_price, pv.sale_price,
            COALESCE(NULLIF(pv.image_url, ''), (SELECT pi.image_url FROM product_images pi
             WHERE pi.product_id = p.id AND (pi.color_id = pv.color_id OR pi.color_id IS NULL)
             ORDER BY pi.is_primary DESC, pi.display_order ASC LIMIT 1)) as image_url
     FROM cart_items ci
     JOIN products p ON p.id = ci.product_id
     JOIN product_variants pv ON pv.id = ci.variant_id
     WHERE ci.session_id = ?
     ORDER BY ci.created_at DESC`,
    [sessionId]
  );

  const items = rows.map((r) => {
    const authoritativePrice = r.sale_price !== null ? Number(r.sale_price) : Number(r.regular_price);
    return {
      ...r,
      unit_price: authoritativePrice,
      line_total: authoritativePrice * r.quantity,
    };
  });

  const subtotal = items.reduce((sum, i) => sum + i.line_total, 0);
  const totalItems = items.reduce((sum, i) => sum + i.quantity, 0);

  res.json({ success: true, data: { items, subtotal, totalItems } });
});

cartRouter.post('/items', async (req, res) => {
  const parsed = addToCartSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message || 'Invalid cart request.',
    });
    return;
  }

  const { sessionId, variantId, quantity } = parsed.data;

  const variant = await dbGet<VariantJoinRow>(
    `SELECT pv.id as variant_id, pv.product_id, p.name as product_name, p.slug as product_slug,
            pc.name as color_name, pc.hex as color_hex, ps.name as size_name,
            pv.sku, pv.regular_price, pv.sale_price, pv.stock_quantity,
            pv.is_active as variant_active, p.is_active as product_active
     FROM product_variants pv
     JOIN products p ON p.id = pv.product_id
     JOIN product_colors pc ON pc.id = pv.color_id
     JOIN product_sizes ps ON ps.id = pv.size_id
     WHERE pv.id = ?`,
    [variantId]
  );

  if (!variant || !variant.variant_active || !variant.product_active) {
    res.status(404).json({ success: false, error: 'Selected product variant is unavailable.' });
    return;
  }

  const existing = await dbGet<{ id: number; quantity: number }>(
    'SELECT id, quantity FROM cart_items WHERE session_id = ? AND variant_id = ?',
    [sessionId, variantId]
  );

  const newQuantity = (existing?.quantity || 0) + quantity;
  if (variant.stock_quantity < newQuantity) {
    res.status(400).json({
      success: false,
      error:
        variant.stock_quantity === 0
          ? 'This color and size combination is out of stock.'
          : `Only ${variant.stock_quantity} unit(s) available in stock for ${variant.color_name} / ${variant.size_name}.`,
    });
    return;
  }

  // Authoritative server-calculated price (never trust frontend price)
  const unitPrice =
    variant.sale_price !== null ? Number(variant.sale_price) : Number(variant.regular_price);

  if (existing) {
    await dbRun(
      `UPDATE cart_items SET quantity = ?, unit_price = ?, updated_at = datetime('now') WHERE id = ?`,
      [newQuantity, unitPrice, existing.id]
    );
  } else {
    await dbRun(
      `INSERT INTO cart_items (session_id, product_id, variant_id, color_name, size_name, sku, unit_price, quantity)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        sessionId,
        variant.product_id,
        variant.variant_id,
        variant.color_name,
        variant.size_name,
        variant.sku,
        unitPrice,
        quantity,
      ]
    );
  }

  res.status(201).json({
    success: true,
    data: {
      variant_id: variant.variant_id,
      sku: variant.sku,
      color_name: variant.color_name,
      size_name: variant.size_name,
      unit_price: unitPrice,
      quantity: newQuantity,
    },
  });
});

cartRouter.patch('/items/:id', async (req, res) => {
  const id = Number(req.params.id);
  const quantity = Number(req.body?.quantity);
  if (!Number.isInteger(quantity) || quantity < 1) {
    res.status(400).json({ success: false, error: 'Valid quantity >= 1 is required.' });
    return;
  }

  const row = await dbGet<{ id: number; stock_quantity: number }>(
    `SELECT ci.id, pv.stock_quantity FROM cart_items ci
     JOIN product_variants pv ON pv.id = ci.variant_id WHERE ci.id = ?`,
    [id]
  );

  if (!row) {
    res.status(404).json({ success: false, error: 'Cart item not found.' });
    return;
  }
  if (row.stock_quantity < quantity) {
    res.status(400).json({ success: false, error: `Only ${row.stock_quantity} available in stock.` });
    return;
  }

  await dbRun(`UPDATE cart_items SET quantity = ?, updated_at = datetime('now') WHERE id = ?`, [
    quantity,
    id,
  ]);
  res.json({ success: true, data: { id, quantity } });
});

cartRouter.delete('/items/:id', async (req, res) => {
  const id = Number(req.params.id);
  await dbRun('DELETE FROM cart_items WHERE id = ?', [id]);
  res.json({ success: true, data: { id } });
});
