import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { GoshawkUser } from './types';

const GOSHAWK_TOKEN_KEY = 'goshawk_os_auth_token_v1';
const GOSHAWK_USER_KEY = 'goshawk_os_auth_user_v1';

export interface GoshawkToast {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
}

interface GoshawkAuthContextValue {
  user: GoshawkUser | null;
  token: string | null;
  loading: boolean;
  hasAdmin: boolean;
  isAuthModalOpen: boolean;
  authModalTab: 'login' | 'signup';
  openAuthModal: (tab?: 'login' | 'signup') => void;
  closeAuthModal: () => void;
  setSession: (token: string, user: GoshawkUser) => void;
  updateUser: (user: GoshawkUser) => void;
  logout: () => void;
  toasts: GoshawkToast[];
  addToast: (type: GoshawkToast['type'], title: string, message?: string) => void;
  removeToast: (id: string) => void;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
}

const GoshawkAuthContext = createContext<GoshawkAuthContextValue | null>(null);

export const GoshawkAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem(GOSHAWK_TOKEN_KEY);
    } catch {
      return null;
    }
  });
  const [user, setUser] = useState<GoshawkUser | null>(() => {
    try {
      const raw = localStorage.getItem(GOSHAWK_USER_KEY);
      return raw ? (JSON.parse(raw) as GoshawkUser) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState<boolean>(Boolean(token));
  const [hasAdmin, setHasAdmin] = useState<boolean>(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'signup'>('login');
  const [toasts, setToasts] = useState<GoshawkToast[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (type: GoshawkToast['type'], title: string, message?: string) => {
      const id = `gt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, message }]);
      window.setTimeout(() => removeToast(id), 4500);
    },
    [removeToast]
  );

  const setSession = useCallback((nextToken: string, nextUser: GoshawkUser) => {
    setToken(nextToken);
    setUser(nextUser);
    try {
      localStorage.setItem(GOSHAWK_TOKEN_KEY, nextToken);
      localStorage.setItem(GOSHAWK_USER_KEY, JSON.stringify(nextUser));
    } catch {}
  }, []);

  const updateUser = useCallback((nextUser: GoshawkUser) => {
    setUser(nextUser);
    try {
      localStorage.setItem(GOSHAWK_USER_KEY, JSON.stringify(nextUser));
    } catch {}
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    try {
      localStorage.removeItem(GOSHAWK_TOKEN_KEY);
      localStorage.removeItem(GOSHAWK_USER_KEY);
    } catch {}
    addToast('info', 'Signed out', 'You have been signed out of your Goshawk OS account.');
  }, [addToast]);

  const authFetch = useCallback(
    (url: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers || {});
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      if (init.body && !headers.has('Content-Type') && typeof init.body === 'string') {
        headers.set('Content-Type', 'application/json');
      }
      return fetch(url, { ...init, headers });
    },
    [token]
  );

  useEffect(() => {
    let active = true;
    fetch('/api/goshawk-auth/bootstrap-status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data && typeof data.hasAdmin === 'boolean') {
          setHasAdmin(data.hasAdmin);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    fetch('/api/goshawk-auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.user) {
          setUser(data.user);
          try {
            localStorage.setItem(GOSHAWK_USER_KEY, JSON.stringify(data.user));
          } catch {}
        } else {
          setToken(null);
          setUser(null);
          try {
            localStorage.removeItem(GOSHAWK_TOKEN_KEY);
            localStorage.removeItem(GOSHAWK_USER_KEY);
          } catch {}
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const openAuthModal = useCallback((tab: 'login' | 'signup' = 'login') => {
    setAuthModalTab(tab);
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
  }, []);

  return (
    <GoshawkAuthContext.Provider
      value={{
        user,
        token,
        loading,
        hasAdmin,
        isAuthModalOpen,
        authModalTab,
        openAuthModal,
        closeAuthModal,
        setSession,
        updateUser,
        logout,
        toasts,
        addToast,
        removeToast,
        authFetch,
      }}
    >
      {children}
    </GoshawkAuthContext.Provider>
  );
};

export function useGoshawkAuth(): GoshawkAuthContextValue {
  const ctx = useContext(GoshawkAuthContext);
  if (!ctx) {
    throw new Error('useGoshawkAuth must be used inside GoshawkAuthProvider');
  }
  return ctx;
}
