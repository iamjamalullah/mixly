import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import {
  generateCollectionBannerVariants,
  generateProductImageAsset,
  generateSeedLogoAssets,
  generateSeedVariantsFromSource,
} from '../services/imageService.js';
import { scanAndGroupProductImages } from '../services/productImportService.js';
import { dbAll, dbGet, dbRun, isPostgresMode } from './adapter.js';
import { runMigrations } from './database.js';

interface SeedSlideDefinition {
  slug: string;
  sourceFile: string;
  title: string;
  subtitle: string;
  description: string;
  image_alt: string;
  button_text: string;
  button_url: string;
  secondary_button_text: string;
  secondary_button_url: string;
  text_alignment: 'left' | 'center' | 'right';
  text_position:
    | 'top-left'
    | 'top-center'
    | 'top-right'
    | 'center-left'
    | 'center'
    | 'center-right'
    | 'bottom-left'
    | 'bottom-center'
    | 'bottom-right';
  text_color: string;
  overlay_opacity: number;
  image_position: string;
  display_order: number;
  is_active: number;
}

const SEED_SLIDES: SeedSlideDefinition[] = [
  {
    slug: 'signature-atelier',
    sourceFile: 'Sajal-WEBSITE-BANNER-1_1660x.avif',
    title: 'The Signature Edit',
    subtitle: 'ATELIER COUTURE',
    description: 'Timeless silhouettes crafted in fine handwoven textiles and luminous embroidery.',
    image_alt: 'Signature Couture luxury womenswear editorial campaign',
    button_text: 'Explore Collection',
    button_url: '/collections/signature-edit',
    secondary_button_text: 'View Lookbook',
    secondary_button_url: '#lookbook-signature',
    text_alignment: 'left',
    text_position: 'bottom-left',
    text_color: '#FFFFFF',
    overlay_opacity: 0.34,
    image_position: 'center 25%',
    display_order: 0,
    is_active: 1,
  },
  {
    slug: 'summer-lawn',
    sourceFile: 'Lawn-WEBSITE-BANNER_3e77944a-88cc-4f3f-bf57-fe4159c169bf_1660x.avif',
    title: "Summer Lawn '26",
    subtitle: 'BOTANICAL WEAVES',
    description: 'Breathable artisanal prints tailored for effortless daytime elegance.',
    image_alt: 'Summer Lawn 2026 botanical print luxury fashion banner',
    button_text: 'Shop Lawn',
    button_url: '/collections/summer-lawn',
    secondary_button_text: '',
    secondary_button_url: '',
    text_alignment: 'left',
    text_position: 'bottom-left',
    text_color: '#FFFFFF',
    overlay_opacity: 0.32,
    image_position: 'center 20%',
    display_order: 1,
    is_active: 1,
  },
  {
    slug: 'heritage-khaddar',
    sourceFile: 'khaddar-WEBSITE-BANNER_d4f1147f-a3cb-43d2-bc3e-0ed033cd4d5b_1660x.webp',
    title: 'Heritage Khaddar',
    subtitle: 'AUTUMN / WINTER',
    description: 'Richly textured winter weaves designed with modern architectural drape.',
    image_alt: 'Heritage Khaddar autumn winter luxury apparel campaign',
    button_text: 'Discover Khaddar',
    button_url: '/collections/heritage-khaddar',
    secondary_button_text: 'Craftsmanship',
    secondary_button_url: '#craft-khaddar',
    text_alignment: 'right',
    text_position: 'bottom-right',
    text_color: '#FFFFFF',
    overlay_opacity: 0.38,
    image_position: 'center 25%',
    display_order: 2,
    is_active: 1,
  },
  {
    slug: 'menswear-atelier',
    sourceFile: 'Mensweari-WEBSITE-BANNER_1660x.webp',
    title: 'The Menswear Atelier',
    subtitle: 'BESPOKE TAILORING',
    description: 'Sharp structure meets understated luxury in every hand-finished stitch.',
    image_alt: 'Menswear Atelier tailored luxury menswear editorial',
    button_text: 'Shop Menswear',
    button_url: '/collections/menswear-atelier',
    secondary_button_text: '',
    secondary_button_url: '',
    text_alignment: 'left',
    text_position: 'bottom-left',
    text_color: '#FFFFFF',
    overlay_opacity: 0.36,
    image_position: 'center 20%',
    display_order: 3,
    is_active: 1,
  },
  {
    slug: 'contemporary-pret',
    sourceFile: 'Girlie-Vibe-WEBSITE-BANNER_117114a1-667b-4737-9d2f-8712c7483a78_1660x.webp',
    title: 'Pret-a-Porter',
    subtitle: 'CONTEMPORARY EDIT',
    description: 'Effortless day-to-evening silhouettes with refined tonal detailing.',
    image_alt: 'Contemporary Pret-a-Porter luxury ready to wear collection',
    button_text: 'Shop Pret',
    button_url: '/collections/pret-a-porter',
    secondary_button_text: '',
    secondary_button_url: '',
    text_alignment: 'center',
    text_position: 'bottom-center',
    text_color: '#FFFFFF',
    overlay_opacity: 0.35,
    image_position: 'center 25%',
    display_order: 4,
    is_active: 1,
  },
  {
    slug: 'campaign-film',
    sourceFile: 'videoframe_4511.png',
    title: 'Maison Editorial',
    subtitle: 'CAMPAIGN FILM',
    description: 'A study in movement, light, and artisanal textile heritage.',
    image_alt: 'Maison Editorial campaign film still',
    button_text: 'Explore Editorial',
    button_url: '/collections/maison-editorial',
    secondary_button_text: '',
    secondary_button_url: '',
    text_alignment: 'left',
    text_position: 'bottom-left',
    text_color: '#FFFFFF',
    overlay_opacity: 0.38,
    image_position: 'center center',
    display_order: 5,
    is_active: 1,
  },
];

