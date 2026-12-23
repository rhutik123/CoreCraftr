import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bot,
  ChevronDown,
  Cpu,
  GitCompareArrows,
  Heart,
  Layers,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Package,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sun,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { apiRequest } from '../../lib/api';
import type { Category, ThemeMode } from '../../types';

export function Navbar() {
  const { user, logout } = useApp();
  const { mode, setMode } = useTheme();
  const navigate = useNavigate();

  const [categories, setCategories] = useState<Category[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [compOpen, setCompOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const compRef = useRef<HTMLDivElement>(null);
  const accRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiRequest<{ categories: Category[] }>('/api/store/categories/')
      .then((res) => setCategories(res.categories || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (compRef.current && !compRef.current.contains(e.target as Node)) setCompOpen(false);
      if (accRef.current && !accRef.current.contains(e.target as Node)) setAccountOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/store?q=${encodeURIComponent(q)}` : '/store');
    setMobileOpen(false);
  };

  const themeOptions: { key: ThemeMode; icon: typeof Moon; label: string }[] = [
    { key: 'dark', icon: Moon, label: 'Dark' },
    { key: 'light', icon: Sun, label: 'Light' },
    { key: 'system', icon: Monitor, label: 'System' },
  ];

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `px-3 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-1.5 ${
      isActive
        ? 'neu-pill-active'
        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--elevated)]'
    }`;

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--border)] bg-[var(--surface)]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1840px] items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3 lg:px-8">
        {/* Logo */}
        <Link to="/" className="flex min-w-0 shrink items-center gap-2 group">
          <div className="neu-control flex h-9 w-9 shrink-0 items-center justify-center rounded-xl p-1.5 sm:h-10 sm:w-10">
            <img
              src="/images/corecraftr-mark.svg"
              alt="CoreCraftr"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0 leading-none">
            <span className="font-display text-base font-bold tracking-tight text-[var(--text-primary)] sm:text-lg">
              Core<span className="text-[var(--orange)]">Craftr</span>
            </span>
            <span className="hidden font-mono-tech text-[10px] uppercase tracking-widest text-[var(--text-secondary)] sm:block">
              Precision Hardware
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 lg:flex">
          <NavLink to="/" end className={navLinkClass}>
            Home
          </NavLink>
          <NavLink to="/store" className={navLinkClass}>
            Catalogue
          </NavLink>

          {/* Components Dropdown */}
          <div className="relative" ref={compRef}>
            <button
              type="button"
              onClick={() => setCompOpen((v) => !v)}
              className={`px-3 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-1.5 ${
                compOpen
                  ? 'neu-pill-active'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--elevated)]'
              }`}
            >
              <Layers className="h-4 w-4" />
              Components
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${compOpen ? 'rotate-180' : ''}`} />
            </button>

            <AnimatePresence>
              {compOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.16 }}
                  className="neu-surface absolute left-0 top-full mt-2 w-[480px] rounded-2xl p-4"
                >
                  <div className="mb-2 flex items-center justify-between px-1">
                    <span className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                      Hardware Categories
                    </span>
                    <Link
                      to="/store"
                      onClick={() => setCompOpen(false)}
                      className="text-xs font-medium text-[var(--blue)] hover:underline"
                    >
                      View all →
                    </Link>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {categories.slice(0, 12).map((cat) => (
                      <Link
                        key={cat.id}
                        to={`/store?category=${cat.slug}`}
                        onClick={() => setCompOpen(false)}
                        className="flex items-center justify-between rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--elevated)] transition-colors"
                      >
                        <span className="truncate font-medium">{cat.name}</span>
                        {typeof cat.product_count === 'number' && (
                          <span className="font-mono-tech text-xs text-[var(--text-secondary)]">
                            {cat.product_count}
                          </span>
                        )}
                      </Link>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <NavLink to="/builder" className={navLinkClass}>
            <Cpu className="h-4 w-4 text-[var(--orange)]" />
            PC Builder
          </NavLink>

          <NavLink to="/assistant" className={navLinkClass}>
            <Bot className="h-4 w-4 text-[var(--blue)]" />
            Assistant
          </NavLink>

          <NavLink to="/compare" className={navLinkClass}>
            <GitCompareArrows className="h-4 w-4" />
            Compare
            {user.compare_count > 0 && (
              <span className="ml-0.5 rounded-full bg-[var(--blue)] px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold text-white">
                {user.compare_count}
              </span>
            )}
          </NavLink>
        </nav>

        {/* Search (Desktop) */}
        <form onSubmit={handleSearch} className="hidden flex-1 max-w-sm md:block">
          <div className="neu-inset flex items-center gap-2 rounded-xl px-3 py-2 focus-within:border-[var(--blue)]">
            <Search className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search CPUs, GPUs, sockets, SKUs..."
              className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:outline-none"
            />
          </div>
        </form>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {/* Theme Switcher */}
          <div
            className="neu-inset hidden items-center rounded-xl p-1 sm:flex"
            role="group"
            aria-label="Theme switcher"
          >
            {themeOptions.map((opt) => {
              const Icon = opt.icon;
              const active = mode === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setMode(opt.key)}
                  title={`${opt.label} theme`}
                  aria-label={`${opt.label} theme`}
                  className={`rounded-lg p-1.5 transition-all ${
                    active
                      ? 'bg-[var(--surface)] text-[var(--orange)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </div>

          {/* Account Menu */}
          <div className="relative" ref={accRef}>
            <button
              type="button"
              onClick={() => setAccountOpen((v) => !v)}
              className="neu-control flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-[var(--text-primary)]"
            >
              <User className="h-4 w-4 text-[var(--blue)]" />
              <span className="hidden xl:inline max-w-[110px] truncate">
                {user.is_authenticated ? user.username : 'Account'}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
            </button>

            <AnimatePresence>
              {accountOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={{ duration: 0.15 }}
                  className="neu-surface absolute right-0 top-full mt-2 w-60 rounded-2xl p-2"
                >
                  {user.is_authenticated ? (
                    <>
                      <div className="border-b border-[var(--border)] px-3 py-2.5 mb-1">
                        <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {user.username}
                        </p>
                        <p className="font-mono-tech text-[11px] uppercase text-[var(--orange)]">
                          {user.role}
                        </p>
                      </div>
                      <Link
                        to="/account/profile"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--elevated)]"
                      >
                        <User className="h-4 w-4 text-[var(--text-secondary)]" />
                        Profile & Address
                      </Link>
                      <Link
                        to="/account/orders"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--elevated)]"
                      >
                        <Package className="h-4 w-4 text-[var(--text-secondary)]" />
                        Orders
                      </Link>
                      <Link
                        to="/account/wishlist"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center justify-between rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--elevated)]"
                      >
                        <span className="flex items-center gap-2.5">
                          <Heart className="h-4 w-4 text-[var(--text-secondary)]" />
                          Wishlist
                        </span>
                        {user.wishlist_count > 0 && (
                          <span className="font-mono-tech text-xs text-[var(--orange)]">
                            {user.wishlist_count}
                          </span>
                        )}
                      </Link>
                      <Link
                        to="/builder/saved"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--elevated)]"
                      >
                        <Wrench className="h-4 w-4 text-[var(--text-secondary)]" />
                        Saved Builds
                      </Link>
                      {user.can_access_portal && (
                        <Link
                          to="/management"
                          onClick={() => setAccountOpen(false)}
                          className="mt-1 flex items-center gap-2.5 rounded-xl border border-[var(--blue)]/30 bg-[var(--blue)]/10 px-3 py-2 text-sm font-medium text-[var(--blue)]"
                        >
                          <ShieldCheck className="h-4 w-4" />
                          Management Portal
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setAccountOpen(false);
                          logout();
                        }}
                        className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-rose-400 hover:bg-rose-500/10"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </button>
                    </>
                  ) : (
                    <div className="space-y-1 p-1">
                      <Link
                        to="/login"
                        onClick={() => setAccountOpen(false)}
                        className="btn-accent-orange flex w-full items-center justify-center rounded-xl px-3 py-2 text-sm font-semibold"
                      >
                        Sign In
                      </Link>
                      <Link
                        to="/register"
                        onClick={() => setAccountOpen(false)}
                        className="neu-control flex w-full items-center justify-center rounded-xl px-3 py-2 text-sm font-medium text-[var(--text-primary)]"
                      >
                        Create Account
                      </Link>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Cart Button */}
          <Link
            to="/cart"
            className="neu-control relative flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[var(--text-primary)]"
            aria-label="Shopping Cart"
          >
            <ShoppingCart className="h-4 w-4 text-[var(--orange)]" />
            <span className="hidden sm:inline">Cart</span>
            <motion.span
              key={user.cart_count}
              initial={{ scale: 0.7 }}
              animate={{ scale: 1 }}
              className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--orange)] px-1.5 font-mono-tech text-[11px] font-bold text-white"
            >
              {user.cart_count}
            </motion.span>
          </Link>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="neu-control flex h-10 w-10 items-center justify-center rounded-xl lg:hidden"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-[var(--border)] bg-[var(--surface)] lg:hidden"
          >
            <div className="space-y-3 p-4">
              <form onSubmit={handleSearch}>
                <div className="neu-inset flex items-center gap-2 rounded-xl px-3 py-2.5">
                  <Search className="h-4 w-4 text-[var(--text-secondary)]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search hardware..."
                    className="w-full bg-transparent text-sm text-[var(--text-primary)] focus:outline-none"
                  />
                </div>
              </form>

              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/"
                  onClick={() => setMobileOpen(false)}
                  className="neu-control rounded-xl px-3 py-2.5 text-sm font-medium"
                >
                  Home
                </Link>
                <Link
                  to="/store"
                  onClick={() => setMobileOpen(false)}
                  className="neu-control rounded-xl px-3 py-2.5 text-sm font-medium"
                >
                  Catalogue
                </Link>
                <Link
                  to="/builder"
                  onClick={() => setMobileOpen(false)}
                  className="neu-control rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--orange)]"
                >
                  PC Builder
                </Link>
                <Link
                  to="/compare"
                  onClick={() => setMobileOpen(false)}
                  className="neu-control rounded-xl px-3 py-2.5 text-sm font-medium"
                >
                  Compare ({user.compare_count})
                </Link>
              </div>

              {/* Mobile Theme Switcher */}
              <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Appearance</span>
                <div className="neu-inset flex items-center rounded-xl p-1">
                  {themeOptions.map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setMode(opt.key)}
                        className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs ${
                          mode === opt.key
                            ? 'bg-[var(--surface)] text-[var(--orange)] font-semibold'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
