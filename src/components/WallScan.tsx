import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useApp } from '../context/AppContext';
import {
  searchWallscan,
  testWallhavenApiKey,
  testUnsplashAccessKey,
  testPixabayApiKey,
  WallscanResult,
  getEffectiveSource,
} from '../services/wallscanService';
import {
  downloadWallpapersAsZip,
  downloadSingleWallpaper,
} from '../utils/massDownloader';
import {
  getDownloadHistory,
  getDownloadRecord,
  clearDownloadHistory,
} from '../utils/downloadTracker';
import { trackAnalyticsEvent } from '../utils/analyticsTracker';
import {
  Search,
  CheckSquare,
  Square,
  Download,
  Archive,
  ExternalLink,
  Globe,
  X,
  Sparkles,
  CheckCircle2,
  Loader2,
  Maximize2,
  ArrowRight,
  ShieldCheck,
  Key,
  KeyRound,
  AlertTriangle,
  History,
  Trash2,
  Eye,
  EyeOff,
  Check,
  Bookmark,
  Shuffle,
  Lock,
  User,
} from 'lucide-react';

const QUICK_TAGS = [
  'Space & Nebulae',
  'Fine Art & Paintings',
  'Cyberpunk',
  'Anime',
  'James Webb',
  'Monet',
  'Hokusai',
  'Minimalist',
  'Mountains',
  'AMOLED Dark',
  'Ultrawide',
  'Nature',
];

const AVAILABLE_SOURCES = [
  'Wallhaven',
  'NASA Archive',
  'Art Institute of Chicago',
  'Pixabay',
  'Wikimedia Commons',
  'Unsplash',
  'mydesktop.club',
];

const resolveItemImageUrl = (url: string, source?: string): string => {
  if (!url) return '';
  if (url.startsWith('/') || url.startsWith('blob:') || url.startsWith('data:')) return url;
  if (url.startsWith('/api/proxy-image')) return url;
  if (!url.startsWith('http')) return url;

  // Unsplash images are CDN-accelerated and do not require backend proxying
  if (url.includes('images.unsplash.com')) return url;

  const isPixabay = url.includes('pixabay.com');
  const isArtic = url.includes('artic.edu');
  const isWallhaven = url.includes('w.wallhaven.cc') || url.includes('wallhaven.cc');

  if (
    isPixabay ||
    isArtic ||
    isWallhaven ||
    source === 'Art Institute of Chicago' ||
    source === 'Pixabay'
  ) {
    return `/api/proxy-image?url=${encodeURIComponent(url)}`;
  }
  return url;
};

const getAccurateSourceUrl = (item: WallscanResult): string => {
  const effectiveSource = getEffectiveSource(item);
  const sUrl = (item.sourceUrl || '').trim();
  const fUrl = (item.fullUrl || '').trim();

  if (effectiveSource === 'Unsplash') {
    // For Unsplash items: ensure we NEVER open Wallhaven, Wikimedia, or fake 404 text slugs.
    // Opening fUrl (https://images.unsplash.com/photo-...) opens the pristine high-resolution photo directly.
    if (
      !sUrl ||
      sUrl.includes('wallhaven.cc') ||
      sUrl.includes('wikimedia.org') ||
      sUrl.includes('pixabay.com') ||
      (sUrl.includes('unsplash.com/photos/') && !sUrl.match(/photos\/[a-zA-Z0-9_-]{10,}/))
    ) {
      return fUrl;
    }
    return sUrl;
  }

  if (effectiveSource === 'Wallhaven') {
    if (sUrl && sUrl.includes('wallhaven.cc')) return sUrl;
    return fUrl;
  }

  if (effectiveSource === 'Pixabay') {
    if (sUrl && sUrl.includes('pixabay.com')) return sUrl;
    return resolveItemImageUrl(fUrl, 'Pixabay');
  }

  if (effectiveSource === 'Art Institute of Chicago') {
    if (sUrl && sUrl.includes('artic.edu')) return sUrl;
    return fUrl;
  }

  if (effectiveSource === 'NASA Archive') {
    if (sUrl && sUrl.includes('nasa.gov')) return sUrl;
    return fUrl;
  }

  if (effectiveSource === 'Wikimedia Commons') {
    if (sUrl && sUrl.includes('wikimedia.org')) return sUrl;
    return fUrl;
  }

  return fUrl || sUrl;
};

