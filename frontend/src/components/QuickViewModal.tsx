import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { addToCart } from '../services/api';
import type { Product } from '../types/hero';
import { FormattedDescription } from './FormattedDescription';

interface QuickViewModalProps {
  product: Product | null;
  onClose: () => void;
  onAddedToBag?: () => void;
}

export function QuickViewModal({ product, onClose, onAddedToBag }: QuickViewModalProps) {
  const [selectedColorId, setSelectedColorId] = useState<number | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [imgIdx, setImgIdx] = useState(0);
  const [adding, setAdding] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);

  useEffect(() => {
    if (!product) return;
    const activeColors = product.colors.filter((c) => c.is_active);
    const firstColor = activeColors.find((c) => c.images.length > 0) || activeColors[0] || null;
    setSelectedColorId(firstColor ? firstColor.id : null);
    setImgIdx(0);
    setCartError(null);

    const firstInStockVariant = product.variants.find(
      (v) => v.is_active && v.is_in_stock && (!firstColor || v.color_id === firstColor.id)
    );
    setSelectedSize(firstInStockVariant?.size_name || product.sizes[0] || '');
  }, [product]);

  if (!product) return null;

  const activeColors = product.colors.filter((c) => c.is_active);
  const selectedColor = activeColors.find((c) => c.id === selectedColorId) || activeColors[0] || null;
  const images =
    selectedColor && selectedColor.images.length > 0 ? selectedColor.images : product.images;
  const activeImage = images[imgIdx] || images[0];

  const colorVariants = product.variants.filter(
    (v) => v.is_active && (!selectedColor || v.color_id === selectedColor.id)
  );
  const activeVariant =
    colorVariants.find((v) => v.size_name === selectedSize) || colorVariants[0] || null;

  const displayPrice = activeVariant ? activeVariant.effective_price : product.price;
  const displayCompareAt =
    activeVariant && activeVariant.sale_price !== null && activeVariant.regular_price > activeVariant.sale_price
      ? activeVariant.regular_price
      : product.compare_at_price;
  const isAvailable = activeVariant ? activeVariant.is_in_stock : product.is_in_stock;

  const handleAdd = async () => {
    if (!activeVariant) return;
    setAdding(true);
    setCartError(null);
    try {
      await addToCart(activeVariant.id, 1);
      onAddedToBag?.();
      onClose();
    } catch (err: unknown) {
      setCartError(err instanceof Error ? err.message : 'Unable to add item.');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="relative grid max-h-[90vh] w-full max-w-4xl grid-cols-1 overflow-y-auto bg-white text-neutral-900 shadow-2xl md:grid-cols-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Quick View"
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-neutral-700 hover:text-black cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Left: Color-Specific Gallery */}
        <div className="relative aspect-square w-full bg-neutral-50">
          {activeImage && (
            <img
              src={activeImage.image_url}
              alt={activeImage.alt_text || product.name}
              className="h-full w-full object-cover"
            />
          )}

          {images.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                onClick={() => setImgIdx((i) => (i - 1 + images.length) % images.length)}
                className="absolute left-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-neutral-900 shadow cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next image"
                onClick={() => setImgIdx((i) => (i + 1) % images.length)}
                className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-neutral-900 shadow cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </>
          )}
        </div>

        {/* Right: Variant Selection & Info */}
        <div className="flex flex-col justify-between p-6 sm:p-8">
          <div className="space-y-4">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.18em] text-neutral-500">
              <span>{activeVariant?.sku || product.product_code}</span>
              <span className={isAvailable ? 'text-[#9A7418]' : 'text-red-600'}>
                {isAvailable
                  ? activeVariant && activeVariant.stock_quantity <= 3
                    ? `Low Stock (${activeVariant.stock_quantity} left)`
                    : 'In Stock'
                  : 'Out of Stock'}
              </span>
            </div>

            <h2 className="font-editorial text-2xl sm:text-3xl text-neutral-900">
              {product.name}
            </h2>

            {product.subtitle && (
              <p className="text-[11px] uppercase tracking-[0.18em] text-neutral-500">
                {product.subtitle}
              </p>
            )}

            <div className="flex items-center gap-3 text-lg">
              <span className="font-semibold">PKR {displayPrice.toLocaleString()}</span>
              {displayCompareAt && displayCompareAt > displayPrice && (
                <span className="text-sm text-neutral-400 line-through">
                  PKR {displayCompareAt.toLocaleString()}
                </span>
              )}
            </div>

            {product.description && (
              <div className="max-h-44 overflow-y-auto pr-1">
                <FormattedDescription text={product.description} className="text-xs sm:text-sm" />
              </div>
            )}

            {/* Color Swatches */}
            {activeColors.length > 0 && (
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-700">
                  Color: <span className="font-normal">{selectedColor?.name}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {activeColors.map((c) => {
                    const isSel = selectedColor?.id === c.id;
                    const thumbUrl = c.images[0]?.image_url;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setSelectedColorId(c.id);
                          setImgIdx(0);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-xs cursor-pointer ${
                          isSel
                            ? 'border-neutral-950 bg-neutral-950 text-white'
                            : 'border-neutral-300 text-neutral-800 hover:border-neutral-900'
                        }`}
                      >
                        {thumbUrl ? (
                          <img
                            src={thumbUrl}
                            alt={c.name}
                            className="h-5 w-5 rounded-full object-cover border border-neutral-300"
                          />
                        ) : (
                          <span
                            className="h-4 w-4 rounded-full border border-neutral-300"
                            style={{ backgroundColor: c.hex }}
                          />
                        )}
                        <span className="pr-1">{c.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Size / Option Selector */}
            {colorVariants.some((v) => v.size_name.toLowerCase() !== 'default') && (
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-700">
                  Size
                </p>
                <div className="flex flex-wrap gap-2">
                  {colorVariants.map((v) => {
                    const isSel = activeVariant?.id === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        disabled={!v.is_in_stock}
                        onClick={() => setSelectedSize(v.size_name)}
                        className={`border px-3 py-1.5 text-xs uppercase ${
                          !v.is_in_stock
                            ? 'border-neutral-200 text-neutral-300 line-through cursor-not-allowed'
                            : isSel
                            ? 'border-neutral-900 bg-neutral-900 text-white cursor-pointer'
                            : 'border-neutral-300 text-neutral-800 hover:border-neutral-900 cursor-pointer'
                        }`}
                      >
                        {v.size_name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {cartError && (
              <p className="text-xs text-red-600">{cartError}</p>
            )}
          </div>

          <div className="mt-8 flex flex-col gap-2.5">
            <button
              type="button"
              disabled={!isAvailable || adding || !activeVariant}
              onClick={handleAdd}
              className="w-full bg-neutral-900 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-white hover:bg-black disabled:opacity-40 cursor-pointer"
            >
              {adding
                ? 'Adding...'
                : isAvailable
                ? 'Add to Shopping Bag'
                : 'Out of Stock'}
            </button>

            <Link
              to={`/products/${product.slug}`}
              onClick={onClose}
              className="block w-full border border-neutral-900 py-3 text-center text-xs font-semibold uppercase tracking-[0.2em] text-neutral-900 hover:bg-neutral-50"
            >
              View Full Product Details →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
