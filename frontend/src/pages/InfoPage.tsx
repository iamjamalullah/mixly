import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CartDrawer } from '../components/CartDrawer';
import { CollectionHeader } from '../components/CollectionHeader';
import { FooterSection } from '../components/FooterSection';
import { CANONICAL_ORIGIN, SeoHead } from '../components/SeoHead';
import { BRAND_SEO } from '../config/brandSeo';
import {
  fetchCart,
  fetchPdpSettings,
  fetchPublicCategories,
  fetchPublicFooter,
} from '../services/api';
import type { CartResponse, CategoryRef, FooterSettings, PdpSettings } from '../types/hero';

export type InfoPageKind =
  | 'about'
  | 'contact'
  | 'faq'
  | 'shipping'
  | 'returns'
  | 'privacy'
  | 'terms';

interface InfoPageProps {
  kind: InfoPageKind;
}

const PAGE_META: Record<
  InfoPageKind,
  { path: string; title: string; h1: string; description: string }
> = {
  about: {
    path: '/about',
    title: 'About Us | Mixly Pakistan',
    h1: 'About Mixly Pakistan',
    description:
      'Discover Mixly Pakistan — a luxury house of 100% pure leather wallets, ladies purses, handcrafted leather belts, signature fragrances, and timeless watches.',
  },
  contact: {
    path: '/contact',
    title: 'Contact Us | Mixly Pakistan',
    h1: 'Contact Mixly Pakistan',
    description:
      'Get in touch with Mixly Pakistan customer support for order inquiries, shipping assistance, and product questions.',
  },
  faq: {
    path: '/faq',
    title: 'Frequently Asked Questions | Mixly Pakistan',
    h1: 'Frequently Asked Questions',
    description:
      'Find answers about ordering online, Cash on Delivery, bank transfer, nationwide shipping, and order tracking at Mixly Pakistan.',
  },
  shipping: {
    path: '/shipping-delivery',
    title: 'Shipping & Delivery Policy | Mixly Pakistan',
    h1: 'Shipping & Delivery Across Pakistan',
    description:
      'Read Mixly Pakistan shipping rates, dispatch city details, free delivery threshold, and estimated nationwide delivery timelines.',
  },
  returns: {
    path: '/returns-refunds',
    title: 'Returns & Refunds Policy | Mixly Pakistan',
    h1: 'Returns & Refunds Policy',
    description:
      'Understand Mixly Pakistan return, exchange, and refund guidelines for damaged or incorrect items.',
  },
  privacy: {
    path: '/privacy-policy',
    title: 'Privacy Policy | Mixly Pakistan',
    h1: 'Privacy Policy',
    description:
      'Read how Mixly Pakistan collects, uses, and protects your order and contact information.',
  },
  terms: {
    path: '/terms-and-conditions',
    title: 'Terms & Conditions | Mixly Pakistan',
    h1: 'Terms & Conditions',
    description:
      'Review Mixly Pakistan terms and conditions covering orders, pricing in PKR, shipping, and customer responsibilities.',
  },
};

