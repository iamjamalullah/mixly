import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FolderTree,
  Globe,
  Home,
  Images,
  LayoutTemplate,
  LogOut,
  MessageSquare,
  Package,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  clearAdminToken,
  deleteHeroSlide,
  fetchAdminHeroSlides,
  reorderHeroSlides,
  toggleHeroSlideStatus,
} from '../services/api';
import type { AdminUser, HeroSlide } from '../types/hero';
import { CategoriesManagerPanel } from './CategoriesManagerPanel';
import { FooterSettingsPanel } from './FooterSettingsPanel';
import { HeroSlideFormModal } from './HeroSlideFormModal';
import { HomepageSettingsPanel } from './HomepageSettingsPanel';
import { MarketingIntelligencePanel } from './MarketingIntelligencePanel';
import { OrdersManagerPanel } from './OrdersManagerPanel';
import { PdpSettingsPanel } from './PdpSettingsPanel';
import { ProductsManagerPanel } from './ProductsManagerPanel';
import { ReviewsManagerPanel } from './ReviewsManagerPanel';
import { SeoHealthPanel } from './SeoHealthPanel';

interface AdminDashboardPageProps {
  admin: AdminUser;
  onLogout: () => void;
}

type AdminTab = 'hero' | 'homepage' | 'categories' | 'products' | 'orders' | 'marketing' | 'seo' | 'reviews' | 'pdp' | 'footer';
const VALID_ADMIN_TABS: AdminTab[] = [
  'hero',
  'homepage',
  'categories',
  'products',
  'orders',
  'marketing',
  'seo',
  'reviews',
  'pdp',
  'footer',
];

function getInitialAdminTab(): AdminTab {
  if (typeof window !== 'undefined') {
    const fromUrl = new URLSearchParams(window.location.search).get('tab') as AdminTab | null;
    if (fromUrl && VALID_ADMIN_TABS.includes(fromUrl)) return fromUrl;
    const fromStorage = sessionStorage.getItem('admin_active_tab') as AdminTab | null;
    if (fromStorage && VALID_ADMIN_TABS.includes(fromStorage)) return fromStorage;
  }
  return 'hero';
}

