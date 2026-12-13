-- 005_pdp_settings_and_reviews.sql: Product Reviews, Moderation Audit Trail, PDP Delivery & Assurances, and Extended Product Specs

CREATE TABLE IF NOT EXISTS product_reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  customer_id INTEGER DEFAULT NULL,
  order_item_id INTEGER DEFAULT NULL,
  customer_name TEXT NOT NULL CHECK (length(trim(customer_name)) > 0),
  customer_email TEXT NOT NULL CHECK (length(trim(customer_email)) > 0),
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  review_title TEXT NOT NULL CHECK (length(trim(review_title)) > 0),
  review_body TEXT NOT NULL CHECK (length(trim(review_body)) > 0),
  review_images_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  verified_purchase INTEGER NOT NULL DEFAULT 0 CHECK (verified_purchase IN (0, 1)),
  helpful_count INTEGER NOT NULL DEFAULT 0 CHECK (helpful_count >= 0),
  admin_reply TEXT NOT NULL DEFAULT '',
  moderation_history_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS pdp_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  delivery_enabled INTEGER NOT NULL DEFAULT 1 CHECK (delivery_enabled IN (0, 1)),
  delivery_text TEXT NOT NULL DEFAULT 'FREE delivery on this item',
  delivery_subtext TEXT NOT NULL DEFAULT 'Dispatched within 24–48 business hours.',
  assurances_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

ALTER TABLE products ADD COLUMN fabric TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN care_instructions TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN fit_notes TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN specifications_json TEXT NOT NULL DEFAULT '[]';

CREATE INDEX IF NOT EXISTS idx_reviews_prod_status ON product_reviews (product_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_status ON product_reviews (status, created_at DESC);
