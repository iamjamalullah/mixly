import { ArrowRight, BookOpen, Clock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CartDrawer } from '../components/CartDrawer';
import { CollectionHeader } from '../components/CollectionHeader';
import { FooterSection } from '../components/FooterSection';
import { CANONICAL_ORIGIN, SeoHead } from '../components/SeoHead';
import { BLOG_POSTS } from '../data/blogs';
import { fetchCart, fetchPublicFooter } from '../services/api';
import type { CartResponse, FooterSettings } from '../types/hero';
import { toSizedMediaUrl } from '../utils/imageUrl';

export function BlogPage() {
  const [footer, setFooter] = useState<FooterSettings | null>(null);
  const [cart, setCart] = useState<CartResponse>({ items: [], totalItems: 0, subtotal: 0 });
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    fetchPublicFooter().then(setFooter).catch(() => {});
    fetchCart().then(setCart).catch(() => {});
  }, []);

  const blogIndexJsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Blog',
      name: 'Mixly Pakistan Buying Guides',
      url: `${CANONICAL_ORIGIN}/blog`,
      description:
        'Expert leather wallet buying guides, size comparisons, and care tips tailored for shoppers in Karachi and across Pakistan.',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: CANONICAL_ORIGIN },
        { '@type': 'ListItem', position: 2, name: 'Buying Guides', item: `${CANONICAL_ORIGIN}/blog` },
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-white pb-16 text-neutral-900 md:pb-0">
      <SeoHead
        title="Leather Buying Guides & Care Tips | Mixly Pakistan"
        description="Read Mixly Pakistan buying guides on checking real leather wallets, choosing bifold vs long wallet sizes, and caring for leather in Karachi's climate."
        canonicalPath="/blog"
        jsonLd={blogIndexJsonLd}
      />
      <CollectionHeader
        logoUrl={footer?.logo_url}
        bagCount={cart.totalItems}
        onOpenBag={() => setCartOpen(true)}
      />

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-14">
        <nav aria-label="Breadcrumb" className="mb-4 text-xs text-neutral-500">
          <Link to="/" className="hover:text-neutral-900 hover:underline">
            Home
          </Link>
          <span className="mx-2">/</span>
          <span className="font-medium text-neutral-800">Buying Guides</span>
        </nav>

        <header className="max-w-2xl border-b border-neutral-200 pb-8">
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#9A7418]">
            <BookOpen className="h-3.5 w-3.5" />
            Mixly Editorial Guides
          </p>
          <h1 className="mt-2 font-editorial text-3xl sm:text-5xl font-normal tracking-wide text-neutral-950">
            Buying Guides &amp; Leather Care
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-neutral-600">
            Practical guides written for Pakistani shoppers — from verifying genuine leather and picking the right wallet dimensions to protecting accessories in Karachi’s humidity.
          </p>
        </header>

        <section className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
          {BLOG_POSTS.map((post) => (
            <article
              key={post.slug}
              className="group flex flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white transition hover:border-[#D3AB34]"
            >
              <Link to={`/blog/${post.slug}`} className="aspect-[4/3] overflow-hidden bg-neutral-50">
                <img
                  src={toSizedMediaUrl(post.featuredImage, 640)}
                  alt={post.featuredImageAlt}
                  width={640}
                  height={480}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-contain p-3 transition-transform duration-500 group-hover:scale-105"
                />
              </Link>
              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.16em] text-[#9A7418]">
                  <span className="font-semibold">{post.category}</span>
                  <span className="inline-flex items-center gap-1 text-neutral-500">
                    <Clock className="h-3 w-3" />
                    {post.readingTime}
                  </span>
                </div>
                <h2 className="mt-2 font-editorial text-xl leading-snug text-neutral-950 group-hover:text-[#9A7418]">
                  <Link to={`/blog/${post.slug}`}>{post.title}</Link>
                </h2>
                <p className="mt-2 flex-1 text-xs sm:text-sm leading-relaxed text-neutral-600">
                  {post.excerpt}
                </p>
                <Link
                  to={`/blog/${post.slug}`}
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-neutral-950 hover:text-[#9A7418]"
                >
                  <span>Read Guide</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </section>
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
