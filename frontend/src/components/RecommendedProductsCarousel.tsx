import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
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
  const [offset, setOffset] = useState(0);
  const [paused, setPaused] = useState(false);

  // Smooth automatic right-to-left sliding across daily-rotating recommendations
  useEffect(() => {
    if (paused || products.length <= 2) return;
    const timer = window.setInterval(() => {
      setOffset((prev) => (prev + 1) % products.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [paused, products.length]);

  if (products.length === 0) return null;

  // Duplicate list once for seamless continuous wrapping
  const trackItems = [...products, ...products];

  return (
    <section
      aria-label="You May Also Like"
      className="mt-14 border-t border-neutral-200 pt-10"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="font-editorial text-2xl sm:text-3xl text-neutral-950">
            You May Also Like
          </h2>
          <p className="mt-1 text-xs text-neutral-500">
            Curated in-stock pieces across our collections
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous recommended products"
            onClick={() =>
              setOffset((prev) => (prev - 1 + products.length) % products.length)
            }
            className="flex h-9 w-9 items-center justify-center border border-neutral-300 bg-white text-neutral-800 hover:border-neutral-950 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Next recommended products"
            onClick={() => setOffset((prev) => (prev + 1) % products.length)}
            className="flex h-9 w-9 items-center justify-center border border-neutral-300 bg-white text-neutral-800 hover:border-neutral-950 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="overflow-hidden">
        <div
          className="flex transition-transform duration-[1400ms] ease-in-out will-change-transform"
          style={{
            transform: `translate3d(-${offset * 25}%, 0, 0)`,
          }}
        >
          {trackItems.map((product, idx) => (
            <div
              key={`${product.id}-${idx}`}
              className="w-1/2 shrink-0 px-1.5 sm:w-1/3 lg:w-1/4 sm:px-2"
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
      </div>
    </section>
  );
}
