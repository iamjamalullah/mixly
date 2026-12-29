import { useEffect } from 'react';

export const CANONICAL_ORIGIN = 'https://mixly.pk';

export interface SeoHeadProps {
  title: string;
  description: string;
  keywords?: string;
  canonicalPath?: string;
  robots?: string;
  ogType?: 'website' | 'product' | 'article';
  ogImage?: string;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

export function normalizeBrandText(text: string): string {
  return String(text || '')
    .replace(/Save\s*&\s*Smile/gi, 'Mixly Pakistan')
    .trim();
}

export function toAbsoluteCanonical(pathOrUrl: string): string {
  if (!pathOrUrl) return CANONICAL_ORIGIN;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const cleanPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${CANONICAL_ORIGIN}${cleanPath === '/' ? '' : cleanPath}`;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  if (!content) return;
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function SeoHead({
  title,
  description,
  keywords,
  canonicalPath = '/',
  robots = 'index, follow',
  ogType = 'website',
  ogImage = '/uploads/logos/mixly-logo.webp',
  jsonLd,
}: SeoHeadProps) {
  const cleanTitle = normalizeBrandText(title);
  const cleanDesc = normalizeBrandText(description).slice(0, 320);
  const cleanKeywords = keywords
    ? normalizeBrandText(keywords)
    : 'Mixly Pakistan, 100% pure leather wallet, ladies leather purse, genuine leather belt, luxury fragrances Pakistan, luxury watches Pakistan';
  const canonicalUrl = toAbsoluteCanonical(canonicalPath);
  const absImage = toAbsoluteCanonical(ogImage || '/uploads/logos/mixly-logo.webp');
  const serializedJsonLd = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    document.title = cleanTitle;
    upsertMeta('name', 'description', cleanDesc);
    upsertMeta('name', 'keywords', cleanKeywords);
    upsertMeta('name', 'robots', robots);
    upsertCanonical(canonicalUrl);

    upsertMeta('property', 'og:site_name', 'Mixly Pakistan');
    upsertMeta('property', 'og:locale', 'en_PK');
    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:title', cleanTitle);
    upsertMeta('property', 'og:description', cleanDesc);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', absImage);
    upsertMeta('property', 'og:image:alt', cleanTitle);

    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', cleanTitle);
    upsertMeta('name', 'twitter:description', cleanDesc);
    upsertMeta('name', 'twitter:image', absImage);

    if (serializedJsonLd) {
      // Replace existing managed JSON-LD scripts only when valid client-side JSON-LD is ready
      // so SSR ProductGroup and BreadcrumbList stay intact during initial loading.
      document.head
        .querySelectorAll('script[data-mixly-seo-ld="true"]')
        .forEach((node) => node.remove());

      const parsed = JSON.parse(serializedJsonLd) as
        | Record<string, unknown>
        | Array<Record<string, unknown>>;
      const schemas = Array.isArray(parsed) ? parsed : [parsed];
      for (const schema of schemas) {
        const script = document.createElement('script');
        script.type = 'application/ld+json';
        script.setAttribute('data-mixly-seo-ld', 'true');
        script.textContent = JSON.stringify(schema);
        document.head.appendChild(script);
      }
    }
  }, [cleanTitle, cleanDesc, cleanKeywords, robots, canonicalUrl, ogType, absImage, serializedJsonLd]);

  return null;
}
