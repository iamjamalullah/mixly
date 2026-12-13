import { ArrowRight, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { HomepageSectionConfig, Product } from '../types/hero';
import { ProductCard } from './ProductCard';

interface HomepageProductSectionProps {
  section: HomepageSectionConfig;
  allProducts: Product[];
  firstCategorySlug: string;
  onQuickView: (product: Product) => void;
  onAddedToBag: () => void;
}

function filterProductsForSection(
  section: HomepageSectionConfig,
  allProducts: Product[]
): Product[] {
  switch (section.source) {
    case 'new_arrivals': {
      const flagged = allProducts.filter((p) => p.is_new_arrival);
      // Always include newest products so newly added items appear automatically
      const rest = allProducts.filter((p) => !p.is_new_arrival);
      return [...flagged, ...rest].slice(0, Math.max(4, section.items_per_page || 16));
    }
    case 'featured_only': {
      const flagged = allProducts.filter((p) => p.is_featured);
      return flagged.length > 0 ? flagged : allProducts;
    }
    case 'bestsellers': {
      const flagged = allProducts.filter((p) => p.is_bestseller);
      return flagged.length > 0 ? flagged : allProducts;
    }
    case 'on_sale': {
      return allProducts.filter(
        (p) => p.compare_at_price !== null && p.compare_at_price > p.price
      );
    }
    case 'category': {
      const target = (section.category_slug || '').trim().toLowerCase();
      if (!target) return allProducts;
      return allProducts.filter(
        (p) =>
          p.primary_category?.slug?.toLowerCase() === target ||
          p.subcategory?.slug?.toLowerCase() === target ||
          p.category.toLowerCase() === target
      );
    }
    case 'all_products':
    default:
      return allProducts;
  }
}

export function HomepageProductSection({
  section,
  allProducts,
  firstCategorySlug,
  onQuickView,
  onAddedToBag,
}: HomepageProductSectionProps) {
  const sectionProducts = useMemo(
    () => filterProductsForSection(section, allProducts),
    [section, allProducts]
  );

  const batchSize = Math.max(2, section.items_per_page || 8);
  const [visibleCount, setVisibleCount] = useState(batchSize);
  const [loadingMore, setLoadingMore] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Reset visibleCount if batchSize or section changes
  useEffect(() => {
    setVisibleCount(batchSize);
  }, [batchSize, section.id, section.source]);

  // Infinite scroll observer for progressive loading
  useEffect(() => {
    if (section.layout !== 'infinite_grid') return;
    if (visibleCount >= sectionProducts.length) return;

    const el = sentinelRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting && !loadingMore) {
          setLoadingMore(true);
          window.setTimeout(() => {
            setVisibleCount((prev) => Math.min(sectionProducts.length, prev + batchSize));
            setLoadingMore(false);
          }, 350);
        }
      },
      { rootMargin: '120px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [section.layout, visibleCount, sectionProducts.length, batchSize, loadingMore]);

  // Right-to-Left continuous auto-scroll for marquee_rtl (Desktop & Mobile)
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const isInteractingRef = useRef(false);

  useEffect(() => {
    if (section.layout !== 'marquee_rtl') return;
    const container = scrollerRef.current;
    if (!container || sectionProducts.length === 0) return;

    let rafId = 0;
    let lastTime = performance.now();
    // Speed in px/sec derived from scroll_speed_seconds (default 32s -> ~55px/s)
    const speedPxPerSec = Math.max(28, Math.round(1800 / Math.max(8, section.scroll_speed_seconds || 32)));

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
  }, [section.layout, section.scroll_speed_seconds, sectionProducts.length]);

  if (sectionProducts.length === 0) return null;

  const viewAllHref =
    section.source === 'category' && section.category_slug
      ? `/category/${section.category_slug}`
      : `/category/${firstCategorySlug}`;

  const scrollByCards = (dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  if (section.layout === 'marquee_rtl') {
    const marqueeItems =
      sectionProducts.length > 1 ? [...sectionProducts, ...sectionProducts] : sectionProducts;

    return (
      <section
        aria-label={section.title}
        className="mx-auto max-w-7xl border-t border-neutral-200 px-4 py-10 sm:px-8 sm:py-14"
      >
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            {section.subtitle && (
              <p className="text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.26em] text-teal-700">
                {section.subtitle}
              </p>
            )}
            <h2 className="mt-1.5 font-editorial text-xl sm:text-4xl font-normal tracking-wide text-neutral-950">
              {section.title}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollByCards(-1)}
              aria-label={`Previous ${section.title}`}
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-700 hover:border-teal-700 hover:text-teal-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCards(1)}
              aria-label={`Next ${section.title}`}
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-700 hover:border-teal-700 hover:text-teal-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <Link
              to={viewAllHref}
              className="ml-1 inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-neutral-800 hover:text-black"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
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
          {marqueeItems.map((product, idx) => (
            <div
              key={`${section.id}-${product.id}-${idx}`}
              className="w-[46vw] min-w-[168px] max-w-[270px] shrink-0 sm:w-[240px] lg:w-[265px]"
            >
              <ProductCard
                product={product}
                onQuickView={onQuickView}
                onAddedToBag={onAddedToBag}
              />
            </div>
          ))}
        </div>
      </section>
    );
  }

  const displayedProducts =
    section.layout === 'infinite_grid'
      ? sectionProducts.slice(0, visibleCount)
      : sectionProducts.slice(0, batchSize);

  const hasMore =
    section.layout === 'infinite_grid' && visibleCount < sectionProducts.length;

  return (
    <section
      aria-label={section.title}
      className="mx-auto max-w-7xl border-t border-neutral-200 px-4 py-12 sm:px-8 sm:py-16"
    >
      <div className="mb-8 flex items-end justify-between">
        <div>
          {section.subtitle && (
            <p className="text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.26em] text-neutral-500">
              {section.subtitle}
            </p>
          )}
          <h2 className="mt-2 font-editorial text-xl sm:text-4xl font-normal tracking-wide text-neutral-950">
            {section.title}
          </h2>
        </div>
        <Link
          to={viewAllHref}
          className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-neutral-800 hover:text-black"
        >
          View All <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-x-1.5 gap-y-4 sm:gap-x-6 sm:gap-y-8 lg:grid-cols-4 [&>*:nth-child(odd)]:border-r [&>*:nth-child(odd)]:border-neutral-200 [&>*:nth-child(odd)]:pr-1.5 sm:[&>*:nth-child(odd)]:border-r-0 sm:[&>*:nth-child(odd)]:pr-0">
        {displayedProducts.map((product) => (
          <ProductCard
            key={`${section.id}-${product.id}`}
            product={product}
            onQuickView={onQuickView}
            onAddedToBag={onAddedToBag}
          />
        ))}
      </div>

      {hasMore && (
        <div
          ref={sentinelRef}
          className="mt-8 flex flex-col items-center justify-center py-4 text-xs text-neutral-500"
        >
          {loadingMore ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-4 py-2 font-medium text-neutral-700">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-700" />
              Loading more products...
            </span>
          ) : (
            <span className="text-[11px] uppercase tracking-[0.18em] text-neutral-400">
              Scroll for more ({displayedProducts.length} / {sectionProducts.length})
            </span>
          )}
        </div>
      )}
    </section>
  );
}
