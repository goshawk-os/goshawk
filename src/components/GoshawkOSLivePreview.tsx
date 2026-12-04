import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Folder,
  Globe,
  HardDrive,
  Italic,
  LayoutGrid,
  List,
  Maximize2,
  Minimize2,
  Minus,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  Square,
  Terminal,
  Trash2,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import { AppLauncherOverlay } from './goshawk-preview/AppLauncherOverlay';
import { CoastSystemMenu } from './goshawk-preview/CoastSystemMenu';
import { ControlCentreWindow } from './goshawk-preview/ControlCentreWindow';
import { LaunchpadOverlay } from './goshawk-preview/LaunchpadOverlay';
import { AegisBrowserWindow } from './goshawk-preview/AegisBrowserWindow';
import {
  ALT_DOCK_APPS,
  APP_CATALOG,
  DARK_LIGHT_TASKBAR_APPS,
  FASTFETCH_SPECS,
  START_ICON_MAP,
  STEAM_GAMES,
  VLC_TRACKS,
  type AllAppsMode,
  type AppCatalogMeta,
  type AppsSubTab,
  type BravePageId,
  type CCPageId,
  type DolphinFolder,
  type SavedCustomTheme,
  type SimTheme,
  type StartIconStyle,
  type TrayPopup,
  type WinGeometry,
  type WinId,
} from './goshawk-preview/types';

interface GoshawkOSLivePreviewProps {
  theme: 'dark' | 'light' | 'passive';
  panelSurface: string;
  headingText: string;
  bodyText: string;
  mutedText: string;
  accentText: string;
  dividerClass: string;
}

const INITIAL_WINDOWS: Record<WinId, WinGeometry> = {
  'control-centre': { x: 56, y: 24, w: 836, h: 496, minimized: false, maximized: false, snap: null },
  condor: { x: 84, y: 30, w: 780, h: 482, minimized: false, maximized: false, snap: null },
  dolphin: { x: 120, y: 46, w: 660, h: 424, minimized: false, maximized: false, snap: null },
  aegis: { x: 64, y: 22, w: 840, h: 500, minimized: false, maximized: false, snap: null },
  brave: { x: 92, y: 34, w: 744, h: 458, minimized: false, maximized: false, snap: null },
  steam: { x: 112, y: 40, w: 716, h: 444, minimized: false, maximized: false, snap: null },
  wps: { x: 140, y: 48, w: 670, h: 432, minimized: false, maximized: false, snap: null },
  vlc: { x: 185, y: 78, w: 540, h: 350, minimized: false, maximized: false, snap: null },
  konsole: { x: 146, y: 52, w: 700, h: 416, minimized: false, maximized: false, snap: null },
  'exe-helper': { x: 246, y: 118, w: 458, h: 256, minimized: false, maximized: false, snap: null },
};

const WIN_META: Record<WinId, { title: string; icon: string }> = {
  'control-centre': {
    title: 'System Settings',
    icon: '/goshawk-preview/icons/systemsettings.svg',
  },
  condor: {
    title: 'Condor — Universal App Store',
    icon: '/goshawk-preview/icons/condor.svg',
  },
  dolphin: { title: 'Dolphin — Files', icon: '/goshawk-preview/icons/dolphin.svg' },
  aegis: { title: 'Aegis — Private Browser', icon: '/goshawk-preview/icons/aegis.svg' },
  brave: { title: 'Brave Web Browser', icon: '/goshawk-preview/icons/brave.svg' },
  steam: { title: 'Steam', icon: '/goshawk-preview/icons/steam.svg' },
  wps: { title: 'Kate — Text Editor', icon: '/goshawk-preview/icons/okular.svg' },
  vlc: { title: 'VLC Media Player', icon: '/goshawk-preview/icons/vlc.svg' },
  konsole: { title: 'Konsole — goshawk@goshawk-os:~', icon: '/goshawk-preview/icons/konsole.svg' },
  'exe-helper': {
    title: 'Windows App Helper',
    icon: '/goshawk-preview/icons/condor.svg',
  },
};

const GOSHAWK_FASTFETCH_ASCII_LINES: Array<Array<[string, 'cyan' | 'amber' | 'white']>> = [
  [["|\\                                      ./'", 'cyan']],
  [["|\\\\ |\\                               .////'", 'cyan']],
  [["|\\\\\\ \\\\ |\\                        .//////'", 'cyan']],
  [["|\\\\\\\\ \\\\\\\\ \\\\                  ./////////'", 'cyan']],
  [[' \\ \\\\\\\\\\ \\\\\\\\ \\\\ .          .', 'cyan'], ['===########', 'amber'], ["/'", 'cyan']],
  [['  \\ ', 'cyan'], ['###', 'amber'], ['\\\\\\\\\\\\\\ \\\\\\\\ .    .', 'cyan'], ['############', 'amber'], ["///'", 'cyan']],
  [['   \\ ', 'cyan'], ['########', 'amber'], ['\\\\\\\\\\\\\\ \\ .', 'cyan'], ['############', 'amber'], ["////'", 'cyan']],
  [['    `-', 'cyan'], ['.###########', 'amber'], ['\\\\\\\\\\', 'cyan'], ['###########', 'amber'], ["/////'", 'cyan']],
  [['       `-', 'cyan'], ['.###########', 'amber'], ['//', 'cyan'], ['##########', 'amber'], ["/////'", 'cyan']],
  [['          `-', 'cyan'], ['.###################', 'amber'], ["/////'", 'cyan']],
  [['        .//////.', 'cyan'], ['###############', 'amber'], ["/////'", 'cyan']],
  [['      ./////`  `', 'cyan'], ['###*#####*#####', 'amber'], ["////'", 'cyan']],
  [['     ////', 'cyan'], ['(o)', 'white'], ['\\', 'cyan'], ['####*#####*#####*#', 'amber'], ['\\\\..', 'cyan']],
  [['    ///', 'cyan'], ["####/'   `#####*#####`", 'amber'], ['\\\\\\\\\\\\..', 'cyan']],
  [['    `(/', 'cyan'], ["'        `/##\\  `###`  ", 'amber'], ['\\=\\=\\=\\..', 'cyan']],
  [['                 ', 'cyan'], ['/##\\  ,/##\\   ', 'amber'], ['\\=\\=\\=\\=\\', 'cyan']],
  [['               <\'', 'cyan'], ['/  | ', 'amber'], ['<\'', 'cyan'], ['/  `\\   ', 'amber'], ['`=\\=\\=\\\'', 'cyan']],
  [['                   `\'      `\'     `==\\\'', 'cyan']],
];

const FASTFETCH_COLOR_MAP = {
  cyan: '#2DBEF8',
  amber: '#F28C28',
  white: '#F5F8FC',
} as const;

const FASTFETCH_LOGO_SVG = (
  <pre
    aria-label="Goshawk OS ASCII Fastfetch logo"
    className="font-mono text-[8.5px] sm:text-[9.5px] leading-[1.15] select-none shrink-0 m-0"
  >
    {GOSHAWK_FASTFETCH_ASCII_LINES.map((segments, rowIdx) => (
      <div key={rowIdx} className="whitespace-pre">
        {segments.map(([text, tone], segIdx) => (
          <span key={segIdx} style={{ color: FASTFETCH_COLOR_MAP[tone] }}>
            {text}
          </span>
        ))}
      </div>
    ))}
  </pre>
);

