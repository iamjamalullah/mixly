import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { removeCartItem, updateCartItemQty } from '../services/api';
import { trackRemoveFromCart, trackViewCart } from '../services/analytics';
import type { CartResponse } from '../types/hero';

interface CartDrawerProps {
  open: boolean;
  cart: CartResponse;
  onClose: () => void;
  onRefresh: () => void;
}

export function CartDrawer({ open, cart, onClose, onRefresh }: CartDrawerProps) {
  useEffect(() => {
    if (open) {
      trackViewCart(cart.subtotal, cart.totalItems);
    }
  }, [open, cart.subtotal, cart.totalItems]);

  if (!open) return null;

  const handleQty = async (itemId: number, nextQty: number) => {
    try {
      await updateCartItemQty(itemId, nextQty);
      onRefresh();
    } catch {
      // Ignore or refresh
    }
  };

  const handleRemove = async (itemId: number) => {
    const item = cart.items.find((i) => i.id === itemId);
    await removeCartItem(itemId);
    if (item) {
      trackRemoveFromCart({
        id: item.product_id,
        name: item.product_name,
        price: item.unit_price,
        quantity: item.quantity,
      });
    }
    onRefresh();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={onClose} />
      <aside
        aria-label="Shopping Bag"
        className="relative z-10 flex h-full w-96 max-w-[92vw] flex-col bg-white text-neutral-900 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-neutral-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-[0.2em]">
              Shopping Bag ({cart.totalItems})
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Shopping Bag"
            className="p-1 text-neutral-500 hover:text-black cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {cart.items.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-editorial text-2xl text-neutral-900">Your bag is empty</p>
              <p className="mt-1 text-xs text-neutral-500">
                Select a color and size from any collection piece to add it here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-neutral-200">
              {cart.items.map((item) => (
                <li key={item.id} className="flex gap-4 py-4">
                  {item.image_url && (
                    <img
                      src={item.image_url}
                      alt={item.product_name}
                      className="h-24 w-16 shrink-0 object-cover object-top"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <Link
                      to={`/products/${item.product_slug}`}
                      onClick={onClose}
                      className="block truncate text-xs font-medium uppercase tracking-wider text-neutral-900 hover:underline"
                    >
                      {item.product_name}
                    </Link>
                    <p className="text-[11px] text-neutral-500">
                      {item.color_name} / {item.size_name} · <span className="font-mono">{item.sku}</span>
                    </p>
                    <p className="text-xs font-semibold text-neutral-900">
                      PKR {item.unit_price.toLocaleString()}
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <div className="inline-flex items-center border border-neutral-300">
                        <button
                          type="button"
                          disabled={item.quantity <= 1}
                          onClick={() => handleQty(item.id, item.quantity - 1)}
                          className="p-1.5 text-neutral-700 disabled:opacity-30 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-2.5 text-xs tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.stock_quantity}
                          onClick={() => handleQty(item.id, item.quantity + 1)}
                          className="p-1.5 text-neutral-700 disabled:opacity-30 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemove(item.id)}
                        aria-label="Remove item"
                        className="p-1 text-neutral-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {cart.items.length > 0 && (
          <div className="border-t border-neutral-200 p-6 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="uppercase tracking-wider text-neutral-600">Subtotal</span>
              <span className="font-semibold tabular-nums">
                PKR {cart.subtotal.toLocaleString()}
              </span>
            </div>
            <p className="text-[11px] text-neutral-400">
              Prices and stock verified against backend inventory.
            </p>
            <Link
              to="/checkout"
              onClick={onClose}
              className="block w-full bg-neutral-950 py-2.5 sm:py-3.5 text-center text-xs font-semibold uppercase tracking-[0.2em] text-white transition hover:bg-neutral-800"
            >
              Proceed to Checkout →
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}
