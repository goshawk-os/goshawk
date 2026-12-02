import React, { useState, useMemo, useEffect, Suspense, lazy } from 'react';
import { useApp, CURRENT_APP_VERSION } from '../context/AppContext';
import { Wallpaper, CategoryItem } from '../types';
import { resolveWallpaperImageUrl } from '../utils/dbStorage';
import { getAuthHeaders } from '../utils/authHeaders';
import {
  isWallpaperAiCreated,
  getEffectiveAiCategoryId,
  isAiStudioCreation,
  buildAiSectionUpdates,
  buildClassicSectionUpdates,
} from '../utils/aiDetection';
import { AdminUpdateCenter } from './AdminUpdateCenter';
import { resolveCanonicalTagTarget } from '../../shared/seoMetadata';

const AdminUsersSection = lazy(() =>
  import('./AdminUsersSection').then((m) => ({ default: m.AdminUsersSection }))
);
const AdminForumSection = lazy(() =>
  import('./AdminForumSection').then((m) => ({ default: m.AdminForumSection }))
);
const AdminMaintenanceSection = lazy(() =>
  import('./AdminMaintenanceSection').then((m) => ({ default: m.AdminMaintenanceSection }))
);
const AdminAnalyticsSection = lazy(() =>
  import('./AdminAnalyticsSection').then((m) => ({ default: m.AdminAnalyticsSection }))
);
import {
  ShieldCheck,
  FolderTree,
  Image as ImageIcon,
  Sliders,
  History,
  Plus,
  Trash2,
  Edit3,
  Check,
  X,
  AlertTriangle,
  ExternalLink,
  Search,
  Filter,
  Square,
  Sparkles,
  Settings,
  ArrowRight,
  Users,
  MessagesSquare,
  FileCode,
  Megaphone,
  CheckCircle2,
  RefreshCw,
  Wrench,
  Download,
  Copy,
  Globe,
  BarChart3,
} from 'lucide-react';

