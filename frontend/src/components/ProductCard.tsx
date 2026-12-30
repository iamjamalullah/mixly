import { Check, Eye, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { addToCart } from '../services/api';
import { trackAddToCart, trackSelectItem } from '../services/analytics';
import type { Product } from '../types/hero';
import { buildMediaSrcSet, toSizedMediaUrl } from '../utils/imageUrl';

interface ProductCardProps {
  product: Product;
  priority?: boolean;
  isWishlisted?: boolean;
  onToggleWishlist?: (productId: number) => void;
  onQuickView: (product: Product) => void;
  onAddedToBag?: () => void;
}

export function ProductCard({
  product,
  priority = false,
  onQuickView,
  onAddedToBag,
}: ProductCardProps) {
  const activeColors = product.colors.filter((c) => c.is_active);
  const initialColor =
    activeColors.find((c) => c.images.length > 0) || activeColors[0] || null;

  const [selectedColorId, setSelectedColorId] = useState<number | null>(
    initialColor ? initialColor.id : null
  );

  const selectedColor = activeColors.find((c) => c.id === selectedColorId) || initialColor;
  const images =
    selectedColor && selectedColor.images.length > 0
      ? selectedColor.images
      : product.images;

  const hasMultiple = images.length > 1;

  const [activeIdx, setActiveIdx] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [addingQuick, setAddingQuick] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const intervalRef = useRef<number | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  // Reset image index when color changes
  useEffect(() => {
    setActiveIdx(0);
  }, [selectedColorId]);

  // SAYA-style right-to-left horizontal gallery cycling on desktop hover (selected color only)
  useEffect(() => {
    if (!isHovered || !hasMultiple) {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    const firstTimeout = window.setTimeout(() => {
      setActiveIdx((prev) => (prev + 1) % images.length);
    }, 600);

    intervalRef.current = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % images.length);
    }, 3200);

    return () => {
      window.clearTimeout(firstTimeout);
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isHovered, hasMultiple, images.length]);

  const handleMouseEnter = () => {
    if (hasMultiple) setIsHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    setActiveIdx(0);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!hasMultiple || e.touches.length !== 1) return;
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!hasMultiple || touchStartXRef.current === null || e.changedTouches.length !== 1) return;
    const diffX = touchStartXRef.current - e.changedTouches[0].clientX;
    touchStartXRef.current = null;
    if (Math.abs(diffX) >= 30) {
      if (diffX > 0) {
        setActiveIdx((prev) => (prev + 1) % images.length);
      } else {
        setActiveIdx((prev) => (prev - 1 + images.length) % images.length);
      }
    }
  };

  // Compute color-aware display price
  const colorVariants = product.variants.filter(
    (v) => v.is_active && (!selectedColor || v.color_id === selectedColor.id)
  );
  let displayPrice = product.price;
  let displayCompareAt = product.compare_at_price;
  if (colorVariants.length > 0) {
    const cheapest = [...colorVariants].sort((a, b) => a.effective_price - b.effective_price)[0];
    displayPrice = cheapest.effective_price;
    displayCompareAt =
      cheapest.sale_price !== null && cheapest.regular_price > cheapest.sale_price
        ? cheapest.regular_price
        : null;
  }

  const discountPercent =
    displayCompareAt && displayCompareAt > displayPrice
      ? Math.round(((displayCompareAt - displayPrice) / displayCompareAt) * 100)
      : null;

  const promotionalBadges = product.badges.filter((b) => b !== 'SALE' && b !== 'OUT OF STOCK');

  const quickAddVariant =
    colorVariants.find((v) => v.is_in_stock) ||
    product.variants.find((v) => v.is_active && v.is_in_stock) ||
    null;

  const handleDirectAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!quickAddVariant || addingQuick) return;
    setAddingQuick(true);
    try {
      await addToCart(quickAddVariant.id, 1);
      trackAddToCart({
        id: product.id,
        name: product.name,
        category: product.primary_category?.name || product.category || '',
        price: displayPrice,
        quantity: 1,
      });
      setJustAdded(true);
      onAddedToBag?.();
      window.setTimeout(() => setJustAdded(false), 1200);
    } catch {
      // Fallback to Quick View if variant unavailable
      onQuickView(product);
    } finally {
      setAddingQuick(false);
    }
  };

  return (
    <article
      className="group flex flex-col"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Product Image Container (compact square edge-to-edge fit with curved corners) */}
      <div
        className="relative aspect-square w-full overflow-hidden rounded-xl rounded-bl-2xl bg-neutral-50"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <Link
          to={`/products/${product.slug}`}
          aria-label={product.name}
          onClick={() =>
            trackSelectItem({
              id: product.id,
              name: product.name,
              category: product.primary_category?.name || product.category || '',
              price: displayPrice,
            })
          }
          className="block h-full w-full"
        >
          <div
            className="flex h-full w-full transition-transform duration-[1800ms] ease-in-out will-change-transform"
            style={{
              transform: `translate3d(-${activeIdx * 100}%, 0, 0)`,
            }}
          >
            {images.map((img, idx) => (
              <img
                key={img.id}
                src={toSizedMediaUrl(img.image_url, 400)}
                srcSet={buildMediaSrcSet(img.image_url, [200, 400, 640])}
                sizes="(max-width: 640px) 50vw, 25vw"
                width={400}
                height={500}
                alt={
                  img.alt_text && images.filter((x) => x.alt_text === img.alt_text).length === 1
                    ? img.alt_text
                    : `${product.name} — view ${idx + 1}`
                }
                loading={priority && idx === 0 ? 'eager' : 'lazy'}
                fetchPriority={priority && idx === 0 ? 'high' : 'auto'}
                decoding="async"
                className="h-full w-full shrink-0 object-cover select-none"
                draggable={false}
              />
            ))}
          </div>
        </Link>

        {/* Top-Left Promotional & Sale Badges */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-col gap-1">
          {discountPercent && (
            <span className="bg-red-700 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
              SALE · {discountPercent}% OFF
            </span>
          )}
          {promotionalBadges.slice(0, 1).map((badge) => (
            <span
              key={badge}
              className="bg-neutral-900 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white"
            >
              {badge}
            </span>
          ))}
          {!product.is_in_stock && (
            <span className="bg-white/95 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-900">
              Out of Stock
            </span>
          )}
        </div>

        {/* Bottom-Center Subtle Image Dots */}
        {hasMultiple && (
          <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center gap-1">
            {images.map((img, idx) => (
              <span
                key={img.id}
                className={`h-1 rounded-full transition-all duration-500 ${
                  idx === activeIdx ? 'w-2.5 bg-white/55' : 'w-1 bg-white/25'
                }`}
              />
            ))}
          </div>
        )}

        {/* Bottom-Right Direct Add (+) above Quick View */}
        <div className="absolute bottom-2 right-2 sm:bottom-2.5 sm:right-2.5 flex flex-col items-end gap-1 sm:gap-1.5">
          <button
            type="button"
            disabled={!quickAddVariant || addingQuick}
            onClick={handleDirectAddToCart}
            aria-label={`Add ${product.name} to bag`}
            title={quickAddVariant ? `Add ${quickAddVariant.size_name} to bag` : 'Out of Stock'}
            className="flex h-6 w-6 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-white/90 text-neutral-900 shadow-xs backdrop-blur-xs transition hover:bg-white disabled:opacity-40 cursor-pointer"
          >
            {justAdded ? (
              <Check className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5 text-[#9A7418]" />
            ) : (
              <Plus className="h-3 w-3 sm:h-4 sm:w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onQuickView(product)}
            aria-label={`Quick view ${product.name}`}
            title="Quick View"
            className="flex h-6 w-6 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-white/90 text-neutral-900 shadow-xs backdrop-blur-xs transition hover:bg-white cursor-pointer"
          >
            <Eye className="h-3 w-3 sm:h-4 sm:w-4" />
          </button>
        </div>
      </div>

      {/* Product Metadata */}
      <div className="mt-2.5 flex flex-1 flex-col gap-1">
        <Link
          to={`/products/${product.slug}`}
          className="order-2 text-[11px] sm:text-sm font-medium uppercase tracking-[0.06em] text-neutral-900 hover:underline underline-offset-4 line-clamp-1 lg:order-1"
        >
          {product.name}
        </Link>

        {product.subtitle && (
          <p className="order-3 text-[9px] sm:text-[10px] uppercase tracking-[0.14em] text-neutral-500 line-clamp-1 lg:order-2">
            {product.subtitle}
          </p>
        )}

        <div className="order-4 flex items-center gap-2 pt-0.5 text-[11px] sm:text-sm lg:order-3">
          <span className="font-semibold text-neutral-900 tabular-nums">
            PKR {displayPrice.toLocaleString()}
          </span>
          {displayCompareAt && displayCompareAt > displayPrice && (
            <span className="text-[10px] sm:text-xs text-neutral-400 line-through tabular-nums">
              PKR {displayCompareAt.toLocaleString()}
            </span>
          )}
        </div>

        {/* Interactive Circular Photo Color Swatches (first under the product image on mobile) */}
        {activeColors.length > 0 && (
          <div className="order-1 flex flex-wrap items-center gap-2 pt-1.5 lg:order-4">
            {activeColors.map((c) => {
              const isSelected = selectedColor?.id === c.id;
              const thumbUrl = c.images[0]?.image_url;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedColorId(c.id)}
                  title={c.name}
                  aria-label={`Select color ${c.name}`}
                  aria-pressed={isSelected}
                  className={`relative h-7 w-7 overflow-hidden rounded-full border transition cursor-pointer ${
                    isSelected
                      ? 'border-neutral-950'
                      : 'border-neutral-300 hover:border-neutral-700'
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
        )}
      </div>
    </article>
  );
}
