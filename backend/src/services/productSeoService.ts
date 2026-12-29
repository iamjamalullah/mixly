export const CANONICAL_ORIGIN = 'https://mixly.pk';

export interface ProductSeoVariantInput {
  id: number;
  sku: string;
  color_id?: number | null;
  color_name?: string;
  size_name?: string;
  design_name?: string;
  effective_price: number;
  stock_quantity: number;
  is_in_stock: boolean;
  is_active: boolean;
  image_url?: string;
}

export interface ProductSeoInput {
  id: number;
  name: string;
  slug: string;
  subtitle?: string;
  description?: string;
  product_code: string;
  brand?: string;
  category?: string;
  primary_category?: { name: string; slug: string } | null;
  price: number;
  is_in_stock: boolean;
  seo_title?: string;
  meta_description?: string;
  canonical_url?: string;
  colors?: Array<{ id: number; name: string }>;
  images?: Array<{ image_url: string; alt_text?: string }>;
  variants?: ProductSeoVariantInput[];
}

export interface ReviewSummaryInput {
  averageRating: number;
  totalApproved: number;
}

export function stripHtmlTags(raw: string): string {
  return String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeBrandText(text: string): string {
  return String(text || '')
    .replace(/Save\s*&\s*Smile/gi, 'Mixly Pakistan')
    .trim();
}

export function toAbsoluteCanonicalUrl(pathOrUrl: string): string {
  if (!pathOrUrl) return CANONICAL_ORIGIN;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const clean = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${CANONICAL_ORIGIN}${clean === '/' ? '' : clean}`;
}

export function resolveSafeProductCanonical(slug: string, customCanonical?: string): string {
  const fallback = `${CANONICAL_ORIGIN}/products/${encodeURIComponent(slug)}`;
  const trimmed = (customCanonical || '').trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/products/')) {
    return `${CANONICAL_ORIGIN}${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.origin === CANONICAL_ORIGIN && parsed.pathname.startsWith('/products/')) {
      return parsed.toString();
    }
  } catch {
    // invalid URL -> fallback
  }
  return fallback;
}

function buildOfferSchema(params: {
  url: string;
  price: number;
  inStock: boolean;
}): Record<string, unknown> {
  return {
    '@type': 'Offer',
    url: params.url,
    priceCurrency: 'PKR',
    price: Number(params.price).toFixed(2),
    priceValidUntil: `${new Date().getFullYear() + 1}-12-31`,
    availability: params.inStock
      ? 'https://schema.org/InStock'
      : 'https://schema.org/OutOfStock',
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

export function buildProductJsonLdSchemas(
  product: ProductSeoInput,
  reviewSummary: ReviewSummaryInput,
  activeVariant?: ProductSeoVariantInput | null
): Array<Record<string, unknown>> {
  const canonicalUrl = resolveSafeProductCanonical(product.slug, product.canonical_url);
  const categoryName = product.primary_category?.name || product.category || 'Luxury Accessories';
  const categoryUrl = product.primary_category?.slug
    ? `${CANONICAL_ORIGIN}/category/${encodeURIComponent(product.primary_category.slug)}`
    : `${CANONICAL_ORIGIN}/`;

  const brandName =
    product.brand && !/save\s*&\s*smile/i.test(product.brand) ? product.brand : 'Mixly';

  const cleanDescription = normalizeBrandText(
    stripHtmlTags(product.description || '') || product.subtitle || product.name
  );

  const imageUrls = (product.images || [])
    .map((im) => toAbsoluteCanonicalUrl(im.image_url))
    .filter(Boolean);
  if (imageUrls.length === 0) {
    imageUrls.push(`${CANONICAL_ORIGIN}/uploads/logos/mixly-logo.webp`);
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
    const getColorName = (v: ProductSeoVariantInput): string =>
      (v.color_name || (v.color_id ? colorNameById.get(v.color_id) : '') || '').trim();

    const hasDistinctColor =
      new Set(activeVariants.map((v) => getColorName(v)).filter(Boolean)).size > 1;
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
      brand: {
        '@type': 'Brand',
        name: brandName,
      },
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
          image: v.image_url ? toAbsoluteCanonicalUrl(v.image_url) : imageUrls[0],
          offers: buildOfferSchema({
            url: canonicalUrl,
            price: v.effective_price,
            inStock: variantAvailable,
          }),
        };
      }),
      ...ratingBlock,
    };
  } else {
    const single = activeVariant || activeVariants[0] || null;
    const displayPrice = single ? single.effective_price : product.price;
    const available = single ? Boolean(single.is_in_stock && single.stock_quantity > 0) : Boolean(product.is_in_stock);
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
      brand: {
        '@type': 'Brand',
        name: brandName,
      },
      offers: buildOfferSchema({
        url: canonicalUrl,
        price: displayPrice,
        inStock: available,
      }),
      ...ratingBlock,
    };
  }

  const breadcrumbSchema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: CANONICAL_ORIGIN },
      { '@type': 'ListItem', position: 2, name: categoryName, item: categoryUrl },
      { '@type': 'ListItem', position: 3, name: product.name, item: canonicalUrl },
    ],
  };

  return [mainEntity, breadcrumbSchema];
}
