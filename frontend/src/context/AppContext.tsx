import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { apiRequest } from '../lib/api';
import type { UserSession } from '../types';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface AppContextValue {
  user: UserSession;
  loadingUser: boolean;
  refreshUser: () => Promise<void>;
  addToCart: (productId: number, quantity?: number) => Promise<boolean>;
  toggleWishlist: (productId: number) => Promise<boolean | null>;
  toggleCompare: (productId: number) => Promise<boolean | null>;
  logout: () => Promise<void>;
  toasts: ToastMessage[];
  pushToast: (type: ToastMessage['type'], message: string) => void;
  dismissToast: (id: string) => void;
}

const DEFAULT_USER: UserSession = {
  is_authenticated: false,
  role: 'guest',
  is_owner: false,
  is_manager: false,
  can_access_portal: false,
  cart_count: 0,
  wishlist_count: 0,
  compare_count: 0,
};

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserSession>(DEFAULT_USER);
  const [loadingUser, setLoadingUser] = useState(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((type: ToastMessage['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiRequest<UserSession>('/api/auth/me/');
      setUser(data);
    } catch {
      setUser(DEFAULT_USER);
    } finally {
      setLoadingUser(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const addToCart = useCallback(
    async (productId: number, quantity = 1) => {
      try {
        const res = await apiRequest<any>('/api/cart/update/', {
          method: 'POST',
          body: JSON.stringify({ product_id: productId, action: 'add', quantity }),
        });
        setUser((prev) => ({ ...prev, cart_count: res.total_items ?? prev.cart_count }));
        pushToast('success', res.message || 'Added to cart.');
        return true;
      } catch (err: any) {
        pushToast('error', err.message || 'Could not add item to cart.');
        return false;
      }
    },
    [pushToast]
  );

  const toggleWishlist = useCallback(
    async (productId: number) => {
      if (!user.is_authenticated) {
        pushToast('info', 'Please sign in to save items to your wishlist.');
        return null;
      }
      try {
        const res = await apiRequest<any>(`/api/wishlist/toggle/${productId}/`, {
          method: 'POST',
        });
        setUser((prev) => ({ ...prev, wishlist_count: res.wishlist_count }));
        pushToast('success', res.message);
        return Boolean(res.in_wishlist);
      } catch (err: any) {
        pushToast('error', err.message || 'Could not update wishlist.');
        return null;
      }
    },
    [user.is_authenticated, pushToast]
  );

  const toggleCompare = useCallback(
    async (productId: number) => {
      try {
        const res = await apiRequest<any>(`/api/compare/toggle/${productId}/`, {
          method: 'POST',
        });
        setUser((prev) => ({ ...prev, compare_count: res.compare_count }));
        pushToast('info', res.message);
        return Boolean(res.in_compare);
      } catch (err: any) {
        pushToast('error', err.message || 'Comparison limit reached (max 4).');
        return null;
      }
    },
    [pushToast]
  );

  const logout = useCallback(async () => {
    await apiRequest('/api/auth/logout/', { method: 'POST' });
    await refreshUser();
    pushToast('info', 'Signed out.');
  }, [refreshUser, pushToast]);

  return (
    <AppContext.Provider
      value={{
        user,
        loadingUser,
        refreshUser,
        addToCart,
        toggleWishlist,
        toggleCompare,
        logout,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
