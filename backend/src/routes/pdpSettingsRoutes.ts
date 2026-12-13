import { Router } from 'express';
import { z } from 'zod';
import { dbGet, dbRun } from '../db/adapter.js';
import { requireAdmin } from '../middleware/auth.js';

export const publicPdpRouter = Router();
export const adminPdpRouter = Router();

interface PdpSettingsRow {
  id: number;
  delivery_enabled: number;
  delivery_text: string;
  delivery_subtext: string;
  assurances_json: string;
  store_origin_city?: string;
  default_within_city_shipping?: number;
  default_out_of_city_shipping?: number;
  free_shipping_threshold?: number;
  updated_at: string;
}

interface AssuranceItem {
  id: string;
  title: string;
  description: string;
  icon: string;
  enabled: boolean;
  display_order: number;
}

function safeAssurances(raw: string): AssuranceItem[] {
  try {
    return (JSON.parse(raw) as AssuranceItem[]).sort(
      (a, b) => a.display_order - b.display_order
    );
  } catch {
    return [];
  }
}

publicPdpRouter.get('/', async (_req, res) => {
  const row = await dbGet<PdpSettingsRow>('SELECT * FROM pdp_settings WHERE id = 1');

  if (!row) {
    res.status(404).json({ success: false, error: 'PDP settings not initialized.' });
    return;
  }

  res.json({
    success: true,
    data: {
      delivery_enabled: Boolean(row.delivery_enabled),
      delivery_text: row.delivery_text,
      delivery_subtext: row.delivery_subtext,
      assurances: safeAssurances(row.assurances_json).filter((a) => a.enabled),
      store_origin_city: row.store_origin_city || 'Karachi',
      default_within_city_shipping: Number(row.default_within_city_shipping ?? 150),
      default_out_of_city_shipping: Number(row.default_out_of_city_shipping ?? 250),
      free_shipping_threshold: Number(row.free_shipping_threshold ?? 5000),
    },
  });
});

const assuranceSchema = z.object({
  id: z.string().trim().min(1),
  title: z.string().trim().min(1).max(60),
  description: z.string().trim().max(160),
  icon: z.enum(['shield-check', 'truck', 'headphones', 'lock', 'award', 'refresh-cw']),
  enabled: z.boolean(),
  display_order: z.coerce.number().int().min(0),
});

const updatePdpSchema = z.object({
  delivery_enabled: z.boolean(),
  delivery_text: z.string().trim().max(160),
  delivery_subtext: z.string().trim().max(240),
  assurances: z.array(assuranceSchema).max(6),
  store_origin_city: z.string().trim().min(2).max(80).optional().default('Karachi'),
  default_within_city_shipping: z.coerce.number().min(0).optional().default(150),
  default_out_of_city_shipping: z.coerce.number().min(0).optional().default(250),
  free_shipping_threshold: z.coerce.number().min(0).optional().default(5000),
});

adminPdpRouter.use(requireAdmin);

adminPdpRouter.get('/', async (_req, res) => {
  const row = await dbGet<PdpSettingsRow>('SELECT * FROM pdp_settings WHERE id = 1');

  if (!row) {
    res.status(404).json({ success: false, error: 'PDP settings not initialized.' });
    return;
  }

  res.json({
    success: true,
    data: {
      delivery_enabled: Boolean(row.delivery_enabled),
      delivery_text: row.delivery_text,
      delivery_subtext: row.delivery_subtext,
      assurances: safeAssurances(row.assurances_json),
      store_origin_city: row.store_origin_city || 'Karachi',
      default_within_city_shipping: Number(row.default_within_city_shipping ?? 150),
      default_out_of_city_shipping: Number(row.default_out_of_city_shipping ?? 250),
      free_shipping_threshold: Number(row.free_shipping_threshold ?? 5000),
      updated_at: row.updated_at,
    },
  });
});

adminPdpRouter.put('/', async (req, res) => {
  const parsed = updatePdpSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message || 'Validation failed.',
    });
    return;
  }

  const d = parsed.data;
  await dbRun(
    `UPDATE pdp_settings SET
      delivery_enabled = ?,
      delivery_text = ?,
      delivery_subtext = ?,
      assurances_json = ?,
      store_origin_city = ?,
      default_within_city_shipping = ?,
      default_out_of_city_shipping = ?,
      free_shipping_threshold = ?,
      updated_at = datetime('now')
     WHERE id = 1`,
    [
      d.delivery_enabled ? 1 : 0,
      d.delivery_text,
      d.delivery_subtext,
      JSON.stringify(d.assurances),
      d.store_origin_city,
      d.default_within_city_shipping,
      d.default_out_of_city_shipping,
      d.free_shipping_threshold,
    ]
  );

  const updated = (await dbGet<PdpSettingsRow>('SELECT * FROM pdp_settings WHERE id = 1'))!;

  res.json({
    success: true,
    data: {
      delivery_enabled: Boolean(updated.delivery_enabled),
      delivery_text: updated.delivery_text,
      delivery_subtext: updated.delivery_subtext,
      assurances: safeAssurances(updated.assurances_json),
      store_origin_city: updated.store_origin_city || 'Karachi',
      default_within_city_shipping: Number(updated.default_within_city_shipping ?? 150),
      default_out_of_city_shipping: Number(updated.default_out_of_city_shipping ?? 250),
      free_shipping_threshold: Number(updated.free_shipping_threshold ?? 5000),
      updated_at: updated.updated_at,
    },
  });
});
