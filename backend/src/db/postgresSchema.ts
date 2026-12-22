export const POSTGRES_INIT_SQL = `
CREATE TABLE IF NOT EXISTS admins (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hero_slides (
  id SERIAL PRIMARY KEY,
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
  text_alignment TEXT NOT NULL DEFAULT 'left' CHECK (text_alignment IN ('left', 'center', 'right')),
  text_position TEXT NOT NULL DEFAULT 'bottom-left',
  text_color TEXT NOT NULL DEFAULT '#FFFFFF',
  overlay_opacity DOUBLE PRECISION NOT NULL DEFAULT 0.35 CHECK (overlay_opacity >= 0.0 AND overlay_opacity <= 0.9),
  image_position TEXT NOT NULL DEFAULT 'center center',
  display_order INTEGER NOT NULL DEFAULT 0 CHECK (display_order >= 0),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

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
  bg_color TEXT NOT NULL DEFAULT '#FAF8F4',
  text_color TEXT NOT NULL DEFAULT '#181615',
  muted_color TEXT NOT NULL DEFAULT '#6B645C',
  accent_color TEXT NOT NULL DEFAULT '#B3881E',
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS collections (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  slug TEXT NOT NULL UNIQUE CHECK (length(trim(slug)) > 0),
  description TEXT NOT NULL DEFAULT '',
  desktop_banner TEXT NOT NULL DEFAULT '',
  mobile_banner TEXT NOT NULL DEFAULT '',
  seo_title TEXT NOT NULL DEFAULT '',
  seo_description TEXT NOT NULL DEFAULT '',
  destination_url TEXT NOT NULL DEFAULT '',
  product_count_override INTEGER DEFAULT NULL,
  display_order INTEGER NOT NULL DEFAULT 0 CHECK (display_order >= 0),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  slug TEXT NOT NULL UNIQUE CHECK (length(trim(slug)) > 0),
  parent_id INTEGER REFERENCES categories(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  product_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  slug TEXT NOT NULL UNIQUE CHECK (length(trim(slug)) > 0),
  subtitle TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Ready to Wear',
  product_type TEXT NOT NULL DEFAULT '3 Piece',
  primary_category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  subcategory_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  price DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (price >= 0),
  compare_at_price DOUBLE PRECISION DEFAULT NULL,
  colors_json TEXT NOT NULL DEFAULT '[]',
  sizes_json TEXT NOT NULL DEFAULT '[]',
  badges_json TEXT NOT NULL DEFAULT '[]',
  is_new_arrival INTEGER NOT NULL DEFAULT 0,
  fabric TEXT NOT NULL DEFAULT '',
  care_instructions TEXT NOT NULL DEFAULT '',
  fit_notes TEXT NOT NULL DEFAULT '',
  specifications_json TEXT NOT NULL DEFAULT '[]',
  stock_quantity INTEGER NOT NULL DEFAULT 10 CHECK (stock_quantity >= 0),
  is_in_stock INTEGER NOT NULL DEFAULT 1 CHECK (is_in_stock IN (0, 1)),
  is_featured INTEGER NOT NULL DEFAULT 0 CHECK (is_featured IN (0, 1)),
  sales_count INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product_colors (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  hex TEXT NOT NULL DEFAULT '#1C1917',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (product_id, name)
);

CREATE TABLE IF NOT EXISTS product_sizes (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS product_images (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  color_id INTEGER REFERENCES product_colors(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL CHECK (length(trim(image_url)) > 0),
  alt_text TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_primary INTEGER NOT NULL DEFAULT 0 CHECK (is_primary IN (0, 1)),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS collection_products (
  collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  display_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (collection_id, product_id)
);

CREATE TABLE IF NOT EXISTS product_variants (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  color_id INTEGER NOT NULL REFERENCES product_colors(id) ON DELETE CASCADE,
  size_id INTEGER NOT NULL REFERENCES product_sizes(id) ON DELETE CASCADE,
  sku TEXT NOT NULL UNIQUE,
  regular_price DOUBLE PRECISION NOT NULL CHECK (regular_price >= 0),
  sale_price DOUBLE PRECISION DEFAULT NULL,
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  image_url TEXT NOT NULL DEFAULT '',
  images_json TEXT NOT NULL DEFAULT '[]',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (product_id, color_id, size_id)
);

CREATE TABLE IF NOT EXISTS cart_items (
  id SERIAL PRIMARY KEY,
  session_id TEXT NOT NULL,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_id INTEGER NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  color_name TEXT NOT NULL,
  size_name TEXT NOT NULL,
  sku TEXT NOT NULL,
  unit_price DOUBLE PRECISION NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (session_id, variant_id)
);

CREATE TABLE IF NOT EXISTS product_reviews (
  id SERIAL PRIMARY KEY,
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
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pdp_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  delivery_enabled INTEGER NOT NULL DEFAULT 1 CHECK (delivery_enabled IN (0, 1)),
  delivery_text TEXT NOT NULL DEFAULT 'FREE delivery on this item',
  delivery_subtext TEXT NOT NULL DEFAULT 'Dispatched within 24–48 business hours.',
  assurances_json TEXT NOT NULL DEFAULT '[]',
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_sequences (
  year INTEGER PRIMARY KEY,
  last_seq INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  tracking_token TEXT NOT NULL UNIQUE,
  idempotency_key TEXT NOT NULL UNIQUE,
  session_id TEXT NOT NULL DEFAULT '',
  customer_name TEXT NOT NULL CHECK (length(trim(customer_name)) > 0),
  customer_phone TEXT NOT NULL CHECK (length(trim(customer_phone)) > 0),
  customer_email TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL CHECK (length(trim(city)) > 0),
  shipping_address TEXT NOT NULL CHECK (length(trim(shipping_address)) > 0),
  order_notes TEXT NOT NULL DEFAULT '',
  items_json TEXT NOT NULL DEFAULT '[]',
  payment_method TEXT NOT NULL DEFAULT 'COD',
  payment_channel TEXT NOT NULL DEFAULT '',
  payment_plan TEXT NOT NULL DEFAULT '',
  payment_screenshot TEXT NOT NULL DEFAULT '',
  amount_paid DOUBLE PRECISION NOT NULL DEFAULT 0,
  subtotal DOUBLE PRECISION NOT NULL DEFAULT 0,
  shipping_fee DOUBLE PRECISION NOT NULL DEFAULT 0,
  discount DOUBLE PRECISION NOT NULL DEFAULT 0,
  total DOUBLE PRECISION NOT NULL DEFAULT 0,
  cod_balance DOUBLE PRECISION NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  delivery_courier TEXT NOT NULL DEFAULT 'Manual',
  tracking_number TEXT NOT NULL DEFAULT '',
  admin_notes TEXT NOT NULL DEFAULT '',
  status_history_json TEXT NOT NULL DEFAULT '[]',
  acquisition_source TEXT NOT NULL DEFAULT 'Direct Traffic',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS coverflow_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  is_enabled INTEGER NOT NULL DEFAULT 1 CHECK (is_enabled IN (0, 1)),
  section_title TEXT NOT NULL DEFAULT 'Featured Collections',
  autoplay_enabled INTEGER NOT NULL DEFAULT 1 CHECK (autoplay_enabled IN (0, 1)),
  autoplay_speed_ms INTEGER NOT NULL DEFAULT 3600,
  animation_speed_ms INTEGER NOT NULL DEFAULT 600,
  card_spacing INTEGER NOT NULL DEFAULT 220,
  visible_cards INTEGER NOT NULL DEFAULT 5,
  direction TEXT NOT NULL DEFAULT 'rtl',
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

ALTER TABLE hero_slides ADD COLUMN IF NOT EXISTS subtitle TEXT NOT NULL DEFAULT '';
ALTER TABLE hero_slides DROP CONSTRAINT IF EXISTS hero_slides_title_check;
ALTER TABLE hero_slides ALTER COLUMN title SET DEFAULT '';
ALTER TABLE hero_slides ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
ALTER TABLE hero_slides ADD COLUMN IF NOT EXISTS mobile_image TEXT NOT NULL DEFAULT '';
ALTER TABLE hero_slides ADD COLUMN IF NOT EXISTS image_alt TEXT NOT NULL DEFAULT '';
ALTER TABLE hero_slides ADD COLUMN IF NOT EXISTS button_text TEXT NOT NULL DEFAULT '';
ALTER TABLE hero_slides ADD COLUMN IF NOT EXISTS button_url TEXT NOT NULL DEFAULT '';
ALTER TABLE hero_slides ADD COLUMN IF NOT EXISTS secondary_button_text TEXT NOT NULL DEFAULT '';
ALTER TABLE hero_slides ADD COLUMN IF NOT EXISTS secondary_button_url TEXT NOT NULL DEFAULT '';
ALTER TABLE hero_slides ADD COLUMN IF NOT EXISTS text_alignment TEXT NOT NULL DEFAULT 'left';
ALTER TABLE hero_slides ADD COLUMN IF NOT EXISTS text_position TEXT NOT NULL DEFAULT 'bottom-left';
ALTER TABLE hero_slides ADD COLUMN IF NOT EXISTS text_color TEXT NOT NULL DEFAULT '#FFFFFF';
ALTER TABLE hero_slides ADD COLUMN IF NOT EXISTS overlay_opacity DOUBLE PRECISION NOT NULL DEFAULT 0.35;
ALTER TABLE hero_slides ADD COLUMN IF NOT EXISTS image_position TEXT NOT NULL DEFAULT 'center center';
ALTER TABLE hero_slides ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0;

ALTER TABLE categories ADD COLUMN IF NOT EXISTS parent_id INTEGER DEFAULT NULL;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS image_url TEXT NOT NULL DEFAULT '';
ALTER TABLE categories ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0;

ALTER TABLE products ADD COLUMN IF NOT EXISTS product_code TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS subtitle TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'General';
ALTER TABLE products ADD COLUMN IF NOT EXISTS product_type TEXT NOT NULL DEFAULT 'Standard';
ALTER TABLE products ADD COLUMN IF NOT EXISTS product_mode TEXT NOT NULL DEFAULT 'simple';
ALTER TABLE products ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE products ADD COLUMN IF NOT EXISTS brand TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS vendor TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS tags_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE products ADD COLUMN IF NOT EXISTS video_url TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS enable_colors INTEGER NOT NULL DEFAULT 1;
ALTER TABLE products ADD COLUMN IF NOT EXISTS enable_sizes INTEGER NOT NULL DEFAULT 1;
ALTER TABLE products ADD COLUMN IF NOT EXISTS enable_designs INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_bestseller INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN IF NOT EXISTS seo_title TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS meta_description TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS canonical_url TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS weight DOUBLE PRECISION DEFAULT NULL;
ALTER TABLE products ADD COLUMN IF NOT EXISTS length DOUBLE PRECISION DEFAULT NULL;
ALTER TABLE products ADD COLUMN IF NOT EXISTS width DOUBLE PRECISION DEFAULT NULL;
ALTER TABLE products ADD COLUMN IF NOT EXISTS height DOUBLE PRECISION DEFAULT NULL;
ALTER TABLE products ADD COLUMN IF NOT EXISTS shipping_class TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS country_of_origin TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS primary_category_id INTEGER DEFAULT NULL;
ALTER TABLE products ADD COLUMN IF NOT EXISTS subcategory_id INTEGER DEFAULT NULL;
ALTER TABLE products ADD COLUMN IF NOT EXISTS compare_at_price DOUBLE PRECISION DEFAULT NULL;
ALTER TABLE products ADD COLUMN IF NOT EXISTS colors_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE products ADD COLUMN IF NOT EXISTS sizes_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE products ADD COLUMN IF NOT EXISTS badges_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_new_arrival INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN IF NOT EXISTS fabric TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS care_instructions TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS fit_notes TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS specifications_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE products ADD COLUMN IF NOT EXISTS stock_quantity INTEGER NOT NULL DEFAULT 10;
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_in_stock INTEGER NOT NULL DEFAULT 1;
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_featured INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN IF NOT EXISTS sales_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN IF NOT EXISTS shipping_within_city DOUBLE PRECISION DEFAULT NULL;
ALTER TABLE products ADD COLUMN IF NOT EXISTS shipping_out_of_city DOUBLE PRECISION DEFAULT NULL;

ALTER TABLE product_colors ADD COLUMN IF NOT EXISTS hex TEXT NOT NULL DEFAULT '#1C1917';
ALTER TABLE product_colors ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0;
ALTER TABLE product_colors ADD COLUMN IF NOT EXISTS is_active INTEGER NOT NULL DEFAULT 1;
ALTER TABLE product_colors ADD COLUMN IF NOT EXISTS price_override DOUBLE PRECISION DEFAULT NULL;
ALTER TABLE product_colors ADD COLUMN IF NOT EXISTS sale_price_override DOUBLE PRECISION DEFAULT NULL;

ALTER TABLE product_images ADD COLUMN IF NOT EXISTS color_id INTEGER DEFAULT NULL;
ALTER TABLE product_images ADD COLUMN IF NOT EXISTS alt_text TEXT NOT NULL DEFAULT '';
ALTER TABLE product_images ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0;
ALTER TABLE product_images ADD COLUMN IF NOT EXISTS is_primary INTEGER NOT NULL DEFAULT 0;

ALTER TABLE product_sizes ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0;
ALTER TABLE product_sizes ADD COLUMN IF NOT EXISTS is_active INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS product_designs (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  thumbnail_url TEXT NOT NULL DEFAULT '',
  images_json TEXT NOT NULL DEFAULT '[]',
  available_colors_json TEXT NOT NULL DEFAULT '[]',
  available_sizes_json TEXT NOT NULL DEFAULT '[]',
  price_override DOUBLE PRECISION DEFAULT NULL,
  stock_quantity INTEGER NOT NULL DEFAULT 0,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

ALTER TABLE product_designs ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0;
ALTER TABLE product_designs ADD COLUMN IF NOT EXISTS is_active INTEGER NOT NULL DEFAULT 1;

ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS stock_quantity INTEGER NOT NULL DEFAULT 0;
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS design_id INTEGER DEFAULT NULL;
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS regular_price DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS sale_price DOUBLE PRECISION DEFAULT NULL;
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS cost_price DOUBLE PRECISION DEFAULT NULL;
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS barcode TEXT NOT NULL DEFAULT '';
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS reserved_stock INTEGER NOT NULL DEFAULT 0;
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS low_stock_threshold INTEGER NOT NULL DEFAULT 5;
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS price_source TEXT NOT NULL DEFAULT 'base';
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS weight DOUBLE PRECISION DEFAULT NULL;
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS design_name TEXT NOT NULL DEFAULT '';
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS image_url TEXT NOT NULL DEFAULT '';
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS images_json TEXT NOT NULL DEFAULT '[]';

ALTER TABLE pdp_settings ADD COLUMN IF NOT EXISTS store_origin_city TEXT NOT NULL DEFAULT 'Karachi';
ALTER TABLE pdp_settings ADD COLUMN IF NOT EXISTS default_within_city_shipping DOUBLE PRECISION NOT NULL DEFAULT 150;
ALTER TABLE pdp_settings ADD COLUMN IF NOT EXISTS default_out_of_city_shipping DOUBLE PRECISION NOT NULL DEFAULT 250;
ALTER TABLE pdp_settings ADD COLUMN IF NOT EXISTS free_shipping_threshold DOUBLE PRECISION NOT NULL DEFAULT 5000;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS acquisition_source TEXT NOT NULL DEFAULT 'Direct Traffic';

DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT table_name, column_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND data_type = 'boolean'
      AND column_name IN (
        'is_active','is_featured','is_new_arrival','is_bestseller','is_in_stock',
        'is_primary','enable_colors','enable_sizes','enable_designs',
        'show_newsletter','delivery_enabled','verified_purchase'
      )
  LOOP
    EXECUTE format('ALTER TABLE %I ALTER COLUMN %I DROP DEFAULT', r.table_name, r.column_name);
    EXECUTE format('ALTER TABLE %I ALTER COLUMN %I TYPE INTEGER USING (CASE WHEN %I THEN 1 ELSE 0 END)', r.table_name, r.column_name, r.column_name);
    EXECUTE format('ALTER TABLE %I ALTER COLUMN %I SET DEFAULT 1', r.table_name, r.column_name);
  END LOOP;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'product_sizes' AND column_name = 'product_id' AND is_nullable = 'NO'
  ) THEN
    ALTER TABLE product_sizes ALTER COLUMN product_id DROP NOT NULL;
  END IF;
END $$;
`;

