export type TextAlignment = 'left' | 'center' | 'right';

export type TextPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'center-left'
  | 'center'
  | 'center-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export interface HeroSlide {
  id: number;
  title: string;
  subtitle: string;
  description: string;
  desktop_image: string;
  mobile_image: string;
  image_alt: string;
  button_text: string;
  button_url: string;
  secondary_button_text: string;
  secondary_button_url: string;
  text_alignment: TextAlignment;
  text_position: TextPosition;
  text_color: string;
  overlay_opacity: number;
  image_position: string;
  display_order: number;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface HeroSlidePayload {
  title: string;
  subtitle: string;
  description: string;
  desktop_image: string;
  mobile_image: string;
  image_alt: string;
  button_text: string;
  button_url: string;
  secondary_button_text: string;
  secondary_button_url: string;
  text_alignment: TextAlignment;
  text_position: TextPosition;
  text_color: string;
  overlay_opacity: number;
  image_position: string;
  display_order?: number;
  is_active: boolean;
}

export interface AdminUser {
  id: number;
  email: string;
  name: string;
  role: string;
}

export interface FooterLink {
  label: string;
  url: string;
}

export interface FooterColumn {
  heading: string;
  links: FooterLink[];
}

export interface FooterSocialLink {
  platform: string;
  url: string;
}

export interface LogoOption {
  id: string;
  label: string;
  url: string;
}

export interface FooterSettings {
  logo_url: string;
  available_logos: LogoOption[];
  brand_description: string;
  columns: FooterColumn[];
  contact_email: string;
  contact_phone: string;
  contact_address: string;
  support_hours: string;
  social_links: FooterSocialLink[];
  show_newsletter: boolean;
  newsletter_heading: string;
  newsletter_subtext: string;
  copyright_text: string;
  privacy_policy_url: string;
  terms_url: string;
  bg_color: string;
  text_color: string;
  muted_color: string;
  accent_color: string;
  updated_at?: string;
}

export type FooterSettingsPayload = Omit<FooterSettings, 'available_logos' | 'updated_at'>;

export interface ProductImage {
  id: number;
  color_id?: number | null;
  image_url: string;
  alt_text: string;
  display_order: number;
  is_primary: boolean;
}

export interface ColorLibraryItem {
  id: number;
  name: string;
  hex: string;
  display_order: number;
}

export interface ProductDesign {
  id: number;
  name: string;
  code: string;
  thumbnail_url: string;
  images: string[];
  price_override: number | null;
  is_active: boolean;
  display_order?: number;
}

export interface ProductColor {
  id: number;
  name: string;
  hex: string;
  price_override?: number | null;
  sale_price_override?: number | null;
  display_order?: number;
  is_active: boolean;
  images: ProductImage[];
}

export interface ProductVariant {
  id: number;
  color_id: number;
  size_id: number;
  size_name: string;
  design_id?: number | null;
  design_name?: string;
  sku: string;
  barcode?: string;
  regular_price: number;
  sale_price: number | null;
  cost_price?: number | null;
  effective_price: number;
  discount_percent: number | null;
  stock_quantity: number;
  reserved_stock?: number;
  low_stock_threshold?: number;
  price_source?: string;
  weight?: number | null;
  image_url?: string;
  images?: string[];
  is_active: boolean;
  is_in_stock: boolean;
}

export interface CategoryRef {
  id: number;
  name: string;
  slug: string;
  parent_id?: number | null;
  image_url?: string;
  description?: string;
  seo_title?: string;
  meta_description?: string;
  display_order?: number;
  is_active?: boolean;
  subcategories?: CategoryRef[];
}

export interface Product {
  id: number;
  product_code: string;
  name: string;
  slug: string;
  subtitle: string;
  description: string;
  category: string;
  product_type: string;
  primary_category: CategoryRef | null;
  subcategory: CategoryRef | null;
  price: number;
  compare_at_price: number | null;
  badges: string[];
  is_new_arrival: boolean;
  is_bestseller?: boolean;
  product_mode?: 'simple' | 'variable' | 'bulk';
  status?: 'draft' | 'active' | 'scheduled' | 'archived';
  brand?: string;
  vendor?: string;
  tags?: string[];
  video_url?: string;
  enable_colors?: boolean;
  enable_sizes?: boolean;
  enable_designs?: boolean;
  seo_title?: string;
  meta_description?: string;
  canonical_url?: string;
  weight?: number | null;
  length?: number | null;
  width?: number | null;
  height?: number | null;
  shipping_class?: string;
  country_of_origin?: string;
  shipping_within_city?: number | null;
  shipping_out_of_city?: number | null;
  colors: ProductColor[];
  designs?: ProductDesign[];
  sizes: string[];
  variants: ProductVariant[];
  stock_quantity: number;
  is_in_stock: boolean;
  is_featured: boolean;
  sales_count: number;
  is_active: boolean;
  images: ProductImage[];
  all_images?: ProductImage[];
  fabric?: string;
  care_instructions?: string;
  fit_notes?: string;
  specifications?: { label: string; value: string }[];
  review_summary?: ReviewSummary;
  collection_ids?: number[];
  collections?: { id: number; name: string; slug: string }[];
}

export interface ReviewSummary {
  averageRating: number;
  totalApproved: number;
  breakdown: Record<1 | 2 | 3 | 4 | 5, number>;
}

