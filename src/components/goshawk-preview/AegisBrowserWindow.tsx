import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  EyeOff,
  Globe,
  Layout,
  Lock,
  Palette,
  Plus,
  Power,
  Puzzle,
  RefreshCw,
  RotateCw,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { STEAM_GAMES, type SimTheme } from './types';

type AegisLayoutMode = 'minimal' | 'oneline' | 'vertical';
type BookmarksBarMode = 'always' | 'newtab' | 'hidden';
type FirewallPolicy = 'offline' | 'allowlist' | 'trusted';
type SettingsSection =
  | 'general'
  | 'appearance'
  | 'privacy'
  | 'extensions'
  | 'firewall'
  | 'bookmarks';
type AegisPageKind =
  | 'newtab'
  | 'goshawk'
  | 'technews'
  | 'archwiki'
  | 'protondb'
  | 'search'
  | 'settings';

interface AegisTab {
  id: string;
  title: string;
  url: string;
  kind: AegisPageKind;
  query?: string;
}

interface AegisBookmark {
  id: string;
  title: string;
  url: string;
  kind: Exclude<AegisPageKind, 'newtab' | 'settings'>;
  query?: string;
}

interface FirewallExtension {
  id: string;
  name: string;
  version: string;
  builtIn?: boolean;
  enabled: boolean;
  allowInIncognito: boolean;
  requestedScope: string;
  policy: FirewallPolicy;
  allowlist: string;
}

interface SearchEngineOption {
  id: string;
  name: string;
  alias: string;
  domain: string;
  summary: string;
}

interface WallpaperOption {
  url: string;
  title: string;
}

interface AegisBrowserWindowProps {
  simTheme: SimTheme;
  onSelectSimTheme: (theme: SimTheme) => void;
  wallpaperChoices: WallpaperOption[];
  onApplyWallpaper: (url: string, title: string) => void;
  onOpenCondor: () => void;
  onShowToast: (msg: string) => void;
}

interface AegisPalette {
  label: string;
  isDark: boolean;
  isCoast: boolean;
  bg: string;
  bgAlt: string;
  surface: string;
  surfaceHover: string;
  surfaceActive: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  flame: string;
  radius: string;
}

const AEGIS_PALETTES: Record<SimTheme, AegisPalette> = {
  dark: {
    label: 'Goshawk Dark',
    isDark: true,
    isCoast: false,
    bg: '#090C12',
    bgAlt: '#0E131D',
    surface: '#131926',
    surfaceHover: '#1A2233',
    surfaceActive: '#1E293E',
    border: 'rgba(148, 163, 184, 0.16)',
    borderStrong: 'rgba(148, 163, 184, 0.28)',
    text: '#F1F5F9',
    textMuted: '#94A3B8',
    accent: '#0084FF',
    accentSoft: 'rgba(0, 132, 255, 0.18)',
    flame: '#F59E0B',
    radius: '8px',
  },
  light: {
    label: 'Soft Dove Light',
    isDark: false,
    isCoast: false,
    bg: '#EDF1F7',
    bgAlt: '#E3E9F3',
    surface: '#FFFFFF',
    surfaceHover: '#F4F7FC',
    surfaceActive: '#FFFFFF',
    border: 'rgba(15, 23, 42, 0.11)',
    borderStrong: 'rgba(15, 23, 42, 0.22)',
    text: '#0F172A',
    textMuted: '#475569',
    accent: '#0066CC',
    accentSoft: 'rgba(0, 102, 204, 0.12)',
    flame: '#D97706',
    radius: '8px',
  },
  'coast-dark': {
    label: 'Coast Dark',
    isDark: true,
    isCoast: true,
    bg: '#14161D',
    bgAlt: '#1A1D26',
    surface: '#222632',
    surfaceHover: '#2A2F3D',
    surfaceActive: '#2E3444',
    border: 'rgba(255, 255, 255, 0.11)',
    borderStrong: 'rgba(255, 255, 255, 0.22)',
    text: '#F5F7FA',
    textMuted: '#9BA3B4',
    accent: '#0A84FF',
    accentSoft: 'rgba(10, 132, 255, 0.20)',
    flame: '#FF9F0A',
    radius: '9px',
  },
  'coast-light': {
    label: 'Coast Light',
    isDark: false,
    isCoast: true,
    bg: '#ECEEF3',
    bgAlt: '#E2E6EE',
    surface: '#FFFFFF',
    surfaceHover: '#F5F6FA',
    surfaceActive: '#FFFFFF',
    border: 'rgba(15, 23, 42, 0.10)',
    borderStrong: 'rgba(15, 23, 42, 0.20)',
    text: '#111827',
    textMuted: '#4B5563',
    accent: '#007AFF',
    accentSoft: 'rgba(0, 122, 255, 0.13)',
    flame: '#D97706',
    radius: '9px',
  },
};

const INCOGNITO_PALETTE: AegisPalette = {
  label: 'Aegis Incognito',
  isDark: true,
  isCoast: false,
  bg: '#100D18',
  bgAlt: '#161124',
  surface: '#1D1630',
  surfaceHover: '#251D3D',
  surfaceActive: '#2B2246',
  border: 'rgba(196, 181, 253, 0.16)',
  borderStrong: 'rgba(196, 181, 253, 0.30)',
  text: '#F5F3FF',
  textMuted: '#B8AED6',
  accent: '#9D7BFF',
  accentSoft: 'rgba(157, 123, 255, 0.22)',
  flame: '#C084FC',
  radius: '8px',
};

const PRIVACY_ENGINES: SearchEngineOption[] = [
  {
    id: 'duckduckgo',
    name: 'DuckDuckGo',
    alias: '@ddg',
    domain: 'duckduckgo.com',
    summary: 'Private search with zero tracking',
  },
  {
    id: 'startpage',
    name: 'Startpage',
    alias: '@sp',
    domain: 'startpage.com',
    summary: 'Private results without profiling',
  },
  {
    id: 'brave',
    name: 'Brave Search',
    alias: '@br',
    domain: 'search.brave.com',
    summary: 'Independent privacy-preserving index',
  },
  {
    id: 'qwant',
    name: 'Qwant',
    alias: '@qw',
    domain: 'qwant.com',
    summary: 'European privacy-respecting search',
  },
  {
    id: 'searxng',
    name: 'SearXNG',
    alias: '@sx',
    domain: 'searx.be',
    summary: 'Open-source privacy metasearch',
  },
  {
    id: 'mojeek',
    name: 'Mojeek',
    alias: '@mj',
    domain: 'mojeek.com',
    summary: 'Independent no-tracking crawler',
  },
];

const SITE_TRACKER_MAP: Record<AegisPageKind, { host: string; trackers: string[]; count: number }> = {
  newtab: { host: 'aegis://newtab', trackers: [], count: 0 },
  settings: { host: 'aegis://settings', trackers: [], count: 0 },
  goshawk: { host: 'goshawk-os.com', trackers: [], count: 0 },
  technews: {
    host: 'linuxdispatch.org',
    trackers: [
      'doubleclick.net (ad network)',
      'googletagmanager.com (analytics)',
      'connect.facebook.net (pixel)',
      'scorecardresearch.com (beacon)',
      'taboola.com (sponsored feed)',
    ],
    count: 14,
  },
  archwiki: { host: 'wiki.archlinux.org', trackers: [], count: 0 },
  protondb: {
    host: 'protondb.com',
    trackers: ['plausible.io (telemetry script)', 'cloudflareinsights.com (beacon)'],
    count: 3,
  },
  search: { host: 'private-search', trackers: [], count: 0 },
};

const INITIAL_EXTENSIONS: FirewallExtension[] = [
  {
    id: 'uBlock0@raymondhill.net',
    name: 'uBlock Origin',
    version: '1.62.0',
    builtIn: true,
    enabled: true,
    allowInIncognito: true,
    requestedScope: 'Filter lists & content blocking',
    policy: 'trusted',
    allowlist: '',
  },
  {
    id: 'addon@darkreader.org',
    name: 'Dark Reader',
    version: '4.9.98',
    enabled: true,
    allowInIncognito: false,
    requestedScope: 'All websites (local CSS only)',
    policy: 'offline',
    allowlist: '',
  },
  {
    id: '{446900e4-71c2-419f-a6a7-df9c091e268b}',
    name: 'Bitwarden Vault',
    version: '2025.1.2',
    enabled: true,
    allowInIncognito: true,
    requestedScope: 'Password sync API',
    policy: 'allowlist',
    allowlist: 'vault.bitwarden.com, identity.bitwarden.com',
  },
  {
    id: 'video-helper@community.ext',
    name: 'Media Grabber',
    version: '2.4.1',
    enabled: true,
    allowInIncognito: false,
    requestedScope: 'All URLs + background beacons',
    policy: 'offline',
    allowlist: '',
  },
];

const INITIAL_BOOKMARKS: AegisBookmark[] = [
  {
    id: 'bm-goshawk',
    title: 'Goshawk OS',
    url: 'https://goshawk-os.com',
    kind: 'goshawk',
  },
  {
    id: 'bm-news',
    title: 'Linux Dispatch',
    url: 'https://linuxdispatch.org/kde-plasma-6-wayland',
    kind: 'technews',
  },
  {
    id: 'bm-arch',
    title: 'ArchWiki Privacy',
    url: 'https://wiki.archlinux.org/title/Firefox/Privacy',
    kind: 'archwiki',
  },
  {
    id: 'bm-proton',
    title: 'ProtonDB',
    url: 'https://www.protondb.com',
    kind: 'protondb',
  },
];

