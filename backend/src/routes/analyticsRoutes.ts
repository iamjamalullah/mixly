import { Router } from 'express';
import { z } from 'zod';
import { dbAll, dbGet, dbRun } from '../db/adapter.js';
import { requireAdmin } from '../middleware/auth.js';
import {
  ALLOWED_EVENT_NAMES,
  ingestAnalyticsEvent,
  type IncomingAnalyticsEvent,
} from '../services/analyticsService.js';

export const publicAnalyticsRouter = Router();
export const adminAnalyticsRouter = Router();

// Simple sliding-window rate limiter (per IP, 180 events / 60s)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, weight = 1): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, { count: weight, resetAt: now + 60_000 });
    return true;
  }
  if (bucket.count + weight > 180) {
    return false;
  }
  bucket.count += weight;
  return true;
}

const singleEventSchema = z.object({
  event_id: z.string().trim().min(4).max(120),
  event_name: z.string().trim().refine((v) => ALLOWED_EVENT_NAMES.has(v), 'Unsupported event_name'),
  visitor_id: z.string().trim().min(4).max(120),
  session_id: z.string().trim().min(4).max(120),
  timestamp: z.string().trim().max(64).optional(),
  page_url: z.string().trim().max(600).optional(),
  page_path: z.string().trim().max(300).optional(),
  referrer: z.string().trim().max(500).optional(),
  product_id: z.number().int().positive().nullable().optional(),
  product_name: z.string().trim().max(200).optional(),
  category: z.string().trim().max(120).optional(),
  quantity: z.number().int().min(0).max(10000).nullable().optional(),
  value: z.number().min(0).max(100_000_000).nullable().optional(),
  currency: z.string().trim().max(12).optional(),
  device_type: z.enum(['mobile', 'desktop', 'tablet']).optional(),
  browser: z.string().trim().max(64).optional(),
  utm_source: z.string().trim().max(120).optional(),
  utm_medium: z.string().trim().max(120).optional(),
  utm_campaign: z.string().trim().max(160).optional(),
  utm_content: z.string().trim().max(160).optional(),
  utm_term: z.string().trim().max(160).optional(),
  gclid: z.string().trim().max(200).optional(),
  fbclid: z.string().trim().max(200).optional(),
  ttclid: z.string().trim().max(200).optional(),
  consent_status: z.enum(['granted', 'denied', 'essential']).optional(),
  is_test: z.boolean().optional(),
  meta: z.record(z.unknown()).optional(),
});

const batchSchema = z.object({
  events: z.array(singleEventSchema).min(1).max(25),
});

// Public tracking config (safe IDs only, never secrets)
publicAnalyticsRouter.get('/config', async (_req, res) => {
  const row = await dbGet<{
    retention_days: number;
    ga4_measurement_id: string;
    gtm_container_id: string;
    meta_pixel_id: string;
  }>('SELECT retention_days, ga4_measurement_id, gtm_container_id, meta_pixel_id FROM analytics_settings WHERE id = 1');

  res.json({
    success: true,
    config: {
      ga4MeasurementId: process.env.GA4_MEASUREMENT_ID || row?.ga4_measurement_id || '',
      gtmContainerId: process.env.GTM_CONTAINER_ID || row?.gtm_container_id || '',
      metaPixelId: process.env.META_PIXEL_ID || row?.meta_pixel_id || '',
      retentionDays: row?.retention_days ?? 365,
    },
  });
});

