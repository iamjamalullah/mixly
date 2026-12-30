import { SlidersHorizontal, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CartDrawer } from '../components/CartDrawer';
import { CollectionHeader } from '../components/CollectionHeader';
import { FooterSection } from '../components/FooterSection';
import { ProductCard } from '../components/ProductCard';
import { QuickViewModal } from '../components/QuickViewModal';
import { CANONICAL_ORIGIN, SeoHead, toAbsoluteCanonical } from '../components/SeoHead';
import {
  fetchCart,
  fetchCategoryBySlug,
  fetchCollectionBySlug,
  fetchPublicCollections,
  fetchPublicFooter,
  type CollectionQueryParams,
} from '../services/api';
import { trackViewItemList } from '../services/analytics';
import type {
  CartResponse,
  Collection,
  CollectionPageResponse,
  FooterSettings,
  Product,
} from '../types/hero';

const SORT_OPTIONS = [
  { value: 'featured', label: 'Featured' },
  { value: 'best_selling', label: 'Best Selling' },
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'alpha_asc', label: 'Alphabetical: A to Z' },
  { value: 'alpha_desc', label: 'Alphabetical: Z to A' },
];

export function CollectionPage() {
  const { slug = '' } = useParams();
  const location = useLocation();
  const isCategoryRoute = location.pathname.startsWith('/category/');

  const [data, setData] = useState<CollectionPageResponse | null>(null);
  const [allCollections, setAllCollections] = useState<Collection[]>([]);
  const [footer, setFooter] = useState<FooterSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [filters, setFilters] = useState<CollectionQueryParams>({
    sort: 'featured',
    page: 1,
    limit: 12,
  });
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  const [wishlistIds, setWishlistIds] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('hania_wishlist') || '[]');
    } catch {
      return [];
    }
  });
  const [cart, setCart] = useState<CartResponse>({ items: [], subtotal: 0, totalItems: 0 });
  const [cartOpen, setCartOpen] = useState(false);

  const refreshCart = useCallback(() => {
    fetchCart().then(setCart).catch(() => {});
  }, []);

  useEffect(() => {
    fetchPublicFooter().then(setFooter).catch(() => {});
    fetchPublicCollections().then(setAllCollections).catch(() => {});
    refreshCart();
  }, [refreshCart]);

  // Reset scroll, page & filters when switching collection slug
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    setFilters({ sort: 'featured', page: 1, limit: 12 });
  }, [slug]);

  const loadCollection = useCallback(() => {
    if (!slug) return;
    setLoading(true);
    if (isCategoryRoute) {
      fetchCategoryBySlug(slug)
        .then((res) => {
          const allProducts = res.products;
          setData({
            collection: {
              id: res.category.id,
              name: res.category.name,
              slug: res.category.slug,
              description: '',
              desktop_banner: '',
              mobile_banner: '',
              seo_title: `${res.category.name} | Mixly`,
              seo_description: '',
              display_order: 0,
              is_active: true,
            },
            products: allProducts,
            pagination: {
              page: 1,
              limit: allProducts.length || 12,
              total: allProducts.length,
              totalPages: 1,
            },
            facets: {
              categories: [],
              productTypes: [],
              primaryCategories: [],
              subcategories: [],
              colors: [],
              sizes: [],
              priceRange: { min: 0, max: 100000 },
              availability: {
                inStock: allProducts.filter((p) => p.is_in_stock).length,
                outOfStock: allProducts.filter((p) => !p.is_in_stock).length,
              },
            },
          });
          setError(null);
          document.title = `${res.category.name} | Mixly Pakistan`;
          trackViewItemList(res.category.name, allProducts.length);
        })
        .catch((err: unknown) => {
          setError(err instanceof Error ? err.message : 'Unable to load category.');
        })
        .finally(() => setLoading(false));
      return;
    }

    fetchCollectionBySlug(slug, filters)
      .then((res) => {
        setData(res);
        setError(null);
        document.title = res.collection.seo_title || `${res.collection.name} | Mixly Pakistan`;
        trackViewItemList(res.collection.name, res.products.length);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Unable to load collection.');
      })
      .finally(() => setLoading(false));
  }, [slug, filters, isCategoryRoute]);

  useEffect(() => {
    loadCollection();
  }, [loadCollection]);

  const toggleWishlist = (productId: number) => {
    setWishlistIds((prev) => {
      const next = prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
      localStorage.setItem('hania_wishlist', JSON.stringify(next));
      return next;
    });
  };

  const clearAllFilters = () => {
    setFilters((prev) => ({ sort: prev.sort || 'featured', page: 1, limit: prev.limit }));
  };

  const activeFilterEntries: { key: keyof CollectionQueryParams; label: string }[] = [];
  if (filters.primaryCategory) activeFilterEntries.push({ key: 'primaryCategory', label: `For: ${filters.primaryCategory}` });
  if (filters.subcategory) activeFilterEntries.push({ key: 'subcategory', label: `Subcategory: ${filters.subcategory}` });
  if (filters.category) activeFilterEntries.push({ key: 'category', label: `Category: ${filters.category}` });
  if (filters.productType) activeFilterEntries.push({ key: 'productType', label: `Type: ${filters.productType}` });
  if (filters.color) activeFilterEntries.push({ key: 'color', label: `Color: ${filters.color}` });
  if (filters.size) activeFilterEntries.push({ key: 'size', label: `Size: ${filters.size}` });
  if (filters.onSale === 'true') activeFilterEntries.push({ key: 'onSale', label: 'On Sale' });
  if (filters.newArrivals === 'true') activeFilterEntries.push({ key: 'newArrivals', label: 'New Arrivals' });
  if (filters.inStock === 'true') activeFilterEntries.push({ key: 'inStock', label: 'In Stock Only' });
  if (filters.minPrice !== undefined) activeFilterEntries.push({ key: 'minPrice', label: `Min: PKR ${filters.minPrice}` });
  if (filters.maxPrice !== undefined) activeFilterEntries.push({ key: 'maxPrice', label: `Max: PKR ${filters.maxPrice}` });

  const collection = data?.collection;
  const facets = data?.facets;

  const canonicalRoute = isCategoryRoute ? `/category/${slug}` : `/collections/${slug}`;
  const categorySeoTitle = collection
    ? collection.seo_title?.trim() || `${collection.name} — Luxury Collection | Mixly Pakistan`
    : 'Luxury Collections | Mixly Pakistan';
  const categorySeoDesc =
    collection?.seo_description?.trim() ||
    collection?.description?.trim() ||
    (collection
      ? `Explore ${collection.name} at Mixly Pakistan. Shop 100% pure leather wallets, ladies purses, belts, signature fragrances, and luxury watches in PKR with nationwide Cash on Delivery.`
      : 'Explore luxury leather wallets, ladies purses, belts, fragrances, and watches at Mixly Pakistan.');

  const collectionJsonLd = collection
    ? [
        {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: collection.name,
          description: categorySeoDesc,
          url: toAbsoluteCanonical(canonicalRoute),
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: CANONICAL_ORIGIN },
            {
              '@type': 'ListItem',
              position: 2,
              name: collection.name,
              item: toAbsoluteCanonical(canonicalRoute),
            },
          ],
        },
        ...(data?.products && data.products.length > 0
          ? [
              {
                '@context': 'https://schema.org',
                '@type': 'ItemList',
                name: `${collection.name} — Mixly Pakistan`,
                numberOfItems: data.products.length,
                itemListElement: data.products.slice(0, 20).map((p, idx) => ({
                  '@type': 'ListItem',
                  position: idx + 1,
                  url: toAbsoluteCanonical(`/products/${p.slug}`),
                  name: p.name,
                })),
              },
            ]
          : []),
      ]
    : undefined;

  return (
    <div className="min-h-screen bg-white pb-16 text-neutral-900 md:pb-0">
      <SeoHead
        title={categorySeoTitle}
        description={categorySeoDesc}
        keywords={
          collection
            ? `${collection.name}, ${collection.name} Pakistan, Mixly Pakistan, pure leather wallet, ladies purse, leather belt, luxury fragrances, watches`
            : undefined
        }
        robots={activeFilterEntries.length > 0 ? 'noindex, follow' : 'index, follow'}
        canonicalPath={canonicalRoute}
        ogImage={collection?.desktop_banner || data?.products?.[0]?.images?.[0]?.image_url || '/uploads/logos/mixly-logo.webp'}
        jsonLd={collectionJsonLd}
      />
      <CollectionHeader
        logoUrl={footer?.logo_url}
        wishlistCount={wishlistIds.length}
        bagCount={cart.totalItems}
        onOpenBag={() => setCartOpen(true)}
      />

      {/* Full-Width Collection Banner (uncropped panoramic ratio on mobile & desktop) */}
      {collection && (collection.desktop_banner || collection.mobile_banner) && (
        <section aria-label={`${collection.name} Banner`} className="w-full overflow-hidden bg-neutral-100">
          <img
            src={collection.desktop_banner || collection.mobile_banner}
            alt={`${collection.name} Banner`}
            className="block h-auto w-full object-contain"
          />
        </section>
      )}

      {/* Collection Title & Description */}
      {collection && (
        <section className="mx-auto max-w-7xl px-4 pt-8 pb-4 text-center sm:px-8">
          <nav aria-label="Breadcrumb" className="mb-3 text-xs text-neutral-500">
            <Link to="/" className="hover:text-neutral-900 hover:underline">
              Home
            </Link>
            <span className="mx-2">/</span>
            <span className="font-medium text-neutral-800">{collection.name}</span>
          </nav>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal tracking-wide text-neutral-950">
            {collection.name}
          </h1>
          {collection.description && (
            <p className="mx-auto mt-2 max-w-2xl text-xs sm:text-sm text-neutral-500">
              {collection.description}
            </p>
          )}
        </section>
      )}

      {/* SAYA-Style Utility Bar: Filter (Left) | Total Products (Center) | Sort (Right) */}
      <div className="border-y border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <button
            type="button"
            onClick={() => setFilterDrawerOpen(true)}
            className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-neutral-900 hover:opacity-70 cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Filter</span>
            {activeFilterEntries.length > 0 && (
              <span className="rounded-full bg-neutral-900 px-1.5 py-0.5 text-[10px] text-white">
                {activeFilterEntries.length}
              </span>
            )}
          </button>

          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-neutral-600 tabular-nums">
            Total Products {data?.pagination.total ?? 0}
          </p>

          <div>
            <label htmlFor="collection-sort" className="sr-only">
              Sort products
            </label>
            <select
              id="collection-sort"
              value={filters.sort || 'featured'}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, sort: e.target.value, page: 1 }))
              }
              className="border border-neutral-300 bg-white px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-neutral-800 focus:border-neutral-900 focus:outline-none cursor-pointer"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Active Filter Chips */}
      {activeFilterEntries.length > 0 && (
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 pt-4 sm:px-8">
          {activeFilterEntries.map((entry) => (
            <button
              key={entry.key}
              type="button"
              onClick={() =>
                setFilters((prev) => {
                  const next = { ...prev, page: 1 };
                  delete next[entry.key];
                  return next;
                })
              }
              className="inline-flex items-center gap-1.5 border border-neutral-300 bg-neutral-50 px-2.5 py-1 text-[11px] text-neutral-800 hover:border-neutral-900 cursor-pointer"
            >
              {entry.label}
              <X className="h-3 w-3" />
            </button>
          ))}
          <button
            type="button"
            onClick={clearAllFilters}
            className="text-[11px] font-medium uppercase tracking-wider text-neutral-500 underline underline-offset-4 hover:text-black cursor-pointer"
          >
            Clear All
          </button>
        </div>
      )}

      {/* Product Grid */}
      <main className="mx-auto min-h-[680px] max-w-7xl px-4 py-8 sm:px-8 sm:py-10">
        {loading ? (
          <div className="grid grid-cols-2 gap-x-2 gap-y-6 md:grid-cols-3 lg:grid-cols-4 sm:gap-x-3 sm:gap-y-8">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="space-y-3">
                <div className="aspect-[4/5] w-full animate-pulse rounded-xl rounded-bl-2xl bg-neutral-100" />
                <div className="h-3 w-3/4 animate-pulse bg-neutral-100" />
                <div className="h-3 w-1/3 animate-pulse bg-neutral-100" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="py-16 text-center">
            <p className="font-editorial text-2xl text-neutral-900">Collection Not Found</p>
            <p className="mt-2 text-xs text-neutral-500">{error}</p>
            <Link
              to="/"
              className="mt-6 inline-block border border-neutral-900 px-6 py-2.5 text-xs uppercase tracking-[0.18em]"
            >
              Return Home
            </Link>
          </div>
        ) : data && data.products.length === 0 ? (
          <div className="py-16 text-center">
            <p className="font-editorial text-2xl text-neutral-900">No Matching Pieces</p>
            <p className="mt-2 text-xs text-neutral-500">
              Try adjusting or clearing your active filters.
            </p>
            {activeFilterEntries.length > 0 && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-5 border border-neutral-900 px-6 py-2.5 text-xs uppercase tracking-[0.18em] cursor-pointer"
              >
                Clear All Filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-x-2 gap-y-6 md:grid-cols-3 lg:grid-cols-4 sm:gap-x-3 sm:gap-y-8">
              {data?.products.map((product, idx) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  priority={idx < 2}
                  isWishlisted={wishlistIds.includes(product.id)}
                  onToggleWishlist={toggleWishlist}
                  onQuickView={(p) => setQuickViewProduct(p)}
                  onAddedToBag={() => {
                    refreshCart();
                    setCartOpen(true);
                  }}
                />
              ))}
            </div>

            {/* Pagination */}
            {data && data.pagination.totalPages > 1 && (
              <div className="mt-12 flex items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={data.pagination.page <= 1}
                  onClick={() =>
                    setFilters((p) => ({ ...p, page: Math.max(1, (p.page || 1) - 1) }))
                  }
                  className="border border-neutral-300 px-4 py-2 text-xs uppercase tracking-wider disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span className="text-xs text-neutral-600">
                  Page {data.pagination.page} of {data.pagination.totalPages}
                </span>
                <button
                  type="button"
                  disabled={data.pagination.page >= data.pagination.totalPages}
                  onClick={() =>
                    setFilters((p) => ({ ...p, page: (p.page || 1) + 1 }))
                  }
                  className="border border-neutral-300 px-4 py-2 text-xs uppercase tracking-wider disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {/* Left Slide-Out Filter Drawer (SAYA-inspired) */}
      {filterDrawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setFilterDrawerOpen(false)}
          />
          <aside
            aria-label="Filter Products"
            className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col bg-white text-neutral-900 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
              <span className="text-xs font-semibold uppercase tracking-[0.2em]">
                Filter
              </span>
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                aria-label="Close Filter Drawer"
                className="p-1 text-neutral-500 hover:text-black cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-5 text-xs">
              {/* Collection Switcher */}
              {allCollections.length > 0 && (
                <div className="space-y-2 border-b border-neutral-100 pb-5">
                  <p className="font-semibold uppercase tracking-[0.16em] text-neutral-900">
                    Collection
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {allCollections.map((col) => (
                      <Link
                        key={col.id}
                        to={`/collections/${col.slug}`}
                        onClick={() => setFilterDrawerOpen(false)}
                        className={`py-1 ${
                          col.slug === slug
                            ? 'font-semibold text-black underline underline-offset-4'
                            : 'text-neutral-600 hover:text-black'
                        }`}
                      >
                        {col.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Men / Women Primary Category Filter */}
              {facets?.primaryCategories && facets.primaryCategories.length > 0 && (
                <div className="space-y-2 border-b border-neutral-100 pb-5">
                  <p className="font-semibold uppercase tracking-[0.16em] text-neutral-900">
                    Men / Women
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {facets.primaryCategories.map((pc) => {
                      const active = filters.primaryCategory === pc.slug;
                      return (
                        <button
                          key={pc.slug}
                          type="button"
                          onClick={() =>
                            setFilters((prev) => ({
                              ...prev,
                              primaryCategory: active ? undefined : pc.slug,
                              page: 1,
                            }))
                          }
                          className={`border px-3 py-1.5 cursor-pointer ${
                            active
                              ? 'border-neutral-900 bg-neutral-900 text-white'
                              : 'border-neutral-200 text-neutral-700 hover:border-neutral-900'
                          }`}
                        >
                          {pc.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Subcategory Filter */}
              {facets?.subcategories && facets.subcategories.length > 0 && (
                <div className="space-y-2 border-b border-neutral-100 pb-5">
                  <p className="font-semibold uppercase tracking-[0.16em] text-neutral-900">
                    Subcategory
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {facets.subcategories.map((sc) => {
                      const active = filters.subcategory === sc.slug;
                      return (
                        <button
                          key={sc.slug}
                          type="button"
                          onClick={() =>
                            setFilters((prev) => ({
                              ...prev,
                              subcategory: active ? undefined : sc.slug,
                              page: 1,
                            }))
                          }
                          className={`border px-3 py-1.5 cursor-pointer ${
                            active
                              ? 'border-neutral-900 bg-neutral-900 text-white'
                              : 'border-neutral-200 text-neutral-700 hover:border-neutral-900'
                          }`}
                        >
                          {sc.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Color Swatch Filter */}
              {facets && facets.colors.length > 0 && (
                <div className="space-y-2.5 border-b border-neutral-100 pb-5">
                  <p className="font-semibold uppercase tracking-[0.16em] text-neutral-900">
                    Color
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {facets.colors.map((c) => {
                      const active = filters.color?.toLowerCase() === c.name.toLowerCase();
                      return (
                        <button
                          key={c.name}
                          type="button"
                          onClick={() =>
                            setFilters((prev) => ({
                              ...prev,
                              color: active ? undefined : c.name,
                              page: 1,
                            }))
                          }
                          className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 cursor-pointer ${
                            active
                              ? 'border-neutral-900 bg-neutral-900 text-white'
                              : 'border-neutral-200 text-neutral-700 hover:border-neutral-900'
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-neutral-300"
                            style={{ backgroundColor: c.hex }}
                          />
                          <span>{c.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Category Filter */}
              {facets && facets.categories.length > 0 && (
                <div className="space-y-2 border-b border-neutral-100 pb-5">
                  <p className="font-semibold uppercase tracking-[0.16em] text-neutral-900">
                    Category
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {facets.categories.map((cat) => {
                      const active = filters.category?.toLowerCase() === cat.toLowerCase();
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() =>
                            setFilters((prev) => ({
                              ...prev,
                              category: active ? undefined : cat,
                              page: 1,
                            }))
                          }
                          className={`border px-3 py-1.5 cursor-pointer ${
                            active
                              ? 'border-neutral-900 bg-neutral-900 text-white'
                              : 'border-neutral-200 text-neutral-700 hover:border-neutral-900'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Product Type Filter */}
              {facets && facets.productTypes.length > 0 && (
                <div className="space-y-2 border-b border-neutral-100 pb-5">
                  <p className="font-semibold uppercase tracking-[0.16em] text-neutral-900">
                    Product Type
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {facets.productTypes.map((pt) => {
                      const active = filters.productType?.toLowerCase() === pt.toLowerCase();
                      return (
                        <button
                          key={pt}
                          type="button"
                          onClick={() =>
                            setFilters((prev) => ({
                              ...prev,
                              productType: active ? undefined : pt,
                              page: 1,
                            }))
                          }
                          className={`border px-3 py-1.5 cursor-pointer ${
                            active
                              ? 'border-neutral-900 bg-neutral-900 text-white'
                              : 'border-neutral-200 text-neutral-700 hover:border-neutral-900'
                          }`}
                        >
                          {pt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Size Filter */}
              {facets && facets.sizes.length > 0 && (
                <div className="space-y-2 border-b border-neutral-100 pb-5">
                  <p className="font-semibold uppercase tracking-[0.16em] text-neutral-900">
                    Size
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {facets.sizes.map((size) => {
                      const active = filters.size?.toLowerCase() === size.toLowerCase();
                      return (
                        <button
                          key={size}
                          type="button"
                          onClick={() =>
                            setFilters((prev) => ({
                              ...prev,
                              size: active ? undefined : size,
                              page: 1,
                            }))
                          }
                          className={`border px-3 py-1.5 cursor-pointer ${
                            active
                              ? 'border-neutral-900 bg-neutral-900 text-white'
                              : 'border-neutral-200 text-neutral-700 hover:border-neutral-900'
                          }`}
                        >
                          {size}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Price Range Filter */}
              {facets && (
                <div className="space-y-2.5 border-b border-neutral-100 pb-5">
                  <p className="font-semibold uppercase tracking-[0.16em] text-neutral-900">
                    Price Range (PKR)
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      placeholder={`Min (${facets.priceRange.min})`}
                      value={filters.minPrice ?? ''}
                      onChange={(e) =>
                        setFilters((prev) => ({
                          ...prev,
                          minPrice: e.target.value ? Number(e.target.value) : undefined,
                          page: 1,
                        }))
                      }
                      className="border border-neutral-300 px-2.5 py-1.5 text-xs focus:border-neutral-900 focus:outline-none"
                    />
                    <input
                      type="number"
                      placeholder={`Max (${facets.priceRange.max})`}
                      value={filters.maxPrice ?? ''}
                      onChange={(e) =>
                        setFilters((prev) => ({
                          ...prev,
                          maxPrice: e.target.value ? Number(e.target.value) : undefined,
                          page: 1,
                        }))
                      }
                      className="border border-neutral-300 px-2.5 py-1.5 text-xs focus:border-neutral-900 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Availability & Highlights */}
              <div className="space-y-2.5">
                <p className="font-semibold uppercase tracking-[0.16em] text-neutral-900">
                  Availability &amp; Edits
                </p>
                <div className="flex flex-col gap-2">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={filters.inStock === 'true'}
                      onChange={(e) =>
                        setFilters((prev) => ({
                          ...prev,
                          inStock: e.target.checked ? 'true' : undefined,
                          page: 1,
                        }))
                      }
                      className="h-4 w-4 accent-neutral-900"
                    />
                    <span>In Stock Only ({facets?.availability.inStock ?? 0})</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={filters.onSale === 'true'}
                      onChange={(e) =>
                        setFilters((prev) => ({
                          ...prev,
                          onSale: e.target.checked ? 'true' : undefined,
                          page: 1,
                        }))
                      }
                      className="h-4 w-4 accent-neutral-900"
                    />
                    <span>Sale Products ({facets?.onSaleCount ?? 0})</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={filters.newArrivals === 'true'}
                      onChange={(e) =>
                        setFilters((prev) => ({
                          ...prev,
                          newArrivals: e.target.checked ? 'true' : undefined,
                          page: 1,
                        }))
                      }
                      className="h-4 w-4 accent-neutral-900"
                    />
                    <span>New Arrivals ({facets?.newArrivalsCount ?? 0})</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="flex gap-2 border-t border-neutral-200 p-4">
              <button
                type="button"
                onClick={clearAllFilters}
                className="w-1/2 border border-neutral-300 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-800 cursor-pointer"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                className="w-1/2 bg-neutral-900 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-white cursor-pointer"
              >
                View Results ({data?.pagination.total ?? 0})
              </button>
            </div>
          </aside>
        </div>
      )}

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

      {/* Footer in natural document flow */}
      <FooterSection footer={footer} />
    </div>
  );
}
