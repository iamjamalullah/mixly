import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { BlogRelatedProduct } from '../data/blogs';
import { toSizedMediaUrl } from '../utils/imageUrl';

interface RelatedProductCardProps {
  product: BlogRelatedProduct;
}

export function RelatedProductCard({ product }: RelatedProductCardProps) {
  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 rounded-2xl border border-[#D3AB34]/35 bg-[#FAF8F4] p-4 transition hover:border-[#B3881E]">
      <Link
        to={`/products/${product.slug}`}
        className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-neutral-200 bg-white"
      >
        <img
          src={toSizedMediaUrl(product.imageUrl, 200)}
          alt={product.title}
          width={96}
          height={96}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-contain"
        />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#9A7418]">
          Mixly Featured Pick
        </p>
        <Link
          to={`/products/${product.slug}`}
          className="mt-0.5 block font-editorial text-lg text-neutral-950 hover:text-[#9A7418]"
        >
          {product.title}
        </Link>
        <p className="mt-0.5 text-xs text-neutral-600">{product.subtitle}</p>
        <p className="mt-1 text-sm font-semibold text-neutral-950">{product.priceLabel}</p>
      </div>
      <Link
        to={`/products/${product.slug}`}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#181615] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-[#9A7418]"
      >
        <span>{product.ctaLabel}</span>
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}