export function InfoPage({ kind }: InfoPageProps) {
  const [footer, setFooter] = useState<FooterSettings | null>(null);
  const [pdpSettings, setPdpSettings] = useState<PdpSettings | null>(null);
  const [categories, setCategories] = useState<CategoryRef[]>([]);
  const [cart, setCart] = useState<CartResponse>({ items: [], subtotal: 0, totalItems: 0 });
  const [cartOpen, setCartOpen] = useState(false);

  const meta = PAGE_META[kind];

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    Promise.all([
      fetchPublicFooter().catch(() => null),
      fetchPdpSettings().catch(() => null),
      fetchPublicCategories().catch(() => [] as CategoryRef[]),
      fetchCart().catch(() => ({ items: [], subtotal: 0, totalItems: 0 })),
    ]).then(([f, p, c, ct]) => {
      setFooter(f);
      setPdpSettings(p);
      setCategories(c);
      setCart(ct);
    });
  }, [kind]);

  const contactEmail = footer?.contact_email || 'info@mixly.pk';
  const contactPhone = footer?.contact_phone || '0333 7221552';
  const supportHours = footer?.support_hours || 'Mon – Sat, 10:00 AM – 8:00 PM';
  const originCity = pdpSettings?.store_origin_city || 'Karachi';
  const withinFee = Number(pdpSettings?.default_within_city_shipping ?? 150);
  const outFee = Number(pdpSettings?.default_out_of_city_shipping ?? 250);
  const freeThreshold = Number(pdpSettings?.free_shipping_threshold ?? 5000);

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: CANONICAL_ORIGIN },
      {
        '@type': 'ListItem',
        position: 2,
        name: meta.h1,
        item: `${CANONICAL_ORIGIN}${meta.path}`,
      },
    ],
  };

  const pageSchema =
    kind === 'about'
      ? {
          '@context': 'https://schema.org',
          '@type': 'AboutPage',
          name: meta.h1,
          url: `${CANONICAL_ORIGIN}${meta.path}`,
          description: meta.description,
        }
      : kind === 'contact'
      ? {
          '@context': 'https://schema.org',
          '@type': 'ContactPage',
          name: meta.h1,
          url: `${CANONICAL_ORIGIN}${meta.path}`,
          description: meta.description,
        }
      : kind === 'faq'
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: 'How do I place an order on Mixly Pakistan?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Browse any category, select your product options, click Add to Bag or Buy Now, and complete checkout with your shipping city and address in Pakistan.',
              },
            },
            {
              '@type': 'Question',
              name: 'What payment methods are accepted?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Mixly supports Cash on Delivery (COD) across Pakistan as well as Direct Bank / Mobile Wallet Transfer shown during checkout.',
              },
            },
            {
              '@type': 'Question',
              name: 'How much are delivery charges?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: `Standard delivery within ${originCity} is PKR ${withinFee.toLocaleString()}, and nationwide out-of-city delivery is PKR ${outFee.toLocaleString()}. Orders above PKR ${freeThreshold.toLocaleString()} qualify for free shipping.`,
              },
            },
            {
              '@type': 'Question',
              name: 'How can I track my order?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Visit our Track Order page and enter your order number to check live dispatch status.',
              },
            },
          ],
        }
      : null;

  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <SeoHead
        title={meta.title}
        description={meta.description}
        canonicalPath={meta.path}
        jsonLd={pageSchema ? [pageSchema, breadcrumbSchema] : [breadcrumbSchema]}
      />

      <CollectionHeader
        logoUrl={footer?.logo_url}
        bagCount={cart.totalItems}
        onOpenBag={() => setCartOpen(true)}
        initialCategories={categories}
      />

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-8 sm:py-14">
        <nav aria-label="Breadcrumb" className="mb-6 text-xs text-neutral-500">
          <Link to="/" className="hover:text-neutral-900 hover:underline">
            Home
          </Link>
          <span className="mx-2">/</span>
          <span className="text-neutral-900 font-medium">{meta.h1}</span>
        </nav>

        <h1 className="font-editorial text-3xl sm:text-4xl font-normal tracking-wide text-neutral-950">
          {meta.h1}
        </h1>

        <div className="mt-6 space-y-6 text-sm leading-relaxed text-neutral-700">
          {kind === 'about' && (
            <>
              <p>
                Mixly Pakistan is a luxury lifestyle house dedicated to timeless craftsmanship —
                offering 100% pure leather wallets, designer ladies purses, handcrafted leather belts,
                signature long-lasting fragrances, and refined watches, priced transparently in
                Pakistani Rupees (PKR) and dispatched nationwide from {originCity}.
              </p>
              <p>
                Every piece is curated and inspected for enduring quality, presented with luxury
                packaging, Cash on Delivery (COD) and direct transfer convenience, and dedicated
                client concierge support at {contactEmail} and {contactPhone}.
              </p>
            </>
          )}

          {kind === 'contact' && (
            <>
              <p>
                Need help with an order, shipping status, or product details? Reach our customer
                support team using the details below:
              </p>
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-6 space-y-2">
                <p>
                  <strong>Email:</strong>{' '}
                  <a href={`mailto:${contactEmail}`} className="text-[#9A7418] underline">
                    {contactEmail}
                  </a>
                </p>
                <p>
                  <strong>Phone / WhatsApp:</strong>{' '}
                  <a
                    href={BRAND_SEO.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#9A7418] underline"
                  >
                    {BRAND_SEO.whatsappDisplay}
                  </a>
                </p>
                <p>
                  <strong>Support Hours:</strong> {supportHours}
                </p>
                <p>
                  <strong>Dispatch Hub:</strong>{' '}
                  {BRAND_SEO.pickupAddress.streetAddress
                    ? `${BRAND_SEO.pickupAddress.streetAddress}, `
                    : ''}
                  {originCity}, Pakistan
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2 text-xs">
                  <a
                    href={BRAND_SEO.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full border border-neutral-300 bg-white px-3 py-1.5 font-medium text-neutral-800 hover:border-neutral-900"
                  >
                    WhatsApp Support
                  </a>
                  {BRAND_SEO.social.facebook && (
                    <a
                      href={BRAND_SEO.social.facebook}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full border border-neutral-300 bg-white px-3 py-1.5 font-medium text-neutral-800 hover:border-neutral-900"
                    >
                      Facebook
                    </a>
                  )}
                  {BRAND_SEO.social.instagram && (
                    <a
                      href={BRAND_SEO.social.instagram}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full border border-neutral-300 bg-white px-3 py-1.5 font-medium text-neutral-800 hover:border-neutral-900"
                    >
                      Instagram
                    </a>
                  )}
                  {BRAND_SEO.social.tiktok && (
                    <a
                      href={BRAND_SEO.social.tiktok}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full border border-neutral-300 bg-white px-3 py-1.5 font-medium text-neutral-800 hover:border-neutral-900"
                    >
                      TikTok
                    </a>
                  )}
                  {BRAND_SEO.googleReviewUrl && (
                    <a
                      href={BRAND_SEO.googleReviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full border border-[#D3AB34] bg-[#FDF8EC] px-3 py-1.5 font-semibold text-[#7A5B10] hover:border-[#9A7418]"
                    >
                      ★ Review us on Google
                    </a>
                  )}
                </div>
              </div>
              <p>
                You can also{' '}
                <Link to="/track-order" className="text-[#9A7418] underline font-medium">
                  track your order online
                </Link>{' '}
                anytime using your order number.
              </p>
            </>
          )}

          {kind === 'faq' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-semibold text-neutral-950">
                  How do I place an order on Mixly Pakistan?
                </h2>
                <p className="mt-1">
                  Browse any category, select your product options, click Add to Bag or Buy Now,
                  and complete checkout with your shipping city and address in Pakistan.
                </p>
              </div>
              <div>
                <h2 className="text-base font-semibold text-neutral-950">
                  What payment methods are accepted?
                </h2>
                <p className="mt-1">
                  Mixly supports Cash on Delivery (COD) across Pakistan as well as Direct Bank /
                  Mobile Wallet Transfer shown during checkout.
                </p>
              </div>
              <div>
                <h2 className="text-base font-semibold text-neutral-950">
                  How much are delivery charges?
                </h2>
                <p className="mt-1">
                  Standard delivery within {originCity} is PKR {withinFee.toLocaleString()}, and
                  nationwide out-of-city delivery is PKR {outFee.toLocaleString()}. Orders above PKR{' '}
                  {freeThreshold.toLocaleString()} qualify for free shipping.
                </p>
              </div>
              <div>
                <h2 className="text-base font-semibold text-neutral-950">
                  How can I track my order?
                </h2>
                <p className="mt-1">
                  Visit our{' '}
                  <Link to="/track-order" className="text-[#9A7418] underline font-medium">
                    Track Order page
                  </Link>{' '}
                  and enter your order number to check live dispatch status.
                </p>
              </div>
            </div>
          )}

          {kind === 'shipping' && (
            <>
              <p>
                All orders placed on Mixly Pakistan are dispatched from our {originCity} hub and
                delivered nationwide across Pakistan.
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong>Within {originCity}:</strong> PKR {withinFee.toLocaleString()}
                </li>
                <li>
                  <strong>Other Cities Across Pakistan:</strong> PKR {outFee.toLocaleString()}
                </li>
                <li>
                  <strong>Free Shipping:</strong> Available automatically on orders of PKR{' '}
                  {freeThreshold.toLocaleString()} or more.
                </li>
              </ul>
              <p>
                Once dispatched, you can follow your shipment progress on the{' '}
                <Link to="/track-order" className="text-[#9A7418] underline font-medium">
                  Order Tracking page
                </Link>
                .
              </p>
            </>
          )}

          {kind === 'returns' && (
            <>
              <p>
                If you receive a damaged, defective, or incorrect item, please contact Mixly
                Pakistan support within 48 hours of delivery at{' '}
                <a href={`mailto:${contactEmail}`} className="text-teal-800 underline">
                  {contactEmail}
                </a>{' '}
                or {contactPhone} with your order number and clear photos of the item.
              </p>
              <p>
                Returned items must be unused and in their original packaging. Approved replacements
                or refunds are processed after verification by our support team.
              </p>
            </>
          )}

          {kind === 'privacy' && (
            <>
              <p>
                Mixly Pakistan collects only the customer information necessary to process and
                deliver your orders — including your name, phone number, email address, and shipping
                address in Pakistan.
              </p>
              <p>
                We do not sell personal customer information to third parties. Order details are
                shared solely with courier partners where required to complete delivery. For
                privacy questions, contact {contactEmail}.
              </p>
            </>
          )}

          {kind === 'terms' && (
            <>
              <p>
                By placing an order on Mixly Pakistan, you agree to provide accurate delivery and
                contact information. All product prices are listed in Pakistani Rupees (PKR) and are
                validated server-side at checkout.
              </p>
              <p>
                Order availability is subject to stock confirmation. Mixly Pakistan reserves the
                right to cancel orders with unverified contact details or unavailable inventory.
              </p>
            </>
          )}
        </div>

        {categories.length > 0 && (
          <section aria-label="Explore Categories" className="mt-12 border-t border-neutral-200 pt-8">
            <h2 className="text-xs font-semibold uppercase tracking-[0.22em] text-neutral-500">
              Explore Store Categories
            </h2>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/category/${cat.slug}`}
                  className="rounded-full border border-neutral-200 px-4 py-2 text-xs font-medium text-neutral-800 hover:border-[#B3881E] hover:text-[#8E6A12]"
                >
                  {cat.name}
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      {footer && <FooterSection footer={footer} />}
      <CartDrawer
        open={cartOpen}
        cart={cart}
        onClose={() => setCartOpen(false)}
        onRefresh={() => fetchCart().then(setCart).catch(() => {})}
      />
    </div>
  );
}
