import {
  Activity,
  BarChart3,
  Download,
  Globe,
  Laptop,
  MousePointerClick,
  RefreshCw,
  Search,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Tablet,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  downloadAdminAnalyticsCsv,
  fetchAdminAnalyticsDashboard,
  fetchAdminAnalyticsSettings,
  updateAdminAnalyticsSettings,
  type AdminAnalyticsDashboard,
  type AdminAnalyticsSettings,
} from '../services/api';

type SubView =
  | 'overview'
  | 'live'
  | 'sources'
  | 'products'
  | 'journey'
  | 'campaigns'
  | 'settings';

export function MarketingIntelligencePanel() {
  const [range, setRange] = useState<'today' | 'yesterday' | '7d' | '30d' | 'custom'>('30d');
  const [customFrom, setCustomFrom] = useState(() =>
    new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10)
  );
  const [customTo, setCustomTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [subView, setSubView] = useState<SubView>('overview');
  const [autoRefresh, setAutoRefresh] = useState(true);

  const [data, setData] = useState<AdminAnalyticsDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  // Product table search
  const [productQuery, setProductQuery] = useState('');

  // Settings state
  const [settings, setSettings] = useState<AdminAnalyticsSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      const res = await fetchAdminAnalyticsDashboard({
        range,
        from: range === 'custom' ? customFrom : undefined,
        to: range === 'custom' ? customTo : undefined,
      });
      setData(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [range, customFrom, customTo]);

  useEffect(() => {
    setLoading(true);
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(() => {
      void loadData();
    }, 10000);
    return () => window.clearInterval(id);
  }, [autoRefresh, loadData]);

  useEffect(() => {
    if (subView === 'settings' && !settings) {
      fetchAdminAnalyticsSettings()
        .then(setSettings)
        .catch(() => {});
    }
  }, [subView, settings]);

  const handleExport = async () => {
    setExporting(true);
    try {
      await downloadAdminAnalyticsCsv({
        range,
        from: range === 'custom' ? customFrom : undefined,
        to: range === 'custom' ? customTo : undefined,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'CSV export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSavingSettings(true);
    setSettingsMsg(null);
    try {
      await updateAdminAnalyticsSettings({
        retentionDays: settings.retentionDays,
        ga4MeasurementId: settings.ga4MeasurementId,
        gtmContainerId: settings.gtmContainerId,
        metaPixelId: settings.metaPixelId,
        capiEnabled: settings.capiEnabled,
      });
      setSettingsMsg('Tracking settings & retention policy saved.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const filteredProducts = useMemo(() => {
    const list = data?.products || [];
    const q = productQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((p) => p.productName.toLowerCase().includes(q));
  }, [data?.products, productQuery]);

  const ov = data?.overview;
  const maxTrendRev = Math.max(1, ...(data?.dailyTrend || []).map((d) => d.revenue));
  const totalDevices = Math.max(1, (data?.devices || []).reduce((s, d) => s + d.count, 0));

  return (
    <div className="space-y-6">
      {/* Header & Date Controls */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[#9A7418]">
            First-Party Analytics Engine
          </p>
          <h2 className="mt-0.5 font-editorial text-2xl font-medium text-slate-900">
            Marketing Intelligence
          </h2>
          <p className="text-xs text-slate-500">
            Real-time visitor tracking, AI &amp; ad source attribution, funnel drop-off, and verified revenue.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['today', 'yesterday', '7d', '30d', 'custom'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition cursor-pointer ${
                range === r
                  ? 'bg-[#181615] text-[#F9E7B2] border border-[#D3AB34]/40'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {r === '7d' ? 'Last 7 Days' : r === '30d' ? 'Last 30 Days' : r}
            </button>
          ))}

          {range === 'custom' && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              const next = !autoRefresh;
              setAutoRefresh(next);
              if (next) void loadData();
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
              autoRefresh
                ? 'border-[#D3AB34] bg-[#FDF8EC] text-[#8E6A12]'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                autoRefresh ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'
              }`}
            />
            {autoRefresh ? 'Live On (10s)' : 'Live Off'}
          </button>

          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#181615] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#B3881E] disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            {exporting ? 'Exporting...' : 'Export CSV'}
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            { id: 'overview', label: 'Live Overview & Funnel', icon: BarChart3 },
            { id: 'live', label: `Live Visitors (${data?.liveVisitors.length ?? 0})`, icon: Activity },
            { id: 'sources', label: 'Traffic Sources & Geo', icon: Globe },
            { id: 'products', label: 'Product Analytics', icon: ShoppingBag },
            { id: 'journey', label: 'Cart, Checkout & Engagement', icon: MousePointerClick },
            { id: 'campaigns', label: 'Campaigns & Order Attribution', icon: Sparkles },
            { id: 'settings', label: 'Tags & Privacy Settings', icon: Settings },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubView(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium transition cursor-pointer ${
                active
                  ? 'bg-[#181615] text-[#F9E7B2] border border-[#D3AB34]/40'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading Marketing Intelligence data...
        </div>
      ) : (
        <>
          {/* A. LIVE OVERVIEW */}
          {subView === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  { label: 'Active Visitors (5m)', value: ov?.activeVisitors ?? 0, accent: true },
                  { label: "Today's Visitors", value: ov?.todayVisitors ?? 0 },
                  { label: 'Total Sessions', value: ov?.totalSessions ?? 0 },
                  { label: 'Page Views', value: ov?.pageViews ?? 0 },
                  { label: 'Product Views', value: ov?.productViews ?? 0 },
                  { label: 'Total Clicks', value: ov?.totalClicks ?? 0 },
                  { label: 'Add to Cart', value: ov?.addToCart ?? 0 },
                  { label: 'Checkout Starts', value: ov?.checkoutStarts ?? 0 },
                  { label: 'Orders Placed', value: ov?.ordersPlaced ?? 0 },
                  { label: 'Confirmed Orders', value: ov?.confirmedOrders ?? 0 },
                  { label: 'Conversion Rate', value: `${ov?.conversionRate ?? 0}%` },
                  {
                    label: 'Gross Revenue',
                    value: `PKR ${(ov?.grossRevenue ?? 0).toLocaleString()}`,
                    accent: true,
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className={`rounded-xl border p-4 shadow-2xs ${
                      kpi.accent
                        ? 'border-[#D3AB34]/50 bg-[#FDF8EC]'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      {kpi.label}
                    </p>
                    <p className="mt-1.5 text-xl font-bold tabular-nums text-slate-900">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Order Status Lifecycle & Confirmed Revenue */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {[
                  { label: 'Confirmed Revenue', value: `PKR ${(ov?.confirmedRevenue ?? 0).toLocaleString()}` },
                  { label: 'Dispatched Orders', value: ov?.dispatchedOrders ?? 0 },
                  { label: 'Delivered Orders', value: ov?.deliveredOrders ?? 0 },
                  { label: 'Cancelled Orders', value: ov?.cancelledOrders ?? 0 },
                  { label: 'Refunded / Returned', value: ov?.refundedOrders ?? 0 },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-3.5">
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">{item.label}</p>
                    <p className="mt-1 text-base font-semibold tabular-nums text-slate-900">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Funnel + Daily Revenue Trend */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {/* H. Customer Journey Funnel */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-800">
                      Customer Journey Funnel
                    </h3>
                    <TrendingUp className="h-4 w-4 text-[#9A7418]" />
                  </div>
                  {(data?.journey || []).every((j) => j.count === 0) ? (
                    <p className="py-10 text-center text-xs text-slate-400">
                      No Data Available — Funnel populates as visitors browse and purchase.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {data?.journey.map((step) => {
                        const topCount = Math.max(1, data.journey[0]?.count || 1);
                        const widthPct = Math.max(4, Math.min(100, Math.round((step.count / topCount) * 100)));
                        return (
                          <div key={step.stage} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="font-medium text-slate-800">{step.stage}</span>
                              <span className="tabular-nums text-slate-600">
                                <strong>{step.count}</strong>{' '}
                                {step.dropOffPct > 0 && (
                                  <span className="text-[11px] text-red-600">
                                    (-{step.dropOffPct}% drop)
                                  </span>
                                )}
                              </span>
                            </div>
                            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#181615] to-[#D3AB34]"
                                style={{ width: `${widthPct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Daily Revenue & Sessions Chart */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-800">
                      Daily Revenue &amp; Sessions
                    </h3>
                    <BarChart3 className="h-4 w-4 text-[#9A7418]" />
                  </div>
                  {(data?.dailyTrend || []).length === 0 ? (
                    <p className="py-10 text-center text-xs text-slate-400">
                      No Data Available for the selected date range.
                    </p>
                  ) : (
                    <div className="flex h-48 items-end gap-1.5 overflow-x-auto pt-4">
                      {data?.dailyTrend.map((d) => {
                        const hPct = Math.max(6, Math.round((d.revenue / maxTrendRev) * 100));
                        return (
                          <div
                            key={d.day}
                            className="group flex min-w-[26px] flex-1 flex-col items-center gap-1"
                            title={`${d.day}: ${d.sessions} sessions, ${d.orders} orders, PKR ${d.revenue.toLocaleString()}`}
                          >
                            <div
                              className="w-full rounded-t bg-[#181615] transition group-hover:bg-[#B3881E]"
                              style={{ height: `${hPct}%` }}
                            />
                            <span className="text-[9px] text-slate-400">{d.day.slice(5)}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* B. LIVE VISITORS */}
          {subView === 'live' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-800">
                  Live &amp; Recent Visitors (Last 30 Minutes)
                </h3>
                <Users className="h-4 w-4 text-[#9A7418]" />
              </div>
              {data?.liveVisitors.length === 0 ? (
                <p className="py-12 text-center text-xs text-slate-400">
                  No Data Available — No active visitors in the last 30 minutes.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                        <th className="p-3">Visitor ID</th>
                        <th className="p-3">Last Activity</th>
                        <th className="p-3">Source</th>
                        <th className="p-3">Current Page</th>
                        <th className="p-3">Product Viewed</th>
                        <th className="p-3">Device</th>
                        <th className="p-3">City</th>
                        <th className="p-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data?.liveVisitors.map((v) => (
                        <tr key={v.sessionId} className="hover:bg-slate-50">
                          <td className="p-3 font-mono text-[11px] text-slate-700">{v.visitorId}</td>
                          <td className="p-3 text-slate-500">
                            {new Date(v.visitTime).toLocaleTimeString()}
                          </td>
                          <td className="p-3 font-medium text-slate-900">{v.source}</td>
                          <td className="p-3 font-mono text-[11px] text-slate-600">{v.currentPage}</td>
                          <td className="p-3 text-slate-700">{v.productViewed}</td>
                          <td className="p-3 capitalize text-slate-600">{v.device}</td>
                          <td className="p-3 text-slate-600">{v.city}</td>
                          <td className="p-3">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                v.status === 'Active'
                                  ? 'bg-[#FDF8EC] text-[#8E6A12] border border-[#D3AB34]/40'
                                  : v.status === 'Converted'
                                  ? 'bg-slate-900 text-white'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {v.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* C, I, J. TRAFFIC SOURCES, DEVICES & GEO */}
          {subView === 'sources' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-slate-800">
                  Traffic Sources &amp; AI Referral Attribution
                </h3>
                {data?.trafficSources.length === 0 ? (
                  <p className="py-10 text-center text-xs text-slate-400">
                    No Data Available for the selected period.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                          <th className="p-3">Source</th>
                          <th className="p-3 text-right">Visitors</th>
                          <th className="p-3 text-right">Sessions</th>
                          <th className="p-3 text-right">Product Views</th>
                          <th className="p-3 text-right">Add to Cart</th>
                          <th className="p-3 text-right">Orders</th>
                          <th className="p-3 text-right">Revenue (PKR)</th>
                          <th className="p-3 text-right">Conv. Rate</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data?.trafficSources.map((s) => (
                          <tr key={s.source} className="hover:bg-slate-50">
                            <td className="p-3 font-semibold text-slate-900">{s.source}</td>
                            <td className="p-3 text-right tabular-nums">{s.visitors}</td>
                            <td className="p-3 text-right tabular-nums">{s.sessions}</td>
                            <td className="p-3 text-right tabular-nums">{s.productViews}</td>
                            <td className="p-3 text-right tabular-nums">{s.addToCart}</td>
                            <td className="p-3 text-right tabular-nums font-medium">{s.orders}</td>
                            <td className="p-3 text-right tabular-nums font-semibold">
                              PKR {s.revenue.toLocaleString()}
                            </td>
                            <td className="p-3 text-right tabular-nums text-[#9A7418] font-medium">
                              {s.conversionRate}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {/* I. Device Analytics */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                  <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-slate-800">
                    Device Breakdown
                  </h3>
                  <div className="space-y-3">
                    {data?.devices.map((d) => {
                      const pct = Math.round((d.count / totalDevices) * 100);
                      const Icon =
                        d.device === 'Mobile'
                          ? Smartphone
                          : d.device === 'Tablet'
                          ? Tablet
                          : Laptop;
                      return (
                        <div key={d.device} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                              <Icon className="h-4 w-4 text-[#9A7418]" />
                              {d.device}
                            </span>
                            <span className="tabular-nums text-slate-600">
                              {d.count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-[#181615]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* J. Geographic Analytics */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                  <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-slate-800">
                    Geographic Analytics (Approximate)
                  </h3>
                  {data?.geography.length === 0 ? (
                    <p className="py-8 text-center text-xs text-slate-400">No Data Available.</p>
                  ) : (
                    <div className="max-h-60 overflow-y-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-[10px] uppercase text-slate-500">
                            <th className="py-2">Country</th>
                            <th className="py-2">City</th>
                            <th className="py-2 text-right">Visitors</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {data?.geography.map((g, idx) => (
                            <tr key={`${g.country}-${g.city}-${idx}`}>
                              <td className="py-2 text-slate-800">{g.country}</td>
                              <td className="py-2 text-slate-600">{g.city}</td>
                              <td className="py-2 text-right tabular-nums font-medium">{g.visitors}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* E. PRODUCT ANALYTICS */}
          {subView === 'products' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-800">
                  Product Performance Ranking
                </h3>
                <div className="relative w-64">
                  <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="search"
                    value={productQuery}
                    onChange={(e) => setProductQuery(e.target.value)}
                    placeholder="Filter products..."
                    className="w-full rounded-lg border border-slate-200 py-1.5 pl-8 pr-3 text-xs focus:border-[#B3881E] focus:outline-none"
                  />
                </div>
              </div>
              {filteredProducts.length === 0 ? (
                <p className="py-12 text-center text-xs text-slate-400">
                  No Data Available — Product metrics appear as shoppers view and purchase items.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                        <th className="p-3">Product</th>
                        <th className="p-3 text-right">Views</th>
                        <th className="p-3 text-right">Unique Viewers</th>
                        <th className="p-3 text-right">Clicks</th>
                        <th className="p-3 text-right">Add to Cart</th>
                        <th className="p-3 text-right">Checkout</th>
                        <th className="p-3 text-right">Purchases</th>
                        <th className="p-3 text-right">Revenue</th>
                        <th className="p-3 text-right">Conv. %</th>
                        <th className="p-3 text-right">Cart Aband. %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredProducts.map((p) => (
                        <tr key={p.productId} className="hover:bg-slate-50">
                          <td className="p-3 font-medium text-slate-900">{p.productName}</td>
                          <td className="p-3 text-right tabular-nums">{p.views}</td>
                          <td className="p-3 text-right tabular-nums">{p.uniqueViewers}</td>
                          <td className="p-3 text-right tabular-nums">{p.clicks}</td>
                          <td className="p-3 text-right tabular-nums">{p.addToCart}</td>
                          <td className="p-3 text-right tabular-nums">{p.checkoutStarts}</td>
                          <td className="p-3 text-right tabular-nums font-semibold">{p.purchases}</td>
                          <td className="p-3 text-right tabular-nums font-semibold">
                            PKR {p.revenue.toLocaleString()}
                          </td>
                          <td className="p-3 text-right tabular-nums text-[#9A7418]">
                            {p.conversionRate}%
                          </td>
                          <td className="p-3 text-right tabular-nums text-slate-500">
                            {p.cartAbandonmentRate}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* D & F. CART, CHECKOUT & ENGAGEMENT */}
          {subView === 'journey' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-800">
                    Cart &amp; Checkout Analytics
                  </h3>
                  <ShoppingCart className="h-4 w-4 text-[#9A7418]" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: 'Cart Additions', value: data?.cartCheckout.cartAdditions ?? 0 },
                    { label: 'Cart Removals', value: data?.cartCheckout.cartRemovals ?? 0 },
                    { label: 'Checkout Starts', value: data?.cartCheckout.checkoutStarts ?? 0 },
                    { label: 'Checkout Completed', value: data?.cartCheckout.checkoutCompleted ?? 0 },
                    { label: 'Checkout Errors', value: data?.cartCheckout.checkoutErrors ?? 0 },
                    { label: 'Abandoned Carts', value: data?.cartCheckout.abandonedCarts ?? 0 },
                  ].map((m) => (
                    <div key={m.label} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                      <p className="text-[10px] uppercase tracking-wider text-slate-500">{m.label}</p>
                      <p className="mt-1 text-lg font-bold tabular-nums text-slate-900">{m.value}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 rounded-xl border border-[#D3AB34]/40 bg-[#FDF8EC] p-3 text-xs text-[#7C5C10]">
                  Cart-to-Purchase Conversion Rate:{' '}
                  <strong>{data?.cartCheckout.cartToPurchaseRate ?? 0}%</strong>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-800">
                    Clicks, Scroll Depth &amp; Search
                  </h3>
                  <MousePointerClick className="h-4 w-4 text-[#9A7418]" />
                </div>
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  {[
                    { label: 'Button Clicks', value: data?.engagement.buttonClicks ?? 0 },
                    { label: 'Product Clicks', value: data?.engagement.productCardClicks ?? 0 },
                    { label: 'Nav Clicks', value: data?.engagement.navClicks ?? 0 },
                    { label: 'WhatsApp Clicks', value: data?.engagement.whatsappClicks ?? 0 },
                    { label: 'Phone Clicks', value: data?.engagement.phoneClicks ?? 0 },
                    { label: 'Searches', value: data?.engagement.searchCount ?? 0 },
                  ].map((c) => (
                    <div key={c.label} className="rounded-xl border border-slate-100 bg-slate-50 p-2.5">
                      <p className="text-[10px] uppercase text-slate-500">{c.label}</p>
                      <p className="mt-1 text-base font-bold tabular-nums text-slate-900">{c.value}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-4">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    Scroll Milestones Reached
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {(['25', '50', '75', '90'] as const).map((pct) => (
                      <div key={pct} className="rounded-lg border border-slate-200 p-2 text-center">
                        <span className="text-[10px] text-slate-500">{pct}%</span>
                        <p className="text-sm font-bold tabular-nums text-slate-900">
                          {data?.engagement.scrollMilestones[pct] ?? 0}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {(data?.engagement.topSearches.length || 0) > 0 && (
                  <div className="mt-4">
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                      Top Search Queries
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {data?.engagement.topSearches.map((s) => (
                        <span
                          key={s.query}
                          className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] text-slate-700"
                        >
                          {s.query} ({s.count})
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* G. CAMPAIGNS & ORDER ATTRIBUTION */}
          {subView === 'campaigns' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-slate-800">
                  Campaign Performance
                </h3>
                {data?.campaigns.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-400">
                    No Data Available — Campaigns appear when visitors arrive with `utm_campaign`.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[10px] uppercase text-slate-500">
                          <th className="p-3">Campaign</th>
                          <th className="p-3">Source / Medium</th>
                          <th className="p-3 text-right">Visitors</th>
                          <th className="p-3 text-right">Orders</th>
                          <th className="p-3 text-right">Revenue</th>
                          <th className="p-3 text-right">Conv. Rate</th>
                          <th className="p-3 text-right">ROI</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data?.campaigns.map((c) => (
                          <tr key={`${c.campaign}-${c.source}`}>
                            <td className="p-3 font-semibold text-slate-900">{c.campaign}</td>
                            <td className="p-3 text-slate-600">
                              {c.source} / {c.medium}
                            </td>
                            <td className="p-3 text-right tabular-nums">{c.visitors}</td>
                            <td className="p-3 text-right tabular-nums">{c.orders}</td>
                            <td className="p-3 text-right tabular-nums font-semibold">
                              PKR {c.revenue.toLocaleString()}
                            </td>
                            <td className="p-3 text-right tabular-nums">{c.conversionRate}%</td>
                            <td className="p-3 text-right text-slate-400">
                              {c.roi === null ? 'No Spend Data' : `${c.roi}%`}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-slate-800">
                  Order Attribution Ledger (First-Touch vs Last Non-Direct)
                </h3>
                {data?.orderAttributions.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-400">
                    No Data Available — Attributed orders will appear here after checkout.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[10px] uppercase text-slate-500">
                          <th className="p-3">Order #</th>
                          <th className="p-3">First-Touch</th>
                          <th className="p-3">Last Non-Direct</th>
                          <th className="p-3">Campaign</th>
                          <th className="p-3">Landing Page</th>
                          <th className="p-3 text-right">Value</th>
                          <th className="p-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data?.orderAttributions.map((o) => (
                          <tr key={o.orderId}>
                            <td className="p-3 font-mono font-semibold text-slate-900">
                              {o.orderNumber}
                            </td>
                            <td className="p-3 text-slate-700">{o.firstTouchSource}</td>
                            <td className="p-3 font-medium text-[#9A7418]">
                              {o.lastNonDirectSource}
                            </td>
                            <td className="p-3 text-slate-600">{o.utmCampaign || '—'}</td>
                            <td className="p-3 font-mono text-[11px] text-slate-500">
                              {o.landingPage || '/'}
                            </td>
                            <td className="p-3 text-right tabular-nums font-semibold">
                              PKR {o.orderValue.toLocaleString()}
                            </td>
                            <td className="p-3 uppercase text-[10px] font-semibold text-slate-700">
                              {o.orderStatus}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* K. TAGS, CAPI & PRIVACY RETENTION SETTINGS */}
          {subView === 'settings' && settings && (
            <form
              onSubmit={handleSaveSettings}
              className="max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs"
            >
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  GA4, GTM, Meta Pixel &amp; Retention Settings
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  External tags fire only when visitors grant consent and use `event_id` deduplication.
                  Meta CAPI access token is stored strictly server-side via `META_CAPI_ACCESS_TOKEN`.
                </p>
              </div>

              {settingsMsg && (
                <div className="rounded-lg border border-[#D3AB34]/40 bg-[#FDF8EC] px-4 py-2.5 text-xs text-[#7C5C10]">
                  {settingsMsg}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    GA4 Measurement ID
                  </label>
                  <input
                    type="text"
                    placeholder="G-XXXXXXXXXX"
                    value={settings.ga4MeasurementId}
                    onChange={(e) =>
                      setSettings({ ...settings, ga4MeasurementId: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Google Tag Manager ID
                  </label>
                  <input
                    type="text"
                    placeholder="GTM-XXXXXXX"
                    value={settings.gtmContainerId}
                    onChange={(e) =>
                      setSettings({ ...settings, gtmContainerId: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Meta Pixel ID
                  </label>
                  <input
                    type="text"
                    placeholder="123456789012345"
                    value={settings.metaPixelId}
                    onChange={(e) => setSettings({ ...settings, metaPixelId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Event Retention (Days)
                  </label>
                  <input
                    type="number"
                    min={30}
                    max={1825}
                    value={settings.retentionDays}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        retentionDays: Math.max(30, Number(e.target.value || 365)),
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={settings.capiEnabled}
                  onChange={(e) => setSettings({ ...settings, capiEnabled: e.target.checked })}
                  className="h-4 w-4 accent-[#181615]"
                />
                Enable Server-Side Meta Conversions API (Purchase events) —{' '}
                <span className="font-medium text-slate-500">
                  {settings.capiTokenConfigured
                    ? 'Server token configured'
                    : 'Set META_CAPI_ACCESS_TOKEN in server env'}
                </span>
              </label>

              <button
                type="submit"
                disabled={savingSettings}
                className="rounded-xl bg-[#181615] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#B3881E] disabled:opacity-50 cursor-pointer"
              >
                {savingSettings ? 'Saving...' : 'Save Settings'}
              </button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