export const GoshawkOSLivePreview: React.FC<GoshawkOSLivePreviewProps> = ({
  theme,
  panelSurface,
  headingText,
  bodyText,
  mutedText,
  accentText,
  dividerClass,
}) => {
  const isLightSite = theme === 'light';
  const isPassiveSite = theme === 'passive';

  // Optional real Cloud KVM/noVNC VM detection
  const [liveVmUrl, setLiveVmUrl] = useState<string | null>(null);
  const [vmModeActive, setVmModeActive] = useState(false);

  // Desktop environment state
  const [simTheme, setSimTheme] = useState<SimTheme>('dark');
  const [taskbarAlign, setTaskbarAlign] = useState<'center' | 'left'>('center');
  const [allAppsMode, setAllAppsMode] = useState<AllAppsMode>('alphabetical');
  const [startIconStyle, setStartIconStyle] = useState<StartIconStyle>('tile');
  const [accentHex, setAccentHex] = useState<string>('#60CDFF');
  const [accentBtnHex, setAccentBtnHex] = useState<string>('#0078D4');
  const [savedThemes, setSavedThemes] = useState<SavedCustomTheme[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // System hardware/display/audio state
  const [nightLightPct, setNightLightPct] = useState(0);
  const [refreshRate, setRefreshRate] = useState<'60Hz' | '144Hz' | '240Hz'>('144Hz');
  const [vrrEnabled, setVrrEnabled] = useState(true);
  const [volume, setVolume] = useState(74);
  const [muted, setMuted] = useState(false);
  const [wifiConnected, setWifiConnected] = useState(true);

  // Overlays & menus
  const [trayPopup, setTrayPopup] = useState<TrayPopup>(null);
  const [launcherOpen, setLauncherOpen] = useState(false);
  const [coastMenuOpen, setCoastMenuOpen] = useState(false);
  const [forceQuitOpen, setForceQuitOpen] = useState(false);
  const [forceQuitSelected, setForceQuitSelected] = useState<WinId | null>(null);
  const [recentWins, setRecentWins] = useState<WinId[]>(['aegis', 'control-centre', 'dolphin', 'condor']);
  const [launcherAnchor, setLauncherAnchor] = useState<'bottom-center' | 'bottom-left' | 'top-left'>(
    'bottom-center'
  );
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const [startBtnCtx, setStartBtnCtx] = useState<{ x: number; y: number } | null>(null);

  // Window manager state
  const [openWins, setOpenWins] = useState<WinId[]>(['control-centre', 'aegis']);
  const [zOrder, setZOrder] = useState<WinId[]>(['control-centre', 'aegis']);
  const [winGeom, setWinGeom] = useState<Record<WinId, WinGeometry>>(INITIAL_WINDOWS);
  const [dragState, setDragState] = useState<{
    id: WinId;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    snapPreview: 'left' | 'right' | null;
  } | null>(null);
  const workspaceRef = useRef<HTMLDivElement | null>(null);

  // System Settings navigation & app state
  const [ccPage, setCcPage] = useState<CCPageId>('home');
  const [ccHistory, setCcHistory] = useState<CCPageId[]>([]);
  const [appsSubTab, setAppsSubTab] = useState<AppsSubTab>('featured');
  const [installedAppIds, setInstalledAppIds] = useState<string[]>(['heroic', 'lutris']);
  const [busyAppId, setBusyAppId] = useState<string | null>(null);
  const [altBanner, setAltBanner] = useState<{ sourceExe: string; highlights: string[] } | null>(null);
  const [installedAppImages, setInstalledAppImages] = useState<
    { name: string; file: string; size: string }[]
  >([]);
  const [condorQuery, setCondorQuery] = useState('');
  const [condorDropHover, setCondorDropHover] = useState(false);

  // Wallpaper & toast state
  const [customWallpaperUrl, setCustomWallpaperUrl] = useState<string | null>(null);
  const [customWallpaperTitle, setCustomWallpaperTitle] = useState<string | null>(null);
  const [autoRotateOn, setAutoRotateOn] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // App-specific states
  const [dolphinFolder, setDolphinFolder] = useState<DolphinFolder>('downloads');
  const [userDocs, setUserDocs] = useState<{ name: string; content: string }[]>([
    {
      name: 'Welcome to Goshawk OS.txt',
      content:
        'Goshawk OS (goshawk-os.com) ships lean and fast with Condor, Merlin Assistant, Vulture, and Lyrebird built in — and lets you install OnlyOffice or LibreOffice in one click through Condor.\n\nTry editing this note or clicking Save to Documents — it updates directly inside Dolphin!',
    },
  ]);
  const [wpsTitle, setWpsTitle] = useState('Welcome to Goshawk OS.txt');
  const [wpsBody, setWpsBody] = useState(
    'Goshawk OS (goshawk-os.com) ships lean and fast with Condor, Merlin Assistant, Vulture, and Lyrebird built in — and lets you install OnlyOffice or LibreOffice in one click through Condor.\n\nTry editing this note or clicking Save to Documents — it updates directly inside Dolphin!'
  );
  const [wpsBold, setWpsBold] = useState(false);
  const [wpsItalic, setWpsItalic] = useState(false);
  const [bravePage, setBravePage] = useState<BravePageId>('goshawk');
  const [steamSelected, setSteamSelected] = useState(STEAM_GAMES[0].id);
  const [steamRunningGame, setSteamRunningGame] = useState<string | null>(null);
  const [vlcTrackIdx, setVlcTrackIdx] = useState(1);
  const [vlcPlaying, setVlcPlaying] = useState(false);
  const [exeTarget, setExeTarget] = useState('PhotoshopSetup.exe');

  // Konsole state
  const [konsoleInput, setKonsoleInput] = useState('');
  const [konsoleHistory, setKonsoleHistory] = useState<
    { cmd?: string; type: 'fastfetch' | 'text'; lines?: string[] }[]
  >([{ type: 'fastfetch' }]);
  const konsoleEndRef = useRef<HTMLDivElement | null>(null);

  // Live clock & date
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);

  // Optional Cloud VM detection
  useEffect(() => {
    let active = true;
    fetch('/api/goshawk/live-vm-config', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.enabled && data?.streamUrl) {
          setLiveVmUrl(data.streamUrl);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

  useEffect(() => {
    if (konsoleEndRef.current) {
      konsoleEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [konsoleHistory]);

  // Smooth window dragging & left/right snap
  useEffect(() => {
    if (!dragState) return;
    const onMove = (e: PointerEvent) => {
      const rect = workspaceRef.current?.getBoundingClientRect();
      if (!rect) return;
      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;
      const nextX = Math.max(-160, Math.min(rect.width - 140, dragState.origX + dx));
      const nextY = Math.max(0, Math.min(rect.height - 60, dragState.origY + dy));
      const relX = e.clientX - rect.left;
      const snapPreview: 'left' | 'right' | null =
        relX < 28 ? 'left' : relX > rect.width - 28 ? 'right' : null;
      setDragState((prev) => (prev ? { ...prev, snapPreview } : null));
      setWinGeom((prev) => ({
        ...prev,
        [dragState.id]: {
          ...prev[dragState.id],
          x: nextX,
          y: nextY,
          maximized: false,
          snap: null,
        },
      }));
    };
    const onUp = () => {
      if (dragState.snapPreview) {
        const snapSide = dragState.snapPreview;
        setWinGeom((prev) => ({
          ...prev,
          [dragState.id]: {
            ...prev[dragState.id],
            maximized: false,
            snap: snapSide,
          },
        }));
      }
      setDragState(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragState]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((cur) => (cur === msg ? null : cur)), 3200);
  };

  // Built-in 4K Goshawk OS wallpapers
  const wallpaperChoices = useMemo(
    () => [
      { title: 'Goshawk Dark', url: '/goshawk-preview/wallpaper-dark.jpg?v=2' },
      { title: 'Goshawk Light', url: '/goshawk-preview/wallpaper-light.jpg?v=2' },
      { title: 'Goshawk Coast Dark', url: '/goshawk-preview/wallpaper-coast-dark.svg' },
      { title: 'Goshawk Coast Light', url: '/goshawk-preview/wallpaper-coast-light.svg' },
      { title: 'Goshawk Bloom Dark', url: '/goshawk-preview/wallpaper-dark.svg' },
      { title: 'Goshawk Bloom Light', url: '/goshawk-preview/wallpaper-light.svg' },
    ],
    []
  );

  const themeWallpaperMap: Record<SimTheme, { url: string; title: string }> = {
    dark: { url: '/goshawk-preview/wallpaper-dark.jpg?v=2', title: 'Goshawk Dark' },
    light: { url: '/goshawk-preview/wallpaper-light.jpg?v=2', title: 'Goshawk Light' },
    'coast-dark': { url: '/goshawk-preview/wallpaper-coast-dark.svg', title: 'Goshawk Coast Dark' },
    'coast-light': { url: '/goshawk-preview/wallpaper-coast-light.svg', title: 'Goshawk Coast Light' },
  };
  const activeWallpaperUrl = customWallpaperUrl || themeWallpaperMap[simTheme].url;
  const activeWallpaperTitle = customWallpaperTitle || themeWallpaperMap[simTheme].title;

  const isSimCoast = simTheme === 'coast-dark' || simTheme === 'coast-light';
  const isSimLight = simTheme === 'light' || simTheme === 'coast-light';
  const isSimTopBarDock = isSimCoast;
  const activeAccent = isSimCoast
    ? isSimLight
      ? '#007AFF'
      : '#0A84FF'
    : isSimLight
    ? '#2B506E'
    : accentHex;
  const primaryBtnBg = isSimCoast
    ? isSimLight
      ? '#007AFF'
      : '#0A84FF'
    : isSimLight
    ? '#2B506E'
    : accentBtnHex;

  const topActiveWin: WinId | null = useMemo(() => {
    for (let i = zOrder.length - 1; i >= 0; i--) {
      const id = zOrder[i];
      if (openWins.includes(id) && !winGeom[id].minimized) return id;
    }
    return null;
  }, [zOrder, openWins, winGeom]);

  const navigateCC = (nextPage: CCPageId, subTab?: AppsSubTab) => {
    if (nextPage !== ccPage) {
      setCcHistory((prev) => [...prev.slice(-14), ccPage]);
      setCcPage(nextPage);
    }
    if (subTab) {
      setAppsSubTab(subTab);
    }
  };

  const goBackCC = () => {
    setCcHistory((prev) => {
      if (prev.length === 0) return prev;
      const target = prev[prev.length - 1];
      setCcPage(target);
      return prev.slice(0, -1);
    });
  };

  const focusWin = (id: WinId) => {
    setOpenWins((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setWinGeom((prev) => ({
      ...prev,
      [id]: { ...prev[id], minimized: false },
    }));
    setZOrder((prev) => [...prev.filter((w) => w !== id), id]);
    setRecentWins((prev) => [id, ...prev.filter((w) => w !== id)].slice(0, 6));
    setLauncherOpen(false);
    setCoastMenuOpen(false);
    setTrayPopup(null);
    setContextMenu(null);
    setStartBtnCtx(null);
  };

  const toggleTaskbarWin = (id: WinId) => {
    if (!openWins.includes(id)) {
      focusWin(id);
      return;
    }
    if (winGeom[id].minimized || topActiveWin !== id) {
      focusWin(id);
      return;
    }
    setWinGeom((prev) => ({
      ...prev,
      [id]: { ...prev[id], minimized: true },
    }));
  };

  const minimizeWin = (id: WinId) => {
    setWinGeom((prev) => ({ ...prev, [id]: { ...prev[id], minimized: true } }));
  };

  const toggleMaximizeWin = (id: WinId) => {
    setWinGeom((prev) => ({
      ...prev,
      [id]: { ...prev[id], maximized: !prev[id].maximized, snap: null },
    }));
  };

  const closeWin = (id: WinId) => {
    setOpenWins((prev) => prev.filter((w) => w !== id));
    setZOrder((prev) => prev.filter((w) => w !== id));
  };

  const applySimTheme = (next: SimTheme) => {
    setSimTheme(next);
    setCustomWallpaperUrl(null);
    setCustomWallpaperTitle(null);
    setLauncherOpen(false);
    setCoastMenuOpen(false);
    const labelMap: Record<SimTheme, string> = {
      dark: 'Goshawk Dark (Frosted Obsidian)',
      light: 'Goshawk Light (Soft Dove)',
      'coast-dark': 'Goshawk Coast Dark (System Menu + Floating Dock + App Grid)',
      'coast-light': 'Goshawk Coast Light (Bright Frosted Glass + App Grid)',
    };
    showToast(`Theme switched to ${labelMap[next]}`);
  };

  const rotateWallpaperNow = () => {
    if (wallpaperChoices.length === 0) return;
    const curIdx = wallpaperChoices.findIndex((w) => w.url === activeWallpaperUrl);
    const next = wallpaperChoices[(curIdx + 1) % wallpaperChoices.length];
    setCustomWallpaperUrl(next.url);
    setCustomWallpaperTitle(next.title);
    showToast(`Wallpaper rotated to ${next.title}`);
  };

  const handleInstallToggle = (app: AppCatalogMeta) => {
    if (busyAppId) return;
    const isInstalled = installedAppIds.includes(app.id);
    setBusyAppId(app.id);
    window.setTimeout(() => {
      setInstalledAppIds((prev) =>
        isInstalled ? prev.filter((x) => x !== app.id) : [...prev, app.id]
      );
      setBusyAppId(null);
      showToast(
        isInstalled
          ? `Removed ${app.name} (${app.source})`
          : `Installed ${app.name} via ${app.source}`
      );
    }, 520);
  };

  const handleLocalFile = (filename: string) => {
    const lower = filename.toLowerCase();
    if (lower.endsWith('.appimage')) {
      const cleanName = filename.replace(/[-_.\d]*\.appimage$/i, '') || 'AppImage App';
      const title = cleanName.charAt(0).toUpperCase() + cleanName.slice(1);
      setInstalledAppImages((prev) => {
        if (prev.some((x) => x.file === filename)) return prev;
        return [...prev, { name: title, file: filename, size: '112 MB' }];
      });
      showToast(`Installed ${title} into ~/Applications & pinned to App Launcher`);
    } else if (lower.endsWith('.exe') || lower.endsWith('.msi')) {
      setExeTarget(filename);
      focusWin('exe-helper');
    } else {
      showToast(`Opened ${filename} in Goshawk OS`);
    }
  };

  const handleSaveWpsDoc = () => {
    const cleanTitle = wpsTitle.trim().endsWith('.docx')
      ? wpsTitle.trim()
      : `${wpsTitle.trim() || 'Document'}.docx`;
    setWpsTitle(cleanTitle);
    setUserDocs((prev) => {
      const idx = prev.findIndex((d) => d.name === cleanTitle);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { name: cleanTitle, content: wpsBody };
        return copy;
      }
      return [...prev, { name: cleanTitle, content: wpsBody }];
    });
    showToast(`Saved ${cleanTitle} to ~/Documents`);
  };

  const handleKonsoleCommand = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const arg = parts.slice(1).join(' ').toLowerCase();

    if (cmd === 'clear') {
      setKonsoleHistory([]);
      return;
    }
    if (cmd === 'fastfetch' || cmd === 'neofetch') {
      setKonsoleHistory((prev) => [...prev, { cmd: trimmed, type: 'fastfetch' }]);
      return;
    }
    if (cmd === 'help') {
      setKonsoleHistory((prev) => [
        ...prev,
        {
          cmd: trimmed,
          type: 'text',
          lines: [
            'Available commands in Goshawk OS Live Preview:',
            '  fastfetch                 Show Goshawk OS hardware & kernel summary',
            '  cat /etc/os-release       Inspect Goshawk OS Gaming Edition release info',
            '  uname -a                  Print CachyOS BORE gaming kernel info',
            '  free -h                   Show system RAM & ZRAM usage',
            '  uptime                    Show uptime and load averages',
            '  ls                        List ~/Downloads & ~/Documents',
            '  theme <dark|light|coast-dark|coast-light>  Switch theme live',
            '  align <center|left>       Align bottom taskbar live',
            '  systemsettings            Launch native KDE System Settings',
            '  condor                    Launch Condor Universal App Store',
            '  kate                      Launch Kate text editor',
            '  clear                     Clear terminal output',
          ],
        },
      ]);
      return;
    }
    if (trimmed.toLowerCase() === 'cat /etc/os-release') {
      setKonsoleHistory((prev) => [
        ...prev,
        {
          cmd: trimmed,
          type: 'text',
          lines: [
            'NAME="Goshawk OS"',
            'PRETTY_NAME="Goshawk OS Gaming Edition"',
            'ID=goshawk',
            'ID_LIKE=arch',
            'BUILD_ID=rolling',
            'HOME_URL="https://goshawk-os.com"',
          ],
        },
      ]);
      return;
    }
    if (cmd === 'uname') {
      setKonsoleHistory((prev) => [
        ...prev,
        {
          cmd: trimmed,
          type: 'text',
          lines: [
            'Linux goshawk-os 6.14.2-cachyos-bore #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux',
          ],
        },
      ]);
      return;
    }
    if (cmd === 'free') {
      setKonsoleHistory((prev) => [
        ...prev,
        {
          cmd: trimmed,
          type: 'text',
          lines: [
            '               total        used        free      shared  buff/cache   available',
            'Mem:            32Gi       2.2Gi        26Gi       142Mi       3.8Gi        29Gi',
            'Swap (zram):    16Gi          0B        16Gi',
          ],
        },
      ]);
      return;
    }
    if (cmd === 'uptime') {
      setKonsoleHistory((prev) => [
        ...prev,
        {
          cmd: trimmed,
          type: 'text',
          lines: [
            ` ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })} up 14 min,  1 user,  load average: 0.14, 0.19, 0.12`,
          ],
        },
      ]);
      return;
    }
    if (cmd === 'ls') {
      setKonsoleHistory((prev) => [
        ...prev,
        {
          cmd: trimmed,
          type: 'text',
          lines: [
            'Applications/  Desktop/  Documents/  Downloads/  Pictures/  Templates/',
            `Downloads: PhotoshopSetup.exe  Obsidian-1.7.7.AppImage`,
            `Documents: ${userDocs.map((d) => d.name).join('  ')}`,
          ],
        },
      ]);
      return;
    }
    if (
      cmd === 'theme' &&
      (arg === 'dark' ||
        arg === 'light' ||
        arg === 'coast-dark' ||
        arg === 'coast-light' ||
        arg === 'macos' ||
        arg === 'macos-dark' ||
        arg === 'macos-light')
    ) {
      const normalized: SimTheme =
        arg === 'macos' || arg === 'macos-dark'
          ? 'coast-dark'
          : arg === 'macos-light'
          ? 'coast-light'
          : (arg as SimTheme);
      applySimTheme(normalized);
      setKonsoleHistory((prev) => [
        ...prev,
        { cmd: trimmed, type: 'text', lines: [`Applied global theme: org.apexos.${normalized}`] },
      ]);
      return;
    }
    if (cmd === 'align' && (arg === 'center' || arg === 'left')) {
      setTaskbarAlign(arg);
      if (isSimTopBarDock) setSimTheme(isSimLight ? 'light' : 'dark');
      setKonsoleHistory((prev) => [
        ...prev,
        { cmd: trimmed, type: 'text', lines: [`goshawk-align: Taskbar set to ${arg}`] },
      ]);
      return;
    }
    if (cmd === 'systemsettings' || cmd === 'settings') {
      focusWin('control-centre');
      setKonsoleHistory((prev) => [
        ...prev,
        { cmd: trimmed, type: 'text', lines: ['Focused System Settings'] },
      ]);
      return;
    }
    if (cmd === 'condor') {
      focusWin('condor');
      setKonsoleHistory((prev) => [
        ...prev,
        { cmd: trimmed, type: 'text', lines: ['Focused Condor Universal App Store'] },
      ]);
      return;
    }
    if (cmd === 'kate') {
      focusWin('wps');
      setKonsoleHistory((prev) => [
        ...prev,
        { cmd: trimmed, type: 'text', lines: ['Focused Kate Text Editor'] },
      ]);
      return;
    }
    setKonsoleHistory((prev) => [
      ...prev,
      {
        cmd: trimmed,
        type: 'text',
        lines: [`bash: ${cmd}: command not found — type "help" for available preview commands`],
      },
    ]);
  };

  const resetPreviewSession = () => {
    setSimTheme('dark');
    setTaskbarAlign('center');
    setAllAppsMode('alphabetical');
    setStartIconStyle('tile');
    setAccentHex('#60CDFF');
    setAccentBtnHex('#0078D4');
    setCustomWallpaperUrl(null);
    setCustomWallpaperTitle(null);
    setNightLightPct(0);
    setOpenWins(['control-centre', 'aegis']);
    setZOrder(['control-centre', 'aegis']);
    setWinGeom(INITIAL_WINDOWS);
    setCcPage('home');
    setCcHistory([]);
    setLauncherOpen(false);
    setCoastMenuOpen(false);
    setForceQuitOpen(false);
    setTrayPopup(null);
    setContextMenu(null);
    setStartBtnCtx(null);
    showToast('Goshawk OS preview reset to default dark session');
  };

  const toggleLauncher = (anchor: 'bottom-center' | 'bottom-left' | 'top-left') => {
    setCoastMenuOpen(false);
    setTrayPopup(null);
    setContextMenu(null);
    setStartBtnCtx(null);
    if (launcherOpen && launcherAnchor === anchor) {
      setLauncherOpen(false);
    } else {
      setLauncherAnchor(anchor);
      setLauncherOpen(true);
    }
  };

  const formattedTime = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const formattedDate = now.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const formattedCoastDateTime = `${now.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })}  ${formattedTime}`;

  // Neutral frosted graphite (dark), Soft Dove (light), and Goshawk Coast (macOS-inspired frosted glass) chrome
  const winFrameClass = isSimCoast
    ? isSimLight
      ? 'bg-[#F3F5F8]/92 border-black/[0.15] text-[#1D1D1F] shadow-[0_22px_58px_rgba(0,0,0,0.22)]'
      : 'bg-[#1D1E23]/90 border-white/[0.16] text-[#F5F5F7] shadow-[0_26px_68px_rgba(0,0,0,0.72)]'
    : isSimLight
    ? 'bg-[#C6C4BE]/92 border-[#181A1E]/26 text-[#181A1E] shadow-[0_20px_54px_rgba(0,0,0,0.26)]'
    : 'bg-[#18191C]/88 border-white/[0.24] text-white shadow-[0_24px_64px_rgba(0,0,0,0.68)]';
  const winTitlebarClass = isSimCoast
    ? isSimLight
      ? 'bg-[#ECEDF0]/92 border-black/[0.08] text-[#1D1D1F]'
      : 'bg-[#26272D]/92 border-white/[0.08] text-[#F5F5F7]'
    : isSimLight
    ? 'bg-[#C6C4BE]/96 border-[#181A1E]/12 text-[#181A1E]'
    : 'bg-[#202020]/94 border-white/[0.08] text-white';
  const winBodyCardClass = isSimCoast
    ? isSimLight
      ? 'bg-white/95 border-black/[0.09] text-[#1D1D1F]'
      : 'bg-[#2A2B32]/92 border-white/[0.09] text-[#F5F5F7]'
    : isSimLight
    ? 'bg-[#DAD8D2]/95 border-[#181A1E]/[0.13] text-[#181A1E]'
    : 'bg-[#2B2C30]/92 border-white/[0.09] text-white';
  const winMutedClass = isSimCoast
    ? isSimLight
      ? 'text-[#6E6E73]'
      : 'text-[#A1A1AA]'
    : isSimLight
    ? 'text-[#3E4249]'
    : 'text-[#B2B6BE]';
  const winSubtleHover = isSimLight ? 'hover:bg-[#181A1E]/[0.08]' : 'hover:bg-white/[0.08]';
  const taskbarSurfaceClass = isSimCoast
    ? isSimLight
      ? 'bg-[#F4F6FA]/78 border-black/[0.12] text-[#1D1D1F]'
      : 'bg-[#16171C]/72 border-white/[0.14] text-white'
    : isSimLight
    ? 'bg-[#C6C4BE]/88 border-[#181A1E]/16 text-[#181A1E]'
    : 'bg-[#18191C]/84 border-white/[0.13] text-white';

  // Render any window frame
  const renderWindow = (id: WinId, content: React.ReactNode) => {
    if (!openWins.includes(id)) return null;
    const geom = winGeom[id];
    if (geom.minimized) return null;
    const isFocused = topActiveWin === id;
    const zIndex = 10 + zOrder.indexOf(id);

    const style: React.CSSProperties = geom.maximized
      ? { left: 0, top: 0, width: '100%', height: '100%', zIndex }
      : geom.snap === 'left'
      ? { left: 0, top: 0, width: '50%', height: '100%', zIndex }
      : geom.snap === 'right'
      ? { left: '50%', top: 0, width: '50%', height: '100%', zIndex }
      : {
          left: `${geom.x}px`,
          top: `${geom.y}px`,
          width: `min(${geom.w}px, calc(100% - 16px))`,
          height: `min(${geom.h}px, calc(100% - 16px))`,
          zIndex,
        };

    const meta = WIN_META[id];

    return (
      <div
        key={id}
        style={style}
        onPointerDown={() => {
          if (topActiveWin !== id) focusWin(id);
        }}
        className={`absolute flex flex-col border backdrop-blur-2xl overflow-hidden transition-shadow ${
          geom.maximized || geom.snap ? 'rounded-none' : isSimCoast ? 'rounded-[12px]' : 'rounded-[11px]'
        } ${winFrameClass} ${
          isFocused
            ? isSimLight
              ? 'ring-1 ring-[#181A1E]/20'
              : 'ring-1 ring-white/20'
            : 'opacity-[0.97]'
        }`}
      >
        {/* Titlebar (draggable, double-click to maximize) */}
        <div
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('button')) return;
            e.preventDefault();
            focusWin(id);
            setDragState({
              id,
              startX: e.clientX,
              startY: e.clientY,
              origX: geom.x,
              origY: geom.y,
              snapPreview: null,
            });
          }}
          onDoubleClick={() => toggleMaximizeWin(id)}
          className={`h-9 px-3 border-b flex items-center justify-between select-none shrink-0 cursor-grab active:cursor-grabbing ${winTitlebarClass}`}
        >
          {isSimCoast ? (
            <>
              {/* Left-side circular coral / amber / emerald window controls */}
              <div className="group/dots flex items-center gap-2 w-16 shrink-0">
                <button
                  type="button"
                  onClick={() => closeWin(id)}
                  title="Close"
                  className={`w-3 h-3 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
                    isFocused
                      ? 'bg-[#FF5F57] border border-[#E0443E]'
                      : isSimLight
                      ? 'bg-[#C8CBD1] border border-black/10'
                      : 'bg-[#484A52] border border-white/10'
                  }`}
                >
                  <X className="w-2 h-2 text-[#4D0000] opacity-0 group-hover/dots:opacity-100 stroke-[3]" />
                </button>
                <button
                  type="button"
                  onClick={() => minimizeWin(id)}
                  title="Minimize"
                  className={`w-3 h-3 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
                    isFocused
                      ? 'bg-[#FEBC2E] border border-[#D89E24]'
                      : isSimLight
                      ? 'bg-[#C8CBD1] border border-black/10'
                      : 'bg-[#484A52] border border-white/10'
                  }`}
                >
                  <Minus className="w-2 h-2 text-[#5C3A00] opacity-0 group-hover/dots:opacity-100 stroke-[3]" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleMaximizeWin(id)}
                  title={geom.maximized ? 'Restore' : 'Zoom'}
                  className={`w-3 h-3 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
                    isFocused
                      ? 'bg-[#28C840] border border-[#1AAB29]'
                      : isSimLight
                      ? 'bg-[#C8CBD1] border border-black/10'
                      : 'bg-[#484A52] border border-white/10'
                  }`}
                >
                  <Maximize2 className="w-[7px] h-[7px] text-[#004D0F] opacity-0 group-hover/dots:opacity-100 stroke-[3]" />
                </button>
              </div>
              {/* Centered Window Title */}
              <div className="flex items-center justify-center gap-1.5 min-w-0 flex-1">
                <img src={meta.icon} alt="" className="w-3.5 h-3.5 object-contain shrink-0 opacity-90" />
                <span className="text-[12px] font-semibold tracking-tight truncate">{meta.title}</span>
              </div>
              <div className="w-16 shrink-0" />
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 min-w-0">
                <img src={meta.icon} alt="" className="w-4 h-4 object-contain shrink-0" />
                <span className="text-xs font-semibold truncate">{meta.title}</span>
              </div>
              <div className="flex items-center -mr-1.5">
                <button
                  type="button"
                  onClick={() => minimizeWin(id)}
                  title="Minimize"
                  className={`w-9 h-7 inline-flex items-center justify-center rounded-[5px] transition-colors cursor-pointer ${winSubtleHover}`}
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleMaximizeWin(id)}
                  title={geom.maximized ? 'Restore' : 'Maximize'}
                  className={`w-9 h-7 inline-flex items-center justify-center rounded-[5px] transition-colors cursor-pointer ${winSubtleHover}`}
                >
                  <Square className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => closeWin(id)}
                  title="Close"
                  className="w-9 h-7 inline-flex items-center justify-center rounded-[5px] transition-colors cursor-pointer hover:bg-[#C42B1C] hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          )}
        </div>

        {/* Window Body */}
        {content}
      </div>
    );
  };

  // Extra open windows not pinned to the current bar/dock
  const extraDarkLightWins = openWins.filter(
    (id) => !DARK_LIGHT_TASKBAR_APPS.some((p) => p.id === id)
  );
  const extraAltDockWins = openWins.filter((id) => !ALT_DOCK_APPS.some((p) => p.id === id));

  const sitePillCls = isLightSite
    ? 'bg-neutral-100 hover:bg-neutral-200 border-neutral-300 text-neutral-800'
    : isPassiveSite
    ? 'bg-neutral-800 hover:bg-neutral-700 border-neutral-600 text-neutral-200'
    : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/12 text-white';

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-[90] bg-[#0B0C0E] flex flex-col p-2.5 sm:p-4'
          : `rounded-2xl border p-4 sm:p-6 space-y-4 ${panelSurface}`
      }
    >
      {/* Header & Quick Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2
              className={`text-lg sm:text-xl font-bold tracking-tight ${
                isFullscreen ? 'text-white' : headingText
              }`}
            >
              Interactive Goshawk OS Live Desktop Preview
            </h2>
            <span
              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                isFullscreen
                  ? 'bg-cyan-500/15 border-cyan-400/30 text-cyan-300'
                  : isLightSite
                  ? 'bg-sky-50 border-sky-200 text-sky-800'
                  : 'bg-cyan-500/12 border-cyan-400/25 text-cyan-300'
              }`}
            >
              Goshawk OS · goshawk-os.com
            </span>
          </div>
          {!isFullscreen && (
            <p className={`text-xs sm:text-sm mt-1 ${mutedText}`}>
              Explore the Goshawk OS desktop directly in your browser — test Aegis Private Browser
              (live Goshawk theme sync, minimal chrome layouts, uBlock Origin &amp; Extensions Firewall),
              Condor App Store, native System Settings, all Global Themes, and Konsole with Fastfetch.
            </p>
          )}
        </div>

        {/* Quick Toolbar */}
        <div className="flex flex-wrap items-center gap-1.5">
          {liveVmUrl && (
            <button
              type="button"
              onClick={() => setVmModeActive((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                vmModeActive
                  ? 'bg-emerald-600 border-emerald-500 text-white'
                  : isFullscreen
                  ? 'bg-white/10 border-white/15 text-white hover:bg-white/20'
                  : sitePillCls
              }`}
            >
              {vmModeActive ? 'Switch to Instant Preview' : 'Launch Cloud VM'}
            </button>
          )}

          {!vmModeActive && (
            <>
              <div
                className={`inline-flex flex-wrap items-center rounded-lg border p-0.5 ${
                  isFullscreen
                    ? 'bg-white/5 border-white/15'
                    : isLightSite
                    ? 'bg-neutral-100 border-neutral-300'
                    : 'bg-white/[0.04] border-white/12'
                }`}
              >
                {(
                  [
                    { id: 'dark', label: 'Dark' },
                    { id: 'light', label: 'Light' },
                    { id: 'coast-dark', label: 'Coast Dark' },
                    { id: 'coast-light', label: 'Coast Light' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => applySimTheme(t.id)}
                    className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                      simTheme === t.id
                        ? 'bg-[#0078D4] text-white'
                        : isFullscreen
                        ? 'text-neutral-300 hover:text-white'
                        : `${bodyText} opacity-75 hover:opacity-100`
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => focusWin('aegis')}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isFullscreen
                    ? 'bg-white/10 border-white/15 text-white hover:bg-white/20'
                    : sitePillCls
                }`}
              >
                <img
                  src="/goshawk-preview/icons/aegis.svg"
                  alt=""
                  className="w-3.5 h-3.5 object-contain"
                />
                <span>Aegis</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  toggleLauncher(
                    isSimTopBarDock
                      ? 'bottom-center'
                      : taskbarAlign === 'left'
                      ? 'bottom-left'
                      : 'bottom-center'
                  )
                }
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isFullscreen
                    ? 'bg-white/10 border-white/15 text-white hover:bg-white/20'
                    : sitePillCls
                }`}
              >
                <img
                  src={isSimCoast ? '/goshawk-preview/icons/launchpad-grid.svg' : START_ICON_MAP[startIconStyle].src}
                  alt=""
                  className="w-3.5 h-3.5 object-contain"
                />
                <span>{isSimCoast ? 'App Grid' : 'App Launcher'}</span>
              </button>

              <button
                type="button"
                onClick={() => focusWin('konsole')}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isFullscreen
                    ? 'bg-white/10 border-white/15 text-white hover:bg-white/20'
                    : sitePillCls
                }`}
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>Fastfetch</span>
              </button>

              <button
                type="button"
                onClick={resetPreviewSession}
                title="Reset preview session"
                className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                  isFullscreen
                    ? 'bg-white/10 border-white/15 text-white hover:bg-white/20'
                    : sitePillCls
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              isFullscreen
                ? 'bg-white/15 border-white/25 text-white hover:bg-white/25'
                : sitePillCls
            }`}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Exit Fullscreen</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Fullscreen</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Optional Cloud VM Iframe Mode */}
      {vmModeActive && liveVmUrl ? (
        <div
          className={`w-full rounded-xl overflow-hidden border ${
            isFullscreen ? 'flex-1 border-white/15' : `h-[620px] ${dividerClass}`
          }`}
        >
          <iframe
            src={liveVmUrl}
            title="Goshawk OS Live Cloud VM"
            className="w-full h-full border-0 bg-black"
            allow="clipboard-read; clipboard-write; fullscreen"
          />
        </div>
      ) : (
        /* INTERACTIVE DESKTOP MONITOR VIEWPORT */
        <div
          className={`relative w-full overflow-hidden select-none border flex flex-col ${
            isFullscreen
              ? 'flex-1 rounded-xl border-white/15'
              : 'h-[600px] sm:h-[640px] rounded-xl border-white/15 shadow-2xl'
          }`}
          style={{
            backgroundImage: `url(${activeWallpaperUrl})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          {/* Night Light Warm Tint Overlay */}
          {nightLightPct > 0 && (
            <div
              className="pointer-events-none absolute inset-0 z-[70] transition-opacity"
              style={{
                backgroundColor: `rgba(255, 145, 50, ${(nightLightPct / 100) * 0.28})`,
                mixBlendMode: 'multiply',
              }}
            />
          )}

          {/* COAST TOP GLOBAL MENU BAR */}
          {isSimTopBarDock && (
            <div
              className={`${
                isSimCoast ? 'h-[26px] px-3' : 'h-7 px-2.5'
              } border-b backdrop-blur-2xl flex items-center justify-between text-[11px] shrink-0 z-40 ${taskbarSurfaceClass}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isSimCoast) {
                      setLauncherOpen(false);
                      setTrayPopup(null);
                      setContextMenu(null);
                      setCoastMenuOpen((v) => !v);
                    } else {
                      toggleLauncher('top-left');
                    }
                  }}
                  title={isSimCoast ? 'Goshawk System Menu' : 'Goshawk App Launcher'}
                  className={`w-6 h-5 rounded-[5px] inline-flex items-center justify-center cursor-pointer transition-colors ${
                    isSimCoast && coastMenuOpen
                      ? isSimLight
                        ? 'bg-black/15'
                        : 'bg-white/22'
                      : winSubtleHover
                  }`}
                >
                  <img
                    src="/goshawk-launcher-button.png?v=2"
                    alt="Goshawk OS"
                    className="w-[18px] h-[18px] object-contain"
                  />
                </button>
                <span className="font-bold truncate">
                  {topActiveWin ? WIN_META[topActiveWin].title.split(' — ')[0] : 'Goshawk'}
                </span>
                <div className="hidden sm:flex items-center gap-3 opacity-85">
                  {(isSimCoast
                    ? ['File', 'Edit', 'View', 'Go', 'Window', 'Help']
                    : ['File', 'Edit', 'View', 'Window', 'Help']
                  ).map((menu) => (
                    <button
                      key={menu}
                      type="button"
                      onClick={() =>
                        showToast(
                          `${menu} menu — Global AppMenu active for ${
                            topActiveWin ? WIN_META[topActiveWin].title : 'Desktop'
                          }`
                        )
                      }
                      className="hover:opacity-100 cursor-pointer"
                    >
                      {menu}
                    </button>
                  ))}
                </div>
              </div>

              {/* Right tray + Spotlight Search (Coast) + Clock */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLauncherOpen(false);
                    setTrayPopup((p) => (p === 'network' ? null : 'network'));
                  }}
                  className={`px-1.5 py-0.5 rounded-[4px] cursor-pointer ${winSubtleHover}`}
                  title="Network"
                >
                  <Wifi className={`w-3.5 h-3.5 ${wifiConnected ? '' : 'opacity-40'}`} />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLauncherOpen(false);
                    setTrayPopup((p) => (p === 'volume' ? null : 'volume'));
                  }}
                  className={`px-1.5 py-0.5 rounded-[4px] cursor-pointer ${winSubtleHover}`}
                  title="Volume"
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="w-3.5 h-3.5" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                </button>
                {isSimCoast && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleLauncher('bottom-center');
                    }}
                    className={`px-1.5 py-0.5 rounded-[4px] cursor-pointer ${winSubtleHover}`}
                    title="Search & App Grid"
                  >
                    <Search className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLauncherOpen(false);
                    setTrayPopup((p) => (p === 'clock' ? null : 'clock'));
                  }}
                  className={`px-1.5 py-0 rounded-[4px] leading-none text-right cursor-pointer ${winSubtleHover}`}
                  title="Clock & Calendar"
                >
                  {isSimCoast ? (
                    <span className="text-[11px] font-medium tracking-tight">{formattedCoastDateTime}</span>
                  ) : (
                    <>
                      <div className="text-[10px] font-semibold leading-[11px]">{formattedTime}</div>
                      <div className="text-[8.5px] opacity-80 leading-[10px]">{formattedDate}</div>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* MAIN WORKSPACE CANVAS */}
          <div
            ref={workspaceRef}
            onClick={() => {
              setLauncherOpen(false);
              setCoastMenuOpen(false);
              setTrayPopup(null);
              setContextMenu(null);
              setStartBtnCtx(null);
            }}
            onContextMenu={(e) => {
              if ((e.target as HTMLElement) !== e.currentTarget) return;
              e.preventDefault();
              const rect = workspaceRef.current?.getBoundingClientRect();
              if (!rect) return;
              setLauncherOpen(false);
              setCoastMenuOpen(false);
              setTrayPopup(null);
              setStartBtnCtx(null);
              setContextMenu({
                x: Math.min(rect.width - 210, Math.max(8, e.clientX - rect.left)),
                y: Math.min(rect.height - 200, Math.max(8, e.clientY - rect.top)),
              });
            }}
            className="relative flex-1 min-h-0 overflow-hidden"
          >
            {/* Window Drag Snap Preview Outline */}
            {dragState?.snapPreview && (
              <div
                className={`pointer-events-none absolute top-2 bottom-2 z-30 rounded-xl border-2 backdrop-blur-sm ${
                  dragState.snapPreview === 'left' ? 'left-2 w-[calc(50%-12px)]' : 'right-2 w-[calc(50%-12px)]'
                }`}
                style={{
                  borderColor: activeAccent,
                  backgroundColor: `${activeAccent}22`,
                }}
              />
            )}

            {/* Desktop Shortcut Icons (top-left, unobstructed when windows are minimized) */}
            <div className="absolute top-3 left-3 flex flex-col gap-2 z-0">
              {[
                {
                  label: 'Condor',
                  icon: '/goshawk-preview/icons/condor.svg',
                  onOpen: () => focusWin('condor'),
                },
                {
                  label: 'System Settings',
                  icon: '/goshawk-preview/icons/systemsettings.svg',
                  onOpen: () => focusWin('control-centre'),
                },
                {
                  label: 'Downloads',
                  icon: '/goshawk-preview/icons/dolphin.svg',
                  onOpen: () => {
                    setDolphinFolder('downloads');
                    focusWin('dolphin');
                  },
                },
                {
                  label: 'Konsole',
                  icon: '/goshawk-preview/icons/konsole.svg',
                  onOpen: () => focusWin('konsole'),
                },
              ].map((sc) => (
                <button
                  key={sc.label}
                  type="button"
                  onDoubleClick={sc.onOpen}
                  onClick={sc.onOpen}
                  className="w-20 p-1.5 rounded-lg flex flex-col items-center gap-1 text-center hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <img src={sc.icon} alt="" className="w-9 h-9 object-contain drop-shadow-md" />
                  <span className="text-[10.5px] font-medium text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] leading-tight">
                    {sc.label}
                  </span>
                </button>
              ))}
            </div>

            {/* ================= WINDOWS ================= */}

            {/* 1. NATIVE SYSTEM SETTINGS */}
            {renderWindow(
              'control-centre',
              <ControlCentreWindow
                isSimLight={isSimLight}
                isSimAlt={isSimTopBarDock}
                simTheme={simTheme}
                activeWallpaperUrl={activeWallpaperUrl}
                activeWallpaperTitle={activeWallpaperTitle}
                wallpaperChoices={wallpaperChoices}
                taskbarAlign={taskbarAlign}
                allAppsMode={allAppsMode}
                startIconStyle={startIconStyle}
                accentHex={accentHex}
                accentBtnHex={accentBtnHex}
                savedThemes={savedThemes}
                ccPage={ccPage}
                ccHistory={ccHistory}
                onNavigate={navigateCC}
                onGoBack={goBackCC}
                appsSubTab={appsSubTab}
                onSetAppsSubTab={setAppsSubTab}
                installedAppIds={installedAppIds}
                busyAppId={busyAppId}
                altBanner={altBanner}
                onDismissAltBanner={() => setAltBanner(null)}
                installedAppImages={installedAppImages}
                onInstallToggle={handleInstallToggle}
                onLocalFile={handleLocalFile}
                onRemoveAppImage={(file, name) => {
                  setInstalledAppImages((prev) => prev.filter((x) => x.file !== file));
                  showToast(`Removed ${name} (${file})`);
                }}
                refreshRate={refreshRate}
                onSetRefreshRate={(hz) => {
                  setRefreshRate(hz);
                  showToast(`Display refresh rate set to ${hz}`);
                }}
                vrrEnabled={vrrEnabled}
                onSetVrrEnabled={(v) => {
                  setVrrEnabled(v);
                  showToast(`Adaptive Sync / VRR ${v ? 'enabled' : 'disabled'}`);
                }}
                nightLightPct={nightLightPct}
                onSetNightLightPct={setNightLightPct}
                volume={volume}
                muted={muted}
                onSetVolume={(v) => {
                  setVolume(v);
                  if (v > 0 && muted) setMuted(false);
                }}
                onToggleMuted={() => setMuted((m) => !m)}
                wifiConnected={wifiConnected}
                onToggleWifi={() => {
                  setWifiConnected((w) => !w);
                  showToast(wifiConnected ? 'Wi-Fi disconnected' : 'Connected to GoshawkNet-6E');
                }}
                autoRotateOn={autoRotateOn}
                onToggleAutoRotate={() => {
                  setAutoRotateOn((v) => !v);
                  showToast(
                    autoRotateOn
                      ? 'Wallpaper slideshow paused'
                      : 'Wallpaper slideshow enabled'
                  );
                }}
                onApplyTheme={applySimTheme}
                onSetTaskbarAlign={(pos) => {
                  setTaskbarAlign(pos);
                  showToast(`Taskbar aligned ${pos}`);
                }}
                onSetAllAppsMode={(mode) => {
                  setAllAppsMode(mode);
                  showToast(
                    mode === 'categories'
                      ? 'App Launcher All apps set to App groups'
                      : 'App Launcher All apps set to Alphabetical (A–Z)'
                  );
                }}
                onSetStartIconStyle={(style) => {
                  setStartIconStyle(style);
                  showToast(`Start button switched to ${START_ICON_MAP[style].label}`);
                }}
                onSetAccent={(hex, btn, label) => {
                  setAccentHex(hex);
                  setAccentBtnHex(btn);
                  showToast(`Accent color updated to ${label}`);
                }}
                onSaveCustomTheme={(item) => {
                  setSavedThemes((prev) => [item, ...prev]);
                  showToast(`Saved custom theme "${item.name}"`);
                }}
                onApplyCustomTheme={(item) => {
                  setSimTheme(item.baseTheme);
                  setTaskbarAlign(item.taskbarAlign);
                  setAccentHex(item.accentHex);
                  setCustomWallpaperUrl(item.wallpaperUrl);
                  setCustomWallpaperTitle(item.wallpaperTitle);
                  showToast(`Applied saved theme "${item.name}"`);
                }}
                onDeleteCustomTheme={(id) => {
                  setSavedThemes((prev) => prev.filter((x) => x.id !== id));
                  showToast('Deleted custom theme snapshot');
                }}
                onApplyWallpaper={(url, title) => {
                  setCustomWallpaperUrl(url);
                  setCustomWallpaperTitle(title);
                  showToast(`Desktop wallpaper set to ${title}`);
                }}
                onRotateWallpaper={rotateWallpaperNow}
                onFocusWin={focusWin}
                onShowToast={showToast}
              />
            )}

            {/* 2. DOLPHIN FILE MANAGER (Skinned with frosted Coast sidebar & unified toolbar in Coast themes) */}
            {renderWindow(
              'dolphin',
              <div className="flex-1 flex min-h-0 text-xs">
                <aside
                  className={`w-40 border-r p-2.5 space-y-1 shrink-0 ${
                    isSimCoast
                      ? isSimLight
                        ? 'bg-[#E9ECF1]/75 border-black/[0.09]'
                        : 'bg-[#17181D]/68 border-white/[0.09]'
                      : isSimLight
                      ? 'bg-[#C6C4BE]/70 border-[#181A1E]/12'
                      : 'bg-[#18191C]/65 border-white/10'
                  }`}
                >
                  <div className={`px-2 py-1 text-[10px] font-semibold uppercase tracking-wider ${winMutedClass}`}>
                    {isSimCoast ? 'Favorites' : 'Places'}
                  </div>
                  {(
                    [
                      { id: 'home', label: 'Home' },
                      { id: 'downloads', label: 'Downloads' },
                      { id: 'applications', label: 'Applications' },
                      { id: 'documents', label: 'Documents' },
                    ] as const
                  ).map((place) => {
                    const active = dolphinFolder === place.id;
                    return (
                      <button
                        key={place.id}
                        type="button"
                        onClick={() => setDolphinFolder(place.id)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-[7px] flex items-center gap-2 transition-colors cursor-pointer ${
                          active
                            ? isSimCoast
                              ? 'text-white font-semibold shadow-xs'
                              : isSimLight
                              ? 'bg-[#181A1E]/14 font-semibold'
                              : 'bg-white/14 font-semibold'
                            : winSubtleHover
                        }`}
                        style={active && isSimCoast ? { backgroundColor: primaryBtnBg } : undefined}
                      >
                        <Folder
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: active && isSimCoast ? '#FFFFFF' : activeAccent }}
                        />
                        <span className="truncate">{place.label}</span>
                      </button>
                    );
                  })}

                  {isSimCoast && (
                    <div className="pt-3 space-y-1">
                      <div className={`px-2 py-1 text-[10px] font-semibold uppercase tracking-wider ${winMutedClass}`}>
                        Locations
                      </div>
                      <button
                        type="button"
                        onClick={() => setDolphinFolder('home')}
                        className={`w-full text-left px-2.5 py-1.5 rounded-[7px] flex items-center gap-2 transition-colors cursor-pointer ${winSubtleHover}`}
                      >
                        <HardDrive className={`w-3.5 h-3.5 shrink-0 ${winMutedClass}`} />
                        <span className="truncate">Goshawk NVMe</span>
                      </button>
                    </div>
                  )}
                </aside>

                <div
                  className={`flex-1 flex flex-col min-w-0 ${
                    isSimCoast
                      ? isSimLight
                        ? 'bg-[#FFFFFF]/95'
                        : 'bg-[#1E1F24]/95'
                      : isSimLight
                      ? 'bg-[#D2D0CA]/95'
                      : 'bg-[#1C1D20]/95'
                  }`}
                >
                  <div
                    className={`px-3.5 py-2 border-b flex items-center justify-between gap-2 ${
                      isSimCoast
                        ? isSimLight
                          ? 'bg-[#F5F6F8]/95 border-black/[0.08]'
                          : 'bg-[#25262C]/95 border-white/[0.08]'
                        : isSimLight
                        ? 'border-[#181A1E]/12'
                        : 'border-white/10'
                    }`}
                  >
                    {isSimCoast ? (
                      <>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => setDolphinFolder('home')}
                            title="Back to Home"
                            className={`w-6 h-6 rounded-[6px] inline-flex items-center justify-center cursor-pointer ${winSubtleHover}`}
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDolphinFolder('downloads')}
                            title="Forward"
                            className={`w-6 h-6 rounded-[6px] inline-flex items-center justify-center cursor-pointer opacity-60 ${winSubtleHover}`}
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                          <span className="ml-1 font-semibold capitalize text-[12.5px] truncate">
                            {dolphinFolder}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <div
                            className={`inline-flex items-center rounded-[6px] border p-0.5 ${
                              isSimLight ? 'border-black/12 bg-black/[0.04]' : 'border-white/12 bg-white/[0.06]'
                            }`}
                          >
                            <span
                              className={`p-1 rounded-[4px] ${
                                isSimLight ? 'bg-white shadow-2xs' : 'bg-white/15'
                              }`}
                            >
                              <LayoutGrid className="w-3 h-3" />
                            </span>
                            <span className="p-1 opacity-60">
                              <List className="w-3 h-3" />
                            </span>
                          </div>
                          {dolphinFolder === 'documents' && (
                            <button
                              type="button"
                              onClick={() => {
                                const name = `Notes-${userDocs.length + 1}.docx`;
                                setUserDocs((prev) => [
                                  ...prev,
                                  { name, content: 'New Goshawk OS Word Document created from Dolphin Templates.' },
                                ]);
                                setWpsTitle(name);
                                setWpsBody('New Goshawk OS Word Document created from Dolphin Templates.');
                                focusWin('wps');
                              }}
                              className="px-2.5 py-1 rounded-[6px] text-white text-[11px] font-medium cursor-pointer"
                              style={{ backgroundColor: primaryBtnBg }}
                            >
                              + New Doc
                            </button>
                          )}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center gap-1 font-medium">
                          <span className={winMutedClass}>/home/goshawk/</span>
                          <span className="capitalize font-semibold">{dolphinFolder}</span>
                        </div>
                        {dolphinFolder === 'documents' && (
                          <button
                            type="button"
                            onClick={() => {
                              const name = `Notes-${userDocs.length + 1}.docx`;
                              setUserDocs((prev) => [
                                ...prev,
                                { name, content: 'New Goshawk OS Word Document created from Dolphin Templates.' },
                              ]);
                              setWpsTitle(name);
                              setWpsBody('New Goshawk OS Word Document created from Dolphin Templates.');
                              focusWin('wps');
                            }}
                            className="px-2.5 py-1 rounded-[5px] text-white text-[11px] font-medium cursor-pointer"
                            style={{ backgroundColor: primaryBtnBg }}
                          >
                            + New Word Doc
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 grid grid-cols-2 sm:grid-cols-3 gap-3 content-start">
                    {dolphinFolder === 'home' &&
                      (['downloads', 'applications', 'documents'] as DolphinFolder[]).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setDolphinFolder(f)}
                          className={`rounded-[8px] border p-3 flex flex-col items-center gap-1.5 cursor-pointer transition-colors ${winBodyCardClass} ${winSubtleHover}`}
                        >
                          <Folder className="w-8 h-8" style={{ color: activeAccent }} />
                          <span className="font-medium capitalize">{f}</span>
                        </button>
                      ))}

                    {dolphinFolder === 'downloads' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleLocalFile('PhotoshopSetup.exe')}
                          className={`rounded-[8px] border p-3 flex flex-col items-center gap-1.5 text-center cursor-pointer transition-colors ${winBodyCardClass} ${winSubtleHover}`}
                        >
                          <Download className="w-8 h-8 text-amber-400" />
                          <span className="font-semibold text-[11.5px] break-all">
                            PhotoshopSetup.exe
                          </span>
                          <span className={`text-[10px] ${winMutedClass}`}>
                            Click to test Windows Helper
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLocalFile('Obsidian-1.7.7.AppImage')}
                          className={`rounded-[8px] border p-3 flex flex-col items-center gap-1.5 text-center cursor-pointer transition-colors ${winBodyCardClass} ${winSubtleHover}`}
                        >
                          <img
                            src="/goshawk-preview/icons/obsidian.svg"
                            alt=""
                            className="w-8 h-8 object-contain"
                          />
                          <span className="font-semibold text-[11.5px] break-all">
                            Obsidian-1.7.7.AppImage
                          </span>
                          <span className={`text-[10px] ${winMutedClass}`}>
                            Click to install AppImage
                          </span>
                        </button>
                      </>
                    )}

                    {dolphinFolder === 'applications' && (
                      <>
                        {installedAppImages.length === 0 ? (
                          <div className={`col-span-full py-8 text-center ${winMutedClass}`}>
                            No custom AppImages installed yet. Click Obsidian-1.7.7.AppImage in
                            Downloads to add it to ~/Applications.
                          </div>
                        ) : (
                          installedAppImages.map((ai) => (
                            <div
                              key={ai.file}
                              className={`rounded-[8px] border p-3 flex flex-col items-center gap-1.5 text-center ${winBodyCardClass}`}
                            >
                              <img
                                src="/goshawk-preview/icons/obsidian.svg"
                                alt=""
                                className="w-8 h-8 object-contain"
                              />
                              <span className="font-semibold">{ai.name}</span>
                              <span className={`text-[10px] ${winMutedClass}`}>{ai.size}</span>
                            </div>
                          ))
                        )}
                      </>
                    )}

                    {dolphinFolder === 'documents' &&
                      userDocs.map((doc) => (
                        <button
                          key={doc.name}
                          type="button"
                          onClick={() => {
                            setWpsTitle(doc.name);
                            setWpsBody(doc.content);
                            focusWin('wps');
                          }}
                          className={`rounded-[8px] border p-3 flex flex-col items-center gap-1.5 text-center cursor-pointer transition-colors ${winBodyCardClass} ${winSubtleHover}`}
                        >
                          <FileText className="w-8 h-8 text-sky-400" />
                          <span className="font-semibold text-[11.5px] break-all">{doc.name}</span>
                          <span className={`text-[10px] ${winMutedClass}`}>Open in Kate</span>
                        </button>
                      ))}
                  </div>
                  {isSimCoast && (
                    <div
                      className={`px-3.5 py-1.5 border-t text-[10.5px] flex items-center justify-between shrink-0 ${
                        isSimLight
                          ? 'border-black/[0.08] bg-[#F5F6F8]/90 text-[#6E6E73]'
                          : 'border-white/[0.08] bg-[#222329]/90 text-[#A1A1AA]'
                      }`}
                    >
                      <span>/home/goshawk/{dolphinFolder}</span>
                      <span>463.8 GB available</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 3. AEGIS PRIVATE BROWSER */}
            {renderWindow(
              'aegis',
              <AegisBrowserWindow
                simTheme={simTheme}
                onSelectSimTheme={applySimTheme}
                wallpaperChoices={wallpaperChoices}
                onApplyWallpaper={(url, title) => {
                  setCustomWallpaperUrl(url);
                  setCustomWallpaperTitle(title);
                  showToast(`Applied wallpaper: ${title}`);
                }}
                onOpenCondor={() => {
                  setAppsSubTab('featured');
                  focusWin('condor');
                }}
                onShowToast={showToast}
              />
            )}

            {/* 3B. BRAVE WEB BROWSER */}
            {renderWindow(
              'brave',
              <div
                className={`flex-1 flex flex-col min-h-0 text-xs ${
                  isSimLight ? 'bg-[#D2D0CA]/96' : 'bg-[#1C1D20]/96'
                }`}
              >
                {/* Browser Tabs & Address Bar */}
                <div
                  className={`px-3 pt-2 pb-2 border-b space-y-2 ${
                    isSimLight
                      ? 'bg-[#C6C4BE]/90 border-[#181A1E]/12'
                      : 'bg-[#18191C]/90 border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-1 overflow-x-auto">
                    {(
                      [
                        { id: 'goshawk', label: 'goshawk-os.com' },
                        { id: 'flathub', label: 'Flathub Store' },
                        { id: 'protondb', label: 'ProtonDB' },
                        { id: 'docs', label: 'Goshawk Quick Guide' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setBravePage(tab.id)}
                        className={`px-3 py-1 rounded-t-[6px] text-[11px] font-medium shrink-0 cursor-pointer transition-colors ${
                          bravePage === tab.id
                            ? isSimLight
                              ? 'bg-[#DAD8D2] font-semibold'
                              : 'bg-[#2B2C30] font-semibold text-white'
                            : `${winMutedClass} ${winSubtleHover}`
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <div
                    className={`px-3 py-1 rounded-full border flex items-center gap-2 text-[11px] ${winBodyCardClass}`}
                  >
                    <Shield className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                    <Globe className={`w-3.5 h-3.5 shrink-0 ${winMutedClass}`} />
                    <span className="truncate font-mono opacity-90">
                      {bravePage === 'goshawk'
                        ? 'https://goshawk-os.com'
                        : bravePage === 'flathub'
                        ? 'https://flathub.org/apps'
                        : bravePage === 'protondb'
                        ? 'https://www.protondb.com'
                        : 'goshawk://quick-guide'}
                    </span>
                    <span className="ml-auto text-[10px] text-emerald-400 font-semibold shrink-0">
                      Shields UP
                    </span>
                  </div>
                </div>

                {/* Browser Content */}
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  {bravePage === 'goshawk' && (
                    <div className="space-y-3">
                      <h3 className="text-lg font-bold">goshawk-os.com — Built-in 4K Wallpapers &amp; Themes</h3>
                      <p className={winMutedClass}>
                        Goshawk OS includes crisp 4K Goshawk Bloom and geometric wallpapers tuned for
                        every Global Theme. Pick any background below to preview it live.
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {wallpaperChoices.slice(0, 6).map((w) => (
                          <button
                            key={w.url}
                            type="button"
                            onClick={() => {
                              setCustomWallpaperUrl(w.url);
                              setCustomWallpaperTitle(w.title);
                              showToast(`Applied wallpaper: ${w.title}`);
                            }}
                            className={`rounded-[8px] border overflow-hidden text-left cursor-pointer ${winBodyCardClass}`}
                          >
                            <img src={w.url} alt={w.title} className="w-full h-20 object-cover block" />
                            <div className="px-2 py-1 text-[10.5px] font-medium truncate">
                              {w.title}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {bravePage === 'flathub' && (
                    <div className="space-y-3">
                      <h3 className="text-lg font-bold">Flathub &amp; Arch Apps — Preconfigured in Condor</h3>
                      <p className={winMutedClass}>
                        Install Flathub, Arch/CachyOS, AUR, or drag-and-drop AppImage software with
                        one click directly inside Condor.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setAppsSubTab('featured');
                          focusWin('condor');
                        }}
                        className="px-3.5 py-2 rounded-[6px] text-white font-semibold cursor-pointer inline-flex items-center gap-1.5"
                        style={{ backgroundColor: primaryBtnBg }}
                      >
                        <span>Open Condor App Store</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {bravePage === 'protondb' && (
                    <div className="space-y-3">
                      <h3 className="text-lg font-bold">ProtonDB Compatibility</h3>
                      <p className={winMutedClass}>
                        Goshawk OS Gaming Edition includes CachyOS BORE kernel, NTSync, GameMode, and
                        Steam Proton Experimental ready out of the box.
                      </p>
                      <div className="space-y-2">
                        {STEAM_GAMES.map((g) => (
                          <div
                            key={g.id}
                            className={`rounded-[8px] border px-3.5 py-2.5 flex items-center justify-between ${winBodyCardClass}`}
                          >
                            <div>
                              <div className="font-semibold">{g.title}</div>
                              <div className={`text-[11px] ${winMutedClass}`}>{g.proton}</div>
                            </div>
                            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-500/15 text-emerald-400">
                              Platinum / Native
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {bravePage === 'docs' && (
                    <div className="space-y-2.5">
                      <h3 className="text-lg font-bold">Goshawk OS Gaming Edition Quick Guide</h3>
                      <div className={`rounded-[8px] border p-3.5 space-y-1.5 ${winBodyCardClass}`}>
                        <div className="font-semibold">What is new in Goshawk OS (goshawk-os.com)</div>
                        <ul className={`list-disc pl-4 space-y-1 ${winMutedClass}`}>
                          <li>Four focused built-in Goshawk apps: Condor, Merlin Assistant, Vulture &amp; Lyrebird</li>
                          <li>Redesigned Goshawk App Launcher with Home folders, search below Pinned &amp; quick bottom bar</li>
                          <li>Condor Universal App Store with Flathub, Arch/AUR graphical auth &amp; drag-and-drop AppImages</li>
                          <li>Hybrid Optimus laptop &amp; scx_lavd GameMode tuning + native KDE System Settings (Win + I)</li>
                          <li>Btrfs Timeshift snapshots &amp; neutral frosted-glass Dark / Soft Dove Light chrome</li>
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 4. STEAM */}
            {renderWindow(
              'steam',
              <div className="flex-1 flex min-h-0 text-xs bg-[#171A21]/95 text-[#C7D5E0]">
                <aside className="w-48 border-r border-white/10 p-2.5 space-y-1 shrink-0 bg-[#1B2838]/70">
                  <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#66C0F4]">
                    Installed Games ({STEAM_GAMES.length})
                  </div>
                  {STEAM_GAMES.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setSteamSelected(g.id)}
                      className={`w-full text-left px-2.5 py-2 rounded-[6px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        steamSelected === g.id
                          ? 'bg-[#2A475E] text-white font-semibold'
                          : 'hover:bg-white/10'
                      }`}
                    >
                      <span className="truncate">{g.title}</span>
                      {steamRunningGame === g.id && (
                        <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                      )}
                    </button>
                  ))}
                </aside>

                {(() => {
                  const game = STEAM_GAMES.find((g) => g.id === steamSelected) || STEAM_GAMES[0];
                  const running = steamRunningGame === game.id;
                  return (
                    <div className="flex-1 p-5 flex flex-col justify-between gap-4 overflow-y-auto">
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="text-xl font-bold text-white">{game.title}</h3>
                            <div className="text-[11px] text-[#66C0F4] mt-0.5">
                              {game.proton} · {game.fps}
                            </div>
                          </div>
                          <span className="px-2.5 py-1 rounded-[5px] bg-white/10 text-[11px] font-medium">
                            {game.size}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              if (running) {
                                setSteamRunningGame(null);
                                showToast(`Stopped ${game.title}`);
                              } else {
                                setSteamRunningGame(game.id);
                                showToast(`Launched ${game.title} with GameMode + BORE`);
                              }
                            }}
                            className={`px-5 py-2 rounded-[6px] font-bold text-white inline-flex items-center gap-2 cursor-pointer transition-colors ${
                              running
                                ? 'bg-rose-600 hover:bg-rose-700'
                                : 'bg-emerald-600 hover:bg-emerald-500'
                            }`}
                          >
                            {running ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                            <span>{running ? 'STOP' : 'PLAY'}</span>
                          </button>
                          <div className="text-[11px] text-[#8F98A0]">
                            PLAY TIME: <span className="text-white font-semibold">{game.hours}</span>
                          </div>
                        </div>

                        {running && (
                          <div className="rounded-[8px] border border-emerald-400/30 bg-black/45 p-3 font-mono text-[11px] space-y-1 text-emerald-300">
                            <div className="font-bold text-white">
                              MangoHud · Goshawk OS Gaming Telemetry
                            </div>
                            <div>GPU: RTX 4080 61°C · 96% · {game.fps}</div>
                            <div>CPU: Ryzen 7 9800X3D 54°C · CachyOS BORE + scx_lavd</div>
                            <div>
                              Display: {refreshRate} · VRR {vrrEnabled ? 'Active' : 'Off'} · NTSync ON
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="rounded-[8px] border border-white/10 bg-white/[0.04] p-3 text-[11px] text-[#8F98A0]">
                        Pre-configured launch flags: <code className="text-[#66C0F4]">gamemoderun %command%</code>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* 5. WPS WRITER */}
            {renderWindow(
              'wps',
              <div
                className={`flex-1 flex flex-col min-h-0 text-xs ${
                  isSimLight ? 'bg-[#D2D0CA]/96' : 'bg-[#1C1D20]/96'
                }`}
              >
                <div
                  className={`px-3 py-2 border-b flex flex-wrap items-center gap-2 ${
                    isSimLight
                      ? 'bg-[#C6C4BE]/90 border-[#181A1E]/12'
                      : 'bg-[#202124]/95 border-white/10'
                  }`}
                >
                  <input
                    type="text"
                    value={wpsTitle}
                    onChange={(e) => setWpsTitle(e.target.value)}
                    className={`px-2.5 py-1 rounded-[5px] border text-xs font-medium w-48 outline-none ${winBodyCardClass}`}
                  />
                  <button
                    type="button"
                    onClick={() => setWpsBold((v) => !v)}
                    className={`p-1.5 rounded-[5px] border cursor-pointer ${
                      wpsBold ? 'text-white border-transparent' : winBodyCardClass
                    }`}
                    style={wpsBold ? { backgroundColor: primaryBtnBg } : undefined}
                    title="Bold"
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setWpsItalic((v) => !v)}
                    className={`p-1.5 rounded-[5px] border cursor-pointer ${
                      wpsItalic ? 'text-white border-transparent' : winBodyCardClass
                    }`}
                    style={wpsItalic ? { backgroundColor: primaryBtnBg } : undefined}
                    title="Italic"
                  >
                    <Italic className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveWpsDoc}
                    className="ml-auto px-3 py-1 rounded-[5px] text-white font-semibold cursor-pointer"
                    style={{ backgroundColor: primaryBtnBg }}
                  >
                    Save to Documents
                  </button>
                </div>
                <div className="flex-1 p-4 overflow-y-auto flex justify-center">
                  <textarea
                    value={wpsBody}
                    onChange={(e) => setWpsBody(e.target.value)}
                    className={`w-full max-w-[560px] h-full min-h-[260px] rounded-[6px] p-5 border outline-none resize-none leading-relaxed ${
                      isSimLight
                        ? 'bg-[#F5F4F0] border-[#181A1E]/18 text-[#181A1E]'
                        : 'bg-[#25262B] border-white/12 text-white'
                    } ${wpsBold ? 'font-bold' : ''} ${wpsItalic ? 'italic' : ''}`}
                  />
                </div>
              </div>
            )}

            {/* 6. VLC MEDIA PLAYER */}
            {renderWindow(
              'vlc',
              <div
                className={`flex-1 flex flex-col justify-between p-4 gap-3 text-xs ${
                  isSimLight ? 'bg-[#D2D0CA]/96' : 'bg-[#1C1D20]/96'
                }`}
              >
                <div className={`rounded-[8px] border p-4 flex items-center gap-3.5 ${winBodyCardClass}`}>
                  <img src="/goshawk-preview/icons/vlc.svg" alt="" className="w-11 h-11 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm truncate">
                      {VLC_TRACKS[vlcTrackIdx].title}
                    </div>
                    <div className={`text-[11px] ${winMutedClass}`}>
                      {vlcPlaying ? 'Playing via PipeWire 48kHz / 24-bit' : 'Paused'} ·{' '}
                      {VLC_TRACKS[vlcTrackIdx].duration}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setVlcPlaying((p) => !p)}
                    className="w-9 h-9 rounded-full text-white inline-flex items-center justify-center cursor-pointer shrink-0"
                    style={{ backgroundColor: primaryBtnBg }}
                  >
                    {vlcPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </button>
                </div>

                <div className="space-y-1 flex-1 overflow-y-auto">
                  {VLC_TRACKS.map((tr, idx) => (
                    <button
                      key={tr.title}
                      type="button"
                      onClick={() => {
                        setVlcTrackIdx(idx);
                        setVlcPlaying(true);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-[6px] flex items-center justify-between cursor-pointer transition-colors ${
                        vlcTrackIdx === idx
                          ? isSimLight
                            ? 'bg-[#181A1E]/12 font-semibold'
                            : 'bg-white/12 font-semibold'
                          : winSubtleHover
                      }`}
                    >
                      <span className="truncate">{tr.title}</span>
                      <span className={`font-mono text-[11px] ${winMutedClass}`}>{tr.duration}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 7. KONSOLE (Authentic frosted Goshawk Dark / Goshawk Light colorscheme) */}
            {renderWindow(
              'konsole',
              <div
                className={`flex-1 flex flex-col min-h-0 font-mono text-[11.5px] ${
                  isSimLight
                    ? 'bg-[#C6C4BE]/88 text-[#181A1E]'
                    : 'bg-[#18191C]/82 text-[#EAECEF]'
                }`}
              >
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {konsoleHistory.map((entry, idx) => (
                    <div key={idx} className="space-y-1.5">
                      {entry.cmd && (
                        <div>
                          <span style={{ color: activeAccent }} className="font-bold">
                            goshawk@goshawk-os
                          </span>
                          <span className="opacity-70">:</span>
                          <span className={isSimLight ? 'text-[#2B506E]' : 'text-emerald-400'}>~</span>
                          <span className="opacity-70">$ </span>
                          <span>{entry.cmd}</span>
                        </div>
                      )}
                      {entry.type === 'fastfetch' ? (
                        <div className="flex flex-col sm:flex-row items-start gap-4 pt-1">
                          {FASTFETCH_LOGO_SVG}
                          <div className="space-y-0.5 min-w-0">
                            <div className="font-bold" style={{ color: activeAccent }}>
                              goshawk@goshawk-os
                            </div>
                            <div className="opacity-50">------------------</div>
                            {FASTFETCH_SPECS.map((sp) => (
                              <div key={sp.key} className="leading-snug">
                                <span className="font-bold" style={{ color: activeAccent }}>
                                  {sp.key}
                                </span>
                                <span className="opacity-70">: </span>
                                <span>{sp.val}</span>
                              </div>
                            ))}
                            <div className="flex items-center gap-1.5 pt-2">
                              {['#232629', '#ED1515', '#11D116', '#F67400', '#1D99F3', '#9B59B6', '#1ABC9C', '#EAECEF'].map(
                                (c) => (
                                  <span
                                    key={c}
                                    className="w-3.5 h-3.5 rounded-[3px] inline-block"
                                    style={{ backgroundColor: c }}
                                  />
                                )
                              )}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-0.5 whitespace-pre-wrap opacity-90">
                          {entry.lines?.map((l, i) => (
                            <div key={i}>{l}</div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                  <div ref={konsoleEndRef} />
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleKonsoleCommand(konsoleInput);
                    setKonsoleInput('');
                  }}
                  className={`px-4 py-2 border-t flex items-center gap-1.5 ${
                    isSimLight ? 'border-[#181A1E]/15' : 'border-white/10'
                  }`}
                >
                  <span style={{ color: activeAccent }} className="font-bold shrink-0">
                    goshawk@goshawk-os:~$
                  </span>
                  <input
                    type="text"
                    value={konsoleInput}
                    onChange={(e) => setKonsoleInput(e.target.value)}
                    placeholder='Type "help", "fastfetch", "cat /etc/os-release", or "theme coast-dark"'
                    className="flex-1 bg-transparent outline-none text-[11.5px] placeholder:opacity-55"
                  />
                </form>
              </div>
            )}

            {/* 8. CONDOR — UNIVERSAL APP STORE */}
            {renderWindow(
              'condor',
              <div
                className={`flex-1 flex flex-col min-h-0 text-xs ${
                  isSimLight ? 'bg-[#D2D0CA]/96 text-[#181A1E]' : 'bg-[#1C1D20]/96 text-white'
                }`}
              >
                <div
                  className={`px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 shrink-0 ${
                    isSimLight ? 'border-[#181A1E]/12 bg-[#C6C4BE]/70' : 'border-white/10 bg-[#202126]/90'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <img src="/goshawk-preview/icons/condor.svg" alt="" className="w-7 h-7 object-contain" />
                    <div>
                      <div className="font-semibold text-[13px]">Condor Universal App Store</div>
                      <div className={`text-[10.5px] ${winMutedClass}`}>
                        Flathub · Arch / CachyOS · Drag-and-Drop AppImage Installer
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        { id: 'featured', label: 'Featured' },
                        { id: 'search', label: 'Search' },
                        { id: 'dropbox', label: 'Drop AppImage' },
                        { id: 'installed', label: `Installed (${installedAppIds.length + installedAppImages.length})` },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setAppsSubTab(t.id)}
                        className={`px-2.5 py-1 rounded-[5px] font-medium cursor-pointer transition-colors ${
                          appsSubTab === t.id ? 'text-white' : `${winBodyCardClass} hover:opacity-90`
                        }`}
                        style={appsSubTab === t.id ? { backgroundColor: primaryBtnBg } : undefined}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
                  {altBanner && (appsSubTab === 'featured' || appsSubTab === 'search') && (
                    <div
                      className={`rounded-[8px] border p-3 flex items-center justify-between gap-2 ${winBodyCardClass}`}
                      style={{ borderColor: activeAccent }}
                    >
                      <div>
                        <span className="font-semibold" style={{ color: activeAccent }}>
                          Windows App Helper:
                        </span>{' '}
                        Showing top native Linux alternatives to{' '}
                        <span className="font-mono">{altBanner.sourceExe}</span> (GIMP &amp; Krita).
                      </div>
                      <button
                        type="button"
                        onClick={() => setAltBanner(null)}
                        className={`text-[11px] hover:underline cursor-pointer ${winMutedClass}`}
                      >
                        Dismiss
                      </button>
                    </div>
                  )}

                  {appsSubTab === 'featured' && (
                    <div className="space-y-2">
                      {APP_CATALOG.map((app) => {
                        const isInst = installedAppIds.includes(app.id);
                        const busy = busyAppId === app.id;
                        const hl = altBanner?.highlights.includes(app.id);
                        return (
                          <div
                            key={app.id}
                            className={`rounded-[8px] border px-3 py-2 flex items-center justify-between gap-3 ${winBodyCardClass}`}
                            style={hl ? { borderColor: activeAccent } : undefined}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <img src={app.icon} alt="" className="w-7 h-7 object-contain shrink-0" />
                              <div className="min-w-0">
                                <div className="font-semibold truncate">
                                  {app.name} <span className={`font-normal ${winMutedClass}`}>· {app.source}</span>
                                </div>
                                <div className={`truncate text-[11px] ${winMutedClass}`}>{app.desc}</div>
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleInstallToggle(app)}
                              className={`px-3 py-1 rounded-[5px] font-semibold shrink-0 cursor-pointer ${
                                busy
                                  ? 'bg-slate-600 text-white'
                                  : isInst
                                  ? 'bg-[#3B1D20] border border-[#FF99A4]/40 text-[#FF99A4]'
                                  : 'text-white'
                              }`}
                              style={!busy && !isInst ? { backgroundColor: primaryBtnBg } : undefined}
                            >
                              {busy ? 'Working...' : isInst ? 'Remove' : 'Install'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {appsSubTab === 'search' && (
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={condorQuery}
                        onChange={(e) => setCondorQuery(e.target.value)}
                        placeholder="Search Flathub, Arch/CachyOS packages, or try 'photoshop'..."
                        className={`w-full px-3 py-2 rounded-[6px] border text-xs outline-none ${winBodyCardClass}`}
                      />
                      {APP_CATALOG.filter((a) => {
                        const q = condorQuery.trim().toLowerCase();
                        if (!q) return true;
                        if (q.includes('photoshop')) return a.id === 'gimp' || a.id === 'krita';
                        return (
                          a.name.toLowerCase().includes(q) ||
                          a.desc.toLowerCase().includes(q) ||
                          a.category.toLowerCase().includes(q)
                        );
                      }).map((app) => {
                        const isInst = installedAppIds.includes(app.id);
                        return (
                          <div
                            key={app.id}
                            className={`rounded-[8px] border px-3 py-2 flex items-center justify-between gap-3 ${winBodyCardClass}`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <img src={app.icon} alt="" className="w-7 h-7 object-contain shrink-0" />
                              <div className="min-w-0">
                                <div className="font-semibold">{app.name}</div>
                                <div className={`truncate text-[11px] ${winMutedClass}`}>{app.desc}</div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleInstallToggle(app)}
                              className={`px-3 py-1 rounded-[5px] font-semibold cursor-pointer ${
                                isInst ? 'bg-[#3B1D20] text-[#FF99A4]' : 'text-white'
                              }`}
                              style={!isInst ? { backgroundColor: primaryBtnBg } : undefined}
                            >
                              {isInst ? 'Remove' : 'Install'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {appsSubTab === 'dropbox' && (
                    <div className="space-y-3">
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setCondorDropHover(true);
                        }}
                        onDragLeave={() => setCondorDropHover(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setCondorDropHover(false);
                          const file = e.dataTransfer.files?.[0];
                          if (file) handleLocalFile(file.name);
                        }}
                        className={`rounded-[10px] border-2 border-dashed p-5 text-center space-y-2 transition-colors ${winBodyCardClass}`}
                        style={{ borderColor: condorDropHover ? activeAccent : undefined }}
                      >
                        <Download className="w-5 h-5 mx-auto" style={{ color: activeAccent }} />
                        <div className="text-sm font-semibold">
                          Drop any .AppImage or package onto Condor to install
                        </div>
                        <div className={winMutedClass}>
                          Automatically extracts the proper app icon &amp; pins to your App Launcher
                        </div>
                        <div className="flex flex-wrap justify-center gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => handleLocalFile('Obsidian-1.7.7.AppImage')}
                            className="px-3 py-1.5 rounded-[5px] text-white font-semibold cursor-pointer"
                            style={{ backgroundColor: primaryBtnBg }}
                          >
                            Drop Obsidian.AppImage
                          </button>
                          <button
                            type="button"
                            onClick={() => handleLocalFile('PhotoshopSetup.exe')}
                            className={`px-3 py-1.5 rounded-[5px] border font-medium cursor-pointer ${winBodyCardClass}`}
                          >
                            Drop PhotoshopSetup.exe
                          </button>
                        </div>
                      </div>
                      {installedAppImages.length > 0 && (
                        <div className="space-y-1.5">
                          <div className={`text-[10.5px] font-semibold uppercase ${winMutedClass}`}>
                            Installed AppImages (~/Applications)
                          </div>
                          {installedAppImages.map((ai) => (
                            <div
                              key={ai.file}
                              className={`rounded-[8px] border px-3 py-2 flex items-center justify-between ${winBodyCardClass}`}
                            >
                              <div className="flex items-center gap-2">
                                <img src="/goshawk-preview/icons/obsidian.svg" alt="" className="w-5 h-5 object-contain" />
                                <span>
                                  <span className="font-semibold">{ai.name}</span>{' '}
                                  <span className={winMutedClass}>({ai.file} · {ai.size})</span>
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setInstalledAppImages((prev) => prev.filter((x) => x.file !== ai.file));
                                  showToast(`Removed ${ai.name}`);
                                }}
                                className="px-2.5 py-1 rounded-[5px] bg-[#3B1D20] text-[#FF99A4] font-semibold cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {appsSubTab === 'installed' && (
                    <div className="space-y-2">
                      {APP_CATALOG.filter((a) => installedAppIds.includes(a.id)).map((app) => (
                        <div
                          key={app.id}
                          className={`rounded-[8px] border px-3 py-2 flex items-center justify-between ${winBodyCardClass}`}
                        >
                          <div className="flex items-center gap-2.5">
                            <img src={app.icon} alt="" className="w-6 h-6 object-contain" />
                            <div>
                              <div className="font-semibold">{app.name}</div>
                              <div className={winMutedClass}>
                                {app.source} · {app.category}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleInstallToggle(app)}
                            className="px-3 py-1 rounded-[5px] bg-[#3B1D20] text-[#FF99A4] font-semibold cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                      {installedAppImages.map((ai) => (
                        <div
                          key={ai.file}
                          className={`rounded-[8px] border px-3 py-2 flex items-center justify-between ${winBodyCardClass}`}
                        >
                          <div className="flex items-center gap-2.5">
                            <img src="/goshawk-preview/icons/obsidian.svg" alt="" className="w-6 h-6 object-contain" />
                            <div>
                              <div className="font-semibold">{ai.name}</div>
                              <div className={winMutedClass}>AppImage · {ai.size}</div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setInstalledAppImages((prev) => prev.filter((x) => x.file !== ai.file));
                              showToast(`Removed ${ai.name}`);
                            }}
                            className="px-3 py-1 rounded-[5px] bg-[#3B1D20] text-[#FF99A4] font-semibold cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 9. WINDOWS APP HELPER (.exe / .msi interception) */}
            {renderWindow(
              'exe-helper',
              <div
                className={`flex-1 p-5 flex flex-col justify-between gap-4 text-xs ${
                  isSimLight ? 'bg-[#D2D0CA]/96' : 'bg-[#1C1D20]/96'
                }`}
              >
                <div className="space-y-2">
                  <div className="text-sm font-semibold">
                    Windows Installer Detected: <span style={{ color: activeAccent }}>{exeTarget}</span>
                  </div>
                  <p className={winMutedClass}>
                    Windows <code className="font-mono">.exe</code> installers aren&apos;t native to
                    Linux. Condor can install top native alternatives (like GIMP &amp; Krita) with
                    one click, or run Windows games seamlessly via Steam Proton.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => closeWin('exe-helper')}
                    className={`px-3 py-1.5 rounded-[5px] border cursor-pointer ${winBodyCardClass}`}
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAltBanner({ sourceExe: exeTarget, highlights: ['gimp', 'krita'] });
                      setAppsSubTab('featured');
                      closeWin('exe-helper');
                      focusWin('condor');
                    }}
                    className="px-3.5 py-1.5 rounded-[5px] text-white font-semibold cursor-pointer"
                    style={{ backgroundColor: primaryBtnBg }}
                  >
                    Open Alternatives in Condor
                  </button>
                </div>
              </div>
            )}

            {/* ================= GOSHAWK COAST TOP-LEFT SYSTEM MENU (Kapple-style, enhanced) ================= */}
            {isSimCoast && coastMenuOpen && (
              <CoastSystemMenu
                isSimLight={isSimLight}
                simTheme={simTheme}
                recentWinIds={recentWins}
                winMeta={WIN_META}
                onClose={() => setCoastMenuOpen(false)}
                onFocusWin={focusWin}
                onNavigateCC={navigateCC}
                onOpenDolphinFolder={(folder) => {
                  setDolphinFolder(folder);
                  focusWin('dolphin');
                }}
                onApplyTheme={applySimTheme}
                onOpenAppGrid={() => {
                  setCoastMenuOpen(false);
                  toggleLauncher('bottom-center');
                }}
                onOpenForceQuit={() => {
                  setForceQuitSelected(openWins[0] || null);
                  setForceQuitOpen(true);
                }}
                onResetSession={resetPreviewSession}
                onShowToast={showToast}
              />
            )}

            {/* ================= FORCE QUIT APPLICATIONS MODAL ================= */}
            {forceQuitOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute inset-0 z-[62] flex items-center justify-center bg-black/25 backdrop-blur-[2px] p-4"
              >
                <div
                  className={`w-full max-w-[340px] rounded-[12px] border backdrop-blur-2xl overflow-hidden shadow-2xl text-xs ${winFrameClass}`}
                >
                  <div className={`h-9 px-3 border-b flex items-center justify-between ${winTitlebarClass}`}>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setForceQuitOpen(false)}
                        title="Close"
                        className="w-3 h-3 rounded-full bg-[#FF5F57] border border-[#E0443E] cursor-pointer"
                      />
                    </div>
                    <span className="font-semibold text-[12px]">Force Quit Applications</span>
                    <div className="w-6" />
                  </div>
                  <div className="p-3.5 space-y-3">
                    <p className={`text-[11px] leading-snug ${winMutedClass}`}>
                      If an application doesn&apos;t respond for a while, select its name and click Force Quit.
                    </p>
                    <div
                      className={`rounded-[8px] border p-1 max-h-40 overflow-y-auto space-y-0.5 ${
                        isSimLight ? 'bg-white/90 border-black/10' : 'bg-[#15161B]/80 border-white/10'
                      }`}
                    >
                      {openWins.length === 0 ? (
                        <div className={`py-6 text-center text-[11px] ${winMutedClass}`}>
                          No applications currently running
                        </div>
                      ) : (
                        openWins.map((id) => {
                          const selected = forceQuitSelected === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setForceQuitSelected(id)}
                              className={`w-full px-2.5 py-1.5 rounded-[6px] flex items-center gap-2 text-left transition-colors cursor-pointer ${
                                selected ? 'text-white font-semibold' : winSubtleHover
                              }`}
                              style={selected ? { backgroundColor: primaryBtnBg } : undefined}
                            >
                              <img src={WIN_META[id].icon} alt="" className="w-4 h-4 object-contain shrink-0" />
                              <span className="truncate flex-1">{WIN_META[id].title.split(' — ')[0]}</span>
                            </button>
                          );
                        })
                      )}
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setForceQuitOpen(false)}
                        className={`px-3 py-1.5 rounded-[6px] border font-medium cursor-pointer ${winBodyCardClass}`}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={!forceQuitSelected || !openWins.includes(forceQuitSelected)}
                        onClick={() => {
                          if (!forceQuitSelected) return;
                          const name = WIN_META[forceQuitSelected].title.split(' — ')[0];
                          closeWin(forceQuitSelected);
                          setForceQuitSelected(openWins.find((w) => w !== forceQuitSelected) || null);
                          showToast(`Force quit ${name}`);
                        }}
                        className="px-3.5 py-1.5 rounded-[6px] text-white font-semibold disabled:opacity-40 cursor-pointer"
                        style={{ backgroundColor: primaryBtnBg }}
                      >
                        Force Quit
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ================= FLUENT APP LAUNCHER OR GOSHAWK COAST APP GRID ================= */}
            {launcherOpen &&
              (isSimCoast ? (
                <LaunchpadOverlay
                  isSimLight={isSimLight}
                  installedAppImages={installedAppImages}
                  installedAppIds={installedAppIds}
                  onClose={() => setLauncherOpen(false)}
                  onFocusWin={focusWin}
                  onNavigateCC={navigateCC}
                  onShowToast={showToast}
                />
              ) : (
                <AppLauncherOverlay
                  isSimLight={isSimLight}
                  isSimAlt={false}
                  anchor={launcherAnchor}
                  allAppsMode={allAppsMode}
                  accentHex={accentHex}
                  installedAppImages={installedAppImages}
                  installedAppIds={installedAppIds}
                  onClose={() => setLauncherOpen(false)}
                  onFocusWin={focusWin}
                  onNavigateCC={navigateCC}
                  onResetSession={resetPreviewSession}
                  onShowToast={showToast}
                />
              ))}

            {/* ================= SYSTEM TRAY POPUPS ================= */}
            {trayPopup && (
              <div
                onClick={(e) => e.stopPropagation()}
                className={`absolute right-2.5 ${
                  isSimTopBarDock ? 'top-2' : 'bottom-2'
                } z-50 w-64 rounded-[10px] border p-3.5 backdrop-blur-2xl shadow-2xl text-xs space-y-2.5 ${
                  isSimLight
                    ? 'bg-[#CCCAC4]/96 border-[#181A1E]/18 text-[#181A1E]'
                    : 'bg-[#202226]/95 border-white/15 text-white'
                }`}
              >
                {trayPopup === 'volume' && (
                  <>
                    <div className="flex items-center justify-between font-semibold">
                      <span>PipeWire Audio</span>
                      <button
                        type="button"
                        onClick={() => setMuted((m) => !m)}
                        className="text-[11px] hover:underline cursor-pointer"
                        style={{ color: activeAccent }}
                      >
                        {muted ? 'Unmute' : 'Mute'}
                      </button>
                    </div>
                    <div className="flex items-center gap-2.5">
                      {muted || volume === 0 ? (
                        <VolumeX className="w-4 h-4 shrink-0" />
                      ) : (
                        <Volume2 className="w-4 h-4 shrink-0" />
                      )}
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={muted ? 0 : volume}
                        onChange={(e) => {
                          setVolume(Number(e.target.value));
                          setMuted(false);
                        }}
                        className="flex-1 accent-[#0078D4] cursor-pointer"
                      />
                      <span className="font-mono text-[11px] w-8 text-right">
                        {muted ? '0%' : `${volume}%`}
                      </span>
                    </div>
                  </>
                )}

                {trayPopup === 'network' && (
                  <>
                    <div className="flex items-center justify-between font-semibold">
                      <span>Wi-Fi &amp; Network</span>
                      <button
                        type="button"
                        onClick={() => setWifiConnected((w) => !w)}
                        className="text-[11px] hover:underline cursor-pointer"
                        style={{ color: activeAccent }}
                      >
                        {wifiConnected ? 'Disconnect' : 'Connect'}
                      </button>
                    </div>
                    <div className={`rounded-[7px] border p-2.5 flex items-center justify-between ${winBodyCardClass}`}>
                      <div>
                        <div className="font-medium">GoshawkNet-6E</div>
                        <div className={`text-[10.5px] ${winMutedClass}`}>
                          {wifiConnected ? 'Connected · Secured' : 'Available'}
                        </div>
                      </div>
                      {wifiConnected && <Check className="w-4 h-4 text-emerald-400" />}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setTrayPopup(null);
                        navigateCC('network');
                        focusWin('control-centre');
                      }}
                      className="text-[11px] font-medium hover:underline cursor-pointer"
                      style={{ color: activeAccent }}
                    >
                      Network &amp; internet settings →
                    </button>
                  </>
                )}

                {trayPopup === 'clock' && (
                  <>
                    <div className="text-xl font-bold tracking-tight">{formattedTime}</div>
                    <div className={`text-[11px] ${winMutedClass}`}>
                      {now.toLocaleDateString(undefined, {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setTrayPopup(null);
                        navigateCC('region');
                        focusWin('control-centre');
                      }}
                      className="text-[11px] font-medium hover:underline cursor-pointer"
                      style={{ color: activeAccent }}
                    >
                      Date &amp; time settings →
                    </button>
                  </>
                )}
              </div>
            )}

            {/* ================= DESKTOP RIGHT-CLICK CONTEXT MENU ================= */}
            {contextMenu && (
              <div
                style={{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }}
                onClick={(e) => e.stopPropagation()}
                className={`absolute z-50 w-52 rounded-[10px] border p-1.5 backdrop-blur-2xl shadow-2xl text-xs space-y-0.5 ${
                  isSimLight
                    ? 'bg-[#CCCAC4]/96 border-[#181A1E]/18 text-[#181A1E]'
                    : 'bg-[#202226]/95 border-white/15 text-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    navigateCC('wallpapers');
                    focusWin('control-centre');
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-[6px] cursor-pointer ${winSubtleHover}`}
                >
                  Change Wallpaper…
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    rotateWallpaperNow();
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-[6px] cursor-pointer ${winSubtleHover}`}
                >
                  Next Goshawk 4K Wallpaper
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    navigateCC('themes');
                    focusWin('control-centre');
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-[6px] cursor-pointer ${winSubtleHover}`}
                >
                  Themes &amp; Save Current Theme…
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    navigateCC('display');
                    focusWin('control-centre');
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-[6px] cursor-pointer ${winSubtleHover}`}
                >
                  Display Settings
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    focusWin('konsole');
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-[6px] cursor-pointer ${winSubtleHover}`}
                >
                  Open Konsole Here
                </button>
              </div>
            )}

            {/* ================= START BUTTON RIGHT-CLICK CONTEXT MENU ================= */}
            {startBtnCtx && (
              <div
                style={{ left: `${startBtnCtx.x}px`, bottom: '8px' }}
                onClick={(e) => e.stopPropagation()}
                className={`absolute z-50 w-52 rounded-[10px] border p-1.5 backdrop-blur-2xl shadow-2xl text-xs space-y-0.5 ${
                  isSimLight
                    ? 'bg-[#CCCAC4]/96 border-[#181A1E]/18 text-[#181A1E]'
                    : 'bg-[#202226]/95 border-white/15 text-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setTaskbarAlign('center');
                    setStartBtnCtx(null);
                    showToast('Taskbar aligned center');
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-[6px] cursor-pointer ${winSubtleHover}`}
                >
                  Align Taskbar Center
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTaskbarAlign('left');
                    setStartBtnCtx(null);
                    showToast('Taskbar aligned left');
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-[6px] cursor-pointer ${winSubtleHover}`}
                >
                  Align Taskbar Left
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStartBtnCtx(null);
                    navigateCC('taskbar');
                    focusWin('control-centre');
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-[6px] cursor-pointer ${winSubtleHover}`}
                >
                  Taskbar &amp; App Launcher Settings
                </button>
              </div>
            )}

            {/* ================= COAST FLOATING BOTTOM DOCK ================= */}
            {isSimTopBarDock && (
              <div
                onClick={(e) => e.stopPropagation()}
                className={`absolute bottom-2.5 left-1/2 -translate-x-1/2 z-[55] rounded-[18px] px-2.5 py-1.5 gap-1.5 shadow-[0_18px_46px_rgba(0,0,0,0.48)] border backdrop-blur-2xl flex items-center ${taskbarSurfaceClass}`}
              >
                {/* Goshawk App Grid (Launchpad) */}
                <button
                  type="button"
                  onClick={() => toggleLauncher('bottom-center')}
                  title={isSimCoast ? 'Goshawk App Grid (Launchpad)' : 'Goshawk App Launcher'}
                  className={`${
                    isSimCoast
                      ? 'w-10 h-10 rounded-[11px] transition-transform duration-150 hover:scale-125 hover:-translate-y-1.5'
                      : 'w-10 h-9 rounded-[9px] transition-all hover:-translate-y-0.5'
                  } inline-flex items-center justify-center cursor-pointer ${
                    launcherOpen && launcherAnchor === 'bottom-center'
                      ? isSimLight
                        ? 'bg-[#181A1E]/14'
                        : 'bg-white/16'
                      : isSimCoast
                      ? ''
                      : winSubtleHover
                  }`}
                >
                  <img
                    src={isSimCoast ? '/goshawk-preview/icons/launchpad-grid.svg' : '/goshawk-launcher-button.png?v=2'}
                    alt={isSimCoast ? 'App Grid' : 'App Launcher'}
                    className={isSimCoast ? 'w-8 h-8 object-contain drop-shadow-md' : 'w-9 h-9 object-contain'}
                  />
                </button>

                {/* Pinned Dock Apps */}
                {ALT_DOCK_APPS.map((app) => {
                  const isOpen = openWins.includes(app.id);
                  const isActive = topActiveWin === app.id;
                  return (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => toggleTaskbarWin(app.id)}
                      title={app.label}
                      className={`relative ${
                        isSimCoast
                          ? 'w-10 h-10 rounded-[11px] transition-transform duration-150 hover:scale-125 hover:-translate-y-1.5'
                          : 'w-9 h-9 rounded-[9px] transition-all hover:-translate-y-0.5'
                      } inline-flex items-center justify-center cursor-pointer ${
                        !isSimCoast && isActive
                          ? isSimLight
                            ? 'bg-[#181A1E]/14'
                            : 'bg-white/16'
                          : isSimCoast
                          ? ''
                          : winSubtleHover
                      }`}
                    >
                      <img
                        src={app.icon}
                        alt={app.label}
                        className={isSimCoast ? 'w-7 h-7 object-contain drop-shadow-md' : 'w-6 h-6 object-contain'}
                      />
                      {isOpen &&
                        (isSimCoast ? (
                          <span
                            className={`absolute -bottom-0.5 w-1 h-1 rounded-full ${
                              isSimLight ? 'bg-[#1D1D1F]/80' : 'bg-white/90'
                            }`}
                          />
                        ) : (
                          <span
                            className="absolute bottom-0.5 h-[3px] rounded-full transition-all"
                            style={{
                              width: isActive ? '14px' : '5px',
                              backgroundColor: activeAccent,
                            }}
                          />
                        ))}
                    </button>
                  );
                })}

                {/* Extra open windows */}
                {extraAltDockWins.map((id) => {
                  const meta = WIN_META[id];
                  const isActive = topActiveWin === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleTaskbarWin(id)}
                      title={meta.title}
                      className={`relative ${
                        isSimCoast
                          ? 'w-10 h-10 rounded-[11px] transition-transform duration-150 hover:scale-125 hover:-translate-y-1.5'
                          : 'w-9 h-9 rounded-[9px] transition-all hover:-translate-y-0.5'
                      } inline-flex items-center justify-center cursor-pointer ${
                        !isSimCoast && isActive
                          ? isSimLight
                            ? 'bg-[#181A1E]/14'
                            : 'bg-white/16'
                          : isSimCoast
                          ? ''
                          : winSubtleHover
                      }`}
                    >
                      <img
                        src={meta.icon}
                        alt={meta.title}
                        className={isSimCoast ? 'w-7 h-7 object-contain drop-shadow-md' : 'w-6 h-6 object-contain'}
                      />
                      {isSimCoast ? (
                        <span
                          className={`absolute -bottom-0.5 w-1 h-1 rounded-full ${
                            isSimLight ? 'bg-[#1D1D1F]/80' : 'bg-white/90'
                          }`}
                        />
                      ) : (
                        <span
                          className="absolute bottom-0.5 h-[3px] rounded-full"
                          style={{
                            width: isActive ? '14px' : '5px',
                            backgroundColor: activeAccent,
                          }}
                        />
                      )}
                    </button>
                  );
                })}

                {/* Divider + Trash */}
                <span
                  className={`mx-1 h-6 w-px ${isSimLight ? 'bg-[#181A1E]/20' : 'bg-white/18'}`}
                />
                <button
                  type="button"
                  onClick={() => showToast('Trash is empty')}
                  title="Trash"
                  className={`${
                    isSimCoast
                      ? 'w-10 h-10 rounded-[11px] transition-transform duration-150 hover:scale-125 hover:-translate-y-1.5'
                      : 'w-9 h-9 rounded-[9px] transition-all hover:-translate-y-0.5'
                  } inline-flex items-center justify-center cursor-pointer ${isSimCoast ? '' : winSubtleHover}`}
                >
                  <Trash2 className="w-5 h-5 opacity-80" />
                </button>
              </div>
            )}

            {/* TOAST NOTIFICATION */}
            {toastMsg && (
              <div
                className={`pointer-events-none absolute right-3 ${
                  isSimTopBarDock ? 'top-3' : 'bottom-3'
                } z-[65] max-w-xs rounded-[10px] border px-3.5 py-2 backdrop-blur-2xl shadow-xl text-xs font-medium flex items-center gap-2 ${
                  isSimLight
                    ? 'bg-[#CCCAC4]/96 border-[#181A1E]/20 text-[#181A1E]'
                    : 'bg-[#222428]/95 border-white/16 text-white'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: activeAccent }}
                />
                <span>{toastMsg}</span>
              </div>
            )}
          </div>

          {/* ================= STANDARD DARK / LIGHT BOTTOM TASKBAR ================= */}
          {!isSimTopBarDock && (
            <div
              onClick={(e) => e.stopPropagation()}
              className={`h-12 px-2.5 border-t backdrop-blur-2xl flex items-center justify-between shrink-0 z-40 relative ${taskbarSurfaceClass}`}
            >
              {/* Left spacer when centered */}
              {taskbarAlign === 'center' && <div className="hidden sm:block w-36 shrink-0" />}

              {/* Start Button + Pinned Icons */}
              <div
                className={`flex items-center gap-1 ${
                  taskbarAlign === 'center' ? 'mx-auto' : 'mr-auto'
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    toggleLauncher(taskbarAlign === 'left' ? 'bottom-left' : 'bottom-center')
                  }
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const rect = workspaceRef.current?.getBoundingClientRect();
                    if (!rect) return;
                    setLauncherOpen(false);
                    setStartBtnCtx({
                      x: Math.max(8, Math.min(rect.width - 216, e.clientX - rect.left)),
                      y: 8,
                    });
                  }}
                  title="Goshawk App Launcher (Right-click for alignment)"
                  className={`w-11 h-10 rounded-[8px] inline-flex items-center justify-center transition-colors cursor-pointer ${
                    launcherOpen
                      ? isSimLight
                        ? 'bg-[#181A1E]/14'
                        : 'bg-white/16'
                      : winSubtleHover
                  }`}
                >
                  <img
                    src={START_ICON_MAP[startIconStyle].src}
                    alt="Goshawk Start"
                    className="w-10 h-10 object-contain"
                  />
                </button>

                {DARK_LIGHT_TASKBAR_APPS.map((app) => {
                  const isOpen = openWins.includes(app.id);
                  const isActive = topActiveWin === app.id;
                  return (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => toggleTaskbarWin(app.id)}
                      title={app.label}
                      className={`relative w-10 h-10 rounded-[8px] inline-flex items-center justify-center transition-colors cursor-pointer ${
                        isActive
                          ? isSimLight
                            ? 'bg-[#181A1E]/14'
                            : 'bg-white/15'
                          : winSubtleHover
                      }`}
                    >
                      <img src={app.icon} alt={app.label} className="w-6 h-6 object-contain" />
                      {isOpen && (
                        <span
                          className="absolute bottom-0.5 h-[3px] rounded-full transition-all"
                          style={{
                            width: isActive ? '16px' : '6px',
                            backgroundColor: activeAccent,
                          }}
                        />
                      )}
                    </button>
                  );
                })}

                {extraDarkLightWins.map((id) => {
                  const meta = WIN_META[id];
                  const isActive = topActiveWin === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleTaskbarWin(id)}
                      title={meta.title}
                      className={`relative w-10 h-10 rounded-[8px] inline-flex items-center justify-center transition-colors cursor-pointer ${
                        isActive
                          ? isSimLight
                            ? 'bg-[#181A1E]/14'
                            : 'bg-white/15'
                          : winSubtleHover
                      }`}
                    >
                      <img src={meta.icon} alt={meta.title} className="w-6 h-6 object-contain" />
                      <span
                        className="absolute bottom-0.5 h-[3px] rounded-full"
                        style={{
                          width: isActive ? '16px' : '6px',
                          backgroundColor: activeAccent,
                        }}
                      />
                    </button>
                  );
                })}
              </div>

              {/* System Tray + Stacked Clock */}
              <div className="flex items-center gap-1 w-auto sm:w-36 justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setLauncherOpen(false);
                    setTrayPopup((p) => (p === 'network' ? null : 'network'));
                  }}
                  title="Network"
                  className={`p-1.5 rounded-[6px] cursor-pointer ${winSubtleHover}`}
                >
                  <Wifi className={`w-3.5 h-3.5 ${wifiConnected ? '' : 'opacity-40'}`} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLauncherOpen(false);
                    setTrayPopup((p) => (p === 'volume' ? null : 'volume'));
                  }}
                  title="Volume"
                  className={`p-1.5 rounded-[6px] cursor-pointer ${winSubtleHover}`}
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="w-3.5 h-3.5" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLauncherOpen(false);
                    setTrayPopup((p) => (p === 'clock' ? null : 'clock'));
                  }}
                  title="Clock & Calendar"
                  className={`px-2 py-1 rounded-[6px] text-right leading-tight cursor-pointer ${winSubtleHover}`}
                >
                  <div className="text-[11px] font-semibold leading-tight">{formattedTime}</div>
                  <div className="text-[9.5px] opacity-80 leading-tight">{formattedDate}</div>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Subtle Footer Tips */}
      {!isFullscreen && !vmModeActive && (
        <div className={`flex flex-wrap items-center justify-between gap-2 text-[11.5px] ${mutedText}`}>
          <span>
            Tip: Drag any window to the left/right screen edge to snap · Right-click the Start
            button or desktop for quick actions · Open{' '}
            <button
              type="button"
              onClick={() => {
                navigateCC('taskbar');
                focusWin('control-centre');
              }}
              className={`font-semibold hover:underline cursor-pointer ${accentText}`}
            >
              Taskbar &amp; App Launcher
            </button>{' '}
            to switch A–Z vs App groups or launcher emblem live.
          </span>
          <button
            type="button"
            onClick={rotateWallpaperNow}
            className={`inline-flex items-center gap-1 font-semibold hover:underline cursor-pointer ${accentText}`}
          >
            <RefreshCw className="w-3 h-3" />
            <span>Rotate 4K Wallpaper</span>
          </button>
        </div>
      )}
    </div>
  );
};

export default GoshawkOSLivePreview;
