import { ArrowDown, ArrowUp, Save } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { fetchAdminPdpSettings, updateAdminPdpSettings } from '../services/api';
import type { AssuranceItem, PdpSettings } from '../types/hero';

export function PdpSettingsPanel() {
  const [form, setForm] = useState<PdpSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    fetchAdminPdpSettings()
      .then(setForm)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Load failed.'))
      .finally(() => setLoading(false));
  }, []);

  const moveAssurance = (idx: number, dir: -1 | 1) => {
    if (!form) return;
    const target = idx + dir;
    if (target < 0 || target >= form.assurances.length) return;
    const next = [...form.assurances];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setForm({
      ...form,
      assurances: next.map((a, i) => ({ ...a, display_order: i })),
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const updated = await updateAdminPdpSettings(form);
      setForm(updated);
      setSuccess('Delivery & Shop with Confidence settings saved.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="border border-neutral-800 p-10 text-center text-sm text-neutral-400">
        Loading PDP settings...
      </div>
    );
  }

  if (!form) return null;

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <div>
        <h2 className="font-editorial text-2xl text-white">Delivery &amp; Shop with Confidence</h2>
        <p className="text-xs text-neutral-400">
          Configure delivery messaging and customer trust assurances displayed on Product Detail Pages
        </p>
      </div>

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-300">
          {error}
        </div>
      )}
      {success && (
        <div className="border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
          {success}
        </div>
      )}

      {/* Delivery Configuration */}
      <section className="border border-neutral-800 bg-neutral-900/40 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-editorial text-xl text-white">Delivery Information</h3>
          <label className="inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer">
            <input
              type="checkbox"
              checked={form.delivery_enabled}
              onChange={(e) => setForm({ ...form, delivery_enabled: e.target.checked })}
              className="accent-white"
            />
            Show Delivery Message
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
          <div>
            <label className="mb-1 block uppercase tracking-wider text-neutral-400">
              Delivery Headline
            </label>
            <input
              type="text"
              value={form.delivery_text}
              onChange={(e) => setForm({ ...form, delivery_text: e.target.value })}
              className="w-full border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="mb-1 block uppercase tracking-wider text-neutral-400">
              Delivery Subtext
            </label>
            <input
              type="text"
              value={form.delivery_subtext}
              onChange={(e) => setForm({ ...form, delivery_subtext: e.target.value })}
              className="w-full border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white"
            />
          </div>
        </div>

        {/* City-Based Shipping Rates */}
        <div className="border-t border-neutral-800 pt-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-neutral-300">
            City-Based Shipping Rates (Within City vs Out of City)
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4 text-xs">
            <div>
              <label className="mb-1 block uppercase tracking-wider text-neutral-400">
                Store Origin City
              </label>
              <input
                type="text"
                value={form.store_origin_city ?? 'Karachi'}
                onChange={(e) => setForm({ ...form, store_origin_city: e.target.value })}
                placeholder="Karachi"
                className="w-full border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block uppercase tracking-wider text-neutral-400">
                Within City Fee (PKR)
              </label>
              <input
                type="number"
                min={0}
                value={form.default_within_city_shipping ?? 150}
                onChange={(e) =>
                  setForm({ ...form, default_within_city_shipping: Number(e.target.value) || 0 })
                }
                className="w-full border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block uppercase tracking-wider text-neutral-400">
                Out of City Fee (PKR)
              </label>
              <input
                type="number"
                min={0}
                value={form.default_out_of_city_shipping ?? 250}
                onChange={(e) =>
                  setForm({ ...form, default_out_of_city_shipping: Number(e.target.value) || 0 })
                }
                className="w-full border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block uppercase tracking-wider text-neutral-400">
                Free Shipping Above (PKR)
              </label>
              <input
                type="number"
                min={0}
                value={form.free_shipping_threshold ?? 5000}
                onChange={(e) =>
                  setForm({ ...form, free_shipping_threshold: Number(e.target.value) || 0 })
                }
                className="w-full border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Shop with Confidence Assurances */}
      <section className="border border-neutral-800 bg-neutral-900/40 p-6 space-y-4">
        <h3 className="font-editorial text-xl text-white">Shop with Confidence Assurances</h3>
        <div className="space-y-3">
          {form.assurances.map((item, idx) => (
            <div
              key={item.id}
              className="grid grid-cols-1 gap-3 border border-neutral-800 bg-neutral-950/60 p-4 sm:grid-cols-12 sm:items-center text-xs"
            >
              <div className="flex items-center gap-2 sm:col-span-2">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveAssurance(idx, -1)}
                  className="border border-neutral-700 p-1 text-neutral-300 disabled:opacity-25 cursor-pointer"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === form.assurances.length - 1}
                  onClick={() => moveAssurance(idx, 1)}
                  className="border border-neutral-700 p-1 text-neutral-300 disabled:opacity-25 cursor-pointer"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={item.enabled}
                    onChange={(e) => {
                      const next = [...form.assurances];
                      next[idx] = { ...item, enabled: e.target.checked };
                      setForm({ ...form, assurances: next });
                    }}
                    className="accent-white"
                  />
                  Active
                </label>
              </div>

              <div className="sm:col-span-3">
                <input
                  type="text"
                  value={item.title}
                  onChange={(e) => {
                    const next = [...form.assurances];
                    next[idx] = { ...item, title: e.target.value };
                    setForm({ ...form, assurances: next });
                  }}
                  className="w-full border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-white"
                />
              </div>

              <div className="sm:col-span-5">
                <input
                  type="text"
                  value={item.description}
                  onChange={(e) => {
                    const next = [...form.assurances];
                    next[idx] = { ...item, description: e.target.value };
                    setForm({ ...form, assurances: next });
                  }}
                  className="w-full border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-neutral-300"
                />
              </div>

              <div className="sm:col-span-2">
                <select
                  value={item.icon}
                  onChange={(e) => {
                    const next = [...form.assurances];
                    next[idx] = { ...item, icon: e.target.value as AssuranceItem['icon'] };
                    setForm({ ...form, assurances: next });
                  }}
                  className="w-full border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-white"
                >
                  <option value="shield-check">Shield</option>
                  <option value="truck">Truck</option>
                  <option value="headphones">Support</option>
                  <option value="lock">Lock</option>
                  <option value="award">Award</option>
                  <option value="refresh-cw">Returns</option>
                </select>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 bg-white px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-950 cursor-pointer"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save PDP Settings'}
        </button>
      </div>
    </form>
  );
}
