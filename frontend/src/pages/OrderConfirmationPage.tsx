import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Package } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatDate, formatINR } from '../lib/format';

export function OrderConfirmationPage() {
  const { orderNumber } = useParams();
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest(`/api/orders/${orderNumber}/`)
      .then(setOrder)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [orderNumber]);

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="h-72 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold">Order Not Found</h1>
        <Link to="/store" className="btn-accent-orange mt-4 inline-block rounded-xl px-5 py-2.5 text-sm font-semibold">
          Back to Store
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="neu-surface rounded-3xl p-8">
        <div className="flex items-center gap-3 text-emerald-400">
          <CheckCircle2 className="h-8 w-8" />
          <div>
            <span className="font-mono-tech text-xs uppercase tracking-wider">Order Confirmed</span>
            <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
              #{order.order_number}
            </h1>
          </div>
        </div>

        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          Placed on {formatDate(order.date_ordered)} · Payment: {order.payment_method}
        </p>

        <div className="mt-6 space-y-3 border-t border-[var(--border)] pt-5">
          {order.items.map((item: any) => (
            <div key={item.id} className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-3">
                <Package className="h-4 w-4 text-[var(--blue)]" />
                <span>
                  {item.product_name} × {item.quantity}
                </span>
              </div>
              <span className="font-mono-tech font-semibold">{formatINR(item.line_total)}</span>
            </div>
          ))}
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-[var(--border)] pt-4 font-bold">
          <span>Total Paid</span>
          <span className="font-mono-tech text-xl text-[var(--orange)]">
            {formatINR(order.total_amount)}
          </span>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/account/orders" className="btn-accent-blue rounded-xl px-5 py-2.5 text-sm font-semibold">
            View Order History
          </Link>
          <Link to="/store" className="neu-control rounded-xl px-5 py-2.5 text-sm font-semibold">
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}
