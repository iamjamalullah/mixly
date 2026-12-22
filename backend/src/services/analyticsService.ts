import crypto from 'node:crypto';
import type { Request } from 'express';
import { dbAll, dbGet, dbRun } from '../db/adapter.js';

export const ALLOWED_EVENT_NAMES = new Set([
  'page_view',
  'session_start',
  'session_end',
  'click',
  'scroll',
  'search',
  'outbound_click',
  'whatsapp_click',
  'phone_click',
  'view_item_list',
  'view_item',
  'select_item',
  'add_to_cart',
  'remove_from_cart',
  'view_cart',
  'begin_checkout',
  'add_shipping_info',
  'add_payment_info',
  'checkout_error',
  'purchase',
  'refund',
  'order_cancelled',
]);

export type TrafficChannel =
  | 'Google Organic'
  | 'Google Ads'
  | 'Bing Organic'
  | 'Facebook Ads'
  | 'Facebook'
  | 'Instagram Ads'
  | 'Instagram'
  | 'YouTube'
  | 'TikTok'
  | 'ChatGPT'
  | 'Gemini'
  | 'Perplexity'
  | 'Other AI Referrals'
  | 'WhatsApp'
  | 'Email'
  | 'Affiliate'
  | 'Referral'
  | 'Direct'
  | 'Other';

export interface IncomingAnalyticsEvent {
  event_id: string;
  event_name: string;
  visitor_id: string;
  session_id: string;
  timestamp?: string;
  page_url?: string;
  page_path?: string;
  referrer?: string;
  product_id?: number | null;
  product_name?: string;
  category?: string;
  quantity?: number | null;
  value?: number | null;
  currency?: string;
  device_type?: string;
  browser?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  gclid?: string;
  fbclid?: string;
  ttclid?: string;
  consent_status?: string;
  is_test?: boolean;
  meta?: Record<string, unknown>;
}

const PAID_MEDIUMS = new Set(['cpc', 'ppc', 'paid', 'paid_social', 'paidsocial', 'ads', 'display', 'cpm']);

