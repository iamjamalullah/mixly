import { dbAll, dbRun } from '../db/adapter.js';
import { ensureCategorySeoColumns } from '../routes/categoryRoutes.js';

export const CATEGORY_SEO_UPDATES: Record<
  string,
  { seo_title: string; meta_description: string; description: string }
> = {
  'electronic-items': {
    seo_title: 'Electronic Accessories & Fast Charging Cables | Mixly Pakistan',
    meta_description:
      'Shop 60W and 100W fast charging cables and dressing table organizer boxes at Mixly Pakistan. Cash on Delivery available across Pakistan.',
    description:
      'Explore practical tech accessories at Mixly Pakistan including 100W 3-in-1 nylon braided cables, 5-in-1 60W data cable sets, and compact desk organizers.',
  },
  bags: {
    seo_title: 'Kids Backpacks & Everyday Tote Bags | Mixly Pakistan',
    meta_description:
      'Shop quilted kids backpacks and classic beige everyday tote bags at Mixly Pakistan. Cash on Delivery available across Pakistan.',
    description:
      'Discover everyday carry essentials at Mixly Pakistan featuring the Miss Cat galaxy quilted kids backpack in 4 colors and our classic beige tote bag.',
  },
  'house-hold': {
    seo_title: 'Home Organizers, Storage & Lifestyle Essentials | Mixly Pakistan',
    meta_description:
      'Shop wardrobe cabinets, LED makeup organizers, stainless steel lunch boxes, and home storage essentials at Mixly Pakistan with COD.',
    description:
      'Browse home and lifestyle essentials at Mixly Pakistan including modular wardrobe cabinets, jewelry & makeup organizers, kitchen storage, and everyday accessories.',
  },
  'men-wallet': {
    seo_title: "Men's 100% Pure Leather Wallets | Mixly Pakistan",
    meta_description:
      'Shop slim 2-portion and long pure leather wallets in black, brown, and dark blue at Mixly Pakistan. Cash on Delivery across Pakistan.',
    description:
      "Crafted from genuine leather, Mixly Pakistan's men's wallet collection includes compact 11×8 cm bifolds and 16.5×9 cm coat-pocket organizers.",
  },
};

export const PRODUCT_SEO_OVERRIDES: Record<
  string,
  { seo_title?: string; meta_description?: string }
> = {
  'miss-cat-galaxy-planet-print-quilted-kids-backpack': {
    seo_title: 'Miss Cat Galaxy Planet-Print Quilted Kids Backpack – Pom-Pom Charm | Mixly Pakistan',
    meta_description:
      'Shop the Miss Cat Galaxy Planet-Print Quilted Kids Backpack with padded straps, zippered pockets & pom-pom charm in 4 colors at Mixly Pakistan.',
  },
  'half-long-pure-leather-light-weight-wallet': {
    seo_title: 'Half Long Pure Leather Wallet – Pebbled Multi-Card (16.5 × 9 cm) | Mixly Pakistan',
    meta_description:
      'Shop the Mixly Pakistan pebbled pure leather long coat-pocket wallet (16.5 × 9 cm) with multi-card slots and zip pocket. Cash on Delivery available.',
  },
  'pure-leather-2-portion-light-wallet': {
    seo_title: 'Pure Leather 2-Portion Compact Bifold Wallet – Slim Carry (11 × 8 cm) | Mixly Pakistan',
    meta_description:
      'Shop the Mixly Pakistan genuine leather compact bifold wallet (11 × 8 cm) with 2 cash portions and slim pocket fit. Cash on Delivery available.',
  },
  'pure-leather-blue-2-portion-wallet': {
    seo_title: 'Pure Leather Blue 2-Portion Wallet – Multi-Card Bifold | Mixly Pakistan',
    meta_description:
      'Shop the Mixly Pakistan dark blue genuine leather 2-portion wallet with multi-card slots and slim bifold profile. Cash on Delivery across Pakistan.',
  },
  '5-in-1-data-cable-set-all-solutions-in-one-data-cable-set-60w-fast-charging': {
    meta_description:
      'Shop the 5-in-1 60W fast charging data cable set in compact travel case at Mixly Pakistan. Cash on Delivery available across Pakistan.',
  },
  'arabic-aura-matte-black-watch': {
    seo_title: 'Arabic Aura Matte Black Watch – Arabic Dial & Butterfly Clasp | Mixly Pakistan',
    meta_description:
      'Shop the Arabic Aura Matte Black Watch with Arabic numeral dial and secure butterfly clasp at Mixly Pakistan. Cash on Delivery nationwide.',
  },
};

export function replaceLegacyBrand(input: string): string {
  return String(input || '')
    .replace(/Save\s*(?:&amp;|&|and)\s*Smile\s*Pakistan/gi, 'Mixly Pakistan')
    .replace(/Save\s*(?:&amp;|&|and)\s*Smile/gi, 'Mixly Pakistan')
    .replace(/saveandsmile/gi, 'mixly');
}

const VIEW_LABELS = [
  'front view',
  'angle view',
  'detail view',
  'interior and compartment view',
  'side profile view',
  'close-up texture view',
  'lifestyle view',
  'feature showcase view',
  'back view',
  'full product view',
];

