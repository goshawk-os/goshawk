import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Globe,
  HardDrive,
  Image as ImageIcon,
  Info,
  Layout,
  Monitor,
  Palette,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import {
  APP_CATALOG,
  START_ICON_MAP,
  type AllAppsMode,
  type AppCatalogMeta,
  type AppsSubTab,
  type CCPageId,
  type SavedCustomTheme,
  type SimTheme,
  type StartIconStyle,
  type WinId,
} from './types';

interface ControlCentreWindowProps {
  isSimLight: boolean;
  isSimAlt: boolean;
  simTheme: SimTheme;
  activeWallpaperUrl: string;
  activeWallpaperTitle: string;
  wallpaperChoices: Array<{ title: string; url: string }>;
  taskbarAlign: 'center' | 'left';
  allAppsMode: AllAppsMode;
  startIconStyle: StartIconStyle;
  accentHex: string;
  accentBtnHex: string;
  savedThemes: SavedCustomTheme[];
  ccPage: CCPageId;
  ccHistory: CCPageId[];
  onNavigate: (page: CCPageId) => void;
  onGoBack: () => void;
  appsSubTab: AppsSubTab;
  onSetAppsSubTab: (tab: AppsSubTab) => void;
  installedAppIds: string[];
  busyAppId: string | null;
  altBanner: { sourceExe: string; highlights: string[] } | null;
  onDismissAltBanner: () => void;
  installedAppImages: Array<{ name: string; file: string; icon?: string }>;
  onInstallToggle: (app: AppCatalogMeta) => void;
  onLocalFile: (filename: string) => void;
  onRemoveAppImage: (file: string, name: string) => void;
  refreshRate: '60Hz' | '144Hz' | '240Hz';
  onSetRefreshRate: (hz: '60Hz' | '144Hz' | '240Hz') => void;
  vrrEnabled: boolean;
  onSetVrrEnabled: (v: boolean) => void;
  nightLightPct: number;
  onSetNightLightPct: (v: number) => void;
  volume: number;
  muted: boolean;
  onSetVolume: (v: number) => void;
  onToggleMuted: () => void;
  wifiConnected: boolean;
  onToggleWifi: () => void;
  autoRotateOn: boolean;
  onToggleAutoRotate: () => void;
  onApplyTheme: (theme: SimTheme) => void;
  onSetTaskbarAlign: (pos: 'center' | 'left') => void;
  onSetAllAppsMode: (mode: AllAppsMode) => void;
  onSetStartIconStyle: (style: StartIconStyle) => void;
  onSetAccent: (hex: string, btn: string, label: string) => void;
  onSaveCustomTheme: (item: SavedCustomTheme) => void;
  onApplyCustomTheme: (item: SavedCustomTheme) => void;
  onDeleteCustomTheme: (id: string) => void;
  onApplyWallpaper: (url: string, title: string) => void;
  onRotateWallpaper: () => void;
  onFocusWin: (id: WinId) => void;
  onShowToast: (msg: string) => void;
}

const ACCENTS = [
  { label: 'Goshawk Sky', hex: '#60CDFF', btn: '#0078D4' },
  { label: 'Cobalt Blue', hex: '#38BDF8', btn: '#0284C7' },
  { label: 'Emerald', hex: '#34D399', btn: '#059669' },
  { label: 'Amber Gold', hex: '#FBBF24', btn: '#D97706' },
  { label: 'Violet', hex: '#A78BFA', btn: '#7C3AED' },
];

