import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CartDrawer } from '../components/CartDrawer';
import { CircularCategorySlider } from '../components/CircularCategorySlider';
import { CollectionHeader } from '../components/CollectionHeader';
import { FooterSection } from '../components/FooterSection';
import { HeroSlider } from '../components/HeroSlider';
import { HomepageProductSection } from '../components/HomepageProductSection';
import { QuickViewModal } from '../components/QuickViewModal';
import { CANONICAL_ORIGIN, SeoHead } from '../components/SeoHead';
import {
  fetchCart,
  fetchPublicCategories,
  fetchPublicFooter,
  fetchPublicHeroSlides,
  fetchPublicHomepageSettings,
  fetchPublicProducts,
} from '../services/api';
import type {
  CartResponse,
  CategoryRef,
  FooterSettings,
  HeroSlide,
  HomepageSectionConfig,
  Product,
} from '../types/hero';

const FALLBACK_SECTIONS: HomepageSectionConfig[] = [
  {
    id: 'new-arrivals',
    title: 'New Arrival',
    subtitle: 'Just Landed',
    source: 'new_arrivals',
    category_slug: '',
    layout: 'marquee_rtl',
    enabled: true,
    items_per_page: 16,
    scroll_speed_seconds: 32,
    display_order: 0,
  },
  {
    id: 'featured-products',
    title: 'Featured Products',
    subtitle: 'Signature Pieces',
    source: 'all_products',
    category_slug: '',
    layout: 'infinite_grid',
    enabled: true,
    items_per_page: 8,
    scroll_speed_seconds: 30,
    display_order: 1,
  },
];

export function StorefrontPage() {
  const [slides, setSlides] = useState<HeroSlide[]>([]);
  const [categories, setCategories] = useState<CategoryRef[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [homepageSections, setHomepageSections] = useState<HomepageSectionConfig[]>(FALLBACK_SECTIONS);
  const [footer, setFooter] = useState<FooterSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [cart, setCart] = useState<CartResponse>({ items: [], subtotal: 0, totalItems: 0 });
  const [cartOpen, setCartOpen] = useState(false);

  const refreshCart = useCallback(() => {
    fetchCart().then(setCart).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    Promise.all([
      fetchPublicHeroSlides().catch(() => [] as HeroSlide[]),
      fetchPublicCategories().catch(() => [] as CategoryRef[]),
      fetchPublicProducts().catch(() => [] as Product[]),
      fetchPublicFooter().catch(() => null),
      fetchPublicHomepageSettings().catch(() => null),
    ])
      .then(([slidesData, categoriesData, productsData, footerData, homepageData]) => {
        if (cancelled) return;
        setSlides(slidesData);
        setCategories(categoriesData);
        setAllProducts(productsData);
        setFeaturedProducts(productsData.slice(0, 8));
        setFooter(footerData);
        if (homepageData?.sections && homepageData.sections.length > 0) {
          setHomepageSections(homepageData.sections);
        }
        setError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load storefront.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    refreshCart();

    return () => {
      cancelled = true;
    };
  }, [refreshCart]);

  const firstCategorySlug = categories[0]?.slug || 'house-hold';

  const homepageJsonLd = useMemo(
    () => [
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'Mixly Pakistan',
        url: CANONICAL_ORIGIN,
        logo: `${CANONICAL_ORIGIN}/uploads/logos/mixly-logo.webp`,
        email: footer?.contact_email || 'info@mixly.pk',
        telephone: footer?.contact_phone || '0333 7221552',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Mixly Pakistan',
        url: CANONICAL_ORIGIN,
      },
    ],
    [footer?.contact_email, footer?.contact_phone]
  );

  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <SeoHead
        title="Mixly Pakistan | Online Shopping for Everyday Essentials"
        description="Discover everyday essentials, smart electronic gadgets, bags, and household organizers at Mixly Pakistan. Shop online with Cash on Delivery and nationwide delivery."
        canonicalPath="/"
        ogImage={slides[0]?.desktop_image || '/uploads/logos/mixly-logo.webp'}
        jsonLd={homepageJsonLd}
      />
      <CollectionHeader
        logoUrl={footer?.logo_url}
        bagCount={cart.totalItems}
        onOpenBag={() => setCartOpen(true)}
        initialCategories={categories}
      />

      <main className="w-full">
        {/* Balanced Single-Screen Vertical Hero Slider */}
        <HeroSlider slides={slides} loading={loading} error={error} />

        {/* 3D Coverflow Categories */}
        <CircularCategorySlider
          categories={categories}
          products={allProducts}
          fallbackImages={featuredProducts
            .map((p) => p.images[0]?.image_url || '')
            .filter(Boolean)}
        />

        {/* Dynamic Homepage Product Sections (New Arrival RTL + Infinite Featured Products + Custom) */}
        {homepageSections
          .filter((sec) => sec.enabled)
          .map((sec) => (
            <HomepageProductSection
              key={sec.id}
              section={sec}
              allProducts={allProducts}
              firstCategorySlug={firstCategorySlug}
              onQuickView={setQuickViewProduct}
              onAddedToBag={() => {
                refreshCart();
                setCartOpen(true);
              }}
            />
          ))}

        {/* Brand Introduction & Pakistan Shopping Trust Section (Primary H1 + Internal Links) */}
        <section
          aria-label="About Mixly Pakistan"
          className="border-t border-neutral-200 bg-neutral-50/70 px-4 py-12 sm:px-8 sm:py-14"
        >
          <div className="mx-auto max-w-5xl text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-teal-800">
              Online Shopping in Pakistan
            </p>
            <h1 className="mt-2 font-editorial text-2xl sm:text-4xl font-normal tracking-wide text-neutral-950">
              Mixly Pakistan — Smart Gadgets, Household Organizers &amp; Everyday Essentials
            </h1>
            <p className="mx-auto mt-3 max-w-3xl text-xs sm:text-sm leading-relaxed text-neutral-600">
              Shop practical household storage solutions, electronic accessories, and everyday bags
              priced clearly in PKR with Cash on Delivery and nationwide shipping across Pakistan.
            </p>
            {categories.length > 0 && (
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                {categories.map((cat) => (
                  <Link
                    key={cat.id}
                    to={`/category/${cat.slug}`}
                    className="rounded-full border border-neutral-300 bg-white px-4 py-1.5 text-xs font-medium text-neutral-800 transition hover:border-teal-700 hover:text-teal-800"
                  >
                    {cat.name}
                  </Link>
                ))}
                <Link
                  to="/shipping-delivery"
                  className="rounded-full border border-neutral-300 bg-white px-4 py-1.5 text-xs font-medium text-neutral-800 transition hover:border-teal-700 hover:text-teal-800"
                >
                  Shipping &amp; Delivery
                </Link>
              </div>
            )}
          </div>
        </section>
      </main>

      {footer && <FooterSection footer={footer} />}

      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onAddedToBag={() => {
          refreshCart();
          setCartOpen(true);
        }}
      />

      <CartDrawer
        open={cartOpen}
        cart={cart}
        onClose={() => setCartOpen(false)}
        onRefresh={refreshCart}
      />
    </div>
  );
}
