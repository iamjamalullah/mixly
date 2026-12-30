import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import { dbAll, dbGet } from '../db/adapter.js';
import { requireAdmin } from '../middleware/auth.js';
import {
  buildProductJsonLdSchemas,
  CANONICAL_ORIGIN,
  normalizeBrandText,
  resolveSafeProductCanonical,
  stripHtmlTags,
  toAbsoluteCanonicalUrl,
} from '../services/productSeoService.js';
import { hydrateProducts } from './collectionRoutes.js';
import { ensureCategorySeoColumns } from './categoryRoutes.js';

export const seoRouter = Router();
export const adminSeoRouter = Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtmlAttr(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonLdStringify(obj: unknown): string {
  return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');
}

let cachedIndexHtml: string | null = null;

function loadFrontendIndexHtml(): string {
  if (cachedIndexHtml) return cachedIndexHtml;
  const candidatePaths = [
    path.resolve(__dirname, '../../../frontend/dist/index.html'),
    path.resolve(process.cwd(), 'frontend/dist/index.html'),
    path.resolve(process.cwd(), '../frontend/dist/index.html'),
    path.resolve(__dirname, '../../../frontend/index.html'),
  ];
  for (const p of candidatePaths) {
    if (fs.existsSync(p)) {
      cachedIndexHtml = fs.readFileSync(p, 'utf8');
      return cachedIndexHtml;
    }
  }
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Mixly Pakistan</title>
    <meta name="description" content="Mixly Pakistan" />
    <link rel="canonical" href="${CANONICAL_ORIGIN}" />
  </head>
  <body class="bg-white text-neutral-900 antialiased">
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>`;
}

function replaceOrInsertHeadTag(html: string, pattern: RegExp, replacement: string): string {
  if (pattern.test(html)) {
    return html.replace(pattern, replacement);
  }
  return html.replace('</head>', `    ${replacement}\n  </head>`);
}

function injectProductMetaIntoHtml(
  templateHtml: string,
  params: {
    title: string;
    description: string;
    keywords: string;
    canonicalUrl: string;
    robots: string;
    ogType: string;
    ogImage: string;
    jsonLdSchemas: Array<Record<string, unknown>>;
    preloadImageUrl?: string;
  }
): string {
  const escTitle = escapeHtmlAttr(params.title);
  const escDesc = escapeHtmlAttr(params.description);
  const escKeywords = escapeHtmlAttr(params.keywords);
  const escCanonical = escapeHtmlAttr(params.canonicalUrl);
  const escImage = escapeHtmlAttr(params.ogImage);
  const escRobots = escapeHtmlAttr(params.robots);

  let html = templateHtml;
  html = replaceOrInsertHeadTag(html, /<title>[\s\S]*?<\/title>/i, `<title>${escTitle}</title>`);
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name=["']description["'][^>]*>/i,
    `<meta name="description" content="${escDesc}" />`
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name=["']keywords["'][^>]*>/i,
    `<meta name="keywords" content="${escKeywords}" />`
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name=["']robots["'][^>]*>/i,
    `<meta name="robots" content="${escRobots}" />`
  );
  html = replaceOrInsertHeadTag(
    html,
    /<link\s+rel=["']canonical["'][^>]*>/i,
    `<link rel="canonical" href="${escCanonical}" />`
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+property=["']og:type["'][^>]*>/i,
    `<meta property="og:type" content="${escapeHtmlAttr(params.ogType)}" />`
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+property=["']og:title["'][^>]*>/i,
    `<meta property="og:title" content="${escTitle}" />`
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+property=["']og:description["'][^>]*>/i,
    `<meta property="og:description" content="${escDesc}" />`
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+property=["']og:url["'][^>]*>/i,
    `<meta property="og:url" content="${escCanonical}" />`
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+property=["']og:image["'][^>]*>/i,
    `<meta property="og:image" content="${escImage}" />`
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name=["']twitter:title["'][^>]*>/i,
    `<meta name="twitter:title" content="${escTitle}" />`
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name=["']twitter:description["'][^>]*>/i,
    `<meta name="twitter:description" content="${escDesc}" />`
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name=["']twitter:image["'][^>]*>/i,
    `<meta name="twitter:image" content="${escImage}" />`
  );

  // Strip any previously injected SEO JSON-LD scripts and insert fresh ones
  html = html.replace(/<script[^>]*data-mixly-seo-ld=["']true["'][^>]*>[\s\S]*?<\/script>/gi, '');
  if (params.preloadImageUrl) {
    const escPreload = escapeHtmlAttr(params.preloadImageUrl);
    html = html.replace(
      '</head>',
      `    <link rel="preload" as="image" href="${escPreload}" fetchpriority="high" />\n  </head>`
    );
  }
  if (params.jsonLdSchemas.length > 0) {
    const ldTags = params.jsonLdSchemas
      .map(
        (schema) =>
          `    <script type="application/ld+json" data-mixly-seo-ld="true">${safeJsonLdStringify(schema)}</script>`
      )
      .join('\n');
    html = html.replace('</head>', `${ldTags}\n  </head>`);
  }

  return html;
}

// Server-side Product HTML Metadata & JSON-LD Injector (for /products/:slug via Vercel rewrite)
export async function renderProductHtmlHandler(
  slugRaw: string,
  deps: {
    getProductRow?: typeof dbGet;
    hydrate?: typeof hydrateProducts;
  } = {}
) {
  const slug = String(slugRaw || '').trim();
  const templateHtml = loadFrontendIndexHtml();

  if (!slug || !/^[a-z0-9-]+$/i.test(slug)) {
    return {
      status: 404,
      html: injectProductMetaIntoHtml(templateHtml, {
        title: 'Product Not Found | Mixly Pakistan',
        description: 'The requested product could not be found at Mixly Pakistan.',
        keywords: 'Mixly Pakistan',
        canonicalUrl: `${CANONICAL_ORIGIN}/`,
        robots: 'noindex, nofollow',
        ogType: 'website',
        ogImage: `${CANONICAL_ORIGIN}/uploads/logos/mixly-logo.webp`,
        jsonLdSchemas: [],
      }),
    };
  }

  try {
    const queryFn = deps.getProductRow || dbGet;
    const hydrateFn = deps.hydrate || hydrateProducts;

    const row = await queryFn<Parameters<typeof hydrateProducts>[0][0]>(
      "SELECT * FROM products WHERE slug = ? AND is_active = 1 AND (status IS NULL OR status = 'active')",
      [slug]
    );

    if (!row) {
      return {
        status: 404,
        html: injectProductMetaIntoHtml(templateHtml, {
          title: 'Product Not Found | Mixly Pakistan',
          description: 'The requested product could not be found at Mixly Pakistan.',
          keywords: 'Mixly Pakistan',
          canonicalUrl: `${CANONICAL_ORIGIN}/`,
          robots: 'noindex, nofollow',
          ogType: 'website',
          ogImage: `${CANONICAL_ORIGIN}/uploads/logos/mixly-logo.webp`,
          jsonLdSchemas: [],
        }),
      };
    }

    const [product] = await hydrateFn([row]);
    const reviewAgg = await queryFn<{ cnt: number; avg_rating: number }>(
      "SELECT COUNT(id) AS cnt, COALESCE(ROUND(AVG(rating), 1), 0) AS avg_rating FROM product_reviews WHERE product_id = ? AND status = 'approved'",
      [product.id]
    );
    const reviewSummary = {
      totalApproved: Number(reviewAgg?.cnt || 0),
      averageRating: Number(reviewAgg?.avg_rating || 0),
    };

    const activeVariant =
      product.variants.find((v) => v.is_active && v.is_in_stock) ||
      product.variants.find((v) => v.is_active) ||
      null;
    const displayPrice = activeVariant ? activeVariant.effective_price : product.price;

    const title = product.seo_title?.trim()
      ? normalizeBrandText(product.seo_title)
      : `${product.name} — Price in Pakistan | Mixly`;
    const description = (
      product.meta_description?.trim()
        ? normalizeBrandText(product.meta_description)
        : normalizeBrandText(
            `${product.name} — PKR ${Number(displayPrice).toLocaleString()} at Mixly Pakistan. ${
              product.subtitle || stripHtmlTags(product.description || '') || 'Shop online with nationwide delivery.'
            }`
          )
    ).slice(0, 300);

    const canonicalUrl = resolveSafeProductCanonical(product.slug, product.canonical_url);
    const categoryName = product.primary_category?.name || product.category || 'Luxury Accessories';
    const keywords = `${product.name}, ${categoryName}, Mixly Pakistan, pure leather, luxury accessories Pakistan`;
    const primaryImg = toAbsoluteCanonicalUrl(
      product.images?.[0]?.image_url || '/uploads/logos/mixly-logo.webp'
    );
    const jsonLdSchemas = buildProductJsonLdSchemas(product, reviewSummary, activeVariant);

    const preloadImageUrl = /\/api\/media\//i.test(primaryImg)
      ? `${primaryImg}${primaryImg.includes('?') ? '&' : '?'}w=800`
      : primaryImg;

    return {
      status: 200,
      html: injectProductMetaIntoHtml(templateHtml, {
        title,
        description,
        keywords,
        canonicalUrl,
        robots: 'index, follow',
        ogType: 'product',
        ogImage: primaryImg,
        preloadImageUrl,
        jsonLdSchemas,
      }),
    };
  } catch (err) {
    const e = err as { code?: string };
    console.error(`[seo/render-product] Transient error for slug=${slug} code=${e.code || 'UNKNOWN'}`);
    return {
      status: 503,
      html: injectProductMetaIntoHtml(templateHtml, {
        title: 'Product Temporarily Unavailable | Mixly Pakistan',
        description: 'Product information is temporarily unavailable. Please try again shortly.',
        keywords: 'Mixly Pakistan',
        canonicalUrl: `${CANONICAL_ORIGIN}/products/${encodeURIComponent(slug)}`,
        robots: 'noindex, nofollow',
        ogType: 'website',
        ogImage: `${CANONICAL_ORIGIN}/uploads/logos/mixly-logo.webp`,
        jsonLdSchemas: [],
      }),
    };
  }
}

seoRouter.get('/render-product', async (req, res) => {
  const slug = String(req.query.slug || '').trim();
  const out = await renderProductHtmlHandler(slug);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (out.status === 503) {
    res.setHeader('Retry-After', '60');
    res.setHeader('Cache-Control', 'no-store');
  } else {
    res.setHeader(
      'Cache-Control',
      out.status === 200 ? 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' : 'no-store'
    );
  }
  res.status(out.status).send(out.html);
});

seoRouter.get('/products/:slug', async (req, res) => {
  const out = await renderProductHtmlHandler(req.params.slug);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (out.status === 503) {
    res.setHeader('Retry-After', '60');
    res.setHeader('Cache-Control', 'no-store');
  } else {
    res.setHeader(
      'Cache-Control',
      out.status === 200 ? 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' : 'no-store'
    );
  }
  res.status(out.status).send(out.html);
});

async function renderListingHtmlHandler(kind: 'category' | 'collection', slugRaw: string) {
  const slug = String(slugRaw || '').trim();
  const templateHtml = loadFrontendIndexHtml();
  const prefix = kind === 'category' ? '/category' : '/collections';

  if (!slug || !/^[a-z0-9-]+$/i.test(slug)) {
    return {
      status: 404,
      html: injectProductMetaIntoHtml(templateHtml, {
        title: `${kind === 'category' ? 'Category' : 'Collection'} Not Found | Mixly Pakistan`,
        description: 'The requested catalog page could not be found at Mixly Pakistan.',
        keywords: 'Mixly Pakistan',
        canonicalUrl: `${CANONICAL_ORIGIN}/`,
        robots: 'noindex, nofollow',
        ogType: 'website',
        ogImage: `${CANONICAL_ORIGIN}/uploads/logos/mixly-logo.webp`,
        jsonLdSchemas: [],
      }),
    };
  }

  try {
    if (kind === 'category') {
      await ensureCategorySeoColumns();
    }
    const table = kind === 'category' ? 'categories' : 'collections';
    const row =
      kind === 'category'
        ? await dbGet<{ name: string; slug: string; description?: string; seo_title?: string; meta_description?: string }>(
            'SELECT name, slug, description, seo_title, meta_description FROM categories WHERE slug = ? AND is_active = 1',
            [slug]
          )
        : await dbGet<{ name: string; slug: string; description?: string; seo_title?: string; seo_description?: string }>(
            'SELECT name, slug, description, seo_title, seo_description FROM collections WHERE slug = ? AND is_active = 1',
            [slug]
          );

    if (!row) {
      return {
        status: 404,
        html: injectProductMetaIntoHtml(templateHtml, {
          title: `${kind === 'category' ? 'Category' : 'Collection'} Not Found | Mixly Pakistan`,
          description: 'The requested catalog page could not be found at Mixly Pakistan.',
          keywords: 'Mixly Pakistan',
          canonicalUrl: `${CANONICAL_ORIGIN}/`,
          robots: 'noindex, nofollow',
          ogType: 'website',
          ogImage: `${CANONICAL_ORIGIN}/uploads/logos/mixly-logo.webp`,
          jsonLdSchemas: [],
        }),
      };
    }

    const canonicalUrl = `${CANONICAL_ORIGIN}${prefix}/${encodeURIComponent(row.slug)}`;
    const customTitle = row.seo_title?.trim() ? normalizeBrandText(row.seo_title) : '';
    const title = customTitle || `${row.name} — Shop Online in Pakistan | Mixly`;
    const customMeta =
      'meta_description' in row && row.meta_description?.trim()
        ? row.meta_description
        : 'seo_description' in row && row.seo_description?.trim()
          ? row.seo_description
          : '';
    const description = normalizeBrandText(
      customMeta ||
        row.description?.trim() ||
        `Explore ${row.name} at Mixly Pakistan. Luxury 100% pure leather wallets, ladies purses, belts, fragrances & watches with nationwide Cash on Delivery.`
    ).slice(0, 300);

    return {
      status: 200,
      html: injectProductMetaIntoHtml(templateHtml, {
        title,
        description,
        keywords: `${row.name}, Mixly Pakistan, pure leather, luxury accessories Pakistan`,
        canonicalUrl,
        robots: 'index, follow',
        ogType: 'website',
        ogImage: `${CANONICAL_ORIGIN}/uploads/logos/mixly-logo.webp`,
        jsonLdSchemas: [
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: CANONICAL_ORIGIN },
              { '@type': 'ListItem', position: 2, name: row.name, item: canonicalUrl },
            ],
          },
        ],
      }),
    };
  } catch {
    return {
      status: 200,
      html: injectProductMetaIntoHtml(templateHtml, {
        title: 'Shop Luxury Accessories | Mixly Pakistan',
        description: 'Explore luxury accessories at Mixly Pakistan.',
        keywords: 'Mixly Pakistan',
        canonicalUrl: `${CANONICAL_ORIGIN}${prefix}/${encodeURIComponent(slug)}`,
        robots: 'index, follow',
        ogType: 'website',
        ogImage: `${CANONICAL_ORIGIN}/uploads/logos/mixly-logo.webp`,
        jsonLdSchemas: [],
      }),
    };
  }
}

seoRouter.get('/render-category', async (req, res) => {
  const out = await renderListingHtmlHandler('category', String(req.query.slug || ''));
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    out.status === 200 ? 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' : 'no-store'
  );
  res.status(out.status).send(out.html);
});

seoRouter.get('/render-collection', async (req, res) => {
  const out = await renderListingHtmlHandler('collection', String(req.query.slug || ''));
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    out.status === 200 ? 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' : 'no-store'
  );
  res.status(out.status).send(out.html);
});

seoRouter.get('/category/:slug', async (req, res) => {
  const out = await renderListingHtmlHandler('category', req.params.slug);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    out.status === 200 ? 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' : 'no-store'
  );
  res.status(out.status).send(out.html);
});

seoRouter.get('/collections/:slug', async (req, res) => {
  const out = await renderListingHtmlHandler('collection', req.params.slug);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    out.status === 200 ? 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' : 'no-store'
  );
  res.status(out.status).send(out.html);
});

const SSR_BLOG_META: Record<
  string,
  { title: string; description: string; image: string; headline: string }
> = {
  'how-to-check-real-leather-wallet-pakistan': {
    title: 'How to Check a Real Leather Wallet in Pakistan (5 Easy Tests) | Mixly',
    description:
      'Learn 5 practical tests to verify genuine leather wallets in Pakistan: natural smell, grain texture, stitching, edge finish, and water absorption.',
    image: `${CANONICAL_ORIGIN}/api/media/13d51ef2-6553-4b6a-9325-61c0129f0f59.webp`,
    headline: 'How to Check a Real Leather Wallet in Pakistan (5 Easy Tests)',
  },
  'best-wallet-sizes-daily-use-bifold-vs-long': {
    title: 'Best Wallet Sizes for Daily Use: Bifold vs. Long Wallet | Mixly',
    description:
      'Compare bifold (11 × 8 cm) vs long coat-pocket wallets (16.5 × 9 cm) for Pakistani currency notes, card slots, and daily pocket comfort.',
    image: `${CANONICAL_ORIGIN}/api/media/1dc11ab3-c5d7-4adf-af3d-0c74a19a0cbe.webp`,
    headline: 'Best Wallet Sizes for Daily Use: Bifold vs. Long Wallet Guide',
  },
  'leather-wallet-care-tips-karachi-pakistan': {
    title: "Leather Wallet Care Tips for Karachi's Humid Weather | Mixly",
    description:
      "Protect your pure leather wallet from Karachi humidity, monsoon moisture, fungus, cracking, and color fading with these simple care habits.",
    image: `${CANONICAL_ORIGIN}/api/media/0a82875c-d411-4c14-bdf4-3b64b448d659.webp`,
    headline: "Leather Wallet Care Tips for Karachi's Humid Weather",
  },
};

function renderBlogHtmlHandler(slugRaw: string) {
  const slug = String(slugRaw || '').trim();
  const templateHtml = loadFrontendIndexHtml();
  if (!slug) {
    return {
      status: 200,
      html: injectProductMetaIntoHtml(templateHtml, {
        title: 'Leather Buying Guides & Care Tips | Mixly Pakistan',
        description:
          "Read Mixly Pakistan buying guides on checking real leather wallets, choosing bifold vs long wallet sizes, and caring for leather in Karachi's climate.",
        keywords: 'Mixly Pakistan, leather wallet guide, bifold vs long wallet, Karachi leather care',
        canonicalUrl: `${CANONICAL_ORIGIN}/blog`,
        robots: 'index, follow',
        ogType: 'website',
        ogImage: `${CANONICAL_ORIGIN}/uploads/logos/mixly-logo.webp`,
        jsonLdSchemas: [
          {
            '@context': 'https://schema.org',
            '@type': 'Blog',
            name: 'Mixly Pakistan Buying Guides',
            url: `${CANONICAL_ORIGIN}/blog`,
          },
        ],
      }),
    };
  }
  const meta = SSR_BLOG_META[slug];
  if (!meta) {
    return {
      status: 404,
      html: injectProductMetaIntoHtml(templateHtml, {
        title: 'Guide Not Found | Mixly Pakistan',
        description: 'The requested buying guide could not be found at Mixly Pakistan.',
        keywords: 'Mixly Pakistan',
        canonicalUrl: `${CANONICAL_ORIGIN}/blog`,
        robots: 'noindex, nofollow',
        ogType: 'website',
        ogImage: `${CANONICAL_ORIGIN}/uploads/logos/mixly-logo.webp`,
        jsonLdSchemas: [],
      }),
    };
  }
  const canonicalUrl = `${CANONICAL_ORIGIN}/blog/${encodeURIComponent(slug)}`;
  return {
    status: 200,
    html: injectProductMetaIntoHtml(templateHtml, {
      title: meta.title,
      description: meta.description,
      keywords: `${meta.headline}, Mixly Pakistan, pure leather wallet`,
      canonicalUrl,
      robots: 'index, follow',
      ogType: 'article',
      ogImage: meta.image,
      jsonLdSchemas: [
        {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: meta.headline,
          description: meta.description,
          image: meta.image,
          mainEntityOfPage: canonicalUrl,
          author: { '@type': 'Organization', name: 'MIXLY', url: CANONICAL_ORIGIN },
          publisher: {
            '@type': 'Organization',
            name: 'MIXLY',
            logo: { '@type': 'ImageObject', url: `${CANONICAL_ORIGIN}/uploads/logos/mixly-logo.webp` },
          },
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: CANONICAL_ORIGIN },
            { '@type': 'ListItem', position: 2, name: 'Blog', item: `${CANONICAL_ORIGIN}/blog` },
            { '@type': 'ListItem', position: 3, name: meta.headline, item: canonicalUrl },
          ],
        },
      ],
    }),
  };
}

seoRouter.get('/render-blog', (req, res) => {
  const out = renderBlogHtmlHandler(String(req.query.slug || ''));
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    out.status === 200 ? 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' : 'no-store'
  );
  res.status(out.status).send(out.html);
});

seoRouter.get('/blog', (_req, res) => {
  const out = renderBlogHtmlHandler('');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
  res.status(out.status).send(out.html);
});

seoRouter.get('/blog/:slug', (req, res) => {
  const out = renderBlogHtmlHandler(req.params.slug);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    out.status === 200 ? 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' : 'no-store'
  );
  res.status(out.status).send(out.html);
});

seoRouter.get('/sitemap.xml', async (_req, res) => {
  const [categories, collections, productRows] = await Promise.all([
    dbAll<{ slug: string }>(
      'SELECT slug FROM categories WHERE is_active = 1 ORDER BY display_order ASC, id ASC'
    ),
    dbAll<{ slug: string }>(
      'SELECT slug FROM collections WHERE is_active = 1 ORDER BY display_order ASC, id ASC'
    ),
    dbAll<Parameters<typeof hydrateProducts>[0][0] & { updated_at?: string }>(
      "SELECT * FROM products WHERE is_active = 1 AND (status IS NULL OR status = 'active') ORDER BY id DESC"
    ),
  ]);

  const products = await hydrateProducts(productRows);
  const updatedById = new Map<number, string>();
  for (const r of productRows) {
    if (r.updated_at) {
      const parsed = new Date(r.updated_at);
      if (!Number.isNaN(parsed.getTime())) {
        updatedById.set(r.id, parsed.toISOString().slice(0, 10));
      }
    }
  }
  const nowIso = new Date().toISOString().slice(0, 10);

  const staticRoutes = [
    { loc: '/', changefreq: 'daily', priority: '1.0' },
    { loc: '/blog', changefreq: 'weekly', priority: '0.8' },
    { loc: '/blog/how-to-check-real-leather-wallet-pakistan', changefreq: 'monthly', priority: '0.75' },
    { loc: '/blog/best-wallet-sizes-daily-use-bifold-vs-long', changefreq: 'monthly', priority: '0.75' },
    { loc: '/blog/leather-wallet-care-tips-karachi-pakistan', changefreq: 'monthly', priority: '0.75' },
    { loc: '/about', changefreq: 'monthly', priority: '0.7' },
    { loc: '/contact', changefreq: 'monthly', priority: '0.7' },
    { loc: '/faq', changefreq: 'monthly', priority: '0.7' },
    { loc: '/shipping-delivery', changefreq: 'monthly', priority: '0.6' },
    { loc: '/returns-refunds', changefreq: 'monthly', priority: '0.6' },
    { loc: '/privacy-policy', changefreq: 'yearly', priority: '0.4' },
    { loc: '/terms-and-conditions', changefreq: 'yearly', priority: '0.4' },
  ];

  const urls: string[] = [];

  for (const r of staticRoutes) {
    urls.push(
      `  <url>\n    <loc>${CANONICAL_ORIGIN}${r.loc}</loc>\n    <lastmod>${nowIso}</lastmod>\n    <changefreq>${r.changefreq}</changefreq>\n    <priority>${r.priority}</priority>\n  </url>`
    );
  }

  for (const cat of categories) {
    if (!cat.slug) continue;
    urls.push(
      `  <url>\n    <loc>${CANONICAL_ORIGIN}/category/${escapeXml(cat.slug)}</loc>\n    <lastmod>${nowIso}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.9</priority>\n  </url>`
    );
  }

  for (const col of collections) {
    if (!col.slug) continue;
    urls.push(
      `  <url>\n    <loc>${CANONICAL_ORIGIN}/collections/${escapeXml(col.slug)}</loc>\n    <lastmod>${nowIso}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`
    );
  }

  for (const p of products) {
    if (!p.slug) continue;
    const imgUrl = toAbsoluteCanonicalUrl(p.images?.[0]?.image_url || '');
    const cleanProdName = normalizeBrandText(p.name);
    const imgAlt = normalizeBrandText(p.images?.[0]?.alt_text || p.name);
    const imageTag = imgUrl
      ? `\n    <image:image>\n      <image:loc>${escapeXml(imgUrl)}</image:loc>\n      <image:title>${escapeXml(cleanProdName)}</image:title>\n      <image:caption>${escapeXml(imgAlt)}</image:caption>\n    </image:image>`
      : '';
    const lastmod = updatedById.get(p.id) || nowIso;
    const productCanonical = resolveSafeProductCanonical(p.slug, p.canonical_url);
    urls.push(
      `  <url>\n    <loc>${escapeXml(productCanonical)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.85</priority>${imageTag}\n  </url>`
    );
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join('\n')}\n</urlset>\n`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=900');
  res.send(xml);
});

// Google Merchant Center Product Feed (RSS 2.0 + g: namespace)
seoRouter.get('/feed.xml', async (_req, res) => {
  const productRows = await dbAll<Parameters<typeof hydrateProducts>[0][0]>(
    "SELECT * FROM products WHERE is_active = 1 AND (status IS NULL OR status = 'active') ORDER BY id DESC"
  );
  const products = await hydrateProducts(productRows);

  const itemsXml = products
    .map((p) => {
      const link = resolveSafeProductCanonical(p.slug, p.canonical_url);
      const img = toAbsoluteCanonicalUrl(p.images?.[0]?.image_url || '');
      const availability = p.is_in_stock ? 'in_stock' : 'out_of_stock';
      const regularPrice =
        p.compare_at_price && p.compare_at_price > p.price ? p.compare_at_price : p.price;
      const salePriceLine =
        p.compare_at_price && p.compare_at_price > p.price
          ? `\n      <g:sale_price>${Number(p.price).toFixed(2)} PKR</g:sale_price>`
          : '';
      const cleanName = normalizeBrandText(p.name);
      const desc = normalizeBrandText(
        stripHtmlTags(p.description || '') || p.subtitle || `${cleanName} available at Mixly Pakistan.`
      );

      return `    <item>
      <g:id>${escapeXml(p.product_code || String(p.id))}</g:id>
      <g:title>${escapeXml(cleanName)}</g:title>
      <g:description>${escapeXml(desc)}</g:description>
      <g:link>${escapeXml(link)}</g:link>${
        img ? `\n      <g:image_link>${escapeXml(img)}</g:image_link>` : ''
      }
      <g:availability>${availability}</g:availability>
      <g:price>${Number(regularPrice).toFixed(2)} PKR</g:price>${salePriceLine}
      <g:brand>${escapeXml(p.brand && !/save\s*&\s*smile/i.test(p.brand) ? p.brand : 'Mixly')}</g:brand>
      <g:mpn>${escapeXml(p.product_code || String(p.id))}</g:mpn>
      <g:identifier_exists>no</g:identifier_exists>
      <g:condition>new</g:condition>
      <g:product_type>${escapeXml(p.category || 'Luxury Accessories')}</g:product_type>
    </item>`;
    })
    .join('\n');

  const feedXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>Mixly Pakistan — Luxury Leather Goods, Fragrances &amp; Watches</title>
    <link>${CANONICAL_ORIGIN}</link>
    <description>100% pure leather wallets, ladies purses, handcrafted leather belts, signature fragrances, and luxury watches at Mixly Pakistan.</description>
${itemsXml}
  </channel>
</rss>
`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=900');
  res.send(feedXml);
});

// ---------------- ADMIN SEO HEALTH MONITORING ----------------
function readPublicDiscoveryFile(relPath: string): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'frontend/dist', relPath),
    path.resolve(process.cwd(), '../frontend/dist', relPath),
    path.resolve(process.cwd(), 'frontend/public', relPath),
    path.resolve(process.cwd(), '../frontend/public', relPath),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8');
  }
  return null;
}

seoRouter.get('/llms.txt', (_req, res) => {
  const content = readPublicDiscoveryFile('llms.txt');
  if (!content) {
    res.status(404).type('text/plain').send('llms.txt not found');
    return;
  }
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=900');
  res.send(content);
});

seoRouter.get('/.well-known/ai-catalog.json', (_req, res) => {
  const content = readPublicDiscoveryFile('.well-known/ai-catalog.json');
  if (!content) {
    res.status(404).json({ error: 'ai-catalog.json not found' });
    return;
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=900');
  res.send(content);
});

seoRouter.get('/.well-known/ard.json', (_req, res) => {
  const content = readPublicDiscoveryFile('.well-known/ard.json');
  if (!content) {
    res.status(404).json({ error: 'ard.json not found' });
    return;
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=900');
  res.send(content);
});

adminSeoRouter.use(requireAdmin);

adminSeoRouter.get('/health', async (_req, res) => {
  const [productRows, missingAltRow, categoriesRow, collectionsRow] = await Promise.all([
    dbAll<Parameters<typeof hydrateProducts>[0][0]>(
      "SELECT * FROM products WHERE is_active = 1 AND (status IS NULL OR status = 'active') ORDER BY id DESC"
    ),
    dbGet<{ cnt: number }>(
      "SELECT COUNT(id) AS cnt FROM product_images WHERE alt_text IS NULL OR trim(alt_text) = ''"
    ),
    dbGet<{ cnt: number }>('SELECT COUNT(id) AS cnt FROM categories WHERE is_active = 1'),
    dbGet<{ cnt: number }>('SELECT COUNT(id) AS cnt FROM collections WHERE is_active = 1'),
  ]);

  const products = await hydrateProducts(productRows);

  const missingSeoTitle = products.filter((p) => !p.seo_title || !p.seo_title.trim());
  const missingMetaDescription = products.filter(
    (p) => !p.meta_description || !p.meta_description.trim()
  );
  const missingImages = products.filter((p) => !p.images || p.images.length === 0);
  const outOfStockProducts = products.filter((p) => !p.is_in_stock);
  const multiVariantProducts = products.filter(
    (p) => (p.variants || []).filter((v) => v.is_active).length > 1
  );

  // Check robots.txt crawlability for /api/media/
  let robotsAllowsMedia = false;
  const robotsPaths = [
    path.resolve(__dirname, '../../../frontend/public/robots.txt'),
    path.resolve(process.cwd(), 'frontend/public/robots.txt'),
    path.resolve(process.cwd(), '../frontend/public/robots.txt'),
  ];
  for (const rp of robotsPaths) {
    if (fs.existsSync(rp)) {
      const content = fs.readFileSync(rp, 'utf8');
      robotsAllowsMedia = /Allow:\s*\/api\/media\//i.test(content);
      break;
    }
  }

  const total = products.length;
  const seoTitleScore = total > 0 ? ((total - missingSeoTitle.length) / total) * 35 : 35;
  const metaDescScore = total > 0 ? ((total - missingMetaDescription.length) / total) * 35 : 35;
  const imageScore = total > 0 ? ((total - missingImages.length) / total) * 15 : 15;
  const robotsScore = robotsAllowsMedia ? 15 : 0;
  const healthScore = Math.round(seoTitleScore + metaDescScore + imageScore + robotsScore);

  res.json({
    success: true,
    health: {
      score: healthScore,
      totalActiveProducts: total,
      multiVariantProductGroupCount: multiVariantProducts.length,
      missingSeoTitleCount: missingSeoTitle.length,
      missingMetaDescriptionCount: missingMetaDescription.length,
      missingImagesCount: missingImages.length,
      missingAltTextCount: Number(missingAltRow?.cnt || 0),
      outOfStockCount: outOfStockProducts.length,
      totalSitemapUrls:
        8 +
        Number(categoriesRow?.cnt || 0) +
        Number(collectionsRow?.cnt || 0) +
        total,
      robotsAllowsMedia,
      ssrMetadataEnabled: true,
      issues: products
        .filter(
          (p) =>
            !p.seo_title?.trim() ||
            !p.meta_description?.trim() ||
            !p.images?.length ||
            !p.is_in_stock
        )
        .map((p) => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          product_code: p.product_code,
          missingSeoTitle: !p.seo_title?.trim(),
          missingMetaDescription: !p.meta_description?.trim(),
          missingImages: !p.images?.length,
          outOfStock: !p.is_in_stock,
        })),
    },
  });
});