export function AdminDashboardPage({ admin, onLogout }: AdminDashboardPageProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>(getInitialAdminTab);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    sessionStorage.setItem('admin_active_tab', activeTab);
    const url = new URL(window.location.href);
    if (url.searchParams.get('tab') !== activeTab) {
      url.searchParams.set('tab', activeTab);
      window.history.replaceState(null, '', url.toString());
    }
  }, [activeTab]);
  const [slides, setSlides] = useState<HeroSlide[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [editingSlide, setEditingSlide] = useState<HeroSlide | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [confirmDeleteSlide, setConfirmDeleteSlide] = useState<HeroSlide | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadSlides = useCallback(async () => {
    try {
      const data = await fetchAdminHeroSlides();
      setSlides(data);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load hero slides.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSlides();
  }, [loadSlides]);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  const handleToggleStatus = async (slide: HeroSlide) => {
    setBusyId(slide.id);
    setError(null);
    try {
      const updated = await toggleHeroSlideStatus(slide.id, !slide.is_active);
      setSlides((prev) => prev.map((s) => (s.id === slide.id ? updated : s)));
      showSuccess(
        `Slide "${updated.title}" is now ${updated.is_active ? 'active' : 'hidden'}.`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= slides.length) return;

    const reordered = [...slides];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);
    setSlides(reordered);

    try {
      const updated = await reorderHeroSlides(reordered.map((s) => s.id));
      setSlides(updated);
      showSuccess('Slide display order updated.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to reorder slides.');
      loadSlides();
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteSlide) return;
    const target = confirmDeleteSlide;
    setBusyId(target.id);
    setError(null);
    try {
      await deleteHeroSlide(target.id);
      setSlides((prev) => prev.filter((s) => s.id !== target.id));
      setConfirmDeleteSlide(null);
      showSuccess(`Slide "${target.title}" deleted.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete slide.');
    } finally {
      setBusyId(null);
    }
  };

  const handleLogout = () => {
    clearAdminToken();
    onLogout();
  };

  const activeCount = slides.filter((s) => s.is_active).length;

  const sidebarItems = [
    {
      id: 'hero' as const,
      label: 'Hero Slides',
      badge: String(slides.length),
      icon: Images,
    },
    {
      id: 'categories' as const,
      label: 'Categories & Sizes',
      badge: null,
      icon: FolderTree,
    },
    {
      id: 'products' as const,
      label: 'Products & Variants',
      badge: null,
      icon: Package,
    },
    {
      id: 'orders' as const,
      label: 'Orders',
      badge: null,
      icon: ShoppingBag,
    },
    {
      id: 'marketing' as const,
      label: 'Marketing Intelligence',
      badge: null,
      icon: BarChart3,
    },
    {
      id: 'seo' as const,
      label: 'SEO Health',
      badge: null,
      icon: Globe,
    },
    {
      id: 'reviews' as const,
      label: 'Product Reviews',
      badge: null,
      icon: MessageSquare,
    },
    {
      id: 'homepage' as const,
      label: 'Home Page Setting',
      badge: null,
      icon: Home,
    },
    {
      id: 'pdp' as const,
      label: 'Delivery & Trust',
      badge: null,
      icon: ShieldCheck,
    },
    {
      id: 'footer' as const,
      label: 'Footer Settings',
      badge: null,
      icon: LayoutTemplate,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[#9A7418]">
              Mixly Admin
            </p>
            <h1 className="font-editorial text-2xl font-medium text-slate-900">Storefront Manager</h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="hidden text-xs text-slate-500 sm:inline">
              Signed in as <strong className="text-slate-800">{admin.email}</strong>
            </span>
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium uppercase tracking-[0.12em] text-slate-700 hover:border-[#B3881E] hover:text-[#8E6A12]"
            >
              View Storefront
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-2 text-xs font-medium uppercase tracking-[0.12em] text-slate-700 hover:bg-slate-200 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Body: Left Sidebar + Main Workspace */}
      <div className="flex flex-1 flex-col md:flex-row">
        {/* Scalable Left Sidebar Menu */}
        <aside
          aria-label="Admin Navigation"
          className="w-full shrink-0 border-b border-slate-200 bg-white md:w-64 md:border-b-0 md:border-r"
        >
          <div className="p-4">
            <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">
              Storefront Sections
            </p>
            <nav className="flex flex-row gap-1.5 overflow-x-auto md:flex-col">
              {sidebarItems.map((item) => {
                const Icon = item.icon;
                const isSelected = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex shrink-0 items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-medium tracking-[0.04em] transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#181615] text-[#F9E7B2] border border-[#D3AB34]/40 shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.label}
                    </span>
                    {item.badge !== null && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] tabular-nums ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1 px-4 py-8 sm:px-8">
          {activeTab === 'orders' ? (
            <OrdersManagerPanel />
          ) : activeTab === 'marketing' ? (
            <MarketingIntelligencePanel />
          ) : activeTab === 'seo' ? (
            <SeoHealthPanel />
          ) : (
            <div className="admin-light-scope">
          {activeTab === 'footer' ? (
            <FooterSettingsPanel />
          ) : activeTab === 'categories' ? (
            <CategoriesManagerPanel />
          ) : activeTab === 'products' ? (
            <ProductsManagerPanel />
          ) : activeTab === 'reviews' ? (
            <ReviewsManagerPanel />
          ) : activeTab === 'homepage' ? (
            <HomepageSettingsPanel />
          ) : activeTab === 'pdp' ? (
            <PdpSettingsPanel />
          ) : (
            <>
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 text-xs text-slate-500">
            <span>
              Total Slides: <strong className="text-slate-900">{slides.length}</strong>
            </span>
            <span>
              Published: <strong className="text-[#9A7418]">{activeCount}</strong>
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingSlide(null);
              setIsFormOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-[#181615] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-[#B3881E] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Hero Slide
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
          >
            {error}
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="mb-5 rounded-lg border border-[#D3AB34]/40 bg-[#FDF8EC] px-4 py-3 text-xs text-[#7C5C10]"
          >
            {successMsg}
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Loading hero slides...
          </div>
        ) : slides.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
            <p className="font-editorial text-2xl text-slate-900">No hero slides yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Create your first hero slide to publish on the storefront.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {slides.map((slide, idx) => (
              <div
                key={slide.id}
                className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-4">
                  {/* Reorder Controls */}
                  <div className="flex flex-col items-center gap-1 pt-1">
                    <button
                      type="button"
                      onClick={() => handleMove(idx, -1)}
                      disabled={idx === 0}
                      aria-label={`Move ${slide.title} up`}
                      className="flex h-7 w-7 items-center justify-center rounded border border-slate-300 text-slate-600 hover:border-slate-900 hover:text-slate-900 disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <span className="text-[11px] tabular-nums text-slate-400">
                      #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleMove(idx, 1)}
                      disabled={idx === slides.length - 1}
                      aria-label={`Move ${slide.title} down`}
                      className="flex h-7 w-7 items-center justify-center rounded border border-slate-300 text-slate-600 hover:border-slate-900 hover:text-slate-900 disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Thumbnail */}
                  <img
                    src={slide.desktop_image}
                    alt={slide.image_alt || slide.title}
                    className="h-20 w-32 shrink-0 rounded-lg border border-slate-200 object-cover bg-slate-100"
                  />

                  {/* Metadata */}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] ${
                          slide.is_active
                            ? 'bg-[#FDF8EC] text-[#8E6A12] border border-[#D3AB34]/40'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                      >
                        {slide.is_active ? 'Active' : 'Hidden'}
                      </span>
                      {slide.subtitle && (
                        <span className="text-[10px] uppercase tracking-[0.2em] text-slate-500">
                          {slide.subtitle}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1 font-editorial text-xl text-slate-900 truncate">
                      {slide.title}
                    </h2>
                    {slide.description && (
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                        {slide.description}
                      </p>
                    )}
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      CTA: {slide.button_text || 'None'} · Position: {slide.text_position} ·
                      Overlay: {Math.round(slide.overlay_opacity * 100)}%
                    </p>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                  <button
                    type="button"
                    disabled={busyId === slide.id}
                    onClick={() => handleToggleStatus(slide)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 hover:border-slate-900 hover:text-slate-900 disabled:opacity-50 cursor-pointer"
                  >
                    {slide.is_active ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        Deactivate
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        Activate
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingSlide(slide);
                      setIsFormOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 hover:border-slate-900 hover:text-slate-900 cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit / Preview
                  </button>

                  <button
                    type="button"
                    disabled={busyId === slide.id}
                    onClick={() => setConfirmDeleteSlide(slide)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
            </>
          )}
            </div>
          )}
        </main>
      </div>

      {/* Create / Edit Modal */}
      {isFormOpen && (
        <HeroSlideFormModal
          slide={editingSlide}
          onClose={() => {
            setIsFormOpen(false);
            setEditingSlide(null);
          }}
          onSaved={(saved) => {
            setSlides((prev) => {
              const exists = prev.some((s) => s.id === saved.id);
              const next = exists
                ? prev.map((s) => (s.id === saved.id ? saved : s))
                : [...prev, saved];
              return [...next].sort((a, b) => a.display_order - b.display_order || a.id - b.id);
            });
            setIsFormOpen(false);
            setEditingSlide(null);
            showSuccess(
              editingSlide
                ? `Slide "${saved.title}" updated.`
                : `Slide "${saved.title}" created.`
            );
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteSlide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md border border-neutral-800 bg-neutral-950 p-6 shadow-2xl">
            <h3 className="font-editorial text-2xl text-white">Delete Hero Slide?</h3>
            <p className="mt-2 text-xs leading-relaxed text-neutral-400">
              Are you sure you want to permanently delete{' '}
              <strong className="text-white">{confirmDeleteSlide.title}</strong>? This action
              cannot be undone and will remove it from the storefront.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteSlide(null)}
                className="border border-neutral-700 px-4 py-2 text-xs uppercase tracking-[0.16em] text-neutral-300 hover:border-neutral-500 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === confirmDeleteSlide.id}
                onClick={handleConfirmDelete}
                className="bg-red-600 px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-white hover:bg-red-500 disabled:opacity-50 cursor-pointer"
              >
                {busyId === confirmDeleteSlide.id ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
