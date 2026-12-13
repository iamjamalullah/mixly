import { Router } from 'express';
import { z } from 'zod';
import { dbExec, dbGet, dbRun } from '../db/adapter.js';
import { requireAdmin } from '../middleware/auth.js';

export const publicHomepageRouter = Router();
export const adminHomepageRouter = Router();

export interface HomepageSectionConfig {
  id: string;
  title: string;
  subtitle: string;
  source: 'new_arrivals' | 'all_products' | 'featured_only' | 'bestsellers' | 'on_sale' | 'category';
  category_slug?: string;
  layout: 'marquee_rtl' | 'infinite_grid' | 'grid';
  enabled: boolean;
  items_per_page: number;
  scroll_speed_seconds: number;
  display_order: number;
}

export const DEFAULT_HOMEPAGE_SECTIONS: HomepageSectionConfig[] = [
  {
    id: 'new-arrivals',
    title: 'New Arrival',
    subtitle: 'Just Landed',
    source: 'new_arrivals',
    category_slug: '',
    layout: 'marquee_rtl',
    enabled: true,
    items_per_page: 16,
    scroll_speed_seconds: 32,
    display_order: 0,
  },
  {
    id: 'featured-products',
    title: 'Featured Products',
    subtitle: 'Signature Pieces',
    source: 'all_products',
    category_slug: '',
    layout: 'infinite_grid',
    enabled: true,
    items_per_page: 8,
    scroll_speed_seconds: 30,
    display_order: 1,
  },
];

let tableEnsured = false;

async function ensureHomepageSettingsTable(): Promise<void> {
  if (!tableEnsured) {
    await dbExec(`
      CREATE TABLE IF NOT EXISTS homepage_settings (
        id INTEGER PRIMARY KEY,
        sections_json TEXT NOT NULL DEFAULT '[]',
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    tableEnsured = true;
  }

  const existing = await dbGet<{ id: number; sections_json: string }>(
    'SELECT id, sections_json FROM homepage_settings WHERE id = 1'
  );
  if (!existing) {
    await dbRun(
      `INSERT INTO homepage_settings (id, sections_json, updated_at) VALUES (1, ?, datetime('now'))`,
      [JSON.stringify(DEFAULT_HOMEPAGE_SECTIONS)]
    );
  }
}

function parseSections(raw: string): HomepageSectionConfig[] {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_HOMEPAGE_SECTIONS;
    }
    return (parsed as HomepageSectionConfig[])
      .slice()
      .sort((a, b) => Number(a.display_order ?? 0) - Number(b.display_order ?? 0));
  } catch {
    return DEFAULT_HOMEPAGE_SECTIONS;
  }
}

publicHomepageRouter.get('/', async (_req, res) => {
  await ensureHomepageSettingsTable();
  const row = await dbGet<{ sections_json: string; updated_at: string }>(
    'SELECT sections_json, updated_at FROM homepage_settings WHERE id = 1'
  );
  const sections = parseSections(row?.sections_json || '[]').filter((s) => s.enabled);
  res.json({
    success: true,
    data: {
      sections,
      updated_at: row?.updated_at || new Date().toISOString(),
    },
  });
});

const sectionSchema = z.object({
  id: z.string().trim().min(1).max(60),
  title: z.string().trim().min(1).max(100),
  subtitle: z.string().trim().max(120).optional().default(''),
  source: z.enum([
    'new_arrivals',
    'all_products',
    'featured_only',
    'bestsellers',
    'on_sale',
    'category',
  ]),
  category_slug: z.string().trim().max(120).optional().default(''),
  layout: z.enum(['marquee_rtl', 'infinite_grid', 'grid']),
  enabled: z.boolean(),
  items_per_page: z.coerce.number().int().min(2).max(48).default(8),
  scroll_speed_seconds: z.coerce.number().int().min(8).max(120).default(32),
  display_order: z.coerce.number().int().min(0),
});

const updateHomepageSchema = z.object({
  sections: z.array(sectionSchema).min(1).max(12),
});

adminHomepageRouter.use(requireAdmin);

adminHomepageRouter.get('/', async (_req, res) => {
  await ensureHomepageSettingsTable();
  const row = await dbGet<{ sections_json: string; updated_at: string }>(
    'SELECT sections_json, updated_at FROM homepage_settings WHERE id = 1'
  );
  res.json({
    success: true,
    data: {
      sections: parseSections(row?.sections_json || '[]'),
      updated_at: row?.updated_at || new Date().toISOString(),
    },
  });
});

adminHomepageRouter.put('/', async (req, res) => {
  const parsed = updateHomepageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message || 'Invalid homepage settings payload',
    });
    return;
  }

  await ensureHomepageSettingsTable();
  const normalized = parsed.data.sections
    .slice()
    .sort((a, b) => a.display_order - b.display_order)
    .map((s, idx) => ({ ...s, display_order: idx }));

  await dbRun(
    `UPDATE homepage_settings SET sections_json = ?, updated_at = datetime('now') WHERE id = 1`,
    [JSON.stringify(normalized)]
  );

  res.json({
    success: true,
    data: {
      sections: normalized,
      updated_at: new Date().toISOString(),
    },
  });
});
