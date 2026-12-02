import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { MobileQuickBanner } from './MobileQuickBanner';
import { WallpaperCard } from './WallpaperCard';
import { getColorDistance } from '../utils/colorEngine';
import { getCachedWallpaperColorAnalysis } from '../hooks/useWallpaperColorAnalysis';
import { isWallpaperAiCreated, getEffectiveAiCategoryId } from '../utils/aiDetection';
import { resolveWallpaperImageUrl } from '../utils/dbStorage';
import {
  HARDWARE_HUB_SEO,
  AESTHETIC_CLUSTER_SEO,
  AESTHETIC_PACK_SEO,
  EDITORIAL_GUIDE_SEO,
  CURRENT_TREND_RADAR_SLUG,
  formatTrendMonthLabel,
  computeTrendRadarData,
  buildCreatorUrlPath,
} from '../../shared/seoMetadata';
import {
  Upload,
  Sparkles,
  ChevronDown,
  ArrowUp,
  Infinity as InfinityIcon,
  Loader2,
  Check,
  X,
  Moon,
  Monitor,
  Smartphone,
  Compass,
  MessagesSquare,
  Sliders,
  Layers,
  LayoutGrid,
  Search,
  SlidersHorizontal,
  Grid3X3,
  Maximize2,
  Shuffle,
  UserPlus,
  ArrowRight,
  Star,
  Download,
  Package,
  BookOpen,
  TrendingUp,
} from 'lucide-react';

