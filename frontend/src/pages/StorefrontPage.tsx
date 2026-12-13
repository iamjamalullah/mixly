import { useCallback, useEffect, useState } from 'react';
import { CartDrawer } from '../components/CartDrawer';
import { CircularCategorySlider } from '../components/CircularCategorySlider';
import { CollectionHeader } from '../components/CollectionHeader';
import { FooterSection } from '../components/FooterSection';
import { HeroSlider } from '../components/HeroSlider';
import { HomepageProductSection } from '../components/HomepageProductSection';
import { QuickViewModal } from '../components/QuickViewModal';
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

  const firstCategorySlug = categories[0]?.slug || 'women';

  return (
    <div className="min-h-screen bg-white text-neutral-900">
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
