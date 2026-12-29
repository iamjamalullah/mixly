import type { Product, ReviewSummary } from '../types/hero';
import { CANONICAL_ORIGIN, normalizeBrandText, toAbsoluteCanonical } from '../components/SeoHead';

export function stripHtmlTags(raw: string): string {
  return String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function resolveSafeProductCanonical(slug: string, customCanonical?: string): string {
  const fallbackPath = `/products/${slug}`;
  const trimmed = (customCanonical || '').trim();
  if (!trimmed) return fallbackPath;
  if (trimmed.startsWith('/products/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.origin === CANONICAL_ORIGIN && parsed.pathname.startsWith('/products/')) {
      return `${parsed.pathname}${parsed.search}`;
    }
  } catch {
    // fallback
  }
  return fallbackPath;
}

function buildOfferSchema(url: string, price: number, inStock: boolean): Record<string, unknown> {
  return {
    '@type': 'Offer',
    url,
    priceCurrency: 'PKR',
    price: Number(price).toFixed(2),
    priceValidUntil: `${new Date().getFullYear() + 1}-12-31`,
    availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    itemCondition: 'https://schema.org/NewCondition',
    seller: {
      '@type': 'Organization',
      name: 'Mixly Pakistan',
    },
    shippingDetails: {
      '@type': 'OfferShippingDetails',
      shippingDestination: {
        '@type': 'DefinedRegion',
        addressCountry: 'PK',
      },
      deliveryTime: {
        '@type': 'ShippingDeliveryTime',
        handlingTime: {
          '@type': 'QuantitativeValue',
          minValue: 0,
          maxValue: 1,
          unitCode: 'DAY',
        },
        transitTime: {
          '@type': 'QuantitativeValue',
          minValue: 2,
          maxValue: 5,
          unitCode: 'DAY',
        },
      },
    },
    hasMerchantReturnPolicy: {
      '@type': 'MerchantReturnPolicy',
      applicableCountry: 'PK',
      returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
      merchantReturnDays: 7,
      returnMethod: 'https://schema.org/ReturnByMail',
    },
  };
}

export function buildClientProductJsonLd(
  product: Product,
  galleryImages: Array<{ image_url: string }>,
  reviewSummary: ReviewSummary,
  activeVariant: Product['variants'][number] | null
): Array<Record<string, unknown>> {
  const canonicalPath = resolveSafeProductCanonical(product.slug, product.canonical_url);
  const canonicalUrl = toAbsoluteCanonical(canonicalPath);
  const categoryName = product.primary_category?.name || product.category || 'Luxury Accessories';
  const categoryPath = product.primary_category?.slug
    ? `/category/${product.primary_category.slug}`
    : '/';
  const brandName =
    product.brand && !/save\s*&\s*smile/i.test(product.brand) ? product.brand : 'Mixly';
  const cleanDescription = normalizeBrandText(
    stripHtmlTags(product.description || '') || product.subtitle || product.name
  );
  const imageUrls = galleryImages.map((im) => toAbsoluteCanonical(im.image_url)).filter(Boolean);
  if (imageUrls.length === 0) {
    imageUrls.push(toAbsoluteCanonical('/uploads/logos/mixly-logo.webp'));
  }

  const activeVariants = (product.variants || []).filter((v) => v.is_active);
  const ratingBlock =
    reviewSummary.totalApproved > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: reviewSummary.averageRating,
            reviewCount: reviewSummary.totalApproved,
          },
        }
      : {};

  let mainEntity: Record<string, unknown>;
  if (activeVariants.length > 1) {
    const colorNameById = new Map((product.colors || []).map((c) => [c.id, c.name]));
    const getColorName = (v: Product['variants'][number]) => colorNameById.get(v.color_id) || '';
    const hasDistinctColor =
      new Set(activeVariants.map((v) => getColorName(v).trim()).filter(Boolean)).size > 1;
    const hasDistinctSize =
      new Set(activeVariants.map((v) => (v.size_name || '').trim()).filter(Boolean)).size > 1;
    const variesBy: string[] = [];
    if (hasDistinctColor) variesBy.push('https://schema.org/color');
    if (hasDistinctSize) variesBy.push('https://schema.org/size');
    if (variesBy.length === 0) variesBy.push('https://schema.org/color');

    mainEntity = {
      '@context': 'https://schema.org',
      '@type': 'ProductGroup',
      name: product.name,
      description: cleanDescription,
      url: canonicalUrl,
      productGroupID: product.product_code || String(product.id),
      category: categoryName,
      image: imageUrls,
      brand: { '@type': 'Brand', name: brandName },
      variesBy,
      hasVariant: activeVariants.slice(0, 30).map((v) => {
        const variantAvailable = Boolean(v.is_in_stock && v.stock_quantity > 0);
        const colorName = getColorName(v);
        const variantLabel = [colorName, v.size_name].filter(Boolean).join(' / ');
        return {
          '@type': 'Product',
          sku: v.sku,
          mpn: v.sku,
          name: variantLabel ? `${product.name} — ${variantLabel}` : product.name,
          ...(colorName ? { color: colorName } : {}),
          ...(v.size_name ? { size: v.size_name } : {}),
          image: v.image_url ? toAbsoluteCanonical(v.image_url) : imageUrls[0],
          offers: buildOfferSchema(canonicalUrl, v.effective_price, variantAvailable),
        };
      }),
      ...ratingBlock,
    };
  } else {
    const single = activeVariant || activeVariants[0] || null;
    const displayPrice = single ? single.effective_price : product.price;
    const available = single
      ? Boolean(single.is_in_stock && single.stock_quantity > 0)
      : Boolean(product.is_in_stock);
    const sku = single?.sku || product.product_code;

    mainEntity = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      image: imageUrls,
      description: cleanDescription,
      sku,
      mpn: sku,
      category: categoryName,
      brand: { '@type': 'Brand', name: brandName },
      offers: buildOfferSchema(canonicalUrl, displayPrice, available),
      ...ratingBlock,
    };
  }

  return [
    mainEntity,
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: CANONICAL_ORIGIN },
        {
          '@type': 'ListItem',
          position: 2,
          name: categoryName,
          item: toAbsoluteCanonical(categoryPath),
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: product.name,
          item: canonicalUrl,
        },
      ],
    },
  ];
}
