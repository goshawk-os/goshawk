import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export interface KingfishToast {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
}

interface InitialImageInfo {
  id: string;
  title: string;
  url: string;
  width?: number;
  height?: number;
}

interface StubAppContextValue {
  isPhotopeaOpen: boolean;
  closePhotopeaStudio: () => void;
  photopeaWallpaper: InitialImageInfo | null;
  desktopShopTab: 'editor';
  setDesktopShopTab: (_tab: string) => void;
  showToast: (toast: Omit<KingfishToast, 'id'>) => void;
  theme: 'dark' | 'light' | 'passive';
  setTheme: (next: 'dark' | 'light' | 'passive') => void;
  toasts: KingfishToast[];
  dismissToast: (id: string) => void;
}

const StubAppContext = createContext<StubAppContextValue | null>(null);

function detectInitialTheme(): 'dark' | 'light' | 'passive' {
  try {
    const params = new URLSearchParams(window.location.search);
    const paramTheme = params.get('theme');
    if (paramTheme === 'light' || paramTheme === 'dark' || paramTheme === 'passive') {
      return paramTheme;
    }
    const saved = window.localStorage.getItem('kingfisher_theme');
    if (saved === 'light' || saved === 'dark' || saved === 'passive') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

function detectInitialImage(): InitialImageInfo | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    const name = params.get('name') || 'Opened Image';
    if (token && !name.toLowerCase().endsWith('.psd')) {
      const cleanTitle = name.replace(/\.[^.]+$/, '') || 'Opened Image';
      return {
        id: `initial-${token.slice(0, 12)}`,
        title: cleanTitle,
        url: `/api/initial-file?token=${encodeURIComponent(token)}`,
      };
    }
  } catch {
    // ignore URL errors
  }
  return null;
}

export const KingfisherContextProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<'dark' | 'light' | 'passive'>(detectInitialTheme);
  const [toasts, setToasts] = useState<KingfishToast[]>([]);
  const [initialImage] = useState<InitialImageInfo | null>(detectInitialImage);

  const setTheme = useCallback((next: 'dark' | 'light' | 'passive') => {
    setThemeState(next);
    try {
      window.localStorage.setItem('kingfisher_theme', next);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
    }
  }, [theme]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((toast: Omit<KingfishToast, 'id'>) => {
    const id = `kf-toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const value: StubAppContextValue = {
    isPhotopeaOpen: true,
    closePhotopeaStudio: () => window.close(),
    photopeaWallpaper: initialImage,
    desktopShopTab: 'editor',
    setDesktopShopTab: () => {},
    showToast,
    theme,
    setTheme,
    toasts,
    dismissToast,
  };

  return <StubAppContext.Provider value={value}>{children}</StubAppContext.Provider>;
};

export function useApp(): StubAppContextValue {
  const ctx = useContext(StubAppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside KingfisherContextProvider');
  }
  return ctx;
}
