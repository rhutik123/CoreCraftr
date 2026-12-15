import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { ProductCard } from '../components/ui/ProductCard';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import type { Product } from '../types';

export function WishlistPage() {
  const { user } = useApp();
  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiRequest<{ items: Product[] }>('/api/wishlist/')
      .then((res) => setItems(res.items || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (user.is_authenticated) load();
    else setLoading(false);
  }, [user.is_authenticated]);

  if (!user.is_authenticated) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <Heart className="mx-auto h-10 w-10 text-rose-400" />
        <h1 className="mt-4 font-display text-2xl font-bold">Sign in to view your Wishlist</h1>
        <Link to="/login" className="btn-accent-orange mt-5 inline-block rounded-xl px-6 py-2.5 text-sm font-semibold">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1840px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <span className="font-mono-tech text-xs uppercase tracking-widest text-[var(--orange)]">
          Saved Hardware
        </span>
        <h1 className="mt-1 font-display text-3xl font-bold">Wishlist ({items.length})</h1>
      </div>

      {loading ? (
        <div className="h-64 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]" />
      ) : items.length === 0 ? (
        <div className="neu-surface rounded-3xl p-12 text-center">
          <p className="font-display text-xl font-bold">Your wishlist is empty</p>
          <Link to="/store" className="btn-accent-orange mt-5 inline-block rounded-xl px-6 py-2.5 text-sm font-semibold">
            Browse Catalogue
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((p) => (
            <ProductCard key={p.id} product={p} onWishlistChange={load} />
          ))}
        </div>
      )}
    </div>
  );
}
