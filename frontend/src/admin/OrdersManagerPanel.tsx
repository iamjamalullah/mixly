import {
  ArrowUpDown,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Download,
  Eye,
  Filter,
  Globe,
  HelpCircle,
  Instagram,
  Megaphone,
  MessageCircle,
  PackageCheck,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  ShoppingBag,
  Trash2,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  bulkUpdateAdminOrders,
  deleteAdminOrder,
  fetchAdminOrders,
  updateAdminOrder,
} from '../services/api';
import type { AdminOrdersStats, OrderRecord } from '../types/hero';

const STATUS_OPTIONS = [
  'pending',
  'confirmed',
  'processing',
  'packed',
  'shipped',
  'in_transit',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'returned',
  'failed_delivery',
];

const COURIER_OPTIONS = ['Manual', 'PostEx', 'TCS', 'Leopards', 'Trax', 'M&P'];

const SOURCE_OPTIONS = [
  'Instagram',
  'Facebook',
  'Google',
  'Paid Ads',
  'Direct Traffic',
  'WhatsApp',
  'Unattributed',
] as const;

function formatStatusLabel(status: string): string {
  if (status === 'confirmed') return 'Approved';
  if (status === 'packed') return 'Ready Dispatch';
  return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case 'pending':
      return 'border-amber-200 bg-amber-50 text-amber-800';
    case 'confirmed':
      return 'border-blue-200 bg-blue-50 text-blue-800';
    case 'processing':
      return 'border-indigo-200 bg-indigo-50 text-indigo-800';
    case 'packed':
      return 'border-cyan-200 bg-cyan-50 text-cyan-800';
    case 'shipped':
    case 'in_transit':
    case 'out_for_delivery':
      return 'border-teal-200 bg-teal-50 text-teal-800';
    case 'delivered':
      return 'border-emerald-200 bg-emerald-50 text-emerald-800';
    case 'cancelled':
      return 'border-red-200 bg-red-50 text-red-700';
    case 'returned':
    case 'failed_delivery':
      return 'border-pink-200 bg-pink-50 text-pink-800';
    default:
      return 'border-slate-200 bg-slate-100 text-slate-700';
  }
}

