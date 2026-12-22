const API_BASE = '';

const VISITOR_KEY = 'mixly_vid';
const SESSION_KEY = 'mixly_sid';
const SESSION_LAST_KEY = 'mixly_sid_last';
const FIRST_ATTR_KEY = 'mixly_first_attr';
const LAST_ATTR_KEY = 'mixly_last_attr';
const CONSENT_KEY = 'mixly_consent';

export type ConsentStatus = 'granted' | 'denied' | 'essential';

export interface AttributionSnapshot {
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  utm_term: string;
  gclid: string;
  fbclid: string;
  ttclid: string;
  referrer: string;
  landing_page: string;
  captured_at: string;
}

interface AnalyticsConfig {
  ga4MeasurementId: string;
  gtmContainerId: string;
  metaPixelId: string;
  retentionDays: number;
}

interface QueuedEvent {
  event_id: string;
  event_name: string;
  visitor_id: string;
  session_id: string;
  timestamp: string;
  page_url: string;
  page_path: string;
  referrer: string;
  product_id?: number;
  product_name?: string;
  category?: string;
  quantity?: number;
  value?: number;
  currency?: string;
  device_type: 'mobile' | 'desktop' | 'tablet';
  browser: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  gclid?: string;
  fbclid?: string;
  ttclid?: string;
  consent_status: ConsentStatus;
  meta?: Record<string, unknown>;
}

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>;
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

function genId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getVisitorId(): string {
  if (typeof window === 'undefined') return 'srv_visitor';
  let vid = localStorage.getItem(VISITOR_KEY);
  if (!vid) {
    vid = genId('vis');
    localStorage.setItem(VISITOR_KEY, vid);
  }
  return vid;
}

export function getSessionId(): { sessionId: string; isNew: boolean } {
  if (typeof window === 'undefined') return { sessionId: 'srv_session', isNew: false };
  const now = Date.now();
  const last = Number(sessionStorage.getItem(SESSION_LAST_KEY) || '0');
  let sid = sessionStorage.getItem(SESSION_KEY);
  let isNew = false;

  if (!sid || (last > 0 && now - last > 30 * 60 * 1000)) {
    sid = genId('ses');
    sessionStorage.setItem(SESSION_KEY, sid);
    isNew = true;
  }
  sessionStorage.setItem(SESSION_LAST_KEY, String(now));
  return { sessionId: sid, isNew };
}

function detectDeviceType(): 'mobile' | 'desktop' | 'tablet' {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent.toLowerCase();
  if (/ipad|tablet|(android(?!.*mobile))/.test(ua)) return 'tablet';
  if (/mobi|iphone|ipod|android/.test(ua)) return 'mobile';
  return 'desktop';
}

function detectBrowser(): string {
  if (typeof navigator === 'undefined') return 'Unknown';
  const ua = navigator.userAgent;
  if (ua.includes('Edg/')) return 'Edge';
  if (ua.includes('Chrome/') && !ua.includes('Edg/')) return 'Chrome';
  if (ua.includes('Safari/') && !ua.includes('Chrome/')) return 'Safari';
  if (ua.includes('Firefox/')) return 'Firefox';
  return 'Other';
}

export function getConsentStatus(): ConsentStatus {
  if (typeof window === 'undefined') return 'essential';
  const raw = localStorage.getItem(CONSENT_KEY);
  if (raw === 'granted' || raw === 'denied' || raw === 'essential') return raw;
  return 'essential';
}

export function hasStoredConsentChoice(): boolean {
  if (typeof window === 'undefined') return true;
  const raw = localStorage.getItem(CONSENT_KEY);
  return raw === 'granted' || raw === 'denied' || raw === 'essential';
}

