import { Monitor, Smartphone, Upload, X } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { HeroSlideView } from '../components/HeroSlideView';
import { createHeroSlide, updateHeroSlide, uploadHeroImage } from '../services/api';
import type { HeroSlide, HeroSlidePayload, TextAlignment, TextPosition } from '../types/hero';

interface HeroSlideFormModalProps {
  slide: HeroSlide | null;
  onClose: () => void;
  onSaved: (saved: HeroSlide) => void;
}

const TEXT_POSITIONS: { value: TextPosition; label: string }[] = [
  { value: 'top-left', label: 'Top Left' },
  { value: 'top-center', label: 'Top Center' },
  { value: 'top-right', label: 'Top Right' },
  { value: 'center-left', label: 'Mid Left' },
  { value: 'center', label: 'Center' },
  { value: 'center-right', label: 'Mid Right' },
  { value: 'bottom-left', label: 'Bottom Left' },
  { value: 'bottom-center', label: 'Bottom Center' },
  { value: 'bottom-right', label: 'Bottom Right' },
];

const FOCAL_PRESETS = [
  { label: 'Center', value: 'center center' },
  { label: 'Top / Face', value: 'center 20%' },
  { label: 'Upper Mid', value: 'center 30%' },
  { label: 'Left', value: 'left center' },
  { label: 'Right', value: 'right center' },
  { label: 'Bottom', value: 'center bottom' },
];

const EMPTY_FORM: HeroSlidePayload = {
  title: '',
  subtitle: '',
  description: '',
  desktop_image: '',
  mobile_image: '',
  image_alt: '',
  button_text: 'Explore Collection',
  button_url: '#collection',
  secondary_button_text: '',
  secondary_button_url: '',
  text_alignment: 'left',
  text_position: 'bottom-left',
  text_color: '#FFFFFF',
  overlay_opacity: 0.35,
  image_position: 'center 25%',
  display_order: 0,
  is_active: true,
};

