import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Download,
  Menu,
  X,
  User,
  Shield,
  LogOut,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  ChevronDown,
} from 'lucide-react';
import { GoshawkAuthProvider, useGoshawkAuth } from './GoshawkAuthContext';
import { GoshawkAuthModal } from './GoshawkAuthModal';
import { GoshawkHomePage } from './GoshawkHomePage';
import { GoshawkDownloadPage } from './GoshawkDownloadPage';
import { GoshawkInstallPage } from './GoshawkInstallPage';
import { GoshawkFeaturesPage } from './GoshawkFeaturesPage';
import { GoshawkFaqPage } from './GoshawkFaqPage';
import { GoshawkForumPage } from './GoshawkForumPage';
import { GoshawkAccountPage } from './GoshawkAccountPage';
import {
  buildGoshawkPath,
  parseGoshawkRoute,
  type GoshawkPageId,
  type GoshawkReleaseInfo,
} from './types';

const DEFAULT_RELEASE_INFO: GoshawkReleaseInfo = {
  version: '1.0',
  codename: 'Goshawk',
  architecture: 'Standard 64-bit PCs & Laptops',
  desktop: 'Goshawk Desktop',
  kernel: 'Fast Everyday & Gaming Edition',
  isoFilename: 'GoshawkOS-1.0-x86_64.iso',
  r2MirrorHost: 'Fast Direct Mirror',
  r2IsoUrl: '/download/goshawk',
  r2TorrentUrl: '/download/goshawk.torrent',
  r2Sha256Url: '/download/goshawk.sha256',
  pauseState: {
    paused: false,
    title: 'New Goshawk OS Download Updating',
    message:
      'A fresh Goshawk OS download is currently being uploaded. Please check back in a few minutes.',
    estimatedReturn: '10–20 minutes',
  },
};

const NAV_ITEMS: Array<{ id: GoshawkPageId; label: string }> = [
  { id: 'home', label: 'Overview' },
  { id: 'features', label: 'Features' },
  { id: 'install', label: 'Easy Setup' },
  { id: 'faqs', label: 'FAQs' },
  { id: 'forum', label: 'Help Forum' },
];

const PAGE_TITLES: Record<GoshawkPageId, string> = {
  home: 'Goshawk OS — Fast, Simple PC Operating System for Everyone',
  download: 'Download Goshawk OS — Free & Easy Setup for PCs and Laptops',
  install: 'How to Install Goshawk OS — Simple Step-by-Step Guide',
  features: 'Goshawk OS Features — Simple Apps, Settings & Everyday Ease',
  faqs: 'Goshawk OS FAQs — Plain-English Answers for Everyday Users',
  forum: 'Goshawk OS Help Forum — Friendly Community Support',
  account: 'Goshawk OS Account',
};

