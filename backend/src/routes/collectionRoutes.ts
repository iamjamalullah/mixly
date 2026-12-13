import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../config/env.js';
import { dbAll, dbGet, dbRun, dbTransaction } from '../db/adapter.js';
import { requireAdmin } from '../middleware/auth.js';
import {
  isAllowedUploadMime,
  processAndSaveFolderImage,
} from '../services/imageService.js';
import { getReviewSummaryForProduct } from './reviewRoutes.js';

export const publicCollectionRouter = Router();
export const adminCollectionRouter = Router();

interface CollectionRow {
  id: number;
  name: string;
  slug: string;
  description: string;
  desktop_banner: string;
  mobile_banner: string;
  seo_title: string;
  seo_description: string;
  destination_url?: string;
  product_count_override?: number | null;
  display_order: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

interface ProductRow {
  id: number;
  product_code: string;
  name: string;
  slug: string;
  subtitle: string;
  description: string;
  category: string;
  product_type: string;
  price: number;
  compare_at_price: number | null;
  colors_json: string;
  sizes_json: string;
  stock_quantity: number;
  is_in_stock: number;
  is_featured: number;
  sales_count: number;
  is_active: number;
  primary_category_id: number | null;
  subcategory_id: number | null;
  badges_json: string;
  is_new_arrival: number;
  fabric: string;
  care_instructions: string;
  fit_notes: string;
  specifications_json: string;
  product_mode?: string;
  status?: string;
  brand?: string;
  vendor?: string;
  tags_json?: string;
  video_url?: string;
  enable_colors?: number;
  enable_sizes?: number;
  enable_designs?: number;
  is_bestseller?: number;
  seo_title?: string;
  meta_description?: string;
  canonical_url?: string;
  weight?: number | null;
  length?: number | null;
  width?: number | null;
  height?: number | null;
  shipping_class?: string;
  country_of_origin?: string;
  shipping_within_city?: number | null;
  shipping_out_of_city?: number | null;
  created_at: string;
  updated_at: string;
}

interface ProductImageRow {
  id: number;
  product_id: number;
  color_id: number | null;
  image_url: string;
  alt_text: string;
  display_order: number;
  is_primary: number;
}

interface ProductColorRow {
  id: number;
  product_id: number;
  name: string;
  hex: string;
  price_override: number | null;
  sale_price_override: number | null;
  display_order: number;
  is_active: number;
}

interface ProductDesignRow {
  id: number;
  product_id: number;
  name: string;
  code: string;
  thumbnail_url: string;
  images_json: string;
  price_override: number | null;
  is_active: number;
  display_order: number;
}

interface ProductVariantRow {
  id: number;
  product_id: number;
  color_id: number;
  size_id: number;
  size_name: string;
  design_id: number | null;
  design_name: string;
  sku: string;
  barcode: string;
  regular_price: number;
  sale_price: number | null;
  cost_price: number | null;
  stock_quantity: number;
  reserved_stock: number;
  low_stock_threshold: number;
  price_source: string;
  weight: number | null;
  image_url: string;
  images_json: string;
  is_active: number;
}

interface CategoryLookupRow {
  id: number;
  name: string;
  slug: string;
}

function safeJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function hydrateProducts(rows: ProductRow[]) {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const placeholders = ids.map(() => '?').join(',');

  const [imageRows, colorRows, designRows, variantRows, allCats] = await Promise.all([
    dbAll<ProductImageRow>(
      `SELECT id, product_id, color_id, image_url, alt_text, display_order, is_primary
       FROM product_images
       WHERE product_id IN (${placeholders})
       ORDER BY is_primary DESC, display_order ASC, id ASC`,
      ids
    ),
    dbAll<ProductColorRow>(
      `SELECT id, product_id, name, hex, price_override, sale_price_override, display_order, is_active
       FROM product_colors
       WHERE product_id IN (${placeholders})
       ORDER BY display_order ASC, id ASC`,
      ids
    ),
    dbAll<ProductDesignRow>(
      `SELECT id, product_id, name, code, thumbnail_url, images_json, price_override, is_active, display_order
       FROM product_designs
       WHERE product_id IN (${placeholders})
       ORDER BY display_order ASC, id ASC`,
      ids
    ),
    dbAll<ProductVariantRow>(
      `SELECT pv.id, pv.product_id, pv.color_id, pv.size_id, ps.name as size_name,
              pv.design_id, COALESCE(pv.design_name, '') as design_name,
              pv.sku, COALESCE(pv.barcode, '') as barcode,
              pv.regular_price, pv.sale_price, pv.cost_price,
              pv.stock_quantity, COALESCE(pv.reserved_stock, 0) as reserved_stock,
              COALESCE(pv.low_stock_threshold, 3) as low_stock_threshold,
              COALESCE(pv.price_source, 'base') as price_source,
              pv.weight,
              COALESCE(pv.image_url, '') as image_url,
              COALESCE(pv.images_json, '[]') as images_json,
              pv.is_active
       FROM product_variants pv
       JOIN product_sizes ps ON ps.id = pv.size_id
       WHERE pv.product_id IN (${placeholders})
       ORDER BY ps.display_order ASC, pv.id ASC`,
      ids
    ),
    dbAll<CategoryLookupRow>('SELECT id, name, slug FROM categories'),
  ]);
  const catById = new Map(allCats.map((c) => [c.id, c]));

  const imagesByProd = new Map<number, ProductImageRow[]>();
  for (const img of imageRows) {
    const list = imagesByProd.get(img.product_id) || [];
    list.push(img);
    imagesByProd.set(img.product_id, list);
  }

  const colorsByProd = new Map<number, ProductColorRow[]>();
  for (const col of colorRows) {
    const list = colorsByProd.get(col.product_id) || [];
    list.push(col);
    colorsByProd.set(col.product_id, list);
  }

  const designsByProd = new Map<number, ProductDesignRow[]>();
  for (const des of designRows) {
    const list = designsByProd.get(des.product_id) || [];
    list.push(des);
    designsByProd.set(des.product_id, list);
  }

  const variantsByProd = new Map<number, ProductVariantRow[]>();
  for (const v of variantRows) {
    const list = variantsByProd.get(v.product_id) || [];
    list.push(v);
    variantsByProd.set(v.product_id, list);
  }

  return Promise.all(
    rows.map(async (row) => {
    const prodImgs = imagesByProd.get(row.id) || [];
    const prodColors = colorsByProd.get(row.id) || [];
    const prodDesigns = designsByProd.get(row.id) || [];
    const prodVariants = variantsByProd.get(row.id) || [];

    const activeVariants = prodVariants.filter((v) => v.is_active === 1);
    const totalVariantStock = activeVariants.reduce((s, v) => s + v.stock_quantity, 0);
    const hasVariants = prodVariants.length > 0;

    // Effective display price (lowest active variant price)
    let displayPrice = Number(row.price);
    let displayCompareAt =
      row.compare_at_price !== null ? Number(row.compare_at_price) : null;

    if (activeVariants.length > 0) {
      let bestEff = Infinity;
      for (const v of activeVariants) {
        const eff = v.sale_price !== null ? Number(v.sale_price) : Number(v.regular_price);
        if (eff < bestEff) {
          bestEff = eff;
          displayPrice = eff;
          displayCompareAt =
            v.sale_price !== null && Number(v.sale_price) < Number(v.regular_price)
              ? Number(v.regular_price)
              : row.compare_at_price !== null && Number(row.compare_at_price) > eff
              ? Number(row.compare_at_price)
              : null;
        }
      }
    }

    const hasAnySale =
      activeVariants.some((v) => v.sale_price !== null && v.sale_price < v.regular_price) ||
      (displayCompareAt !== null && displayCompareAt > displayPrice);

    const rawBadges = safeJson<string[]>(row.badges_json || '[]', []);
    const badges = Array.from(
      new Set([
        ...(hasAnySale ? ['SALE'] : []),
        ...rawBadges,
        ...(hasVariants && totalVariantStock === 0 ? ['OUT OF STOCK'] : []),
      ])
    );

    const serializedColors = prodColors.map((c) => {
      const colorImgs = prodImgs.filter((im) => im.color_id === c.id);
      return {
        id: c.id,
        name: c.name,
        hex: c.hex,
        price_override: c.price_override !== null && c.price_override !== undefined ? Number(c.price_override) : null,
        sale_price_override: c.sale_price_override !== null && c.sale_price_override !== undefined ? Number(c.sale_price_override) : null,
        display_order: c.display_order,
        is_active: Boolean(c.is_active),
        images: colorImgs.map((img) => ({
          id: img.id,
          color_id: img.color_id,
          image_url: img.image_url,
          alt_text: img.alt_text || `${row.name} — ${c.name}`,
          display_order: img.display_order,
          is_primary: Boolean(img.is_primary),
        })),
      };
    });

    const generalImages = prodImgs
      .filter((img) => img.color_id === null)
      .map((img) => ({
        id: img.id,
        color_id: img.color_id,
        image_url: img.image_url,
        alt_text: img.alt_text || row.name,
        display_order: img.display_order,
        is_primary: Boolean(img.is_primary),
      }));

    const fallbackImages = prodImgs.map((img) => ({
      id: img.id,
      color_id: img.color_id,
      image_url: img.image_url,
      alt_text: img.alt_text || row.name,
      display_order: img.display_order,
      is_primary: Boolean(img.is_primary),
    }));

    const primaryColorImages =
      generalImages.length > 0
        ? generalImages
        : serializedColors.find((c) => c.is_active && c.images.length > 0)?.images ||
          fallbackImages;

    const serializedDesigns = prodDesigns.map((des) => ({
      id: des.id,
      name: des.name,
      code: des.code || '',
      thumbnail_url: des.thumbnail_url || '',
      images: safeJson<string[]>(des.images_json || '[]', []),
      price_override: des.price_override !== null && des.price_override !== undefined ? Number(des.price_override) : null,
      is_active: Boolean(des.is_active),
      display_order: des.display_order,
    }));

    const serializedVariants = prodVariants.map((v) => {
      const reg = Number(v.regular_price);
      const sal = v.sale_price !== null ? Number(v.sale_price) : null;
      const eff = sal !== null ? sal : reg;
      const discountPct =
        sal !== null && reg > sal ? Math.round(((reg - sal) / reg) * 100) : null;
      return {
        id: v.id,
        color_id: v.color_id,
        size_id: v.size_id,
        size_name: v.size_name,
        design_id: v.design_id ?? null,
        design_name: v.design_name || '',
        sku: v.sku,
        barcode: v.barcode || '',
        regular_price: reg,
        sale_price: sal,
        cost_price: v.cost_price !== null && v.cost_price !== undefined ? Number(v.cost_price) : null,
        effective_price: eff,
        discount_percent: discountPct,
        stock_quantity: v.stock_quantity,
        reserved_stock: v.reserved_stock ?? 0,
        low_stock_threshold: v.low_stock_threshold ?? 3,
        price_source: v.price_source || 'base',
        weight: v.weight !== null && v.weight !== undefined ? Number(v.weight) : null,
        image_url: v.image_url || '',
        images: (() => {
          const parsed = safeJson<string[]>(v.images_json || '[]', []);
          if (parsed.length > 0) return parsed;
          return v.image_url ? [v.image_url] : [];
        })(),
        is_active: Boolean(v.is_active),
        is_in_stock: Boolean(v.is_active) && v.stock_quantity > 0,
      };
    });

    const uniqueSizes = Array.from(
      new Set(
        serializedVariants.length > 0
          ? serializedVariants.filter((v) => v.is_active).map((v) => v.size_name)
          : safeJson<string[]>(row.sizes_json, [])
      )
    );

    return {
      id: row.id,
      product_code: row.product_code,
      name: row.name,
      slug: row.slug,
      subtitle: row.subtitle,
      description: row.description,
      category: row.category,
      product_type: row.product_type,
      primary_category: row.primary_category_id
        ? catById.get(row.primary_category_id) || null
        : null,
      subcategory: row.subcategory_id ? catById.get(row.subcategory_id) || null : null,
      price: displayPrice,
      compare_at_price: displayCompareAt,
      badges,
      is_new_arrival: Boolean(row.is_new_arrival),
      is_bestseller: Boolean(row.is_bestseller),
      product_mode: row.product_mode || 'variable',
      status: row.status || (row.is_active ? 'active' : 'draft'),
      brand: row.brand || '',
      vendor: row.vendor || '',
      tags: safeJson<string[]>(row.tags_json || '[]', []),
      video_url: row.video_url || '',
      enable_colors: row.enable_colors !== undefined ? Boolean(row.enable_colors) : true,
      enable_sizes: row.enable_sizes !== undefined ? Boolean(row.enable_sizes) : true,
      enable_designs: row.enable_designs !== undefined ? Boolean(row.enable_designs) : false,
      seo_title: row.seo_title || '',
      meta_description: row.meta_description || '',
      canonical_url: row.canonical_url || '',
      weight: row.weight !== null && row.weight !== undefined ? Number(row.weight) : null,
      length: row.length !== null && row.length !== undefined ? Number(row.length) : null,
      width: row.width !== null && row.width !== undefined ? Number(row.width) : null,
      height: row.height !== null && row.height !== undefined ? Number(row.height) : null,
      shipping_class: row.shipping_class || '',
      country_of_origin: row.country_of_origin || '',
      shipping_within_city:
        row.shipping_within_city !== null && row.shipping_within_city !== undefined
          ? Number(row.shipping_within_city)
          : null,
      shipping_out_of_city:
        row.shipping_out_of_city !== null && row.shipping_out_of_city !== undefined
          ? Number(row.shipping_out_of_city)
          : null,
      colors: serializedColors,
      designs: serializedDesigns,
      sizes: uniqueSizes,
      variants: serializedVariants,
      stock_quantity: hasVariants ? totalVariantStock : row.stock_quantity,
      is_in_stock: hasVariants ? totalVariantStock > 0 : Boolean(row.is_in_stock),
      is_featured: Boolean(row.is_featured),
      sales_count: row.sales_count,
      is_active: Boolean(row.is_active),
      images: primaryColorImages,
      all_images: fallbackImages,
      fabric: row.fabric || '',
      care_instructions: row.care_instructions || '',
      fit_notes: row.fit_notes || '',
      specifications: safeJson<{ label: string; value: string }[]>(
        row.specifications_json || '[]',
        []
      ),
      review_summary: await getReviewSummaryForProduct(row.id),
      created_at: row.created_at,
    };
  })
  );
}

function serializeCollection(row: CollectionRow, productCount?: number) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    desktop_banner: row.desktop_banner,
    mobile_banner: row.mobile_banner,
    seo_title: row.seo_title,
    seo_description: row.seo_description,
    destination_url: row.destination_url || '',
    product_count_override:
      row.product_count_override !== null && row.product_count_override !== undefined
        ? Number(row.product_count_override)
        : null,
    display_order: row.display_order,
    is_active: Boolean(row.is_active),
    ...(productCount !== undefined ? { product_count: productCount } : {}),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

// ---------------- PUBLIC ROUTES ----------------

publicCollectionRouter.get('/', async (_req, res) => {
  const rows = await dbAll<CollectionRow & { product_count: number }>(
    `SELECT c.*, (
       SELECT COUNT(*) FROM collection_products cp
       JOIN products p ON p.id = cp.product_id
       WHERE cp.collection_id = c.id AND p.is_active = 1
     ) as product_count
     FROM collections c
     WHERE c.is_active = 1
     ORDER BY c.display_order ASC, c.id ASC`
  );

  res.json({
    success: true,
    data: rows.map((r) => serializeCollection(r, Number(r.product_count))),
  });
});

interface CoverflowRow {
  is_enabled: number;
  section_title: string;
  autoplay_enabled: number;
  autoplay_speed_ms: number;
  animation_speed_ms: number;
  card_spacing: number;
  visible_cards: number;
  direction: string;
}

function serializeCoverflow(row?: CoverflowRow | null) {
  return {
    is_enabled: row ? Boolean(row.is_enabled) : true,
    section_title: row?.section_title || 'Featured Collections',
    autoplay_enabled: row ? Boolean(row.autoplay_enabled) : true,
    autoplay_speed_ms: Number(row?.autoplay_speed_ms ?? 3600),
    animation_speed_ms: Number(row?.animation_speed_ms ?? 600),
    card_spacing: Number(row?.card_spacing ?? 220),
    visible_cards: Number(row?.visible_cards ?? 5),
    direction: row?.direction === 'ltr' ? 'ltr' : 'rtl',
  };
}

publicCollectionRouter.get('/coverflow-settings', async (_req, res) => {
  const row = await dbGet<CoverflowRow>('SELECT * FROM coverflow_settings WHERE id = 1');
  res.json({ success: true, data: serializeCoverflow(row) });
});

publicCollectionRouter.get('/:slug', async (req, res) => {
  const slug = req.params.slug;

  const collection = await dbGet<CollectionRow>(
    'SELECT * FROM collections WHERE slug = ? AND is_active = 1',
    [slug]
  );

  if (!collection) {
    res.status(404).json({ success: false, error: 'Collection not found.' });
    return;
  }

  // Fetch all active products in this collection to compute accurate facets & filter
  const allCollectionProducts = await dbAll<ProductRow>(
    `SELECT p.*
     FROM products p
     JOIN collection_products cp ON cp.product_id = p.id
     WHERE cp.collection_id = ? AND p.is_active = 1
     ORDER BY cp.display_order ASC, p.id ASC`,
    [collection.id]
  );

  const hydratedAll = await hydrateProducts(allCollectionProducts);

  // Build facets from actual DB products in this collection
  const primaryCategoriesMap = new Map<string, { name: string; slug: string }>();
  const subcategoriesMap = new Map<string, { name: string; slug: string }>();
  const categoriesSet = new Set<string>();
  const productTypesSet = new Set<string>();
  const sizesSet = new Set<string>();
  const colorMap = new Map<string, { name: string; hex: string; count: number }>();
  let minAvailablePrice = Infinity;
  let maxAvailablePrice = 0;
  let inStockCount = 0;
  let outOfStockCount = 0;
  let onSaleCount = 0;
  let newArrivalsCount = 0;

  for (const p of hydratedAll) {
    if (p.primary_category) {
      primaryCategoriesMap.set(p.primary_category.slug, {
        name: p.primary_category.name,
        slug: p.primary_category.slug,
      });
    }
    if (p.subcategory) {
      subcategoriesMap.set(p.subcategory.slug, {
        name: p.subcategory.name,
        slug: p.subcategory.slug,
      });
    }
    if (p.category) categoriesSet.add(p.category);
    if (p.product_type) productTypesSet.add(p.product_type);
    for (const s of p.sizes) sizesSet.add(s);
    for (const c of p.colors) {
      if (!c.is_active) continue;
      const key = c.name.toLowerCase();
      const existing = colorMap.get(key);
      if (existing) existing.count += 1;
      else colorMap.set(key, { name: c.name, hex: c.hex, count: 1 });
    }
    if (p.price < minAvailablePrice) minAvailablePrice = p.price;
    if (p.price > maxAvailablePrice) maxAvailablePrice = p.price;
    if (p.is_in_stock) inStockCount += 1;
    else outOfStockCount += 1;
    if (p.badges.includes('SALE')) onSaleCount += 1;
    if (p.is_new_arrival) newArrivalsCount += 1;
  }

  // Apply query filters
  const qGender = String(req.query.primaryCategory || '').trim().toLowerCase();
  const qSubcategory = String(req.query.subcategory || '').trim().toLowerCase();
  const qCategory = String(req.query.category || '').trim().toLowerCase();
  const qType = String(req.query.productType || '').trim().toLowerCase();
  const qColor = String(req.query.color || '').trim().toLowerCase();
  const qSize = String(req.query.size || '').trim().toLowerCase();
  const qOnSale = req.query.onSale === 'true';
  const qNewArrivals = req.query.newArrivals === 'true';
  const qInStock = req.query.inStock;
  const qMinPrice = req.query.minPrice !== undefined ? Number(req.query.minPrice) : null;
  const qMaxPrice = req.query.maxPrice !== undefined ? Number(req.query.maxPrice) : null;
  const qSearch = String(req.query.q || '').trim().toLowerCase();
  const sort = String(req.query.sort || 'featured');
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(48, Math.max(1, Number(req.query.limit || 24)));

  let filtered = hydratedAll.filter((p) => {
    if (qGender && p.primary_category?.slug.toLowerCase() !== qGender) return false;
    if (qSubcategory && p.subcategory?.slug.toLowerCase() !== qSubcategory) return false;
    if (qCategory && p.category.toLowerCase() !== qCategory) return false;
    if (qType && p.product_type.toLowerCase() !== qType) return false;
    if (qColor) {
      const matchingColor = p.colors.find((c) => c.is_active && c.name.toLowerCase() === qColor);
      if (!matchingColor) return false;
      if (p.variants.length > 0 && !p.variants.some((v) => v.color_id === matchingColor.id && v.is_in_stock)) {
        return false;
      }
    }
    if (qSize) {
      if (p.variants.length > 0) {
        if (!p.variants.some((v) => v.size_name.toLowerCase() === qSize && v.is_in_stock)) return false;
      } else if (!p.sizes.some((s) => s.toLowerCase() === qSize)) {
        return false;
      }
    }
    if (qOnSale && !p.badges.includes('SALE')) return false;
    if (qNewArrivals && !p.is_new_arrival) return false;
    if (qInStock === 'true' && !p.is_in_stock) return false;
    if (qInStock === 'false' && p.is_in_stock) return false;
    if (qMinPrice !== null && Number.isFinite(qMinPrice) && p.price < qMinPrice) return false;
    if (qMaxPrice !== null && Number.isFinite(qMaxPrice) && p.price > qMaxPrice) return false;
    if (
      qSearch &&
      !p.name.toLowerCase().includes(qSearch) &&
      !p.subtitle.toLowerCase().includes(qSearch) &&
      !p.product_code.toLowerCase().includes(qSearch)
    ) {
      return false;
    }
    return true;
  });

  // Apply sorting
  filtered = [...filtered].sort((a, b) => {
    switch (sort) {
      case 'best_selling':
        return b.sales_count - a.sales_count;
      case 'newest':
        return b.id - a.id;
      case 'price_asc':
        return a.price - b.price;
      case 'price_desc':
        return b.price - a.price;
      case 'alpha_asc':
        return a.name.localeCompare(b.name);
      case 'alpha_desc':
        return b.name.localeCompare(a.name);
      case 'featured':
      default:
        return Number(b.is_featured) - Number(a.is_featured);
    }
  });

  const totalFiltered = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / limit));
  const start = (page - 1) * limit;
  const paginated = filtered.slice(start, start + limit);

