-- 010_orders_and_tracking.sql: Atomic Order Sequences, Orders Snapshot, COD/Direct Transfer, and 11-Stage Tracking

CREATE TABLE IF NOT EXISTS order_sequences (
  year INTEGER PRIMARY KEY,
  last_seq INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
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
  amount_paid REAL NOT NULL DEFAULT 0,
  subtotal REAL NOT NULL DEFAULT 0,
  shipping_fee REAL NOT NULL DEFAULT 0,
  discount REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL DEFAULT 0,
  cod_balance REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  delivery_courier TEXT NOT NULL DEFAULT 'Manual',
  tracking_number TEXT NOT NULL DEFAULT '',
  admin_notes TEXT NOT NULL DEFAULT '',
  status_history_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_orders_number ON orders (order_number);
CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders (customer_phone);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status, is_active, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_updated ON orders (updated_at DESC);
