import { ChevronDown, Heart, LayoutGrid, Search, ShoppingCart, Truck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { fetchPublicCategories, searchPublicProducts } from '../services/api';
import { trackSearch } from '../services/analytics';
import type { CategoryRef, Product } from '../types/hero';

interface CollectionHeaderProps {
  logoUrl?: string;
  wishlistCount?: number;
  bagCount?: number;
  onOpenBag?: () => void;
  floating?: boolean;
  initialCategories?: CategoryRef[];
}

export function CollectionHeader({
  logoUrl = '/uploads/logos/mixly-logo-white.webp?v=3',
  wishlistCount = 0,
  bagCount = 0,
  onOpenBag,
  floating = false,
  initialCategories,
}: CollectionHeaderProps) {
  // Header sits on the dark luxury gradient bar, so it uses the pure white logo.
  const headerLogoUrl =
    !logoUrl ||
    logoUrl.includes('save-and-smile-logo') ||
    logoUrl.includes('hania-logo') ||
    /\/mixly-logo(-white)?\.(webp|png|jpe?g)(\?.*)?$/i.test(logoUrl)
      ? '/uploads/logos/mixly-logo-white.webp?v=3'
      : logoUrl;
  const navigate = useNavigate();
  const [categories, setCategories] = useState<CategoryRef[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);
  const [trackOrderId, setTrackOrderId] = useState('');
  const [trackMsg, setTrackMsg] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (initialCategories) {
      setCategories(initialCategories);
      return;
    }
    fetchPublicCategories()
      .then(setCategories)
      .catch(() => {});
  }, [initialCategories]);

  useEffect(() => {
    if (!searchOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      return;
    }
    const timer = window.setTimeout(() => {
      setSearching(true);
      searchPublicProducts(trimmed)
        .then((res) => {
          setResults(res);
          trackSearch(trimmed, res.length);
        })
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 220);
    return () => window.clearTimeout(timer);
  }, [query, searchOpen]);

  const firstCategorySlug = categories[0]?.slug || 'house-hold';

  return (
    <>
      <header
        className={`${
          floating ? 'fixed top-0 left-0 right-0 bg-transparent' : 'sticky top-0 bg-[#141210]'
        } z-40 w-full px-2 py-2.5 text-white sm:px-6`}
      >
        {/* Obsidian & Gold Gradient Pill Menu Bar */}
        <div className="pointer-events-auto mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between rounded-2xl border border-[#D3AB34]/25 bg-gradient-to-r from-[#181615] via-[#26211B] to-[#362C1E] px-3 sm:px-5 shadow-md">
          {/* Left: Category Grid Drawer Trigger + Mixly Logo */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open Shop Menu"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-white/90 transition hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <LayoutGrid className="h-5 w-5 stroke-[1.8]" />
            </button>

            <Link
              to="/"
              aria-label="Mixly Home"
              className="flex items-center px-1 py-1 transition hover:opacity-90"
            >
              <img
                src={headerLogoUrl}
                alt="Mixly"
                width={132}
                height={44}
                className="h-9 sm:h-11 w-auto object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.4)]"
              />
            </Link>
          </div>

          {/* Center: Navigation Links (Desktop) */}
          <nav
            aria-label="Main Navigation"
            className="hidden items-center gap-6 lg:flex"
          >
            <Link
              to="/"
              className="text-sm font-medium text-white/95 transition hover:text-white"
            >
              Home
            </Link>
            <Link
              to={`/category/${firstCategorySlug}`}
              className="text-sm font-medium text-white/95 transition hover:text-white"
            >
              All Products
            </Link>

            {/* Product Categories Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setCatDropdownOpen(true)}
              onMouseLeave={() => setCatDropdownOpen(false)}
            >
              <button
                type="button"
                onClick={() => setCatDropdownOpen((v) => !v)}
                aria-expanded={catDropdownOpen}
                className="flex items-center gap-1 text-sm font-medium text-white/95 transition hover:text-white cursor-pointer py-2"
              >
                <span>Product Categories</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-85" />
              </button>

              {catDropdownOpen && categories.length > 0 && (
                <div className="absolute left-0 top-full z-50 w-52 rounded-xl border border-neutral-200 bg-white py-2 text-neutral-800 shadow-xl">
                  {categories.map((cat) => (
                    <Link
                      key={cat.id}
                      to={`/category/${cat.slug}`}
                      onClick={() => setCatDropdownOpen(false)}
                      className="block px-4 py-2 text-xs font-medium uppercase tracking-wider text-neutral-700 hover:bg-[#FDF8EC] hover:text-[#8E6A12]"
                    >
                      {cat.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <Link
              to="/blog"
              className="text-sm font-medium text-white/95 transition hover:text-white"
            >
              Buying Guides
            </Link>
            <button
              type="button"
              onClick={() => {
                setTrackOpen(true);
                setTrackMsg(null);
              }}
              className="text-sm font-medium text-white/95 transition hover:text-white cursor-pointer"
            >
              Track Order
            </button>
          </nav>

          {/* Right: Utility Icons */}
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search products"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-white/90 transition hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <Search className="h-[18px] w-[18px] stroke-[1.8]" />
            </button>

            <button
              type="button"
              onClick={() => {
                setTrackOpen(true);
                setTrackMsg(null);
              }}
              aria-label="Track Order"
              className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg text-white/90 transition hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <Truck className="h-[18px] w-[18px] stroke-[1.8]" />
            </button>

            <Link
              to={`/category/${firstCategorySlug}`}
              aria-label={`Wishlist (${wishlistCount})`}
              className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg text-white/90 transition hover:bg-white/10 hover:text-white"
            >
              <Heart className="h-[18px] w-[18px] stroke-[1.8]" />
            </Link>

            <button
              type="button"
              onClick={onOpenBag}
              aria-label={`Shopping bag (${bagCount})`}
              className="relative flex h-9 w-9 items-center justify-center rounded-lg text-white/95 transition hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <ShoppingCart className="h-[18px] w-[18px] stroke-[1.8]" />
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D3AB34] px-1 text-[10px] font-bold text-[#181615] shadow-xs">
                {bagCount}
              </span>
            </button>
          </div>
        </div>

        {/* Expandable Search Bar */}
        {searchOpen && (
          <div className="border-t border-neutral-200 bg-neutral-50 px-4 py-4 sm:px-8">
            <div className="mx-auto max-w-2xl">
              <div className="flex items-center border border-neutral-300 bg-white px-3.5 py-2">
                <Search className="mr-2.5 h-4 w-4 text-neutral-400" />
                <input
                  type="search"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search collections, ensembles, SKU..."
                  className="w-full text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    setQuery('');
                  }}
                  aria-label="Close search"
                  className="ml-2 text-neutral-400 hover:text-neutral-900 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {query.trim() && (
                <div className="mt-2 max-h-72 overflow-y-auto border border-neutral-200 bg-white shadow-lg">
                  {searching ? (
                    <p className="p-4 text-xs text-neutral-500">Searching...</p>
                  ) : results.length === 0 ? (
                    <p className="p-4 text-xs text-neutral-500">No matching products found.</p>
                  ) : (
                    <ul className="divide-y divide-neutral-100">
                      {results.map((p) => (
                        <li key={p.id}>
                          <Link
                            to={`/products/${p.slug}`}
                            onClick={() => setSearchOpen(false)}
                            className="flex items-center gap-3 p-3 hover:bg-neutral-50"
                          >
                            {p.images[0] && (
                              <img
                                src={p.images[0].image_url}
                                alt={p.name}
                                className="h-12 w-9 object-cover"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-medium text-neutral-900">
                                {p.name}
                              </p>
                              <p className="text-[11px] text-neutral-500">
                                PKR {p.price.toLocaleString()}
                              </p>
                            </div>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Left Slide-Out Shop Menu Drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMenuOpen(false)}
          />
          <aside
            aria-label="Shop Menu"
            className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col bg-white text-neutral-900 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-neutral-200 px-6 py-4">
              <span className="font-editorial text-lg tracking-[0.2em] uppercase">
                Shop Menu
              </span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close Shop Menu"
                className="p-1 text-neutral-500 hover:text-black cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-6 py-6">
              <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.22em] text-neutral-400">
                Categories
              </p>
              <ul className="space-y-1">
                {categories.map((cat) => (
                  <li key={cat.id}>
                    <Link
                      to={`/category/${cat.slug}`}
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center justify-between py-2.5 text-sm font-medium text-neutral-800 hover:text-black border-b border-neutral-100"
                    >
                      <span>{cat.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="mt-8 space-y-2 border-t border-neutral-200 pt-6 text-xs uppercase tracking-[0.18em] text-neutral-600">
                <Link
                  to="/blog"
                  onClick={() => setMenuOpen(false)}
                  className="block py-2 hover:text-black"
                >
                  Buying Guides
                </Link>
                <Link
                  to="/"
                  onClick={() => setMenuOpen(false)}
                  className="block py-2 hover:text-black"
                >
                  Home Showcase
                </Link>
              </div>
            </nav>
          </aside>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar (SAYA-inspired: Collections, Track Order, Cart, Account, Search) */}
      <nav
        aria-label="Mobile Quick Navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-neutral-200 bg-white/95 py-1.5 text-neutral-800 backdrop-blur-xs md:hidden"
      >
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium hover:text-black cursor-pointer"
        >
          <LayoutGrid className="h-4 w-4 stroke-[1.7]" />
          <span>Categories</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setTrackOpen(true);
            setTrackMsg(null);
          }}
          className="flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium hover:text-black cursor-pointer"
        >
          <Truck className="h-4 w-4 stroke-[1.7]" />
          <span>Track Order</span>
        </button>

        <button
          type="button"
          onClick={onOpenBag}
          className="relative flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium hover:text-black cursor-pointer"
        >
          <span className="relative">
            <ShoppingCart className="h-4 w-4 stroke-[1.7]" />
            {bagCount > 0 && (
              <span className="absolute -right-2 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-neutral-900 text-[9px] font-semibold text-white">
                {bagCount}
              </span>
            )}
          </span>
          <span>Cart</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSearchOpen(true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium hover:text-black cursor-pointer"
        >
          <Search className="h-4 w-4 stroke-[1.7]" />
          <span>Search</span>
        </button>
      </nav>

      {/* Track Order Quick Lookup Modal */}
      {trackOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white p-6 text-neutral-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <h3 className="font-editorial text-xl">Track Your Order</h3>
              <button
                type="button"
                onClick={() => setTrackOpen(false)}
                className="text-neutral-500 hover:text-black cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!trackOrderId.trim()) return;
                setTrackOpen(false);
                navigate(`/track-order?q=${encodeURIComponent(trackOrderId.trim())}`);
              }}
              className="mt-4 space-y-3 text-xs"
            >
              <input
                type="text"
                required
                value={trackOrderId}
                onChange={(e) => setTrackOrderId(e.target.value)}
                placeholder="Order # (e.g. SS-2026-000001) or Phone"
                className="w-full border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-none"
              />
              <button
                type="submit"
                className="w-full bg-neutral-950 py-2.5 text-xs font-semibold uppercase tracking-wider text-white cursor-pointer"
              >
                Track Live Order →
              </button>
              {trackMsg && <p className="text-neutral-600">{trackMsg}</p>}
            </form>
          </div>
        </div>
      )}
    </>
  );
}