  res.json({
    success: true,
    data: {
      collection: serializeCollection(collection, hydratedAll.length),
      products: paginated,
      pagination: {
        page,
        limit,
        total: totalFiltered,
        totalPages,
      },
      facets: {
        primaryCategories: Array.from(primaryCategoriesMap.values()),
        subcategories: Array.from(subcategoriesMap.values()),
        categories: Array.from(categoriesSet),
        productTypes: Array.from(productTypesSet),
        sizes: Array.from(sizesSet),
        colors: Array.from(colorMap.values()),
        priceRange: {
          min: minAvailablePrice === Infinity ? 0 : minAvailablePrice,
          max: maxAvailablePrice,
        },
        availability: {
          inStock: inStockCount,
          outOfStock: outOfStockCount,
        },
        onSaleCount,
        newArrivalsCount,
      },
    },
  });
});

// ---------------- ADMIN ROUTES ----------------

const collectionSchema = z.object({
  name: z.string().trim().min(1, 'Collection name is required').max(120),
  slug: z
    .string()
    .trim()
    .min(1, 'Slug is required')
    .max(120)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain lowercase letters, numbers, and hyphens only'),
  description: z.string().trim().max(500).optional().default(''),
  desktop_banner: z.string().trim().max(500).optional().default(''),
  mobile_banner: z.string().trim().max(500).optional().default(''),
  seo_title: z.string().trim().max(160).optional().default(''),
  seo_description: z.string().trim().max(320).optional().default(''),
  destination_url: z.string().trim().max(400).optional().default(''),
  product_count_override: z.coerce.number().int().min(0).nullable().optional().default(null),
  display_order: z.coerce.number().int().min(0).optional().default(0),
  is_active: z.boolean().optional().default(true),
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxUploadSizeMb * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedUploadMime(file.mimetype)) {
      cb(new Error('Invalid file type. Allowed formats: JPG, JPEG, PNG, and WebP.'));
      return;
    }
    cb(null, true);
  },
});

