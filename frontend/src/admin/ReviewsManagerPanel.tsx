import {
  Check,
  Eye,
  MessageSquare,
  Search,
  Star,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  bulkModerateReviews,
  deleteAdminReview,
  fetchAdminProducts,
  fetchAdminReviews,
  moderateAdminReview,
} from '../services/api';
import type { AdminProductReview, Product } from '../types/hero';

export function ReviewsManagerPanel() {
  const [reviews, setReviews] = useState<AdminProductReview[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    averageRating: 0,
  });

  const [statusFilter, setStatusFilter] = useState('');
  const [ratingFilter, setRatingFilter] = useState('');
  const [productFilter, setProductFilter] = useState('');
  const [searchQ, setSearchQ] = useState('');

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [inspecting, setInspecting] = useState<AdminProductReview | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editBody, setEditBody] = useState('');
  const [editReply, setEditReply] = useState('');
  const [editStatus, setEditStatus] = useState<'pending' | 'approved' | 'rejected'>('pending');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminReviews({
        status: statusFilter,
        rating: ratingFilter,
        productId: productFilter,
        q: searchQ,
      });
      setReviews(res.reviews);
      setStats(res.stats);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load reviews.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, ratingFilter, productFilter, searchQ]);

  useEffect(() => {
    fetchAdminProducts().then(setProducts).catch(() => {});
  }, []);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const openInspect = (r: AdminProductReview) => {
    setInspecting(r);
    setEditTitle(r.review_title);
    setEditBody(r.review_body);
    setEditReply(r.admin_reply);
    setEditStatus(r.status);
  };

  const handleQuickModerate = async (id: number, status: 'approved' | 'rejected') => {
    try {
      await moderateAdminReview(id, { status });
      setSuccess(`Review #${id} marked as ${status}.`);
      await loadReviews();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Moderation failed.');
    }
  };

  const handleBulk = async (status: 'approved' | 'rejected') => {
    if (selectedIds.length === 0) return;
    try {
      await bulkModerateReviews(selectedIds, status);
      setSelectedIds([]);
      setSuccess(`${selectedIds.length} review(s) marked as ${status}.`);
      await loadReviews();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Bulk action failed.');
    }
  };

  const handleSaveModal = async () => {
    if (!inspecting) return;
    try {
      await moderateAdminReview(inspecting.id, {
        status: editStatus,
        review_title: editTitle,
        review_body: editBody,
        admin_reply: editReply,
      });
      setInspecting(null);
      setSuccess(`Review #${inspecting.id} updated.`);
      await loadReviews();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm(`Permanently delete review #${id}?`)) return;
    try {
      await deleteAdminReview(id);
      setSuccess(`Review #${id} deleted.`);
      await loadReviews();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-editorial text-2xl text-white">Product Reviews Moderation</h2>
        <p className="text-xs text-neutral-400">
          Approve, reject, reply, and audit customer reviews before they appear publicly
        </p>
      </div>

      {/* Stats Dashboard */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="border border-neutral-800 bg-neutral-900/50 p-4">
          <p className="text-[10px] uppercase tracking-wider text-neutral-400">Total Reviews</p>
          <p className="mt-1 text-2xl font-semibold text-white">{stats.total}</p>
        </div>
        <div className="border border-neutral-800 bg-neutral-900/50 p-4">
          <p className="text-[10px] uppercase tracking-wider text-amber-400">Pending</p>
          <p className="mt-1 text-2xl font-semibold text-amber-300">{stats.pending}</p>
        </div>
        <div className="border border-neutral-800 bg-neutral-900/50 p-4">
          <p className="text-[10px] uppercase tracking-wider text-emerald-400">Approved</p>
          <p className="mt-1 text-2xl font-semibold text-emerald-300">{stats.approved}</p>
        </div>
        <div className="border border-neutral-800 bg-neutral-900/50 p-4">
          <p className="text-[10px] uppercase tracking-wider text-red-400">Rejected</p>
          <p className="mt-1 text-2xl font-semibold text-red-300">{stats.rejected}</p>
        </div>
        <div className="border border-neutral-800 bg-neutral-900/50 p-4">
          <p className="text-[10px] uppercase tracking-wider text-neutral-400">Avg Rating</p>
          <p className="mt-1 text-2xl font-semibold text-white">
            {stats.averageRating > 0 ? `${stats.averageRating} ★` : '—'}
          </p>
        </div>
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

      {/* Filters & Bulk Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-neutral-800 bg-neutral-900/40 p-4 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
            <input
              type="search"
              placeholder="Search customer or product..."
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              className="border border-neutral-700 bg-neutral-950 py-1.5 pl-8 pr-3 text-white focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-neutral-700 bg-neutral-950 px-2.5 py-1.5 text-white"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>

          <select
            value={ratingFilter}
            onChange={(e) => setRatingFilter(e.target.value)}
            className="border border-neutral-700 bg-neutral-950 px-2.5 py-1.5 text-white"
          >
            <option value="">All Ratings</option>
            {[5, 4, 3, 2, 1].map((r) => (
              <option key={r} value={r}>
                {r} Stars
              </option>
            ))}
          </select>

          <select
            value={productFilter}
            onChange={(e) => setProductFilter(e.target.value)}
            className="border border-neutral-700 bg-neutral-950 px-2.5 py-1.5 text-white"
          >
            <option value="">All Products</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.product_code} — {p.name}
              </option>
            ))}
          </select>
        </div>

        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleBulk('approved')}
              className="bg-emerald-600 px-3 py-1.5 font-semibold text-white cursor-pointer"
            >
              Bulk Approve ({selectedIds.length})
            </button>
            <button
              type="button"
              onClick={() => handleBulk('rejected')}
              className="bg-red-600 px-3 py-1.5 font-semibold text-white cursor-pointer"
            >
              Bulk Reject ({selectedIds.length})
            </button>
          </div>
        )}
      </div>

      {/* Reviews Table */}
      <div className="overflow-x-auto border border-neutral-800 bg-neutral-900/40">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-neutral-800 text-[10px] uppercase tracking-wider text-neutral-400">
              <th className="p-3">
                <input
                  type="checkbox"
                  checked={reviews.length > 0 && selectedIds.length === reviews.length}
                  onChange={(e) =>
                    setSelectedIds(e.target.checked ? reviews.map((r) => r.id) : [])
                  }
                  className="accent-white"
                />
              </th>
              <th className="p-3">ID</th>
              <th className="p-3">Product</th>
              <th className="p-3">Customer</th>
              <th className="p-3">Rating</th>
              <th className="p-3">Title</th>
              <th className="p-3">Date</th>
              <th className="p-3">Verified</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-800">
            {loading ? (
              <tr>
                <td colSpan={10} className="p-8 text-center text-neutral-400">
                  Loading reviews...
                </td>
              </tr>
            ) : reviews.length === 0 ? (
              <tr>
                <td colSpan={10} className="p-8 text-center text-neutral-400">
                  No reviews match your filters.
                </td>
              </tr>
            ) : (
              reviews.map((r) => (
                <tr key={r.id} className="hover:bg-neutral-900/70">
                  <td className="p-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(r.id)}
                      onChange={() =>
                        setSelectedIds((prev) =>
                          prev.includes(r.id) ? prev.filter((x) => x !== r.id) : [...prev, r.id]
                        )
                      }
                      className="accent-white"
                    />
                  </td>
                  <td className="p-3 tabular-nums text-neutral-400">#{r.id}</td>
                  <td className="p-3 font-medium text-white">{r.product_name}</td>
                  <td className="p-3 text-neutral-300">{r.customer_name}</td>
                  <td className="p-3">
                    <span className="inline-flex items-center gap-1 text-amber-400">
                      {r.rating} <Star className="h-3 w-3 fill-current" />
                    </span>
                  </td>
                  <td className="p-3 max-w-[180px] truncate text-neutral-200">
                    {r.review_title}
                  </td>
                  <td className="p-3 text-neutral-400">
                    {new Date(r.created_at).toLocaleDateString()}
                  </td>
                  <td className="p-3">
                    {r.verified_purchase ? (
                      <span className="text-emerald-400">Verified</span>
                    ) : (
                      <span className="text-neutral-500">Guest</span>
                    )}
                  </td>
                  <td className="p-3">
                    <span
                      className={`inline-block px-2 py-0.5 text-[10px] uppercase tracking-wider border ${
                        r.status === 'approved'
                          ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                          : r.status === 'rejected'
                          ? 'border-red-500/30 bg-red-500/15 text-red-300'
                          : 'border-amber-500/30 bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        title="Approve"
                        onClick={() => handleQuickModerate(r.id, 'approved')}
                        className="p-1.5 text-emerald-400 hover:bg-neutral-800 cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Reject"
                        onClick={() => handleQuickModerate(r.id, 'rejected')}
                        className="p-1.5 text-amber-400 hover:bg-neutral-800 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Inspect / Reply"
                        onClick={() => openInspect(r)}
                        className="p-1.5 text-neutral-300 hover:bg-neutral-800 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Delete"
                        onClick={() => handleDelete(r.id)}
                        className="p-1.5 text-red-400 hover:bg-neutral-800 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Inspect / Moderate / Reply Modal */}
      {inspecting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden border border-neutral-800 bg-neutral-950 text-neutral-100">
            <div className="flex items-center justify-between border-b border-neutral-800 px-6 py-4">
              <h3 className="font-editorial text-2xl text-white">
                Moderate Review #{inspecting.id}
              </h3>
              <button
                type="button"
                onClick={() => setInspecting(null)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto p-6 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 pb-3 text-neutral-400">
                <span>
                  Product: <strong className="text-white">{inspecting.product_name}</strong>
                </span>
                <span>
                  Customer: <strong className="text-white">{inspecting.customer_name}</strong> (
                  {inspecting.customer_email})
                </span>
              </div>

              <div>
                <label className="mb-1 block uppercase tracking-wider text-neutral-400">
                  Moderation Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) =>
                    setEditStatus(e.target.value as 'pending' | 'approved' | 'rejected')
                  }
                  className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
                >
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block uppercase tracking-wider text-neutral-400">
                  Review Title
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="mb-1 block uppercase tracking-wider text-neutral-400">
                  Review Body
                </label>
                <textarea
                  rows={3}
                  value={editBody}
                  onChange={(e) => setEditBody(e.target.value)}
                  className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
                />
              </div>

              {inspecting.review_images.length > 0 && (
                <div>
                  <p className="mb-2 uppercase tracking-wider text-neutral-400">Uploaded Photos</p>
                  <div className="flex flex-wrap gap-2">
                    {inspecting.review_images.map((url, idx) => (
                      <img
                        key={idx}
                        src={url}
                        alt={`Review upload ${idx + 1}`}
                        className="h-20 w-20 border border-neutral-800 object-cover"
                      />
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 flex items-center gap-1.5 uppercase tracking-wider text-neutral-400">
                  <MessageSquare className="h-3.5 w-3.5" /> Store Reply
                </label>
                <textarea
                  rows={2}
                  value={editReply}
                  onChange={(e) => setEditReply(e.target.value)}
                  placeholder="Write an official store response..."
                  className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setInspecting(null)}
                  className="border border-neutral-700 px-4 py-2 uppercase tracking-wider text-neutral-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveModal}
                  className="bg-white px-5 py-2 font-semibold uppercase tracking-wider text-neutral-950 cursor-pointer"
                >
                  Save Moderation
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
