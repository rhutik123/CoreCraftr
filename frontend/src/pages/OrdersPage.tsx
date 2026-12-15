import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { formatDate, formatINR } from '../lib/format';

export function OrdersPage() {
  const { user } = useApp();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user.is_authenticated) {
      setLoading(false);
      return;
    }
    apiRequest<{ orders: any[] }>('/api/account/orders/')
      .then((res) => setOrders(res.orders || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user.is_authenticated]);

  if (!user.is_authenticated) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <Package className="mx-auto h-10 w-10 text-[var(--orange)]" />
        <h1 className="mt-4 font-display text-2xl font-bold">Sign in to view your orders</h1>
        <Link to="/login" className="btn-accent-orange mt-5 inline-block rounded-xl px-6 py-2.5 text-sm font-semibold">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1840px] px-4 py-8 sm:px-6">
      <div className="mb-8">
        <span className="font-mono-tech text-xs uppercase tracking-widest text-[var(--orange)]">
          Purchase History
        </span>
        <h1 className="mt-1 font-display text-3xl font-bold">Your Orders</h1>
      </div>

      {loading ? (
        <div className="h-64 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]" />
      ) : orders.length === 0 ? (
        <div className="neu-surface rounded-3xl p-12 text-center">
          <p className="font-display text-xl font-bold">No completed orders yet</p>
          <Link to="/store" className="btn-accent-orange mt-5 inline-block rounded-xl px-6 py-2.5 text-sm font-semibold">
            Explore Hardware
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((o) => (
            <div key={o.order_number} className="neu-surface rounded-2xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                <div>
                  <Link
                    to={`/order/${o.order_number}`}
                    className="font-mono-tech text-base font-bold text-[var(--blue)] hover:underline"
                  >
                    #{o.order_number}
                  </Link>
                  <span className="ml-3 text-xs text-[var(--text-secondary)]">
                    {formatDate(o.date_ordered)}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-lg border border-[var(--border)] bg-[var(--elevated)] px-2.5 py-0.5 font-mono-tech text-xs uppercase">
                    {o.status}
                  </span>
                  <span className="font-mono-tech text-lg font-bold text-[var(--orange)]">
                    {formatINR(o.total_amount)}
                  </span>
                </div>
              </div>
              <div className="mt-3 space-y-1.5 text-sm">
                {o.items.map((item: any) => (
                  <div key={item.id} className="flex justify-between text-xs">
                    <span>
                      {item.product_name} × {item.quantity}
                    </span>
                    <span className="font-mono-tech">{formatINR(item.line_total)}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