adminCollectionRouter.use(requireAdmin);

const coverflowSchema = z.object({
  is_enabled: z.boolean(),
  section_title: z.string().trim().min(1).max(120),
  autoplay_enabled: z.boolean(),
  autoplay_speed_ms: z.coerce.number().int().min(1000).max(15000),
  animation_speed_ms: z.coerce.number().int().min(150).max(2000),
  card_spacing: z.coerce.number().int().min(120).max(340),
  visible_cards: z.coerce.number().int().refine((n) => [3, 5, 7].includes(n), 'Visible cards must be 3, 5, or 7'),
  direction: z.enum(['rtl', 'ltr']),
});

adminCollectionRouter.put('/coverflow-settings', async (req, res) => {
  const parsed = coverflowSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message || 'Invalid coverflow settings.',
    });
    return;
  }
  const d = parsed.data;
  await dbRun(
    `INSERT INTO coverflow_settings (
      id, is_enabled, section_title, autoplay_enabled, autoplay_speed_ms,
      animation_speed_ms, card_spacing, visible_cards, direction, updated_at
    ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(id) DO UPDATE SET
      is_enabled = excluded.is_enabled,
      section_title = excluded.section_title,
      autoplay_enabled = excluded.autoplay_enabled,
      autoplay_speed_ms = excluded.autoplay_speed_ms,
      animation_speed_ms = excluded.animation_speed_ms,
      card_spacing = excluded.card_spacing,
      visible_cards = excluded.visible_cards,
      direction = excluded.direction,
      updated_at = datetime('now')`,
    [
      d.is_enabled ? 1 : 0,
      d.section_title,
      d.autoplay_enabled ? 1 : 0,
      d.autoplay_speed_ms,
      d.animation_speed_ms,
      d.card_spacing,
      d.visible_cards,
      d.direction,
    ]
  );
  const row = await dbGet<CoverflowRow>('SELECT * FROM coverflow_settings WHERE id = 1');
  res.json({ success: true, data: serializeCoverflow(row) });
});

