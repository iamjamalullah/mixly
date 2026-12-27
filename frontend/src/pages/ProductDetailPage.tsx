import {
  Award,
  BadgeCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Headset,
  LockKeyhole,
  Minus,
  PackageCheck,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Truck,
  X,
  ZoomIn,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CartDrawer } from '../components/CartDrawer';
import { CollectionHeader } from '../components/CollectionHeader';
import { FooterSection } from '../components/FooterSection';
import { FormattedDescription } from '../components/FormattedDescription';
import { ProductReviewsSection, StarRow } from '../components/ProductReviewsSection';
import { CANONICAL_ORIGIN, SeoHead, normalizeBrandText, toAbsoluteCanonical } from '../components/SeoHead';
import { QuickViewModal } from '../components/QuickViewModal';
import { RecommendedProductsCarousel } from '../components/RecommendedProductsCarousel';
import {
  addToCart,
  fetchCart,
  fetchPdpSettings,
  fetchProductBySlug,
  fetchProductReviews,
  fetchPublicFooter,
  fetchRecommendedProducts,
} from '../services/api';
import { trackAddToCart, trackViewItem } from '../services/analytics';
import type {
  AssuranceItem,
  CartResponse,
  FooterSettings,
  PdpSettings,
  Product,
  ProductReview,
  ReviewSummary,
} from '../types/hero';

function AssuranceIcon({ icon }: { icon: AssuranceItem['icon'] }) {
  const cls = 'h-[18px] w-[18px] stroke-[1.8]';
  switch (icon) {
    case 'truck':
      return <PackageCheck className={cls} />;
    case 'headphones':
      return <Headset className={cls} />;
    case 'lock':
      return <LockKeyhole className={cls} />;
    case 'award':
      return <Award className={cls} />;
    case 'refresh-cw':
      return <RefreshCw className={cls} />;
    case 'shield-check':
      return <BadgeCheck className={cls} />;
    default:
      return <ShieldCheck className={cls} />;
  }
}

function parseVideoMedia(rawUrl: string): { type: 'iframe' | 'video'; src: string } | null {
  const url = rawUrl.trim();
  if (!url) return null;
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/
  );
  if (ytMatch?.[1]) {
    return { type: 'iframe', src: `https://www.youtube.com/embed/${ytMatch[1]}?rel=0` };
  }
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch?.[1]) {
    return { type: 'iframe', src: `https://player.vimeo.com/video/${vimeoMatch[1]}` };
  }
  return { type: 'video', src: url };
}