export function setConsentStatus(status: ConsentStatus): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(CONSENT_KEY, status);
  const visitorId = getVisitorId();
  void fetch(`${API_BASE}/api/analytics/consent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    body: JSON.stringify({
      visitor_id: visitorId,
      consent_status: status,
      analytics_allowed: status !== 'denied',
      marketing_allowed: status === 'granted',
    }),
  }).catch(() => {});

  if (status === 'granted') {
    void initExternalTags();
  }
}

export function captureAttributionFromUrl(): AttributionSnapshot {
  if (typeof window === 'undefined') {
    return {
      utm_source: '',
      utm_medium: '',
      utm_campaign: '',
      utm_content: '',
      utm_term: '',
      gclid: '',
      fbclid: '',
      ttclid: '',
      referrer: '',
      landing_page: '/',
      captured_at: new Date().toISOString(),
    };
  }

  const params = new URLSearchParams(window.location.search);
  const ref = document.referrer || '';
  const isExternalRef =
    ref &&
    !ref.includes(window.location.hostname) &&
    !ref.includes('localhost');

  const snapshot: AttributionSnapshot = {
    utm_source: params.get('utm_source') || '',
    utm_medium: params.get('utm_medium') || '',
    utm_campaign: params.get('utm_campaign') || '',
    utm_content: params.get('utm_content') || '',
    utm_term: params.get('utm_term') || '',
    gclid: params.get('gclid') || params.get('gad_source') || '',
    fbclid: params.get('fbclid') || '',
    ttclid: params.get('ttclid') || '',
    referrer: isExternalRef ? ref : '',
    landing_page: window.location.pathname + window.location.search,
    captured_at: new Date().toISOString(),
  };

  // Preserve first-touch forever
  if (!localStorage.getItem(FIRST_ATTR_KEY)) {
    localStorage.setItem(FIRST_ATTR_KEY, JSON.stringify(snapshot));
  }

  const hasSignal = Boolean(
    snapshot.utm_source ||
      snapshot.utm_medium ||
      snapshot.utm_campaign ||
      snapshot.gclid ||
      snapshot.fbclid ||
      snapshot.ttclid ||
      snapshot.referrer
  );

  if (hasSignal || !localStorage.getItem(LAST_ATTR_KEY)) {
    localStorage.setItem(LAST_ATTR_KEY, JSON.stringify(snapshot));
  }

  return snapshot;
}

export function getAttributionContext(): {
  visitorId: string;
  sessionId: string;
  firstTouch: AttributionSnapshot | null;
  lastTouch: AttributionSnapshot | null;
  acquisitionSource: string;
} {
  const visitorId = getVisitorId();
  const { sessionId } = getSessionId();
  let firstTouch: AttributionSnapshot | null = null;
  let lastTouch: AttributionSnapshot | null = null;
  try {
    const f = localStorage.getItem(FIRST_ATTR_KEY);
    if (f) firstTouch = JSON.parse(f);
    const l = localStorage.getItem(LAST_ATTR_KEY);
    if (l) lastTouch = JSON.parse(l);
  } catch {
    // ignore
  }

  const active = lastTouch || firstTouch;
  let acquisitionSource = 'Direct Traffic';
  if (active) {
    const utm = active.utm_source.toLowerCase();
    const med = active.utm_medium.toLowerCase();
    const ref = active.referrer.toLowerCase();
    if (utm.includes('instagram') || ref.includes('instagram')) acquisitionSource = 'Instagram';
    else if (utm.includes('facebook') || active.fbclid || ref.includes('facebook')) acquisitionSource = 'Facebook';
    else if (active.gclid || (utm.includes('google') && ['cpc', 'ppc', 'paid', 'ads'].includes(med)))
      acquisitionSource = 'Paid Ads';
    else if (utm.includes('google') || ref.includes('google')) acquisitionSource = 'Google';
    else if (utm.includes('whatsapp') || ref.includes('whatsapp') || ref.includes('wa.me'))
      acquisitionSource = 'WhatsApp';
    else if (ref.includes('chatgpt') || utm.includes('chatgpt')) acquisitionSource = 'ChatGPT';
    else if (ref.includes('gemini') || utm.includes('gemini')) acquisitionSource = 'Gemini';
    else if (ref.includes('perplexity') || utm.includes('perplexity')) acquisitionSource = 'Perplexity';
  }

  return { visitorId, sessionId, firstTouch, lastTouch, acquisitionSource };
}

let queue: QueuedEvent[] = [];
let flushTimer: number | null = null;
let externalTagsLoaded = false;
let cachedConfig: AnalyticsConfig | null = null;
const firedExternalEventIds = new Set<string>();
const scrollMilestonesFired = new Set<string>();

async function initExternalTags(): Promise<void> {
  if (externalTagsLoaded || typeof window === 'undefined') return;
  if (getConsentStatus() !== 'granted') return;

  try {
    if (!cachedConfig) {
      const res = await fetch(`${API_BASE}/api/analytics/config`);
      if (res.ok) {
        const json = await res.json();
        cachedConfig = json.config || null;
      }
    }
    if (!cachedConfig) return;
    externalTagsLoaded = true;

    // GTM
    if (cachedConfig.gtmContainerId && !document.getElementById('mixly-gtm-script')) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      const s = document.createElement('script');
      s.id = 'mixly-gtm-script';
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(cachedConfig.gtmContainerId)}`;
      document.head.appendChild(s);
    }

    // GA4
    if (cachedConfig.ga4MeasurementId && !document.getElementById('mixly-ga4-script')) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function gtag(...args: unknown[]) {
        window.dataLayer!.push(args as unknown as Record<string, unknown>);
      };
      const s = document.createElement('script');
      s.id = 'mixly-ga4-script';
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cachedConfig.ga4MeasurementId)}`;
      document.head.appendChild(s);
      window.gtag('js', new Date());
      window.gtag('config', cachedConfig.ga4MeasurementId, { send_page_view: false });
    }

    // Meta Pixel
    if (cachedConfig.metaPixelId && !document.getElementById('mixly-fbq-script')) {
      const s = document.createElement('script');
      s.id = 'mixly-fbq-script';
      s.async = true;
      s.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.appendChild(s);
      if (typeof window.fbq === 'function') {
        window.fbq('init', cachedConfig.metaPixelId);
      }
    }
  } catch {
    // Non-blocking
  }
}

function forwardToExternalTags(ev: QueuedEvent): void {
  if (typeof window === 'undefined' || getConsentStatus() !== 'granted') return;
  if (firedExternalEventIds.has(ev.event_id)) return;
  firedExternalEventIds.add(ev.event_id);

  // Push to dataLayer for GTM
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({
    event: ev.event_name,
    event_id: ev.event_id,
    ecommerce: ev.product_id
      ? {
          currency: ev.currency || 'PKR',
          value: ev.value || 0,
          items: [
            {
              item_id: String(ev.product_id),
              item_name: ev.product_name || '',
              item_category: ev.category || '',
              quantity: ev.quantity || 1,
              price: ev.value || 0,
            },
          ],
        }
      : undefined,
  });

  // GA4 gtag
  if (typeof window.gtag === 'function') {
    const gaEvents = new Set(['page_view', 'view_item', 'view_item_list', 'select_item', 'add_to_cart', 'remove_from_cart', 'begin_checkout', 'purchase', 'search']);
    if (gaEvents.has(ev.event_name)) {
      window.gtag('event', ev.event_name, {
        event_id: ev.event_id,
        page_path: ev.page_path,
        currency: ev.currency || 'PKR',
        value: ev.value,
      });
    }
  }

  // Meta Pixel fbq
  if (typeof window.fbq === 'function') {
    const fbMap: Record<string, string> = {
      page_view: 'PageView',
      view_item: 'ViewContent',
      add_to_cart: 'AddToCart',
      begin_checkout: 'InitiateCheckout',
      purchase: 'Purchase',
      search: 'Search',
    };
    const fbName = fbMap[ev.event_name];
    if (fbName) {
      window.fbq(
        'track',
        fbName,
        {
          currency: ev.currency || 'PKR',
          value: ev.value || 0,
          content_ids: ev.product_id ? [String(ev.product_id)] : undefined,
          content_name: ev.product_name || undefined,
          content_type: ev.product_id ? 'product' : undefined,
        },
        { eventID: ev.event_id }
      );
    }
  }
}

export function flushAnalyticsQueue(): void {
  if (queue.length === 0) return;
  const batch = queue.splice(0, 25);
  const body = JSON.stringify({ events: batch });

  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function' && document.visibilityState === 'hidden') {
    const blob = new Blob([body], { type: 'application/json' });
    navigator.sendBeacon(`${API_BASE}/api/analytics/collect`, blob);
    return;
  }

  void fetch(`${API_BASE}/api/analytics/collect`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    body,
  }).catch(() => {});
}

export function trackEvent(
  eventName: string,
  payload: Partial<Omit<QueuedEvent, 'event_id' | 'event_name' | 'visitor_id' | 'session_id' | 'timestamp' | 'device_type' | 'browser' | 'consent_status'>> & {
    event_id?: string;
  } = {}
): void {
  if (typeof window === 'undefined') return;
  // Never track admin portal routes in storefront analytics
  if (window.location.pathname.startsWith('/admin')) return;

  const consent = getConsentStatus();
  if (consent === 'denied') return;

  const visitorId = getVisitorId();
  const { sessionId, isNew } = getSessionId();
  const attr = captureAttributionFromUrl();

  const base: QueuedEvent = {
    event_id: payload.event_id || genId('evt'),
    event_name: eventName,
    visitor_id: visitorId,
    session_id: sessionId,
    timestamp: new Date().toISOString(),
    page_url: payload.page_url || window.location.href,
    page_path: payload.page_path || window.location.pathname,
    referrer: payload.referrer ?? attr.referrer,
    product_id: payload.product_id,
    product_name: payload.product_name,
    category: payload.category,
    quantity: payload.quantity,
    value: payload.value,
    currency: payload.currency || 'PKR',
    device_type: detectDeviceType(),
    browser: detectBrowser(),
    utm_source: payload.utm_source ?? attr.utm_source,
    utm_medium: payload.utm_medium ?? attr.utm_medium,
    utm_campaign: payload.utm_campaign ?? attr.utm_campaign,
    utm_content: payload.utm_content ?? attr.utm_content,
    utm_term: payload.utm_term ?? attr.utm_term,
    gclid: payload.gclid ?? attr.gclid,
    fbclid: payload.fbclid ?? attr.fbclid,
    ttclid: payload.ttclid ?? attr.ttclid,
    consent_status: consent,
    meta: payload.meta,
  };

  if (isNew && eventName !== 'session_start') {
    queue.push({ ...base, event_id: genId('ses_start'), event_name: 'session_start' });
  }

  queue.push(base);
  forwardToExternalTags(base);

  if (eventName === 'purchase' || eventName === 'begin_checkout' || eventName === 'add_to_cart' || eventName === 'page_view') {
    flushAnalyticsQueue();
  } else if (flushTimer === null) {
    flushTimer = window.setTimeout(() => {
      flushTimer = null;
      flushAnalyticsQueue();
    }, 400);
  }
}

export function trackPageView(pagePath?: string): void {
  const path = pagePath || (typeof window !== 'undefined' ? window.location.pathname : '/');
  scrollMilestonesFired.clear();
  trackEvent('page_view', { page_path: path });
}

export function trackViewItemList(category: string, count: number): void {
  trackEvent('view_item_list', { category, meta: { item_count: count } });
}

export function trackViewItem(product: { id: number; name: string; category?: string; price: number }): void {
  trackEvent('view_item', {
    product_id: product.id,
    product_name: product.name,
    category: product.category || '',
    value: product.price,
    quantity: 1,
  });
}

export function trackSelectItem(product: { id: number; name: string; category?: string; price: number }): void {
  trackEvent('select_item', {
    product_id: product.id,
    product_name: product.name,
    category: product.category || '',
    value: product.price,
    meta: { kind: 'product_card', label: product.name },
  });
}

export function trackAddToCart(product: { id: number; name: string; category?: string; price: number; quantity: number }): void {
  trackEvent('add_to_cart', {
    product_id: product.id,
    product_name: product.name,
    category: product.category || '',
    value: product.price * product.quantity,
    quantity: product.quantity,
    meta: { kind: 'button', label: 'Add to Cart' },
  });
}

export function trackRemoveFromCart(product: { id: number; name: string; price: number; quantity: number }): void {
  trackEvent('remove_from_cart', {
    product_id: product.id,
    product_name: product.name,
    value: product.price * product.quantity,
    quantity: product.quantity,
  });
}

export function trackViewCart(subtotal: number, totalItems: number): void {
  trackEvent('view_cart', { value: subtotal, quantity: totalItems });
}

export function trackBeginCheckout(subtotal: number, totalItems: number): void {
  trackEvent('begin_checkout', { value: subtotal, quantity: totalItems });
}

export function trackAddShippingInfo(city: string, shippingFee: number): void {
  trackEvent('add_shipping_info', { value: shippingFee, meta: { city } });
}

export function trackAddPaymentInfo(paymentMethod: string, total: number): void {
  trackEvent('add_payment_info', { value: total, meta: { payment_method: paymentMethod } });
}

export function trackCheckoutError(message: string): void {
  trackEvent('checkout_error', { meta: { error: message.slice(0, 160) } });
}

export function trackSearch(query: string, resultsCount: number): void {
  if (!query.trim()) return;
  trackEvent('search', { meta: { query: query.trim().slice(0, 80), results_count: resultsCount } });
}

export function trackClick(label: string, kind: 'button' | 'navigation' | 'category' | 'cta' | 'product_card' = 'button'): void {
  trackEvent('click', { meta: { kind, label: label.slice(0, 80) } });
}

let listenersAttached = false;
export function initMixlyAnalytics(): void {
  if (typeof window === 'undefined' || listenersAttached) return;
  listenersAttached = true;

  captureAttributionFromUrl();
  void initExternalTags();

  // Scroll milestones: 25%, 50%, 75%, 90%
  const onScroll = () => {
    if (window.location.pathname.startsWith('/admin')) return;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    if (docHeight <= 0) return;
    const pct = Math.round((window.scrollY / docHeight) * 100);
    for (const milestone of [25, 50, 75, 90]) {
      const key = `${window.location.pathname}:${milestone}`;
      if (pct >= milestone && !scrollMilestonesFired.has(key)) {
        scrollMilestonesFired.add(key);
        trackEvent('scroll', { meta: { percent: milestone } });
      }
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });

  // Meaningful click delegation (WhatsApp, Phone, Outbound, marked CTAs)
  document.addEventListener('click', (e) => {
    if (window.location.pathname.startsWith('/admin')) return;
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const anchor = target.closest('a');
    if (anchor) {
      const href = anchor.getAttribute('href') || '';
      if (href.includes('wa.me') || href.includes('whatsapp.com')) {
        trackEvent('whatsapp_click', { meta: { kind: 'cta', label: 'WhatsApp' } });
        return;
      }
      if (href.startsWith('tel:')) {
        trackEvent('phone_click', { meta: { kind: 'cta', label: 'Phone Call' } });
        return;
      }
      if (href.startsWith('http') && !href.includes(window.location.hostname)) {
        trackEvent('outbound_click', { meta: { href: href.slice(0, 200) } });
        return;
      }
    }
  });

  // Visitor heartbeat every 30s while tab is visible so active visitors & duration stay live
  window.setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    if (window.location.pathname.startsWith('/admin')) return;
    if (getConsentStatus() === 'denied') return;
    trackEvent('heartbeat', { page_path: window.location.pathname });
  }, 30_000);

  // Session end / flush on hide
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushAnalyticsQueue();
    }
  });
  window.addEventListener('pagehide', () => {
    if (!window.location.pathname.startsWith('/admin')) {
      trackEvent('session_end');
    }
    flushAnalyticsQueue();
  });
}