const GoshawkSiteInner: React.FC = () => {
  const { user, openAuthModal, logout, toasts, removeToast } = useGoshawkAuth();

  const initialRoute =
    typeof window !== 'undefined'
      ? parseGoshawkRoute(window.location.pathname)
      : { page: 'home' as GoshawkPageId, threadId: null };

  const [activePage, setActivePage] = useState<GoshawkPageId>(initialRoute.page);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(initialRoute.threadId);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [releaseInfo, setReleaseInfo] = useState<GoshawkReleaseInfo>(DEFAULT_RELEASE_INFO);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/goshawk/release-info')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data && data.r2IsoUrl) {
          setReleaseInfo((prev) => ({ ...prev, ...data }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseGoshawkRoute(window.location.pathname);
      setActivePage(parsed.page);
      setActiveThreadId(parsed.threadId);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    document.title = PAGE_TITLES[activePage] || PAGE_TITLES.home;
  }, [activePage]);

  useEffect(() => {
    const iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    const prevHref = iconLink?.getAttribute('href') || null;
    if (iconLink) {
      iconLink.setAttribute('href', '/goshawk-favicon.png?v=2');
    } else {
      const created = document.createElement('link');
      created.rel = 'icon';
      created.type = 'image/png';
      created.href = '/goshawk-favicon.png?v=2';
      document.head.appendChild(created);
    }
    return () => {
      if (iconLink && prevHref) {
        iconLink.setAttribute('href', prevHref);
      }
    };
  }, []);

  const navigate = useCallback((page: GoshawkPageId, threadId: string | null = null) => {
    setActivePage(page);
    setActiveThreadId(page === 'forum' ? threadId : null);
    setMobileNavOpen(false);
    setAccountMenuOpen(false);
    if (typeof window !== 'undefined') {
      const targetPath = buildGoshawkPath(page, page === 'forum' ? threadId : null);
      const searchSuffix =
        window.location.search && window.location.search.toLowerCase().includes('site=goshawk')
          ? window.location.search
          : '';
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, '', `${targetPath}${searchSuffix}`);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  return (
    <div className="dark-immersion-scope goshawk-site-root min-h-screen flex flex-col bg-[#090C12] text-[#F1F5F9]">
      {/* Temporary Early Development Warning Banner */}
      <div
        role="alert"
        className="w-full border-b border-amber-400/30 bg-amber-500/15 text-amber-100"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-2.5 flex items-center justify-center gap-2.5 text-center text-[13px] leading-snug">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          <p>
            <span className="font-semibold text-amber-300">Early Development Notice:</span>{' '}
            Goshawk OS is currently in early development and should not be used in a production
            environment.
          </p>
        </div>
      </div>

      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-50 h-[78px] border-b border-white/[0.08] bg-[#090C12]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="inline-flex items-center gap-3 shrink-0 cursor-pointer focus:outline-none group"
            aria-label="Goshawk OS Home"
          >
            <img
              src="/goshawk-launcher-button.png?v=2"
              alt="Goshawk OS"
              className="h-12 sm:h-[54px] w-auto object-contain select-none drop-shadow-[0_2px_10px_rgba(56,189,248,0.28)] transition-transform duration-200 group-hover:scale-105"
            />
            <span className="goshawk-display inline-flex items-baseline gap-1.5 text-[22px] sm:text-[26px] font-extrabold tracking-[-0.01em] leading-none whitespace-nowrap">
              <span className="text-white">Goshawk</span>
              <span className="text-[#38BDF8]">OS</span>
            </span>
          </button>

          {/* Zone 2: Clean Single-Row Navigation */}
          <nav
            aria-label="Goshawk OS primary navigation"
            className="hidden md:flex items-center gap-7"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`relative py-1 text-[14px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive ? 'text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute left-0 right-0 -bottom-[28px] h-[2px] bg-[#0A84FF]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Account + Primary Download CTA */}
          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <div className="relative" ref={accountMenuRef}>
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                  className="hidden sm:inline-flex items-center gap-2 px-3 py-2 rounded-lg text-[13px] font-medium text-slate-200 hover:text-white hover:bg-white/[0.06] whitespace-nowrap cursor-pointer transition-colors"
                >
                  <User className="w-3.5 h-3.5 text-[#409CFF]" />
                  <span className="max-w-[110px] truncate">{user.name}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                </button>

                {accountMenuOpen && (
                  <div className="absolute right-0 mt-2 w-52 rounded-xl border border-white/[0.12] bg-[#111620] shadow-2xl py-1.5 z-50">
                    <div className="px-3.5 py-2 border-b border-white/[0.08]">
                      <div className="text-[13px] font-semibold text-white truncate">
                        {user.name}
                      </div>
                      <div className="text-[11px] text-slate-400 capitalize">{user.role}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('account')}
                      className="w-full px-3.5 py-2 text-left text-[13px] text-slate-200 hover:bg-white/[0.06] hover:text-white flex items-center gap-2 cursor-pointer"
                    >
                      {user.role === 'admin' || user.role === 'moderator' ? (
                        <Shield className="w-3.5 h-3.5 text-[#409CFF]" />
                      ) : (
                        <User className="w-3.5 h-3.5 text-slate-400" />
                      )}
                      <span>
                        {user.role === 'admin' || user.role === 'moderator'
                          ? 'Account & Staff Panel'
                          : 'My Account'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        logout();
                      }}
                      className="w-full px-3.5 py-2 text-left text-[13px] text-slate-300 hover:bg-white/[0.06] hover:text-white flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5 text-slate-400" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="hidden sm:inline-flex items-center px-3 py-2 rounded-lg text-[13px] font-medium text-slate-300 hover:text-white whitespace-nowrap cursor-pointer transition-colors"
              >
                Sign In
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate('download')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0A84FF] hover:bg-[#2B96FF] text-white text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              className="md:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.08] cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="md:hidden border-b border-white/[0.08] bg-[#0D1119] px-5 py-4 space-y-1">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-lg text-[15px] font-medium cursor-pointer ${
                  activePage === item.id
                    ? 'bg-[#162033] text-white'
                    : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 mt-2 border-t border-white/[0.08]">
              {user ? (
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => navigate('account')}
                    className="w-full text-left px-3.5 py-2.5 rounded-lg text-[15px] font-medium text-slate-200 hover:bg-white/[0.05] cursor-pointer"
                  >
                    {user.name} ({user.role}) — Account
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileNavOpen(false);
                      logout();
                    }}
                    className="w-full text-left px-3.5 py-2.5 rounded-lg text-[14px] text-slate-400 hover:text-white cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileNavOpen(false);
                      openAuthModal('login');
                    }}
                    className="flex-1 py-2.5 rounded-lg bg-white/[0.07] text-white text-[14px] font-semibold cursor-pointer"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileNavOpen(false);
                      openAuthModal('signup');
                    }}
                    className="flex-1 py-2.5 rounded-lg bg-[#0A84FF] text-white text-[14px] font-semibold cursor-pointer"
                  >
                    Create Account
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main View */}
      <main className="flex-1 w-full">
        {activePage === 'home' && (
          <GoshawkHomePage releaseInfo={releaseInfo} onNavigate={navigate} />
        )}
        {activePage === 'download' && (
          <GoshawkDownloadPage releaseInfo={releaseInfo} onNavigate={navigate} />
        )}
        {activePage === 'install' && (
          <GoshawkInstallPage releaseInfo={releaseInfo} onNavigate={navigate} />
        )}
        {activePage === 'features' && <GoshawkFeaturesPage onNavigate={navigate} />}
        {activePage === 'faqs' && <GoshawkFaqPage onNavigate={navigate} />}
        {activePage === 'forum' && (
          <GoshawkForumPage
            activeThreadId={activeThreadId}
            onSelectThread={(id) => navigate('forum', id)}
          />
        )}
        {activePage === 'account' && <GoshawkAccountPage />}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-white/[0.08] bg-[#070A0F]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
            <div className="md:col-span-5 space-y-3">
              <div className="inline-flex items-center gap-3">
                <img
                  src="/goshawk-launcher-button.png?v=2"
                  alt="Goshawk OS"
                  className="h-11 w-auto object-contain"
                />
                <span className="goshawk-display inline-flex items-baseline gap-1.5 text-[20px] font-extrabold tracking-[-0.01em] leading-none">
                  <span className="text-white">Goshawk</span>
                  <span className="text-[#38BDF8]">OS</span>
                </span>
                <span className="text-[13px] text-slate-500">· goshawk-os.com</span>
              </div>
              <p className="text-[14px] leading-[1.6] text-slate-400 max-w-sm">
                A fast, simple, and free desktop system built for everyday PC users — with easy
                setup, one-click apps, and no typed commands ever needed.
              </p>
            </div>

            <div className="md:col-span-2 space-y-2.5 text-[14px]">
              <div className="text-[12px] font-semibold text-slate-500">Download</div>
              <div className="flex flex-col gap-2 text-slate-400">
                <a href={releaseInfo.r2IsoUrl} className="hover:text-white transition-colors">
                  Direct Download
                </a>
                <a href={releaseInfo.r2TorrentUrl} className="hover:text-white transition-colors">
                  Torrent Download
                </a>
                <button
                  type="button"
                  onClick={() => navigate('download')}
                  className="text-left hover:text-white transition-colors cursor-pointer"
                >
                  Guided USB Maker
                </button>
              </div>
            </div>

            <div className="md:col-span-2 space-y-2.5 text-[14px]">
              <div className="text-[12px] font-semibold text-slate-500">Guides</div>
              <div className="flex flex-col gap-2 text-slate-400">
                <button
                  type="button"
                  onClick={() => navigate('install')}
                  className="text-left hover:text-white transition-colors cursor-pointer"
                >
                  Easy Setup Guide
                </button>
                <button
                  type="button"
                  onClick={() => navigate('features')}
                  className="text-left hover:text-white transition-colors cursor-pointer"
                >
                  Everyday Features
                </button>
                <button
                  type="button"
                  onClick={() => navigate('faqs')}
                  className="text-left hover:text-white transition-colors cursor-pointer"
                >
                  Common Questions
                </button>
              </div>
            </div>

            <div className="md:col-span-3 space-y-2.5 text-[14px]">
              <div className="text-[12px] font-semibold text-slate-500">Community</div>
              <div className="flex flex-col gap-2 text-slate-400">
                <button
                  type="button"
                  onClick={() => navigate('forum')}
                  className="text-left hover:text-white transition-colors cursor-pointer"
                >
                  Friendly Help Forum
                </button>
                <button
                  type="button"
                  onClick={() => navigate('forum', 'kft-release-1-0-notes')}
                  className="text-left hover:text-white transition-colors cursor-pointer"
                >
                  What&apos;s New
                </button>
                <button
                  type="button"
                  onClick={() => (user ? navigate('account') : openAuthModal('signup'))}
                  className="text-left hover:text-white transition-colors cursor-pointer"
                >
                  {user ? 'My Account' : 'Sign In / Create Account'}
                </button>
              </div>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3 text-[12px] text-slate-500">
            <span>© {new Date().getFullYear()} Goshawk OS · goshawk-os.com</span>
            <span>Goshawk OS {releaseInfo.version} · Free for Desktop &amp; Laptop PCs</span>
          </div>
        </div>
      </footer>

      {/* Isolated Goshawk OS Auth Modal */}
      <GoshawkAuthModal />

      {/* Isolated Goshawk OS Toast Notifications */}
      <div className="fixed bottom-4 right-4 z-[180] flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto p-3.5 rounded-xl bg-[#111620] border border-white/[0.14] shadow-2xl flex items-start gap-3"
          >
            {toast.type === 'success' && (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            )}
            {toast.type === 'error' && (
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            )}
            {toast.type === 'warning' && (
              <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            )}
            {toast.type === 'info' && <Info className="w-5 h-5 text-[#0A84FF] shrink-0 mt-0.5" />}
            <div className="flex-1">
              <h4 className="text-[13px] font-semibold text-white">{toast.title}</h4>
              {toast.message && (
                <p className="text-[12px] text-slate-400 mt-0.5 leading-relaxed">{toast.message}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="text-slate-400 hover:text-white cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export const GoshawkSiteShell: React.FC = () => (
  <GoshawkAuthProvider>
    <GoshawkSiteInner />
  </GoshawkAuthProvider>
);
