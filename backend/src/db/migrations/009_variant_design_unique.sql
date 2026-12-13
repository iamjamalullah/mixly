-- 009_variant_design_unique.sql: Allow multiple designs per color+size combination in product_variants

PRAGMA foreign_keys = OFF;

CREATE TABLE IF NOT EXISTS product_variants_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  color_id INTEGER NOT NULL REFERENCES product_colors(id) ON DELETE CASCADE,
  size_id INTEGER NOT NULL REFERENCES product_sizes(id) ON DELETE CASCADE,
  design_id INTEGER REFERENCES product_designs(id) ON DELETE CASCADE,
  design_name TEXT NOT NULL DEFAULT '',
  sku TEXT NOT NULL UNIQUE,
  barcode TEXT NOT NULL DEFAULT '',
  regular_price REAL NOT NULL CHECK (regular_price >= 0),
  sale_price REAL DEFAULT NULL CHECK (sale_price IS NULL OR sale_price >= 0),
  cost_price REAL DEFAULT NULL,
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  reserved_stock INTEGER NOT NULL DEFAULT 0,
  low_stock_threshold INTEGER NOT NULL DEFAULT 3,
  price_source TEXT NOT NULL DEFAULT 'base',
  weight REAL DEFAULT NULL,
  image_url TEXT NOT NULL DEFAULT '',
  images_json TEXT NOT NULL DEFAULT '[]',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (product_id, color_id, size_id, design_name)
);

INSERT INTO product_variants_new (
  id, product_id, color_id, size_id, design_id, design_name, sku, barcode,
  regular_price, sale_price, cost_price, stock_quantity, reserved_stock,
  low_stock_threshold, price_source, weight, image_url, images_json,
  is_active, created_at, updated_at
)
SELECT
  id, product_id, color_id, size_id, design_id, COALESCE(design_name, ''), sku, COALESCE(barcode, ''),
  regular_price, sale_price, cost_price, stock_quantity, COALESCE(reserved_stock, 0),
  COALESCE(low_stock_threshold, 3), COALESCE(price_source, 'base'), weight,
  COALESCE(image_url, ''), COALESCE(images_json, '[]'),
  is_active, created_at, updated_at
FROM product_variants;

DROP TABLE product_variants;
ALTER TABLE product_variants_new RENAME TO product_variants;

CREATE INDEX IF NOT EXISTS idx_product_variants_prod ON product_variants (product_id, is_active);

PRAGMA foreign_keys = ON;