export function OrdersManagerPanel() {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [stats, setStats] = useState<AdminOrdersStats | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState('all');
  const [dateRange, setDateRange] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [sortMode, setSortMode] = useState('newest');
  const [search, setSearch] = useState('');

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkStatus, setBulkStatus] = useState('confirmed');

  // Detail / Edit Modal
  const [detailOrder, setDetailOrder] = useState<OrderRecord | null>(null);
  const [editStatus, setEditStatus] = useState('pending');
  const [editActive, setEditActive] = useState(true);
  const [editCourier, setEditCourier] = useState('Manual');
  const [editTracking, setEditTracking] = useState('');
  const [editAmountPaid, setEditAmountPaid] = useState('0');
  const [editNotes, setEditNotes] = useState('');
  const [savingDetail, setSavingDetail] = useState(false);

  const loadOrders = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      else setSyncing(true);
      try {
        const res = await fetchAdminOrders({
          page,
          limit: 50,
          status: statusFilter,
          dateRange,
          payment: paymentFilter,
          source: sourceFilter,
          sort: sortMode,
          q: search,
        });
        setOrders(res.orders);
        setStats(res.stats);
        setTotalPages(res.pagination.totalPages);
        setLastSyncTime(
          new Date().toLocaleTimeString('en-PK', {
            hour12: false,
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }) + ' PKT'
        );
        setError(null);
      } catch (err: unknown) {
        if (!silent) {
          setError(err instanceof Error ? err.message : 'Failed to load orders.');
        }
      } finally {
        if (!silent) setLoading(false);
        setSyncing(false);
      }
    },
    [page, statusFilter, dateRange, paymentFilter, sourceFilter, sortMode, search]
  );

  useEffect(() => {
    loadOrders(false);
  }, [loadOrders]);

  // Live 12-second sync
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) loadOrders(true);
    }, 12000);
    return () => window.clearInterval(timer);
  }, [loadOrders]);

  const showToast = (msg: string) => {
    setSuccess(msg);
    window.setTimeout(() => setSuccess(null), 4000);
  };

  const openDetail = (order: OrderRecord) => {
    setDetailOrder(order);
    setEditStatus(order.status);
    setEditActive(order.is_active);
    setEditCourier(order.delivery_courier || 'Manual');
    setEditTracking(order.tracking_number || '');
    setEditAmountPaid(String(order.amount_paid ?? 0));
    setEditNotes(order.admin_notes || '');
  };

  const handleSaveDetail = async () => {
    if (!detailOrder) return;
    setSavingDetail(true);
    setError(null);
    try {
      const updated = await updateAdminOrder(detailOrder.id, {
        status: editStatus,
        is_active: editActive,
        delivery_courier: editCourier,
        tracking_number: editTracking.trim(),
        amount_paid: Number(editAmountPaid) || 0,
        admin_notes: editNotes.trim(),
      });
      setDetailOrder(updated);
      showToast(`Order ${updated.order_number} updated.`);
      await loadOrders(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update order.');
    } finally {
      setSavingDetail(false);
    }
  };

  const handleQuickApprove = async (order: OrderRecord) => {
    try {
      const updated = await updateAdminOrder(order.id, { status: 'confirmed' });
      showToast(`Order ${updated.order_number} approved!`);
      await loadOrders(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to approve order.');
    }
  };

  const handleDeleteOrder = async (order: OrderRecord) => {
    if (!window.confirm(`Permanently delete order ${order.order_number}?`)) return;
    try {
      await deleteAdminOrder(order.id);
      showToast(`Order ${order.order_number} deleted.`);
      await loadOrders(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete order.');
    }
  };

  const handleBulkApply = async () => {
    if (selectedIds.length === 0) return;
    try {
      await bulkUpdateAdminOrders(selectedIds, { status: bulkStatus });
      showToast(`Updated ${selectedIds.length} order(s) to "${formatStatusLabel(bulkStatus)}".`);
      setSelectedIds([]);
      await loadOrders(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Bulk update failed.');
    }
  };

  const exportCsv = () => {
    const header = [
      'Order #',
      'Date',
      'Customer',
      'Phone',
      'City',
      'Source',
      'Payment',
      'Status',
      'Courier',
      'Tracking #',
      'Total',
      'COD Balance',
    ].join(',');
    const rows = orders.map((o) =>
      [
        o.order_number,
        `"${new Date(o.created_at).toLocaleString()}"`,
        `"${o.customer_name.replace(/"/g, '""')}"`,
        o.customer_phone,
        `"${o.city}"`,
        `"${o.acquisition_source || 'Direct Traffic'}"`,
        o.payment_method,
        o.status,
        o.delivery_courier,
        o.tracking_number,
        o.total,
        o.cod_balance,
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `save-and-smile-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const printDispatchSlip = (o: OrderRecord) => {
    const win = window.open('', '_blank', 'width=820,height=920');
    if (!win) return;
    const itemRows = o.items
      .map(
        (it) =>
          `<tr>
            <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${it.product_name} <small style="color:#64748b">(${it.color_name}${it.design_name ? ' · ' + it.design_name : ''}${it.size_name ? ' · ' + it.size_name : ''})</small></td>
            <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-family:monospace;">${it.sku}</td>
            <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;">${it.quantity}</td>
            <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">Rs. ${it.line_total.toLocaleString()}</td>
          </tr>`
      )
      .join('');
    win.document.write(`
      <html><head><title>Dispatch Slip - ${o.order_number}</title></head>
      <body style="font-family:system-ui,-apple-system,sans-serif;padding:32px;color:#0f172a;max-width:760px;margin:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #134e38;padding-bottom:14px;margin-bottom:20px;">
          <div>
            <h1 style="margin:0;color:#134e38;font-size:24px;letter-spacing:1px;">SAVE &amp; SMILE</h1>
            <p style="margin:2px 0 0;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:1.5px;">Official Branded Dispatch Slip</p>
          </div>
          <div style="text-align:right;">
            <p style="margin:0;font-size:16px;font-weight:700;font-family:monospace;">${o.order_number}</p>
            <p style="margin:2px 0 0;font-size:11px;color:#64748b;">Token: ${o.tracking_token}</p>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin-bottom:20px;font-size:13px;">
          <div>
            <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;">Customer &amp; Destination</p>
            <p style="margin:0;font-weight:600;">${o.customer_name}</p>
            <p style="margin:3px 0;">Phone: ${o.customer_phone}</p>
            <p style="margin:3px 0;">${o.shipping_address}, <strong>${o.city}</strong></p>
          </div>
          <div>
            <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;">Dispatch &amp; Payment</p>
            <p style="margin:0;">Courier: <strong>${o.delivery_courier || 'Manual'}</strong> ${o.tracking_number ? `(${o.tracking_number})` : ''}</p>
            <p style="margin:3px 0;">Payment: ${o.payment_method}</p>
            <p style="margin:3px 0;font-size:15px;font-weight:700;color:#134e38;">COD Payable: Rs. ${o.cod_balance.toLocaleString()}</p>
          </div>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:13px;">
          <thead>
            <tr style="background:#f1f5f9;text-align:left;">
              <th style="padding:8px;">Product</th>
              <th style="padding:8px;">SKU</th>
              <th style="padding:8px;text-align:center;">Qty</th>
              <th style="padding:8px;text-align:right;">Amount</th>
            </tr>
          </thead>
          <tbody>${itemRows}</tbody>
        </table>
        <div style="margin-top:16px;text-align:right;font-size:13px;">
          <p style="margin:4px 0;">Subtotal: Rs. ${o.subtotal.toLocaleString()}</p>
          <p style="margin:4px 0;">Shipping: Rs. ${o.shipping_fee.toLocaleString()}</p>
          <p style="margin:4px 0;">Paid Advance: Rs. ${o.amount_paid.toLocaleString()}</p>
          <p style="margin:8px 0 0;font-size:17px;font-weight:700;color:#134e38;">Total COD Collect: Rs. ${o.cod_balance.toLocaleString()}</p>
        </div>
        <script>window.print();</script>
      </body></html>
    `);
    win.document.close();
  };

  const statusCards = [
    {
      key: 'all',
      label: 'TOTAL ORDERS',
      count: stats?.totalOrders ?? 0,
      className: 'border-emerald-300 bg-emerald-50/40 text-slate-900',
      icon: null,
    },
    {
      key: 'pending',
      label: 'PENDING',
      count: stats?.pendingOrders ?? 0,
      className: 'border-amber-200 bg-amber-50/50 text-amber-800',
      icon: Clock,
    },
    {
      key: 'confirmed',
      label: 'APPROVED',
      count: stats?.approvedOrders ?? 0,
      className: 'border-blue-200 bg-blue-50/50 text-blue-800',
      icon: CheckCircle2,
    },
    {
      key: 'processing',
      label: 'PROCESSING',
      count: stats?.processingOrders ?? 0,
      className: 'border-indigo-200 bg-indigo-50/50 text-indigo-800',
      icon: ShoppingBag,
    },
    {
      key: 'packed',
      label: 'READY DISP...',
      count: stats?.readyDispatchOrders ?? 0,
      className: 'border-cyan-200 bg-cyan-50/50 text-cyan-800',
      icon: PackageCheck,
    },
    {
      key: 'dispatched_group',
      label: 'DISPATCHED',
      count: stats?.dispatchedOrders ?? 0,
      className: 'border-teal-200 bg-teal-50/50 text-teal-800',
      icon: Truck,
    },
    {
      key: 'delivered',
      label: 'DELIVERED',
      count: stats?.deliveredOrders ?? 0,
      className: 'border-emerald-200 bg-emerald-50/50 text-emerald-800',
      icon: CheckCircle2,
    },
    {
      key: 'cancelled',
      label: 'CANCELLED',
      count: stats?.cancelledOrders ?? 0,
      className: 'border-red-200 bg-red-50/50 text-red-700',
      icon: XCircle,
    },
    {
      key: 'returned_group',
      label: 'RETURNED / ...',
      count: stats?.returnedOrders ?? 0,
      className: 'border-pink-200 bg-pink-50/50 text-pink-800',
      icon: RotateCcw,
    },
  ];

  const attributionMeta = [
    { key: 'Instagram', icon: Instagram, color: 'text-pink-600' },
    { key: 'Facebook', icon: Share2, color: 'text-blue-600' },
    { key: 'Google', icon: Globe, color: 'text-emerald-700' },
    { key: 'Paid Ads', icon: Megaphone, color: 'text-amber-600' },
    { key: 'Direct Traffic', icon: Compass, color: 'text-slate-600' },
    { key: 'WhatsApp', icon: MessageCircle, color: 'text-emerald-600' },
    { key: 'Unattributed', icon: HelpCircle, color: 'text-slate-400' },
  ];

  return (
    <div className="space-y-5 text-slate-900">
      {/* Top Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight text-slate-950 uppercase">
            Order Management &amp; Dispatch
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Review customer orders, approve, print branded dispatch slips, and track shipments in real-time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-700 shadow-2xs">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-medium">Live Database Connected</span>
            {lastSyncTime && (
              <span className="text-[11px] text-slate-400 tabular-nums">{lastSyncTime}</span>
            )}
          </div>

          <button
            type="button"
            onClick={() => loadOrders(true)}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-2xs hover:border-emerald-700 hover:text-emerald-800 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            Sync Live Orders
          </button>

          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-2xs hover:border-emerald-700 hover:text-emerald-800 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* 9 Status Summary Cards */}
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 lg:grid-cols-9">
        {statusCards.map((card) => {
          const Icon = card.icon;
          const active = statusFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => {
                setStatusFilter(card.key);
                setPage(1);
              }}
              className={`rounded-xl border p-3 text-left transition cursor-pointer ${card.className} ${
                active ? 'ring-2 ring-emerald-700/60 shadow-xs' : 'hover:shadow-2xs'
              }`}
            >
              <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider opacity-90">
                {Icon && <Icon className="h-3 w-3 shrink-0" />}
                <span className="truncate">{card.label}</span>
              </div>
              <p className="mt-1.5 text-xl font-bold tabular-nums">{card.count}</p>
            </button>
          );
        })}
      </div>

      {/* Marketing Attribution & Acquisition Sources */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-slate-800">
            <Share2 className="h-3.5 w-3.5 text-emerald-700" />
            Marketing Attribution &amp; Acquisition Sources
          </h3>
          <span className="text-[11px] text-slate-400">
            Real order-level tracking (Excluding Cancelled &amp; Returned)
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          {attributionMeta.map((src) => {
            const Icon = src.icon;
            const data = stats?.attribution?.[src.key] ?? { count: 0, revenue: 0 };
            const isSelected = sourceFilter === src.key;
            return (
              <button
                key={src.key}
                type="button"
                onClick={() => {
                  setSourceFilter(isSelected ? 'all' : src.key);
                  setPage(1);
                }}
                className={`rounded-xl border px-3 py-2.5 text-left transition cursor-pointer ${
                  isSelected
                    ? 'border-blue-400 bg-blue-50/50 ring-1 ring-blue-400'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${src.color}`}>
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{src.key}</span>
                  </span>
                  <span className="text-sm font-bold text-slate-900 tabular-nums">
                    {data.count}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                  Rs. {data.revenue.toLocaleString()}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by order #, phone, name..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
          />
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700">
          <Calendar className="h-3.5 w-3.5 text-slate-400" />
          <select
            aria-label="Date range"
            value={dateRange}
            onChange={(e) => {
              setDateRange(e.target.value);
              setPage(1);
            }}
            className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
          >
            <option value="all">All Dates</option>
            <option value="today">Today</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
          </select>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700">
          <Filter className="h-3.5 w-3.5 text-slate-400" />
          <select
            aria-label="Payment filter"
            value={paymentFilter}
            onChange={(e) => {
              setPaymentFilter(e.target.value);
              setPage(1);
            }}
            className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
          >
            <option value="all">Payment: All</option>
            <option value="COD">COD</option>
            <option value="Direct Transfer">Direct Transfer</option>
          </select>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700">
          <Share2 className="h-3.5 w-3.5 text-slate-400" />
          <select
            aria-label="Source filter"
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value);
              setPage(1);
            }}
            className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
          >
            <option value="all">All Sources</option>
            {SOURCE_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <select
          aria-label="Status filter"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-emerald-700 focus:outline-none"
        >
          <option value="all">All Statuses</option>
          {STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {formatStatusLabel(st)}
            </option>
          ))}
        </select>

        <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700">
          <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
          <select
            aria-label="Sort orders"
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value)}
            className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="highest">Highest Amount</option>
          </select>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs">
          <span className="font-semibold text-emerald-900">
            {selectedIds.length} order(s) selected
          </span>
          <div className="flex items-center gap-2">
            <select
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value)}
              className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  Set {formatStatusLabel(st)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleBulkApply}
              className="rounded-lg bg-[#134e38] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0f3f2d] cursor-pointer"
            >
              Apply
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          {success}
        </div>
      )}

      {/* Orders Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
            <tr>
              <th className="p-3.5">
                <input
                  type="checkbox"
                  checked={orders.length > 0 && selectedIds.length === orders.length}
                  onChange={(e) =>
                    setSelectedIds(e.target.checked ? orders.map((o) => o.id) : [])
                  }
                />
              </th>
              <th className="p-3.5">Order # &amp; Date</th>
              <th className="p-3.5">Customer</th>
              <th className="p-3.5">Destination</th>
              <th className="p-3.5">Order Source</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5">Courier / AWB</th>
              <th className="p-3.5">Payable Amount</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={9} className="p-10 text-center text-slate-400">
                  Loading live orders...
                </td>
              </tr>
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan={9} className="p-10 text-center text-slate-400">
                  No orders match your current filters.
                </td>
              </tr>
            ) : (
              orders.map((o) => (
                <tr
                  key={o.id}
                  className={`transition hover:bg-slate-50/80 ${!o.is_active ? 'opacity-55' : ''}`}
                >
                  <td className="p-3.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(o.id)}
                      onChange={(e) =>
                        setSelectedIds((prev) =>
                          e.target.checked ? [...prev, o.id] : prev.filter((id) => id !== o.id)
                        )
                      }
                    />
                  </td>
                  <td className="p-3.5">
                    <p className="font-mono font-bold text-slate-900">{o.order_number}</p>
                    <p className="text-[10px] text-slate-400">
                      {new Date(o.created_at).toLocaleString()}
                    </p>
                  </td>
                  <td className="p-3.5">
                    <p className="font-semibold text-slate-900">{o.customer_name}</p>
                    <p className="text-[11px] text-slate-500">{o.customer_phone}</p>
                  </td>
                  <td className="p-3.5">
                    <p className="font-medium text-slate-800">{o.city}</p>
                    <p className="max-w-[180px] truncate text-[10px] text-slate-400">
                      {o.shipping_address}
                    </p>
                  </td>
                  <td className="p-3.5">
                    <span className="inline-block rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-medium text-slate-700">
                      {o.acquisition_source || 'Direct Traffic'}
                    </span>
                  </td>
                  <td className="p-3.5">
                    <span
                      className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${getStatusBadgeClass(
                        o.status
                      )}`}
                    >
                      {formatStatusLabel(o.status)}
                    </span>
                  </td>
                  <td className="p-3.5 text-slate-700">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Truck className="h-3.5 w-3.5 text-slate-400" />
                      {o.delivery_courier || 'Manual'}
                    </span>
                    {o.tracking_number && (
                      <p className="font-mono text-[10px] text-slate-500">{o.tracking_number}</p>
                    )}
                  </td>
                  <td className="p-3.5 tabular-nums">
                    <p className="font-bold text-slate-900">Rs. {o.total.toLocaleString()}</p>
                    <p className="text-[10px] text-slate-500">
                      {o.payment_method} · COD: Rs. {o.cod_balance.toLocaleString()}
                    </p>
                  </td>
                  <td className="p-3.5">
                    <div className="flex justify-end gap-1.5">
                      {o.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => handleQuickApprove(o)}
                          title="Approve Order"
                          className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[10px] font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                        >
                          Approve
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openDetail(o)}
                        title="View / Edit Order"
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-slate-400 hover:text-slate-900 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteOrder(o)}
                        title="Delete Order"
                        className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50 cursor-pointer"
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

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Order Detail & Dispatch Modal */}
      {detailOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <p className="font-mono text-lg font-bold text-slate-950">
                  {detailOrder.order_number}
                </p>
                <p className="text-[11px] text-slate-500">
                  Tracking Token: {detailOrder.tracking_token} · Source:{' '}
                  {detailOrder.acquisition_source || 'Direct Traffic'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailOrder(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
              <div className="space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Customer Details
                </p>
                <p className="font-semibold text-slate-900">{detailOrder.customer_name}</p>
                <p>{detailOrder.customer_phone}</p>
                {detailOrder.customer_email && <p>{detailOrder.customer_email}</p>}
                <p className="pt-1 text-slate-600">
                  {detailOrder.shipping_address}, <strong>{detailOrder.city}</strong>
                </p>
              </div>

              <div className="space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Payment Summary
                </p>
                <p>
                  Method: <strong className="text-slate-900">{detailOrder.payment_method}</strong>{' '}
                  {detailOrder.payment_channel ? `(${detailOrder.payment_channel})` : ''}
                </p>
                <p>Total: Rs. {detailOrder.total.toLocaleString()}</p>
                <p>Paid: Rs. {detailOrder.amount_paid.toLocaleString()}</p>
                <p className="font-semibold text-amber-700">
                  COD Balance: Rs. {detailOrder.cod_balance.toLocaleString()}
                </p>
                {detailOrder.payment_screenshot && (
                  <a
                    href={detailOrder.payment_screenshot}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block text-emerald-700 underline"
                  >
                    View Payment Receipt →
                  </a>
                )}
              </div>
            </div>

            {/* Dispatch & Status Controls */}
            <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Order Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {formatStatusLabel(st)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Courier Service
                </label>
                <select
                  value={editCourier}
                  onChange={(e) => setEditCourier(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                >
                  {COURIER_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  AWB / Tracking Number
                </label>
                <input
                  type="text"
                  value={editTracking}
                  onChange={(e) => setEditTracking(e.target.value)}
                  placeholder="Enter courier tracking #"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Amount Received (PKR)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={editAmountPaid}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^0-9.]/g, '');
                      setEditAmountPaid(val);
                    }}
                    placeholder="0"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 tabular-nums"
                  />
                  <button
                    type="button"
                    disabled={savingDetail}
                    onClick={handleSaveDetail}
                    className="shrink-0 rounded-lg bg-[#134e38] px-3 py-2 text-[11px] font-semibold text-white hover:bg-[#0f3f2d] disabled:opacity-50 cursor-pointer"
                  >
                    Received Amount
                  </button>
                </div>
                <p className="mt-1 text-[10px] text-amber-700 tabular-nums">
                  Remaining COD Balance: Rs.{' '}
                  {Math.max(0, detailOrder.total - (Number(editAmountPaid) || 0)).toLocaleString()}
                </p>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Internal Notes
                </label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={editActive}
                  onChange={(e) => setEditActive(e.target.checked)}
                />
                Order Active (visible in live tracking)
              </label>
            </div>

            {/* Items Snapshot */}
            <div className="mt-5">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Ordered Items ({detailOrder.items.length})
              </p>
              <div className="divide-y divide-slate-200 rounded-xl border border-slate-200">
                {detailOrder.items.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-3 p-3 text-xs">
                    <div className="flex items-center gap-3">
                      {item.image_url && (
                        <img
                          src={item.image_url}
                          alt={item.product_name}
                          className="h-12 w-12 rounded-lg object-cover bg-slate-100"
                        />
                      )}
                      <div>
                        <p className="font-semibold text-slate-900">{item.product_name}</p>
                        <p className="text-[11px] text-slate-500">
                          {item.color_name}
                          {item.design_name ? ` · ${item.design_name}` : ''}
                          {item.size_name ? ` · ${item.size_name}` : ''} · SKU: {item.sku}
                        </p>
                      </div>
                    </div>
                    <p className="font-bold text-slate-900 tabular-nums">
                      {item.quantity} × Rs. {item.unit_price.toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => printDispatchSlip(detailOrder)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Dispatch Slip
              </button>
              <button
                type="button"
                disabled={savingDetail}
                onClick={handleSaveDetail}
                className="rounded-xl bg-[#134e38] px-5 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#0f3f2d] disabled:opacity-50 cursor-pointer"
              >
                {savingDetail ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
