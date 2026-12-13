-- 002_footer_settings.sql: Footer configuration & newsletter subscribers

CREATE TABLE IF NOT EXISTS footer_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  logo_url TEXT NOT NULL,
  available_logos_json TEXT NOT NULL DEFAULT '[]',
  brand_description TEXT NOT NULL DEFAULT '',
  columns_json TEXT NOT NULL DEFAULT '[]',
  contact_email TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL DEFAULT '',
  contact_address TEXT NOT NULL DEFAULT '',
  support_hours TEXT NOT NULL DEFAULT '',
  social_links_json TEXT NOT NULL DEFAULT '[]',
  show_newsletter INTEGER NOT NULL DEFAULT 1 CHECK (show_newsletter IN (0, 1)),
  newsletter_heading TEXT NOT NULL DEFAULT 'Newsletter',
  newsletter_subtext TEXT NOT NULL DEFAULT '',
  copyright_text TEXT NOT NULL DEFAULT '',
  privacy_policy_url TEXT NOT NULL DEFAULT '#privacy-policy',
  terms_url TEXT NOT NULL DEFAULT '#terms-of-use',
  bg_color TEXT NOT NULL DEFAULT '#F7F5F2',
  text_color TEXT NOT NULL DEFAULT '#1C1917',
  muted_color TEXT NOT NULL DEFAULT '#6B6560',
  accent_color TEXT NOT NULL DEFAULT '#4E2508',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
