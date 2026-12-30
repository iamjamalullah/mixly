import type {
  AdminOrdersResponse,
  AdminProductReview,
  AdminUser,
  CartResponse,
  CategoryRef,
  Collection,
  CollectionPageResponse,
  ColorLibraryItem,
  CoverflowSettings,
  FooterSettings,
  FooterSettingsPayload,
  HeroSlide,
  HeroSlidePayload,
  HomepageSettings,
  OrderRecord,
  PdpSettings,
  Product,
  ProductImportReport,
  ProductReview,
  ReviewSummary,
} from '../types/hero';

const TOKEN_STORAGE_KEY = 'atelier_admin_token';

export function getAdminToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAdminToken(token: string): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearAdminToken(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  const json = await res.json().catch(() => ({
    success: false,
    error: `Unexpected server response (${res.status})`,
  }));

  if (!res.ok || !json.success) {
    throw new Error(json.error || `Request failed with status ${res.status}`);
  }

  return json.data as T;
}

function authHeaders(): Record<string, string> {
  const token = getAdminToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// ---------------- PUBLIC API ----------------

export async function fetchPublicHeroSlides(): Promise<HeroSlide[]> {
  return request<HeroSlide[]>('/api/hero-slides');
}

// ---------------- ADMIN AUTH API ----------------

export async function loginAdmin(
  email: string,
  password: string
): Promise<{ token: string; admin: AdminUser }> {
  return request<{ token: string; admin: AdminUser }>('/api/admin/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function fetchCurrentAdmin(): Promise<{ admin: AdminUser }> {
  return request<{ admin: AdminUser }>('/api/admin/auth/me', {
    headers: authHeaders(),
  });
}

// ---------------- ADMIN HERO SLIDES API ----------------

export async function fetchAdminHeroSlides(): Promise<HeroSlide[]> {
  return request<HeroSlide[]>('/api/admin/hero-slides', {
    headers: authHeaders(),
  });
}

export async function createHeroSlide(payload: HeroSlidePayload): Promise<HeroSlide> {
  return request<HeroSlide>('/api/admin/hero-slides', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
}

export async function updateHeroSlide(
  id: number,
  payload: HeroSlidePayload
): Promise<HeroSlide> {
  return request<HeroSlide>(`/api/admin/hero-slides/${id}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
}

export async function toggleHeroSlideStatus(
  id: number,
  isActive: boolean
): Promise<HeroSlide> {
  return request<HeroSlide>(`/api/admin/hero-slides/${id}/status`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify({ is_active: isActive }),
  });
}

export async function reorderHeroSlides(orderedIds: number[]): Promise<HeroSlide[]> {
  return request<HeroSlide[]>('/api/admin/hero-slides/reorder', {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify({ orderedIds }),
  });
}

export async function deleteHeroSlide(id: number): Promise<{ id: number }> {
  return request<{ id: number }>(`/api/admin/hero-slides/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
}

export async function uploadHeroImage(
  file: File,
  variant: 'desktop' | 'mobile'
): Promise<{
  url: string;
  width: number;
  height: number;
  sizeBytes: number;
  format: string;
  variant: 'desktop' | 'mobile';
}> {
  const formData = new FormData();
  formData.append('variant', variant);
  formData.append('image', file);

  return request('/api/admin/hero-slides/upload', {
    method: 'POST',
    headers: authHeaders(),
    body: formData,
  });
}

// ---------------- FOOTER API ----------------

export async function fetchPublicFooter(): Promise<FooterSettings> {
  return request<FooterSettings>('/api/footer');
}

export async function subscribeNewsletter(
  email: string
): Promise<{ email: string; message: string }> {
  return request<{ email: string; message: string }>('/api/footer/newsletter', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function fetchAdminFooter(): Promise<FooterSettings> {
  return request<FooterSettings>('/api/admin/footer', {
    headers: authHeaders(),
  });
}

export async function updateAdminFooter(
  payload: FooterSettingsPayload
): Promise<FooterSettings> {
  return request<FooterSettings>('/api/admin/footer', {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
}

// ---------------- COLLECTIONS & PRODUCTS (PUBLIC) ----------------

export async function fetchPublicCollections(): Promise<Collection[]> {
  return request<Collection[]>('/api/collections');
}

export interface CollectionQueryParams {
  primaryCategory?: string;
  subcategory?: string;
  category?: string;
  productType?: string;
  color?: string;
  size?: string;
  onSale?: string;
  newArrivals?: string;
  inStock?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: string;
  page?: number;
  limit?: number;
  q?: string;
}

export async function fetchCollectionBySlug(
  slug: string,
  params: CollectionQueryParams = {}
): Promise<CollectionPageResponse> {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '' && v !== null) {
      qs.set(k, String(v));
    }
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return request<CollectionPageResponse>(`/api/collections/${encodeURIComponent(slug)}${suffix}`);
}

export async function fetchProductBySlug(slug: string): Promise<Product> {
  return request<Product>(`/api/products/${encodeURIComponent(slug)}`);
}

export async function searchPublicProducts(q: string): Promise<Product[]> {
  return request<Product[]>(`/api/products?q=${encodeURIComponent(q)}`);
}

export async function fetchRecommendedProducts(
  excludeSlug: string
): Promise<Product[]> {
  return request<Product[]>(
    `/api/products/recommendations?excludeSlug=${encodeURIComponent(excludeSlug)}&limit=12&t=${Date.now()}`
  );
}

// ---------------- COLLECTIONS & PRODUCTS (ADMIN) ----------------

export async function fetchAdminCollections(): Promise<Collection[]> {
  return request<Collection[]>('/api/admin/collections', { headers: authHeaders() });
}

export async function createAdminCollection(
  payload: Omit<Collection, 'id' | 'product_count' | 'product_ids'>
): Promise<Collection> {
  return request<Collection>('/api/admin/collections', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
}

export async function updateAdminCollection(
  id: number,
  payload: Omit<Collection, 'id' | 'product_count' | 'product_ids'>
): Promise<Collection> {
  return request<Collection>(`/api/admin/collections/${id}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
}

export async function assignCollectionProducts(
  id: number,
  productIds: number[]
): Promise<{ collection_id: number; product_ids: number[] }> {
  return request(`/api/admin/collections/${id}/products`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify({ productIds }),
  });
}

export async function deleteAdminCollection(id: number): Promise<{ id: number }> {
  return request(`/api/admin/collections/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
}

export async function uploadCollectionBanner(file: File): Promise<{ url: string }> {
  const formData = new FormData();
  formData.append('image', file);
  return request('/api/admin/collections/upload-banner', {
    method: 'POST',
    headers: authHeaders(),
    body: formData,
  });
}

export async function fetchAdminProducts(): Promise<Product[]> {
  return request<Product[]>('/api/admin/products', { headers: authHeaders() });
}

export async function fetchProductImportReport(): Promise<ProductImportReport> {
  return request<ProductImportReport>('/api/admin/products/import-report', {
    headers: authHeaders(),
  });
}

export async function checkProductSlug(
  slug: string,
  excludeId?: number
): Promise<{ available: boolean }> {
  const params = new URLSearchParams({ slug });
  if (excludeId) params.set('excludeId', String(excludeId));
  return request<{ available: boolean }>(`/api/admin/products/check-slug?${params.toString()}`, {
    headers: authHeaders(),
  });
}

// ---------------- GLOBAL COLOR LIBRARY ----------------

export async function fetchAdminColorLibrary(): Promise<ColorLibraryItem[]> {
  return request<ColorLibraryItem[]>('/api/admin/color-library', { headers: authHeaders() });
}

export async function createLibraryColor(payload: {
  name: string;
  hex: string;
}): Promise<ColorLibraryItem> {
  return request<ColorLibraryItem>('/api/admin/color-library', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
}

export async function updateLibraryColor(
  id: number,
  payload: { name: string; hex: string }
): Promise<ColorLibraryItem> {
  return request<ColorLibraryItem>(`/api/admin/color-library/${id}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
}

export async function deleteLibraryColor(id: number): Promise<{ id: number }> {
  return request(`/api/admin/color-library/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
}

export async function createAdminProduct(payload: Record<string, unknown>): Promise<Product> {
  return request<Product>('/api/admin/products', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
}

export async function updateAdminProduct(
  id: number,
  payload: Record<string, unknown>
): Promise<Product> {
  return request<Product>(`/api/admin/products/${id}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminProduct(id: number): Promise<{ id: number }> {
  return request(`/api/admin/products/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
}

export async function uploadProductImage(file: File): Promise<{ url: string }> {
  const formData = new FormData();
  formData.append('image', file);
  return request('/api/admin/products/upload-image', {
    method: 'POST',
    headers: authHeaders(),
    body: formData,
  });
}

// ---------------- CATEGORIES & SIZES ----------------

export async function fetchPublicCategories(): Promise<CategoryRef[]> {
  return request<CategoryRef[]>('/api/categories');
}

export async function fetchCategoryBySlug(slug: string): Promise<{
  category: CategoryRef;
  products: Product[];
}> {
  return request<{ category: CategoryRef; products: Product[] }>(
    `/api/categories/${encodeURIComponent(slug)}`
  );
}

export async function fetchPublicProducts(): Promise<Product[]> {
  return request<Product[]>('/api/products');
}

export async function fetchPublicSizes(): Promise<{ id: number; name: string }[]> {
  return request<{ id: number; name: string }[]>('/api/categories/sizes');
}

export async function fetchAdminCategories(): Promise<CategoryRef[]> {
  return request<CategoryRef[]>('/api/admin/categories', { headers: authHeaders() });
}

export async function uploadCategoryImage(file: File): Promise<{ url: string }> {
  const form = new FormData();
  form.append('image', file);
  return request<{ url: string }>('/api/admin/categories/upload', {
    method: 'POST',
    headers: authHeaders(),
    body: form,
  });
}

export async function createAdminCategory(payload: {
  name: string;
  slug: string;
  parent_id: number | null;
  image_url?: string;
  description?: string;
  seo_title?: string;
  meta_description?: string;
  display_order: number;
  is_active: boolean;
}): Promise<CategoryRef> {
  return request<CategoryRef>('/api/admin/categories', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
}

export async function updateAdminCategory(
  id: number,
  payload: {
    name: string;
    slug: string;
    parent_id: number | null;
    image_url?: string;
    description?: string;
    seo_title?: string;
    meta_description?: string;
    display_order: number;
    is_active: boolean;
  }
): Promise<CategoryRef> {
  return request<CategoryRef>(`/api/admin/categories/${id}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminCategory(id: number): Promise<{ id: number }> {
  return request(`/api/admin/categories/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
}

export async function fetchAdminSizes(): Promise<{ id: number; name: string; display_order: number }[]> {
  return request('/api/admin/categories/sizes', { headers: authHeaders() });
}

export async function createAdminSize(name: string): Promise<{ id: number; name: string }> {
  return request('/api/admin/categories/sizes', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ name }),
  });
}

// ---------------- CART API (BACKEND-VALIDATED) ----------------

export function getCartSessionId(): string {
  let sid = localStorage.getItem('hania_cart_session');
  if (!sid) {
    sid = crypto.randomUUID();
    localStorage.setItem('hania_cart_session', sid);
  }
  return sid;
}

export async function fetchCart(): Promise<CartResponse> {
  if (typeof window !== 'undefined' && localStorage.getItem('mixly_has_cart') !== '1') {
    return { items: [], subtotal: 0, totalItems: 0 };
  }
  const sid = getCartSessionId();
  return request<CartResponse>(`/api/cart?sessionId=${encodeURIComponent(sid)}`);
}

export async function addToCart(variantId: number, quantity = 1): Promise<unknown> {
  if (typeof window !== 'undefined') {
    localStorage.setItem('mixly_has_cart', '1');
  }
  const sid = getCartSessionId();
  return request('/api/cart/items', {
    method: 'POST',
    body: JSON.stringify({ sessionId: sid, variantId, quantity }),
  });
}

export async function updateCartItemQty(itemId: number, quantity: number): Promise<unknown> {
  return request(`/api/cart/items/${itemId}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  });
}

export async function removeCartItem(itemId: number): Promise<unknown> {
  return request(`/api/cart/items/${itemId}`, {
    method: 'DELETE',
  });
}

// ---------------- PDP SETTINGS & REVIEWS ----------------

export async function fetchPdpSettings(): Promise<PdpSettings> {
  return request<PdpSettings>('/api/pdp-settings');
}

export async function fetchProductReviews(
  slug: string,
  sort = 'recent'
): Promise<{ summary: ReviewSummary; reviews: ProductReview[] }> {
  return request(`/api/products/${encodeURIComponent(slug)}/reviews?sort=${encodeURIComponent(sort)}`);
}

export async function submitProductReview(
  slug: string,
  payload: {
    customer_name: string;
    customer_email: string;
    rating: number;
    review_title: string;
    review_body: string;
    review_images: string[];
  }
): Promise<{ id: number; status: string; message: string }> {
  return request(`/api/products/${encodeURIComponent(slug)}/reviews`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function markReviewHelpful(
  slug: string,
  reviewId: number
): Promise<{ id: number; helpful_count: number }> {
  return request(`/api/products/${encodeURIComponent(slug)}/reviews/${reviewId}/helpful`, {
    method: 'POST',
  });
}

export async function uploadReviewImage(file: File): Promise<{ url: string }> {
  const formData = new FormData();
  formData.append('image', file);
  return request('/api/reviews/upload-review-image', {
    method: 'POST',
    body: formData,
  });
}

// ---------------- ADMIN REVIEWS & PDP SETTINGS ----------------

export async function fetchAdminReviews(params: {
  status?: string;
  rating?: string;
  productId?: string;
  q?: string;
} = {}): Promise<{
  stats: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    averageRating: number;
  };
  reviews: AdminProductReview[];
}> {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v) qs.set(k, v);
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return request(`/api/admin/reviews${suffix}`, { headers: authHeaders() });
}

export async function moderateAdminReview(
  id: number,
  payload: {
    status?: 'pending' | 'approved' | 'rejected';
    review_title?: string;
    review_body?: string;
    admin_reply?: string;
  }
): Promise<AdminProductReview> {
  return request(`/api/admin/reviews/${id}/moderate`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
}

export async function bulkModerateReviews(
  ids: number[],
  status: 'approved' | 'rejected'
): Promise<{ updatedCount: number }> {
  return request('/api/admin/reviews/bulk', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ ids, status }),
  });
}

export async function deleteAdminReview(id: number): Promise<{ id: number }> {
  return request(`/api/admin/reviews/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
}

export async function fetchAdminPdpSettings(): Promise<PdpSettings> {
  return request<PdpSettings>('/api/admin/pdp-settings', { headers: authHeaders() });
}

export async function fetchPublicCoverflowSettings(): Promise<CoverflowSettings> {
  return request<CoverflowSettings>('/api/collections/coverflow-settings');
}

export async function updateAdminCoverflowSettings(
  payload: CoverflowSettings
): Promise<CoverflowSettings> {
  return request<CoverflowSettings>('/api/admin/collections/coverflow-settings', {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
}

export async function reorderAdminCollections(orderedIds: number[]): Promise<{ orderedIds: number[] }> {
  return request('/api/admin/collections/reorder', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ orderedIds }),
  });
}

export async function updateAdminPdpSettings(payload: PdpSettings): Promise<PdpSettings> {
  return request<PdpSettings>('/api/admin/pdp-settings', {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
}

export async function fetchPublicHomepageSettings(): Promise<HomepageSettings> {
  return request<HomepageSettings>('/api/homepage-settings');
}

export async function fetchAdminHomepageSettings(): Promise<HomepageSettings> {
  return request<HomepageSettings>('/api/admin/homepage-settings', { headers: authHeaders() });
}

export async function updateAdminHomepageSettings(
  payload: HomepageSettings
): Promise<HomepageSettings> {
  return request<HomepageSettings>('/api/admin/homepage-settings', {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
}

// ---------------- ORDERS & TRACKING API ----------------

export async function uploadOrderReceipt(file: File): Promise<{ url: string }> {
  const form = new FormData();
  form.append('image', file);
  return request<{ url: string }>('/api/orders/upload-receipt', {
    method: 'POST',
    body: form,
  });
}

export async function createOrder(payload: {
  idempotencyKey: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  city: string;
  shippingAddress: string;
  orderNotes?: string;
  paymentMethod: 'COD' | 'Direct Transfer';
  paymentChannel?: string;
  paymentPlan?: '' | 'full' | 'half';
  paymentScreenshot?: string;
  acquisitionSource?: string;
  visitorId?: string;
  analyticsSessionId?: string;
  isTest?: boolean;
}): Promise<OrderRecord> {
  return request<OrderRecord>('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      sessionId: getCartSessionId(),
    }),
  });
}

export async function trackOrder(query: string): Promise<Partial<OrderRecord> & {
  order_number: string;
  tracking_token: string;
  customer_name: string;
  city: string;
  status: string;
  is_active: boolean;
  delivery_courier: string;
  tracking_number: string;
  payment_method: string;
  subtotal: number;
  shipping_fee: number;
  discount: number;
  total: number;
  amount_paid: number;
  cod_balance: number;
  items: OrderRecord['items'];
  status_history: OrderRecord['status_history'];
  created_at: string;
  updated_at: string;
}> {
  return request(`/api/orders/track?q=${encodeURIComponent(query)}`);
}

export async function fetchAdminOrders(params: {
  page?: number;
  limit?: number;
  status?: string;
  active?: string;
  dateRange?: string;
  payment?: string;
  source?: string;
  sort?: string;
  q?: string;
} = {}): Promise<AdminOrdersResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.status) qs.set('status', params.status);
  if (params.active) qs.set('active', params.active);
  if (params.dateRange) qs.set('dateRange', params.dateRange);
  if (params.payment) qs.set('payment', params.payment);
  if (params.source) qs.set('source', params.source);
  if (params.sort) qs.set('sort', params.sort);
  if (params.q) qs.set('q', params.q);
  return request<AdminOrdersResponse>(`/api/admin/orders?${qs.toString()}`, {
    headers: authHeaders(),
  });
}

export async function updateAdminOrder(
  id: number,
  payload: {
    status?: string;
    is_active?: boolean;
    delivery_courier?: string;
    tracking_number?: string;
    amount_paid?: number;
    admin_notes?: string;
    history_note?: string;
  }
): Promise<OrderRecord> {
  return request<OrderRecord>(`/api/admin/orders/${id}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
}

export async function bulkUpdateAdminOrders(
  orderIds: number[],
  payload: { status?: string; is_active?: boolean }
): Promise<{ updatedCount: number }> {
  return request('/api/admin/orders/bulk', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ orderIds, ...payload }),
  });
}

export async function deleteAdminOrder(id: number): Promise<{ id: number }> {
  return request(`/api/admin/orders/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
}

// ---------------- ADMIN MARKETING INTELLIGENCE API ----------------

export interface AdminAnalyticsDashboard {
  range: { range: string; fromDay: string; toDay: string };
  overview: {
    activeVisitors: number;
    todayVisitors: number;
    uniqueVisitors: number;
    totalSessions: number;
    pageViews: number;
    productViews: number;
    totalClicks: number;
    addToCart: number;
    checkoutStarts: number;
    ordersPlaced: number;
    confirmedOrders: number;
    dispatchedOrders: number;
    deliveredOrders: number;
    cancelledOrders: number;
    refundedOrders: number;
    grossRevenue: number;
    confirmedRevenue: number;
    conversionRate: number;
  };
  liveVisitors: Array<{
    visitorId: string;
    sessionId: string;
    visitTime: string;
    source: string;
    currentPage: string;
    productViewed: string;
    device: string;
    city: string;
    status: string;
  }>;
  trafficSources: Array<{
    source: string;
    visitors: number;
    sessions: number;
    productViews: number;
    addToCart: number;
    orders: number;
    revenue: number;
    conversionRate: number;
  }>;
  engagement: {
    buttonClicks: number;
    productCardClicks: number;
    navClicks: number;
    whatsappClicks: number;
    phoneClicks: number;
    searchCount: number;
    scrollMilestones: Record<string, number>;
    topSearches: Array<{ query: string; count: number }>;
    topClicks: Array<{ label: string; count: number }>;
  };
  products: Array<{
    productId: number;
    productName: string;
    views: number;
    uniqueViewers: number;
    clicks: number;
    addToCart: number;
    checkoutStarts: number;
    purchases: number;
    revenue: number;
    conversionRate: number;
    cartAbandonmentRate: number;
  }>;
  cartCheckout: {
    cartAdditions: number;
    cartRemovals: number;
    checkoutStarts: number;
    checkoutCompleted: number;
    checkoutErrors: number;
    abandonedCarts: number;
    cartToPurchaseRate: number;
  };
  campaigns: Array<{
    campaign: string;
    source: string;
    medium: string;
    visitors: number;
    orders: number;
    revenue: number;
    conversionRate: number;
    roi: number | null;
  }>;
  journey: Array<{ stage: string; count: number; dropOffPct: number }>;
  devices: Array<{ device: string; count: number }>;
  geography: Array<{
    country: string;
    city: string;
    visitors: number;
    orders: number;
    revenue: number;
  }>;
  dailyTrend: Array<{
    day: string;
    visitors: number;
    sessions: number;
    orders: number;
    revenue: number;
  }>;
  orderAttributions: Array<{
    orderId: number;
    orderNumber: string;
    visitorId: string;
    firstTouchSource: string;
    lastNonDirectSource: string;
    utmCampaign: string;
    landingPage: string;
    orderValue: number;
    orderStatus: string;
    paymentMethod: string;
    orderedAt: string;
  }>;
}

export interface AdminAnalyticsSettings {
  retentionDays: number;
  ga4MeasurementId: string;
  gtmContainerId: string;
  metaPixelId: string;
  capiEnabled: boolean;
  capiTokenConfigured: boolean;
}

export async function fetchAdminAnalyticsDashboard(params: {
  range?: string;
  from?: string;
  to?: string;
} = {}): Promise<AdminAnalyticsDashboard> {
  const qs = new URLSearchParams();
  if (params.range) qs.set('range', params.range);
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  const res = await fetch(`/api/admin/analytics/dashboard?${qs.toString()}`, {
    headers: authHeaders(),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || 'Failed to load analytics dashboard');
  }
  return json as AdminAnalyticsDashboard;
}

export async function downloadAdminAnalyticsCsv(params: {
  range?: string;
  from?: string;
  to?: string;
} = {}): Promise<void> {
  const qs = new URLSearchParams();
  if (params.range) qs.set('range', params.range);
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  const res = await fetch(`/api/admin/analytics/export?${qs.toString()}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Failed to export analytics CSV');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `mixly-analytics-${params.range || '30d'}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function fetchAdminAnalyticsSettings(): Promise<AdminAnalyticsSettings> {
  const res = await fetch('/api/admin/analytics/settings', {
    headers: authHeaders(),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || 'Failed to load analytics settings');
  }
  return json.settings as AdminAnalyticsSettings;
}

export async function updateAdminAnalyticsSettings(payload: {
  retentionDays: number;
  ga4MeasurementId: string;
  gtmContainerId: string;
  metaPixelId: string;
  capiEnabled: boolean;
}): Promise<void> {
  const res = await fetch('/api/admin/analytics/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || 'Failed to save analytics settings');
  }
}

export interface AdminSeoHealth {
  score: number;
  totalActiveProducts: number;
  multiVariantProductGroupCount: number;
  missingSeoTitleCount: number;
  missingMetaDescriptionCount: number;
  missingImagesCount: number;
  missingAltTextCount: number;
  outOfStockCount: number;
  totalSitemapUrls: number;
  robotsAllowsMedia: boolean;
  ssrMetadataEnabled: boolean;
  issues: Array<{
    id: number;
    name: string;
    slug: string;
    product_code: string;
    missingSeoTitle: boolean;
    missingMetaDescription: boolean;
    missingImages: boolean;
    outOfStock: boolean;
  }>;
}

export async function fetchAdminSeoHealth(): Promise<AdminSeoHealth> {
  const res = await fetch('/api/admin/seo/health', {
    headers: authHeaders(),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || 'Failed to load SEO health');
  }
  return json.health as AdminSeoHealth;
}
