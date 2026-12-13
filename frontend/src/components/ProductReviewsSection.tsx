import { CheckCircle2, Minus, Plus, Star, ThumbsUp, Upload, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  markReviewHelpful,
  submitProductReview,
  uploadReviewImage,
} from '../services/api';
import type { ProductReview, ReviewSummary } from '../types/hero';

interface ProductReviewsSectionProps {
  productSlug: string;
  productName: string;
  summary: ReviewSummary;
  reviews: ProductReview[];
  sort: string;
  onSortChange: (nextSort: string) => void;
  onHelpfulUpdated: (reviewId: number, nextCount: number) => void;
  isOpen: boolean;
  onToggleOpen: () => void;
}

export function StarRow({ rating, size = 'sm' }: { rating: number; size?: 'sm' | 'md' }) {
  const cls = size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5';
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${cls} ${
            star <= Math.round(rating)
              ? 'fill-amber-500 text-amber-500'
              : 'fill-neutral-200 text-neutral-200'
          }`}
        />
      ))}
    </div>
  );
}

export function ProductReviewsSection({
  productSlug,
  productName,
  summary,
  reviews,
  sort,
  onSortChange,
  onHelpfulUpdated,
  isOpen,
  onToggleOpen,
}: ProductReviewsSectionProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewBody, setReviewBody] = useState('');
  const [reviewImages, setReviewImages] = useState<string[]>([]);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitMsg, setSubmitMsg] = useState<string | null>(null);
  const [submitErr, setSubmitErr] = useState<string | null>(null);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingImg(true);
    setSubmitErr(null);
    try {
      for (const file of Array.from(files).slice(0, 4 - reviewImages.length)) {
        const res = await uploadReviewImage(file);
        setReviewImages((prev) => [...prev, res.url]);
      }
    } catch (err: unknown) {
      setSubmitErr(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitErr(null);
    setSubmitMsg(null);
    try {
      const res = await submitProductReview(productSlug, {
        customer_name: customerName.trim(),
        customer_email: customerEmail.trim(),
        rating,
        review_title: reviewTitle.trim(),
        review_body: reviewBody.trim(),
        review_images: reviewImages,
      });
      setSubmitMsg(res.message);
      setCustomerName('');
      setCustomerEmail('');
      setRating(5);
      setReviewTitle('');
      setReviewBody('');
      setReviewImages([]);
      setFormOpen(false);
    } catch (err: unknown) {
      setSubmitErr(err instanceof Error ? err.message : 'Unable to submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleHelpful = async (reviewId: number) => {
    try {
      const res = await markReviewHelpful(productSlug, reviewId);
      onHelpfulUpdated(res.id, res.helpful_count);
    } catch {
      // Ignore
    }
  };

  return (
    <section
      id="customer-reviews"
      aria-label="Customer Reviews"
      className="mt-12"
    >
      {/* Sleek Collapsible Reviews Accordion Bar (with dark square + / - button) */}
      <div className="border border-neutral-300 bg-neutral-100/80">
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={isOpen}
          className="flex w-full items-center justify-between pl-5 text-left cursor-pointer"
        >
          <div className="flex items-center gap-3 py-3">
            <span className="text-sm font-medium text-neutral-900">
              Reviews {summary.totalApproved > 0 ? `(${summary.totalApproved})` : ''}
            </span>
            {summary.totalApproved > 0 && (
              <div className="hidden sm:flex items-center gap-1.5">
                <StarRow rating={summary.averageRating} />
                <span className="text-xs text-neutral-600">{summary.averageRating}/5</span>
              </div>
            )}
          </div>

          <span className="flex h-11 w-11 shrink-0 items-center justify-center bg-neutral-900 text-white transition hover:bg-black">
            {isOpen ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          </span>
        </button>
      </div>

      {isOpen && (
        <div className="border border-t-0 border-neutral-300 bg-white p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-editorial text-2xl sm:text-3xl text-neutral-950">
                Customer Reviews
              </h2>
              <p className="mt-1 text-xs text-neutral-500">
                Verified customer feedback for {productName}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setFormOpen((v) => !v)}
              className="border border-neutral-950 bg-neutral-950 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-white transition hover:bg-black cursor-pointer"
            >
              {formOpen ? 'Cancel Review' : 'Write a Review'}
            </button>
          </div>

      {submitMsg && (
        <div
          role="status"
          className="mt-5 border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs text-emerald-800"
        >
          {submitMsg}
        </div>
      )}

      {/* Summary & Star Breakdown */}
      <div className="mt-8 grid grid-cols-1 gap-8 border border-neutral-200 bg-neutral-50/60 p-6 md:grid-cols-12">
        <div className="flex flex-col items-center justify-center border-b border-neutral-200 pb-6 md:col-span-4 md:border-b-0 md:border-r md:pb-0">
          <p className="text-4xl font-semibold text-neutral-950 tabular-nums">
            {summary.totalApproved > 0 ? summary.averageRating.toFixed(1) : '—'}
          </p>
          <div className="mt-2">
            <StarRow rating={summary.averageRating} size="md" />
          </div>
          <p className="mt-2 text-xs text-neutral-600">
            Based on {summary.totalApproved} approved{' '}
            {summary.totalApproved === 1 ? 'review' : 'reviews'}
          </p>
        </div>

        <div className="space-y-2 md:col-span-8">
          {([5, 4, 3, 2, 1] as const).map((star) => {
            const count = summary.breakdown[star] || 0;
            const pct =
              summary.totalApproved > 0
                ? Math.round((count / summary.totalApproved) * 100)
                : 0;
            return (
              <div key={star} className="flex items-center gap-3 text-xs">
                <span className="w-12 text-neutral-700">{star} Star</span>
                <div className="h-2 flex-1 overflow-hidden bg-neutral-200">
                  <div
                    className="h-full bg-amber-500 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-10 text-right tabular-nums text-neutral-500">{count}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Write a Review Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 space-y-4 border border-neutral-300 bg-white p-6"
        >
          <h3 className="font-editorial text-xl text-neutral-950">Write Your Review</h3>
          {submitErr && (
            <div className="border border-red-300 bg-red-50 px-4 py-2.5 text-xs text-red-700">
              {submitErr}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-wider text-neutral-600">
                Your Name *
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Ayesha Khan"
                className="w-full border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-wider text-neutral-600">
                Email Address * (kept private)
              </label>
              <input
                type="email"
                required
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] uppercase tracking-wider text-neutral-600">
              Rating *
            </label>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`Rate ${star} stars`}
                  className="p-0.5 cursor-pointer"
                >
                  <Star
                    className={`h-6 w-6 ${
                      star <= rating
                        ? 'fill-amber-500 text-amber-500'
                        : 'fill-neutral-200 text-neutral-200'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] uppercase tracking-wider text-neutral-600">
              Review Title *
            </label>
            <input
              type="text"
              required
              value={reviewTitle}
              onChange={(e) => setReviewTitle(e.target.value)}
              placeholder="Summarize your experience"
              className="w-full border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] uppercase tracking-wider text-neutral-600">
              Review Details *
            </label>
            <textarea
              rows={3}
              required
              value={reviewBody}
              onChange={(e) => setReviewBody(e.target.value)}
              placeholder="Share details on fabric quality, fit, and craftsmanship..."
              className="w-full border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 border border-neutral-300 px-3 py-1.5 text-xs hover:border-neutral-950 cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                {uploadingImg ? 'Uploading...' : 'Add Photos (Optional)'}
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  disabled={uploadingImg || reviewImages.length >= 4}
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
              <span className="text-[11px] text-neutral-400">Up to 4 images</span>
            </div>

            {reviewImages.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {reviewImages.map((url, idx) => (
                  <div key={url} className="relative h-16 w-16 border border-neutral-200">
                    <img src={url} alt={`Review upload ${idx + 1}`} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setReviewImages((p) => p.filter((_, i) => i !== idx))}
                      className="absolute -right-1.5 -top-1.5 rounded-full bg-neutral-900 p-0.5 text-white cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting || uploadingImg}
            className="bg-neutral-950 px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-white hover:bg-black disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Submitting...' : 'Submit Review'}
          </button>
        </form>
      )}

      {/* Sort & Reviews List */}
      <div className="mt-8">
        <div className="mb-4 flex items-center justify-between border-b border-neutral-200 pb-3">
          <span className="text-xs font-medium uppercase tracking-wider text-neutral-600">
            {reviews.length} {reviews.length === 1 ? 'Review' : 'Reviews'}
          </span>
          <select
            aria-label="Sort reviews"
            value={sort}
            onChange={(e) => onSortChange(e.target.value)}
            className="border border-neutral-300 bg-white px-3 py-1.5 text-xs text-neutral-800 focus:border-neutral-950 focus:outline-none cursor-pointer"
          >
            <option value="recent">Most Recent</option>
            <option value="highest">Highest Rating</option>
            <option value="lowest">Lowest Rating</option>
            <option value="helpful">Most Helpful</option>
          </select>
        </div>

        {reviews.length === 0 ? (
          <p className="py-10 text-center text-sm text-neutral-500">
            No approved reviews yet. Be the first to review this product.
          </p>
        ) : (
          <div className="divide-y divide-neutral-200">
            {reviews.map((r) => (
              <article key={r.id} className="py-6 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <StarRow rating={r.rating} />
                    <span className="text-sm font-semibold text-neutral-900">
                      {r.review_title}
                    </span>
                  </div>
                  <span className="text-xs text-neutral-400">
                    {new Date(r.created_at).toLocaleDateString()}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-xs text-neutral-600">
                  <span className="font-medium text-neutral-800">{r.customer_name}</span>
                  {r.verified_purchase && (
                    <span className="inline-flex items-center gap-1 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" />
                      Verified Purchase
                    </span>
                  )}
                </div>

                <p className="text-sm leading-relaxed text-neutral-700">{r.review_body}</p>

                {r.review_images.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {r.review_images.map((imgUrl, idx) => (
                      <img
                        key={idx}
                        src={imgUrl}
                        alt={`Customer photo ${idx + 1}`}
                        className="h-20 w-20 border border-neutral-200 object-cover"
                      />
                    ))}
                  </div>
                )}

                {r.admin_reply && (
                  <div className="mt-2 border-l-2 border-neutral-900 bg-neutral-50 px-4 py-2.5 text-xs text-neutral-700">
                    <p className="font-semibold text-neutral-900">Response from Hania Clothing Co.</p>
                    <p className="mt-1">{r.admin_reply}</p>
                  </div>
                )}

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => handleHelpful(r.id)}
                    className="inline-flex items-center gap-1.5 text-xs text-neutral-500 hover:text-neutral-900 cursor-pointer"
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                    Helpful ({r.helpful_count})
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
        </div>
      )}
    </section>
  );
}
