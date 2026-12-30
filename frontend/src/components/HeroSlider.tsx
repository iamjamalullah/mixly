import { ChevronDown, ChevronUp } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { HeroSlide } from '../types/hero';
import { HeroSlideView } from './HeroSlideView';

interface HeroSliderProps {
  slides: HeroSlide[];
  loading: boolean;
  error: string | null;
}

const TRANSITION_MS = 950;
const TRANSITION_LOCK_MS = 1000;
const AUTOPLAY_INTERVAL_MS = 5500;
const SWIPE_THRESHOLD = 40;

export function HeroSlider({ slides, loading, error }: HeroSliderProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState<number | null>(null);
  const [phase, setPhase] = useState<'idle' | 'prepare' | 'animating'>('idle');
  const [isPaused, setIsPaused] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const activeIndexRef = useRef(0);
  const isLockedRef = useRef(false);
  const lockTimerRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);

  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  const maxIndex = Math.max(0, slides.length - 1);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    if (slides.length > 0 && activeIndex > maxIndex) {
      setActiveIndex(maxIndex);
      setPrevIndex(null);
      setPhase('idle');
    }
  }, [slides.length, activeIndex, maxIndex]);

  useEffect(() => {
    if (phase !== 'prepare') return;
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setPhase('animating');
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [phase]);

  useEffect(() => {
    return () => {
      if (lockTimerRef.current !== null) window.clearTimeout(lockTimerRef.current);
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
    };
  }, []);

  const goToIndex = useCallback(
    (nextIndex: number) => {
      if (slides.length === 0) return;
      const wrapped =
        nextIndex < 0 ? maxIndex : nextIndex > maxIndex ? 0 : nextIndex;
      const from = activeIndexRef.current;
      if (wrapped === from) return;

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (prefersReducedMotion) {
        setPrevIndex(null);
        setPhase('idle');
        setActiveIndex(wrapped);
        return;
      }

      isLockedRef.current = true;
      if (lockTimerRef.current !== null) window.clearTimeout(lockTimerRef.current);
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);

      setPrevIndex(from);
      setActiveIndex(wrapped);
      setPhase('prepare');

      settleTimerRef.current = window.setTimeout(() => {
        setPrevIndex(null);
        setPhase('idle');
        settleTimerRef.current = null;
      }, TRANSITION_MS + 40);

      lockTimerRef.current = window.setTimeout(() => {
        isLockedRef.current = false;
        lockTimerRef.current = null;
      }, TRANSITION_LOCK_MS);
    },
    [slides.length, maxIndex]
  );

  // Autoplay with pause on hover / hidden tab (never hijacks page scroll)
  useEffect(() => {
    if (slides.length <= 1 || isPaused) return;

    const timer = window.setInterval(() => {
      if (document.hidden || isLockedRef.current) return;
      goToIndex(activeIndexRef.current + 1);
    }, AUTOPLAY_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [slides.length, isPaused, activeIndex, goToIndex]);

  // Touch horizontal swipe on hero banner (vertical touch freely scrolls the page)
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || slides.length <= 1) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      touchStartXRef.current = e.touches[0].clientX;
      touchStartYRef.current = e.touches[0].clientY;
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (
        touchStartXRef.current === null ||
        touchStartYRef.current === null ||
        e.changedTouches.length === 0
      ) {
        return;
      }

      const deltaX = touchStartXRef.current - e.changedTouches[0].clientX;
      const deltaY = touchStartYRef.current - e.changedTouches[0].clientY;
      touchStartXRef.current = null;
      touchStartYRef.current = null;

      if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) >= SWIPE_THRESHOLD) {
        if (!isLockedRef.current) {
          goToIndex(deltaX > 0 ? activeIndexRef.current + 1 : activeIndexRef.current - 1);
        }
      }
    };

    stage.addEventListener('touchstart', handleTouchStart, { passive: true });
    stage.addEventListener('touchend', handleTouchEnd, { passive: true });
    return () => {
      stage.removeEventListener('touchstart', handleTouchStart);
      stage.removeEventListener('touchend', handleTouchEnd);
    };
  }, [slides.length, goToIndex]);

  const getPanelStyle = (idx: number): CSSProperties => {
    const coverTransition = `transform ${TRANSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;

    if (phase === 'idle' || prevIndex === null) {
      if (idx === activeIndex) {
        return {
          zIndex: 20,
          transform: 'translate3d(0, 0, 0)',
          transition: 'none',
          visibility: 'visible',
          pointerEvents: 'auto',
        };
      }
      return {
        zIndex: 0,
        transform: 'translate3d(0, 0, 0)',
        transition: 'none',
        visibility: 'hidden',
        pointerEvents: 'none',
      };
    }

    const movingForward =
      (activeIndex > prevIndex && !(prevIndex === 0 && activeIndex === maxIndex)) ||
      (prevIndex === maxIndex && activeIndex === 0);

    if (movingForward) {
      if (idx === prevIndex) {
        return {
          zIndex: 10,
          transform: 'translate3d(0, 0, 0)',
          transition: 'none',
          visibility: 'visible',
          pointerEvents: 'none',
        };
      }
      if (idx === activeIndex) {
        return {
          zIndex: 20,
          transform: phase === 'prepare' ? 'translate3d(0, 100%, 0)' : 'translate3d(0, 0, 0)',
          transition: phase === 'prepare' ? 'none' : coverTransition,
          visibility: 'visible',
          pointerEvents: 'auto',
        };
      }
    } else {
      if (idx === activeIndex) {
        return {
          zIndex: 10,
          transform: 'translate3d(0, 0, 0)',
          transition: 'none',
          visibility: 'visible',
          pointerEvents: 'auto',
        };
      }
      if (idx === prevIndex) {
        return {
          zIndex: 20,
          transform: phase === 'prepare' ? 'translate3d(0, 0, 0)' : 'translate3d(0, 100%, 0)',
          transition: phase === 'prepare' ? 'none' : coverTransition,
          visibility: 'visible',
          pointerEvents: 'none',
        };
      }
    }

    return {
      zIndex: 0,
      transform: 'translate3d(0, 0, 0)',
      transition: 'none',
      visibility: 'hidden',
      pointerEvents: 'none',
    };
  };

  if (loading) {
    return (
      <section className="hero-stage flex items-center justify-center bg-neutral-950 text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border border-white/20 border-t-white" />
          <p className="text-xs uppercase tracking-[0.25em] text-white/60">
            Loading Showcase...
          </p>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="hero-stage flex items-center justify-center bg-neutral-950 px-6 text-center text-white">
        <div className="max-w-md space-y-2">
          <p className="text-xs uppercase tracking-[0.25em] text-white/50">Showcase</p>
          <p className="font-editorial text-2xl">Unable to load hero slider</p>
          <p className="text-sm text-white/60">{error}</p>
        </div>
      </section>
    );
  }

  if (slides.length === 0) {
    return (
      <section className="hero-stage flex items-center justify-center bg-neutral-950 px-6 text-center text-white">
        <div className="max-w-md space-y-2">
          <p className="text-xs uppercase tracking-[0.3em] text-white/50">Featured</p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal">
            New Collection Arriving Soon
          </h1>
          <p className="text-sm text-white/60">
            No active hero slides are currently published.
          </p>
        </div>
      </section>
    );
  }

  const formattedCurrent = String(activeIndex + 1).padStart(2, '0');
  const formattedTotal = String(slides.length).padStart(2, '0');

  return (
    <section
      ref={stageRef}
      aria-label="Hero Slider"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="hero-stage bg-neutral-950"
    >
      {/* Slide Counter */}
      {slides.length > 1 && (
        <div className="pointer-events-none absolute top-4 right-4 sm:right-8 z-25 rounded-full bg-black/30 px-3 py-1 text-[11px] font-medium tracking-[0.22em] text-white/90 backdrop-blur-xs tabular-nums">
          {formattedCurrent} <span className="text-white/45">/</span> {formattedTotal}
        </div>
      )}

      {/* Vertical Layered Slide Stage */}
      <div className="relative h-full w-full">
        {slides.map((slide, idx) => {
          const shouldMountSlide = idx === 0 || idx === activeIndex || idx === prevIndex;
          return (
            <div
              key={slide.id}
              data-slide-index={idx}
              aria-roledescription="slide"
              aria-label={`${idx + 1} of ${slides.length}: ${slide.title}`}
              style={getPanelStyle(idx)}
              className="hero-layer-panel"
            >
              {shouldMountSlide && (
                <HeroSlideView
                  slide={slide}
                  isActive={idx === activeIndex || idx === prevIndex}
                  isFirst={idx === 0}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Vertical Dot Progress Indicator & Prev/Next Controls */}
      {slides.length > 1 && (
        <nav
          aria-label="Hero slide navigation"
          className="absolute right-3 sm:right-6 md:right-8 top-1/2 z-25 flex -translate-y-1/2 flex-col items-center gap-2.5"
        >
          <button
            type="button"
            onClick={() => goToIndex(activeIndex - 1)}
            aria-label="Previous slide"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/30 text-white/85 backdrop-blur-xs transition hover:border-white/70 hover:text-white cursor-pointer"
          >
            <ChevronUp className="h-4 w-4" />
          </button>

          <div className="flex flex-col items-center gap-2 py-1">
            {slides.map((slide, idx) => {
              const isCurrent = idx === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => goToIndex(idx)}
                  aria-label={`Go to slide ${idx + 1}: ${slide.title}`}
                  aria-current={isCurrent ? 'true' : undefined}
                  className="group flex h-4 w-4 items-center justify-center cursor-pointer"
                >
                  <span
                    className={`block rounded-full transition-all duration-300 ${
                      isCurrent
                        ? 'h-5 w-1.5 bg-white shadow-[0_0_8px_rgba(255,255,255,0.65)]'
                        : 'h-1.5 w-1.5 bg-white/45 group-hover:bg-white/85'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => goToIndex(activeIndex + 1)}
            aria-label="Next slide"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/30 text-white/85 backdrop-blur-xs transition hover:border-white/70 hover:text-white cursor-pointer"
          >
            <ChevronDown className="h-4 w-4" />
          </button>
        </nav>
      )}
    </section>
  );
}
