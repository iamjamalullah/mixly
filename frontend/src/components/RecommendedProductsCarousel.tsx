import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { Product } from '../types/hero';
import { ProductCard } from './ProductCard';

interface RecommendedProductsCarouselProps {
  products: Product[];
  wishlistIds: number[];
  onToggleWishlist: (id: number) => void;
  onQuickView: (p: Product) => void;
  onAddedToBag: () => void;
}

export function RecommendedProductsCarousel({
  products,
  wishlistIds,
  onToggleWishlist,
  onQuickView,
  onAddedToBag,
}: RecommendedProductsCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const isInteractingRef = useRef(false);

  // Continuous smooth right-to-left auto-scroll on both desktop and mobile
  useEffect(() => {
    const container = scrollerRef.current;
    if (!container || products.length <= 1) return;

    let rafId = 0;
    let lastTime = performance.now();
    const speedPxPerSec = 52;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!isInteractingRef.current && !document.hidden) {
        container.scrollLeft += speedPxPerSec * dt;
        const halfWidth = container.scrollWidth / 2;
        if (halfWidth > 0 && container.scrollLeft >= halfWidth) {
          container.scrollLeft -= halfWidth;
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [products.length]);

  if (products.length === 0) return null;

  const trackItems = products.length > 1 ? [...products, ...products] : products;

  const scrollByCards = (dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  return (
    <section
      aria-label="You May Also Like"
      className="mt-14 border-t border-neutral-200 pt-10"
    >
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="font-editorial text-2xl sm:text-3xl text-neutral-950">
            You May Also Like
          </h2>
          <p className="mt-1 text-xs text-neutral-500">
            Curated in-stock pieces across our store
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous recommended products"
            onClick={() => scrollByCards(-1)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-300 bg-white text-neutral-800 hover:border-[#B3881E] hover:text-[#8E6A12] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Next recommended products"
            onClick={() => scrollByCards(1)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-300 bg-white text-neutral-800 hover:border-[#B3881E] hover:text-[#8E6A12] cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        onMouseEnter={() => {
          isInteractingRef.current = true;
        }}
        onMouseLeave={() => {
          isInteractingRef.current = false;
        }}
        onTouchStart={() => {
          isInteractingRef.current = true;
        }}
        onTouchEnd={() => {
          window.setTimeout(() => {
            isInteractingRef.current = false;
          }, 1200);
        }}
        className="flex gap-3.5 sm:gap-5 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {trackItems.map((product, idx) => (
          <div
            key={`${product.id}-${idx}`}
            className="w-[46vw] min-w-[168px] max-w-[270px] shrink-0 sm:w-[240px] lg:w-[265px]"
          >
            <ProductCard
              product={product}
              isWishlisted={wishlistIds.includes(product.id)}
              onToggleWishlist={onToggleWishlist}
              onQuickView={onQuickView}
              onAddedToBag={onAddedToBag}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