export const ControlCentreWindow: React.FC<ControlCentreWindowProps> = ({
  isSimLight,
  simTheme,
  activeWallpaperUrl,
  activeWallpaperTitle,
  wallpaperChoices,
  taskbarAlign,
  allAppsMode,
  startIconStyle,
  accentHex,
  accentBtnHex,
  savedThemes,
  ccPage,
  ccHistory,
  onNavigate,
  onGoBack,
  installedAppIds,
  busyAppId,
  onInstallToggle,
  refreshRate,
  onSetRefreshRate,
  vrrEnabled,
  onSetVrrEnabled,
  nightLightPct,
  onSetNightLightPct,
  volume,
  muted,
  onSetVolume,
  onToggleMuted,
  wifiConnected,
  onToggleWifi,
  autoRotateOn,
  onToggleAutoRotate,
  onApplyTheme,
  onSetTaskbarAlign,
  onSetAllAppsMode,
  onSetStartIconStyle,
  onSetAccent,
  onSaveCustomTheme,
  onApplyCustomTheme,
  onDeleteCustomTheme,
  onApplyWallpaper,
  onRotateWallpaper,
  onFocusWin,
  onShowToast,
}) => {
  const [customThemeName, setCustomThemeName] = useState('');

  const sidebarBg = isSimLight
    ? 'bg-[#D6D4CE]/75 border-black/10'
    : 'bg-[#14171E]/75 border-white/10';
  const cardBg = isSimLight
    ? 'bg-white/75 border-black/10'
    : 'bg-white/[0.05] border-white/10';
  const mutedText = isSimLight ? 'text-[#4B5563]' : 'text-slate-400';

  const navItems: Array<{ id: CCPageId; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Overview', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'themes', label: 'Themes', icon: <Palette className="w-3.5 h-3.5" /> },
    { id: 'wallpapers', label: 'Wallpapers', icon: <ImageIcon className="w-3.5 h-3.5" /> },
    { id: 'taskbar', label: 'Taskbar & Start', icon: <Layout className="w-3.5 h-3.5" /> },
    { id: 'display', label: 'Display', icon: <Monitor className="w-3.5 h-3.5" /> },
    { id: 'audio', label: 'Sound', icon: <Volume2 className="w-3.5 h-3.5" /> },
    { id: 'network', label: 'Wi-Fi & Network', icon: <Wifi className="w-3.5 h-3.5" /> },
    { id: 'apps', label: 'Apps', icon: <ShoppingBag className="w-3.5 h-3.5" /> },
    { id: 'region', label: 'Region & Time', icon: <Globe className="w-3.5 h-3.5" /> },
    { id: 'about', label: 'About Goshawk', icon: <Info className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="flex-1 flex min-h-0 text-xs">
      <aside className={`w-44 border-r p-2 space-y-0.5 overflow-y-auto shrink-0 ${sidebarBg}`}>
        <div className="px-2 py-1.5 flex items-center justify-between">
          <span className={`text-[10px] font-semibold uppercase tracking-wider ${mutedText}`}>
            System Settings
          </span>
          {ccHistory.length > 0 && (
            <button
              type="button"
              onClick={onGoBack}
              className="p-1 rounded hover:bg-current/10 cursor-pointer"
              title="Back"
            >
              <ArrowLeft className="w-3 h-3" />
            </button>
          )}
        </div>
        {navItems.map((item) => {
          const active = ccPage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`w-full px-2.5 py-1.5 rounded-[7px] flex items-center gap-2 text-left font-medium transition-colors cursor-pointer ${
                active ? 'text-white' : 'hover:bg-current/[0.07]'
              }`}
              style={active ? { backgroundColor: accentBtnHex } : undefined}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </aside>

      <div className="flex-1 p-4 overflow-y-auto space-y-4">
        {ccPage === 'home' && (
          <>
            <div className={`rounded-[10px] border p-4 flex items-center justify-between gap-4 ${cardBg}`}>
              <div>
                <h3 className="text-sm font-bold">Goshawk OS 1.0 Desktop</h3>
                <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                  KDE Plasma 6 Wayland · CachyOS BORE + scx_lavd · One-click themes &amp; apps
                </p>
              </div>
              <button
                type="button"
                onClick={() => onFocusWin('condor')}
                className="px-3 py-1.5 rounded-[6px] text-white font-semibold cursor-pointer shrink-0"
                style={{ backgroundColor: accentBtnHex }}
              >
                Open Condor Store
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {[
                { page: 'themes' as CCPageId, title: 'Global Themes', sub: 'Dark, Light & Coast' },
                { page: 'wallpapers' as CCPageId, title: '4K Wallpapers', sub: activeWallpaperTitle },
                { page: 'display' as CCPageId, title: 'Display & VRR', sub: `${refreshRate} · VRR ${vrrEnabled ? 'On' : 'Off'}` },
                { page: 'audio' as CCPageId, title: 'PipeWire Audio', sub: muted ? 'Muted' : `${volume}% volume` },
                { page: 'network' as CCPageId, title: 'Wi-Fi 6E', sub: wifiConnected ? 'GoshawkNet-6E' : 'Disconnected' },
                { page: 'about' as CCPageId, title: 'About This PC', sub: 'RTX 4080 · 32 GB RAM' },
              ].map((tile) => (
                <button
                  key={tile.page}
                  type="button"
                  onClick={() => onNavigate(tile.page)}
                  className={`rounded-[9px] border p-3 text-left hover:border-[#38BDF8]/60 transition-colors cursor-pointer ${cardBg}`}
                >
                  <div className="font-semibold">{tile.title}</div>
                  <div className={`text-[11px] mt-0.5 truncate ${mutedText}`}>{tile.sub}</div>
                </button>
              ))}
            </div>
          </>
        )}

        {ccPage === 'themes' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-bold">Built-in Frosted Glass Themes</h3>
              <p className={`text-[11px] ${mutedText}`}>
                Switch instantly between centered taskbar and Coast floating dock layouts.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  ['dark', 'Goshawk Dark', 'Obsidian glass · bottom taskbar'],
                  ['light', 'Goshawk Light', 'Soft Dove glass · bottom taskbar'],
                  ['coast-dark', 'Goshawk Coast Dark', 'Top menu bar · magnifying dock'],
                  ['coast-light', 'Goshawk Coast Light', 'Sunlit glass · magnifying dock'],
                ] as Array<[SimTheme, string, string]>
              ).map(([id, title, sub]) => {
                const active = simTheme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onApplyTheme(id)}
                    className={`rounded-[9px] border p-3 text-left transition-all cursor-pointer ${cardBg}`}
                    style={active ? { borderColor: accentHex, boxShadow: `0 0 0 1px ${accentHex}` } : undefined}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{title}</span>
                      {active && <Check className="w-3.5 h-3.5" style={{ color: accentHex }} />}
                    </div>
                    <div className={`text-[11px] mt-0.5 ${mutedText}`}>{sub}</div>
                  </button>
                );
              })}
            </div>

            <div className={`rounded-[9px] border p-3 space-y-2 ${cardBg}`}>
              <div className="font-semibold">Accent Color</div>
              <div className="flex flex-wrap gap-2">
                {ACCENTS.map((a) => (
                  <button
                    key={a.hex}
                    type="button"
                    onClick={() => onSetAccent(a.hex, a.btn, a.label)}
                    className="px-2.5 py-1 rounded-full border border-current/15 flex items-center gap-1.5 text-[11px] cursor-pointer"
                  >
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: a.hex }} />
                    <span>{a.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className={`rounded-[9px] border p-3 space-y-2 ${cardBg}`}>
              <div className="font-semibold">Save Custom Theme Snapshot</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customThemeName}
                  onChange={(e) => setCustomThemeName(e.target.value)}
                  placeholder="My Setup Name..."
                  className="flex-1 px-2.5 py-1.5 rounded-[6px] border border-current/15 bg-transparent outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const name = customThemeName.trim() || `Custom ${savedThemes.length + 1}`;
                    onSaveCustomTheme({
                      id: `ct-${Date.now()}`,
                      name,
                      baseTheme: simTheme,
                      taskbarAlign,
                      accentHex,
                      wallpaperUrl: activeWallpaperUrl,
                      wallpaperTitle: activeWallpaperTitle,
                    });
                    setCustomThemeName('');
                  }}
                  className="px-3 py-1.5 rounded-[6px] text-white font-semibold cursor-pointer"
                  style={{ backgroundColor: accentBtnHex }}
                >
                  Save
                </button>
              </div>
              {savedThemes.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {savedThemes.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-[6px] bg-current/[0.05]"
                    >
                      <button
                        type="button"
                        onClick={() => onApplyCustomTheme(t)}
                        className="font-medium hover:underline cursor-pointer"
                      >
                        {t.name} ({t.baseTheme})
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCustomTheme(t.id)}
                        className="p-1 text-rose-400 hover:bg-rose-500/15 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {ccPage === 'wallpapers' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">Desktop Wallpapers</h3>
                <p className={`text-[11px] ${mutedText}`}>Active: {activeWallpaperTitle}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleAutoRotate}
                  className={`px-2.5 py-1 rounded-[6px] border cursor-pointer ${cardBg}`}
                >
                  Slideshow: {autoRotateOn ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={onRotateWallpaper}
                  className="px-2.5 py-1 rounded-[6px] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                  style={{ backgroundColor: accentBtnHex }}
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Next</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {wallpaperChoices.map((wp) => {
                const active = activeWallpaperUrl === wp.url;
                return (
                  <button
                    key={wp.url}
                    type="button"
                    onClick={() => onApplyWallpaper(wp.url, wp.title)}
                    className={`rounded-[9px] border overflow-hidden text-left cursor-pointer ${cardBg}`}
                    style={active ? { borderColor: accentHex, boxShadow: `0 0 0 1px ${accentHex}` } : undefined}
                  >
                    <img src={wp.url} alt={wp.title} className="w-full h-24 object-cover" />
                    <div className="px-2.5 py-1.5 text-[11px] font-medium truncate">{wp.title}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {ccPage === 'taskbar' && (
          <div className="space-y-3">
            <h3 className="text-sm font-bold">Taskbar &amp; App Launcher</h3>
            <div className={`rounded-[9px] border p-3 space-y-2 ${cardBg}`}>
              <div className="font-semibold">Taskbar Alignment</div>
              <div className="flex gap-2">
                {(['center', 'left'] as const).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => onSetTaskbarAlign(pos)}
                    className={`px-3 py-1.5 rounded-[6px] capitalize font-medium cursor-pointer ${
                      taskbarAlign === pos ? 'text-white' : 'bg-current/[0.06]'
                    }`}
                    style={taskbarAlign === pos ? { backgroundColor: accentBtnHex } : undefined}
                  >
                    {pos}
                  </button>
                ))}
              </div>
            </div>

            <div className={`rounded-[9px] border p-3 space-y-2 ${cardBg}`}>
              <div className="font-semibold">All Apps Layout</div>
              <div className="flex gap-2">
                {(
                  [
                    ['alphabetical', 'Alphabetical (A–Z)'],
                    ['categories', 'App Groups'],
                  ] as Array<[AllAppsMode, string]>
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onSetAllAppsMode(mode)}
                    className={`px-3 py-1.5 rounded-[6px] font-medium cursor-pointer ${
                      allAppsMode === mode ? 'text-white' : 'bg-current/[0.06]'
                    }`}
                    style={allAppsMode === mode ? { backgroundColor: accentBtnHex } : undefined}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className={`rounded-[9px] border p-3 space-y-2 ${cardBg}`}>
              <div className="font-semibold">Start Button Icon</div>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(START_ICON_MAP) as StartIconStyle[]).map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => onSetStartIconStyle(style)}
                    className={`px-2.5 py-2 rounded-[7px] border flex items-center gap-2 cursor-pointer ${cardBg}`}
                    style={startIconStyle === style ? { borderColor: accentHex } : undefined}
                  >
                    <img src={START_ICON_MAP[style].src} alt="" className="w-5 h-5 object-contain" />
                    <span className="font-medium">{START_ICON_MAP[style].label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {ccPage === 'display' && (
          <div className="space-y-3">
            <h3 className="text-sm font-bold">Display &amp; Adaptive Sync</h3>
            <div className={`rounded-[9px] border p-3 space-y-2 ${cardBg}`}>
              <div className="font-semibold">Refresh Rate</div>
              <div className="flex gap-2">
                {(['60Hz', '144Hz', '240Hz'] as const).map((hz) => (
                  <button
                    key={hz}
                    type="button"
                    onClick={() => onSetRefreshRate(hz)}
                    className={`px-3 py-1.5 rounded-[6px] font-medium cursor-pointer ${
                      refreshRate === hz ? 'text-white' : 'bg-current/[0.06]'
                    }`}
                    style={refreshRate === hz ? { backgroundColor: accentBtnHex } : undefined}
                  >
                    {hz}
                  </button>
                ))}
              </div>
            </div>

            <div className={`rounded-[9px] border p-3 flex items-center justify-between ${cardBg}`}>
              <div>
                <div className="font-semibold">Adaptive Sync / VRR</div>
                <div className={`text-[11px] ${mutedText}`}>Eliminate screen tearing in Wayland games</div>
              </div>
              <button
                type="button"
                onClick={() => onSetVrrEnabled(!vrrEnabled)}
                className="px-3 py-1.5 rounded-[6px] text-white font-semibold cursor-pointer"
                style={{ backgroundColor: vrrEnabled ? accentBtnHex : '#475569' }}
              >
                {vrrEnabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            <div className={`rounded-[9px] border p-3 space-y-2 ${cardBg}`}>
              <div className="flex justify-between font-semibold">
                <span>Night Light Warmth</span>
                <span>{nightLightPct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                value={nightLightPct}
                onChange={(e) => onSetNightLightPct(Number(e.target.value))}
                className="w-full"
              />
            </div>
          </div>
        )}

        {ccPage === 'audio' && (
          <div className="space-y-3">
            <h3 className="text-sm font-bold">PipeWire Sound</h3>
            <div className={`rounded-[9px] border p-3 space-y-3 ${cardBg}`}>
              <div className="flex items-center justify-between">
                <span className="font-semibold">Master Output Volume</span>
                <button
                  type="button"
                  onClick={onToggleMuted}
                  className="px-2.5 py-1 rounded-[6px] bg-current/[0.08] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{muted ? 'Unmute' : `${volume}%`}</span>
                </button>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={muted ? 0 : volume}
                onChange={(e) => onSetVolume(Number(e.target.value))}
                className="w-full"
              />
            </div>
          </div>
        )}

        {ccPage === 'network' && (
          <div className="space-y-3">
            <h3 className="text-sm font-bold">Wi-Fi &amp; Network</h3>
            <div className={`rounded-[9px] border p-3 flex items-center justify-between ${cardBg}`}>
              <div>
                <div className="font-semibold">GoshawkNet-6E (Wi-Fi 6E · BBR + CAKE)</div>
                <div className={`text-[11px] ${mutedText}`}>
                  {wifiConnected ? 'Connected · Low-latency gaming queue active' : 'Disconnected'}
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleWifi}
                className="px-3 py-1.5 rounded-[6px] text-white font-semibold cursor-pointer"
                style={{ backgroundColor: wifiConnected ? '#DC2626' : accentBtnHex }}
              >
                {wifiConnected ? 'Disconnect' : 'Connect'}
              </button>
            </div>
          </div>
        )}

        {ccPage === 'apps' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Quick App Manager</h3>
              <button
                type="button"
                onClick={() => onFocusWin('condor')}
                className="px-2.5 py-1 rounded-[6px] text-white font-semibold cursor-pointer"
                style={{ backgroundColor: accentBtnHex }}
              >
                Open Full Condor Store
              </button>
            </div>
            {APP_CATALOG.map((app) => {
              const isInst = installedAppIds.includes(app.id);
              const busy = busyAppId === app.id;
              return (
                <div
                  key={app.id}
                  className={`rounded-[8px] border px-3 py-2 flex items-center justify-between gap-2 ${cardBg}`}
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{app.name}</div>
                    <div className={`text-[11px] truncate ${mutedText}`}>{app.desc}</div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onInstallToggle(app)}
                    className="px-3 py-1 rounded-[5px] text-white font-semibold shrink-0 cursor-pointer"
                    style={{ backgroundColor: isInst ? '#991B1B' : accentBtnHex }}
                  >
                    {busy ? 'Working…' : isInst ? 'Remove' : 'Install'}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {ccPage === 'region' && (
          <div className="space-y-3">
            <h3 className="text-sm font-bold">Region, Language &amp; Time</h3>
            <div className={`rounded-[9px] border p-3 space-y-1.5 ${cardBg}`}>
              <div className="font-semibold">System Locale: English (United Kingdom · GB)</div>
              <div className={`text-[11px] ${mutedText}`}>
                Pre-configured automatically with NTP network time sync.
              </div>
            </div>
          </div>
        )}

        {ccPage === 'about' && (
          <div className="space-y-3">
            <div className={`rounded-[10px] border p-4 flex items-center justify-between gap-4 ${cardBg}`}>
              <div className="flex items-center gap-3">
                <HardDrive className="w-8 h-8" style={{ color: accentHex }} />
                <div>
                  <h3 className="text-sm font-bold">Goshawk OS 1.0</h3>
                  <div className={`text-[11px] ${mutedText}`}>
                    Arch Linux (x86-64-v3) · KDE Plasma 6 Wayland · BORE + scx_lavd
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onShowToast('Copied Goshawk OS system info to clipboard')
                }
                className="px-3 py-1.5 rounded-[6px] text-white font-semibold cursor-pointer"
                style={{ backgroundColor: accentBtnHex }}
              >
                Copy System Info
              </button>
            </div>
            <div className={`rounded-[9px] border p-3 space-y-1.5 ${cardBg}`}>
              <div><strong>Kernel:</strong> linux-cachyos BORE + sched_ext (scx_lavd)</div>
              <div><strong>Graphics:</strong> NVIDIA Open Kernel Modules + Vulkan + NTSync</div>
              <div><strong>Included Apps:</strong> Mockingbird VM Studio, Condor, Vulture, Merlin Assistant, Lyrebird, Kingfisher, Goshawk Office</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
