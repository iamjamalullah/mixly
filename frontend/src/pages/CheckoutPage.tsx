import { CheckCircle2, Lock, ShieldCheck, Truck, Upload } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CollectionHeader } from '../components/CollectionHeader';
import { FooterSection } from '../components/FooterSection';
import { SeoHead } from '../components/SeoHead';
import {
  createOrder,
  fetchCart,
  fetchPdpSettings,
  fetchPublicFooter,
  uploadOrderReceipt,
} from '../services/api';
import {
  getAttributionContext,
  trackAddPaymentInfo,
  trackAddShippingInfo,
  trackBeginCheckout,
  trackCheckoutError,
  trackEvent,
} from '../services/analytics';
import type { CartResponse, FooterSettings, OrderRecord, PdpSettings } from '../types/hero';

const PAKISTAN_CITIES = [
  'Karachi',
  'Lahore',
  'Islamabad',
  'Rawalpindi',
  'Faisalabad',
  'Multan',
  'Peshawar',
  'Quetta',
  'Sialkot',
  'Gujranwala',
  'Hyderabad',
  'Bahawalpur',
  'Sargodha',
  'Abbottabad',
  'Mardan',
  'Sukkur',
  'Other',
];

export function CheckoutPage() {
  const [cart, setCart] = useState<CartResponse>({ items: [], subtotal: 0, totalItems: 0 });
  const [footer, setFooter] = useState<FooterSettings | null>(null);
  const [pdpSettings, setPdpSettings] = useState<PdpSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  // Stable idempotency key per checkout session
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  // Customer & Shipping Form
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [city, setCity] = useState('Lahore');
  const [shippingAddress, setShippingAddress] = useState('');
  const [orderNotes, setOrderNotes] = useState('');

  // Payment
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'Direct Transfer'>('COD');
  const [paymentChannel, setPaymentChannel] = useState('Easypaisa');
  const [paymentPlan, setPaymentPlan] = useState<'full' | 'half'>('full');
  const [paymentScreenshot, setPaymentScreenshot] = useState('');
  const [uploadingReceipt, setUploadingReceipt] = useState(false);

  useEffect(() => {
    document.title = 'Checkout | Mixly';
    Promise.all([
      fetchCart(),
      fetchPublicFooter().catch(() => null),
      fetchPdpSettings().catch(() => null),
    ])
      .then(([cartData, footerData, pdpData]) => {
        setCart(cartData);
        setFooter(footerData);
        setPdpSettings(pdpData);
        if (cartData.items.length > 0) {
          trackBeginCheckout(cartData.subtotal, cartData.totalItems);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleUploadReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingReceipt(true);
    setError(null);
    try {
      const res = await uploadOrderReceipt(file);
      setPaymentScreenshot(res.url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Receipt upload failed.');
    } finally {
      setUploadingReceipt(false);
      e.target.value = '';
    }
  };

  const subtotal = cart.subtotal;
  const originCity = (pdpSettings?.store_origin_city || 'Karachi').trim().toLowerCase();
  const isWithinCity = city.trim().toLowerCase() === originCity;
  const defaultWithin = Number(pdpSettings?.default_within_city_shipping ?? 150);
  const defaultOut = Number(pdpSettings?.default_out_of_city_shipping ?? 250);
  const freeThreshold = Number(pdpSettings?.free_shipping_threshold ?? 5000);

  const shippingFee =
    subtotal === 0 || (freeThreshold > 0 && subtotal >= freeThreshold)
      ? 0
      : cart.items.reduce((maxFee, item) => {
          const itemFee = isWithinCity
            ? item.shipping_within_city !== null && item.shipping_within_city !== undefined
              ? Number(item.shipping_within_city)
              : defaultWithin
            : item.shipping_out_of_city !== null && item.shipping_out_of_city !== undefined
            ? Number(item.shipping_out_of_city)
            : defaultOut;
          return Math.max(maxFee, itemFee);
        }, 0);
  const discount =
    paymentMethod === 'Direct Transfer'
      ? paymentPlan === 'full'
        ? Math.round(subtotal * 0.1)
        : Math.round(subtotal * 0.05)
      : 0;
  const grandTotal = Math.max(0, subtotal + shippingFee - discount);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (cart.items.length === 0) {
      setError('Your shopping bag is empty.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const attrCtx = getAttributionContext();
      trackAddShippingInfo(city, shippingFee);
      trackAddPaymentInfo(paymentMethod, grandTotal);

      const order = await createOrder({
        idempotencyKey,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim(),
        city,
        shippingAddress: shippingAddress.trim(),
        orderNotes: orderNotes.trim(),
        paymentMethod,
        paymentChannel: paymentMethod === 'Direct Transfer' ? paymentChannel : '',
        paymentPlan: paymentMethod === 'Direct Transfer' ? paymentPlan : '',
        paymentScreenshot: paymentMethod === 'Direct Transfer' ? paymentScreenshot : '',
        acquisitionSource: attrCtx.acquisitionSource,
        visitorId: attrCtx.visitorId,
        analyticsSessionId: attrCtx.sessionId,
      });
      trackEvent('purchase', {
        event_id: `order_${order.id}_purchase`,
        value: order.total,
        quantity: order.items.reduce((s, i) => s + i.quantity, 0),
        meta: { order_number: order.order_number, payment_method: order.payment_method },
      });
      setConfirmedOrder(order);
      setCart({ items: [], subtotal: 0, totalItems: 0 });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to place order.';
      trackCheckoutError(msg);
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900">
      <SeoHead
        title="Checkout | Mixly Pakistan"
        description="Complete your order at Mixly Pakistan."
        canonicalPath="/checkout"
        robots="noindex, nofollow"
      />
      <CollectionHeader logoUrl={footer?.logo_url} bagCount={cart.totalItems} />

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8">
        {loading ? (
          <div className="py-20 text-center text-sm text-neutral-500">Loading checkout...</div>
        ) : confirmedOrder ? (
          <div className="mx-auto max-w-2xl border border-neutral-200 bg-white p-8 text-center shadow-xs">
            <CheckCircle2 className="mx-auto h-14 w-14 text-[#C99E2C]" />
            <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.25em] text-[#9A7418]">
              Order Confirmed
            </p>
            <h1 className="mt-2 font-editorial text-3xl sm:text-4xl text-neutral-950">
              Thank You, {confirmedOrder.customer_name}!
            </h1>
            <p className="mt-2 text-sm text-neutral-600">
              Your order has been received and saved securely.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-3 border border-neutral-200 bg-neutral-50 p-4 text-left text-xs sm:grid-cols-2">
              <div>
                <span className="text-neutral-500">Order Number</span>
                <p className="mt-0.5 font-mono text-sm font-bold text-neutral-950">
                  {confirmedOrder.order_number}
                </p>
              </div>
              <div>
                <span className="text-neutral-500">Tracking Token</span>
                <p className="mt-0.5 font-mono text-sm font-bold text-neutral-950">
                  {confirmedOrder.tracking_token}
                </p>
              </div>
              <div>
                <span className="text-neutral-500">Payment Method</span>
                <p className="mt-0.5 font-medium text-neutral-900">
                  {confirmedOrder.payment_method}
                  {confirmedOrder.payment_channel ? ` (${confirmedOrder.payment_channel})` : ''}
                </p>
              </div>
              <div>
                <span className="text-neutral-500">Total Amount</span>
                <p className="mt-0.5 font-semibold text-neutral-950">
                  PKR {confirmedOrder.total.toLocaleString()}
                </p>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link
                to={`/track-order?q=${encodeURIComponent(confirmedOrder.order_number)}`}
                className="bg-neutral-950 px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-white hover:bg-neutral-800"
              >
                Track Your Order Live
              </Link>
              <Link
                to="/"
                className="border border-neutral-300 px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-neutral-800 hover:border-black"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        ) : cart.items.length === 0 ? (
          <div className="mx-auto max-w-lg border border-neutral-200 bg-white p-10 text-center">
            <h1 className="font-editorial text-3xl text-neutral-950">Your Bag Is Empty</h1>
            <p className="mt-2 text-xs text-neutral-500">
              Add items to your shopping bag before proceeding to checkout.
            </p>
            <Link
              to="/"
              className="mt-6 inline-block bg-neutral-950 px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-white"
            >
              Browse Products
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            {/* Left: Shipping & Payment Form */}
            <div className="space-y-6 lg:col-span-7">
              <div className="border border-neutral-200 bg-white p-6 space-y-4">
                <h1 className="font-editorial text-2xl sm:text-3xl text-neutral-950">
                  Checkout &amp; Delivery Details
                </h1>

                {error && (
                  <div className="border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-700">
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
                  <div>
                    <label className="mb-1 block font-semibold uppercase tracking-wider text-neutral-600">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Muhammad Ali"
                      className="w-full border border-neutral-300 px-3 py-2.5 text-sm focus:border-neutral-950 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold uppercase tracking-wider text-neutral-600">
                      Mobile Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="0300-1234567"
                      className="w-full border border-neutral-300 px-3 py-2.5 text-sm focus:border-neutral-950 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
                  <div>
                    <label className="mb-1 block font-semibold uppercase tracking-wider text-neutral-600">
                      Email (Optional)
                    </label>
                    <input
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full border border-neutral-300 px-3 py-2.5 text-sm focus:border-neutral-950 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold uppercase tracking-wider text-neutral-600">
                      City *
                    </label>
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full border border-neutral-300 bg-white px-3 py-2.5 text-sm focus:border-neutral-950 focus:outline-none"
                    >
                      {PAKISTAN_CITIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="text-xs">
                  <label className="mb-1 block font-semibold uppercase tracking-wider text-neutral-600">
                    Complete Shipping Address *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="House #, Street, Sector / Block, Nearest Landmark..."
                    className="w-full border border-neutral-300 px-3 py-2.5 text-sm focus:border-neutral-950 focus:outline-none"
                  />
                </div>

                <div className="text-xs">
                  <label className="mb-1 block font-semibold uppercase tracking-wider text-neutral-600">
                    Order Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder="Call before delivery, gift wrap, etc."
                    className="w-full border border-neutral-300 px-3 py-2.5 text-sm focus:border-neutral-950 focus:outline-none"
                  />
                </div>
              </div>

              {/* Payment Method */}
              <div className="border border-neutral-200 bg-white p-6 space-y-4">
                <h2 className="font-editorial text-2xl text-neutral-950">Payment Method</h2>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('COD')}
                    className={`border p-4 text-left transition cursor-pointer ${
                      paymentMethod === 'COD'
                        ? 'border-neutral-950 bg-neutral-950 text-white'
                        : 'border-neutral-300 hover:border-neutral-700'
                    }`}
                  >
                    <p className="font-semibold uppercase tracking-wider">Cash on Delivery (COD)</p>
                    <p className={`mt-1 text-[11px] ${paymentMethod === 'COD' ? 'text-neutral-300' : 'text-neutral-500'}`}>
                      Pay cash at your doorstep upon delivery
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('Direct Transfer')}
                    className={`border p-4 text-left transition cursor-pointer ${
                      paymentMethod === 'Direct Transfer'
                        ? 'border-neutral-950 bg-neutral-950 text-white'
                        : 'border-neutral-300 hover:border-neutral-700'
                    }`}
                  >
                    <p className="font-semibold uppercase tracking-wider">
                      Direct Transfer (Up to 10% OFF)
                    </p>
                    <p className={`mt-1 text-[11px] ${paymentMethod === 'Direct Transfer' ? 'text-neutral-300' : 'text-neutral-500'}`}>
                      Easypaisa / JazzCash / Bank Transfer + Receipt
                    </p>
                  </button>
                </div>

                {paymentMethod === 'Direct Transfer' && (
                  <div className="space-y-3 border border-neutral-200 bg-neutral-50 p-4 text-xs">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block font-semibold uppercase tracking-wider text-neutral-600">
                          Channel
                        </label>
                        <select
                          value={paymentChannel}
                          onChange={(e) => setPaymentChannel(e.target.value)}
                          className="w-full border border-neutral-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="Easypaisa">Easypaisa</option>
                          <option value="JazzCash">JazzCash</option>
                          <option value="Bank Transfer">Bank Transfer</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold uppercase tracking-wider text-neutral-600">
                          Advance Plan
                        </label>
                        <select
                          value={paymentPlan}
                          onChange={(e) => setPaymentPlan(e.target.value as 'full' | 'half')}
                          className="w-full border border-neutral-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="full">Full Advance (10% Discount)</option>
                          <option value="half">Half Advance (5% Discount)</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block font-semibold uppercase tracking-wider text-neutral-600">
                        Upload Payment Screenshot (Auto WebP)
                      </label>
                      <div className="flex items-center gap-3">
                        <label className="inline-flex items-center gap-1.5 border border-neutral-400 bg-white px-3 py-2 font-medium hover:border-black cursor-pointer">
                          <Upload className="h-3.5 w-3.5" />
                          {uploadingReceipt ? 'Uploading...' : 'Upload Receipt'}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={handleUploadReceipt}
                          />
                        </label>
                        {paymentScreenshot && (
                          <img
                            src={paymentScreenshot}
                            alt="Receipt preview"
                            className="h-12 w-12 border border-neutral-300 object-cover"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Order Summary */}
            <aside className="border border-neutral-200 bg-white p-6 space-y-5 lg:col-span-5">
              <h2 className="font-editorial text-2xl text-neutral-950">Order Summary</h2>

              <ul className="divide-y divide-neutral-100 max-h-80 overflow-y-auto">
                {cart.items.map((item) => (
                  <li key={item.id} className="flex gap-3 py-3 text-xs">
                    <div className="h-16 w-14 shrink-0 border border-neutral-200 bg-neutral-50">
                      {item.image_url && (
                        <img
                          src={item.image_url}
                          alt={item.product_name}
                          className="h-full w-full object-contain"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-neutral-900 truncate">{item.product_name}</p>
                      <p className="text-[11px] text-neutral-500">
                        {item.color_name !== 'Default' ? `${item.color_name} · ` : ''}
                        {item.size_name !== 'Default' ? `${item.size_name} · ` : ''}
                        Qty {item.quantity}
                      </p>
                      <p className="mt-1 font-semibold text-neutral-900">
                        PKR {item.line_total.toLocaleString()}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="space-y-2 border-t border-neutral-200 pt-4 text-xs">
                <div className="flex justify-between text-neutral-600">
                  <span>Subtotal</span>
                  <span className="tabular-nums">PKR {subtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-neutral-600">
                  <span>
                    Delivery Fee{' '}
                    {freeThreshold > 0 && subtotal >= freeThreshold
                      ? `(Free over ${freeThreshold.toLocaleString()})`
                      : isWithinCity
                      ? `(Within ${pdpSettings?.store_origin_city || 'City'})`
                      : '(Out of City)'}
                  </span>
                  <span className="tabular-nums">
                    {shippingFee === 0 ? 'FREE' : `PKR ${shippingFee.toLocaleString()}`}
                  </span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-[#9A7418] font-medium">
                    <span>Direct Transfer Discount</span>
                    <span className="tabular-nums">- PKR {discount.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-neutral-200 pt-3 text-base font-semibold text-neutral-950">
                  <span>Grand Total</span>
                  <span className="tabular-nums">PKR {grandTotal.toLocaleString()}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-neutral-950 py-3.5 text-xs font-semibold uppercase tracking-[0.2em] text-white transition hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Placing Order...' : `Confirm Order · PKR ${grandTotal.toLocaleString()}`}
              </button>

              <div className="flex items-center justify-center gap-4 pt-1 text-[11px] text-neutral-500">
                <span className="inline-flex items-center gap-1">
                  <Lock className="h-3.5 w-3.5" /> Server-Verified Pricing
                </span>
                <span className="inline-flex items-center gap-1">
                  <Truck className="h-3.5 w-3.5" /> Live Tracking
                </span>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5" /> Safe Checkout
                </span>
              </div>
            </aside>
          </form>
        )}
      </main>

      {footer && <FooterSection footer={footer} />}
    </div>
  );
}