export const POSTGRES_ANALYTICS_INIT_SQL = `
CREATE TABLE IF NOT EXISTS analytics_visitors (
  visitor_id TEXT PRIMARY KEY,
  first_seen_at TEXT NOT NULL DEFAULT NOW()::TEXT,
  last_seen_at TEXT NOT NULL DEFAULT NOW()::TEXT,
  visit_count INTEGER NOT NULL DEFAULT 1,
  first_source TEXT NOT NULL DEFAULT 'Direct',
  first_medium TEXT NOT NULL DEFAULT '',
  first_campaign TEXT NOT NULL DEFAULT '',
  first_referrer TEXT NOT NULL DEFAULT '',
  first_landing_page TEXT NOT NULL DEFAULT '',
  last_non_direct_source TEXT NOT NULL DEFAULT 'Direct',
  last_non_direct_medium TEXT NOT NULL DEFAULT '',
  last_non_direct_campaign TEXT NOT NULL DEFAULT '',
  device_type TEXT NOT NULL DEFAULT 'desktop',
  browser TEXT NOT NULL DEFAULT 'Unknown',
  country TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  consent_status TEXT NOT NULL DEFAULT 'essential'
);

CREATE INDEX IF NOT EXISTS idx_analytics_visitors_last_seen ON analytics_visitors(last_seen_at);
CREATE INDEX IF NOT EXISTS idx_analytics_visitors_first_source ON analytics_visitors(first_source);

CREATE TABLE IF NOT EXISTS analytics_sessions (
  session_id TEXT PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  started_at TEXT NOT NULL DEFAULT NOW()::TEXT,
  last_activity_at TEXT NOT NULL DEFAULT NOW()::TEXT,
  ended_at TEXT,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  is_returning INTEGER NOT NULL DEFAULT 0,
  landing_page TEXT NOT NULL DEFAULT '',
  current_page TEXT NOT NULL DEFAULT '',
  exit_page TEXT NOT NULL DEFAULT '',
  referrer TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'Direct',
  medium TEXT NOT NULL DEFAULT '',
  campaign TEXT NOT NULL DEFAULT '',
  utm_content TEXT NOT NULL DEFAULT '',
  utm_term TEXT NOT NULL DEFAULT '',
  page_views INTEGER NOT NULL DEFAULT 0,
  product_views INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  cart_adds INTEGER NOT NULL DEFAULT 0,
  checkout_starts INTEGER NOT NULL DEFAULT 0,
  converted INTEGER NOT NULL DEFAULT 0,
  last_product_name TEXT NOT NULL DEFAULT '',
  device_type TEXT NOT NULL DEFAULT 'desktop',
  browser TEXT NOT NULL DEFAULT 'Unknown',
  country TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_analytics_sessions_visitor ON analytics_sessions(visitor_id);
CREATE INDEX IF NOT EXISTS idx_analytics_sessions_last_activity ON analytics_sessions(last_activity_at);
CREATE INDEX IF NOT EXISTS idx_analytics_sessions_source ON analytics_sessions(source);

CREATE TABLE IF NOT EXISTS analytics_events (
  id SERIAL PRIMARY KEY,
  event_id TEXT NOT NULL UNIQUE,
  event_name TEXT NOT NULL,
  visitor_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  occurred_at TEXT NOT NULL DEFAULT NOW()::TEXT,
  page_url TEXT NOT NULL DEFAULT '',
  page_path TEXT NOT NULL DEFAULT '',
  referrer TEXT NOT NULL DEFAULT '',
  product_id INTEGER,
  product_name TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  quantity INTEGER,
  value DOUBLE PRECISION,
  currency TEXT NOT NULL DEFAULT 'PKR',
  device_type TEXT NOT NULL DEFAULT 'desktop',
  browser TEXT NOT NULL DEFAULT 'Unknown',
  country TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'Direct',
  utm_source TEXT NOT NULL DEFAULT '',
  utm_medium TEXT NOT NULL DEFAULT '',
  utm_campaign TEXT NOT NULL DEFAULT '',
  utm_content TEXT NOT NULL DEFAULT '',
  utm_term TEXT NOT NULL DEFAULT '',
  consent_status TEXT NOT NULL DEFAULT 'essential',
  is_test INTEGER NOT NULL DEFAULT 0,
  meta_json TEXT NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_analytics_events_occurred ON analytics_events(occurred_at);
CREATE INDEX IF NOT EXISTS idx_analytics_events_name ON analytics_events(event_name);
CREATE INDEX IF NOT EXISTS idx_analytics_events_session ON analytics_events(session_id);
CREATE INDEX IF NOT EXISTS idx_analytics_events_product ON analytics_events(product_id);

CREATE TABLE IF NOT EXISTS analytics_attributions (
  id SERIAL PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  touched_at TEXT NOT NULL DEFAULT NOW()::TEXT,
  source TEXT NOT NULL,
  medium TEXT NOT NULL DEFAULT '',
  campaign TEXT NOT NULL DEFAULT '',
  utm_content TEXT NOT NULL DEFAULT '',
  utm_term TEXT NOT NULL DEFAULT '',
  referrer TEXT NOT NULL DEFAULT '',
  landing_page TEXT NOT NULL DEFAULT '',
  touch_type TEXT NOT NULL DEFAULT 'session'
);

CREATE INDEX IF NOT EXISTS idx_analytics_attributions_visitor ON analytics_attributions(visitor_id);

CREATE TABLE IF NOT EXISTS analytics_order_attributions (
  order_id INTEGER PRIMARY KEY,
  order_number TEXT NOT NULL,
  visitor_id TEXT NOT NULL DEFAULT '',
  session_id TEXT NOT NULL DEFAULT '',
  first_touch_source TEXT NOT NULL DEFAULT 'Direct',
  last_non_direct_source TEXT NOT NULL DEFAULT 'Direct',
  utm_campaign TEXT NOT NULL DEFAULT '',
  utm_medium TEXT NOT NULL DEFAULT '',
  utm_content TEXT NOT NULL DEFAULT '',
  landing_page TEXT NOT NULL DEFAULT '',
  referrer TEXT NOT NULL DEFAULT '',
  journey_json TEXT NOT NULL DEFAULT '[]',
  order_value DOUBLE PRECISION NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'PKR',
  order_status TEXT NOT NULL DEFAULT 'pending',
  payment_method TEXT NOT NULL DEFAULT 'COD',
  payment_verified INTEGER NOT NULL DEFAULT 0,
  is_test INTEGER NOT NULL DEFAULT 0,
  ordered_at TEXT NOT NULL DEFAULT NOW()::TEXT,
  confirmed_at TEXT,
  delivered_at TEXT,
  cancelled_at TEXT,
  refunded_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_analytics_order_attr_ordered ON analytics_order_attributions(ordered_at);
CREATE INDEX IF NOT EXISTS idx_analytics_order_attr_source ON analytics_order_attributions(last_non_direct_source);

CREATE TABLE IF NOT EXISTS analytics_daily_aggregates (
  day TEXT NOT NULL,
  source TEXT NOT NULL,
  visitors INTEGER NOT NULL DEFAULT 0,
  sessions INTEGER NOT NULL DEFAULT 0,
  page_views INTEGER NOT NULL DEFAULT 0,
  product_views INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  add_to_cart INTEGER NOT NULL DEFAULT 0,
  checkout_starts INTEGER NOT NULL DEFAULT 0,
  orders_placed INTEGER NOT NULL DEFAULT 0,
  confirmed_orders INTEGER NOT NULL DEFAULT 0,
  revenue DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY (day, source)
);

CREATE TABLE IF NOT EXISTS analytics_product_metrics (
  day TEXT NOT NULL,
  product_id INTEGER NOT NULL,
  product_name TEXT NOT NULL DEFAULT '',
  views INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  add_to_cart INTEGER NOT NULL DEFAULT 0,
  checkout_starts INTEGER NOT NULL DEFAULT 0,
  purchases INTEGER NOT NULL DEFAULT 0,
  revenue DOUBLE PRECISION NOT NULL DEFAULT 0,
  PRIMARY KEY (day, product_id)
);

CREATE TABLE IF NOT EXISTS analytics_consent_records (
  id SERIAL PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  consent_status TEXT NOT NULL DEFAULT 'essential',
  analytics_allowed INTEGER NOT NULL DEFAULT 1,
  marketing_allowed INTEGER NOT NULL DEFAULT 0,
  recorded_at TEXT NOT NULL DEFAULT NOW()::TEXT
);

CREATE INDEX IF NOT EXISTS idx_analytics_consent_visitor ON analytics_consent_records(visitor_id);

CREATE TABLE IF NOT EXISTS analytics_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  retention_days INTEGER NOT NULL DEFAULT 365,
  ga4_measurement_id TEXT NOT NULL DEFAULT '',
  gtm_container_id TEXT NOT NULL DEFAULT '',
  meta_pixel_id TEXT NOT NULL DEFAULT '',
  capi_enabled INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT NOW()::TEXT
);

INSERT INTO analytics_settings (id, retention_days) VALUES (1, 365) ON CONFLICT (id) DO NOTHING;
`;
