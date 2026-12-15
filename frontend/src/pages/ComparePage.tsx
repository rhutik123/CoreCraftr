import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GitCompareArrows, ShoppingCart, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { formatINR } from '../lib/format';
import type { Product } from '../types';

interface CompareResponse {
  products: Product[];
  matrix: {
    categories_mismatch?: boolean;
    rows?: Array<{
      group?: string;
      label: string;
      values: string[];
      all_equal?: boolean;
    }>;
  };
}

export function ComparePage() {
  const { addToCart, toggleCompare, refreshUser, pushToast } = useApp();
  const [data, setData] = useState<CompareResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    apiRequest<CompareResponse>('/api/compare/')
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleClear = async () => {
    await apiRequest('/api/compare/clear/', { method: 'POST' });
    await refreshUser();
    pushToast('info', 'Comparison cleared.');
    load();
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1840px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-80 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]" />
      </div>
    );
  }

  const products = data?.products || [];
  const rows = data?.matrix?.rows || [];

  return (
    <div className="mx-auto max-w-[1840px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono-tech text-xs uppercase tracking-widest text-[var(--blue)]">
            Side-by-Side Matrix
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold">
            Compare Hardware ({products.length}/4)
          </h1>
        </div>
        {products.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="neu-control inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-rose-400"
          >
            <Trash2 className="h-4 w-4" /> Clear All
          </button>
        )}
      </div>

      {products.length === 0 ? (
        <div className="neu-surface rounded-3xl p-14 text-center">
          <GitCompareArrows className="mx-auto h-12 w-12 text-[var(--text-secondary)]" />
          <h2 className="mt-4 font-display text-2xl font-bold">No products in comparison</h2>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Click the Compare icon on up to 4 products from the same category to inspect specification differences.
          </p>
          <Link to="/store" className="btn-accent-orange mt-6 inline-block rounded-xl px-6 py-2.5 text-sm font-semibold">
            Browse Catalogue
          </Link>
        </div>
      ) : (
        <div className="neu-surface overflow-x-auto rounded-3xl p-4 sm:p-6">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border)]">
                <th className="w-48 p-3 font-mono-tech text-xs uppercase text-[var(--text-secondary)]">
                  Specification
                </th>
                {products.map((p) => (
                  <th key={p.id} className="p-3 align-top">
                    <div className="neu-elevated rounded-2xl p-4">
                      <div className="mx-auto flex h-28 w-28 items-center justify-center overflow-hidden rounded-xl border border-[var(--border)] bg-white p-2">
                        <img
                          src={p.image_url}
                          alt={p.name}
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <Link
                        to={`/product/${p.id}`}
                        className="mt-3 block font-display text-sm font-bold hover:text-[var(--orange)]"
                      >
                        {p.name}
                      </Link>
                      <div className="mt-1 font-mono-tech text-base font-bold text-[var(--orange)]">
                        {formatINR(p.price)}
                      </div>
                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => addToCart(p.id, 1)}
                          className="btn-accent-orange flex-1 inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold"
                        >
                          <ShoppingCart className="h-3.5 w-3.5" /> Add
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await toggleCompare(p.id);
                            load();
                          }}
                          className="neu-control rounded-lg p-1.5 text-rose-400"
                          title="Remove"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {rows.map((row, idx) => (
                <tr
                  key={idx}
                  className={row.all_equal === false ? 'bg-[var(--orange)]/[0.04]' : ''}
                >
                  <td className="p-3 font-medium text-[var(--text-secondary)]">{row.label}</td>
                  {row.values.map((val, vIdx) => (
                    <td key={vIdx} className="p-3 font-mono-tech text-xs">
                      {val || '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
