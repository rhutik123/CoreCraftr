import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Cpu,
  HelpCircle,
  Loader2,
  RefreshCw,
  Send,
  ShieldAlert,
  Wrench,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api';

interface RequirementField {
  value: unknown;
  status: 'confirmed' | 'inferred' | 'unknown' | 'not_applicable' | string;
}

interface ClarificationItem {
  field: string;
  question: string;
}

interface ToolTraceItem {
  id: number;
  turn: number;
  tool_name: string;
  arguments: Record<string, unknown>;
  result_summary: Record<string, unknown>;
  status: string;
  error_code: string;
  duration_ms: number;
}

interface CompatibilityCheck {
  rule_id?: string;
  rule_code: string;
  status: string;
  title: string;
  message: string;
  affected_product_ids?: number[];
}

interface ProposedPart {
  product_id: number;
  name: string;
  brand: string | null;
  category: string | null;
  price: string;
  currency: string;
  inventory: {
    available_quantity: number;
    status: string;
    updated_at: string | null;
  };
  spec_metadata: {
    spec_verified: boolean;
    spec_source: string | null;
    missing_critical_fields: string[];
  };
  ranking_scores?: {
    final_score: number;
    intent_match: number;
    lexical_score: number;
    semantic_score: number;
  };
  reason_codes?: string[];
}

interface ApiStatus {
  state: 'ok' | 'rate_limited' | 'unconfigured' | 'error' | 'skipped' | string;
  provider?: string;
  message?: string;
  fallback_used?: boolean;
}

interface AgentSessionPayload {
  session_id: string;
  status: string;
  turn_count: number;
  tool_call_count: number;
  ai_configured?: boolean;
  ai_provider?: string;
  engine_used?: string;
  api_status?: ApiStatus;
  requirements: Record<string, RequirementField>;
  pending_clarifications: ClarificationItem[];
  proposed_build: Record<string, ProposedPart>;
  compatibility_report: {
    overall_status?: string;
    estimated_wattage?: number;
    recommended_psu_wattage?: number;
    checks?: CompatibilityCheck[];
  };
  conversation_log: { role: string; turn: number; text: string; engine?: string }[];
  tool_traces: ToolTraceItem[];
  no_match_slots?: string[];
}

const STARTER_PROMPTS = [
  'I want a new PC build',
  'Gaming PC for 75000',
  'Video editing workstation under 1.2 lakh',
  'Compact Mini-ITX coding rig for 80k',
];

function statusBadge(status: string) {
  switch (status) {
    case 'confirmed':
    case 'compatible':
    case 'ok':
      return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
    case 'inferred':
    case 'warning':
      return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
    case 'incompatible':
    case 'blocked':
    case 'error':
      return 'bg-rose-500/15 text-rose-400 border-rose-500/30';
    default:
      return 'bg-slate-500/15 text-slate-400 border-slate-500/30';
  }
}

function verdictIcon(status?: string) {
  if (status === 'compatible') return <CheckCircle2 className="h-4 w-4 text-emerald-400" />;
  if (status === 'warning') return <AlertTriangle className="h-4 w-4 text-amber-400" />;
  if (status === 'incompatible') return <XCircle className="h-4 w-4 text-rose-400" />;
  return <HelpCircle className="h-4 w-4 text-slate-400" />;
}

