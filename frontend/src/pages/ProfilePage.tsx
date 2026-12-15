import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Save, User } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';

export function ProfilePage() {
  const { user, refreshUser, pushToast } = useApp();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    name: '',
    phone: '',
    default_address: '',
    default_city: '',
    default_state: '',
    default_zipcode: '',
    preferred_builder_mode: 'beginner',
  });

  useEffect(() => {
    if (user.is_authenticated) {
      setForm({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        email: user.email || '',
        name: user.customer?.name || '',
        phone: user.customer?.phone || '',
        default_address: user.customer?.default_address || '',
        default_city: user.customer?.default_city || '',
        default_state: user.customer?.default_state || '',
        default_zipcode: user.customer?.default_zipcode || '',
        preferred_builder_mode: user.customer?.preferred_builder_mode || 'beginner',
      });
    }
  }, [user]);

  if (!user.is_authenticated) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <User className="mx-auto h-10 w-10 text-[var(--blue)]" />
        <h1 className="mt-4 font-display text-2xl font-bold">Sign in to view your profile</h1>
        <Link to="/login" className="btn-accent-orange mt-5 inline-block rounded-xl px-6 py-2.5 text-sm font-semibold">
          Sign In
        </Link>
      </div>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/account/profile/', {
        method: 'PATCH',
        body: JSON.stringify(form),
      });
      await refreshUser();
      pushToast('success', 'Profile updated.');
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <span className="font-mono-tech text-xs uppercase tracking-widest text-[var(--blue)]">
          Account Settings
        </span>
        <h1 className="mt-1 font-display text-3xl font-bold">Profile & Delivery Address</h1>
      </div>

      <form onSubmit={handleSubmit} className="neu-surface space-y-5 rounded-3xl p-6 sm:p-8">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs text-[var(--text-secondary)]">First Name</label>
            <input
              value={form.first_name}
              onChange={(e) => setForm({ ...form, first_name: e.target.value })}
              className="neu-inset mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-[var(--text-secondary)]">Last Name</label>
            <input
              value={form.last_name}
              onChange={(e) => setForm({ ...form, last_name: e.target.value })}
              className="neu-inset mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-[var(--text-secondary)]">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="neu-inset mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-[var(--text-secondary)]">Phone</label>
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="neu-inset mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="text-xs text-[var(--text-secondary)]">Default Delivery Address</label>
          <input
            value={form.default_address}
            onChange={(e) => setForm({ ...form, default_address: e.target.value })}
            className="neu-inset mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="text-xs text-[var(--text-secondary)]">City</label>
            <input
              value={form.default_city}
              onChange={(e) => setForm({ ...form, default_city: e.target.value })}
              className="neu-inset mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-[var(--text-secondary)]">State</label>
            <input
              value={form.default_state}
              onChange={(e) => setForm({ ...form, default_state: e.target.value })}
              className="neu-inset mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-[var(--text-secondary)]">PIN Code</label>
            <input
              value={form.default_zipcode}
              onChange={(e) => setForm({ ...form, default_zipcode: e.target.value })}
              className="neu-inset mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="text-xs text-[var(--text-secondary)]">Default PC Builder Mode</label>
          <select
            value={form.preferred_builder_mode}
            onChange={(e) => setForm({ ...form, preferred_builder_mode: e.target.value })}
            className="neu-inset mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
          >
            <option value="beginner">Beginner Guided Mode</option>
            <option value="expert">Expert Workstation Mode</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="btn-accent-orange inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>
    </div>
  );
}
