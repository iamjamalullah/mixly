-- 007_category_images_and_variant_gallery.sql: Add image_url to categories and images_json to product_variants

ALTER TABLE categories ADD COLUMN image_url TEXT NOT NULL DEFAULT '';
ALTER TABLE product_variants ADD COLUMN images_json TEXT NOT NULL DEFAULT '[]';
