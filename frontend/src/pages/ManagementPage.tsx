import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Boxes,
  FileText,
  Layers,
  Package,
  Plus,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { formatDate, formatINR } from '../lib/format';
import type { Brand, Category, Product } from '../types';

type Tab = 'overview' | 'products' | 'categories' | 'inventory' | 'history' | 'users' | 'audit';

export function ManagementPage() {
  const { user, pushToast } = useApp();
  const [tab, setTab] = useState<Tab>('overview');

  const [dash, setDash] = useState<any>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [movements, setMovements] = useState<any[]>([]);
  const [staffUsers, setStaffUsers] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Quick Add Product form
  const [showAddProd, setShowAddProd] = useState(false);
  const [newProd, setNewProd] = useState({
    name: '',
    category_id: '',
    brand_id: '',
    price: '',
    stock_quantity: '5',
    status: 'draft',
  });

  const loadTab = useCallback(async (activeTab: Tab) => {
    setLoading(true);
    try {
      if (activeTab === 'overview') {
        const res = await apiRequest('/api/management/dashboard/');
        setDash(res);
      } else if (activeTab === 'products') {
        const res = await apiRequest<{ products: Product[]; categories: Category[]; brands: Brand[] }>(
          '/api/management/products/'
        );
        setProducts(res.products || []);
        setCategories(res.categories || []);
        setBrands(res.brands || []);
      } else if (activeTab === 'categories') {
        const res = await apiRequest<{ categories: Category[] }>('/api/management/categories/');
        setCategories(res.categories || []);
      } else if (activeTab === 'inventory') {
        const res = await apiRequest<{ inventory: any[] }>('/api/management/inventory/');
        setInventory(res.inventory || []);
      } else if (activeTab === 'history') {
        const res = await apiRequest<{ movements: any[] }>('/api/management/inventory/history/');
        setMovements(res.movements || []);
      } else if (activeTab === 'users') {
        const res = await apiRequest<{ users: any[] }>('/api/management/users/');
        setStaffUsers(res.users || []);
      } else if (activeTab === 'audit') {
        const res = await apiRequest<{ logs: any[] }>('/api/management/audit/');
        setAuditLogs(res.logs || []);
      }
    } catch (err: any) {
      pushToast('error', err.message || 'Failed to load portal data.');
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    if (user.can_access_portal) loadTab(tab);
    else setLoading(false);
  }, [user.can_access_portal, tab, loadTab]);

  if (!user.is_authenticated || !user.can_access_portal) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <ShieldCheck className="mx-auto h-12 w-12 text-[var(--blue)]" />
        <h1 className="mt-4 font-display text-2xl font-bold">Staff Portal Access Required</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          Sign in with an Owner or Inventory Manager account to manage catalogue, stock, and operations.
        </p>
        <Link to="/login" className="btn-accent-orange mt-5 inline-block rounded-xl px-6 py-2.5 text-sm font-semibold">
          Sign In
        </Link>
      </div>
    );
  }

  const handleAdjustStock = async (productId: number, delta: number) => {
    try {
      const res = await apiRequest<{ message: string }>(`/api/management/inventory/${productId}/adjust/`, {
        method: 'POST',
        body: JSON.stringify({ delta, reason: 'Quick portal adjustment' }),
      });
      pushToast('success', res.message);
      loadTab('inventory');
    } catch (err: any) {
      pushToast('error', err.message);
    }
  };

  const handleProductStatus = async (productId: number, status: string) => {
    try {
      await apiRequest(`/api/management/products/${productId}/status/`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      pushToast('success', `Product status updated to ${status}.`);
      loadTab('products');
    } catch (err: any) {
      pushToast('error', err.message);
    }
  };

  const handleCreateProduct = async () => {
    try {
      await apiRequest('/api/management/products/', {
        method: 'POST',
        body: JSON.stringify(newProd),
      });
      pushToast('success', 'Product created.');
      setShowAddProd(false);
      setNewProd({ name: '', category_id: '', brand_id: '', price: '', stock_quantity: '5', status: 'draft' });
      loadTab('products');
    } catch (err: any) {
      pushToast('error', err.message);
    }
  };

  const handleToggleCategory = async (catId: number) => {
    try {
      await apiRequest(`/api/management/categories/${catId}/toggle/`, { method: 'POST' });
      loadTab('categories');
    } catch (err: any) {
      pushToast('error', err.message);
    }
  };

  const tabs: { key: Tab; label: string; icon: typeof Activity; ownerOnly?: boolean }[] = [
    { key: 'overview', label: 'Overview', icon: Activity },
    { key: 'products', label: 'Products', icon: Package },
    { key: 'categories', label: 'Categories', icon: Layers },
    { key: 'inventory', label: 'Inventory', icon: Boxes },
    { key: 'history', label: 'Stock History', icon: FileText },
    { key: 'users', label: 'Staff & Users', icon: Users, ownerOnly: true },
    { key: 'audit', label: 'Audit Log', icon: ShieldCheck, ownerOnly: true },
  ];

  return (
    <div className="mx-auto max-w-[1840px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono-tech text-xs uppercase tracking-widest text-[var(--blue)]">
            CoreCraftr Operations · {user.is_owner ? 'Owner' : 'Inventory Manager'}
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold">Management Portal</h1>
        </div>
        <a
          href="/management/"
          target="_blank"
          rel="noreferrer"
          className="neu-control rounded-xl px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          Open Classic Django Portal ↗
        </a>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {tabs
          .filter((t) => !t.ownerOnly || user.is_owner)
          .map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all ${
                  tab === t.key ? 'neu-pill-active' : 'neu-control text-[var(--text-secondary)]'
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
      </div>

      {loading ? (
        <div className="h-72 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]" />
      ) : (
        <>
          {tab === 'overview' && dash && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                {[
                  { label: 'Published SKUs', val: dash.kpis.published_products, sub: `${dash.kpis.total_products} total` },
                  { label: 'Low Stock Alerts', val: dash.kpis.low_stock_count, sub: `${dash.kpis.out_of_stock_count} out of stock` },
                  { label: 'Completed Orders', val: dash.kpis.total_orders, sub: 'Server-verified' },
                  { label: 'Total Revenue', val: formatINR(dash.kpis.total_revenue), sub: `${dash.kpis.total_categories} categories` },
                ].map((k) => (
                  <div key={k.label} className="neu-surface rounded-2xl p-5">
                    <div className="font-mono-tech text-[11px] uppercase text-[var(--text-secondary)]">
                      {k.label}
                    </div>
                    <div className="mt-1 font-mono-tech text-2xl font-bold text-[var(--orange)]">
                      {k.val}
                    </div>
                    <div className="mt-1 text-xs text-[var(--text-secondary)]">{k.sub}</div>
                  </div>
                ))}
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="neu-surface rounded-2xl p-6">
                  <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                    <AlertTriangle className="h-5 w-5 text-amber-400" />
                    Low Stock Alerts
                  </h2>
                  <div className="mt-4 space-y-2 text-sm">
                    {dash.low_stock_alerts.length === 0 ? (
                      <p className="text-xs text-[var(--text-secondary)]">All SKUs healthy.</p>
                    ) : (
                      dash.low_stock_alerts.map((item: any) => (
                        <div key={item.product_id} className="flex justify-between rounded-xl bg-[var(--elevated)]/60 px-3.5 py-2">
                          <span className="truncate font-medium">{item.name}</span>
                          <span className="font-mono-tech text-xs text-amber-400 shrink-0 ml-2">
                            {item.quantity} left
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="neu-surface rounded-2xl p-6">
                  <h2 className="font-display text-lg font-bold">Recent Stock Movements</h2>
                  <div className="mt-4 space-y-2 text-xs">
                    {dash.recent_movements.map((m: any) => (
                      <div key={m.id} className="flex justify-between rounded-xl bg-[var(--elevated)]/60 px-3.5 py-2">
                        <span className="truncate">{m.product_name}</span>
                        <span className={`font-mono-tech font-bold ${m.quantity_delta >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {m.quantity_delta >= 0 ? `+${m.quantity_delta}` : m.quantity_delta} (→ {m.quantity_after})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'products' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowAddProd((v) => !v)}
                  className="btn-accent-orange inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                >
                  <Plus className="h-4 w-4" /> Add Product
                </button>
              </div>

              {showAddProd && (
                <div className="neu-surface grid gap-3 rounded-2xl p-5 sm:grid-cols-3">
                  <input
                    placeholder="Product name *"
                    value={newProd.name}
                    onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
                    className="neu-inset rounded-xl px-3 py-2 text-sm"
                  />
                  <select
                    value={newProd.category_id}
                    onChange={(e) => setNewProd({ ...newProd, category_id: e.target.value })}
                    className="neu-inset rounded-xl px-3 py-2 text-sm"
                  >
                    <option value="">Select Category *</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                  <select
                    value={newProd.brand_id}
                    onChange={(e) => setNewProd({ ...newProd, brand_id: e.target.value })}
                    className="neu-inset rounded-xl px-3 py-2 text-sm"
                  >
                    <option value="">Select Brand</option>
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    placeholder="Price (₹) *"
                    value={newProd.price}
                    onChange={(e) => setNewProd({ ...newProd, price: e.target.value })}
                    className="neu-inset rounded-xl px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    placeholder="Initial Stock"
                    value={newProd.stock_quantity}
                    onChange={(e) => setNewProd({ ...newProd, stock_quantity: e.target.value })}
                    className="neu-inset rounded-xl px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleCreateProduct}
                    className="btn-accent-blue rounded-xl px-4 py-2 text-sm font-semibold"
                  >
                    Save Product
                  </button>
                </div>
              )}

              <div className="neu-surface overflow-x-auto rounded-2xl p-4">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead className="border-b border-[var(--border)] font-mono-tech text-xs uppercase text-[var(--text-secondary)]">
                    <tr>
                      <th className="p-3">Product</th>
                      <th className="p-3">Category</th>
                      <th className="p-3">Price</th>
                      <th className="p-3">Stock</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td className="p-3 font-medium">{p.name}</td>
                        <td className="p-3 text-xs text-[var(--text-secondary)]">{p.category?.name}</td>
                        <td className="p-3 font-mono-tech">{formatINR(p.price)}</td>
                        <td className="p-3 font-mono-tech">{p.stock_quantity}</td>
                        <td className="p-3">
                          <select
                            value={p.status}
                            onChange={(e) => handleProductStatus(p.id, e.target.value)}
                            className="neu-inset rounded-lg px-2 py-1 text-xs"
                          >
                            <option value="published">Published</option>
                            <option value="draft">Draft</option>
                            <option value="archived">Archived</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'categories' && (
            <div className="neu-surface overflow-x-auto rounded-2xl p-4">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--border)] font-mono-tech text-xs uppercase text-[var(--text-secondary)]">
                  <tr>
                    <th className="p-3">Name</th>
                    <th className="p-3">Slug</th>
                    <th className="p-3">Builder Slot</th>
                    <th className="p-3">Active</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {categories.map((c) => (
                    <tr key={c.id}>
                      <td className="p-3 font-medium">{c.name}</td>
                      <td className="p-3 font-mono-tech text-xs">{c.slug}</td>
                      <td className="p-3 font-mono-tech text-xs uppercase">{c.component_slot}</td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => handleToggleCategory(c.id)}
                          className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                            c.is_active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
                          }`}
                        >
                          {c.is_active ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'inventory' && (
            <div className="neu-surface overflow-x-auto rounded-2xl p-4">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="border-b border-[var(--border)] font-mono-tech text-xs uppercase text-[var(--text-secondary)]">
                  <tr>
                    <th className="p-3">Product</th>
                    <th className="p-3">SKU</th>
                    <th className="p-3">Available</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Quick Adjust</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {inventory.map((inv) => (
                    <tr key={inv.product_id}>
                      <td className="p-3 font-medium">{inv.name}</td>
                      <td className="p-3 font-mono-tech text-xs">{inv.sku}</td>
                      <td className="p-3 font-mono-tech font-bold">{inv.available_quantity}</td>
                      <td className="p-3 text-xs">{inv.availability_status}</td>
                      <td className="p-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleAdjustStock(inv.product_id, 5)}
                          className="neu-control rounded-lg px-2.5 py-1 font-mono-tech text-xs text-emerald-400"
                        >
                          +5
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdjustStock(inv.product_id, -1)}
                          className="neu-control rounded-lg px-2.5 py-1 font-mono-tech text-xs text-rose-400"
                        >
                          -1
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'history' && (
            <div className="neu-surface overflow-x-auto rounded-2xl p-4">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--border)] font-mono-tech text-xs uppercase text-[var(--text-secondary)]">
                  <tr>
                    <th className="p-3">Product</th>
                    <th className="p-3">Delta</th>
                    <th className="p-3">After</th>
                    <th className="p-3">Reason</th>
                    <th className="p-3">Actor</th>
                    <th className="p-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {movements.map((m) => (
                    <tr key={m.id}>
                      <td className="p-3 font-medium">{m.product_name}</td>
                      <td className="p-3 font-mono-tech">{m.quantity_delta}</td>
                      <td className="p-3 font-mono-tech">{m.quantity_after}</td>
                      <td className="p-3 text-xs">{m.reason}</td>
                      <td className="p-3 text-xs">{m.performed_by}</td>
                      <td className="p-3 text-xs text-[var(--text-secondary)]">{formatDate(m.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'users' && (
            <div className="neu-surface overflow-x-auto rounded-2xl p-4">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--border)] font-mono-tech text-xs uppercase text-[var(--text-secondary)]">
                  <tr>
                    <th className="p-3">Username</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">Role</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {staffUsers.map((u) => (
                    <tr key={u.id}>
                      <td className="p-3 font-medium">{u.username}</td>
                      <td className="p-3 text-xs">{u.email || '—'}</td>
                      <td className="p-3 font-mono-tech text-xs text-[var(--blue)]">{u.role}</td>
                      <td className="p-3 text-xs">{u.is_active ? 'Active' : 'Inactive'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'audit' && (
            <div className="neu-surface overflow-x-auto rounded-2xl p-4">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--border)] font-mono-tech text-xs uppercase text-[var(--text-secondary)]">
                  <tr>
                    <th className="p-3">Actor</th>
                    <th className="p-3">Action</th>
                    <th className="p-3">Summary</th>
                    <th className="p-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {auditLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="p-3 font-mono-tech text-xs">{l.actor}</td>
                      <td className="p-3 font-mono-tech text-xs text-[var(--orange)]">{l.action}</td>
                      <td className="p-3 text-xs">{l.summary}</td>
                      <td className="p-3 text-xs text-[var(--text-secondary)]">{formatDate(l.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
