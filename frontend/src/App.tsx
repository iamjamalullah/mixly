import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ConsentBanner } from './components/ConsentBanner';
import { StorefrontPage } from './pages/StorefrontPage';
import { initMixlyAnalytics, trackPageView } from './services/analytics';

const AdminApp = lazy(() => import('./admin/AdminApp').then((m) => ({ default: m.AdminApp })));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const CollectionPage = lazy(() => import('./pages/CollectionPage').then((m) => ({ default: m.CollectionPage })));
const InfoPage = lazy(() => import('./pages/InfoPage').then((m) => ({ default: m.InfoPage })));
const BlogPage = lazy(() => import('./pages/BlogPage').then((m) => ({ default: m.BlogPage })));
const BlogDetailPage = lazy(() => import('./pages/BlogDetailPage').then((m) => ({ default: m.BlogDetailPage })));
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage })));
const TrackOrderPage = lazy(() => import('./pages/TrackOrderPage').then((m) => ({ default: m.TrackOrderPage })));

function RouteAnalyticsTracker() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    initMixlyAnalytics();
  }, []);
  useEffect(() => {
    trackPageView(`${pathname}${search}`);
  }, [pathname, search]);
  return null;
}

export function App() {
  return (
    <BrowserRouter>
      <RouteAnalyticsTracker />
      <ConsentBanner />
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center bg-white text-sm text-neutral-500">
            Loading...
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<StorefrontPage />} />
          <Route path="/category/:slug" element={<CollectionPage />} />
          <Route path="/collections/:slug" element={<CollectionPage />} />
          <Route path="/products/:slug" element={<ProductDetailPage />} />
          <Route path="/blog" element={<BlogPage />} />
          <Route path="/blog/:slug" element={<BlogDetailPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/track-order" element={<TrackOrderPage />} />
          <Route path="/about" element={<InfoPage kind="about" />} />
          <Route path="/contact" element={<InfoPage kind="contact" />} />
          <Route path="/faq" element={<InfoPage kind="faq" />} />
          <Route path="/shipping-delivery" element={<InfoPage kind="shipping" />} />
          <Route path="/returns-refunds" element={<InfoPage kind="returns" />} />
          <Route path="/privacy-policy" element={<InfoPage kind="privacy" />} />
          <Route path="/terms-and-conditions" element={<InfoPage kind="terms" />} />
          <Route path="/admin" element={<AdminApp />} />
          <Route path="/admin/*" element={<AdminApp />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
