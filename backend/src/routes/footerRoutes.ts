import { Router } from 'express';
import { z } from 'zod';
import { dbGet, dbRun } from '../db/adapter.js';
import { requireAdmin } from '../middleware/auth.js';

export const publicFooterRouter = Router();
export const adminFooterRouter = Router();

interface FooterSettingsRow {
  id: number;
  logo_url: string;
  available_logos_json: string;
  brand_description: string;
  columns_json: string;
  contact_email: string;
  contact_phone: string;
  contact_address: string;
  support_hours: string;
  social_links_json: string;
  show_newsletter: number;
  newsletter_heading: string;
  newsletter_subtext: string;
  copyright_text: string;
  privacy_policy_url: string;
  terms_url: string;
  bg_color: string;
  text_color: string;
  muted_color: string;
  accent_color: string;
  updated_at: string;
}

function safeParseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function serializeFooter(row: FooterSettingsRow) {
  return {
    logo_url: row.logo_url,
    available_logos: safeParseJson<{ id: string; label: string; url: string }[]>(
      row.available_logos_json,
      []
    ),
    brand_description: row.brand_description,
    columns: safeParseJson<{ heading: string; links: { label: string; url: string }[] }[]>(
      row.columns_json,
      []
    ),
    contact_email: row.contact_email,
    contact_phone: row.contact_phone,
    contact_address: row.contact_address,
    support_hours: row.support_hours,
    social_links: safeParseJson<{ platform: string; url: string }[]>(
      row.social_links_json,
      []
    ),
    show_newsletter: Boolean(row.show_newsletter),
    newsletter_heading: row.newsletter_heading,
    newsletter_subtext: row.newsletter_subtext,
    copyright_text: row.copyright_text,
    privacy_policy_url: row.privacy_policy_url,
    terms_url: row.terms_url,
    bg_color: row.bg_color,
    text_color: row.text_color,
    muted_color: row.muted_color,
    accent_color: row.accent_color,
    updated_at: row.updated_at,
  };
}

const footerLinkSchema = z.object({
  label: z.string().trim().min(1, 'Link label is required').max(80),
  url: z.string().trim().min(1, 'Link URL is required').max(300),
});

const footerColumnSchema = z.object({
  heading: z.string().trim().min(1, 'Column heading is required').max(80),
  links: z.array(footerLinkSchema).max(12),
});

const socialLinkSchema = z.object({
  platform: z.string().trim().min(1).max(40),
  url: z.string().trim().min(1).max(300),
});

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a valid 6-digit hex code');

const updateFooterSchema = z.object({
  logo_url: z.string().trim().min(1, 'Logo URL is required').max(500),
  brand_description: z.string().trim().max(400).optional().default(''),
  columns: z.array(footerColumnSchema).min(1).max(4),
  contact_email: z.string().trim().max(150).optional().default(''),
  contact_phone: z.string().trim().max(80).optional().default(''),
  contact_address: z.string().trim().max(240).optional().default(''),
  support_hours: z.string().trim().max(120).optional().default(''),
  social_links: z.array(socialLinkSchema).max(8),
  show_newsletter: z.boolean(),
  newsletter_heading: z.string().trim().max(80).optional().default('Newsletter'),
  newsletter_subtext: z.string().trim().max(200).optional().default(''),
  copyright_text: z.string().trim().max(200).optional().default(''),
  privacy_policy_url: z.string().trim().max(300).optional().default('#privacy-policy'),
  terms_url: z.string().trim().max(300).optional().default('#terms-of-use'),
  bg_color: hexColorSchema,
  text_color: hexColorSchema,
  muted_color: hexColorSchema,
  accent_color: hexColorSchema,
});

const newsletterSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
});

// ---------------- PUBLIC ROUTES ----------------

publicFooterRouter.get('/', async (_req, res) => {
  const row = await dbGet<FooterSettingsRow>('SELECT * FROM footer_settings WHERE id = 1');

  if (!row) {
    res.status(404).json({ success: false, error: 'Footer settings not initialized.' });
    return;
  }

  res.json({
    success: true,
    data: serializeFooter(row),
  });
});

publicFooterRouter.post('/newsletter', async (req, res) => {
  const parsed = newsletterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message || 'Invalid email address.',
    });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  await dbRun(`INSERT OR IGNORE INTO newsletter_subscribers (email) VALUES (?)`, [email]);

  res.status(201).json({
    success: true,
    data: {
      email,
      message: 'Thank you for subscribing to our newsletter.',
    },
  });
});

// ---------------- ADMIN ROUTES ----------------

adminFooterRouter.use(requireAdmin);

adminFooterRouter.get('/', async (_req, res) => {
  const row = await dbGet<FooterSettingsRow>('SELECT * FROM footer_settings WHERE id = 1');

  if (!row) {
    res.status(404).json({ success: false, error: 'Footer settings not initialized.' });
    return;
  }

  res.json({
    success: true,
    data: serializeFooter(row),
  });
});

adminFooterRouter.put('/', async (req, res) => {
  const parsed = updateFooterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message || 'Validation failed.',
      details: parsed.error.issues,
    });
    return;
  }

  const d = parsed.data;
  await dbRun(
    `UPDATE footer_settings SET
      logo_url = ?,
      brand_description = ?,
      columns_json = ?,
      contact_email = ?,
      contact_phone = ?,
      contact_address = ?,
      support_hours = ?,
      social_links_json = ?,
      show_newsletter = ?,
      newsletter_heading = ?,
      newsletter_subtext = ?,
      copyright_text = ?,
      privacy_policy_url = ?,
      terms_url = ?,
      bg_color = ?,
      text_color = ?,
      muted_color = ?,
      accent_color = ?,
      updated_at = datetime('now')
     WHERE id = 1`,
    [
      d.logo_url,
      d.brand_description,
      JSON.stringify(d.columns),
      d.contact_email,
      d.contact_phone,
      d.contact_address,
      d.support_hours,
      JSON.stringify(d.social_links),
      d.show_newsletter ? 1 : 0,
      d.newsletter_heading,
      d.newsletter_subtext,
      d.copyright_text,
      d.privacy_policy_url,
      d.terms_url,
      d.bg_color,
      d.text_color,
      d.muted_color,
      d.accent_color,
    ]
  );

  const updated = (await dbGet<FooterSettingsRow>(
    'SELECT * FROM footer_settings WHERE id = 1'
  ))!;

  res.json({
    success: true,
    data: serializeFooter(updated),
  });
});
