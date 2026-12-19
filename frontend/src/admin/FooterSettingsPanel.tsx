import { Plus, Save, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { fetchAdminFooter, updateAdminFooter } from '../services/api';
import type { FooterSettings, FooterSettingsPayload } from '../types/hero';

const COLOR_PRESETS = [
  {
    name: 'Mixly Luxury Ivory & Gold (Default)',
    bg_color: '#FAF8F4',
    text_color: '#181615',
    muted_color: '#6B645C',
    accent_color: '#B3881E',
  },
  {
    name: 'Pure Editorial White',
    bg_color: '#FFFFFF',
    text_color: '#181615',
    muted_color: '#666666',
    accent_color: '#181615',
  },
  {
    name: 'Obsidian & Gold',
    bg_color: '#181615',
    text_color: '#FAF8F4',
    muted_color: '#A8A29E',
    accent_color: '#D3AB34',
  },
];

export function FooterSettingsPanel() {
  const [settings, setSettings] = useState<FooterSettings | null>(null);
  const [form, setForm] = useState<FooterSettingsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    fetchAdminFooter()
      .then((data) => {
        setSettings(data);
        const { available_logos: _a, updated_at: _u, ...rest } = data;
        setForm(rest);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Failed to load footer settings.');
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const updated = await updateAdminFooter(form);
      setSettings(updated);
      const { available_logos: _a, updated_at: _u, ...rest } = updated;
      setForm(rest);
      setSuccess('Footer settings saved and published to the storefront.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save footer settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="border border-neutral-800 bg-neutral-900/40 p-12 text-center text-sm text-neutral-400">
        Loading footer settings...
      </div>
    );
  }

  if (!form || !settings) {
    return (
      <div className="border border-red-500/40 bg-red-500/10 p-6 text-xs text-red-300">
        {error || 'Footer settings unavailable.'}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {error && (
        <div role="alert" className="border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-300">
          {error}
        </div>
      )}

      {success && (
        <div role="status" className="border border-[#D3AB34]/40 bg-[#FDF8EC] px-4 py-3 text-xs text-[#7C5C10]">
          {success}
        </div>
      )}

      {/* 1. Brand Logo & Description */}
      <section className="border border-neutral-800 bg-neutral-900/40 p-6 space-y-5">
        <h2 className="font-editorial text-2xl text-white">Brand Identity &amp; Logo</h2>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <label className="mb-2 block text-[11px] uppercase tracking-[0.16em] text-neutral-400">
              Select Approved Brand Logo
            </label>
            <div className="space-y-2.5">
              {settings.available_logos.map((logo) => (
                <label
                  key={logo.id}
                  className={`flex items-center justify-between border p-3 cursor-pointer ${
                    form.logo_url === logo.url
                      ? 'border-white bg-neutral-800/70'
                      : 'border-neutral-800 bg-neutral-950/60 hover:border-neutral-600'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="footer_logo"
                      checked={form.logo_url === logo.url}
                      onChange={() => setForm((p) => (p ? { ...p, logo_url: logo.url } : p))}
                      className="accent-white"
                    />
                    <span className="text-xs text-neutral-200">{logo.label}</span>
                  </div>
                  <div
                    className="flex h-12 w-24 items-center justify-center border border-black/10 p-1.5"
                    style={{ backgroundColor: form.bg_color }}
                  >
                    <img src={logo.url} alt={logo.label} className="max-h-full max-w-full object-contain" />
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-[11px] uppercase tracking-[0.16em] text-neutral-400">
              Brand Description
            </label>
            <textarea
              rows={4}
              value={form.brand_description}
              onChange={(e) =>
                setForm((p) => (p ? { ...p, brand_description: e.target.value } : p))
              }
              className="w-full border border-neutral-700 bg-neutral-950 px-3.5 py-2.5 text-sm text-white focus:border-white focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* 2. Footer Navigation Columns */}
      <section className="border border-neutral-800 bg-neutral-900/40 p-6 space-y-5">
        <h2 className="font-editorial text-2xl text-white">Footer Navigation Columns</h2>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {form.columns.map((col, colIdx) => (
            <div key={colIdx} className="border border-neutral-800 bg-neutral-950/60 p-4 space-y-3">
              <div>
                <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-neutral-400">
                  Column {colIdx + 1} Heading
                </label>
                <input
                  type="text"
                  required
                  value={col.heading}
                  onChange={(e) => {
                    const nextCols = [...form.columns];
                    nextCols[colIdx] = { ...col, heading: e.target.value };
                    setForm((p) => (p ? { ...p, columns: nextCols } : p));
                  }}
                  className="w-full border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-sm text-white focus:border-white focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                {col.links.map((link, linkIdx) => (
                  <div key={linkIdx} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      required
                      placeholder="Label"
                      value={link.label}
                      onChange={(e) => {
                        const nextCols = [...form.columns];
                        const nextLinks = [...col.links];
                        nextLinks[linkIdx] = { ...link, label: e.target.value };
                        nextCols[colIdx] = { ...col, links: nextLinks };
                        setForm((p) => (p ? { ...p, columns: nextCols } : p));
                      }}
                      className="w-1/2 border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-xs text-white focus:border-white focus:outline-none"
                    />
                    <input
                      type="text"
                      required
                      placeholder="URL"
                      value={link.url}
                      onChange={(e) => {
                        const nextCols = [...form.columns];
                        const nextLinks = [...col.links];
                        nextLinks[linkIdx] = { ...link, url: e.target.value };
                        nextCols[colIdx] = { ...col, links: nextLinks };
                        setForm((p) => (p ? { ...p, columns: nextCols } : p));
                      }}
                      className="w-1/2 border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-xs text-neutral-300 focus:border-white focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label="Remove link"
                      onClick={() => {
                        const nextCols = [...form.columns];
                        nextCols[colIdx] = {
                          ...col,
                          links: col.links.filter((_, i) => i !== linkIdx),
                        };
                        setForm((p) => (p ? { ...p, columns: nextCols } : p));
                      }}
                      className="p-1.5 text-neutral-500 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  const nextCols = [...form.columns];
                  nextCols[colIdx] = {
                    ...col,
                    links: [...col.links, { label: 'New Link', url: '#' }],
                  };
                  setForm((p) => (p ? { ...p, columns: nextCols } : p));
                }}
                className="inline-flex items-center gap-1 text-[11px] text-neutral-300 hover:text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add Link
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Contact & Social Links */}
      <section className="border border-neutral-800 bg-neutral-900/40 p-6 space-y-5">
        <h2 className="font-editorial text-2xl text-white">Contact Information &amp; Socials</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-neutral-400">
              Support Email
            </label>
            <input
              type="text"
              value={form.contact_email}
              onChange={(e) => setForm((p) => (p ? { ...p, contact_email: e.target.value } : p))}
              className="w-full border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-neutral-400">
              Support Phone
            </label>
            <input
              type="text"
              value={form.contact_phone}
              onChange={(e) => setForm((p) => (p ? { ...p, contact_phone: e.target.value } : p))}
              className="w-full border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-neutral-400">
              Boutique Address
            </label>
            <input
              type="text"
              value={form.contact_address}
              onChange={(e) => setForm((p) => (p ? { ...p, contact_address: e.target.value } : p))}
              className="w-full border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-neutral-400">
              Support Hours
            </label>
            <input
              type="text"
              value={form.support_hours}
              onChange={(e) => setForm((p) => (p ? { ...p, support_hours: e.target.value } : p))}
              className="w-full border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-2.5 pt-2">
          <div className="flex items-center justify-between">
            <label className="text-[11px] uppercase tracking-[0.16em] text-neutral-400">
              Social Media URLs
            </label>
            <button
              type="button"
              onClick={() =>
                setForm((p) =>
                  p
                    ? {
                        ...p,
                        social_links: [...p.social_links, { platform: 'Instagram', url: '#' }],
                      }
                    : p
                )
              }
              className="inline-flex items-center gap-1 text-[11px] text-neutral-300 hover:text-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Social
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {form.social_links.map((s, idx) => (
              <div key={idx} className="flex items-center gap-2 border border-neutral-800 bg-neutral-950/60 p-2.5">
                <input
                  type="text"
                  value={s.platform}
                  onChange={(e) => {
                    const next = [...form.social_links];
                    next[idx] = { ...s, platform: e.target.value };
                    setForm((p) => (p ? { ...p, social_links: next } : p));
                  }}
                  placeholder="Platform"
                  className="w-28 border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-white focus:outline-none"
                />
                <input
                  type="text"
                  value={s.url}
                  onChange={(e) => {
                    const next = [...form.social_links];
                    next[idx] = { ...s, url: e.target.value };
                    setForm((p) => (p ? { ...p, social_links: next } : p));
                  }}
                  placeholder="https://..."
                  className="min-w-0 flex-1 border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-neutral-300 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) =>
                      p
                        ? {
                            ...p,
                            social_links: p.social_links.filter((_, i) => i !== idx),
                          }
                        : p
                    )
                  }
                  className="text-neutral-500 hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Newsletter, Copyright & Controlled Colors */}
      <section className="border border-neutral-800 bg-neutral-900/40 p-6 space-y-5">
        <h2 className="font-editorial text-2xl text-white">Newsletter, Legal &amp; Appearance</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex items-center">
            <label className="inline-flex items-center gap-2.5 text-sm text-neutral-200 cursor-pointer">
              <input
                type="checkbox"
                checked={form.show_newsletter}
                onChange={(e) =>
                  setForm((p) => (p ? { ...p, show_newsletter: e.target.checked } : p))
                }
                className="h-4 w-4 accent-white"
              />
              Show Newsletter Signup
            </label>
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-neutral-400">
              Newsletter Heading
            </label>
            <input
              type="text"
              value={form.newsletter_heading}
              onChange={(e) =>
                setForm((p) => (p ? { ...p, newsletter_heading: e.target.value } : p))
              }
              className="w-full border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-neutral-400">
              Newsletter Subtext
            </label>
            <input
              type="text"
              value={form.newsletter_subtext}
              onChange={(e) =>
                setForm((p) => (p ? { ...p, newsletter_subtext: e.target.value } : p))
              }
              className="w-full border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-neutral-400">
              Copyright Text
            </label>
            <input
              type="text"
              value={form.copyright_text}
              onChange={(e) => setForm((p) => (p ? { ...p, copyright_text: e.target.value } : p))}
              className="w-full border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-neutral-400">
              Privacy Policy URL
            </label>
            <input
              type="text"
              value={form.privacy_policy_url}
              onChange={(e) =>
                setForm((p) => (p ? { ...p, privacy_policy_url: e.target.value } : p))
              }
              className="w-full border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-neutral-400">
              Terms &amp; Conditions URL
            </label>
            <input
              type="text"
              value={form.terms_url}
              onChange={(e) => setForm((p) => (p ? { ...p, terms_url: e.target.value } : p))}
              className="w-full border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
            />
          </div>
        </div>

        {/* Controlled Color Presets + Pickers */}
        <div className="space-y-3 border-t border-neutral-800 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] uppercase tracking-[0.16em] text-neutral-400">
              Footer Palette
            </span>
            <div className="flex flex-wrap gap-2">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() =>
                    setForm((p) =>
                      p
                        ? {
                            ...p,
                            bg_color: preset.bg_color,
                            text_color: preset.text_color,
                            muted_color: preset.muted_color,
                            accent_color: preset.accent_color,
                          }
                        : p
                    )
                  }
                  className="border border-neutral-700 bg-neutral-950 px-3 py-1 text-[11px] text-neutral-300 hover:border-white hover:text-white cursor-pointer"
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {(
              [
                ['Background', 'bg_color'],
                ['Heading / Primary Text', 'text_color'],
                ['Muted / Link Text', 'muted_color'],
                ['Button Accent', 'accent_color'],
              ] as const
            ).map(([label, key]) => (
              <div key={key}>
                <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-neutral-400">
                  {label}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={form[key]}
                    onChange={(e) =>
                      setForm((p) => (p ? { ...p, [key]: e.target.value } : p))
                    }
                    className="h-8 w-10 cursor-pointer border border-neutral-700 bg-neutral-950 p-0.5"
                  />
                  <input
                    type="text"
                    value={form[key]}
                    onChange={(e) =>
                      setForm((p) => (p ? { ...p, [key]: e.target.value } : p))
                    }
                    className="w-full border border-neutral-700 bg-neutral-950 px-2 py-1.5 text-xs text-white"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 bg-white px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-950 transition hover:bg-neutral-200 disabled:opacity-50 cursor-pointer"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving Footer...' : 'Save Footer Settings'}
        </button>
      </div>
    </form>
  );
}