// Public event collection (single or batched)
publicAnalyticsRouter.post('/collect', async (req, res) => {
  const ipKey = String(req.headers['x-forwarded-for'] || req.ip || 'anon').split(',')[0].trim();

  let events: IncomingAnalyticsEvent[] = [];
  if (Array.isArray(req.body?.events)) {
    const parsed = batchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid batch' });
      return;
    }
    events = parsed.data.events;
  } else {
    const parsed = singleEventSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid event' });
      return;
    }
    events = [parsed.data];
  }

  if (!checkRateLimit(ipKey, events.length)) {
    res.status(429).json({ success: false, error: 'Analytics rate limit exceeded.' });
    return;
  }

  try {
    const results = [];
    for (const ev of events) {
      const out = await ingestAnalyticsEvent(ev, req);
      results.push({ event_id: ev.event_id, ...out });
    }

    res.status(202).json({ success: true, processed: results.length, results });
  } catch (err) {
    const e = err as { code?: string; message?: string };
    console.error(`[analytics/collect] Ingestion error code=${e.code || 'UNKNOWN'} msg=${e.message || String(err)}`);
    res.status(500).json({ success: false, error: 'Failed to record analytics events.' });
  }
});

// Public consent recording
const consentSchema = z.object({
  visitor_id: z.string().trim().min(4).max(120),
  consent_status: z.enum(['granted', 'denied', 'essential']),
  analytics_allowed: z.boolean().default(true),
  marketing_allowed: z.boolean().default(false),
});

publicAnalyticsRouter.post('/consent', async (req, res) => {
  const parsed = consentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: 'Invalid consent payload.' });
    return;
  }
  const d = parsed.data;
  const now = new Date().toISOString();

  await dbRun(
    `INSERT INTO analytics_consent_records (
      visitor_id, consent_status, analytics_allowed, marketing_allowed, recorded_at
    ) VALUES (?, ?, ?, ?, ?)`,
    [d.visitor_id, d.consent_status, d.analytics_allowed ? 1 : 0, d.marketing_allowed ? 1 : 0, now]
  );

  await dbRun('UPDATE analytics_visitors SET consent_status = ? WHERE visitor_id = ?', [
    d.consent_status,
    d.visitor_id,
  ]);

  res.json({ success: true });
});

// ---------------- ADMIN MARKETING INTELLIGENCE API ----------------
adminAnalyticsRouter.use(requireAdmin);

function resolveDateRange(rangeRaw: string, fromRaw?: string, toRaw?: string): {
  fromIso: string;
  toIso: string;
  fromDay: string;
  toDay: string;
} {
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);

  if (rangeRaw === 'today') {
    return {
      fromIso: `${todayStr}T00:00:00.000Z`,
      toIso: `${todayStr}T23:59:59.999Z`,
      fromDay: todayStr,
      toDay: todayStr,
    };
  }
  if (rangeRaw === 'yesterday') {
    const y = new Date(now.getTime() - 86400_000).toISOString().slice(0, 10);
    return {
      fromIso: `${y}T00:00:00.000Z`,
      toIso: `${y}T23:59:59.999Z`,
      fromDay: y,
      toDay: y,
    };
  }
  if (rangeRaw === '7d') {
    const start = new Date(now.getTime() - 6 * 86400_000).toISOString().slice(0, 10);
    return {
      fromIso: `${start}T00:00:00.000Z`,
      toIso: `${todayStr}T23:59:59.999Z`,
      fromDay: start,
      toDay: todayStr,
    };
  }
  if (rangeRaw === 'custom' && fromRaw && toRaw) {
    const f = fromRaw.slice(0, 10);
    const t = toRaw.slice(0, 10);
    return {
      fromIso: `${f}T00:00:00.000Z`,
      toIso: `${t}T23:59:59.999Z`,
      fromDay: f,
      toDay: t,
    };
  }
  // Default 30d
  const start30 = new Date(now.getTime() - 29 * 86400_000).toISOString().slice(0, 10);
  return {
    fromIso: `${start30}T00:00:00.000Z`,
    toIso: `${todayStr}T23:59:59.999Z`,
    fromDay: start30,
    toDay: todayStr,
  };
}

