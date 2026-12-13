-- 014_optional_hero_heading.sql
-- Allow hero slides to be saved without a main heading.
-- SQLite cannot drop a CHECK constraint in place, so rebuild the table.

CREATE TABLE IF NOT EXISTS hero_slides_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL DEFAULT '',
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

INSERT INTO hero_slides_new (
  id, title, subtitle, description, desktop_image, mobile_image, image_alt,
  button_text, button_url, secondary_button_text, secondary_button_url,
  text_alignment, text_position, text_color, overlay_opacity, image_position,
  display_order, is_active, created_at, updated_at
)
SELECT
  id, title, subtitle, description, desktop_image, mobile_image, image_alt,
  button_text, button_url, secondary_button_text, secondary_button_url,
  text_alignment, text_position, text_color, overlay_opacity, image_position,
  display_order, is_active, created_at, updated_at
FROM hero_slides;

DROP TABLE hero_slides;
ALTER TABLE hero_slides_new RENAME TO hero_slides;

CREATE INDEX IF NOT EXISTS idx_hero_slides_active_order
  ON hero_slides (is_active, display_order ASC, id ASC);

CREATE INDEX IF NOT EXISTS idx_hero_slides_order
  ON hero_slides (display_order ASC, id ASC);