export const AdminPanel: React.FC = () => {
  const {
    currentUser,
    switchUser,
    isStaff,
    isAdmin,
    users,
    wallpapers,
    pendingWallpapers,
    approveWallpaper,
    rejectWallpaper,
    batchApproveWallpapers,
    batchRejectWallpapers,
    updateWatermarkStatus,
    auditLog,
    restoreRejectedWallpaper,
    categoriesTree,
    aiCategoriesTree,
    classicCategoriesTree,
    isAiOnlyMode,
    setIsAiOnlyMode,
    addCategory,
    updateCategory,
    deleteCategory,
    resetCategoriesToDefault,
    updateWallpaper,
    deleteWallpaper,
    unpublishWallpaper,
    refreshWallpapersFromServer,
    formSettings,
    updateFormSettings,
    adminActiveTab,
    setAdminActiveTab,
    setSelectedWallpaper,
    forumThreads,
    setEditingWallpaper,
    siteVersion,
    updateSiteVersion,
    showToast,
    removePendingWallpaper,
    clearAllPendingWallpapers,
    maintenanceSettings,
  } = useApp();

  // Tab State
  const activeTab = adminActiveTab;
  const setActiveTab = setAdminActiveTab;

  // Active maintenance indicators count
  const activeMaintenanceCount = useMemo(() => {
    if (!maintenanceSettings) return 0;
    let count = 0;
    if (maintenanceSettings.wallscan?.enabled) count++;
    if (maintenanceSettings.clubhouse?.enabled) count++;
    if (maintenanceSettings.uploads?.enabled) count++;
    if (maintenanceSettings.collections?.enabled) count++;
    if (maintenanceSettings.disableLightMode) count++;
    return count;
  }, [maintenanceSettings]);

  // --- MODERATION QUEUE STATE ---
  const [selectedPendingIds, setSelectedPendingIds] = useState<string[]>([]);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [isBatchRejecting, setIsBatchRejecting] = useState<boolean>(false);
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [noteEditId, setNoteEditId] = useState<string | null>(null);
  const [editedNote, setEditedNote] = useState<string>('');

  const PRESET_REASONS = [
    'Watermark or artist logo detected in image',
    'Low resolution or noticeable compression artifacts',
    'Duplicate submission of existing wallpaper',
    'Incorrect category or invalid aspect ratio',
    'Misclassified NSFW content',
  ];

  // --- DUAL CATEGORIES STATE (AI-ONLY & CLASSIC) ---
  const activeCategoryMode: 'ai' | 'classic' =
    activeTab === 'categories_ai'
      ? 'ai'
      : activeTab === 'categories_classic'
      ? 'classic'
      : isAiOnlyMode
      ? 'ai'
      : 'classic';

  const isCategoriesSectionActive =
    activeTab === 'categories' ||
    activeTab === 'categories_ai' ||
    activeTab === 'categories_classic';

  const managedCategoryTree =
    activeCategoryMode === 'ai' ? aiCategoriesTree : classicCategoriesTree;

  const [modalCategoryMode, setModalCategoryMode] = useState<'ai' | 'classic'>('ai');
  const [isCreateCategoryModalOpen, setIsCreateCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryItem | null>(null);
  const [categoryToDelete, setCategoryToDelete] = useState<CategoryItem | null>(null);
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catParentId, setCatParentId] = useState<string>('root');
  const [catDescription, setCatDescription] = useState('');

  const handleRequestDeleteCategory = (cat: CategoryItem, mode: 'ai' | 'classic') => {
    setModalCategoryMode(mode);
    setCategoryToDelete(cat);
  };

  const handleConfirmDeleteCategory = () => {
    if (!categoryToDelete) return;
    deleteCategory(categoryToDelete.id, modalCategoryMode);
    setCategoryToDelete(null);
  };

  // Count AI wallpapers per AI category & Classic non-AI wallpapers per Classic category
  const validAiCatIds = useMemo(
    () => new Set(aiCategoriesTree.map((c) => c.id)),
    [aiCategoriesTree]
  );

  const aiCategoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    wallpapers.forEach((wp) => {
      if (!isWallpaperAiCreated(wp)) return;
      const effId = getEffectiveAiCategoryId(wp, validAiCatIds);
      counts[effId] = (counts[effId] || 0) + 1;
    });
    return counts;
  }, [wallpapers, validAiCatIds]);

  const classicCategoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    wallpapers.forEach((wp) => {
      if (isWallpaperAiCreated(wp)) return;
      counts[wp.category_id] = (counts[wp.category_id] || 0) + 1;
    });
    return counts;
  }, [wallpapers]);

  const categoryCounts =
    activeCategoryMode === 'ai' ? aiCategoryCounts : classicCategoryCounts;

  const handleOpenCreateCategory = (mode: 'ai' | 'classic' = activeCategoryMode) => {
    setModalCategoryMode(mode);
    setCatName('');
    setCatSlug('');
    setCatParentId('root');
    setCatDescription('');
    setEditingCategory(null);
    setIsCreateCategoryModalOpen(true);
  };

  const handleOpenEditCategory = (cat: CategoryItem, mode: 'ai' | 'classic' = activeCategoryMode) => {
    setModalCategoryMode(mode);
    setEditingCategory(cat);
    setCatName(cat.name);
    setCatSlug(cat.slug);
    setCatParentId(cat.parentId || 'root');
    setCatDescription(cat.description || '');
    setIsCreateCategoryModalOpen(true);
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;

    if (editingCategory) {
      updateCategory(
        editingCategory.id,
        {
          name: catName.trim(),
          slug: catSlug.trim() || catName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          parentId: catParentId === 'root' ? null : catParentId,
          description: catDescription.trim(),
        },
        modalCategoryMode
      );
    } else {
      addCategory(
        catName.trim(),
        catParentId === 'root' ? null : catParentId,
        catDescription.trim(),
        catSlug.trim(),
        modalCategoryMode
      );
    }
    setIsCreateCategoryModalOpen(false);
  };

  // --- DUAL GALLERY WALLPAPERS MANAGEMENT STATE (AI + AI STUDIO vs CLASSIC) ---
  const activeWallpaperMode: 'ai' | 'classic' =
    activeTab === 'wallpapers_ai'
      ? 'ai'
      : activeTab === 'wallpapers_classic'
      ? 'classic'
      : isAiOnlyMode
      ? 'ai'
      : 'classic';

  const isWallpapersSectionActive =
    activeTab === 'wallpapers' ||
    activeTab === 'wallpapers_ai' ||
    activeTab === 'wallpapers_classic';

  const [gallerySearch, setGallerySearch] = useState('');
  const [aiSourceFilter, setAiSourceFilter] = useState<'all' | 'studio' | 'uploaded'>('all');
  const [galleryCategoryFilter, setGalleryCategoryFilter] = useState('all');
  const [galleryOrientationFilter, setGalleryOrientationFilter] = useState('all');
  const [galleryNsfwFilter, setGalleryNsfwFilter] = useState('all');
  const [isSyncingWallpapers, setIsSyncingWallpapers] = useState(false);
  const [selectedWallpaperIds, setSelectedWallpaperIds] = useState<string[]>([]);
  const [batchTargetAiCategoryId, setBatchTargetAiCategoryId] = useState<string>('people');
  const [batchTargetClassicCategoryId, setBatchTargetClassicCategoryId] = useState<string>('abstract');

  // Reset category filter and selection when switching between AI and Classic wallpaper management
  useEffect(() => {
    setGalleryCategoryFilter('all');
    setSelectedWallpaperIds([]);
  }, [activeWallpaperMode]);

  useEffect(() => {
    if (aiCategoriesTree.length > 0 && !aiCategoriesTree.some((c) => c.id === batchTargetAiCategoryId)) {
      setBatchTargetAiCategoryId(aiCategoriesTree[0].id);
    }
  }, [aiCategoriesTree, batchTargetAiCategoryId]);

  // Automatically sync latest published AI Studio creations & gallery items when opening Wallpaper Management
  useEffect(() => {
    if (isWallpapersSectionActive) {
      refreshWallpapersFromServer().catch(() => {});
    }
  }, [isWallpapersSectionActive, refreshWallpapersFromServer]);

  const handleSyncWallpapers = async () => {
    setIsSyncingWallpapers(true);
    try {
      await refreshWallpapersFromServer();
      showToast({
        type: 'success',
        title: 'Wallpapers & AI Studio Synced',
        message: 'Loaded latest published AI Studio creations and gallery wallpapers.',
      });
    } finally {
      setIsSyncingWallpapers(false);
    }
  };

  // Site Version & Dynamic Sitemap state
  const [versionInput, setVersionInput] = useState(siteVersion);
  const [sitemapXml, setSitemapXml] = useState<string>('');
  const [sitemapUrlCount, setSitemapUrlCount] = useState<number>(0);
  const [isDeployingSitemap, setIsDeployingSitemap] = useState<boolean>(false);
  const [sitemapDeployedAt, setSitemapDeployedAt] = useState<string | null>(null);
  const [isSitemapUrlCopied, setIsSitemapUrlCopied] = useState<boolean>(false);
  const [showLiveUrlBanner, setShowLiveUrlBanner] = useState<boolean>(false);
  const [indexNowInfo, setIndexNowInfo] = useState<{
    key: string;
    keyLocation: string;
    totalCanonicalUrls: number;
    lastSync: {
      lastAttemptAt: string;
      lastSuccessAt?: string | null;
      statusCode: number | null;
      submittedCount: number;
      ok: boolean;
      message: string;
    } | null;
  } | null>(null);
  const [isPingingIndexNow, setIsPingingIndexNow] = useState<boolean>(false);
  // Sub-tabs for Site & Upload Policies section
  const [siteSettingsSubTab, setSiteSettingsSubTab] = useState<'announcement_version' | 'upload_rules' | 'sitemap'>('announcement_version');

  const approvedWallpapers = useMemo(
    () => wallpapers.filter((w) => w.status === 'Approved'),
    [wallpapers]
  );

  const aiApprovedWallpapers = useMemo(
    () => approvedWallpapers.filter((w) => isWallpaperAiCreated(w)),
    [approvedWallpapers]
  );

  const aiStudioApprovedCount = useMemo(
    () => aiApprovedWallpapers.filter((w) => isAiStudioCreation(w)).length,
    [aiApprovedWallpapers]
  );

  const aiUploadedApprovedCount = aiApprovedWallpapers.length - aiStudioApprovedCount;

  const classicApprovedWallpapers = useMemo(
    () => approvedWallpapers.filter((w) => !isWallpaperAiCreated(w)),
    [approvedWallpapers]
  );

  const flatCategoryLookup = useMemo(() => {
    const map: Record<string, { name: string; path: string[] }> = {};
    aiCategoriesTree.forEach((p) => {
      map[p.id] = { name: p.name, path: [p.name] };
      p.children?.forEach((c) => {
        map[c.id] = { name: c.name, path: [p.name, c.name] };
      });
    });
    classicCategoriesTree.forEach((p) => {
      if (!map[p.id]) map[p.id] = { name: p.name, path: [p.name] };
      p.children?.forEach((c) => {
        if (!map[c.id]) map[c.id] = { name: c.name, path: [p.name, c.name] };
      });
    });
    return map;
  }, [aiCategoriesTree, classicCategoriesTree]);

  const handleQuickCategoryChange = (wp: Wallpaper, newCategoryId: string) => {
    if (activeWallpaperMode === 'ai') {
      const updates = buildAiSectionUpdates(wp, newCategoryId, aiCategoriesTree);
      updateWallpaper(wp.id, updates);
    } else {
      const updates = buildClassicSectionUpdates(wp, newCategoryId, classicCategoriesTree);
      updateWallpaper(wp.id, updates);
    }
  };

  const handleMoveToAiGallery = (wp: Wallpaper, chosenAiCatId?: string) => {
    const targetAiCat = chosenAiCatId || getEffectiveAiCategoryId(wp, validAiCatIds);
    const updates = buildAiSectionUpdates(wp, targetAiCat, aiCategoriesTree);
    updateWallpaper(wp.id, updates);
    setSelectedWallpaperIds((prev) => prev.filter((id) => id !== wp.id));
    const catName = aiCategoriesTree.find((c) => c.id === targetAiCat)?.name || targetAiCat;
    showToast({
      type: 'success',
      title: 'Moved to AI Gallery',
      message: `"${wp.title}" moved from Classic to AI Gallery (${catName}).`,
    });
  };

  const handleMoveToClassicGallery = (wp: Wallpaper, chosenClassicCatId?: string) => {
    if (isAiStudioCreation(wp)) return;
    const targetClassicCat = chosenClassicCatId || classicCategoriesTree[0]?.id || 'abstract';
    const updates = buildClassicSectionUpdates(wp, targetClassicCat, classicCategoriesTree);
    updateWallpaper(wp.id, updates);
    setSelectedWallpaperIds((prev) => prev.filter((id) => id !== wp.id));
    showToast({
      type: 'info',
      title: 'Moved to Classic Gallery',
      message: `"${wp.title}" moved to Classic Gallery.`,
    });
  };

  const handleBatchMoveSelectedToAi = () => {
    if (selectedWallpaperIds.length === 0) return;
    const idSet = new Set(selectedWallpaperIds);
    const targets = classicApprovedWallpapers.filter((w) => idSet.has(w.id));
    targets.forEach((wp) => {
      const updates = buildAiSectionUpdates(wp, batchTargetAiCategoryId, aiCategoriesTree);
      updateWallpaper(wp.id, updates);
    });
    const catName =
      aiCategoriesTree.find((c) => c.id === batchTargetAiCategoryId)?.name || batchTargetAiCategoryId;
    setSelectedWallpaperIds([]);
    showToast({
      type: 'success',
      title: `Moved ${targets.length} Wallpaper${targets.length === 1 ? '' : 's'} to AI Gallery`,
      message: `Assigned to AI category "${catName}".`,
    });
  };

  const handleBatchReassignAiCategory = () => {
    if (selectedWallpaperIds.length === 0) return;
    const idSet = new Set(selectedWallpaperIds);
    const targets = aiApprovedWallpapers.filter((w) => idSet.has(w.id));
    targets.forEach((wp) => {
      const updates = buildAiSectionUpdates(wp, batchTargetAiCategoryId, aiCategoriesTree);
      updateWallpaper(wp.id, updates);
    });
    const catName =
      aiCategoriesTree.find((c) => c.id === batchTargetAiCategoryId)?.name || batchTargetAiCategoryId;
    setSelectedWallpaperIds([]);
    showToast({
      type: 'success',
      title: `Updated ${targets.length} AI Wallpaper${targets.length === 1 ? '' : 's'}`,
      message: `Assigned to AI category "${catName}".`,
    });
  };

  const handleBatchMoveSelectedToClassic = () => {
    if (selectedWallpaperIds.length === 0) return;
    const idSet = new Set(selectedWallpaperIds);
    const targets = aiApprovedWallpapers.filter((w) => idSet.has(w.id) && !isAiStudioCreation(w));
    targets.forEach((wp) => {
      const updates = buildClassicSectionUpdates(wp, batchTargetClassicCategoryId, classicCategoriesTree);
      updateWallpaper(wp.id, updates);
    });
    setSelectedWallpaperIds([]);
    showToast({
      type: 'info',
      title: `Moved ${targets.length} Wallpaper${targets.length === 1 ? '' : 's'} to Classic`,
      message: 'Selected uploaded wallpapers moved to Classic Gallery.',
    });
  };

  const filteredGalleryWallpapers = useMemo(() => {
    const sourcePool =
      activeWallpaperMode === 'ai' ? aiApprovedWallpapers : classicApprovedWallpapers;

    return sourcePool.filter((w) => {
      if (activeWallpaperMode === 'ai') {
        const fromStudio = isAiStudioCreation(w);
        if (aiSourceFilter === 'studio' && !fromStudio) return false;
        if (aiSourceFilter === 'uploaded' && fromStudio) return false;
      }

      if (galleryCategoryFilter !== 'all') {
        if (activeWallpaperMode === 'ai') {
          const effCat = getEffectiveAiCategoryId(w, validAiCatIds);
          if (effCat !== galleryCategoryFilter && w.category_id !== galleryCategoryFilter) {
            return false;
          }
        } else {
          const selectedParent = classicCategoriesTree.find((p) => p.id === galleryCategoryFilter);
          const childIds = selectedParent?.children?.map((c) => c.id) || [];
          if (w.category_id !== galleryCategoryFilter && !childIds.includes(w.category_id)) {
            return false;
          }
        }
      }

      if (galleryOrientationFilter !== 'all' && w.orientation !== galleryOrientationFilter) {
        return false;
      }
      if (galleryNsfwFilter === 'nsfw' && !w.is_nsfw) return false;
      if (galleryNsfwFilter === 'sfw' && w.is_nsfw) return false;
      if (gallerySearch.trim()) {
        const q = gallerySearch.toLowerCase().trim();
        const matchesTitle = w.title.toLowerCase().includes(q);
        const matchesDesc = (w.description || '').toLowerCase().includes(q);
        const matchesTags = w.tags.some((t) => t.toLowerCase().includes(q));
        const matchesUploader = w.uploader_name.toLowerCase().includes(q);
        if (!matchesTitle && !matchesDesc && !matchesTags && !matchesUploader) return false;
      }
      return true;
    });
  }, [
    activeWallpaperMode,
    aiApprovedWallpapers,
    classicApprovedWallpapers,
    aiSourceFilter,
    galleryCategoryFilter,
    galleryOrientationFilter,
    galleryNsfwFilter,
    gallerySearch,
    validAiCatIds,
    classicCategoriesTree,
  ]);

  // --- FORM SETTINGS LOCAL STATE ---
  const [localFormSettings, setLocalFormSettings] = useState(formSettings);

  useEffect(() => {
    setLocalFormSettings(formSettings);
  }, [formSettings]);

  const handleSaveFormSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateFormSettings(localFormSettings);
  };

  const handleToggleAnnouncementBanner = (checked: boolean) => {
    setLocalFormSettings((prev) => ({ ...prev, showAnnouncementBanner: checked }));
    updateFormSettings({ showAnnouncementBanner: checked });
  };

  const handleSaveAnnouncementBannerText = () => {
    updateFormSettings({
      showAnnouncementBanner: localFormSettings.showAnnouncementBanner,
      announcementBannerText: localFormSettings.announcementBannerText,
    });
  };

  const LIVE_SITEMAP_BASE_URL = 'https://mydesktop.club';
  const LIVE_SITEMAP_URL = `${LIVE_SITEMAP_BASE_URL}/sitemap.xml`;

  const generateDynamicSitemapXml = () => {
    const baseUrl = LIVE_SITEMAP_BASE_URL;
    const now = new Date().toISOString().split('T')[0];

    const staticRoutes = [
      { loc: `${baseUrl}/`, priority: '1.0', changefreq: 'daily' },
      { loc: `${baseUrl}/gallery`, priority: '0.9', changefreq: 'daily' },
      { loc: `${baseUrl}/clubhouse`, priority: '0.8', changefreq: 'daily' },
      { loc: `${baseUrl}/rules`, priority: '0.5', changefreq: 'monthly' },
    ];

    const categoryRoutes: { loc: string; priority: string; changefreq: string }[] = [];
    const seenCats = new Set<string>([`${baseUrl}/gallery`, `${baseUrl}/`]);
    categoriesTree.forEach((parent) => {
      const resolvedParent = resolveCanonicalTagTarget(parent.id);
      if (resolvedParent.canonicalUrl && !seenCats.has(resolvedParent.canonicalUrl)) {
        seenCats.add(resolvedParent.canonicalUrl);
        categoryRoutes.push({
          loc: resolvedParent.canonicalUrl,
          priority: '0.8',
          changefreq: 'weekly',
        });
      }
    });

    const wallpaperRoutes = approvedWallpapers
      .filter((w) => Boolean(w.url && !w.url.startsWith('blob:')))
      .map((w) => {
        let imageUrl = w.url;
        if (!imageUrl.startsWith('http://') && !imageUrl.startsWith('https://')) {
          imageUrl = `${baseUrl}${imageUrl.startsWith('/') ? '' : '/'}${imageUrl}`;
        }
        imageUrl = imageUrl.replace(/^http:\/\//i, 'https://');
        return {
          loc: `${baseUrl}/wallpaper/${encodeURIComponent(w.id)}`,
          priority: '0.8',
          changefreq: 'monthly',
          title: w.title || 'Free Desktop Wallpaper',
          image: imageUrl,
          caption: w.description || `${w.title} wallpaper`,
        };
      });

    const totalCount = staticRoutes.length + categoryRoutes.length + wallpaperRoutes.length;
    setSitemapUrlCount(totalCount);

    const escapeXml = (str: string) =>
      str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${staticRoutes
  .map(
    (r) => `  <url>
    <loc>${r.loc}</loc>
    <lastmod>${now}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
  )
  .join('\n')}
${categoryRoutes
  .map(
    (r) => `  <url>
    <loc>${r.loc}</loc>
    <lastmod>${now}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
  )
  .join('\n')}
${wallpaperRoutes
  .map(
    (w) => `  <url>
    <loc>${w.loc}</loc>
    <lastmod>${now}</lastmod>
    <changefreq>${w.changefreq}</changefreq>
    <priority>${w.priority}</priority>
    <image:image>
      <image:loc>${escapeXml(w.image)}</image:loc>
      <image:title>${escapeXml(w.title)}</image:title>
      <image:caption>${escapeXml(w.caption)}</image:caption>
    </image:image>
  </url>`
  )
  .join('\n')}
</urlset>`;

    setSitemapXml(xml);
    return { xml, totalCount };
  };

  const handleGenerateAndDeploySitemap = async () => {
    setIsDeployingSitemap(true);
    try {
      const { xml, totalCount } = generateDynamicSitemapXml();
      const res = await fetch('/api/sitemap', {
        method: 'POST',
        headers: getAuthHeaders({
          'Content-Type': 'application/json',
        }),
        body: JSON.stringify({ xml }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to overwrite sitemap.xml');
      }

      const timeString = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setSitemapDeployedAt(timeString);
      setShowLiveUrlBanner(true);

      showToast({
        type: 'success',
        title: 'sitemap.xml Overwritten & Deployed Live',
        message: `Overwrote site code sitemap.xml with ${totalCount} URLs. Live URL: ${LIVE_SITEMAP_URL}`,
      });
    } catch (err: any) {
      console.error('Failed to deploy sitemap:', err);
      showToast({
        type: 'error',
        title: 'Sitemap Deployment Error',
        message: err?.message || 'Could not overwrite sitemap.xml on server.',
      });
    } finally {
      setIsDeployingSitemap(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'form_settings' && siteSettingsSubTab === 'sitemap' && !indexNowInfo) {
      fetch('/api/admin/indexnow/status', { headers: getAuthHeaders() })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.success) {
            setIndexNowInfo({
              key: data.key,
              keyLocation: data.keyLocation,
              totalCanonicalUrls: data.totalCanonicalUrls || 0,
              lastSync: data.lastSync || null,
            });
          }
        })
        .catch(() => {});
    }
  }, [activeTab, siteSettingsSubTab]);

  const handlePingIndexNow = async () => {
    setIsPingingIndexNow(true);
    try {
      const res = await fetch('/api/admin/indexnow/submit', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({}),
      });
      const data = await res.json();
      setIndexNowInfo((prev) => ({
        key: data.key || prev?.key || '',
        keyLocation: data.keyLocation || prev?.keyLocation || '',
        totalCanonicalUrls: data.submittedCount || prev?.totalCanonicalUrls || 0,
        lastSync: {
          lastAttemptAt: data.lastAttemptAt || new Date().toISOString(),
          lastSuccessAt: data.lastSuccessAt || null,
          statusCode: data.statusCode ?? null,
          submittedCount: data.submittedCount || 0,
          ok: Boolean(data.success),
          message: data.message || 'IndexNow ping completed.',
        },
      }));

      if (!res.ok || !data.success) {
        throw new Error(data.message || data.error || 'IndexNow submission returned an error');
      }

      showToast({
        type: 'success',
        title: 'IndexNow Ping Sent',
        message: data.message || `Notified Bing, DuckDuckGo, Yahoo, Copilot & Yandex for ${data.submittedCount} URLs.`,
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'IndexNow Ping Notice',
        message: err?.message || 'Could not reach api.indexnow.org.',
      });
    } finally {
      setIsPingingIndexNow(false);
    }
  };

  const handleCopyLiveSitemapUrl = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    navigator.clipboard.writeText(LIVE_SITEMAP_URL);
    setIsSitemapUrlCopied(true);
    setTimeout(() => setIsSitemapUrlCopied(false), 3500);
    showToast({
      type: 'success',
      title: 'Sitemap URL Copied!',
      message: `${LIVE_SITEMAP_URL} copied to clipboard for Google & Bing webmaster tools.`,
    });
  };

  const handleDownloadSitemap = () => {
    const xml = sitemapXml || generateDynamicSitemapXml().xml;
    const blob = new Blob([xml], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'sitemap.xml';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast({
      type: 'success',
      title: 'Sitemap Downloaded',
      message: 'Downloaded dynamic sitemap.xml with live wallpapers and categories.',
    });
  };

  const handleCopySitemap = () => {
    const xml = sitemapXml || generateDynamicSitemapXml().xml;
    navigator.clipboard.writeText(xml);
    showToast({
      type: 'info',
      title: 'Sitemap Copied',
      message: 'Dynamic sitemap XML copied to clipboard.',
    });
  };

  return (
    <div className="w-full space-y-4">
      {/* Consolidated Update Controls on First Admin Screen */}
      <AdminUpdateCenter />

      {/* Top Banner / Header with Section Navigation */}
      <div className="p-4 sm:p-5 vault-panel">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[10px] bg-[#070B14] border border-[#0A84FF]/40 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#0A84FF]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-[#F5F5F7] tracking-tight">
                  Admin Management Console
                </h1>
                <span className="px-2 py-0.5 rounded-[6px] text-[10px] font-mono font-bold bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30">
                  {currentUser?.name || 'Bricktop'} (Administrator)
                </span>
              </div>
              <p className="text-[12px] text-slate-300 mt-0.5">
                Full administration of categories, wallpapers already in the gallery, submission form settings, and moderation.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">

            {!isAdmin ? (
              <button
                onClick={() => switchUser('admin')}
                className="vault-btn-primary"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Switch to Admin (Bricktop)</span>
              </button>
            ) : (
              <span className="vault-btn !text-emerald-400 !border-emerald-500/40 !bg-emerald-500/10">
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Admin Rights Active</span>
              </span>
            )}
          </div>
        </div>

        {/* Mobile Quick-Jump Section Dropdown */}
        <div className="md:hidden mt-3 pt-3 border-t border-white/10">
          <label className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center justify-between">
            <span>Admin Control Panel:</span>
            <span className="text-amber-400 font-bold">Mobile View</span>
          </label>
          <select
            value={
              activeTab === 'categories'
                ? isAiOnlyMode
                  ? 'categories_ai'
                  : 'categories_classic'
                : activeTab === 'wallpapers'
                ? isAiOnlyMode
                  ? 'wallpapers_ai'
                  : 'wallpapers_classic'
                : activeTab
            }
            onChange={(e) => setActiveTab(e.target.value as any)}
            className="w-full px-3 py-2.5 rounded-[10px] bg-[#070B14] border border-[#0A84FF]/50 text-white font-bold text-xs focus:outline-none focus:ring-2 focus:ring-[#0A84FF] shadow-lg"
          >
            <option value="analytics">📊 Live Analytics</option>
            <option value="maintenance">🚀 Host Updates &amp; Bundler ({CURRENT_APP_VERSION})</option>
            <option value="moderation">🛡️ Moderation Queue ({pendingWallpapers.length})</option>
            <option value="categories_ai">✨ AI Categories ({aiCategoriesTree.length})</option>
            <option value="categories_classic">🖼️ Classic Categories ({classicCategoriesTree.length})</option>
            <option value="wallpapers_ai">✨ AI Wallpapers &amp; Studio ({aiApprovedWallpapers.length})</option>
            <option value="wallpapers_classic">🖼️ Classic Wallpapers ({classicApprovedWallpapers.length})</option>
            <option value="users">👥 User Management ({users.length})</option>
            <option value="forum">💬 Forum &amp; Clubhouse ({forumThreads.length})</option>
            <option value="form_settings">⚙️ Site Policies &amp; Submission Rules</option>
            <option value="audit">📜 Audit History ({auditLog.length})</option>
          </select>
        </div>

        {/* Main Admin Tabs with Horizontal Swipe on Mobile */}
        <div className="mt-3 md:mt-4 pt-2 md:pt-3 border-t border-[#3A3A3C] flex items-center gap-1.5 md:gap-2 overflow-x-auto no-scrollbar pb-1 touch-pan-x flex-nowrap md:flex-wrap">
          {/* Tab 0: Live Analytics */}
          <button
            onClick={() => setActiveTab('analytics')}
            className={`vault-btn ${
              activeTab === 'analytics' ? 'vault-btn-active' : ''
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 text-[#409CFF]" />
            <span>Analytics</span>
          </button>

          {/* Tab 1A: AI Categories */}
          <button
            onClick={() => setActiveTab('categories_ai')}
            className={`vault-btn ${
              isCategoriesSectionActive && activeCategoryMode === 'ai' ? 'vault-btn-active' : ''
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
            <span>AI Categories ({aiCategoriesTree.length})</span>
          </button>

          {/* Tab 1B: Classic Categories */}
          <button
            onClick={() => setActiveTab('categories_classic')}
            className={`vault-btn ${
              isCategoriesSectionActive && activeCategoryMode === 'classic' ? 'vault-btn-active' : ''
            }`}
          >
            <FolderTree className="w-3.5 h-3.5 text-[#409CFF]" />
            <span>Classic Categories ({classicCategoriesTree.length})</span>
          </button>

          {/* Tab 2A: AI Wallpapers & Published AI Studio Creations */}
          <button
            onClick={() => setActiveTab('wallpapers_ai')}
            className={`vault-btn ${
              isWallpapersSectionActive && activeWallpaperMode === 'ai' ? 'vault-btn-active' : ''
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
            <span>AI Wallpapers ({aiApprovedWallpapers.length})</span>
          </button>

          {/* Tab 2B: Classic Non-AI Wallpapers */}
          <button
            onClick={() => setActiveTab('wallpapers_classic')}
            className={`vault-btn ${
              isWallpapersSectionActive && activeWallpaperMode === 'classic' ? 'vault-btn-active' : ''
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5 text-[#409CFF]" />
            <span>Classic Wallpapers ({classicApprovedWallpapers.length})</span>
          </button>

          {/* Tab 3: Moderation Queue */}
          <button
            onClick={() => setActiveTab('moderation')}
            className={`vault-btn ${
              activeTab === 'moderation' ? 'vault-btn-active' : ''
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Pending Queue</span>
            {pendingWallpapers.length > 0 && (
              <span className="w-4 h-4 rounded-full bg-[#007AFF] text-white text-[10px] font-bold flex items-center justify-center">
                {pendingWallpapers.length}
              </span>
            )}
          </button>

          {/* Tab 4: User Management */}
          <button
            onClick={() => setActiveTab('users')}
            className={`vault-btn ${
              activeTab === 'users' ? 'vault-btn-active' : ''
            }`}
          >
            <Users className="w-3.5 h-3.5 text-purple-400" />
            <span>User Management ({users.length})</span>
          </button>

          {/* Tab 5: Forum & Clubhouse */}
          <button
            onClick={() => setActiveTab('forum')}
            className={`vault-btn ${
              activeTab === 'forum' ? 'vault-btn-active' : ''
            }`}
          >
            <MessagesSquare className="w-3.5 h-3.5 text-amber-400" />
            <span>Forum Management ({forumThreads.length})</span>
          </button>

          {/* Tab 6: Site Policies & Settings */}
          <button
            onClick={() => setActiveTab('form_settings')}
            className={`vault-btn ${
              activeTab === 'form_settings' ? 'vault-btn-active' : ''
            }`}
          >
            <Sliders className="w-3.5 h-3.5 text-sky-400" />
            <span>Site Policies & Settings</span>
          </button>

          {/* Tab 7: Audit Log */}
          <button
            onClick={() => setActiveTab('audit')}
            className={`vault-btn ${
              activeTab === 'audit' ? 'vault-btn-active' : ''
            }`}
          >
            <History className="w-3.5 h-3.5 text-slate-400" />
            <span>Audit History ({auditLog.length})</span>
          </button>

          {/* Tab 8: Site Maintenance Controls */}
          <button
            onClick={() => setActiveTab('maintenance')}
            className={`vault-btn relative ${
              activeTab === 'maintenance' ? 'vault-btn-active' : ''
            }`}
          >
            <Wrench className="w-3.5 h-3.5 text-amber-400" />
            <span>Site Maintenance</span>
            {activeMaintenanceCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse">
                {activeMaintenanceCount} Active
              </span>
            )}
          </button>
        </div>
      </div>

      {/* ========================================================= */}
      {/* TAB 0: LIVE PLATFORM ANALYTICS                            */}
      {/* ========================================================= */}
      {activeTab === 'analytics' && (
        <Suspense
          fallback={
            <div className="p-10 vault-panel flex items-center justify-center gap-3 text-xs text-slate-300">
              <div className="w-5 h-5 rounded-full border-2 border-[#0A84FF] border-t-transparent animate-spin" />
              <span>Loading verified platform analytics...</span>
            </div>
          }
        >
          <AdminAnalyticsSection />
        </Suspense>
      )}

      {/* ========================================================= */}
      {/* TAB 1: DUAL CATEGORIES MANAGEMENT (AI & CLASSIC)          */}
      {/* ========================================================= */}
      {isCategoriesSectionActive && (
        <div className="space-y-4">
          {/* Side-by-Side Section Selector Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Section A: AI Category Management */}
            <div
              onClick={() => setActiveTab('categories_ai')}
              className={`p-4 rounded-[10px] border cursor-pointer transition-all ${
                activeCategoryMode === 'ai'
                  ? 'bg-purple-500/15 border-purple-500/60 ring-1 ring-purple-500/40 shadow-lg'
                  : 'vault-panel border-white/10 hover:border-purple-500/40 opacity-80 hover:opacity-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-300">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white">AI-Only Category Management</span>
                      {activeCategoryMode === 'ai' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-600 text-white">
                          Selected
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Streamlined AI categories used by the AI-Only Gallery &amp; AI Wallpaper Studio ({aiCategoriesTree.length} categories).
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Section B: Classic Category Management */}
            <div
              onClick={() => setActiveTab('categories_classic')}
              className={`p-4 rounded-[10px] border cursor-pointer transition-all ${
                activeCategoryMode === 'classic'
                  ? 'bg-[#0A84FF]/15 border-[#0A84FF]/60 ring-1 ring-[#0A84FF]/40 shadow-lg'
                  : 'vault-panel border-white/10 hover:border-[#0A84FF]/40 opacity-80 hover:opacity-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#0A84FF]/20 border border-[#0A84FF]/40 flex items-center justify-center text-[#409CFF]">
                    <FolderTree className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white">Classic Category Management</span>
                      {activeCategoryMode === 'classic' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0A84FF] text-white">
                          Selected
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Original multi-tier Classic categories &amp; subcategories with A.I. Creations removed ({classicCategoriesTree.length} top-level).
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Active Tree Header & Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-[10px] vault-panel">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2 flex-wrap">
                {activeCategoryMode === 'ai' ? (
                  <>
                    <Sparkles className="w-4 h-4 text-purple-400" />
                    <span>AI-Only Categories Hierarchy</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                      AI SECTION · LIVE
                    </span>
                  </>
                ) : (
                  <>
                    <FolderTree className="w-4 h-4 text-[#409CFF]" />
                    <span>Classic Categories Hierarchy (Non-AI)</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30">
                      CLASSIC SECTION · LIVE
                    </span>
                  </>
                )}
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                {activeCategoryMode === 'ai'
                  ? 'Manage the streamlined AI categories required when publishing from AI Studio or uploading AI creations.'
                  : 'Manage top-level and subcategories for Classic non-AI wallpapers.'}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setIsAiOnlyMode(activeCategoryMode === 'ai');
                  showToast({
                    type: 'info',
                    title: activeCategoryMode === 'ai' ? 'Site Switched to AI-Only' : 'Site Switched to Classic',
                    message: `Active gallery mode is now ${activeCategoryMode === 'ai' ? 'AI-Only' : 'Classic'}.`,
                  });
                }}
                className="vault-btn !h-8.5 text-xs"
              >
                <Globe className="w-3.5 h-3.5 text-sky-400" />
                <span>
                  {isAiOnlyMode === (activeCategoryMode === 'ai')
                    ? `Viewing ${activeCategoryMode === 'ai' ? 'AI' : 'Classic'} Mode`
                    : `Switch Site to ${activeCategoryMode === 'ai' ? 'AI' : 'Classic'}`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => resetCategoriesToDefault(activeCategoryMode)}
                className="vault-btn !h-8.5 text-xs text-slate-300 hover:text-white"
                title={`Reset ${activeCategoryMode === 'ai' ? 'AI' : 'Classic'} categories to defaults`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reset Defaults</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenCreateCategory(activeCategoryMode)}
                className="vault-btn-primary !h-8.5 text-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Create {activeCategoryMode === 'ai' ? 'AI' : 'Classic'} Category</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {managedCategoryTree.map((parent) => {
              const parentCount =
                (categoryCounts[parent.id] || 0) +
                (parent.children?.reduce((acc, c) => acc + (categoryCounts[c.id] || 0), 0) || 0);
              return (
                <div
                  key={parent.id}
                  className="p-4 rounded-[10px] vault-panel space-y-3"
                >
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/10">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-white">{parent.name}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-[4px] bg-white/10 text-sky-300 border border-white/10">
                          /{parent.slug}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            activeCategoryMode === 'ai'
                              ? 'bg-purple-500/20 text-purple-300 border-purple-500/30'
                              : 'bg-[#0A84FF]/20 text-[#409CFF] border-[#0A84FF]/30'
                          }`}
                        >
                          {parentCount} {activeCategoryMode === 'ai' ? 'AI' : 'Classic'} wallpapers
                        </span>
                      </div>
                      {parent.description && (
                        <p className="text-xs text-slate-300 mt-1">{parent.description}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleOpenEditCategory(parent, activeCategoryMode)}
                        className="vault-btn !h-7 !w-7 !p-0"
                        title="Edit category"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleRequestDeleteCategory(parent, activeCategoryMode)}
                        className="vault-btn-danger !h-7 !w-7 !p-0"
                        title="Delete category"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Subcategories */}
                  <div className="space-y-1.5 pl-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Subcategories ({parent.children?.length || 0}):
                    </span>
                    {parent.children && parent.children.length > 0 ? (
                      <div className="space-y-1">
                        {parent.children.map((child) => {
                          const childCount = categoryCounts[child.id] || 0;
                          return (
                            <div
                              key={child.id}
                              className="flex items-center justify-between p-2 rounded-[8px] vault-card text-xs text-slate-200"
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-slate-500">↳</span>
                                <span className="font-semibold text-white">{child.name}</span>
                                <span className="text-[10px] font-mono text-slate-400">
                                  ({child.slug})
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/5 text-slate-300 border border-white/10">
                                  {childCount} wp
                                </span>
                                <button
                                  onClick={() => handleOpenEditCategory(child, activeCategoryMode)}
                                  className="vault-btn !h-6 !w-6 !p-0 text-slate-300 hover:text-white"
                                  title="Edit sub-category"
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>
                                <button
                                  onClick={() => handleRequestDeleteCategory(child, activeCategoryMode)}
                                  className="vault-btn-danger !h-6 !w-6 !p-0"
                                  title="Delete sub-category"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs italic text-slate-500">
                        {activeCategoryMode === 'ai'
                          ? 'Flat top-level AI category (no subcategories)'
                          : 'No subcategories yet'}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: DUAL WALLPAPER MANAGEMENT (AI + STUDIO vs CLASSIC) */}
      {/* ========================================================= */}
      {isWallpapersSectionActive && (
        <div className="space-y-4">
          {/* Side-by-Side Wallpaper Console Selector Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Section A: AI Wallpapers + Published AI Studio Creations */}
            <div
              onClick={() => setActiveTab('wallpapers_ai')}
              className={`p-4 rounded-[10px] border cursor-pointer transition-all ${
                activeWallpaperMode === 'ai'
                  ? 'bg-purple-500/15 border-purple-500/60 ring-1 ring-purple-500/40 shadow-lg'
                  : 'vault-panel border-white/10 hover:border-purple-500/40 opacity-80 hover:opacity-100'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-300 shrink-0 mt-0.5">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-white">
                        AI Wallpapers &amp; AI Studio Creations
                      </span>
                      {activeWallpaperMode === 'ai' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-600 text-white">
                          Selected
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Manage uploaded AI wallpapers and published AI Wallpaper Studio creations together in one place.
                    </p>
                    <div className="flex items-center gap-1.5 mt-2 flex-wrap text-[10px] font-mono">
                      <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-200 border border-purple-500/30 font-bold">
                        {aiApprovedWallpapers.length} Total Live AI
                      </span>
                      <span className="px-2 py-0.5 rounded bg-fuchsia-500/20 text-fuchsia-200 border border-fuchsia-500/30">
                        ✨ {aiStudioApprovedCount} AI Studio Published
                      </span>
                      <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-200 border border-indigo-500/30">
                        📤 {aiUploadedApprovedCount} AI Uploads
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Section B: Classic Non-AI Wallpapers */}
            <div
              onClick={() => setActiveTab('wallpapers_classic')}
              className={`p-4 rounded-[10px] border cursor-pointer transition-all ${
                activeWallpaperMode === 'classic'
                  ? 'bg-[#0A84FF]/15 border-[#0A84FF]/60 ring-1 ring-[#0A84FF]/40 shadow-lg'
                  : 'vault-panel border-white/10 hover:border-[#0A84FF]/40 opacity-80 hover:opacity-100'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#0A84FF]/20 border border-[#0A84FF]/40 flex items-center justify-center text-[#409CFF] shrink-0 mt-0.5">
                    <ImageIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-white">
                        Classic Wallpaper Management
                      </span>
                      {activeWallpaperMode === 'classic' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0A84FF] text-white">
                          Selected
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Manage traditional non-AI photography, digital vectors, and Classic desktop wallpapers separately from AI content.
                    </p>
                    <div className="flex items-center gap-1.5 mt-2 flex-wrap text-[10px] font-mono">
                      <span className="px-2 py-0.5 rounded bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30 font-bold">
                        {classicApprovedWallpapers.length} Live Classic Wallpapers
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        AI Creations Excluded
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Active Section Header + AI Studio Sub-Filter Controls */}
          <div className="p-4 rounded-[10px] vault-panel flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2 flex-wrap">
                {activeWallpaperMode === 'ai' ? (
                  <>
                    <Sparkles className="w-4 h-4 text-purple-400" />
                    <span>AI Wallpaper Console</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                      AI SECTION + AI STUDIO PUBLISHED · LIVE
                    </span>
                  </>
                ) : (
                  <>
                    <ImageIcon className="w-4 h-4 text-[#409CFF]" />
                    <span>Classic Wallpaper Console (Non-AI)</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30">
                      CLASSIC SECTION · LIVE
                    </span>
                  </>
                )}
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                {activeWallpaperMode === 'ai'
                  ? 'Includes both published AI Studio creations and uploaded AI wallpapers. Edit categories inline, open full metadata editor, unpublish back to private Studio drafts/queue, or delete.'
                  : 'Strictly non-AI Classic wallpapers mapped to your Classic category hierarchy.'}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {activeWallpaperMode === 'ai' && (
                <div className="inline-flex items-center p-0.5 rounded-[8px] bg-[#070B14] border border-white/15 text-xs">
                  <button
                    type="button"
                    onClick={() => setAiSourceFilter('all')}
                    className={`px-2.5 py-1.5 rounded-[6px] font-semibold transition-all cursor-pointer ${
                      aiSourceFilter === 'all'
                        ? 'bg-purple-600 text-white shadow-sm'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    All AI ({aiApprovedWallpapers.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiSourceFilter('studio')}
                    className={`px-2.5 py-1.5 rounded-[6px] font-semibold transition-all cursor-pointer ${
                      aiSourceFilter === 'studio'
                        ? 'bg-fuchsia-600 text-white shadow-sm'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    ✨ AI Studio ({aiStudioApprovedCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiSourceFilter('uploaded')}
                    className={`px-2.5 py-1.5 rounded-[6px] font-semibold transition-all cursor-pointer ${
                      aiSourceFilter === 'uploaded'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    📤 Uploads ({aiUploadedApprovedCount})
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleSyncWallpapers}
                disabled={isSyncingWallpapers}
                className="vault-btn !h-8.5 text-xs"
                title="Refresh gallery and pull any newly published AI Studio creations"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-sky-400 ${isSyncingWallpapers ? 'animate-spin' : ''}`} />
                <span>{isSyncingWallpapers ? 'Syncing...' : 'Sync Latest'}</span>
              </button>
            </div>
          </div>

          {/* Search & Scoped Category Filter Bar */}
          <div className="p-4 rounded-[10px] vault-panel flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex-1 max-w-md relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={gallerySearch}
                onChange={(e) => setGallerySearch(e.target.value)}
                placeholder={
                  activeWallpaperMode === 'ai'
                    ? 'Search AI wallpapers & AI Studio prompts, tags, or creators...'
                    : 'Search Classic wallpapers by title, tags, or uploader...'
                }
                className="vault-input w-full pl-9 pr-4 py-2 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {/* Scoped Category Filter */}
              <select
                value={galleryCategoryFilter}
                onChange={(e) => setGalleryCategoryFilter(e.target.value)}
                className="vault-input px-3 py-2 text-xs cursor-pointer"
              >
                <option value="all" className="bg-[#070B14] text-white">
                  All {activeWallpaperMode === 'ai' ? 'AI' : 'Classic'} Categories
                </option>
                {activeWallpaperMode === 'ai'
                  ? aiCategoriesTree.map((c) => (
                      <option key={c.id} value={c.id} className="bg-[#070B14] text-white">
                        {c.name}
                      </option>
                    ))
                  : classicCategoriesTree.map((parent) =>
                      parent.children && parent.children.length > 0 ? (
                        <optgroup
                          key={parent.id}
                          label={parent.name}
                          className="bg-[#070B14] text-sky-300"
                        >
                          <option value={parent.id} className="bg-[#070B14] text-white">
                            All {parent.name}
                          </option>
                          {parent.children.map((child) => (
                            <option
                              key={child.id}
                              value={child.id}
                              className="bg-[#070B14] text-slate-200"
                            >
                              ↳ {child.name}
                            </option>
                          ))}
                        </optgroup>
                      ) : (
                        <option key={parent.id} value={parent.id} className="bg-[#070B14] text-white">
                          {parent.name}
                        </option>
                      )
                    )}
              </select>

              {/* Orientation Filter */}
              <select
                value={galleryOrientationFilter}
                onChange={(e) => setGalleryOrientationFilter(e.target.value)}
                className="vault-input px-3 py-2 text-xs cursor-pointer"
              >
                <option value="all" className="bg-[#070B14] text-white">All Orientations</option>
                <option value="Landscape" className="bg-[#070B14] text-white">Landscape</option>
                <option value="Portrait" className="bg-[#070B14] text-white">Portrait</option>
                <option value="Ultrawide" className="bg-[#070B14] text-white">Ultrawide</option>
                <option value="Square" className="bg-[#070B14] text-white">Square</option>
              </select>

              {/* NSFW Filter */}
              <select
                value={galleryNsfwFilter}
                onChange={(e) => setGalleryNsfwFilter(e.target.value)}
                className="vault-input px-3 py-2 text-xs cursor-pointer"
              >
                <option value="all" className="bg-[#070B14] text-white">All SFW / NSFW</option>
                <option value="sfw" className="bg-[#070B14] text-white">SFW Only</option>
                <option value="nsfw" className="bg-[#070B14] text-white">NSFW (18+) Only</option>
              </select>
            </div>
          </div>

          {/* Batch Selection Bar: Move Between Classic & AI Galleries or Batch Categorize */}
          {selectedWallpaperIds.length > 0 && (
            <div className="p-3.5 rounded-[10px] bg-gradient-to-r from-purple-900/35 via-[#070B14] to-blue-900/30 border border-purple-500/50 flex flex-col md:flex-row md:items-center justify-between gap-3 animate-in fade-in duration-150">
              <div className="flex items-center gap-2.5 text-xs">
                <span className="px-2.5 py-1 rounded-full bg-purple-600 text-white font-bold font-mono">
                  {selectedWallpaperIds.length} Selected
                </span>
                <span className="text-slate-200 font-medium">
                  {activeWallpaperMode === 'classic'
                    ? 'Choose an AI category to move selected Classic images into the AI Gallery:'
                    : 'Batch update AI category or move uploaded items to Classic:'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                {activeWallpaperMode === 'classic' ? (
                  <>
                    <select
                      value={batchTargetAiCategoryId}
                      onChange={(e) => setBatchTargetAiCategoryId(e.target.value)}
                      className="vault-input px-3 py-1.5 text-xs text-white font-semibold cursor-pointer"
                    >
                      {aiCategoriesTree.map((c) => (
                        <option key={c.id} value={c.id} className="bg-[#070B14] text-white">
                          AI: {c.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleBatchMoveSelectedToAi}
                      className="px-3.5 py-1.5 rounded-[8px] bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Move Selected to AI Gallery</span>
                    </button>
                  </>
                ) : (
                  <>
                    <select
                      value={batchTargetAiCategoryId}
                      onChange={(e) => setBatchTargetAiCategoryId(e.target.value)}
                      className="vault-input px-3 py-1.5 text-xs text-white font-semibold cursor-pointer"
                    >
                      {aiCategoriesTree.map((c) => (
                        <option key={c.id} value={c.id} className="bg-[#070B14] text-white">
                          AI: {c.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleBatchReassignAiCategory}
                      className="px-3 py-1.5 rounded-[8px] bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Set AI Category</span>
                    </button>
                    <select
                      value={batchTargetClassicCategoryId}
                      onChange={(e) => setBatchTargetClassicCategoryId(e.target.value)}
                      className="vault-input px-3 py-1.5 text-xs text-slate-200 cursor-pointer"
                    >
                      {classicCategoriesTree.map((parent) =>
                        parent.children && parent.children.length > 0 ? (
                          <optgroup key={parent.id} label={parent.name} className="bg-[#070B14] text-sky-300">
                            <option value={parent.id} className="bg-[#070B14] text-white">
                              Classic: {parent.name}
                            </option>
                            {parent.children.map((child) => (
                              <option key={child.id} value={child.id} className="bg-[#070B14] text-slate-200">
                                ↳ {child.name}
                              </option>
                            ))}
                          </optgroup>
                        ) : (
                          <option key={parent.id} value={parent.id} className="bg-[#070B14] text-white">
                            Classic: {parent.name}
                          </option>
                        )
                      )}
                    </select>
                    <button
                      type="button"
                      onClick={handleBatchMoveSelectedToClassic}
                      className="vault-btn !h-8 text-xs"
                    >
                      <span>Move Uploads to Classic</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedWallpaperIds([])}
                  className="vault-btn !h-8 text-xs text-slate-400 hover:text-white"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {/* Wallpapers Management Table */}
          <div className="rounded-[10px] vault-panel overflow-hidden border border-white/10">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-black/50 text-slate-400 uppercase font-mono text-[10px] tracking-wider border-b border-white/10">
                  <tr>
                    <th className="py-3 px-3 w-8">
                      <input
                        type="checkbox"
                        checked={
                          filteredGalleryWallpapers.length > 0 &&
                          filteredGalleryWallpapers.every((w) => selectedWallpaperIds.includes(w.id))
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedWallpaperIds(filteredGalleryWallpapers.map((w) => w.id));
                          } else {
                            setSelectedWallpaperIds([]);
                          }
                        }}
                        className="rounded border-white/30 bg-black/50 accent-purple-500 cursor-pointer"
                        title="Select all visible wallpapers"
                      />
                    </th>
                    <th className="py-3 px-3">Preview</th>
                    <th className="py-3 px-4">Title &amp; Details</th>
                    <th className="py-3 px-4">Source &amp; Category</th>
                    <th className="py-3 px-4">Resolution</th>
                    <th className="py-3 px-4">Creator / Uploader</th>
                    <th className="py-3 px-4">Stats</th>
                    <th className="py-3 px-4 text-right">Admin Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredGalleryWallpapers.map((wp) => {
                    const fromStudio = isAiStudioCreation(wp);
                    const isChecked = selectedWallpaperIds.includes(wp.id);
                    const effectiveCategoryId =
                      activeWallpaperMode === 'ai'
                        ? getEffectiveAiCategoryId(wp, validAiCatIds)
                        : wp.category_id;

                    return (
                      <tr
                        key={wp.id}
                        className={`hover:bg-white/5 transition-colors ${
                          isChecked ? 'bg-purple-500/10' : ''
                        }`}
                      >
                        <td className="py-3 px-3">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedWallpaperIds((prev) => [...prev, wp.id]);
                              } else {
                                setSelectedWallpaperIds((prev) => prev.filter((id) => id !== wp.id));
                              }
                            }}
                            className="rounded border-white/30 bg-black/50 accent-purple-500 cursor-pointer"
                          />
                        </td>
                        <td className="py-3 px-3">
                          <img
                            src={resolveWallpaperImageUrl(wp.thumbnail || wp.url)}
                            alt={wp.title}
                            className="w-16 h-10 object-cover rounded-lg border border-white/10 shadow-sm cursor-pointer"
                            onClick={() => setSelectedWallpaper(wp)}
                            onError={(e) => {
                              const target = e.currentTarget;
                              if (wp.url && target.src !== wp.url) {
                                target.src = wp.url;
                              }
                            }}
                          />
                        </td>
                        <td className="py-3 px-4 max-w-[250px]">
                          <div className="font-bold text-white text-xs truncate" title={wp.title}>
                            {wp.title}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                            {wp.is_nsfw && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                                18+ NSFW
                              </span>
                            )}
                            <span className="text-[10px] font-mono text-slate-400">
                              {wp.width} × {wp.height} ({wp.orientation})
                            </span>
                          </div>
                          {fromStudio && wp.description && (
                            <div
                              className="text-[10px] text-purple-300/80 truncate mt-0.5"
                              title={wp.description}
                            >
                              {wp.description}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-col gap-1.5 items-start">
                            {activeWallpaperMode === 'ai' ? (
                              fromStudio ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-fuchsia-500/20 text-fuchsia-200 border border-fuchsia-500/35 text-[10px] font-bold">
                                  <Sparkles className="w-2.5 h-2.5 text-fuchsia-300" />
                                  <span>AI Studio Published</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-500/20 text-purple-200 border border-purple-500/30 text-[10px] font-bold">
                                  <span>📤 AI Upload</span>
                                </span>
                              )
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 text-[10px] font-bold">
                                <span>🖼️ Classic</span>
                              </span>
                            )}

                            {/* Inline Quick Category Reassignment */}
                            <select
                              value={effectiveCategoryId}
                              onChange={(e) => handleQuickCategoryChange(wp, e.target.value)}
                              className="px-2 py-1 rounded bg-[#070B14] border border-white/15 hover:border-sky-400/50 text-sky-300 text-[11px] font-medium cursor-pointer focus:outline-none focus:border-sky-400 max-w-[190px]"
                              title="Quickly reassign category"
                            >
                              {activeWallpaperMode === 'ai'
                                ? aiCategoriesTree.map((c) => (
                                    <option key={c.id} value={c.id} className="bg-[#070B14] text-white">
                                      {c.name}
                                    </option>
                                  ))
                                : classicCategoriesTree.map((parent) =>
                                    parent.children && parent.children.length > 0 ? (
                                      <optgroup
                                        key={parent.id}
                                        label={parent.name}
                                        className="bg-[#070B14] text-sky-300"
                                      >
                                        <option
                                          value={parent.id}
                                          className="bg-[#070B14] text-white"
                                        >
                                          {parent.name} (Main)
                                        </option>
                                        {parent.children.map((child) => (
                                          <option
                                            key={child.id}
                                            value={child.id}
                                            className="bg-[#070B14] text-slate-200"
                                          >
                                            ↳ {child.name}
                                          </option>
                                        ))}
                                      </optgroup>
                                    ) : (
                                      <option
                                        key={parent.id}
                                        value={parent.id}
                                        className="bg-[#070B14] text-white"
                                      >
                                        {parent.name}
                                      </option>
                                    )
                                  )}
                            </select>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-sky-400">
                          {wp.resolution_tier}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-200">{wp.uploader_name}</div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {fromStudio ? 'ai-studio' : wp.uploader_role}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[11px] font-mono">
                          <div>👁️ {wp.views} views</div>
                          <div className="text-rose-400">❤️ {wp.favorites_count} favs</div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {activeWallpaperMode === 'classic' ? (
                              <button
                                type="button"
                                onClick={() => handleMoveToAiGallery(wp)}
                                className="px-2 py-1 rounded-[6px] bg-purple-600/25 hover:bg-purple-600 text-purple-200 hover:text-white border border-purple-500/40 text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                                title="Move this wallpaper from Classic Gallery to AI Gallery"
                              >
                                <Sparkles className="w-3 h-3" />
                                <span>Move to AI</span>
                              </button>
                            ) : (
                              !fromStudio && (
                                <button
                                  type="button"
                                  onClick={() => handleMoveToClassicGallery(wp)}
                                  className="px-2 py-1 rounded-[6px] bg-[#0A84FF]/15 hover:bg-[#0A84FF] text-[#409CFF] hover:text-white border border-[#0A84FF]/35 text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                                  title="Move this uploaded wallpaper to Classic Gallery"
                                >
                                  <span>→ Classic</span>
                                </button>
                              )
                            )}
                            <button
                              onClick={() => setEditingWallpaper(wp)}
                              className="vault-btn !h-7 !w-7 !p-0"
                              title="Edit wallpaper title, section, category, tags & rating"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => unpublishWallpaper(wp.id)}
                              className="vault-btn !h-7 !w-7 !p-0 text-amber-300"
                              title={
                                fromStudio
                                  ? 'Unpublish AI Studio creation (returns to creator private Studio drafts)'
                                  : 'Unpublish wallpaper (move back to Pending moderation queue)'
                              }
                            >
                              <ArrowRight className="w-3.5 h-3.5 rotate-180" />
                            </button>
                            <button
                              onClick={() => deleteWallpaper(wp.id)}
                              className="vault-btn-danger !h-7 !w-7 !p-0"
                              title="Delete permanently from gallery"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredGalleryWallpapers.length === 0 && (
                    <tr>
                      <td colSpan={8} className="text-center py-8 text-slate-400 italic">
                        {activeWallpaperMode === 'ai'
                          ? 'No AI wallpapers or published AI Studio creations match your current filters.'
                          : 'No Classic wallpapers match your current filters.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 3: MODERATION QUEUE                                   */}
      {/* ========================================================= */}
      {activeTab === 'moderation' && (
        <div className="space-y-4">
          <div className="p-4 rounded-[10px] vault-panel flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Pending Submissions Awaiting Approval</span>
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Verify watermark checks, duplicate flags, inspect resolution, and approve into live gallery.
              </p>
            </div>

            {pendingWallpapers.length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const allIds = pendingWallpapers.map((p) => p.id);
                    batchApproveWallpapers(allIds);
                  }}
                  className="vault-btn-primary !h-8.5 text-xs"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Approve All ({pendingWallpapers.length})</span>
                </button>
                <button
                  onClick={() => {
                    if (confirm('Permanently remove all pending wallpapers from the queue?')) {
                      clearAllPendingWallpapers();
                    }
                  }}
                  className="vault-btn !h-8.5 text-xs text-rose-400 hover:text-rose-300 border-rose-500/30 flex items-center gap-1 cursor-pointer"
                  title="Purge all pending items"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear Stuck Queue</span>
                </button>
              </div>
            )}
          </div>

          {pendingWallpapers.length === 0 ? (
            <div className="p-12 rounded-[10px] vault-panel text-center space-y-3">
              <div className="w-12 h-12 rounded-[10px] bg-emerald-500/15 text-emerald-400 flex items-center justify-center mx-auto border border-emerald-500/30">
                <Check className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-white">Queue is all clear!</h3>
              <p className="text-xs text-slate-300 max-w-md mx-auto">
                No pending wallpaper submissions requiring moderation right now.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingWallpapers.map((wp) => (
                <div
                  key={wp.id}
                  className="p-4 sm:p-5 rounded-[10px] vault-card space-y-3"
                >
                  <div className="flex gap-4">
                    <img
                      src={wp.thumbnail}
                      alt={wp.title}
                      className="w-28 h-20 object-cover rounded-[8px] border border-white/15 cursor-pointer shadow-md"
                      onClick={() => setSelectedWallpaper(wp)}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-bold text-white text-sm truncate">{wp.title}</h4>
                        <span className="px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30">
                          {wp.resolution_tier}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300 mt-1 line-clamp-2">
                        {wp.description || 'No description provided.'}
                      </div>
                      <div className="flex items-center gap-2 mt-2 text-[11px] text-slate-300">
                        <span>By {wp.uploader_name}</span>
                        <span>•</span>
                        <span className="text-[#409CFF]">{wp.category_id}</span>
                      </div>
                    </div>
                  </div>

                  {/* Watermark & Duplicate Badges */}
                  <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        Watermark: {wp.watermark_check}
                      </span>
                      {wp.possible_duplicate && (
                        <span className="px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          Possible Duplicate
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => approveWallpaper(wp.id)}
                        className="vault-btn-primary !h-7.5 !px-3 text-xs"
                      >
                        <Check className="w-3 h-3" />
                        <span>Approve</span>
                      </button>
                      <button
                        onClick={() => rejectWallpaper(wp.id, 'Image does not meet quality guidelines')}
                        className="vault-btn-danger !h-7.5 !px-3 text-xs"
                      >
                        <X className="w-3 h-3" />
                        <span>Reject</span>
                      </button>
                      <button
                        onClick={() => {
                          if (confirm(`Permanently remove "${wp.title}" from the pending queue?`)) {
                            removePendingWallpaper(wp.id);
                          }
                        }}
                        className="vault-btn !h-7.5 !px-2.5 text-xs text-rose-400 hover:text-white border-rose-500/30 flex items-center gap-1 cursor-pointer"
                        title="Permanently remove from queue"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 4: USER & MEMBER MANAGEMENT                           */}
      {/* ========================================================= */}
      {activeTab === 'users' && (
        <Suspense
          fallback={
            <div className="p-10 vault-panel flex items-center justify-center gap-3 text-xs text-slate-300">
              <div className="w-5 h-5 rounded-full border-2 border-[#0A84FF] border-t-transparent animate-spin" />
              <span>Loading user management...</span>
            </div>
          }
        >
          <AdminUsersSection />
        </Suspense>
      )}

      {/* ========================================================= */}
      {/* TAB 5: FORUM & CLUBHOUSE MANAGEMENT                       */}
      {/* ========================================================= */}
      {activeTab === 'forum' && (
        <Suspense
          fallback={
            <div className="p-10 vault-panel flex items-center justify-center gap-3 text-xs text-slate-300">
              <div className="w-5 h-5 rounded-full border-2 border-[#0A84FF] border-t-transparent animate-spin" />
              <span>Loading forum management...</span>
            </div>
          }
        >
          <AdminForumSection />
        </Suspense>
      )}

      {/* ========================================================= */}
      {/* TAB 6: UPLOAD FORM & SUBMISSION SETTINGS ("the form etc.") */}
      {/* ========================================================= */}
      {activeTab === 'form_settings' && (
        <form onSubmit={handleSaveFormSettings} className="space-y-6">
          <div className="p-5 sm:p-6 rounded-[10px] vault-panel space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#409CFF]" />
                  <span>Site Configuration &amp; Policies</span>
                </h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  Organized controls for announcement banners, device caching, image upload requirements, and dynamic sitemaps.
                </p>
              </div>

              {/* Sub-tab Navigation */}
              <div className="flex items-center gap-1.5 p-1 rounded-lg bg-black/40 border border-white/10 shrink-0">
                <button
                  type="button"
                  onClick={() => setSiteSettingsSubTab('announcement_version')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                    siteSettingsSubTab === 'announcement_version'
                      ? 'bg-[#0A84FF] text-white shadow-sm'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Megaphone className="w-3.5 h-3.5" />
                  <span>Banner &amp; Version</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSiteSettingsSubTab('upload_rules')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                    siteSettingsSubTab === 'upload_rules'
                      ? 'bg-[#0A84FF] text-white shadow-sm'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Upload Rules</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSiteSettingsSubTab('sitemap')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                    siteSettingsSubTab === 'sitemap'
                      ? 'bg-[#0A84FF] text-white shadow-sm'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <FileCode className="w-3.5 h-3.5" />
                  <span>Sitemap &amp; SEO</span>
                </button>
              </div>
            </div>

            {/* SUB-TAB 1: ANNOUNCEMENT BANNER & SITE VERSION */}
            {siteSettingsSubTab === 'announcement_version' && (
              <div className="space-y-5 animate-in fade-in duration-150">
                {/* Announcement Bar Settings */}
                <div className="p-4 rounded-[10px] vault-card space-y-3.5 border border-white/10">
                  <div className="flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Megaphone className="w-4 h-4 text-[#409CFF]" />
                        <span className="font-bold text-sm text-white">Top Announcement / Beta Banner</span>
                        {localFormSettings.showAnnouncementBanner ? (
                          <span className="px-2 py-0.5 rounded-[5px] text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                            ● Active on Homepage
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-[5px] text-[10px] font-bold bg-slate-800 text-slate-400 border border-white/10">
                            ○ Hidden / Inactive
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400">
                        Display an interactive notice banner across the top of the homepage for all club visitors.
                      </p>
                    </div>

                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={localFormSettings.showAnnouncementBanner}
                        onChange={(e) => handleToggleAnnouncementBanner(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-700 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#0A84FF]"></div>
                    </label>
                  </div>

                  {localFormSettings.showAnnouncementBanner && (
                    <div className="space-y-3 pt-2 border-t border-white/5 animate-in fade-in duration-150">
                      <div>
                        <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                          Announcement Banner Copy
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={localFormSettings.announcementBannerText}
                            onChange={(e) =>
                              setLocalFormSettings((prev) => ({
                                ...prev,
                                announcementBannerText: e.target.value,
                              }))
                            }
                            placeholder="e.g. Beta testing is now open — join the club and help us shape mydesktop.club"
                            className="vault-input flex-1 px-3.5 py-2 text-xs text-white placeholder:text-slate-500"
                          />
                          <button
                            type="button"
                            onClick={handleSaveAnnouncementBannerText}
                            className="vault-btn-primary !h-8.5 text-xs px-3 font-semibold shrink-0 cursor-pointer flex items-center gap-1.5"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Update Banner</span>
                          </button>
                        </div>
                      </div>

                      {/* Live Homepage Preview */}
                      <div className="space-y-1">
                        <span className="text-[11px] font-mono text-slate-400 uppercase tracking-wider block">
                          Live Homepage Preview
                        </span>
                        <div className="w-full rounded-[10px] p-3 sm:py-2.5 sm:px-4 bg-gradient-to-r from-[#0A84FF]/25 via-[#409CFF]/15 to-[#0A84FF]/25 border border-[#0A84FF]/50 backdrop-blur-md flex items-center justify-between gap-3 shadow-md">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="px-2 py-0.5 rounded-[5px] text-[10px] font-extrabold tracking-wide uppercase bg-[#0A84FF] text-white shadow-xs shrink-0 flex items-center gap-1">
                              <Sparkles className="w-3 h-3 text-white animate-pulse" />
                              <span>Notice</span>
                            </span>
                            <p className="text-xs sm:text-sm font-medium text-white truncate drop-shadow-xs">
                              {localFormSettings.announcementBannerText || 'No announcement text entered yet'}
                            </p>
                          </div>
                          <span className="text-[11px] text-slate-400 shrink-0">✕</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Site Version Management */}
                <div className="p-4 rounded-[10px] vault-card space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <span className="font-bold text-sm text-white flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-amber-400" />
                        <span>Site Version Number &amp; Cache Invalidation</span>
                      </span>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Displays at the far right side of the footer. Updating this version number purges outdated device caches (such as phone browser local storage).
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded bg-[#0A84FF]/20 text-[#409CFF] font-mono text-xs font-bold border border-[#0A84FF]/30">
                      Current: {siteVersion}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 pt-1">
                    <input
                      type="text"
                      value={versionInput}
                      onChange={(e) => setVersionInput(e.target.value)}
                      placeholder="e.g. v1.2.1"
                      className="vault-input px-3.5 py-2 text-xs font-mono max-w-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => updateSiteVersion(versionInput)}
                      className="vault-btn-primary !h-8.5 text-xs flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Save Version &amp; Invalidate Device Caches</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* SUB-TAB 2: UPLOAD RULES & FORM POLICIES */}
            {siteSettingsSubTab === 'upload_rules' && (
              <div className="space-y-5 animate-in fade-in duration-150">
                {/* Resolution Requirements & Constraints */}
                <div className="space-y-3">
                  <span className="text-xs font-bold text-white uppercase tracking-wider text-slate-400 block font-mono">
                    Image Dimension &amp; Size Constraints
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="text-xs font-bold text-white block mb-1">
                        Minimum Width (px)
                      </label>
                      <input
                        type="number"
                        value={localFormSettings.minWidth}
                        onChange={(e) =>
                          setLocalFormSettings((prev) => ({
                            ...prev,
                            minWidth: Number(e.target.value),
                          }))
                        }
                        className="vault-input w-full px-3 py-2 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-white block mb-1">
                        Minimum Height (px)
                      </label>
                      <input
                        type="number"
                        value={localFormSettings.minHeight}
                        onChange={(e) =>
                          setLocalFormSettings((prev) => ({
                            ...prev,
                            minHeight: Number(e.target.value),
                          }))
                        }
                        className="vault-input w-full px-3 py-2 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-white block mb-1">
                        Max File Size (MB)
                      </label>
                      <input
                        type="number"
                        value={localFormSettings.maxFileSizeMb}
                        onChange={(e) =>
                          setLocalFormSettings((prev) => ({
                            ...prev,
                            maxFileSizeMb: Number(e.target.value),
                          }))
                        }
                        className="vault-input w-full px-3 py-2 text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Toggles: Watermark Check, Auto-Approve, NSFW */}
                <div className="space-y-3">
                  <span className="text-xs font-bold text-white uppercase tracking-wider text-slate-400 block font-mono">
                    Creator &amp; Content Policies
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-3.5 rounded-[10px] vault-card flex items-center justify-between">
                      <div>
                        <span className="font-bold text-xs text-white block">Watermark Inspection</span>
                        <span className="text-[11px] text-slate-400">Scan uploads for logos</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={localFormSettings.requireWatermarkCheck}
                        onChange={(e) =>
                          setLocalFormSettings((prev) => ({
                            ...prev,
                            requireWatermarkCheck: e.target.checked,
                          }))
                        }
                        className="w-4 h-4 rounded accent-[#0A84FF] cursor-pointer"
                      />
                    </div>

                    <div className="p-3.5 rounded-[10px] vault-card flex items-center justify-between">
                      <div>
                        <span className="font-bold text-xs text-white block">Auto-Approve Creators</span>
                        <span className="text-[11px] text-slate-400">Bypass moderation queue</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={localFormSettings.autoApproveTrustedCreators}
                        onChange={(e) =>
                          setLocalFormSettings((prev) => ({
                            ...prev,
                            autoApproveTrustedCreators: e.target.checked,
                          }))
                        }
                        className="w-4 h-4 rounded accent-[#0A84FF] cursor-pointer"
                      />
                    </div>

                    <div className="p-3.5 rounded-[10px] vault-card flex items-center justify-between">
                      <div>
                        <span className="font-bold text-xs text-white block">Allow NSFW Submissions</span>
                        <span className="text-[11px] text-slate-400">With 18+ tag warning</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={localFormSettings.allowNsfwSubmissions}
                        onChange={(e) =>
                          setLocalFormSettings((prev) => ({
                            ...prev,
                            allowNsfwSubmissions: e.target.checked,
                          }))
                        }
                        className="w-4 h-4 rounded accent-[#0A84FF] cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                {/* Submission Guidelines & Disclaimer */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-white block">
                    Submission Guidelines &amp; Rules (Displayed on Upload Form)
                  </label>
                  <textarea
                    rows={4}
                    value={localFormSettings.guidelinesText}
                    onChange={(e) =>
                      setLocalFormSettings((prev) => ({
                        ...prev,
                        guidelinesText: e.target.value,
                      }))
                    }
                    className="vault-input w-full p-3 text-xs leading-relaxed"
                  />
                </div>

                <div className="pt-3 border-t border-white/10 flex justify-end">
                  <button
                    type="submit"
                    className="vault-btn-primary !h-9 text-xs flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Save Upload Policies</span>
                  </button>
                </div>
              </div>
            )}

            {/* SUB-TAB 3: DYNAMIC SITEMAP & SEARCH ENGINE INDEXING */}
            {siteSettingsSubTab === 'sitemap' && (
              <div className="space-y-5 animate-in fade-in duration-150">
                {/* Dynamic Sitemap Generator & Live Code Overwrite */}
                <div className="p-4 sm:p-5 rounded-[10px] vault-card space-y-4 border border-emerald-500/30 bg-emerald-950/15">
              <div className="flex items-start justify-between flex-wrap gap-3">
                <div className="space-y-1 max-w-xl">
                  <div className="flex items-center gap-2">
                    <FileCode className="w-4 h-4 text-emerald-400" />
                    <span className="font-bold text-sm text-white">
                      Dynamic Sitemap Generator &amp; Live Code Overwrite
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      Live at /sitemap.xml
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Overwrites the site&apos;s physical <code className="text-emerald-300 font-mono">sitemap.xml</code> in project code and memory so Googlebot and search engines immediately crawl all <strong className="text-white">{approvedWallpapers.length}</strong> approved wallpapers, <strong className="text-white">{categoriesTree.length}</strong> categories, and canonical URLs.
                  </p>
                  {sitemapDeployedAt && (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-400 pt-1 font-mono">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Last written to site code &amp; live server at {sitemapDeployedAt}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    disabled={isDeployingSitemap}
                    onClick={handleGenerateAndDeploySitemap}
                    className="vault-btn-primary !h-8.5 text-xs flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shadow-md shadow-emerald-900/30 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isDeployingSitemap ? 'animate-spin' : ''}`} />
                    <span>{isDeployingSitemap ? 'Overwriting sitemap.xml...' : 'Generate & Overwrite Site sitemap.xml'}</span>
                  </button>
                  <a
                    href={LIVE_SITEMAP_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="vault-btn text-xs text-cyan-300 hover:text-cyan-200 border-cyan-500/30 flex items-center gap-1 bg-cyan-950/30"
                  >
                    <span>View Live {LIVE_SITEMAP_URL.replace('https://', '')}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={handleDownloadSitemap}
                    className="vault-btn text-xs text-slate-300 hover:text-white"
                  >
                    Download Backup
                  </button>
                </div>
              </div>

              {/* Prominent Live Sitemap URL Display Card for Search Engines (Displayed after pressing Generate or when sitemap has been written) */}
              {(showLiveUrlBanner || sitemapDeployedAt) && (
                <div className="p-4 rounded-[8px] bg-[#070D1B] border-2 border-emerald-500/60 shadow-xl space-y-3.5">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      </div>
                      <div>
                        <h4 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                          <span>Live Site Sitemap URL</span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            Ready for Google &amp; Bing Webmaster Tools
                          </span>
                        </h4>
                        <p className="text-[11px] text-slate-300">
                          Submit this exact full URL in Google Search Console and Bing Webmaster Tools so search bots immediately discover and index all site wallpapers.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-emerald-400 bg-emerald-950/60 px-2 py-1 rounded border border-emerald-500/30">
                        {sitemapUrlCount > 0 ? `${sitemapUrlCount} URLs Indexed` : 'Indexed & Ready'}
                      </span>
                    </div>
                  </div>

                  {/* Copyable Full Live URL Input Row */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <div className="relative flex-1">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-emerald-400">
                        <Globe className="w-4 h-4" />
                      </div>
                      <input
                        type="text"
                        readOnly
                        value={LIVE_SITEMAP_URL}
                        onClick={(e) => (e.target as HTMLInputElement).select()}
                        className="w-full pl-9 pr-28 py-2.5 text-xs sm:text-sm font-mono font-bold text-emerald-300 bg-black/90 border border-emerald-500/50 rounded-[6px] focus:outline-none focus:border-emerald-400 select-all cursor-pointer shadow-inner"
                      />
                      <div className="absolute inset-y-0 right-1.5 flex items-center">
                        <button
                          type="button"
                          onClick={handleCopyLiveSitemapUrl}
                          className={`h-7 px-3 rounded-[5px] text-xs font-bold transition-all flex items-center gap-1.5 ${
                            isSitemapUrlCopied
                              ? 'bg-emerald-400 text-black shadow-md font-extrabold'
                              : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm'
                          }`}
                          title="Copy full live sitemap URL"
                        >
                          {isSitemapUrlCopied ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy URL</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <a
                      href={LIVE_SITEMAP_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="vault-btn !h-10 text-xs px-3 font-semibold text-cyan-300 hover:text-white border-cyan-500/40 flex items-center justify-center gap-1.5 shrink-0 bg-cyan-950/40"
                    >
                      <span>Open Live Sitemap</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  {/* Step-by-Step Submission Cards for Google & Bing */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                    {/* Google Search Console Card */}
                    <div className="p-3 rounded-[6px] bg-black/50 border border-blue-500/30 flex flex-col justify-between gap-2.5">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-blue-400" />
                            <span className="text-xs font-bold text-white">Google Search Console</span>
                          </div>
                          <span className="text-[10px] text-blue-300 font-mono">Googlebot</span>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-relaxed">
                          In Google Search Console, select your domain &rarr; go to <strong className="text-white">Indexing &gt; Sitemaps</strong> &rarr; enter <code className="text-emerald-300 font-mono bg-black/60 px-1 py-0.5 rounded">sitemap.xml</code> (or <code className="text-emerald-300 font-mono bg-black/60 px-1 py-0.5 rounded">{LIVE_SITEMAP_URL}</code>) &rarr; click <strong className="text-white">Submit</strong>.
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/5">
                        <button
                          type="button"
                          onClick={handleCopyLiveSitemapUrl}
                          className="text-[11px] text-blue-400 hover:text-blue-300 flex items-center gap-1 font-medium"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy for Google</span>
                        </button>
                        <a
                          href="https://search.google.com/search-console"
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 rounded text-[11px] font-semibold bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-1 shrink-0 transition-colors shadow-sm"
                        >
                          <span>Open Google Console</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>

                    {/* Bing Webmaster Tools Card */}
                    <div className="p-3 rounded-[6px] bg-black/50 border border-cyan-500/30 flex flex-col justify-between gap-2.5">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
                            <span className="text-xs font-bold text-white">Bing Webmaster Tools</span>
                          </div>
                          <span className="text-[10px] text-cyan-300 font-mono">Bingbot</span>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-relaxed">
                          In Bing Webmaster Tools, select <strong className="text-white">https://mydesktop.club</strong> &rarr; go to <strong className="text-white">Sitemaps &gt; Submit Sitemap</strong> &rarr; paste <code className="text-emerald-300 font-mono bg-black/60 px-1 py-0.5 rounded">{LIVE_SITEMAP_URL}</code> &rarr; click <strong className="text-white">Submit</strong>.
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/5">
                        <button
                          type="button"
                          onClick={handleCopyLiveSitemapUrl}
                          className="text-[11px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-medium"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy for Bing</span>
                        </button>
                        <a
                          href="https://www.bing.com/webmasters"
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 rounded text-[11px] font-semibold bg-cyan-600 hover:bg-cyan-500 text-white flex items-center gap-1 shrink-0 transition-colors shadow-sm"
                        >
                          <span>Open Bing Webmasters</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Google Search Console "Couldn't Fetch" Troubleshooting Box */}
                  <div className="p-3.5 rounded-[6px] bg-amber-950/20 border border-amber-500/30 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                      <h5 className="text-xs font-bold text-amber-300">
                        Why does Bing read the sitemap fine, but Google Search Console says &quot;Couldn&apos;t fetch&quot;?
                      </h5>
                    </div>

                    <div className="space-y-2 text-[11px] text-slate-300 leading-relaxed pl-6">
                      <div className="p-2 rounded bg-black/40 border border-white/5 space-y-1">
                        <p className="font-semibold text-white flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                          <span>1. Common Cause: The URL was entered twice in Google Search Console</span>
                        </p>
                        <p className="text-slate-300">
                          In Bing Webmaster Tools, you must enter the full URL (<code className="text-emerald-300 font-mono">https://mydesktop.club/sitemap.xml</code>). But in Google Search Console, the domain <code className="text-cyan-300 font-mono">https://mydesktop.club/</code> is <strong>already pre-filled</strong> before the box. If you pasted the whole URL, Google attempted to crawl <code className="text-rose-400 font-mono line-through">https://mydesktop.club/https://mydesktop.club/sitemap.xml</code> which does not exist!
                        </p>
                        <p className="text-amber-300 font-medium pt-0.5">
                          &rarr; Fix: In Google Search Console, only type <code className="px-1.5 py-0.5 rounded bg-emerald-950/80 text-emerald-300 font-mono font-bold border border-emerald-500/40">sitemap.xml</code> into the box.
                        </p>
                      </div>

                      <div className="p-2 rounded bg-black/40 border border-white/5 space-y-1">
                        <p className="font-semibold text-white flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                          <span>2. Verify with Google&apos;s Live Test Tool (URL Inspection)</span>
                        </p>
                        <p className="text-slate-300">
                          Paste <code className="text-emerald-300 font-mono">https://mydesktop.club/sitemap.xml</code> into the <strong>search bar at the very top of Google Search Console</strong> (&quot;Inspect any URL in mydesktop.club&quot;) and press Enter, then click <strong className="text-white">Test Live URL</strong>.
                        </p>
                        <p className="text-slate-300">
                          If the Live Test shows <strong className="text-emerald-400">HTTP 200 OK</strong>, Googlebot can read your sitemap without issues. In Google Search Console, &quot;Couldn&apos;t fetch&quot; is notoriously displayed as a temporary queue placeholder until Googlebot actually schedules the batch crawl pass.
                        </p>
                      </div>

                      <div className="p-2 rounded bg-black/40 border border-white/5 space-y-1">
                        <p className="font-semibold text-white flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                          <span>3. Reset Stuck Status (Remove and Re-add)</span>
                        </p>
                        <p className="text-slate-300">
                          If it has been stuck for days: in Google Search Console under Sitemaps, click on the red <strong className="text-white">sitemap.xml</strong> entry &rarr; click the 3 vertical dots (<strong className="text-white">&vellip;</strong>) in the top-right corner &rarr; click <strong className="text-rose-400">Remove sitemap</strong> &rarr; wait 10 seconds &rarr; re-enter <code className="text-emerald-300 font-mono">sitemap.xml</code> &rarr; click <strong className="text-white">Submit</strong>.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {sitemapXml && (
                <div className="space-y-2 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                    <span className="flex items-center gap-1.5 text-emerald-400">
                      <Check className="w-3 h-3" />
                      <span>Active XML Content ({sitemapUrlCount} URLs indexed &amp; served to Googlebot)</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleCopySitemap}
                      className="text-[#409CFF] hover:underline"
                    >
                      Copy XML to clipboard
                    </button>
                  </div>
                  <textarea
                    readOnly
                    value={sitemapXml}
                    rows={6}
                    className="vault-input w-full p-2.5 text-[11px] font-mono text-slate-300 bg-black/60 resize-y"
                  />
                </div>
              )}
                </div>

                {/* IndexNow Instant Search Engine Ping Card (Always visible in Sitemap & SEO) */}
                <div className="p-4 sm:p-5 rounded-[10px] vault-card border border-emerald-500/30 bg-emerald-950/15 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                        <span className="text-sm font-bold text-white">
                          IndexNow Instant Push (Bing, Bing Images, DuckDuckGo, Yahoo, Copilot &amp; Yandex)
                        </span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-emerald-950/80 text-emerald-300 border border-emerald-500/30">
                          Auto-Ping On
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        Automatically notifies IndexNow whenever wallpapers are approved, edited, or deleted. Verification key file:{' '}
                        {indexNowInfo?.keyLocation ? (
                          <a
                            href={`/${indexNowInfo.key}.txt`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-emerald-300 font-mono underline hover:text-emerald-200"
                          >
                            {indexNowInfo.keyLocation}
                          </a>
                        ) : (
                          <span className="text-slate-400 font-mono">Active on server</span>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handlePingIndexNow}
                      disabled={isPingingIndexNow}
                      className="vault-btn-primary !h-9 px-3.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white flex items-center justify-center gap-1.5 shrink-0 transition-colors cursor-pointer shadow-md shadow-emerald-900/30"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isPingingIndexNow ? 'animate-spin' : ''}`} />
                      <span>{isPingingIndexNow ? 'Pinging IndexNow...' : 'Ping IndexNow Now'}</span>
                    </button>
                  </div>
                  {indexNowInfo?.lastSync && (
                    <div className="text-[11px] font-mono text-slate-300 bg-black/50 px-3 py-2 rounded border border-white/10 flex flex-wrap items-center justify-between gap-2">
                      <span className={indexNowInfo.lastSync.ok ? 'text-emerald-300' : 'text-amber-300'}>
                        {indexNowInfo.lastSync.message}
                      </span>
                      <span className="text-slate-500">
                        {new Date(indexNowInfo.lastSync.lastAttemptAt).toLocaleString()}
                      </span>
                    </div>
                  )}
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    No Bing Webmaster Tools key setup is required (Bing auto-verifies via the <code className="text-emerald-300 font-mono">.txt</code> URL above). Keep your existing <code className="text-cyan-300 font-mono">sitemap-main.xml</code> submitted in Google Search Console &amp; Bing Webmaster Tools — IndexNow runs alongside your sitemaps.
                  </p>
                </div>
              </div>
            )}
          </div>
        </form>
      )}

      {/* ========================================================= */}
      {/* TAB 5: AUDIT LOGS & HISTORY                               */}
      {/* ========================================================= */}
      {activeTab === 'audit' && (
        <div className="p-5 sm:p-6 rounded-[10px] vault-panel space-y-4">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <History className="w-4 h-4 text-amber-400" />
              <span>Moderation Decision Audit Log</span>
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              History of all approvals, rejections, reasons, and one-click restores.
            </p>
          </div>

          <div className="space-y-2">
            {auditLog.map((log) => (
              <div
                key={log.id}
                className="p-3.5 rounded-[8px] vault-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={log.wallpaper_thumbnail}
                    alt={log.wallpaper_title}
                    className="w-12 h-8 object-cover rounded-[6px] border border-white/10"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">{log.wallpaper_title}</span>
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                          log.action === 'Approved'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        }`}
                      >
                        {log.action}
                      </span>
                    </div>
                    {log.reason && (
                      <p className="text-slate-400 text-[11px] mt-0.5">Reason: {log.reason}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 text-[11px] text-slate-400 font-mono">
                  <span>By {log.moderator_name}</span>
                  <span>•</span>
                  <span>{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  {log.action === 'Rejected' && (
                    <button
                      onClick={() => restoreRejectedWallpaper(log)}
                      className="vault-btn !h-7 !px-2.5 text-xs text-[#409CFF]"
                    >
                      Restore to Queue
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 8: SITE MAINTENANCE CONTROLS                          */}
      {/* ========================================================= */}
      {activeTab === 'maintenance' && (
        <Suspense
          fallback={
            <div className="p-10 vault-panel flex items-center justify-center gap-3 text-xs text-slate-300">
              <div className="w-5 h-5 rounded-full border-2 border-[#0A84FF] border-t-transparent animate-spin" />
              <span>Loading maintenance &amp; bundler controls...</span>
            </div>
          }
        >
          <AdminMaintenanceSection />
        </Suspense>
      )}

      {/* --- CREATE / EDIT CATEGORY MODAL --- */}
      {isCreateCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 vault-modal-backdrop animate-in fade-in duration-200">
          <div className="fixed inset-0 -z-10" onClick={() => setIsCreateCategoryModalOpen(false)} />
          <div className="w-full max-w-md p-6 rounded-[10px] vault-panel border border-white/20 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">
                  {editingCategory ? 'Edit' : 'Create New'}{' '}
                  {modalCategoryMode === 'ai' ? 'AI Category' : 'Classic Category'}
                </h3>
                <span
                  className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                    modalCategoryMode === 'ai'
                      ? 'bg-purple-500/20 text-purple-300 border-purple-500/30'
                      : 'bg-[#0A84FF]/20 text-[#409CFF] border-[#0A84FF]/30'
                  }`}
                >
                  Target Tree: {modalCategoryMode === 'ai' ? 'AI-Only Categories' : 'Classic Categories'}
                </span>
              </div>
              <button
                onClick={() => setIsCreateCategoryModalOpen(false)}
                className="vault-btn !h-8 !w-8 !p-0"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-white block mb-1">Category Name</label>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder={modalCategoryMode === 'ai' ? 'e.g. Fantasy Worlds, Architecture' : 'e.g. Minimalist, Supercars'}
                  className="vault-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="font-bold text-white block mb-1">URL Slug</label>
                <input
                  type="text"
                  value={catSlug}
                  onChange={(e) => setCatSlug(e.target.value)}
                  placeholder="e.g. minimalist"
                  className="vault-input w-full px-3 py-2 text-xs font-mono"
                />
              </div>

              <div>
                <label className="font-bold text-white block mb-1">Parent Category</label>
                <select
                  value={catParentId}
                  onChange={(e) => setCatParentId(e.target.value)}
                  className="vault-input w-full px-3 py-2 text-xs"
                >
                  <option value="root" className="bg-[#070B14] text-white">None (Top-Level Category)</option>
                  {(modalCategoryMode === 'ai' ? aiCategoriesTree : classicCategoriesTree)
                    .filter((c) => !editingCategory || c.id !== editingCategory.id)
                    .map((c) => (
                      <option key={c.id} value={c.id} className="bg-[#070B14] text-white">
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-white block mb-1">Description</label>
                <textarea
                  rows={2}
                  value={catDescription}
                  onChange={(e) => setCatDescription(e.target.value)}
                  placeholder="Brief description for wallpaper search and tags..."
                  className="vault-input w-full p-2.5 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateCategoryModalOpen(false)}
                  className="vault-btn"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="vault-btn-primary"
                >
                  {editingCategory ? 'Update Category' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Category & Subcategory Deletion Double-Check Modal */}
      {categoryToDelete && (
        <div className="fixed inset-0 z-50 overflow-y-auto vault-modal-backdrop flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="fixed inset-0 -z-10" onClick={() => setCategoryToDelete(null)} />

          <div className="relative w-full max-w-md vault-panel rounded-[12px] p-6 shadow-2xl border border-rose-500/40 space-y-4 text-[#F5F5F7]">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-[10px] bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center shrink-0 mt-0.5">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-bold text-white">
                  Delete {categoryToDelete.parentId ? 'Sub-category' : 'Category'}?
                </h3>
                <p className="text-xs text-slate-300 mt-1">
                  Are you sure you want to permanently delete{' '}
                  <strong className="text-white">"{categoryToDelete.name}"</strong>?
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCategoryToDelete(null)}
                className="vault-btn !h-7 !w-7 !p-0"
                title="Cancel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Impact Details */}
            <div className="p-3 rounded-[8px] bg-rose-500/10 border border-rose-500/20 text-xs space-y-2">
              <div className="flex items-center justify-between text-slate-300">
                <span>Category Type:</span>
                <span className="font-semibold text-white">
                  {categoryToDelete.parentId ? 'Sub-category' : 'Top-Level Category'}
                </span>
              </div>

              {!categoryToDelete.parentId && categoryToDelete.children && categoryToDelete.children.length > 0 && (
                <div className="flex items-center justify-between text-amber-300 font-medium">
                  <span>Subcategories Included:</span>
                  <span>{categoryToDelete.children.length} subcategories</span>
                </div>
              )}

              <div className="flex items-center justify-between text-slate-300">
                <span>Target Tree:</span>
                <span className="font-semibold text-white">
                  {modalCategoryMode === 'ai' ? 'AI-Only Categories' : 'Classic Categories'}
                </span>
              </div>

              <div className="flex items-center justify-between text-slate-300">
                <span>Associated Wallpapers:</span>
                <span className="font-mono font-bold text-white">
                  {((modalCategoryMode === 'ai' ? aiCategoryCounts : classicCategoryCounts)[categoryToDelete.id] || 0) +
                    (categoryToDelete.children?.reduce(
                      (acc, c) => acc + ((modalCategoryMode === 'ai' ? aiCategoryCounts : classicCategoryCounts)[c.id] || 0),
                      0
                    ) || 0)}{' '}
                  wallpapers
                </span>
              </div>

              {!categoryToDelete.parentId && categoryToDelete.children && categoryToDelete.children.length > 0 && (
                <p className="text-[11px] text-amber-200/90 pt-1 leading-snug">
                  ⚠️ Deleting this top-level category will also delete all {categoryToDelete.children.length} of its subcategories.
                </p>
              )}
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              This action cannot be undone. To prevent accidental removal, please confirm your choice.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setCategoryToDelete(null)}
                className="vault-btn text-xs !h-9 px-4"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleConfirmDeleteCategory}
                className="vault-btn-danger text-xs !h-9 px-4 font-bold flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Confirm & Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
