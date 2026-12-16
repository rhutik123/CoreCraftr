import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Cpu,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShoppingCart,
  Sparkles,
  Trash2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { compatStatusMeta, formatINR } from '../lib/format';
import type { Brand, BuilderSlot, BuilderWorkspace, Product } from '../types';

interface SlotCandidate {
  product: Product;
  compat_status: string;
  compat_summary: string;
  is_compatible: boolean;
  is_selected: boolean;
}

export function PCBuilderPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, pushToast, refreshUser } = useApp();

  const [workspace, setWorkspace] = useState<BuilderWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Beginner form state
  const [budget, setBudget] = useState('65000');
  const [primaryUse, setPrimaryUse] = useState('gaming');
  const [priority, setPriority] = useState('balanced');
  const [upgradeability, setUpgradeability] = useState('moderate');
  const [includeMonitor, setIncludeMonitor] = useState(false);
  const [includePeripherals, setIncludePeripherals] = useState(false);
  const [preserveExisting, setPreserveExisting] = useState(false);

  // Save build state
  const [saveName, setSaveName] = useState('');
  const [showSaveBox, setShowSaveBox] = useState(false);

  // Slot Picker Modal state
  const [pickerSlot, setPickerSlot] = useState<BuilderSlot | null>(null);
  const [candidates, setCandidates] = useState<SlotCandidate[]>([]);
  const [candidateBrands, setCandidateBrands] = useState<Brand[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerBrand, setPickerBrand] = useState('');
  const [pickerCompatOnly, setPickerCompatOnly] = useState(false);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const modeParam = searchParams.get('mode');
      const url = modeParam ? `/api/builder/workspace/?mode=${modeParam}` : '/api/builder/workspace/';
      const data = await apiRequest<BuilderWorkspace>(url);
      setWorkspace(data);
      const qBudget = searchParams.get('budget');
      const qUse = searchParams.get('use');
      setBudget(String(qBudget ? Number(qBudget) || 65000 : data.build.budget || 65000));
      setPrimaryUse(qUse || data.build.primary_use || 'gaming');
      setPriority(data.build.priority_preference || 'balanced');
      setUpgradeability(data.build.upgradeability_preference || 'moderate');
      setIncludeMonitor(Boolean(data.build.include_monitor));
      setIncludePeripherals(Boolean(data.build.include_peripherals));
      setSaveName(data.build.name || 'My Custom Rig');
    } catch {
      pushToast('error', 'Failed to load PC Builder workspace.');
    } finally {
      setLoading(false);
    }
  }, [searchParams, pushToast]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const switchMode = async (target: 'beginner' | 'expert') => {
    setBusy(true);
    try {
      const data = await apiRequest<BuilderWorkspace>('/api/builder/switch-mode/', {
        method: 'POST',
        body: JSON.stringify({ mode: target }),
      });
      setWorkspace(data);
      pushToast(
        'info',
        `Switched to ${target === 'beginner' ? 'Beginner' : 'Expert'} Mode. All selected components preserved.`
      );
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRecommend = async () => {
    const trimmedBudget = budget.trim();
    const parsedBudget = Number(trimmedBudget);
    if (!trimmedBudget || !Number.isFinite(parsedBudget) || parsedBudget <= 0) {
      pushToast('error', 'Please enter a valid target budget before generating a build.');
      return;
    }

    setBusy(true);
    try {
      const data = await apiRequest<BuilderWorkspace>('/api/builder/recommend/', {
        method: 'POST',
        body: JSON.stringify({
          budget: parsedBudget,
          primary_use: primaryUse,
          priority_preference: priority,
          upgradeability_preference: upgradeability,
          include_monitor: includeMonitor,
          include_peripherals: includePeripherals,
          preserve_existing: preserveExisting,
        }),
      });
      setWorkspace(data);
      pushToast('success', data.recommendation_notice || 'Generated compatibility-verified build!');
    } catch (err: any) {
      pushToast('error', err.message || 'Could not generate recommendation.');
    } finally {
      setBusy(false);
    }
  };

  const fetchSlotCandidates = useCallback(
    async (slotKey: string, q: string, brand: string, compatOnly: boolean) => {
      setPickerLoading(true);
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set('q', q.trim());
        if (brand) params.set('brand', brand);
        if (compatOnly) params.set('compatible_only', 'true');
        const res = await apiRequest<{ candidates: SlotCandidate[]; brands: Brand[] }>(
          `/api/builder/slot-products/${slotKey}/?${params.toString()}`
        );
        setCandidates(res.candidates || []);
        setCandidateBrands(res.brands || []);
      } catch {
        setCandidates([]);
      } finally {
        setPickerLoading(false);
      }
    },
    []
  );

  const openSlotPicker = (slot: BuilderSlot) => {
    setPickerSlot(slot);
    setPickerSearch('');
    setPickerBrand('');
    setPickerCompatOnly(false);
    fetchSlotCandidates(slot.slot, '', '', false);
  };

  const handleSelectComponent = async (slotKey: string, productId: number) => {
    setBusy(true);
    try {
      const data = await apiRequest<BuilderWorkspace>('/api/builder/set-component/', {
        method: 'POST',
        body: JSON.stringify({ slot: slotKey, product_id: productId, quantity: 1 }),
      });
      setWorkspace(data);
      setPickerSlot(null);
      pushToast('success', 'Component updated in build.');
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveComponent = async (slotKey: string) => {
    setBusy(true);
    try {
      const data = await apiRequest<BuilderWorkspace>('/api/builder/remove-component/', {
        method: 'POST',
        body: JSON.stringify({ slot: slotKey }),
      });
      setWorkspace(data);
      pushToast('info', 'Component removed.');
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleClearBuild = async () => {
    setBusy(true);
    try {
      const data = await apiRequest<BuilderWorkspace>('/api/builder/clear/', { method: 'POST' });
      setWorkspace(data);
      pushToast('info', 'Workspace cleared.');
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBuild = async () => {
    if (!user.is_authenticated) {
      pushToast('info', 'Please sign in to save your PC build.');
      navigate('/login');
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/builder/save/', {
        method: 'POST',
        body: JSON.stringify({ name: saveName }),
      });
      setShowSaveBox(false);
      pushToast('success', res.message);
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleAddBuildToCart = async () => {
    setBusy(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/builder/add-to-cart/', {
        method: 'POST',
      });
      await refreshUser();
      pushToast('success', res.message);
      navigate('/cart');
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading || !workspace) {
    return (
      <div className="mx-auto max-w-[1840px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-96 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]" />
      </div>
    );
  }

  const { build, slots, compatibility } = workspace;
  const requiredSlots = slots.filter((s) => s.required);
  const filledRequired = requiredSlots.filter((s) => s.component !== null).length;
  const progressPct = Math.round((filledRequired / Math.max(1, requiredSlots.length)) * 100);
  const compatMeta = compatStatusMeta(compatibility.overall_status);

  return (
    <div className="mx-auto max-w-[1840px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Workstation Header */}
      <div className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2 font-mono-tech text-xs uppercase tracking-widest text-[var(--orange)]">
            <Cpu className="h-4 w-4" />
            PC Builder Workstation
          </div>
          <h1 className="mt-1 font-display text-3xl font-bold sm:text-4xl">
            {build.name || 'Custom PC Configuration'}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Beginner & Expert modes share the same active build — switch anytime without losing parts.
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="neu-inset flex rounded-2xl p-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => switchMode('beginner')}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
                build.mode === 'beginner'
                  ? 'bg-[var(--surface)] text-[var(--orange)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Sparkles className="h-4 w-4" />
              Beginner Mode
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => switchMode('expert')}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
                build.mode === 'expert'
                  ? 'bg-[var(--surface)] text-[var(--blue)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Wrench className="h-4 w-4" />
              Expert Mode
            </button>
          </div>

          <Link
            to="/builder/saved"
            className="neu-control inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium"
          >
            <Bookmark className="h-4 w-4 text-[var(--blue)]" />
            Saved Builds
          </Link>
        </div>
      </div>

      {/* Main Split Workstation */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left 8 Cols: Beginner Configurator (if beginner) + Component Slots */}
        <div className="space-y-6 lg:col-span-8">
          {/* Beginner Mode Questionnaire */}
          {build.mode === 'beginner' && (
            <section className="neu-surface rounded-3xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold">Guided Build Assistant</h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Tell us your target budget and workload — our engine picks compatible, in-stock hardware.
                  </p>
                </div>
                {build.ai_source && (
                  <span className="rounded-lg border border-[var(--blue)]/30 bg-[var(--blue)]/10 px-2.5 py-1 font-mono-tech text-[11px] text-[var(--blue)]">
                    {build.ai_source}
                  </span>
                )}
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="font-mono-tech text-[11px] uppercase text-[var(--text-secondary)]">
                    Target Budget (₹)
                  </label>
                  <input
                    type="number"
                    min={15000}
                    step={1000}
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    placeholder="e.g. 65000"
                    className="neu-inset mt-1.5 w-full rounded-xl px-3.5 py-2.5 font-mono-tech text-sm font-semibold focus:outline-none"
                  />
                </div>

                <div>
                  <label className="font-mono-tech text-[11px] uppercase text-[var(--text-secondary)]">
                    Primary Workload
                  </label>
                  <select
                    value={primaryUse}
                    onChange={(e) => setPrimaryUse(e.target.value)}
                    className="neu-inset mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
                  >
                    <option value="gaming">Gaming</option>
                    <option value="office">Office & Study</option>
                    <option value="video_editing">Video Editing & Creator</option>
                    <option value="3d_rendering">3D Rendering / CAD</option>
                    <option value="programming">Software Engineering</option>
                  </select>
                </div>

                <div>
                  <label className="font-mono-tech text-[11px] uppercase text-[var(--text-secondary)]">
                    Priority Balance
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="neu-inset mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
                  >
                    <option value="balanced">Balanced</option>
                    <option value="performance">Max Performance</option>
                    <option value="value">Best Value</option>
                    <option value="quiet">Quiet & Cool</option>
                  </select>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-5 text-sm">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeMonitor}
                    onChange={(e) => setIncludeMonitor(e.target.checked)}
                    className="accent-[var(--orange)]"
                  />
                  Include Monitor
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includePeripherals}
                    onChange={(e) => setIncludePeripherals(e.target.checked)}
                    className="accent-[var(--orange)]"
                  />
                  Include Keyboard & Mouse
                </label>
                {build.component_count > 0 && (
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={preserveExisting}
                      onChange={(e) => setPreserveExisting(e.target.checked)}
                      className="accent-[var(--blue)]"
                    />
                    Keep my already-selected parts
                  </label>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRecommend}
                  className="btn-accent-orange inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4" />
                  {busy ? 'Building Rig...' : 'Generate Verified Build'}
                </button>
              </div>
            </section>
          )}

          {/* Component Slots Matrix */}
          <section className="space-y-3">
            {slots.map((slot) => {
              const comp = slot.component;
              const altEntries = Object.entries(slot.alternatives || {});
              return (
                <div
                  key={slot.slot}
                  className={`neu-surface rounded-2xl p-4 sm:p-5 transition-all ${
                    slot.has_conflict ? 'border-rose-500/60' : ''
                  }`}
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-4 min-w-0">
                      <div
                        className={`flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--border)] p-1.5 ${
                          comp ? 'bg-white' : 'neu-inset'
                        }`}
                      >
                        {comp ? (
                          <img
                            src={comp.product.image_url}
                            alt={comp.product.name}
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <Cpu className="h-6 w-6 text-[var(--text-secondary)]" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-tech text-xs font-semibold uppercase tracking-wider text-[var(--blue)]">
                            {slot.label}
                          </span>
                          {slot.required && (
                            <span className="rounded-md bg-[var(--elevated)] px-1.5 py-0.5 font-mono-tech text-[10px] text-[var(--text-secondary)]">
                              Required
                            </span>
                          )}
                          {slot.has_conflict && (
                            <span className="status-incompatible inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono-tech text-[10px] font-semibold">
                              <ShieldAlert className="h-3 w-3" /> Conflict
                            </span>
                          )}
                        </div>

                        {comp ? (
                          <>
                            <Link
                              to={`/product/${comp.product.id}`}
                              className="mt-0.5 block truncate font-display text-base font-bold hover:text-[var(--orange)]"
                            >
                              {comp.product.name}
                            </Link>
                            <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
                              <span className="font-mono-tech font-semibold text-[var(--text-primary)]">
                                {formatINR(comp.line_total)}
                              </span>
                              {comp.product.key_highlights?.slice(0, 2).map((h, i) => (
                                <span key={i} className="font-mono-tech text-[11px]">
                                  · {h}
                                </span>
                              ))}
                            </div>
                            {comp.selection_reason && build.mode === 'beginner' && (
                              <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                                {comp.selection_reason}
                              </p>
                            )}
                          </>
                        ) : (
                          <p className="mt-1 text-sm text-[var(--text-secondary)]">
                            No {slot.label.toLowerCase()} selected
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Slot Actions */}
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openSlotPicker(slot)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
                          comp ? 'neu-control' : 'btn-accent-blue'
                        }`}
                      >
                        {comp ? (
                          <>
                            <RefreshCw className="h-3.5 w-3.5" /> Change
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" /> Select
                          </>
                        )}
                      </button>

                      {comp && (
                        <button
                          type="button"
                          onClick={() => handleRemoveComponent(slot.slot)}
                          aria-label={`Remove ${slot.label}`}
                          className="neu-control rounded-xl p-2 text-rose-400 hover:border-rose-400/50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Smart Alternatives / Conflict Replacements */}
                  {comp && altEntries.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                      <span className="font-mono-tech text-[10px] uppercase text-[var(--text-secondary)]">
                        Smart Swap:
                      </span>
                      {altEntries.map(([key, alt]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => handleSelectComponent(slot.slot, alt.product.id)}
                          className="neu-elevated inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] hover:border-[var(--orange)]"
                        >
                          <span className="font-semibold text-[var(--blue)]">{alt.label}:</span>
                          <span className="max-w-[150px] truncate">{alt.product.name}</span>
                          <span className="font-mono-tech text-[var(--orange)]">
                            {alt.price_diff >= 0 ? `+${formatINR(alt.price_diff)}` : formatINR(alt.price_diff)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        </div>

        {/* Right 4 Cols: Persistent Build Summary & Telemetry */}
        <aside className="lg:col-span-4">
          <div className="neu-surface sticky top-24 space-y-5 rounded-3xl p-6">
            {/* Progress */}
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono-tech uppercase text-[var(--text-secondary)]">
                  Core Build Progress
                </span>
                <span className="font-mono-tech font-bold">
                  {filledRequired}/{requiredSlots.length} Core Slots
                </span>
              </div>
              <div className="neu-inset mt-2 h-2.5 overflow-hidden rounded-full">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-[var(--blue)] to-[var(--orange)]"
                  initial={{ width: 0 }}
                  animate={{ width: `${progressPct}%` }}
                  transition={{ duration: 0.4 }}
                />
              </div>
            </div>

            {/* Compatibility Status */}
            <div className={`rounded-2xl border p-4 ${compatMeta.colorClass}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-display text-sm font-bold">
                  {compatibility.overall_status === 'compatible' ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <AlertTriangle className="h-4 w-4" />
                  )}
                  {compatMeta.label}
                </div>
                <span className="font-mono-tech text-xs">
                  {compatibility.issues.length} issue(s)
                </span>
              </div>

              {compatibility.issues.length > 0 && (
                <ul className="mt-3 space-y-2 border-t border-current/15 pt-3 text-xs">
                  {compatibility.issues.map((issue, idx) => (
                    <li key={idx} className="leading-relaxed">
                      <strong className="block">{issue.title}</strong>
                      <span className="opacity-90">
                        {build.mode === 'beginner' ? issue.beginner_message : issue.expert_message}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Wattage & Pricing */}
            <div className="grid grid-cols-2 gap-3">
              <div className="neu-inset rounded-2xl p-3.5">
                <div className="flex items-center gap-1.5 font-mono-tech text-[10px] uppercase text-[var(--text-secondary)]">
                  <Zap className="h-3.5 w-3.5 text-[var(--orange)]" /> Est. Wattage
                </div>
                <div className="mt-1 font-mono-tech text-xl font-bold">
                  {compatibility.estimated_wattage || 0}W
                </div>
                <div className="font-mono-tech text-[10px] text-[var(--text-secondary)]">
                  Rec PSU: {compatibility.recommended_psu_wattage || 0}W
                </div>
              </div>

              <div className="neu-inset rounded-2xl p-3.5">
                <div className="font-mono-tech text-[10px] uppercase text-[var(--text-secondary)]">
                  Build Total
                </div>
                <div className="mt-1 font-mono-tech text-xl font-bold text-[var(--orange)]">
                  {formatINR(build.total_price)}
                </div>
                <div className="font-mono-tech text-[10px] text-[var(--text-secondary)]">
                  {build.component_count} part(s)
                </div>
              </div>
            </div>

            {/* Primary Actions */}
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={busy || build.component_count === 0}
                onClick={handleAddBuildToCart}
                className="btn-accent-orange flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold disabled:opacity-50"
              >
                <ShoppingCart className="h-4 w-4" />
                Add Complete Build to Cart
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={build.component_count === 0}
                  onClick={() => setShowSaveBox((v) => !v)}
                  className="neu-control flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold disabled:opacity-50"
                >
                  <Bookmark className="h-3.5 w-3.5 text-[var(--blue)]" />
                  Save Build
                </button>
                <button
                  type="button"
                  disabled={busy || build.component_count === 0}
                  onClick={handleClearBuild}
                  className="neu-control flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold text-rose-400 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear All
                </button>
              </div>

              {showSaveBox && (
                <div className="neu-inset rounded-2xl p-3 space-y-2">
                  <input
                    type="text"
                    value={saveName}
                    onChange={(e) => setSaveName(e.target.value)}
                    placeholder="Build name..."
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveBuild}
                    className="btn-accent-blue w-full rounded-lg py-2 text-xs font-semibold"
                  >
                    Confirm Save
                  </button>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Component Picker Modal */}
      <AnimatePresence>
        {pickerSlot && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPickerSlot(null)}
              className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              className="neu-surface relative z-10 flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl"
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] px-6 py-4">
                <div>
                  <span className="font-mono-tech text-[11px] uppercase text-[var(--orange)]">
                    Select Hardware Component
                  </span>
                  <h3 className="font-display text-xl font-bold">{pickerSlot.label}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPickerSlot(null)}
                  className="neu-control rounded-xl p-2"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Filters Bar */}
              <div className="flex flex-wrap items-center gap-3 border-b border-[var(--border)] bg-[var(--elevated)]/40 px-6 py-3">
                <div className="neu-inset flex flex-1 min-w-[200px] items-center gap-2 rounded-xl px-3 py-2">
                  <Search className="h-4 w-4 text-[var(--text-secondary)]" />
                  <input
                    type="text"
                    value={pickerSearch}
                    onChange={(e) => {
                      const v = e.target.value;
                      setPickerSearch(v);
                      fetchSlotCandidates(pickerSlot.slot, v, pickerBrand, pickerCompatOnly);
                    }}
                    placeholder={`Search ${pickerSlot.label}...`}
                    className="w-full bg-transparent text-sm focus:outline-none"
                  />
                </div>

                <select
                  value={pickerBrand}
                  onChange={(e) => {
                    const b = e.target.value;
                    setPickerBrand(b);
                    fetchSlotCandidates(pickerSlot.slot, pickerSearch, b, pickerCompatOnly);
                  }}
                  className="neu-inset rounded-xl px-3 py-2 text-xs focus:outline-none"
                >
                  <option value="">All Brands</option>
                  {candidateBrands.map((b) => (
                    <option key={b.id} value={b.slug}>
                      {b.name}
                    </option>
                  ))}
                </select>

                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pickerCompatOnly}
                    onChange={(e) => {
                      const c = e.target.checked;
                      setPickerCompatOnly(c);
                      fetchSlotCandidates(pickerSlot.slot, pickerSearch, pickerBrand, c);
                    }}
                    className="accent-[var(--orange)]"
                  />
                  Compatible Only
                </label>
              </div>

              {/* Candidate List */}
              <div className="flex-1 overflow-y-auto p-6 space-y-3">
                {pickerLoading ? (
                  <div className="py-12 text-center text-sm text-[var(--text-secondary)]">
                    Evaluating compatibility against your build...
                  </div>
                ) : candidates.length === 0 ? (
                  <div className="py-12 text-center text-sm text-[var(--text-secondary)]">
                    No matching components found for this slot.
                  </div>
                ) : (
                  candidates.map((cand) => {
                    const meta = compatStatusMeta(cand.compat_status);
                    return (
                      <div
                        key={cand.product.id}
                        className={`neu-elevated flex flex-col gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between ${
                          cand.is_selected ? 'border-[var(--orange)]' : ''
                        }`}
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          <img
                            src={cand.product.image_url}
                            alt={cand.product.name}
                            className="h-16 w-16 shrink-0 rounded-xl bg-[var(--surface)] object-contain p-1.5"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono-tech text-[11px] uppercase text-[var(--blue)]">
                                {cand.product.brand?.name || 'Hardware'}
                              </span>
                              <span
                                className={`rounded-md border px-2 py-0.5 font-mono-tech text-[10px] font-medium ${meta.colorClass}`}
                              >
                                {meta.label}
                              </span>
                            </div>
                            <h4 className="mt-0.5 truncate font-display text-sm font-bold">
                              {cand.product.name}
                            </h4>
                            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                              {cand.compat_summary}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-3">
                          <div className="text-right">
                            <div className="font-mono-tech text-base font-bold">
                              {formatINR(cand.product.price)}
                            </div>
                            <div className="font-mono-tech text-[10px] text-[var(--text-secondary)]">
                              {cand.product.availability_status}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!cand.product.in_stock}
                            onClick={() => handleSelectComponent(pickerSlot.slot, cand.product.id)}
                            className="btn-accent-orange rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
                          >
                            {cand.is_selected ? 'Selected' : 'Select'}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