export const WallScan: React.FC = () => {
  const {
    currentUser,
    showToast,
    wallpapers: clubWallpapers,
    setActiveTab,
    setIsAgeModalOpen,
    collections,
    openAddToCollectionModal,
    theme,
    setIsAuthModalOpen,
    setAuthModalTab,
    isAgeVerified,
  } = useApp();

  // Search parameters
  const [query, setQuery] = useState('');
  const [activeSources, setActiveSources] = useState<string[]>([
    'Wallhaven',
    'NASA Archive',
    'Art Institute of Chicago',
    'Pixabay',
    'Wikimedia Commons',
    'Unsplash',
  ]);
  const [selectedOrientation, setSelectedOrientation] = useState<string>('All');
  const [selectedTier, setSelectedTier] = useState<string>('All');

  // Wallhaven API Key & Purity Filters (SFW / Sketchy / NSFW)
  const [wallhavenApiKey, setWallhavenApiKey] = useState<string>(() => {
    try {
      const stored = localStorage.getItem('wallhaven_api_key');
      if (stored === '__DISABLED__') return '';
      if (stored && stored.trim()) return stored.trim();
      const envKey = (import.meta as any).env?.VITE_WALLHAVEN_API_KEY;
      return envKey ? envKey.trim() : '';
    } catch {
      return '';
    }
  });
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(wallhavenApiKey);
  const [showApiKeyText, setShowApiKeyText] = useState(false);
  const [isTestingApiKey, setIsTestingApiKey] = useState(false);
  const [apiKeyFeedback, setApiKeyFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [wallhavenKeyStatus, setWallhavenKeyStatus] = useState<'valid' | 'invalid' | 'unknown'>('unknown');
  const [wallhavenKeyStatusMsg, setWallhavenKeyStatusMsg] = useState<string>('');

  // Unsplash Access Key State
  const [unsplashAccessKey, setUnsplashAccessKey] = useState<string>(() => {
    try {
      const stored = localStorage.getItem('unsplash_access_key');
      if (stored === '__DISABLED__') return '';
      if (stored && stored.trim()) return stored.trim();
      const envKey = (import.meta as any).env?.VITE_UNSPLASH_ACCESS_KEY;
      return envKey ? envKey.trim() : '';
    } catch {
      return '';
    }
  });
  const [unsplashKeyInput, setUnsplashKeyInput] = useState(unsplashAccessKey);
  const [showUnsplashKeyText, setShowUnsplashKeyText] = useState(false);
  const [isTestingUnsplashKey, setIsTestingUnsplashKey] = useState(false);
  const [unsplashKeyFeedback, setUnsplashKeyFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Pixabay API Key State
  const [pixabayApiKey, setPixabayApiKey] = useState<string>(() => {
    try {
      const stored = localStorage.getItem('pixabay_api_key');
      if (stored === '__DISABLED__') return '';
      if (stored && stored.trim()) return stored.trim();
      const envKey = (import.meta as any).env?.VITE_PIXABAY_API_KEY;
      return envKey ? envKey.trim() : '';
    } catch {
      return '';
    }
  });
  const [pixabayKeyInput, setPixabayKeyInput] = useState(pixabayApiKey);
  const [showPixabayKeyText, setShowPixabayKeyText] = useState(false);
  const [isTestingPixabayKey, setIsTestingPixabayKey] = useState(false);
  const [pixabayKeyFeedback, setPixabayKeyFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [activeKeyTab, setActiveKeyTab] = useState<'wallhaven' | 'pixabay' | 'unsplash'>('wallhaven');

  // Listen to live key status events from Wallhaven service
  useEffect(() => {
    const handleStatus = (e: any) => {
      if (e.detail?.status === 'invalid') {
        setWallhavenKeyStatus('invalid');
        setWallhavenKeyStatusMsg(e.detail.message || 'Key rejected (401 Unauthorized)');
      } else if (e.detail?.status === 'valid') {
        setWallhavenKeyStatus('valid');
        setWallhavenKeyStatusMsg('');
      }
    };
    window.addEventListener('wallhaven-key-status', handleStatus);
    return () => window.removeEventListener('wallhaven-key-status', handleStatus);
  }, []);

  // 3-way Purity filters
  const [puritySfw, setPuritySfw] = useState<boolean>(true);
  const [puritySketchy, setPuritySketchy] = useState<boolean>(true);
  const [purityNsfw, setPurityNsfw] = useState<boolean>(false);

  // Results & Loading
  const [results, setResults] = useState<WallscanResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Mass Selection State
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Download Progress State
  const [isDownloadingZip, setIsDownloadingZip] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadStatusText, setDownloadStatusText] = useState('');

  // Re-download and History Control
  const [allowRedownload, setAllowRedownload] = useState<boolean>(false);
  const [downloadFilter, setDownloadFilter] = useState<'all' | 'new' | 'downloaded'>('all');
  const [historyChangeTick, setHistoryChangeTick] = useState<number>(0);
  const [reDownloadTarget, setReDownloadTarget] = useState<WallscanResult | null>(null);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState<boolean>(false);

  // Preview Modal
  const [previewItem, setPreviewItem] = useState<WallscanResult | null>(null);

  // Listen to download changes across the application
  useEffect(() => {
    const handleHistoryChange = () => {
      setHistoryChangeTick((t) => t + 1);
    };
    window.addEventListener('wallscan-downloads-changed', handleHistoryChange);
    return () => {
      window.removeEventListener('wallscan-downloads-changed', handleHistoryChange);
    };
  }, []);

  // Compute downloaded items map
  const downloadHistory = useMemo(() => {
    return getDownloadHistory(currentUser?.id);
  }, [currentUser?.id, historyChangeTick]);

  const downloadedCountTotal = useMemo(() => {
    return Object.keys(downloadHistory).length;
  }, [downloadHistory]);

  const checkIsDownloaded = (id: string): boolean => {
    return Boolean(downloadHistory[id]);
  };

  // Pagination & Batch Rotation (15 images per search, rotate to different images on repeat)
  const [currentPage, setCurrentPage] = useState<number>(1);
  const lastSearchTermRef = useRef<string>('');
  const lastFiltersRef = useRef<string>('');
  const pendingNsfwEnableRef = useRef<boolean>(false);

  // Auto-enable NSFW once user completes age verification modal
  useEffect(() => {
    if (isAgeVerified && pendingNsfwEnableRef.current) {
      pendingNsfwEnableRef.current = false;
      setPurityNsfw(true);
    }
  }, [isAgeVerified]);

  // Perform search across Wallhaven, Unsplash, Wikimedia, and club
  const performSearch = async (overrideQuery?: string, explicitPage?: number, randomize?: boolean) => {
    setIsLoading(true);
    const searchQ = overrideQuery !== undefined ? overrideQuery : query;
    const cleanQ = searchQ.trim().toLowerCase();
    const filterKey = `${activeSources.slice().sort().join(',')}|${selectedOrientation}|${selectedTier}|${puritySfw ? 1 : 0}${puritySketchy ? 1 : 0}${purityNsfw ? 1 : 0}`;
    const shouldRandomize = randomize || !cleanQ;

    // Determine target page:
    let targetPage = explicitPage;
    if (targetPage === undefined) {
      if (lastSearchTermRef.current === cleanQ && lastFiltersRef.current === filterKey) {
        targetPage = currentPage + 1;
      } else {
        targetPage = 1;
      }
    }

    lastSearchTermRef.current = cleanQ;
    lastFiltersRef.current = filterKey;
    setCurrentPage(targetPage);

    try {
      let items = await searchWallscan({
        query: searchQ,
        sources: activeSources,
        orientation: selectedOrientation,
        tier: selectedTier,
        puritySfw,
        puritySketchy,
        purityNsfw,
        wallhavenApiKey,
        unsplashAccessKey,
        pixabayApiKey,
        page: targetPage,
        limit: 16,
        randomize: shouldRandomize,
      });

      // If mydesktop.club is checked, also blend matching items from the internal club gallery
      if (activeSources.includes('mydesktop.club')) {
        let matchingClub = clubWallpapers.filter((w) => {
          if (searchQ.trim()) {
            const q = searchQ.toLowerCase().trim();
            const inTitle = w.title.toLowerCase().includes(q);
            const inTags = w.tags?.some((t) => t.toLowerCase().includes(q));
            if (!inTitle && !inTags) return false;
          }
          if (selectedOrientation !== 'All' && w.orientation !== selectedOrientation) return false;
          if (selectedTier !== 'All' && w.resolution_tier !== selectedTier) return false;

          // Check purity for club item
          if (w.is_nsfw && !purityNsfw) return false;
          if (!w.is_nsfw && !puritySfw) return false;

          return true;
        });

        // Rotate or shuffle club matches
        let rotatedClub = matchingClub;
        if (matchingClub.length > 0) {
          if (shouldRandomize) {
            rotatedClub = [...matchingClub].sort(() => Math.random() - 0.5);
          } else {
            const clubOffset = ((targetPage - 1) * 16) % matchingClub.length;
            rotatedClub = [
              ...matchingClub.slice(clubOffset),
              ...matchingClub.slice(0, clubOffset),
            ];
          }
        }

        const clubMatches: WallscanResult[] = rotatedClub.map((w) => ({
          id: `club-${w.id}`,
          title: w.title,
          source: 'mydesktop.club' as const,
          sourceUrl: w.url,
          thumbnailUrl: w.thumbnail || w.url,
          fullUrl: w.url,
          width: w.width,
          height: w.height,
          resolution: `${w.width}×${w.height}`,
          tier: (w.resolution_tier as any) || '4K',
          orientation: (w.orientation as any) || 'Landscape',
          fileSizeMb: w.file_size || 5.0,
          fileFormat: 'JPG',
          author: w.uploader_name || 'Bricktop',
          tags: w.tags || ['club'],
          purity: (w.is_nsfw ? 'nsfw' : 'sfw') as any,
          isNsfw: w.is_nsfw,
        }));

        items = [...clubMatches, ...items];
      }

      // If randomizing or on blank search, shuffle the combined pool so every opening is unique
      if (shouldRandomize && items.length > 1) {
        for (let i = items.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const temp = items[i];
          items[i] = items[j];
          items[j] = temp;
        }
      }

      // Strictly limit to 16 wallpapers in each search to perfectly fill the 4-column grid
      const final16 = items.slice(0, 16);
      setResults(final16);

      // Toast when user searches again to confirm different batch
      if (targetPage > 1 && !randomize) {
        showToast({
          type: 'info',
          title: `WallScan Batch #${targetPage}`,
          message: `Showing 16 different wallpapers for "${searchQ || 'all'}"`,
        });
      }
    } catch (e) {
      console.error('WallScan search failed:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleShuffle = () => {
    if (!currentUser) {
      setAuthModalTab('signup');
      setIsAuthModalOpen(true);
      showToast({
        type: 'info',
        title: 'Members Only Feature',
        message: 'Sign in or join the club to explore fresh randomized wallpapers.',
      });
      return;
    }
    // Generate random batch page between 1 and 20 with randomize flag
    const randPage = Math.floor(Math.random() * 20) + 1;
    trackAnalyticsEvent({
      eventType: 'wallscan_search',
      targetLabel: query.trim() || 'surprise_mix',
      meta: { mode: 'shuffle', sources: activeSources },
    });
    performSearch(query, randPage, true);
    showToast({
      type: 'info',
      title: 'Surprise Mix Loaded',
      message: 'Randomized 16 fresh wallpapers from Wallhaven, Unsplash, Wikimedia & Club.',
    });
  };

  useEffect(() => {
    performSearch(query, 1);
  }, [
    activeSources,
    selectedOrientation,
    selectedTier,
    puritySfw,
    puritySketchy,
    purityNsfw,
    wallhavenApiKey,
    unsplashAccessKey,
    pixabayApiKey,
  ]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      setAuthModalTab('signup');
      setIsAuthModalOpen(true);
      showToast({
        type: 'info',
        title: 'Members Only Feature',
        message: 'Sign in or join the club to search across WallScan sources.',
      });
      return;
    }
    if (query.trim()) {
      trackAnalyticsEvent({
        eventType: 'wallscan_search',
        targetLabel: query.trim().slice(0, 120),
        meta: { mode: 'query', sources: activeSources },
      });
    }
    performSearch();
  };

  const handleQuickTag = (tag: string) => {
    if (!currentUser) {
      setAuthModalTab('signup');
      setIsAuthModalOpen(true);
      showToast({
        type: 'info',
        title: 'Members Only Feature',
        message: 'Sign in or join the club to search wallpapers by tag.',
      });
      return;
    }
    trackAnalyticsEvent({
      eventType: 'wallscan_search',
      targetLabel: tag.slice(0, 120),
      meta: { mode: 'tag', sources: activeSources },
    });
    const isSameTag = query.toLowerCase().trim() === tag.toLowerCase().trim();
    setQuery(tag);
    if (isSameTag) {
      performSearch(tag, currentPage + 1);
    } else {
      performSearch(tag, 1);
    }
  };

  const toggleSource = (source: string) => {
    setActiveSources((prev) => {
      if (prev.includes(source)) {
        if (prev.length === 1) return prev;
        return prev.filter((s) => s !== source);
      } else {
        return [...prev, source];
      }
    });
  };

  // Purity filter toggles
  const handleTogglePuritySfw = () => {
    if (puritySfw && !puritySketchy && !purityNsfw) {
      showToast({ type: 'warning', title: 'Filter Requirement', message: 'At least one purity filter must remain active.' });
      return;
    }
    setPuritySfw(!puritySfw);
  };

  const handleTogglePuritySketchy = () => {
    if (puritySketchy && !puritySfw && !purityNsfw) {
      showToast({ type: 'warning', title: 'Filter Requirement', message: 'At least one purity filter must remain active.' });
      return;
    }
    setPuritySketchy(!puritySketchy);
  };

  const handleTogglePurityNsfw = () => {
    const nextVal = !purityNsfw;
    if (nextVal) {
      // Check for age verification first
      if (!isAgeVerified) {
        pendingNsfwEnableRef.current = true;
        setIsAgeModalOpen(true);
        return;
      }

      // Check if Wallhaven is the only source and lacks a key
      if (activeSources.includes('Wallhaven') && !wallhavenApiKey.trim()) {
        if (activeSources.length === 1) {
          showToast({
            type: 'warning',
            title: 'Wallhaven API Key Required',
            message: 'Wallhaven strictly requires an API key to view NSFW (18+) wallpapers. Add your key or enable Club.',
          });
          setApiKeyInput(wallhavenApiKey);
          setIsApiKeyModalOpen(true);
        } else {
          showToast({
            type: 'info',
            title: '18+ NSFW Active',
            message: 'Viewing adult & mature wallpapers from Club. (Wallhaven requires an API key for NSFW results).',
          });
        }
      }
    } else {
      if (!puritySfw && !puritySketchy) {
        showToast({ type: 'warning', title: 'Filter Requirement', message: 'At least one purity filter must remain active.' });
        return;
      }
    }
    setPurityNsfw(nextVal);
  };

  // API Key Save, Public Mode & Test
  const handleSaveApiKey = async () => {
    setIsTestingApiKey(true);
    setApiKeyFeedback(null);
    const clean = apiKeyInput.trim();

    if (!clean) {
      localStorage.setItem('wallhaven_api_key', '__DISABLED__');
      setWallhavenApiKey('');
      setWallhavenKeyStatus('unknown');
      setIsTestingApiKey(false);
      setApiKeyFeedback({ type: 'success', message: 'API key cleared. Reverted to anonymous public access.' });
      showToast({ type: 'info', title: 'Public Mode Active', message: 'Wallhaven public search is active.' });
      return;
    }

    const testRes = await testWallhavenApiKey(clean);
    setIsTestingApiKey(false);

    if (testRes.valid) {
      localStorage.setItem('wallhaven_api_key', clean);
      setWallhavenApiKey(clean);
      setWallhavenKeyStatus('valid');
      setApiKeyFeedback({ type: 'success', message: testRes.message });
      showToast({ type: 'success', title: 'Wallhaven Connected', message: testRes.message });
      setTimeout(() => setIsApiKeyModalOpen(false), 1200);
    } else {
      setApiKeyFeedback({ type: 'error', message: testRes.message });
    }
  };

  const handleUsePublicMode = () => {
    localStorage.setItem('wallhaven_api_key', '__DISABLED__');
    setWallhavenApiKey('');
    setApiKeyInput('');
    setWallhavenKeyStatus('unknown');
    setApiKeyFeedback({ type: 'success', message: 'Switched to free public Wallhaven mode.' });
    showToast({ type: 'info', title: 'Public Mode Active', message: 'Wallhaven public search is active.' });
    setTimeout(() => setIsApiKeyModalOpen(false), 600);
  };

  const handleSaveUnsplashKey = async () => {
    setIsTestingUnsplashKey(true);
    setUnsplashKeyFeedback(null);
    const clean = unsplashKeyInput.trim();

    if (!clean) {
      localStorage.setItem('unsplash_access_key', '__DISABLED__');
      setUnsplashAccessKey('');
      setIsTestingUnsplashKey(false);
      setUnsplashKeyFeedback({ type: 'success', message: 'API key cleared. Reverted to built-in high-res Unsplash engine.' });
      showToast({ type: 'info', title: 'Default Engine Active', message: 'WallScan built-in Unsplash search is active.' });
      return;
    }

    const testRes = await testUnsplashAccessKey(clean);
    setIsTestingUnsplashKey(false);

    if (testRes.valid) {
      localStorage.setItem('unsplash_access_key', clean);
      setUnsplashAccessKey(clean);
      setUnsplashKeyFeedback({ type: 'success', message: testRes.message });
      showToast({ type: 'success', title: 'Unsplash Connected', message: testRes.message });
      setTimeout(() => setIsApiKeyModalOpen(false), 1200);
    } else {
      setUnsplashKeyFeedback({ type: 'error', message: testRes.message });
    }
  };

  const handleUseDefaultUnsplashEngine = () => {
    localStorage.setItem('unsplash_access_key', '__DISABLED__');
    setUnsplashAccessKey('');
    setUnsplashKeyInput('');
    setUnsplashKeyFeedback({ type: 'success', message: 'Switched to built-in zero-key Unsplash engine.' });
    showToast({ type: 'info', title: 'Default Engine Active', message: 'WallScan built-in Unsplash search is active.' });
    setTimeout(() => setIsApiKeyModalOpen(false), 600);
  };

  const handleSavePixabayKey = async () => {
    setIsTestingPixabayKey(true);
    setPixabayKeyFeedback(null);
    const clean = pixabayKeyInput.trim();

    if (!clean) {
      localStorage.setItem('pixabay_api_key', '__DISABLED__');
      setPixabayApiKey('');
      setIsTestingPixabayKey(false);
      setPixabayKeyFeedback({ type: 'success', message: 'Pixabay API key cleared.' });
      showToast({ type: 'info', title: 'Pixabay Key Cleared', message: 'Pixabay API key removed.' });
      return;
    }

    const testRes = await testPixabayApiKey(clean);
    setIsTestingPixabayKey(false);

    if (testRes.valid) {
      localStorage.setItem('pixabay_api_key', clean);
      setPixabayApiKey(clean);
      setPixabayKeyFeedback({ type: 'success', message: testRes.message });
      showToast({ type: 'success', title: 'Pixabay Connected', message: testRes.message });
      setTimeout(() => setIsApiKeyModalOpen(false), 1200);
    } else {
      setPixabayKeyFeedback({ type: 'error', message: testRes.message });
    }
  };

  // Filtered Results based on Download Status
  const displayedResults = useMemo(() => {
    if (downloadFilter === 'new') {
      return results.filter((r) => !checkIsDownloaded(r.id));
    }
    if (downloadFilter === 'downloaded') {
      return results.filter((r) => checkIsDownloaded(r.id));
    }
    return results;
  }, [results, downloadFilter, downloadHistory]);

  const newResultsCount = useMemo(() => {
    return results.filter((r) => !checkIsDownloaded(r.id)).length;
  }, [results, downloadHistory]);

  const downloadedInResultsCount = useMemo(() => {
    return results.filter((r) => checkIsDownloaded(r.id)).length;
  }, [results, downloadHistory]);

  // Mass Selection Handlers
  const toggleSelect = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!currentUser) {
      setAuthModalTab('signup');
      setIsAuthModalOpen(true);
      showToast({
        type: 'info',
        title: 'Members Only Feature',
        message: 'Sign in or join the club to select and batch-download wallpapers.',
      });
      return;
    }
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    if (!currentUser) {
      setAuthModalTab('signup');
      setIsAuthModalOpen(true);
      showToast({
        type: 'info',
        title: 'Members Only Feature',
        message: 'Sign in or join the club to select and batch-download wallpapers.',
      });
      return;
    }
    if (!allowRedownload) {
      // Prevent selecting already downloaded wallpapers
      const newOnly = displayedResults.filter((r) => !checkIsDownloaded(r.id));
      const skippedCount = displayedResults.length - newOnly.length;
      setSelectedIds(new Set(newOnly.map((r) => r.id)));

      if (skippedCount > 0) {
        showToast({
          type: 'info',
          title: `Selected ${newOnly.length} New Wallpapers`,
          message: `${skippedCount} previously downloaded images were skipped. Turn on "Allow re-downloading" to include them.`,
        });
      }
    } else {
      const all = new Set(displayedResults.map((r) => r.id));
      setSelectedIds(all);
    }
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
  };

  const selectedWallpapers = useMemo(() => {
    return results.filter((r) => selectedIds.has(r.id));
  }, [results, selectedIds]);

  // Partition selected wallpapers into new vs previously downloaded
  const { newSelectedWallpapers, alreadyDownloadedSelectedWallpapers } = useMemo(() => {
    const fresh: WallscanResult[] = [];
    const prev: WallscanResult[] = [];
    for (const w of selectedWallpapers) {
      if (checkIsDownloaded(w.id)) {
        prev.push(w);
      } else {
        fresh.push(w);
      }
    }
    return { newSelectedWallpapers: fresh, alreadyDownloadedSelectedWallpapers: prev };
  }, [selectedWallpapers, downloadHistory]);

  // The actual batch to download depends on allowRedownload
  const effectiveBatchToDownload = useMemo(() => {
    if (allowRedownload) {
      return selectedWallpapers;
    }
    return newSelectedWallpapers;
  }, [allowRedownload, selectedWallpapers, newSelectedWallpapers]);

  const totalSelectedSizeMb = useMemo(() => {
    return effectiveBatchToDownload
      .reduce((sum, w) => sum + (w.fileSizeMb || 5.0), 0)
      .toFixed(1);
  }, [effectiveBatchToDownload]);

  // Mass Download Handlers
  const handleDownloadZip = async () => {
    if (!currentUser) {
      setAuthModalTab('signup');
      setIsAuthModalOpen(true);
      showToast({
        type: 'info',
        title: 'Members Only Feature',
        message: 'Sign in or join the club to batch-download wallpapers.',
      });
      return;
    }
    if (effectiveBatchToDownload.length === 0) {
      if (selectedWallpapers.length > 0 && !allowRedownload) {
        showToast({
          type: 'warning',
          title: 'Already Downloaded',
          message: 'All selected wallpapers have already been downloaded. Turn on "Allow re-downloading" to re-download them.',
        });
      }
      return;
    }

    setIsDownloadingZip(true);
    setDownloadProgress(5);
    setDownloadStatusText(`Packaging ${effectiveBatchToDownload.length} wallpapers...`);

    try {
      await downloadWallpapersAsZip(
        effectiveBatchToDownload,
        (percent, fileName) => {
          setDownloadProgress(percent);
          setDownloadStatusText(fileName);
        },
        currentUser?.id
      );

      const skippedCount = selectedWallpapers.length - effectiveBatchToDownload.length;
      trackAnalyticsEvent({
        eventType: 'wallscan_download',
        targetLabel: `ZIP Batch (${effectiveBatchToDownload.length} files)`,
        meta: { count: effectiveBatchToDownload.length, mode: 'zip' },
      });
      showToast({
        type: 'success',
        title: 'ZIP Download Complete',
        message: `Packed ${effectiveBatchToDownload.length} wallpapers (${totalSelectedSizeMb} MB).${
          skippedCount > 0 ? ` (${skippedCount} already downloaded skipped)` : ''
        }`,
      });
      clearSelection();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Download failed',
        message: 'Could not complete the archive package.',
      });
    } finally {
      setIsDownloadingZip(false);
      setDownloadProgress(0);
      setDownloadStatusText('');
    }
  };

  // Single Wallpaper Download Guard
  const handleSingleWallpaperDownloadClick = (item: WallscanResult, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentUser) {
      setAuthModalTab('signup');
      setIsAuthModalOpen(true);
      showToast({
        type: 'info',
        title: 'Members Only Feature',
        message: 'Sign in or join the club to download high-resolution wallpapers.',
      });
      return;
    }
    const isDownloaded = checkIsDownloaded(item.id);

    if (isDownloaded && !allowRedownload) {
      // Prevent automatic duplicate download; prompt user for confirmation
      setReDownloadTarget(item);
    } else {
      // Download directly and record in history
      downloadSingleWallpaper(item, currentUser?.id);
      trackAnalyticsEvent({
        eventType: 'wallscan_download',
        targetId: item.id,
        targetLabel: item.title,
        meta: { source: item.source, mode: 'single' },
      });
      showToast({
        type: 'success',
        title: 'Downloading Wallpaper',
        message: item.title,
      });
    }
  };

  const handleConfirmReDownload = () => {
    if (!reDownloadTarget) return;
    downloadSingleWallpaper(reDownloadTarget, currentUser?.id);
    trackAnalyticsEvent({
      eventType: 'wallscan_download',
      targetId: reDownloadTarget.id,
      targetLabel: reDownloadTarget.title,
      meta: { source: reDownloadTarget.source, mode: 'redownload' },
    });
    showToast({
      type: 'success',
      title: 'Re-downloading Wallpaper',
      message: reDownloadTarget.title,
    });
    setReDownloadTarget(null);
  };

  return (
    <div className="w-full space-y-6 pb-28">
      {/* Subdomain Switcher & Header Bar */}
      <div className="w-full vault-card rounded-[10px] p-4 sm:p-6 border border-[#0A84FF]/30 bg-gradient-to-r from-[#06142e] via-[#081838] to-[#06142e] shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-[6px] text-[11px] font-bold bg-[#0A84FF]/25 text-[#409CFF] border border-[#0A84FF]/40 font-mono flex items-center gap-1.5">
                <Globe className="w-3 h-3 text-[#409CFF]" />
                wallscan.mydesktop.club
              </span>
              <span className="px-2 py-0.5 rounded-[6px] text-[10px] font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                Live Sub-Domain Service
              </span>
              {wallhavenKeyStatus === 'invalid' ? (
                <button
                  type="button"
                  onClick={() => {
                    setApiKeyInput(wallhavenApiKey);
                    setIsApiKeyModalOpen(true);
                  }}
                  className="px-2 py-0.5 rounded-[6px] text-[10px] font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/40 flex items-center gap-1 cursor-pointer hover:bg-rose-500/30 transition-all"
                  title="Wallhaven rejected this API key (401 Unauthorized). Operating in public mode. Click to edit."
                >
                  <AlertTriangle className="w-3 h-3 text-rose-400" />
                  <span>Wallhaven Key 401 (Public Mode Active)</span>
                </button>
              ) : wallhavenApiKey && wallhavenKeyStatus === 'valid' ? (
                <button
                  type="button"
                  onClick={() => {
                    setApiKeyInput(wallhavenApiKey);
                    setIsApiKeyModalOpen(true);
                  }}
                  className="px-2 py-0.5 rounded-[6px] text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1 cursor-pointer hover:bg-emerald-500/25 transition-all"
                  title="Click to view or edit your Wallhaven API key"
                >
                  <Key className="w-3 h-3 text-emerald-400" />
                  <span>Wallhaven API Active (18+ Unlocked)</span>
                </button>
              ) : wallhavenApiKey ? (
                <button
                  type="button"
                  onClick={() => {
                    setApiKeyInput(wallhavenApiKey);
                    setIsApiKeyModalOpen(true);
                  }}
                  className="px-2 py-0.5 rounded-[6px] text-[10px] font-semibold bg-blue-500/15 text-blue-300 border border-blue-500/30 flex items-center gap-1 cursor-pointer hover:bg-blue-500/25 transition-all"
                  title="Click to test or configure Wallhaven API key"
                >
                  <Key className="w-3 h-3 text-blue-400" />
                  <span>Wallhaven Key Active</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setApiKeyInput('');
                    setIsApiKeyModalOpen(true);
                  }}
                  className="px-2 py-0.5 rounded-[6px] text-[10px] font-semibold bg-slate-800 text-slate-300 border border-white/10 flex items-center gap-1 cursor-pointer hover:bg-slate-700 transition-all"
                  title="Operating in public Wallhaven mode. Click to add personal key for 18+ NSFW and custom settings."
                >
                  <Key className="w-3 h-3 text-slate-400" />
                  <span>Wallhaven Public Mode</span>
                </button>
              )}
            </div>

            <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2.5 ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
              <span>WallScan</span>
              <span className={`text-xs font-normal px-2 py-0.5 rounded-[6px] ${(theme === 'light' || theme === 'passive') ? 'bg-slate-200/70 text-slate-700' : 'bg-white/10 text-slate-300'}`}>
                Universal Wallpaper Scanner
              </span>
            </h1>

            <p className={`text-xs sm:text-sm max-w-2xl leading-relaxed ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-300'}`}>
              Scan high-resolution wallpapers across <strong>Wallhaven</strong>, <strong>Pixabay</strong>, <strong>NASA Archive</strong>, <strong>Art Institute of Chicago</strong>, <strong>Wikimedia Commons</strong>, and <strong>Unsplash</strong>. Multi-select wallpapers to batch download en masse with duplicate prevention and customizable purity filters.
            </p>
          </div>

          {/* Quick Actions in Header */}
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              onClick={() => {
                setApiKeyInput(wallhavenApiKey);
                setUnsplashKeyInput(unsplashAccessKey);
                setPixabayKeyInput(pixabayApiKey);
                setIsApiKeyModalOpen(true);
              }}
              className={`vault-btn !h-9 text-xs flex items-center gap-1.5 cursor-pointer ${(theme === 'light' || theme === 'passive') ? 'text-slate-800 hover:text-blue-600' : 'text-slate-200 hover:text-white'}`}
              title="Manage Wallhaven, Pixabay, and Unsplash API Keys"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#0A84FF]" />
              <span>
                API Keys{' '}
                {unsplashAccessKey || wallhavenApiKey || pixabayApiKey
                  ? '• Connected'
                  : ''}
              </span>
            </button>

            {downloadedCountTotal > 0 && (
              <button
                onClick={() => setIsHistoryModalOpen(true)}
                className={`vault-btn !h-9 text-xs flex items-center gap-1.5 cursor-pointer ${(theme === 'light' || theme === 'passive') ? 'text-slate-800 hover:text-purple-700' : 'text-slate-200 hover:text-white'}`}
                title="View your download history"
              >
                <History className="w-3.5 h-3.5 text-purple-500" />
                <span>History ({downloadedCountTotal})</span>
              </button>
            )}

            <button
              onClick={() => setActiveTab('gallery')}
              className={`vault-btn !h-9 text-xs flex items-center gap-1.5 cursor-pointer ${(theme === 'light' || theme === 'passive') ? 'text-slate-800 hover:text-blue-600' : 'text-slate-200 hover:text-white'}`}
            >
              <span>Back to Club Gallery</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#0A84FF]" />
            </button>
          </div>
        </div>

        {/* Non-Member Preview Banner */}
        {!currentUser && (
          <div className={`mt-4 p-4 rounded-[14px] border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-md ${
            (theme === 'light' || theme === 'passive')
              ? 'bg-blue-50/90 border-blue-200 text-blue-950'
              : 'bg-[#0A84FF]/10 border-[#0A84FF]/30 text-blue-100'
          }`}>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#0A84FF]/20 border border-[#0A84FF]/40 flex items-center justify-center text-[#0A84FF] shrink-0">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold flex items-center gap-2">
                  <span>WallScan Preview Mode</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-semibold ${
                    (theme === 'light' || theme === 'passive') ? 'bg-blue-100 text-blue-800' : 'bg-blue-500/20 text-blue-300'
                  }`}>
                    Members Only Scanner
                  </span>
                </div>
                <div className={`text-xs mt-0.5 ${(theme === 'light' || theme === 'passive') ? 'text-blue-800' : 'text-blue-200/80'}`}>
                  Non-members can browse the scanner layout and preview results. Sign in or create an account to search across engines, customize filters, and batch download wallpapers.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setAuthModalTab('signup');
                setIsAuthModalOpen(true);
              }}
              className="px-4 py-2 rounded-[8px] bg-[#0A84FF] hover:bg-blue-600 text-white text-xs font-bold shrink-0 shadow-md transition-colors cursor-pointer"
            >
              Sign In / Join Free
            </button>
          </div>
        )}

        {/* Search Engine Form */}
        <form onSubmit={handleSearchSubmit} className="mt-5 space-y-3">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by topic, style, tag, game, movie, or author (e.g. Cyberpunk 4K, Deep Space, AMOLED, Tokyo rain)..."
              className={`vault-input w-full pl-12 pr-[215px] sm:pr-[280px] py-3 text-sm rounded-[10px] shadow-inner ${(theme === 'light' || theme === 'passive') ? 'text-slate-900 placeholder:text-slate-400 bg-white' : 'text-white placeholder:text-slate-400'}`}
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  performSearch('', 1, true);
                }}
                className={`absolute right-[205px] sm:right-[265px] top-1/2 -translate-y-1/2 p-1 cursor-pointer ${(theme === 'light' || theme === 'passive') ? 'text-slate-500 hover:text-slate-900' : 'text-slate-400 hover:text-white'}`}
                title="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1 sm:gap-1.5">
              <button
                type="button"
                onClick={handleShuffle}
                className={`px-2 sm:px-2.5 py-1.5 rounded-[6px] text-[11px] font-semibold border flex items-center gap-1 cursor-pointer transition-all ${
                  (theme === 'light' || theme === 'passive')
                    ? 'bg-purple-100 hover:bg-purple-200 text-purple-900 border-purple-300'
                    : 'bg-purple-500/15 hover:bg-purple-500/25 text-purple-200 hover:text-white border-purple-500/30'
                }`}
                title="Shuffle & load 16 random wallpapers from all sources"
              >
                <Shuffle className="w-3 h-3 text-purple-600" />
                <span className="hidden sm:inline">Surprise Me</span>
                <span className="sm:hidden">Mix</span>
              </button>
              <button
                type="button"
                onClick={() => performSearch(query, currentPage + 1)}
                className={`px-2 sm:px-2.5 py-1.5 rounded-[6px] text-[11px] font-semibold border flex items-center gap-1 cursor-pointer transition-all ${
                  (theme === 'light' || theme === 'passive')
                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 hover:text-slate-900 border-slate-300'
                    : 'bg-white/10 hover:bg-white/15 text-slate-200 hover:text-white border-white/10'
                }`}
                title="Rotate to 16 different wallpapers for this search"
              >
                <Sparkles className="w-3 h-3 text-amber-500" />
                <span>Next 16</span>
              </button>
              <button
                type="submit"
                className="vault-btn-primary !h-8.5 px-3 sm:px-3.5 text-xs font-bold cursor-pointer flex items-center gap-1"
                title="Scan wallpapers"
              >
                {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Scan'}
              </button>
            </div>
          </div>

          {/* Batch Status & Differentiation Info */}
          <div className={`flex items-center justify-between text-[11px] px-1 ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'}`}>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span className={`font-medium ${(theme === 'light' || theme === 'passive') ? 'text-slate-800' : 'text-slate-300'}`}>16 images per search (4×4 grid)</span>
              <span className={(theme === 'light' || theme === 'passive') ? 'text-slate-400' : 'text-slate-500'}>•</span>
              <span className="text-[#0A84FF] font-semibold">Batch #{currentPage}</span>
              <span className={`hidden sm:inline ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-500'}`}>— Searching the same term again automatically loads 16 different wallpapers</span>
            </div>
            {currentPage > 1 && (
              <button
                type="button"
                onClick={() => performSearch(query, 1)}
                className="text-[#0A84FF] hover:underline font-medium cursor-pointer"
              >
                Reset to 1st 16
              </button>
            )}
          </div>

          {/* Quick Tag Recommendations */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar">
            <span className={`text-[11px] font-bold uppercase tracking-wider shrink-0 mr-1 flex items-center gap-1 ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'}`}>
              <Sparkles className="w-3 h-3 text-amber-500" /> Quick tags:
            </span>
            {QUICK_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => handleQuickTag(tag)}
                className={`px-2.5 py-1 rounded-[6px] text-xs font-medium transition-all shrink-0 cursor-pointer ${
                  query.toLowerCase() === tag.toLowerCase()
                    ? 'bg-[#0A84FF] text-white font-bold shadow-md shadow-[#0A84FF]/30'
                    : (theme === 'light' || theme === 'passive')
                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 border border-slate-300'
                    : 'bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/5'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>

          {/* Sources, Wallhaven 3 Purity Filters, and Resolutions Bar */}
          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
            {/* Left: Sources & Purity Toggles */}
            <div className="flex items-center gap-4 flex-wrap">
              {/* Source selectors */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={`font-semibold text-[11px] ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'}`}>Sources:</span>
                {AVAILABLE_SOURCES.map((source) => {
                  const active = activeSources.includes(source);
                  return (
                    <button
                      key={source}
                      type="button"
                      onClick={() => toggleSource(source)}
                      className={`px-2.5 py-1 rounded-[6px] text-[11px] font-medium border flex items-center gap-1.5 cursor-pointer transition-all ${
                        active
                          ? (theme === 'light' || theme === 'passive')
                            ? 'bg-blue-50 border-blue-500 text-blue-700 font-bold shadow-xs'
                            : 'bg-[#0A84FF]/20 border-[#0A84FF] text-white shadow-sm'
                          : (theme === 'light' || theme === 'passive')
                          ? 'bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-900'
                          : 'bg-white/5 border-white/10 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-[#0A84FF]' : 'bg-slate-400'}`} />
                      <span>{source}</span>
                    </button>
                  );
                })}
              </div>

              {/* Wallhaven 3-Way Purity Filter: SFW / Sketchy / NSFW */}
              <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] border ${
                (theme === 'light' || theme === 'passive') ? 'bg-slate-100 border-slate-300' : 'bg-black/40 border-white/10'
              }`}>
                <span className={`font-semibold text-[11px] flex items-center gap-1 ${(theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-400'}`}>
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
                  <span>Purity:</span>
                </span>

                {/* SFW Filter Button */}
                <button
                  type="button"
                  onClick={handleTogglePuritySfw}
                  className={`px-2 py-0.5 rounded-[5px] text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                    puritySfw
                      ? (theme === 'light' || theme === 'passive')
                        ? 'bg-emerald-100 border-emerald-500 text-emerald-800 shadow-xs'
                        : 'bg-emerald-500/25 border-emerald-500 text-emerald-300 shadow-xs'
                      : (theme === 'light' || theme === 'passive')
                      ? 'bg-slate-200/60 border-slate-300 text-slate-600 hover:text-slate-900'
                      : 'bg-white/5 border-white/10 text-slate-500 hover:text-slate-300'
                  }`}
                  title="Safe for Work (Family friendly wallpapers)"
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${puritySfw ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                  <span>SFW</span>
                </button>

                {/* Sketchy Filter Button */}
                <button
                  type="button"
                  onClick={handleTogglePuritySketchy}
                  className={`px-2 py-0.5 rounded-[5px] text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                    puritySketchy
                      ? (theme === 'light' || theme === 'passive')
                        ? 'bg-amber-100 border-amber-500 text-amber-900 shadow-xs'
                        : 'bg-amber-500/25 border-amber-500 text-amber-300 shadow-xs'
                      : (theme === 'light' || theme === 'passive')
                      ? 'bg-slate-200/60 border-slate-300 text-slate-600 hover:text-slate-900'
                      : 'bg-white/5 border-white/10 text-slate-500 hover:text-slate-300'
                  }`}
                  title="Sketchy (Provocative / intense anime & glamour)"
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${puritySketchy ? 'bg-amber-500' : 'bg-slate-400'}`} />
                  <span>Sketchy</span>
                </button>

                {/* NSFW Filter Button */}
                <button
                  type="button"
                  onClick={handleTogglePurityNsfw}
                  className={`px-2 py-0.5 rounded-[5px] text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                    purityNsfw
                      ? (theme === 'light' || theme === 'passive')
                        ? 'bg-rose-100 border-rose-500 text-rose-900 shadow-xs'
                        : 'bg-rose-600/35 border-rose-500 text-rose-300 shadow-xs'
                      : (theme === 'light' || theme === 'passive')
                      ? 'bg-slate-200/60 border-slate-300 text-slate-600 hover:text-slate-900'
                      : 'bg-white/5 border-white/10 text-slate-500 hover:text-slate-300'
                  }`}
                  title="NSFW (Adult & mature wallpapers 18+ — requires Wallhaven API key)"
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${purityNsfw ? 'bg-rose-500' : 'bg-slate-400'}`} />
                  <span>NSFW (18+)</span>
                </button>
              </div>
            </div>

            {/* Right: Resolution and Orientation Dropdowns */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className={`flex items-center gap-1.5 px-2 py-1 rounded-[6px] border ${
                (theme === 'light' || theme === 'passive') ? 'bg-slate-100 border-slate-300' : 'bg-black/40 border-white/10'
              }`}>
                <span className={`text-[10px] uppercase font-bold ${(theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-400'}`}>Resolution:</span>
                <select
                  value={selectedTier}
                  onChange={(e) => setSelectedTier(e.target.value)}
                  className={`bg-transparent text-xs outline-none cursor-pointer font-medium ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  <option value="All" className={(theme === 'light' || theme === 'passive') ? 'bg-white text-slate-900' : 'bg-[#0b101e] text-white'}>All Resolutions</option>
                  <option value="4K" className={(theme === 'light' || theme === 'passive') ? 'bg-white text-slate-900' : 'bg-[#0b101e] text-white'}>4K UHD (3840×2160)</option>
                  <option value="5K" className={(theme === 'light' || theme === 'passive') ? 'bg-white text-slate-900' : 'bg-[#0b101e] text-white'}>5K (5120×2880)</option>
                  <option value="8K" className={(theme === 'light' || theme === 'passive') ? 'bg-white text-slate-900' : 'bg-[#0b101e] text-white'}>8K (7680×4320)</option>
                  <option value="Ultrawide" className={(theme === 'light' || theme === 'passive') ? 'bg-white text-slate-900' : 'bg-[#0b101e] text-white'}>Ultrawide (21:9 & 32:9)</option>
                  <option value="2K" className={(theme === 'light' || theme === 'passive') ? 'bg-white text-slate-900' : 'bg-[#0b101e] text-white'}>2K QHD (2560×1440)</option>
                  <option value="FHD" className={(theme === 'light' || theme === 'passive') ? 'bg-white text-slate-900' : 'bg-[#0b101e] text-white'}>FHD (1920×1080)</option>
                </select>
              </div>

              <div className={`flex items-center gap-1.5 px-2 py-1 rounded-[6px] border ${
                (theme === 'light' || theme === 'passive') ? 'bg-slate-100 border-slate-300' : 'bg-black/40 border-white/10'
              }`}>
                <span className={`text-[10px] uppercase font-bold ${(theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-400'}`}>Orientation:</span>
                <select
                  value={selectedOrientation}
                  onChange={(e) => setSelectedOrientation(e.target.value)}
                  className={`bg-transparent text-xs outline-none cursor-pointer font-medium ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  <option value="All" className={(theme === 'light' || theme === 'passive') ? 'bg-white text-slate-900' : 'bg-[#0b101e] text-white'}>All Orientations</option>
                  <option value="Landscape" className={(theme === 'light' || theme === 'passive') ? 'bg-white text-slate-900' : 'bg-[#0b101e] text-white'}>Landscape (16:9)</option>
                  <option value="Ultrawide" className={(theme === 'light' || theme === 'passive') ? 'bg-white text-slate-900' : 'bg-[#0b101e] text-white'}>Ultrawide (21:9 / 32:9)</option>
                  <option value="Portrait" className={(theme === 'light' || theme === 'passive') ? 'bg-white text-slate-900' : 'bg-[#0b101e] text-white'}>Portrait (Mobile)</option>
                  <option value="Square" className={(theme === 'light' || theme === 'passive') ? 'bg-white text-slate-900' : 'bg-[#0b101e] text-white'}>Square (1:1)</option>
                </select>
              </div>
            </div>
          </div>
        </form>
      </div>

      {/* Mass Selection Toolbar & Download Prevention Controls */}
      <div className="w-full vault-card rounded-[10px] p-3 border border-white/10 bg-black/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-xs">
        {/* Left: View Filter (All | New Only | Previously Downloaded) */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-slate-400 font-semibold text-[11px] mr-1">View:</span>

          <button
            type="button"
            onClick={() => setDownloadFilter('all')}
            className={`px-2.5 py-1 rounded-[6px] text-xs font-semibold cursor-pointer transition-all ${
              downloadFilter === 'all'
                ? 'bg-[#0A84FF] text-white shadow-sm'
                : 'bg-white/5 hover:bg-white/10 text-slate-300'
            }`}
          >
            All ({results.length})
          </button>

          <button
            type="button"
            onClick={() => setDownloadFilter('new')}
            className={`px-2.5 py-1 rounded-[6px] text-xs font-semibold cursor-pointer transition-all flex items-center gap-1 ${
              downloadFilter === 'new'
                ? 'bg-emerald-600 text-white shadow-sm'
                : (theme === 'light' || theme === 'passive')
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900'
                : 'bg-white/5 hover:bg-white/10 text-slate-300'
            }`}
          >
            <Sparkles className="w-3 h-3 text-emerald-500" />
            <span>New Only ({newResultsCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setDownloadFilter('downloaded')}
            className={`px-2.5 py-1 rounded-[6px] text-xs font-semibold cursor-pointer transition-all flex items-center gap-1 ${
              downloadFilter === 'downloaded'
                ? 'bg-purple-600 text-white shadow-sm'
                : (theme === 'light' || theme === 'passive')
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900'
                : 'bg-white/5 hover:bg-white/10 text-slate-300'
            }`}
          >
            <CheckCircle2 className="w-3 h-3 text-purple-500" />
            <span>Downloaded ({downloadedInResultsCount})</span>
          </button>

          <span className={(theme === 'light' || theme === 'passive') ? 'text-slate-400 mx-1' : 'text-slate-600 mx-1'}>•</span>

          <button
            type="button"
            onClick={selectAll}
            className="text-[#0A84FF] hover:underline font-medium flex items-center gap-1 cursor-pointer"
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>
              {!allowRedownload
                ? `Select New Only (${displayedResults.filter((r) => !checkIsDownloaded(r.id)).length})`
                : `Select All (${displayedResults.length})`}
            </span>
          </button>

          {selectedIds.size > 0 && (
            <>
              <span className={(theme === 'light' || theme === 'passive') ? 'text-slate-400' : 'text-slate-600'}>•</span>
              <button
                type="button"
                onClick={clearSelection}
                className={`font-medium flex items-center gap-1 cursor-pointer ${
                  (theme === 'light' || theme === 'passive') ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Square className="w-3.5 h-3.5" />
                <span>Deselect All</span>
              </button>
            </>
          )}
        </div>

        {/* Right: Re-download Prevention Toggle & Indicator */}
        <div className="flex items-center gap-3 self-end md:self-auto">
          <label className={`flex items-center gap-2 cursor-pointer px-2.5 py-1 rounded-[6px] border transition-all ${
            (theme === 'light' || theme === 'passive')
              ? 'bg-slate-100 border-slate-300 hover:border-slate-400'
              : 'bg-white/5 border-white/10 hover:border-white/20'
          }`}>
            <input
              type="checkbox"
              checked={allowRedownload}
              onChange={(e) => {
                setAllowRedownload(e.target.checked);
                if (e.target.checked) {
                  showToast({
                    type: 'info',
                    title: 'Re-downloading Enabled',
                    message: 'You can now select and re-download previously downloaded wallpapers.',
                  });
                } else {
                  showToast({
                    type: 'info',
                    title: 'Duplicate Protection Active',
                    message: 'Previously downloaded wallpapers will be skipped to save storage and bandwidth.',
                  });
                }
              }}
              className="accent-[#0A84FF] w-3.5 h-3.5 rounded cursor-pointer"
            />
            <span className={`text-xs select-none ${(theme === 'light' || theme === 'passive') ? 'text-slate-700 font-medium' : 'text-slate-300'}`}>
              Allow re-downloading previously downloaded
            </span>
          </label>
        </div>
      </div>

      {/* Results Grid */}
      {isLoading ? (
        <div className="py-24 text-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-[#0A84FF] mx-auto" />
          <p className="text-sm font-semibold text-white">Scanning online wallpaper repositories...</p>
          <p className="text-xs text-slate-400">
            Querying {activeSources.length > 0 ? activeSources.join(', ') : 'online repositories'}
          </p>
        </div>
      ) : displayedResults.length === 0 ? (
        <div className="py-20 text-center vault-card rounded-[10px] p-8 space-y-3">
          <Search className="w-10 h-10 text-slate-500 mx-auto" />
          <h3 className="text-lg font-bold text-white">No wallpapers match your current view</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            {downloadFilter === 'downloaded'
              ? 'You have not downloaded any wallpapers matching this query yet.'
              : downloadFilter === 'new'
              ? 'All wallpapers matching this query have already been downloaded! Switch to "All" or toggle "Allow re-downloading".'
              : 'Try broadening your search query or enabling more sources and purity filters.'}
          </p>
          <button
            onClick={() => {
              setDownloadFilter('all');
              setQuery('');
              setActiveSources(['Wallhaven', 'NASA Archive', 'Art Institute of Chicago', 'Pixabay', 'Wikimedia Commons', 'Unsplash']);
              setPuritySfw(true);
              setPuritySketchy(true);
              setSelectedOrientation('All');
              setSelectedTier('All');
            }}
            className="vault-btn !h-8 text-xs font-semibold mx-auto mt-2 cursor-pointer"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {displayedResults.map((item) => {
            const isSelected = selectedIds.has(item.id);
            const isDownloaded = checkIsDownloaded(item.id);
            const downloadRecord = isDownloaded ? getDownloadRecord(item.id, currentUser?.id) : undefined;
            const itemEffectiveSource = getEffectiveSource(item);

            return (
              <div
                key={item.id}
                onClick={() => toggleSelect(item.id)}
                className={`group relative rounded-[10px] overflow-hidden transition-all duration-200 cursor-pointer vault-card border flex flex-col ${
                  isSelected
                    ? 'border-[#0A84FF] ring-2 ring-[#0A84FF]/60 shadow-lg shadow-[#0A84FF]/20 bg-[#0A84FF]/10'
                    : isDownloaded && !allowRedownload
                    ? 'border-purple-500/30 bg-purple-950/10 hover:border-purple-400/50'
                    : 'border-white/10 hover:border-[#64ACFF] hover:shadow-md'
                }`}
              >
                {/* Image Container */}
                <div className="relative aspect-[16/10] bg-black/60 overflow-hidden">
                  <img
                    src={resolveItemImageUrl(item.thumbnailUrl, itemEffectiveSource)}
                    alt={item.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const target = e.currentTarget;
                      if (!target.src.includes('/api/proxy-image') && target.src.startsWith('http')) {
                        target.src = `/api/proxy-image?url=${encodeURIComponent(target.src)}`;
                      }
                    }}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />

                  {/* Top Overlay: Checkbox, Downloaded status badge, and Purity Tag */}
                  <div className="absolute top-2 left-2 right-2 flex items-center justify-between z-10 gap-1.5">
                    {/* Checkbox button */}
                    <button
                      type="button"
                      onClick={(e) => toggleSelect(item.id, e)}
                      className={`w-7 h-7 rounded-[6px] flex items-center justify-center transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#0A84FF] text-white shadow-md'
                          : 'bg-black/60 text-white/70 hover:text-white border border-white/20'
                      }`}
                      title={isSelected ? 'Deselect' : 'Select for mass download'}
                    >
                      {isSelected ? (
                        <CheckSquare className="w-4 h-4 fill-white text-[#0A84FF]" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>

                    <div className="dark-immersion-scope flex items-center gap-1">
                      {/* Previously Downloaded Badge */}
                      {isDownloaded && (
                        <span
                          className="image-overlay-badge px-2 py-0.5 rounded-[5px] text-[10px] font-bold bg-purple-900/85 text-white border border-purple-500/40 backdrop-blur-md flex items-center gap-1 shadow-sm"
                          title={`Downloaded ${downloadRecord?.downloadedAt ? new Date(downloadRecord.downloadedAt).toLocaleDateString() : 'Previously'}`}
                        >
                          <CheckCircle2 className="w-3 h-3 text-white" />
                          <span className="text-white">Downloaded</span>
                        </span>
                      )}

                      {/* Purity Badge */}
                      {item.purity === 'nsfw' || item.isNsfw ? (
                        <span className="px-1.5 py-0.5 rounded-[5px] text-[9px] font-extrabold uppercase bg-rose-600/90 text-white border border-rose-400/50 backdrop-blur-md">
                          18+ NSFW
                        </span>
                      ) : item.purity === 'sketchy' ? (
                        <span className="px-1.5 py-0.5 rounded-[5px] text-[9px] font-extrabold uppercase bg-amber-500/90 text-black border border-amber-300/50 backdrop-blur-md">
                          Sketchy
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded-[5px] text-[9px] font-extrabold uppercase bg-emerald-600/80 text-white border border-emerald-400/30 backdrop-blur-md">
                          SFW
                        </span>
                      )}

                      {/* Source Tag */}
                      <span
                        className={`image-overlay-badge px-1.5 py-0.5 rounded-[5px] text-[9px] font-bold tracking-tight backdrop-blur-md border text-white ${
                          itemEffectiveSource === 'NASA Archive'
                            ? 'bg-sky-950/85 border-sky-400/50'
                            : itemEffectiveSource === 'Art Institute of Chicago'
                            ? 'bg-amber-950/85 border-amber-400/50'
                            : itemEffectiveSource === 'Pixabay'
                            ? 'bg-teal-950/85 border-teal-400/50'
                            : itemEffectiveSource === 'Wallhaven'
                            ? 'bg-emerald-950/85 border-emerald-400/40'
                            : itemEffectiveSource === 'Unsplash'
                            ? 'bg-purple-950/85 border-purple-400/40'
                            : itemEffectiveSource === 'Wikimedia Commons'
                            ? 'bg-blue-950/85 border-blue-400/40'
                            : 'bg-black/75 border-white/20'
                        }`}
                      >
                        {itemEffectiveSource}
                      </span>
                    </div>
                  </div>

                  {/* Bottom Image Overlay Badges */}
                  <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between text-[10px] font-mono font-semibold text-white/90 drop-shadow-md z-10">
                    <span className="image-overlay-badge px-1.5 py-0.5 rounded-[4px] bg-black/75 backdrop-blur-xs border border-white/20 text-white">
                      {item.resolution}
                    </span>
                    {item.fileSizeMb && (
                      <span className="image-overlay-badge px-1.5 py-0.5 rounded-[4px] bg-black/75 backdrop-blur-xs border border-white/20 text-white">
                        {item.fileSizeMb} MB
                      </span>
                    )}
                  </div>

                  {/* Hover Quick Actions */}
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-2 pointer-events-none">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openAddToCollectionModal(item);
                      }}
                      className="image-overlay-action pointer-events-auto p-2.5 rounded-[8px] !bg-black/95 hover:!bg-black !text-white border border-white/30 transition-all cursor-pointer shadow-2xl active:scale-95 flex items-center justify-center"
                      title="Save to Collection / Moodboard"
                    >
                      <Bookmark className="w-4 h-4 !text-white shrink-0" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewItem(item);
                      }}
                      className="image-overlay-action pointer-events-auto p-2.5 rounded-[8px] !bg-black/95 hover:!bg-black !text-white border border-white/30 transition-all cursor-pointer shadow-2xl active:scale-95 flex items-center justify-center"
                      title="Inspect full image"
                    >
                      <Maximize2 className="w-4 h-4 !text-white shrink-0" />
                    </button>
                    <a
                      href={getAccurateSourceUrl(item)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="image-overlay-action pointer-events-auto p-2.5 rounded-[8px] !bg-black/95 hover:!bg-black !text-white border border-white/30 transition-all cursor-pointer shadow-2xl active:scale-95 flex items-center justify-center"
                      title={`View high resolution image on ${itemEffectiveSource}`}
                    >
                      <ExternalLink className="w-4 h-4 !text-white shrink-0" />
                    </a>
                  </div>
                </div>

                {/* Metadata Footer */}
                <div className="p-3 space-y-1 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate" title={item.title}>
                      {item.title}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {item.author || itemEffectiveSource}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-white/5 text-[11px]">
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-transparent font-mono text-[10px]">
                      {item.tier} • {item.orientation}
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openAddToCollectionModal(item);
                        }}
                        className="text-slate-600 dark:text-slate-400 hover:text-[#0A84FF] flex items-center gap-1 cursor-pointer transition-colors"
                        title="Save to Collection / Moodboard"
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                        <span>Collect</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => handleSingleWallpaperDownloadClick(item, e)}
                        className={`font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                          isDownloaded
                            ? 'text-purple-600 dark:text-purple-400 hover:text-purple-800 dark:hover:text-purple-300'
                            : 'text-[#0A84FF] hover:text-blue-700 dark:text-[#409CFF] dark:hover:text-white'
                        }`}
                        title={
                          isDownloaded
                            ? 'Already downloaded — click to re-download'
                            : 'Download this single image'
                        }
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{isDownloaded ? 'Re-Get' : 'Get'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Bottom Batch Controller & Pagination */}
      {displayedResults.length > 0 && (
        <div className="w-full vault-card rounded-[10px] p-4 border border-slate-200 dark:border-white/10 bg-slate-50/95 dark:bg-black/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-slate-700 dark:text-slate-300">
              Showing <strong>{displayedResults.length}</strong> wallpapers • <strong>Batch #{currentPage}</strong> (16 max per search to fill 4×4 grid)
            </span>
            <span className="hidden lg:inline text-slate-500 dark:text-slate-400">• Re-searching the same term automatically fetches 16 fresh, different wallpapers</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {currentPage > 1 && (
              <button
                type="button"
                onClick={() => performSearch(query, 1)}
                className="vault-btn !h-8.5 px-3 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                title="Return to the first batch of 16"
              >
                First 16
              </button>
            )}
            {currentPage > 1 && (
              <button
                type="button"
                onClick={() => performSearch(query, currentPage - 1)}
                className="vault-btn !h-8.5 px-3 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                title="Return to previous 16"
              >
                Previous 16
              </button>
            )}
            <button
              type="button"
              onClick={() => performSearch(query, currentPage + 1)}
              disabled={isLoading}
              className="vault-btn-primary !h-8.5 px-4 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-md shadow-[#0A84FF]/25"
              title="Fetch 16 different wallpapers for this search to fill the page"
            >
              {isLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              )}
              <span>Get Next 16 Different Wallpapers (Batch #{currentPage + 1})</span>
            </button>
          </div>
        </div>
      )}

      {/* Floating Sticky Mass Download Tray */}
      {selectedIds.size > 0 && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-8 sm:right-8 z-40 animate-in slide-in-from-bottom-4 duration-200">
          <div className="max-w-5xl mx-auto vault-panel rounded-[12px] p-4 shadow-2xl border-2 border-[#0A84FF] bg-white/95 dark:bg-[#070D1B]/95 text-slate-900 dark:text-white backdrop-blur-xl flex flex-col md:flex-row items-center justify-between gap-4">
            {/* Left: Count, size & status breakdown */}
            <div className="flex items-center gap-3 w-full md:w-auto">
              <div className="w-10 h-10 rounded-[8px] bg-[#0A84FF]/15 border border-[#0A84FF]/30 flex items-center justify-center text-[#0A84FF] dark:text-[#409CFF] shrink-0 font-bold text-sm">
                {effectiveBatchToDownload.length}
              </div>

              <div className="space-y-0.5">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                  <span>{effectiveBatchToDownload.length} Wallpapers to Download</span>
                  <span className="text-xs font-normal text-slate-600 dark:text-slate-300 font-mono">
                    ({totalSelectedSizeMb} MB total)
                  </span>
                </h4>

                <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>Selected: {selectedIds.size}</span>
                  {alreadyDownloadedSelectedWallpapers.length > 0 && (
                    <span className="text-purple-600 dark:text-purple-300 flex items-center gap-1 font-medium">
                      • {alreadyDownloadedSelectedWallpapers.length} previously downloaded
                      {!allowRedownload && ' (skipped)'}
                    </span>
                  )}
                </div>
              </div>

              {/* Thumbnail Mini-Preview Strip */}
              <div className="hidden lg:flex items-center gap-1.5 pl-4 border-l border-slate-200 dark:border-white/10 max-w-xs overflow-x-auto no-scrollbar">
                {selectedWallpapers.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="relative w-8 h-8 rounded-[4px] overflow-hidden shrink-0 border border-slate-200 dark:border-white/20 group"
                  >
                    <img
                      src={resolveItemImageUrl(item.thumbnailUrl, item.source)}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => toggleSelect(item.id)}
                      className="absolute inset-0 bg-black/75 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white cursor-pointer"
                      title="Remove"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                {selectedWallpapers.length > 5 && (
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono font-bold pl-1">
                    +{selectedWallpapers.length - 5}
                  </span>
                )}
              </div>
            </div>

            {/* Right: Mass Actions */}
            <div className="flex items-center gap-2 flex-wrap justify-end w-full md:w-auto">
              {/* Primary Action: Download All as ZIP Archive */}
              <button
                type="button"
                onClick={handleDownloadZip}
                disabled={isDownloadingZip || effectiveBatchToDownload.length === 0}
                className="vault-btn-primary !h-9 text-xs font-bold flex items-center gap-2 shadow-lg shadow-[#0A84FF]/30 cursor-pointer disabled:opacity-50"
              >
                {isDownloadingZip ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Archive className="w-4 h-4" />
                )}
                <span>
                  {isDownloadingZip
                    ? `Packing ZIP (${downloadProgress}%)...`
                    : `Download as ZIP (${effectiveBatchToDownload.length})`}
                </span>
              </button>

              {/* Clear */}
              <button
                type="button"
                onClick={clearSelection}
                className="vault-btn !h-9 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                title="Cancel selection"
              >
                Clear
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Wallhaven & Unsplash API Key Modal */}
      {isApiKeyModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto vault-modal-backdrop flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="fixed inset-0 -z-10" onClick={() => setIsApiKeyModalOpen(false)} />
          <div className="relative w-full max-w-xl vault-panel rounded-[12px] p-6 shadow-2xl space-y-4 text-slate-900 dark:text-white border border-[#0A84FF]/40 bg-white dark:bg-[#070D1B]">
            <button
              onClick={() => setIsApiKeyModalOpen(false)}
              className="vault-btn !h-8 !w-8 !p-0 absolute top-4 right-4 z-10 cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Header */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#0A84FF]/20 border border-[#0A84FF]/40 flex items-center justify-center text-[#0A84FF] dark:text-[#409CFF] shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">WallScan API Keys & Integrations</h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Configure Wallhaven, Pixabay, and Unsplash providers for maximum resolution and unlimited searches.
                </p>
              </div>
            </div>

            {/* Tab Navigation */}
            <div className="flex items-center gap-2 border-b border-slate-200 dark:border-white/10 pt-1">
              <button
                type="button"
                onClick={() => setActiveKeyTab('wallhaven')}
                className={`pb-2.5 px-3 text-xs font-semibold cursor-pointer border-b-2 transition-all flex items-center gap-2 ${
                  activeKeyTab === 'wallhaven'
                    ? 'border-[#0A84FF] text-slate-900 dark:text-white'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <span>Wallhaven</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] ${
                    wallhavenApiKey ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300' : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {wallhavenApiKey ? 'Custom Key' : 'Public Mode'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveKeyTab('pixabay')}
                className={`pb-2.5 px-3 text-xs font-semibold cursor-pointer border-b-2 transition-all flex items-center gap-2 ${
                  activeKeyTab === 'pixabay'
                    ? 'border-[#0A84FF] text-slate-900 dark:text-white'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <span>Pixabay</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] ${
                    pixabayApiKey
                      ? 'bg-teal-500/20 text-teal-700 dark:text-teal-300'
                      : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {pixabayApiKey ? 'Key Connected' : 'Key Required'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveKeyTab('unsplash')}
                className={`pb-2.5 px-3 text-xs font-semibold cursor-pointer border-b-2 transition-all flex items-center gap-2 ${
                  activeKeyTab === 'unsplash'
                    ? 'border-[#0A84FF] text-slate-900 dark:text-white'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <span>Unsplash</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-700 dark:text-emerald-300`}
                >
                  {unsplashAccessKey ? 'Official Key' : 'Built-in Engine Active'}
                </span>
              </button>
            </div>

            {/* TAB 1: WALLHAVEN */}
            {activeKeyTab === 'wallhaven' && (
              <div className="space-y-3 pt-1">
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Connect your personal Wallhaven API key to unlock the complete Wallhaven library, including <strong>Sketchy</strong> and <strong>18+ NSFW</strong> wallpapers, and higher API rate limits.
                </p>

                {wallhavenKeyStatus === 'invalid' && (
                  <div className="p-3 rounded-[8px] bg-rose-500/15 border border-rose-500/40 text-rose-800 dark:text-rose-300 text-xs space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-rose-700 dark:text-rose-200">
                      <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                      <span>Wallhaven Rejected Current Key (401 Unauthorized)</span>
                    </div>
                    <p className="text-[11px] text-rose-700 dark:text-rose-300/90 leading-relaxed">
                      Wallhaven rejected this API key as unauthorized or expired. WallScan automatically activated <strong>Public Fallback Mode</strong> so you can browse and download free Wallhaven wallpapers without disruption.
                    </p>
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Wallhaven API Key
                    </label>
                    <button
                      type="button"
                      onClick={handleUsePublicMode}
                      className="text-[11px] text-[#0A84FF] hover:underline cursor-pointer"
                    >
                      Switch to Free Public Mode
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showApiKeyText ? 'text' : 'password'}
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      placeholder="Paste your 32-character Wallhaven API key here..."
                      className="vault-input w-full pr-10 py-2.5 text-xs font-mono text-slate-900 dark:text-white placeholder:text-slate-400 rounded-[8px]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowApiKeyText(!showApiKeyText)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      title={showApiKeyText ? 'Hide Key' : 'Show Key'}
                    >
                      {showApiKeyText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="p-3 rounded-[8px] bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10 text-[11px] text-slate-600 dark:text-slate-400 space-y-1.5">
                  <p className="font-semibold text-slate-800 dark:text-slate-300">How to get your Wallhaven API key:</p>
                  <ol className="list-decimal list-inside space-y-0.5 text-slate-600 dark:text-slate-400">
                    <li>Log in to your free account on <strong>wallhaven.cc</strong></li>
                    <li>Click your username → <strong>Settings</strong> → <strong>API</strong></li>
                    <li>Copy your 32-character API Key and paste it above</li>
                  </ol>
                  <p className="text-[10px] text-amber-700 dark:text-amber-300/90 pt-1 border-t border-slate-200 dark:border-white/5">
                    <strong>Important:</strong> To unlock 18+ NSFW content, also check <strong>NSFW</strong> in your <strong>wallhaven.cc/settings/browsing</strong> preferences on their website.
                  </p>
                </div>

                {apiKeyFeedback && (
                  <div
                    className={`p-2.5 rounded-[8px] text-xs font-medium border flex items-center gap-2 ${
                      apiKeyFeedback.type === 'success'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                    }`}
                  >
                    {apiKeyFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                    )}
                    <span>{apiKeyFeedback.message}</span>
                  </div>
                )}

                <div className="flex items-center justify-between pt-3 border-t border-white/10 flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    {wallhavenApiKey ? (
                      <button
                        type="button"
                        onClick={() => {
                          localStorage.setItem('wallhaven_api_key', '__DISABLED__');
                          setWallhavenApiKey('');
                          setApiKeyInput('');
                          setWallhavenKeyStatus('unknown');
                          setApiKeyFeedback({ type: 'success', message: 'API key removed. Free public mode active.' });
                          showToast({ type: 'info', title: 'Removed', message: 'API key removed.' });
                        }}
                        className="vault-btn !h-8.5 text-xs text-rose-400 hover:text-rose-300 border-rose-500/30 hover:border-rose-500/60 cursor-pointer"
                      >
                        Remove Key
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={handleUsePublicMode}
                      className="vault-btn !h-8.5 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      Use Public Mode
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsApiKeyModalOpen(false)}
                      className="vault-btn !h-8.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveApiKey}
                      disabled={isTestingApiKey}
                      className="vault-btn-primary !h-8.5 px-4 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {isTestingApiKey ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>Save Wallhaven Key</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: UNSPLASH */}
            {activeKeyTab === 'unsplash' && (
              <div className="space-y-3 pt-1">
                <div className="p-3 rounded-[8px] bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>Unsplash Zero-Key Search Engine is Active</span>
                  </div>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-200/90 leading-relaxed">
                    WallScan automatically searches and streams high-resolution Unsplash wallpapers (4K, 5K, Ultrawide, and AMOLED) across hundreds of thousands of authentic photos without requiring an API key.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Unsplash Access Key <span className="text-slate-500 font-normal">(Optional)</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleUseDefaultUnsplashEngine}
                      className="text-[11px] text-[#0A84FF] hover:underline cursor-pointer"
                    >
                      Use Built-in Engine
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showUnsplashKeyText ? 'text' : 'password'}
                      value={unsplashKeyInput}
                      onChange={(e) => setUnsplashKeyInput(e.target.value)}
                      placeholder="Paste your personal Unsplash Access Key (optional)..."
                      className="vault-input w-full pr-10 py-2.5 text-xs font-mono text-slate-900 dark:text-white placeholder:text-slate-400 rounded-[8px]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowUnsplashKeyText(!showUnsplashKeyText)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      title={showUnsplashKeyText ? 'Hide Key' : 'Show Key'}
                    >
                      {showUnsplashKeyText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="p-3 rounded-[8px] bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10 text-[11px] text-slate-600 dark:text-slate-400 space-y-1.5">
                  <p className="font-semibold text-slate-800 dark:text-slate-300">Optional: How to get an Unsplash Access Key:</p>
                  <ol className="list-decimal list-inside space-y-0.5 text-slate-600 dark:text-slate-400">
                    <li>Create a free account on <strong>unsplash.com/developers</strong></li>
                    <li>Click <strong>Your apps</strong> → <strong>New Application</strong></li>
                    <li>Copy your <strong>Access Key</strong> and paste it above for direct developer API access</li>
                  </ol>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-white/5">
                    Note: If you leave this blank, WallScan uses its high-speed built-in Unsplash search archive with no rate limits.
                  </p>
                </div>

                {unsplashKeyFeedback && (
                  <div
                    className={`p-2.5 rounded-[8px] text-xs font-medium border flex items-center gap-2 ${
                      unsplashKeyFeedback.type === 'success'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
                        : 'bg-rose-500/15 border-rose-500/40 text-rose-800 dark:text-rose-300'
                    }`}
                  >
                    {unsplashKeyFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
                    )}
                    <span>{unsplashKeyFeedback.message}</span>
                  </div>
                )}

                <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-white/10 flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    {unsplashAccessKey ? (
                      <button
                        type="button"
                        onClick={() => {
                          localStorage.setItem('unsplash_access_key', '__DISABLED__');
                          setUnsplashAccessKey('');
                          setUnsplashKeyInput('');
                          setUnsplashKeyFeedback({ type: 'success', message: 'Access key removed. Built-in engine active.' });
                          showToast({ type: 'info', title: 'Removed', message: 'Unsplash key removed.' });
                        }}
                        className="vault-btn !h-8.5 text-xs text-rose-500 hover:text-rose-700 border-rose-500/30 hover:border-rose-500/60 cursor-pointer"
                      >
                        Remove Key
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={handleUseDefaultUnsplashEngine}
                      className="vault-btn !h-8.5 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      Use Built-in Engine
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsApiKeyModalOpen(false)}
                      className="vault-btn !h-8.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveUnsplashKey}
                      disabled={isTestingUnsplashKey}
                      className="vault-btn-primary !h-8.5 px-4 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {isTestingUnsplashKey ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>Save Unsplash Key</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: PIXABAY */}
            {activeKeyTab === 'pixabay' && (
              <div className="space-y-3 pt-1">
                <div className="p-3 rounded-[8px] bg-teal-50 dark:bg-teal-500/10 border border-teal-200 dark:border-teal-500/30 text-teal-800 dark:text-teal-200 text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-teal-700 dark:text-teal-300">
                    <CheckCircle2 className="w-4 h-4 text-teal-500 shrink-0" />
                    <span>Pixabay 4.9M+ Wallpaper Library</span>
                  </div>
                  <p className="text-[11px] text-teal-700 dark:text-teal-200/90 leading-relaxed">
                    Connect your free Pixabay API key to scan, preview, and mass download millions of stunning royalty-free wallpapers (4K, 5K, Ultrawide, and AMOLED) with no watermarks and full commercial freedom.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Pixabay API Key
                    </label>
                    <a
                      href="https://pixabay.com/api/docs/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-[#0A84FF] hover:underline flex items-center gap-1 font-semibold"
                    >
                      <span>Get Free Key on pixabay.com</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <div className="relative">
                    <input
                      type={showPixabayKeyText ? 'text' : 'password'}
                      value={pixabayKeyInput}
                      onChange={(e) => setPixabayKeyInput(e.target.value)}
                      placeholder="e.g. 12345678-abc123def456..."
                      className="vault-input w-full pr-10 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPixabayKeyText(!showPixabayKeyText)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                      title={showPixabayKeyText ? 'Hide Key' : 'Show Key'}
                    >
                      {showPixabayKeyText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="p-3 rounded-[8px] bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10 text-xs space-y-1.5">
                  <p className="font-semibold text-slate-900 dark:text-white">How to get your free Pixabay API key:</p>
                  <ol className="list-decimal pl-4 space-y-1 text-slate-600 dark:text-slate-300 text-[11px]">
                    <li>Log in or create a free account at <strong>pixabay.com</strong></li>
                    <li>Visit <strong>pixabay.com/api/docs/</strong></li>
                    <li>Scroll down to the <strong>Search Images</strong> section to reveal your personal API key</li>
                    <li>Paste your API key here and click <strong>Save Pixabay Key</strong></li>
                  </ol>
                </div>

                {pixabayKeyFeedback && (
                  <div
                    className={`p-2.5 rounded-[8px] text-xs font-medium border flex items-center gap-2 ${
                      pixabayKeyFeedback.type === 'success'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
                        : 'bg-rose-500/15 border-rose-500/40 text-rose-800 dark:text-rose-300'
                    }`}
                  >
                    {pixabayKeyFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
                    )}
                    <span>{pixabayKeyFeedback.message}</span>
                  </div>
                )}

                <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-white/10 flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    {pixabayApiKey ? (
                      <button
                        type="button"
                        onClick={() => {
                          localStorage.setItem('pixabay_api_key', '__DISABLED__');
                          setPixabayApiKey('');
                          setPixabayKeyInput('');
                          setPixabayKeyFeedback({ type: 'success', message: 'Pixabay API key removed.' });
                          showToast({ type: 'info', title: 'Removed', message: 'Pixabay key removed.' });
                        }}
                        className="vault-btn !h-8.5 text-xs text-rose-500 hover:text-rose-700 border-rose-500/30 hover:border-rose-500/60 cursor-pointer"
                      >
                        Remove Key
                      </button>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsApiKeyModalOpen(false)}
                      className="vault-btn !h-8.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={handleSavePixabayKey}
                      disabled={isTestingPixabayKey}
                      className="vault-btn-primary !h-8.5 px-4 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {isTestingPixabayKey ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>Save Pixabay Key</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

                      </div>
        </div>
      )}

      {/* Re-Download Single Item Confirmation Modal */}
      {/* Re-Download Single Item Confirmation Modal */}
      {reDownloadTarget && (
        <div className="fixed inset-0 z-50 overflow-y-auto vault-modal-backdrop flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="fixed inset-0 -z-10" onClick={() => setReDownloadTarget(null)} />
          <div className="relative w-full max-w-md vault-panel rounded-[12px] p-5 shadow-2xl space-y-4 text-slate-900 dark:text-white border border-purple-500/40 bg-white dark:bg-[#070D1B]">
            <button
              onClick={() => setReDownloadTarget(null)}
              className="vault-btn !h-8 !w-8 !p-0 absolute top-4 right-4 z-10 cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-600 dark:text-purple-300 shrink-0">
                <History className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Wallpaper Already Downloaded</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Preventing accidental duplicate download</p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-[8px] bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10">
              <img
                src={resolveItemImageUrl(reDownloadTarget.thumbnailUrl, reDownloadTarget.source)}
                alt={reDownloadTarget.title}
                className="w-16 h-12 rounded object-cover border border-slate-200 dark:border-white/10 shrink-0"
              />
              <div className="overflow-hidden space-y-0.5">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">{reDownloadTarget.title}</h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                  {reDownloadTarget.resolution} • {reDownloadTarget.fileSizeMb} MB
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              You already downloaded this wallpaper previously. Would you like to download another copy?
            </p>

            <label className="flex items-center gap-2 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={allowRedownload}
                onChange={(e) => setAllowRedownload(e.target.checked)}
                className="accent-[#0A84FF] w-3.5 h-3.5 rounded"
              />
              <span className="text-xs text-slate-600 dark:text-slate-400 select-none">
                Don't ask again (allow re-downloading for future images)
              </span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-white/10">
              <button
                type="button"
                onClick={() => setReDownloadTarget(null)}
                className="vault-btn !h-8 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReDownload}
                className="vault-btn-primary !h-8 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Re-Download Now</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Download History Modal */}
      {isHistoryModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto vault-modal-backdrop flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="fixed inset-0 -z-10" onClick={() => setIsHistoryModalOpen(false)} />
          <div className="relative w-full max-w-2xl vault-panel rounded-[12px] p-6 shadow-2xl space-y-4 text-slate-900 dark:text-white border border-purple-500/40 bg-white dark:bg-[#070D1B]">
            <button
              onClick={() => setIsHistoryModalOpen(false)}
              className="vault-btn !h-8 !w-8 !p-0 absolute top-4 right-4 z-10 cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center justify-between pr-8">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-600 dark:text-purple-300">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">Your Download History</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {downloadedCountTotal} wallpapers saved in your local collection
                  </p>
                </div>
              </div>

              {downloadedCountTotal > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (confirm('Clear your entire wallpaper download history? This will reset all duplicate indicators.')) {
                      clearDownloadHistory(currentUser?.id);
                      showToast({ type: 'info', title: 'History Cleared', message: 'Download history was cleared.' });
                      setIsHistoryModalOpen(false);
                    }
                  }}
                  className="vault-btn !h-8 text-xs text-rose-500 hover:text-rose-700 border-rose-500/30 flex items-center gap-1 cursor-pointer"
                  title="Clear history"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear History</span>
                </button>
              )}
            </div>

            <div className="max-h-[55vh] overflow-y-auto space-y-2 pr-1 divide-y divide-slate-200 dark:divide-white/5">
              {downloadedCountTotal === 0 ? (
                <div className="py-12 text-center text-slate-400 space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-slate-400 dark:text-slate-500 mx-auto" />
                  <p className="text-xs text-slate-500 dark:text-slate-400">No wallpapers downloaded yet.</p>
                </div>
              ) : (
                Object.values(downloadHistory)
                  .sort((a, b) => new Date(b.downloadedAt).getTime() - new Date(a.downloadedAt).getTime())
                  .map((rec) => (
                    <div
                      key={rec.id}
                      className="pt-2 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {rec.thumbnailUrl ? (
                          <img
                            src={rec.thumbnailUrl}
                            alt={rec.title}
                            className="w-12 h-9 rounded object-cover border border-slate-200 dark:border-white/10 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-9 rounded bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 dark:text-white truncate max-w-sm">{rec.title}</p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                            {rec.source} • {new Date(rec.downloadedAt).toLocaleString()}
                          </p>
                        </div>
                      </div>

                      <a
                        href={rec.url}
                        target="_blank"
                        rel="noreferrer"
                        className="vault-btn !h-7.5 px-2.5 text-[11px] text-[#0A84FF] dark:text-[#409CFF] font-semibold flex items-center gap-1 shrink-0"
                      >
                        <Download className="w-3 h-3" />
                        <span>Re-Get</span>
                      </a>
                    </div>
                  ))
              )}
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-white/10 flex justify-end">
              <button
                type="button"
                onClick={() => setIsHistoryModalOpen(false)}
                className="vault-btn-primary !h-8 px-4 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewItem && (() => {
        const previewEffectiveSource = getEffectiveSource(previewItem);
        const previewExternalUrl = getAccurateSourceUrl(previewItem);

        return (
          <div className="fixed inset-0 z-50 overflow-y-auto vault-modal-backdrop flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="fixed inset-0 -z-10" onClick={() => setPreviewItem(null)} />
            <div className="relative w-full max-w-4xl vault-panel rounded-[12px] p-5 sm:p-6 shadow-2xl space-y-4 text-slate-900 dark:text-white bg-white dark:bg-[#070D1B]">
              <button
                onClick={() => setPreviewItem(null)}
                className="vault-btn !h-8 !w-8 !p-0 absolute top-4 right-4 z-10 cursor-pointer"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#0A84FF]/15 text-[#0A84FF] dark:text-[#409CFF] font-mono">
                    Source: {previewEffectiveSource}
                  </span>
                  {previewItem.purity === 'nsfw' ? (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-600/90 text-white font-mono">
                      18+ NSFW
                    </span>
                  ) : previewItem.purity === 'sketchy' ? (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/90 text-black font-mono">
                      Sketchy
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-600/80 text-white font-mono">
                      SFW
                    </span>
                  )}
                  {checkIsDownloaded(previewItem.id) && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 dark:bg-purple-900/80 text-purple-700 dark:text-purple-200 font-mono">
                      Already Downloaded
                    </span>
                  )}
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">{previewItem.title}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Author: {previewItem.author || 'Open Creator'} • License: {previewItem.license || 'Free Wallpaper License'}
                </p>
              </div>

              <div className="rounded-[8px] overflow-hidden bg-black/80 aspect-[16/9] flex items-center justify-center">
                <img
                  src={resolveItemImageUrl(previewItem.fullUrl, previewEffectiveSource)}
                  alt={previewItem.title}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const target = e.currentTarget;
                    if (!target.src.includes('/api/proxy-image') && target.src.startsWith('http')) {
                      target.src = `/api/proxy-image?url=${encodeURIComponent(target.src)}`;
                    }
                  }}
                  className="max-h-[60vh] w-auto max-w-full object-contain"
                />
              </div>

              {/* External Provider Notice */}
              <div className="p-2.5 rounded-[8px] bg-[#0A84FF]/10 border border-[#0A84FF]/25 text-[11px] text-[#409CFF] flex items-center justify-between flex-wrap gap-2">
                <span className="flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 shrink-0" />
                  <span>Original {previewEffectiveSource} link preserved • Image is not re-uploaded to our server</span>
                </span>
                {previewExternalUrl && (
                  <a
                    href={previewExternalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline flex items-center gap-1 font-bold shrink-0 text-white"
                  >
                    <span>View on {previewEffectiveSource}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

            <div className="flex items-center justify-between gap-3 pt-2 text-xs flex-wrap">
              <div className="flex items-center gap-2 font-mono text-slate-700 dark:text-slate-300 text-xs">
                <span>{previewItem.resolution}</span>
                <span>•</span>
                <span>{previewItem.tier}</span>
                <span>•</span>
                <span>{previewItem.fileSizeMb} MB</span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => openAddToCollectionModal(previewItem)}
                  className="vault-btn !h-8 text-xs font-semibold flex items-center gap-1.5 cursor-pointer text-[#0A84FF] dark:text-[#409CFF] border-[#0A84FF]/40 bg-[#0A84FF]/10 hover:bg-[#0A84FF]/20"
                  title="Save to Collection / Moodboard"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Save to Collection</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    toggleSelect(previewItem.id);
                    setPreviewItem(null);
                  }}
                  className={`vault-btn !h-8 text-xs cursor-pointer ${
                    selectedIds.has(previewItem.id) ? 'vault-btn-active' : ''
                  }`}
                >
                  {selectedIds.has(previewItem.id) ? 'Deselect' : 'Select for Mass Download'}
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    handleSingleWallpaperDownloadClick(previewItem, e);
                    setPreviewItem(null);
                  }}
                  className="vault-btn-primary !h-8 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {checkIsDownloaded(previewItem.id) ? 'Re-Download Original' : 'Download Original'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
        );
      })()}
    </div>
  );
};