export const WallpaperGallery: React.FC = () => {
  const {
    wallpapers,
    isAiOnlyMode,
    setIsAiOnlyMode,
    selectedCategoryId,
    selectedOrientation,
    selectedResolution,
    searchQuery,
    selectedColor,
    colorTolerance,
    oledFilterMode,
    sortOption,
    setSortOption,
    showNsfw,
    randomSeed,
    filterFavouritesOnly,
    currentUser,
    setIsUploadModalOpen,
    categoriesTree,
    formSettings,
    theme,
    setActiveTab,
    setIsAiStudioOpen,
    openPhotopeaStudio,
    openUpscaler,
    openMultiDisplaySplitter,
    setMockupWallpaper,
    setSelectedCategoryId,
    setSearchQuery,
    setSelectedResolution,
    setSelectedOrientation,
    setSelectedColor,
    setOledFilterMode,
    resetFilters,
    setIsSearchModalOpen,
    setIsAuthModalOpen,
    setAuthModalTab,
    forumThreads,
    showToast,
    activeHubSlug,
    navigateToHardwareHub,
    activeAestheticSlug,
    navigateToAestheticCluster,
    activePackSlug,
    navigateToAestheticPack,
    activeGuideSlug,
    navigateToGuide,
    activeTrendSlug,
    navigateToTrendRadar,
    openUserProfilePage,
  } = useApp();

  const activeHub = activeHubSlug ? HARDWARE_HUB_SEO[activeHubSlug] : null;
  const activeAesthetic = activeAestheticSlug ? AESTHETIC_CLUSTER_SEO[activeAestheticSlug] : null;
  const activePack = activePackSlug ? AESTHETIC_PACK_SEO[activePackSlug] : null;
  const activeGuide = activeGuideSlug ? EDITORIAL_GUIDE_SEO[activeGuideSlug] : null;
  const activeTrendMonthLabel = activeTrendSlug ? formatTrendMonthLabel(activeTrendSlug).monthLabel : null;
  const [isDownloadingPack, setIsDownloadingPack] = useState(false);

  const hasActiveFilters =
    selectedCategoryId !== 'all' ||
    selectedOrientation !== 'All' ||
    selectedResolution !== 'All' ||
    selectedColor !== null ||
    oledFilterMode !== 'all' ||
    searchQuery.trim().length > 0 ||
    sortOption !== 'Latest' ||
    activeGuideSlug !== null ||
    activeTrendSlug !== null;

  const currentCategoryName = useMemo(() => {
    if (!selectedCategoryId || selectedCategoryId === 'all') return null;
    const cat = categoriesTree.find((c) => c.id === selectedCategoryId) ||
                categoriesTree.flatMap((c) => c.children || []).find((c) => c.id === selectedCategoryId);
    return cat ? cat.name : selectedCategoryId.replace(/[-_]/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
  }, [selectedCategoryId, categoriesTree]);

  const seoHeading = useMemo(() => {
    if (activeGuide) {
      return activeGuide.heading;
    }
    if (activeTrendMonthLabel) {
      return `Trending Desktop Aesthetics – ${activeTrendMonthLabel}`;
    }
    if (activeHub) {
      return activeHub.heading;
    }
    if (activeAesthetic) {
      return activeAesthetic.heading;
    }
    if (activePack) {
      return activePack.heading;
    }
    if (currentCategoryName) {
      return `${currentCategoryName} AI Wallpapers – Free 4K & 8K Ultra HD`;
    }
    if (searchQuery.trim()) {
      return `AI Wallpapers matching "${searchQuery.trim()}" – Free 4K & 8K Downloads`;
    }
    return isAiOnlyMode
      ? 'Free 4K & 8K AI Wallpapers – Exclusive Generative Art Desktop Vault'
      : 'Free 4K & 8K Wallpapers – Curated Community Desktop Vault';
  }, [activeGuide, activeTrendMonthLabel, activeHub, activeAesthetic, activePack, currentCategoryName, searchQuery, isAiOnlyMode]);

  const seoDescription = useMemo(() => {
    if (activeGuide) {
      return activeGuide.summary;
    }
    if (activeTrendMonthLabel) {
      return `Programmatic ${activeTrendMonthLabel} trend radar indexing fast-rising prompt entities, OLED palettes, and top-velocity 4K & 8K setups across mydesktop.club.`;
    }
    if (activeHub) {
      return activeHub.summary;
    }
    if (activeAesthetic) {
      return activeAesthetic.summary;
    }
    if (activePack) {
      return activePack.summary;
    }
    if (currentCategoryName) {
      return `Browse and download ultra-high resolution ${currentCategoryName} AI created desktop wallpapers calibrated in 4K, 5K, and 8K with zero compression degradation on mydesktop.club.`;
    }
    return isAiOnlyMode
      ? 'Exclusively curated 4K, 5K, 8K, and Ultrawide AI-created wallpapers. Free full-resolution downloads synthesized via generative art.'
      : 'Curated 4K, 5K, 8K, and Ultrawide desktop and mobile wallpapers submitted by creators worldwide. Free full-resolution downloads with zero compression.';
  }, [activeGuide, activeTrendMonthLabel, activeHub, activeAesthetic, activePack, currentCategoryName, isAiOnlyMode]);

  const [isAnnouncementDismissed, setIsAnnouncementDismissed] = useState(false);
  const [gridDensity, setGridDensity] = useState<'showcase' | 'standard' | 'compact'>('standard');

  // Estimate initial batch size from screen width (zero forced layout reflow on mount)
  const getScreenEstimatedBatchSize = () => {
    if (typeof window === 'undefined') return 16;
    const w = window.screen?.width || 1280;
    if (w >= 1024) return 16; // 4 columns * 4 rows = 16 thumbnails
    if (w >= 768) return 12;  // md: 3 columns * 4 rows = 12
    if (w >= 640) return 8;   // sm: 2 columns * 4 rows = 8
    return 4;                 // mobile: 1 column * 4 rows = 4
  };

  // Exact items per batch (strictly 16 thumbnails on desktop - 4 columns * 4 rows)
  const getBatchSize = useCallback(() => {
    if (typeof window === 'undefined') return 16;
    const w = window.innerWidth;
    if (w >= 1024) return 16;
    if (w >= 768) return 12;
    if (w >= 640) return 8;
    return 4;
  }, []);

  const [batchSize, setBatchSize] = useState<number>(() => getScreenEstimatedBatchSize());
  const [visibleCount, setVisibleCount] = useState<number>(() => getScreenEstimatedBatchSize());
  const [isInfiniteScrollActive, setIsInfiniteScrollActive] = useState<boolean>(false);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);

  const sentinelRef = useRef<HTMLDivElement>(null);

  // Responsive grid layout classes strictly capped at 4 columns across on desktop and wide screens
  const gridClasses = useMemo(() => {
    if (theme === 'light' || theme === 'passive') {
      if (gridDensity === 'showcase') {
        return 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6';
      }
      if (gridDensity === 'compact') {
        return 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-4 gap-3';
      }
      return 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-4 gap-4';
    }
    return 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-4 gap-3.5 sm:gap-4.5';
  }, [gridDensity, theme]);

  // Sync exact viewport batch size after paint and on resize via rAF (prevents synchronous forced reflow)
  useEffect(() => {
    let rafId = 0;
    const handleResize = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const newBatch = getBatchSize();
        setBatchSize((prev) => (prev === newBatch ? prev : newBatch));
      });
    };
    handleResize();
    window.addEventListener('resize', handleResize, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, [getBatchSize]);

  const validAiCatIds = useMemo(() => categoriesTree.map((c) => c.id), [categoriesTree]);

  // Filter approved wallpapers:
  // - AI-Only mode: ONLY AI-created wallpapers
  // - Classic mode: ONLY non-AI wallpapers (all AI creations removed from Classic categories)
  const approvedWallpapers = useMemo(() => {
    return wallpapers.filter((w) => {
      if (!w || w.status !== 'Approved') return false;
      const isAi = isWallpaperAiCreated(w);
      return isAiOnlyMode ? isAi : !isAi;
    });
  }, [wallpapers, isAiOnlyMode]);

  const activeTrendSnapshot = useMemo(() => {
    if (!activeTrendSlug) return null;
    const allApproved = wallpapers.filter((w) => w && w.status === 'Approved');
    return computeTrendRadarData(allApproved.length > 0 ? allApproved : approvedWallpapers, activeTrendSlug);
  }, [activeTrendSlug, wallpapers, approvedWallpapers]);

  // Auto-detect visitor display dimensions & ideal orientation for 1-click "Match My Screen"
  const detectedScreen = useMemo(() => {
    if (typeof window === 'undefined') {
      return {
        width: 2560,
        height: 1440,
        orientation: 'Landscape' as const,
        tierLabel: 'QHD',
        aspectLabel: '16:9',
      };
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = Math.max(320, Math.round((window.screen?.width || 1920) * dpr));
    const h = Math.max(320, Math.round((window.screen?.height || 1080) * dpr));
    const orientation: 'Landscape' | 'Portrait' | 'Square' =
      w > h * 1.05 ? 'Landscape' : h > w * 1.05 ? 'Portrait' : 'Square';
    const ratio = w / h;
    const aspectLabel = ratio >= 2.1 ? 'Ultrawide' : orientation === 'Portrait' ? 'Mobile' : 'Desktop';
    const tierLabel = w >= 3840 ? '4K' : w >= 2560 ? '2K' : w >= 1920 ? 'FHD' : 'HD';
    return { width: w, height: h, orientation, tierLabel, aspectLabel };
  }, []);

  const isMatchedToMyScreen = selectedOrientation === detectedScreen.orientation;

  const handleToggleMatchMyScreen = () => {
    if (isMatchedToMyScreen) {
      setSelectedOrientation('All');
      showToast({
        type: 'info',
        title: 'Showing All Orientations',
        message: 'Cleared your display orientation filter.',
      });
    } else {
      setSelectedOrientation(detectedScreen.orientation);
      showToast({
        type: 'success',
        title: `Matched to ${detectedScreen.width}×${detectedScreen.height}`,
        message: `Filtering gallery for ${detectedScreen.orientation} (${detectedScreen.aspectLabel}) screens.`,
      });
    }
  };

  // Sample wallpapers for toolkit quick-launchers and curated collections
  const galleryHighlights = useMemo(() => {
    const sfwPool = approvedWallpapers.filter((w) => (showNsfw ? true : !w.is_nsfw));
    const pool = sfwPool.length > 0 ? sfwPool : approvedWallpapers;

    const topRated = [...pool].sort((a, b) => (b.rating_avg || 0) - (a.rating_avg || 0) || (b.views || 0) - (a.views || 0));
    const widePool = pool.filter((w) => w.orientation === 'Landscape');
    const oledPool = pool.filter((w) => {
      const tags = Array.isArray(w.tags) ? w.tags : [];
      const cached = getCachedWallpaperColorAnalysis(w.url, w.thumbnail);
      return (
        (cached && cached.oledBlackPercentage >= 25) ||
        tags.some((t) => ['oled', 'dark', 'black', 'midnight'].includes((t || '').toLowerCase())) ||
        (w.description || '').toLowerCase().includes('oled')
      );
    });

    const allApproved = wallpapers.filter((w) => w && w.status === 'Approved' && (showNsfw ? true : !w.is_nsfw));
    const alternatePool = allApproved.filter((w) => (isAiOnlyMode ? !isWallpaperAiCreated(w) : isWallpaperAiCreated(w)));

    return {
      featuredSample: topRated[0] || pool[0] || null,
      wideSample: widePool[0] || topRated[0] || pool[0] || null,
      oledSample: oledPool[0] || topRated[1] || pool[0] || null,
      alternateSample: alternatePool[0] || topRated[2] || pool[0] || null,
      oledCount: oledPool.length,
      wideCount: widePool.length,
      uhdCount: pool.filter((w) => ['4K', '5K', '8K'].includes(w.resolution_tier)).length,
      alternateCount: alternatePool.length,
    };
  }, [approvedWallpapers, wallpapers, isAiOnlyMode, showNsfw]);

  const handleSurpriseMyScreen = () => {
    const sfwPool = approvedWallpapers.filter((w) => (showNsfw ? true : !w.is_nsfw));
    const matched = sfwPool.filter((w) => w.orientation === detectedScreen.orientation);
    const pool = matched.length > 0 ? matched : sfwPool;
    if (pool.length === 0) {
      showToast({
        type: 'info',
        title: 'No Wallpapers Loaded Yet',
        message: 'Switch gallery mode or upload a wallpaper to preview it on your screen.',
      });
      return;
    }
    const picked = pool[Math.floor(Math.random() * Math.min(pool.length, 24))];
    setMockupWallpaper(picked);
  };

  const scrollToGrid = () => {
    const el = document.getElementById('gallery-grid-anchor');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Filter based on active criteria
  const filteredWallpapers = useMemo(() => {
    let list = [...approvedWallpapers];

    // Favourites only filter
    if (filterFavouritesOnly && currentUser) {
      list = list.filter((w) => currentUser.favorites.includes(w.id));
    }

    // Category filter
    if (selectedCategoryId !== 'all') {
      if (isAiOnlyMode) {
        list = list.filter((w) => {
          if (!w) return false;
          const effId = getEffectiveAiCategoryId(w, validAiCatIds);
          return effId === selectedCategoryId || w.category_id === selectedCategoryId;
        });
      } else {
        const parentCat = categoriesTree.find((c) => c.id === selectedCategoryId);
        const childCatIds = parentCat?.children ? parentCat.children.map((c) => c.id) : [];
        const parentName = parentCat?.name.toLowerCase();

        list = list.filter((w) => {
          if (!w) return false;
          if (w.category_id === selectedCategoryId) return true;
          if (childCatIds.includes(w.category_id)) return true;
          const path = Array.isArray(w.category_path) ? w.category_path : [];
          if (parentName && path.some((cat) => (cat || '').toLowerCase() === parentName)) return true;
          return path.some(
            (cat) =>
              (cat || '').toLowerCase() === selectedCategoryId.toLowerCase() ||
              (cat || '').toLowerCase().replace(/[^a-z0-9]/g, '-') === selectedCategoryId.toLowerCase()
          );
        });
      }
    }

    // Orientation filter
    if (selectedOrientation !== 'All') {
      list = list.filter((w) => w && w.orientation === selectedOrientation);
    }

    // Resolution filter
    if (selectedResolution !== 'All') {
      list = list.filter((w) => w && w.resolution_tier === selectedResolution);
    }

    // NSFW filter
    if (!showNsfw) {
      list = list.filter((w) => w && !w.is_nsfw);
    }

    // OLED purity filter
    if (oledFilterMode !== 'all') {
      list = list.filter((w) => {
        if (!w) return false;
        const cached = getCachedWallpaperColorAnalysis(w.url, w.thumbnail);
        const tags = Array.isArray(w.tags) ? w.tags : [];
        const isTagOled = tags.some((t) => t.toUpperCase() === 'OLED' || t.toLowerCase().includes('dark'));

        if (oledFilterMode === 'oled_master') {
          if (cached && cached.oledBlackPercentage >= 25) return true;
          return isTagOled || (w.description || '').toLowerCase().includes('oled');
        }
        if (oledFilterMode === 'deep_shadow') {
          if (cached && (cached.oledDeepDarkPercentage >= 40 || cached.averageLuminance < 35)) return true;
          return isTagOled || tags.some((t) => ['night', 'dark', 'midnight', 'space', 'black'].includes(t.toLowerCase()));
        }
        if (oledFilterMode === 'bright') {
          if (cached && cached.averageLuminance >= 50) return true;
          return tags.some((t) => ['day', 'white', 'bright', 'minimalist', 'clean', 'light'].includes(t.toLowerCase()));
        }
        return true;
      });
    }

    // Match My Setup Color filter
    if (selectedColor) {
      list = list.filter((w) => {
        if (!w) return false;
        // 1. Check cached color analysis palette
        const cached = getCachedWallpaperColorAnalysis(w.url, w.thumbnail);
        if (cached && cached.palette.length > 0) {
          const minDistance = Math.min(...cached.palette.map((p) => getColorDistance(p.hex, selectedColor)));
          if (minDistance <= colorTolerance) return true;
        }

        // 2. Check wallpaper.dominant_colors if pre-populated
        if (Array.isArray(w.dominant_colors) && w.dominant_colors.length > 0) {
          const minDistance = Math.min(...w.dominant_colors.map((hex) => getColorDistance(hex, selectedColor)));
          if (minDistance <= colorTolerance) return true;
        }

        // 3. Match against tags
        const targetHexLower = selectedColor.toLowerCase();
        const tags = Array.isArray(w.tags) ? w.tags.map((t) => t.toLowerCase()) : [];
        if ((targetHexLower === '#000000' || targetHexLower === '#0a0a0a') && tags.some((t) => ['black', 'dark', 'oled'].includes(t))) return true;
        if (['#00f0ff', '#38bdf8'].includes(targetHexLower) && tags.some((t) => ['blue', 'cyan', 'arctic', 'ocean'].includes(t))) return true;
        if (['#ff007f', '#ef4444'].includes(targetHexLower) && tags.some((t) => ['red', 'pink', 'neon', 'magenta'].includes(t))) return true;
        if (targetHexLower === '#10b981' && tags.some((t) => ['green', 'forest', 'nature'].includes(t))) return true;
        if (targetHexLower === '#f59e0b' && tags.some((t) => ['amber', 'orange', 'sunset', 'warm'].includes(t))) return true;
        if (targetHexLower === '#8b5cf6' && tags.some((t) => ['purple', 'violet', 'synthwave'].includes(t))) return true;

        return false;
      });
    }

    // Text search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((w) => {
        if (!w) return false;
        const title = (w.title || '').toLowerCase();
        const desc = (w.description || '').toLowerCase();
        const uploader = (w.uploader_name || '').toLowerCase();
        const tags = Array.isArray(w.tags) ? w.tags : [];
        const path = Array.isArray(w.category_path) ? w.category_path : [];
        return (
          title.includes(q) ||
          desc.includes(q) ||
          uploader.includes(q) ||
          tags.some((t) => (t || '').toLowerCase().includes(q)) ||
          path.some((c) => (c || '').toLowerCase().includes(q))
        );
      });
    }

    // Hub searchHint / Aesthetic Cluster / Setup Pack / Editorial Guide / Trend Radar matching
    if (activeGuide) {
      const matched = list.filter((w) => {
        const hay = `${w.title || ''} ${w.description || ''} ${w.category_id || ''} ${(w.tags || []).join(' ')}`.toLowerCase();
        return activeGuide.filterKeywords.some((kw) => hay.includes(kw.toLowerCase()));
      });
      if (matched.length > 0) list = matched;
    } else if (activeTrendSnapshot && activeTrendSnapshot.topWallpapers.length > 0 && !searchQuery.trim()) {
      const rankMap = new Map<string, number>();
      activeTrendSnapshot.topWallpapers.forEach((tw, idx) => {
        if (tw.id) rankMap.set(tw.id, idx);
      });
      const ranked = list.filter((w) => rankMap.has(w.id));
      if (ranked.length >= 6) {
        return ranked.sort((a, b) => (rankMap.get(a.id) ?? 999) - (rankMap.get(b.id) ?? 999));
      }
    } else if (activeHub?.searchHint) {
      const hint = activeHub.searchHint.toLowerCase();
      const matched = list.filter((w) => {
        const hay = `${w.title || ''} ${w.description || ''} ${w.category_id || ''} ${(w.tags || []).join(' ')}`.toLowerCase();
        return hay.includes(hint);
      });
      if (matched.length > 0) list = matched;
    } else if (activeAesthetic) {
      const matched = list.filter((w) => {
        const hay = `${w.title || ''} ${w.description || ''} ${w.category_id || ''} ${(w.tags || []).join(' ')}`.toLowerCase();
        return activeAesthetic.keywords.some((kw) => hay.includes(kw.toLowerCase()));
      });
      if (matched.length > 0) list = matched;
    } else if (activePack) {
      const matched = list.filter((w) => {
        const hay = `${w.title || ''} ${w.description || ''} ${w.category_id || ''} ${(w.tags || []).join(' ')}`.toLowerCase();
        return activePack.filterKeywords.some((kw) => hay.includes(kw.toLowerCase()));
      });
      if (matched.length > 0) list = matched;
    }

    // Sorting logic (Latest, Top rated, Most favorited, Most viewed, Oldest, Random)
    if (sortOption === 'Random') {
      list = [...list].sort((a, b) => (a.random_key ?? 0) - (b.random_key ?? 0));
    } else if (sortOption === 'Top rated') {
      list = [...list].sort((a, b) => b.rating_avg - a.rating_avg);
    } else if (sortOption === 'Most favorited') {
      list = [...list].sort((a, b) => b.favorites_count - a.favorites_count);
    } else if (sortOption === 'Most viewed') {
      list = [...list].sort((a, b) => b.views - a.views);
    } else if (sortOption === 'Oldest') {
      list = [...list].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    } else {
      // Default: Latest
      list = [...list].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }

    return list;
  }, [
    approvedWallpapers,
    selectedCategoryId,
    selectedOrientation,
    selectedResolution,
    selectedColor,
    colorTolerance,
    oledFilterMode,
    searchQuery,
    sortOption,
    showNsfw,
    randomSeed,
    filterFavouritesOnly,
    currentUser,
    activeGuide,
    activeTrendSnapshot,
    activeHub,
    activeAesthetic,
    activePack,
  ]);

  const featuredHubCreators = useMemo(() => {
    const counts = new Map<string, { id: string; name: string; count: number }>();
    filteredWallpapers.forEach((w) => {
      if (!w) return;
      const name = (w.uploader_name || 'Bricktop').trim() || 'Bricktop';
      const key = name.toLowerCase();
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, { id: w.uploader_id || name, name, count: 1 });
      }
    });
    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 4);
  }, [filteredWallpapers]);

  const handleDownloadPackZip = useCallback(async () => {
    if (!activePack || isDownloadingPack) return;
    const bundleItems = filteredWallpapers.slice(0, 8);
    if (bundleItems.length === 0) {
      showToast({
        type: 'info',
        title: 'Pack Empty',
        message: 'No matching wallpapers are currently loaded in this pack.',
      });
      return;
    }
    setIsDownloadingPack(true);
    try {
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      let added = 0;

      for (let i = 0; i < bundleItems.length; i++) {
        const wp = bundleItems[i];
        const rawUrl = resolveWallpaperImageUrl(wp.url || wp.thumbnail);
        if (!rawUrl) continue;
        try {
          const resp = await fetch(rawUrl);
          if (!resp.ok) continue;
          const blob = await resp.blob();
          const mime = blob.type || 'image/jpeg';
          const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
          const safeName = `${String(i + 1).padStart(2, '0')}-${(wp.title || wp.id).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 48)}.${ext}`;
          zip.file(safeName, blob);
          added++;
        } catch {}
      }

      if (added === 0) {
        throw new Error('Could not package image files.');
      }

      zip.file(
        'README-LICENSE.txt',
        `${activePack.heading}\nCurated by mydesktop.club (${activePack.canonical})\n\nIncluded Ecosystem: ${activePack.includedEcosystem.join(', ')}\nLicense: Free for personal desktop, ultrawide, and mobile customization.\n`
      );

      const archive = await zip.generateAsync({ type: 'blob' });
      const blobUrl = URL.createObjectURL(archive);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `${activePack.slug}-mydesktop-club.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);

      showToast({
        type: 'success',
        title: `Pack Downloaded (${added} Masters)`,
        message: `${activePack.shortLabel} saved cleanly as a ZIP archive.`,
      });
    } catch {
      showToast({
        type: 'error',
        title: 'Pack Download Failed',
        message: 'Could not bundle this pack right now. Please download wallpapers individually.',
      });
    } finally {
      setIsDownloadingPack(false);
    }
  }, [activePack, isDownloadingPack, filteredWallpapers, showToast]);

  // Reset visibleCount back to 4 rows whenever filters change
  useEffect(() => {
    setVisibleCount(batchSize);
    setIsInfiniteScrollActive(false);
  }, [
    selectedCategoryId,
    selectedOrientation,
    selectedResolution,
    selectedColor,
    colorTolerance,
    oledFilterMode,
    searchQuery,
    showNsfw,
    randomSeed,
    filterFavouritesOnly,
    batchSize,
  ]);

  // Stable refs for scroll and batching without stale closures
  const visibleCountRef = useRef(visibleCount);
  visibleCountRef.current = visibleCount;
  const totalCountRef = useRef(filteredWallpapers.length);
  totalCountRef.current = filteredWallpapers.length;
  const isLoadingMoreRef = useRef(false);

  // Load next batch of wallpapers (+batchSize)
  const handleLoadMore = useCallback(() => {
    if (visibleCountRef.current >= totalCountRef.current || isLoadingMoreRef.current) return;
    isLoadingMoreRef.current = true;
    setIsLoadingMore(true);

    setVisibleCount((prev) => {
      const next = Math.min(prev + batchSize, totalCountRef.current);
      visibleCountRef.current = next;
      return next;
    });

    setTimeout(() => {
      isLoadingMoreRef.current = false;
      setIsLoadingMore(false);
      setIsInfiniteScrollActive(true);
    }, 200);
  }, [batchSize]);

  // Robust multi-layered infinite scroll: window scroll, wheel, touch, resize + interval
  useEffect(() => {
    if (!isInfiniteScrollActive) return;

    const checkScroll = () => {
      if (isLoadingMoreRef.current) return;
      if (visibleCountRef.current >= totalCountRef.current) return;

      const scrollTop =
        window.pageYOffset ||
        document.documentElement.scrollTop ||
        document.body.scrollTop ||
        0;

      // Do not auto-advance when user is sitting at top of page on initial load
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

    return () => {
      window.removeEventListener('scroll', checkScroll, true);
      window.removeEventListener('wheel', checkScroll);
      window.removeEventListener('touchmove', checkScroll);
      window.removeEventListener('resize', checkScroll);
      document.removeEventListener('scroll', checkScroll, true);
    };
  }, [isInfiniteScrollActive, handleLoadMore]);

  // IntersectionObserver for hardware accelerated infinite scroll
  useEffect(() => {
    if (!isInfiniteScrollActive) return;
    const currentSentinel = sentinelRef.current;
    if (!currentSentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const target = entries[0];
        const scrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
        if (target.isIntersecting && scrollY > 50 && !isLoadingMoreRef.current) {
          handleLoadMore();
        }
      },
      {
        root: null,
        rootMargin: '100px',
        threshold: 0,
      }
    );

    observer.observe(currentSentinel);

    return () => {
      observer.disconnect();
    };
  }, [isInfiniteScrollActive, handleLoadMore, visibleCount]);

  // Sliced items according to visible 4-row increments
  const visibleWallpapers = useMemo(() => {
    return filteredWallpapers.slice(0, visibleCount);
  }, [filteredWallpapers, visibleCount]);

  const hasMore = visibleCount < filteredWallpapers.length;

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="w-full">
      {/* Top Announcement / Beta Banner (Synchronized with Admin Panel > Form & Submissions) */}
      {formSettings?.showAnnouncementBanner &&
        formSettings?.announcementBannerText?.trim() &&
        !isAnnouncementDismissed && (
          <div className={`mb-4 w-full rounded-[10px] p-3 sm:py-2.5 sm:px-4 border backdrop-blur-md flex items-center justify-between gap-3 shadow-lg transition-all animate-in fade-in slide-in-from-top-1 duration-200 ${
            theme === 'light' || theme === 'passive'
              ? 'bg-blue-50/90 border-[#0A84FF]/40 shadow-blue-500/5 text-slate-900'
              : 'bg-gradient-to-r from-[#0A84FF]/25 via-[#409CFF]/15 to-[#0A84FF]/25 border-[#0A84FF]/50 shadow-[#0A84FF]/10 text-white'
          }`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="px-2 py-0.5 rounded-[5px] text-[10px] font-extrabold tracking-wide uppercase bg-[#005CC5] text-white shadow-xs shrink-0 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-white animate-pulse" />
                <span>Notice</span>
              </span>
              <p className={`text-xs sm:text-sm font-semibold truncate ${
                theme === 'light' || theme === 'passive' ? 'text-slate-900' : 'text-white drop-shadow-xs'
              }`}>
                {formSettings.announcementBannerText}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsAnnouncementDismissed(true)}
              className={`p-1 rounded-[6px] transition-colors shrink-0 cursor-pointer ${
                theme === 'light' || theme === 'passive'
                  ? 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/60'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
              title="Dismiss announcement for this session"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

      {/* Flagship Studio Hero Banner (Sleek, Conversion-Focused in Dark, Passive & Light Themes) */}
      <section
        aria-label="Gallery overview and quick actions"
        className={`mb-3 sm:mb-4 p-3.5 sm:p-6 rounded-[14px] border relative overflow-hidden transition-colors ${
          theme === 'light'
            ? 'bg-[#F8FAFC] border-slate-300 shadow-xs text-[#1E293B]'
            : theme === 'passive'
            ? 'bg-gradient-to-br from-[#D5E3F8] via-[#DCE1F8] to-[#CBE8F0] border-[#8FA6CF] shadow-md text-[#13203A]'
            : 'bg-gradient-to-br from-[#0B1427]/90 via-[#080F1E]/95 to-[#060B16]/95 border-white/15 shadow-xl text-[#F5F5F7]'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 relative z-10">
          <div className="max-w-2xl space-y-2">
            {/* Unboxed Metadata Kicker (Zero-Pill Discipline) */}
            <div className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium ${
              theme === 'light' || theme === 'passive' ? 'text-slate-700' : 'text-slate-400'
            }`}>
              <span className={`font-bold ${theme === 'light' || theme === 'passive' ? 'text-[#1D4ED8]' : 'text-[#409CFF]'}`}>
                {isAiOnlyMode ? 'AI Generative Vault' : 'Community Wallpaper Vault'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {approvedWallpapers.length} {isAiOnlyMode ? 'AI Creations' : 'Masters'}
              </span>
              {galleryHighlights.uhdCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {galleryHighlights.uhdCount} in 4K–8K UHD
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>Zero Compression</span>
            </div>

            <h1
              style={{ textWrap: 'balance' }}
              className={`text-xl sm:text-2xl font-extrabold tracking-tight leading-snug ${
                theme === 'light' || theme === 'passive' ? 'text-[#0F172A]' : 'text-white'
              }`}
            >
              {seoHeading}
            </h1>

            <p className={`text-xs sm:text-sm leading-relaxed max-w-xl ${
              theme === 'light' || theme === 'passive' ? 'text-slate-700' : 'text-slate-300'
            }`}>
              {seoDescription}
            </p>
            {activeHub && (
              <ul className={`pt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-medium ${
                theme === 'light' || theme === 'passive' ? 'text-slate-800' : 'text-slate-300'
              }`}>
                {activeHub.hardwareSpecs.map((spec) => (
                  <li key={spec} className="flex items-center gap-1.5">
                    <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                    <span>{spec}</span>
                  </li>
                ))}
              </ul>
            )}
            {activeAesthetic && (
              <div className={`pt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] ${
                theme === 'light' || theme === 'passive' ? 'text-slate-700' : 'text-slate-400'
              }`}>
                <span className="font-semibold">Related Entities:</span>
                {activeAesthetic.relatedEcosystemTerms.map((term, idx) => (
                  <React.Fragment key={term}>
                    {idx > 0 && <span aria-hidden="true">·</span>}
                    <button
                      type="button"
                      onClick={() => {
                        resetFilters();
                        setSearchQuery(term);
                      }}
                      className={`font-medium hover:underline cursor-pointer ${
                        theme === 'light' || theme === 'passive' ? 'text-[#1D4ED8]' : 'text-[#409CFF]'
                      }`}
                    >
                      {term}
                    </button>
                  </React.Fragment>
                ))}
              </div>
            )}
            {activePack && (
              <div className="pt-1.5 space-y-2">
                <div className={`text-xs leading-relaxed space-y-1.5 max-w-xl ${
                  theme === 'light' || theme === 'passive' ? 'text-slate-800' : 'text-slate-300'
                }`}>
                  {activePack.editorialGuide.map((para, idx) => (
                    <p key={idx}>{para}</p>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-0.5">
                  <button
                    type="button"
                    disabled={isDownloadingPack}
                    onClick={handleDownloadPackZip}
                    className="h-8 px-3.5 rounded-[9px] bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm transition-colors"
                  >
                    {isDownloadingPack ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isDownloadingPack
                        ? 'Packaging .ZIP...'
                        : `Download Pack (.ZIP · ${Math.min(8, filteredWallpapers.length)} Masters)`}
                    </span>
                  </button>
                  <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] ${
                    theme === 'light' || theme === 'passive' ? 'text-slate-700' : 'text-slate-400'
                  }`}>
                    {activePack.includedEcosystem.map((term, idx) => (
                      <React.Fragment key={term}>
                        {idx > 0 && <span aria-hidden="true">·</span>}
                        <span>{term}</span>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Curated Theme Breakdown Guide Editorial Layer (350-500 words, rendered only on /guides/* routes to preserve 1.4s homepage LCP) */}
            {activeGuide && (
              <article className={`pt-3 mt-2 border-t space-y-3 max-w-3xl ${
                theme === 'light' || theme === 'passive' ? 'border-slate-300 text-slate-800' : 'border-white/10 text-slate-300'
              }`}>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-purple-300">
                  <BookOpen className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                  <span>{activeGuide.readingTime}</span>
                  <span aria-hidden="true">·</span>
                  <span>Updated {activeGuide.updatedDate}</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {activeGuide.sections.map((sec) => (
                    <div
                      key={sec.heading}
                      className={`p-3 rounded-[10px] border space-y-1.5 ${
                        theme === 'light' || theme === 'passive'
                          ? 'bg-slate-50 border-slate-200'
                          : 'bg-white/[0.03] border-white/10'
                      }`}
                    >
                      <h2 className={`text-xs font-bold leading-snug ${
                        theme === 'light' || theme === 'passive' ? 'text-slate-900' : 'text-white'
                      }`}>
                        {sec.heading}
                      </h2>
                      {sec.paragraphs.map((p, idx) => (
                        <p key={idx} className="text-[11px] leading-relaxed">
                          {p}
                        </p>
                      ))}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className={`p-3 rounded-[10px] border ${
                    theme === 'light' || theme === 'passive' ? 'bg-white border-slate-200' : 'bg-black/25 border-white/10'
                  }`}>
                    <h3 className={`text-[11px] font-bold uppercase tracking-wider mb-1.5 ${
                      theme === 'light' || theme === 'passive' ? 'text-slate-800' : 'text-emerald-300'
                    }`}>
                      Setup Calibration Checklist
                    </h3>
                    <ul className="space-y-1 text-[11px]">
                      {activeGuide.designChecklist.map((item) => (
                        <li key={item} className="flex items-start gap-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className={`p-3 rounded-[10px] border space-y-2 ${
                    theme === 'light' || theme === 'passive' ? 'bg-white border-slate-200' : 'bg-black/25 border-white/10'
                  }`}>
                    <h3 className={`text-[11px] font-bold uppercase tracking-wider ${
                      theme === 'light' || theme === 'passive' ? 'text-slate-800' : 'text-[#409CFF]'
                    }`}>
                      Quick FAQ &amp; Related Hubs
                    </h3>
                    {activeGuide.faqs.map((faq) => (
                      <div key={faq.question} className="text-[11px]">
                        <div className={`font-semibold ${theme === 'light' || theme === 'passive' ? 'text-slate-900' : 'text-white'}`}>
                          {faq.question}
                        </div>
                        <div className={theme === 'light' || theme === 'passive' ? 'text-slate-700' : 'text-slate-400'}>
                          {faq.answer}
                        </div>
                      </div>
                    ))}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {HARDWARE_HUB_SEO[activeGuide.relatedHubSlug] && (
                        <a
                          href={HARDWARE_HUB_SEO[activeGuide.relatedHubSlug].path}
                          onClick={(e) => {
                            e.preventDefault();
                            navigateToHardwareHub(activeGuide.relatedHubSlug);
                          }}
                          className="px-2 py-0.5 rounded bg-[#0A84FF]/15 border border-[#0A84FF]/30 text-[11px] font-semibold text-[#409CFF] hover:text-white cursor-pointer"
                        >
                          {HARDWARE_HUB_SEO[activeGuide.relatedHubSlug].shortLabel}
                        </a>
                      )}
                      {AESTHETIC_CLUSTER_SEO[activeGuide.relatedAestheticSlug] && (
                        <a
                          href={AESTHETIC_CLUSTER_SEO[activeGuide.relatedAestheticSlug].path}
                          onClick={(e) => {
                            e.preventDefault();
                            navigateToAestheticCluster(activeGuide.relatedAestheticSlug);
                          }}
                          className="px-2 py-0.5 rounded bg-indigo-500/15 border border-indigo-400/30 text-[11px] font-semibold text-indigo-300 hover:text-white cursor-pointer"
                        >
                          {AESTHETIC_CLUSTER_SEO[activeGuide.relatedAestheticSlug].shortLabel}
                        </a>
                      )}
                      {AESTHETIC_PACK_SEO[activeGuide.relatedPackSlug] && (
                        <a
                          href={AESTHETIC_PACK_SEO[activeGuide.relatedPackSlug].path}
                          onClick={(e) => {
                            e.preventDefault();
                            navigateToAestheticPack(activeGuide.relatedPackSlug);
                          }}
                          className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-[11px] font-semibold text-emerald-300 hover:text-white cursor-pointer"
                        >
                          {AESTHETIC_PACK_SEO[activeGuide.relatedPackSlug].shortLabel}
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            )}

            {/* Programmatic Trend Radar Archive Dashboard (/trends/:monthSlug) */}
            {activeTrendSnapshot && (
              <div className={`pt-3 mt-2 border-t space-y-3 max-w-3xl ${
                theme === 'light' || theme === 'passive' ? 'border-slate-300 text-slate-800' : 'border-white/10 text-slate-300'
              }`}>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-amber-300">
                  <TrendingUp className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Live Trend Radar · {activeTrendSnapshot.monthLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeTrendSnapshot.resolutionBreakdown.uhd4k8kCount} in 4K/8K</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeTrendSnapshot.resolutionBreakdown.oledCount} OLED Calibrated</span>
                </div>

                <p className="text-xs leading-relaxed">
                  {activeTrendSnapshot.editorialSummary}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {activeTrendSnapshot.trendingAesthetics.slice(0, 3).map((item) => (
                    <a
                      key={item.cluster.slug}
                      href={item.cluster.path}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateToAestheticCluster(item.cluster.slug);
                      }}
                      className={`p-2.5 rounded-[9px] border transition-colors cursor-pointer block ${
                        theme === 'light' || theme === 'passive'
                          ? 'bg-slate-50 hover:bg-indigo-50 border-slate-200'
                          : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-bold ${theme === 'light' || theme === 'passive' ? 'text-slate-900' : 'text-white'}`}>
                          {item.cluster.shortLabel}
                        </span>
                        <span className="text-[10px] font-mono font-bold text-emerald-400">
                          +{Math.max(12, Math.min(180, item.momentumScore))} Velocity
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                        {item.matchCount} indexed masters · {item.cluster.summary}
                      </div>
                    </a>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-semibold text-slate-400">Fast-Rising Prompt Entities:</span>
                  {activeTrendSnapshot.risingTags.slice(0, 8).map((t) => (
                    <button
                      key={t.tag}
                      type="button"
                      onClick={() => setSearchQuery(t.tag)}
                      className="px-2 py-0.5 rounded-[6px] bg-amber-500/10 hover:bg-amber-500/20 border border-amber-400/25 text-amber-200 font-mono text-[11px] cursor-pointer"
                    >
                      #{t.tag} <span className="text-emerald-400">{t.growthLabel}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Ecosystem Circular Cross-Linking: Featured Creators in Active Hub / Guide / Cluster / Pack / Trend */}
            {(activeGuide || activeTrendSnapshot || activeHub || activeAesthetic || activePack) && featuredHubCreators.length > 0 && (
              <div className={`pt-2 flex flex-wrap items-center gap-1.5 text-[11px] ${
                theme === 'light' || theme === 'passive' ? 'text-slate-700' : 'text-slate-400'
              }`}>
                <span className="font-semibold">Featured Hub Creators:</span>
                {featuredHubCreators.map((creator) => {
                  const cleanHref = buildCreatorUrlPath(creator.name, creator.id);
                  return (
                    <a
                      key={creator.name}
                      href={cleanHref}
                      onClick={(e) => {
                        e.preventDefault();
                        openUserProfilePage(creator.id, creator.name);
                      }}
                      className={`px-2 py-0.5 rounded-[6px] border font-semibold transition-colors cursor-pointer ${
                        theme === 'light' || theme === 'passive'
                          ? 'bg-slate-100 border-slate-300 text-slate-800 hover:border-[#0A84FF]'
                          : 'bg-white/[0.05] border-white/15 text-slate-200 hover:border-[#409CFF] hover:text-white'
                      }`}
                    >
                      @{creator.name} ({creator.count})
                    </a>
                  );
                })}
              </div>
            )}
          </div>

          {/* Primary Action & Instant Screen Matcher Cluster */}
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={handleToggleMatchMyScreen}
              className={`h-9 px-3.5 rounded-[9px] text-xs font-bold border flex items-center gap-2 cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                isMatchedToMyScreen
                  ? 'bg-[#005CC5] border-[#005CC5] text-white shadow-md shadow-blue-900/30'
                  : theme === 'light' || theme === 'passive'
                    ? 'bg-white hover:bg-blue-50 border-slate-300 hover:border-[#2563EB] text-slate-800 hover:text-[#1D4ED8]'
                    : 'bg-white/10 hover:bg-white/15 border-white/20 text-white'
              }`}
              title={`Filter wallpapers matching your display (${detectedScreen.width}×${detectedScreen.height} ${detectedScreen.orientation})`}
            >
              {detectedScreen.orientation === 'Portrait' ? (
                <Smartphone className={`w-3.5 h-3.5 ${isMatchedToMyScreen ? 'text-white' : 'text-[#2563EB]'}`} />
              ) : (
                <Monitor className={`w-3.5 h-3.5 ${isMatchedToMyScreen ? 'text-white' : 'text-[#2563EB]'}`} />
              )}
              <span>
                {isMatchedToMyScreen
                  ? `Matched: ${detectedScreen.width}×${detectedScreen.height}`
                  : `Match My Screen (${detectedScreen.width}×${detectedScreen.height})`}
              </span>
            </button>

            <button
              type="button"
              onClick={handleSurpriseMyScreen}
              className={`h-9 px-3.5 rounded-[9px] text-xs font-bold border flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                theme === 'light' || theme === 'passive'
                  ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800'
                  : 'bg-white/5 hover:bg-white/15 border-white/15 text-slate-200 hover:text-white'
              }`}
              title="Open a curated wallpaper matching your screen inside the Live Desktop Simulator"
            >
              <Shuffle className="w-3.5 h-3.5 text-emerald-500" />
              <span>Surprise My Screen</span>
            </button>

            <button
              type="button"
              onClick={() => openPhotopeaStudio(galleryHighlights.featuredSample)}
              className="h-9 px-3.5 rounded-[9px] bg-gradient-to-r from-[#0A84FF] to-indigo-600 hover:from-[#0070E0] hover:to-indigo-500 text-white font-bold text-xs shadow-md shadow-blue-900/25 flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap shrink-0"
              title="Open MyDesktop Studio Creative Suite: Layer Editor, AI Studio, 4K/8K Upscaler, Setup Simulator & Multi-Screen Splitter"
            >
              <Sliders className="w-3.5 h-3.5 text-sky-100" />
              <span>MyDesktop Studio</span>
            </button>

            {!currentUser && (
              <button
                type="button"
                onClick={() => {
                  setAuthModalTab('signup');
                  setIsAuthModalOpen(true);
                }}
                className="h-9 px-3.5 rounded-[9px] bg-[#005CC5] hover:bg-[#004BA3] text-white font-bold text-xs shadow-md flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Join Free</span>
              </button>
            )}
          </div>
        </div>

        {/* Slim Free Pro Toolkit Quick-Launch Strip (MyDesktop Studio + WallScan + Clubhouse) */}
        <div className={`mt-3 sm:mt-4 pt-3 sm:pt-3.5 border-t flex items-stretch gap-2.5 overflow-x-auto pb-1 no-scrollbar sm:grid sm:grid-cols-3 sm:overflow-visible sm:pb-0 ${
          theme === 'light'
            ? 'border-slate-200'
            : theme === 'passive'
            ? 'border-[#96AFD6]/70'
            : 'border-white/10'
        }`}>
          <button
            type="button"
            onClick={() => openPhotopeaStudio(galleryHighlights.featuredSample)}
            className={`p-2.5 px-3 rounded-[10px] border text-left transition-all cursor-pointer group flex items-center gap-3 shrink-0 min-w-[210px] sm:min-w-0 ${
              theme === 'light'
                ? 'bg-white hover:bg-sky-50/70 border-slate-200 hover:border-sky-300'
                : theme === 'passive'
                ? 'bg-[#D7ECFA]/90 hover:bg-[#E4F4FE] border-[#8BC0E6] hover:border-sky-600 shadow-xs'
                : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/12 hover:border-sky-400/45'
            }`}
            title="MyDesktop Studio Creative Suite: Layered PSD Editor, AI Wallpaper Studio, 4K/8K Upscaler, Setup Simulator & Multi-Screen Splitter"
          >
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
              theme === 'passive' ? 'bg-sky-500/20 text-sky-700' : 'bg-sky-500/15 text-sky-400'
            }`}>
              <Sliders className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className={`text-sm font-bold truncate ${theme === 'light' || theme === 'passive' ? 'text-[#13203A]' : 'text-white'}`}>
                MyDesktop Studio
              </div>
              <div className={`text-xs truncate ${theme === 'light' ? 'text-slate-500' : theme === 'passive' ? 'text-[#3F5378]' : 'text-slate-400'}`}>
                Layer Editor · AI Studio · 4K Upscaler · Setup Sim · Multi-Screen
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              if (isAiOnlyMode) setIsAiOnlyMode(false);
              setActiveTab('wallscan');
            }}
            className={`p-2.5 px-3 rounded-[10px] border text-left transition-all cursor-pointer group flex items-center gap-3 shrink-0 min-w-[210px] sm:min-w-0 ${
              theme === 'light'
                ? 'bg-white hover:bg-teal-50/70 border-slate-200 hover:border-teal-300'
                : theme === 'passive'
                ? 'bg-[#D4EFEF]/90 hover:bg-[#E1F7F7] border-[#82C5C7] hover:border-teal-600 shadow-xs'
                : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/10 hover:border-teal-400/40'
            }`}
            title="WallScan: Discover & mass-download high-res wallpapers"
          >
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
              theme === 'passive' ? 'bg-teal-500/20 text-teal-700' : 'bg-teal-500/15 text-teal-400'
            }`}>
              <Compass className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className={`text-sm font-bold truncate ${theme === 'light' || theme === 'passive' ? 'text-[#13203A]' : 'text-white'}`}>
                WallScan
              </div>
              <div className={`text-xs truncate ${theme === 'light' ? 'text-slate-500' : theme === 'passive' ? 'text-[#3F5378]' : 'text-slate-400'}`}>
                Source scanner
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('clubhouse')}
            className={`p-2.5 px-3 rounded-[10px] border text-left transition-all cursor-pointer group flex items-center gap-3 shrink-0 min-w-[210px] sm:min-w-0 ${
              theme === 'light'
                ? 'bg-white hover:bg-indigo-50/70 border-slate-200 hover:border-indigo-300'
                : theme === 'passive'
                ? 'bg-[#DDE3FA]/90 hover:bg-[#E7EBFE] border-[#9EAEE8] hover:border-indigo-500 shadow-xs'
                : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/10 hover:border-indigo-400/40'
            }`}
            title="Browse Clubhouse forum channels & community discussions"
          >
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
              theme === 'passive' ? 'bg-indigo-500/20 text-indigo-700' : 'bg-indigo-500/15 text-indigo-400'
            }`}>
              <MessagesSquare className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className={`text-sm font-bold truncate ${theme === 'light' || theme === 'passive' ? 'text-[#13203A]' : 'text-white'}`}>
                Clubhouse
              </div>
              <div className={`text-xs truncate font-mono tabular-nums ${theme === 'light' ? 'text-slate-500' : theme === 'passive' ? 'text-[#3F5378]' : 'text-slate-400'}`}>
                {forumThreads.length} threads
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Curated Spotlight Collections (Visible on clean default view; collapses automatically once filtering) */}
      {!hasActiveFilters && !filterFavouritesOnly && approvedWallpapers.length > 0 && (
        <section aria-label="Curated collections of the week" className="mb-3 sm:mb-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className={`text-xs font-bold uppercase tracking-wider ${
              theme === 'light' ? 'text-slate-600' : theme === 'passive' ? 'text-[#24395F]' : 'text-slate-400'
            }`}>
              Spotlight Collections
            </h2>
          </div>

          <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1 no-scrollbar sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:overflow-visible sm:pb-0">
            {[
              {
                title: 'OLED True-Black Essentials',
                subtitle: `${galleryHighlights.oledCount || 'Deep contrast'} OLED masters`,
                sample: galleryHighlights.oledSample,
                icon: Moon,
                onSelect: () => {
                  resetFilters();
                  setOledFilterMode('oled_master');
                  scrollToGrid();
                },
              },
              {
                title: 'Top Rated 4K & 8K Masters',
                subtitle: `${galleryHighlights.uhdCount || approvedWallpapers.length} ultra-sharp picks`,
                sample: galleryHighlights.featuredSample,
                icon: Star,
                onSelect: () => {
                  resetFilters();
                  setSortOption('Top rated');
                  scrollToGrid();
                },
              },
              {
                title: 'Widescreen & Dual-Monitor',
                subtitle: `${galleryHighlights.wideCount} desktop panoramas`,
                sample: galleryHighlights.wideSample,
                icon: Monitor,
                onSelect: () => {
                  resetFilters();
                  setSelectedOrientation('Landscape');
                  setSortOption('Most viewed');
                  scrollToGrid();
                },
              },
              {
                title: isAiOnlyMode ? 'Classic Photography Vault' : 'Generative AI Masters',
                subtitle: `${galleryHighlights.alternateCount} exclusive creations`,
                sample: galleryHighlights.alternateSample,
                icon: Sparkles,
                onSelect: () => {
                  resetFilters();
                  setIsAiOnlyMode(!isAiOnlyMode);
                  scrollToGrid();
                },
              },
            ].map((spot, spotIdx) => {
              const thumbSrc = spot.sample
                ? resolveWallpaperImageUrl(spot.sample.thumbnail || spot.sample.url)
                : '';
              const SpotIcon = spot.icon;
              return (
                <button
                  key={spot.title}
                  type="button"
                  onClick={spot.onSelect}
                  className={`dark-immersion-scope relative w-[205px] shrink-0 sm:w-auto h-20 sm:h-24 rounded-[11px] overflow-hidden border text-left group cursor-pointer transition-all hover:-translate-y-0.5 ${
                    theme === 'light' || theme === 'passive'
                      ? 'border-slate-400/80 bg-slate-800 shadow-xs'
                      : 'border-white/15 bg-[#070D1B] shadow-md hover:border-[#64ACFF]/60'
                  }`}
                >
                  {thumbSrc && (
                    <img
                      src={thumbSrc.startsWith('/uploads/thumbnails/') ? `${thumbSrc}?w=240` : thumbSrc}
                      alt={spot.title}
                      width={240}
                      height={135}
                      loading={spotIdx < 2 ? 'eager' : 'lazy'}
                      fetchPriority="low"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/20" />
                  <div className="relative z-10 h-full p-3 flex flex-col justify-between">
                    <div className="flex items-center justify-between text-white/80">
                      <SpotIcon className="w-3.5 h-3.5 text-[#409CFF]" />
                      <ArrowRight className="w-3.5 h-3.5 opacity-70 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white truncate">{spot.title}</div>
                      <div className="text-[11px] text-slate-300 font-mono truncate">{spot.subtitle}</div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Unified Horizontal Discovery Bar: Hardware Hubs, Aesthetic Clusters & Setup Packs (single overflow-safe row on mobile to preserve 1.4s LCP) */}
      <nav aria-label="Device Hubs, Aesthetic Clusters and Setup Packs" className="mb-3 sm:mb-4 flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        <span className={`text-[11px] font-bold uppercase tracking-wider shrink-0 ${
          theme === 'light' ? 'text-slate-600' : theme === 'passive' ? 'text-[#24395F]' : 'text-slate-400'
        }`}>
          Setups:
        </span>
        {Object.values(HARDWARE_HUB_SEO).map((hub) => {
          const isCurrentHub = activeHubSlug === hub.slug;
          return (
            <a
              key={hub.slug}
              href={hub.path}
              onClick={(e) => {
                e.preventDefault();
                navigateToHardwareHub(hub.slug);
              }}
              className={`px-2.5 py-1 rounded-[8px] text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                isCurrentHub
                  ? 'bg-[#005CC5] border-[#005CC5] text-white shadow-sm'
                  : theme === 'light'
                  ? 'bg-white border-slate-300 text-slate-700 hover:border-[#0A84FF] hover:text-[#1D4ED8]'
                  : theme === 'passive'
                  ? 'bg-[#DAE6F8]/92 border-[#93B0D8] text-[#172C52] hover:bg-[#E6F0FE] hover:border-blue-500 hover:text-blue-700'
                  : 'bg-white/[0.04] border-white/15 text-slate-300 hover:border-[#409CFF] hover:text-white'
              }`}
            >
              {hub.shortLabel}
            </a>
          );
        })}
        <span className="text-slate-500 shrink-0" aria-hidden="true">|</span>
        {Object.values(AESTHETIC_CLUSTER_SEO).map((cluster) => {
          const isCurrentCluster = activeAestheticSlug === cluster.slug;
          return (
            <a
              key={cluster.slug}
              href={cluster.path}
              onClick={(e) => {
                e.preventDefault();
                navigateToAestheticCluster(cluster.slug);
              }}
              className={`px-2.5 py-1 rounded-[8px] text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                isCurrentCluster
                  ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                  : theme === 'light'
                  ? 'bg-white border-slate-300 text-slate-700 hover:border-indigo-500 hover:text-indigo-700'
                  : theme === 'passive'
                  ? 'bg-[#DFE3F9]/92 border-[#A2ACE2] text-[#222B5C] hover:bg-[#EAEBFE] hover:border-indigo-500 hover:text-indigo-700'
                  : 'bg-white/[0.04] border-white/15 text-slate-300 hover:border-indigo-400 hover:text-white'
              }`}
            >
              {cluster.shortLabel}
            </a>
          );
        })}
        <span className="text-slate-500 shrink-0" aria-hidden="true">|</span>
        {Object.values(AESTHETIC_PACK_SEO).map((pack) => {
          const isCurrentPack = activePackSlug === pack.slug;
          return (
            <a
              key={pack.slug}
              href={pack.path}
              onClick={(e) => {
                e.preventDefault();
                navigateToAestheticPack(pack.slug);
              }}
              className={`px-2.5 py-1 rounded-[8px] text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1 ${
                isCurrentPack
                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                  : theme === 'light'
                  ? 'bg-white border-emerald-300 text-emerald-800 hover:border-emerald-500'
                  : theme === 'passive'
                  ? 'bg-[#D5EFE8]/92 border-[#7CC4B0] text-emerald-900 hover:bg-[#E2F7F1] hover:border-emerald-600'
                  : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:border-emerald-400 hover:text-white'
              }`}
            >
              <Package className="w-3 h-3 shrink-0" />
              <span>{pack.shortLabel}</span>
            </a>
          );
        })}
        <span className="text-slate-500 shrink-0" aria-hidden="true">|</span>
        {Object.values(EDITORIAL_GUIDE_SEO).map((guide) => {
          const isCurrentGuide = activeGuideSlug === guide.slug;
          return (
            <a
              key={guide.slug}
              href={guide.path}
              onClick={(e) => {
                e.preventDefault();
                navigateToGuide(guide.slug);
              }}
              className={`px-2.5 py-1 rounded-[8px] text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1 ${
                isCurrentGuide
                  ? 'bg-purple-600 border-purple-600 text-white shadow-sm'
                  : theme === 'light'
                  ? 'bg-white border-purple-300 text-purple-800 hover:border-purple-500'
                  : theme === 'passive'
                  ? 'bg-[#E5DFF9]/92 border-[#B3A1E4] text-purple-900 hover:bg-[#EFEAFE] hover:border-purple-600'
                  : 'bg-purple-500/10 border-purple-500/30 text-purple-200 hover:border-purple-400 hover:text-white'
              }`}
            >
              <BookOpen className="w-3 h-3 shrink-0" />
              <span>{guide.shortLabel}</span>
            </a>
          );
        })}
        <a
          href={`/trends/${CURRENT_TREND_RADAR_SLUG}`}
          onClick={(e) => {
            e.preventDefault();
            navigateToTrendRadar(CURRENT_TREND_RADAR_SLUG);
          }}
          className={`px-2.5 py-1 rounded-[8px] text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1 ${
            activeTrendSlug !== null
              ? 'bg-amber-600 border-amber-600 text-white shadow-sm'
              : theme === 'light'
              ? 'bg-white border-amber-300 text-amber-800 hover:border-amber-500'
              : theme === 'passive'
              ? 'bg-[#F4E9D6]/92 border-[#D6B172] text-amber-900 hover:bg-[#FBF1DF] hover:border-amber-600'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-200 hover:border-amber-400 hover:text-white'
          }`}
        >
          <TrendingUp className="w-3 h-3 shrink-0" />
          <span>Nov 2026 Trends</span>
        </a>
      </nav>

      {/* Anchor for Smooth Collection Jump */}
      <div id="gallery-grid-anchor" />

      {/* Curated Category Ribbon */}
      <div className="mb-4 flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        <button
          type="button"
          onClick={() => setSelectedCategoryId('all')}
          className={`px-3 py-1.5 rounded-[9px] text-xs font-bold transition-all cursor-pointer shrink-0 shadow-xs flex items-center gap-1.5 ${
            selectedCategoryId === 'all'
              ? theme === 'passive'
                ? 'bg-gradient-to-r from-[#2563EB] to-[#4F46E5] text-white shadow-md shadow-indigo-600/25 font-bold'
                : 'bg-[#005CC5] text-white shadow-md shadow-blue-900/30 font-bold'
              : theme === 'light'
              ? 'bg-[#F8FAFC] text-slate-700 hover:text-slate-900 hover:bg-slate-200 border border-slate-300'
              : theme === 'passive'
              ? 'bg-[#DAE5F7]/92 text-[#172B4D] hover:text-[#1D4ED8] hover:bg-[#E7F0FD] border border-[#96B0D6]'
              : 'bg-white/5 text-slate-300 hover:text-white hover:bg-white/10 border border-white/10'
          }`}
        >
          <span>{isAiOnlyMode ? '⚡ All AI Wallpapers' : '⚡ All Classic Wallpapers'}</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
            selectedCategoryId === 'all'
              ? 'bg-[#003875] text-white font-bold'
              : theme === 'light'
              ? 'bg-slate-200 text-slate-600'
              : theme === 'passive'
              ? 'bg-[#C4D5EE] text-[#28416A] font-semibold'
              : 'bg-white/10 text-slate-400'
          }`}>
            {approvedWallpapers.length}
          </span>
        </button>

        {categoriesTree.map((cat) => {
          const childIds = cat.children ? cat.children.map((c) => c.id) : [];
          const isActive = selectedCategoryId === cat.id || childIds.includes(selectedCategoryId);
          const count = approvedWallpapers.filter((w) => {
            if (isAiOnlyMode) {
              return getEffectiveAiCategoryId(w, validAiCatIds) === cat.id || w.category_id === cat.id;
            }
            return w.category_id === cat.id || childIds.includes(w.category_id);
          }).length;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategoryId(cat.id)}
              className={`px-3 py-1.5 rounded-[9px] text-xs font-semibold transition-all cursor-pointer shrink-0 shadow-xs flex items-center gap-1.5 ${
                isActive
                  ? theme === 'passive'
                    ? 'bg-gradient-to-r from-[#2563EB] to-[#4F46E5] text-white font-bold shadow-md shadow-indigo-600/25'
                    : 'bg-[#005CC5] text-white font-bold shadow-md shadow-blue-900/30'
                  : theme === 'light'
                  ? 'bg-[#F8FAFC] text-slate-700 hover:text-slate-900 hover:bg-slate-200 border border-slate-300'
                  : theme === 'passive'
                  ? 'bg-[#DAE5F7]/92 text-[#172B4D] hover:text-[#1D4ED8] hover:bg-[#E7F0FD] border border-[#96B0D6]'
                  : 'bg-white/5 text-slate-300 hover:text-white hover:bg-white/10 border border-white/10'
              }`}
            >
              <span>{cat.name}</span>
              {count > 0 && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                  isActive
                    ? 'bg-[#003875] text-white font-bold'
                    : theme === 'light'
                    ? 'bg-slate-200 text-slate-600'
                    : theme === 'passive'
                    ? 'bg-[#C4D5EE] text-[#28416A] font-semibold'
                    : 'bg-white/10 text-slate-400'
                }`}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Mobile Adaptive Quick Orientation & Install Banner */}
      <MobileQuickBanner />

      {/* Active Filters Micro-Bar (Option A: Zero top space taken unless filters are actively applied) */}
      {hasActiveFilters && (
        <div className={`mb-3.5 px-3 py-1.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs animate-in fade-in duration-150 ${
          theme === 'light'
            ? 'bg-blue-50/80 border-blue-200 text-slate-800 shadow-xs'
            : theme === 'passive'
            ? 'bg-[#D6E3F7]/90 border-[#94AFD8] text-[#13203A] shadow-xs'
            : 'bg-[#080E1E]/80 border-white/10 text-slate-300 shadow-xs'
        }`}>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={`text-[11px] font-semibold flex items-center gap-1 ${
              theme === 'passive' ? 'text-[#314A74]' : 'text-slate-400'
            }`}>
              <SlidersHorizontal className="w-3 h-3 text-[#0A84FF]" />
              <span>Active Filters:</span>
            </span>
            {searchQuery.trim() && (
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border ${
                theme === 'light' || theme === 'passive' ? 'bg-white/90 border-blue-300 text-blue-900 font-semibold' : 'bg-white/10 border-white/15 text-white'
              }`}>
                <Search className="w-2.5 h-2.5 text-[#0A84FF]" />
                <span className="truncate max-w-[120px]">&quot;{searchQuery}&quot;</span>
                <button type="button" onClick={() => setSearchQuery('')} className="hover:text-rose-400 cursor-pointer"><X className="w-2.5 h-2.5" /></button>
              </span>
            )}
            {selectedCategoryId !== 'all' && (
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border ${
                theme === 'light' || theme === 'passive' ? 'bg-white/90 border-blue-300 text-blue-900 font-semibold' : 'bg-white/10 border-white/15 text-white'
              }`}>
                <span>{categoriesTree.find(c => c.id === selectedCategoryId)?.name || 'Category'}</span>
                <button type="button" onClick={() => setSelectedCategoryId('all')} className="hover:text-rose-400 cursor-pointer"><X className="w-2.5 h-2.5" /></button>
              </span>
            )}
            {selectedResolution !== 'All' && (
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border ${
                theme === 'light' || theme === 'passive' ? 'bg-white/90 border-blue-300 text-blue-900 font-semibold' : 'bg-white/10 border-white/15 text-white'
              }`}>
                <span>{selectedResolution} UHD</span>
                <button type="button" onClick={() => setSelectedResolution('All')} className="hover:text-rose-400 cursor-pointer"><X className="w-2.5 h-2.5" /></button>
              </span>
            )}
            {selectedOrientation !== 'All' && (
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border ${
                theme === 'light' || theme === 'passive' ? 'bg-white/90 border-blue-300 text-blue-900 font-semibold' : 'bg-white/10 border-white/15 text-white'
              }`}>
                <span>{selectedOrientation}</span>
                <button type="button" onClick={() => setSelectedOrientation('All')} className="hover:text-rose-400 cursor-pointer"><X className="w-2.5 h-2.5" /></button>
              </span>
            )}
            {selectedColor && (
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border ${
                theme === 'light' || theme === 'passive' ? 'bg-white/90 border-blue-300 text-blue-900' : 'bg-white/10 border-white/15 text-white'
              }`}>
                <span className="w-2.5 h-2.5 rounded-full border border-white/30" style={{ backgroundColor: selectedColor }} />
                <span>{selectedColor}</span>
                <button type="button" onClick={() => setSelectedColor(null)} className="hover:text-rose-400 cursor-pointer"><X className="w-2.5 h-2.5" /></button>
              </span>
            )}
            {oledFilterMode !== 'all' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-700 font-bold text-[11px]">
                <Moon className="w-2.5 h-2.5" />
                <span>{oledFilterMode === 'oled_master' ? 'OLED Master' : oledFilterMode}</span>
                <button type="button" onClick={() => setOledFilterMode('all')} className="hover:text-rose-400 cursor-pointer"><X className="w-2.5 h-2.5" /></button>
              </span>
            )}
            <span className="text-[11px] text-slate-500 font-mono">
              ({filteredWallpapers.length} matches)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsSearchModalOpen(true)}
              className="text-[11px] text-[#0A84FF] hover:underline font-semibold cursor-pointer"
            >
              Adjust Filters
            </button>
            <button
              type="button"
              onClick={resetFilters}
              className="text-[11px] text-rose-500 hover:text-rose-400 font-semibold cursor-pointer"
            >
              Clear All
            </button>
          </div>
        </div>
      )}

      {/* Light & Passive Mode Gallery Subheader with Grid Density Toggle */}
      {(theme === 'light' || theme === 'passive') && (
        <div className="mb-4 flex items-center justify-between gap-3 text-xs flex-wrap">
          <div className="flex items-center gap-2">
            <span className={`font-bold ${theme === 'passive' ? 'text-[#13203A]' : 'text-[#1E293B]'}`}>
              Showing {filteredWallpapers.length} wallpapers
            </span>
            {selectedCategoryId !== 'all' && (
              <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                theme === 'passive' ? 'bg-indigo-100 text-indigo-700 border border-indigo-200' : 'bg-blue-100 text-[#1D4ED8]'
              }`}>
                Filtered
              </span>
            )}
          </div>

          {/* Grid Layout Density Switcher */}
          <div className={`flex items-center gap-1 p-0.5 rounded-[8px] border ${
            theme === 'passive'
              ? 'bg-[#C7D7EE]/90 border-[#94AFD6]'
              : 'bg-[#E2E8F0] border-slate-300'
          }`}>
            <button
              type="button"
              onClick={() => setGridDensity('showcase')}
              className={`px-2.5 py-1 rounded-[6px] font-semibold text-xs flex items-center gap-1 transition-all cursor-pointer ${
                gridDensity === 'showcase'
                  ? theme === 'passive'
                    ? 'bg-gradient-to-r from-[#2563EB] to-[#4F46E5] text-white shadow-xs font-bold'
                    : 'bg-white text-[#1D4ED8] shadow-xs font-bold'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
              title="Large Showcase (3 columns) - Immersive high-detail view"
            >
              <Maximize2 className="w-3 h-3" />
              <span>Showcase</span>
            </button>

            <button
              type="button"
              onClick={() => setGridDensity('standard')}
              className={`px-2.5 py-1 rounded-[6px] font-semibold text-xs flex items-center gap-1 transition-all cursor-pointer ${
                gridDensity === 'standard'
                  ? theme === 'passive'
                    ? 'bg-gradient-to-r from-[#2563EB] to-[#4F46E5] text-white shadow-xs font-bold'
                    : 'bg-white text-[#1D4ED8] shadow-xs font-bold'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
              title="Standard Grid (4 columns)"
            >
              <LayoutGrid className="w-3 h-3" />
              <span>Standard</span>
            </button>

            <button
              type="button"
              onClick={() => setGridDensity('compact')}
              className={`px-2.5 py-1 rounded-[6px] font-semibold text-xs flex items-center gap-1 transition-all cursor-pointer ${
                gridDensity === 'compact'
                  ? theme === 'passive'
                    ? 'bg-gradient-to-r from-[#2563EB] to-[#4F46E5] text-white shadow-xs font-bold'
                    : 'bg-white text-[#1D4ED8] shadow-xs font-bold'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
              title="Compact Dense View (5-6 columns)"
            >
              <Grid3X3 className="w-3 h-3" />
              <span>Compact</span>
            </button>
          </div>
        </div>
      )}

      {/* Wallpapers Repeating Grid */}
      {filteredWallpapers.length === 0 ? (
        <div className="vault-panel p-10 text-center flex flex-col items-center justify-center gap-3 my-6">
          <div className="w-12 h-12 rounded-[10px] border border-[#3A3A3C] bg-[#070B14] flex items-center justify-center text-slate-400">
            <Sparkles className="w-6 h-6 text-[#409CFF]" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#F5F5F7]">
              {filterFavouritesOnly
                ? 'No favourites saved yet'
                : 'No wallpapers match your criteria'}
            </h3>
            <p className="text-xs text-slate-400 mt-1 max-w-md">
              {filterFavouritesOnly
                ? 'Click the heart icon on any wallpaper card to save it to your club favourites.'
                : 'Try a different view of the club — or start fresh with your filters.'}
            </p>
          </div>
          <button
            onClick={() => setIsUploadModalOpen(true)}
            className="vault-btn-primary mt-1"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload wallpaper</span>
          </button>
        </div>
      ) : (
        <>
          {/* Wallpaper Thumbnails Grid - Uses dynamic responsive density classes */}
          <div className={gridClasses}>
            {visibleWallpapers.map((wallpaper, idx) => (
              <WallpaperCard
                key={wallpaper.id}
                wallpaper={wallpaper}
                priority={idx === 0 || (batchSize >= 12 && idx < 4)}
                isLcpCandidate={idx === 0}
              />
            ))}
          </div>

          {/* Infinite Scroll Sentinel */}
          <div ref={sentinelRef} className="h-6 w-full pointer-events-none" />

          {/* Show More & Infinite Scroll Controls Area */}
          <div className="mt-8 mb-4 flex flex-col items-center justify-center gap-3">
            {hasMore ? (
              <div className="flex flex-col sm:flex-row items-center gap-3 w-full max-w-md justify-center">
                <button
                  onClick={handleLoadMore}
                  disabled={isLoadingMore}
                  className={`vault-btn !h-10 !px-6 !text-sm font-bold !border-[#0A84FF]/60 hover:!border-[#0A84FF] shadow-lg cursor-pointer flex items-center gap-2.5 transition-all ${
                    theme === 'light' || theme === 'passive'
                      ? 'text-slate-900 hover:!bg-blue-50/80'
                      : 'text-white hover:!bg-[#0A84FF]/20'
                  }`}
                >
                  {isLoadingMore ? (
                    <>
                      <Loader2 className="w-4 h-4 text-[#409CFF] animate-spin" />
                      <span>Loading more wallpapers...</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-4 h-4 text-[#409CFF]" />
                      <span>Show More Wallpapers</span>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-mono ${
                        theme === 'light' || theme === 'passive'
                          ? 'bg-slate-100 text-slate-700 border border-slate-200'
                          : 'bg-white/10 text-slate-300'
                      }`}>
                        {visibleCount} of {filteredWallpapers.length}
                      </span>
                    </>
                  )}
                </button>

                {/* Infinite Scroll Indicator / Manual Activation Toggle */}
                <button
                  onClick={() => setIsInfiniteScrollActive((prev) => !prev)}
                  className={`vault-btn !h-10 !px-3.5 text-xs flex items-center gap-2 transition-all ${
                    isInfiniteScrollActive ? 'vault-btn-active' : ''
                  }`}
                  title={
                    isInfiniteScrollActive
                      ? 'Infinite scroll is active (auto-loads as you scroll)'
                      : 'Click to enable auto-loading as you scroll'
                  }
                >
                  <InfinityIcon
                    className={`w-4 h-4 ${
                      isInfiniteScrollActive ? 'text-[#0A84FF]' : 'text-slate-400'
                    }`}
                  />
                  <span>
                    {isInfiniteScrollActive ? 'Infinite scroll on' : 'Infinite scroll'}
                  </span>
                  {isInfiniteScrollActive && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                </button>
              </div>
            ) : (
              <div className="vault-panel p-4 w-full max-w-lg text-center flex items-center justify-between gap-4">
                <div className="text-left">
                  <p className="text-xs font-semibold text-white">
                    Showing all {filteredWallpapers.length} wallpapers
                  </p>
                  <p className="text-[11px] text-slate-400">
                    You've reached the end of this gallery view.
                  </p>
                </div>
                <button
                  onClick={scrollToTop}
                  className="vault-btn !h-8 !px-3 text-xs flex items-center gap-1.5 shrink-0"
                >
                  <ArrowUp className="w-3.5 h-3.5 text-[#409CFF]" />
                  <span>Back to top</span>
                </button>
              </div>
            )}

            {/* Pagination Progress Summary */}
            <div className="flex items-center gap-2 text-[11px] text-slate-400">
              <span className="w-2 h-2 rounded-full bg-[#0A84FF] inline-block" />
              <span>
                Displaying 4 rows at a time ({Math.min(visibleCount, filteredWallpapers.length)} / {filteredWallpapers.length} wallpapers loaded)
              </span>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
