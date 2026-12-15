import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Gauge,
  Layers,
  ShieldCheck,
  Sparkles,
  Wrench,
  Zap,
} from 'lucide-react';
import { HeroCarousel } from '../components/home/HeroCarousel';
import { ProductCard } from '../components/ui/ProductCard';
import { SpotlightCard } from '../components/reactbits/SpotlightCard';
import { apiRequest } from '../lib/api';
import { formatINR } from '../lib/format';
import type { Category, Product } from '../types';

interface HomeData {
  categories: Category[];
  featured_products: Product[];
  trending_products: Product[];
  special_offers: Product[];
  budget_tiers: Array<{
    title: string;
    budget: string;
    budget_raw: number;
    use: string;
    summary: string;
    badge: string;
  }>;
  popular_builds: Array<{
    uuid: string;
    name: string;
    primary_use: string;
    total_price: number;
    component_count: number;
    components: Array<{
      slot: string;
      product_id: number;
      name: string;
      image_url: string;
      price: number;
    }>;
  }>;
}

const CORE_SLOTS = ['cpu', 'gpu', 'motherboard', 'ram', 'storage', 'psu', 'case', 'cooler'];

export function HomePage() {
  const [data, setData] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(true);
  const featuredRowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiRequest<HomeData>('/api/store/home/')
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const scrollRow = (dir: 'left' | 'right') => {
    if (!featuredRowRef.current) return;
    featuredRowRef.current.scrollBy({
      left: dir === 'left' ? -360 : 360,
      behavior: 'smooth',
    });
  };

  const showcaseCategories = (data?.categories || []).filter((c) =>
    CORE_SLOTS.includes(c.component_slot)
  );

  // Map representative product image per category from featured/trending/offers
  const allSampleProducts = [
    ...(data?.featured_products || []),
    ...(data?.trending_products || []),
    ...(data?.special_offers || []),
  ];
  const categoryThumb = (slot: string) => {
    const match = allSampleProducts.find((p) => p.category?.component_slot === slot);
    return match?.image_url || `/static/images/categories/${slot}.svg`;
  };

  return (
    <div className="mx-auto max-w-[1840px] space-y-16 px-4 py-6 sm:px-6 lg:px-8">
      {/* B. Hero Carousel */}
      <HeroCarousel />

      {/* C. Category Showcase */}
      <section>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono-tech text-xs font-semibold uppercase tracking-widest text-[var(--orange)]">
              Hardware Architecture
            </span>
            <h2 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
              Explore by Component Category
            </h2>
          </div>
          <Link
            to="/store"
            className="neu-control inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium"
          >
            All Categories <ArrowRight className="h-4 w-4 text-[var(--blue)]" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-4">
          {(loading ? Array.from({ length: 8 }) : showcaseCategories).map((cat: any, idx) =>
            loading ? (
              <div
                key={idx}
                className="h-44 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
              />
            ) : (
              <Link
                key={cat.id}
                to={`/store?category=${cat.slug}`}
                className="group relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 transition-all duration-200 hover:-translate-y-1 hover:border-[var(--orange)]/60"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-[var(--text-primary)] group-hover:text-[var(--orange)] transition-colors">
                      {cat.name}
                    </h3>
                    <p className="mt-0.5 font-mono-tech text-xs text-[var(--text-secondary)]">
                      {cat.product_count ?? 0} SKUs
                    </p>
                  </div>
                  <span className="neu-inset flex h-8 w-8 items-center justify-center rounded-lg text-[var(--blue)]">
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
                <div className="mt-4 flex h-28 items-center justify-center overflow-hidden rounded-xl border border-[var(--border)] bg-white p-2.5">
                  <img
                    src={categoryThumb(cat.component_slot)}
                    alt={cat.name}
                    className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-110"
                  />
                </div>
              </Link>
            )
          )}
        </div>
      </section>

      {/* D. Featured Products Horizontal Carousel */}
      <section>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono-tech text-xs font-semibold uppercase tracking-widest text-[var(--blue)]">
              Curated Storefront
            </span>
            <h2 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
              Featured Hardware
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollRow('left')}
              aria-label="Scroll featured left"
              className="neu-control flex h-9 w-9 items-center justify-center rounded-xl"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollRow('right')}
              aria-label="Scroll featured right"
              className="neu-control flex h-9 w-9 items-center justify-center rounded-xl"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <Link
              to="/store?sort=featured"
              className="neu-control ml-1 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium"
            >
              View All <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div
          ref={featuredRowRef}
          className="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-3"
        >
          {(data?.featured_products || []).map((prod) => (
            <div key={prod.id} className="w-[280px] shrink-0 snap-start sm:w-[300px]">
              <ProductCard product={prod} />
            </div>
          ))}
        </div>
      </section>

      {/* F. PC Builder Promotion */}
      <section className="neu-surface relative overflow-hidden rounded-3xl p-6 sm:p-10 lg:p-12">
        <div className="tech-grid-bg pointer-events-none absolute inset-0 opacity-35" />
        <div className="relative z-10 grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--orange)]/40 bg-[var(--orange)]/10 px-3 py-1 font-mono-tech text-xs font-semibold text-[var(--orange)]">
              <Sparkles className="h-3.5 w-3.5" />
              INTELLIGENT PC BUILDER WORKSTATION
            </div>
            <h2 className="mt-4 font-display text-3xl font-bold leading-tight sm:text-4xl">
              Two modes. One unified, rule-verified PC build.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              Start in <strong className="text-[var(--text-primary)]">Beginner Mode</strong> with your
              budget and workload for an explained, catalogue-backed rig — then switch to{' '}
              <strong className="text-[var(--text-primary)]">Expert Mode</strong> anytime without
              losing a single selected component.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3">
              {[
                { icon: Layers, title: 'Component Selection', desc: '13 structured hardware slots' },
                { icon: ShieldCheck, title: 'Compatibility Engine', desc: 'Socket, DDR, clearance checks' },
                { icon: Zap, title: 'Wattage Estimation', desc: 'Peak draw + PSU headroom' },
                { icon: Gauge, title: 'Smart Alternatives', desc: 'Cheaper, similar & pro swaps' },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div key={feat.title} className="neu-elevated rounded-2xl p-3.5">
                    <Icon className="h-5 w-5 text-[var(--blue)]" />
                    <div className="mt-2 text-sm font-semibold">{feat.title}</div>
                    <div className="text-xs text-[var(--text-secondary)]">{feat.desc}</div>
                  </div>
                );
              })}
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to="/builder?mode=beginner"
                className="btn-accent-orange inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold"
              >
                Start Guided Build <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/builder?mode=expert"
                className="neu-control inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold"
              >
                <Wrench className="h-4 w-4 text-[var(--blue)]" />
                Open Expert Workstation
              </Link>
            </div>
          </div>

          {/* Interactive-style Telemetry Preview Panel */}
          <div className="lg:col-span-6">
            <div className="neu-inset rounded-2xl p-5 sm:p-6">
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
                <div className="flex items-center gap-2.5">
                  <Cpu className="h-5 w-5 text-[var(--orange)]" />
                  <span className="font-mono-tech text-xs font-semibold uppercase tracking-wider">
                    Live Build Telemetry Preview
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono-tech text-[11px] font-medium text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Verified Compatible
                </span>
              </div>

              <div className="mt-4 space-y-2.5">
                {[
                  { slot: 'CPU', spec: 'AM5 / LGA1700 Socket Match', status: 'OK' },
                  { slot: 'MEMORY', spec: 'Dual-Channel DDR5 Verified', status: 'OK' },
                  { slot: 'GPU CLEARANCE', spec: 'Length ≤ Case Max Clearance', status: 'OK' },
                  { slot: 'POWER SUPPLY', spec: 'Estimated Load + 30% Headroom', status: '420W / 650W' },
                ].map((row) => (
                  <div
                    key={row.slot}
                    className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
                  >
                    <div>
                      <div className="font-mono-tech text-[10px] uppercase text-[var(--text-secondary)]">
                        {row.slot}
                      </div>
                      <div className="text-sm font-medium">{row.spec}</div>
                    </div>
                    <span className="font-mono-tech text-xs font-semibold text-emerald-400">
                      {row.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* E. PC Build Showcase (Curated Budget Tiers + Saved Builds from DB) */}
      <section>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono-tech text-xs font-semibold uppercase tracking-widest text-[var(--orange)]">
              Ready-to-Customize Rigs
            </span>
            <h2 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
              Curated PC Build Showcase
            </h2>
          </div>
          <Link
            to="/builder"
            className="neu-control inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium"
          >
            Customize in Builder <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {(data?.budget_tiers || []).map((tier, idx) => (
            <motion.div
              key={tier.title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.08 }}
            >
              <SpotlightCard className="neu-surface flex h-full flex-col rounded-2xl p-6">
                <div className="flex items-center justify-between">
                  <span className="rounded-lg border border-[var(--blue)]/30 bg-[var(--blue)]/10 px-2.5 py-1 font-mono-tech text-[11px] font-semibold text-[var(--blue)]">
                    {tier.badge}
                  </span>
                  <span className="font-mono-tech text-xs uppercase text-[var(--text-secondary)]">
                    {tier.use.replace('_', ' ')}
                  </span>
                </div>
                <h3 className="mt-4 font-display text-xl font-bold">{tier.title}</h3>
                <div className="mt-2 font-mono-tech text-2xl font-bold text-[var(--orange)]">
                  Target ₹{tier.budget}
                </div>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {tier.summary}
                </p>
                <Link
                  to={`/builder?mode=beginner&budget=${tier.budget_raw}&use=${tier.use}`}
                  className="btn-accent-blue mt-6 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
                >
                  Configure This Tier <ArrowRight className="h-4 w-4" />
                </Link>
              </SpotlightCard>
            </motion.div>
          ))}
        </div>

        {/* Real Saved Builds from Database if present */}
        {data?.popular_builds && data.popular_builds.length > 0 && (
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {data.popular_builds.map((build) => (
              <div key={build.uuid} className="neu-elevated rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono-tech text-xs uppercase text-[var(--blue)]">
                    Saved Community Build
                  </span>
                  <span className="font-mono-tech text-sm font-bold text-[var(--orange)]">
                    {formatINR(build.total_price)}
                  </span>
                </div>
                <h4 className="mt-1.5 font-display text-lg font-bold">{build.name}</h4>
                <p className="text-xs text-[var(--text-secondary)]">
                  {build.component_count} components · {build.primary_use}
                </p>
                <div className="mt-3 space-y-1.5">
                  {build.components.slice(0, 3).map((c) => (
                    <div key={c.slot} className="flex items-center justify-between text-xs">
                      <span className="truncate text-[var(--text-secondary)]">
                        <strong className="uppercase text-[var(--text-primary)]">{c.slot}:</strong>{' '}
                        {c.name}
                      </span>
                      <span className="font-mono-tech shrink-0 ml-2">{formatINR(c.price)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Trending Hardware Grid */}
      {data?.trending_products && data.trending_products.length > 0 && (
        <section>
          <div className="mb-6 flex items-end justify-between">
            <div>
              <span className="font-mono-tech text-xs font-semibold uppercase tracking-widest text-[var(--blue)]">
                High Demand
              </span>
              <h2 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
                Trending Components
              </h2>
            </div>
            <Link to="/store" className="text-sm font-medium text-[var(--blue)] hover:underline">
              Explore all →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {data.trending_products.slice(0, 4).map((prod) => (
              <ProductCard key={prod.id} product={prod} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
