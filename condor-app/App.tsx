import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  HardDrive,
  Upload,
  RefreshCw,
  Search,
  Download,
  Trash2,
  ExternalLink,
  Sun,
  Moon,
  LayoutGrid,
  List,
  Shield,
  Loader2,
  CheckCircle2,
  X,
  ArrowUpRight,
  Gamepad2,
  Palette,
  Globe,
  Play,
  Briefcase,
  Code2,
  Wrench,
  Sparkles,
} from 'lucide-react';
import {
  fetchCatalog,
  fetchInstalled,
  fetchJobs,
  fetchUpdates,
  getBackendHealth,
  initSessionTokenFromHash,
  inspectDroppedFileLocally,
  inspectLocalFile,
  launchApp,
  pickNativeFile,
  pingBackend,
  searchApps,
  startInstall,
  startInstallDroppedFile,
  startUninstall,
  startUpdateAll,
  uploadDroppedFile,
} from './utils/api';
import {
  FALLBACK_CATALOG,
  FALLBACK_INSTALLED,
  FALLBACK_UPDATES,
} from './data/fallbackCatalog';
import { AppThumbnail } from './components/AppThumbnail';
import {
  DropInstallWorkspace,
  DroppedFileModal,
  WindowDropOverlay,
} from './components/DropInstallPanel';
import { AppDetailModal, type DetailAppModel } from './components/AppDetailModal';
import {
  UninstallConfirmModal,
  type UninstallTarget,
} from './components/UninstallConfirmModal';
import { ActivityDrawer } from './components/ActivityDrawer';
import type {
  AppCategory,
  AppSource,
  BackendHealth,
  CatalogApp,
  CondorJob,
  DroppedFileInfo,
  InstalledApp,
  NavSection,
  UpdateItem,
} from './types';

const CATEGORIES: { id: AppCategory; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'All', label: 'All Categories', icon: Sparkles },
  { id: 'Gaming', label: 'Gaming', icon: Gamepad2 },
  { id: 'Creative', label: 'Creative', icon: Palette },
  { id: 'Internet', label: 'Internet', icon: Globe },
  { id: 'Media', label: 'Media', icon: Play },
  { id: 'Productivity', label: 'Productivity', icon: Briefcase },
  { id: 'Developer', label: 'Developer', icon: Code2 },
  { id: 'Utilities', label: 'Utilities', icon: Wrench },
];

function formatSourceShort(src: AppSource): string {
  switch (src) {
    case 'flatpak':
      return 'Flathub';
    case 'pacman':
      return 'Arch / CachyOS';
    case 'aur':
      return 'AUR';
    case 'appimage':
      return 'AppImage';
    case 'portable':
      return 'Portable';
    case 'goshawk':
      return 'Goshawk Suite';
    case 'desktop':
      return 'User Shortcut';
    default:
      return 'System';
  }
}

