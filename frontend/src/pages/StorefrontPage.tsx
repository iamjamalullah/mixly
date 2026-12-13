import { ArrowRight } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CartDrawer } from '../components/CartDrawer';
import { CircularCategorySlider } from '../components/CircularCategorySlider';
import { CollectionHeader } from '../components/CollectionHeader';
import { FooterSection } from '../components/FooterSection';
import { HeroSlider } from '../components/HeroSlider';
import { ProductCard } from '../components/ProductCard';
import { QuickViewModal } from '../components/QuickViewModal';
import {
  fetchCart,
  fetchPublicCategories,
  fetchPublicFooter,
  fetchPublicHeroSlides,
  fetchPublicProducts,
} from '../services/api';
import type {
  CartResponse,
  CategoryRef,
  FooterSettings,
  HeroSlide,
  Product,
} from '../types/hero';

export function StorefrontPage() {
  const [slides, setSlides] = useState<HeroSlide[]>([]);
  const [categories, setCategories] = useState<CategoryRef[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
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
    ])
      .then(([slidesData, categoriesData, productsData, footerData]) => {
        if (cancelled) return;
        setSlides(slidesData);
        setCategories(categoriesData);
        setAllProducts(productsData);
        setFeaturedProducts(productsData.slice(0, 8));
        setFooter(footerData);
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

        {/* Featured Products */}
        {featuredProducts.length > 0 && (
          <section
            aria-label="Featured Products"
            className="mx-auto max-w-7xl border-t border-neutral-200 px-4 py-12 sm:px-8 sm:py-16"
          >
            <div className="mb-8 flex items-end justify-between">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-neutral-500">
                  Signature Pieces
                </p>
                <h2 className="mt-2 font-editorial text-3xl sm:text-4xl font-normal tracking-wide text-neutral-950">
                  Featured Products
                </h2>
              </div>
              <Link
                to={`/category/${firstCategorySlug}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-neutral-800 hover:text-black"
              >
                View All <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
              {featuredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onQuickView={setQuickViewProduct}
                  onAddedToBag={() => {
                    refreshCart();
                    setCartOpen(true);
                  }}
                />
              ))}
            </div>
          </section>
        )}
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