const INITIAL_NORMAL_TABS: AegisTab[] = [
  {
    id: 'tab-new',
    title: 'New Tab',
    url: 'aegis://newtab',
    kind: 'newtab',
  },
  {
    id: 'tab-goshawk',
    title: 'Goshawk OS',
    url: 'https://goshawk-os.com',
    kind: 'goshawk',
  },
  {
    id: 'tab-news',
    title: 'Linux Dispatch',
    url: 'https://linuxdispatch.org/kde-plasma-6-wayland',
    kind: 'technews',
  },
];

const makeInitialIncognitoTabs = (): AegisTab[] => [
  {
    id: 'incog-tab-1',
    title: 'Incognito',
    url: 'aegis://incognito',
    kind: 'newtab',
  },
];

export const AegisBrowserWindow: React.FC<AegisBrowserWindowProps> = ({
  simTheme,
  onSelectSimTheme,
  wallpaperChoices,
  onApplyWallpaper,
  onOpenCondor,
  onShowToast,
}) => {
  const [incognitoMode, setIncognitoMode] = useState<boolean>(false);
  const basePalette = AEGIS_PALETTES[simTheme];
  const palette = incognitoMode ? INCOGNITO_PALETTE : basePalette;

  // Separate tab sessions for Normal vs Incognito
  const [normalTabs, setNormalTabs] = useState<AegisTab[]>(INITIAL_NORMAL_TABS);
  const [normalActiveTabId, setNormalActiveTabId] = useState<string>('tab-new');
  const [incognitoTabs, setIncognitoTabs] = useState<AegisTab[]>(makeInitialIncognitoTabs);
  const [incognitoActiveTabId, setIncognitoActiveTabId] = useState<string>('incog-tab-1');

  const tabs = incognitoMode ? incognitoTabs : normalTabs;
  const activeTabId = incognitoMode ? incognitoActiveTabId : normalActiveTabId;
  const setTabs = incognitoMode ? setIncognitoTabs : setNormalTabs;
  const setActiveTabId = incognitoMode ? setIncognitoActiveTabId : setNormalActiveTabId;

  // Layout, Bookmarks & UI State
  const [layoutMode, setLayoutMode] = useState<AegisLayoutMode>('minimal');
  const [bookmarksBarMode, setBookmarksBarMode] = useState<BookmarksBarMode>('always');
  const [bookmarks, setBookmarks] = useState<AegisBookmark[]>(INITIAL_BOOKMARKS);
  const [newBmTitle, setNewBmTitle] = useState('');
  const [newBmUrl, setNewBmUrl] = useState('');

  const [ublockOpen, setUblockOpen] = useState(false);
  const [engineMenuOpen, setEngineMenuOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('general');

  // Navigation & Search State
  const [selectedEngineId, setSelectedEngineId] = useState<string>('duckduckgo');
  const [urlInput, setUrlInput] = useState<string>('aegis://newtab');
  const [newTabQuery, setNewTabQuery] = useState<string>('');
  const [reloading, setReloading] = useState(false);

  // Privacy, Extensions, Firewall & Updater State
  const [ublockDisabledHosts, setUblockDisabledHosts] = useState<string[]>([]);
  const [fingerprintMode, setFingerprintMode] = useState<'balanced' | 'strict' | 'off'>('balanced');
  const [disableWebgl, setDisableWebgl] = useState<boolean>(false);
  const [httpsOnly, setHttpsOnly] = useState<boolean>(true);
  const [cookieIsolation, setCookieIsolation] = useState<boolean>(true);
  const [webrtcShield, setWebrtcShield] = useState<boolean>(true);
  const [ramCache, setRamCache] = useState<boolean>(true);
  const [autoUpdateCheck, setAutoUpdateCheck] = useState<boolean>(true);
  const [quarantineNewExt, setQuarantineNewExt] = useState<boolean>(true);
  const [extensions, setExtensions] = useState<FirewallExtension[]>(INITIAL_EXTENSIONS);

  const [updateState, setUpdateState] = useState<'idle' | 'checking' | 'current'>('idle');
  const [lastCheckedLabel, setLastCheckedLabel] = useState<string>('Auto-check every 24h');

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) || tabs[0],
    [tabs, activeTabId]
  );

  const activeEngine = useMemo(
    () => PRIVACY_ENGINES.find((e) => e.id === selectedEngineId) || PRIVACY_ENGINES[0],
    [selectedEngineId]
  );

  const ublockExt = extensions.find((e) => e.id === 'uBlock0@raymondhill.net');
  const ublockActiveGlobally = Boolean(
    ublockExt?.enabled && (!incognitoMode || ublockExt?.allowInIncognito)
  );
  const siteMeta = SITE_TRACKER_MAP[activeTab.kind];
  const isUblockEnabledForSite =
    ublockActiveGlobally && !ublockDisabledHosts.includes(siteMeta.host);
  const blockedCount = isUblockEnabledForSite ? siteMeta.count : 0;

  const isCurrentPageBookmarked = useMemo(
    () =>
      activeTab.kind !== 'newtab' &&
      activeTab.kind !== 'settings' &&
      bookmarks.some((b) => b.url === activeTab.url),
    [activeTab, bookmarks]
  );

  const showBookmarksBar =
    bookmarksBarMode === 'always' ||
    (bookmarksBarMode === 'newtab' && activeTab.kind === 'newtab');

  const firewallCounts = useMemo(() => {
    let offline = 0;
    let allowlist = 0;
    let trusted = 0;
    for (const ext of extensions) {
      if (ext.policy === 'offline') offline += 1;
      else if (ext.policy === 'allowlist') allowlist += 1;
      else trusted += 1;
    }
    return { offline, allowlist, trusted };
  }, [extensions]);

  const selectTab = (tab: AegisTab) => {
    setActiveTabId(tab.id);
    setUrlInput(tab.url);
    setUblockOpen(false);
    setEngineMenuOpen(false);
  };

  const navigateActiveTab = (
    kind: AegisPageKind,
    opts?: { title?: string; url?: string; query?: string }
  ) => {
    const newtabUrl = incognitoMode ? 'aegis://incognito' : 'aegis://newtab';
    const newtabTitle = incognitoMode ? 'Incognito' : 'New Tab';
    const defaults: Record<AegisPageKind, { title: string; url: string }> = {
      newtab: { title: newtabTitle, url: newtabUrl },
      settings: { title: 'Settings', url: 'aegis://settings' },
      goshawk: { title: 'Goshawk OS', url: 'https://goshawk-os.com' },
      technews: { title: 'Linux Dispatch', url: 'https://linuxdispatch.org/kde-plasma-6-wayland' },
      archwiki: {
        title: 'ArchWiki Privacy',
        url: 'https://wiki.archlinux.org/title/Firefox/Privacy',
      },
      protondb: { title: 'ProtonDB', url: 'https://www.protondb.com' },
      search: {
        title: `${opts?.query || 'Search'} — ${activeEngine.name}`,
        url: `https://${activeEngine.domain}/?q=${encodeURIComponent(opts?.query || '')}`,
      },
    };
    const nextTitle = opts?.title || defaults[kind].title;
    const nextUrl = opts?.url || defaults[kind].url;

    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTab.id
          ? { ...t, kind, title: nextTitle, url: nextUrl, query: opts?.query }
          : t
      )
    );
    setUrlInput(nextUrl);
    setUblockOpen(false);
    setEngineMenuOpen(false);
  };

  const openSettingsTab = (section?: SettingsSection) => {
    if (section) setSettingsSection(section);
    setUblockOpen(false);
    setEngineMenuOpen(false);
    const existing = tabs.find((t) => t.kind === 'settings');
    if (existing) {
      selectTab(existing);
      return;
    }
    const id = `tab-settings-${Date.now()}`;
    const tab: AegisTab = {
      id,
      title: 'Settings',
      url: 'aegis://settings',
      kind: 'settings',
    };
    setTabs((prev) => [...prev, tab]);
    setActiveTabId(id);
    setUrlInput('aegis://settings');
  };

  const handleCreateTab = () => {
    const id = `tab-${Date.now()}`;
    const url = incognitoMode ? 'aegis://incognito' : 'aegis://newtab';
    const title = incognitoMode ? 'Incognito' : 'New Tab';
    const nextTab: AegisTab = { id, title, url, kind: 'newtab' };
    setTabs((prev) => [...prev, nextTab]);
    setActiveTabId(id);
    setUrlInput(url);
    setUblockOpen(false);
    setEngineMenuOpen(false);
  };

  const handleCloseTab = (id: string) => {
    if (tabs.length <= 1) {
      navigateActiveTab('newtab');
      return;
    }
    const idx = tabs.findIndex((t) => t.id === id);
    const nextTabs = tabs.filter((t) => t.id !== id);
    setTabs(nextTabs);
    if (activeTabId === id) {
      const fallback = nextTabs[Math.max(0, idx - 1)] || nextTabs[0];
      setActiveTabId(fallback.id);
      setUrlInput(fallback.url);
    }
  };

  const toggleIncognitoMode = () => {
    setUblockOpen(false);
    setEngineMenuOpen(false);
    if (!incognitoMode) {
      const fresh = makeInitialIncognitoTabs();
      setIncognitoTabs(fresh);
      setIncognitoActiveTabId(fresh[0].id);
      setIncognitoMode(true);
      setUrlInput(fresh[0].url);
      onShowToast('Aegis Incognito active — zero history or cookies saved');
    } else {
      setIncognitoMode(false);
      setIncognitoTabs(makeInitialIncognitoTabs());
      setIncognitoActiveTabId('incog-tab-1');
      const restored = normalTabs.find((t) => t.id === normalActiveTabId) || normalTabs[0];
      setUrlInput(restored?.url || 'aegis://newtab');
      onShowToast('Incognito session wiped — returned to standard session');
    }
  };

  const handleUrlSubmit = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed || trimmed === 'aegis://newtab' || trimmed === 'aegis://incognito') {
      navigateActiveTab('newtab');
      return;
    }
    const lower = trimmed.toLowerCase();
    if (lower === 'aegis://settings' || lower === 'about:preferences') {
      openSettingsTab('general');
      return;
    }
    if (lower.includes('goshawk-os.com') || lower === 'goshawk') {
      navigateActiveTab('goshawk');
      return;
    }
    if (lower.includes('linuxdispatch') || lower.includes('news')) {
      navigateActiveTab('technews');
      return;
    }
    if (lower.includes('archlinux') || lower.includes('wiki')) {
      navigateActiveTab('archwiki');
      return;
    }
    if (lower.includes('protondb')) {
      navigateActiveTab('protondb');
      return;
    }
    navigateActiveTab('search', { query: trimmed });
  };

  const toggleCurrentBookmark = () => {
    if (activeTab.kind === 'newtab' || activeTab.kind === 'settings') return;
    const existing = bookmarks.find((b) => b.url === activeTab.url);
    if (existing) {
      setBookmarks((prev) => prev.filter((b) => b.id !== existing.id));
      onShowToast(`Removed bookmark: ${existing.title}`);
      return;
    }
    const created: AegisBookmark = {
      id: `bm-${Date.now()}`,
      title: activeTab.title.slice(0, 22),
      url: activeTab.url,
      kind: activeTab.kind,
      query: activeTab.query,
    };
    setBookmarks((prev) => [...prev, created]);
    onShowToast(`Bookmarked ${created.title}`);
  };

  const handleAddCustomBookmark = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newBmTitle.trim();
    const rawUrl = newBmUrl.trim();
    if (!title || !rawUrl) return;
    const lower = rawUrl.toLowerCase();
    const kind: AegisBookmark['kind'] = lower.includes('goshawk')
      ? 'goshawk'
      : lower.includes('linuxdispatch')
      ? 'technews'
      : lower.includes('arch')
      ? 'archwiki'
      : lower.includes('protondb')
      ? 'protondb'
      : 'search';
    const url = rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`;
    setBookmarks((prev) => [
      ...prev,
      { id: `bm-${Date.now()}`, title, url, kind, query: kind === 'search' ? title : undefined },
    ]);
    setNewBmTitle('');
    setNewBmUrl('');
    onShowToast(`Added bookmark: ${title}`);
  };

  const triggerReload = () => {
    setReloading(true);
    window.setTimeout(() => setReloading(false), 300);
  };

  const toggleUblockForHost = () => {
    const host = siteMeta.host;
    if (host.startsWith('aegis://') || !ublockActiveGlobally) return;
    setUblockDisabledHosts((prev) => {
      const disabled = prev.includes(host);
      onShowToast(
        disabled ? `uBlock Origin enabled on ${host}` : `uBlock Origin paused on ${host}`
      );
      return disabled ? prev.filter((h) => h !== host) : [...prev, host];
    });
  };

  const setExtensionPolicy = (extId: string, policy: FirewallPolicy) => {
    setExtensions((prev) =>
      prev.map((ext) =>
        ext.id === extId
          ? {
              ...ext,
              policy,
              allowlist:
                policy === 'allowlist' && !ext.allowlist.trim()
                  ? 'goshawk-os.com'
                  : ext.allowlist,
            }
          : ext
      )
    );
    const target = extensions.find((e) => e.id === extId);
    if (target) {
      const modeLabel =
        policy === 'offline'
          ? 'No Internet (Offline)'
          : policy === 'allowlist'
          ? 'Selected Sites Only'
          : 'Trusted (Full Access)';
      onShowToast(`Firewall: ${target.name} set to ${modeLabel}`);
    }
  };

  const toggleExtensionEnabled = (extId: string) => {
    setExtensions((prev) =>
      prev.map((ext) => (ext.id === extId ? { ...ext, enabled: !ext.enabled } : ext))
    );
  };

  const toggleExtensionIncognito = (extId: string) => {
    setExtensions((prev) =>
      prev.map((ext) =>
        ext.id === extId ? { ...ext, allowInIncognito: !ext.allowInIncognito } : ext
      )
    );
  };

  const updateExtensionAllowlist = (extId: string, value: string) => {
    setExtensions((prev) =>
      prev.map((ext) => (ext.id === extId ? { ...ext, allowlist: value } : ext))
    );
  };

  const runUpdateCheck = () => {
    if (updateState === 'checking') return;
    setUpdateState('checking');
    window.setTimeout(() => {
      setUpdateState('current');
      setLastCheckedLabel('Verified up to date just now');
      onShowToast('Aegis 2.0 (Native Qt6 WebEngine) is up to date');
    }, 580);
  };

  const renderToggle = (checked: boolean, onToggle: () => void, label: string) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className="w-8 h-4 rounded-full p-0.5 flex items-center transition-colors shrink-0 cursor-pointer"
      style={{
        backgroundColor: checked ? palette.accent : palette.borderStrong,
        justifyContent: checked ? 'flex-end' : 'flex-start',
      }}
    >
      <span className="w-3 h-3 rounded-full bg-white block" />
    </button>
  );

  const renderTabButton = (tab: AegisTab, compactVertical = false) => {
    const isActive = tab.id === activeTab.id;
    return (
      <div
        key={tab.id}
        role="button"
        tabIndex={0}
        onClick={() => selectTab(tab)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            selectTab(tab);
          }
        }}
        className={`group flex items-center justify-between gap-1.5 select-none cursor-pointer transition-colors ${
          compactVertical
            ? 'w-full px-2 py-1'
            : 'max-w-[152px] min-w-[84px] h-[24px] px-2 shrink-0'
        }`}
        style={{
          borderRadius: '7px',
          backgroundColor: isActive ? palette.surfaceActive : 'transparent',
          border: isActive ? `1px solid ${palette.borderStrong}` : '1px solid transparent',
          color: isActive ? palette.text : palette.textMuted,
        }}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {tab.kind === 'settings' ? (
            <Settings className="w-3 h-3 shrink-0 opacity-80" />
          ) : tab.kind === 'newtab' ? (
            incognitoMode ? (
              <EyeOff className="w-3 h-3 shrink-0" style={{ color: palette.accent }} />
            ) : (
              <Shield className="w-3 h-3 shrink-0" style={{ color: palette.accent }} />
            )
          ) : (
            <Globe className="w-3 h-3 shrink-0 opacity-75" />
          )}
          <span className="text-[11px] font-medium truncate">{tab.title}</span>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleCloseTab(tab.id);
          }}
          title="Close tab"
          className="w-3.5 h-3.5 rounded inline-flex items-center justify-center opacity-50 hover:opacity-100 cursor-pointer shrink-0"
        >
          <X className="w-2.5 h-2.5" />
        </button>
      </div>
    );
  };

  const renderHeaderActions = () => (
    <div className="flex items-center gap-1 shrink-0">
      {/* uBlock Origin Shield */}
      <button
        type="button"
        onClick={() => {
          setEngineMenuOpen(false);
          setUblockOpen((v) => !v);
        }}
        title="uBlock Origin"
        className="h-[26px] px-1.5 inline-flex items-center gap-1 text-[10.5px] font-semibold transition-colors cursor-pointer"
        style={{
          borderRadius: '7px',
          backgroundColor: ublockOpen ? palette.accentSoft : 'transparent',
          border: `1px solid ${ublockOpen ? palette.accent : palette.border}`,
          color: isUblockEnabledForSite ? palette.text : palette.textMuted,
        }}
      >
        <Shield
          className="w-3.5 h-3.5 shrink-0"
          style={{ color: isUblockEnabledForSite ? '#EF4444' : palette.textMuted }}
        />
        <span className="font-mono text-[10px] tabular-nums">{blockedCount}</span>
      </button>

      {/* Incognito Mode Toggle */}
      <button
        type="button"
        onClick={toggleIncognitoMode}
        title={incognitoMode ? 'Exit Incognito & Wipe Session' : 'Open Incognito Mode'}
        className="h-[26px] px-1.5 inline-flex items-center gap-1 text-[10.5px] font-semibold transition-colors cursor-pointer"
        style={{
          borderRadius: '7px',
          backgroundColor: incognitoMode ? palette.accentSoft : 'transparent',
          border: `1px solid ${incognitoMode ? palette.accent : palette.border}`,
          color: incognitoMode ? palette.accent : palette.textMuted,
        }}
      >
        <EyeOff className="w-3.5 h-3.5 shrink-0" />
        {incognitoMode && <span className="hidden sm:inline">Incognito</span>}
      </button>

      {/* Single Unified Settings Button */}
      <button
        type="button"
        onClick={() => openSettingsTab()}
        title="Aegis Settings (Firewall, Layout, Extensions, Privacy)"
        className="w-[26px] h-[26px] inline-flex items-center justify-center transition-colors cursor-pointer"
        style={{
          borderRadius: '7px',
          backgroundColor: activeTab.kind === 'settings' ? palette.accentSoft : 'transparent',
          border: `1px solid ${activeTab.kind === 'settings' ? palette.accent : palette.border}`,
          color: activeTab.kind === 'settings' ? palette.accent : palette.textMuted,
        }}
      >
        <Settings className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  const renderUrlBar = () => {
    const canBookmark = activeTab.kind !== 'newtab' && activeTab.kind !== 'settings';
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleUrlSubmit(urlInput);
        }}
        className="flex-1 min-w-[140px] h-[26px] px-2 flex items-center gap-1.5 transition-colors relative"
        style={{
          borderRadius: '7px',
          backgroundColor: palette.surface,
          border: `1px solid ${palette.borderStrong}`,
        }}
      >
        <Lock
          className="w-3 h-3 shrink-0"
          style={{
            color:
              activeTab.kind === 'newtab' || activeTab.kind === 'settings'
                ? palette.accent
                : '#22C55E',
          }}
        />
        <input
          type="text"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder={`Search with ${activeEngine.name} or enter URL`}
          className="w-full bg-transparent outline-none text-[11px] font-mono truncate"
          style={{ color: palette.text }}
        />

        {canBookmark && (
          <button
            type="button"
            onClick={toggleCurrentBookmark}
            title={isCurrentPageBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
            className="w-5 h-5 inline-flex items-center justify-center shrink-0 cursor-pointer"
            style={{ color: isCurrentPageBookmarked ? palette.flame : palette.textMuted }}
          >
            <Star
              className="w-3 h-3"
              fill={isCurrentPageBookmarked ? palette.flame : 'none'}
            />
          </button>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setUblockOpen(false);
            setEngineMenuOpen((v) => !v);
          }}
          title="Switch privacy search engine"
          className="inline-flex items-center gap-0.5 text-[10px] font-semibold shrink-0 px-1.5 py-0.5 cursor-pointer"
          style={{
            borderRadius: '5px',
            backgroundColor: palette.bgAlt,
            color: palette.textMuted,
          }}
        >
          <span>{activeEngine.alias}</span>
          <ChevronDown className="w-2.5 h-2.5" />
        </button>

        {engineMenuOpen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute right-0 top-7 w-60 p-1.5 shadow-2xl z-40 space-y-0.5"
            style={{
              borderRadius: palette.radius,
              backgroundColor: palette.surface,
              border: `1px solid ${palette.borderStrong}`,
              color: palette.text,
            }}
          >
            <div
              className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider"
              style={{ color: palette.textMuted }}
            >
              Privacy Search Engines
            </div>
            {PRIVACY_ENGINES.map((eng) => {
              const active = eng.id === selectedEngineId;
              return (
                <button
                  key={eng.id}
                  type="button"
                  onClick={() => {
                    setSelectedEngineId(eng.id);
                    setEngineMenuOpen(false);
                    onShowToast(`Search engine set to ${eng.name}`);
                  }}
                  className="w-full text-left px-2 py-1.5 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                  style={{
                    borderRadius: '6px',
                    backgroundColor: active ? palette.accentSoft : 'transparent',
                  }}
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold flex items-center gap-1.5">
                      <span>{eng.name}</span>
                      <span className="font-mono text-[10px]" style={{ color: palette.textMuted }}>
                        {eng.alias}
                      </span>
                    </div>
                    <div className="text-[10px] truncate" style={{ color: palette.textMuted }}>
                      {eng.summary}
                    </div>
                  </div>
                  {active && (
                    <Check className="w-3.5 h-3.5 shrink-0" style={{ color: palette.accent }} />
                  )}
                </button>
              );
            })}
            <div
              className="pt-1 mt-1 border-t px-2 text-[10px]"
              style={{ borderColor: palette.border, color: palette.textMuted }}
            >
              Removed: Google · Bing · Amazon
            </div>
          </div>
        )}
      </form>
    );
  };

  return (
    <div
      className="flex-1 flex flex-col min-h-0 relative select-text"
      style={{ backgroundColor: palette.bg, color: palette.text }}
      onClick={() => {
        if (engineMenuOpen) setEngineMenuOpen(false);
      }}
    >
      {/* COMPACT TOP CHROME — minimal height, generous breathing room, maximum web viewport */}
      <div
        className="shrink-0 border-b"
        style={{ backgroundColor: palette.bgAlt, borderColor: palette.border }}
      >
        {/* Row 1: Tab Strip (Minimal Top Tabs mode) */}
        {layoutMode === 'minimal' && (
          <div className="px-2 pt-1 pb-0.5 flex items-center gap-1 overflow-x-auto">
            {tabs.map((tab) => renderTabButton(tab))}
            <button
              type="button"
              onClick={handleCreateTab}
              title="New Tab"
              className="w-6 h-6 inline-flex items-center justify-center shrink-0 cursor-pointer"
              style={{ borderRadius: '6px', color: palette.textMuted }}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <div
              className="ml-auto hidden md:flex items-center gap-1.5 text-[10px] pr-1 shrink-0"
              style={{ color: palette.textMuted }}
            >
              <span>{palette.label}</span>
              <span>·</span>
              <span>Zero Telemetry</span>
            </div>
          </div>
        )}

        {/* Row 2: Slim Nav + URL Bar (+ Inline Tabs in One-Line mode) */}
        <div className="px-2 py-1 flex items-center gap-1.5">
          {layoutMode === 'oneline' ? (
            <div className="flex items-center gap-1 overflow-x-auto max-w-[42%] shrink-0">
              {tabs.map((tab) => renderTabButton(tab))}
              <button
                type="button"
                onClick={handleCreateTab}
                title="New Tab"
                className="w-6 h-6 inline-flex items-center justify-center shrink-0 cursor-pointer"
                style={{ borderRadius: '6px', color: palette.textMuted }}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => navigateActiveTab('newtab')}
                title="Back"
                className="w-6 h-6 inline-flex items-center justify-center cursor-pointer"
                style={{ borderRadius: '6px', color: palette.textMuted }}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => navigateActiveTab('goshawk')}
                title="Forward"
                className="w-6 h-6 inline-flex items-center justify-center cursor-pointer"
                style={{ borderRadius: '6px', color: palette.textMuted }}
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={triggerReload}
                title="Reload"
                className="w-6 h-6 inline-flex items-center justify-center cursor-pointer"
                style={{ borderRadius: '6px', color: palette.textMuted }}
              >
                <RotateCw className={`w-3 h-3 ${reloading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          )}

          {renderUrlBar()}
          {renderHeaderActions()}
        </div>

        {/* Row 3: Compact Bookmarks Bar directly under URL box */}
        {showBookmarksBar && (
          <div
            className="px-2.5 h-[24px] border-t flex items-center gap-1 overflow-x-auto"
            style={{ borderColor: palette.border }}
          >
            {bookmarks.length === 0 ? (
              <span className="text-[10px]" style={{ color: palette.textMuted }}>
                No bookmarks yet — click the star in the address bar to save a site
              </span>
            ) : (
              bookmarks.map((bm) => {
                const isCurrent = activeTab.url === bm.url;
                return (
                  <button
                    key={bm.id}
                    type="button"
                    onClick={() =>
                      navigateActiveTab(bm.kind, {
                        title: bm.title,
                        url: bm.url,
                        query: bm.query,
                      })
                    }
                    className="h-[19px] px-2 inline-flex items-center gap-1 text-[10.5px] font-medium shrink-0 cursor-pointer transition-colors"
                    style={{
                      borderRadius: '5px',
                      backgroundColor: isCurrent ? palette.accentSoft : 'transparent',
                      color: isCurrent ? palette.accent : palette.textMuted,
                    }}
                  >
                    <Bookmark className="w-2.5 h-2.5 shrink-0 opacity-75" />
                    <span className="max-w-[120px] truncate">{bm.title}</span>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* COMPACT uBLOCK POPOVER */}
      {ublockOpen && (
        <div
          className="absolute right-2.5 top-[60px] w-72 p-3 shadow-2xl z-40 space-y-2.5"
          style={{
            borderRadius: palette.radius,
            backgroundColor: palette.surface,
            border: `1px solid ${palette.borderStrong}`,
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-red-500" />
              <span className="text-xs font-bold">uBlock Origin</span>
            </div>
            <button
              type="button"
              onClick={() => setUblockOpen(false)}
              className="w-5 h-5 inline-flex items-center justify-center cursor-pointer opacity-70 hover:opacity-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div
            className="p-2.5 flex items-center justify-between gap-2"
            style={{
              borderRadius: palette.radius,
              backgroundColor: palette.bgAlt,
              border: `1px solid ${palette.border}`,
            }}
          >
            <div className="min-w-0">
              <div className="text-[10px] font-mono truncate" style={{ color: palette.textMuted }}>
                {siteMeta.host}
              </div>
              <div className="text-base font-bold tabular-nums leading-tight mt-0.5">
                {blockedCount}{' '}
                <span className="text-[10.5px] font-normal" style={{ color: palette.textMuted }}>
                  blocked
                </span>
              </div>
            </div>
            <button
              type="button"
              disabled={siteMeta.host.startsWith('aegis://') || !ublockActiveGlobally}
              onClick={toggleUblockForHost}
              title="Toggle uBlock Origin for this site"
              className="w-9 h-9 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors disabled:opacity-40 shrink-0"
              style={{
                backgroundColor: isUblockEnabledForSite ? palette.accent : palette.surfaceHover,
                color: isUblockEnabledForSite ? '#FFFFFF' : palette.textMuted,
              }}
            >
              <Power className="w-4 h-4" />
            </button>
          </div>

          {siteMeta.trackers.length > 0 ? (
            <div className="space-y-0.5">
              <div
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: palette.textMuted }}
              >
                {isUblockEnabledForSite ? 'Intercepted Domains' : 'Paused on Site'}
              </div>
              {siteMeta.trackers.map((trk) => (
                <div
                  key={trk}
                  className="text-[10.5px] font-mono truncate"
                  style={{ color: isUblockEnabledForSite ? palette.text : '#EF4444' }}
                >
                  {isUblockEnabledForSite ? '× ' : '! '}
                  {trk}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11px]" style={{ color: palette.textMuted }}>
              Zero trackers or ad scripts detected on this page.
            </p>
          )}

          <div className="pt-2 border-t flex items-center justify-between text-[10px]" style={{ borderColor: palette.border, color: palette.textMuted }}>
            <span>EasyList · EasyPrivacy</span>
            <button
              type="button"
              onClick={() => openSettingsTab('firewall')}
              className="font-semibold cursor-pointer"
              style={{ color: palette.accent }}
            >
              Firewall Settings
            </button>
          </div>
        </div>
      )}

      {/* MAIN VIEWPORT (+ optional Vertical Tab Rail) */}
      <div className="flex-1 flex min-h-0">
        {layoutMode === 'vertical' && (
          <aside
            className="w-40 shrink-0 border-r p-1.5 flex flex-col gap-1 overflow-y-auto"
            style={{ backgroundColor: palette.bgAlt, borderColor: palette.border }}
          >
            <div className="flex items-center justify-between px-1.5 py-0.5">
              <span
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: palette.textMuted }}
              >
                Tabs ({tabs.length})
              </span>
              <button
                type="button"
                onClick={handleCreateTab}
                title="New Tab"
                className="w-5 h-5 inline-flex items-center justify-center cursor-pointer"
                style={{ borderRadius: '6px', color: palette.textMuted }}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            {tabs.map((tab) => renderTabButton(tab, true))}
            <div
              className="mt-auto pt-2 border-t px-1.5 text-[10px] space-y-0.5"
              style={{ borderColor: palette.border, color: palette.textMuted }}
            >
              <div className="font-semibold truncate" style={{ color: palette.text }}>
                {palette.label}
              </div>
              <div>{firewallCounts.offline} ext offline</div>
            </div>
          </aside>
        )}

        {/* PAGE VIEWPORT */}
        <div
          className="flex-1 overflow-y-auto min-w-0"
          onClick={() => {
            if (ublockOpen) setUblockOpen(false);
          }}
        >
          {/* 1. NEW TAB / INCOGNITO NEW TAB */}
          {activeTab.kind === 'newtab' && (
            <div className="max-w-lg mx-auto px-5 py-7 space-y-5">
              <div className="flex flex-col items-center text-center space-y-2">
                {incognitoMode ? (
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center"
                    style={{
                      backgroundColor: palette.accentSoft,
                      border: `1px solid ${palette.accent}`,
                    }}
                  >
                    <EyeOff className="w-5 h-5" style={{ color: palette.accent }} />
                  </div>
                ) : (
                  <img
                    src="/goshawk-preview/icons/aegis.svg"
                    alt="Aegis Browser"
                    className="w-11 h-11 object-contain"
                  />
                )}
                <div>
                  <h3 className="text-lg font-bold tracking-tight">
                    {incognitoMode ? 'Aegis Incognito' : 'Aegis'}
                  </h3>
                  <p className="text-[11px] mt-0.5" style={{ color: palette.textMuted }}>
                    {incognitoMode
                      ? 'Zero History · Cookies Wiped on Exit · uBlock & Firewall Enforced'
                      : 'Zero Telemetry · uBlock Origin · HTTPS-Only · Extensions Firewall'}
                  </p>
                </div>
              </div>

              {/* Private Search Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newTabQuery.trim()) return;
                  navigateActiveTab('search', { query: newTabQuery.trim() });
                  setNewTabQuery('');
                }}
                className="flex items-center gap-2 px-3 py-2 shadow-sm"
                style={{
                  borderRadius: palette.radius,
                  backgroundColor: palette.surface,
                  border: `1px solid ${palette.borderStrong}`,
                }}
              >
                <Search className="w-3.5 h-3.5 shrink-0" style={{ color: palette.textMuted }} />
                <input
                  type="text"
                  value={newTabQuery}
                  onChange={(e) => setNewTabQuery(e.target.value)}
                  placeholder={`Search privately with ${activeEngine.name}…`}
                  className="flex-1 bg-transparent outline-none text-xs"
                  style={{ color: palette.text }}
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 text-[11px] font-semibold cursor-pointer shrink-0"
                  style={{
                    borderRadius: '6px',
                    backgroundColor: palette.accent,
                    color: '#FFFFFF',
                  }}
                >
                  Search
                </button>
              </form>

              {/* Quick Bookmarks Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {bookmarks.slice(0, 4).map((bm) => (
                  <button
                    key={bm.id}
                    type="button"
                    onClick={() =>
                      navigateActiveTab(bm.kind, {
                        title: bm.title,
                        url: bm.url,
                        query: bm.query,
                      })
                    }
                    className="p-2.5 text-left transition-colors cursor-pointer"
                    style={{
                      borderRadius: palette.radius,
                      backgroundColor: palette.surface,
                      border: `1px solid ${palette.border}`,
                    }}
                  >
                    <div className="text-[11.5px] font-semibold truncate">{bm.title}</div>
                    <div
                      className="text-[10px] truncate mt-0.5 font-mono"
                      style={{ color: palette.textMuted }}
                    >
                      {bm.url.replace(/^https?:\/\//, '')}
                    </div>
                  </button>
                ))}
              </div>

              {incognitoMode ? (
                <div
                  className="p-3 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                  style={{
                    borderRadius: palette.radius,
                    backgroundColor: palette.surface,
                    border: `1px solid ${palette.border}`,
                  }}
                >
                  <span style={{ color: palette.textMuted }}>
                    Only extensions marked <strong style={{ color: palette.text }}>Allow in Incognito</strong> are active.
                  </span>
                  <button
                    type="button"
                    onClick={toggleIncognitoMode}
                    className="px-2.5 py-1 text-[10.5px] font-semibold cursor-pointer"
                    style={{
                      borderRadius: '6px',
                      backgroundColor: palette.accent,
                      color: '#FFFFFF',
                    }}
                  >
                    Exit &amp; Wipe Session
                  </button>
                </div>
              ) : (
                <div
                  className="pt-1 flex flex-wrap items-center justify-center gap-3 text-[11px]"
                  style={{ color: palette.textMuted }}
                >
                  <button
                    type="button"
                    onClick={() => openSettingsTab('appearance')}
                    className="cursor-pointer hover:underline"
                    style={{ color: palette.accent }}
                  >
                    Theme &amp; Layout
                  </button>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={() => openSettingsTab('firewall')}
                    className="cursor-pointer hover:underline"
                    style={{ color: palette.accent }}
                  >
                    Extensions Firewall ({firewallCounts.offline} offline)
                  </button>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={toggleIncognitoMode}
                    className="cursor-pointer hover:underline"
                    style={{ color: palette.accent }}
                  >
                    New Incognito Session
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 2. UNIFIED AEGIS SETTINGS PAGE (aegis://settings) */}
          {activeTab.kind === 'settings' && (
            <div className="flex flex-col sm:flex-row min-h-full">
              {/* Settings Sidebar */}
              <nav
                className="sm:w-48 shrink-0 border-b sm:border-b-0 sm:border-r p-2.5 flex sm:flex-col gap-1 overflow-x-auto"
                style={{ backgroundColor: palette.bgAlt, borderColor: palette.border }}
              >
                <div
                  className="hidden sm:block px-2 py-1 text-[10px] font-semibold uppercase tracking-wider"
                  style={{ color: palette.textMuted }}
                >
                  Aegis Settings
                </div>
                {(
                  [
                    { id: 'general', label: 'General & Search', icon: Settings },
                    { id: 'appearance', label: 'Theme & Layout', icon: Palette },
                    { id: 'privacy', label: 'Privacy & Incognito', icon: Shield },
                    { id: 'extensions', label: 'Extensions', icon: Puzzle },
                    { id: 'firewall', label: 'Extensions Firewall', icon: ShieldCheck },
                    { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = settingsSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSettingsSection(item.id)}
                      className="px-2.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors text-left"
                      style={{
                        borderRadius: '7px',
                        backgroundColor: active ? palette.accentSoft : 'transparent',
                        color: active ? palette.accent : palette.textMuted,
                      }}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              {/* Settings Content Pane */}
              <div className="flex-1 p-5 space-y-4 max-w-2xl">
                {settingsSection === 'general' && (
                  <>
                    <div>
                      <h3 className="text-sm font-bold">General &amp; Privacy Search</h3>
                      <p className="text-[11px] mt-0.5" style={{ color: palette.textMuted }}>
                        Configure bookmarks bar visibility, default privacy search engine, and Aegis updates.
                      </p>
                    </div>

                    {/* Bookmarks Bar Mode */}
                    <div
                      className="p-3.5 space-y-2"
                      style={{
                        borderRadius: palette.radius,
                        backgroundColor: palette.surface,
                        border: `1px solid ${palette.border}`,
                      }}
                    >
                      <div className="text-xs font-semibold">Bookmarks Bar Under Address Box</div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'always', label: 'Always Show' },
                            { id: 'newtab', label: 'New Tab Only' },
                            { id: 'hidden', label: 'Hidden' },
                          ] as const
                        ).map((opt) => {
                          const active = bookmarksBarMode === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setBookmarksBarMode(opt.id)}
                              className="py-1.5 text-[11px] font-semibold cursor-pointer transition-colors"
                              style={{
                                borderRadius: '7px',
                                backgroundColor: active ? palette.accent : palette.bgAlt,
                                color: active ? '#FFFFFF' : palette.textMuted,
                                border: `1px solid ${active ? palette.accent : palette.border}`,
                              }}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Privacy-Only Search Engine Picker */}
                    <div
                      className="p-3.5 space-y-2.5"
                      style={{
                        borderRadius: palette.radius,
                        backgroundColor: palette.surface,
                        border: `1px solid ${palette.border}`,
                      }}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="text-xs font-semibold">Default Search Engine</div>
                        <span className="text-[10px]" style={{ color: palette.textMuted }}>
                          Google, Bing &amp; Amazon removed
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        {PRIVACY_ENGINES.map((eng) => {
                          const active = eng.id === selectedEngineId;
                          return (
                            <button
                              key={eng.id}
                              type="button"
                              onClick={() => {
                                setSelectedEngineId(eng.id);
                                onShowToast(`Default search engine: ${eng.name}`);
                              }}
                              className="p-2 text-left cursor-pointer transition-colors"
                              style={{
                                borderRadius: '7px',
                                backgroundColor: active ? palette.accentSoft : palette.bgAlt,
                                border: `1px solid ${active ? palette.accent : palette.border}`,
                              }}
                            >
                              <div className="text-[11px] font-semibold flex items-center justify-between">
                                <span>{eng.name}</span>
                                <span className="font-mono text-[9.5px]" style={{ color: palette.textMuted }}>
                                  {eng.alias}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Self-Updater */}
                    <div
                      className="p-3.5 space-y-2.5"
                      style={{
                        borderRadius: palette.radius,
                        backgroundColor: palette.surface,
                        border: `1px solid ${palette.border}`,
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold">Aegis Self-Updater</div>
                          <div className="text-[10.5px]" style={{ color: palette.textMuted }}>
                            Aegis v2.0.0 · Native Qt6 WebEngine ·{' '}
                            {updateState === 'checking' ? 'Checking downloads.goshawk-os.com…' : lastCheckedLabel}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <a
                            href="/download/aegis-windows.zip"
                            download="Aegis-Browser-Windows.zip"
                            className="px-2.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            style={{
                              borderRadius: '7px',
                              backgroundColor: palette.bgAlt,
                              border: `1px solid ${palette.borderStrong}`,
                              color: palette.text,
                            }}
                          >
                            <span>Windows .zip</span>
                          </a>
                          <button
                            type="button"
                            onClick={runUpdateCheck}
                            className="px-3 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            style={{
                              borderRadius: '7px',
                              backgroundColor: palette.accent,
                              color: '#FFFFFF',
                            }}
                          >
                            <RefreshCw className={`w-3 h-3 ${updateState === 'checking' ? 'animate-spin' : ''}`} />
                            <span>{updateState === 'checking' ? 'Checking…' : 'Check for Updates'}</span>
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t text-[11px]" style={{ borderColor: palette.border }}>
                        <span style={{ color: palette.textMuted }}>
                          Automatically check for Aegis &amp; WebEngine security updates every 24 hours
                        </span>
                        {renderToggle(
                          autoUpdateCheck,
                          () => setAutoUpdateCheck((v) => !v),
                          'Toggle automatic update checks'
                        )}
                      </div>
                    </div>
                  </>
                )}

                {settingsSection === 'appearance' && (
                  <>
                    <div>
                      <h3 className="text-sm font-bold">Theme Sync &amp; Minimal Layout</h3>
                      <p className="text-[11px] mt-0.5" style={{ color: palette.textMuted }}>
                        Aegis automatically mirrors Goshawk OS’s active theme and keeps top chrome ultra-compact.
                      </p>
                    </div>

                    {/* Live Goshawk Theme Sync */}
                    <div
                      className="p-3.5 space-y-2.5"
                      style={{
                        borderRadius: palette.radius,
                        backgroundColor: palette.surface,
                        border: `1px solid ${palette.border}`,
                      }}
                    >
                      <div className="text-xs font-semibold">Synced Goshawk OS Theme</div>
                      <div className="grid grid-cols-2 gap-2">
                        {(
                          [
                            { id: 'dark', label: 'Goshawk Dark', swatch: '#090C12' },
                            { id: 'light', label: 'Soft Dove Light', swatch: '#EDF1F7' },
                            { id: 'coast-dark', label: 'Coast Dark', swatch: '#14161D' },
                            { id: 'coast-light', label: 'Coast Light', swatch: '#ECEEF3' },
                          ] as const
                        ).map((item) => {
                          const active = simTheme === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => onSelectSimTheme(item.id)}
                              className="px-3 py-2 text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                              style={{
                                borderRadius: '7px',
                                backgroundColor: active ? palette.accentSoft : palette.bgAlt,
                                border: `1px solid ${active ? palette.accent : palette.border}`,
                              }}
                            >
                              <span
                                className="w-3.5 h-3.5 rounded-full shrink-0 border"
                                style={{
                                  backgroundColor: item.swatch,
                                  borderColor: palette.borderStrong,
                                }}
                              />
                              <span className="text-[11.5px] font-semibold">{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Tab & Header Layout */}
                    <div
                      className="p-3.5 space-y-2.5"
                      style={{
                        borderRadius: palette.radius,
                        backgroundColor: palette.surface,
                        border: `1px solid ${palette.border}`,
                      }}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-semibold">
                        <Layout className="w-3.5 h-3.5" style={{ color: palette.accent }} />
                        <span>Browser Chrome Layout</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            {
                              id: 'minimal',
                              label: 'Minimal Tabs',
                              desc: 'Compact tab strip + slim address bar',
                            },
                            {
                              id: 'oneline',
                              label: 'One-Line',
                              desc: 'Tabs & URL bar merged into one row',
                            },
                            {
                              id: 'vertical',
                              label: 'Side Rail',
                              desc: 'Vertical tab rail + maximum height',
                            },
                          ] as const
                        ).map((mode) => {
                          const active = layoutMode === mode.id;
                          return (
                            <button
                              key={mode.id}
                              type="button"
                              onClick={() => setLayoutMode(mode.id)}
                              className="p-2.5 text-left cursor-pointer transition-colors"
                              style={{
                                borderRadius: '7px',
                                backgroundColor: active ? palette.accentSoft : palette.bgAlt,
                                border: `1px solid ${active ? palette.accent : palette.border}`,
                              }}
                            >
                              <div className="text-[11.5px] font-semibold">{mode.label}</div>
                              <div className="text-[10px] mt-0.5" style={{ color: palette.textMuted }}>
                                {mode.desc}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}

                {settingsSection === 'privacy' && (
                  <>
                    <div>
                      <h3 className="text-sm font-bold">Anti-Fingerprinting, Privacy &amp; Incognito</h3>
                      <p className="text-[11px] mt-0.5" style={{ color: palette.textMuted }}>
                        All Mozilla telemetry, Pocket feeds, and studies are locked off via enterprise policy.
                      </p>
                    </div>

                    {/* Anti-Fingerprinting Mode Selector */}
                    <div
                      className="p-3.5 space-y-2.5"
                      style={{
                        borderRadius: palette.radius,
                        backgroundColor: palette.surface,
                        border: `1px solid ${palette.border}`,
                      }}
                    >
                      <div>
                        <div className="text-xs font-semibold">Anti-Fingerprinting Protection</div>
                        <div className="text-[10.5px]" style={{ color: palette.textMuted }}>
                          Randomizes Canvas &amp; AudioContext, restricts system fonts, masks GPU/hardware, and strips tracking parameters.
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            {
                              id: 'balanced',
                              label: 'Balanced FPP',
                              desc: 'Canvas, Audio, Fonts, GPU',
                            },
                            {
                              id: 'strict',
                              label: 'Strict RFP',
                              desc: 'Letterboxing + UTC + en-US',
                            },
                            {
                              id: 'off',
                              label: 'Minimal',
                              desc: 'Tracking lists only',
                            },
                          ] as const
                        ).map((opt) => {
                          const active = fingerprintMode === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setFingerprintMode(opt.id);
                                onShowToast(`Anti-fingerprinting set to ${opt.label}`);
                              }}
                              className="p-2 text-left cursor-pointer transition-colors"
                              style={{
                                borderRadius: '7px',
                                backgroundColor: active ? palette.accentSoft : palette.bgAlt,
                                border: `1px solid ${active ? palette.accent : palette.border}`,
                              }}
                            >
                              <div className="text-[11px] font-semibold">{opt.label}</div>
                              <div className="text-[9.5px] mt-0.5" style={{ color: palette.textMuted }}>
                                {opt.desc}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div
                      className="p-3.5 space-y-3"
                      style={{
                        borderRadius: palette.radius,
                        backgroundColor: palette.surface,
                        border: `1px solid ${palette.border}`,
                      }}
                    >
                      {[
                        {
                          title: 'Disable WebGL Completely',
                          desc: 'Blocks all 3D GPU shader and renderer fingerprinting',
                          checked: disableWebgl,
                          toggle: () => setDisableWebgl((v) => !v),
                        },
                        {
                          title: 'HTTPS-Only Mode',
                          desc: 'Upgrade every request to encrypted HTTPS automatically',
                          checked: httpsOnly,
                          toggle: () => setHttpsOnly((v) => !v),
                        },
                        {
                          title: 'Total Cookie Protection & Bounce Defense',
                          desc: 'Isolate cookies per site and purge redirect trackers automatically',
                          checked: cookieIsolation,
                          toggle: () => setCookieIsolation((v) => !v),
                        },
                        {
                          title: 'WebRTC IP Leak Shield',
                          desc: 'Prevent local LAN IP exposure on video & voice sites',
                          checked: webrtcShield,
                          toggle: () => setWebrtcShield((v) => !v),
                        },
                        {
                          title: 'RAM-Only Fast Cache',
                          desc: 'Avoid disk writes and speed up back/forward navigation',
                          checked: ramCache,
                          toggle: () => setRamCache((v) => !v),
                        },
                      ].map((row) => (
                        <div
                          key={row.title}
                          className="flex items-center justify-between gap-3 pb-2.5 border-b last:border-b-0 last:pb-0"
                          style={{ borderColor: palette.border }}
                        >
                          <div>
                            <div className="text-xs font-semibold">{row.title}</div>
                            <div className="text-[10.5px]" style={{ color: palette.textMuted }}>
                              {row.desc}
                            </div>
                          </div>
                          {renderToggle(row.checked, row.toggle, row.title)}
                        </div>
                      ))}
                    </div>

                    <div
                      className="p-3.5 flex flex-wrap items-center justify-between gap-2"
                      style={{
                        borderRadius: palette.radius,
                        backgroundColor: palette.surface,
                        border: `1px solid ${palette.border}`,
                      }}
                    >
                      <div>
                        <div className="text-xs font-semibold">Incognito Session &amp; Site Data</div>
                        <div className="text-[10.5px]" style={{ color: palette.textMuted }}>
                          Launch an isolated zero-trace session or clear cached site data now.
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onShowToast('Cleared RAM cache and temporary site data')}
                          className="px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
                          style={{
                            borderRadius: '7px',
                            backgroundColor: palette.bgAlt,
                            border: `1px solid ${palette.borderStrong}`,
                          }}
                        >
                          Clear Data
                        </button>
                        <button
                          type="button"
                          onClick={toggleIncognitoMode}
                          className="px-3 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          style={{
                            borderRadius: '7px',
                            backgroundColor: palette.accent,
                            color: '#FFFFFF',
                          }}
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>{incognitoMode ? 'Exit Incognito' : 'Open Incognito'}</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {settingsSection === 'extensions' && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold">Installed Extensions</h3>
                        <p className="text-[11px] mt-0.5" style={{ color: palette.textMuted }}>
                          Enable extensions, choose Incognito access, or open their network firewall policy.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSettingsSection('firewall')}
                        className="text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        style={{ color: palette.accent }}
                      >
                        <span>Configure Firewall</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="space-y-2">
                      {extensions.map((ext) => (
                        <div
                          key={ext.id}
                          className="p-3 space-y-2"
                          style={{
                            borderRadius: palette.radius,
                            backgroundColor: palette.surface,
                            border: `1px solid ${palette.border}`,
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">
                                {ext.name}{' '}
                                <span
                                  className="font-normal text-[10.5px]"
                                  style={{ color: palette.textMuted }}
                                >
                                  v{ext.version}
                                  {ext.builtIn ? ' · Built-in' : ''}
                                </span>
                              </div>
                              <div className="text-[10.5px]" style={{ color: palette.textMuted }}>
                                {ext.requestedScope} · Firewall:{' '}
                                {ext.policy === 'offline'
                                  ? 'Offline'
                                  : ext.policy === 'allowlist'
                                  ? 'Selected Sites'
                                  : 'Trusted'}
                              </div>
                            </div>
                            {renderToggle(
                              ext.enabled,
                              () => toggleExtensionEnabled(ext.id),
                              `Toggle ${ext.name}`
                            )}
                          </div>

                          <div
                            className="pt-2 border-t flex items-center justify-between text-[11px]"
                            style={{ borderColor: palette.border }}
                          >
                            <span style={{ color: palette.textMuted }}>Allow in Incognito Mode</span>
                            {renderToggle(
                              ext.allowInIncognito,
                              () => toggleExtensionIncognito(ext.id),
                              `Allow ${ext.name} in Incognito`
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {settingsSection === 'firewall' && (
                  <>
                    <div>
                      <h3 className="text-sm font-bold">Extensions Firewall</h3>
                      <p className="text-[11px] mt-0.5" style={{ color: palette.textMuted }}>
                        Restrict internet access per extension · {firewallCounts.offline} Offline ·{' '}
                        {firewallCounts.allowlist} Allowlisted · {firewallCounts.trusted} Trusted
                      </p>
                    </div>

                    <div
                      className="p-3 flex items-center justify-between gap-3"
                      style={{
                        borderRadius: palette.radius,
                        backgroundColor: palette.surface,
                        border: `1px solid ${palette.border}`,
                      }}
                    >
                      <div>
                        <div className="text-xs font-semibold">Quarantine newly installed extensions</div>
                        <div className="text-[10.5px]" style={{ color: palette.textMuted }}>
                          Block all internet access until you explicitly approve specific domains
                        </div>
                      </div>
                      {renderToggle(
                        quarantineNewExt,
                        () => {
                          setQuarantineNewExt((v) => !v);
                          onShowToast(
                            !quarantineNewExt
                              ? 'New extensions will be quarantined offline by default'
                              : 'Default quarantine disabled'
                          );
                        },
                        'Quarantine new extensions'
                      )}
                    </div>

                    <div className="space-y-2.5">
                      {extensions.map((ext) => (
                        <div
                          key={ext.id}
                          className="p-3 space-y-2"
                          style={{
                            borderRadius: palette.radius,
                            backgroundColor: palette.surface,
                            border: `1px solid ${palette.border}`,
                          }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">
                                {ext.name}{' '}
                                <span
                                  className="font-normal text-[10.5px]"
                                  style={{ color: palette.textMuted }}
                                >
                                  v{ext.version}
                                  {ext.builtIn ? ' · Built-in' : ''}
                                </span>
                              </div>
                              <div className="text-[10.5px] truncate" style={{ color: palette.textMuted }}>
                                {ext.requestedScope}
                              </div>
                            </div>
                            {ext.policy === 'offline' ? (
                              <ShieldAlert className="w-4 h-4 shrink-0 text-amber-500" />
                            ) : (
                              <ShieldCheck
                                className="w-4 h-4 shrink-0"
                                style={{
                                  color: ext.policy === 'allowlist' ? palette.accent : '#22C55E',
                                }}
                              />
                            )}
                          </div>

                          <div
                            className="grid grid-cols-3 gap-1 p-0.5"
                            style={{
                              borderRadius: '7px',
                              backgroundColor: palette.bgAlt,
                              border: `1px solid ${palette.border}`,
                            }}
                          >
                            {(
                              [
                                { id: 'offline', label: 'No Internet' },
                                { id: 'allowlist', label: 'Selected Sites' },
                                { id: 'trusted', label: 'Trusted' },
                              ] as const
                            ).map((mode) => {
                              const selected = ext.policy === mode.id;
                              return (
                                <button
                                  key={mode.id}
                                  type="button"
                                  onClick={() => setExtensionPolicy(ext.id, mode.id)}
                                  className="py-1 text-[10.5px] font-semibold cursor-pointer transition-colors"
                                  style={{
                                    borderRadius: '5px',
                                    backgroundColor: selected ? palette.accent : 'transparent',
                                    color: selected ? '#FFFFFF' : palette.textMuted,
                                  }}
                                >
                                  {mode.label}
                                </button>
                              );
                            })}
                          </div>

                          {ext.policy === 'allowlist' && (
                            <input
                              type="text"
                              value={ext.allowlist}
                              onChange={(e) => updateExtensionAllowlist(ext.id, e.target.value)}
                              placeholder="domain.com, api.example.org"
                              className="w-full px-2.5 py-1.5 text-[11px] font-mono outline-none"
                              style={{
                                borderRadius: '6px',
                                backgroundColor: palette.bgAlt,
                                border: `1px solid ${palette.borderStrong}`,
                                color: palette.text,
                              }}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {settingsSection === 'bookmarks' && (
                  <>
                    <div>
                      <h3 className="text-sm font-bold">Bookmarks Manager</h3>
                      <p className="text-[11px] mt-0.5" style={{ color: palette.textMuted }}>
                        Manage items shown in the compact bookmarks bar under the URL box.
                      </p>
                    </div>

                    <form
                      onSubmit={handleAddCustomBookmark}
                      className="p-3 flex flex-wrap items-center gap-2"
                      style={{
                        borderRadius: palette.radius,
                        backgroundColor: palette.surface,
                        border: `1px solid ${palette.border}`,
                      }}
                    >
                      <input
                        type="text"
                        value={newBmTitle}
                        onChange={(e) => setNewBmTitle(e.target.value)}
                        placeholder="Label (e.g. Goshawk Docs)"
                        className="flex-1 min-w-[120px] px-2.5 py-1.5 text-[11px] outline-none"
                        style={{
                          borderRadius: '6px',
                          backgroundColor: palette.bgAlt,
                          border: `1px solid ${palette.borderStrong}`,
                          color: palette.text,
                        }}
                      />
                      <input
                        type="text"
                        value={newBmUrl}
                        onChange={(e) => setNewBmUrl(e.target.value)}
                        placeholder="https://goshawk-os.com"
                        className="flex-1 min-w-[150px] px-2.5 py-1.5 text-[11px] font-mono outline-none"
                        style={{
                          borderRadius: '6px',
                          backgroundColor: palette.bgAlt,
                          border: `1px solid ${palette.borderStrong}`,
                          color: palette.text,
                        }}
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
                        style={{
                          borderRadius: '6px',
                          backgroundColor: palette.accent,
                          color: '#FFFFFF',
                        }}
                      >
                        Add
                      </button>
                    </form>

                    <div className="space-y-1.5">
                      {bookmarks.map((bm) => (
                        <div
                          key={bm.id}
                          className="px-3 py-2 flex items-center justify-between gap-2"
                          style={{
                            borderRadius: palette.radius,
                            backgroundColor: palette.surface,
                            border: `1px solid ${palette.border}`,
                          }}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              navigateActiveTab(bm.kind, {
                                title: bm.title,
                                url: bm.url,
                                query: bm.query,
                              })
                            }
                            className="text-left min-w-0 flex-1 cursor-pointer"
                          >
                            <div className="text-xs font-semibold truncate">{bm.title}</div>
                            <div
                              className="text-[10.5px] font-mono truncate"
                              style={{ color: palette.textMuted }}
                            >
                              {bm.url}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setBookmarks((prev) => prev.filter((item) => item.id !== bm.id));
                              onShowToast(`Removed bookmark: ${bm.title}`);
                            }}
                            title="Delete bookmark"
                            className="w-7 h-7 inline-flex items-center justify-center cursor-pointer opacity-70 hover:opacity-100"
                            style={{ color: palette.textMuted }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* 3. GOSHAWK OS HOME */}
          {activeTab.kind === 'goshawk' && (
            <div className="p-5 space-y-4 max-w-2xl mx-auto">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold">goshawk-os.com — Wallpapers &amp; Native Apps</h3>
                  <p className="text-[11.5px] mt-0.5" style={{ color: palette.textMuted }}>
                    Click any 4K Goshawk wallpaper below to preview it live on the desktop.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenCondor}
                  className="px-3 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  style={{
                    borderRadius: palette.radius,
                    backgroundColor: palette.accent,
                    color: '#FFFFFF',
                  }}
                >
                  <span>Open Condor Store</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {wallpaperChoices.slice(0, 6).map((w) => (
                  <button
                    key={w.url}
                    type="button"
                    onClick={() => onApplyWallpaper(w.url, w.title)}
                    className="overflow-hidden text-left cursor-pointer transition-opacity hover:opacity-90"
                    style={{
                      borderRadius: palette.radius,
                      backgroundColor: palette.surface,
                      border: `1px solid ${palette.border}`,
                    }}
                  >
                    <img src={w.url} alt={w.title} className="w-full h-20 object-cover block" />
                    <div className="px-2.5 py-1.5 text-[10.5px] font-medium truncate">{w.title}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 4. SIMULATED AD-HEAVY NEWS PAGE */}
          {activeTab.kind === 'technews' && (
            <div className="p-5 space-y-4 max-w-2xl mx-auto">
              <div
                className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b"
                style={{ borderColor: palette.border }}
              >
                <div>
                  <div
                    className="text-[10.5px] font-semibold uppercase tracking-wider"
                    style={{ color: palette.accent }}
                  >
                    Linux Dispatch · Desktop Engineering
                  </div>
                  <h3 className="text-base font-bold mt-0.5">
                    Why Lean Firefox Builds with Extension Firewalls Are Winning on Wayland
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setUblockOpen(true)}
                  className="px-2.5 py-1 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1.5"
                  style={{
                    borderRadius: palette.radius,
                    backgroundColor: palette.surface,
                    border: `1px solid ${palette.borderStrong}`,
                  }}
                >
                  <Shield className="w-3.5 h-3.5 text-red-500" />
                  <span>{isUblockEnabledForSite ? '14 Trackers Blocked' : 'Shield Paused'}</span>
                </button>
              </div>

              {!isUblockEnabledForSite && (
                <div
                  className="p-3 text-[11px] flex items-center justify-between gap-2"
                  style={{
                    borderRadius: palette.radius,
                    backgroundColor: 'rgba(239, 68, 68, 0.12)',
                    border: '1px solid rgba(239, 68, 68, 0.35)',
                  }}
                >
                  <span>
                    Simulated ad banner &amp; 5 tracking beacons loaded because uBlock is paused.
                  </span>
                  <button
                    type="button"
                    onClick={toggleUblockForHost}
                    className="px-2 py-1 text-[10.5px] font-semibold shrink-0 cursor-pointer"
                    style={{ borderRadius: '6px', backgroundColor: '#EF4444', color: '#FFFFFF' }}
                  >
                    Re-enable
                  </button>
                </div>
              )}

              <div className="space-y-2.5 text-xs leading-relaxed" style={{ color: palette.textMuted }}>
                <p>
                  Modern browsers routinely ship background telemetry pings, sponsored new-tab tiles,
                  and unrestricted extension permissions. Aegis runs as a custom native Qt6 + Blink
                  WebEngine browser with zero Google or Mozilla telemetry and full GPU rasterization
                  on KDE Wayland and Windows.
                </p>
                <p>
                  With the built-in Add-on Firewall inside Aegis Settings, utility add-ons like
                  Smart Dark Pages stay strictly offline while allowlisted helpers only reach your
                  approved domains.
                </p>
              </div>
            </div>
          )}

          {/* 5. ARCHWIKI HARDENING OVERVIEW */}
          {activeTab.kind === 'archwiki' && (
            <div className="p-5 space-y-3.5 max-w-2xl mx-auto">
              <h3 className="text-base font-bold">Aegis Hardening Profile</h3>
              <div
                className="p-3.5 space-y-2 text-xs"
                style={{
                  borderRadius: palette.radius,
                  backgroundColor: palette.surface,
                  border: `1px solid ${palette.border}`,
                }}
              >
                {[
                  ['Telemetry & Phone-Home', 'Stripped via Chromium flags + IO-thread domain blocklist'],
                  ['HTTPS-Only Mode', httpsOnly ? 'Enabled globally' : 'Disabled in Settings'],
                  ['Total Cookie Protection', cookieIsolation ? 'Strict per-site isolation' : 'Standard'],
                  ['WebRTC IP Leak Shield', webrtcShield ? 'Default interface-only policy' : 'Standard'],
                  ['RAM Cache Acceleration', ramCache ? 'Memory-backed fast cache' : 'Disk cache'],
                ].map(([title, desc]) => (
                  <div
                    key={title}
                    className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 py-1 border-b last:border-b-0"
                    style={{ borderColor: palette.border }}
                  >
                    <span className="font-semibold">{title}</span>
                    <span className="text-[11px]" style={{ color: palette.textMuted }}>
                      {desc}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6. PROTONDB */}
          {activeTab.kind === 'protondb' && (
            <div className="p-5 space-y-3 max-w-2xl mx-auto">
              <h3 className="text-base font-bold">ProtonDB — Goshawk Gaming Readiness</h3>
              <div className="space-y-2">
                {STEAM_GAMES.map((g) => (
                  <div
                    key={g.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                    style={{
                      borderRadius: palette.radius,
                      backgroundColor: palette.surface,
                      border: `1px solid ${palette.border}`,
                    }}
                  >
                    <div>
                      <div className="text-xs font-semibold">{g.title}</div>
                      <div className="text-[11px]" style={{ color: palette.textMuted }}>
                        {g.proton} · {g.fps}
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-500 shrink-0">
                      Platinum
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7. PRIVATE SEARCH RESULTS */}
          {activeTab.kind === 'search' && (
            <div className="p-5 space-y-3.5 max-w-2xl mx-auto">
              <div
                className="flex items-center justify-between gap-2 pb-2 border-b"
                style={{ borderColor: palette.border }}
              >
                <div className="text-xs font-semibold">
                  {activeEngine.name} Private Results for “{activeTab.query}”
                </div>
                <div className="text-[10.5px]" style={{ color: palette.textMuted }}>
                  No ads · No tracking redirects
                </div>
              </div>

              {[
                {
                  title: `${activeTab.query} — Goshawk OS Documentation`,
                  url: 'https://goshawk-os.com/docs',
                  snippet:
                    'Official configuration notes for Goshawk OS, Aegis Browser theme syncing, and KDE Plasma 6 Wayland.',
                  target: 'goshawk' as AegisPageKind,
                },
                {
                  title: `${activeTab.query} — ArchWiki Privacy & Performance`,
                  url: 'https://wiki.archlinux.org/title/Firefox/Privacy',
                  snippet:
                    'Zero-telemetry policies, hardware VA-API decoding, and strict extension isolation.',
                  target: 'archwiki' as AegisPageKind,
                },
                {
                  title: `Linux Dispatch: ${activeTab.query} on Modern Wayland`,
                  url: 'https://linuxdispatch.org/kde-plasma-6-wayland',
                  snippet:
                    'Benchmarks comparing lightweight Firefox builds with uBlock Origin and RAM caching.',
                  target: 'technews' as AegisPageKind,
                },
              ].map((res) => (
                <button
                  key={res.url}
                  type="button"
                  onClick={() => navigateActiveTab(res.target)}
                  className="w-full text-left p-3 space-y-1 cursor-pointer transition-colors"
                  style={{
                    borderRadius: palette.radius,
                    backgroundColor: palette.surface,
                    border: `1px solid ${palette.border}`,
                  }}
                >
                  <div className="text-[10.5px] font-mono" style={{ color: palette.textMuted }}>
                    {res.url}
                  </div>
                  <div className="text-xs font-semibold" style={{ color: palette.accent }}>
                    {res.title}
                  </div>
                  <div className="text-[11px]" style={{ color: palette.textMuted }}>
                    {res.snippet}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
