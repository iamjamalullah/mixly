import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../config/env.js';
import { dbAll, dbGet, dbRun, dbTransaction } from '../db/adapter.js';
import { requireAdmin } from '../middleware/auth.js';
import {
  mapChannelToOrderAcquisition,
  recordOrderAttribution,
  syncOrderStatusToAnalytics,
} from '../services/analyticsService.js';
import { isAllowedUploadMime, processAndSaveFolderImage } from '../services/imageService.js';

export const publicOrderRouter = Router();
export const adminOrderRouter = Router();

export const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'processing',
  'packed',
  'shipped',
  'in_transit',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'returned',
  'failed_delivery',
] as const;

interface OrderRow {
  id: number;
  order_number: string;
  tracking_token: string;
  idempotency_key: string;
  session_id: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  city: string;
  shipping_address: string;
  order_notes: string;
  items_json: string;
  payment_method: string;
  payment_channel: string;
  payment_plan: string;
  payment_screenshot: string;
  amount_paid: number;
  subtotal: number;
  shipping_fee: number;
  discount: number;
  total: number;
  cod_balance: number;
  status: string;
  is_active: number;
  delivery_courier: string;
  tracking_number: string;
  admin_notes: string;
  status_history_json: string;
  acquisition_source: string;
  created_at: string;
  updated_at: string;
}

interface OrderItemSnapshot {
  product_id: number;
  variant_id: number;
  product_name: string;
  product_slug: string;
  color_name: string;
  design_name: string;
  size_name: string;
  sku: string;
  image_url: string | null;
  unit_price: number;
  quantity: number;
  line_total: number;
}

interface StatusHistoryEntry {
  status: string;
  note: string;
  timestamp: string;
  actor: string;
}

function safeJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function serializeOrder(row: OrderRow) {
  return {
    id: row.id,
    order_number: row.order_number,
    tracking_token: row.tracking_token,
    customer_name: row.customer_name,
    customer_phone: row.customer_phone,
    customer_email: row.customer_email,
    city: row.city,
    shipping_address: row.shipping_address,
    order_notes: row.order_notes,
    items: safeJson<OrderItemSnapshot[]>(row.items_json, []),
    payment_method: row.payment_method,
    payment_channel: row.payment_channel,
    payment_plan: row.payment_plan,
    payment_screenshot: row.payment_screenshot,
    amount_paid: Number(row.amount_paid),
    subtotal: Number(row.subtotal),
    shipping_fee: Number(row.shipping_fee),
    discount: Number(row.discount),
    total: Number(row.total),
    cod_balance: Number(row.cod_balance),
    status: row.status,
    is_active: Boolean(row.is_active),
    delivery_courier: row.delivery_courier,
    tracking_number: row.tracking_number,
    admin_notes: row.admin_notes,
    status_history: safeJson<StatusHistoryEntry[]>(row.status_history_json, []),
    acquisition_source: row.acquisition_source || 'Unattributed',
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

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

// ---------------- PUBLIC CHECKOUT & TRACKING ----------------

publicOrderRouter.post('/upload-receipt', (req: Request, res: Response, next: NextFunction) => {
  upload.single('image')(req, res, async (err: unknown) => {
    if (err) {
      res.status(400).json({
        success: false,
        error: err instanceof Error ? err.message : 'Invalid receipt upload.',
      });
      return;
    }
    if (!req.file) {
      res.status(400).json({ success: false, error: 'Receipt image is required.' });
      return;
    }
    try {
      const saved = await processAndSaveFolderImage(req.file.buffer, 'receipts');
      res.status(201).json({ success: true, data: { url: saved.url } });
    } catch (processErr) {
      next(processErr);
    }
  });
});

const createOrderSchema = z.object({
  idempotencyKey: z.string().trim().min(6).max(120),
  sessionId: z.string().trim().min(4).max(120),
  customerName: z.string().trim().min(2, 'Full name is required').max(120),
  customerPhone: z.string().trim().min(7, 'Valid phone number is required').max(30),
  customerEmail: z.string().trim().max(120).optional().default(''),
  city: z.string().trim().min(2, 'City is required').max(80),
  shippingAddress: z.string().trim().min(5, 'Shipping address is required').max(400),
  orderNotes: z.string().trim().max(400).optional().default(''),
  paymentMethod: z.enum(['COD', 'Direct Transfer']).optional().default('COD'),
  paymentChannel: z.string().trim().max(60).optional().default(''),
  paymentPlan: z.enum(['', 'full', 'half']).optional().default(''),
  paymentScreenshot: z.string().trim().max(500).optional().default(''),
  acquisitionSource: z.string().trim().max(60).optional().default('Direct Traffic'),
  visitorId: z.string().trim().max(120).optional().default(''),
  analyticsSessionId: z.string().trim().max(120).optional().default(''),
  isTest: z.boolean().optional().default(false),
});

publicOrderRouter.post('/', async (req, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message || 'Invalid checkout fields.',
    });
    return;
  }

  const d = parsed.data;

  // Idempotency protection against double submission
  const existingByIdem = await dbGet<OrderRow>(
    'SELECT * FROM orders WHERE idempotency_key = ?',
    [d.idempotencyKey]
  );
  if (existingByIdem) {
    res.json({ success: true, data: serializeOrder(existingByIdem) });
    return;
  }

  try {
    const createdOrderId = await dbTransaction(async () => {
      const cartRows = await dbAll<{
        cart_item_id: number;
        product_id: number;
        variant_id: number;
        quantity: number;
        product_name: string;
        product_slug: string;
        color_name: string;
        design_name: string;
        size_name: string;
        sku: string;
        regular_price: number;
        sale_price: number | null;
        stock_quantity: number;
        variant_active: number;
        product_active: number;
        shipping_within_city: number | null;
        shipping_out_of_city: number | null;
        image_url: string | null;
      }>(
        `SELECT ci.id as cart_item_id, ci.product_id, ci.variant_id, ci.quantity,
                p.name as product_name, p.slug as product_slug,
                p.shipping_within_city, p.shipping_out_of_city,
                pc.name as color_name, COALESCE(pv.design_name, '') as design_name,
                ps.name as size_name, pv.sku, pv.regular_price, pv.sale_price,
                pv.stock_quantity, pv.is_active as variant_active, p.is_active as product_active,
                COALESCE(NULLIF(pv.image_url, ''), (SELECT pi.image_url FROM product_images pi
                  WHERE pi.product_id = p.id AND (pi.color_id = pv.color_id OR pi.color_id IS NULL)
                  ORDER BY pi.is_primary DESC, pi.display_order ASC LIMIT 1)) as image_url
         FROM cart_items ci
         JOIN products p ON p.id = ci.product_id
         JOIN product_variants pv ON pv.id = ci.variant_id
         JOIN product_colors pc ON pc.id = pv.color_id
         JOIN product_sizes ps ON ps.id = pv.size_id
         WHERE ci.session_id = ?`,
        [d.sessionId]
      );

      if (cartRows.length === 0) {
        throw new Error('Your shopping bag is empty.');
      }

      const items: OrderItemSnapshot[] = [];
      let subtotal = 0;

      for (const row of cartRows) {
        if (!row.variant_active || !row.product_active) {
          throw new Error(`"${row.product_name}" is no longer available.`);
        }
        if (row.stock_quantity < row.quantity) {
          throw new Error(
            `Only ${row.stock_quantity} left in stock for "${row.product_name}" (${row.sku}).`
          );
        }

        const unitPrice =
          row.sale_price !== null ? Number(row.sale_price) : Number(row.regular_price);
        const lineTotal = unitPrice * row.quantity;
        subtotal += lineTotal;

        items.push({
          product_id: row.product_id,
          variant_id: row.variant_id,
          product_name: row.product_name,
          product_slug: row.product_slug,
          color_name: row.color_name,
          design_name: row.design_name,
          size_name: row.size_name,
          sku: row.sku,
          image_url: row.image_url,
          unit_price: unitPrice,
          quantity: row.quantity,
          line_total: lineTotal,
        });

        await dbRun(
          'UPDATE product_variants SET stock_quantity = stock_quantity - ? WHERE id = ?',
          [row.quantity, row.variant_id]
        );
      }

      const shippingSettings = await dbGet<{
        store_origin_city?: string;
        default_within_city_shipping?: number;
        default_out_of_city_shipping?: number;
        free_shipping_threshold?: number;
      }>('SELECT store_origin_city, default_within_city_shipping, default_out_of_city_shipping, free_shipping_threshold FROM pdp_settings WHERE id = 1');

      const originCity = (shippingSettings?.store_origin_city || 'Karachi').trim().toLowerCase();
      const isWithinCity = d.city.trim().toLowerCase() === originCity;
      const defaultWithin = Number(shippingSettings?.default_within_city_shipping ?? 150);
      const defaultOut = Number(shippingSettings?.default_out_of_city_shipping ?? 250);
      const freeThreshold = Number(shippingSettings?.free_shipping_threshold ?? 5000);

      let shippingFee = 0;
      if (freeThreshold <= 0 || subtotal < freeThreshold) {
        shippingFee = cartRows.reduce((maxFee, row) => {
          const itemFee = isWithinCity
            ? row.shipping_within_city !== null && row.shipping_within_city !== undefined
              ? Number(row.shipping_within_city)
              : defaultWithin
            : row.shipping_out_of_city !== null && row.shipping_out_of_city !== undefined
            ? Number(row.shipping_out_of_city)
            : defaultOut;
          return Math.max(maxFee, itemFee);
        }, 0);
      }
      let discount = 0;
      if (d.paymentMethod === 'Direct Transfer') {
        if (d.paymentPlan === 'full') discount = Math.round(subtotal * 0.1);
        else if (d.paymentPlan === 'half') discount = Math.round(subtotal * 0.05);
      }
      const total = Math.max(0, subtotal + shippingFee - discount);
      const codBalance = total;

      // Atomic sequential order number: SS-YYYY-000001
      const year = new Date().getFullYear();
      await dbRun(
        'INSERT OR IGNORE INTO order_sequences (year, last_seq) VALUES (?, 0)',
        [year]
      );
      await dbRun(
        'UPDATE order_sequences SET last_seq = last_seq + 1 WHERE year = ?',
        [year]
      );
      const seqRow = await dbGet<{ last_seq: number }>(
        'SELECT last_seq FROM order_sequences WHERE year = ?',
        [year]
      );
      const seq = Number(seqRow?.last_seq || 1);
      const orderNumber = `SS-${year}-${String(seq).padStart(6, '0')}`;
      const trackingToken = `TRK-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

      const initialHistory: StatusHistoryEntry[] = [
        {
          status: 'pending',
          note:
            d.paymentMethod === 'Direct Transfer'
              ? `Order placed via Direct Transfer (${d.paymentChannel || 'Bank/Wallet'})`
              : 'Order placed via Cash on Delivery (COD)',
          timestamp: new Date().toISOString(),
          actor: 'Customer',
        },
      ];

      const insertRes = await dbRun(
        `INSERT INTO orders (
          order_number, tracking_token, idempotency_key, session_id,
          customer_name, customer_phone, customer_email, city, shipping_address, order_notes,
          items_json, payment_method, payment_channel, payment_plan, payment_screenshot,
          amount_paid, subtotal, shipping_fee, discount, total, cod_balance,
          status, is_active, delivery_courier, tracking_number, admin_notes, status_history_json,
          acquisition_source
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 1, 'Manual', '', '', ?, ?)`,
        [
          orderNumber,
          trackingToken,
          d.idempotencyKey,
          d.sessionId,
          d.customerName,
          d.customerPhone,
          d.customerEmail,
          d.city,
          d.shippingAddress,
          d.orderNotes,
          JSON.stringify(items),
          d.paymentMethod,
          d.paymentChannel,
          d.paymentPlan,
          d.paymentScreenshot,
          0,
          subtotal,
          shippingFee,
          discount,
          total,
          codBalance,
          JSON.stringify(initialHistory),
          d.acquisitionSource || 'Direct Traffic',
        ]
      );

      await dbRun('DELETE FROM cart_items WHERE session_id = ?', [d.sessionId]);
      return Number(insertRes.lastInsertRowid);
    });

    const created = await dbGet<OrderRow>('SELECT * FROM orders WHERE id = ?', [createdOrderId]);
    if (!created) {
      res.status(500).json({ success: false, error: 'Failed to load created order.' });
      return;
    }

    try {
      const orderItems = safeJson<OrderItemSnapshot[]>(created.items_json, []).map((it) => ({
        product_id: it.product_id,
        product_name: it.product_name,
        quantity: it.quantity,
        line_total: it.line_total,
      }));
      const attr = await recordOrderAttribution({
        orderId: created.id,
        orderNumber: created.order_number,
        visitorId: d.visitorId || undefined,
        sessionId: d.analyticsSessionId || undefined,
        fallbackSource: d.acquisitionSource === 'Direct Traffic' ? 'Direct' : d.acquisitionSource,
        orderValue: Number(created.total),
        paymentMethod: created.payment_method,
        isTest: d.isTest,
        items: orderItems,
        req,
      });
      const mappedSrc = mapChannelToOrderAcquisition(attr.lastNonDirectSource);
      if (mappedSrc && mappedSrc !== created.acquisition_source) {
        await dbRun('UPDATE orders SET acquisition_source = ? WHERE id = ?', [mappedSrc, created.id]);
        created.acquisition_source = mappedSrc;
      }
    } catch {
      // Analytics attribution must never break checkout
    }

    res.status(201).json({ success: true, data: serializeOrder(created) });
  } catch (err) {
    res.status(400).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to place order.',
    });
  }
});

publicOrderRouter.get('/track', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) {
    res.status(400).json({ success: false, error: 'Order number or tracking token is required.' });
    return;
  }

  const row = await dbGet<OrderRow>(
    `SELECT * FROM orders
     WHERE lower(order_number) = lower(?)
        OR lower(tracking_token) = lower(?)
        OR lower(tracking_number) = lower(?)
        OR customer_phone = ?
     ORDER BY id DESC LIMIT 1`,
    [q, q, q, q]
  );

  if (!row) {
    res.status(404).json({ success: false, error: `No order found matching "${q}".` });
    return;
  }

  const serialized = serializeOrder(row);
  res.json({
    success: true,
    data: {
      order_number: serialized.order_number,
      tracking_token: serialized.tracking_token,
      customer_name: serialized.customer_name,
      city: serialized.city,
      status: serialized.status,
      is_active: serialized.is_active,
      delivery_courier: serialized.delivery_courier,
      tracking_number: serialized.tracking_number,
      payment_method: serialized.payment_method,
      subtotal: serialized.subtotal,
      shipping_fee: serialized.shipping_fee,
      discount: serialized.discount,
      total: serialized.total,
      amount_paid: serialized.amount_paid,
      cod_balance: serialized.cod_balance,
      items: serialized.items,
      status_history: serialized.status_history,
      created_at: serialized.created_at,
      updated_at: serialized.updated_at,
    },
  });
});

// ---------------- ADMIN ORDER MANAGEMENT ----------------

adminOrderRouter.use(requireAdmin);

adminOrderRouter.get('/', async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(100, Math.max(10, Number(req.query.limit || 50)));
  const offset = (page - 1) * limit;
  const statusFilter = String(req.query.status || '').trim();
  const activeFilter = String(req.query.active || '').trim();
  const dateRange = String(req.query.dateRange || 'all').trim();
  const paymentFilter = String(req.query.payment || 'all').trim();
  const sourceFilter = String(req.query.source || 'all').trim();
  const sortMode = String(req.query.sort || 'newest').trim();
  const q = String(req.query.q || '').trim().toLowerCase();

  const allRows = await dbAll<OrderRow>('SELECT * FROM orders ORDER BY id DESC');

  const ATTRIBUTION_KEYS = [
    'Instagram',
    'Facebook',
    'Google',
    'Paid Ads',
    'Direct Traffic',
    'WhatsApp',
    'Unattributed',
  ] as const;

  const attribution: Record<string, { count: number; revenue: number }> = {};
  for (const key of ATTRIBUTION_KEYS) {
    attribution[key] = { count: 0, revenue: 0 };
  }

  for (const row of allRows) {
    if (row.status === 'cancelled' || row.status === 'returned' || row.status === 'failed_delivery') {
      continue;
    }
    const rawSrc = (row.acquisition_source || 'Unattributed').trim();
    const matchedKey =
      ATTRIBUTION_KEYS.find((k) => k.toLowerCase() === rawSrc.toLowerCase()) || 'Unattributed';
    attribution[matchedKey].count += 1;
    attribution[matchedKey].revenue += Number(row.total);
  }

  const stats = {
    totalOrders: allRows.length,
    activeOrders: allRows.filter((o) => o.is_active === 1).length,
    pendingOrders: allRows.filter((o) => o.status === 'pending').length,
    approvedOrders: allRows.filter((o) => o.status === 'confirmed').length,
    processingOrders: allRows.filter((o) => o.status === 'processing').length,
    readyDispatchOrders: allRows.filter((o) => o.status === 'packed').length,
    dispatchedOrders: allRows.filter((o) =>
      ['shipped', 'in_transit', 'out_for_delivery'].includes(o.status)
    ).length,
    deliveredOrders: allRows.filter((o) => o.status === 'delivered').length,
    cancelledOrders: allRows.filter((o) => o.status === 'cancelled').length,
    returnedOrders: allRows.filter((o) =>
      ['returned', 'failed_delivery'].includes(o.status)
    ).length,
    totalRevenue: allRows
      .filter((o) => o.status !== 'cancelled' && o.status !== 'returned')
      .reduce((sum, o) => sum + Number(o.total), 0),
    codPending: allRows
      .filter((o) => o.status !== 'cancelled' && o.status !== 'delivered')
      .reduce((sum, o) => sum + Number(o.cod_balance), 0),
    attribution,
  };

  let filtered = allRows;
  if (statusFilter && statusFilter !== 'all') {
    if (statusFilter === 'dispatched_group') {
      filtered = filtered.filter((o) =>
        ['shipped', 'in_transit', 'out_for_delivery'].includes(o.status)
      );
    } else if (statusFilter === 'returned_group') {
      filtered = filtered.filter((o) =>
        ['returned', 'failed_delivery'].includes(o.status)
      );
    } else {
      filtered = filtered.filter((o) => o.status === statusFilter);
    }
  }
  if (activeFilter === 'true') {
    filtered = filtered.filter((o) => o.is_active === 1);
  } else if (activeFilter === 'false') {
    filtered = filtered.filter((o) => o.is_active === 0);
  }
  if (paymentFilter && paymentFilter !== 'all') {
    filtered = filtered.filter((o) => o.payment_method === paymentFilter);
  }
  if (sourceFilter && sourceFilter !== 'all') {
    filtered = filtered.filter(
      (o) => (o.acquisition_source || 'Unattributed').toLowerCase() === sourceFilter.toLowerCase()
    );
  }
  if (dateRange && dateRange !== 'all') {
    const now = Date.now();
    const cutoffMs =
      dateRange === 'today'
        ? 24 * 60 * 60 * 1000
        : dateRange === '7d'
        ? 7 * 24 * 60 * 60 * 1000
        : dateRange === '30d'
        ? 30 * 24 * 60 * 60 * 1000
        : 0;
    if (cutoffMs > 0) {
      filtered = filtered.filter((o) => {
        const ts = new Date(o.created_at).getTime();
        return Number.isFinite(ts) && now - ts <= cutoffMs;
      });
    }
  }
  if (q) {
    filtered = filtered.filter(
      (o) =>
        o.order_number.toLowerCase().includes(q) ||
        o.tracking_token.toLowerCase().includes(q) ||
        o.tracking_number.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.customer_phone.toLowerCase().includes(q) ||
        o.city.toLowerCase().includes(q)
    );
  }

  if (sortMode === 'oldest') {
    filtered = [...filtered].sort((a, b) => a.id - b.id);
  } else if (sortMode === 'highest') {
    filtered = [...filtered].sort((a, b) => Number(b.total) - Number(a.total));
  }

  const paged = filtered.slice(offset, offset + limit).map(serializeOrder);

  res.json({
    success: true,
    data: {
      orders: paged,
      pagination: {
        page,
        limit,
        total: filtered.length,
        totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
      },
      stats,
    },
  });
});

const patchOrderSchema = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  is_active: z.boolean().optional(),
  delivery_courier: z.string().trim().max(60).optional(),
  tracking_number: z.string().trim().max(100).optional(),
  amount_paid: z.coerce.number().min(0).optional(),
  admin_notes: z.string().trim().max(500).optional(),
  history_note: z.string().trim().max(300).optional(),
});

adminOrderRouter.patch('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const parsed = patchOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message || 'Invalid order update.',
    });
    return;
  }

  const existing = await dbGet<OrderRow>('SELECT * FROM orders WHERE id = ?', [id]);
  if (!existing) {
    res.status(404).json({ success: false, error: 'Order not found.' });
    return;
  }

  const d = parsed.data;
  const nextStatus = d.status ?? existing.status;
  const nextActive = d.is_active !== undefined ? (d.is_active ? 1 : 0) : existing.is_active;
  const nextCourier = d.delivery_courier ?? existing.delivery_courier;
  const nextTracking = d.tracking_number ?? existing.tracking_number;
  const nextAmountPaid =
    d.amount_paid !== undefined ? d.amount_paid : Number(existing.amount_paid);
  const nextCodBalance = Math.max(0, Number(existing.total) - nextAmountPaid);
  const nextAdminNotes = d.admin_notes ?? existing.admin_notes;

  const history = safeJson<StatusHistoryEntry[]>(existing.status_history_json, []);
  if (d.status && d.status !== existing.status) {
    history.push({
      status: d.status,
      note:
        d.history_note ||
        (d.tracking_number ? `Courier: ${nextCourier} (${nextTracking})` : `Status updated to ${d.status}`),
      timestamp: new Date().toISOString(),
      actor: 'Admin',
    });
  } else if (d.is_active !== undefined && nextActive !== existing.is_active) {
    history.push({
      status: nextStatus,
      note: nextActive ? 'Order activated by Admin' : 'Order deactivated by Admin',
      timestamp: new Date().toISOString(),
      actor: 'Admin',
    });
  }

  await dbTransaction(async () => {
    // Restore variant stock if order transitions to cancelled from non-cancelled
    if (nextStatus === 'cancelled' && existing.status !== 'cancelled') {
      const items = safeJson<OrderItemSnapshot[]>(existing.items_json, []);
      for (const item of items) {
        await dbRun(
          'UPDATE product_variants SET stock_quantity = stock_quantity + ? WHERE id = ?',
          [item.quantity, item.variant_id]
        );
      }
    }

    await dbRun(
      `UPDATE orders SET
        status = ?, is_active = ?, delivery_courier = ?, tracking_number = ?,
        amount_paid = ?, cod_balance = ?, admin_notes = ?, status_history_json = ?,
        updated_at = datetime('now')
       WHERE id = ?`,
      [
        nextStatus,
        nextActive,
        nextCourier,
        nextTracking,
        nextAmountPaid,
        nextCodBalance,
        nextAdminNotes,
        JSON.stringify(history),
        id,
      ]
    );
    if (nextStatus && nextStatus !== existing.status) {
      try {
        await syncOrderStatusToAnalytics({
          orderId: existing.id,
          orderNumber: existing.order_number,
          newStatus: nextStatus,
          orderValue: Number(existing.total),
          paymentVerified: Number(existing.amount_paid) > 0,
        });
      } catch {
        // Never block bulk order update
      }
    }
  });

  const updated = await dbGet<OrderRow>('SELECT * FROM orders WHERE id = ?', [id]);
  if (updated) {
    try {
      await syncOrderStatusToAnalytics({
        orderId: updated.id,
        orderNumber: updated.order_number,
        newStatus: updated.status,
        orderValue: Number(updated.total),
        paymentVerified: Number(updated.amount_paid) > 0,
      });
    } catch {
      // Never block order status update
    }
  }
  res.json({ success: true, data: serializeOrder(updated!) });
});

adminOrderRouter.post('/bulk', async (req, res) => {
  const orderIds = Array.isArray(req.body?.orderIds)
    ? req.body.orderIds.map((x: unknown) => Number(x)).filter((n: number) => n > 0)
    : [];
  if (orderIds.length === 0) {
    res.status(400).json({ success: false, error: 'Select at least one order.' });
    return;
  }

  const nextStatus = typeof req.body?.status === 'string' ? req.body.status : undefined;
  const nextActive =
    typeof req.body?.is_active === 'boolean' ? req.body.is_active : undefined;

  for (const id of orderIds) {
    const existing = await dbGet<OrderRow>('SELECT * FROM orders WHERE id = ?', [id]);
    if (!existing) continue;
    const history = safeJson<StatusHistoryEntry[]>(existing.status_history_json, []);
    if (nextStatus && nextStatus !== existing.status) {
      history.push({
        status: nextStatus,
        note: `Bulk status update to ${nextStatus}`,
        timestamp: new Date().toISOString(),
        actor: 'Admin',
      });
    }
    await dbRun(
      `UPDATE orders SET
        status = ?, is_active = ?, status_history_json = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [
        nextStatus ?? existing.status,
        nextActive !== undefined ? (nextActive ? 1 : 0) : existing.is_active,
        JSON.stringify(history),
        id,
      ]
    );
    if (nextStatus && nextStatus !== existing.status) {
      try {
        await syncOrderStatusToAnalytics({
          orderId: existing.id,
          orderNumber: existing.order_number,
          newStatus: nextStatus,
          orderValue: Number(existing.total),
          paymentVerified: Number(existing.amount_paid) > 0,
        });
      } catch {
        // Never block bulk order update
      }
    }
  }

  res.json({ success: true, data: { updatedCount: orderIds.length } });
});

adminOrderRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const existing = await dbGet<{ id: number }>('SELECT id FROM orders WHERE id = ?', [id]);
  if (!existing) {
    res.status(404).json({ success: false, error: 'Order not found.' });
    return;
  }
  await dbRun('DELETE FROM orders WHERE id = ?', [id]);
  res.json({ success: true, data: { id } });
});
