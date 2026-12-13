-- 006_variant_images_and_household.sql: Add optional image_url to product_variants and ensure Household category exists

ALTER TABLE product_variants ADD COLUMN image_url TEXT NOT NULL DEFAULT '';

INSERT OR IGNORE INTO categories (name, slug, parent_id, display_order, is_active)
VALUES ('Household', 'household', NULL, 2, 1);
