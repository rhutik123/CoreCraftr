import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, ChevronLeft, ChevronRight, Cpu, ShieldCheck, Zap } from 'lucide-react';
import { DecryptedText } from '../reactbits/DecryptedText';
import { SplitText } from '../reactbits/SplitText';

interface Slide {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  image: string;
  primaryCta: { label: string; to: string };
  secondaryCta: { label: string; to: string };
  telemetry: { label: string; value: string }[];
}

const SLIDES: Slide[] = [
  {
    id: 'ai-compat-confidence',
    tag: 'AI ADVISOR & COMPATIBILITY ENGINE',
    title: 'Smart AI checks every part. Build with confidence.',
    subtitle:
      'Our AI advisor and deterministic compatibility engine inspect sockets, DDR generations, clearances, and PSU wattage in real time — warning you before mistakes happen and suggesting verified swaps.',
    image: '/images/hero/hero-build.jpg',
    primaryCta: { label: 'Launch AI PC Builder', to: '/builder?mode=beginner' },
    secondaryCta: { label: 'Explore Catalogue', to: '/store' },
    telemetry: [
      { label: 'COMPAT ENGINE', value: 'RULE-VERIFIED' },
      { label: 'CONFLICT WARNINGS', value: 'REAL-TIME ALERTS' },
      { label: 'AI SUGGESTIONS', value: 'CATALOGUE-BACKED' },
    ],
  },
  {
    id: 'warnings-smart-swaps',
    tag: 'PROACTIVE WARNINGS & SMART SWAPS',
    title: 'Instant conflict warnings. One-click smart suggestions.',
    subtitle:
      'Mismatched motherboard socket, single-channel RAM, or tight PSU headroom? CoreCraftr flags every issue across your PC Builder and Cart, explains why, and recommends compatible replacements.',
    image: '/images/hero/hero-cpu.jpg',
    primaryCta: { label: 'Open Expert Workstation', to: '/builder?mode=expert' },
    secondaryCta: { label: 'Check Cart Compatibility', to: '/cart' },
    telemetry: [
      { label: 'SOCKET & BIOS', value: 'AUTO-VERIFIED' },
      { label: 'WATTAGE CHECK', value: 'PEAK + HEADROOM' },
      { label: 'SMART SWAPS', value: 'ONE-CLICK FIX' },
    ],
  },
  {
    id: 'explore-gpus-cpus',
    tag: 'GRAPHICS CARDS & PROCESSORS',
    title: 'Explore powerful GPUs and flagship processors.',
    subtitle:
      'Compare RTX and Radeon graphics cards alongside AM5, AM4, and LGA1700 CPUs — with case clearance, PCIe power connectors, and thermal limits checked automatically.',
    image: '/images/hero/hero-gpu.jpg',
    primaryCta: { label: 'Shop Graphics Cards', to: '/store?category=gpus' },
    secondaryCta: { label: 'Browse Processors', to: '/store?category=cpus' },
    telemetry: [
      { label: 'GPU CLEARANCE', value: 'MM-CHECKED' },
      { label: 'PLATFORMS', value: 'AM5 / AM4 / LGA1700' },
      { label: 'STOCK', value: 'LIVE INVENTORY' },
    ],
  },
  {
    id: 'build-budget',
    tag: 'GUIDED BUDGET RECOMMENDATIONS',
    title: 'Build within your budget. Zero guesswork.',
    subtitle:
      'Set your budget and workload in Beginner Mode — from ₹35,000 study rigs to ₹1,25,000 creator workstations — and get an AI-explained, compatibility-verified parts list in seconds.',
    image: '/images/hero/hero-budget.jpg',
    primaryCta: { label: 'Guided Beginner Mode', to: '/builder?mode=beginner' },
    secondaryCta: { label: 'Compare Components', to: '/compare' },
    telemetry: [
      { label: 'STARTER RIGS', value: 'FROM ₹35,000' },
      { label: 'MODE SYNC', value: 'BEGINNER ↔ EXPERT' },
      { label: 'SHIPPING', value: 'FREE OVER ₹5,000' },
    ],
  },
];