adminCollectionRouter.post('/reorder', async (req, res) => {
  const parsed = z.array(z.number().int().positive()).safeParse(req.body?.orderedIds);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: 'orderedIds array is required.' });
    return;
  }
  await dbTransaction(async () => {
    for (let idx = 0; idx < parsed.data.length; idx += 1) {
      await dbRun('UPDATE collections SET display_order = ? WHERE id = ?', [
        idx,
        parsed.data[idx],
      ]);
    }
  });
  res.json({ success: true, data: { orderedIds: parsed.data } });
});

adminCollectionRouter.get('/', async (_req, res) => {
  const rows = await dbAll<CollectionRow & { product_count: number }>(
    `SELECT c.*, (
       SELECT COUNT(*) FROM collection_products cp WHERE cp.collection_id = c.id
     ) as product_count
     FROM collections c
     ORDER BY c.display_order ASC, c.id ASC`
  );

  const assignments = await dbAll<{ collection_id: number; product_id: number }>(
    'SELECT collection_id, product_id FROM collection_products ORDER BY display_order ASC'
  );

  const prodIdsByCol = new Map<number, number[]>();
  for (const a of assignments) {
    const arr = prodIdsByCol.get(a.collection_id) || [];
    arr.push(a.product_id);
    prodIdsByCol.set(a.collection_id, arr);
  }

  res.json({
    success: true,
    data: rows.map((r) => ({
      ...serializeCollection(r, Number(r.product_count)),
      product_ids: prodIdsByCol.get(r.id) || [],
    })),
  });
});

