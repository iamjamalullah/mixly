-- 008_shopify_product_system.sql: Color Library, Designs, Shipping, SEO, Publishing Status, and Advanced Variant Matrix

CREATE TABLE IF NOT EXISTS color_library (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE CHECK (length(trim(name)) > 0),
  hex TEXT NOT NULL CHECK (length(trim(hex)) = 7),
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS product_designs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  code TEXT NOT NULL DEFAULT '',
  thumbnail_url TEXT NOT NULL DEFAULT '',
  images_json TEXT NOT NULL DEFAULT '[]',
  price_override REAL DEFAULT NULL,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (product_id, name)
);

ALTER TABLE products ADD COLUMN product_mode TEXT NOT NULL DEFAULT 'variable';
ALTER TABLE products ADD COLUMN status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE products ADD COLUMN brand TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN vendor TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN tags_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE products ADD COLUMN video_url TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN enable_colors INTEGER NOT NULL DEFAULT 1;
ALTER TABLE products ADD COLUMN enable_sizes INTEGER NOT NULL DEFAULT 1;
ALTER TABLE products ADD COLUMN enable_designs INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN is_bestseller INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN seo_title TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN meta_description TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN canonical_url TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN weight REAL DEFAULT NULL;
ALTER TABLE products ADD COLUMN length REAL DEFAULT NULL;
ALTER TABLE products ADD COLUMN width REAL DEFAULT NULL;
ALTER TABLE products ADD COLUMN height REAL DEFAULT NULL;
ALTER TABLE products ADD COLUMN shipping_class TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN country_of_origin TEXT NOT NULL DEFAULT '';

ALTER TABLE product_colors ADD COLUMN price_override REAL DEFAULT NULL;
ALTER TABLE product_colors ADD COLUMN sale_price_override REAL DEFAULT NULL;

ALTER TABLE product_variants ADD COLUMN design_id INTEGER REFERENCES product_designs(id) ON DELETE CASCADE;
ALTER TABLE product_variants ADD COLUMN design_name TEXT NOT NULL DEFAULT '';
ALTER TABLE product_variants ADD COLUMN barcode TEXT NOT NULL DEFAULT '';
ALTER TABLE product_variants ADD COLUMN cost_price REAL DEFAULT NULL;
ALTER TABLE product_variants ADD COLUMN reserved_stock INTEGER NOT NULL DEFAULT 0;
ALTER TABLE product_variants ADD COLUMN low_stock_threshold INTEGER NOT NULL DEFAULT 3;
ALTER TABLE product_variants ADD COLUMN price_source TEXT NOT NULL DEFAULT 'base';
ALTER TABLE product_variants ADD COLUMN weight REAL DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_product_designs_prod ON product_designs (product_id, display_order ASC);
CREATE INDEX IF NOT EXISTS idx_products_status ON products (status, is_active);

INSERT OR IGNORE INTO color_library (name, hex, display_order) VALUES
  ('Black', '#111111', 1),
  ('White', '#FFFFFF', 2),
  ('Red', '#DC2626', 3),
  ('Crimson', '#991B1B', 4),
  ('Maroon', '#7F1D1D', 5),
  ('Burgundy', '#6B1D2F', 6),
  ('Wine', '#5B1A2D', 7),
  ('Pink', '#EC4899', 8),
  ('Dusty Pink', '#D8A39D', 9),
  ('Rose', '#E11D48', 10),
  ('Peach', '#FDBA74', 11),
  ('Orange', '#EA580C', 12),
  ('Yellow', '#EAB308', 13),
  ('Mustard', '#CA8A04', 14),
  ('Gold', '#D4AF37', 15),
  ('Bronze', '#8C6239', 16),
  ('Green', '#16A34A', 17),
  ('Emerald', '#059669', 18),
  ('Forest Green', '#14532D', 19),
  ('Olive', '#65A30D', 20),
  ('Sage', '#9CAF88', 21),
  ('Teal', '#0D9488', 22),
  ('Turquoise', '#06B6D4', 23),
  ('Blue', '#2563EB', 24),
  ('Navy', '#1E3A8A', 25),
  ('Purple', '#7C3AED', 26),
  ('Lavender', '#C4B5FD', 27),
  ('Lilac', '#C084FC', 28),
  ('Brown', '#78350F', 29),
  ('Chocolate', '#4A2C2A', 30),
  ('Mocha', '#7B5E47', 31),
  ('Camel', '#C19A6B', 32),
  ('Beige', '#D6C7B2', 33),
  ('Cream', '#F5EFE6', 34),
  ('Ivory', '#F3EFE6', 35),
  ('Grey', '#6B7280', 36),
  ('Charcoal', '#374151', 37),
  ('Silver', '#C0C0C0', 38);