export function ProductDetailPage() {
  const { slug = '' } = useParams();
  const [product, setProduct] = useState<Product | null>(null);
  const [footer, setFooter] = useState<FooterSettings | null>(null);
  const [pdpSettings, setPdpSettings] = useState<PdpSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedColorId, setSelectedColorId] = useState<number | null>(null);
  const [selectedDesign, setSelectedDesign] = useState('');
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [showVideo, setShowVideo] = useState(false);
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);

  // Desktop Magnifier state
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });
  const mainImgRef = useRef<HTMLDivElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  // Mobile Tap-to-Zoom modal
  const [mobileZoomOpen, setMobileZoomOpen] = useState(false);

  // Description Show More / Show Less
  const [descExpanded, setDescExpanded] = useState(false);

  // Social share feedback
  const [copyNotice, setCopyNotice] = useState<string | null>(null);

  // Reviews state
  const [reviewSummary, setReviewSummary] = useState<ReviewSummary>({
    averageRating: 0,
    totalApproved: 0,
    breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
  });
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewSort, setReviewSort] = useState('recent');
  const [reviewsOpen, setReviewsOpen] = useState(false);

  // Recommended products ("You May Also Like")
  const [recommended, setRecommended] = useState<Product[]>([]);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [wishlistIds, setWishlistIds] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('hania_wishlist') || '[]');
    } catch {
      return [];
    }
  });

  // Cart state
  const [cart, setCart] = useState<CartResponse>({ items: [], subtotal: 0, totalItems: 0 });
  const [cartOpen, setCartOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);

  const refreshCart = useCallback(() => {
    fetchCart().then(setCart).catch(() => {});
  }, []);

  useEffect(() => {
    fetchPublicFooter().then(setFooter).catch(() => {});
    fetchPdpSettings().then(setPdpSettings).catch(() => {});
    refreshCart();
  }, [refreshCart]);

  useEffect(() => {
    if (!slug) return;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    setLoading(true);
    setSelectedImageIdx(0);
    setShowVideo(false);
    setQuantity(1);
    setDescExpanded(false);
    setReviewsOpen(false);
    setCartError(null);

    fetchProductBySlug(slug)
      .then((res) => {
        setProduct(res);
        const activeColors = res.colors.filter((c) => c.is_active);
        const firstCol = activeColors.find((c) => c.images.length > 0) || activeColors[0] || null;
        setSelectedColorId(firstCol ? firstCol.id : null);

        const activeDesigns = (res.designs || []).filter((d) => d.is_active);
        const firstDes = activeDesigns[0]?.name || '';
        setSelectedDesign(firstDes);

        const firstInStock = res.variants.find(
          (v) =>
            v.is_active &&
            v.is_in_stock &&
            (!firstCol || v.color_id === firstCol.id) &&
            (!firstDes || v.design_name === firstDes)
        );
        setSelectedSize(firstInStock?.size_name || res.sizes[0] || '');
        setError(null);
        document.title = res.seo_title || `${res.name} | Mixly`;
        trackViewItem({
          id: res.id,
          name: res.name,
          category: res.primary_category?.name || res.category || '',
          price: res.price,
        });
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Product not found.');
      })
      .finally(() => setLoading(false));

    fetchRecommendedProducts(slug)
      .then((items) => {
        const shuffled = [...items];
        for (let i = shuffled.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        setRecommended(shuffled);
      })
      .catch(() => {});
  }, [slug]);

  useEffect(() => {
    if (!slug) return;
    fetchProductReviews(slug, reviewSort)
      .then((res) => {
        setReviewSummary(res.summary);
        setReviews(res.reviews);
      })
      .catch(() => {});
  }, [slug, reviewSort]);

  const activeColors = product && product.enable_colors !== false ? product.colors.filter((c) => c.is_active) : [];
  const activeDesigns = product && product.enable_designs !== false ? (product.designs || []).filter((d) => d.is_active) : [];
  const selectedColor =
    activeColors.find((c) => c.id === selectedColorId) || activeColors[0] || null;
  const selectedDesignObj =
    activeDesigns.find((d) => d.name === selectedDesign) || activeDesigns[0] || null;
  const colorVariants = product
    ? product.variants.filter(
        (v) =>
          v.is_active &&
          (!selectedColor || v.color_id === selectedColor.id) &&
          (!selectedDesignObj || !v.design_name || v.design_name === selectedDesignObj.name)
      )
    : [];
  const activeVariant =
    colorVariants.find((v) => v.size_name === selectedSize) || colorVariants[0] || null;

  const variantImgs =
    activeVariant?.images && activeVariant.images.length > 0
      ? activeVariant.images
      : activeVariant?.image_url
      ? [activeVariant.image_url]
      : [];

  const galleryImages = (() => {
    const seen = new Set<string>();
    const combined: Array<{
      id: number;
      image_url: string;
      alt_text: string;
      display_order: number;
      is_primary: boolean;
    }> = [];

    const pushImg = (
      id: number,
      url: string,
      alt: string,
      isPrimary = false
    ) => {
      if (!url || seen.has(url)) return;
      seen.add(url);
      combined.push({
        id,
        image_url: url,
        alt_text: alt,
        display_order: combined.length,
        is_primary: isPrimary,
      });
    };

    variantImgs.forEach((url, idx) =>
      pushImg(-(activeVariant!.id * 100 + idx), url, `${product?.name || ''} — ${activeVariant!.size_name}`, idx === 0)
    );

    if (selectedDesignObj && selectedDesignObj.images.length > 0) {
      selectedDesignObj.images.forEach((url, idx) =>
        pushImg(-(selectedDesignObj.id * 100 + idx), url, `${product?.name || ''} — ${selectedDesignObj.name}`, combined.length === 0 && idx === 0)
      );
    }

    if (selectedColor && selectedColor.images.length > 0) {
      selectedColor.images.forEach((im, idx) =>
        pushImg(im.id, im.image_url, im.alt_text || `${product?.name || ''} — ${selectedColor.name}`, combined.length === 0 && idx === 0)
      );
    }

    (product?.images || []).forEach((im, idx) =>
      pushImg(im.id, im.image_url, im.alt_text || product?.name || '', combined.length === 0 && idx === 0)
    );

    return combined;
  })();
  const mainImage = galleryImages[selectedImageIdx] || galleryImages[0];
  const videoMedia = product?.video_url ? parseVideoMedia(product.video_url) : null;

  const displayPrice = activeVariant ? activeVariant.effective_price : product?.price ?? 0;
  const displayCompareAt =
    activeVariant &&
    activeVariant.sale_price !== null &&
    activeVariant.regular_price > activeVariant.sale_price
      ? activeVariant.regular_price
      : product?.compare_at_price ?? null;
  const discountPercent =
    displayCompareAt && displayCompareAt > displayPrice
      ? Math.round(((displayCompareAt - displayPrice) / displayCompareAt) * 100)
      : null;
  const isAvailable = activeVariant ? activeVariant.is_in_stock : product?.is_in_stock ?? false;
  const maxStock = activeVariant ? activeVariant.stock_quantity : product?.stock_quantity ?? 1;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = mainImgRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomPos({ x, y });
  };

  const handleGalleryTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (showVideo || galleryImages.length <= 1 || e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleGalleryTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (
      showVideo ||
      galleryImages.length <= 1 ||
      !touchStartRef.current ||
      e.changedTouches.length !== 1
    ) {
      touchStartRef.current = null;
      return;
    }
    const dx = touchStartRef.current.x - e.changedTouches[0].clientX;
    const dy = Math.abs(touchStartRef.current.y - e.changedTouches[0].clientY);
    touchStartRef.current = null;

    if (Math.abs(dx) >= 35 && Math.abs(dx) > dy) {
      if (dx > 0) {
        setSelectedImageIdx((prev) => (prev + 1) % galleryImages.length);
      } else {
        setSelectedImageIdx((prev) => (prev - 1 + galleryImages.length) % galleryImages.length);
      }
    }
  };

  const handleAddToBag = async () => {
    if (!activeVariant) return;
    setAdding(true);
    setCartError(null);
    try {
      await addToCart(activeVariant.id, quantity);
      if (product) {
        trackAddToCart({
          id: product.id,
          name: product.name,
          category: product.primary_category?.name || product.category || '',
          price: displayPrice,
          quantity,
        });
      }
      refreshCart();
      setCartOpen(true);
    } catch (err: unknown) {
      setCartError(err instanceof Error ? err.message : 'Unable to add item.');
    } finally {
      setAdding(false);
    }
  };

  const handleCopyLink = async (label = 'Link copied to clipboard!') => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopyNotice(label);
      window.setTimeout(() => setCopyNotice(null), 2500);
    } catch {
      setCopyNotice('Copy URL from browser address bar.');
      window.setTimeout(() => setCopyNotice(null), 2500);
    }
  };

  const scrollToReviews = () => {
    setReviewsOpen(true);
    window.setTimeout(() => {
      const el = document.getElementById('customer-reviews');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const toggleWishlist = (productId: number) => {
    setWishlistIds((prev) => {
      const next = prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
      localStorage.setItem('hania_wishlist', JSON.stringify(next));
      return next;
    });
  };

  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';

  const pdpSeoTitle = product
    ? product.seo_title?.trim()
      ? normalizeBrandText(product.seo_title)
      : `${product.name} — Price in Pakistan | Mixly`
    : 'Product Details | Mixly Pakistan';

  const stripHtml = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

  const pdpSeoDesc = product
    ? product.meta_description?.trim()
      ? normalizeBrandText(product.meta_description)
      : normalizeBrandText(
          `${product.name} — PKR ${displayPrice.toLocaleString()} at Mixly Pakistan. ${
            product.subtitle || stripHtml(product.description || '') || 'Shop online with nationwide delivery.'
          }`
        ).slice(0, 300)
    : 'Explore luxury pure leather wallets, ladies purses, belts, fragrances, and watches in PKR at Mixly Pakistan.';

  const pdpCanonical = product ? `/products/${product.slug}` : `/products/${slug}`;
  const pdpPrimaryImg = galleryImages[0]?.image_url || '/uploads/logos/mixly-logo.webp';
  const pdpCategoryName = product?.primary_category?.name || product?.category || 'Products';
  const pdpCategoryPath = product?.primary_category?.slug
    ? `/category/${product.primary_category.slug}`
    : '/category/house-hold';

  const pdpJsonLd = product
    ? [
        {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          image: galleryImages.map((im) => toAbsoluteCanonical(im.image_url)),
          description: normalizeBrandText(stripHtml(product.description || '') || product.subtitle || product.name),
          sku: activeVariant?.sku || product.product_code,
          mpn: activeVariant?.sku || product.product_code,
          category: pdpCategoryName,
          brand: {
            '@type': 'Brand',
            name:
              product.brand && !/save\s*&\s*smile/i.test(product.brand)
                ? product.brand
                : 'Mixly',
          },
          offers: {
            '@type': 'Offer',
            url: toAbsoluteCanonical(pdpCanonical),
            priceCurrency: 'PKR',
            price: Number(displayPrice).toFixed(2),
            priceValidUntil: `${new Date().getFullYear() + 1}-12-31`,
            availability: isAvailable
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
          },
          ...(reviewSummary.totalApproved > 0
            ? {
                aggregateRating: {
                  '@type': 'AggregateRating',
                  ratingValue: reviewSummary.averageRating,
                  reviewCount: reviewSummary.totalApproved,
                },
              }
            : {}),
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: CANONICAL_ORIGIN },
            {
              '@type': 'ListItem',
              position: 2,
              name: pdpCategoryName,
              item: toAbsoluteCanonical(pdpCategoryPath),
            },
            {
              '@type': 'ListItem',
              position: 3,
              name: product.name,
              item: toAbsoluteCanonical(pdpCanonical),
            },
          ],
        },
      ]
    : undefined;

  return (
    <div className="min-h-screen bg-white pb-16 text-neutral-900 md:pb-0">
      <SeoHead
        title={pdpSeoTitle}
        description={pdpSeoDesc}
        keywords={
          product
            ? `${product.name}, ${pdpCategoryName}, Mixly Pakistan, pure leather, luxury accessories Pakistan`
            : undefined
        }
        canonicalPath={pdpCanonical}
        ogType="product"
        ogImage={pdpPrimaryImg}
        jsonLd={pdpJsonLd}
      />
      <CollectionHeader
        logoUrl={footer?.logo_url}
        bagCount={cart.totalItems}
        onOpenBag={() => setCartOpen(true)}
      />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8 lg:py-12">
        {loading ? (
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="aspect-square animate-pulse rounded-xl rounded-bl-2xl bg-neutral-100 lg:col-span-6" />
            <div className="space-y-4 lg:col-span-6">
              <div className="h-8 w-2/3 animate-pulse bg-neutral-100" />
              <div className="h-5 w-1/3 animate-pulse bg-neutral-100" />
            </div>
          </div>
        ) : error || !product ? (
          <div className="py-20 text-center">
            <h1 className="font-editorial text-3xl">Product Not Found</h1>
            <p className="mt-2 text-xs text-neutral-500">{error}</p>
            <Link
              to="/"
              className="mt-6 inline-block border border-neutral-900 px-6 py-2.5 text-xs uppercase tracking-[0.18em]"
            >
              Return Home
            </Link>
          </div>
        ) : (
          <>
            {/* Breadcrumb */}
            <nav aria-label="Breadcrumb" className="mb-6 text-xs text-neutral-500">
              <Link to="/" className="hover:text-black">
                Home
              </Link>
              {product.collections?.[0] && (
                <>
                  <span className="mx-2">/</span>
                  <Link
                    to={`/collections/${product.collections[0].slug}`}
                    className="hover:text-black"
                  >
                    {product.collections[0].name}
                  </Link>
                </>
              )}
              <span className="mx-2">/</span>
              <span className="text-neutral-900">{product.name}</span>
            </nav>

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
              {/* Left: Sticky Product Gallery (Thumbnails + Main Image/Video) */}
              <div
                data-testid="sticky-product-gallery"
                className="relative z-30 grid min-w-0 grid-cols-1 gap-3.5 sm:grid-cols-[84px_minmax(0,1fr)] sm:items-start lg:sticky lg:top-24 lg:col-span-7"
              >
                {(galleryImages.length > 1 || videoMedia) && (
                  <div className="order-2 flex gap-2.5 overflow-x-auto pb-1 sm:order-1 sm:flex-col sm:overflow-visible sm:pb-0">
                    {galleryImages.map((img, idx) => (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => {
                          setSelectedImageIdx(idx);
                          setShowVideo(false);
                        }}
                        className={`aspect-square w-20 shrink-0 overflow-hidden rounded-lg border sm:w-full cursor-pointer transition ${
                          !showVideo && selectedImageIdx === idx
                            ? 'border-neutral-950 ring-1 ring-neutral-950'
                            : 'border-neutral-200 opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={img.image_url}
                          alt={img.alt_text || `${product.name} thumbnail ${idx + 1}`}
                          className="h-full w-full object-contain bg-neutral-50"
                        />
                      </button>
                    ))}
                    {videoMedia && (
                      <button
                        type="button"
                        onClick={() => setShowVideo(true)}
                        aria-label="Watch product video"
                        className={`flex aspect-square w-20 shrink-0 flex-col items-center justify-center gap-1.5 rounded-lg border bg-neutral-900 text-white sm:w-full cursor-pointer transition ${
                          showVideo
                            ? 'border-neutral-950 ring-2 ring-neutral-950'
                            : 'border-neutral-700 opacity-85 hover:opacity-100'
                        }`}
                      >
                        <Play className="h-6 w-6 fill-current" />
                        <span className="text-[10px] font-semibold uppercase tracking-wider">Video</span>
                      </button>
                    )}
                  </div>
                )}

                <div
                  ref={mainImgRef}
                  onTouchStart={handleGalleryTouchStart}
                  onTouchEnd={handleGalleryTouchEnd}
                  onMouseEnter={() => {
                    if (!showVideo) setZoomActive(true);
                  }}
                  onMouseLeave={() => setZoomActive(false)}
                  onMouseMove={handleMouseMove}
                  className={`relative order-1 min-w-0 w-full aspect-square touch-pan-y rounded-xl rounded-bl-2xl bg-neutral-50 sm:order-2 ${
                    galleryImages.length <= 1 && !videoMedia ? 'sm:col-span-2' : ''
                  }`}
                >
                  {showVideo && videoMedia ? (
                    <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-xl rounded-bl-2xl bg-black">
                      {videoMedia.type === 'iframe' ? (
                        <iframe
                          src={videoMedia.src}
                          title={`${product.name} video`}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="h-full w-full border-0"
                        />
                      ) : (
                        <video
                          src={videoMedia.src}
                          controls
                          playsInline
                          preload="metadata"
                          className="h-full w-full object-contain"
                        />
                      )}
                    </div>
                  ) : (
                    <div className="relative h-full w-full overflow-hidden rounded-xl rounded-bl-2xl">
                      {mainImage && (
                        <img
                          src={mainImage.image_url}
                          alt={mainImage.alt_text || product.name}
                          className="h-full w-full object-contain bg-neutral-50 select-none"
                          draggable={false}
                        />
                      )}

                      {/* Transparent Magnifying Lens on Desktop Hover */}
                      {zoomActive && mainImage && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none hidden lg:block absolute h-36 w-36 -translate-x-1/2 -translate-y-1/2 border border-neutral-900/40 bg-white/25 backdrop-blur-[1px]"
                          style={{
                            left: `${zoomPos.x}%`,
                            top: `${zoomPos.y}%`,
                          }}
                        />
                      )}

                      {discountPercent && (
                        <span className="absolute left-3 top-3 bg-red-700 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-white">
                          SALE · {discountPercent}% OFF
                        </span>
                      )}

                      {/* Mobile Swipe Counter Indicator */}
                      {galleryImages.length > 1 && (
                        <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/60 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs lg:hidden">
                          {selectedImageIdx + 1} / {galleryImages.length}
                        </span>
                      )}

                      {/* Mobile Tap-to-Zoom trigger */}
                      {mainImage && (
                        <button
                          type="button"
                          onClick={() => setMobileZoomOpen(true)}
                          aria-label="Zoom product image"
                          className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-neutral-900 shadow lg:hidden cursor-pointer"
                        >
                          <ZoomIn className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  )}

                  {/* High-Resolution Zoom Preview Panel on RIGHT side of Main Image (Desktop) */}
                  {!showVideo && zoomActive && mainImage && (
                    <div
                      aria-label="Zoomed image preview"
                      className="pointer-events-none hidden lg:block absolute left-[calc(100%+24px)] top-0 z-40 h-full w-[88%] rounded-xl border border-neutral-200 bg-white shadow-2xl"
                      style={{
                        backgroundColor: '#ffffff',
                        backgroundImage: `url(${mainImage.image_url})`,
                        backgroundRepeat: 'no-repeat',
                        backgroundSize: '250%',
                        backgroundPosition: `${zoomPos.x}% ${zoomPos.y}%`,
                      }}
                    />
                  )}
                </div>
              </div>

              {/* Right: Exact Required Product Information Hierarchy */}
              <div className="min-w-0 space-y-5 lg:col-span-5">
                {/* 1. Price / Sale Price Area */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3 text-xl sm:text-2xl">
                    <span className="font-semibold tabular-nums text-neutral-950">
                      PKR {displayPrice.toLocaleString()}
                    </span>
                    {displayCompareAt && displayCompareAt > displayPrice && (
                      <span className="text-sm sm:text-base text-neutral-400 line-through tabular-nums">
                        PKR {displayCompareAt.toLocaleString()}
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-xs font-medium uppercase tracking-wider ${
                      isAvailable ? 'text-[#9A7418]' : 'text-red-600'
                    }`}
                  >
                    {isAvailable
                      ? maxStock <= 3
                        ? `Low Stock (${maxStock} left)`
                        : 'In Stock'
                      : 'Out of Stock'}
                  </span>
                </div>

                {/* 2. Product Name */}
                <h1 className="font-editorial text-2xl sm:text-3xl leading-snug text-neutral-950">
                  {product.name}
                </h1>

                {/* 3. Product Category */}
                <div className="text-xs text-neutral-500">
                  {product.primary_category ? (
                    <Link
                      to={`/category/${product.primary_category.slug}`}
                      className="hover:text-black hover:underline"
                    >
                      {product.primary_category.name}
                      {product.subcategory ? ` → ${product.subcategory.name}` : ''}
                    </Link>
                  ) : (
                    <span>{product.category}</span>
                  )}
                  <span className="mx-2 text-neutral-300">|</span>
                  <span className="font-mono text-[11px]">
                    SKU: {activeVariant?.sku || product.product_code}
                  </span>
                </div>

                {/* 4. Product Rating & Reviews Count */}
                <div>
                  <button
                    type="button"
                    onClick={scrollToReviews}
                    className="inline-flex items-center gap-2 text-xs text-neutral-700 hover:text-black cursor-pointer"
                  >
                    {reviewSummary.totalApproved > 0 ? (
                      <>
                        <StarRow rating={reviewSummary.averageRating} />
                        <span className="font-semibold">{reviewSummary.averageRating}/5</span>
                        <span className="underline underline-offset-4">
                          ({reviewSummary.totalApproved}{' '}
                          {reviewSummary.totalApproved === 1 ? 'Review' : 'Reviews'})
                        </span>
                      </>
                    ) : (
                      <span className="underline underline-offset-4 text-neutral-500">
                        Be the first to review this product.
                      </span>
                    )}
                  </button>
                </div>

                {/* Color Selection */}
                {activeColors.length > 0 && (
                  <div className="border-t border-neutral-100 pt-4">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em]">
                      Color: <span className="font-normal text-neutral-600">{selectedColor?.name}</span>
                    </p>
                    <div className="flex flex-wrap gap-2.5">
                      {activeColors.map((c) => {
                        const isSel = selectedColor?.id === c.id;
                        const thumbUrl = c.images[0]?.image_url;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setSelectedColorId(c.id);
                              setSelectedImageIdx(0);
                              setQuantity(1);
                            }}
                            title={c.name}
                            aria-label={`Select color ${c.name}`}
                            className={`relative h-9 w-9 overflow-hidden rounded-full border cursor-pointer transition ${
                              isSel
                                ? 'border-neutral-950'
                                : 'border-neutral-300 hover:border-neutral-600'
                            }`}
                            style={thumbUrl ? undefined : { backgroundColor: c.hex }}
                          >
                            {thumbUrl && (
                              <img
                                src={thumbUrl}
                                alt={c.name}
                                className="h-full w-full object-cover"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Design / Pattern Selection */}
                {activeDesigns.length > 0 && (
                  <div className="border-t border-neutral-100 pt-4">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em]">
                      Design: <span className="font-normal text-neutral-600">{selectedDesignObj?.name}</span>
                    </p>
                    <div className="flex flex-wrap gap-2.5">
                      {activeDesigns.map((des) => {
                        const isSel = selectedDesignObj?.id === des.id;
                        const thumb = des.thumbnail_url || des.images[0];
                        return (
                          <button
                            key={des.id}
                            type="button"
                            onClick={() => {
                              setSelectedDesign(des.name);
                              setSelectedImageIdx(0);
                              setQuantity(1);
                            }}
                            className={`inline-flex items-center gap-2 border px-3 py-1.5 text-xs cursor-pointer transition ${
                              isSel
                                ? 'border-neutral-950 bg-neutral-950 text-white'
                                : 'border-neutral-300 text-neutral-800 hover:border-neutral-900'
                            }`}
                          >
                            {thumb && (
                              <img src={thumb} alt={des.name} className="h-6 w-6 rounded-xs object-cover" />
                            )}
                            <span>{des.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Size / Option Selection (hidden if only Default) */}
                {colorVariants.some((v) => v.size_name.toLowerCase() !== 'default') && (
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em]">Size / Option</p>
                    <div className="flex flex-wrap gap-2">
                      {colorVariants
                        .filter((v) => v.size_name.toLowerCase() !== 'default')
                        .map((v) => {
                        const isSel = activeVariant?.id === v.id;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            disabled={!v.is_in_stock}
                            onClick={() => {
                              setSelectedSize(v.size_name);
                              setQuantity(1);
                            }}
                            className={`border px-4 py-2 text-xs uppercase tracking-wider ${
                              !v.is_in_stock
                                ? 'border-neutral-200 text-neutral-300 line-through cursor-not-allowed'
                                : isSel
                                ? 'border-neutral-950 bg-neutral-950 text-white cursor-pointer'
                                : 'border-neutral-300 hover:border-neutral-950 cursor-pointer'
                            }`}
                          >
                            {v.size_name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {cartError && <p className="text-xs text-red-600">{cartError}</p>}

                {/* Quantity Selector + Add to Cart */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <div className="inline-flex h-11 items-center overflow-hidden rounded-md border border-neutral-300 bg-white">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      disabled={quantity <= 1}
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="flex h-full w-9 items-center justify-center text-neutral-700 transition hover:bg-neutral-100 disabled:opacity-30 cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-9 text-center text-sm font-medium tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      disabled={!isAvailable || quantity >= maxStock}
                      onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                      className="flex h-full w-9 items-center justify-center text-neutral-700 transition hover:bg-neutral-100 disabled:opacity-30 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={!isAvailable || adding || !activeVariant}
                    onClick={handleAddToBag}
                    onMouseMove={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
                      e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
                    }}
                    className="group relative h-11 flex-1 overflow-hidden rounded-md bg-gradient-to-r from-neutral-950 via-neutral-900 to-neutral-950 px-6 text-[11px] font-semibold uppercase tracking-[0.22em] text-white shadow-[0_6px_18px_rgba(0,0,0,0.16)] ring-1 ring-black/10 transition-all duration-300 hover:from-black hover:via-neutral-800 hover:to-black hover:shadow-[0_10px_24px_rgba(0,0,0,0.24)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none cursor-pointer"
                  >
                    {/* Mouse-following hover overlay */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                      style={{
                        background:
                          'radial-gradient(140px circle at var(--mx, 50%) var(--my, 50%), rgba(255,255,255,0.22), transparent 65%)',
                      }}
                    />
                    {/* Subtle diagonal shine sweep on hover */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/10 to-transparent transition-transform duration-700 group-hover:translate-x-full"
                    />
                    <span className="relative">
                      {adding
                        ? 'Adding...'
                        : isAvailable
                        ? 'Add to Cart'
                        : 'Out of Stock'}
                    </span>
                  </button>
                </div>

                {/* Free / Configurable Delivery Row */}
                {pdpSettings?.delivery_enabled && (
                  <div className="flex items-center gap-2.5 border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs">
                    <Truck className="h-4 w-4 shrink-0 text-[#B3881E]" />
                    <div>
                      <p className="font-semibold text-neutral-900">{pdpSettings.delivery_text}</p>
                      {pdpSettings.delivery_subtext && (
                        <p className="text-[11px] text-neutral-500">
                          {pdpSettings.delivery_subtext}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Product Description — Show More / Show Less */}
                <div className="border-t border-neutral-200 pt-5 space-y-2.5 text-xs">
                  <div className="space-y-1 text-neutral-700">
                    <p>
                      <strong className="text-neutral-900">Design Code:</strong>{' '}
                      {product.product_code}
                    </p>
                    {selectedColor && (
                      <p>
                        <strong className="text-neutral-900">Color:</strong> {selectedColor.name}
                      </p>
                    )}
                    {product.fabric && (
                      <p>
                        <strong className="text-neutral-900">Fabric:</strong> {product.fabric}
                      </p>
                    )}
                    {product.description && (
                      <div className="relative pt-1">
                        <div
                          className={
                            descExpanded ? '' : 'max-h-[15rem] overflow-hidden'
                          }
                        >
                          <FormattedDescription text={product.description} />
                        </div>
                        {!descExpanded && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-white via-white/80 to-transparent"
                          />
                        )}
                      </div>
                    )}
                  </div>

                  {descExpanded && (
                    <div className="space-y-2 border-t border-neutral-100 pt-3 text-xs text-neutral-600">
                      {product.care_instructions && (
                        <p>
                          <strong className="text-neutral-900">Care Instructions:</strong>{' '}
                          {product.care_instructions}
                        </p>
                      )}
                      {product.fit_notes && (
                        <p>
                          <strong className="text-neutral-900">Size &amp; Fit:</strong>{' '}
                          {product.fit_notes}
                        </p>
                      )}
                      {product.specifications &&
                        product.specifications.map((spec) => (
                          <p key={spec.label}>
                            <strong className="text-neutral-900">{spec.label}:</strong>{' '}
                            {spec.value}
                          </p>
                        ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setDescExpanded((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-neutral-900 underline underline-offset-4 hover:opacity-70 cursor-pointer"
                  >
                    {descExpanded ? (
                      <>
                        Show Less <ChevronUp className="h-3.5 w-3.5" />
                      </>
                    ) : (
                      <>
                        Show More <ChevronDown className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                </div>

                {/* Social Sharing */}
                <div className="border-t border-neutral-200 pt-5">
                  <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">
                    Share This Piece
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(
                        `${product.name} — ${shareUrl}`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="border border-neutral-300 px-3 py-1.5 text-xs hover:border-neutral-950"
                    >
                      WhatsApp
                    </a>
                    <a
                      href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
                        shareUrl
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="border border-neutral-300 px-3 py-1.5 text-xs hover:border-neutral-950"
                    >
                      Facebook
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyLink('Link copied — paste in Instagram Stories or Bio.')
                      }
                      className="border border-neutral-300 px-3 py-1.5 text-xs hover:border-neutral-950 cursor-pointer"
                    >
                      Instagram
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyLink('Product link copied!')}
                      className="inline-flex items-center gap-1.5 border border-neutral-300 px-3 py-1.5 text-xs hover:border-neutral-950 cursor-pointer"
                    >
                      {copyNotice ? <Check className="h-3.5 w-3.5 text-[#9A7418]" /> : <Copy className="h-3.5 w-3.5" />}
                      Copy Product Link
                    </button>
                  </div>
                  {copyNotice && (
                    <p className="mt-2 text-xs text-[#9A7418]">{copyNotice}</p>
                  )}
                </div>

                {/* Shop with Confidence */}
                {pdpSettings && pdpSettings.assurances.length > 0 && (
                  <div className="border-t border-neutral-200 pt-5">
                    <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-neutral-900">
                      Shop with Confidence
                    </h2>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {pdpSettings.assurances.map((item) => (
                        <div
                          key={item.id}
                          className="group flex flex-col items-center border border-neutral-200 bg-neutral-50/50 p-3 text-center"
                        >
                          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#181615] via-[#2B241A] to-[#B3881E] text-[#FDF8EC] shadow-[0_6px_16px_rgba(179,136,30,0.28)] ring-1 ring-[#D3AB34]/40 transition-transform duration-300 group-hover:scale-105">
                            <AssuranceIcon icon={item.icon} />
                          </span>
                          <p className="mt-2 text-[11px] font-semibold text-neutral-900">
                            {item.title}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Collapsible Reviews Accordion Bar */}
            <ProductReviewsSection
              productSlug={product.slug}
              productName={product.name}
              summary={reviewSummary}
              reviews={reviews}
              sort={reviewSort}
              onSortChange={setReviewSort}
              isOpen={reviewsOpen}
              onToggleOpen={() => setReviewsOpen((v) => !v)}
              onHelpfulUpdated={(id, nextCount) =>
                setReviews((prev) =>
                  prev.map((r) => (r.id === id ? { ...r, helpful_count: nextCount } : r))
                )
              }
            />

            {/* You May Also Like — Daily Rotating In-Stock RTL Carousel */}
            <RecommendedProductsCarousel
              products={recommended}
              wishlistIds={wishlistIds}
              onToggleWishlist={toggleWishlist}
              onQuickView={(p) => setQuickViewProduct(p)}
              onAddedToBag={() => {
                refreshCart();
                setCartOpen(true);
              }}
            />
          </>
        )}
      </main>

      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onAddedToBag={() => {
          refreshCart();
          setCartOpen(true);
        }}
      />

      {/* Mobile Tap-to-Zoom Lightbox */}
      {mobileZoomOpen && mainImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4">
          <button
            type="button"
            onClick={() => setMobileZoomOpen(false)}
            aria-label="Close zoom"
            className="absolute right-4 top-4 rounded-full bg-white p-2 text-neutral-900 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="max-h-[90vh] w-full overflow-auto">
            <img
              src={mainImage.image_url}
              alt={mainImage.alt_text || product?.name || 'Zoomed image'}
              className="mx-auto w-full max-w-lg object-contain"
            />
          </div>
        </div>
      )}

      <CartDrawer
        open={cartOpen}
        cart={cart}
        onClose={() => setCartOpen(false)}
        onRefresh={refreshCart}
      />

      <FooterSection footer={footer} />
    </div>
  );
}