export async function applyPhase2CatalogSeo(): Promise<{
  productsUpdated: number;
  categoriesUpdated: number;
  collectionsUpdated: number;
  imagesUpdated: number;
}> {
  await ensureCategorySeoColumns();

  let categoriesUpdated = 0;
  const categories = await dbAll<{
    id: number;
    name: string;
    slug: string;
    description?: string;
    seo_title?: string;
    meta_description?: string;
  }>('SELECT id, name, slug, description, seo_title, meta_description FROM categories WHERE is_active = 1');

  for (const cat of categories) {
    const preset = CATEGORY_SEO_UPDATES[cat.slug];
    const nextTitle = replaceLegacyBrand(cat.seo_title?.trim() || preset?.seo_title || `${cat.name} | Mixly Pakistan`);
    const nextMeta = replaceLegacyBrand(
      cat.meta_description?.trim() ||
        preset?.meta_description ||
        `Explore ${cat.name} at Mixly Pakistan with nationwide Cash on Delivery.`
    );
    const nextDesc = replaceLegacyBrand(
      cat.description?.trim() ||
        preset?.description ||
        `Shop ${cat.name} at Mixly Pakistan.`
    );
    if (
      nextTitle !== (cat.seo_title || '') ||
      nextMeta !== (cat.meta_description || '') ||
      nextDesc !== (cat.description || '')
    ) {
      await dbRun(
        'UPDATE categories SET seo_title = ?, meta_description = ?, description = ? WHERE id = ?',
        [nextTitle, nextMeta, nextDesc, cat.id]
      );
      categoriesUpdated++;
    }
  }

  let collectionsUpdated = 0;
  const collections = await dbAll<{
    id: number;
    seo_title: string;
    seo_description: string;
    description: string;
  }>('SELECT id, seo_title, seo_description, description FROM collections');
  for (const col of collections) {
    const nextTitle = replaceLegacyBrand(col.seo_title || '');
    const nextSeoDesc = replaceLegacyBrand(col.seo_description || '');
    const nextDesc = replaceLegacyBrand(col.description || '');
    if (
      nextTitle !== (col.seo_title || '') ||
      nextSeoDesc !== (col.seo_description || '') ||
      nextDesc !== (col.description || '')
    ) {
      await dbRun(
        'UPDATE collections SET seo_title = ?, seo_description = ?, description = ? WHERE id = ?',
        [nextTitle, nextSeoDesc, nextDesc, col.id]
      );
      collectionsUpdated++;
    }
  }

  let productsUpdated = 0;
  let imagesUpdated = 0;
  const products = await dbAll<{
    id: number;
    slug: string;
    name: string;
    subtitle: string;
    description: string;
    seo_title: string;
    meta_description: string;
  }>("SELECT id, slug, name, subtitle, description, seo_title, meta_description FROM products WHERE is_active = 1");

  for (const p of products) {
    const override = PRODUCT_SEO_OVERRIDES[p.slug];
    const cleanName = replaceLegacyBrand(p.name);
    const cleanSubtitle = replaceLegacyBrand(p.subtitle || '');
    const cleanDesc = replaceLegacyBrand(p.description || '');
    const nextSeoTitle = replaceLegacyBrand(
      override?.seo_title || p.seo_title?.trim() || `${cleanName} | Mixly Pakistan`
    );
    const nextMetaDesc = replaceLegacyBrand(
      override?.meta_description ||
        p.meta_description?.trim() ||
        `Shop ${cleanName} at Mixly Pakistan. Cash on Delivery available across Pakistan.`
    ).slice(0, 320);

    if (
      cleanName !== p.name ||
      cleanSubtitle !== (p.subtitle || '') ||
      cleanDesc !== (p.description || '') ||
      nextSeoTitle !== (p.seo_title || '') ||
      nextMetaDesc !== (p.meta_description || '')
    ) {
      await dbRun(
        'UPDATE products SET name = ?, subtitle = ?, description = ?, seo_title = ?, meta_description = ? WHERE id = ?',
        [cleanName, cleanSubtitle, cleanDesc, nextSeoTitle, nextMetaDesc, p.id]
      );
      productsUpdated++;
    }

    const imgs = await dbAll<{ id: number; alt_text: string }>(
      'SELECT id, alt_text FROM product_images WHERE product_id = ? ORDER BY display_order ASC, id ASC',
      [p.id]
    );
    const seenAlts = new Set<string>();
    for (let i = 0; i < imgs.length; i++) {
      const img = imgs[i];
      let candidate = replaceLegacyBrand((img.alt_text || '').trim()) || cleanName;
      if (seenAlts.has(candidate.toLowerCase())) {
        const suffix = VIEW_LABELS[i] || `view ${i + 1}`;
        candidate = `${cleanName} – ${suffix}`;
      }
      seenAlts.add(candidate.toLowerCase());
      if (candidate !== (img.alt_text || '')) {
        await dbRun('UPDATE product_images SET alt_text = ? WHERE id = ?', [candidate, img.id]);
        imagesUpdated++;
      }
    }
  }

  return { productsUpdated, categoriesUpdated, collectionsUpdated, imagesUpdated };
}