adminAnalyticsRouter.get('/dashboard', async (req, res) => {
  const range = String(req.query.range || '30d');
  const fromParam = typeof req.query.from === 'string' ? req.query.from : undefined;
  const toParam = typeof req.query.to === 'string' ? req.query.to : undefined;
  const { fromIso, toIso, fromDay, toDay } = resolveDateRange(range, fromParam, toParam);

  const now = Date.now();
  const fiveMinsAgo = new Date(now - 5 * 60_000).toISOString();
  const thirtyMinsAgo = new Date(now - 30 * 60_000).toISOString();
  const todayStart = `${new Date(now).toISOString().slice(0, 10)}T00:00:00.000Z`;

  const [
    activeVisitorsRow,
    todayVisitorsRow,
    sessions,
    events,
    orderAttrs,
    dailyRows,
    liveSessions,
  ] = await Promise.all([
    dbGet<{ cnt: number }>(
      'SELECT COUNT(DISTINCT visitor_id) AS cnt FROM analytics_sessions WHERE last_activity_at >= ?',
      [fiveMinsAgo]
    ),
    dbGet<{ cnt: number }>(
      'SELECT COUNT(DISTINCT visitor_id) AS cnt FROM analytics_sessions WHERE last_activity_at >= ?',
      [todayStart]
    ),
    dbAll<{
      session_id: string;
      visitor_id: string;
      started_at: string;
      last_activity_at: string;
      duration_seconds: number;
      is_returning: number;
      landing_page: string;
      current_page: string;
      source: string;
      medium: string;
      campaign: string;
      page_views: number;
      product_views: number;
      clicks: number;
      cart_adds: number;
      checkout_starts: number;
      converted: number;
      device_type: string;
      browser: string;
      country: string;
      city: string;
    }>(
      'SELECT * FROM analytics_sessions WHERE started_at >= ? AND started_at <= ? ORDER BY last_activity_at DESC',
      [fromIso, toIso]
    ),
    dbAll<{
      event_id: string;
      event_name: string;
      visitor_id: string;
      session_id: string;
      occurred_at: string;
      page_path: string;
      product_id: number | null;
      product_name: string;
      category: string;
      quantity: number | null;
      value: number | null;
      device_type: string;
      country: string;
      city: string;
      source: string;
      utm_campaign: string;
      utm_medium: string;
      meta_json: string;
    }>(
      'SELECT event_id, event_name, visitor_id, session_id, occurred_at, page_path, product_id, product_name, category, quantity, value, device_type, country, city, source, utm_campaign, utm_medium, meta_json FROM analytics_events WHERE is_test = 0 AND occurred_at >= ? AND occurred_at <= ? ORDER BY id DESC',
      [fromIso, toIso]
    ),
    dbAll<{
      order_id: number;
      order_number: string;
      visitor_id: string;
      session_id: string;
      first_touch_source: string;
      last_non_direct_source: string;
      utm_campaign: string;
      utm_medium: string;
      landing_page: string;
      referrer: string;
      journey_json: string;
      order_value: number;
      order_status: string;
      payment_method: string;
      payment_verified: number;
      ordered_at: string;
    }>(
      'SELECT * FROM analytics_order_attributions WHERE is_test = 0 AND ordered_at >= ? AND ordered_at <= ? ORDER BY ordered_at DESC',
      [fromIso, toIso]
    ),
    dbAll<{
      day: string;
      source: string;
      visitors: number;
      sessions: number;
      page_views: number;
      product_views: number;
      clicks: number;
      add_to_cart: number;
      checkout_starts: number;
      orders_placed: number;
      confirmed_orders: number;
      revenue: number;
    }>(
      'SELECT * FROM analytics_daily_aggregates WHERE day >= ? AND day <= ? ORDER BY day ASC',
      [fromDay, toDay]
    ),
    dbAll<{
      session_id: string;
      visitor_id: string;
      started_at: string;
      last_activity_at: string;
      source: string;
      current_page: string;
      last_product_name: string;
      device_type: string;
      city: string;
      country: string;
      converted: number;
      ended_at: string | null;
    }>(
      'SELECT session_id, visitor_id, started_at, last_activity_at, source, current_page, last_product_name, device_type, city, country, converted, ended_at FROM analytics_sessions WHERE last_activity_at >= ? ORDER BY last_activity_at DESC LIMIT 50',
      [thirtyMinsAgo]
    ),
  ]);

  // Overview KPIs from real DB rows
  const uniqueVisitors = new Set(sessions.map((s) => s.visitor_id)).size;
  const totalSessions = sessions.length;
  const pageViews = events.filter((e) => e.event_name === 'page_view').length;
  const productViews = events.filter((e) => e.event_name === 'view_item').length;
  const totalClicks = events.filter((e) =>
    ['click', 'select_item', 'whatsapp_click', 'phone_click', 'outbound_click'].includes(e.event_name)
  ).length;
  const addToCart = events.filter((e) => e.event_name === 'add_to_cart').length;
  const removeFromCart = events.filter((e) => e.event_name === 'remove_from_cart').length;
  const checkoutStarts = events.filter((e) => e.event_name === 'begin_checkout').length;
  const checkoutErrors = events.filter((e) => e.event_name === 'checkout_error').length;

  const ordersPlaced = orderAttrs.length;
  const confirmedOrders = orderAttrs.filter((o) =>
    ['confirmed', 'processing', 'packed', 'shipped', 'in_transit', 'out_for_delivery', 'delivered'].includes(
      o.order_status
    )
  ).length;
  const dispatchedOrders = orderAttrs.filter((o) =>
    ['shipped', 'in_transit', 'out_for_delivery'].includes(o.order_status)
  ).length;
  const deliveredOrders = orderAttrs.filter((o) => o.order_status === 'delivered').length;
  const cancelledOrders = orderAttrs.filter((o) => o.order_status === 'cancelled').length;
  const refundedOrders = orderAttrs.filter((o) =>
    ['returned', 'refunded'].includes(o.order_status)
  ).length;

  const grossRevenue = orderAttrs
    .filter((o) => !['cancelled', 'returned', 'refunded'].includes(o.order_status))
    .reduce((acc, o) => acc + Number(o.order_value || 0), 0);
  const confirmedRevenue = orderAttrs
    .filter((o) =>
      ['confirmed', 'processing', 'packed', 'shipped', 'in_transit', 'out_for_delivery', 'delivered'].includes(
        o.order_status
      )
    )
    .reduce((acc, o) => acc + Number(o.order_value || 0), 0);

  // Traffic sources breakdown
  const sourceMap = new Map<
    string,
    {
      source: string;
      visitorsSet: Set<string>;
      sessions: number;
      productViews: number;
      addToCart: number;
      orders: number;
      revenue: number;
    }
  >();

  const ensureSrc = (src: string) => {
    const key = src || 'Direct';
    if (!sourceMap.has(key)) {
      sourceMap.set(key, {
        source: key,
        visitorsSet: new Set(),
        sessions: 0,
        productViews: 0,
        addToCart: 0,
        orders: 0,
        revenue: 0,
      });
    }
    return sourceMap.get(key)!;
  };

  for (const s of sessions) {
    const entry = ensureSrc(s.source);
    entry.visitorsSet.add(s.visitor_id);
    entry.sessions += 1;
  }
  for (const ev of events) {
    const entry = ensureSrc(ev.source);
    entry.visitorsSet.add(ev.visitor_id);
    if (ev.event_name === 'view_item') entry.productViews += 1;
    if (ev.event_name === 'add_to_cart') entry.addToCart += 1;
  }
  for (const o of orderAttrs) {
    if (['cancelled', 'returned', 'refunded'].includes(o.order_status)) continue;
    const entry = ensureSrc(o.last_non_direct_source || 'Direct');
    entry.orders += 1;
    entry.revenue += Number(o.order_value || 0);
  }

  const trafficSources = Array.from(sourceMap.values())
    .map((entry) => ({
      source: entry.source,
      visitors: entry.visitorsSet.size,
      sessions: entry.sessions,
      productViews: entry.productViews,
      addToCart: entry.addToCart,
      orders: entry.orders,
      revenue: entry.revenue,
      conversionRate:
        entry.sessions > 0 ? Number(((entry.orders / entry.sessions) * 100).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue || b.sessions - a.sessions);

  // Engagement & Clicks
  let buttonClicks = 0;
  let productCardClicks = 0;
  let navClicks = 0;
  let whatsappClicks = 0;
  let phoneClicks = 0;
  let searchCount = 0;
  const scrollMilestones: Record<string, number> = { '25': 0, '50': 0, '75': 0, '90': 0 };
  const searchTerms = new Map<string, number>();
  const clickLabels = new Map<string, number>();

  for (const ev of events) {
    let meta: Record<string, unknown> = {};
    try {
      meta = JSON.parse(ev.meta_json || '{}');
    } catch {
      meta = {};
    }
    if (ev.event_name === 'whatsapp_click') whatsappClicks += 1;
    else if (ev.event_name === 'phone_click') phoneClicks += 1;
    else if (ev.event_name === 'select_item') productCardClicks += 1;
    else if (ev.event_name === 'click') {
      const kind = String(meta.kind || 'button');
      if (kind === 'navigation' || kind === 'category') navClicks += 1;
      else if (kind === 'product_card') productCardClicks += 1;
      else buttonClicks += 1;
      const label = String(meta.label || ev.page_path || 'Button').slice(0, 60);
      clickLabels.set(label, (clickLabels.get(label) || 0) + 1);
    } else if (ev.event_name === 'scroll') {
      const pct = String(meta.percent || '');
      if (pct in scrollMilestones) scrollMilestones[pct] += 1;
    } else if (ev.event_name === 'search') {
      searchCount += 1;
      const q = String(meta.query || '').trim().toLowerCase();
      if (q) searchTerms.set(q, (searchTerms.get(q) || 0) + 1);
    }
  }

  // Product analytics
  const prodMap = new Map<
    number,
    {
      productId: number;
      productName: string;
      views: number;
      viewersSet: Set<string>;
      clicks: number;
      addToCart: number;
      checkoutStarts: number;
      purchases: number;
      revenue: number;
    }
  >();

  for (const ev of events) {
    if (!ev.product_id) continue;
    if (!prodMap.has(ev.product_id)) {
      prodMap.set(ev.product_id, {
        productId: ev.product_id,
        productName: ev.product_name || `Product #${ev.product_id}`,
        views: 0,
        viewersSet: new Set(),
        clicks: 0,
        addToCart: 0,
        checkoutStarts: 0,
        purchases: 0,
        revenue: 0,
      });
    }
    const p = prodMap.get(ev.product_id)!;
    if (ev.product_name) p.productName = ev.product_name;
    if (ev.event_name === 'view_item') {
      p.views += 1;
      p.viewersSet.add(ev.visitor_id);
    } else if (ev.event_name === 'select_item' || ev.event_name === 'click') {
      p.clicks += 1;
    } else if (ev.event_name === 'add_to_cart') {
      p.addToCart += 1;
    } else if (ev.event_name === 'begin_checkout') {
      p.checkoutStarts += 1;
    } else if (ev.event_name === 'purchase') {
      p.purchases += Number(ev.quantity || 1);
      p.revenue += Number(ev.value || 0);
    }
  }

  const products = Array.from(prodMap.values())
    .map((p) => ({
      productId: p.productId,
      productName: p.productName,
      views: p.views,
      uniqueViewers: p.viewersSet.size,
      clicks: p.clicks,
      addToCart: p.addToCart,
      checkoutStarts: p.checkoutStarts,
      purchases: p.purchases,
      revenue: p.revenue,
      conversionRate: p.views > 0 ? Number(((p.purchases / p.views) * 100).toFixed(2)) : 0,
      cartAbandonmentRate:
        p.addToCart > 0
          ? Number((((p.addToCart - Math.min(p.addToCart, p.purchases)) / p.addToCart) * 100).toFixed(2))
          : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue || b.views - a.views);

  // Campaigns
  const campMap = new Map<
    string,
    {
      campaign: string;
      source: string;
      medium: string;
      visitorsSet: Set<string>;
      orders: number;
      revenue: number;
    }
  >();

  for (const s of sessions) {
    if (!s.campaign) continue;
    const key = `${s.campaign}::${s.source}::${s.medium}`;
    if (!campMap.has(key)) {
      campMap.set(key, {
        campaign: s.campaign,
        source: s.source,
        medium: s.medium || '-',
        visitorsSet: new Set(),
        orders: 0,
        revenue: 0,
      });
    }
    campMap.get(key)!.visitorsSet.add(s.visitor_id);
  }
  for (const o of orderAttrs) {
    if (!o.utm_campaign || ['cancelled', 'returned', 'refunded'].includes(o.order_status)) continue;
    const key = `${o.utm_campaign}::${o.last_non_direct_source}::${o.utm_medium || '-'}`;
    if (!campMap.has(key)) {
      campMap.set(key, {
        campaign: o.utm_campaign,
        source: o.last_non_direct_source,
        medium: o.utm_medium || '-',
        visitorsSet: new Set(o.visitor_id ? [o.visitor_id] : []),
        orders: 0,
        revenue: 0,
      });
    }
    const c = campMap.get(key)!;
    c.orders += 1;
    c.revenue += Number(o.order_value || 0);
  }

  const campaigns = Array.from(campMap.values())
    .map((c) => ({
      campaign: c.campaign,
      source: c.source,
      medium: c.medium,
      visitors: c.visitorsSet.size,
      orders: c.orders,
      revenue: c.revenue,
      conversionRate:
        c.visitorsSet.size > 0 ? Number(((c.orders / c.visitorsSet.size) * 100).toFixed(2)) : 0,
      roi: null, // No fabricated ad spend data
    }))
    .sort((a, b) => b.revenue - a.revenue || b.visitors - a.visitors);

  // Journey Funnel (session-based drop-off)
  const landingSessions = totalSessions;
  const categorySessions = new Set(
    events.filter((e) => e.event_name === 'view_item_list' || e.page_path.startsWith('/category') || e.page_path.startsWith('/collections')).map((e) => e.session_id)
  ).size;
  const productSessions = new Set(
    events.filter((e) => e.event_name === 'view_item').map((e) => e.session_id)
  ).size;
  const cartSessions = new Set(
    events.filter((e) => e.event_name === 'add_to_cart').map((e) => e.session_id)
  ).size;
  const checkoutSessions = new Set(
    events.filter((e) => e.event_name === 'begin_checkout').map((e) => e.session_id)
  ).size;
  const purchaseSessions = ordersPlaced;

  const journey = [
    { stage: 'Landing Page', count: landingSessions },
    { stage: 'Category / Collection', count: categorySessions },
    { stage: 'Product View', count: productSessions },
    { stage: 'Add to Cart', count: cartSessions },
    { stage: 'Checkout Started', count: checkoutSessions },
    { stage: 'Purchase Completed', count: purchaseSessions },
  ].map((step, idx, arr) => {
    const prev = idx === 0 ? step.count : arr[idx - 1].count;
    const dropOff =
      idx === 0 || prev === 0 ? 0 : Number((((prev - Math.min(prev, step.count)) / prev) * 100).toFixed(1));
    return { ...step, dropOffPct: dropOff };
  });

  // Device breakdown
  const deviceCounts = { mobile: 0, desktop: 0, tablet: 0 };
  for (const s of sessions) {
    const d = (s.device_type || 'desktop').toLowerCase();
    if (d === 'mobile') deviceCounts.mobile += 1;
    else if (d === 'tablet') deviceCounts.tablet += 1;
    else deviceCounts.desktop += 1;
  }

  // Geography breakdown
  const geoMap = new Map<
    string,
    { country: string; city: string; visitorsSet: Set<string>; orders: number; revenue: number }
  >();
  for (const s of sessions) {
    const country = s.country || 'Pakistan';
    const city = s.city || 'Unknown';
    const key = `${country}::${city}`;
    if (!geoMap.has(key)) {
      geoMap.set(key, { country, city, visitorsSet: new Set(), orders: 0, revenue: 0 });
    }
    geoMap.get(key)!.visitorsSet.add(s.visitor_id);
  }

  const geography = Array.from(geoMap.values())
    .map((g) => ({
      country: g.country,
      city: g.city,
      visitors: g.visitorsSet.size,
      orders: g.orders,
      revenue: g.revenue,
    }))
    .sort((a, b) => b.visitors - a.visitors)
    .slice(0, 25);

  // Daily trend
  const trendMap = new Map<
    string,
    { day: string; visitors: number; sessions: number; orders: number; revenue: number }
  >();
  for (const row of dailyRows) {
    if (!trendMap.has(row.day)) {
      trendMap.set(row.day, { day: row.day, visitors: 0, sessions: 0, orders: 0, revenue: 0 });
    }
    const t = trendMap.get(row.day)!;
    t.visitors += Number(row.visitors || 0);
    t.sessions += Number(row.sessions || 0);
    t.orders += Number(row.orders_placed || 0);
    t.revenue += Number(row.revenue || 0);
  }

  res.json({
    success: true,
    range: { range, fromDay, toDay },
    overview: {
      activeVisitors: Number(activeVisitorsRow?.cnt || 0),
      todayVisitors: Number(todayVisitorsRow?.cnt || 0),
      uniqueVisitors,
      totalSessions,
      pageViews,
      productViews,
      totalClicks,
      addToCart,
      checkoutStarts,
      ordersPlaced,
      confirmedOrders,
      dispatchedOrders,
      deliveredOrders,
      cancelledOrders,
      refundedOrders,
      grossRevenue,
      confirmedRevenue,
      conversionRate: totalSessions > 0 ? Number(((ordersPlaced / totalSessions) * 100).toFixed(2)) : 0,
    },
    liveVisitors: liveSessions.map((ls) => ({
      visitorId: ls.visitor_id,
      sessionId: ls.session_id,
      visitTime: ls.last_activity_at,
      source: ls.source,
      currentPage: ls.current_page || '/',
      productViewed: ls.last_product_name || '—',
      device: ls.device_type,
      city: ls.city || ls.country || 'Unknown',
      status: ls.converted ? 'Converted' : ls.ended_at ? 'Ended' : ls.last_activity_at >= fiveMinsAgo ? 'Active' : 'Idle',
    })),
    trafficSources,
    engagement: {
      buttonClicks,
      productCardClicks,
      navClicks,
      whatsappClicks,
      phoneClicks,
      searchCount,
      scrollMilestones,
      topSearches: Array.from(searchTerms.entries())
        .map(([query, count]) => ({ query, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10),
      topClicks: Array.from(clickLabels.entries())
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10),
    },
    products,
    cartCheckout: {
      cartAdditions: addToCart,
      cartRemovals: removeFromCart,
      checkoutStarts,
      checkoutCompleted: ordersPlaced,
      checkoutErrors,
      abandonedCarts: Math.max(0, cartSessions - ordersPlaced),
      cartToPurchaseRate:
        addToCart > 0 ? Number(((ordersPlaced / addToCart) * 100).toFixed(2)) : 0,
    },
    campaigns,
    journey,
    devices: [
      { device: 'Mobile', count: deviceCounts.mobile },
      { device: 'Desktop', count: deviceCounts.desktop },
      { device: 'Tablet', count: deviceCounts.tablet },
    ],
    geography,
    dailyTrend: Array.from(trendMap.values()),
    orderAttributions: orderAttrs.slice(0, 50).map((o) => ({
      orderId: o.order_id,
      orderNumber: o.order_number,
      visitorId: o.visitor_id,
      firstTouchSource: o.first_touch_source,
      lastNonDirectSource: o.last_non_direct_source,
      utmCampaign: o.utm_campaign,
      landingPage: o.landing_page,
      orderValue: Number(o.order_value || 0),
      orderStatus: o.order_status,
      paymentMethod: o.payment_method,
      orderedAt: o.ordered_at,
    })),
  });
});

// CSV Export for Reports
adminAnalyticsRouter.get('/export', async (req, res) => {
  const range = String(req.query.range || '30d');
  const fromParam = typeof req.query.from === 'string' ? req.query.from : undefined;
  const toParam = typeof req.query.to === 'string' ? req.query.to : undefined;
  const { fromIso, toIso, fromDay, toDay } = resolveDateRange(range, fromParam, toParam);

  const rows = await dbAll<{
    order_number: string;
    ordered_at: string;
    first_touch_source: string;
    last_non_direct_source: string;
    utm_campaign: string;
    landing_page: string;
    order_value: number;
    order_status: string;
    payment_method: string;
  }>(
    'SELECT order_number, ordered_at, first_touch_source, last_non_direct_source, utm_campaign, landing_page, order_value, order_status, payment_method FROM analytics_order_attributions WHERE is_test = 0 AND ordered_at >= ? AND ordered_at <= ? ORDER BY ordered_at DESC',
    [fromIso, toIso]
  );

  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [
    ['Order Number', 'Ordered At', 'First-Touch Source', 'Last Non-Direct Source', 'Campaign', 'Landing Page', 'Value (PKR)', 'Status', 'Payment'].join(','),
    ...rows.map((r) =>
      [
        esc(r.order_number),
        esc(r.ordered_at),
        esc(r.first_touch_source),
        esc(r.last_non_direct_source),
        esc(r.utm_campaign),
        esc(r.landing_page),
        Number(r.order_value || 0).toFixed(2),
        esc(r.order_status),
        esc(r.payment_method),
      ].join(',')
    ),
  ];

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="mixly-analytics-${fromDay}-to-${toDay}.csv"`);
  res.send(lines.join('\n'));
});

// Admin Analytics Settings (GA4, GTM, Meta Pixel, Retention)
adminAnalyticsRouter.get('/settings', async (_req, res) => {
  const row = await dbGet<{
    retention_days: number;
    ga4_measurement_id: string;
    gtm_container_id: string;
    meta_pixel_id: string;
    capi_enabled: number;
    updated_at: string;
  }>('SELECT * FROM analytics_settings WHERE id = 1');

  res.json({
    success: true,
    settings: {
      retentionDays: row?.retention_days ?? 365,
      ga4MeasurementId: row?.ga4_measurement_id || process.env.GA4_MEASUREMENT_ID || '',
      gtmContainerId: row?.gtm_container_id || process.env.GTM_CONTAINER_ID || '',
      metaPixelId: row?.meta_pixel_id || process.env.META_PIXEL_ID || '',
      capiEnabled: Boolean(row?.capi_enabled),
      capiTokenConfigured: Boolean(process.env.META_CAPI_ACCESS_TOKEN),
    },
  });
});

const updateSettingsSchema = z.object({
  retentionDays: z.number().int().min(30).max(1825),
  ga4MeasurementId: z.string().trim().max(64).default(''),
  gtmContainerId: z.string().trim().max(64).default(''),
  metaPixelId: z.string().trim().max(64).default(''),
  capiEnabled: z.boolean().default(false),
});

adminAnalyticsRouter.put('/settings', async (req, res) => {
  const parsed = updateSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: 'Invalid settings payload.' });
    return;
  }
  const d = parsed.data;
  const now = new Date().toISOString();

  await dbRun(
    `UPDATE analytics_settings SET
      retention_days = ?,
      ga4_measurement_id = ?,
      gtm_container_id = ?,
      meta_pixel_id = ?,
      capi_enabled = ?,
      updated_at = ?
    WHERE id = 1`,
    [d.retentionDays, d.ga4MeasurementId, d.gtmContainerId, d.metaPixelId, d.capiEnabled ? 1 : 0, now]
  );

  // Enforce retention policy immediately if requested
  const cutoff = new Date(Date.now() - d.retentionDays * 86400_000).toISOString();
  await dbRun('DELETE FROM analytics_events WHERE occurred_at < ?', [cutoff]);

  res.json({ success: true });
});
