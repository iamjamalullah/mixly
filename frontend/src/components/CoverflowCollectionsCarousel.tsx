import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Collection, CoverflowSettings } from '../types/hero';

interface CoverflowCollectionsCarouselProps {
  collections: Collection[];
  settings: CoverflowSettings;
}

export function CoverflowCollectionsCarousel({
  collections,
  settings,
}: CoverflowCollectionsCarouselProps) {
  const navigate = useNavigate();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  const dragStartXRef = useRef<number | null>(null);
  const draggingRef = useRef(false);

  const count = collections.length;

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

  // Autoplay with configurable direction & speed (pauses on hover or hidden tab)
  useEffect(() => {
    if (!settings.autoplay_enabled || count <= 1 || isPaused) return;
    const dirDelta = settings.direction === 'ltr' ? -1 : 1;
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        step(dirDelta);
      }
    }, Math.max(1000, settings.autoplay_speed_ms));
    return () => window.clearInterval(timer);
  }, [
    settings.autoplay_enabled,
    settings.autoplay_speed_ms,
    settings.direction,
    count,
    isPaused,
    step,
  ]);

  if (!settings.is_enabled || count === 0) return null;

  const isMobile = viewportWidth < 640;
  const isTablet = viewportWidth >= 640 && viewportWidth < 1024;
  const maxHalfVisible = Math.floor((settings.visible_cards || 5) / 2);
  const spacing = isMobile
    ? Math.min(92, settings.card_spacing * 0.42)
    : isTablet
    ? Math.min(150, settings.card_spacing * 0.68)
    : Math.min(settings.card_spacing, 195);

  // Compute shortest circular offset in [-floor(count/2), +floor(count/2)]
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

  const handleCardClick = (idx: number, offset: number, col: Collection) => {
    if (draggingRef.current) return;
    if (offset !== 0) {
      setActiveIndex(idx);
      return;
    }
    const targetUrl = col.destination_url?.trim() || `/collections/${col.slug}`;
    if (targetUrl.startsWith('http://') || targetUrl.startsWith('https://')) {
      window.location.href = targetUrl;
    } else {
      navigate(targetUrl);
    }
  };

  const formattedCurrent = String(activeIndex + 1).padStart(2, '0');

  return (
    <section
      aria-label={settings.section_title}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="w-full overflow-hidden bg-white py-12 sm:py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-8 text-center mb-6 sm:mb-8">
        <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight text-neutral-950">
          {settings.section_title}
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
        {collections.map((col, idx) => {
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
            : absOff === 2
            ? 0.74
            : 0.5;
          const translateX = offset * spacing;
          const translateZ = -absOff * 70;
          const zIndex = 40 - absOff * 10;

          const imageSrc = col.desktop_banner || col.mobile_banner;
          const displayCount =
            col.product_count_override !== null && col.product_count_override !== undefined
              ? col.product_count_override
              : col.product_count ?? 0;

          return (
            <article
              key={col.id}
              onClick={() => handleCardClick(idx, offset, col)}
              aria-hidden={!isVisible}
              style={{
                transform: `translate3d(${translateX}px, 0, ${translateZ}px) scale(${scale}) rotateY(${rotateY}deg)`,
                opacity,
                zIndex,
                transition: `transform ${settings.animation_speed_ms}ms cubic-bezier(0.22, 1, 0.36, 1), opacity ${settings.animation_speed_ms}ms ease`,
                pointerEvents: isVisible ? 'auto' : 'none',
              }}
              className={`absolute w-[156px] sm:w-[230px] md:w-[265px] overflow-hidden rounded-2xl border bg-white pt-3 sm:pt-5 cursor-pointer ${
                isCenter
                  ? 'border-neutral-200 shadow-[0_20px_50px_rgba(0,0,0,0.14)]'
                  : 'border-neutral-200/80 shadow-[0_12px_30px_rgba(0,0,0,0.08)]'
              }`}
            >
              <div className="mx-auto aspect-square w-[112px] sm:w-[168px] md:w-[192px] overflow-hidden rounded-full border-2 border-neutral-200 bg-neutral-100 p-0.5 shadow-xs">
                {imageSrc ? (
                  <img
                    src={imageSrc}
                    alt={col.name}
                    loading={absOff <= 1 ? 'eager' : 'lazy'}
                    draggable={false}
                    className="h-full w-full rounded-full object-cover object-top transition-transform duration-700 hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center rounded-full text-[10px] uppercase tracking-widest text-neutral-400">
                    {col.name}
                  </div>
                )}
              </div>

              <div className="bg-white px-3 py-2.5 sm:px-4 sm:py-3.5 text-center">
                <p className="text-[8px] sm:text-[9px] font-medium uppercase tracking-[0.18em] text-neutral-400">
                  EXPLORE COLLECTION
                </p>
                <h3 className="mt-0.5 truncate text-xs sm:text-base font-semibold text-neutral-950">
                  {col.name}
                </h3>
                <p className="mt-0.5 text-[10px] sm:text-xs text-neutral-500">
                  {displayCount} {displayCount === 1 ? 'product' : 'products'}
                </p>

                <div className="mt-2 flex items-center justify-between border-t border-neutral-100 pt-1.5 sm:pt-2 text-[9px] sm:text-[10px] font-medium uppercase tracking-[0.14em] text-neutral-700">
                  <span>VIEW DETAILS</span>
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
              aria-label="Previous collection"
              className="absolute left-2 sm:left-6 z-50 flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-neutral-200 bg-white/90 text-neutral-800 shadow-md backdrop-blur-xs transition hover:bg-neutral-950 hover:text-white cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Next collection"
              className="absolute right-2 sm:right-6 z-50 flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-neutral-200 bg-white/90 text-neutral-800 shadow-md backdrop-blur-xs transition hover:bg-neutral-950 hover:text-white cursor-pointer"
            >
              <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          </>
        )}
      </div>

      {/* Bottom Indicator Bar & Counter (matching reference screenshot) */}
      {count > 1 && (
        <div className="mt-4 flex items-center justify-center gap-4 text-[11px] font-medium tracking-[0.2em] text-neutral-500 tabular-nums">
          <div className="flex items-center gap-1.5">
            {collections.map((col, idx) => (
              <button
                key={col.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Select ${col.name}`}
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