export function AssistantPage() {
  const [session, setSession] = useState<AgentSessionPayload | null>(null);
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<'auto' | 'local' | 'api'>('auto');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showTraces, setShowTraces] = useState(true);

  const ensureSession = async (): Promise<string> => {
    if (session?.session_id) return session.session_id;
    const created = await apiRequest<AgentSessionPayload>('/api/agent/session/', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    setSession(created);
    return created.session_id;
  };

  const sendMessage = async (textToSend?: string) => {
    const text = (textToSend ?? input).trim();
    if (!text || loading) return;
    setError('');
    setLoading(true);
    try {
      const sid = await ensureSession();
      const updated = await apiRequest<AgentSessionPayload>(`/api/agent/session/${sid}/message/`, {
        method: 'POST',
        body: JSON.stringify({ message: text, mode }),
      });
      setSession(updated);
      setInput('');
    } catch (err: any) {
      setError(err?.message || 'Could not reach the local build assistant.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage();
  };

  const handleReset = () => {
    setSession(null);
    setInput('');
    setError('');
  };

  const buildEntries = Object.entries(session?.proposed_build || {});
  const totalAmount = buildEntries.reduce((sum, [, p]) => sum + Number(p.price || 0), 0);
  const verdict = session?.compatibility_report?.overall_status;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-1.5 inline-flex items-center gap-2 rounded-full border border-[var(--orange)]/25 bg-[var(--orange)]/10 px-2.5 py-0.5 font-mono-tech text-[11px] uppercase tracking-wider text-[var(--orange)]">
            <Bot className="h-3.5 w-3.5" />
            Agentic Build Assistant
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Guided Requirements &amp; Verified Builds
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--text-secondary)]">
            Describe your budget and workload in plain English. Every part comes from the active catalogue and is verified by the deterministic CompatibilityEngine.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="neu-control flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] transition-transform hover:-translate-y-0.5"
          >
            <RefreshCw className="h-4 w-4" />
            New Session
          </button>
          <Link
            to="/builder"
            className="neu-control flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium text-[var(--orange)] transition-transform hover:-translate-y-0.5"
          >
            <Cpu className="h-4 w-4" />
            Classic PC Builder
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: Chat & Composer */}
        <section className="neu-surface flex min-h-[460px] flex-col rounded-2xl p-5 lg:col-span-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-tech text-xs uppercase tracking-wider text-[var(--text-secondary)]">
              Conversation
            </span>
            <div className="flex items-center gap-2">
              <div className="neu-inset flex items-center rounded-lg p-0.5 font-mono-tech text-[10px]">
                {(['auto', 'local', 'api'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`rounded-md px-2 py-1 uppercase transition-colors ${
                      mode === m
                        ? 'bg-[var(--orange)] text-white font-semibold'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              {session && (
                <span className="font-mono-tech text-[11px] text-[var(--text-secondary)]">
                  T{session.turn_count} · {session.tool_call_count}
                </span>
              )}
            </div>
          </div>

          <div className="mb-4 flex-1 space-y-3 overflow-y-auto pr-1 min-h-[260px] max-h-[420px]">
            {(!session || session.conversation_log.length === 0) && (
              <div className="rounded-xl border border-dashed border-[var(--border)] p-4 text-sm text-[var(--text-secondary)]">
                <p className="mb-3 font-medium text-[var(--text-primary)]">Try a starter prompt:</p>
                <div className="flex flex-wrap gap-2">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="neu-control rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] hover:text-[var(--orange)]"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {session?.conversation_log.map((entry, idx) => (
              <div
                key={`${entry.turn}-${entry.role}-${idx}`}
                className={`rounded-xl px-3.5 py-2.5 text-sm ${
                  entry.role === 'user'
                    ? 'ml-6 bg-[var(--orange)]/15 text-[var(--text-primary)] border border-[var(--orange)]/30'
                    : 'mr-4 bg-[var(--elevated)] text-[var(--text-primary)] border border-[var(--border)]'
                }`}
              >
                <div className="mb-1 flex items-center justify-between font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                  <span>{entry.role === 'user' ? 'You' : 'Assistant'} · Turn {entry.turn}</span>
                  {entry.role === 'assistant' && entry.engine && (
                    <span className="rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[9px]">
                      {entry.engine}
                    </span>
                  )}
                </div>
                {entry.text}
              </div>
            ))}
          </div>

          {session?.status === 'awaiting_confirmation' && session.pending_clarifications?.some((c) => c.field === 'budget_confirmation') && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--blue)]/30 bg-[var(--blue)]/10 px-3 py-2 text-xs text-[var(--text-primary)]">
              <span>Confirm this slightly higher total or keep your strict budget:</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void sendMessage('yes')}
                  className="rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  Yes, accept
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void sendMessage('no')}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-semibold text-[var(--text-primary)] hover:bg-[var(--elevated)] disabled:opacity-50"
                >
                  No, keep strict
                </button>
              </div>
            </div>
          )}

          {session?.api_status && ['rate_limited', 'unconfigured', 'error'].includes(session.api_status.state) && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-400">
              <span>{session.api_status.message}</span>
              {mode !== 'local' && (
                <button
                  type="button"
                  onClick={() => setMode('local')}
                  className="shrink-0 rounded-lg border border-amber-500/40 bg-amber-500/20 px-2.5 py-1 font-semibold text-amber-300 hover:bg-amber-500/30"
                >
                  Switch to Local
                </button>
              )}
            </div>
          )}

          {error && (
            <div className="mb-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="e.g., Gaming PC for 75000 or increase budget to 1.2 lakh"
              className="neu-inset flex-1 rounded-xl px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="flex items-center gap-1.5 rounded-xl bg-[var(--orange)] px-4 py-2.5 text-sm font-semibold text-white transition-opacity disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Send
            </button>
          </form>
        </section>

        {/* Right: Requirements, Build, Compatibility & Tool Trace */}
        <section className="space-y-5 lg:col-span-7">
          {/* Extracted Requirements */}
          <div className="neu-surface rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Extracted Requirements
              </h2>
              {session?.status && (
                <span className={`rounded-full border px-2.5 py-0.5 font-mono-tech text-[10px] uppercase ${statusBadge(session.status)}`}>
                  {session.status}
                </span>
              )}
            </div>

            {session ? (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {Object.entries(session.requirements)
                  .filter(([k]) => k !== 'parts_needed')
                  .map(([key, field]) => {
                    const displayVal = Array.isArray(field.value)
                      ? field.value.length ? field.value.join(', ') : '—'
                      : field.value && typeof field.value === 'object'
                        ? Object.keys(field.value as Record<string, unknown>).length ? JSON.stringify(field.value) : '—'
                        : field.value ? String(field.value) : 'Unknown';
                    return (
                      <div key={key} className="rounded-xl border border-[var(--border)] bg-[var(--elevated)] p-2.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono-tech text-[10px] uppercase text-[var(--text-secondary)]">
                            {key.replace(/_/g, ' ')}
                          </span>
                          <span className={`rounded border px-1.5 py-0.5 font-mono-tech text-[9px] uppercase ${statusBadge(field.status)}`}>
                            {field.status}
                          </span>
                        </div>
                        <div className="mt-1 truncate text-xs font-medium text-[var(--text-primary)]">
                          {displayVal}
                        </div>
                      </div>
                    );
                  })}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {['Budget', 'Use Case', 'Resolution', 'Form Factor', 'Brand Prefs', 'RAM / Storage'].map((label) => (
                  <div key={label} className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--elevated)]/60 p-3">
                    <div className="font-mono-tech text-[10px] uppercase text-[var(--text-secondary)]">{label}</div>
                    <div className="mt-1 text-xs text-[var(--text-secondary)]/80">Waiting...</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {!session && (
            <div className="neu-surface rounded-2xl p-5">
              <div className="mb-3 font-mono-tech text-xs uppercase tracking-wider text-[var(--text-secondary)]">
                How This Assistant Works
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--elevated)] p-3.5">
                  <div className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                    <Cpu className="h-4 w-4 text-[var(--orange)]" />
                    Real Catalogue
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    Searches only active, in-stock SKUs with transparent hard-filter and ranking reason codes.
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--elevated)] p-3.5">
                  <div className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    Deterministic Rules
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    Compatibility verdicts come strictly from CompatibilityEngine—unknown specs never silently pass.
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--elevated)] p-3.5">
                  <div className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                    <Wrench className="h-4 w-4 text-[var(--blue)]" />
                    Safe Fallback
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    5 allow-listed read-only tools plus instant Auto / Local / API switching on rate limits.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Proposed Build + Compatibility Verdict */}
          {buildEntries.length > 0 && (
            <div className="neu-surface rounded-2xl p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                    Proposed Catalogue Build
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Estimated Total: <span className="font-mono-tech font-semibold text-[var(--text-primary)]">₹{Math.round(totalAmount).toLocaleString('en-IN')}</span>
                    {typeof session?.compatibility_report?.estimated_wattage === 'number' && (
                      <> · Est. Load: {session.compatibility_report.estimated_wattage}W</>
                    )}
                  </p>
                </div>
                <div className={`flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono-tech text-xs uppercase ${statusBadge(verdict || 'unknown')}`}>
                  {verdictIcon(verdict)}
                  {verdict || 'unknown'}
                </div>
              </div>

              <div className="space-y-2">
                {buildEntries.map(([slot, part]) => (
                  <div
                    key={slot}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3.5 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tech text-[10px] uppercase text-[var(--orange)]">{slot}</span>
                        <Link
                          to={`/product/${part.product_id}`}
                          className="truncate text-sm font-medium text-[var(--text-primary)] hover:text-[var(--blue)]"
                        >
                          {part.name}
                        </Link>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                        <span>Stock: {part.inventory.available_quantity} ({part.inventory.status})</span>
                        {part.ranking_scores && (
                          <span className="font-mono-tech">· Score {part.ranking_scores.final_score}</span>
                        )}
                        {part.reason_codes?.map((rc) => (
                          <span key={rc} className="rounded bg-[var(--surface)] px-1.5 py-0.5 font-mono-tech text-[9px]">
                            {rc}
                          </span>
                        ))}
                        {part.spec_metadata.missing_critical_fields.length > 0 && (
                          <span className="flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-400">
                            <ShieldAlert className="h-3 w-3" />
                            Unknown: {part.spec_metadata.missing_critical_fields.join(', ')}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="font-mono-tech text-sm font-semibold text-[var(--text-primary)]">
                      ₹{Number(part.price).toLocaleString('en-IN')}
                    </div>
                  </div>
                ))}
              </div>

              {session?.compatibility_report?.checks && session.compatibility_report.checks.length > 0 && (
                <div className="mt-4 border-t border-[var(--border)] pt-3">
                  <div className="mb-2 font-mono-tech text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                    Deterministic Compatibility Checks ({session.compatibility_report.checks.length})
                  </div>
                  <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                    {session.compatibility_report.checks.map((chk, idx) => (
                      <div key={`${chk.rule_code}-${idx}`} className="flex items-start gap-2 text-xs">
                        {verdictIcon(chk.status)}
                        <div>
                          <span className="font-medium text-[var(--text-primary)]">{chk.title}:</span>{' '}
                          <span className="text-[var(--text-secondary)]">{chk.message}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tool Trace Drawer */}
          {session && session.tool_traces.length > 0 && (
            <div className="neu-surface rounded-2xl p-5">
              <button
                type="button"
                onClick={() => setShowTraces((v) => !v)}
                className="flex w-full items-center justify-between text-left"
              >
                <span className="flex items-center gap-2 font-display text-sm font-semibold text-[var(--text-primary)]">
                  <Wrench className="h-4 w-4 text-[var(--blue)]" />
                  Validated Tool Trace ({session.tool_traces.length} calls)
                </span>
                <span className="font-mono-tech text-[11px] text-[var(--text-secondary)]">
                  {showTraces ? 'Hide' : 'Show'}
                </span>
              </button>

              {showTraces && (
                <div className="mt-3 max-h-56 space-y-1.5 overflow-y-auto pr-1">
                  {session.tool_traces.map((tr) => (
                    <div
                      key={tr.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--elevated)] px-3 py-1.5 font-mono-tech text-[11px]"
                    >
                      <div className="flex items-center gap-2">
                        <span className={`rounded border px-1.5 py-0.5 text-[9px] uppercase ${statusBadge(tr.status)}`}>
                          {tr.status}
                        </span>
                        <span className="font-semibold text-[var(--text-primary)]">{tr.tool_name}</span>
                        <span className="text-[var(--text-secondary)]">t{tr.turn}</span>
                      </div>
                      <span className="text-[var(--text-secondary)]">{tr.duration_ms}ms</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
