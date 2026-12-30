import { ArrowLeft, Clock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CartDrawer } from '../components/CartDrawer';
import { CollectionHeader } from '../components/CollectionHeader';
import { FooterSection } from '../components/FooterSection';
import { RelatedProductCard } from '../components/RelatedProductCard';
import { CANONICAL_ORIGIN, SeoHead } from '../components/SeoHead';
import { getBlogBySlug } from '../data/blogs';
import { fetchCart, fetchPublicFooter } from '../services/api';
import type { CartResponse, FooterSettings } from '../types/hero';
import { toSizedMediaUrl } from '../utils/imageUrl';

export function BlogDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const post = getBlogBySlug(slug);
  const [footer, setFooter] = useState<FooterSettings | null>(null);
  const [cart, setCart] = useState<CartResponse>({ items: [], totalItems: 0, subtotal: 0 });
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    fetchPublicFooter().then(setFooter).catch(() => {});
    fetchCart().then(setCart).catch(() => {});
  }, [slug]);

  if (!post) {
    return (
      <div className="min-h-screen bg-white text-neutral-900">
        <SeoHead
          title="Guide Not Found | Mixly Pakistan"
          description="The requested buying guide could not be found at Mixly Pakistan."
          robots="noindex, nofollow"
          canonicalPath="/blog"
        />
        <CollectionHeader
          logoUrl={footer?.logo_url}
          bagCount={cart.totalItems}
          onOpenBag={() => setCartOpen(true)}
        />
        <main className="mx-auto max-w-3xl px-4 py-20 text-center">
          <h1 className="font-editorial text-3xl text-neutral-950">Guide Not Found</h1>
          <p className="mt-2 text-sm text-neutral-600">
            The requested article is unavailable. Browse all Mixly buying guides below.
          </p>
          <Link
            to="/blog"
            className="mt-6 inline-block rounded-full bg-[#181615] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-white"
          >
            All Buying Guides
          </Link>
        </main>
        <FooterSection footer={footer} />
      </div>
    );
  }

  const canonicalUrl = `${CANONICAL_ORIGIN}/blog/${post.slug}`;
  const articleJsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: post.title,
      description: post.metaDescription,
      image: `${CANONICAL_ORIGIN}${post.featuredImage}`,
      datePublished: post.publishedAt,
      dateModified: post.updatedAt,
      mainEntityOfPage: canonicalUrl,
      author: {
        '@type': 'Organization',
        name: 'MIXLY',
        url: CANONICAL_ORIGIN,
      },
      publisher: {
        '@type': 'Organization',
        name: 'MIXLY',
        logo: {
          '@type': 'ImageObject',
          url: `${CANONICAL_ORIGIN}/uploads/logos/mixly-logo.webp`,
        },
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: CANONICAL_ORIGIN },
        { '@type': 'ListItem', position: 2, name: 'Blog', item: `${CANONICAL_ORIGIN}/blog` },
        { '@type': 'ListItem', position: 3, name: post.title, item: canonicalUrl },
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-white pb-16 text-neutral-900 md:pb-0">
      <SeoHead
        title={post.metaTitle}
        description={post.metaDescription}
        canonicalPath={`/blog/${post.slug}`}
        ogType="article"
        ogImage={post.featuredImage}
        jsonLd={articleJsonLd}
      />
      <CollectionHeader
        logoUrl={footer?.logo_url}
        bagCount={cart.totalItems}
        onOpenBag={() => setCartOpen(true)}
      />

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-8 sm:py-14">
        <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-2 text-xs text-neutral-500">
          <Link to="/" className="hover:text-neutral-900 hover:underline">
            Home
          </Link>
          <span>/</span>
          <Link to="/blog" className="hover:text-neutral-900 hover:underline">
            Blog
          </Link>
          <span>/</span>
          <span className="font-medium text-neutral-800">{post.title}</span>
        </nav>

        <article>
          <header className="border-b border-neutral-200 pb-6">
            <div className="flex flex-wrap items-center gap-3 text-[11px] uppercase tracking-[0.18em] text-[#9A7418]">
              <span className="font-semibold">{post.category}</span>
              <span className="text-neutral-300">•</span>
              <span className="inline-flex items-center gap-1 text-neutral-500">
                <Clock className="h-3.5 w-3.5" />
                {post.readingTime}
              </span>
              <span className="text-neutral-300">•</span>
              <time dateTime={post.publishedAt} className="text-neutral-500">
                {post.publishedAt}
              </time>
            </div>
            <h1 className="mt-3 font-editorial text-3xl sm:text-5xl font-normal leading-tight text-neutral-950">
              {post.title}
            </h1>
            <p className="mt-3 text-sm sm:text-base leading-relaxed text-neutral-600">
              {post.excerpt}
            </p>
          </header>

          <div className="mt-6 overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50">
            <img
              src={toSizedMediaUrl(post.featuredImage, 800)}
              alt={post.featuredImageAlt}
              width={800}
              height={500}
              loading="eager"
              fetchPriority="high"
              className="mx-auto max-h-[420px] w-full object-contain p-4"
            />
          </div>

          {/* Simple Table of Contents */}
          <aside className="mt-6 rounded-2xl border border-neutral-200 bg-[#FAF8F4] p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#9A7418]">
              In This Guide
            </p>
            <ul className="mt-2.5 space-y-1.5 text-sm text-neutral-800">
              {post.sections.map((sec) => (
                <li key={sec.id}>
                  <a href={`#${sec.id}`} className="hover:text-[#9A7418] hover:underline">
                    {sec.heading}
                  </a>
                </li>
              ))}
            </ul>
          </aside>

          <div className="mt-8 space-y-8">
            {post.sections.map((sec) => (
              <section key={sec.id} id={sec.id} className="scroll-mt-24 space-y-3">
                <h2 className="font-editorial text-2xl sm:text-3xl text-neutral-950">
                  {sec.heading}
                </h2>
                {sec.paragraphs.map((p, i) => (
                  <p key={i} className="text-sm sm:text-base leading-relaxed text-neutral-700">
                    {p}
                  </p>
                ))}
                {sec.bullets && sec.bullets.length > 0 && (
                  <ul className="list-disc space-y-1.5 pl-5 text-sm sm:text-base text-neutral-700">
                    {sec.bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          {/* Related Mixly Product Embeds */}
          {post.relatedProducts.length > 0 && (
            <section className="mt-10 border-t border-neutral-200 pt-8">
              <h2 className="font-editorial text-2xl text-neutral-950">
                Recommended Mixly Pure Leather &amp; Carry Picks
              </h2>
              <p className="mt-1 text-xs text-neutral-500">
                Available with nationwide Cash on Delivery across Pakistan
              </p>
              <div className="mt-4 space-y-3">
                {post.relatedProducts.map((rp) => (
                  <RelatedProductCard key={rp.slug} product={rp} />
                ))}
              </div>
              <div className="mt-4">
                <Link
                  to="/category/men-wallet"
                  className="text-xs font-semibold uppercase tracking-[0.16em] text-[#9A7418] hover:underline"
                >
                  Browse All Men&apos;s Pure Leather Wallets →
                </Link>
              </div>
            </section>
          )}
        </article>

        <div className="mt-10 border-t border-neutral-200 pt-6">
          <Link
            to="/blog"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-neutral-800 hover:text-[#9A7418]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to All Buying Guides</span>
          </Link>
        </div>
      </main>

      <CartDrawer
        open={cartOpen}
        cart={cart}
        onClose={() => setCartOpen(false)}
        onRefresh={() => fetchCart().then(setCart).catch(() => {})}
      />
      <FooterSection footer={footer} />
    </div>
  );
}
