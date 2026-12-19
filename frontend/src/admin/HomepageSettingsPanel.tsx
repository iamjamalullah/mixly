import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  fetchAdminCategories,
  fetchAdminHomepageSettings,
  updateAdminHomepageSettings,
} from '../services/api';
import type {
  CategoryRef,
  HomepageSectionConfig,
  HomepageSectionLayout,
  HomepageSectionSource,
} from '../types/hero';

const SOURCE_OPTIONS: Array<{ value: HomepageSectionSource; label: string }> = [
  { value: 'new_arrivals', label: 'New Arrivals (Newest & New Arrival Products)' },
  { value: 'all_products', label: 'All Products (Complete Store Catalog)' },
  { value: 'featured_only', label: 'Featured Products Only' },
  { value: 'bestsellers', label: 'Best Sellers' },
  { value: 'on_sale', label: 'On Sale / Discounted' },
  { value: 'category', label: 'Specific Category' },
];

const LAYOUT_OPTIONS: Array<{ value: HomepageSectionLayout; label: string }> = [
  { value: 'marquee_rtl', label: 'Auto-Scroll Right to Left (Desktop & Mobile)' },
  { value: 'infinite_grid', label: 'Infinite Scroll Grid (Load More on Scroll)' },
  { value: 'grid', label: 'Standard Product Grid' },
];

export function HomepageSettingsPanel() {
  const [sections, setSections] = useState<HomepageSectionConfig[]>([]);
  const [categories, setCategories] = useState<CategoryRef[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetchAdminHomepageSettings(),
      fetchAdminCategories().catch(() => [] as CategoryRef[]),
    ])
      .then(([hp, cats]) => {
        setSections(hp.sections || []);
        setCategories(cats);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Failed to load Home Page Setting.');
      })
      .finally(() => setLoading(false));
  }, []);

  const updateSection = (idx: number, patch: Partial<HomepageSectionConfig>) => {
    setSections((prev) =>
      prev.map((sec, i) => (i === idx ? { ...sec, ...patch } : sec))
    );
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= sections.length) return;
    setSections((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next.map((s, i) => ({ ...s, display_order: i }));
    });
  };

  const addSection = () => {
    const id = `section-${Date.now()}`;
    setSections((prev) => [
      ...prev,
      {
        id,
        title: 'New Collection',
        subtitle: 'Curated Selection',
        source: 'new_arrivals',
        category_slug: categories[0]?.slug || '',
        layout: 'marquee_rtl',
        enabled: true,
        items_per_page: 8,
        scroll_speed_seconds: 32,
        display_order: prev.length,
      },
    ]);
  };

  const removeSection = (idx: number) => {
    setSections((prev) =>
      prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, display_order: i }))
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await updateAdminHomepageSettings({
        sections: sections.map((s, i) => ({ ...s, display_order: i })),
      });
      setSections(res.sections);
      setSuccess('Home Page Settings saved! Live storefront will update automatically.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save Home Page Settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading Home Page Settings...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Home Page Setting</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Configure homepage product sections such as New Arrival (Right-to-Left auto-scroll) and Featured Products (Progressive Infinite Scroll).
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={addSection}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" /> Add Product Section
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#181615] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B3881E] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-lg border border-[#D3AB34]/40 bg-[#FDF8EC] px-4 py-3 text-xs text-[#7C5C10]">
          {success}
        </div>
      )}

      <div className="space-y-4">
        {sections.map((sec, idx) => (
          <div
            key={sec.id}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                  {idx + 1}
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">{sec.title || 'Untitled Section'}</p>
                  <p className="text-[11px] text-slate-400">ID: {sec.id}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={sec.enabled}
                    onChange={(e) => updateSection(idx, { enabled: e.target.checked })}
                    className="h-3.5 w-3.5 accent-[#B3881E]"
                  />
                  {sec.enabled ? 'Enabled' : 'Disabled'}
                </label>

                <button
                  type="button"
                  onClick={() => moveSection(idx, -1)}
                  disabled={idx === 0}
                  title="Move Up"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveSection(idx, 1)}
                  disabled={idx === sections.length - 1}
                  title="Move Down"
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                {sections.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeSection(idx)}
                    title="Delete Section"
                    className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Section Title
                </label>
                <input
                  type="text"
                  value={sec.title}
                  onChange={(e) => updateSection(idx, { title: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#B3881E] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Subtitle / Eyebrow
                </label>
                <input
                  type="text"
                  value={sec.subtitle}
                  onChange={(e) => updateSection(idx, { subtitle: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#B3881E] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Product Source
                </label>
                <select
                  value={sec.source}
                  onChange={(e) =>
                    updateSection(idx, { source: e.target.value as HomepageSectionSource })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#B3881E] focus:outline-none"
                >
                  {SOURCE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {sec.source === 'category' && (
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Select Category
                  </label>
                  <select
                    value={sec.category_slug || ''}
                    onChange={(e) => updateSection(idx, { category_slug: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#B3881E] focus:outline-none"
                  >
                    <option value="">-- Choose Category --</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Display Layout
                </label>
                <select
                  value={sec.layout}
                  onChange={(e) =>
                    updateSection(idx, { layout: e.target.value as HomepageSectionLayout })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#B3881E] focus:outline-none"
                >
                  {LAYOUT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  {sec.layout === 'infinite_grid'
                    ? 'Products Per Scroll Batch'
                    : 'Max Products to Show'}
                </label>
                <input
                  type="number"
                  min={2}
                  max={48}
                  value={sec.items_per_page}
                  onChange={(e) =>
                    updateSection(idx, { items_per_page: Number(e.target.value) || 8 })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#B3881E] focus:outline-none"
                />
              </div>

              {sec.layout === 'marquee_rtl' && (
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Auto-Scroll Cycle Duration (Seconds)
                  </label>
                  <input
                    type="number"
                    min={8}
                    max={120}
                    value={sec.scroll_speed_seconds}
                    onChange={(e) =>
                      updateSection(idx, { scroll_speed_seconds: Number(e.target.value) || 32 })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#B3881E] focus:outline-none"
                  />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
