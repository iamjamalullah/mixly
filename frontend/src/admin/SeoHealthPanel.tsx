import { AlertTriangle, CheckCircle2, ExternalLink, Globe, RefreshCw, Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { fetchAdminSeoHealth, type AdminSeoHealth } from '../services/api';

export function SeoHealthPanel() {
  const [health, setHealth] = useState<AdminSeoHealth | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHealth = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);
      const data = await fetchAdminSeoHealth();
      setHealth(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load SEO health.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[#9A7418]">
            Google Search Console &amp; Rich Results
          </p>
          <h2 className="mt-0.5 font-editorial text-2xl font-medium text-slate-900">
            SEO Health Monitor
          </h2>
          <p className="text-xs text-slate-500">
            Real-time audit of product metadata, ProductGroup structured data, image crawlability, and XML sitemaps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-[#B3881E] hover:text-[#8E6A12]"
          >
            sitemap.xml <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <a
            href="/feed.xml"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-[#B3881E] hover:text-[#8E6A12]"
          >
            feed.xml <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <a
            href="/robots.txt"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-[#B3881E] hover:text-[#8E6A12]"
          >
            robots.txt <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <button
            type="button"
            onClick={() => void loadHealth()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#181615] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#B3881E] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Audit
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {loading && !health ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Running live SEO catalog audit...
        </div>
      ) : (
        health && (
          <>
            {/* Score & KPI Cards */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-xl border border-[#D3AB34]/50 bg-[#FDF8EC] p-4 shadow-2xs">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8E6A12]">
                  SEO Health Score
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#181615]">
                  {health.score}%
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Active Products
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
                  {health.totalActiveProducts}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  ProductGroup Schemas
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
                  {health.multiVariantProductGroupCount}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Missing SEO Title
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
                  {health.missingSeoTitleCount}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Missing Meta Desc
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
                  {health.missingMetaDescriptionCount}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Sitemap URLs
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
                  {health.totalSitemapUrls}
                </p>
              </div>
            </div>

            {/* Infrastructure Readiness Checks */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
                {health.ssrMetadataEnabled ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                ) : (
                  <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
                )}
                <div className="text-xs">
                  <p className="font-semibold text-slate-900">Server-Side Product HTML Meta</p>
                  <p className="text-slate-500">
                    Initial HTTP response injects title, meta, canonical &amp; JSON-LD.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
                {health.robotsAllowsMedia ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                ) : (
                  <AlertTriangle className="h-5 w-5 shrink-0 text-red-600" />
                )}
                <div className="text-xs">
                  <p className="font-semibold text-slate-900">Product Image Crawlability</p>
                  <p className="text-slate-500">
                    {health.robotsAllowsMedia
                      ? 'robots.txt allows /api/media/ for Googlebot'
                      : 'robots.txt is blocking /api/media/'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
                <Globe className="h-5 w-5 shrink-0 text-[#9A7418]" />
                <div className="text-xs">
                  <p className="font-semibold text-slate-900">Image Alt Text Coverage</p>
                  <p className="text-slate-500">
                    {health.missingAltTextCount === 0
                      ? '100% of product images have alt text'
                      : `${health.missingAltTextCount} image(s) missing alt text`}
                  </p>
                </div>
              </div>
            </div>

            {/* Products Requiring SEO Attention */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-800">
                  <Search className="h-4 w-4 text-[#9A7418]" />
                  Products Needing SEO Attention ({health.issues.length})
                </h3>
              </div>

              {health.issues.length === 0 ? (
                <p className="py-8 text-center text-xs text-emerald-700 font-medium">
                  All active products have complete SEO titles, meta descriptions, images, and stock!
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                        <th className="p-3">Code</th>
                        <th className="p-3">Product</th>
                        <th className="p-3">SEO Title</th>
                        <th className="p-3">Meta Description</th>
                        <th className="p-3">Images</th>
                        <th className="p-3">Stock</th>
                        <th className="p-3 text-right">Preview</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {health.issues.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="p-3 font-mono text-[11px] text-slate-600">
                            {item.product_code}
                          </td>
                          <td className="p-3 font-medium text-slate-900">{item.name}</td>
                          <td className="p-3">
                            {item.missingSeoTitle ? (
                              <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                Missing
                              </span>
                            ) : (
                              <span className="text-emerald-700">OK</span>
                            )}
                          </td>
                          <td className="p-3">
                            {item.missingMetaDescription ? (
                              <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                Missing
                              </span>
                            ) : (
                              <span className="text-emerald-700">OK</span>
                            )}
                          </td>
                          <td className="p-3">
                            {item.missingImages ? (
                              <span className="rounded bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                                None
                              </span>
                            ) : (
                              <span className="text-emerald-700">OK</span>
                            )}
                          </td>
                          <td className="p-3">
                            {item.outOfStock ? (
                              <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600">
                                Out of Stock
                              </span>
                            ) : (
                              <span className="text-emerald-700">In Stock</span>
                            )}
                          </td>
                          <td className="p-3 text-right">
                            <a
                              href={`/products/${item.slug}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[#9A7418] hover:underline"
                            >
                              View <ExternalLink className="h-3 w-3" />
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )
      )}
    </div>
  );
}