export function HeroCarousel() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const next = useCallback(() => {
    setIndex((i) => (i + 1) % SLIDES.length);
  }, []);

  const prev = useCallback(() => {
    setIndex((i) => (i - 1 + SLIDES.length) % SLIDES.length);
  }, []);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(next, 6500);
    return () => window.clearInterval(timer);
  }, [paused, next]);

  const slide = SLIDES[index];

  return (
    <section
      className="relative overflow-hidden rounded-3xl border border-[var(--border)] bg-[#0D1117] text-[#F1F5F9] shadow-2xl"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') next();
        if (e.key === 'ArrowLeft') prev();
      }}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchStartX.current;
        if (dx < -45) next();
        if (dx > 45) prev();
        touchStartX.current = null;
      }}
      tabIndex={0}
      aria-label="Featured hardware showcase"
    >
      <div className="relative min-h-[470px] sm:min-h-[520px] lg:min-h-[560px]">
        {/* Background Hardware Photography */}
        <AnimatePresence mode="wait">
          <motion.div
            key={slide.id}
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0"
          >
            <img
              src={slide.image}
              alt={slide.title}
              className="h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0D1117] via-[#0D1117]/80 to-[#0D1117]/25" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D1117] via-transparent to-[#0D1117]/30" />
          </motion.div>
        </AnimatePresence>

        {/* Content Overlay */}
        <div className="relative z-10 flex h-full min-h-[470px] sm:min-h-[520px] lg:min-h-[560px] flex-col justify-between p-6 sm:p-10 lg:p-14">
          <div className="max-w-2xl pt-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#62A6F8]/35 bg-[#151B24]/85 px-3.5 py-1.5 backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-[#F47738] animate-pulse" />
              <DecryptedText
                key={slide.tag}
                text={slide.tag}
                className="font-mono-tech text-[11px] font-semibold tracking-widest text-[#62A6F8]"
              />
            </div>

            <h1 className="mt-5 font-display text-3xl font-bold leading-[1.08] tracking-tight text-[#F1F5F9] sm:text-5xl lg:text-6xl">
              <SplitText key={slide.id} text={slide.title} />
            </h1>

            <motion.p
              key={`${slide.id}-sub`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.18 }}
              className="mt-4 max-w-xl text-sm leading-relaxed text-[#9AA8B8] sm:text-base"
            >
              {slide.subtitle}
            </motion.p>

            {/* CTAs */}
            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <Link
                to={slide.primaryCta.to}
                className="btn-accent-orange inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold"
              >
                {slide.primaryCta.label}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to={slide.secondaryCta.to}
                className="inline-flex items-center gap-2 rounded-xl border border-[#293545] bg-[#151B24]/85 px-5 py-3 text-sm font-semibold text-[#F1F5F9] backdrop-blur-md transition-colors hover:border-[#62A6F8] hover:bg-[#1C2531]"
              >
                {slide.secondaryCta.label}
              </Link>
            </div>
          </div>

          {/* Bottom Bar: Telemetry + Controls */}
          <div className="mt-8 flex flex-col gap-4 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-4 sm:gap-7">
              {slide.telemetry.map((item, idx) => {
                const Icon = idx === 0 ? ShieldCheck : idx === 1 ? Cpu : Zap;
                return (
                  <div key={item.label} className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-[#F47738]" />
                    <div>
                      <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[#9AA8B8]">
                        {item.label}
                      </div>
                      <div className="font-mono-tech text-xs font-semibold text-[#F1F5F9]">
                        {item.value}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Arrows & Pagination Dots */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                {SLIDES.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setIndex(idx)}
                    aria-label={`Go to slide ${idx + 1}`}
                    className={`h-2 rounded-full transition-all ${
                      idx === index ? 'w-7 bg-[#F47738]' : 'w-2 bg-white/30 hover:bg-white/60'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={prev}
                  aria-label="Previous slide"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#151B24]/80 text-[#F1F5F9] backdrop-blur-md transition-colors hover:border-[#62A6F8]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={next}
                  aria-label="Next slide"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#151B24]/80 text-[#F1F5F9] backdrop-blur-md transition-colors hover:border-[#62A6F8]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
