import { Clock, Mail, MapPin, Phone, Star } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { BRAND_SEO } from '../config/brandSeo';
import { subscribeNewsletter } from '../services/api';
import type { FooterSettings } from '../types/hero';

interface FooterSectionProps {
  footer: FooterSettings | null;
  fullScreen?: boolean;
}

function SocialIcon({ platform }: { platform: string }) {
  const key = platform.toLowerCase();
  if (key.includes('instagram')) {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="1.7">
        <rect x="2" y="2" width="20" height="20" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (key.includes('facebook')) {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
        <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.3-1.5 1.6-1.5h1.6V4.9c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1V11H7.5v3h2.8v8h3.2z" />
      </svg>
    );
  }
  if (key.includes('tiktok')) {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
        <path d="M16.6 5.82s.51.5 0 0A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6c0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64c0 3.33 2.76 5.7 5.69 5.7c3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48" />
      </svg>
    );
  }
  if (key.includes('whatsapp')) {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="1.7">
        <path d="M21 11.5a8.5 8.5 0 0 1-12.5 7.5L3 20l1-5.5A8.5 8.5 0 1 1 21 11.5Z" />
        <path d="M9.5 9.5c.3 1.7 1.8 3.2 3.5 3.5l1.2-1.2 1.8.7v1.5a1 1 0 0 1-1 1A6.5 6.5 0 0 1 8 8a1 1 0 0 1 1-1h1.5l.7 1.8-1.7.7Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="1.7">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

export function FooterSection({ footer, fullScreen = false }: FooterSectionProps) {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [subscribeMsg, setSubscribeMsg] = useState<string | null>(null);
  const [subscribeErr, setSubscribeErr] = useState<string | null>(null);

  if (!footer) return null;

  // Never expose admin portal links on the storefront, even if they exist in
  // the footer settings saved in the database.
  const isAdminLink = (link: { label: string; url: string }) =>
    /admin/i.test(link.label) || /(^|\/)admin(\/|$|\?|#)/i.test(link.url);

  const footerColumns = footer.columns
    .map((col) => ({
      ...col,
      links: col.links.filter((link) => !isAdminLink(link)),
    }))
    .filter((col) => col.links.length > 0);

  // Footer sits on a light background, so it uses the colored brand logo.
  const footerLogoUrl =
    !footer.logo_url ||
    footer.logo_url.includes('hania-logo') ||
    footer.logo_url.includes('save-and-smile-logo') ||
    /\/mixly-logo\.(webp|png|jpe?g)$/i.test(footer.logo_url)
      ? '/uploads/logos/mixly-logo.webp?v=3'
      : footer.logo_url;

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    setSubscribeMsg(null);
    setSubscribeErr(null);
    if (!email.trim()) return;

    setSubmitting(true);
    try {
      const res = await subscribeNewsletter(email.trim());
      setSubscribeMsg(res.message);
      setEmail('');
    } catch (err: unknown) {
      setSubscribeErr(err instanceof Error ? err.message : 'Subscription failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer
      aria-label="Site Footer"
      className={`flex w-full flex-col justify-between border-t border-black/10 ${
        fullScreen ? 'h-[100svh] overflow-y-auto' : ''
      }`}
      style={{
        backgroundColor: footer.bg_color,
        color: footer.text_color,
      }}
    >
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col justify-between px-6 pt-8 pb-6 sm:px-10 md:px-14 lg:px-16 lg:pt-12 lg:pb-8">
        {/* Centered Brand Logo & Editorial Tagline (SAYA-inspired top band) */}
        <div className="flex flex-col items-center border-b border-black/10 pb-6 lg:pb-8 text-center">
          <a href="/" aria-label="Mixly Home" className="inline-block">
            <img
              src={footerLogoUrl}
              alt="Mixly"
              className="h-10 sm:h-12 lg:h-14 w-auto object-contain select-none"
            />
          </a>
          {footer.brand_description && (
            <p
              className="mt-3 max-w-xl text-xs sm:text-sm font-light leading-relaxed"
              style={{ color: footer.muted_color }}
            >
              {footer.brand_description}
            </p>
          )}
        </div>

        {/* Multi-Column Content Grid */}
        <div className="grid grid-cols-1 gap-8 py-8 md:grid-cols-2 lg:grid-cols-12 lg:gap-10 lg:py-10">
          {/* Contact & Social Column */}
          <div className="space-y-4 lg:col-span-3">
            <h3 className="text-sm font-semibold uppercase tracking-[0.16em]">
              Client Concierge
            </h3>
            <ul className="space-y-2.5 text-xs sm:text-sm" style={{ color: footer.muted_color }}>
              {footer.contact_email && (
                <li className="flex items-start gap-2.5">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 opacity-75" />
                  <a
                    href={`mailto:${footer.contact_email}`}
                    className="break-all transition-opacity hover:opacity-75"
                  >
                    {footer.contact_email}
                  </a>
                </li>
              )}
              {footer.contact_phone && (
                <li className="flex items-start gap-2.5">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 opacity-75" />
                  <a
                    href={`tel:${footer.contact_phone.replace(/\s+/g, '')}`}
                    className="transition-opacity hover:opacity-75"
                  >
                    {footer.contact_phone}
                  </a>
                </li>
              )}
              {footer.contact_address && (
                <li className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 opacity-75" />
                  <span>{footer.contact_address}</span>
                </li>
              )}
              {footer.support_hours && (
                <li className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 opacity-75" />
                  <span>{footer.support_hours}</span>
                </li>
              )}
            </ul>

            {(() => {
              const configuredSocials = [
                { platform: 'Facebook', url: BRAND_SEO.social.facebook },
                { platform: 'Instagram', url: BRAND_SEO.social.instagram },
                { platform: 'TikTok', url: BRAND_SEO.social.tiktok },
                { platform: 'WhatsApp', url: BRAND_SEO.whatsappUrl },
              ]
                .map((def) => {
                  const custom = footer.social_links.find(
                    (s) =>
                      s.platform.toLowerCase() === def.platform.toLowerCase() &&
                      /^https?:\/\//i.test(s.url || '')
                  );
                  return custom || def;
                })
                .filter((item) => /^https?:\/\//i.test(item.url || ''));
              return (
                <div className="space-y-3 pt-2">
                  {configuredSocials.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2.5">
                      {configuredSocials.map((social) => (
                        <a
                          key={social.platform}
                          href={social.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={social.platform}
                          className="flex h-9 w-9 items-center justify-center rounded-full border border-black/15 transition-transform duration-200 hover:-translate-y-0.5"
                          style={{ color: footer.text_color }}
                        >
                          <SocialIcon platform={social.platform} />
                        </a>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    {BRAND_SEO.googleReviewUrl && (
                      <a
                        href={BRAND_SEO.googleReviewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#D3AB34]/60 bg-[#FDF8EC] px-3 py-1 font-medium text-[#7A5B10] transition hover:border-[#9A7418]"
                      >
                        <Star className="h-3.5 w-3.5 fill-[#D3AB34] text-[#D3AB34]" />
                        <span>Review us on Google</span>
                      </a>
                    )}
                    <Link
                      to="/blog"
                      className="font-medium underline underline-offset-4 transition-opacity hover:opacity-75"
                    >
                      Buying Guides
                    </Link>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Dynamic Navigation Columns */}
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-3 md:col-span-2 lg:col-span-5">
            {footerColumns.map((col, colIdx) => (
              <div key={`${col.heading}-${colIdx}`} className="space-y-3.5">
                <h3 className="text-sm font-semibold uppercase tracking-[0.16em]">
                  {col.heading}
                </h3>
                <ul className="space-y-2 text-xs sm:text-sm" style={{ color: footer.muted_color }}>
                  {col.links.map((link, linkIdx) => (
                    <li key={`${link.label}-${linkIdx}`}>
                      <a
                        href={link.url}
                        className="inline-block py-0.5 transition-colors hover:underline underline-offset-4"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Newsletter & Payment Badges Column */}
          <div className="space-y-4 lg:col-span-4">
            {footer.show_newsletter && (
              <>
                <h3 className="text-sm font-semibold uppercase tracking-[0.16em]">
                  {footer.newsletter_heading || 'Newsletter Signup'}
                </h3>
                {footer.newsletter_subtext && (
                  <p className="text-xs leading-relaxed" style={{ color: footer.muted_color }}>
                    {footer.newsletter_subtext}
                  </p>
                )}

                <form
                  onSubmit={handleSubscribe}
                  className="flex items-center overflow-hidden rounded-full border border-black/20 bg-white p-1"
                >
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Your email address"
                    aria-label="Email address for newsletter"
                    className="min-w-0 flex-1 bg-transparent px-4 py-2 text-xs sm:text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="shrink-0 rounded-full px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-white transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    style={{ backgroundColor: footer.accent_color || '#1C1917' }}
                  >
                    {submitting ? 'Joining...' : 'Subscribe'}
                  </button>
                </form>

                {subscribeMsg && (
                  <p className="text-xs font-medium text-[#9A7418]">{subscribeMsg}</p>
                )}
                {subscribeErr && (
                  <p className="text-xs font-medium text-red-700">{subscribeErr}</p>
                )}
              </>
            )}

            {/* Subtle Payment Method Badges */}
            <div className="pt-2">
              <p
                className="mb-2 text-[10px] uppercase tracking-[0.18em]"
                style={{ color: footer.muted_color }}
              >
                Accepted Payments
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {['VISA', 'Mastercard', 'COD', 'Bank Transfer'].map((method) => (
                  <span
                    key={method}
                    className="border border-black/15 bg-white/70 px-2.5 py-1 text-[10px] font-medium tracking-wider text-neutral-700"
                  >
                    {method}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Legal Bar */}
        <div
          className="flex flex-col items-center justify-between gap-3 border-t border-black/10 pt-6 text-xs sm:flex-row"
          style={{ color: footer.muted_color }}
        >
          <p className="text-center sm:text-left">{footer.copyright_text}</p>
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-5">
            <Link to="/about" className="transition-colors hover:underline underline-offset-4">
              About Us
            </Link>
            <Link to="/contact" className="transition-colors hover:underline underline-offset-4">
              Contact
            </Link>
            <Link to="/faq" className="transition-colors hover:underline underline-offset-4">
              FAQ
            </Link>
            <Link
              to="/shipping-delivery"
              className="transition-colors hover:underline underline-offset-4"
            >
              Shipping
            </Link>
            <Link
              to="/returns-refunds"
              className="transition-colors hover:underline underline-offset-4"
            >
              Returns
            </Link>
            <Link
              to={
                !footer.privacy_policy_url || footer.privacy_policy_url.startsWith('#')
                  ? '/privacy-policy'
                  : footer.privacy_policy_url
              }
              className="transition-colors hover:underline underline-offset-4"
            >
              Privacy Policy
            </Link>
            <Link
              to={
                !footer.terms_url || footer.terms_url.startsWith('#')
                  ? '/terms-and-conditions'
                  : footer.terms_url
              }
              className="transition-colors hover:underline underline-offset-4"
            >
              Terms &amp; Conditions
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
