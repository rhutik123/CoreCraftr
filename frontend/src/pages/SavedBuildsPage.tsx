import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Bookmark, Trash2, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { formatDate, formatINR } from '../lib/format';

interface SavedBuildItem {
  uuid: string;
  name: string;
  mode: string;
  primary_use: string;
  total_price: number;
  component_count: number;
  updated_at: string;
  components: Array<{
    slot: string;
    product_id: number;
    name: string;
    price: number;
    image_url: string;
  }>;
}

export function SavedBuildsPage() {
  const { user, pushToast } = useApp();
  const navigate = useNavigate();
  const [builds, setBuilds] = useState<SavedBuildItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadBuilds = () => {
    setLoading(true);
    apiRequest<{ builds: SavedBuildItem[] }>('/api/builder/saved/')
      .then((res) => setBuilds(res.builds || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (user.is_authenticated) loadBuilds();
    else setLoading(false);
  }, [user.is_authenticated]);

  const handleLoad = async (uuid: string) => {
    try {
      await apiRequest(`/api/builder/load/${uuid}/`, { method: 'POST' });
      pushToast('success', 'Build loaded into your active PC Builder workspace.');
      navigate('/builder');
    } catch (err: any) {
      pushToast('error', err.message);
    }
  };

  const handleDelete = async (uuid: string) => {
    try {
      await apiRequest(`/api/builder/delete/${uuid}/`, { method: 'DELETE' });
      setBuilds((prev) => prev.filter((b) => b.uuid !== uuid));
      pushToast('info', 'Saved build deleted.');
    } catch (err: any) {
      pushToast('error', err.message);
    }
  };

  if (!user.is_authenticated) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <Bookmark className="mx-auto h-10 w-10 text-[var(--orange)]" />
        <h1 className="mt-4 font-display text-2xl font-bold">Sign in to view Saved Builds</h1>
        <Link to="/login" className="btn-accent-orange mt-5 inline-block rounded-xl px-6 py-2.5 text-sm font-semibold">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1840px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <span className="font-mono-tech text-xs uppercase tracking-widest text-[var(--blue)]">
            Workstation Snapshots
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold">Saved PC Builds</h1>
        </div>
        <Link to="/builder" className="btn-accent-orange inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold">
          Open PC Builder <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {loading ? (
        <div className="h-64 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]" />
      ) : builds.length === 0 ? (
        <div className="neu-surface rounded-3xl p-12 text-center">
          <p className="font-display text-xl font-bold">No saved builds yet</p>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Configure a PC in the Builder and click Save Build to keep snapshots here.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {builds.map((b) => (
            <div key={b.uuid} className="neu-surface flex flex-col rounded-2xl p-6">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono-tech text-[11px] uppercase text-[var(--blue)]">
                    {b.primary_use.replace('_', ' ')} · {b.mode}
                  </span>
                  <h3 className="mt-1 font-display text-xl font-bold">{b.name}</h3>
                </div>
                <span className="font-mono-tech text-lg font-bold text-[var(--orange)]">
                  {formatINR(b.total_price)}
                </span>
              </div>

              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {b.component_count} components · Updated {formatDate(b.updated_at)}
              </p>

              <div className="mt-4 flex-1 space-y-2 border-t border-[var(--border)] pt-3">
                {b.components.slice(0, 5).map((c) => (
                  <div key={c.slot} className="flex items-center justify-between text-xs">
                    <span className="truncate text-[var(--text-secondary)]">
                      <strong className="uppercase text-[var(--text-primary)]">{c.slot}:</strong> {c.name}
                    </span>
                    <span className="font-mono-tech ml-2 shrink-0">{formatINR(c.price)}</span>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleLoad(b.uuid)}
                  className="btn-accent-blue flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold"
                >
                  <Upload className="h-3.5 w-3.5" /> Load into Builder
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(b.uuid)}
                  className="neu-control rounded-xl p-2.5 text-rose-400"
                  title="Delete build"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
