import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Cpu,
  GitCompareArrows,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
} from 'lucide-react';
import { ProductCard } from '../components/ui/ProductCard';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { formatINR } from '../lib/format';
import type { Product } from '../types';

interface DetailResponse {
  product: Product;
  related_products: Product[];
}

export function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart, toggleWishlist, toggleCompare, pushToast } = useApp();

  const [data, setData] = useState<DetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState<string>('');
  const [qty, setQty] = useState(1);
  const [inWishlist, setInWishlist] = useState(false);
  const [inCompare, setInCompare] = useState(false);

  useEffect(() => {
    setLoading(true);
    apiRequest<DetailResponse>(`/api/store/products/${id}/`)
      .then((res) => {
        setData(res);
        setActiveImage(res.product.gallery?.[0]?.url || res.product.image_url);
        setInWishlist(res.product.in_wishlist);
        setInCompare(res.product.in_compare);
        setQty(1);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1840px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-96 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]" />
      </div>
    );
  }

  if (!data?.product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold">Product Not Found</h1>
        <Link to="/store" className="btn-accent-orange mt-4 inline-block rounded-xl px-5 py-2.5 text-sm font-semibold">
          Back to Catalogue
        </Link>
      </div>
    );
  }

  const p = data.product;
  const gallery = p.gallery || [{ id: 0, url: p.image_url, alt_text: p.name, is_primary: true }];
  const specGroups = Object.entries(p.grouped_specs || {});

  const handleOpenInBuilder = async () => {
    const slot = p.category?.component_slot;
    if (!slot || slot === 'other' || slot === 'accessory') {
      navigate('/builder');
      return;
    }
    try {
      await apiRequest('/api/builder/set-component/', {
        method: 'POST',
        body: JSON.stringify({ slot, product_id: p.id, quantity: 1 }),
      });
      pushToast('success', `Added ${p.name} to your active PC Build.`);
      navigate('/builder?mode=expert');
    } catch (err: any) {
      pushToast('error', err.message || 'Could not add to PC Builder.');
    }
  };

  return (
    <div className="mx-auto max-w-[1840px] space-y-14 px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
        <Link to="/store" className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]">
          <ArrowLeft className="h-4 w-4" /> Catalogue
        </Link>
        <span>/</span>
        {p.category && (
          <>
            <Link to={`/store?category=${p.category.slug}`} className="hover:text-[var(--text-primary)]">
              {p.category.name}
            </Link>
            <span>/</span>
          </>
        )}
        <span className="truncate text-[var(--text-primary)]">{p.name}</span>
      </div>

      {/* Main Product Showcase */}
      <div className="grid gap-10 lg:grid-cols-12">
        {/* Image Gallery */}
        <div className="lg:col-span-6 space-y-4">
          <div className="neu-surface overflow-hidden rounded-3xl p-4 sm:p-5">
            <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-2xl border border-[var(--border)] bg-white p-6">
              <img
                src={activeImage || p.image_url}
                alt={p.name}
                className="max-h-full max-w-full object-contain transition-transform duration-300 hover:scale-105"
              />
            </div>
          </div>

          {gallery.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {gallery.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImage(img.url)}
                  className={`h-20 w-24 shrink-0 overflow-hidden rounded-2xl border bg-white p-2 transition-all ${
                    activeImage === img.url
                      ? 'border-[var(--orange)] ring-2 ring-[var(--orange)]/30'
                      : 'border-[var(--border)] opacity-75 hover:opacity-100'
                  }`}
                >
                  <img src={img.url} alt={img.alt_text} className="h-full w-full object-contain" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Purchase & Info Column */}
        <div className="lg:col-span-6 flex flex-col">
          <div className="flex flex-wrap items-center gap-2.5">
            {p.brand && (
              <span className="rounded-lg border border-[var(--blue)]/30 bg-[var(--blue)]/10 px-2.5 py-1 font-mono-tech text-xs font-semibold uppercase text-[var(--blue)]">
                {p.brand.name}
              </span>
            )}
            <span className="font-mono-tech text-xs text-[var(--text-secondary)]">SKU: {p.sku}</span>
            <span
              className={`rounded-lg border px-2.5 py-1 font-mono-tech text-xs font-semibold ${
                p.in_stock ? 'status-compatible' : 'status-incompatible'
              }`}
            >
              {p.availability_status} ({p.stock_quantity} units)
            </span>
          </div>

          <h1 className="mt-3 font-display text-3xl font-bold leading-tight sm:text-4xl">
            {p.name}
          </h1>

          {/* Rating */}
          <div className="mt-3 flex items-center gap-2 text-sm">
            <div className="flex items-center gap-1 text-amber-400">
              <Star className="h-4 w-4 fill-current" />
              <span className="font-mono-tech font-bold text-[var(--text-primary)]">
                {p.rating_avg ? p.rating_avg.toFixed(1) : '4.6'}
              </span>
            </div>
            <span className="text-[var(--text-secondary)]">({p.rating_count || 12} reviews)</span>
            {p.warranty_months && (
              <span className="ml-2 font-mono-tech text-xs text-[var(--text-secondary)]">
                · {p.warranty_months} Months Warranty
              </span>
            )}
          </div>

          {/* Price Box */}
          <div className="neu-inset mt-6 rounded-2xl p-5">
            <div className="flex items-baseline gap-3">
              <span className="font-mono-tech text-3xl font-bold text-[var(--text-primary)]">
                {formatINR(p.price)}
              </span>
              {p.original_price && p.original_price > p.price && (
                <>
                  <span className="font-mono-tech text-base text-[var(--text-secondary)] line-through">
                    {formatINR(p.original_price)}
                  </span>
                  <span className="rounded-lg bg-[var(--orange)] px-2 py-0.5 font-mono-tech text-xs font-bold text-white">
                    Save {p.discount_percent}%
                  </span>
                </>
              )}
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Inclusive of taxes · Free shipping on orders above ₹5,000
            </p>
          </div>

          {/* Short description & highlights */}
          {p.short_description && (
            <p className="mt-5 text-sm leading-relaxed text-[var(--text-secondary)]">
              {p.short_description}
            </p>
          )}

          {p.key_highlights?.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {p.key_highlights.map((h, i) => (
                <span
                  key={i}
                  className="neu-elevated inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-mono-tech text-xs"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--orange)]" />
                  {h}
                </span>
              ))}
            </div>
          )}

          {/* Purchase Controls */}
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <div className="neu-inset flex items-center rounded-xl p-1">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="rounded-lg p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-10 text-center font-mono-tech text-sm font-bold">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(Math.max(1, p.stock_quantity), q + 1))}
                className="rounded-lg p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={!p.in_stock}
              onClick={() => addToCart(p.id, qty)}
              className="btn-accent-orange flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold disabled:opacity-50"
            >
              <ShoppingCart className="h-4 w-4" />
              {p.in_stock ? 'Add to Cart' : 'Out of Stock'}
            </button>

            <button
              type="button"
              onClick={async () => {
                const res = await toggleWishlist(p.id);
                if (res !== null) setInWishlist(res);
              }}
              className={`neu-control rounded-xl p-3 ${inWishlist ? 'text-rose-400 border-rose-400/50' : ''}`}
              title="Wishlist"
            >
              <Heart className={`h-5 w-5 ${inWishlist ? 'fill-current' : ''}`} />
            </button>

            <button
              type="button"
              onClick={async () => {
                const res = await toggleCompare(p.id);
                if (res !== null) setInCompare(res);
              }}
              className={`neu-control rounded-xl p-3 ${inCompare ? 'text-[var(--blue)] border-[var(--blue)]/50' : ''}`}
              title="Compare"
            >
              <GitCompareArrows className="h-5 w-5" />
            </button>
          </div>

          {/* PC Builder CTA */}
          {p.category && p.category.component_slot !== 'other' && (
            <button
              type="button"
              onClick={handleOpenInBuilder}
              className="neu-control mt-3 inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-[var(--blue)]"
            >
              <Cpu className="h-4 w-4" />
              Use in PC Builder ({p.category.component_slot.toUpperCase()} Slot)
            </button>
          )}

          {/* Guarantees */}
          <div className="mt-6 grid grid-cols-2 gap-3 text-xs text-[var(--text-secondary)]">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Compatibility-checked specs
            </div>
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-[var(--blue)]" />
              Fast insured hardware shipping
            </div>
          </div>
        </div>
      </div>

      {/* Technical Specifications & Compatibility Profile */}
      <section className="neu-surface rounded-3xl p-6 sm:p-8">
        <h2 className="font-display text-2xl font-bold">Technical Specifications</h2>
        {p.description && (
          <p className="mt-3 max-w-4xl text-sm leading-relaxed text-[var(--text-secondary)]">
            {p.description}
          </p>
        )}

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {p.spec_profile && (
            <div className="neu-elevated rounded-2xl p-5">
              <h3 className="font-mono-tech text-xs font-semibold uppercase tracking-wider text-[var(--orange)]">
                Compatibility Profile
              </h3>
              <dl className="mt-3 divide-y divide-[var(--border)] text-sm">
                {Object.entries(p.spec_profile)
                  .filter(([, val]) => val !== null && val !== '' && (!Array.isArray(val) || val.length > 0))
                  .map(([key, val]) => (
                    <div key={key} className="flex justify-between gap-4 py-2">
                      <dt className="capitalize text-[var(--text-secondary)]">
                        {key.replace(/_/g, ' ')}
                      </dt>
                      <dd className="font-mono-tech text-right font-medium text-[var(--text-primary)]">
                        {Array.isArray(val) ? val.join(', ') : typeof val === 'boolean' ? (val ? 'Yes' : 'No') : String(val)}
                      </dd>
                    </div>
                  ))}
              </dl>
            </div>
          )}

          {specGroups.map(([group, specs]) => (
            <div key={group} className="neu-elevated rounded-2xl p-5">
              <h3 className="font-mono-tech text-xs font-semibold uppercase tracking-wider text-[var(--blue)]">
                {group}
              </h3>
              <dl className="mt-3 divide-y divide-[var(--border)] text-sm">
                {specs.map((s, idx) => (
                  <div key={idx} className="flex justify-between gap-4 py-2">
                    <dt className="text-[var(--text-secondary)]">{s.name}</dt>
                    <dd className="font-mono-tech text-right font-medium text-[var(--text-primary)]">
                      {s.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </section>

      {/* Related Products */}
      {data.related_products.length > 0 && (
        <section>
          <h2 className="mb-5 font-display text-2xl font-bold">Related Components</h2>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {data.related_products.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
