import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Smartphone, Monitor, Download, Check, X } from 'lucide-react';

export const MobileQuickBanner: React.FC = () => {
  const {
    selectedOrientation,
    setSelectedOrientation,
    theme,
  } = useApp();

  const [isDismissed, setIsDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('mywp_mobile_quick_banner_dismissed') === 'true';
  });

  const { isInstalled, isInstallable, isIOS, install } = usePWAInstall();

  const isPortrait = selectedOrientation === 'Portrait';

  if (isDismissed) return null;

  return (
    <div className="md:hidden w-full mb-3 animate-in fade-in duration-200">
      <div
        className={`p-2 rounded-xl border backdrop-blur-md flex items-center justify-between gap-2 shadow-xs ${
          (theme === 'light' || theme === 'passive')
            ? 'bg-gradient-to-r from-blue-50/90 to-cyan-50/90 border-blue-200 text-slate-800'
            : 'bg-gradient-to-r from-[#0C1A30]/90 to-[#0A2540]/90 border-cyan-500/30 text-white'
        }`}
      >
        {/* Toggle Pills: All vs Phone */}
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-black/20 border border-white/10 shrink-0">
          <button
            type="button"
            onClick={() => setSelectedOrientation('All')}
            className={`px-2 py-0.5 rounded text-[11px] font-semibold flex items-center gap-1 transition-all cursor-pointer ${
              !isPortrait
                ? 'bg-[#005CC5] text-white shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Monitor className="w-3 h-3" />
            <span>All</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedOrientation('Portrait')}
            className={`px-2 py-0.5 rounded text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
              isPortrait
                ? 'bg-gradient-to-r from-cyan-700 to-blue-700 text-white shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Smartphone className="w-3 h-3 text-cyan-200" />
            <span>Phone</span>
            {isPortrait && <Check className="w-3 h-3 ml-0.5" />}
          </button>
        </div>

        {/* Center / Right Description or Quick Install Pill */}
        <div className="flex items-center gap-1.5 min-w-0">
          {isPortrait ? (
            <span className="text-[10px] text-cyan-400 font-medium truncate flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse shrink-0" />
              Vertical Lockscreens
            </span>
          ) : !isInstalled && (isInstallable || isIOS) ? (
            <button
              type="button"
              onClick={install}
              className="px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-[10px] text-cyan-300 font-bold flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Download className="w-3 h-3" />
              <span>Install PWA</span>
            </button>
          ) : (
            <span className="text-[10px] text-slate-400 truncate">
              Desktop & Mobile
            </span>
          )}

          {/* Dismiss button */}
          <button
            type="button"
            onClick={() => {
              setIsDismissed(true);
              try {
                localStorage.setItem('mywp_mobile_quick_banner_dismissed', 'true');
              } catch {}
            }}
            className="p-1 rounded text-slate-400 hover:text-white shrink-0 cursor-pointer ml-1"
            title="Dismiss banner"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