const STATIC_PRODUCT_IMAGE_COUNTS: Record<string, number> = {
  'PRO-01': 5,
  'PRO-02': 4,
  'PRO-03': 4,
  'PRO-04': 4,
  'PRO-05': 2,
  'PRO-06': 4,
};

export async function ensureCoreDefaults(): Promise<void> {
  const [adminCount, footerExists, pdpExists] = await Promise.all([
    dbGet<{ cnt: number | string }>('SELECT COUNT(*) as cnt FROM admins'),
    dbGet('SELECT 1 as ok FROM footer_settings WHERE id = 1'),
    dbGet('SELECT 1 as ok FROM pdp_settings WHERE id = 1'),
  ]);

  const tasks: Promise<unknown>[] = [];

  if (Number(adminCount?.cnt || 0) === 0) {
    tasks.push(
      bcrypt.hash(env.adminPassword, 10).then((passwordHash) =>
        dbRun(
          `INSERT INTO admins (email, password_hash, name, role) VALUES (?, ?, ?, 'admin')`,
          [env.adminEmail, passwordHash, 'Mixly Administrator']
        )
      )
    );
  }

  if (!footerExists) {
    const logos = [
      {
        id: 'mixly',
        label: 'Mixly Official Logo',
        url: '/uploads/logos/mixly-logo.webp',
      },
      {
        id: 'mixly-white',
        label: 'Mixly White Logo',
        url: '/uploads/logos/mixly-logo-white.webp',
      },
    ];
    const columns = [
      {
        heading: 'Categories',
        links: [
          { label: 'House Hold', url: '/category/house-hold' },
          { label: 'Women', url: '/category/women' },
          { label: 'Men', url: '/category/men' },
          { label: 'All Products', url: '/category/house-hold' },
        ],
      },
      {
        heading: 'Customer Care',
        links: [
          { label: 'Track Your Order', url: '/track-order' },
          { label: 'Shopping Cart', url: '/checkout' },
          { label: 'Shipping & Delivery', url: '/track-order' },
          { label: 'Returns & Exchanges', url: '/track-order' },
        ],
      },
      {
        heading: 'Mixly',
        links: [
          { label: 'Home Showcase', url: '/' },
          { label: 'Featured Deals', url: '/' },
        ],
      },
    ];
    const socials = [
      { platform: 'Instagram', url: '#social-instagram' },
      { platform: 'Facebook', url: '#social-facebook' },
    ];
    tasks.push(
      dbRun(
        `INSERT INTO footer_settings (
          id, logo_url, available_logos_json, brand_description, columns_json,
          contact_email, contact_phone, contact_address, support_hours,
          social_links_json, show_newsletter, newsletter_heading, newsletter_subtext,
          copyright_text, privacy_policy_url, terms_url,
          bg_color, text_color, muted_color, accent_color
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          '/uploads/logos/mixly-logo.webp',
          JSON.stringify(logos),
          'Mixly — A luxury house of 100% pure leather wallets, ladies purses, handcrafted belts, signature fragrances, and timeless watches delivered across Pakistan.',
          JSON.stringify(columns),
          'info@mixly.pk',
          '0333 7221552',
          'Mixly Store, Pakistan',
          'Mon – Sat, 10:00 AM – 8:00 PM',
          JSON.stringify(socials),
          'Newsletter Signup',
          'Subscribe to receive exclusive Mixly deals, new gadget drops, and seasonal offers.',
          '© 2026 Mixly. All rights reserved.',
          '#privacy-policy',
          '#terms-and-conditions',
          '#FAF8F4',
          '#181615',
          '#6B645C',
          '#B3881E',
        ]
      )
    );
  }

  if (!pdpExists) {
    const defaultAssurances = [
      {
        id: 'safe-payment',
        title: 'Safe Payment',
        description: 'Encrypted checkout and trusted local payment methods.',
        icon: 'shield-check',
        enabled: true,
        display_order: 0,
      },
      {
        id: 'secure-logistics',
        title: 'Secure Logistics',
        description: 'Carefully packaged and tracked nationwide dispatch.',
        icon: 'truck',
        enabled: true,
        display_order: 1,
      },
      {
        id: 'customer-services',
        title: 'Customer Services',
        description: 'Dedicated order support Mon–Sat.',
        icon: 'headphones',
        enabled: true,
        display_order: 2,
      },
      {
        id: 'privacy-protection',
        title: 'Privacy Protection',
        description: 'Your personal information is kept strictly confidential.',
        icon: 'lock',
        enabled: true,
        display_order: 3,
      },
    ];
    tasks.push(
      dbRun(
        `INSERT INTO pdp_settings (id, delivery_enabled, delivery_text, delivery_subtext, assurances_json)
         VALUES (1, 1, 'Fast nationwide delivery', 'Dispatched within 24–48 business hours.', ?)`,
        [JSON.stringify(defaultAssurances)]
      )
    );
  }

  if (tasks.length > 0) {
    await Promise.all(tasks);
  }
}

export async function seedDatabase(): Promise<void> {
  const useCloudMedia = isPostgresMode() || env.isVercel || !fs.existsSync(env.sourceHeroImagesDir);
  const mediaPrefix = useCloudMedia ? '/seed-media' : '/uploads';

  // 1. Seed default admin if none exists
  const adminCount = await dbGet<{ cnt: number | string }>('SELECT COUNT(*) as cnt FROM admins');
  if (Number(adminCount?.cnt || 0) === 0) {
    const passwordHash = await bcrypt.hash(env.adminPassword, 12);
    await dbRun(
      `INSERT INTO admins (email, password_hash, name, role) VALUES (?, ?, ?, 'admin')`,
      [env.adminEmail, passwordHash, 'Atelier Administrator']
    );
    console.log(`[seed] Created default admin user (${env.adminEmail})`);
  }

  // 2. Seed hero slides if none exist
  const slideCount = await dbGet<{ cnt: number | string }>('SELECT COUNT(*) as cnt FROM hero_slides');
  if (Number(slideCount?.cnt || 0) === 0) {
    for (const slide of SEED_SLIDES) {
      let desktopUrl = `${mediaPrefix}/desktop/${slide.slug}-desktop.webp`;
      let mobileUrl = `${mediaPrefix}/mobile/${slide.slug}-mobile.webp`;

      if (!useCloudMedia) {
        const sourcePath = path.join(env.sourceHeroImagesDir, slide.sourceFile);
        if (fs.existsSync(sourcePath)) {
          const generated = await generateSeedVariantsFromSource(sourcePath, slide.slug);
          desktopUrl = generated.desktopUrl;
          mobileUrl = generated.mobileUrl;
        }
      }

      await dbRun(
        `INSERT INTO hero_slides (
          title, subtitle, description, desktop_image, mobile_image, image_alt,
          button_text, button_url, secondary_button_text, secondary_button_url,
          text_alignment, text_position, text_color, overlay_opacity, image_position,
          display_order, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          slide.title,
          slide.subtitle,
          slide.description,
          desktopUrl,
          mobileUrl,
          slide.image_alt,
          slide.button_text,
          slide.button_url,
          slide.secondary_button_text,
          slide.secondary_button_url,
          slide.text_alignment,
          slide.text_position,
          slide.text_color,
          slide.overlay_opacity,
          slide.image_position,
          slide.display_order,
          slide.is_active,
        ]
      );
    }
    console.log(`[seed] Seeded ${SEED_SLIDES.length} hero slides.`);
  }

  // 3. Seed footer settings if not present
  const footerExists = await dbGet('SELECT 1 as ok FROM footer_settings WHERE id = 1');
  if (!footerExists) {
    let logos = [
      {
        id: 'transparent',
        label: 'Primary Transparent Logo (Recommended)',
        url: `${mediaPrefix}/logos/hania-logo-transparent.png`,
      },
      {
        id: 'original',
        label: 'Original White-Background Logo',
        url: `${mediaPrefix}/logos/hania-logo-original.png`,
      },
    ];

    if (!useCloudMedia && fs.existsSync(env.sourceLogoDir)) {
      const logoFilePath = path.join(
        env.sourceLogoDir,
        'a_clean_png_logo_on_a_white_background_the_same_d.png'
      );
      if (fs.existsSync(logoFilePath)) {
        logos = await generateSeedLogoAssets(logoFilePath);
      }
    }

    const defaultLogoUrl = logos[0]?.url || `${mediaPrefix}/logos/hania-logo-transparent.png`;
    const defaultColumns = [
      {
        heading: 'Collections',
        links: [
          { label: 'Signature Edit', url: '/collections/signature-edit' },
          { label: "Summer Lawn '26", url: '/collections/summer-lawn' },
          { label: 'Heritage Khaddar', url: '/collections/heritage-khaddar' },
          { label: 'Menswear Atelier', url: '/collections/menswear-atelier' },
          { label: 'Pret-a-Porter', url: '/collections/pret-a-porter' },
        ],
      },
      {
        heading: 'Customer Care',
        links: [
          { label: 'Contact Us', url: '#contact' },
          { label: 'Shipping & Delivery', url: '#shipping' },
          { label: 'Returns & Exchanges', url: '#returns' },
          { label: 'Size & Fit Guide', url: '#size-guide' },
          { label: 'Track Your Order', url: '#track-order' },
        ],
      },
      {
        heading: 'The House',
        links: [
          { label: 'About Hania Clothing Co.', url: '#about' },
          { label: 'Artisanal Craftsmanship', url: '#craftsmanship' },
          { label: 'Editorial Lookbook', url: '/collections/maison-editorial' },
          { label: 'Store Locator', url: '#stores' },
        ],
      },
    ];

    const defaultSocials = [
      { platform: 'Instagram', url: '#social-instagram' },
      { platform: 'Facebook', url: '#social-facebook' },
      { platform: 'Pinterest', url: '#social-pinterest' },
    ];

    await dbRun(
      `INSERT INTO footer_settings (
        id, logo_url, available_logos_json, brand_description, columns_json,
        contact_email, contact_phone, contact_address, support_hours,
        social_links_json, show_newsletter, newsletter_heading, newsletter_subtext,
        copyright_text, privacy_policy_url, terms_url,
        bg_color, text_color, muted_color, accent_color
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        defaultLogoUrl,
        JSON.stringify(logos),
        'Timeless luxury apparel crafted with heritage textiles, modern silhouettes, and understated elegance.',
        JSON.stringify(defaultColumns),
        'care@example-brand.com',
        '+00 000 000 0000',
        'Flagship Boutique Address (Edit in Admin)',
        'Mon – Sat, 10:00 AM – 7:00 PM',
        JSON.stringify(defaultSocials),
        'Newsletter Signup',
        'Subscribe to receive private previews, seasonal lookbooks, and atelier updates.',
        '© 2026 Hania Clothing Co. All rights reserved.',
        '#privacy-policy',
        '#terms-and-conditions',
        '#FAF8F4',
        '#181615',
        '#6B645C',
        '#B3881E',
      ]
    );
  }

  // 4. Seed collections
  const collectionCount = await dbGet<{ cnt: number | string }>('SELECT COUNT(*) as cnt FROM collections');
  if (Number(collectionCount?.cnt || 0) === 0) {
    let bannerDesktop = `${mediaPrefix}/banners/product-page-banner-desktop.webp`;
    let bannerMobile = `${mediaPrefix}/banners/product-page-banner-mobile.webp`;

    if (!useCloudMedia) {
      const bannerSource = path.join(env.sourceHeroImagesDir, 'Product page banner.png');
      if (fs.existsSync(bannerSource)) {
        const res = await generateCollectionBannerVariants(bannerSource, 'product-page');
        bannerDesktop = res.desktopUrl;
        bannerMobile = res.mobileUrl;
      }
    }

    const seedCollections = [
      {
        name: 'The Signature Edit',
        slug: 'signature-edit',
        description: 'Timeless silhouettes crafted in fine handwoven textiles and luminous embroidery.',
        seo_title: 'The Signature Edit | Hania Clothing Co.',
        seo_description: 'Shop The Signature Edit couture & luxury ensembles.',
      },
      {
        name: "Summer Lawn '26",
        slug: 'summer-lawn',
        description: 'Breathable artisanal botanical prints tailored for effortless daytime elegance.',
        seo_title: "Summer Lawn '26 | Hania Clothing Co.",
        seo_description: 'Explore breathable luxury Summer Lawn 2026.',
      },
      {
        name: 'Heritage Khaddar',
        slug: 'heritage-khaddar',
        description: 'Richly textured winter weaves designed with modern architectural drape.',
        seo_title: 'Heritage Khaddar | Hania Clothing Co.',
        seo_description: 'Shop Heritage Khaddar autumn & winter collection.',
      },
      {
        name: 'The Menswear Atelier',
        slug: 'menswear-atelier',
        description: 'Sharp structure meets understated luxury in every hand-finished stitch.',
        seo_title: 'The Menswear Atelier | Hania Clothing Co.',
        seo_description: 'Explore bespoke menswear tailoring.',
      },
      {
        name: 'Pret-a-Porter',
        slug: 'pret-a-porter',
        description: 'Effortless day-to-evening silhouettes with refined tonal detailing.',
        seo_title: 'Pret-a-Porter | Hania Clothing Co.',
        seo_description: 'Shop contemporary ready-to-wear Pret-a-Porter.',
      },
      {
        name: 'Maison Editorial',
        slug: 'maison-editorial',
        description: 'A study in movement, light, and artisanal textile heritage.',
        seo_title: 'Maison Editorial | Hania Clothing Co.',
        seo_description: 'Discover the Maison Editorial campaign pieces.',
      },
    ];

    for (let idx = 0; idx < seedCollections.length; idx++) {
      const col = seedCollections[idx];
      await dbRun(
        `INSERT INTO collections (
          name, slug, description, desktop_banner, mobile_banner,
          seo_title, seo_description, display_order, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          col.name,
          col.slug,
          col.description,
          bannerDesktop,
          bannerMobile,
          col.seo_title,
          col.seo_description,
          idx,
        ]
      );
    }
  }

  // 5. Seed sizes
  const sizeCount = await dbGet<{ cnt: number | string }>('SELECT COUNT(*) as cnt FROM product_sizes');
  if (Number(sizeCount?.cnt || 0) === 0) {
    const defaultSizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', 'Standard'];
    for (let i = 0; i < defaultSizes.length; i++) {
      await dbRun(
        'INSERT INTO product_sizes (name, display_order, is_active) VALUES (?, ?, 1)',
        [defaultSizes[i], i]
      );
    }
  }

  // 6. Seed categories
  const catCount = await dbGet<{ cnt: number | string }>('SELECT COUNT(*) as cnt FROM categories');
  if (Number(catCount?.cnt || 0) === 0) {
    const wRes = await dbRun(
      'INSERT INTO categories (name, slug, parent_id, display_order, is_active) VALUES (?, ?, NULL, 0, 1)',
      ['Women', 'women']
    );
    const mRes = await dbRun(
      'INSERT INTO categories (name, slug, parent_id, display_order, is_active) VALUES (?, ?, NULL, 1, 1)',
      ['Men', 'men']
    );

    const womenSubs = [
      ['Three Piece', 'women-three-piece'],
      ['Two Piece', 'women-two-piece'],
      ['Khaddar', 'women-khaddar'],
      ['Dresses', 'women-dresses'],
      ['Shirts', 'women-shirts'],
      ['Trousers', 'women-trousers'],
      ['Winter Wear', 'women-winter-wear'],
    ];
    for (let i = 0; i < womenSubs.length; i++) {
      await dbRun(
        'INSERT INTO categories (name, slug, parent_id, display_order, is_active) VALUES (?, ?, ?, ?, 1)',
        [womenSubs[i][0], womenSubs[i][1], wRes.lastInsertRowid, i]
      );
    }

    const menSubs = [
      ['Shirts', 'men-shirts'],
      ['T-Shirts', 'men-t-shirts'],
      ['Trousers', 'men-trousers'],
      ['Jeans', 'men-jeans'],
      ['Khaddar', 'men-khaddar'],
      ['Winter Wear', 'men-winter-wear'],
    ];
    for (let i = 0; i < menSubs.length; i++) {
      await dbRun(
        'INSERT INTO categories (name, slug, parent_id, display_order, is_active) VALUES (?, ?, ?, ?, 1)',
        [menSubs[i][0], menSubs[i][1], mRes.lastInsertRowid, i]
      );
    }
  }

  // 7. Seed products + grouped images + variants
  const productCount = await dbGet<{ cnt: number | string }>('SELECT COUNT(*) as cnt FROM products');
  if (Number(productCount?.cnt || 0) === 0) {
    const PRODUCT_META: Record<
      string,
      {
        name: string;
        slug: string;
        subtitle: string;
        description: string;
        category: string;
        product_type: string;
        price: number;
        compare_at_price: number | null;
        colors: { name: string; hex: string }[];
        sizes: string[];
        is_featured: number;
        sales_count: number;
        collectionSlugs: string[];
        primary: 'men' | 'women';
        subSlug: string;
        badges: string[];
        isNew: number;
        fabric: string;
        care: string;
        fit: string;
        specs: { label: string; value: string }[];
      }
    > = {
      'PRO-01': {
        name: 'Zari Embroidered Lawn Ensemble',
        slug: 'zari-embroidered-lawn-ensemble',
        subtitle: 'READY TO WEAR · SUMMER EDITION',
        description:
          'Three-piece embroidered ensemble featuring delicate threadwork, scalloped organza borders, and a fluid chiffon dupatta.',
        category: 'Women',
        product_type: '3 Piece',
        price: 8950,
        compare_at_price: 10500,
        colors: [
          { name: 'Ivory', hex: '#F3EFE6' },
          { name: 'Dusty Rose', hex: '#C98A8B' },
        ],
        sizes: ['XS', 'S', 'M', 'L', 'XL'],
        is_featured: 1,
        sales_count: 142,
        collectionSlugs: ['signature-edit', 'summer-lawn', 'pret-a-porter'],
        primary: 'women',
        subSlug: 'women-three-piece',
        badges: ['BESTSELLER'],
        isNew: 1,
        fabric: 'Fine Swiss Voile Lawn with Pure Chiffon Dupatta',
        care: 'Dry clean recommended. Steam iron on low heat.',
        fit: 'Relaxed A-line tailored silhouette; model wears size S.',
        specs: [
          { label: 'Work', value: 'Zari & Resham Embroidery' },
          { label: 'Pieces', value: '3 Piece (Shirt, Trouser, Dupatta)' },
        ],
      },
      'PRO-02': {
        name: 'Botanical Printed Lawn Kurta Set',
        slug: 'botanical-printed-lawn-kurta-set',
        subtitle: 'UNSTITCHED · BOTANICAL WEAVES',
        description:
          'Breathable fine-count lawn shirt paired with an artisanal printed dupatta and dyed cotton trousers.',
        category: 'Women',
        product_type: '3 Piece',
        price: 5490,
        compare_at_price: null,
        colors: [
          { name: 'Emerald', hex: '#1E5B48' },
          { name: 'Sage', hex: '#8DA48E' },
        ],
        sizes: ['Standard'],
        is_featured: 1,
        sales_count: 118,
        collectionSlugs: ['summer-lawn', 'signature-edit'],
        primary: 'women',
        subSlug: 'women-three-piece',
        badges: ['NEW'],
        isNew: 1,
        fabric: '100% Combed Cotton Lawn',
        care: 'Machine wash cold gentle cycle. Line dry in shade.',
        fit: 'Unstitched 3-piece fabric set (customizable tailoring).',
        specs: [
          { label: 'Print', value: 'Botanical Digital Print' },
          { label: 'Pieces', value: '3 Piece Unstitched' },
        ],
      },
      'PRO-03': {
        name: 'Handwoven Khaddar Shirt & Shawl',
        slug: 'handwoven-khaddar-shirt-shawl',
        subtitle: 'READY TO WEAR · AUTUMN WINTER',
        description:
          'Richly textured winter khaddar silhouette finished with tonal resham embroidery and a woven wool-blend shawl.',
        category: 'Women',
        product_type: '3 Piece',
        price: 9450,
        compare_at_price: 11200,
        colors: [
          { name: 'Deep Plum', hex: '#4B2138' },
          { name: 'Charcoal', hex: '#2B2B2E' },
        ],
        sizes: ['XS', 'S', 'M', 'L'],
        is_featured: 1,
        sales_count: 96,
        collectionSlugs: ['heritage-khaddar', 'signature-edit', 'maison-editorial'],
        primary: 'women',
        subSlug: 'women-khaddar',
        badges: ['EXCLUSIVE'],
        isNew: 0,
        fabric: 'Handwoven Winter Khaddar & Wool-Blend Shawl',
        care: 'Dry clean only to preserve handwoven texture.',
        fit: 'Structured straight-cut shirt; model wears size S.',
        specs: [
          { label: 'Season', value: 'Autumn / Winter' },
          { label: 'Pieces', value: '3 Piece with Woven Shawl' },
        ],
      },
      'PRO-04': {
        name: 'Marigold Festive Jacquard Suit',
        slug: 'marigold-festive-jacquard-suit',
        subtitle: 'COUTURE · FESTIVE EDIT',
        description:
          'Luminous self-jacquard shirt accented with metallic gota detailing and matching tailored bottoms.',
        category: 'Women',
        product_type: '2 Piece',
        price: 7850,
        compare_at_price: null,
        colors: [
          { name: 'Ochre Gold', hex: '#C68B2C' },
          { name: 'Espresso', hex: '#4E2508' },
        ],
        sizes: ['S', 'M', 'L', 'XL'],
        is_featured: 1,
        sales_count: 84,
        collectionSlugs: ['signature-edit', 'pret-a-porter', 'maison-editorial'],
        primary: 'women',
        subSlug: 'women-two-piece',
        badges: ['NEW'],
        isNew: 1,
        fabric: 'Luminous Self-Jacquard Cotton Blend',
        care: 'Dry clean or gentle hand wash in cold water.',
        fit: 'Classic straight-fit kurta; model wears size S.',
        specs: [
          { label: 'Detailing', value: 'Gota & Metallic Piping' },
          { label: 'Pieces', value: '2 Piece (Shirt & Trouser)' },
        ],
      },
      'PRO-05': {
        name: 'Tailored Linen Menswear Kurta',
        slug: 'tailored-linen-menswear-kurta',
        subtitle: 'MENSWEAR ATELIER · BESPOKE',
        description:
          'Crisp architectural collar and concealed placket crafted in breathable European-blend linen.',
        category: 'Men',
        product_type: '2 Piece',
        price: 6900,
        compare_at_price: 7900,
        colors: [
          { name: 'Slate Blue', hex: '#3B4D61' },
          { name: 'Sand', hex: '#D4C3A3' },
        ],
        sizes: ['S', 'M', 'L', 'XL'],
        is_featured: 1,
        sales_count: 75,
        collectionSlugs: ['menswear-atelier', 'signature-edit'],
        primary: 'men',
        subSlug: 'men-shirts',
        badges: ['BESTSELLER'],
        isNew: 0,
        fabric: 'Breathable European-Blend Linen',
        care: 'Machine wash cold. Press with steam while slightly damp.',
        fit: 'Tailored regular fit; model wears size M.',
        specs: [
          { label: 'Collar', value: 'Architectural Band Collar' },
          { label: 'Pieces', value: '2 Piece Kurta Shalwar' },
        ],
      },
      'PRO-06': {
        name: 'Noir Velvet & Silk Evening Edit',
        slug: 'noir-velvet-silk-evening-edit',
        subtitle: 'MAISON EDITORIAL · LIMITED',
        description:
          'Plush micro-velvet kurta with hand-worked antique tilla motifs and a pure silk organza drape.',
        category: 'Women',
        product_type: '3 Piece',
        price: 12900,
        compare_at_price: 14900,
        colors: [
          { name: 'Crimson', hex: '#7A1C2E' },
          { name: 'Black', hex: '#141414' },
        ],
        sizes: ['XS', 'S', 'M', 'L'],
        is_featured: 1,
        sales_count: 164,
        collectionSlugs: ['maison-editorial', 'heritage-khaddar', 'signature-edit'],
        primary: 'women',
        subSlug: 'women-winter-wear',
        badges: ['LIMITED EDITION'],
        isNew: 1,
        fabric: 'Plush Micro-Velvet with Pure Silk Organza Dupatta',
        care: 'Professional dry clean only. Store hung away from moisture.',
        fit: 'Fluid evening silhouette; model wears size S.',
        specs: [
          { label: 'Embellishment', value: 'Antique Tilla & Marori' },
          { label: 'Pieces', value: '3 Piece Couture Edit' },
        ],
      },
    };

    const womenCat = await dbGet<{ id: number }>("SELECT id FROM categories WHERE slug = 'women'");
    const menCat = await dbGet<{ id: number }>("SELECT id FROM categories WHERE slug = 'men'");
    const allSizes = await dbAll<{ id: number; name: string }>('SELECT id, name FROM product_sizes');
    const sizeIdMap = new Map(allSizes.map((s) => [s.name, s.id]));

    const localReport = !useCloudMedia ? scanAndGroupProductImages() : null;

    for (const [code, meta] of Object.entries(PRODUCT_META)) {
      const primaryCatId = meta.primary === 'men' ? menCat?.id ?? null : womenCat?.id ?? null;
      const subRow = await dbGet<{ id: number }>('SELECT id FROM categories WHERE slug = ?', [
        meta.subSlug,
      ]);

      const prodRes = await dbRun(
        `INSERT INTO products (
          product_code, name, slug, subtitle, description, category, product_type,
          primary_category_id, subcategory_id, price, compare_at_price,
          colors_json, sizes_json, badges_json, is_new_arrival,
          fabric, care_instructions, fit_notes, specifications_json,
          stock_quantity, is_in_stock, is_featured, sales_count, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 25, 1, ?, ?, 1)`,
        [
          code,
          meta.name,
          meta.slug,
          meta.subtitle,
          meta.description,
          meta.category,
          meta.product_type,
          primaryCatId,
          subRow?.id ?? null,
          meta.price,
          meta.compare_at_price,
          JSON.stringify(meta.colors),
          JSON.stringify(meta.sizes),
          JSON.stringify(meta.badges),
          meta.isNew,
          meta.fabric,
          meta.care,
          meta.fit,
          JSON.stringify(meta.specs),
          meta.is_featured,
          meta.sales_count,
        ]
      );

      const productId = prodRes.lastInsertRowid;

      // Colors
      const createdColors: { id: number; name: string }[] = [];
      for (let cIdx = 0; cIdx < meta.colors.length; cIdx++) {
        const c = meta.colors[cIdx];
        const cRes = await dbRun(
          'INSERT INTO product_colors (product_id, name, hex, display_order, is_active) VALUES (?, ?, ?, ?, 1)',
          [productId, c.name, c.hex, cIdx]
        );
        createdColors.push({ id: cRes.lastInsertRowid, name: c.name });
      }

      const primaryColorId = createdColors[0]?.id ?? null;

      // Product Images
      const group = localReport?.groups.find((g) => g.productCode === code);
      const count = group ? group.images.length : STATIC_PRODUCT_IMAGE_COUNTS[code] || 1;
      for (let i = 0; i < count; i++) {
        const outBase = `${code.toLowerCase()}-${i + 1}`;
        let url = `${mediaPrefix}/products/${outBase}.webp`;
        if (group && !useCloudMedia) {
          url = await generateProductImageAsset(group.images[i].sourcePath, outBase);
        }
        await dbRun(
          `INSERT INTO product_images (product_id, color_id, image_url, alt_text, display_order, is_primary)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [productId, primaryColorId, url, `${meta.name} — View ${i + 1}`, i, i === 0 ? 1 : 0]
        );
      }

      // Variants
      for (let cIdx = 0; cIdx < createdColors.length; cIdx++) {
        const col = createdColors[cIdx];
        for (let sIdx = 0; sIdx < meta.sizes.length; sIdx++) {
          const sizeName = meta.sizes[sIdx];
          const sizeId = sizeIdMap.get(sizeName);
          if (!sizeId) continue;
          const sizeSurcharge = sIdx >= 2 ? (sIdx - 1) * 200 : 0;
          const regular =
            (meta.compare_at_price && meta.compare_at_price > meta.price
              ? meta.compare_at_price
              : meta.price) + sizeSurcharge;
          const sale =
            meta.compare_at_price && meta.compare_at_price > meta.price
              ? meta.price + sizeSurcharge
              : null;
          const sku = `${code}-${col.name
            .replace(/[^A-Z0-9]/gi, '')
            .slice(0, 3)
            .toUpperCase()}-${sizeName.toUpperCase()}`;
          const stock = Math.max(2, 12 - cIdx * 3 - sIdx);
          await dbRun(
            `INSERT INTO product_variants (
              product_id, color_id, size_id, sku, regular_price, sale_price, stock_quantity, is_active
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
            [productId, col.id, sizeId, sku, regular, sale, stock]
          );
        }
      }

      // Collection Assignments
      for (let idx = 0; idx < meta.collectionSlugs.length; idx++) {
        const colRow = await dbGet<{ id: number }>(
          'SELECT id FROM collections WHERE slug = ?',
          [meta.collectionSlugs[idx]]
        );
        if (colRow) {
          await dbRun(
            'INSERT OR IGNORE INTO collection_products (collection_id, product_id, display_order) VALUES (?, ?, ?)',
            [colRow.id, productId, idx]
          );
        }
      }
    }
  }

  // 8. Seed PDP settings
  const pdpExists = await dbGet('SELECT 1 as ok FROM pdp_settings WHERE id = 1');
  if (!pdpExists) {
    const defaultAssurances = [
      {
        id: 'safe-payment',
        title: 'Safe Payment',
        description: 'Encrypted checkout and trusted local payment methods.',
        icon: 'shield-check',
        enabled: true,
        display_order: 0,
      },
      {
        id: 'secure-logistics',
        title: 'Secure Logistics',
        description: 'Carefully packaged and tracked nationwide dispatch.',
        icon: 'truck',
        enabled: true,
        display_order: 1,
      },
      {
        id: 'customer-services',
        title: 'Customer Services',
        description: 'Dedicated styling and order support Mon–Sat.',
        icon: 'headphones',
        enabled: true,
        display_order: 2,
      },
      {
        id: 'privacy-protection',
        title: 'Privacy Protection',
        description: 'Your personal information is kept strictly confidential.',
        icon: 'lock',
        enabled: true,
        display_order: 3,
      },
    ];

    await dbRun(
      `INSERT INTO pdp_settings (id, delivery_enabled, delivery_text, delivery_subtext, assurances_json)
       VALUES (1, 1, 'FREE delivery on this item', 'Dispatched within 24–48 business hours.', ?)`,
      [JSON.stringify(defaultAssurances)]
    );
  }
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]).endsWith('seed.ts');

if (isDirectRun) {
  runMigrations();
  seedDatabase()
    .then(() => {
      console.log('[seed] Done.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('[seed] Failed:', err);
      process.exit(1);
    });
}
