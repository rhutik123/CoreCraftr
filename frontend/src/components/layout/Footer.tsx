import { Link } from 'react-router-dom';
import { Cpu, ShieldCheck, Truck, Zap } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-20 border-t border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto max-w-[1840px] px-4 py-12 sm:px-6 lg:px-8">
        {/* Trust strip */}
        <div className="mb-10 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="neu-elevated flex items-center gap-3.5 rounded-2xl p-4">
            <div className="neu-inset flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--orange)]">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold">Deterministic Compatibility</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Rule-verified socket, clearance & PSU wattage checks
              </p>
            </div>
          </div>
          <div className="neu-elevated flex items-center gap-3.5 rounded-2xl p-4">
            <div className="neu-inset flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--blue)]">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold">Free Shipping Above ₹5,000</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Atomic stock reservation & tracked dispatch
              </p>
            </div>
          </div>
          <div className="neu-elevated flex items-center gap-3.5 rounded-2xl p-4">
            <div className="neu-inset flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-emerald-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold">Verified Hardware Specs</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Transparent unknown states — never guessed compatibility
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          <div className="col-span-2 md:col-span-1">
            <Link to="/" className="flex items-center gap-2">
              <img src="/static/images/corecraftr-mark.svg" alt="CoreCraftr" className="h-7 w-7" />
              <span className="font-display text-lg font-bold">
                Core<span className="text-[var(--orange)]">Craftr</span>
              </span>
            </Link>
            <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              Precision computer hardware marketplace and intelligent PC building workstation.
              Engineered for builders, creators, and hardware enthusiasts.
            </p>
          </div>

          <div>
            <h4 className="font-mono-tech text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Hardware
            </h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link to="/store?category=cpus" className="hover:text-[var(--orange)]">Processors (CPUs)</Link></li>
              <li><Link to="/store?category=gpus" className="hover:text-[var(--orange)]">Graphics Cards</Link></li>
              <li><Link to="/store?category=motherboards" className="hover:text-[var(--orange)]">Motherboards</Link></li>
              <li><Link to="/store?category=ram" className="hover:text-[var(--orange)]">Memory (RAM)</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-mono-tech text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              PC Builder
            </h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link to="/builder?mode=beginner" className="hover:text-[var(--orange)]">Beginner Guided Mode</Link></li>
              <li><Link to="/builder?mode=expert" className="hover:text-[var(--orange)]">Expert Slot Workstation</Link></li>
              <li><Link to="/compare" className="hover:text-[var(--orange)]">Compare Components</Link></li>
              <li><Link to="/builder/saved" className="hover:text-[var(--orange)]">Saved Builds</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-mono-tech text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Account & Portal
            </h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link to="/cart" className="hover:text-[var(--orange)]">Shopping Cart</Link></li>
              <li><Link to="/account/orders" className="hover:text-[var(--orange)]">Order History</Link></li>
              <li><Link to="/account/wishlist" className="hover:text-[var(--orange)]">Wishlist</Link></li>
              <li>
                <Link to="/management" className="inline-flex items-center gap-1 hover:text-[var(--blue)]">
                  <Zap className="h-3.5 w-3.5" /> Staff Portal
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-[var(--border)] pt-6 text-xs text-[var(--text-secondary)] sm:flex-row">
          <p>© {new Date().getFullYear()} CoreCraftr Hardware Systems. All prices in INR (₹).</p>
          <p className="font-mono-tech">Deterministic Compatibility Engine v2 · Django + React</p>
        </div>
      </div>
    </footer>
  );
}
