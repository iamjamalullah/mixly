-- 011_coverflow_carousel.sql: 3D Coverflow Collection Carousel Settings and Collection Card Overrides

ALTER TABLE collections ADD COLUMN destination_url TEXT NOT NULL DEFAULT '';
ALTER TABLE collections ADD COLUMN product_count_override INTEGER DEFAULT NULL;

CREATE TABLE IF NOT EXISTS coverflow_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  is_enabled INTEGER NOT NULL DEFAULT 1 CHECK (is_enabled IN (0, 1)),
  section_title TEXT NOT NULL DEFAULT 'Featured Collections',
  autoplay_enabled INTEGER NOT NULL DEFAULT 1 CHECK (autoplay_enabled IN (0, 1)),
  autoplay_speed_ms INTEGER NOT NULL DEFAULT 3600 CHECK (autoplay_speed_ms >= 1000),
  animation_speed_ms INTEGER NOT NULL DEFAULT 600 CHECK (animation_speed_ms >= 150),
  card_spacing INTEGER NOT NULL DEFAULT 220 CHECK (card_spacing >= 100),
  visible_cards INTEGER NOT NULL DEFAULT 5 CHECK (visible_cards IN (3, 5, 7)),
  direction TEXT NOT NULL DEFAULT 'rtl',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO coverflow_settings (id) VALUES (1);