export function HeroSlideFormModal({ slide, onClose, onSaved }: HeroSlideFormModalProps) {
  const [form, setForm] = useState<HeroSlidePayload>(EMPTY_FORM);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [uploadingDesktop, setUploadingDesktop] = useState(false);
  const [uploadingMobile, setUploadingMobile] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (slide) {
      setForm({
        title: slide.title,
        subtitle: slide.subtitle,
        description: slide.description,
        desktop_image: slide.desktop_image,
        mobile_image: slide.mobile_image,
        image_alt: slide.image_alt,
        button_text: slide.button_text,
        button_url: slide.button_url,
        secondary_button_text: slide.secondary_button_text,
        secondary_button_url: slide.secondary_button_url,
        text_alignment: slide.text_alignment,
        text_position: slide.text_position,
        text_color: slide.text_color,
        overlay_opacity: slide.overlay_opacity,
        image_position: slide.image_position,
        display_order: slide.display_order,
        is_active: slide.is_active ?? true,
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [slide]);

  const handleImageUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    variant: 'desktop' | 'mobile'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setUploadNotice(null);

    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type.toLowerCase())) {
      setError('Invalid file type. Allowed formats: JPG, JPEG, PNG, and WebP.');
      e.target.value = '';
      return;
    }

    if (variant === 'desktop') setUploadingDesktop(true);
    else setUploadingMobile(true);

    try {
      const result = await uploadHeroImage(file, variant);
      setForm((prev) => ({
        ...prev,
        [variant === 'desktop' ? 'desktop_image' : 'mobile_image']: result.url,
        ...(variant === 'desktop' && !prev.mobile_image ? { mobile_image: result.url } : {}),
      }));
      setUploadNotice(
        `${variant === 'desktop' ? 'Desktop' : 'Mobile'} image uploaded & optimized (${result.width}×${result.height}, ${Math.round(
          result.sizeBytes / 1024
        )} KB WebP).`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      if (variant === 'desktop') setUploadingDesktop(false);
      else setUploadingMobile(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!form.title.trim()) {
      setError('Main heading is required.');
      return;
    }
    if (!form.desktop_image.trim() || !form.mobile_image.trim()) {
      setError('Both desktop and mobile images are required.');
      return;
    }

    setSaving(true);
    try {
      const payload: HeroSlidePayload = {
        ...form,
        title: form.title.trim(),
        subtitle: form.subtitle.trim(),
        description: form.description.trim(),
        image_alt: form.image_alt.trim() || form.title.trim(),
        button_text: form.button_text.trim(),
        button_url: form.button_url.trim(),
        secondary_button_text: form.secondary_button_text.trim(),
        secondary_button_url: form.secondary_button_url.trim(),
      };

      const saved = slide
        ? await updateHeroSlide(slide.id, payload)
        : await createHeroSlide(payload);
      onSaved(saved);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save slide.');
    } finally {
      setSaving(false);
    }
  };

  const previewSlide: HeroSlide = {
    id: slide?.id || 0,
    ...form,
    display_order: form.display_order ?? 0,
    title: form.title || 'Untitled Collection',
    desktop_image: form.desktop_image || form.mobile_image,
    mobile_image: form.mobile_image || form.desktop_image,
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-xs">
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden border border-neutral-800 bg-neutral-950 text-neutral-100 shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-neutral-800 px-6 py-4">
          <div>
            <h2 className="font-editorial text-2xl text-white">
              {slide ? `Edit Slide #${slide.id}` : 'Create New Hero Slide'}
            </h2>
            <p className="text-xs text-neutral-400">
              Configure editorial typography, focal point, and responsive images
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center border border-neutral-800 text-neutral-400 hover:border-neutral-600 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body: Split Form + Live Preview */}
        <form
          onSubmit={handleSubmit}
          className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12"
        >
          {/* Left: Form Fields */}
          <div className="space-y-5 border-b border-neutral-800 p-6 lg:col-span-6 lg:border-b-0 lg:border-r lg:overflow-y-auto">
            {error && (
              <div
                role="alert"
                className="border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-300"
              >
                {error}
              </div>
            )}

            {uploadNotice && (
              <div className="border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
                {uploadNotice}
              </div>
            )}

            {/* Heading & Copy */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-neutral-400">
                  Main Heading *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g. The Signature Edit"
                  className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-neutral-400">
                  Subtitle / Eyebrow
                </label>
                <input
                  type="text"
                  value={form.subtitle}
                  onChange={(e) => setForm((p) => ({ ...p, subtitle: e.target.value }))}
                  placeholder="e.g. ATELIER COUTURE"
                  className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-neutral-400">
                  Image Alt Text (SEO)
                </label>
                <input
                  type="text"
                  value={form.image_alt}
                  onChange={(e) => setForm((p) => ({ ...p, image_alt: e.target.value }))}
                  placeholder="Descriptive alt text"
                  className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-neutral-400">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Short luxury editorial copy..."
                  className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
                />
              </div>
            </div>

            {/* Image Uploads */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="border border-neutral-800 bg-neutral-900/50 p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-[0.16em] text-neutral-300">
                    Desktop Image *
                  </span>
                  <label className="inline-flex items-center gap-1.5 border border-neutral-700 bg-neutral-800 px-2.5 py-1 text-[11px] text-white hover:bg-neutral-700 cursor-pointer">
                    <Upload className="h-3 w-3" />
                    {uploadingDesktop ? 'Uploading...' : 'Upload'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => handleImageUpload(e, 'desktop')}
                      disabled={uploadingDesktop}
                      className="hidden"
                    />
                  </label>
                </div>
                {form.desktop_image ? (
                  <img
                    src={form.desktop_image}
                    alt="Desktop preview"
                    className="h-24 w-full object-cover border border-neutral-800"
                  />
                ) : (
                  <div className="flex h-24 items-center justify-center border border-dashed border-neutral-700 text-xs text-neutral-500">
                    No desktop image
                  </div>
                )}
              </div>

              <div className="border border-neutral-800 bg-neutral-900/50 p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-[0.16em] text-neutral-300">
                    Mobile Image *
                  </span>
                  <label className="inline-flex items-center gap-1.5 border border-neutral-700 bg-neutral-800 px-2.5 py-1 text-[11px] text-white hover:bg-neutral-700 cursor-pointer">
                    <Upload className="h-3 w-3" />
                    {uploadingMobile ? 'Uploading...' : 'Upload'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => handleImageUpload(e, 'mobile')}
                      disabled={uploadingMobile}
                      className="hidden"
                    />
                  </label>
                </div>
                {form.mobile_image ? (
                  <img
                    src={form.mobile_image}
                    alt="Mobile preview"
                    className="h-24 w-full object-cover border border-neutral-800"
                  />
                ) : (
                  <div className="flex h-24 items-center justify-center border border-dashed border-neutral-700 text-xs text-neutral-500">
                    No mobile image
                  </div>
                )}
              </div>
            </div>

            {/* Slide Destination Link (Entire slide is clickable) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-neutral-400">
                  Collection Destination URL *
                </label>
                <input
                  type="text"
                  value={form.button_url}
                  onChange={(e) => setForm((p) => ({ ...p, button_url: e.target.value }))}
                  placeholder="#collection-lawn"
                  className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-neutral-400">
                  Accessible Action Label (SEO)
                </label>
                <input
                  type="text"
                  value={form.button_text}
                  onChange={(e) => setForm((p) => ({ ...p, button_text: e.target.value }))}
                  placeholder="Explore Collection"
                  className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
                />
              </div>
            </div>

            {/* Layout & Visual Styling */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-neutral-400">
                  Text Alignment
                </label>
                <select
                  value={form.text_alignment}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      text_alignment: e.target.value as TextAlignment,
                    }))
                  }
                  className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-neutral-400">
                  Text Position
                </label>
                <select
                  value={form.text_position}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      text_position: e.target.value as TextPosition,
                    }))
                  }
                  className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
                >
                  {TEXT_POSITIONS.map((pos) => (
                    <option key={pos.value} value={pos.value}>
                      {pos.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-neutral-400">
                  Text Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={form.text_color}
                    onChange={(e) => setForm((p) => ({ ...p, text_color: e.target.value }))}
                    className="h-9 w-10 cursor-pointer border border-neutral-700 bg-neutral-900 p-0.5"
                  />
                  <input
                    type="text"
                    value={form.text_color}
                    onChange={(e) => setForm((p) => ({ ...p, text_color: e.target.value }))}
                    className="w-full border border-neutral-700 bg-neutral-900 px-2.5 py-2 text-xs text-white focus:border-white focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Overlay Opacity & Focal Point */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 flex items-center justify-between text-[11px] uppercase tracking-[0.16em] text-neutral-400">
                  <span>Overlay Opacity</span>
                  <span className="tabular-nums text-white">
                    {Math.round(form.overlay_opacity * 100)}%
                  </span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={0.9}
                  step={0.05}
                  value={form.overlay_opacity}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, overlay_opacity: Number(e.target.value) }))
                  }
                  className="w-full accent-white cursor-pointer"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-neutral-400">
                  Image Focal Point
                </label>
                <select
                  value={form.image_position}
                  onChange={(e) => setForm((p) => ({ ...p, image_position: e.target.value }))}
                  className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
                >
                  {FOCAL_PRESETS.map((preset) => (
                    <option key={preset.value} value={preset.value}>
                      {preset.label} ({preset.value})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Status & Display Order */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-neutral-800 pt-4">
              <label className="inline-flex items-center gap-2.5 text-sm text-neutral-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
                  className="h-4 w-4 accent-white"
                />
                Publish slide on storefront
              </label>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="border border-neutral-700 px-5 py-2.5 text-xs uppercase tracking-[0.18em] text-neutral-300 hover:border-neutral-500 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingDesktop || uploadingMobile}
                  className="bg-white px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-neutral-950 transition hover:bg-neutral-200 disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Saving...' : slide ? 'Save Changes' : 'Create Slide'}
                </button>
              </div>
            </div>
          </div>

          {/* Right: Live Preview */}
          <div className="flex flex-col bg-neutral-900/40 p-6 lg:col-span-6">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-[0.2em] text-neutral-400">
                Live Storefront Preview
              </span>
              <div className="flex border border-neutral-800 bg-neutral-950 p-0.5">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] cursor-pointer ${
                    previewDevice === 'desktop'
                      ? 'bg-white text-neutral-950 font-medium'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] cursor-pointer ${
                    previewDevice === 'mobile'
                      ? 'bg-white text-neutral-950 font-medium'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Mobile
                </button>
              </div>
            </div>

            <div className="flex flex-1 items-center justify-center overflow-hidden border border-neutral-800 bg-neutral-950 p-4">
              {previewSlide.desktop_image || previewSlide.mobile_image ? (
                <div
                  className={`overflow-hidden border border-neutral-800 shadow-2xl transition-all duration-300 ${
                    previewDevice === 'mobile'
                      ? 'h-[520px] w-[280px]'
                      : 'aspect-video w-full'
                  }`}
                >
                  <HeroSlideView
                    slide={previewSlide}
                    isActive={true}
                    forceDevice={previewDevice}
                    previewMode={true}
                  />
                </div>
              ) : (
                <div className="text-center text-xs text-neutral-500">
                  Upload desktop and mobile images to preview the slide
                </div>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
