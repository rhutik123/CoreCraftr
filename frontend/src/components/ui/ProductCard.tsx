import { useState } from 'react';
import { Link } from 'react-router-dom';
import { GitCompareArrows, Heart, ShoppingCart, Star } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatINR } from '../../lib/format';
import type { Product } from '../../types';
import { SpotlightCard } from '../reactbits/SpotlightCard';

interface ProductCardProps {
  product: Product;
  onCompareChange?: () => void;
  onWishlistChange?: () => void;
}

export function ProductCard({ product, onCompareChange, onWishlistChange }: ProductCardProps) {
  const { addToCart, toggleWishlist, toggleCompare } = useApp();
  const [inWishlist, setInWishlist] = useState(product.in_wishlist);
  const [inCompare, setInCompare] = useState(product.in_compare);
  const [adding, setAdding] = useState(false);

  const handleAdd = async () => {
    setAdding(true);
    await addToCart(product.id, 1);
    setAdding(false);
  };

  const handleWishlist = async () => {
    const res = await toggleWishlist(product.id);
    if (res !== null) {
      setInWishlist(res);
      onWishlistChange?.();
    }
  };

  const handleCompare = async () => {
    const res = await toggleCompare(product.id);
    if (res !== null) {
      setInCompare(res);
      onCompareChange?.();
    }
  };

  const stockBadge =
    product.availability_status === 'In Stock'
      ? 'status-compatible'
      : product.availability_status === 'Low Stock'
      ? 'status-warning'
      : 'status-incompatible';

  return (
    <SpotlightCard className="group flex h-full flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] transition-all duration-200 hover:-translate-y-1 hover:border-[var(--blue)]/50">
      {/* Image Header */}
      <div className="relative aspect-[4/3] overflow-hidden bg-[var(--elevated)]/40 p-3">
        <Link
          to={`/product/${product.id}`}
          className="flex h-full w-full items-center justify-center overflow-hidden rounded-xl border border-[var(--border)] bg-white p-3 shadow-sm"
        >
          <img
            src={product.image_url}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
          />
        </Link>

        {/* Top badges */}
        <div className="absolute left-5 top-5 flex flex-wrap gap-1.5">
          {product.discount_percent > 0 && (
            <span className="rounded-lg bg-[var(--orange)] px-2 py-0.5 font-mono-tech text-[11px] font-bold text-white">
              -{product.discount_percent}%
            </span>
          )}
          {product.is_trending && (
            <span className="rounded-lg border border-[var(--blue)]/40 bg-[var(--surface)]/90 px-2 py-0.5 font-mono-tech text-[10px] font-semibold uppercase text-[var(--blue)] backdrop-blur-sm">
              Trending
            </span>
          )}
        </div>

        {/* Quick Action Pills */}
        <div className="absolute right-5 top-5 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={handleWishlist}
            title={inWishlist ? 'Remove from Wishlist' : 'Add to Wishlist'}
            className={`neu-control flex h-8 w-8 items-center justify-center rounded-xl ${
              inWishlist ? 'text-rose-400 border-rose-400/50' : 'text-[var(--text-secondary)]'
            }`}
          >
            <Heart className={`h-4 w-4 ${inWishlist ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={handleCompare}
            title={inCompare ? 'Remove from Compare' : 'Add to Compare'}
            className={`neu-control flex h-8 w-8 items-center justify-center rounded-xl ${
              inCompare ? 'text-[var(--blue)] border-[var(--blue)]/50' : 'text-[var(--text-secondary)]'
            }`}
          >
            <GitCompareArrows className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--blue)]">
            {product.brand?.name || product.category?.name || 'Hardware'}
          </span>
          <span className={`rounded-md border px-1.5 py-0.5 font-mono-tech text-[10px] font-medium ${stockBadge}`}>
            {product.availability_status}
          </span>
        </div>

        <Link
          to={`/product/${product.id}`}
          className="mt-1.5 line-clamp-2 font-display text-[15px] font-semibold leading-snug text-[var(--text-primary)] hover:text-[var(--orange)] transition-colors"
        >
          {product.name}
        </Link>

        {/* Key Specs */}
        {product.key_highlights?.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {product.key_highlights.slice(0, 3).map((spec, i) => (
              <span
                key={i}
                className="rounded-md border border-[var(--border)] bg-[var(--elevated)] px-2 py-0.5 font-mono-tech text-[10px] text-[var(--text-secondary)]"
              >
                {spec}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto pt-4">
          {/* Rating */}
          <div className="mb-2 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            <span className="font-mono-tech font-medium text-[var(--text-primary)]">
              {product.rating_avg ? product.rating_avg.toFixed(1) : '4.6'}
            </span>
            <span>({product.rating_count || 12})</span>
          </div>

          <div className="flex items-end justify-between gap-2">
            <div>
              <div className="font-mono-tech text-lg font-bold text-[var(--text-primary)]">
                {formatINR(product.price)}
              </div>
              {product.original_price && product.original_price > product.price && (
                <div className="font-mono-tech text-xs text-[var(--text-secondary)] line-through">
                  {formatINR(product.original_price)}
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={!product.in_stock || adding}
              onClick={handleAdd}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                product.in_stock
                  ? 'btn-accent-orange'
                  : 'cursor-not-allowed border border-[var(--border)] bg-[var(--elevated)] text-[var(--text-secondary)] opacity-60'
              }`}
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              {adding ? 'Adding...' : product.in_stock ? 'Add' : 'Out'}
            </button>
          </div>
        </div>
      </div>
    </SpotlightCard>
  );
}
