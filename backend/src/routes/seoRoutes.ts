import { Router } from 'express';
import { dbAll } from '../db/adapter.js';
import { hydrateProducts } from './collectionRoutes.js';

export const seoRouter = Router();

const CANONICAL_ORIGIN = 'https://mixly.pk';

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toAbsoluteUrl(pathOrUrl: string): string {
  if (!pathOrUrl) return '';
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${CANONICAL_ORIGIN}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

seoRouter.get('/sitemap.xml', async (_req, res) => {
  const [categories, collections, productRows] = await Promise.all([
    dbAll<{ slug: string }>(
      'SELECT slug FROM categories WHERE is_active = 1 ORDER BY display_order ASC, id ASC'
    ),
    dbAll<{ slug: string }>(
      'SELECT slug FROM collections WHERE is_active = 1 ORDER BY display_order ASC, id ASC'
    ),
    dbAll<Parameters<typeof hydrateProducts>[0][0]>(
      "SELECT * FROM products WHERE is_active = 1 AND (status IS NULL OR status = 'active') ORDER BY id DESC"
    ),
  ]);

  const products = await hydrateProducts(productRows);
  const nowIso = new Date().toISOString().slice(0, 10);

  const staticRoutes = [
    { loc: '/', changefreq: 'daily', priority: '1.0' },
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
    const imgUrl = toAbsoluteUrl(p.images?.[0]?.image_url || '');
    const imageTag = imgUrl
      ? `\n    <image:image>\n      <image:loc>${escapeXml(imgUrl)}</image:loc>\n      <image:title>${escapeXml(p.name)}</image:title>\n    </image:image>`
      : '';
    urls.push(
      `  <url>\n    <loc>${CANONICAL_ORIGIN}/products/${escapeXml(p.slug)}</loc>\n    <lastmod>${nowIso}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.85</priority>${imageTag}\n  </url>`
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
      const link = `${CANONICAL_ORIGIN}/products/${encodeURIComponent(p.slug)}`;
      const img = toAbsoluteUrl(p.images?.[0]?.image_url || '');
      const availability = p.is_in_stock ? 'in_stock' : 'out_of_stock';
      const regularPrice =
        p.compare_at_price && p.compare_at_price > p.price ? p.compare_at_price : p.price;
      const salePriceLine =
        p.compare_at_price && p.compare_at_price > p.price
          ? `\n      <g:sale_price>${Number(p.price).toFixed(2)} PKR</g:sale_price>`
          : '';
      const desc = p.description || p.subtitle || `${p.name} available at Mixly Pakistan.`;

      return `    <item>
      <g:id>${escapeXml(p.product_code || String(p.id))}</g:id>
      <g:title>${escapeXml(p.name)}</g:title>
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
