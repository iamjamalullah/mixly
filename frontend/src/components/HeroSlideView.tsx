import { Link } from 'react-router-dom';
import type { HeroSlide, TextAlignment, TextPosition } from '../types/hero';
import { toSizedMediaUrl } from '../utils/imageUrl';

interface HeroSlideViewProps {
  slide: HeroSlide;
  isActive: boolean;
  isFirst?: boolean;
  forceDevice?: 'desktop' | 'mobile';
  previewMode?: boolean;
}

const POSITION_CLASSES: Record<TextPosition, string> = {
  'top-left': 'items-start justify-start pt-24 pb-12',
  'top-center': 'items-start justify-center pt-24 pb-12',
  'top-right': 'items-start justify-end pt-24 pb-12',
  'center-left': 'items-center justify-start py-16',
  center: 'items-center justify-center py-16',
  'center-right': 'items-center justify-end py-16',
  'bottom-left': 'items-end justify-start pt-20 pb-16 sm:pb-20',
  'bottom-center': 'items-end justify-center pt-20 pb-16 sm:pb-20',
  'bottom-right': 'items-end justify-end pt-20 pb-16 sm:pb-20',
};

const ALIGNMENT_CLASSES: Record<TextAlignment, string> = {
  left: 'text-left items-start',
  center: 'text-center items-center',
  right: 'text-right items-end',
};

export function HeroSlideView({
  slide,
  isActive,
  isFirst = false,
  forceDevice,
  previewMode = false,
}: HeroSlideViewProps) {
  const positionClass = POSITION_CLASSES[slide.text_position] || POSITION_CLASSES['bottom-left'];
  const alignmentClass = ALIGNMENT_CLASSES[slide.text_alignment] || ALIGNMENT_CLASSES.left;
  const textColor = slide.text_color || '#FFFFFF';

  const destination = slide.button_url || '#';
  const isInternalRoute = destination.startsWith('/') && !previewMode;
  const sharedClassName = `group relative block w-full h-full overflow-hidden bg-neutral-950 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white ${
    isActive ? 'hero-slide-active' : ''
  }`;
  const ariaLabel = `${slide.title}${slide.button_text ? ` — ${slide.button_text}` : ''}`;

  const innerContent = (
    <>
      {/* Responsive Edge-to-Edge Fashion Photography */}
      {forceDevice ? (
        <img
          src={forceDevice === 'mobile' ? slide.mobile_image : slide.desktop_image}
          alt={slide.image_alt || slide.title}
          style={{ objectPosition: slide.image_position || 'center center' }}
          className="hero-image-zoom absolute inset-0 h-full w-full object-cover select-none"
          draggable={false}
        />
      ) : (
        <picture>
          <source media="(max-width: 767px)" srcSet={toSizedMediaUrl(slide.mobile_image, 640)} />
          <img
            src={toSizedMediaUrl(slide.desktop_image, 1200)}
            alt={slide.image_alt || slide.title}
            width={1440}
            height={640}
            loading={isFirst ? 'eager' : 'lazy'}
            fetchPriority={isFirst ? 'high' : 'auto'}
            decoding={isFirst ? 'sync' : 'async'}
            style={{ objectPosition: slide.image_position || 'center center' }}
            className="hero-image-zoom absolute inset-0 h-full w-full object-cover select-none"
            draggable={false}
          />
        </picture>
      )}

      {/* Configurable Scrim / Overlay for Typography Legibility */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-700"
        style={{
          background: `linear-gradient(180deg, rgba(10,10,10,${(
            slide.overlay_opacity * 0.65
          ).toFixed(2)}) 0%, rgba(10,10,10,${(slide.overlay_opacity * 0.35).toFixed(
            2
          )}) 45%, rgba(10,10,10,${Math.min(0.92, slide.overlay_opacity + 0.16).toFixed(
            2
          )}) 100%)`,
        }}
      />

      {/* Editorial Content Layer (No buttons — entire slide is clickable) */}
      <div
        className={`relative z-10 flex h-full w-full ${
          previewMode ? 'px-6 py-10' : 'px-6 sm:px-10 md:px-14 lg:px-20'
        } ${positionClass}`}
      >
        <div
          className={`flex max-w-xl flex-col ${alignmentClass}`}
          style={{ color: textColor }}
        >
          {slide.subtitle && (
            <p className="hero-stagger-1 mb-2.5 text-[11px] sm:text-xs font-medium uppercase tracking-[0.28em] opacity-90">
              {slide.subtitle}
            </p>
          )}

          {slide.title && (
            <h1
              className={`hero-stagger-2 font-editorial font-normal leading-[1.03] tracking-[-0.015em] ${
                previewMode
                  ? 'text-3xl sm:text-4xl'
                  : 'text-4xl sm:text-5xl md:text-6xl lg:text-7xl'
              }`}
            >
              {slide.title}
            </h1>
          )}

          {slide.description && (
            <p
              className={`hero-stagger-3 mt-3.5 max-w-md font-light leading-relaxed opacity-90 ${
                previewMode ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'
              }`}
            >
              {slide.description}
            </p>
          )}
        </div>
      </div>
    </>
  );

  if (isInternalRoute) {
    return (
      <Link to={destination} aria-label={ariaLabel} className={sharedClassName}>
        {innerContent}
      </Link>
    );
  }

  return (
    <a
      href={destination}
      onClick={previewMode ? (e) => e.preventDefault() : undefined}
      aria-label={ariaLabel}
      className={sharedClassName}
    >
      {innerContent}
    </a>
  );
}
