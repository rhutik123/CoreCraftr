import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';

export function RegisterPage() {
  const navigate = useNavigate();
  const { refreshUser, pushToast } = useApp();
  const [form, setForm] = useState({
    username: '',
    email: '',
    password1: '',
    password2: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await apiRequest('/api/auth/register/', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      await refreshUser();
      pushToast('success', 'Account created! Welcome to CoreCraftr.');
      navigate('/');
    } catch (err: any) {
      const errs = err.data?.errors;
      if (errs) {
        const first = Object.values(errs).flat()[0];
        setError(String(first));
      } else {
        setError(err.message || 'Registration failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md items-center px-4 py-12">
      <div className="neu-surface w-full rounded-3xl p-8">
        <div className="text-center">
          <span className="font-mono-tech text-xs uppercase tracking-widest text-[var(--blue)]">
            Join CoreCraftr
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold">Create Account</h1>
        </div>

        {error && (
          <div className="mt-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="text-xs font-medium text-[var(--text-secondary)]">Username *</label>
            <input
              required
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="neu-inset mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[var(--text-secondary)]">Email *</label>
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="neu-inset mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[var(--text-secondary)]">Password *</label>
            <input
              required
              type="password"
              value={form.password1}
              onChange={(e) => setForm({ ...form, password1: e.target.value })}
              className="neu-inset mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[var(--text-secondary)]">Confirm Password *</label>
            <input
              required
              type="password"
              value={form.password2}
              onChange={(e) => setForm({ ...form, password2: e.target.value })}
              className="neu-inset mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-accent-blue flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold disabled:opacity-50"
          >
            <UserPlus className="h-4 w-4" />
            {loading ? 'Creating...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[var(--text-secondary)]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[var(--orange)] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