function formatTotalBytes(bytes: number): string {
  if (bytes <= 0) return '—';
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(2)} GB`;
  const mb = bytes / (1024 * 1024);
  return `${Math.round(mb)} MB`;
}

export const CondorApp: React.FC = () => {
  // Initialize theme from query param (?theme=light|dark) or default dark
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const p = new URLSearchParams(window.location.search).get('theme');
    if (p === 'light') return false;
    return true;
  });

  const [backendLive, setBackendLive] = useState<boolean>(false);
  const [health, setHealth] = useState<BackendHealth | null>(null);

  const [section, setSection] = useState<NavSection>('discover');
  const [category, setCategory] = useState<AppCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchSource, setSearchSource] = useState<'all' | 'flatpak' | 'pacman' | 'aur'>('all');

  const [catalog, setCatalog] = useState<CatalogApp[]>(FALLBACK_CATALOG);
  const [searchResults, setSearchResults] = useState<CatalogApp[] | null>(null);
  const [searching, setSearching] = useState(false);

  const [installed, setInstalled] = useState<InstalledApp[]>(FALLBACK_INSTALLED);
  const [includeCli, setIncludeCli] = useState(false);
  const [installedSourceFilter, setInstalledSourceFilter] = useState<string>('all');
  const [installedSort, setInstalledSort] = useState<'name' | 'size' | 'source'>('name');
  const [installedView, setInstalledView] = useState<'grid' | 'list'>('grid');
  const [loadingInstalled, setLoadingInstalled] = useState(false);

  const [updates, setUpdates] = useState<UpdateItem[]>(FALLBACK_UPDATES);
  const [checkingUpdates, setCheckingUpdates] = useState(false);

  const [jobs, setJobs] = useState<CondorJob[]>([]);
  const [activeDropFile, setActiveDropFile] = useState<DroppedFileInfo | null>(null);
  const [dropBusy, setDropBusy] = useState(false);
  const [windowDragging, setWindowDragging] = useState(false);
  const dragDepthRef = useRef(0);

  const [detailApp, setDetailApp] = useState<DetailAppModel | null>(null);
  const [uninstallTarget, setUninstallTarget] = useState<UninstallTarget | null>(null);
  const [bannerMessage, setBannerMessage] = useState<{ kind: 'info' | 'error'; text: string } | null>(
    null
  );

  const prevRunningJobsRef = useRef(0);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  const showNotice = useCallback((text: string, kind: 'info' | 'error' = 'info') => {
    setBannerMessage({ kind, text });
    window.setTimeout(() => {
      setBannerMessage((cur) => (cur?.text === text ? null : cur));
    }, 4500);
  }, []);

  const refreshInstalled = useCallback(
    async (cliFlag: boolean, live: boolean) => {
      if (!live) return;
      setLoadingInstalled(true);
      try {
        const list = await fetchInstalled(cliFlag);
        setInstalled(list);
      } catch (err) {
        showNotice(err instanceof Error ? err.message : 'Failed to load installed apps', 'error');
      } finally {
        setLoadingInstalled(false);
      }
    },
    [showNotice]
  );

  const refreshCatalog = useCallback(async (live: boolean) => {
    if (!live) return;
    try {
      const list = await fetchCatalog();
      setCatalog(list);
    } catch {
      // Keep current catalog if transient error
    }
  }, []);

  const refreshUpdates = useCallback(
    async (live: boolean) => {
      if (!live) return;
      setCheckingUpdates(true);
      try {
        const list = await fetchUpdates();
        setUpdates(list);
      } catch (err) {
        showNotice(err instanceof Error ? err.message : 'Update check failed', 'error');
      } finally {
        setCheckingUpdates(false);
      }
    },
    [showNotice]
  );

  // Boot: read #token= from hash, probe local Condor backend, inspect ?drop= arg if launched with a file
  useEffect(() => {
    initSessionTokenFromHash();
    let cancelled = false;
    (async () => {
      const h = await getBackendHealth();
      if (cancelled) return;
      if (h) {
        setBackendLive(true);
        setHealth(h);
        await Promise.all([
          refreshCatalog(true),
          refreshInstalled(false, true),
          refreshUpdates(true),
        ]);
        const dropArg = new URLSearchParams(window.location.search).get('drop');
        if (dropArg) {
          try {
            const info = await inspectLocalFile(dropArg);
            if (!cancelled) {
              setSection('drop');
              setActiveDropFile(info);
            }
          } catch {
            // Ignore unreadable drop argument
          }
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshCatalog, refreshInstalled, refreshUpdates]);

  // Keep local Condor launcher alive while window is open
  useEffect(() => {
    if (!backendLive) return;
    const id = window.setInterval(() => {
      pingBackend().catch(() => {});
    }, 12000);
    return () => window.clearInterval(id);
  }, [backendLive]);

  // Poll jobs when live & refresh lists whenever a running job completes
  useEffect(() => {
    if (!backendLive) return;
    const hasRunning = jobs.some((j) => j.status === 'running');
    const intervalMs = hasRunning ? 900 : 4000;
    const id = window.setInterval(async () => {
      try {
        const nextJobs = await fetchJobs();
        setJobs(nextJobs);
        const nowRunning = nextJobs.filter((j) => j.status === 'running').length;
        if (prevRunningJobsRef.current > 0 && nowRunning === 0) {
          refreshCatalog(true);
          refreshInstalled(includeCli, true);
          refreshUpdates(true);
        }
        prevRunningJobsRef.current = nowRunning;
      } catch {
        // Ignore transient poll errors
      }
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [backendLive, jobs, includeCli, refreshCatalog, refreshInstalled, refreshUpdates]);

  // Reload installed apps when CLI toggle changes
  useEffect(() => {
    if (backendLive) {
      refreshInstalled(includeCli, true);
    }
  }, [includeCli, backendLive, refreshInstalled]);

  // Debounced live multi-source search in Discover
  useEffect(() => {
    if (section !== 'discover') return;
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults(null);
      setSearching(false);
      return;
    }
    if (!backendLive) {
      const ql = q.toLowerCase();
      setSearchResults(
        catalog.filter(
          (a) =>
            (a.name.toLowerCase().includes(ql) ||
              a.summary.toLowerCase().includes(ql) ||
              a.package_id.toLowerCase().includes(ql) ||
              a.category.toLowerCase().includes(ql)) &&
            (searchSource === 'all' || a.source === searchSource)
        )
      );
      return;
    }

    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await searchApps(q, searchSource);
        if (!cancelled) setSearchResults(res);
      } catch {
        if (!cancelled) setSearchResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, searchSource, section, backendLive, catalog]);

  // Handle dropped or chosen installer file
  const handleDroppedFile = useCallback(
    async (file: File) => {
      setDropBusy(true);
      try {
        const info = backendLive
          ? await uploadDroppedFile(file)
          : inspectDroppedFileLocally(file);
        setActiveDropFile(info);
      } catch (err) {
        showNotice(err instanceof Error ? err.message : 'Could not inspect dropped file', 'error');
      } finally {
        setDropBusy(false);
      }
    },
    [backendLive, showNotice]
  );

  const handleNativePick = useCallback(async () => {
    if (!backendLive) return;
    setDropBusy(true);
    try {
      const info = await pickNativeFile();
      if (info) setActiveDropFile(info);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Could not open file chooser', 'error');
    } finally {
      setDropBusy(false);
    }
  }, [backendLive, showNotice]);

  // Full-window drag & drop listeners
  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types).includes('Files')) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setWindowDragging(true);
    };
    const onDragOver = (e: DragEvent) => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types).includes('Files')) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    };
    const onDragLeave = (e: DragEvent) => {
      e.preventDefault();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) setWindowDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      dragDepthRef.current = 0;
      setWindowDragging(false);
      const file = e.dataTransfer?.files?.[0];
      if (file) {
        handleDroppedFile(file);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [handleDroppedFile]);

  // Preview simulation helper when opened without local Python backend
  const runPreviewJob = useCallback(
    (
      kind: CondorJob['kind'],
      title: string,
      targetId: string,
      onDone: () => void,
      doneMsg: string
    ) => {
      const jid = Math.random().toString(36).slice(2, 10);
      const created = Date.now() / 1000;
      setJobs((prev) => [
        {
          id: jid,
          kind,
          title,
          target_id: targetId,
          status: 'running',
          message: 'Working…',
          logs: [`[Condor] ${title}…`],
          created_at: created,
          finished_at: null,
        },
        ...prev,
      ]);
      window.setTimeout(() => {
        onDone();
        setJobs((prev) =>
          prev.map((j) =>
            j.id === jid
              ? {
                  ...j,
                  status: 'completed',
                  message: doneMsg,
                  logs: [...j.logs, `[Condor] ${doneMsg}`],
                  finished_at: Date.now() / 1000,
                }
              : j
          )
        );
      }, 950);
    },
    []
  );

  // Actions: Install, Uninstall, Launch, Drop Install, Update All
  const handleInstallCatalogApp = useCallback(
    async (app: { source: AppSource; package_id: string; name: string; accent?: string; thumb_motif?: CatalogApp['thumb_motif']; category?: CatalogApp['category']; summary?: string; version?: string; size_hint?: string }) => {
      if (!backendLive) {
        runPreviewJob(
          'install',
          `Install ${app.name}`,
          app.package_id,
          () => {
            setCatalog((prev) =>
              prev.map((c) =>
                c.package_id === app.package_id
                  ? { ...c, installed: true, installed_source: c.source, installed_package: c.package_id }
                  : c
              )
            );
            setInstalled((prev) => {
              if (prev.some((i) => i.package_id === app.package_id)) return prev;
              return [
                {
                  id: app.package_id,
                  name: app.name,
                  summary: app.summary || 'Installed desktop application',
                  category: app.category || 'Utilities',
                  source: app.source,
                  package_id: app.package_id,
                  desktop_id: `${app.package_id}.desktop`,
                  desktop_path: '',
                  exec: app.package_id,
                  version: app.version || 'Latest',
                  size_bytes: 160_000_000,
                  size_label: app.size_hint || '160 MB',
                  removable: true,
                  protected: false,
                  accent: app.accent || '#2563EB',
                  thumb_motif: app.thumb_motif || 'utility',
                  icon_url: null,
                  thumb_url: null,
                },
                ...prev,
              ];
            });
          },
          `Installed ${app.name}`
        );
        return;
      }

      try {
        await startInstall({
          source: app.source,
          package_id: app.package_id,
          name: app.name,
        });
        prevRunningJobsRef.current += 1;
        setJobs(await fetchJobs());
      } catch (err) {
        showNotice(err instanceof Error ? err.message : 'Install failed', 'error');
      }
    },
    [backendLive, runPreviewJob, showNotice]
  );

  const handleConfirmUninstall = useCallback(
    async (target: UninstallTarget, removeData: boolean) => {
      setUninstallTarget(null);
      setDetailApp(null);

      if (!backendLive) {
        runPreviewJob(
          'uninstall',
          `Uninstall ${target.name}`,
          target.package_id,
          () => {
            setInstalled((prev) => prev.filter((a) => a.package_id !== target.package_id));
            setCatalog((prev) =>
              prev.map((c) =>
                c.package_id === target.package_id || c.installed_package === target.package_id
                  ? { ...c, installed: false, installed_source: null, installed_package: null }
                  : c
              )
            );
          },
          `Uninstalled ${target.name}`
        );
        return;
      }

      try {
        await startUninstall({
          source: target.source,
          package_id: target.package_id,
          name: target.name,
          desktop_path: target.desktop_path,
          remove_data: removeData,
        });
        prevRunningJobsRef.current += 1;
        setJobs(await fetchJobs());
      } catch (err) {
        showNotice(err instanceof Error ? err.message : 'Uninstall failed', 'error');
      }
    },
    [backendLive, runPreviewJob, showNotice]
  );

  const handleConfirmDropInstall = useCallback(
    async (
      file: DroppedFileInfo,
      customName: string,
      mode: 'auto' | 'native' | 'bottles'
    ) => {
      setActiveDropFile(null);
      const finalName = customName.trim() || file.suggested_name;

      if (!backendLive) {
        const mappedSource: AppSource =
          mode === 'native'
            ? 'flatpak'
            : file.kind === 'appimage'
              ? 'appimage'
              : file.kind === 'portable-archive'
                ? 'portable'
                : file.kind === 'arch-pkg'
                  ? 'pacman'
                  : 'flatpak';
        runPreviewJob(
          'drop-install',
          `Install ${finalName}`,
          file.filename,
          () => {
            setInstalled((prev) => [
              {
                id: `${mappedSource}:${finalName.toLowerCase().replace(/\s+/g, '-')}`,
                name: mode === 'native' && file.native_match ? file.native_match.name : finalName,
                summary: `Installed via Condor (${file.format_label})`,
                category: 'Utilities',
                source: mappedSource,
                package_id:
                  mode === 'native' && file.native_match
                    ? file.native_match.package_id
                    : `${mappedSource}:${finalName.toLowerCase().replace(/\s+/g, '-')}`,
                desktop_id: '',
                desktop_path: '',
                exec: '',
                version: mappedSource === 'appimage' ? 'AppImage' : 'Installed',
                size_bytes: file.size_bytes || 84_000_000,
                size_label: file.size_label,
                removable: true,
                protected: false,
                accent: '#2563EB',
                thumb_motif: 'utility',
                icon_url: null,
                thumb_url: null,
              },
              ...prev,
            ]);
          },
          `Installed ${finalName} & added to App Launcher`
        );
        return;
      }

      try {
        await startInstallDroppedFile({
          path: file.path,
          name: finalName,
          mode,
        });
        prevRunningJobsRef.current += 1;
        setJobs(await fetchJobs());
      } catch (err) {
        showNotice(err instanceof Error ? err.message : 'Drop install failed', 'error');
      }
    },
    [backendLive, runPreviewJob, showNotice]
  );

  const handleLaunch = useCallback(
    async (payload: { desktop_id: string; source: AppSource; package_id: string; exec: string; name: string }) => {
      if (!backendLive) {
        showNotice(`Launching ${payload.name} on Goshawk OS`);
        return;
      }
      try {
        await launchApp({
          desktop_id: payload.desktop_id,
          source: payload.source,
          package_id: payload.package_id,
          exec: payload.exec,
        });
      } catch (err) {
        showNotice(err instanceof Error ? err.message : `Could not launch ${payload.name}`, 'error');
      }
    },
    [backendLive, showNotice]
  );

  const handleUpdateAll = useCallback(async () => {
    if (!backendLive) {
      runPreviewJob(
        'update',
        'Update All System & Flatpak Apps',
        'all',
        () => setUpdates([]),
        'All apps and system packages are up to date.'
      );
      return;
    }
    try {
      await startUpdateAll();
      prevRunningJobsRef.current += 1;
      setJobs(await fetchJobs());
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  }, [backendLive, runPreviewJob, showNotice]);

  // Track which package IDs currently have an active job
  const runningTargetIds = useMemo(() => {
    const s = new Set<string>();
    for (const j of jobs) {
      if (j.status === 'running') s.add(j.target_id);
    }
    return s;
  }, [jobs]);

  // Filtered Discover list
  const discoverApps = useMemo(() => {
    const base = searchResults !== null ? searchResults : catalog;
    return base.filter((app) => {
      if (category !== 'All' && app.category !== category) return false;
      if (searchSource !== 'all' && app.source !== searchSource) return false;
      return true;
    });
  }, [catalog, searchResults, category, searchSource]);

  const featuredApps = useMemo(() => {
    if (searchQuery.trim() || category !== 'All' || searchSource !== 'all') return [];
    return catalog.filter((a) => a.featured).slice(0, 3);
  }, [catalog, searchQuery, category, searchSource]);

  // Filtered & sorted Installed Apps list
  const filteredInstalled = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = installed.filter((app) => {
      if (category !== 'All' && app.category !== category) return false;
      if (installedSourceFilter === 'local') {
        if (!['appimage', 'portable', 'desktop'].includes(app.source)) return false;
      } else if (installedSourceFilter !== 'all' && app.source !== installedSourceFilter) {
        return false;
      }
      if (q) {
        return (
          app.name.toLowerCase().includes(q) ||
          app.summary.toLowerCase().includes(q) ||
          app.package_id.toLowerCase().includes(q)
        );
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (installedSort === 'size') return (b.size_bytes || 0) - (a.size_bytes || 0);
      if (installedSort === 'source') return a.source.localeCompare(b.source) || a.name.localeCompare(b.name);
      return a.name.localeCompare(b.name);
    });
  }, [installed, category, installedSourceFilter, searchQuery, installedSort]);

  const installedMetrics = useMemo(() => {
    const totalBytes = installed.reduce((acc, a) => acc + (a.size_bytes || 0), 0);
    const removableCount = installed.filter((a) => a.removable && !a.protected).length;
    return {
      total: installed.length,
      removable: removableCount,
      footprint: formatTotalBytes(totalBytes),
    };
  }, [installed]);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#F5F7FA] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 overflow-hidden select-none">
      {/* Full-window drag & drop overlay */}
      <WindowDropOverlay visible={windowDragging} />

      <div className="flex-1 min-h-0 flex">
        {/* Left Navigation Sidebar (240px fixed) */}
        <aside className="w-60 shrink-0 flex flex-col bg-white dark:bg-[#0E131E] border-r border-slate-200/90 dark:border-white/[0.07]">
          {/* Brand Header */}
          <div className="px-5 pt-5 pb-4 flex items-center gap-3">
            <img
              src="./condor.svg"
              alt="Condor"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
              className="w-9 h-9 rounded-xl shadow-sm shrink-0"
            />
            <div className="min-w-0">
              <div className="font-display text-base font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
                Condor
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Goshawk App Manager
              </div>
            </div>
          </div>

          {/* Primary Navigation */}
          <nav className="px-3 space-y-1">
            {(
              [
                { id: 'discover', label: 'Discover', icon: Compass, count: null },
                { id: 'installed', label: 'Installed Apps', icon: HardDrive, count: installed.length },
                { id: 'drop', label: 'Drop to Install', icon: Upload, count: null },
                { id: 'updates', label: 'Updates', icon: RefreshCw, count: updates.length > 0 ? updates.length : null },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-600/12 dark:bg-blue-500/15 text-blue-700 dark:text-blue-400 font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.04] hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.count !== null && (
                    <span
                      className={`font-mono-num text-[11px] ${
                        item.id === 'updates' && item.count > 0
                          ? 'text-blue-600 dark:text-blue-400 font-semibold'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Categories Filter */}
          {(section === 'discover' || section === 'installed') && (
            <div className="mt-6 px-3 flex-1 min-h-0 overflow-y-auto">
              <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Categories
              </div>
              <div className="space-y-0.5 pb-4">
                {CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-100 dark:bg-white/[0.07] text-slate-900 dark:text-white font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/70 dark:hover:bg-white/[0.03] hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" />
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Sidebar Footer */}
          <div className="mt-auto p-3.5 border-t border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
              {health ? `v${health.version}` : 'Preview'}
            </span>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer transition-colors"
              title="Toggle light or dark theme"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{darkMode ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Top Header Bar */}
          <header className="shrink-0 h-16 px-6 bg-white/90 dark:bg-[#0E131E]/90 backdrop-blur-md border-b border-slate-200/90 dark:border-white/[0.07] flex items-center justify-between gap-4">
            {/* Search Input */}
            <div className="relative flex-1 max-w-xl">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (section === 'drop' || section === 'updates') setSection('discover');
                }}
                placeholder={
                  section === 'installed'
                    ? 'Filter installed apps by name or package…'
                    : 'Search Flathub, Arch / CachyOS repos, and AUR…'
                }
                className="w-full pl-10 pr-9 py-2 rounded-xl bg-slate-100 dark:bg-[#151C2B] border border-transparent focus:border-blue-500/70 focus:bg-white dark:focus:bg-[#111726] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Right Quick Controls */}
            <div className="flex items-center gap-2.5 shrink-0">
              {section === 'discover' && (
                <div className="hidden lg:flex items-center bg-slate-100 dark:bg-[#151C2B] p-1 rounded-xl border border-slate-200/70 dark:border-white/[0.06] text-xs">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'flatpak', label: 'Flathub' },
                      { id: 'pacman', label: 'Arch' },
                      { id: 'aur', label: 'AUR' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSearchSource(tab.id)}
                      className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                        searchSource === tab.id
                          ? 'bg-white dark:bg-[#222C42] text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setSection('drop')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Drop File</span>
              </button>
            </div>
          </header>

          {/* Optional Feedback Notice Banner */}
          {bannerMessage && (
            <div
              className={`px-6 py-2.5 text-xs font-medium flex items-center justify-between border-b ${
                bannerMessage.kind === 'error'
                  ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20'
                  : 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20'
              }`}
            >
              <span>{bannerMessage.text}</span>
              <button
                type="button"
                onClick={() => setBannerMessage(null)}
                className="p-0.5 hover:opacity-75 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Scrollable Workspace Content */}
          <main className="flex-1 min-h-0 overflow-y-auto px-6 py-6">
            {/* ==================== DISCOVER VIEW ==================== */}
            {section === 'discover' && (
              <div className="max-w-7xl mx-auto space-y-8">
                {/* Featured Spotlight Strip */}
                {featuredApps.length > 0 && (
                  <section className="space-y-3.5">
                    <div className="flex items-end justify-between">
                      <div>
                        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                          Discover Apps
                        </h1>
                        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                          Install native Flathub, Arch / CachyOS, AUR, or drop any package file directly onto Condor.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSection('drop')}
                        className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        Have an .AppImage or .exe?
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                      {featuredApps.map((app) => {
                        const isBusy = runningTargetIds.has(app.package_id);
                        return (
                          <div
                            key={app.id}
                            onClick={() =>
                              setDetailApp({
                                id: app.id,
                                name: app.name,
                                summary: app.summary,
                                description: app.description,
                                category: app.category,
                                source: app.installed_source || app.source,
                                package_id: app.installed_package || app.package_id,
                                version: app.version,
                                size_label: app.size_hint,
                                developer: app.developer,
                                accent: app.accent,
                                thumb_motif: app.thumb_motif,
                                icon_url: app.icon_url,
                                thumb_url: app.thumb_url,
                                installed: app.installed,
                                removable: true,
                                protected: false,
                              })
                            }
                            className="group rounded-2xl overflow-hidden bg-white dark:bg-[#111622] border border-slate-200/80 dark:border-white/[0.07] hover:border-blue-500/50 transition-all cursor-pointer flex flex-col"
                          >
                            <AppThumbnail
                              name={app.name}
                              accent={app.accent}
                              motif={app.thumb_motif}
                              iconUrl={app.icon_url}
                              thumbUrl={app.thumb_url}
                            />
                            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                                    {app.name}
                                  </h3>
                                  <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 shrink-0">
                                    {app.category}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                                  {app.summary}
                                </p>
                              </div>

                              <div className="flex items-center justify-between gap-2 pt-1">
                                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num truncate">
                                  {formatSourceShort(app.source)} · {app.size_hint}
                                </span>
                                {app.installed ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleLaunch({
                                        desktop_id: `${app.installed_package || app.package_id}.desktop`,
                                        source: app.installed_source || app.source,
                                        package_id: app.installed_package || app.package_id,
                                        exec: '',
                                        name: app.name,
                                      });
                                    }}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-white/[0.08] hover:bg-slate-200 dark:hover:bg-white/[0.14] text-slate-800 dark:text-white text-xs font-semibold cursor-pointer"
                                  >
                                    <ExternalLink className="w-3 h-3" />
                                    Open
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleInstallCatalogApp(app);
                                    }}
                                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer transition-colors"
                                  >
                                    {isBusy ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <Download className="w-3 h-3" />
                                    )}
                                    {isBusy ? 'Installing' : 'Install'}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Full Catalog / Live Search Results */}
                <section className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                      {searchQuery.trim()
                        ? `Results for “${searchQuery.trim()}”`
                        : category === 'All'
                          ? 'Popular & Curated Apps'
                          : category}
                    </h2>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                      {searching ? 'Searching repositories…' : `${discoverApps.length} apps`}
                    </span>
                  </div>

                  {searching && discoverApps.length === 0 ? (
                    <div className="py-16 flex flex-col items-center justify-center text-slate-500 dark:text-slate-400 gap-2.5">
                      <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                      <span className="text-sm">Searching Flathub, Arch repos, and AUR…</span>
                    </div>
                  ) : discoverApps.length === 0 ? (
                    <div className="rounded-2xl p-12 text-center bg-white dark:bg-[#111622] border border-slate-200/80 dark:border-white/[0.07]">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                        No matching applications found.
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Try another keyword, switch source tabs, or drop an installer file directly into Condor.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                      {discoverApps.map((app) => {
                        const isBusy = runningTargetIds.has(app.package_id);
                        return (
                          <div
                            key={app.id}
                            onClick={() =>
                              setDetailApp({
                                id: app.id,
                                name: app.name,
                                summary: app.summary,
                                description: app.description,
                                category: app.category,
                                source: app.installed_source || app.source,
                                package_id: app.installed_package || app.package_id,
                                version: app.version,
                                size_label: app.size_hint,
                                developer: app.developer,
                                accent: app.accent,
                                thumb_motif: app.thumb_motif,
                                icon_url: app.icon_url,
                                thumb_url: app.thumb_url,
                                installed: app.installed,
                                removable: true,
                                protected: false,
                              })
                            }
                            className="group rounded-2xl overflow-hidden bg-white dark:bg-[#111622] border border-slate-200/80 dark:border-white/[0.07] hover:border-blue-500/50 transition-all cursor-pointer flex flex-col"
                          >
                            <AppThumbnail
                              name={app.name}
                              accent={app.accent}
                              motif={app.thumb_motif}
                              iconUrl={app.icon_url}
                              thumbUrl={app.thumb_url}
                            />
                            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                              <div>
                                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                                  {app.name}
                                </h3>
                                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                                  {app.summary}
                                </p>
                              </div>

                              <div className="flex items-center justify-between gap-2 pt-1">
                                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num truncate">
                                  {formatSourceShort(app.source)} · {app.size_hint}
                                </span>
                                {app.installed ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setUninstallTarget({
                                        name: app.name,
                                        source: app.installed_source || app.source,
                                        package_id: app.installed_package || app.package_id,
                                        desktop_path: '',
                                        size_label: app.size_hint,
                                      });
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-semibold cursor-pointer transition-colors"
                                    title="Uninstall app"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Remove
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleInstallCatalogApp(app);
                                    }}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer transition-colors"
                                  >
                                    {isBusy ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <Download className="w-3 h-3" />
                                    )}
                                    {isBusy ? 'Installing' : 'Install'}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* ==================== INSTALLED APPS / UNIVERSAL UNINSTALLER ==================== */}
            {section === 'installed' && (
              <div className="max-w-7xl mx-auto space-y-6">
                {/* Header & Summary KPIs */}
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                      Installed Apps & Uninstaller
                    </h1>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                      Manage and cleanly uninstall every application on Goshawk OS — including pre-installed apps, Flatpaks, AUR packages, and AppImages.
                    </p>
                  </div>

                  <div className="flex items-center gap-6 text-xs">
                    <div>
                      <div className="text-slate-400 dark:text-slate-500">Installed</div>
                      <div className="font-mono-num text-lg font-bold text-slate-900 dark:text-white">
                        {installedMetrics.total}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 dark:text-slate-500">Removable</div>
                      <div className="font-mono-num text-lg font-bold text-slate-900 dark:text-white">
                        {installedMetrics.removable}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 dark:text-slate-500">Total Size</div>
                      <div className="font-mono-num text-lg font-bold text-slate-900 dark:text-white">
                        {installedMetrics.footprint}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Filter & Toolbar Row */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-200/80 dark:border-white/[0.07]">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {(
                      [
                        { id: 'all', label: 'All Sources' },
                        { id: 'pacman', label: 'Arch / CachyOS' },
                        { id: 'flatpak', label: 'Flathub' },
                        { id: 'aur', label: 'AUR' },
                        { id: 'local', label: 'AppImage & Portable' },
                        { id: 'goshawk', label: 'Goshawk Suite' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setInstalledSourceFilter(f.id)}
                        className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                          installedSourceFilter === f.id
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.06]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    <label className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeCli}
                        onChange={(e) => setIncludeCli(e.target.checked)}
                        className="rounded border-slate-400 text-blue-600 focus:ring-blue-500"
                      />
                      <span>CLI packages</span>
                    </label>

                    <select
                      value={installedSort}
                      onChange={(e) => setInstalledSort(e.target.value as 'name' | 'size' | 'source')}
                      className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#111622] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 text-xs focus:outline-none focus:border-blue-500"
                    >
                      <option value="name">Sort: Name</option>
                      <option value="size">Sort: Largest First</option>
                      <option value="source">Sort: Source</option>
                    </select>

                    <div className="flex items-center bg-slate-100 dark:bg-[#151C2B] p-0.5 rounded-lg border border-slate-200/70 dark:border-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => setInstalledView('grid')}
                        className={`p-1.5 rounded-md cursor-pointer ${
                          installedView === 'grid'
                            ? 'bg-white dark:bg-[#222C42] text-slate-900 dark:text-white'
                            : 'text-slate-500'
                        }`}
                        title="Thumbnail grid view"
                      >
                        <LayoutGrid className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setInstalledView('list')}
                        className={`p-1.5 rounded-md cursor-pointer ${
                          installedView === 'list'
                            ? 'bg-white dark:bg-[#222C42] text-slate-900 dark:text-white'
                            : 'text-slate-500'
                        }`}
                        title="Compact list view"
                      >
                        <List className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {loadingInstalled ? (
                  <div className="py-16 flex flex-col items-center justify-center text-slate-500 dark:text-slate-400 gap-2.5">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                    <span className="text-sm">Scanning installed applications…</span>
                  </div>
                ) : filteredInstalled.length === 0 ? (
                  <div className="rounded-2xl p-12 text-center bg-white dark:bg-[#111622] border border-slate-200/80 dark:border-white/[0.07]">
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      No installed apps match this filter.
                    </p>
                  </div>
                ) : installedView === 'grid' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                    {filteredInstalled.map((app) => {
                      const isBusy = runningTargetIds.has(app.package_id);
                      return (
                        <div
                          key={`${app.id}-${app.desktop_id}`}
                          onClick={() =>
                            setDetailApp({
                              id: app.id,
                              name: app.name,
                              summary: app.summary,
                              description: app.summary,
                              category: app.category,
                              source: app.source,
                              package_id: app.package_id,
                              version: app.version,
                              size_label: app.size_label,
                              developer: formatSourceShort(app.source),
                              accent: app.accent,
                              thumb_motif: app.thumb_motif,
                              icon_url: app.icon_url,
                              thumb_url: app.thumb_url,
                              installed: true,
                              removable: app.removable,
                              protected: app.protected,
                              desktop_id: app.desktop_id,
                              desktop_path: app.desktop_path,
                              exec: app.exec,
                            })
                          }
                          className="group rounded-2xl overflow-hidden bg-white dark:bg-[#111622] border border-slate-200/80 dark:border-white/[0.07] hover:border-blue-500/50 transition-all cursor-pointer flex flex-col"
                        >
                          <AppThumbnail
                            name={app.name}
                            accent={app.accent}
                            motif={app.thumb_motif}
                            iconUrl={app.icon_url}
                            thumbUrl={app.thumb_url}
                          />
                          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                            <div>
                              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                                {app.name}
                              </h3>
                              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                                {app.summary}
                              </p>
                            </div>

                            <div className="space-y-2.5 pt-1">
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num truncate">
                                {formatSourceShort(app.source)}
                                {app.size_label !== '—' ? ` · ${app.size_label}` : ''}
                                {app.version ? ` · ${app.version}` : ''}
                              </div>

                              <div className="flex items-center justify-between gap-2">
                                {app.desktop_id || app.exec ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleLaunch({
                                        desktop_id: app.desktop_id,
                                        source: app.source,
                                        package_id: app.package_id,
                                        exec: app.exec,
                                        name: app.name,
                                      });
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-200 text-xs font-semibold cursor-pointer transition-colors"
                                  >
                                    <ExternalLink className="w-3 h-3" />
                                    Open
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-slate-400 font-mono-num">CLI</span>
                                )}

                                {app.removable && !app.protected ? (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setUninstallTarget({
                                        name: app.name,
                                        source: app.source,
                                        package_id: app.package_id,
                                        desktop_path: app.desktop_path,
                                        size_label: app.size_label,
                                      });
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-50 text-rose-600 dark:text-rose-400 text-xs font-semibold cursor-pointer transition-colors"
                                  >
                                    {isBusy ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <Trash2 className="w-3 h-3" />
                                    )}
                                    Uninstall
                                  </button>
                                ) : (
                                  <span
                                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 dark:text-slate-500"
                                    title="Protected Goshawk OS core package"
                                  >
                                    <Shield className="w-3 h-3" />
                                    Core
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-2xl overflow-hidden bg-white dark:bg-[#111622] border border-slate-200/80 dark:border-white/[0.07] divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                    {filteredInstalled.map((app) => {
                      const isBusy = runningTargetIds.has(app.package_id);
                      return (
                        <div
                          key={`${app.id}-${app.desktop_id}`}
                          className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <AppThumbnail
                              name={app.name}
                              accent={app.accent}
                              motif={app.thumb_motif}
                              iconUrl={app.icon_url}
                              thumbUrl={app.thumb_url}
                              compact
                            />
                            <div className="min-w-0">
                              <div className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                                {app.name}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                {formatSourceShort(app.source)} ·{' '}
                                <span className="font-mono-num">{app.package_id}</span>
                                {app.version ? ` · ${app.version}` : ''}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <span className="hidden sm:inline font-mono-num text-xs text-slate-500 dark:text-slate-400 w-20 text-right">
                              {app.size_label}
                            </span>

                            {app.desktop_id || app.exec ? (
                              <button
                                type="button"
                                onClick={() =>
                                  handleLaunch({
                                    desktop_id: app.desktop_id,
                                    source: app.source,
                                    package_id: app.package_id,
                                    exec: app.exec,
                                    name: app.name,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                              >
                                <ExternalLink className="w-3 h-3" />
                                Open
                              </button>
                            ) : null}

                            {app.removable && !app.protected ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  setUninstallTarget({
                                    name: app.name,
                                    source: app.source,
                                    package_id: app.package_id,
                                    desktop_path: app.desktop_path,
                                    size_label: app.size_label,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                Uninstall
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500 px-2">
                                <Shield className="w-3.5 h-3.5" />
                                Core
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ==================== DROP TO INSTALL VIEW ==================== */}
            {section === 'drop' && (
              <DropInstallWorkspace
                busy={dropBusy}
                hasNativePicker={Boolean(health?.has_native_picker)}
                onNativePick={handleNativePick}
                onFileSelected={handleDroppedFile}
              />
            )}

            {/* ==================== UPDATES VIEW ==================== */}
            {section === 'updates' && (
              <div className="max-w-4xl mx-auto space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                      System & App Updates
                    </h1>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                      Keep Goshawk OS packages and Flathub applications fresh in one click.
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={checkingUpdates}
                      onClick={() => refreshUpdates(backendLive)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#111622] border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdates ? 'animate-spin' : ''}`} />
                      Check Now
                    </button>
                    {updates.length > 0 && (
                      <button
                        type="button"
                        disabled={runningTargetIds.has('all')}
                        onClick={handleUpdateAll}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Update All ({updates.length})
                      </button>
                    )}
                  </div>
                </div>

                {updates.length === 0 ? (
                  <div className="rounded-2xl p-12 text-center bg-white dark:bg-[#111622] border border-slate-200/80 dark:border-white/[0.07]">
                    <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-3" />
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Everything is up to date
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      All Goshawk OS packages and Flatpak applications are on their latest versions.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-2xl overflow-hidden bg-white dark:bg-[#111622] border border-slate-200/80 dark:border-white/[0.07] divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                    {updates.map((u) => (
                      <div
                        key={u.id}
                        className="px-5 py-3.5 flex items-center justify-between gap-4"
                      >
                        <div className="min-w-0">
                          <div className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                            {u.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {u.source === 'flatpak' ? 'Flathub' : 'Arch / CachyOS'}
                          </div>
                        </div>
                        <div className="font-mono-num text-xs text-slate-500 dark:text-slate-400 shrink-0">
                          <span>{u.current_version}</span>
                          <span className="mx-2 text-slate-400">→</span>
                          <span className="text-blue-600 dark:text-blue-400 font-semibold">
                            {u.new_version}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </main>

          {/* Bottom Expandable Activity / Live Job Drawer */}
          <ActivityDrawer jobs={jobs} />
        </div>
      </div>

      {/* Modals */}
      <DroppedFileModal
        file={activeDropFile}
        onClose={() => setActiveDropFile(null)}
        onConfirm={handleConfirmDropInstall}
      />

      <AppDetailModal
        app={detailApp}
        busy={detailApp ? runningTargetIds.has(detailApp.package_id) : false}
        onClose={() => setDetailApp(null)}
        onInstall={(app) => {
          setDetailApp(null);
          handleInstallCatalogApp({
            source: app.source,
            package_id: app.package_id,
            name: app.name,
            accent: app.accent,
            thumb_motif: app.thumb_motif,
            summary: app.summary,
            version: app.version,
            size_hint: app.size_label,
          });
        }}
        onLaunch={(app) => {
          handleLaunch({
            desktop_id: app.desktop_id || `${app.package_id}.desktop`,
            source: app.source,
            package_id: app.package_id,
            exec: app.exec || '',
            name: app.name,
          });
        }}
        onUninstall={(app) => {
          setDetailApp(null);
          setUninstallTarget({
            name: app.name,
            source: app.source,
            package_id: app.package_id,
            desktop_path: app.desktop_path || '',
            size_label: app.size_label,
          });
        }}
      />

      <UninstallConfirmModal
        target={uninstallTarget}
        onCancel={() => setUninstallTarget(null)}
        onConfirm={handleConfirmUninstall}
      />
    </div>
  );
};

export default CondorApp;
