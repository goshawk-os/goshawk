import React from 'react';
import { useApp } from '../context/AppContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  Monitor,
  Smartphone,
  Compass,
  Sliders,
  Download,
  User,
  LayoutGrid,
  ShieldCheck,
} from 'lucide-react';

interface MobileBottomNavProps {
  onOpenInstallModal?: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = () => {
  const {
    activeTab,
    setActiveTab,
    selectedOrientation,
    setSelectedOrientation,
    openPhotopeaStudio,
    currentUser,
    setIsAuthModalOpen,
    setIsProfileModalOpen,
    theme,
    isAdmin,
    pendingWallpapers,
    isAiOnlyMode,
  } = useApp();

  const { isInstalled, isInstallable, isIOS, install } = usePWAInstall();

  const isPortraitActive = selectedOrientation === 'Portrait';

  const togglePhoneWallpapers = () => {
    if (activeTab !== 'gallery') {
      setActiveTab('gallery');
    }
    if (isPortraitActive) {
      setSelectedOrientation('All');
    } else {
      setSelectedOrientation('Portrait');
    }
  };

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      // Trigger user profile or auth
      if (currentUser) {
        setIsProfileModalOpen(true);
      } else {
        setIsAuthModalOpen(true);
      }
    }
  };

  return (
    <aside
      aria-label="Mobile Navigation"
      className={`md:hidden fixed bottom-0 left-0 right-0 z-40 px-2 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t backdrop-blur-xl transition-colors duration-200 ${
        (theme === 'light' || theme === 'passive')
          ? 'bg-white/95 border-slate-200/90 text-slate-700 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]'
          : 'bg-[#070D1B]/95 border-white/10 text-slate-300 shadow-[0_-4px_25px_rgba(0,0,0,0.4)]'
      }`}
    >
      <div className={`grid ${isAdmin ? 'grid-cols-5' : 'grid-cols-4'} items-center justify-around gap-1 max-w-md mx-auto`}>
        {/* 1. Gallery / Home */}
        <button
          type="button"
          onClick={() => {
            setActiveTab('gallery');
            if (isPortraitActive) setSelectedOrientation('All');
          }}
          className={`flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all cursor-pointer ${
            activeTab === 'gallery' && !isPortraitActive
              ? 'text-[#0A84FF] font-bold scale-105'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <div className={`p-1.5 rounded-lg ${activeTab === 'gallery' && !isPortraitActive ? 'bg-[#0A84FF]/15' : ''}`}>
            <LayoutGrid className="w-4 h-4" />
          </div>
          <span className="text-[10px] tracking-tight mt-0.5">Explore</span>
        </button>

        {/* 2. Phone Wallpapers Toggle (Option 1: dedicated mobile portrait feed) */}
        <button
          type="button"
          onClick={togglePhoneWallpapers}
          className={`flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all cursor-pointer relative ${
            isPortraitActive && activeTab === 'gallery'
              ? 'text-cyan-400 font-bold scale-105'
              : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Filter specifically for vertical mobile phone wallpapers"
        >
          <div
            className={`p-1.5 rounded-lg relative ${
              isPortraitActive && activeTab === 'gallery'
                ? 'bg-cyan-500/25 border border-cyan-400/40 text-cyan-300 shadow-sm shadow-cyan-500/20'
                : 'bg-white/5'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            {isPortraitActive && activeTab === 'gallery' && (
              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
            )}
          </div>
          <span className="text-[10px] tracking-tight mt-0.5 whitespace-nowrap">
            {isPortraitActive && activeTab === 'gallery' ? 'Phone Mode' : 'Phone'}
          </span>
        </button>

        {/* 3. Classic Mode: WallScan | AI-Only Mode: DesktopShop */}
        {!isAiOnlyMode ? (
          <button
            type="button"
            onClick={() => setActiveTab('wallscan')}
            className={`flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all cursor-pointer ${
              activeTab === 'wallscan'
                ? 'text-[#0A84FF] font-bold scale-105'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="WallScan Wallpaper Aggregator"
          >
            <div className={`p-1.5 rounded-lg ${activeTab === 'wallscan' ? 'bg-[#0A84FF]/15' : ''}`}>
              <Compass className="w-4 h-4" />
            </div>
            <span className="text-[10px] tracking-tight mt-0.5">WallScan</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => openPhotopeaStudio()}
            className="flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all cursor-pointer text-cyan-400 hover:text-cyan-300"
            title="MyDesktop Studio (Editor, AI Studio, 4K Upscaler, Setup Sim & Multi-Screen)"
            aria-label="MyDesktop Studio"
          >
            <div className="p-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/30">
              <Sliders className="w-4 h-4 text-cyan-400" />
            </div>
            <span className="text-[10px] tracking-tight mt-0.5">Studio</span>
          </button>
        )}

        {/* 5. Admin Controls (only for Admin) */}
        {isAdmin && (
          <button
            type="button"
            onClick={() => setActiveTab('moderation')}
            className={`flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all cursor-pointer relative ${
              activeTab === 'moderation' || (activeTab as string) === 'admin'
                ? 'text-amber-400 font-bold scale-105'
                : 'text-amber-400/80 hover:text-amber-300'
            }`}
            title="Admin Management Console"
          >
            <div
              className={`p-1.5 rounded-lg relative ${
                activeTab === 'moderation' || (activeTab as string) === 'admin'
                  ? 'bg-amber-500/25 border border-amber-400/40 text-amber-300 shadow-sm shadow-amber-500/20'
                  : 'bg-amber-500/10 border border-amber-500/20'
              }`}
            >
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              {pendingWallpapers && pendingWallpapers.length > 0 && (
                <span className="absolute -top-1 -right-1.5 px-1 min-w-[14px] h-[14px] rounded-full bg-rose-500 text-white font-mono text-[9px] font-bold flex items-center justify-center">
                  {pendingWallpapers.length}
                </span>
              )}
            </div>
            <span className="text-[10px] tracking-tight mt-0.5">Admin</span>
          </button>
        )}

        {/* 5. Install App or Profile */}
        {!isInstalled && (isInstallable || isIOS) ? (
          <button
            type="button"
            onClick={handleInstallClick}
            className="flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all cursor-pointer text-emerald-400 hover:text-emerald-300"
            title="Install App on Home Screen"
          >
            <div className="p-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 animate-pulse">
              <Download className="w-4 h-4 text-emerald-400" />
            </div>
            <span className="text-[10px] font-semibold tracking-tight mt-0.5">Install</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (currentUser) {
                setIsProfileModalOpen(true);
              } else {
                setIsAuthModalOpen(true);
              }
            }}
            className="flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all cursor-pointer text-slate-400 hover:text-slate-200"
            title="Account & Collections"
          >
            <div className="p-1.5 rounded-lg bg-white/5">
              <User className="w-4 h-4" />
            </div>
            <span className="text-[10px] tracking-tight mt-0.5 truncate max-w-[50px]">
              {currentUser ? currentUser.username : 'Sign In'}
            </span>
          </button>
        )}
      </div>
    </aside>
  );
};
