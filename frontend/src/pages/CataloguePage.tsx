import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Filter,
  GitCompareArrows,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { ProductCard } from '../components/ui/ProductCard';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import type { Brand, Category, Product } from '../types';

interface CatalogueResponse {
  products: Product[];
  pagination: {
    page: number;
    num_pages: number;
    total_results: number;
    has_next: boolean;
    has_previous: boolean;
  };
  facets: {
    categories: Category[];
    brands: Brand[];
  };
}

export function CataloguePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useApp();

  const [data, setData] = useState<CatalogueResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const q = searchParams.get('q') || '';
  const category = searchParams.get('category') || '';
  const brand = searchParams.get('brand') || '';
  const sort = searchParams.get('sort') || 'featured';
  const inStock = searchParams.get('in_stock') === 'true';
  const minPrice = searchParams.get('min_price') || '';
  const maxPrice = searchParams.get('max_price') || '';
  const socket = searchParams.get('socket') || '';
  const memoryType = searchParams.get('memory_type') || '';
  const page = Number(searchParams.get('page') || 1);

  const [searchInput, setSearchInput] = useState(q);

  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams(searchParams);
    params.set('per_page', '20');
    apiRequest<CatalogueResponse>(`/api/store/products/?${params.toString()}`)
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [searchParams]);

  const updateParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    updateParam('q', searchInput.trim() || null);
  };

  const clearAll = () => {
    setSearchParams({});
    setSearchInput('');
  };

  const activeCategoryObj = data?.facets.categories.find((c) => c.slug === category);

  const FilterPanel = (
    <div className="space-y-6">
      {/* Search */}
      <div>
        <label className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Search Catalogue
        </label>
        <form onSubmit={handleSearchSubmit} className="mt-2">
          <div className="neu-inset flex items-center gap-2 rounded-xl px-3 py-2">
            <Search className="h-4 w-4 text-[var(--text-secondary)]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Model, socket, SKU..."
              className="w-full bg-transparent text-sm focus:outline-none"
            />
          </div>
        </form>
      </div>

      {/* Availability Toggle */}
      <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--elevated)]/60 px-3.5 py-2.5">
        <span className="text-sm font-medium">In Stock Only</span>
        <button
          type="button"
          role="switch"
          aria-checked={inStock}
          onClick={() => updateParam('in_stock', inStock ? null : 'true')}
          className={`relative h-6 w-11 rounded-full transition-colors ${
            inStock ? 'bg-[var(--orange)]' : 'bg-[var(--border)]'
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
              inStock ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {/* Categories */}
      <div>
        <div className="flex items-center justify-between">
          <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Categories
          </span>
          {category && (
            <button
              type="button"
              onClick={() => updateParam('category', null)}
              className="text-xs text-[var(--blue)] hover:underline"
            >
              Reset
            </button>
          )}
        </div>
        <div className="mt-2 max-h-64 space-y-1 overflow-y-auto pr-1">
          {(data?.facets.categories || []).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => updateParam('category', category === cat.slug ? null : cat.slug)}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition-all ${
                category === cat.slug
                  ? 'neu-pill-active'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--elevated)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span className="truncate">{cat.name}</span>
              <span className="font-mono-tech text-[11px] opacity-75">{cat.product_count ?? 0}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Brands */}
      <div>
        <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Manufacturer
        </span>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {(data?.facets.brands || []).map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => updateParam('brand', brand === b.slug ? null : b.slug)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                brand === b.slug ? 'neu-pill-active' : 'neu-control text-[var(--text-secondary)]'
              }`}
            >
              {b.name}
            </button>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <div>
        <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Price Range (₹)
        </span>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <input
            type="number"
            placeholder="Min ₹"
            value={minPrice}
            onChange={(e) => updateParam('min_price', e.target.value || null)}
            className="neu-inset rounded-xl px-3 py-2 font-mono-tech text-xs focus:outline-none"
          />
          <input
            type="number"
            placeholder="Max ₹"
            value={maxPrice}
            onChange={(e) => updateParam('max_price', e.target.value || null)}
            className="neu-inset rounded-xl px-3 py-2 font-mono-tech text-xs focus:outline-none"
          />
        </div>
      </div>

      {/* Technical Filters */}
      <div className="space-y-3">
        <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Platform Specs
        </span>
        <select
          value={socket}
          onChange={(e) => updateParam('socket', e.target.value || null)}
          className="neu-inset w-full rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
        >
          <option value="">All CPU Sockets</option>
          <option value="AM5">AMD AM5</option>
          <option value="AM4">AMD AM4</option>
          <option value="LGA1700">Intel LGA1700</option>
          <option value="LGA1851">Intel LGA1851</option>
        </select>

        <select
          value={memoryType}
          onChange={(e) => updateParam('memory_type', e.target.value || null)}
          className="neu-inset w-full rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
        >
          <option value="">All Memory Types</option>
          <option value="DDR5">DDR5</option>
          <option value="DDR4">DDR4</option>
        </select>
      </div>

      <button
        type="button"
        onClick={clearAll}
        className="neu-control w-full rounded-xl py-2 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        Clear All Filters
      </button>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1840px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Header Bar */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="font-mono-tech text-xs uppercase tracking-widest text-[var(--blue)]">
            Hardware Marketplace
          </div>
          <h1 className="mt-1 font-display text-3xl font-bold">
            {activeCategoryObj ? activeCategoryObj.name : 'All Hardware Components'}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {data?.pagination.total_results ?? 0} verified products available
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {user.compare_count > 0 && (
            <Link
              to="/compare"
              className="neu-pill-active inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <GitCompareArrows className="h-4 w-4" />
              Compare ({user.compare_count}/4)
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="neu-control inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium lg:hidden"
          >
            <Filter className="h-4 w-4 text-[var(--orange)]" />
            Filters
          </button>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[var(--text-secondary)]" />
            <select
              value={sort}
              onChange={(e) => updateParam('sort', e.target.value)}
              className="neu-control rounded-xl px-3 py-2 text-sm font-medium text-[var(--text-primary)] focus:outline-none"
            >
              <option value="featured">Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
              <option value="newest">Newest Arrivals</option>
              <option value="name">Name (A–Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Grid: Sidebar + 4/5 Col Product Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        <aside className="hidden lg:col-span-3 xl:col-span-2 lg:block">
          <div className="neu-surface sticky top-24 rounded-2xl p-5">{FilterPanel}</div>
        </aside>

        <div className="lg:col-span-9 xl:col-span-10">
          {loading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
              {Array.from({ length: 10 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-80 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
                />
              ))}
            </div>
          ) : data?.products.length ? (
            <>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                {data.products.map((prod) => (
                  <ProductCard key={prod.id} product={prod} />
                ))}
              </div>

              {/* Pagination */}
              {data.pagination.num_pages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={!data.pagination.has_previous}
                    onClick={() => updateParam('page', String(page - 1))}
                    className="neu-control rounded-xl px-4 py-2 text-sm font-medium disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="px-3 font-mono-tech text-sm text-[var(--text-secondary)]">
                    Page {data.pagination.page} of {data.pagination.num_pages}
                  </span>
                  <button
                    type="button"
                    disabled={!data.pagination.has_next}
                    onClick={() => updateParam('page', String(page + 1))}
                    className="neu-control rounded-xl px-4 py-2 text-sm font-medium disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="neu-surface rounded-3xl p-12 text-center">
              <p className="font-display text-xl font-bold">No hardware matched your filters</p>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                Try clearing your socket, brand, or price filters to view more components.
              </p>
              <button
                type="button"
                onClick={clearAll}
                className="btn-accent-orange mt-5 rounded-xl px-5 py-2.5 text-sm font-semibold"
              >
                Reset Catalogue Filters
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filters Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative z-10 h-full w-80 max-w-[85vw] overflow-y-auto bg-[var(--surface)] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--border)] pb-3">
              <span className="font-display text-lg font-bold">Filter Hardware</span>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="neu-control rounded-lg p-1.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {FilterPanel}
          </div>
        </div>
      )}
    </div>
  );
}