export interface ProductReview {
  id: number;
  product_id: number;
  customer_name: string;
  rating: number;
  review_title: string;
  review_body: string;
  review_images: string[];
  verified_purchase: boolean;
  helpful_count: number;
  admin_reply: string;
  created_at: string;
}

export interface AdminProductReview extends ProductReview {
  product_name: string;
  product_slug: string;
  customer_email: string;
  status: 'pending' | 'approved' | 'rejected';
  moderation_history: { adminEmail: string; timestamp: string; changes: Record<string, unknown> }[];
  updated_at: string;
}

export interface AssuranceItem {
  id: string;
  title: string;
  description: string;
  icon: 'shield-check' | 'truck' | 'headphones' | 'lock' | 'award' | 'refresh-cw';
  enabled: boolean;
  display_order: number;
}

export interface PdpSettings {
  delivery_enabled: boolean;
  delivery_text: string;
  delivery_subtext: string;
  assurances: AssuranceItem[];
  store_origin_city?: string;
  default_within_city_shipping?: number;
  default_out_of_city_shipping?: number;
  free_shipping_threshold?: number;
}

export interface CartItem {
  id: number;
  product_id: number;
  variant_id: number;
  color_name: string;
  size_name: string;
  sku: string;
  unit_price: number;
  shipping_within_city?: number | null;
  shipping_out_of_city?: number | null;
  line_total: number;
  quantity: number;
  product_name: string;
  product_slug: string;
  stock_quantity: number;
  image_url: string | null;
}

export interface CartResponse {
  items: CartItem[];
  subtotal: number;
  totalItems: number;
}

export interface Collection {
  id: number;
  name: string;
  slug: string;
  description: string;
  desktop_banner: string;
  mobile_banner: string;
  seo_title: string;
  seo_description: string;
  destination_url?: string;
  product_count_override?: number | null;
  display_order: number;
  is_active: boolean;
  product_count?: number;
  product_ids?: number[];
}

export interface CoverflowSettings {
  is_enabled: boolean;
  section_title: string;
  autoplay_enabled: boolean;
  autoplay_speed_ms: number;
  animation_speed_ms: number;
  card_spacing: number;
  visible_cards: number;
  direction: 'rtl' | 'ltr';
}

export interface CollectionFacets {
  primaryCategories?: { name: string; slug: string }[];
  subcategories?: { name: string; slug: string }[];
  categories: string[];
  productTypes: string[];
  sizes: string[];
  colors: { name: string; hex: string; count: number }[];
  priceRange: { min: number; max: number };
  availability: { inStock: number; outOfStock: number };
  onSaleCount?: number;
  newArrivalsCount?: number;
}

export interface CollectionPageResponse {
  collection: Collection;
  products: Product[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  facets: CollectionFacets;
}

export interface ProductImportReport {
  sourceDirectory: string;
  totalFilesScanned: number;
  totalMatchedImages: number;
  totalProductsIdentified: number;
  groups: {
    productCode: string;
    productNumber: number;
    images: { originalFilename: string; sourcePath: string; sequence: number }[];
  }[];
  unmatchedFiles: string[];
}

export interface OrderItemSnapshot {
  product_id: number;
  variant_id: number;
  product_name: string;
  product_slug: string;
  color_name: string;
  design_name?: string;
  size_name: string;
  sku: string;
  image_url: string | null;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface OrderStatusHistoryEntry {
  status: string;
  note: string;
  timestamp: string;
  actor: string;
}

export interface OrderRecord {
  id: number;
  order_number: string;
  tracking_token: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  city: string;
  shipping_address: string;
  order_notes: string;
  items: OrderItemSnapshot[];
  payment_method: string;
  payment_channel: string;
  payment_plan: string;
  payment_screenshot: string;
  amount_paid: number;
  subtotal: number;
  shipping_fee: number;
  discount: number;
  total: number;
  cod_balance: number;
  status: string;
  is_active: boolean;
  delivery_courier: string;
  tracking_number: string;
  admin_notes: string;
  status_history: OrderStatusHistoryEntry[];
  acquisition_source?: string;
  created_at: string;
  updated_at: string;
}

export interface AdminOrdersStats {
  totalOrders: number;
  activeOrders: number;
  pendingOrders: number;
  approvedOrders: number;
  processingOrders: number;
  readyDispatchOrders: number;
  dispatchedOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  returnedOrders: number;
  totalRevenue: number;
  codPending: number;
  attribution?: Record<string, { count: number; revenue: number }>;
}

export interface AdminOrdersResponse {
  orders: OrderRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  stats: AdminOrdersStats;
}

export type HomepageSectionSource =
  | 'new_arrivals'
  | 'all_products'
  | 'featured_only'
  | 'bestsellers'
  | 'on_sale'
  | 'category';

export type HomepageSectionLayout = 'marquee_rtl' | 'infinite_grid' | 'grid';

export interface HomepageSectionConfig {
  id: string;
  title: string;
  subtitle: string;
  source: HomepageSectionSource;
  category_slug?: string;
  layout: HomepageSectionLayout;
  enabled: boolean;
  items_per_page: number;
  scroll_speed_seconds: number;
  display_order: number;
}

export interface HomepageSettings {
  sections: HomepageSectionConfig[];
  updated_at?: string;
}

