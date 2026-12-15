import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, LogIn, User } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';

export function LoginPage() {
  const navigate = useNavigate();
  const { refreshUser, pushToast } = useApp();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await apiRequest('/api/auth/login/', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      await refreshUser();
      pushToast('success', 'Welcome back to CoreCraftr!');
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Invalid credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md items-center px-4 py-12">
      <div className="neu-surface w-full rounded-3xl p-8">
        <div className="text-center">
          <span className="font-mono-tech text-xs uppercase tracking-widest text-[var(--orange)]">
            Customer & Staff Access
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold">Sign In</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Access your saved PC builds, wishlist, orders, or portal.
          </p>
        </div>

        {error && (
          <div className="mt-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="text-xs font-medium text-[var(--text-secondary)]">Username</label>
            <div className="neu-inset mt-1 flex items-center gap-2 rounded-xl px-3.5 py-2.5">
              <User className="h-4 w-4 text-[var(--text-secondary)]" />
              <input
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
                className="w-full bg-transparent text-sm focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-[var(--text-secondary)]">Password</label>
            <div className="neu-inset mt-1 flex items-center gap-2 rounded-xl px-3.5 py-2.5">
              <Lock className="h-4 w-4 text-[var(--text-secondary)]" />
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full bg-transparent text-sm focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-accent-orange flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold disabled:opacity-50"
          >
            <LogIn className="h-4 w-4" />
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[var(--text-secondary)]">
          New to CoreCraftr?{' '}
          <Link to="/register" className="font-semibold text-[var(--blue)] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
