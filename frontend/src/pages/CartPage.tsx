import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Minus,
  Plus,
  RefreshCw,
  ShoppingBag,
  Trash2,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { compatStatusMeta, formatINR } from '../lib/format';
import type { CartPayload } from '../types';

export function CartPage() {
  const { refreshUser, pushToast } = useApp();
  const [cart, setCart] = useState<CartPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const loadCart = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<CartPayload>('/api/cart/');
      setCart(data);
    } catch {
      pushToast('error', 'Failed to load shopping cart.');
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    loadCart();
  }, [loadCart]);

  const updateItem = async (productId: number, action: 'add' | 'remove' | 'delete') => {
    setBusy(true);
    try {
      const res = await apiRequest<CartPayload>('/api/cart/update/', {
        method: 'POST',
        body: JSON.stringify({ product_id: productId, action }),
      });
      setCart(res);
      await refreshUser();
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  const swapItem = async (removeId: number, addId: number) => {
    setBusy(true);
    try {
      const res = await apiRequest<CartPayload>('/api/cart/swap/', {
        method: 'POST',
        body: JSON.stringify({ remove_product_id: removeId, add_product_id: addId }),
      });
      setCart(res);
      await refreshUser();
      pushToast('success', 'Swapped component for a compatible alternative.');
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading || !cart) {
    return (
      <div className="mx-auto max-w-[1840px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-80 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]" />
      </div>
    );
  }

  const compat = cart.compatibility;
  const compatMeta = compatStatusMeta(compat?.status);

  return (
    <div className="mx-auto max-w-[1840px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono-tech text-xs uppercase tracking-widest text-[var(--orange)]">
            Order & Compatibility Review
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold">Shopping Cart ({cart.total_items})</h1>
        </div>
        <Link to="/store" className="neu-control rounded-xl px-4 py-2 text-sm font-medium">
          Continue Shopping
        </Link>
      </div>

      {cart.items.length === 0 ? (
        <div className="neu-surface rounded-3xl p-14 text-center">
          <ShoppingBag className="mx-auto h-12 w-12 text-[var(--text-secondary)]" />
          <h2 className="mt-4 font-display text-2xl font-bold">Your cart is empty</h2>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Browse verified hardware components or configure a complete rig in the PC Builder.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/store" className="btn-accent-orange rounded-xl px-6 py-2.5 text-sm font-semibold">
              Browse Catalogue
            </Link>
            <Link to="/builder" className="neu-control rounded-xl px-6 py-2.5 text-sm font-semibold">
              Launch PC Builder
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Cart Items + Compatibility Panel */}
          <div className="space-y-6 lg:col-span-8">
            {/* Cart Compatibility Review */}
            {compat && compat.status !== 'empty' && (
              <div className={`rounded-2xl border p-5 ${compatMeta.colorClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-display text-base font-bold">
                    {compat.status === 'compatible' ? (
                      <CheckCircle2 className="h-5 w-5" />
                    ) : (
                      <AlertTriangle className="h-5 w-5" />
                    )}
                    Cart Hardware Compatibility: {compatMeta.label}
                  </div>
                  {typeof compat.estimated_wattage === 'number' && compat.estimated_wattage > 0 && (
                    <span className="inline-flex items-center gap-1 font-mono-tech text-xs font-semibold">
                      <Zap className="h-3.5 w-3.5" /> Est. {compat.estimated_wattage}W
                    </span>
                  )}
                </div>

                {compat.summary && <p className="mt-2 text-xs opacity-90">{compat.summary}</p>}

                {compat.issues && compat.issues.length > 0 && (
                  <ul className="mt-3 space-y-1.5 border-t border-current/15 pt-3 text-xs">
                    {compat.issues.map((issue, idx) => (
                      <li key={idx}>
                        <strong>{issue.title}:</strong> {issue.beginner_message || issue.expert_message}
                      </li>
                    ))}
                  </ul>
                )}

                {compat.swap_suggestions && compat.swap_suggestions.length > 0 && (
                  <div className="mt-4 space-y-2 border-t border-current/15 pt-3">
                    <div className="font-mono-tech text-[11px] font-semibold uppercase">
                      Recommended Compatible Swaps
                    </div>
                    {compat.swap_suggestions.map((sw, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--surface)]/80 px-3 py-2 text-xs text-[var(--text-primary)]"
                      >
                        <span>
                          Swap <strong>{sw.remove_product_name}</strong> →{' '}
                          <strong className="text-[var(--blue)]">{sw.add_product_name}</strong> (
                          {formatINR(sw.add_product_price)})
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => swapItem(sw.remove_product_id, sw.add_product_id)}
                          className="btn-accent-blue inline-flex items-center gap-1 rounded-lg px-3 py-1 text-[11px] font-semibold"
                        >
                          <RefreshCw className="h-3 w-3" /> Swap
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Line Items */}
            <div className="space-y-3">
              {cart.items.map((item) => (
                <div
                  key={item.id}
                  className="neu-surface flex flex-col gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <Link
                      to={`/product/${item.product.id}`}
                      className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[var(--border)] bg-white p-1.5"
                    >
                      <img
                        src={item.product.image_url}
                        alt={item.product.name}
                        className="h-full w-full object-contain"
                      />
                    </Link>
                    <div className="min-w-0">
                      <span className="font-mono-tech text-[11px] uppercase text-[var(--blue)]">
                        {item.product.brand?.name || item.product.category?.name}
                      </span>
                      <Link
                        to={`/product/${item.product.id}`}
                        className="block truncate font-display text-base font-bold hover:text-[var(--orange)]"
                      >
                        {item.product.name}
                      </Link>
                      <div className="mt-1 font-mono-tech text-xs text-[var(--text-secondary)]">
                        Unit: {formatINR(item.product.price)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="neu-inset flex items-center rounded-xl p-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => updateItem(item.product.id, 'remove')}
                        className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-8 text-center font-mono-tech text-xs font-bold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={busy || item.quantity >= item.product.stock_quantity}
                        onClick={() => updateItem(item.product.id, 'add')}
                        className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="w-24 text-right font-mono-tech text-base font-bold">
                      {formatINR(item.line_total)}
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => updateItem(item.product.id, 'delete')}
                      className="neu-control rounded-xl p-2 text-rose-400"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Summary Sidebar */}
          <aside className="lg:col-span-4">
            <div className="neu-surface sticky top-24 space-y-5 rounded-3xl p-6">
              <h2 className="font-display text-xl font-bold">Order Summary</h2>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Subtotal</span>
                  <span className="font-mono-tech font-semibold">{formatINR(cart.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Shipping</span>
                  <span className="font-mono-tech font-semibold">
                    {cart.shipping_fee === 0 ? (
                      <span className="text-emerald-400">FREE</span>
                    ) : (
                      formatINR(cart.shipping_fee)
                    )}
                  </span>
                </div>
                {cart.shipping_fee > 0 && (
                  <p className="text-xs text-[var(--text-secondary)]">
                    Add {formatINR(cart.free_shipping_threshold - cart.subtotal)} more for free shipping.
                  </p>
                )}
                <div className="flex justify-between border-t border-[var(--border)] pt-3 text-base font-bold">
                  <span>Total</span>
                  <span className="font-mono-tech text-xl text-[var(--orange)]">
                    {formatINR(cart.total)}
                  </span>
                </div>
              </div>

              <Link
                to="/checkout"
                className="btn-accent-orange flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold"
              >
                Proceed to Checkout <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
