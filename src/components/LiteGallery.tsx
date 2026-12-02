import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { resolveWallpaperImageUrl } from '../utils/dbStorage';
import { Wallpaper } from '../types';
import { SearchAndFilterDropdown } from './SearchAndFilterDropdown';
import { isWallpaperAiCreated } from '../utils/aiDetection';
import { buildWallpaperAltText } from '../utils/socialShare';
import {
  Search,
  Download,
  Heart,
  Sun,
  Moon,
  Contrast,
  ArrowLeft,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ArrowUp,
  Infinity as InfinityIcon,
  Loader2,
  Sparkles,
  Copy,
  Check,
  User,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react';

interface LiteGalleryProps {
  onExit: () => void;
}

export const LiteGallery: React.FC<LiteGalleryProps> = ({ onExit }) => {
  const {
    wallpapers,
    theme,
    toggleTheme,
    downloadWallpaper,
    toggleFavorite,
    currentUser,
    showToast,
    setIsAuthModalOpen,
    setAuthModalTab,
    setIsProfileModalOpen,
    showNsfw,
    setShowNsfw,
    isAgeVerified,
    setIsAgeModalOpen,
    searchQuery,
    setSearchQuery,
    isSearchModalOpen,
    setIsSearchModalOpen,
    isAiOnlyMode,
    setIsAiOnlyMode,
  } = useApp();

  const [showOnlyFavs, setShowOnlyFavs] = useState(false);
  const [selectedItem, setSelectedItem] = useState<Wallpaper | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Initial visible count: strictly 16 thumbnails (matches classic homepage 4x4 grid)
  const BATCH_SIZE = 16;
  const [visibleCount, setVisibleCount] = useState<number>(BATCH_SIZE);
  const [isInfiniteScrollActive, setIsInfiniteScrollActive] = useState<boolean>(false);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Filter approved wallpapers respecting AI-Only vs Classic mode and NSFW safeguard
  const approvedWallpapers = useMemo(() => {
    return wallpapers.filter((w) => {
      const isApproved = w.status === 'Approved' || !w.status;
      if (!isApproved) return false;
      const isAi = isWallpaperAiCreated(w);
      if (isAiOnlyMode && !isAi) return false;
      if (!isAiOnlyMode && isAi) return false;
      // NSFW Safeguard: Hide NSFW (18+) wallpapers unless showNsfw is true!
      if (!showNsfw && w.is_nsfw) return false;
      return true;
    });
  }, [wallpapers, showNsfw, isAiOnlyMode]);

  // Dynamic filter application (clean search & favorites only, tags removed)
  const filteredWallpapers = useMemo(() => {
    let list = [...approvedWallpapers];

    if (showOnlyFavs && currentUser) {
      const favSet = new Set(currentUser.favorites || []);
      list = list.filter((w) => favSet.has(w.id));
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((w) => {
        const titleMatch = w.title?.toLowerCase().includes(q);
        const tagsMatch = Array.isArray(w.tags) && w.tags.some((t) => t.toLowerCase().includes(q));
        const catMatch = Array.isArray(w.category_path) && w.category_path.some((c) => c.toLowerCase().includes(q));
        return titleMatch || tagsMatch || catMatch;
      });
    }

    return list;
  }, [approvedWallpapers, showOnlyFavs, currentUser, searchQuery]);

  // Reset pagination to 16 and infinite scroll to false when search, favorites, or NSFW mode changes
  useEffect(() => {
    setVisibleCount(BATCH_SIZE);
    setIsInfiniteScrollActive(false);
  }, [searchQuery, showOnlyFavs, showNsfw]);

  // Stable refs for scroll and batching without stale closures
  const visibleCountRef = useRef(visibleCount);
  visibleCountRef.current = visibleCount;
  const totalCountRef = useRef(filteredWallpapers.length);
  totalCountRef.current = filteredWallpapers.length;
  const isLoadingMoreRef = useRef(false);

  // Sliced batch for rendering (starts at strictly 16, increments by +16)
  const displayedWallpapers = useMemo(() => {
    return filteredWallpapers.slice(0, visibleCount);
  }, [filteredWallpapers, visibleCount]);

  const hasMore = visibleCount < filteredWallpapers.length;

  // Load next batch (+16 items) and activate infinite scroll (matches classic homepage)
  const handleLoadMore = useCallback(() => {
    if (visibleCountRef.current >= totalCountRef.current || isLoadingMoreRef.current) return;
    isLoadingMoreRef.current = true;
    setIsLoadingMore(true);

    setVisibleCount((prev) => {
      const next = Math.min(prev + BATCH_SIZE, totalCountRef.current);
      visibleCountRef.current = next;
      return next;
    });

    setTimeout(() => {
      isLoadingMoreRef.current = false;
      setIsLoadingMore(false);
      setIsInfiniteScrollActive(true);
    }, 200);
  }, []);

  // Multi-layered infinite scroll listener: window + document scroll, wheel, touch, and fallback check
  // ONLY runs once isInfiniteScrollActive is enabled (after initial 16 limit is passed or toggled)
  useEffect(() => {
    if (!isInfiniteScrollActive || !hasMore) return;

    const checkScroll = () => {
      if (isLoadingMoreRef.current) return;
      if (visibleCountRef.current >= totalCountRef.current) return;

      const scrollTop =
        window.pageYOffset ||
        document.documentElement.scrollTop ||
        document.body.scrollTop ||
        0;

      if (scrollTop < 50) return;

      const viewportHeight =
        window.innerHeight ||
        document.documentElement.clientHeight ||
        document.body.clientHeight ||
        0;

      const scrollHeight = Math.max(
        document.documentElement.scrollHeight,
        document.body.scrollHeight,
        document.documentElement.offsetHeight,
        document.body.offsetHeight
      );

      const distanceToBottom = scrollHeight - (scrollTop + viewportHeight);

      let sentinelNear = false;
      if (sentinelRef.current) {
        const rect = sentinelRef.current.getBoundingClientRect();
        if (rect.top <= viewportHeight + 150) {
          sentinelNear = true;
        }
      }

      if (distanceToBottom <= 250 || sentinelNear) {
        handleLoadMore();
      }
    };

    window.addEventListener('scroll', checkScroll, { passive: true, capture: true });
    window.addEventListener('wheel', checkScroll, { passive: true });
    window.addEventListener('touchmove', checkScroll, { passive: true });
    window.addEventListener('resize', checkScroll, { passive: true });
    document.addEventListener('scroll', checkScroll, { passive: true, capture: true });

    const timer = setInterval(checkScroll, 350);

    return () => {
      window.removeEventListener('scroll', checkScroll, true);
      window.removeEventListener('wheel', checkScroll);
      window.removeEventListener('touchmove', checkScroll);
      window.removeEventListener('resize', checkScroll);
      document.removeEventListener('scroll', checkScroll, true);
      clearInterval(timer);
    };
  }, [isInfiniteScrollActive, hasMore, handleLoadMore]);

  // IntersectionObserver as secondary hardware-accelerated trigger (active only when isInfiniteScrollActive is true)
  useEffect(() => {
    if (!isInfiniteScrollActive || !hasMore) return;
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const target = entries[0];
        const scrollY =
          window.pageYOffset ||
          document.documentElement.scrollTop ||
          document.body.scrollTop ||
          0;
        if (target?.isIntersecting && scrollY > 50 && !isLoadingMoreRef.current) {
          handleLoadMore();
        }
      },
      {
        root: null,
        rootMargin: '100px',
        threshold: 0,
      }
    );

    observer.observe(sentinel);

    return () => {
      observer.disconnect();
    };
  }, [isInfiniteScrollActive, hasMore, handleLoadMore, displayedWallpapers.length]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Navigate lightbox with keyboard
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!selectedItem) return;
      if (e.key === 'Escape') {
        setSelectedItem(null);
      } else if (e.key === 'ArrowRight') {
        const idx = filteredWallpapers.findIndex((w) => w.id === selectedItem.id);
        if (idx >= 0 && idx < filteredWallpapers.length - 1) {
          setSelectedItem(filteredWallpapers[idx + 1]);
        }
      } else if (e.key === 'ArrowLeft') {
        const idx = filteredWallpapers.findIndex((w) => w.id === selectedItem.id);
        if (idx > 0) {
          setSelectedItem(filteredWallpapers[idx - 1]);
        }
      }
    },
    [selectedItem, filteredWallpapers]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const copyWallpaperLink = (wp: Wallpaper) => {
    const shareUrl = `https://mydesktop.club/wallpaper/${encodeURIComponent(wp.id)}`;
    navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    showToast({
      type: 'success',
      title: 'Share Link Copied',
      message: 'Wallpaper share link copied to clipboard.',
    });
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const isFav = (id: string) => {
    return currentUser?.favorites?.includes(id) ?? false;
  };

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors duration-200 ${
        theme === 'light'
          ? 'bg-[#FAFAFB] text-slate-900'
          : theme === 'passive'
          ? 'bg-gradient-to-br from-[#BACAE3] via-[#C6D1E8] to-[#B6CCE0] text-[#13203A]'
          : 'bg-[#0B0F19] text-[#F3F4F6]'
      }`}
    >
      {/* 1. Full-width Header with Search, User Button, Theme & Classic Switcher */}
      <header
        className={`sticky top-0 z-40 border-b backdrop-blur-md transition-colors w-full ${
          theme === 'light'
            ? 'bg-white/85 border-slate-200/80 shadow-xs'
            : theme === 'passive'
            ? 'bg-[#CBD8EE]/88 border-[#94ABD0] shadow-xs'
            : 'bg-[#0B0F19]/85 border-slate-800/80 shadow-xs'
        }`}
      >
        <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 h-16 flex items-center justify-between gap-4">
          {/* Logo & Mode */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 shrink-0 flex items-center justify-center">
              <img
                src="/mydesktop-logo.png?v=2"
                alt="mydesktop logo"
                className="w-full h-full object-contain drop-shadow-[0_2px_5px_rgba(0,0,0,0.3)]"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-base tracking-tight">mydesktop</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-blue-500/10 text-blue-500 dark:text-blue-400 border border-blue-500/20">
                Lite
              </span>
              <div className="inline-flex items-center p-0.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 ml-1">
                <button
                  type="button"
                  onClick={() => setIsAiOnlyMode(true)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition-all ${
                    isAiOnlyMode ? 'bg-purple-600 text-white' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  AI Only
                </button>
                <button
                  type="button"
                  onClick={() => setIsAiOnlyMode(false)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition-all ${
                    !isAiOnlyMode ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  Classic
                </button>
              </div>
            </div>
          </div>

          {/* Quick Search & Filters Bar Trigger (Option A) */}
          <div className="flex-1 max-w-lg hidden sm:block">
            <button
              type="button"
              onClick={() => setIsSearchModalOpen(true)}
              className={`w-full relative flex items-center justify-between rounded-full border px-3.5 py-1.5 transition-all text-xs cursor-pointer shadow-xs ${
                theme === 'light'
                  ? 'bg-slate-100 hover:bg-slate-200/80 border-slate-300 text-slate-700'
                  : theme === 'passive'
                  ? 'bg-[#DCE7F9]/90 hover:bg-[#E7F0FE] border-[#96B0D6] text-[#172C52]'
                  : 'bg-slate-900/80 hover:bg-slate-800 border-slate-800 text-slate-300'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Search className="w-3.5 h-3.5 text-[#0A84FF] shrink-0" />
                <span className="truncate">{searchQuery || 'Search 360+ wallpapers, tags, filters...'}</span>
              </div>
              {searchQuery && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      setSearchQuery('');
                    }}
                    className="p-0.5 rounded-full hover:bg-white/10"
                  >
                    <X className="w-3 h-3 text-slate-400" />
                  </span>
                </div>
              )}
            </button>
          </div>

          {/* Top-Right Header Actions */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* User Profile / Auth Button */}
            {currentUser ? (
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(true)}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-full border transition-all cursor-pointer ${
                  theme === 'light'
                    ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-800'
                    : theme === 'passive'
                    ? 'bg-[#DCE7F9]/90 hover:bg-[#E7F0FE] border-[#96B0D6] text-[#13203A]'
                    : 'bg-slate-850 hover:bg-slate-800 border-slate-700 text-white'
                }`}
                title={`Logged in as ${currentUser.name} (${currentUser.role}) - Click to view profile`}
              >
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  className="w-5 h-5 rounded-full object-cover shrink-0 border border-white/20"
                />
                <span className="text-xs font-semibold max-w-[85px] truncate hidden md:inline">
                  {currentUser.name}
                </span>
                <span className="hidden sm:inline-block px-1.5 py-0.2 rounded text-[9px] uppercase font-bold bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/30">
                  {currentUser.role}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthModalTab('login');
                  setIsAuthModalOpen(true);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-all cursor-pointer ${
                  theme === 'light'
                    ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                    : theme === 'passive'
                    ? 'bg-[#DCE7F9]/90 hover:bg-[#E7F0FE] border-[#96B0D6] text-[#13203A]'
                    : 'bg-slate-850 hover:bg-slate-800 border-slate-700 text-slate-200'
                }`}
                title="Log in or join the club"
              >
                <User className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Log in</span>
              </button>
            )}

            {/* SFW / NSFW Rating Safeguard Toggle */}
            <button
              type="button"
              onClick={() => {
                if (showNsfw) {
                  setShowNsfw(false);
                } else {
                  setShowNsfw(true);
                }
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-xs font-semibold transition-all cursor-pointer ${
                showNsfw
                  ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border-rose-500/40 shadow-xs'
                  : theme === 'light'
                  ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                  : theme === 'passive'
                  ? 'bg-[#D6EFE8]/90 hover:bg-[#E2F7F1] border-[#82C3B1] text-emerald-950'
                  : 'bg-slate-850 hover:bg-slate-800 border-slate-700 text-slate-300'
              }`}
              title={
                showNsfw
                  ? 'NSFW (18+) wallpapers visible - Click to switch to Safe (SFW) mode'
                  : 'SFW Safe mode active (18+ hidden) - Click to enable NSFW'
              }
            >
              {showNsfw ? (
                <>
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                  <span className="text-[11px] font-bold text-rose-400">18+ NSFW</span>
                </>
              ) : (
                <>
                  <ShieldCheck className={`w-3.5 h-3.5 ${theme === 'passive' ? 'text-emerald-700' : 'text-emerald-400'}`} />
                  <span className="text-[11px] font-medium">SFW Safe</span>
                </>
              )}
            </button>

            {/* Favourites Toggle (when logged in) */}
            {currentUser && (
              <button
                type="button"
                onClick={() => setShowOnlyFavs(!showOnlyFavs)}
                className={`p-2 rounded-full border transition-all cursor-pointer ${
                  showOnlyFavs
                    ? 'bg-rose-500 text-white border-rose-500 shadow-xs'
                    : theme === 'light'
                    ? 'bg-slate-100 border-slate-200 text-slate-600 hover:text-rose-500'
                    : theme === 'passive'
                    ? 'bg-[#DCE7F9]/90 border-[#96B0D6] text-[#28416A] hover:text-rose-600'
                    : 'bg-slate-850 border-slate-700 text-slate-300 hover:text-rose-400'
                }`}
                title={showOnlyFavs ? 'Show all wallpapers' : 'Show favourites'}
              >
                <Heart className={`w-4 h-4 ${showOnlyFavs ? 'fill-current' : ''}`} />
              </button>
            )}

            {/* Quick Search Button on Mobile */}
            <button
              type="button"
              onClick={() => setIsSearchModalOpen(true)}
              className={`p-2 rounded-full border transition-all cursor-pointer sm:hidden ${
                theme === 'light'
                  ? 'bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-900'
                  : theme === 'passive'
                  ? 'bg-[#DCE7F9]/90 border-[#96B0D6] text-[#28416A] hover:text-[#13203A]'
                  : 'bg-slate-850 border-slate-700 text-slate-300 hover:text-white'
              }`}
              title="Search wallpapers & filters"
            >
              <Search className="w-4 h-4 text-[#0A84FF]" />
            </button>

            {/* Dark / Passive / Light Mode Cycle Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className={`p-2 rounded-full border transition-all cursor-pointer ${
                theme === 'light'
                  ? 'bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-900'
                  : theme === 'passive'
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 border-indigo-400 text-white shadow-xs'
                  : 'bg-slate-850 border-slate-700 text-slate-300 hover:text-white'
              }`}
              title={
                theme === 'dark'
                  ? 'Theme: Dark (click for Passive Mode)'
                  : theme === 'passive'
                  ? 'Theme: Passive Mode (click for Light Mode)'
                  : 'Theme: Light (click for Dark Mode)'
              }
            >
              {theme === 'dark' ? (
                <Moon className="w-4 h-4 text-[#409CFF]" />
              ) : theme === 'passive' ? (
                <Contrast className="w-4 h-4 text-white" />
              ) : (
                <Sun className="w-4 h-4 text-amber-500" />
              )}
            </button>
          </div>
        </div>

        {/* Dropdown Container: same width as the header, in document flow */}
        {isSearchModalOpen && (
          <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 pb-3 pt-2">
            <SearchAndFilterDropdown onClose={() => setIsSearchModalOpen(false)} />
          </div>
        )}
      </header>

      {/* 2. Full-width Sub-Header / Counter Bar (Compact) */}
      <section className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-2 sm:py-2.5">
        <div className="flex items-center justify-between text-xs text-slate-400 border-b pb-2 border-slate-200/80 dark:border-slate-800/80">
          <span>
            Showing{' '}
            <strong className="text-slate-700 dark:text-slate-200 font-semibold">
              {Math.min(visibleCount, filteredWallpapers.length)}
            </strong>{' '}
            of{' '}
            <strong className="text-slate-700 dark:text-slate-200 font-semibold">
              {filteredWallpapers.length}
            </strong>{' '}
            wallpapers
            {showOnlyFavs && <span className="ml-1 text-rose-500 font-medium">· Favourites only</span>}
            {!showNsfw && <span className="ml-1 text-emerald-500 font-medium">· SFW Safe Mode</span>}
            {showNsfw && <span className="ml-1 text-rose-400 font-bold">· 18+ NSFW Active</span>}
          </span>
          <span className="text-[11px] hidden sm:inline">
            Scroll down to auto-load · Click any wallpaper to preview in high-res and download
          </span>
        </div>
      </section>

      {/* 3. Full-width Wallpaper Grid: Exactly 4 thumbnails across on desktop and wide screens */}
      <main className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-4 flex-1">
        {filteredWallpapers.length === 0 ? (
          <div className="py-24 text-center">
            <div className="w-14 h-14 mx-auto mb-3 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
              <Sparkles className="w-7 h-7" />
            </div>
            <h3 className="text-base font-semibold">No wallpapers found</h3>
            <p className="text-xs text-slate-400 mt-1">Try clearing your search query, favorite filter, or SFW filter.</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setShowOnlyFavs(false);
              }}
              className="mt-4 px-4 py-1.5 text-xs font-semibold rounded-full bg-blue-600 text-white cursor-pointer hover:bg-blue-700"
            >
              Reset Search
            </button>
          </div>
        ) : (
          <>
            {/* Strictly 4 columns on all desktop, laptop, and wide screens */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-4 gap-5 sm:gap-6 lg:gap-7">
              {displayedWallpapers.map((wallpaper) => {
                const imageSrc = resolveWallpaperImageUrl(wallpaper.thumbnail || wallpaper.url);
                const isWallpaperFav = isFav(wallpaper.id);

                return (
                  <div
                    key={wallpaper.id}
                    onClick={() => setSelectedItem(wallpaper)}
                    className={`group relative rounded-xl overflow-hidden cursor-pointer border transition-all duration-300 hover:shadow-xl hover:-translate-y-1 ${
                      theme === 'light'
                        ? 'bg-white border-slate-200/90 hover:border-blue-500 shadow-xs'
                        : theme === 'passive'
                        ? 'bg-[#DCE6F7] border-[#96B0D6] hover:border-indigo-500 shadow-sm'
                        : 'bg-[#111625] border-slate-800 hover:border-blue-500/60 shadow-md'
                    }`}
                  >
                    {/* Aspect Ratio Container */}
                    <div className="relative aspect-16/10 w-full overflow-hidden bg-slate-900">
                      <a
                        href={`/wallpaper/${encodeURIComponent(wallpaper.id)}`}
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                          e.preventDefault();
                          e.stopPropagation();
                          setSelectedItem(wallpaper);
                        }}
                        aria-label={`View ${wallpaper.title || 'Wallpaper'}`}
                        className="block w-full h-full"
                      >
                        <img
                          src={imageSrc}
                          alt={buildWallpaperAltText(wallpaper)}
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </a>

                      {/* Resolution Badge Top Left */}
                      <div
                        className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border transition-colors ${
                          theme === 'light' || theme === 'passive'
                            ? 'bg-white/95 text-[#13203A] border-[#9EB6DB] shadow-sm'
                            : 'bg-black/65 backdrop-blur-md text-white border-white/15 shadow-xs'
                        }`}
                      >
                        {wallpaper.resolution_tier || `${wallpaper.width}×${wallpaper.height}`}
                      </div>

                      {/* NSFW 18+ Warning Badge */}
                      {wallpaper.is_nsfw && (
                        <div className="absolute top-2.5 right-11 px-2 py-0.5 rounded-md bg-rose-600/95 backdrop-blur-md text-[10px] font-extrabold tracking-wide text-white border border-rose-400 shadow-md">
                          18+ NSFW
                        </div>
                      )}

                      {/* Favorite Button Top Right */}
                      {currentUser && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite(wallpaper.id);
                          }}
                          className={`absolute top-2.5 right-2.5 p-1.5 rounded-full backdrop-blur-md transition-all cursor-pointer ${
                            isWallpaperFav
                              ? 'bg-rose-500 text-white shadow-md'
                              : 'bg-black/50 text-white/80 hover:text-white hover:bg-black/75'
                          }`}
                          title={isWallpaperFav ? 'Remove from favourites' : 'Save to favourites'}
                        >
                          <Heart className={`w-3.5 h-3.5 ${isWallpaperFav ? 'fill-current' : ''}`} />
                        </button>
                      )}

                      {/* Hover Overlay with Quick Download */}
                      <div className="dark-immersion-scope absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col justify-end p-3.5">
                        <div className="flex items-center justify-between text-white">
                          <span className="text-xs font-semibold truncate pr-2">{wallpaper.title}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              downloadWallpaper(wallpaper);
                            }}
                            className="p-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors cursor-pointer shrink-0 shadow-md"
                            title={`Download (${wallpaper.file_size_formatted || `${wallpaper.file_size} MB`})`}
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="text-[10px] text-slate-300 font-mono mt-0.5">
                          {wallpaper.width} × {wallpaper.height} · {wallpaper.file_size_formatted || `${wallpaper.file_size} MB`}
                        </span>
                      </div>
                    </div>

                    {/* Card Bottom Meta */}
                    <div className="p-3 flex items-center justify-between text-xs">
                      <span className="font-semibold truncate pr-2 text-slate-800 dark:text-slate-100">
                        {wallpaper.title}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono shrink-0">
                        {wallpaper.width}×{wallpaper.height}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 4. Infinite Scroll Sentinel */}
            <div ref={sentinelRef} className="h-6 w-full pointer-events-none" />

            {/* 5. Show More & Infinite Scroll Controls Area (matching Classic Homepage) */}
            <div className="mt-8 mb-6 flex flex-col items-center justify-center gap-3">
              {hasMore ? (
                <div className="flex flex-col sm:flex-row items-center gap-3 w-full max-w-md justify-center">
                  {/* Primary Load More Button */}
                  <button
                    type="button"
                    onClick={handleLoadMore}
                    disabled={isLoadingMore}
                    className={`h-11 px-6 text-sm font-bold rounded-full border shadow-md cursor-pointer flex items-center justify-center gap-2.5 transition-all ${
                      theme === 'light'
                        ? 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600 shadow-blue-500/10'
                        : 'bg-blue-600 hover:bg-blue-500 text-white border-blue-500 shadow-blue-500/20'
                    }`}
                  >
                    {isLoadingMore ? (
                      <>
                        <Loader2 className="w-4 h-4 text-white animate-spin" />
                        <span>Loading more wallpapers...</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4 text-white" />
                        <span>Show More Wallpapers</span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-white/20 text-white">
                          {displayedWallpapers.length} of {filteredWallpapers.length}
                        </span>
                      </>
                    )}
                  </button>

                  {/* Infinite Scroll Toggle Button */}
                  <button
                    type="button"
                    onClick={() => setIsInfiniteScrollActive((prev) => !prev)}
                    className={`h-11 px-4 text-xs font-semibold rounded-full border flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      isInfiniteScrollActive
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-400 font-bold'
                        : theme === 'light' || theme === 'passive'
                        ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700 shadow-xs'
                        : 'bg-slate-800 hover:bg-slate-750 border-slate-700 text-slate-200'
                    }`}
                    title={
                      isInfiniteScrollActive
                        ? 'Infinite scroll is active (auto-loads as you scroll)'
                        : 'Click to enable auto-loading as you scroll'
                    }
                  >
                    <InfinityIcon
                      className={`w-4 h-4 ${
                        isInfiniteScrollActive ? 'text-emerald-500' : 'text-slate-400'
                      }`}
                    />
                    <span>
                      {isInfiniteScrollActive ? 'Infinite scroll on' : 'Infinite scroll'}
                    </span>
                    {isInfiniteScrollActive && <Check className="w-3.5 h-3.5 text-emerald-500" />}
                  </button>
                </div>
              ) : (
                <div
                  className={`p-4 w-full max-w-lg rounded-2xl border text-center flex items-center justify-between gap-4 ${
                    theme === 'light' || theme === 'passive'
                      ? 'bg-white border-slate-200 text-slate-800 shadow-xs'
                      : 'bg-slate-900 border-slate-800 text-slate-200'
                  }`}
                >
                  <div className="text-left">
                    <p className="text-xs font-semibold">
                      Showing all {filteredWallpapers.length} wallpapers
                    </p>
                    <p className="text-[11px] text-slate-400">
                      You've reached the end of this gallery view.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={scrollToTop}
                    className={`h-8 px-3 text-xs font-medium rounded-lg border flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                      theme === 'light' || theme === 'passive'
                        ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                        : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                    }`}
                  >
                    <ArrowUp className="w-3.5 h-3.5 text-blue-500" />
                    <span>Back to top</span>
                  </button>
                </div>
              )}

              {/* Pagination Progress Summary */}
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <span className="w-2 h-2 rounded-full bg-blue-500 inline-block" />
                <span>
                  Initial limit: 16 wallpapers (4 columns × 4 rows) · Click &ldquo;Show More&rdquo; or turn on Infinite Scroll to auto-load
                </span>
              </div>
            </div>
          </>
        )}
      </main>

      {/* 5. Streamlined Lightbox Modal */}
      {selectedItem && (
        <div
          className="dark-immersion-scope fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center animate-in fade-in duration-150 p-2 sm:p-4"
          onClick={() => setSelectedItem(null)}
        >
          {/* Top Control Bar */}
          <div
            className="w-full max-w-6xl flex items-center justify-between text-white pb-2 px-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 truncate pr-4">
              <h2 className="text-sm sm:text-base font-bold truncate text-white">{selectedItem.title}</h2>
              {selectedItem.is_nsfw && (
                <span className="px-2 py-0.5 rounded-md bg-rose-600/95 text-[10px] font-extrabold text-white border border-rose-400 shrink-0">
                  18+ NSFW
                </span>
              )}
              <span className="text-xs text-white font-mono hidden sm:inline">
                ({selectedItem.width} × {selectedItem.height} · {selectedItem.file_size_formatted || `${selectedItem.file_size} MB`})
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => copyWallpaperLink(selectedItem)}
                className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-xs text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Copy direct image link"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{copiedLink ? 'Copied' : 'Copy Link'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition-colors cursor-pointer"
                title="Close (Esc)"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Main Image View with Navigation Arrows */}
          <div
            className="relative flex-1 w-full max-w-6xl flex items-center justify-center overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Prev Arrow */}
            <button
              type="button"
              onClick={() => {
                const idx = filteredWallpapers.findIndex((w) => w.id === selectedItem.id);
                if (idx > 0) setSelectedItem(filteredWallpapers[idx - 1]);
              }}
              disabled={filteredWallpapers.findIndex((w) => w.id === selectedItem.id) <= 0}
              className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/60 hover:bg-black/90 text-white disabled:opacity-20 disabled:pointer-events-none transition-all cursor-pointer z-10 border border-white/10"
              title="Previous wallpaper (Left Arrow)"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>

            {/* Image display */}
            <img
              src={resolveWallpaperImageUrl(selectedItem.url)}
              alt={buildWallpaperAltText(selectedItem)}
              className="max-h-[75vh] max-w-full object-contain rounded-lg shadow-2xl select-none"
            />

            {/* Next Arrow */}
            <button
              type="button"
              onClick={() => {
                const idx = filteredWallpapers.findIndex((w) => w.id === selectedItem.id);
                if (idx < filteredWallpapers.length - 1) setSelectedItem(filteredWallpapers[idx + 1]);
              }}
              disabled={filteredWallpapers.findIndex((w) => w.id === selectedItem.id) >= filteredWallpapers.length - 1}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/60 hover:bg-black/90 text-white disabled:opacity-20 disabled:pointer-events-none transition-all cursor-pointer z-10 border border-white/10"
              title="Next wallpaper (Right Arrow)"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>

          {/* Bottom Dock Action Bar */}
          <div
            className="w-full max-w-md pt-3 px-2 flex items-center justify-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => downloadWallpaper(selectedItem)}
              className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-98 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Original ({selectedItem.file_size_formatted || `${selectedItem.file_size} MB`})</span>
            </button>

            {currentUser && (
              <button
                type="button"
                onClick={() => toggleFavorite(selectedItem.id)}
                className={`p-2.5 rounded-xl border transition-colors cursor-pointer ${
                  isFav(selectedItem.id)
                    ? 'bg-rose-500 text-white border-rose-500'
                    : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                }`}
                title="Favorite"
              >
                <Heart className={`w-5 h-5 ${isFav(selectedItem.id) ? 'fill-current' : ''}`} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* 6. Full-width Footer */}
      <footer
        className={`w-full pt-6 pb-[max(5.5rem,calc(env(safe-area-inset-bottom)+4.5rem))] md:py-6 mt-12 border-t text-xs transition-colors ${
          theme === 'light' || theme === 'passive' ? 'bg-white border-slate-200 text-slate-500' : 'bg-[#0B0F19] border-slate-800 text-slate-400'
        }`}
      >
        <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <div className="flex items-center gap-2">
            <span>© mydesktop lite · minimal trial view</span>
            <span>·</span>
            <span>Fast, clean &amp; lightweight wallpaper browsing</span>
          </div>

          <button
            type="button"
            onClick={onExit}
            className="text-blue-500 hover:underline font-semibold cursor-pointer py-1"
          >
            Return to Complete UI →
          </button>
        </div>
      </footer>

      {/* Floating Quick-Switch Pill: Return to Complete UI (Bottom Left) */}
      <div className="fixed bottom-[max(5rem,calc(env(safe-area-inset-bottom)+4.5rem))] md:bottom-4 left-4 z-40">
        <button
          type="button"
          onClick={onExit}
          className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-2xl border border-white/20 transition-all cursor-pointer hover:scale-105 active:scale-95"
          title="Return to the complete mydesktop.club feature suite"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Complete UI</span>
        </button>
      </div>
    </div>
  );
};

export default LiteGallery;
