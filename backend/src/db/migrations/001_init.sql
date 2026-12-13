-- 001_init.sql: Initial schema for Atelier Maison Hero Slider & Admin Auth

CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS hero_slides (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL CHECK (length(trim(title)) > 0),
  subtitle TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  desktop_image TEXT NOT NULL CHECK (length(trim(desktop_image)) > 0),
  mobile_image TEXT NOT NULL CHECK (length(trim(mobile_image)) > 0),
  image_alt TEXT NOT NULL DEFAULT '',
  button_text TEXT NOT NULL DEFAULT '',
  button_url TEXT NOT NULL DEFAULT '',
  secondary_button_text TEXT NOT NULL DEFAULT '',
  secondary_button_url TEXT NOT NULL DEFAULT '',
  text_alignment TEXT NOT NULL DEFAULT 'left'
    CHECK (text_alignment IN ('left', 'center', 'right')),
  text_position TEXT NOT NULL DEFAULT 'bottom-left'
    CHECK (text_position IN (
      'top-left', 'top-center', 'top-right',
      'center-left', 'center', 'center-right',
      'bottom-left', 'bottom-center', 'bottom-right'
    )),
  text_color TEXT NOT NULL DEFAULT '#FFFFFF',
  overlay_opacity REAL NOT NULL DEFAULT 0.35
    CHECK (overlay_opacity >= 0.0 AND overlay_opacity <= 0.9),
  image_position TEXT NOT NULL DEFAULT 'center center',
  display_order INTEGER NOT NULL DEFAULT 0 CHECK (display_order >= 0),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_hero_slides_active_order
  ON hero_slides (is_active, display_order ASC, id ASC);

CREATE INDEX IF NOT EXISTS idx_hero_slides_order
  ON hero_slides (display_order ASC, id ASC);