adminCollectionRouter.post('/', async (req, res) => {
  const parsed = collectionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message || 'Validation failed.',
    });
    return;
  }

  const d = parsed.data;

  const dup = await dbGet<{ id: number }>('SELECT id FROM collections WHERE slug = ?', [d.slug]);
  if (dup) {
    res.status(400).json({ success: false, error: 'A collection with this slug already exists.' });
    return;
  }

  const result = await dbRun(
    `INSERT INTO collections (
      name, slug, description, desktop_banner, mobile_banner,
      seo_title, seo_description, destination_url, product_count_override, display_order, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      d.name,
      d.slug,
      d.description,
      d.desktop_banner,
      d.mobile_banner,
      d.seo_title,
      d.seo_description,
      d.destination_url,
      d.product_count_override,
      d.display_order,
      d.is_active ? 1 : 0,
    ]
  );

  const created = await dbGet<CollectionRow>('SELECT * FROM collections WHERE id = ?', [
    Number(result.lastInsertRowid),
  ]);
  if (!created) {
    res.status(500).json({ success: false, error: 'Failed to load created collection.' });
    return;
  }

  res.status(201).json({ success: true, data: serializeCollection(created, 0) });
});

adminCollectionRouter.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ success: false, error: 'Invalid collection ID.' });
    return;
  }

  const parsed = collectionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: parsed.error.issues[0]?.message || 'Validation failed.',
    });
    return;
  }

  const d = parsed.data;
  const existing = await dbGet<{ id: number }>('SELECT id FROM collections WHERE id = ?', [id]);
  if (!existing) {
    res.status(404).json({ success: false, error: 'Collection not found.' });
    return;
  }

  const dup = await dbGet<{ id: number }>('SELECT id FROM collections WHERE slug = ? AND id != ?', [
    d.slug,
    id,
  ]);
  if (dup) {
    res.status(400).json({ success: false, error: 'Another collection already uses this slug.' });
    return;
  }

  await dbRun(
    `UPDATE collections SET
      name = ?, slug = ?, description = ?, desktop_banner = ?, mobile_banner = ?,
      seo_title = ?, seo_description = ?, destination_url = ?, product_count_override = ?,
      display_order = ?, is_active = ?, updated_at = datetime('now')
     WHERE id = ?`,
    [
      d.name,
      d.slug,
      d.description,
      d.desktop_banner,
      d.mobile_banner,
      d.seo_title,
      d.seo_description,
      d.destination_url,
      d.product_count_override,
      d.display_order,
      d.is_active ? 1 : 0,
      id,
    ]
  );

  const updated = await dbGet<CollectionRow>('SELECT * FROM collections WHERE id = ?', [id]);
  if (!updated) {
    res.status(404).json({ success: false, error: 'Collection not found.' });
    return;
  }
  res.json({ success: true, data: serializeCollection(updated) });
});

adminCollectionRouter.patch('/:id/status', async (req, res) => {
  const id = Number(req.params.id);
  const isActive = Boolean(req.body?.is_active);
  const existing = await dbGet<{ id: number }>('SELECT id FROM collections WHERE id = ?', [id]);
  if (!existing) {
    res.status(404).json({ success: false, error: 'Collection not found.' });
    return;
  }

  await dbRun(`UPDATE collections SET is_active = ?, updated_at = datetime('now') WHERE id = ?`, [
    isActive ? 1 : 0,
    id,
  ]);

  const updated = await dbGet<CollectionRow>('SELECT * FROM collections WHERE id = ?', [id]);
  if (!updated) {
    res.status(404).json({ success: false, error: 'Collection not found.' });
    return;
  }
  res.json({ success: true, data: serializeCollection(updated) });
});

adminCollectionRouter.put('/:id/products', async (req, res) => {
  const id = Number(req.params.id);
  const productIds = z.array(z.number().int().positive()).safeParse(req.body?.productIds);
  if (!productIds.success) {
    res.status(400).json({ success: false, error: 'productIds array is required.' });
    return;
  }

  await dbTransaction(async () => {
    await dbRun('DELETE FROM collection_products WHERE collection_id = ?', [id]);
    for (let idx = 0; idx < productIds.data.length; idx += 1) {
      await dbRun(
        'INSERT INTO collection_products (collection_id, product_id, display_order) VALUES (?, ?, ?)',
        [id, productIds.data[idx], idx]
      );
    }
  });

  res.json({ success: true, data: { collection_id: id, product_ids: productIds.data } });
});

adminCollectionRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const existing = await dbGet<{ id: number }>('SELECT id FROM collections WHERE id = ?', [id]);
  if (!existing) {
    res.status(404).json({ success: false, error: 'Collection not found.' });
    return;
  }
  await dbRun('DELETE FROM collections WHERE id = ?', [id]);
  res.json({ success: true, data: { id } });
});

adminCollectionRouter.post(
  '/upload-banner',
  (req: Request, res: Response, next: NextFunction) => {
    upload.single('image')(req, res, (err: unknown) => {
      if (err) {
        const msg = err instanceof Error ? err.message : 'Upload failed.';
        res.status(400).json({ success: false, error: msg });
        return;
      }
      next();
    });
  },
  async (req: Request, res: Response) => {
    if (!req.file) {
      res.status(400).json({ success: false, error: 'No banner image provided.' });
      return;
    }
    try {
      const result = await processAndSaveFolderImage(req.file.buffer, 'banners');
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      res.status(400).json({
        success: false,
        error: err instanceof Error ? err.message : 'Image processing failed.',
      });
    }
  }
);