function extractHostname(rawUrl: string): string {
  if (!rawUrl) return '';
  try {
    return new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return rawUrl.toLowerCase().replace(/^https?:\/\//, '').split('/')[0].replace(/^www\./, '');
  }
}

export function classifyTrafficSource(input: {
  referrer?: string;
  utm_source?: string;
  utm_medium?: string;
  page_url?: string;
  gclid?: string;
  fbclid?: string;
  ttclid?: string;
}): TrafficChannel {
  const utmSrc = (input.utm_source || '').trim().toLowerCase();
  const utmMed = (input.utm_medium || '').trim().toLowerCase();
  const refHost = extractHostname(input.referrer || '');
  const isPaid = PAID_MEDIUMS.has(utmMed) || utmSrc.includes('ads') || utmSrc === 'cpc';

  let urlParams: URLSearchParams | null = null;
  if (input.page_url) {
    try {
      urlParams = new URL(input.page_url, 'https://mixly.pk').searchParams;
    } catch {
      urlParams = null;
    }
  }
  const hasGclid = Boolean(input.gclid || urlParams?.get('gclid') || urlParams?.get('gad_source'));
  const hasFbclid = Boolean(input.fbclid || urlParams?.get('fbclid'));
  const hasTtclid = Boolean(input.ttclid || urlParams?.get('ttclid'));
  const hasAffiliateParam = Boolean(urlParams?.get('aff_id') || urlParams?.get('affiliate'));

  // 1. Click IDs & Paid UTM priority
  if (hasGclid || (utmSrc.includes('google') && isPaid)) return 'Google Ads';
  if (utmSrc.includes('instagram') || utmSrc === 'ig') {
    return isPaid || hasFbclid ? 'Instagram Ads' : 'Instagram';
  }
  if (utmSrc.includes('facebook') || utmSrc === 'fb') {
    return isPaid || hasFbclid ? 'Facebook Ads' : 'Facebook';
  }
  if (hasFbclid) {
    if (refHost.includes('instagram')) return 'Instagram Ads';
    return 'Facebook Ads';
  }
  if (hasTtclid || utmSrc.includes('tiktok')) return 'TikTok';
  if (utmSrc.includes('youtube') || utmSrc === 'yt') return 'YouTube';
  if (utmSrc.includes('whatsapp') || utmSrc === 'wa') return 'WhatsApp';
  if (utmSrc.includes('chatgpt') || utmSrc.includes('openai')) return 'ChatGPT';
  if (utmSrc.includes('gemini') || utmSrc.includes('bard')) return 'Gemini';
  if (utmSrc.includes('perplexity')) return 'Perplexity';
  if (utmMed === 'email' || utmSrc === 'email' || utmSrc === 'newsletter') return 'Email';
  if (utmMed === 'affiliate' || utmSrc === 'affiliate' || hasAffiliateParam) return 'Affiliate';
  if (utmSrc.includes('bing')) return 'Bing Organic';
  if (utmSrc.includes('google')) return 'Google Organic';

  // 2. Referrer hostname classification (evidence-based)
  if (refHost && !refHost.includes('mixly.pk') && !refHost.includes('localhost') && !refHost.includes('127.0.0.1')) {
    if (refHost.includes('chatgpt.com') || refHost.includes('chat.openai.com')) return 'ChatGPT';
    if (refHost.includes('gemini.google.com') || refHost.includes('bard.google.com')) return 'Gemini';
    if (refHost.includes('perplexity.ai')) return 'Perplexity';
    if (
      refHost.includes('claude.ai') ||
      refHost.includes('copilot.microsoft.com') ||
      refHost.includes('you.com') ||
      refHost.includes('phind.com') ||
      refHost.includes('poe.com') ||
      refHost.includes('grok.com') ||
      refHost === 'x.ai'
    ) {
      return 'Other AI Referrals';
    }
    if (refHost.includes('instagram.com') || refHost === 'ig.me') return 'Instagram';
    if (refHost.includes('facebook.com') || refHost === 'fb.com' || refHost === 'fb.me') return 'Facebook';
    if (refHost.includes('youtube.com') || refHost === 'youtu.be') return 'YouTube';
    if (refHost.includes('tiktok.com')) return 'TikTok';
    if (refHost.includes('whatsapp.com') || refHost === 'wa.me' || refHost === 'l.wl.co') return 'WhatsApp';
    if (refHost === 'bing.com' || refHost.endsWith('.bing.com')) return 'Bing Organic';
    if (refHost === 'google.com' || refHost.startsWith('google.') || refHost.includes('.google.')) {
      return 'Google Organic';
    }
    return 'Referral';
  }

  if (utmSrc || utmMed) return 'Other';
  return 'Direct';
}

export function mapChannelToOrderAcquisition(channel: string): string {
  switch (channel) {
    case 'Instagram':
    case 'Instagram Ads':
      return 'Instagram';
    case 'Facebook':
    case 'Facebook Ads':
      return 'Facebook';
    case 'Google Organic':
      return 'Google';
    case 'Google Ads':
      return 'Paid Ads';
    case 'WhatsApp':
      return 'WhatsApp';
    case 'Direct':
      return 'Direct Traffic';
    default:
      return channel || 'Unattributed';
  }
}

export function extractGeoFromRequest(req?: Request): { country: string; city: string } {
  if (!req) return { country: '', city: '' };
  const rawCountry = String(
    req.headers['x-vercel-ip-country'] || req.headers['cf-ipcountry'] || ''
  ).trim();
  const rawCity = String(req.headers['x-vercel-ip-city'] || '').trim();
  let city = rawCity;
  try {
    city = decodeURIComponent(rawCity);
  } catch {
    city = rawCity;
  }
  return {
    country: rawCountry.slice(0, 64),
    city: city.slice(0, 80),
  };
}

function toDayIso(ts?: string): string {
  const d = ts ? new Date(ts) : new Date();
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  return d.toISOString().slice(0, 10);
}

function toIsoString(ts?: string): string {
  const d = ts ? new Date(ts) : new Date();
  if (Number.isNaN(d.getTime())) return new Date().toISOString();
  return d.toISOString();
}

async function upsertDailyAggregate(
  day: string,
  source: string,
  deltas: Partial<{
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
  }>
): Promise<void> {
  const existing = await dbGet<{ day: string }>(
    'SELECT day FROM analytics_daily_aggregates WHERE day = ? AND source = ?',
    [day, source]
  );
  if (!existing) {
    await dbRun(
      `INSERT INTO analytics_daily_aggregates (
        day, source, visitors, sessions, page_views, product_views, clicks,
        add_to_cart, checkout_starts, orders_placed, confirmed_orders, revenue
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        day,
        source,
        deltas.visitors || 0,
        deltas.sessions || 0,
        deltas.page_views || 0,
        deltas.product_views || 0,
        deltas.clicks || 0,
        deltas.add_to_cart || 0,
        deltas.checkout_starts || 0,
        deltas.orders_placed || 0,
        deltas.confirmed_orders || 0,
        deltas.revenue || 0,
      ]
    );
    return;
  }

  await dbRun(
    `UPDATE analytics_daily_aggregates SET
      visitors = visitors + ?,
      sessions = sessions + ?,
      page_views = page_views + ?,
      product_views = product_views + ?,
      clicks = clicks + ?,
      add_to_cart = add_to_cart + ?,
      checkout_starts = checkout_starts + ?,
      orders_placed = orders_placed + ?,
      confirmed_orders = confirmed_orders + ?,
      revenue = revenue + ?
    WHERE day = ? AND source = ?`,
    [
      deltas.visitors || 0,
      deltas.sessions || 0,
      deltas.page_views || 0,
      deltas.product_views || 0,
      deltas.clicks || 0,
      deltas.add_to_cart || 0,
      deltas.checkout_starts || 0,
      deltas.orders_placed || 0,
      deltas.confirmed_orders || 0,
      deltas.revenue || 0,
      day,
      source,
    ]
  );
}

async function upsertProductMetric(
  day: string,
  productId: number,
  productName: string,
  deltas: Partial<{
    views: number;
    clicks: number;
    add_to_cart: number;
    checkout_starts: number;
    purchases: number;
    revenue: number;
  }>
): Promise<void> {
  if (!productId) return;
  const existing = await dbGet<{ day: string }>(
    'SELECT day FROM analytics_product_metrics WHERE day = ? AND product_id = ?',
    [day, productId]
  );
  if (!existing) {
    await dbRun(
      `INSERT INTO analytics_product_metrics (
        day, product_id, product_name, views, clicks, add_to_cart, checkout_starts, purchases, revenue
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        day,
        productId,
        productName || '',
        deltas.views || 0,
        deltas.clicks || 0,
        deltas.add_to_cart || 0,
        deltas.checkout_starts || 0,
        deltas.purchases || 0,
        deltas.revenue || 0,
      ]
    );
    return;
  }
  await dbRun(
    `UPDATE analytics_product_metrics SET
      product_name = CASE WHEN ? != '' THEN ? ELSE product_name END,
      views = views + ?,
      clicks = clicks + ?,
      add_to_cart = add_to_cart + ?,
      checkout_starts = checkout_starts + ?,
      purchases = purchases + ?,
      revenue = revenue + ?
    WHERE day = ? AND product_id = ?`,
    [
      productName || '',
      productName || '',
      deltas.views || 0,
      deltas.clicks || 0,
      deltas.add_to_cart || 0,
      deltas.checkout_starts || 0,
      deltas.purchases || 0,
      deltas.revenue || 0,
      day,
      productId,
    ]
  );
}

export async function ingestAnalyticsEvent(
  ev: IncomingAnalyticsEvent,
  req?: Request
): Promise<{ accepted: boolean; deduplicated: boolean; source: TrafficChannel }> {
  const occurredAt = toIsoString(ev.timestamp);
  const day = toDayIso(occurredAt);
  const geo = extractGeoFromRequest(req);
  const isTest = ev.is_test ? 1 : 0;

  // Deduplication check
  const dup = await dbGet<{ id: number }>(
    'SELECT id FROM analytics_events WHERE event_id = ?',
    [ev.event_id]
  );
  if (dup) {
    return {
      accepted: true,
      deduplicated: true,
      source: classifyTrafficSource(ev),
    };
  }

  let classifiedSource = classifyTrafficSource(ev);
  const utmSource = (ev.utm_source || '').slice(0, 120);
  const utmMedium = (ev.utm_medium || '').slice(0, 120);
  const utmCampaign = (ev.utm_campaign || '').slice(0, 160);
  const utmContent = (ev.utm_content || '').slice(0, 160);
  const utmTerm = (ev.utm_term || '').slice(0, 160);
  const pageUrl = (ev.page_url || '').slice(0, 600);
  const pagePath = (ev.page_path || '').slice(0, 300);
  const referrer = (ev.referrer || '').slice(0, 500);
  const deviceType = (ev.device_type || 'desktop').slice(0, 32);
  const browser = (ev.browser || 'Unknown').slice(0, 64);
  const consentStatus = (ev.consent_status || 'essential').slice(0, 32);

  // Preserve original visitor attribution: never overwrite first_source!
  const existingVisitor = await dbGet<{
    visitor_id: string;
    first_source: string;
    last_non_direct_source: string;
    visit_count: number;
  }>(
    'SELECT visitor_id, first_source, last_non_direct_source, visit_count FROM analytics_visitors WHERE visitor_id = ?',
    [ev.visitor_id]
  );

  let isNewVisitor = false;
  if (!existingVisitor && !isTest) {
    isNewVisitor = true;
    await dbRun(
      `INSERT INTO analytics_visitors (
        visitor_id, first_seen_at, last_seen_at, visit_count,
        first_source, first_medium, first_campaign, first_referrer, first_landing_page,
        last_non_direct_source, last_non_direct_medium, last_non_direct_campaign,
        device_type, browser, country, city, consent_status
      ) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        ev.visitor_id,
        occurredAt,
        occurredAt,
        classifiedSource,
        utmMedium,
        utmCampaign,
        referrer,
        pagePath || pageUrl,
        classifiedSource,
        utmMedium,
        utmCampaign,
        deviceType,
        browser,
        geo.country,
        geo.city,
        consentStatus,
      ]
    );
  } else if (existingVisitor && !isTest) {
    const nextNonDirectSource =
      classifiedSource !== 'Direct'
        ? classifiedSource
        : existingVisitor.last_non_direct_source;
    await dbRun(
      `UPDATE analytics_visitors SET
        last_seen_at = ?,
        last_non_direct_source = ?,
        last_non_direct_medium = CASE WHEN ? != 'Direct' THEN ? ELSE last_non_direct_medium END,
        last_non_direct_campaign = CASE WHEN ? != '' THEN ? ELSE last_non_direct_campaign END,
        device_type = ?,
        browser = ?,
        country = CASE WHEN ? != '' THEN ? ELSE country END,
        city = CASE WHEN ? != '' THEN ? ELSE city END,
        consent_status = ?
      WHERE visitor_id = ?`,
      [
        occurredAt,
        nextNonDirectSource,
        classifiedSource,
        utmMedium,
        utmCampaign,
        utmCampaign,
        deviceType,
        browser,
        geo.country,
        geo.country,
        geo.city,
        geo.city,
        consentStatus,
        ev.visitor_id,
      ]
    );
  }

  // Upsert session
  const existingSession = await dbGet<{
    session_id: string;
    started_at: string;
    source: string;
  }>(
    'SELECT session_id, started_at, source FROM analytics_sessions WHERE session_id = ?',
    [ev.session_id]
  );

  let isNewSession = false;
  if (!existingSession && !isTest) {
    isNewSession = true;
    if (existingVisitor) {
      await dbRun('UPDATE analytics_visitors SET visit_count = visit_count + 1 WHERE visitor_id = ?', [
        ev.visitor_id,
      ]);
    }
    await dbRun(
      `INSERT INTO analytics_sessions (
        session_id, visitor_id, started_at, last_activity_at, duration_seconds,
        is_returning, landing_page, current_page, exit_page, referrer,
        source, medium, campaign, utm_content, utm_term,
        device_type, browser, country, city
      ) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        ev.session_id,
        ev.visitor_id,
        occurredAt,
        occurredAt,
        existingVisitor ? 1 : 0,
        pagePath || pageUrl,
        pagePath || pageUrl,
        pagePath || pageUrl,
        referrer,
        classifiedSource,
        utmMedium,
        utmCampaign,
        utmContent,
        utmTerm,
        deviceType,
        browser,
        geo.country,
        geo.city,
      ]
    );

    await dbRun(
      `INSERT INTO analytics_attributions (
        visitor_id, session_id, touched_at, source, medium, campaign,
        utm_content, utm_term, referrer, landing_page, touch_type
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        ev.visitor_id,
        ev.session_id,
        occurredAt,
        classifiedSource,
        utmMedium,
        utmCampaign,
        utmContent,
        utmTerm,
        referrer,
        pagePath || pageUrl,
        isNewVisitor ? 'first_touch' : classifiedSource !== 'Direct' ? 'non_direct_touch' : 'session',
      ]
    );
  } else if (existingSession && !isTest) {
    // Keep session's original non-direct source if current event is Direct
    if (classifiedSource === 'Direct' && existingSession.source && existingSession.source !== 'Direct') {
      classifiedSource = existingSession.source as TrafficChannel;
    }
    const startMs = new Date(existingSession.started_at).getTime();
    const nowMs = new Date(occurredAt).getTime();
    const durationSec =
      Number.isFinite(startMs) && Number.isFinite(nowMs) && nowMs >= startMs
        ? Math.min(86400, Math.round((nowMs - startMs) / 1000))
        : 0;

    await dbRun(
      `UPDATE analytics_sessions SET
        last_activity_at = ?,
        duration_seconds = ?,
        current_page = CASE WHEN ? != '' THEN ? ELSE current_page END,
        exit_page = CASE WHEN ? != '' THEN ? ELSE exit_page END,
        ended_at = CASE WHEN ? = 'session_end' THEN ? ELSE ended_at END,
        page_views = page_views + ?,
        product_views = product_views + ?,
        clicks = clicks + ?,
        cart_adds = cart_adds + ?,
        checkout_starts = checkout_starts + ?,
        converted = CASE WHEN ? = 'purchase' THEN 1 ELSE converted END,
        last_product_name = CASE WHEN ? != '' THEN ? ELSE last_product_name END
      WHERE session_id = ?`,
      [
        occurredAt,
        durationSec,
        pagePath,
        pagePath,
        pagePath,
        pagePath,
        ev.event_name,
        occurredAt,
        ev.event_name === 'page_view' ? 1 : 0,
        ev.event_name === 'view_item' ? 1 : 0,
        ev.event_name === 'click' || ev.event_name === 'whatsapp_click' || ev.event_name === 'phone_click' || ev.event_name === 'select_item' ? 1 : 0,
        ev.event_name === 'add_to_cart' ? 1 : 0,
        ev.event_name === 'begin_checkout' ? 1 : 0,
        ev.event_name,
        ev.product_name || '',
        ev.product_name || '',
        ev.session_id,
      ]
    );
  }

  // Insert immutable event row
  await dbRun(
    `INSERT INTO analytics_events (
      event_id, event_name, visitor_id, session_id, occurred_at,
      page_url, page_path, referrer, product_id, product_name, category,
      quantity, value, currency, device_type, browser, country, city,
      source, utm_source, utm_medium, utm_campaign, utm_content, utm_term,
      consent_status, is_test, meta_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      ev.event_id,
      ev.event_name,
      ev.visitor_id,
      ev.session_id,
      occurredAt,
      pageUrl,
      pagePath,
      referrer,
      ev.product_id ?? null,
      (ev.product_name || '').slice(0, 200),
      (ev.category || '').slice(0, 120),
      ev.quantity ?? null,
      ev.value ?? null,
      (ev.currency || 'PKR').slice(0, 12),
      deviceType,
      browser,
      geo.country,
      geo.city,
      classifiedSource,
      utmSource,
      utmMedium,
      utmCampaign,
      utmContent,
      utmTerm,
      consentStatus,
      isTest,
      JSON.stringify(ev.meta || {}),
    ]
  );

  // Update daily & product rollups ONLY for real (non-test) traffic
  if (!isTest) {
    const isClick =
      ev.event_name === 'click' ||
      ev.event_name === 'whatsapp_click' ||
      ev.event_name === 'phone_click' ||
      ev.event_name === 'select_item';

    await upsertDailyAggregate(day, classifiedSource, {
      visitors: isNewVisitor ? 1 : 0,
      sessions: isNewSession ? 1 : 0,
      page_views: ev.event_name === 'page_view' ? 1 : 0,
      product_views: ev.event_name === 'view_item' ? 1 : 0,
      clicks: isClick ? 1 : 0,
      add_to_cart: ev.event_name === 'add_to_cart' ? 1 : 0,
      checkout_starts: ev.event_name === 'begin_checkout' ? 1 : 0,
    });

    if (ev.product_id) {
      await upsertProductMetric(day, ev.product_id, ev.product_name || '', {
        views: ev.event_name === 'view_item' ? 1 : 0,
        clicks: ev.event_name === 'select_item' || ev.event_name === 'click' ? 1 : 0,
        add_to_cart: ev.event_name === 'add_to_cart' ? 1 : 0,
        checkout_starts: ev.event_name === 'begin_checkout' ? 1 : 0,
      });
    }
  }

  return { accepted: true, deduplicated: false, source: classifiedSource };
}

export async function recordOrderAttribution(params: {
  orderId: number;
  orderNumber: string;
  visitorId?: string;
  sessionId?: string;
  fallbackSource?: string;
  orderValue: number;
  paymentMethod: string;
  isTest?: boolean;
  items?: Array<{ product_id: number; product_name: string; quantity: number; line_total: number }>;
  req?: Request;
}): Promise<{ firstTouchSource: string; lastNonDirectSource: string }> {
  const now = new Date().toISOString();
  const day = now.slice(0, 10);
  const isTest = params.isTest ? 1 : 0;

  let firstTouch = params.fallbackSource || 'Direct';
  let lastNonDirect = params.fallbackSource || 'Direct';
  let utmCampaign = '';
  let utmMedium = '';
  let utmContent = '';
  let landingPage = '';
  let referrer = '';
  let journey: Array<Record<string, string>> = [];

  if (params.visitorId) {
    const visitor = await dbGet<{
      first_source: string;
      last_non_direct_source: string;
      last_non_direct_campaign: string;
      last_non_direct_medium: string;
      first_landing_page: string;
      first_referrer: string;
    }>(
      `SELECT first_source, last_non_direct_source, last_non_direct_campaign, last_non_direct_medium,
              first_landing_page, first_referrer
       FROM analytics_visitors WHERE visitor_id = ?`,
      [params.visitorId]
    );
    if (visitor) {
      firstTouch = visitor.first_source || firstTouch;
      lastNonDirect =
        visitor.last_non_direct_source && visitor.last_non_direct_source !== 'Direct'
          ? visitor.last_non_direct_source
          : firstTouch;
      utmCampaign = visitor.last_non_direct_campaign || '';
      utmMedium = visitor.last_non_direct_medium || '';
      landingPage = visitor.first_landing_page || '';
      referrer = visitor.first_referrer || '';
    }

    const touches = await dbAll<{
      source: string;
      medium: string;
      campaign: string;
      touched_at: string;
      landing_page: string;
    }>(
      'SELECT source, medium, campaign, touched_at, landing_page FROM analytics_attributions WHERE visitor_id = ? ORDER BY id ASC LIMIT 12',
      [params.visitorId]
    );
    journey = touches.map((t) => ({
      source: t.source,
      medium: t.medium,
      campaign: t.campaign,
      touched_at: t.touched_at,
      landing_page: t.landing_page,
    }));
  }

  if (params.sessionId) {
    const sess = await dbGet<{
      source: string;
      medium: string;
      campaign: string;
      utm_content: string;
      landing_page: string;
      referrer: string;
    }>(
      'SELECT source, medium, campaign, utm_content, landing_page, referrer FROM analytics_sessions WHERE session_id = ?',
      [params.sessionId]
    );
    if (sess) {
      if (sess.source && sess.source !== 'Direct') lastNonDirect = sess.source;
      if (sess.campaign) utmCampaign = sess.campaign;
      if (sess.medium) utmMedium = sess.medium;
      if (sess.utm_content) utmContent = sess.utm_content;
      if (sess.landing_page) landingPage = sess.landing_page;
      if (sess.referrer) referrer = sess.referrer;
    }
  }

  const existing = await dbGet<{ order_id: number }>(
    'SELECT order_id FROM analytics_order_attributions WHERE order_id = ?',
    [params.orderId]
  );

  if (!existing) {
    await dbRun(
      `INSERT INTO analytics_order_attributions (
        order_id, order_number, visitor_id, session_id,
        first_touch_source, last_non_direct_source, utm_campaign, utm_medium, utm_content,
        landing_page, referrer, journey_json, order_value, currency,
        order_status, payment_method, payment_verified, is_test, ordered_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PKR', 'pending', ?, 0, ?, ?)`,
      [
        params.orderId,
        params.orderNumber,
        params.visitorId || '',
        params.sessionId || '',
        firstTouch,
        lastNonDirect,
        utmCampaign,
        utmMedium,
        utmContent,
        landingPage,
        referrer,
        JSON.stringify(journey),
        params.orderValue,
        params.paymentMethod,
        isTest,
        now,
      ]
    );

    // Record deduplicated purchase event
    await ingestAnalyticsEvent(
      {
        event_id: `order_${params.orderId}_purchase`,
        event_name: 'purchase',
        visitor_id: params.visitorId || `order_anon_${params.orderId}`,
        session_id: params.sessionId || `order_sess_${params.orderId}`,
        timestamp: now,
        page_path: '/checkout',
        value: params.orderValue,
        currency: 'PKR',
        utm_campaign: utmCampaign,
        utm_medium: utmMedium,
        utm_content: utmContent,
        is_test: Boolean(isTest),
        meta: { order_id: params.orderId, order_number: params.orderNumber, payment_method: params.paymentMethod },
      },
      params.req
    );

    if (!isTest) {
      await upsertDailyAggregate(day, lastNonDirect, {
        orders_placed: 1,
        revenue: params.orderValue,
      });

      if (Array.isArray(params.items)) {
        for (const item of params.items) {
          await upsertProductMetric(day, item.product_id, item.product_name, {
            purchases: item.quantity,
            revenue: item.line_total,
          });
        }
      }
    }

    // Optional server-side Meta Conversions API (CAPI) Purchase event
    void sendMetaCapiPurchaseIfConfigured({
      eventId: `order_${params.orderId}_purchase`,
      orderNumber: params.orderNumber,
      value: params.orderValue,
      currency: 'PKR',
      sourceUrl: landingPage || 'https://mixly.pk/checkout',
      userAgent: String(params.req?.headers['user-agent'] || ''),
    });
  }

  return { firstTouchSource: firstTouch, lastNonDirectSource: lastNonDirect };
}

export async function syncOrderStatusToAnalytics(params: {
  orderId: number;
  orderNumber: string;
  newStatus: string;
  orderValue: number;
  paymentVerified?: boolean;
}): Promise<void> {
  const row = await dbGet<{
    order_id: number;
    visitor_id: string;
    session_id: string;
    last_non_direct_source: string;
    order_status: string;
    confirmed_at: string | null;
    is_test: number;
  }>('SELECT * FROM analytics_order_attributions WHERE order_id = ?', [params.orderId]);
  if (!row) return;

  const now = new Date().toISOString();
  const day = now.slice(0, 10);
  const st = params.newStatus.toLowerCase();

  const confirmedNow =
    !row.confirmed_at && ['confirmed', 'processing', 'packed', 'shipped', 'in_transit', 'out_for_delivery', 'delivered'].includes(st);

  await dbRun(
    `UPDATE analytics_order_attributions SET
      order_status = ?,
      payment_verified = CASE WHEN ? THEN 1 ELSE payment_verified END,
      confirmed_at = CASE WHEN ? AND confirmed_at IS NULL THEN ? ELSE confirmed_at END,
      delivered_at = CASE WHEN ? = 'delivered' AND delivered_at IS NULL THEN ? ELSE delivered_at END,
      cancelled_at = CASE WHEN ? = 'cancelled' AND cancelled_at IS NULL THEN ? ELSE cancelled_at END,
      refunded_at = CASE WHEN ? IN ('returned', 'refunded') AND refunded_at IS NULL THEN ? ELSE refunded_at END
    WHERE order_id = ?`,
    [
      st,
      params.paymentVerified ? 1 : 0,
      confirmedNow ? 1 : 0,
      now,
      st,
      now,
      st,
      now,
      st,
      now,
      params.orderId,
    ]
  );

  if (confirmedNow && !row.is_test) {
    await upsertDailyAggregate(day, row.last_non_direct_source || 'Direct', {
      confirmed_orders: 1,
    });
  }

  if (st === 'cancelled') {
    await ingestAnalyticsEvent({
      event_id: `order_${params.orderId}_cancelled`,
      event_name: 'order_cancelled',
      visitor_id: row.visitor_id || `order_anon_${params.orderId}`,
      session_id: row.session_id || `order_sess_${params.orderId}`,
      timestamp: now,
      value: params.orderValue,
      currency: 'PKR',
      is_test: Boolean(row.is_test),
      meta: { order_id: params.orderId, order_number: params.orderNumber },
    });
  } else if (st === 'returned' || st === 'refunded') {
    await ingestAnalyticsEvent({
      event_id: `order_${params.orderId}_refund`,
      event_name: 'refund',
      visitor_id: row.visitor_id || `order_anon_${params.orderId}`,
      session_id: row.session_id || `order_sess_${params.orderId}`,
      timestamp: now,
      value: params.orderValue,
      currency: 'PKR',
      is_test: Boolean(row.is_test),
      meta: { order_id: params.orderId, order_number: params.orderNumber },
    });
  }
}

async function sendMetaCapiPurchaseIfConfigured(payload: {
  eventId: string;
  orderNumber: string;
  value: number;
  currency: string;
  sourceUrl: string;
  userAgent: string;
}): Promise<void> {
  const accessToken = process.env.META_CAPI_ACCESS_TOKEN || '';
  if (!accessToken) return;

  try {
    const settings = await dbGet<{ meta_pixel_id: string; capi_enabled: number }>(
      'SELECT meta_pixel_id, capi_enabled FROM analytics_settings WHERE id = 1'
    );
    const pixelId = process.env.META_PIXEL_ID || settings?.meta_pixel_id || '';
    if (!pixelId || (settings && !settings.capi_enabled && !process.env.META_PIXEL_ID)) return;

    const eventTime = Math.floor(Date.now() / 1000);
    const hashOrder = crypto.createHash('sha256').update(payload.orderNumber).digest('hex');

    await fetch(`https://graph.facebook.com/v19.0/${encodeURIComponent(pixelId)}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: [
          {
            event_name: 'Purchase',
            event_time: eventTime,
            event_id: payload.eventId,
            action_source: 'website',
            event_source_url: payload.sourceUrl,
            user_data: {
              external_id: [hashOrder],
              client_user_agent: payload.userAgent || undefined,
            },
            custom_data: {
              currency: payload.currency,
              value: payload.value,
              order_id: payload.orderNumber,
            },
          },
        ],
        access_token: accessToken,
      }),
    });
  } catch {
    // Never break checkout if CAPI network call fails
  }
}
