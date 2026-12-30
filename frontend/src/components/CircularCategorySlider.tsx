import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CategoryRef, Product } from '../types/hero';
import { toSizedMediaUrl } from '../utils/imageUrl';

const FIVE_MINUTES_MS = 5 * 60 * 1000;

interface CircularCategorySliderProps {
  categories: CategoryRef[];
  products?: Product[];
  fallbackImages?: string[];
}

export function CircularCategorySlider({
  categories,
  products = [],
  fallbackImages = [],
}: CircularCategorySliderProps) {
  const navigate = useNavigate();
  const [fiveMinSlot, setFiveMinSlot] = useState(() =>
    Math.floor(Date.now() / FIVE_MINUTES_MS)
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      const nextSlot = Math.floor(Date.now() / FIVE_MINUTES_MS);
      setFiveMinSlot((prev) => (prev === nextSlot ? prev : nextSlot));
    }, 15_000);
    return () => window.clearInterval(timer);
  }, []);

  // Collect primary (first) image of each product grouped by category
  const categoryProductImages = useMemo(() => {
    const map = new Map<number, string[]>();
    for (const parent of categories) {
      const allCats = [parent, ...(parent.subcategories || [])];
      for (const cat of allCats) {
        const catNameLower = cat.name.trim().toLowerCase();
        const imgs: string[] = [];
        for (const p of products) {
          const matches =
            p.primary_category?.id === cat.id ||
            p.primary_category?.slug === cat.slug ||
            p.subcategory?.id === cat.id ||
            p.subcategory?.slug === cat.slug ||
            (p.category || '').trim().toLowerCase() === catNameLower;
          if (!matches) continue;
          const firstImg =
            p.images?.[0]?.image_url ||
            p.colors?.find((c) => c.images?.length > 0)?.images?.[0]?.image_url ||
            '';
          if (firstImg && !imgs.includes(firstImg)) {
            imgs.push(firstImg);
          }
        }
        map.set(cat.id, imgs);
      }
    }
    return map;
  }, [categories, products]);

  // Flatten active parent categories and subcategories
  const items: CategoryRef[] = [];
  for (const parent of categories) {
    items.push(parent);
    if (parent.subcategories && parent.subcategories.length > 0) {
      items.push(...parent.subcategories);
    }
  }

  // Ensure at least 5 items for balanced 3D side perspective if fewer than 5 exist
  const displayItems =
    items.length > 0 && items.length < 5
      ? Array.from({ length: Math.ceil(5 / items.length) }).flatMap(() => items)
      : items;

  const count = displayItems.length;
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  const dragStartXRef = useRef<number | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (count > 0 && activeIndex >= count) {
      setActiveIndex(0);
    }
  }, [count, activeIndex]);

  const step = useCallback(
    (delta: number) => {
      if (count <= 1) return;
      setActiveIndex((prev) => (prev + delta + count) % count);
    },
    [count]
  );

  const isMobile = viewportWidth < 640;
  const isTablet = viewportWidth >= 640 && viewportWidth < 1024;

  // Autoplay pauses while hovering (desktop) or holding (mobile) on a category card
  useEffect(() => {
    if (count <= 1 || isPaused) return;
    const intervalMs = isMobile ? 2200 : 1800;
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        step(1);
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [count, isMobile, isPaused, step]);

  if (count === 0) return null;

  const maxHalfVisible = 2; // 5 visible cards
  const spacing = isMobile ? 92 : isTablet ? 150 : 195;

  const getCircularOffset = (idx: number) => {
    let diff = idx - activeIndex;
    const half = count / 2;
    if (diff > half) diff -= count;
    if (diff < -half) diff += count;
    return diff;
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    dragStartXRef.current = e.clientX;
    draggingRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragStartXRef.current === null) return;
    if (Math.abs(e.clientX - dragStartXRef.current) > 10) {
      draggingRef.current = true;
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (dragStartXRef.current === null) return;
    const deltaX = dragStartXRef.current - e.clientX;
    dragStartXRef.current = null;
    if (Math.abs(deltaX) >= 36) {
      step(deltaX > 0 ? 1 : -1);
    }
    window.setTimeout(() => {
      draggingRef.current = false;
    }, 60);
  };

  const handleCardClick = (idx: number, offset: number, cat: CategoryRef) => {
    if (draggingRef.current) return;
    if (offset !== 0) {
      setActiveIndex(idx);
      return;
    }
    navigate(`/category/${cat.slug}`);
  };

  const formattedCurrent = String(activeIndex + 1).padStart(2, '0');

  return (
    <section
      aria-label="Shop by Categories"
      className="w-full overflow-hidden bg-white py-10 sm:py-14 border-b border-neutral-100"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-8 text-center mb-5 sm:mb-7">
        <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-neutral-500">
          Browse Our Catalog
        </p>
        <h2 className="mt-2 font-editorial text-2xl sm:text-4xl font-normal tracking-wide text-neutral-950">
          Shop by Categories
        </h2>
      </div>

      {/* 3D Perspective Coverflow Stage */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          dragStartXRef.current = null;
        }}
        style={{ perspective: '1400px' }}
        className="relative mx-auto flex h-[270px] sm:h-[380px] md:h-[420px] w-full max-w-7xl items-center justify-center select-none touch-pan-y"
      >
        {displayItems.map((cat, idx) => {
          const offset = getCircularOffset(idx);
          const absOff = Math.abs(offset);
          const isVisible = absOff <= maxHalfVisible;
          const isCenter = offset === 0;

          const scale =
            absOff === 0 ? 1 : absOff === 1 ? 0.84 : absOff === 2 ? 0.7 : 0.58;
          const rotateY = offset === 0 ? 0 : offset > 0 ? -10 : 10;
          const opacity = !isVisible
            ? 0
            : absOff === 0
            ? 1
            : absOff === 1
            ? 0.92
            : 0.74;
          const translateX = offset * spacing;
          const translateZ = -absOff * 70;
          const zIndex = 40 - absOff * 10;

          const catImgs = categoryProductImages.get(cat.id) || [];
          const rotatedCatImg =
            catImgs.length > 0 ? catImgs[fiveMinSlot % catImgs.length] : '';
          const imgSrc =
            rotatedCatImg ||
            cat.image_url ||
            fallbackImages[idx % Math.max(1, fallbackImages.length)] ||
            '';

          return (
            <article
              key={`${cat.id}-${idx}`}
              onClick={() => handleCardClick(idx, offset, cat)}
              onMouseEnter={() => setIsPaused(true)}
              onMouseLeave={() => setIsPaused(false)}
              onTouchStart={() => setIsPaused(true)}
              onTouchEnd={() => setIsPaused(false)}
              onTouchCancel={() => setIsPaused(false)}
              aria-hidden={!isVisible}
              style={{
                transform: `translate3d(${translateX}px, 0, ${translateZ}px) scale(${scale}) rotateY(${rotateY}deg)`,
                opacity,
                zIndex,
                transition: 'transform 450ms cubic-bezier(0.22, 1, 0.36, 1), opacity 450ms ease',
                pointerEvents: isVisible ? 'auto' : 'none',
              }}
              className={`absolute w-[156px] sm:w-[230px] md:w-[265px] overflow-hidden rounded-2xl border bg-white pt-3 sm:pt-5 cursor-pointer ${
                isCenter
                  ? 'border-[#D3AB34]/60 shadow-[0_20px_50px_rgba(0,0,0,0.14)]'
                  : 'border-neutral-200/80 shadow-[0_12px_30px_rgba(0,0,0,0.08)]'
              }`}
            >
              <div className="mx-auto aspect-square w-[112px] sm:w-[168px] md:w-[192px] overflow-hidden rounded-full border-2 border-[#C99E2C] bg-neutral-50 p-0.5 shadow-xs">
                {imgSrc ? (
                  <img
                    src={toSizedMediaUrl(imgSrc, 400)}
                    alt={cat.name}
                    width={192}
                    height={192}
                    loading={absOff <= 1 ? 'eager' : 'lazy'}
                    decoding="async"
                    draggable={false}
                    className="h-full w-full rounded-full object-cover object-top transition-transform duration-500 hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center rounded-full bg-[#FDF8EC] text-base font-semibold text-[#8E6A12]">
                    {cat.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>

              <div className="bg-white px-3 py-2.5 sm:px-4 sm:py-3.5 text-center">
                <p className="text-[8px] sm:text-[9px] font-medium uppercase tracking-[0.18em] text-neutral-400">
                  SHOP CATEGORY
                </p>
                <h3 className="mt-0.5 truncate text-xs sm:text-base font-semibold text-neutral-950">
                  {cat.name}
                </h3>

                <div className="mt-2 flex items-center justify-between border-t border-neutral-100 pt-1.5 sm:pt-2 text-[9px] sm:text-[10px] font-medium uppercase tracking-[0.14em] text-neutral-700">
                  <span>EXPLORE</span>
                  <ArrowUpRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                </div>
              </div>
            </article>
          );
        })}

        {/* Left / Right Navigation Arrows */}
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Previous category"
              className="absolute left-2 sm:left-6 z-50 flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-neutral-200 bg-white/90 text-neutral-800 shadow-md backdrop-blur-xs transition hover:bg-neutral-950 hover:text-white cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Next category"
              className="absolute right-2 sm:right-6 z-50 flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-neutral-200 bg-white/90 text-neutral-800 shadow-md backdrop-blur-xs transition hover:bg-neutral-950 hover:text-white cursor-pointer"
            >
              <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          </>
        )}
      </div>

      {/* Bottom Indicator Bar */}
      {count > 1 && (
        <div className="mt-3 flex items-center justify-center gap-4 text-[11px] font-medium tracking-[0.2em] text-neutral-500 tabular-nums">
          <div className="flex items-center gap-1.5">
            {displayItems.map((cat, idx) => (
              <button
                key={`${cat.id}-dot-${idx}`}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Select ${cat.name}`}
                className={`h-0.5 transition-all cursor-pointer ${
                  idx === activeIndex ? 'w-6 bg-neutral-950' : 'w-3 bg-neutral-300 hover:bg-neutral-500'
                }`}
              />
            ))}
          </div>
          <span>
            {formattedCurrent} &nbsp;/&nbsp; {count}
          </span>
        </div>
      )}
    </section>
  );
}
