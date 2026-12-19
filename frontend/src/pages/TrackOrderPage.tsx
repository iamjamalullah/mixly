import { CheckCircle2, Clock, Package, Search, Truck, XCircle } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CollectionHeader } from '../components/CollectionHeader';
import { FooterSection } from '../components/FooterSection';
import { SeoHead } from '../components/SeoHead';
import { fetchPublicFooter, trackOrder } from '../services/api';
import type { FooterSettings, OrderRecord } from '../types/hero';

const TIMELINE_STAGES = [
  { key: 'pending', label: 'Order Placed' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'processing', label: 'Processing' },
  { key: 'packed', label: 'Packed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'in_transit', label: 'In Transit' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
];

export function TrackOrderPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const [query, setQuery] = useState(initialQuery);
  const [footer, setFooter] = useState<FooterSettings | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<Partial<OrderRecord> | null>(null);

  const runLookup = async (qVal: string) => {
    const clean = qVal.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const res = await trackOrder(clean);
      setOrder(res);
    } catch (err: unknown) {
      setOrder(null);
      setError(err instanceof Error ? err.message : 'Order not found.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = 'Track Your Order | Mixly';
    fetchPublicFooter().then(setFooter).catch(() => {});
    if (initialQuery) {
      runLookup(initialQuery);
    }
  }, [initialQuery]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearchParams({ q: query.trim() });
    runLookup(query.trim());
  };

  const currentStageIdx = order?.status
    ? TIMELINE_STAGES.findIndex((s) => s.key === order.status)
    : -1;
  const isTerminalNegative =
    order?.status === 'cancelled' ||
    order?.status === 'returned' ||
    order?.status === 'failed_delivery';

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900">
      <SeoHead
        title="Track Your Order | Mixly Pakistan"
        description="Track your Mixly Pakistan order status."
        canonicalPath="/track-order"
        robots="noindex, nofollow"
      />
      <CollectionHeader logoUrl={footer?.logo_url} />

      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-8">
        <div className="text-center mb-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-neutral-500">
            Live Dispatch Status
          </p>
          <h1 className="mt-2 font-editorial text-3xl sm:text-4xl text-neutral-950">
            Track Your Order
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-neutral-500">
            Enter your Order Number (e.g. SS-2026-000001), Tracking Token, or Mobile Number.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mx-auto mb-10 flex max-w-xl gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              required
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="SS-2026-000001 or 0300-1234567"
              className="w-full border border-neutral-300 bg-white py-3 pl-10 pr-4 text-sm focus:border-neutral-950 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="bg-neutral-950 px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-white hover:bg-neutral-800 cursor-pointer"
          >
            {loading ? 'Searching...' : 'Track'}
          </button>
        </form>

        {error && (
          <div className="mx-auto max-w-xl border border-red-300 bg-red-50 p-4 text-center text-xs text-red-700">
            {error}
          </div>
        )}

        {order && (
          <div className="border border-neutral-200 bg-white p-6 sm:p-8 space-y-8 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 pb-5">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-neutral-500">Order Number</p>
                <h2 className="font-mono text-xl font-bold text-neutral-950">
                  {order.order_number}
                </h2>
                <p className="mt-1 text-xs text-neutral-500">
                  {order.customer_name} · {order.city}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!order.is_active && (
                  <span className="border border-amber-300 bg-amber-50 px-3 py-1 text-[11px] font-semibold uppercase text-amber-800">
                    Deactivated / On Hold
                  </span>
                )}
                <span
                  className={`px-3 py-1 text-[11px] font-semibold uppercase tracking-wider ${
                    isTerminalNegative
                      ? 'bg-red-100 text-red-700'
                      : order.status === 'delivered'
                      ? 'bg-[#FDF8EC] text-[#8E6A12] border border-[#D3AB34]/40'
                      : 'bg-neutral-900 text-white'
                  }`}
                >
                  {String(order.status).replace(/_/g, ' ')}
                </span>
              </div>
            </div>

            {/* Courier & Tracking Info */}
            {(order.tracking_number || order.delivery_courier) && (
              <div className="grid grid-cols-1 gap-4 border border-neutral-200 bg-neutral-50 p-4 text-xs sm:grid-cols-3">
                <div>
                  <span className="text-neutral-500">Courier</span>
                  <p className="mt-0.5 font-semibold text-neutral-900">
                    {order.delivery_courier || 'Manual Dispatch'}
                  </p>
                </div>
                <div>
                  <span className="text-neutral-500">Courier Tracking #</span>
                  <p className="mt-0.5 font-mono font-semibold text-neutral-900">
                    {order.tracking_number || 'Pending Dispatch'}
                  </p>
                </div>
                <div>
                  <span className="text-neutral-500">COD Balance Due</span>
                  <p className="mt-0.5 font-semibold text-neutral-900">
                    PKR {(order.cod_balance ?? 0).toLocaleString()}
                  </p>
                </div>
              </div>
            )}

            {/* Visual Stage Progress */}
            {isTerminalNegative ? (
              <div className="flex items-center gap-3 border border-red-200 bg-red-50 p-4 text-xs text-red-800">
                <XCircle className="h-5 w-5 shrink-0" />
                <span>
                  This order is currently marked as{' '}
                  <strong className="uppercase">{String(order.status).replace(/_/g, ' ')}</strong>.
                </span>
              </div>
            ) : (
              <div>
                <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-neutral-600">
                  Live Progress
                </h3>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {TIMELINE_STAGES.map((stage, idx) => {
                    const reached = currentStageIdx >= idx;
                    return (
                      <div
                        key={stage.key}
                        className={`flex items-center gap-2 border p-2.5 text-xs ${
                          reached
                            ? 'border-[#C99E2C] bg-[#FDF8EC] text-[#7C5C10] font-semibold'
                            : 'border-neutral-200 text-neutral-400'
                        }`}
                      >
                        {reached ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#C99E2C]" />
                        ) : idx === 4 ? (
                          <Truck className="h-4 w-4 shrink-0" />
                        ) : idx === 0 ? (
                          <Package className="h-4 w-4 shrink-0" />
                        ) : (
                          <Clock className="h-4 w-4 shrink-0" />
                        )}
                        <span className="truncate">{stage.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Status History Log */}
            {order.status_history && order.status_history.length > 0 && (
              <div>
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-neutral-600">
                  Updates Timeline
                </h3>
                <ul className="space-y-2 border-l-2 border-neutral-200 pl-4 text-xs">
                  {[...order.status_history].reverse().map((h, i) => (
                    <li key={i} className="space-y-0.5">
                      <p className="font-semibold uppercase text-neutral-900">
                        {h.status.replace(/_/g, ' ')}
                      </p>
                      <p className="text-neutral-600">{h.note}</p>
                      <p className="text-[11px] text-neutral-400">
                        {new Date(h.timestamp).toLocaleString()}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Items Snapshot */}
            {order.items && order.items.length > 0 && (
              <div className="border-t border-neutral-200 pt-5">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-neutral-600">
                  Ordered Items
                </h3>
                <div className="divide-y divide-neutral-100">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-4 py-2.5 text-xs">
                      <div className="flex items-center gap-3">
                        {item.image_url && (
                          <img
                            src={item.image_url}
                            alt={item.product_name}
                            className="h-12 w-10 border border-neutral-200 object-contain"
                          />
                        )}
                        <div>
                          <p className="font-medium text-neutral-900">{item.product_name}</p>
                          <p className="text-[11px] text-neutral-500">
                            {item.sku} · Qty {item.quantity}
                          </p>
                        </div>
                      </div>
                      <span className="font-semibold tabular-nums">
                        PKR {item.line_total.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {footer && <FooterSection footer={footer} />}
    </div>
  );
}
