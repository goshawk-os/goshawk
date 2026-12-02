import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { PWAInstallButton } from './PWAInstallButton';
import {
  Search,
  Download,
  Monitor,
  MessagesSquare,
  BookOpen,
  Upload,
  Heart,
  Bookmark,
  ShieldCheck,
  ShieldAlert,
  Check,
  User,
  LogOut,
  ChevronDown,
  ChevronUp,
  Menu,
  X,
  Sparkles,
  SlidersHorizontal,
  Compass,
  Sun,
  Moon,
  Contrast,
  Wrench,
  Camera,
  Crop,
  Layers,
  Palette,
  Zap,
  Sliders,
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    openFeatureSection,
    currentUser,
    isStaff,
    isAdmin,
    logout,
    setIsUploadModalOpen,
    isAiStudioOpen,
    setIsAiStudioOpen,
    isCreditModalOpen,
    setIsCreditModalOpen,
    setIsAuthModalOpen,
    setAuthModalTab,
    setIsRulesModalOpen,
    setIsProfileModalOpen,
    setIsDefaultFiltersModalOpen,
    pendingWallpapers,
    filterFavouritesOnly,
    setFilterFavouritesOnly,
    setAdminActiveTab,
    showNsfw,
    setShowNsfw,
    collections,
    setIsCollectionsModalOpen,
    setActiveRoomId,
    theme,
    setTheme,
    toggleTheme,
    maintenanceSettings,
    openPhotopeaStudio,
    closePhotopeaStudio,
    setCropperWallpaper,
    openUpscaler,
    openUserProfilePage,
    searchQuery,
    selectedCategoryId,
    selectedOrientation,
    selectedResolution,
    selectedColor,
    oledFilterMode,
    sortOption,
    isSearchModalOpen,
    setIsSearchModalOpen,
    isAiOnlyMode,
    setIsAiOnlyMode,
    toggleAiOnlyMode,
  } = useApp();

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (searchQuery.trim().length > 0) count++;
    if (selectedCategoryId !== 'all') count++;
    if (selectedOrientation !== 'All') count++;
    if (selectedResolution !== 'All') count++;
    if (selectedColor !== null) count++;
    if (oledFilterMode !== 'all') count++;
    if (sortOption !== 'Latest') count++;
    return count;
  }, [searchQuery, selectedCategoryId, selectedOrientation, selectedResolution, selectedColor, oledFilterMode, sortOption]);

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNavClick = (tab: 'gallery' | 'clubhouse' | 'moderation' | 'wallscan' | 'features' | 'goshawk') => {
    closePhotopeaStudio();
    setCropperWallpaper(null);
    setFilterFavouritesOnly(false);
    setActiveTab(tab);
    if (tab === 'clubhouse') {
      setActiveRoomId('lobby');
    }
    if (typeof window !== 'undefined') {
      if (tab === 'goshawk') {
        window.history.pushState(null, '', '/goshawk');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (tab === 'gallery') {
        window.history.pushState(null, '', '/');
      } else if (tab === 'clubhouse') {
        window.history.pushState(null, '', '/clubhouse');
      }
    }
    setIsMobileMenuOpen(false);
  };

  const handleAdminClick = (subTab?: 'moderation' | 'categories' | 'wallpapers' | 'form_settings') => {
    closePhotopeaStudio();
    setCropperWallpaper(null);
    setFilterFavouritesOnly(false);
    setActiveTab('moderation');
    if (subTab) {
      setAdminActiveTab(subTab);
    }
    setIsMobileMenuOpen(false);
  };

  return (
    <header className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 pt-3 sm:pt-4 z-40">
      <div className="w-full vault-floating-glass rounded-[10px] flex flex-col relative">
        {/* Main Bar from mydesktop.club */}
        <div className="w-full px-2.5 sm:px-5 min-h-[52px] flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Brand Lockup & Desktop Nav Buttons */}
        <div className="flex items-center gap-2 sm:gap-4 lg:gap-6 min-w-0">
          <button
            onClick={() => handleNavClick('gallery')}
            className="flex items-center gap-2 sm:gap-3 text-left cursor-pointer group min-w-0 shrink"
          >
            {/* Glass Squircle brand logo */}
            <div className="w-9 h-9 sm:w-11 sm:h-11 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-[1.04]">
              <img
                src="/mydesktop-logo.png?v=2"
                alt="mydesktop.club"
                width={44}
                height={44}
                className="w-full h-full object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.35)]"
              />
            </div>

            {/* Exact Wordmark: mydesktop.club */}
            <div className="flex items-baseline min-w-0">
              <span className={`text-[17px] sm:text-[22px] font-extrabold tracking-tight transition-colors truncate ${
                theme === 'light' || theme === 'passive' ? 'text-slate-900 group-hover:text-[#0066CC]' : 'text-[#F5F5F7] group-hover:text-white'
              }`}>
                mydesktop
              </span>
              <span className={`text-[17px] sm:text-[22px] font-extrabold tracking-tight shrink-0 ${
                theme === 'light' ? 'text-[#0066CC]' : theme === 'passive' ? 'text-[#4338CA]' : 'text-[#409CFF]'
              }`}>
                .club
              </span>
            </div>
          </button>

          {/* Side-by-Side Mode Switcher: AI-Only vs Classic */}
          <div
            className={`inline-flex items-center p-0.5 rounded-full border shrink-0 ${
              theme === 'light'
                ? 'bg-slate-100 border-slate-300'
                : theme === 'passive'
                ? 'bg-[#C4D3EA] border-[#93A9CE]'
                : 'bg-[#070B14]/90 border-white/15'
            }`}
            title="Switch between AI-Only Gallery and Classic Gallery"
          >
            <button
              type="button"
              onClick={() => setIsAiOnlyMode(true)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                isAiOnlyMode
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-sm shadow-purple-900/40'
                  : theme === 'light' || theme === 'passive'
                  ? 'text-slate-700 hover:text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sparkles className={`w-3 h-3 ${isAiOnlyMode ? 'text-purple-200 animate-pulse' : 'text-purple-500'}`} />
              <span>AI Only</span>
            </button>
            <button
              type="button"
              onClick={() => setIsAiOnlyMode(false)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                !isAiOnlyMode
                  ? 'bg-[#005CC5] text-white shadow-sm shadow-blue-900/40'
                  : theme === 'light' || theme === 'passive'
                  ? 'text-slate-700 hover:text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Monitor className="w-3 h-3" />
              <span>Classic</span>
            </button>
          </div>

          {/* Global Search & Filters Command Bar Trigger (Option A) */}
          <button
            type="button"
            onClick={() => setIsSearchModalOpen(!isSearchModalOpen)}
            className={`hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer group shadow-xs ${
              isSearchModalOpen
                ? 'bg-[#005CC5] text-white border border-[#005CC5] shadow-md shadow-blue-500/30'
                : activeFilterCount > 0
                ? theme === 'light' || theme === 'passive'
                  ? 'bg-[#005CC5] border border-[#005CC5] text-white shadow-sm'
                  : 'bg-[#0A84FF]/20 border border-[#0A84FF] text-white shadow-blue-500/20'
                : theme === 'light'
                ? 'bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 hover:text-slate-900'
                : theme === 'passive'
                ? 'bg-[#CEDBF0] hover:bg-[#DCE7F8] border border-[#93A9CE] text-slate-800 hover:text-slate-950'
                : 'bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 text-slate-300 hover:text-white'
            }`}
            title="Search wallpapers, tags & filters"
          >
            <Search className={`w-3.5 h-3.5 transition-transform shrink-0 ${isSearchModalOpen || (activeFilterCount > 0 && (theme === 'light' || theme === 'passive')) ? 'text-white' : 'text-[#2563EB] group-hover:scale-110'}`} />
            <span className="hidden xl:inline">{isSearchModalOpen ? 'Close Filters' : 'Search & Filters...'}</span>
            <span className="xl:hidden">{isSearchModalOpen ? 'Close' : 'Search'}</span>

            {activeFilterCount > 0 && !isSearchModalOpen && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-[#005CC5] text-white">
                {activeFilterCount}
              </span>
            )}

            {isSearchModalOpen && (
              <ChevronUp className="w-3.5 h-3.5 text-white shrink-0 ml-0.5" />
            )}
          </button>

          {/* Clean contextual navigation when outside the main Gallery view (avoids duplicating hero toolkit buttons) */}
          {activeTab !== 'gallery' && (
            <nav className="hidden lg:flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleNavClick('gallery')}
                className="vault-btn flex items-center gap-1.5 cursor-pointer"
              >
                <Monitor className="w-3.5 h-3.5 text-[#409CFF]" />
                <span>Back to Gallery</span>
              </button>
            </nav>
          )}
        </div>

        {/* Right: Auth & Profile Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Quick Search Button on Mobile & Tablet */}
          <button
            type="button"
            onClick={() => setIsSearchModalOpen(!isSearchModalOpen)}
            className={`md:hidden vault-btn !w-8 sm:!w-9 !h-8 sm:!h-9 !p-0 relative shrink-0 ${
              isSearchModalOpen ? 'vault-btn-active !border-[#0A84FF] !bg-[#0A84FF]/20' : ''
            }`}
            title="Search & Filters"
          >
            <Search className="w-3.5 sm:w-4 h-3.5 sm:h-4 text-[#0A84FF]" />
            {activeFilterCount > 0 && !isSearchModalOpen && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#0A84FF] border border-[#070D1B]" />
            )}
          </button>

          {currentUser ? (
            <div className="relative shrink-0" ref={userMenuRef}>
              <button
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                className={`vault-btn !h-8 sm:!h-9 !px-1.5 sm:!px-2.5 flex items-center gap-1.5 sm:gap-2 shrink-0 ${
                  isUserMenuOpen ? 'vault-btn-active !border-[#64ACFF]' : ''
                }`}
                aria-expanded={isUserMenuOpen}
                aria-haspopup="true"
                title="User profile and menu"
              >
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  className="w-5 h-5 rounded-full object-cover border border-[#3A3A3C] shrink-0"
                />
                <span className="text-xs font-semibold max-w-[85px] truncate hidden md:inline">
                  {currentUser.name}
                </span>
                <span className="hidden sm:inline-block px-1.5 py-0.5 rounded text-[10px] uppercase font-bold bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30 shrink-0">
                  {currentUser.role}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 hidden sm:inline-block ${isUserMenuOpen ? 'rotate-180 text-white' : ''}`} />
              </button>

              {/* User Menu Dropdown */}
              {isUserMenuOpen && (
                <div className="vault-dropdown absolute right-0 top-full mt-2 w-64 max-w-[calc(100vw-24px)] py-1.5 z-50 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
                  {/* User Profile header leading directly to Member Profile Page */}
                  <div
                    onClick={() => {
                      openUserProfilePage(currentUser.id);
                      setIsUserMenuOpen(false);
                    }}
                    className="px-3.5 py-2.5 border-b border-white/10 flex items-center gap-2.5 hover:bg-white/5 cursor-pointer transition-colors group"
                  >
                    <img
                      src={currentUser.avatar}
                      alt={currentUser.name}
                      className="w-9 h-9 rounded-full object-cover border border-[#3A3A3C] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-white group-hover:text-cyan-300 truncate">{currentUser.name}</p>
                      <p className="text-[11px] text-slate-400 truncate">@{String(currentUser.username || '').replace(/^@+/, '')}</p>
                    </div>
                    <span className="text-[10px] text-cyan-400 font-bold group-hover:underline">Profile &rarr;</span>
                  </div>

                  {/* Quick Action Navigation items moved from header */}
                  <div className="py-1 border-b border-white/10">
                    {/* Upload Wallpaper */}
                    <button
                      onClick={() => {
                        setIsUploadModalOpen(true);
                        setIsUserMenuOpen(false);
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs text-white hover:bg-white/10 flex items-center justify-between cursor-pointer transition-colors group"
                      title={maintenanceSettings.uploads?.enabled ? 'Uploads are currently paused for maintenance' : 'Upload Wallpaper to the vault'}
                    >
                      <span className="flex items-center gap-2.5">
                        <Upload className="w-4 h-4 text-[#409CFF] group-hover:scale-110 transition-transform" />
                        <span className="font-semibold text-white group-hover:text-cyan-300">Upload Wallpaper</span>
                      </span>
                      {maintenanceSettings.uploads?.enabled ? (
                        <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                          Maintenance
                        </span>
                      ) : (
                        <span className="text-[10px] text-cyan-400 font-bold group-hover:underline">Upload &rarr;</span>
                      )}
                    </button>

                    {/* Site Features & Guides */}
                    <button
                      onClick={() => {
                        handleNavClick('features');
                        setIsUserMenuOpen(false);
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs text-white hover:bg-white/10 flex items-center justify-between cursor-pointer transition-colors group"
                      title="Site Features Directory & Section User Guides"
                    >
                      <span className="flex items-center gap-2.5">
                        <Sparkles className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition-transform" />
                        <span className="font-semibold text-white group-hover:text-cyan-300">Site Features &amp; Guides</span>
                      </span>
                      <span className="text-[10px] font-mono text-cyan-400 bg-cyan-500/10 border border-cyan-500/30 px-1.5 py-0.5 rounded">
                        Explore
                      </span>
                    </button>

                    {/* Install App (PWA) */}
                    <div className="px-3.5 py-1.5 flex items-center justify-between hover:bg-white/5 transition-colors">
                      <div className="flex items-center gap-2.5">
                        <Download className="w-4 h-4 text-emerald-400" />
                        <span className="text-xs font-semibold text-white">Install App</span>
                      </div>
                      <PWAInstallButton variant="compact" />
                    </div>
                  </div>

                  {/* AI Credits Balance & Quick Purchase (AI-Only Mode) */}
                  {isAiOnlyMode && (
                    <div className="py-2.5 px-3.5 border-b border-white/10 bg-gradient-to-r from-purple-500/10 to-blue-500/10 flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs text-purple-200">
                        <Zap className="w-3.5 h-3.5 text-purple-400 fill-purple-400" />
                        <span className="font-bold">{currentUser.ai_credits ?? 0}</span>
                        <span className="text-purple-300/70 text-[11px]">AI Credits</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setIsCreditModalOpen(true);
                          setIsUserMenuOpen(false);
                        }}
                        className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#005CC5] hover:bg-[#004BA3] text-white flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <span>+ Buy Credits</span>
                      </button>
                    </div>
                  )}

                  {/* Theme Switcher Toggle inside User Drop-Down */}
                  <div className="py-2.5 px-3.5 border-b border-white/10 bg-white/[0.02]">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                        {theme === 'dark' ? (
                          <Moon className="w-3.5 h-3.5 text-[#409CFF]" />
                        ) : theme === 'passive' ? (
                          <Contrast className="w-3.5 h-3.5 text-sky-300" />
                        ) : (
                          <Sun className="w-3.5 h-3.5 text-amber-500" />
                        )}
                        Interface Theme
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          maintenanceSettings.disableLightMode && theme === 'light'
                            ? 'bg-amber-500/20 text-amber-500 border border-amber-500/30'
                            : theme === 'light'
                            ? 'bg-amber-500/20 text-amber-600 border border-amber-500/30'
                            : theme === 'passive'
                            ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white border border-indigo-400/50'
                            : 'bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30'
                        }`}
                      >
                        {theme === 'light'
                          ? 'Light'
                          : theme === 'passive'
                          ? 'Passive'
                          : 'Dark'}
                      </span>
                    </div>

                    {/* 3-Way Interactive Segmented Switch */}
                    <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-[8px] bg-[#070D1B]/90 border border-white/15">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setTheme('dark');
                        }}
                        className={`py-1.5 px-1.5 rounded-[6px] text-[11px] font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                          theme === 'dark'
                            ? 'bg-[#0A84FF]/30 text-white border border-[#0A84FF]/50 shadow-sm font-bold'
                            : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                        }`}
                        title="Switch to Dark Theme (Deep obsidian & cobalt)"
                      >
                        <Moon className="w-3 h-3 text-[#409CFF] shrink-0" />
                        <span>Dark</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setTheme('passive');
                        }}
                        className={`py-1.5 px-1.5 rounded-[6px] text-[11px] font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                          theme === 'passive'
                            ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white border border-indigo-400/70 shadow-sm font-bold'
                            : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                        }`}
                        title="Switch to Passive Mode (Soft colourful horizon mist)"
                      >
                        <Contrast className={`w-3 h-3 shrink-0 ${theme === 'passive' ? 'text-white' : 'text-indigo-400'}`} />
                        <span>Passive</span>
                      </button>

                      <button
                        type="button"
                        disabled={maintenanceSettings.disableLightMode}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (maintenanceSettings.disableLightMode) return;
                          setTheme('light');
                        }}
                        className={`py-1.5 px-1.5 rounded-[6px] text-[11px] font-semibold flex items-center justify-center gap-1 transition-all ${
                          maintenanceSettings.disableLightMode
                            ? 'opacity-40 cursor-not-allowed text-slate-500 border border-dashed border-amber-500/40'
                            : theme === 'light'
                            ? 'bg-white text-slate-900 border border-slate-300 shadow-sm font-bold cursor-pointer'
                            : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent cursor-pointer'
                        }`}
                        title={
                          maintenanceSettings.disableLightMode
                            ? 'Light mode is temporarily disabled while under maintenance'
                            : 'Switch to Light Theme (Crisp porcelain & cobalt glass)'
                        }
                      >
                        <Sun className="w-3 h-3 text-amber-500 shrink-0" />
                        <span>Light</span>
                        {maintenanceSettings.disableLightMode && <Wrench className="w-2.5 h-2.5 text-amber-500" />}
                      </button>
                    </div>

                    <p className="text-[10px] text-slate-400 mt-1.5 leading-snug">
                      {theme === 'light'
                        ? 'Crisp porcelain canvas with light cobalt glass.'
                        : theme === 'passive'
                        ? 'Soft colourful horizon mist — airy periwinkle, lavender & teal glow.'
                        : 'Deep obsidian canvas with neon cobalt glow.'}
                    </p>
                  </div>

                  {/* SFW / NSFW Content Filter Toggle */}
                  <div className="py-2.5 px-3.5 border-b border-white/10 bg-white/[0.02]">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                        {showNsfw ? (
                          <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                        )}
                        Content Rating
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          showNsfw
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                            : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        }`}
                      >
                        {showNsfw ? 'NSFW (18+)' : 'SFW (Safe)'}
                      </span>
                    </div>

                    {/* Interactive Segmented Switch */}
                    <div className="grid grid-cols-2 p-0.5 rounded-[8px] bg-[#070D1B]/90 border border-white/15">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowNsfw(false);
                        }}
                        className={`py-1.5 px-2 rounded-[6px] text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          !showNsfw
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm font-bold'
                            : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                        }`}
                        title="Switch to SFW Mode (Family friendly, 18+ content hidden)"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                        <span>SFW</span>
                        {!showNsfw && <Check className="w-3 h-3 text-emerald-400 ml-0.5" />}
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowNsfw(true);
                        }}
                        className={`py-1.5 px-2 rounded-[6px] text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          showNsfw
                            ? 'bg-rose-500/25 text-rose-200 border border-rose-500/45 shadow-sm font-bold'
                            : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                        }`}
                        title="Switch to NSFW Mode (18+ mature content visible)"
                      >
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                        <span>NSFW 18+</span>
                        {showNsfw && <Check className="w-3 h-3 text-rose-400 ml-0.5" />}
                      </button>
                    </div>

                    <p className="text-[10px] text-slate-400 mt-1.5 leading-snug">
                      {showNsfw
                        ? '18+ adult & mature wallpapers are shown in the gallery.'
                        : 'Safe mode active: 18+ adult wallpapers are hidden.'}
                    </p>
                  </div>

                  {/* Streamlined Profile Link */}
                  <div className="py-1 border-b border-white/10">
                    <button
                      onClick={() => {
                        openUserProfilePage(currentUser.id);
                        setIsUserMenuOpen(false);
                      }}
                      className="w-full text-left px-3.5 py-2.5 text-xs text-white hover:bg-white/10 flex items-center justify-between cursor-pointer transition-colors group"
                    >
                      <span className="flex items-center gap-2.5">
                        <User className="w-4 h-4 text-cyan-400" />
                        <span className="font-bold text-white group-hover:text-cyan-300">My Member Profile Page</span>
                      </span>
                      <span className="text-[10px] font-mono text-cyan-400 bg-cyan-500/10 border border-cyan-500/30 px-1.5 py-0.5 rounded">
                        View
                      </span>
                    </button>
                  </div>

                  {/* Site Admin Button (For Administrators) */}
                  {isAdmin && (
                    <div className="py-1.5 px-2 border-b border-white/10 bg-[#0A84FF]/10 mx-1.5 my-1 rounded-[8px]">
                      <button
                        onClick={() => {
                          handleNavClick('moderation');
                          setIsUserMenuOpen(false);
                        }}
                        className={`w-full text-left px-2.5 py-2 rounded-[6px] text-xs font-bold flex items-center justify-between cursor-pointer transition-all ${
                          activeTab === 'moderation' || (activeTab as string) === 'admin'
                            ? 'bg-[#0A84FF] text-white shadow-md'
                            : 'text-[#409CFF] hover:bg-white/10 hover:text-white'
                        }`}
                        title="Open Site Administrator Dashboard & Moderation Queue"
                      >
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-[#409CFF]" />
                          <span>Site Admin Panel</span>
                        </div>
                        {pendingWallpapers.length > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#007AFF] text-white text-[10px] font-bold shrink-0">
                            {pendingWallpapers.length} pending
                          </span>
                        )}
                      </button>
                    </div>
                  )}

                  {/* Logout */}
                  <div className="py-1">
                    <button
                      onClick={() => {
                        logout();
                        setIsUserMenuOpen(false);
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs text-rose-400 hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Log out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                onClick={() => {
                  setAuthModalTab('login');
                  setIsAuthModalOpen(true);
                }}
                className="vault-btn !h-8 sm:!h-9 !px-2.5 text-xs cursor-pointer"
              >
                Log in
              </button>

              <button
                onClick={() => {
                  setAuthModalTab('signup');
                  setIsAuthModalOpen(true);
                }}
                className="vault-btn-primary !h-8 sm:!h-9 !px-2.5 text-xs hidden sm:flex cursor-pointer"
              >
                Join the club
              </button>

              {/* Guest Menu Dropdown: houses Upload, Site features, Install app, and Theme */}
              <div className="relative shrink-0" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className={`vault-btn !h-8 sm:!h-9 !px-2 flex items-center gap-1 shrink-0 cursor-pointer ${
                    isUserMenuOpen ? 'vault-btn-active !border-[#64ACFF]' : ''
                  }`}
                  aria-expanded={isUserMenuOpen}
                  aria-haspopup="true"
                  title="Menu: Upload, Site Features, Install App, Theme"
                >
                  <User className="w-3.5 h-3.5 text-slate-300" />
                  <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform duration-200 ${isUserMenuOpen ? 'rotate-180 text-white' : ''}`} />
                </button>

                {isUserMenuOpen && (
                  <div className="vault-dropdown absolute right-0 top-full mt-2 w-64 max-w-[calc(100vw-24px)] py-1.5 z-50 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
                    {/* Upload Wallpaper */}
                    <button
                      onClick={() => {
                        setIsUploadModalOpen(true);
                        setIsUserMenuOpen(false);
                      }}
                      className="w-full text-left px-3.5 py-2.5 text-xs text-white hover:bg-white/10 flex items-center justify-between cursor-pointer transition-colors group"
                    >
                      <span className="flex items-center gap-2.5">
                        <Upload className="w-4 h-4 text-[#409CFF] group-hover:scale-110 transition-transform" />
                        <span className="font-semibold text-white group-hover:text-cyan-300">Upload Wallpaper</span>
                      </span>
                      <span className="text-[10px] text-cyan-400 font-bold group-hover:underline">Upload &rarr;</span>
                    </button>

                    {/* Site Features & Guides */}
                    <button
                      onClick={() => {
                        handleNavClick('features');
                        setIsUserMenuOpen(false);
                      }}
                      className="w-full text-left px-3.5 py-2.5 text-xs text-white hover:bg-white/10 flex items-center justify-between cursor-pointer transition-colors group"
                    >
                      <span className="flex items-center gap-2.5">
                        <Sparkles className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition-transform" />
                        <span className="font-semibold text-white group-hover:text-cyan-300">Site Features &amp; Guides</span>
                      </span>
                      <span className="text-[10px] font-mono text-cyan-400 bg-cyan-500/10 border border-cyan-500/30 px-1.5 py-0.5 rounded">
                        Explore
                      </span>
                    </button>

                    {/* Install App (PWA) */}
                    <div className="px-3.5 py-2 border-b border-white/10 hover:bg-white/5 transition-colors flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <Download className="w-4 h-4 text-emerald-400" />
                        <span className="text-xs font-semibold text-white">Install App</span>
                      </div>
                      <PWAInstallButton variant="compact" />
                    </div>

                    {/* Interface Theme Switcher */}
                    <div className="py-2.5 px-3.5 border-b border-white/10 bg-white/[0.02]">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                          {theme === 'dark' ? (
                            <Moon className="w-3.5 h-3.5 text-[#409CFF]" />
                          ) : theme === 'passive' ? (
                            <Contrast className="w-3.5 h-3.5 text-sky-300" />
                          ) : (
                            <Sun className="w-3.5 h-3.5 text-amber-500" />
                          )}
                          Interface Theme
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {theme === 'light' ? 'Light' : theme === 'passive' ? 'Passive' : 'Dark'}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-[8px] bg-[#070D1B]/90 border border-white/15">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setTheme('dark');
                          }}
                          className={`py-1.5 px-1.5 rounded-[6px] text-[11px] font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                            theme === 'dark' ? 'bg-[#0A84FF]/30 text-white border border-[#0A84FF]/50 shadow-sm font-bold' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <Moon className="w-3 h-3 text-[#409CFF] shrink-0" />
                          <span>Dark</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setTheme('passive');
                          }}
                          className={`py-1.5 px-1.5 rounded-[6px] text-[11px] font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                            theme === 'passive' ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white border border-indigo-400/70 shadow-sm font-bold' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <Contrast className={`w-3 h-3 shrink-0 ${theme === 'passive' ? 'text-white' : 'text-indigo-400'}`} />
                          <span>Passive</span>
                        </button>
                        <button
                          type="button"
                          disabled={maintenanceSettings.disableLightMode}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (maintenanceSettings.disableLightMode) return;
                            setTheme('light');
                          }}
                          className={`py-1.5 px-1.5 rounded-[6px] text-[11px] font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                            maintenanceSettings.disableLightMode
                              ? 'opacity-40 cursor-not-allowed text-slate-500'
                              : theme === 'light'
                              ? 'bg-white text-slate-900 border border-slate-300 shadow-sm font-bold'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <Sun className="w-3 h-3 text-amber-500 shrink-0" />
                          <span>Light</span>
                        </button>
                      </div>
                    </div>

                    {/* SFW / NSFW filter */}
                    <div className="py-2.5 px-3.5 border-b border-white/10 bg-white/[0.02]">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                          {showNsfw ? <ShieldAlert className="w-3.5 h-3.5 text-rose-400" /> : <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />}
                          Content Rating
                        </span>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${showNsfw ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                          {showNsfw ? 'NSFW 18+' : 'SFW'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 p-0.5 rounded-[8px] bg-[#070D1B]/90 border border-white/15">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowNsfw(false);
                          }}
                          className={`py-1.5 px-2 rounded-[6px] text-xs font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                            !showNsfw ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                          <span>SFW</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowNsfw(true);
                          }}
                          className={`py-1.5 px-2 rounded-[6px] text-xs font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                            showNsfw ? 'bg-rose-500/25 text-rose-200 border border-rose-500/45 font-bold' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                          <span>NSFW</span>
                        </button>
                      </div>
                    </div>

                    <div className="py-1">
                      <button
                        onClick={() => {
                          setAuthModalTab('login');
                          setIsAuthModalOpen(true);
                          setIsUserMenuOpen(false);
                        }}
                        className="w-full text-left px-3.5 py-2 text-xs text-white hover:bg-white/10 flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <User className="w-3.5 h-3.5 text-[#409CFF]" />
                        <span>Log in or create account</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Mobile Menu Hamburger */}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="lg:hidden vault-btn !w-9 !h-9 !p-0"
            aria-label="Open menu"
          >
            {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {isMobileMenuOpen && (
        <div className={`lg:hidden border-t p-4 flex flex-col gap-2 rounded-b-[10px] ${
          theme === 'light'
            ? 'border-slate-200 bg-white/95 backdrop-blur-2xl text-slate-900 shadow-xl'
            : theme === 'passive'
            ? 'border-[#93A9CE] bg-[#D5E1F3]/95 backdrop-blur-2xl text-slate-900 shadow-xl'
            : 'border-white/10 bg-[#070D1B]/95 backdrop-blur-2xl text-white'
        }`}>
          {currentUser && (
            <div className={`p-3 mb-1 rounded-[8px] border flex flex-col gap-2.5 ${
              theme === 'light'
                ? 'bg-slate-50 border-slate-200'
                : theme === 'passive'
                ? 'bg-[#CBD8EC] border-[#93A9CE]'
                : 'bg-white/5 border-white/10'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <img
                    src={currentUser.avatar}
                    alt={currentUser.name}
                    className="w-8 h-8 rounded-full object-cover border border-[#3A3A3C]"
                  />
                  <div>
                    <p className={`text-xs font-bold ${theme === 'light' || theme === 'passive' ? 'text-slate-900' : 'text-white'}`}>{currentUser.name}</p>
                    <p className={`text-[10px] ${theme === 'light' || theme === 'passive' ? 'text-slate-600' : 'text-slate-400'}`}>@{currentUser.username}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => {
                      setIsProfileModalOpen(true);
                      setIsMobileMenuOpen(false);
                    }}
                    className="vault-btn !h-7 !px-2 text-xs text-[#409CFF] flex items-center gap-1 cursor-pointer"
                    title="Change Profile Avatar"
                  >
                    <Camera className="w-3 h-3" />
                    <span>Avatar</span>
                  </button>
                  <button
                    onClick={() => {
                      setIsProfileModalOpen(true);
                      setIsMobileMenuOpen(false);
                    }}
                    className="vault-btn !h-7 !px-2 text-xs text-slate-300 cursor-pointer"
                  >
                    Settings
                  </button>
                </div>
              </div>

              {/* Mobile AI Credits Strip */}
              <div className="flex items-center justify-between p-2 rounded-[6px] bg-purple-500/10 border border-purple-500/20 text-xs">
                <span className="flex items-center gap-1.5 text-purple-300 font-semibold">
                  <Zap className="w-3.5 h-3.5 fill-purple-400 text-purple-400" />
                  <span>{currentUser.ai_credits ?? 0} AI Credits</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsCreditModalOpen(true);
                    setIsMobileMenuOpen(false);
                  }}
                  className="px-2 py-0.5 rounded text-[11px] font-bold bg-[#0A84FF] text-white hover:bg-[#0077ED] transition-colors"
                >
                  + Buy Credits
                </button>
              </div>

              {/* Mobile SFW / NSFW Toggle */}
              <div className={`pt-2 border-t flex items-center justify-between gap-2 ${theme === 'light' || theme === 'passive' ? 'border-slate-300' : 'border-white/10'}`}>
                <span className={`text-[11px] font-medium flex items-center gap-1.5 ${theme === 'light' || theme === 'passive' ? 'text-slate-800' : 'text-slate-300'}`}>
                  {showNsfw ? (
                    <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
                  ) : (
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                  )}
                  Gallery Rating:
                </span>
                <div className={`flex items-center gap-1 p-0.5 rounded-[6px] border ${
                  theme === 'light' ? 'bg-slate-100 border-slate-300' : theme === 'passive' ? 'bg-[#C2D2EA] border-[#93A9CE]' : 'bg-[#070D1B] border-white/10'
                }`}>
                  <button
                    onClick={() => setShowNsfw(false)}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
                      !showNsfw
                        ? theme === 'light' || theme === 'passive'
                          ? 'bg-emerald-600 text-white font-bold'
                          : 'bg-emerald-500/25 text-emerald-300 font-bold border border-emerald-500/40'
                        : theme === 'light' || theme === 'passive' ? 'text-slate-700 hover:text-slate-950' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    SFW
                  </button>
                  <button
                    onClick={() => setShowNsfw(true)}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
                      showNsfw
                        ? theme === 'light' || theme === 'passive'
                          ? 'bg-rose-600 text-white font-bold'
                          : 'bg-rose-500/25 text-rose-300 font-bold border border-rose-500/40'
                        : theme === 'light' || theme === 'passive' ? 'text-slate-700 hover:text-slate-950' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    NSFW 18+
                  </button>
                </div>
              </div>

              {/* Mobile Theme Toggle */}
              <div className={`pt-2 border-t flex items-center justify-between gap-2 ${theme === 'light' || theme === 'passive' ? 'border-slate-300' : 'border-white/10'}`}>
                <span className={`text-[11px] font-medium flex items-center gap-1.5 ${theme === 'light' || theme === 'passive' ? 'text-slate-800' : 'text-slate-300'}`}>
                  {theme === 'dark' ? (
                    <Moon className="w-3.5 h-3.5 text-[#409CFF]" />
                  ) : theme === 'passive' ? (
                    <Contrast className="w-3.5 h-3.5 text-indigo-600" />
                  ) : (
                    <Sun className="w-3.5 h-3.5 text-amber-500" />
                  )}
                  Theme:
                </span>
                <div className={`flex items-center gap-0.5 p-0.5 rounded-[6px] border ${
                  theme === 'light' ? 'bg-slate-100 border-slate-300' : theme === 'passive' ? 'bg-[#C2D2EA] border-[#93A9CE]' : 'bg-[#070D1B] border-white/10'
                }`}>
                  <button
                    onClick={() => setTheme('dark')}
                    className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors flex items-center gap-1 ${
                      theme === 'dark'
                        ? 'bg-[#0A84FF]/25 text-white font-bold border border-[#0A84FF]/40'
                        : theme === 'light' || theme === 'passive' ? 'text-slate-700 hover:text-slate-950' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Moon className="w-3 h-3" />
                    <span>Dark</span>
                  </button>
                  <button
                    onClick={() => setTheme('passive')}
                    className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors flex items-center gap-1 ${
                      theme === 'passive'
                        ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold border border-indigo-400/70'
                        : theme === 'light' ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Contrast className={`w-3 h-3 ${theme === 'passive' ? 'text-white' : 'text-indigo-400'}`} />
                    <span>Passive</span>
                  </button>
                  <button
                    onClick={() => {
                      if (maintenanceSettings.disableLightMode) return;
                      setTheme('light');
                    }}
                    disabled={maintenanceSettings.disableLightMode}
                    className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors flex items-center gap-1 ${
                      maintenanceSettings.disableLightMode
                        ? 'opacity-40 cursor-not-allowed text-slate-500'
                        : theme === 'light'
                        ? 'bg-white text-slate-900 font-bold border border-slate-300 shadow-sm'
                        : theme === 'passive' ? 'text-slate-700 hover:text-slate-950' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Sun className="w-3 h-3 text-amber-500" />
                    <span>Light</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {!currentUser && (
            <div className={`p-3 mb-1 rounded-[8px] border flex items-center justify-between gap-2 ${
              theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-800' : theme === 'passive' ? 'bg-[#CEDBF0] border-[#93A9CE] text-slate-900' : 'bg-white/5 border-white/10 text-slate-300'
            }`}>
              <span className={`text-xs font-semibold flex items-center gap-1.5 ${theme === 'light' || theme === 'passive' ? 'text-slate-800' : 'text-slate-300'}`}>
                {theme === 'dark' ? (
                  <Moon className="w-4 h-4 text-[#409CFF]" />
                ) : theme === 'passive' ? (
                  <Contrast className="w-4 h-4 text-indigo-600" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-500" />
                )}
                Theme
              </span>
              <div className={`flex items-center gap-0.5 p-0.5 rounded-[6px] border ${
                theme === 'light' ? 'bg-slate-100 border-slate-300' : theme === 'passive' ? 'bg-[#C2D2EA] border-[#93A9CE]' : 'bg-[#070D1B] border-white/10'
              }`}>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                    theme === 'dark'
                      ? 'bg-[#0A84FF]/30 text-white font-bold border border-[#0A84FF]/50'
                      : theme === 'light' || theme === 'passive' ? 'text-slate-700' : 'text-slate-400'
                  }`}
                >
                  Dark
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('passive')}
                  className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                    theme === 'passive'
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold border border-indigo-400/70'
                      : theme === 'light' ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  Passive
                </button>
                <button
                  type="button"
                  disabled={maintenanceSettings.disableLightMode}
                  onClick={() => {
                    if (maintenanceSettings.disableLightMode) return;
                    setTheme('light');
                  }}
                  className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                    maintenanceSettings.disableLightMode
                      ? 'opacity-40 cursor-not-allowed text-slate-500'
                      : theme === 'light'
                      ? 'bg-white text-slate-900 font-bold border border-slate-300 shadow-sm'
                      : theme === 'passive' ? 'text-slate-700' : 'text-slate-400'
                  }`}
                >
                  Light
                </button>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setIsSearchModalOpen(true);
              setIsMobileMenuOpen(false);
            }}
            className="vault-btn w-full justify-start !border-[#0A84FF]/60 !text-white !bg-[#0A84FF]/20"
          >
            <Search className="w-4 h-4 text-[#409CFF]" />
            <span className="font-bold">Search &amp; Filters Console</span>
            {activeFilterCount > 0 && (
              <span className="ml-auto px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-[#0A84FF] text-white">
                {activeFilterCount}
              </span>
            )}
          </button>

          <button
            onClick={() => handleNavClick('gallery')}
            className={`vault-btn w-full justify-start ${activeTab === 'gallery' && !filterFavouritesOnly ? 'vault-btn-active' : ''}`}
          >
            <Monitor className="w-4 h-4 text-[#409CFF]" />
            <span>Wallpapers Gallery</span>
          </button>

          {!isAiOnlyMode && (
            <button
              onClick={() => handleNavClick('wallscan')}
              className={`vault-btn w-full justify-start font-bold !border-cyan-500/40 text-cyan-300 ${activeTab === 'wallscan' ? 'vault-btn-active !bg-cyan-500/20' : ''}`}
            >
              <Compass className="w-4 h-4 text-cyan-400" />
              <span>WallScan (Mass Downloader)</span>
            </button>
          )}

          <button
            onClick={() => handleNavClick('clubhouse')}
            className={`vault-btn w-full justify-start ${activeTab === 'clubhouse' ? 'vault-btn-active' : ''}`}
          >
            <MessagesSquare className="w-4 h-4 text-[#409CFF]" />
            <span>Clubhouse</span>
          </button>

          <button
            onClick={() => {
              setIsRulesModalOpen(true);
              setIsMobileMenuOpen(false);
            }}
            className="vault-btn w-full justify-start"
          >
            <BookOpen className="w-4 h-4 text-amber-400" />
            <span>Rules</span>
          </button>

          <div className="w-full">
            <PWAInstallButton className="w-full justify-start" />
          </div>

          <button
            onClick={() => {
              openPhotopeaStudio();
              setIsMobileMenuOpen(false);
            }}
            className="vault-btn w-full justify-start !border-cyan-500/40 text-cyan-300 bg-cyan-950/20 font-bold"
            title="MyDesktop Studio Creative Suite: Layer Editor, AI Studio, 4K/8K Upscaler, Setup Simulator & Multi-Screen Splitter"
          >
            <Sliders className="w-4 h-4 text-cyan-400" />
            <span>MyDesktop Studio</span>
            <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-cyan-400/20 text-cyan-300 border border-cyan-400/30 ml-auto">
              5-in-1 Suite
            </span>
          </button>

          {currentUser && (
            <button
              onClick={() => {
                openUserProfilePage(currentUser.id);
                setIsMobileMenuOpen(false);
              }}
              className="vault-btn w-full justify-start !border-cyan-500/40 text-cyan-300 bg-cyan-950/20 font-bold"
            >
              <User className="w-4 h-4 text-cyan-400" />
              <span>My Member Profile</span>
            </button>
          )}

          <button
            onClick={() => {
              setIsUploadModalOpen(true);
              setIsMobileMenuOpen(false);
            }}
            className="vault-btn w-full justify-start"
          >
            <Upload className="w-4 h-4 text-[#409CFF]" />
            <span>Upload</span>
          </button>

          <button
            onClick={() => {
              setFilterFavouritesOnly(true);
              setActiveTab('gallery');
              setIsMobileMenuOpen(false);
            }}
            className={`vault-btn w-full justify-start ${filterFavouritesOnly ? 'vault-btn-active' : ''}`}
          >
            <Heart className="w-4 h-4 text-rose-400" />
            <span>Favourites</span>
          </button>

          <button
            onClick={() => {
              setIsCollectionsModalOpen(true);
              setIsMobileMenuOpen(false);
            }}
            className="vault-btn w-full justify-start"
          >
            <Bookmark className="w-4 h-4 text-indigo-400" />
            <span>Collections ({collections.length})</span>
          </button>

          <button
            onClick={() => {
              setIsDefaultFiltersModalOpen(true);
              setIsMobileMenuOpen(false);
            }}
            className="vault-btn w-full justify-start"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#409CFF]" />
            <span>Default Filters</span>
          </button>

          <button
            onClick={() => {
              openFeatureSection('gallery');
              setIsMobileMenuOpen(false);
            }}
            className={`vault-btn w-full justify-start font-bold !border-cyan-500/40 text-cyan-300 ${activeTab === 'features' ? 'vault-btn-active !bg-cyan-500/20' : ''}`}
          >
            <Sparkles className="w-4 h-4 text-cyan-400" />
            <span>Site Features &amp; User Guides</span>
          </button>

          {/* Admin link in Mobile Menu - only viewable to users with admin privileges */}
          {isAdmin && (
            <button
              onClick={() => handleNavClick('moderation')}
              className={`vault-btn w-full justify-start font-bold !border-[#0A84FF] !text-white ${
                activeTab === 'moderation' ? 'vault-btn-active' : ''
              }`}
            >
              <ShieldCheck className="w-4 h-4 text-[#0A84FF]" />
              <span>Admin</span>
              {pendingWallpapers.length > 0 && (
                <span className="ml-auto px-2 py-0.5 rounded-full bg-[#007AFF] text-white text-xs font-bold">
                  {pendingWallpapers.length}
                </span>
              )}
            </button>
          )}
        </div>
      )}
      </div>
    </header>
  );
};
