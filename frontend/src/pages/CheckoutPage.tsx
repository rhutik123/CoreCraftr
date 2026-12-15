import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, CreditCard, Lock, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { formatINR } from '../lib/format';
import type { CartPayload } from '../types';

export function CheckoutPage() {
  const navigate = useNavigate();
  const { user, refreshUser, pushToast } = useApp();
  const [cart, setCart] = useState<CartPayload | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    zipcode: '',
    country: 'India',
    payment_method: 'upi_demo',
    notes: '',
    incompatibility_acknowledged: false,
  });

  useEffect(() => {
    apiRequest<CartPayload>('/api/cart/').then(setCart).catch(() => {});
  }, []);

  useEffect(() => {
    if (user.is_authenticated && user.customer) {
      setForm((prev) => ({
        ...prev,
        full_name: prev.full_name || user.customer?.name || user.username || '',
        email: prev.email || user.customer?.email || user.email || '',
        phone: prev.phone || user.customer?.phone || '',
        address: prev.address || user.customer?.default_address || '',
        city: prev.city || user.customer?.default_city || '',
        state: prev.state || user.customer?.default_state || '',
        zipcode: prev.zipcode || user.customer?.default_zipcode || '',
      }));
    }
  }, [user]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiRequest<{ order_number: string; message: string }>('/api/checkout/', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      await refreshUser();
      pushToast('success', res.message || 'Order placed successfully!');
      navigate(`/order/${res.order_number}`);
    } catch (err: any) {
      pushToast('error', err.message || 'Please verify all shipping fields.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!cart) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="h-72 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]" />
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold">Your cart is empty</h1>
        <Link to="/store" className="btn-accent-orange mt-4 inline-block rounded-xl px-6 py-2.5 text-sm font-semibold">
          Browse Hardware
        </Link>
      </div>
    );
  }

  const hasCompatConflict = cart.compatibility?.status === 'incompatible';

  return (
    <div className="mx-auto max-w-[1840px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <span className="font-mono-tech text-xs uppercase tracking-widest text-[var(--blue)]">
          Simulated Demo Checkout
        </span>
        <h1 className="mt-1 font-display text-3xl font-bold">Shipping & Payment</h1>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="neu-surface rounded-3xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">Delivery Details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs text-[var(--text-secondary)]">Full Name *</label>
                <input
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="neu-inset mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs text-[var(--text-secondary)]">Email *</label>
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="neu-inset mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs text-[var(--text-secondary)]">Phone *</label>
                <input
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="neu-inset mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs text-[var(--text-secondary)]">PIN / Zipcode *</label>
                <input
                  required
                  value={form.zipcode}
                  onChange={(e) => setForm({ ...form, zipcode: e.target.value })}
                  className="neu-inset mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs text-[var(--text-secondary)]">Street Address *</label>
              <input
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="neu-inset mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs text-[var(--text-secondary)]">City *</label>
                <input
                  required
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="neu-inset mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs text-[var(--text-secondary)]">State *</label>
                <input
                  required
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  className="neu-inset mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="neu-surface rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Payment Method (Demo)</h2>
              <span className="inline-flex items-center gap-1 font-mono-tech text-[11px] text-[var(--text-secondary)]">
                <Lock className="h-3.5 w-3.5" /> No real charge
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { id: 'upi_demo', label: 'UPI / QR (Demo)' },
                { id: 'card_demo', label: 'Credit / Debit Card (Demo)' },
                { id: 'netbanking_demo', label: 'NetBanking (Demo)' },
                { id: 'cod_demo', label: 'Cash on Delivery (Demo)' },
              ].map((pm) => (
                <label
                  key={pm.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3.5 text-sm font-medium transition-all ${
                    form.payment_method === pm.id
                      ? 'neu-pill-active'
                      : 'border-[var(--border)] bg-[var(--elevated)]/50'
                  }`}
                >
                  <input
                    type="radio"
                    name="payment_method"
                    checked={form.payment_method === pm.id}
                    onChange={() => setForm({ ...form, payment_method: pm.id })}
                    className="accent-[var(--orange)]"
                  />
                  <CreditCard className="h-4 w-4 shrink-0" />
                  {pm.label}
                </label>
              ))}
            </div>

            {hasCompatConflict && (
              <label className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.incompatibility_acknowledged}
                  onChange={(e) =>
                    setForm({ ...form, incompatibility_acknowledged: e.target.checked })
                  }
                  className="mt-0.5 accent-[var(--orange)]"
                />
                I acknowledge the hardware compatibility warning in my cart and still wish to proceed.
              </label>
            )}
          </div>
        </div>

        {/* Summary */}
        <aside className="lg:col-span-5">
          <div className="neu-surface sticky top-24 space-y-5 rounded-3xl p-6">
            <h2 className="font-display text-xl font-bold">Order Items ({cart.total_items})</h2>
            <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
              {cart.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{item.product.name}</p>
                    <p className="font-mono-tech text-xs text-[var(--text-secondary)]">
                      Qty {item.quantity} × {formatINR(item.product.price)}
                    </p>
                  </div>
                  <span className="font-mono-tech font-semibold shrink-0">
                    {formatINR(item.line_total)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2 border-t border-[var(--border)] pt-4 text-sm">
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Subtotal</span>
                <span className="font-mono-tech">{formatINR(cart.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Shipping</span>
                <span className="font-mono-tech">
                  {cart.shipping_fee === 0 ? 'FREE' : formatINR(cart.shipping_fee)}
                </span>
              </div>
              <div className="flex justify-between pt-2 text-base font-bold">
                <span>Total Payable</span>
                <span className="font-mono-tech text-xl text-[var(--orange)]">
                  {formatINR(cart.total)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-accent-orange flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-semibold disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting ? 'Processing Order...' : 'Place Demo Order'}
            </button>

            <div className="flex items-center justify-center gap-2 text-xs text-[var(--text-secondary)]">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Server-side stock lock & price verification
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
