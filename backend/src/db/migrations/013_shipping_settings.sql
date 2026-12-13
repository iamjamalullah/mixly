ALTER TABLE products ADD COLUMN shipping_within_city REAL;
ALTER TABLE products ADD COLUMN shipping_out_of_city REAL;

ALTER TABLE pdp_settings ADD COLUMN store_origin_city TEXT NOT NULL DEFAULT 'Karachi';
ALTER TABLE pdp_settings ADD COLUMN default_within_city_shipping REAL NOT NULL DEFAULT 150;
ALTER TABLE pdp_settings ADD COLUMN default_out_of_city_shipping REAL NOT NULL DEFAULT 250;
ALTER TABLE pdp_settings ADD COLUMN free_shipping_threshold REAL NOT NULL DEFAULT 5000;
