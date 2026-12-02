import React, { createContext, useContext, useState, useEffect, useRef, ReactNode, useMemo, useCallback } from 'react';
import {
  Wallpaper,
  UserProfile,
  ResolutionTier,
  Orientation,
  WatermarkStatus,
  ForumTopic,
  ForumSubtopic,
  ForumThread,
  ForumSubject,
  ForumPost,
  ModerationAuditItem,
  UserCollection,
  CollectionWallpaperItem,
  CategoryItem,
  FormSettings,
  DefaultFilters,
  MaintenanceSettings,
  MaintenanceSection,
  FeatureSectionKey,
  OledFilterMode,
} from '../types';
import {
  ROB_ADMIN,
  MEMBER_USER,
  DEMO_USERS,
  INITIAL_WALLPAPERS,
  INITIAL_FORUM_TOPICS,
  PREPOPULATED_THREAD_IDS,
  PREPOPULATED_SUBJECT_IDS,
  INITIAL_AUDIT_LOG,
} from '../data/seedData';
import { CATEGORIES_TREE, AI_CATEGORIES_TREE, CLASSIC_CATEGORIES_TREE, ALL_CATEGORIES_FLAT } from '../data/categoriesData';
import { stripAiFromClassicCategories } from '../utils/aiDetection';
import { saveWallpaperToDB, getWallpapersFromDB, deleteWallpaperFromDB, resolveWallpaperImageUrl } from '../utils/dbStorage';
import { getAuthHeaders } from '../utils/authHeaders';
import { recordDownloads } from '../utils/downloadTracker';
import { trackAnalyticsEvent } from '../utils/analyticsTracker';
import type { WallscanResult } from '../services/wallscanService';
import {
  buildUniqueWallpaperMetaDescription,
  resolveCanonicalTagTarget,
  resolveCreatorNiche,
  INTERACTIVE_TOOL_SEO,
  HARDWARE_HUB_SEO,
  AESTHETIC_CLUSTER_SEO,
  AESTHETIC_PACK_SEO,
  EDITORIAL_GUIDE_SEO,
  CURRENT_TREND_RADAR_SLUG,
  formatTrendMonthLabel,
  slugifyCreatorName,
  buildCreatorUrlPath,
  type HardwareHubSeoMeta,
  type AestheticClusterSeoMeta,
  type AestheticPackSeoMeta,
  type EditorialGuideSeoMeta,
} from '../../shared/seoMetadata';

export const DEFAULT_FORM_SETTINGS: FormSettings = {
  allowedResolutions: ['FHD (1920x1080)', '2K QHD (2560x1440)', '4K UHD (3840x2160)', '5K (5120x2880)', '8K (7680x4320)', 'Ultrawide (3440x1440)', 'Portrait (Mobile)'],
  minWidth: 1920,
  minHeight: 1080,
  maxFileSizeMb: 25,
  requireWatermarkCheck: true,
  autoApproveTrustedCreators: false,
  allowNsfwSubmissions: true,
  guidelinesText: 'Submissions must be original or open license. No visible artist watermarks or promotional logos. Minimum resolution: 1080p Full HD (1920×1080). Mark adult/sensitive content as NSFW.',
  announcementBannerText: 'Beta testing is now open — join the club and help us shape mydesktop.club',
  showAnnouncementBanner: true,
};

// Current application codebase and production update bundle version
export const CURRENT_APP_VERSION = 'v3.0.21';

// Permanent 10-year age verification storage (10-year cookie + localStorage)
export const checkPersistentAgeVerified = (user?: UserProfile | null): boolean => {
  if (user?.role === 'admin' || user?.role === 'moderator' || user?.age_verified) return true;
  if (typeof window === 'undefined') return false;
  try {
    if (localStorage.getItem('mywp_age_verified') === 'true') return true;
    if (document.cookie.split(';').some((c) => c.trim().startsWith('mywp_age_verified=true'))) {
      localStorage.setItem('mywp_age_verified', 'true');
      return true;
    }
  } catch {}
  return false;
};

export const setPersistentAgeVerification = (birthDate?: string) => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('mywp_age_verified', 'true');
    if (birthDate) {
      localStorage.setItem('mywp_birth_date', birthDate);
    }
    // 10-year persistent cookie (315360000 seconds = 10 full years)
    document.cookie = 'mywp_age_verified=true; max-age=315360000; path=/; SameSite=Lax';
  } catch {}
};

interface MywpBootPayload {
  isInstalled?: boolean;
  siteConfig?: {
    siteVersion?: string;
    maintenance_settings?: Partial<MaintenanceSettings>;
    form_settings?: Partial<FormSettings>;
  };
  wallpapers?: Wallpaper[];
}

const getBootPayload = (): MywpBootPayload | null => {
  if (typeof window === 'undefined') return null;
  return (window as any).__MYWP_BOOT__ || null;
};

const scheduleIdleBootTask = (fn: () => void, delayMs = 4000): (() => void) => {
  if (typeof window === 'undefined') return () => {};
  const timer = window.setTimeout(fn, delayMs);
  return () => window.clearTimeout(timer);
};

export const DEFAULT_MAINTENANCE_SETTINGS: MaintenanceSettings = {
  siteWide: {
    enabled: false,
    title: 'mydesktop.club is Moving to Our New Home',
    message: 'We are currently transferring our infrastructure to our high-performance dedicated server. All 72 wallpapers, user accounts, and collections are safely preserved. We will be back online shortly!',
    estimatedReturn: 'Back online soon',
  },
  wallscan: {
    enabled: true,
    title: 'WallScan Under Scheduled Maintenance',
    message: 'WallScan mass wallpaper scraper & downloader is currently undergoing scheduled optimization and upstream API upgrades. We will be back online shortly.',
    estimatedReturn: 'Back soon',
  },
  clubhouse: {
    enabled: true,
    title: 'The Clubhouse is Under Maintenance',
    message: 'The Clubhouse forum and community discussions are currently paused for scheduled maintenance and system tuning.',
    estimatedReturn: 'Back soon',
  },
  uploads: {
    enabled: true,
    title: 'Uploads Temporarily Suspended',
    message: 'Wallpaper submissions and community uploads are temporarily paused while our moderation team clears the queue and upgrades processing.',
    estimatedReturn: 'Back soon',
  },
  collections: {
    enabled: true,
    title: 'Collections Under Maintenance',
    message: 'Moodboards and Collections are currently undergoing database indexing and scheduled maintenance.',
    estimatedReturn: 'Back soon',
  },
  aiStudio: {
    enabled: false,
    title: 'AI Wallpaper Studio Under Maintenance',
    message: 'The AI Studio is currently undergoing scheduled upgrades and tuning. We will be back online shortly.',
    estimatedReturn: 'Back soon',
  },
  apexosDownloads: {
    enabled: false,
    title: 'New Goshawk OS Build Uploading',
    message: 'A fresh Goshawk OS ISO build is currently being uploaded to Cloudflare R2 and verified. Direct ISO downloads and Web USB Creators are temporarily paused to prevent partial downloads.',
    estimatedReturn: 'Usually 10–20 minutes',
  },
  disableLightMode: false,
  lightModeMessage: 'Light mode is temporarily disabled while we work on it.',
};

export type SortMode = 'Latest' | 'Top rated' | 'Most favorited' | 'Most viewed' | 'Oldest' | 'Random';

interface Toast {
  id: string;
  type: 'success' | 'info' | 'error' | 'warning';
  title: string;
  message?: string;
}

interface AppContextType {
  // Theme
  theme: 'dark' | 'passive' | 'light';
  setTheme: (theme: 'dark' | 'passive' | 'light') => void;
  toggleTheme: () => void;

  // Active navigation view
  activeTab: 'gallery' | 'clubhouse' | 'moderation' | 'rules' | 'wallscan' | 'features' | 'profile' | 'tools' | 'goshawk';
  setActiveTab: (tab: 'gallery' | 'clubhouse' | 'moderation' | 'rules' | 'wallscan' | 'features' | 'profile' | 'tools' | 'goshawk') => void;
  navigateToGoshawkOS: () => void;
  openGoshawkSupportInClubhouse: () => void;
  highlightedClubhouseSubjectId: string | null;
  setHighlightedClubhouseSubjectId: (subjectId: string | null) => void;
  activeToolSlug: 'ai-prompt-wallpaper-converter' | 'dual-monitor-wallpaper-cropper';
  openInteractiveTool: (slug: 'ai-prompt-wallpaper-converter' | 'dual-monitor-wallpaper-cropper') => void;
  activeHubSlug: HardwareHubSeoMeta['slug'] | null;
  navigateToHardwareHub: (slug: HardwareHubSeoMeta['slug']) => void;
  activeAestheticSlug: AestheticClusterSeoMeta['slug'] | null;
  navigateToAestheticCluster: (slug: AestheticClusterSeoMeta['slug']) => void;
  activePackSlug: AestheticPackSeoMeta['slug'] | null;
  navigateToAestheticPack: (slug: AestheticPackSeoMeta['slug']) => void;
  activeGuideSlug: EditorialGuideSeoMeta['slug'] | null;
  navigateToGuide: (slug: EditorialGuideSeoMeta['slug']) => void;
  activeTrendSlug: string | null;
  navigateToTrendRadar: (monthSlug?: string) => void;
  navigateToLandingRoute: (slug: '4k' | '8k' | 'qhd' | 'ultrawide' | 'oled' | 'mobile') => void;
  selectedFeatureSection: FeatureSectionKey;
  setSelectedFeatureSection: (section: FeatureSectionKey) => void;
  openFeatureSection: (section: FeatureSectionKey) => void;
  viewingProfileUserId: string | null;
  setViewingProfileUserId: (userId: string | null) => void;
  openUserProfilePage: (userId?: string | null, userName?: string | null) => void;

  // User & Authentication (Bubble replication)
  currentUser: UserProfile | null;
  isLoggedIn: boolean;
  isStaff: boolean;
  isAdmin: boolean;
  login: (email: string, password?: string) => Promise<{ success: boolean; error?: string; requiresVerification?: boolean; email?: string }>;
  logout: () => void;
  signup: (
    name: string,
    email: string,
    password?: string,
    ageVerified?: boolean,
    birthDate?: string,
    antiBot?: { website_url?: string; formOpenedAt?: number }
  ) => Promise<{ success: boolean; error?: string; requiresVerification?: boolean; email?: string }>;
  verifyEmailCode: (email: string, code: string) => Promise<{ success: boolean; error?: string }>;
  resendVerificationCode: (email: string) => Promise<{ success: boolean; error?: string; retryAfterSec?: number }>;
  updateProfileSignature: (sig: string) => void;
  updateProfileAvatar: (avatarUrl: string) => void;
  updateProfileBanner: (bannerUrl: string) => void;
  updateProfileBio: (bio: string, setupGear?: string) => void;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  authModalTab: 'login' | 'signup';
  setAuthModalTab: (tab: 'login' | 'signup') => void;
  isProfileModalOpen: boolean;
  setIsProfileModalOpen: (open: boolean) => void;
  isRulesModalOpen: boolean;
  setIsRulesModalOpen: (open: boolean) => void;

  // Gallery Filters & Sorting (Matching Bubble UI)
  wallpapers: Wallpaper[];
  selectedCategoryId: string;
  setSelectedCategoryId: (catId: string) => void;
  selectedOrientation: Orientation | 'All';
  setSelectedOrientation: (ori: Orientation | 'All') => void;
  selectedResolution: ResolutionTier | 'All';
  setSelectedResolution: (res: ResolutionTier | 'All') => void;
  sortOption: SortMode;
  setSortOption: (sort: SortMode) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  filterFavouritesOnly: boolean;
  setFilterFavouritesOnly: (favOnly: boolean) => void;
  resetFilters: () => void;
  randomSeed: number;
  shuffleWallpapers: () => void;
  visibleCount: number;
  loadMore: () => void;
  refreshWallpapersFromServer: () => Promise<void>;

  // Default Homepage Filters
  defaultFilters: DefaultFilters;
  setDefaultFilters: (filters: Partial<DefaultFilters>) => void;
  saveCurrentFiltersAsDefault: () => void;
  resetFiltersToDefault: () => void;
  isCurrentFiltersDefault: boolean;
  isDefaultFiltersModalOpen: boolean;
  setIsDefaultFiltersModalOpen: (open: boolean) => void;

  // NSFW & Age Verification (club_age_popup)
  showNsfw: boolean;
  setShowNsfw: (show: boolean) => void;
  isAgeModalOpen: boolean;
  setIsAgeModalOpen: (open: boolean) => void;
  isAgeVerified: boolean;
  verifyAgeDob: (day: number, month: number, year: number) => boolean;

  // Wallpaper Actions
  selectedWallpaper: Wallpaper | null;
  setSelectedWallpaper: (wp: Wallpaper | null) => void;
  toggleFavorite: (id: string) => void;
  rateWallpaper: (id: string, stars: number) => void;
  downloadWallpaper: (wallpaper: Wallpaper) => void;
  viewedWallpaperIds: string[];
  markWallpaperAsViewed: (id: string) => void;

  // Upload Modal
  isUploadModalOpen: boolean;
  setIsUploadModalOpen: (open: boolean) => void;

  // Search & Filters Spotlight Modal (Option A)
  isSearchModalOpen: boolean;
  setIsSearchModalOpen: (open: boolean) => void;

  // AI Wallpaper Studio & AI-Only Test Site Mode
  isAiStudioOpen: boolean;
  setIsAiStudioOpen: (open: boolean) => void;
  isAiOnlyMode: boolean;
  setIsAiOnlyMode: (aiOnly: boolean) => void;
  toggleAiOnlyMode: () => void;

  // Pay-As-You-Go AI Credit Purchase Modal
  isCreditModalOpen: boolean;
  setIsCreditModalOpen: (open: boolean) => void;
  updateUserCredits: (credits: number) => void;
  refreshUserCredits: () => Promise<void>;
  submitUpload: (data: {
    title: string;
    description: string;
    url: string;
    original_filename: string;
    width: number;
    height: number;
    file_size: number;
    file_size_formatted: string;
    orientation: Orientation;
    resolution_tier: ResolutionTier;
    category_id: string;
    category_path: string[];
    tags: string[];
    is_nsfw: boolean;
    thumbnail?: string;
    rawFile?: File;
    dominant_colors?: string[];
  }, closeModal?: boolean, statusOverride?: 'Approved' | 'Pending') => void;
  submitBatchUpload: (items: Array<{
    title: string;
    description: string;
    url: string;
    thumbnail?: string;
    rawFile?: File;
    original_filename: string;
    width: number;
    height: number;
    file_size: number;
    file_size_formatted: string;
    orientation: Orientation;
    resolution_tier: ResolutionTier;
    category_id: string;
    category_path: string[];
    tags: string[];
    is_nsfw: boolean;
    dominant_colors?: string[];
  }>, closeModal?: boolean, statusOverride?: 'Approved' | 'Pending') => void;

  // Admin Moderation Queue
  pendingWallpapers: Wallpaper[];
  approveWallpaper: (id: string) => void;
  rejectWallpaper: (id: string, reason: string) => void;
  batchApproveWallpapers: (ids: string[]) => void;
  batchRejectWallpapers: (ids: string[], reason: string) => void;
  updateWatermarkStatus: (id: string, status: WatermarkStatus, note?: string) => void;
  auditLog: ModerationAuditItem[];
  restoreRejectedWallpaper: (auditItem: ModerationAuditItem) => void;
  removePendingWallpaper: (id: string) => void;
  clearAllPendingWallpapers: () => void;

  // User & Member Management
  users: UserProfile[];
  updateUser: (id: string, updates: Partial<UserProfile>) => void;
  deleteUser: (id: string) => void;
  createUser: (userData: Partial<UserProfile>) => void;
  toggleUserSuspended: (id: string) => void;
  switchUser: (roleOrId: 'admin' | 'member' | string) => void;

  // Clubhouse Forum Management & Interaction
  forumTopics: ForumTopic[];
  forumThreads: ForumThread[];
  forumSubjects: ForumSubject[];
  createSubject: (roomId: string, title: string, description: string, allowReplies?: boolean, icon?: string) => ForumSubject | null;
  updateSubject: (id: string, updates: Partial<ForumSubject>) => void;
  deleteSubject: (id: string) => void;
  toggleSubjectReplies: (id: string) => void;
  togglePinSubject: (id: string) => void;
  activeSubtopicId: string | null;
  setActiveSubtopicId: (id: string | null) => void;
  activeThreadId: string | null;
  setActiveThreadId: (id: string | null) => void;
  isNewThreadModalOpen: boolean;
  setIsNewThreadModalOpen: (open: boolean) => void;
  createThread: (subjectIdOrSubtopicId: string, title: string, content: string, images?: string[], subtopicId?: string, roomId?: string) => void;
  addPostToThread: (threadId: string, content: string, images?: string[]) => void;
  togglePostLike: (threadId: string, postId: string) => void;
  markSubtopicAsRead: (subtopicId: string) => void;
  markAllForumAsRead: () => void;
  addForumTopic: (name: string, description: string, icon?: string) => void;
  updateForumTopic: (id: string, updates: Partial<ForumTopic>) => void;
  deleteForumTopic: (id: string) => void;
  addForumSubtopic: (topicId: string, name: string, description: string, icon?: string) => void;
  updateForumSubtopic: (topicId: string, subtopicId: string, updates: Partial<ForumSubtopic>) => void;
  deleteForumSubtopic: (subtopicId: string) => void;
  moveForumSubtopic: (subtopicId: string, targetTopicId: string) => void;
  togglePinThread: (threadId: string) => void;
  toggleLockThread: (threadId: string) => void;
  deleteThread: (threadId: string) => void;
  deletePost: (threadId: string, postId: string) => void;
  updateThread: (threadId: string, updates: Partial<ForumThread>) => void;
  moveThread: (threadId: string, targetSubtopicId: string) => void;
  updatePost: (threadId: string, postId: string, updates: Partial<ForumPost>) => void;
  movePostToThread: (sourceThreadId: string, postId: string, targetThreadId: string) => void;

  // Active Clubhouse Forum Channel / Room
  activeRoomId: string;
  setActiveRoomId: (id: string) => void;

  // ColorLab & OLED Filter State
  selectedColor: string | null;
  setSelectedColor: (color: string | null) => void;
  colorTolerance: number;
  setColorTolerance: (tol: number) => void;
  oledFilterMode: OledFilterMode;
  setOledFilterMode: (mode: OledFilterMode) => void;
  clearColorAndOledFilters: () => void;

  // Unified DesktopShop Creative Suite & Tools State
  desktopShopTab: 'editor' | 'ai' | 'upscaler' | 'simulator' | 'multiscreen';
  setDesktopShopTab: (tab: 'editor' | 'ai' | 'upscaler' | 'simulator' | 'multiscreen') => void;
  openDesktopShop: (tab?: 'editor' | 'ai' | 'upscaler' | 'simulator' | 'multiscreen', wp?: Wallpaper | null) => void;
  mockupWallpaper: Wallpaper | null;
  setMockupWallpaper: (wp: Wallpaper | null) => void;
  cropperWallpaper: Wallpaper | null;
  setCropperWallpaper: (wp: Wallpaper | null) => void;
  multiDisplayWallpaper: Wallpaper | null;
  setMultiDisplayWallpaper: (wp: Wallpaper | null) => void;
  openMultiDisplaySplitter: (wp: Wallpaper) => void;
  photopeaWallpaper: Wallpaper | null;
  setPhotopeaWallpaper: (wp: Wallpaper | null) => void;
  isPhotopeaOpen: boolean;
  setIsPhotopeaOpen: (open: boolean) => void;
  openPhotopeaStudio: (wp?: Wallpaper | null) => void;
  closePhotopeaStudio: () => void;

  // 4K & 8K Wallpaper Upscaler Studio (Client-Side Multi-Pass Lanczos3 Super-Sampler)
  upscalerWallpaper: Wallpaper | null;
  setUpscalerWallpaper: (wp: Wallpaper | null) => void;
  isUpscalerOpen: boolean;
  setIsUpscalerOpen: (open: boolean) => void;
  openUpscaler: (wp?: Wallpaper | null) => void;
  closeUpscaler: () => void;

  // Collections (Private & Public)
  isCollectionsModalOpen: boolean;
  setIsCollectionsModalOpen: (open: boolean) => void;
  collections: UserCollection[];
  createCollection: (name: string, description: string, is_public?: boolean) => UserCollection;
  updateCollection: (id: string, updates: Partial<UserCollection>) => void;
  deleteCollection: (id: string) => void;
  toggleCollectionPrivacy: (id: string) => void;
  addWallpaperToCollection: (colId: string, wpId: string) => void;
  addCollectionItem: (colId: string, item: CollectionWallpaperItem | Wallpaper | WallscanResult) => void;
  removeWallpaperFromCollection: (colId: string, wpIdOrItemId: string) => void;

  // Add to Collection Quick Picker Modal
  isAddToCollectionModalOpen: boolean;
  setIsAddToCollectionModalOpen: (open: boolean) => void;
  itemToAddToCollection: CollectionWallpaperItem | Wallpaper | WallscanResult | null;
  openAddToCollectionModal: (item: CollectionWallpaperItem | Wallpaper | WallscanResult) => void;
  closeAddToCollectionModal: () => void;

  // Categories Administration (Dual AI-Only & Classic Trees)
  categoriesTree: CategoryItem[];
  aiCategoriesTree: CategoryItem[];
  classicCategoriesTree: CategoryItem[];
  addCategory: (name: string, parentId?: string | null, description?: string, slug?: string, mode?: 'ai' | 'classic') => void;
  updateCategory: (id: string, updates: Partial<CategoryItem>, mode?: 'ai' | 'classic') => void;
  deleteCategory: (id: string, mode?: 'ai' | 'classic') => void;
  resetCategoriesToDefault: (mode?: 'ai' | 'classic') => void;

  // Gallery Wallpapers Administration (Live gallery items + Published AI Studio creations)
  updateWallpaper: (id: string, updates: Partial<Wallpaper>, fullWallpaperFallback?: Wallpaper) => void;
  deleteWallpaper: (id: string) => void;
  unpublishWallpaper: (id: string) => void;

  // Upload Form & Club Settings ("the form etc.")
  formSettings: FormSettings;
  updateFormSettings: (updates: Partial<FormSettings>) => void;

  // Admin Active Tab
  adminActiveTab: 'analytics' | 'moderation' | 'categories' | 'categories_ai' | 'categories_classic' | 'wallpapers' | 'wallpapers_ai' | 'wallpapers_classic' | 'form_settings' | 'audit' | 'users' | 'forum' | 'maintenance' | 'updates';
  setAdminActiveTab: (tab: 'analytics' | 'moderation' | 'categories' | 'categories_ai' | 'categories_classic' | 'wallpapers' | 'wallpapers_ai' | 'wallpapers_classic' | 'form_settings' | 'audit' | 'users' | 'forum' | 'maintenance' | 'updates') => void;

  // Site Maintenance Controls
  maintenanceSettings: MaintenanceSettings;
  updateMaintenanceSettings: (updates: Partial<MaintenanceSettings>) => void;
  toggleSectionMaintenance: (section: MaintenanceSection, enabled?: boolean) => void;
  toggleLightModeDisabled: (disabled?: boolean) => void;
  adminBypassSections: Record<MaintenanceSection, boolean>;
  toggleAdminBypass: (section: MaintenanceSection) => void;
  isSectionUnderMaintenance: (section: MaintenanceSection) => boolean;

  // Notifications
  toasts: Toast[];
  showToast: (toast: Omit<Toast, 'id'>) => void;
  removeToast: (id: string) => void;

  // In-Place Wallpaper Editing Panel (accessible from homepage cards & admin)
  editingWallpaper: Wallpaper | null;
  setEditingWallpaper: (wp: Wallpaper | null) => void;

  // Global Dropped Files for Upload
  droppedFilesToUpload: File[];
  setDroppedFilesToUpload: (files: File[]) => void;

  // Site Version Management
  siteVersion: string;
  updateSiteVersion: (version: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Theme state: defaults to dark (supports dark, passive, light)
  const [theme, setTheme] = useState<'dark' | 'passive' | 'light'>(() => {
    const saved = localStorage.getItem('mywp_bubble_theme');
    if (saved === 'dark' || saved === 'passive' || saved === 'light') {
      return saved;
    }
    return 'dark';
  });

  useEffect(() => {
    localStorage.setItem('mywp_bubble_theme', theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light', 'passive');
    } else if (theme === 'passive') {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light', 'passive');
    } else {
      document.documentElement.classList.remove('dark', 'passive');
      document.documentElement.classList.add('light');
    }
  }, [theme]);

  // Site Maintenance Settings (Controls for Wallscan, Clubhouse, Uploads, Collections, and Light Mode)
  const [maintenanceSettings, setMaintenanceSettings] = useState<MaintenanceSettings>(() => {
    const boot = getBootPayload();
    if (boot?.siteConfig?.maintenance_settings) {
      return { ...DEFAULT_MAINTENANCE_SETTINGS, ...boot.siteConfig.maintenance_settings };
    }
    try {
      // Clear legacy storage keys
      localStorage.removeItem('mywp_maintenance_settings_v1');
      localStorage.removeItem('mywp_maintenance_settings_v2');
      const saved = localStorage.getItem('mywp_maintenance_settings_v4');
      if (saved) {
        return { ...DEFAULT_MAINTENANCE_SETTINGS, ...JSON.parse(saved) };
      }
    } catch (e) {}
    return DEFAULT_MAINTENANCE_SETTINGS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('mywp_maintenance_settings_v4', JSON.stringify(maintenanceSettings));
    } catch (e) {}
  }, [maintenanceSettings]);

  // Fetch authoritative server site-config on mount (deferred when already bootstrapped in HTML)
  useEffect(() => {
    const runSync = () => {
      fetch('/api/site-config')
        .then((r) => r.json())
        .then((data) => {
          if (data && data.maintenance_settings) {
            setMaintenanceSettings((prev) => ({
              ...prev,
              ...data.maintenance_settings,
            }));
          }
          if (data && data.form_settings) {
            setFormSettings(data.form_settings);
          }
          if (data && data.siteVersion) {
            if (data.siteVersion.startsWith('v2.5.') || data.siteVersion < CURRENT_APP_VERSION) {
              setSiteVersion(CURRENT_APP_VERSION);
            } else {
              setSiteVersion(data.siteVersion);
            }
          }
        })
        .catch((err) => {
          console.warn('Failed to load server site-config:', err);
        });
    };

    if (getBootPayload()?.siteConfig) {
      return scheduleIdleBootTask(runSync, 5000);
    }
    runSync();
  }, []);

  // If light mode is disabled in maintenanceSettings, force theme to dark
  useEffect(() => {
    if (maintenanceSettings.disableLightMode && theme === 'light') {
      setTheme('dark');
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light', 'passive');
      localStorage.setItem('mywp_bubble_theme', 'dark');
      showToast({
        type: 'warning',
        title: 'Theme Reset to Dark',
        message: maintenanceSettings.lightModeMessage || 'Light mode is temporarily disabled while we work on it.',
      });
    }
  }, [maintenanceSettings.disableLightMode, theme]);

  // Active tab view: 'gallery', 'clubhouse', 'moderation', 'rules', 'wallscan', 'features', 'profile', 'tools', 'goshawk'
  const [activeTab, setActiveTab] = useState<'gallery' | 'clubhouse' | 'moderation' | 'rules' | 'wallscan' | 'features' | 'profile' | 'tools' | 'goshawk'>(() => {
    try {
      if (typeof window !== 'undefined') {
        const host = window.location.hostname.toLowerCase();
        const search = window.location.search.toLowerCase();
        const path = window.location.pathname.toLowerCase().replace(/\/+$/, '');
        const hash = window.location.hash.toLowerCase();
        if (path === '/goshawk' || path.startsWith('/goshawk/') || path === '/apexos' || path.startsWith('/apexos/')) {
          return 'goshawk';
        }
        if (path.startsWith('/tools/')) {
          return 'tools';
        }
        if (
          host.startsWith('wallscan') ||
          search.includes('tab=wallscan') ||
          search.includes('subdomain=wallscan') ||
          path.startsWith('/wallscan')
        ) {
          return 'wallscan';
        }
        if (path === '/clubhouse' || path.startsWith('/clubhouse/')) {
          return 'clubhouse';
        }
        if (path === '/rules' || path === '/guidelines') {
          return 'rules';
        }
        if (path === '/features' || search.includes('tab=features') || hash.startsWith('#feature')) {
          return 'features';
        }
        if (path.startsWith('/creator/') || path.startsWith('/creators/') || search.includes('tab=profile') || hash.startsWith('#profile')) {
          return 'profile';
        }
      }
    } catch (e) {}
    return 'gallery';
  });

  const [activeToolSlug, setActiveToolSlug] = useState<'ai-prompt-wallpaper-converter' | 'dual-monitor-wallpaper-cropper'>(() => {
    try {
      if (typeof window !== 'undefined') {
        const p = window.location.pathname.toLowerCase().replace(/\/+$/, '');
        if (p === '/tools/dual-monitor-wallpaper-cropper') {
          return 'dual-monitor-wallpaper-cropper';
        }
      }
    } catch {}
    return 'ai-prompt-wallpaper-converter';
  });

  const openInteractiveTool = (slug: 'ai-prompt-wallpaper-converter' | 'dual-monitor-wallpaper-cropper') => {
    setActiveToolSlug(slug);
    setActiveTab('tools');
    setSelectedWallpaper(null);
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', `/tools/${slug}`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const [activeHubSlug, setActiveHubSlug] = useState<HardwareHubSeoMeta['slug'] | null>(() => {
    try {
      if (typeof window !== 'undefined') {
        const p = window.location.pathname.toLowerCase().replace(/\/+$/, '');
        if (p.startsWith('/hubs/')) {
          const slug = p.replace(/^\/hubs\//, '').split('/')[0];
          if (HARDWARE_HUB_SEO[slug]) {
            return HARDWARE_HUB_SEO[slug].slug;
          }
        }
      }
    } catch {}
    return null;
  });

  const [activeAestheticSlug, setActiveAestheticSlug] = useState<AestheticClusterSeoMeta['slug'] | null>(() => {
    try {
      if (typeof window !== 'undefined') {
        const p = window.location.pathname.toLowerCase().replace(/\/+$/, '');
        if (p.startsWith('/aesthetics/')) {
          const slug = p.replace(/^\/aesthetics\//, '').split('/')[0];
          if (AESTHETIC_CLUSTER_SEO[slug]) {
            return AESTHETIC_CLUSTER_SEO[slug].slug;
          }
        }
      }
    } catch {}
    return null;
  });

  const [activePackSlug, setActivePackSlug] = useState<AestheticPackSeoMeta['slug'] | null>(() => {
    try {
      if (typeof window !== 'undefined') {
        const p = window.location.pathname.toLowerCase().replace(/\/+$/, '');
        if (p.startsWith('/packs/')) {
          const slug = p.replace(/^\/packs\//, '').split('/')[0];
          if (AESTHETIC_PACK_SEO[slug]) {
            return AESTHETIC_PACK_SEO[slug].slug;
          }
        }
      }
    } catch {}
    return null;
  });

  const [activeGuideSlug, setActiveGuideSlug] = useState<EditorialGuideSeoMeta['slug'] | null>(() => {
    try {
      if (typeof window !== 'undefined') {
        const p = window.location.pathname.toLowerCase().replace(/\/+$/, '');
        if (p.startsWith('/guides/')) {
          const slug = p.replace(/^\/guides\//, '').split('/')[0];
          if (EDITORIAL_GUIDE_SEO[slug]) {
            return EDITORIAL_GUIDE_SEO[slug].slug;
          }
        }
      }
    } catch {}
    return null;
  });

  const [activeTrendSlug, setActiveTrendSlug] = useState<string | null>(() => {
    try {
      if (typeof window !== 'undefined') {
        const p = window.location.pathname.toLowerCase().replace(/\/+$/, '');
        if (p === '/trends') {
          return CURRENT_TREND_RADAR_SLUG;
        }
        if (p.startsWith('/trends/')) {
          const slug = p.replace(/^\/trends\//, '').split('/')[0];
          return slug || CURRENT_TREND_RADAR_SLUG;
        }
      }
    } catch {}
    return null;
  });

  const navigateToHardwareHub = (slug: HardwareHubSeoMeta['slug']) => {
    const hub = HARDWARE_HUB_SEO[slug];
    if (!hub) return;
    setActiveHubSlug(slug);
    setActiveAestheticSlug(null);
    setActivePackSlug(null);
    setActiveGuideSlug(null);
    setActiveTrendSlug(null);
    setActiveTab('gallery');
    setSelectedWallpaper(null);
    setSelectedCategoryId('all');
    setSearchQuery('');
    setSelectedColor(null);
    setSelectedResolution(hub.targetResolution);
    setSelectedOrientation(hub.targetOrientation);
    setOledFilterMode(hub.targetOledMode || 'all');
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', hub.path);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const navigateToAestheticCluster = (slug: AestheticClusterSeoMeta['slug']) => {
    const cluster = AESTHETIC_CLUSTER_SEO[slug];
    if (!cluster) return;
    setActiveHubSlug(null);
    setActiveAestheticSlug(slug);
    setActivePackSlug(null);
    setActiveGuideSlug(null);
    setActiveTrendSlug(null);
    setActiveTab('gallery');
    setSelectedWallpaper(null);
    setSelectedCategoryId('all');
    setSearchQuery('');
    setSelectedColor(null);
    setSelectedResolution('All');
    setSelectedOrientation('All');
    setOledFilterMode('all');
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', cluster.path);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const navigateToAestheticPack = (slug: AestheticPackSeoMeta['slug']) => {
    const pack = AESTHETIC_PACK_SEO[slug];
    if (!pack) return;
    setActiveHubSlug(null);
    setActiveAestheticSlug(null);
    setActivePackSlug(slug);
    setActiveGuideSlug(null);
    setActiveTrendSlug(null);
    setActiveTab('gallery');
    setSelectedWallpaper(null);
    setSelectedCategoryId('all');
    setSearchQuery('');
    setSelectedColor(null);
    setSelectedResolution('All');
    setSelectedOrientation('All');
    setOledFilterMode(pack.targetOledMode || 'all');
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', pack.path);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const navigateToGuide = (slug: EditorialGuideSeoMeta['slug']) => {
    const guide = EDITORIAL_GUIDE_SEO[slug];
    if (!guide) return;
    setActiveHubSlug(null);
    setActiveAestheticSlug(null);
    setActivePackSlug(null);
    setActiveGuideSlug(slug);
    setActiveTrendSlug(null);
    setActiveTab('gallery');
    setSelectedWallpaper(null);
    setSelectedCategoryId('all');
    setSearchQuery('');
    setSelectedColor(null);
    setSelectedResolution('All');
    setSelectedOrientation('All');
    setOledFilterMode(slug === 'moody-cyberpunk-desk-setup' || slug === 'oled-dual-monitor-calibration' ? 'oled_master' : 'all');
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', guide.path);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const navigateToTrendRadar = (monthSlug: string = CURRENT_TREND_RADAR_SLUG) => {
    const cleanSlug = (monthSlug || CURRENT_TREND_RADAR_SLUG).toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    setActiveHubSlug(null);
    setActiveAestheticSlug(null);
    setActivePackSlug(null);
    setActiveGuideSlug(null);
    setActiveTrendSlug(cleanSlug);
    setActiveTab('gallery');
    setSelectedWallpaper(null);
    setSelectedCategoryId('all');
    setSearchQuery('');
    setSelectedColor(null);
    setSelectedResolution('All');
    setSelectedOrientation('All');
    setOledFilterMode('all');
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', `/trends/${encodeURIComponent(cleanSlug)}`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const navigateToLandingRoute = (slug: '4k' | '8k' | 'qhd' | 'ultrawide' | 'oled' | 'mobile') => {
    setActiveHubSlug(null);
    setActiveAestheticSlug(null);
    setActivePackSlug(null);
    setActiveGuideSlug(null);
    setActiveTrendSlug(null);
    setActiveTab('gallery');
    setSelectedWallpaper(null);
    setSelectedCategoryId('all');
    setSearchQuery('');
    setSelectedResolution(slug === '4k' ? '4K' : slug === '8k' ? '8K' : slug === 'qhd' ? 'QHD' : 'All');
    setSelectedOrientation(slug === 'ultrawide' ? 'Ultrawide' : slug === 'mobile' ? 'Portrait' : 'All');
    setOledFilterMode(slug === 'oled' ? 'oled_master' : 'all');
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', `/wallpapers/${slug}`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const [viewingProfileUserId, setViewingProfileUserId] = useState<string | null>(() => {
    try {
      if (typeof window !== 'undefined') {
        const cleanCreatorMatch = window.location.pathname.match(/^\/creator\/([^/]+)/i);
        if (cleanCreatorMatch?.[1]) {
          return decodeURIComponent(cleanCreatorMatch[1]);
        }
        const creatorMatch = window.location.pathname.match(/^\/creators\/[^/]+\/([^/]+)/i);
        if (creatorMatch?.[1]) {
          return decodeURIComponent(creatorMatch[1]);
        }
        const hash = window.location.hash;
        if (hash.startsWith('#profile/')) {
          return hash.replace('#profile/', '');
        }
      }
    } catch {}
    return null;
  });

  const openUserProfilePage = (userId?: string | null, userName?: string | null) => {
    setActiveHubSlug(null);
    setActiveAestheticSlug(null);
    setActivePackSlug(null);
    setActiveGuideSlug(null);
    setActiveTrendSlug(null);
    setSelectedWallpaper(null);
    setViewingProfileUserId(userId || userName || null);
    setActiveTab('profile');
    if (typeof window !== 'undefined') {
      const matchedUser = userId
        ? users.find(
            (u) =>
              u.id === userId ||
              slugifyCreatorName(u.name) === slugifyCreatorName(userId)
          )
        : null;
      const resolvedName =
        userName ||
        matchedUser?.name ||
        (userId && slugifyCreatorName(userId) === 'bricktop' ? 'Bricktop' : undefined);
      const cleanPath = buildCreatorUrlPath(resolvedName, userId || currentUser?.name || 'bricktop');
      window.history.pushState(null, '', cleanPath);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const handlePopState = () => {
      if (typeof window === 'undefined') return;
      const p = window.location.pathname.toLowerCase().replace(/\/+$/, '');
      if (p.startsWith('/hubs/')) {
        const slug = p.replace(/^\/hubs\//, '').split('/')[0];
        const hub = HARDWARE_HUB_SEO[slug];
        if (hub) {
          setActiveHubSlug(hub.slug);
          setActiveAestheticSlug(null);
          setActivePackSlug(null);
          setActiveGuideSlug(null);
          setActiveTrendSlug(null);
          setActiveTab('gallery');
          setSelectedResolution(hub.targetResolution);
          setSelectedOrientation(hub.targetOrientation);
          setOledFilterMode(hub.targetOledMode || 'all');
          return;
        }
      }
      if (p.startsWith('/aesthetics/')) {
        const slug = p.replace(/^\/aesthetics\//, '').split('/')[0];
        const cluster = AESTHETIC_CLUSTER_SEO[slug];
        if (cluster) {
          setActiveHubSlug(null);
          setActiveAestheticSlug(cluster.slug);
          setActivePackSlug(null);
          setActiveGuideSlug(null);
          setActiveTrendSlug(null);
          setActiveTab('gallery');
          setSelectedResolution('All');
          setSelectedOrientation('All');
          setOledFilterMode('all');
          return;
        }
      }
      if (p.startsWith('/packs/')) {
        const slug = p.replace(/^\/packs\//, '').split('/')[0];
        const pack = AESTHETIC_PACK_SEO[slug];
        if (pack) {
          setActiveHubSlug(null);
          setActiveAestheticSlug(null);
          setActivePackSlug(pack.slug);
          setActiveGuideSlug(null);
          setActiveTrendSlug(null);
          setActiveTab('gallery');
          setSelectedResolution('All');
          setSelectedOrientation('All');
          setOledFilterMode(pack.targetOledMode || 'all');
          return;
        }
      }
      if (p.startsWith('/guides/')) {
        const slug = p.replace(/^\/guides\//, '').split('/')[0];
        const guide = EDITORIAL_GUIDE_SEO[slug];
        if (guide) {
          setActiveHubSlug(null);
          setActiveAestheticSlug(null);
          setActivePackSlug(null);
          setActiveGuideSlug(guide.slug);
          setActiveTrendSlug(null);
          setActiveTab('gallery');
          setSelectedResolution('All');
          setSelectedOrientation('All');
          setOledFilterMode(
            guide.slug === 'moody-cyberpunk-desk-setup' || guide.slug === 'oled-dual-monitor-calibration'
              ? 'oled_master'
              : 'all'
          );
          return;
        }
      }
      if (p === '/trends' || p.startsWith('/trends/')) {
        const slug = p === '/trends' ? CURRENT_TREND_RADAR_SLUG : p.replace(/^\/trends\//, '').split('/')[0] || CURRENT_TREND_RADAR_SLUG;
        setActiveHubSlug(null);
        setActiveAestheticSlug(null);
        setActivePackSlug(null);
        setActiveGuideSlug(null);
        setActiveTrendSlug(slug);
        setActiveTab('gallery');
        setSelectedResolution('All');
        setSelectedOrientation('All');
        setOledFilterMode('all');
        return;
      }
      const cleanCreatorMatch = window.location.pathname.match(/^\/creator\/([^/]+)/i);
      if (cleanCreatorMatch?.[1]) {
        setActiveHubSlug(null);
        setActiveAestheticSlug(null);
        setActivePackSlug(null);
        setActiveGuideSlug(null);
        setActiveTrendSlug(null);
        setViewingProfileUserId(decodeURIComponent(cleanCreatorMatch[1]));
        setActiveTab('profile');
        return;
      }
      const creatorMatch = window.location.pathname.match(/^\/creators\/[^/]+\/([^/]+)/i);
      if (creatorMatch?.[1]) {
        setActiveHubSlug(null);
        setActiveAestheticSlug(null);
        setActivePackSlug(null);
        setActiveGuideSlug(null);
        setActiveTrendSlug(null);
        setViewingProfileUserId(decodeURIComponent(creatorMatch[1]));
        setActiveTab('profile');
        return;
      }
      if (p === '/goshawk' || p.startsWith('/goshawk/') || p === '/apexos' || p.startsWith('/apexos/')) {
        setActiveHubSlug(null);
        setActiveAestheticSlug(null);
        setActivePackSlug(null);
        setActiveGuideSlug(null);
        setActiveTrendSlug(null);
        setActiveTab('goshawk');
        return;
      }
      if (p === '/clubhouse' || p.startsWith('/clubhouse/')) {
        setActiveHubSlug(null);
        setActiveAestheticSlug(null);
        setActivePackSlug(null);
        setActiveGuideSlug(null);
        setActiveTrendSlug(null);
        const params = new URLSearchParams(window.location.search);
        const roomParam = params.get('room');
        const subjectParam = params.get('subject');
        if (roomParam) setActiveRoomId(roomParam);
        if (subjectParam) setHighlightedClubhouseSubjectId(subjectParam);
        setActiveTab('clubhouse');
        return;
      }
      if (p.startsWith('/tools/')) {
        setActiveHubSlug(null);
        setActiveAestheticSlug(null);
        setActivePackSlug(null);
        setActiveGuideSlug(null);
        setActiveTrendSlug(null);
        setActiveTab('tools');
        setActiveToolSlug(
          p === '/tools/dual-monitor-wallpaper-cropper'
            ? 'dual-monitor-wallpaper-cropper'
            : 'ai-prompt-wallpaper-converter'
        );
        return;
      }
      if (p === '/' || p === '/gallery' || p === '') {
        setActiveHubSlug(null);
        setActiveAestheticSlug(null);
        setActivePackSlug(null);
        setActiveGuideSlug(null);
        setActiveTrendSlug(null);
        setActiveTab('gallery');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const [selectedFeatureSection, setSelectedFeatureSection] = useState<FeatureSectionKey>(() => {
    try {
      if (typeof window !== 'undefined') {
        const hash = window.location.hash.toLowerCase();
        if (hash.startsWith('#feature-')) {
          const sec = hash.replace('#feature-', '');
          if (['gallery', 'wallscan', 'clubhouse', 'simulator', 'cropper', 'collections', 'rules', 'admin'].includes(sec)) {
            return sec as FeatureSectionKey;
          }
        }
      }
    } catch {}
    return 'gallery';
  });

  const openFeatureSection = (section: FeatureSectionKey) => {
    setSelectedFeatureSection(section);
    setActiveTab('features');
    setFilterFavouritesOnly(false);
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', `#feature-${section}`);
    }
  };

  // Listen for hash changes for #feature-<section>
  useEffect(() => {
    const handleHash = () => {
      if (typeof window !== 'undefined') {
        const hash = window.location.hash.toLowerCase();
        if (hash.startsWith('#feature-')) {
          const sec = hash.replace('#feature-', '');
          if (['gallery', 'wallscan', 'clubhouse', 'simulator', 'cropper', 'collections', 'rules', 'admin'].includes(sec)) {
            setSelectedFeatureSection(sec as FeatureSectionKey);
            setActiveTab('features');
          }
        }
      }
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem('mywp_bubble_user_v1');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.id) {
          if (checkPersistentAgeVerified(parsed)) {
            parsed.age_verified = true;
          }
          return parsed;
        }
      } catch (e) {}
    }
    return null; // Guest by default: anonymous visitors are NOT logged in as admin
  });

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('mywp_bubble_user_v1', JSON.stringify(currentUser));
      if (checkPersistentAgeVerified(currentUser)) {
        setPersistentAgeVerification(currentUser.birthdate);
      }
    } else {
      localStorage.removeItem('mywp_bubble_user_v1');
    }
  }, [currentUser]);

  const isLoggedIn = !!currentUser;
  const isStaff = currentUser?.role === 'admin' || currentUser?.role === 'moderator';
  const isAdmin = currentUser?.role === 'admin';

  // Admin bypass preview flags (admins can choose to test user maintenance view or bypass to inspect section)
  const [adminBypassSections, setAdminBypassSections] = useState<Record<MaintenanceSection, boolean>>({
    siteWide: false,
    wallscan: false,
    clubhouse: false,
    uploads: false,
    collections: false,
    aiStudio: false,
    apexosDownloads: false,
  });

  const toggleAdminBypass = (section: MaintenanceSection) => {
    setAdminBypassSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const isSectionUnderMaintenance = (section: MaintenanceSection): boolean => {
    if (!maintenanceSettings[section]?.enabled) return false;
    // If admin has bypassed maintenance for this section, allow access
    if (isAdmin && adminBypassSections[section]) return false;
    return true;
  };

  const handleSetTheme = (newTheme: 'dark' | 'passive' | 'light') => {
    if (maintenanceSettings.disableLightMode && newTheme === 'light') {
      showToast({
        type: 'warning',
        title: 'Light Mode Disabled',
        message: maintenanceSettings.lightModeMessage || 'Light mode is temporarily disabled while we work on it.',
      });
      return;
    }
    setTheme(newTheme);
    if (currentUser && currentUser.theme !== newTheme) {
      const updatedUser: UserProfile = { ...currentUser, theme: newTheme };
      setCurrentUser(updatedUser);
    }
  };

  const toggleTheme = () => {
    if (maintenanceSettings.disableLightMode) {
      handleSetTheme(theme === 'dark' ? 'passive' : 'dark');
      return;
    }
    if (theme === 'dark') {
      handleSetTheme('passive');
    } else if (theme === 'passive') {
      handleSetTheme('light');
    } else {
      handleSetTheme('dark');
    }
  };

  // Modals state
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'signup'>('login');
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isRulesModalOpen, setIsRulesModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isAiStudioOpen, setIsAiStudioOpenRaw] = useState(() => {
    try {
      if (typeof window !== 'undefined') {
        const p = window.location.pathname.toLowerCase().replace(/\/+$/, '');
        return p === '/ai-studio' || p === '/ai-wallpaper-generator';
      }
    } catch {}
    return false;
  });
  const [isCreditModalOpen, setIsCreditModalOpen] = useState(false);
  const [isAgeModalOpen, setIsAgeModalOpen] = useState(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);

  // Toast notifications
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = (toast: Omit<Toast, 'id'>) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      removeToast(id);
    }, 4500);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Login handler with verified server-side authentication
  const login = async (
    email: string,
    password?: string
  ): Promise<{ success: boolean; error?: string; requiresVerification?: boolean; email?: string }> => {
    const cleanEmail = email.trim();
    const cleanPassword = (password || '').trim();

    if (!cleanEmail || !cleanPassword) {
      const msg = 'Please enter both your email address and password.';
      showToast({
        type: 'error',
        title: 'Login failed',
        message: msg,
      });
      return { success: false, error: msg };
    }

    try {
      const resp = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password: cleanPassword }),
      });

      const data = await resp.json();

      if (data?.requiresVerification) {
        showToast({
          type: 'info',
          title: 'Verify Your Email',
          message: 'Enter the 6-digit verification code sent to your inbox.',
        });
        return {
          success: false,
          requiresVerification: true,
          email: data.email || cleanEmail,
          error: data.error || 'Please verify your email address.',
        };
      }

      if (!resp.ok || !data.success) {
        const msg = data?.error || 'Invalid credentials. Please verify your email and password.';
        showToast({
          type: 'error',
          title: 'Login failed',
          message: msg,
        });
        return { success: false, error: msg };
      }

      if (data.token) {
        localStorage.setItem('mywp_token', data.token);
      }

      const isVerified = Boolean(data.user.age_verified) || data.user.role === 'admin' || data.user.role === 'moderator' || checkPersistentAgeVerified();
      if (isVerified) {
        setPersistentAgeVerification(data.user.birth_date);
        if (!data.user.age_verified && data.token) {
          fetch('/api/user/verify-age', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${data.token}`,
            },
            body: JSON.stringify({ userId: data.user.id }),
          }).catch(() => {});
        }
      }

      const userProfile: UserProfile = {
        id: data.user.id,
        name: data.user.name,
        username: `@${(data.user.name || 'member').toLowerCase().replace(/\s+/g, '_')}`,
        avatar: data.user.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
        role: data.user.role || 'member',
        bio: data.user.bio || '',
        setup_gear: data.user.setup_gear || '',
        forum_post_count: data.user.forum_post_count || 0,
        forum_signature: data.user.forum_signature || 'Community member • Exploring wallpapers',
        viewed_wallpaper_ids: [],
        age_verified: isVerified,
        show_nsfw: isVerified,
        theme: 'dark',
        favorites: data.user.favorites || [],
        ai_credits: Number(data.user.ai_credits) || 0,
      };

      setCurrentUser(userProfile);
      showToast({
        type: 'success',
        title: `Welcome back, ${userProfile.name}!`,
        message: userProfile.role === 'admin' ? 'Signed in as Administrator.' : 'Logged in successfully.',
      });
      setIsAuthModalOpen(false);
      return { success: true };
    } catch (err: any) {
      const msg = 'Could not connect to the authentication server. Please try again.';
      showToast({
        type: 'error',
        title: 'Network Error',
        message: msg,
      });
      return { success: false, error: msg };
    }
  };

  const logout = () => {
    localStorage.removeItem('mywp_token');
    setCurrentUser(null);
    if (activeTab === 'moderation') {
      setActiveTab('gallery');
    }
    showToast({
      type: 'info',
      title: 'Logged out',
      message: 'You have been safely signed out.',
    });
  };

  const signup = async (
    name: string,
    email: string,
    password?: string,
    ageVerified: boolean = false,
    birthDate?: string,
    antiBot?: { website_url?: string; formOpenedAt?: number }
  ): Promise<{ success: boolean; error?: string; requiresVerification?: boolean; email?: string }> => {
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanPassword = (password || '').trim();

    if (!cleanName || !cleanEmail || !cleanPassword) {
      const msg = 'Please complete all required fields.';
      showToast({
        type: 'error',
        title: 'Sign-up failed',
        message: msg,
      });
      return { success: false, error: msg };
    }

    try {
      const resp = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          password: cleanPassword,
          age_verified: ageVerified,
          birth_date: birthDate || null,
          website_url: antiBot?.website_url || '',
          formOpenedAt: antiBot?.formOpenedAt,
        }),
      });

      const data = await resp.json();

      if (!resp.ok || !data.success) {
        const msg = data?.error || 'Could not complete registration. Please check your details.';
        showToast({
          type: 'error',
          title: 'Registration blocked',
          message: msg,
        });
        return { success: false, error: msg };
      }

      if (data.requiresVerification) {
        showToast({
          type: 'info',
          title: 'Check Your Inbox',
          message: `We sent a 6-digit verification code to ${data.email || cleanEmail}.`,
        });
        return {
          success: true,
          requiresVerification: true,
          email: data.email || cleanEmail,
        };
      }

      if (data.token) {
        localStorage.setItem('mywp_token', data.token);
      }
      setPersistentAgeVerification(birthDate || undefined);
      try {
        localStorage.setItem('mywp_show_nsfw', 'true');
      } catch {}

      const newUser: UserProfile = {
        id: data.user.id,
        name: data.user.name,
        username: `@${(data.user.name || 'member').toLowerCase().replace(/\s+/g, '_')}`,
        avatar: data.user.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
        role: 'member',
        bio: '',
        forum_post_count: 0,
        forum_signature: 'New community member • Exploring wallpapers',
        viewed_wallpaper_ids: [],
        age_verified: true,
        show_nsfw: true,
        theme: 'dark',
        favorites: [],
        ai_credits: 0,
      };

      setCurrentUser(newUser);
      showToast({
        type: 'success',
        title: 'Welcome to the club!',
        message: `Account created for ${newUser.name}.`,
      });
      setIsAuthModalOpen(false);
      return { success: true };
    } catch (err: any) {
      const msg = 'Could not connect to the registration service. Please try again.';
      showToast({
        type: 'error',
        title: 'Network Error',
        message: msg,
      });
      return { success: false, error: msg };
    }
  };

  const verifyEmailCode = async (email: string, code: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const resp = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), code: code.trim() }),
      });
      const data = await resp.json();

      if (!resp.ok || !data.success) {
        return { success: false, error: data?.error || 'Verification failed. Please check your 6-digit code.' };
      }

      if (data.token) {
        localStorage.setItem('mywp_token', data.token);
      }
      setPersistentAgeVerification(data.user?.birth_date || undefined);
      try {
        localStorage.setItem('mywp_show_nsfw', 'true');
      } catch {}

      const verifiedUser: UserProfile = {
        id: data.user.id,
        name: data.user.name,
        username: `@${(data.user.name || 'member').toLowerCase().replace(/\s+/g, '_')}`,
        avatar: data.user.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
        role: data.user.role || 'member',
        bio: data.user.bio || '',
        setup_gear: data.user.setup_gear || '',
        forum_post_count: 0,
        forum_signature: 'New community member • Exploring wallpapers',
        viewed_wallpaper_ids: [],
        age_verified: true,
        show_nsfw: true,
        theme: 'dark',
        favorites: data.user.favorites || [],
        ai_credits: Number(data.user.ai_credits) || 0,
      };

      setCurrentUser(verifiedUser);
      showToast({
        type: 'success',
        title: 'Email Verified & Account Active!',
        message: `Welcome to mydesktop.club, ${verifiedUser.name}.`,
      });
      setIsAuthModalOpen(false);
      return { success: true };
    } catch {
      return { success: false, error: 'Network error verifying code. Please try again.' };
    }
  };

  const resendVerificationCode = async (
    email: string
  ): Promise<{ success: boolean; error?: string; retryAfterSec?: number }> => {
    try {
      const resp = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) {
        return {
          success: false,
          error: data?.error || 'Could not resend verification email.',
          retryAfterSec: data?.retryAfterSec,
        };
      }
      showToast({
        type: 'success',
        title: 'Verification Code Sent',
        message: data.message || `Check ${email} for your new 6-digit code.`,
      });
      return { success: true };
    } catch {
      return { success: false, error: 'Network error resending verification email.' };
    }
  };

  const updateUserCredits = (credits: number) => {
    setCurrentUser((prev) => (prev ? { ...prev, ai_credits: credits } : prev));
  };

  const refreshUserCredits = async () => {
    const token = localStorage.getItem('mywp_token');
    if (!token) return;
    try {
      const resp = await fetch('/api/user/credits', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data.success && typeof data.credits === 'number') {
          updateUserCredits(data.credits);
        }
      }
    } catch {}
  };

  // Check URL parameters for Stripe payment return
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const paymentStatus = urlParams.get('payment_status');
    const sessionId = urlParams.get('session_id');

    if (paymentStatus === 'success' && sessionId) {
      const token = localStorage.getItem('mywp_token');
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      fetch(`/api/payments/verify-session?sessionId=${sessionId}`, { headers })
        .then((res) => res.json())
        .then((data) => {
          if (data.success && data.newBalance !== undefined) {
            updateUserCredits(data.newBalance);
            showToast({
              type: 'success',
              title: 'Credits Added! 🎉',
              message: `Payment confirmed! New balance: ${data.newBalance} AI credits.`,
            });
          }
        })
        .catch(() => {});
      const cleanUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, document.title, cleanUrl);
    } else if (paymentStatus === 'cancelled') {
      showToast({
        type: 'info',
        title: 'Purchase Cancelled',
        message: 'No charges were made. You can purchase credits anytime.',
      });
      const cleanUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, document.title, cleanUrl);
    }
  }, []);

  const updateProfileSignature = (sig: string) => {
    if (!currentUser) return;
    const updated = { ...currentUser, forum_signature: sig };
    setCurrentUser(updated);
    setUsers((prev) =>
      prev.map((u) => (u.id === currentUser.id ? { ...u, forum_signature: sig } : u))
    );
    showToast({
      type: 'success',
      title: 'Signature Updated',
      message: 'Your forum signature was saved.',
    });
  };

  const updateProfileAvatar = (avatarUrl: string) => {
    if (!currentUser) return;
    const cleanUrl = avatarUrl.trim();
    if (!cleanUrl) return;

    const updated: UserProfile = { ...currentUser, avatar: cleanUrl };
    setCurrentUser(updated);

    // Sync to SQLite backend
    if (localStorage.getItem('mywp_token')) {
      fetch(`/api/admin/users/${currentUser.id}`, {
        method: 'PUT',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ avatar: cleanUrl }),
      }).catch(() => {});
    }

    // Sync across registered users table
    setUsers((prev) =>
      prev.map((u) => (u.id === currentUser.id ? { ...u, avatar: cleanUrl } : u))
    );

    // Sync to community wallpapers authored by current user
    setWallpapers((prev) =>
      prev.map((w) => {
        if (w.uploader_id === currentUser.id || w.uploader_name === currentUser.name) {
          return { ...w, uploader_avatar: cleanUrl };
        }
        return w;
      })
    );

    // Sync to user collections
    setCollections((prev) =>
      prev.map((c) => {
        if (c.user_id === currentUser.id) {
          return { ...c, user_avatar: cleanUrl };
        }
        return c;
      })
    );

    showToast({
      type: 'success',
      title: 'Avatar Updated!',
      message: 'Your custom profile avatar has been saved and applied across the club.',
    });
  };

  const updateProfileBanner = (bannerUrl: string) => {
    if (!currentUser) return;
    const cleanUrl = bannerUrl.trim();
    if (!cleanUrl) return;

    const updated: UserProfile = { ...currentUser, banner: cleanUrl };
    setCurrentUser(updated);

    // Sync across registered users table
    setUsers((prev) =>
      prev.map((u) => (u.id === currentUser.id ? { ...u, banner: cleanUrl } : u))
    );

    // Sync to SQLite backend
    if (localStorage.getItem('mywp_token')) {
      fetch(`/api/admin/users/${currentUser.id}`, {
        method: 'PUT',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ banner: cleanUrl }),
      }).catch(() => {});
    }

    showToast({
      type: 'success',
      title: 'Profile Banner Updated!',
      message: 'Your custom profile banner has been saved and applied to your page.',
    });
  };

  const updateProfileBio = (bio: string, setupGear?: string) => {
    if (!currentUser) return;
    const cleanBio = bio.trim();
    const cleanGear = setupGear !== undefined ? setupGear.trim() : currentUser.setup_gear;

    const updated: UserProfile = {
      ...currentUser,
      bio: cleanBio,
      setup_gear: cleanGear,
      forum_signature: cleanBio || currentUser.forum_signature,
    };
    setCurrentUser(updated);

    // Sync across registered users table
    setUsers((prev) =>
      prev.map((u) =>
        u.id === currentUser.id
          ? {
              ...u,
              bio: cleanBio,
              setup_gear: cleanGear,
              forum_signature: cleanBio || u.forum_signature,
            }
          : u
      )
    );

    // Sync to SQLite backend
    if (localStorage.getItem('mywp_token')) {
      fetch(`/api/admin/users/${currentUser.id}`, {
        method: 'PUT',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          bio: cleanBio,
          ...(setupGear !== undefined ? { setup_gear: cleanGear } : {}),
        }),
      }).catch(() => {});
    }

    showToast({
      type: 'success',
      title: 'Portfolio Updated!',
      message: 'Your creator bio and hardware/tool stack have been saved.',
    });
  };

  // User Management State (All Registered Members from SQLite Database)
  const [users, setUsers] = useState<UserProfile[]>(() => {
    const saved = localStorage.getItem('mywp_bubble_users_v2');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {}
    }
    return DEMO_USERS;
  });

  const fetchUsers = () => {
    fetch('/api/admin/users', { headers: getAuthHeaders() })
      .then((r) => r.json())
      .then((data) => {
        if (data && Array.isArray(data.users) && data.users.length > 0) {
          setUsers(data.users);
          localStorage.setItem('mywp_bubble_users_v2', JSON.stringify(data.users));
        }
      })
      .catch((err) => {
        console.warn('Failed to fetch real users from backend:', err);
      });
  };

  useEffect(() => {
    if (currentUser?.role === 'admin' || currentUser?.role === 'moderator') {
      fetchUsers();
    }
  }, [currentUser?.id, currentUser?.role]);

  useEffect(() => {
    localStorage.setItem('mywp_bubble_users_v2', JSON.stringify(users));
  }, [users]);

  const updateUser = (id: string, updates: Partial<UserProfile>) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === id) {
          const updated = { ...u, ...updates };
          if (currentUser?.id === id) {
            setCurrentUser(updated);
            if (updates.age_verified) {
              setPersistentAgeVerification(updated.birthdate);
            }
          }
          return updated;
        }
        return u;
      })
    );

    // Sync updates to SQLite backend
    fetch(`/api/admin/users/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders({
        'Content-Type': 'application/json',
      }),
      body: JSON.stringify(updates),
    }).catch(() => {});

    showToast({
      type: 'success',
      title: 'User Profile Updated',
      message: 'User settings and permissions saved in database.',
    });
  };

  const deleteUser = (id: string) => {
    if (currentUser?.id === id) {
      showToast({
        type: 'error',
        title: 'Action Prohibited',
        message: 'Cannot delete the active logged-in administrator.',
      });
      return;
    }
    setUsers((prev) => prev.filter((u) => u.id !== id));

    fetch(`/api/admin/users/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    }).catch(() => {});

    showToast({
      type: 'warning',
      title: 'User Deleted',
      message: 'User account has been permanently removed from database.',
    });
  };

  const createUser = (userData: Partial<UserProfile>) => {
    const defaultHandle = (userData.username || userData.name || 'member').toLowerCase().replace(/\s+/g, '_');
    const newUser: UserProfile = {
      id: 'user-' + Date.now(),
      name: userData.name?.trim() || 'New Member',
      username: defaultHandle.startsWith('@') ? defaultHandle : `@${defaultHandle}`,
      email: userData.email?.trim() || `${(userData.name || 'user').toLowerCase().replace(/\s+/g, '')}@example.com`,
      avatar: userData.avatar?.trim() || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
      role: userData.role || 'member',
      status: userData.status || 'active',
      joined_at: new Date().toISOString(),
      forum_post_count: userData.forum_post_count || 0,
      approved_wallpapers_count: userData.approved_wallpapers_count || 0,
      forum_signature: userData.forum_signature?.trim() || 'Community member on mydesktop.club',
      viewed_wallpaper_ids: [],
      age_verified: userData.age_verified || false,
      show_nsfw: userData.show_nsfw || false,
      theme: 'dark',
      favorites: [],
    };
    setUsers((prev) => [newUser, ...prev]);

    // Persist to SQLite backend
    fetch('/api/admin/users', {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        avatar: newUser.avatar,
        bio: newUser.forum_signature,
        age_verified: newUser.age_verified,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data?.user?.id) {
          setUsers((prev) => prev.map((u) => (u.id === newUser.id ? { ...u, id: data.user.id } : u)));
        }
      })
      .catch(() => {});

    showToast({
      type: 'success',
      title: 'User Created',
      message: `Account for ${newUser.name} (${newUser.role}) was added to database.`,
    });
  };

  const toggleUserSuspended = (id: string) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === id) {
          const newStatus = u.status === 'suspended' ? 'active' : 'suspended';
          const updated = { ...u, status: newStatus as 'active' | 'suspended' };
          if (currentUser?.id === id) {
            setCurrentUser(updated);
          }
          return updated;
        }
        return u;
      })
    );
    showToast({
      type: 'info',
      title: 'Account Status Changed',
      message: 'User access status updated.',
    });
  };

  const switchUser = (roleOrId: 'admin' | 'member' | string) => {
    if (roleOrId === 'admin') {
      const admin = users.find((u) => u.role === 'admin') || ROB_ADMIN;
      setCurrentUser(admin);
      showToast({
        type: 'success',
        title: `Active User: ${admin.name} (Admin)`,
        message: 'Signed in with Founder & Administrator privileges.',
      });
    } else if (roleOrId === 'member') {
      const member = users.find((u) => u.role === 'member') || MEMBER_USER;
      setCurrentUser(member);
      if (activeTab === 'moderation') {
        setActiveTab('gallery');
      }
      showToast({
        type: 'info',
        title: `Active User: ${member.name} (Member)`,
        message: 'Signed in with regular community member privileges.',
      });
    } else {
      const targetUser = users.find((u) => u.id === roleOrId);
      if (targetUser) {
        setCurrentUser(targetUser);
        if (targetUser.role !== 'admin' && targetUser.role !== 'moderator' && activeTab === 'moderation') {
          setActiveTab('gallery');
        }
        showToast({
          type: 'info',
          title: `Switched User: ${targetUser.name} (${targetUser.role})`,
          message: `Now browsing as ${targetUser.username}.`,
        });
      }
    }
  };

  // ColorLab & OLED Filter State
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [colorTolerance, setColorTolerance] = useState<number>(55);
  const [oledFilterMode, setOledFilterMode] = useState<OledFilterMode>(() => {
    try {
      if (typeof window !== 'undefined') {
        const p = window.location.pathname.toLowerCase().replace(/\/+$/, '');
        if (p === '/wallpapers/oled') return 'oled_master';
        if (p.startsWith('/hubs/')) {
          const slug = p.replace(/^\/hubs\//, '').split('/')[0];
          if (HARDWARE_HUB_SEO[slug]?.targetOledMode) {
            return HARDWARE_HUB_SEO[slug].targetOledMode!;
          }
        }
        if (p.startsWith('/packs/')) {
          const slug = p.replace(/^\/packs\//, '').split('/')[0];
          if (AESTHETIC_PACK_SEO[slug]?.targetOledMode) {
            return AESTHETIC_PACK_SEO[slug].targetOledMode!;
          }
        }
      }
    } catch {}
    return 'all';
  });

  const clearColorAndOledFilters = () => {
    setSelectedColor(null);
    setOledFilterMode('all');
  };

  // Unified DesktopShop Creative Suite State (Editor, AI Studio, 4K Upscaler, Setup Sim, Multi-Screen)
  const [desktopShopTab, setDesktopShopTab] = useState<'editor' | 'ai' | 'upscaler' | 'simulator' | 'multiscreen'>(() => {
    try {
      if (typeof window !== 'undefined') {
        const p = window.location.pathname.toLowerCase().replace(/\/+$/, '');
        if (p === '/ai-studio' || p === '/ai-wallpaper-generator') return 'ai';
      }
    } catch {}
    return 'editor';
  });
  const [mockupWallpaper, setMockupWallpaperRaw] = useState<Wallpaper | null>(null);
  const [cropperWallpaper, setCropperWallpaperRaw] = useState<Wallpaper | null>(null);
  const [multiDisplayWallpaper, setMultiDisplayWallpaperRaw] = useState<Wallpaper | null>(null);
  const [photopeaWallpaper, setPhotopeaWallpaperRaw] = useState<Wallpaper | null>(null);
  const [isPhotopeaOpen, setIsPhotopeaOpen] = useState(() => {
    try {
      if (typeof window !== 'undefined') {
        const p = window.location.pathname.toLowerCase().replace(/\/+$/, '');
        return p === '/ai-studio' || p === '/ai-wallpaper-generator';
      }
    } catch {}
    return false;
  });

  // 4K & 8K Wallpaper Upscaler State (Client-Side Lanczos3 Super-Sampler)
  const [upscalerWallpaper, setUpscalerWallpaperRaw] = useState<Wallpaper | null>(null);
  const [isUpscalerOpen, setIsUpscalerOpen] = useState(false);

  const normalizeStudioWallpaper = (wp: Wallpaper): Wallpaper => ({
    ...wp,
    url: wp.url && !wp.url.startsWith('blob:') ? resolveWallpaperImageUrl(wp.url) : wp.url,
    thumbnail: wp.thumbnail && !wp.thumbnail.startsWith('blob:') ? resolveWallpaperImageUrl(wp.thumbnail) : wp.thumbnail,
  });

  const openDesktopShop = (
    tab: 'editor' | 'ai' | 'upscaler' | 'simulator' | 'multiscreen' = 'editor',
    wp?: Wallpaper | null
  ) => {
    setSelectedWallpaper(null);
    setIsSearchModalOpen(false);
    setCropperWallpaperRaw(null);
    setMockupWallpaperRaw(null);
    setMultiDisplayWallpaperRaw(null);
    setIsUpscalerOpen(false);
    setUpscalerWallpaperRaw(null);
    setIsAiStudioOpenRaw(tab === 'ai');
    if (wp !== undefined) {
      setPhotopeaWallpaperRaw(wp ? normalizeStudioWallpaper(wp) : null);
    }
    setDesktopShopTab(tab);
    setIsPhotopeaOpen(true);
  };

  const setIsAiStudioOpen = (open: boolean) => {
    if (open) {
      openDesktopShop('ai');
    } else {
      setIsAiStudioOpenRaw(false);
      setIsPhotopeaOpen(false);
      setPhotopeaWallpaperRaw(null);
    }
  };

  const setMockupWallpaper = (wp: Wallpaper | null) => {
    if (!wp) {
      setMockupWallpaperRaw(null);
      return;
    }
    if (!currentUser) {
      setAuthModalTab('signup');
      setIsAuthModalOpen(true);
      showToast({
        type: 'info',
        title: 'Members Only Feature',
        message: 'Sign in or join the club to test wallpapers in the Desktop & Mobile Simulator.',
      });
      return;
    }
    openDesktopShop('simulator', wp);
  };

  const setCropperWallpaper = (wp: Wallpaper | null) => {
    if (!wp) {
      setCropperWallpaperRaw(null);
      return;
    }
    if (!currentUser) {
      setAuthModalTab('signup');
      setIsAuthModalOpen(true);
      showToast({
        type: 'info',
        title: 'Members Only Feature',
        message: 'Sign in or join the club to use the Resolution & Aspect Ratio Cropper.',
      });
      return;
    }
    setSelectedWallpaper(null);
    setIsSearchModalOpen(false);
    setMockupWallpaperRaw(null);
    setMultiDisplayWallpaperRaw(null);
    setIsPhotopeaOpen(false);
    setIsAiStudioOpenRaw(false);
    setPhotopeaWallpaperRaw(null);
    setCropperWallpaperRaw(normalizeStudioWallpaper(wp));
  };

  const setMultiDisplayWallpaper = (wp: Wallpaper | null) => {
    if (!wp) {
      setMultiDisplayWallpaperRaw(null);
      return;
    }
    if (!currentUser) {
      setAuthModalTab('signup');
      setIsAuthModalOpen(true);
      showToast({
        type: 'info',
        title: 'Members Only Feature',
        message: 'Sign in or join the club to use the Dual & Triple Screen Splitter.',
      });
      return;
    }
    openDesktopShop('multiscreen', wp);
  };

  const openMultiDisplaySplitter = (wp: Wallpaper) => {
    setMultiDisplayWallpaper(wp);
  };

  const openPhotopeaStudio = (wp?: Wallpaper | null) => {
    openDesktopShop('editor', wp ?? null);
  };

  const closePhotopeaStudio = () => {
    setIsPhotopeaOpen(false);
    setIsAiStudioOpenRaw(false);
    setPhotopeaWallpaperRaw(null);
    setMockupWallpaperRaw(null);
    setMultiDisplayWallpaperRaw(null);
    setIsUpscalerOpen(false);
    setUpscalerWallpaperRaw(null);
  };

  const openUpscaler = (wp?: Wallpaper | null) => {
    openDesktopShop('upscaler', wp ?? null);
  };

  const closeUpscaler = () => {
    setIsUpscalerOpen(false);
    setUpscalerWallpaperRaw(null);
    if (isPhotopeaOpen && desktopShopTab === 'upscaler') {
      setIsPhotopeaOpen(false);
    }
  };

  // Collections State (Private & Public User Collections)
  const [isCollectionsModalOpen, setIsCollectionsModalOpen] = useState(false);
  const [isAddToCollectionModalOpen, setIsAddToCollectionModalOpen] = useState(false);
  const [itemToAddToCollection, setItemToAddToCollection] = useState<CollectionWallpaperItem | Wallpaper | WallscanResult | null>(null);

  const openAddToCollectionModal = (item: CollectionWallpaperItem | Wallpaper | WallscanResult) => {
    if (!currentUser) {
      setAuthModalTab('signup');
      setIsAuthModalOpen(true);
      showToast({
        type: 'info',
        title: 'Create Your Free Moodboards',
        message: 'Join free in 10 seconds to save wallpapers into custom collections across your devices.',
      });
      return;
    }
    setItemToAddToCollection(item);
    setIsAddToCollectionModalOpen(true);
  };

  const closeAddToCollectionModal = () => {
    setIsAddToCollectionModalOpen(false);
    setItemToAddToCollection(null);
  };

  const [collections, setCollections] = useState<UserCollection[]>(() => {
    try {
      localStorage.removeItem('mywp_user_collections_v4');
      const saved = localStorage.getItem('mywp_user_collections_v5');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const valid = parsed
            .filter(
              (c): c is UserCollection =>
                Boolean(c && typeof c === 'object' && c.id && c.name && c.id !== 'col-4k-favs' && c.id !== 'col-dark-minimal')
            )
            .map((c) => ({
              ...c,
              wallpaper_ids: Array.isArray(c.wallpaper_ids) ? c.wallpaper_ids.filter(Boolean) : [],
              items: Array.isArray(c.items) ? c.items.filter((it: any) => it && it.id) : [],
            }));
          return valid;
        }
      }
    } catch {}
    return [];
  });

  // Keep local storage in sync with collections
  useEffect(() => {
    try {
      const sanitized = collections.filter(
        (c): c is UserCollection =>
          Boolean(c && typeof c === 'object' && c.id && c.name && c.id !== 'col-4k-favs' && c.id !== 'col-dark-minimal')
      );
      localStorage.setItem('mywp_user_collections_v5', JSON.stringify(sanitized));
    } catch {}
  }, [collections]);

  // Hydrate collections from SQLite REST API
  const refreshCollectionsFromServer = useCallback(async () => {
    try {
      const resp = await fetch('/api/collections', { headers: getAuthHeaders() });
      if (!resp.ok) return;
      const data = await resp.json();
      if (data && Array.isArray(data.collections)) {
        const clean = data.collections.filter(
          (c: UserCollection) => c && c.id && c.id !== 'col-4k-favs' && c.id !== 'col-dark-minimal'
        );
        setCollections(clean);
      }
    } catch {}
  }, []);

  useEffect(() => {
    const hasToken = typeof window !== 'undefined' && Boolean(localStorage.getItem('mywp_token'));
    return scheduleIdleBootTask(() => {
      refreshCollectionsFromServer();
    }, hasToken ? 1200 : 5000);
  }, [currentUser?.id, refreshCollectionsFromServer]);

  const persistCollectionToServer = (col: UserCollection) => {
    if (!localStorage.getItem('mywp_token')) return;
    fetch('/api/collections', {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(col),
    }).catch(() => {});
  };

  const deleteCollectionOnServer = (id: string) => {
    if (!localStorage.getItem('mywp_token')) return;
    fetch(`/api/collections/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    }).catch(() => {});
  };

  const normalizeCollectionItem = (
    item: CollectionWallpaperItem | Wallpaper | WallscanResult
  ): CollectionWallpaperItem => {
    if (!item) {
      return {
        id: 'item-' + Date.now(),
        title: 'Wallpaper',
        thumbnail: '',
        url: '',
        source: 'Gallery',
        is_external: false,
        added_at: new Date().toISOString(),
      };
    }
    if ('added_at' in item && 'source' in item) {
      return {
        ...(item as CollectionWallpaperItem),
        title: (item as CollectionWallpaperItem).title || 'Wallpaper',
        thumbnail: (item as CollectionWallpaperItem).thumbnail || (item as CollectionWallpaperItem).url || '',
        url: (item as CollectionWallpaperItem).url || (item as CollectionWallpaperItem).thumbnail || '',
        source: (item as CollectionWallpaperItem).source || 'Gallery',
        is_external: Boolean((item as CollectionWallpaperItem).is_external),
        added_at: (item as CollectionWallpaperItem).added_at || new Date().toISOString(),
      };
    }
    // WallScan item (e.g. Wallhaven, Wikimedia) - link to original without uploading to server
    if ('thumbnailUrl' in item && 'fullUrl' in item) {
      const ws = item as WallscanResult;
      return {
        id: String(ws.id),
        title: String(ws.title || 'WallScan Wallpaper'),
        thumbnail: String(ws.thumbnailUrl || ws.fullUrl || ''),
        url: String(ws.fullUrl || ws.thumbnailUrl || ''),
        source: (ws.source || 'Wallhaven') as any,
        source_url: ws.sourceUrl ? String(ws.sourceUrl) : undefined,
        width: typeof ws.width === 'number' ? ws.width : 3840,
        height: typeof ws.height === 'number' ? ws.height : 2160,
        resolution: String(ws.resolution || ws.tier || '4K'),
        orientation: (ws.orientation || 'Landscape') as any,
        author: ws.author ? String(ws.author) : undefined,
        is_external: true,
        added_at: new Date().toISOString(),
      };
    }
    // Gallery item
    const wp = item as Wallpaper;
    return {
      id: String(wp.id),
      title: String(wp.title || 'Gallery Wallpaper'),
      thumbnail: String(wp.thumbnail || wp.url || ''),
      url: String(wp.url || wp.thumbnail || ''),
      source: 'Gallery',
      width: typeof wp.width === 'number' ? wp.width : 3840,
      height: typeof wp.height === 'number' ? wp.height : 2160,
      resolution: `${wp.width || 3840}×${wp.height || 2160}`,
      orientation: (wp.orientation || 'Landscape') as any,
      author: wp.uploader_name ? String(wp.uploader_name) : 'Bricktop',
      is_external: false,
      added_at: new Date().toISOString(),
    };
  };

  const createCollection = (
    name: string,
    description: string,
    is_public: boolean = true
  ): UserCollection => {
    const newCol: UserCollection = {
      id: 'col-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      name: name.trim(),
      description: description.trim(),
      created_at: new Date().toISOString(),
      wallpaper_ids: [],
      items: [],
      is_public,
      user_id: currentUser?.id || 'guest',
      user_name: currentUser?.name || 'Club Member',
      user_avatar: currentUser?.avatar,
    };
    setCollections((prev) => [newCol, ...prev]);
    persistCollectionToServer(newCol);
    showToast({
      type: 'success',
      title: is_public ? 'Public Collection Created 🌐' : 'Private Collection Created 🔒',
      message: `"${name}" is ready (${is_public ? 'Public (Shared)' : 'Private (Only You)'}).`,
    });
    return newCol;
  };

  const updateCollection = (id: string, updates: Partial<UserCollection>) => {
    setCollections((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          const updated = { ...c, ...updates, updated_at: new Date().toISOString() };
          persistCollectionToServer(updated);
          return updated;
        }
        return c;
      })
    );
    showToast({
      type: 'success',
      title: 'Collection Updated',
      message: 'Changes saved.',
    });
  };

  const deleteCollection = (id: string) => {
    setCollections((prev) => prev.filter((c) => c.id !== id));
    deleteCollectionOnServer(id);
    showToast({
      type: 'warning',
      title: 'Collection Deleted',
      message: 'The collection was removed.',
    });
  };

  const toggleCollectionPrivacy = (id: string) => {
    setCollections((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          const nextPrivacy = !c.is_public;
          const updated = { ...c, is_public: nextPrivacy, updated_at: new Date().toISOString() };
          persistCollectionToServer(updated);
          showToast({
            type: nextPrivacy ? 'success' : 'info',
            title: nextPrivacy ? 'Collection is now Public 🌐' : 'Collection is now Private 🔒',
            message: nextPrivacy
              ? `"${c.name}" is now visible to all club members in the Explore tab.`
              : `"${c.name}" is now confidential and visible only to you.`,
          });
          return updated;
        }
        return c;
      })
    );
  };

  const addCollectionItem = (
    colId: string,
    item: CollectionWallpaperItem | Wallpaper | WallscanResult
  ) => {
    const normalized = normalizeCollectionItem(item);
    setCollections((prev) =>
      prev.map((c) => {
        if (c.id === colId) {
          const currentItems = Array.isArray(c.items) ? c.items : [];
          const currentIds = Array.isArray(c.wallpaper_ids) ? c.wallpaper_ids : [];
          if (
            currentItems.some((i) => i.id === normalized.id) ||
            currentIds.includes(normalized.id)
          ) {
            showToast({
              type: 'info',
              title: 'Already in Collection',
              message: `"${normalized.title}" is already in "${c.name}".`,
            });
            return c;
          }
          const nextItems = [normalized, ...currentItems];
          const nextIds = [normalized.id, ...currentIds];
          const updated: UserCollection = {
            ...c,
            items: nextItems,
            wallpaper_ids: nextIds,
            cover_image: c.cover_image || normalized.thumbnail || normalized.url,
            updated_at: new Date().toISOString(),
          };
          persistCollectionToServer(updated);
          showToast({
            type: 'success',
            title: 'Saved to Collection',
            message: normalized.is_external
              ? `Saved "${normalized.title}" (Original ${normalized.source} link connected).`
              : `Saved "${normalized.title}" to "${c.name}".`,
          });
          return updated;
        }
        return c;
      })
    );
  };

  const addWallpaperToCollection = (colId: string, wpId: string) => {
    const wp = wallpapers.find((w) => w && w.id === wpId);
    if (wp) {
      addCollectionItem(colId, wp);
    } else {
      setCollections((prev) =>
        prev.map((c) => {
          if (c && c.id === colId) {
            const currentIds = Array.isArray(c.wallpaper_ids) ? c.wallpaper_ids : [];
            if (!currentIds.includes(wpId)) {
              const updated = {
                ...c,
                wallpaper_ids: [...currentIds, wpId],
                items: Array.isArray(c.items) ? c.items : [],
                updated_at: new Date().toISOString(),
              };
              persistCollectionToServer(updated);
              return updated;
            }
          }
          return c;
        })
      );
    }
  };

  const removeWallpaperFromCollection = (colId: string, wpIdOrItemId: string) => {
    setCollections((prev) =>
      prev.map((c) => {
        if (c.id === colId) {
          const nextIds = (c.wallpaper_ids || []).filter((id) => id !== wpIdOrItemId);
          const nextItems = (c.items || []).filter((it) => it.id !== wpIdOrItemId);
          const updated = {
            ...c,
            wallpaper_ids: nextIds,
            items: nextItems,
            updated_at: new Date().toISOString(),
          };
          persistCollectionToServer(updated);
          return updated;
        }
        return c;
      })
    );
  };

  // Persistent deleted wallpapers register to prevent deleted items from resurrecting via IndexedDB
  const DELETED_IDS_STORAGE_KEY = 'mywp_deleted_wallpaper_ids_v1';

  const getDeletedWallpaperIds = (): Set<string> => {
    try {
      const raw = localStorage.getItem(DELETED_IDS_STORAGE_KEY);
      const parsed: string[] = raw ? JSON.parse(raw) : [];
      const set = new Set<string>(parsed);
      set.add('wp-1792664623824-0'); // Always blacklist the stuck wallpaper
      return set;
    } catch {
      return new Set(['wp-1792664623824-0']);
    }
  };

  const markWallpaperAsDeleted = (id: string) => {
    try {
      const set = getDeletedWallpaperIds();
      set.add(id);
      localStorage.setItem(DELETED_IDS_STORAGE_KEY, JSON.stringify([...set]));
    } catch {}
  };

  // Wallpapers List & Persistence
  const [wallpapers, setWallpapers] = useState<Wallpaper[]>(() => {
    const deletedIds = getDeletedWallpaperIds();
    const bootWallpapers = (getBootPayload()?.wallpapers || [])
      .filter((w) => w && !deletedIds.has(w.id) && w.id !== 'wp-1792664623824-0')
      .map((w) => ({
        ...w,
        uploader_name: 'Bricktop',
        url: resolveWallpaperImageUrl(w.url),
        thumbnail: resolveWallpaperImageUrl(w.thumbnail),
      }));
    const bootMap = new Map(bootWallpapers.map((w) => [w.id, w]));

    const saved = localStorage.getItem('mywp_bubble_wallpapers_v4');
    if (saved) {
      try {
        const parsed: Wallpaper[] = JSON.parse(saved);
        if (parsed && parsed.length > 0) {
          const merged = parsed
            .filter((w) => !deletedIds.has(w.id) && w.id !== 'wp-1792664623824-0')
            .map((w) => {
              const bootWp = bootMap.get(w.id);
              if (bootWp) {
                return {
                  ...w,
                  ...bootWp,
                  url: bootWp.url || resolveWallpaperImageUrl(w.url),
                  thumbnail: bootWp.thumbnail || resolveWallpaperImageUrl(w.thumbnail),
                  uploader_name: 'Bricktop',
                };
              }
              return {
                ...w,
                uploader_name: 'Bricktop',
                url: resolveWallpaperImageUrl(w.url),
                thumbnail: resolveWallpaperImageUrl(w.thumbnail),
              };
            });
          const mergedIds = new Set(merged.map((w) => w.id));
          const extraBoot = bootWallpapers.filter((w) => !mergedIds.has(w.id));
          return [...extraBoot, ...merged];
        }
      } catch (e) {}
    }
    if (bootWallpapers.length > 0) {
      return bootWallpapers;
    }
    return INITIAL_WALLPAPERS.filter((w) => !deletedIds.has(w.id)).map((w) => ({
      ...w,
      uploader_name: 'Bricktop',
      url: resolveWallpaperImageUrl(w.url),
      thumbnail: resolveWallpaperImageUrl(w.thumbnail),
    }));
  });

  // Automatically remove any stuck pending wallpapers on mount
  useEffect(() => {
    markWallpaperAsDeleted('wp-1792664623824-0');
    deleteWallpaperFromDB('wp-1792664623824-0');

    setWallpapers((prev) => {
      const deletedIds = getDeletedWallpaperIds();
      return prev.filter((w) => !deletedIds.has(w.id) && w.id !== 'wp-1792664623824-0');
    });
  }, []);

  const persistWallpaperToServer = (wp: Wallpaper) => {
    fetch('/api/wallpapers', {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(wp),
    }).catch(() => {});
  };

  const deleteWallpaperOnServer = (id: string) => {
    if (!localStorage.getItem('mywp_token')) return;
    fetch(`/api/wallpapers/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    }).catch(() => {});
  };

  const normalizeClientUploaderName = (w: Partial<Wallpaper>): string => {
    const raw = String(w.uploader_name || '').trim();
    const lower = raw.toLowerCase();
    const uid = String(w.uploader_id || '').trim();
    const id = String(w.id || '').trim();
    if (
      uid === 'usr-admin-rtuckwell' ||
      uid === 'user-rob' ||
      uid === 'user-ai-creator' ||
      uid === 'guest' ||
      uid === 'usr-community' ||
      uid === 'desktopshop' ||
      w.uploader_role === 'admin' ||
      id.startsWith('wp-ai-') ||
      lower === '' ||
      lower === 'rob' ||
      lower === '@rob' ||
      lower === 'rob (admin)' ||
      lower === 'rtuckwell' ||
      lower === 'admin' ||
      lower === 'administrator' ||
      lower === 'ai creator' ||
      lower === 'ai studio' ||
      lower === 'ai studio creator' ||
      lower === 'ai wallpaper studio' ||
      lower === 'guest' ||
      lower === 'desktopshop' ||
      lower === 'mydesktop studio'
    ) {
      return 'Bricktop';
    }
    return raw || 'Bricktop';
  };

  // Authoritative server SQLite database wallpaper fetcher
  const refreshWallpapersFromServer = async () => {
    try {
      const res = await fetch('/api/wallpapers?status=all&limit=1000', { headers: getAuthHeaders() });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data && Array.isArray(data.wallpapers) && data.wallpapers.length > 0) {
        const deletedIds = getDeletedWallpaperIds();
        const serverWps: Wallpaper[] = data.wallpapers
          .filter((w: Wallpaper) => !deletedIds.has(w.id) && w.id !== 'wp-1792664623824-0')
          .map((w: Wallpaper) => ({
            ...w,
            uploader_name: normalizeClientUploaderName(w),
            url: resolveWallpaperImageUrl(w.url),
            thumbnail: resolveWallpaperImageUrl(w.thumbnail),
          }));

        setWallpapers((prev) => {
          const serverMap = new Map(serverWps.map((w) => [w.id, w]));
          const updated = prev.map((w) => {
            const sWp = serverMap.get(w.id);
            if (sWp) {
              return {
                ...w,
                ...sWp,
                uploader_name: normalizeClientUploaderName(sWp),
                url: sWp.url || resolveWallpaperImageUrl(w.url),
                thumbnail: sWp.thumbnail || resolveWallpaperImageUrl(w.thumbnail),
              };
            }
            return {
              ...w,
              uploader_name: normalizeClientUploaderName(w),
              url: resolveWallpaperImageUrl(w.url),
              thumbnail: resolveWallpaperImageUrl(w.thumbnail),
            };
          });
          const prevIds = new Set(prev.map((w) => w.id));
          const newFromServer = serverWps.filter((w) => !prevIds.has(w.id));
          const combined = [...newFromServer, ...updated];
          try {
            localStorage.setItem('mywp_bubble_wallpapers_v4', JSON.stringify(combined));
          } catch {}
          return combined;
        });
      }
    } catch (err: any) {
      console.warn('[Wallpapers Sync] Fetch notice:', err?.message);
    }
  };

  // Synchronize full wallpapers catalog from authoritative server SQLite database (deferred when SSR-bootstrapped)
  useEffect(() => {
    const bootWallpapers = getBootPayload()?.wallpapers;
    if (Array.isArray(bootWallpapers) && bootWallpapers.length > 0) {
      return scheduleIdleBootTask(() => {
        refreshWallpapersFromServer();
      }, 5200);
    }
    refreshWallpapersFromServer();
  }, []);

  // Load any IndexedDB uploaded wallpapers on mount and merge cleanly without overwriting authoritative server metadata
  useEffect(() => {
    const syncIndexedDbWallpapers = () => {
      getWallpapersFromDB()
        .then((dbWallpapers) => {
          if (dbWallpapers && dbWallpapers.length > 0) {
            const deletedIds = getDeletedWallpaperIds();

            // Purge any deleted wallpapers from IndexedDB directly
            dbWallpapers.forEach((w) => {
              if (deletedIds.has(w.id) || w.id === 'wp-1792664623824-0') {
                deleteWallpaperFromDB(w.id);
              }
            });

            const validDb = dbWallpapers
              .filter((w) => !deletedIds.has(w.id) && w.id !== 'wp-1792664623824-0')
              .map((w) => {
                const normalizedName = normalizeClientUploaderName(w);
                if (w.uploader_name !== normalizedName) {
                  const healed = { ...w, uploader_name: normalizedName };
                  saveWallpaperToDB(healed).catch(() => {});
                  return healed;
                }
                return w;
              });

            setWallpapers((prev) => {
              const dbMap = new Map(validDb.map((w) => [w.id, w]));
              const updated = prev
                .filter((w) => !deletedIds.has(w.id) && w.id !== 'wp-1792664623824-0')
                .map((w) => {
                  const fullFromDb = dbMap.get(w.id);
                  const needsLocalBlobFallback =
                    !w.url || w.url.startsWith('idb://') || w.url.endsWith('...');
                  if (fullFromDb && needsLocalBlobFallback && fullFromDb.url) {
                    return {
                      ...fullFromDb,
                      ...w,
                      url: resolveWallpaperImageUrl(fullFromDb.url),
                      thumbnail: resolveWallpaperImageUrl(fullFromDb.thumbnail || w.thumbnail || fullFromDb.url),
                      uploader_name: normalizeClientUploaderName(w),
                      category_path: Array.isArray(w.category_path) && w.category_path.length > 0 ? w.category_path : (Array.isArray(fullFromDb.category_path) && fullFromDb.category_path.length > 0 ? fullFromDb.category_path : ['Abstract']),
                      tags: Array.isArray(w.tags) ? w.tags : (Array.isArray(fullFromDb.tags) ? fullFromDb.tags : ['wallpaper']),
                    };
                  }
                  return {
                    ...w,
                    uploader_name: normalizeClientUploaderName(w),
                    category_path: Array.isArray(w.category_path) && w.category_path.length > 0 ? w.category_path : ['Abstract'],
                    tags: Array.isArray(w.tags) ? w.tags : ['wallpaper'],
                  };
                });

              const existingIds = new Set(updated.map((w) => w.id));
              const newFromDB = validDb
                .filter((w) => !existingIds.has(w.id))
                .map((w) => ({
                  ...w,
                  uploader_name: normalizeClientUploaderName(w),
                  category_path: Array.isArray(w.category_path) && w.category_path.length > 0 ? w.category_path : ['Abstract'],
                  tags: Array.isArray(w.tags) ? w.tags : ['wallpaper'],
                }));
              return [...newFromDB, ...updated];
            });
          }
        })
        .catch((err) => console.warn('IndexedDB wallpaper load error:', err));
    };

    const bootWallpapers = getBootPayload()?.wallpapers;
    if (Array.isArray(bootWallpapers) && bootWallpapers.length > 0) {
      return scheduleIdleBootTask(syncIndexedDbWallpapers, 5400);
    }
    syncIndexedDbWallpapers();
  }, []);

  const hasMountedWallpapersRef = useRef(false);

  // Safe localStorage saving with quota protection (deferred on Frame 1 when SSR-bootstrapped)
  useEffect(() => {
    const persistSafe = () => {
      try {
        const safeForStorage = wallpapers.map((w) => {
          if (w.url && w.url.startsWith('data:') && w.url.length > 100000) {
            saveWallpaperToDB(w);
            return {
              ...w,
              url: `idb://${w.id}`,
              thumbnail: w.thumbnail && !w.thumbnail.startsWith('data:') ? w.thumbnail : `idb://${w.id}`,
            };
          }
          return w;
        });
        localStorage.setItem('mywp_bubble_wallpapers_v4', JSON.stringify(safeForStorage));
      } catch (e) {
        console.warn('LocalStorage quota limit reached; wallpapers preserved in IndexedDB.', e);
      }
    };

    if (!hasMountedWallpapersRef.current) {
      hasMountedWallpapersRef.current = true;
      return scheduleIdleBootTask(persistSafe, 5600);
    }
    persistSafe();
  }, [wallpapers]);

  // In-Place Wallpaper Editing Panel (accessible from homepage cards & admin)
  const [editingWallpaper, setEditingWallpaper] = useState<Wallpaper | null>(null);

  // Global Dropped Files for Upload
  const [droppedFilesToUpload, setDroppedFilesToUpload] = useState<File[]>([]);

  // Default Homepage Filters
  const DEFAULT_HOMEPAGE_FILTERS: DefaultFilters = {
    categoryId: 'all',
    orientation: 'All',
    resolution: 'All',
    sortOption: 'Latest',
    favoritesOnly: false,
  };

  const [defaultFilters, setDefaultFiltersState] = useState<DefaultFilters>(() => {
    // 1. Check logged-in user profile preference
    if (currentUser?.default_filters) {
      return { ...DEFAULT_HOMEPAGE_FILTERS, ...currentUser.default_filters };
    }
    // 2. Check local storage for persistent guest / returning session
    try {
      const saved = localStorage.getItem('mywp_default_homepage_filters');
      if (saved) {
        return { ...DEFAULT_HOMEPAGE_FILTERS, ...JSON.parse(saved) };
      }
    } catch (e) {}
    return DEFAULT_HOMEPAGE_FILTERS;
  });

  // Keep defaultFilters synchronized when user logs in or switches account
  useEffect(() => {
    if (currentUser?.default_filters) {
      setDefaultFiltersState({ ...DEFAULT_HOMEPAGE_FILTERS, ...currentUser.default_filters });
    }
  }, [currentUser?.id]);

  // Gallery Filters initialized to defaultFilters or deep link query params / canonical tag mappings
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(() => {
    try {
      if (typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search);
        const cat = urlParams.get('category');
        if (cat && cat.trim()) return cat.trim().toLowerCase();
        const tag = urlParams.get('tag') || urlParams.get('tags');
        if (tag && tag.trim()) {
          const resolved = resolveCanonicalTagTarget(tag);
          if (resolved.masterCategoryId && resolved.masterCategoryId !== 'all' && !['4k', '8k', 'qhd', 'ultrawide', 'oled', 'mobile'].includes(resolved.masterCategoryId)) {
            return resolved.masterCategoryId;
          }
        }
        const p = window.location.pathname.toLowerCase().replace(/\/+$/, '');
        if (p.startsWith('/category/')) {
          return decodeURIComponent(p.replace(/^\/category\//, '').split('/')[0]);
        }
        if (p.startsWith('/tags/') || p.startsWith('/tag/')) {
          const rawTag = decodeURIComponent(p.replace(/^\/tags?\//, '').split('/')[0]).replace(/-/g, ' ');
          const resolved = resolveCanonicalTagTarget(rawTag);
          if (resolved.masterCategoryId && resolved.masterCategoryId !== 'all' && !['4k', '8k', 'qhd', 'ultrawide', 'oled', 'mobile'].includes(resolved.masterCategoryId)) {
            return resolved.masterCategoryId;
          }
        }
      }
    } catch {}
    return defaultFilters.categoryId;
  });
  const [selectedOrientation, setSelectedOrientation] = useState<Orientation | 'All'>(() => {
    try {
      if (typeof window !== 'undefined') {
        const p = window.location.pathname.toLowerCase().replace(/\/+$/, '');
        if (p === '/wallpapers/ultrawide') return 'Ultrawide';
        if (p === '/wallpapers/mobile') return 'Portrait';
        if (p.startsWith('/hubs/')) {
          const slug = p.replace(/^\/hubs\//, '').split('/')[0];
          if (HARDWARE_HUB_SEO[slug]) return HARDWARE_HUB_SEO[slug].targetOrientation;
        }
      }
    } catch {}
    return defaultFilters.orientation;
  });
  const [selectedResolution, setSelectedResolution] = useState<ResolutionTier | 'All'>(() => {
    try {
      if (typeof window !== 'undefined') {
        const p = window.location.pathname.toLowerCase().replace(/\/+$/, '');
        if (p === '/wallpapers/4k') return '4K';
        if (p === '/wallpapers/8k') return '8K';
        if (p === '/wallpapers/qhd' || p === '/wallpapers/2k') return 'QHD';
        if (p.startsWith('/hubs/')) {
          const slug = p.replace(/^\/hubs\//, '').split('/')[0];
          if (HARDWARE_HUB_SEO[slug]) return HARDWARE_HUB_SEO[slug].targetResolution;
        }
      }
    } catch {}
    return defaultFilters.resolution;
  });
  const [sortOption, setSortOption] = useState<SortMode>(() => defaultFilters.sortOption);
  const [searchQuery, setSearchQuery] = useState<string>(() => {
    try {
      if (typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search);
        const q = urlParams.get('search') || urlParams.get('q') || urlParams.get('tag') || urlParams.get('tags');
        if (q && q.trim() && q !== '{search_term_string}') return q.trim();
        const p = window.location.pathname.toLowerCase().replace(/\/+$/, '');
        if (p.startsWith('/tags/') || p.startsWith('/tag/')) {
          return decodeURIComponent(p.replace(/^\/tags?\//, '').split('/')[0]).replace(/-/g, ' ');
        }
      }
    } catch {}
    return '';
  });
  const [filterFavouritesOnly, setFilterFavouritesOnly] = useState<boolean>(() => defaultFilters.favoritesOnly);
  const [randomSeed, setRandomSeed] = useState<number>(() => Math.random());
  const [visibleCount, setVisibleCount] = useState<number>(12);
  const [isDefaultFiltersModalOpen, setIsDefaultFiltersModalOpen] = useState<boolean>(false);

  const loadMore = () => {
    setVisibleCount((prev) => prev + 12);
  };

  const setDefaultFilters = (filters: Partial<DefaultFilters>) => {
    const updated: DefaultFilters = {
      ...defaultFilters,
      ...filters,
    };
    setDefaultFiltersState(updated);
    try {
      localStorage.setItem('mywp_default_homepage_filters', JSON.stringify(updated));
    } catch (e) {}
    if (currentUser) {
      setCurrentUser((prev) => (prev ? { ...prev, default_filters: updated } : null));
      setUsers((prev) =>
        prev.map((u) => (u.id === currentUser.id ? { ...u, default_filters: updated } : u))
      );
    }
    showToast({
      type: 'success',
      title: 'Default Filters Saved',
      message: 'Your chosen filters will now apply by default on the homepage.',
    });
  };

  const saveCurrentFiltersAsDefault = () => {
    const newDefaults: DefaultFilters = {
      categoryId: selectedCategoryId,
      orientation: selectedOrientation,
      resolution: selectedResolution,
      sortOption: sortOption,
      favoritesOnly: filterFavouritesOnly,
    };
    setDefaultFilters(newDefaults);
  };

  const resetFiltersToDefault = () => {
    setSelectedCategoryId(defaultFilters.categoryId);
    setSelectedOrientation(defaultFilters.orientation);
    setSelectedResolution(defaultFilters.resolution);
    setSortOption(defaultFilters.sortOption);
    setFilterFavouritesOnly(defaultFilters.favoritesOnly);
    setSearchQuery('');
    setVisibleCount(12);
    showToast({
      type: 'info',
      title: 'Reset to Default View',
      message: 'Restored your default homepage filter preferences.',
    });
  };

  const isCurrentFiltersDefault = useMemo(() => {
    return (
      selectedCategoryId === defaultFilters.categoryId &&
      selectedOrientation === defaultFilters.orientation &&
      selectedResolution === defaultFilters.resolution &&
      sortOption === defaultFilters.sortOption &&
      filterFavouritesOnly === defaultFilters.favoritesOnly &&
      searchQuery.trim() === ''
    );
  }, [
    selectedCategoryId,
    selectedOrientation,
    selectedResolution,
    sortOption,
    filterFavouritesOnly,
    searchQuery,
    defaultFilters,
  ]);

  const shuffleWallpapers = () => {
    const newSeed = Date.now() + Math.random();
    setRandomSeed(newSeed);
    setSortOption('Random');
    setWallpapers((prev) => {
      const shuffled = [...prev];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      return shuffled.map((w) => ({
        ...w,
        random_key: Math.random(),
      }));
    });
    showToast({
      type: 'info',
      title: 'Surprise me...!',
      message: 'Shuffled gallery wallpapers into a brand new random mix.',
    });
  };

  const resetFilters = () => {
    setActiveHubSlug(null);
    setActiveAestheticSlug(null);
    setActivePackSlug(null);
    setActiveGuideSlug(null);
    setActiveTrendSlug(null);
    setSelectedCategoryId('all');
    setSelectedOrientation('All');
    setSelectedResolution('All');
    setSortOption('Latest');
    setSearchQuery('');
    setSelectedColor(null);
    setOledFilterMode('all');
    setFilterFavouritesOnly(false);
    setVisibleCount(12);
  };

  // NSFW & Age Verification (club_age_popup) - Multi-Tier Permanent Storage
  const isAgeVerified = Boolean(currentUser?.age_verified || checkPersistentAgeVerified(currentUser));

  const [showNsfw, setShowNsfwState] = useState<boolean>(() => {
    try {
      const savedPref = localStorage.getItem('mywp_show_nsfw');
      if (savedPref !== null) {
        return savedPref === 'true';
      }
    } catch {}
    return Boolean(currentUser?.show_nsfw || checkPersistentAgeVerified(currentUser));
  });

  // Keep showNsfw in sync when switching user accounts & ensure permanent verification remains intact
  useEffect(() => {
    if (currentUser) {
      const verified = checkPersistentAgeVerified(currentUser);
      if (verified && !currentUser.age_verified) {
        setCurrentUser((prev) => (prev ? { ...prev, age_verified: true } : prev));
      }
      try {
        const savedPref = localStorage.getItem('mywp_show_nsfw');
        if (savedPref !== null) {
          setShowNsfwState(savedPref === 'true');
        } else if (currentUser.show_nsfw !== undefined) {
          setShowNsfwState(Boolean(currentUser.show_nsfw));
        }
      } catch {}
    }
  }, [currentUser?.id]);

  const setShowNsfw = (val: boolean) => {
    const verified = checkPersistentAgeVerified(currentUser);
    if (val && !verified) {
      setIsAgeModalOpen(true);
      return;
    }
    setShowNsfwState(val);
    try {
      localStorage.setItem('mywp_show_nsfw', val ? 'true' : 'false');
    } catch {}
    if (currentUser) {
      const updatedUser: UserProfile = { ...currentUser, show_nsfw: val };
      setCurrentUser(updatedUser);
      setUsers((prev) => prev.map((u) => (u.id === currentUser.id ? updatedUser : u)));
    }
    showToast({
      type: val ? 'warning' : 'info',
      title: val ? 'NSFW Mode Enabled (18+)' : 'SFW Mode Enabled',
      message: val
        ? 'Mature & adult wallpapers are now visible in the gallery.'
        : 'SFW mode active. All mature & 18+ wallpapers are now hidden.',
    });
  };

  const verifyAgeDob = (day: number, month: number, year: number) => {
    const today = new Date();
    const birth = new Date(year, month - 1, day);
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
      age--;
    }

    if (age >= 18) {
      const formattedBirthDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

      // 1. Client permanent storage (10-year cookie + localStorage)
      setPersistentAgeVerification(formattedBirthDate);
      try {
        localStorage.setItem('mywp_show_nsfw', 'true');
      } catch {}

      // 2. Update React application states
      let updatedUser: UserProfile | null = null;
      if (currentUser) {
        updatedUser = {
          ...currentUser,
          age_verified: true,
          birthdate: formattedBirthDate,
          show_nsfw: true,
        };
        setCurrentUser(updatedUser);
        setUsers((prev) => prev.map((u) => (u.id === currentUser.id ? updatedUser! : u)));
      }
      setShowNsfwState(true);
      setIsAgeModalOpen(false);

      // 3. Persist permanently to SQLite server database
      if (localStorage.getItem('mywp_token')) {
        fetch('/api/user/verify-age', {
          method: 'POST',
          headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            userId: currentUser?.id,
            birthDate: formattedBirthDate,
          }),
        }).catch((err) => console.warn('[Age Verification] Server sync warning:', err));
      }

      showToast({
        type: 'success',
        title: 'Age Verified (18+)',
        message: 'Permanent 18+ age verification saved. Mature content is unlocked.',
      });
      return true;
    } else {
      showToast({
        type: 'error',
        title: 'Verification Failed',
        message: 'You must be at least 18 years old to enable NSFW content.',
      });
      return false;
    }
  };

  // Viewed Wallpapers Tracking
  const viewedWallpaperIds = useMemo(() => currentUser?.viewed_wallpaper_ids || [], [currentUser]);

  const markWallpaperAsViewed = (id: string) => {
    fetch(`/api/wallpapers/${id}/view`, { method: 'POST' }).catch(() => {});
    if (!currentUser) return;
    if (!currentUser.viewed_wallpaper_ids.includes(id)) {
      const updated = {
        ...currentUser,
        viewed_wallpaper_ids: [...currentUser.viewed_wallpaper_ids, id],
      };
      setCurrentUser(updated);
    }
  };

  // Selected Wallpaper for full view (hydrated synchronously from SSR boot payload on /wallpaper/:id)
  const [selectedWallpaper, setSelectedWallpaper] = useState<Wallpaper | null>(() => {
    try {
      if (typeof window !== 'undefined') {
        const bootWp = (window as any).__MYWP_BOOT__?.selectedWallpaper as Wallpaper | undefined;
        if (bootWp && bootWp.id) {
          return {
            ...bootWp,
            url: resolveWallpaperImageUrl(bootWp.url),
            thumbnail: resolveWallpaperImageUrl(bootWp.thumbnail),
          };
        }
      }
    } catch {}
    return null;
  });

  // Auto-open wallpaper when deep link is visited (/wallpaper/:id or ?wallpaper=wp-xxx)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const urlParams = new URLSearchParams(window.location.search);
      let wpId = urlParams.get('wallpaper');
      const pathname = window.location.pathname.replace(/\/+$/, '');
      const LANDING_SLUGS = new Set(['4k', '8k', '2k', 'qhd', 'fhd', 'hd', 'ultrawide', 'oled', 'mobile', 'dual-monitor']);
      if (!wpId && /^\/wallpapers?\//i.test(pathname)) {
        const rawSegment = pathname.replace(/^\/wallpapers?\//i, '').split('/')[0];
        if (rawSegment && !LANDING_SLUGS.has(rawSegment.toLowerCase())) {
          wpId = decodeURIComponent(rawSegment);
        }
      }
      if (!wpId) return;

      const match = wallpapers.find((w) => w && (w.id === wpId || w.id === `wp-${wpId}`));
      if (match) {
        setSelectedWallpaper(match);
        return;
      }

      // Fallback to direct API lookup if not yet in initial wallpapers slice
      let cancelled = false;
      fetch(`/api/wallpapers/${encodeURIComponent(wpId)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!cancelled && data?.wallpaper) {
            setSelectedWallpaper(data.wallpaper);
          }
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    } catch {}
  }, [wallpapers]);

  // Favorites
  const toggleFavorite = (id: string) => {
    if (!currentUser) {
      setAuthModalTab('signup');
      setIsAuthModalOpen(true);
      showToast({
        type: 'info',
        title: 'Save to Your Personal Vault',
        message: 'Create a free Club account in seconds to bookmark favourites and sync across devices.',
      });
      return;
    }

    const isFav = currentUser.favorites.includes(id);
    const newFavorites = isFav
      ? currentUser.favorites.filter((fId) => fId !== id)
      : [...currentUser.favorites, id];

    setCurrentUser({
      ...currentUser,
      favorites: newFavorites,
    });

    if (localStorage.getItem('mywp_token')) {
      fetch(`/api/admin/users/${currentUser.id}`, {
        method: 'PUT',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ favorites: newFavorites }),
      }).catch(() => {});
    }

    setWallpapers((prev) =>
      prev.map((w) => {
        if (w.id === id) {
          return {
            ...w,
            favorites_count: isFav ? Math.max(0, w.favorites_count - 1) : w.favorites_count + 1,
          };
        }
        return w;
      })
    );

    showToast({
      type: isFav ? 'info' : 'success',
      title: isFav ? 'Removed from Favourites' : 'Saved to Favourites',
      message: isFav ? 'Wallpaper removed from your saved list.' : 'Wallpaper added to your club favourites.',
    });
  };

  // Rating
  const rateWallpaper = (id: string, stars: number) => {
    if (!currentUser) {
      setAuthModalTab('login');
      setIsAuthModalOpen(true);
      showToast({
        type: 'info',
        title: 'Log in to rate and save wallpapers',
        message: 'Members can contribute star ratings to submissions.',
      });
      return;
    }

    setWallpapers((prev) =>
      prev.map((w) => {
        if (w.id === id) {
          const newCount = w.rating_count + 1;
          const newAvg = Number(((w.rating_avg * w.rating_count + stars) / newCount).toFixed(2));
          const updatedWp: Wallpaper = {
            ...w,
            rating_count: newCount,
            rating_avg: newAvg,
            user_rating: stars,
          };
          persistWallpaperToServer(updatedWp);
          return updatedWp;
        }
        return w;
      })
    );

    showToast({
      type: 'success',
      title: `Rated ${stars} Stars!`,
      message: 'Thank you for your rating.',
    });
  };

  // Download
  const downloadWallpaper = (wallpaper: Wallpaper) => {
    try {
      const resolved = resolveWallpaperImageUrl(wallpaper.url);
      const link = document.createElement('a');
      link.href = resolved;
      link.download = wallpaper.original_filename || `${wallpaper.title.toLowerCase().replace(/[^a-z0-9]/g, '-')}.jpg`;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {}

    fetch(`/api/wallpapers/${encodeURIComponent(wallpaper.id)}/download`, {
      method: 'POST',
      keepalive: true,
      headers: getAuthHeaders(),
    }).catch(() => {});

    setWallpapers((prev) =>
      prev.map((w) =>
        w.id === wallpaper.id
          ? { ...w, downloads: (Number((w as any).downloads) || 0) + 1 }
          : w
      )
    );

    recordDownloads([
      {
        id: `club-${wallpaper.id}`,
        title: wallpaper.title,
        url: wallpaper.url,
        resolution: `${wallpaper.width}×${wallpaper.height}`,
        source: 'mydesktop.club',
      },
      {
        id: wallpaper.id,
        title: wallpaper.title,
        url: wallpaper.url,
        resolution: `${wallpaper.width}×${wallpaper.height}`,
        source: 'mydesktop.club',
      },
    ], currentUser?.id);

    showToast({
      type: 'success',
      title: 'Downloading Original File',
      message: `${wallpaper.title} (${wallpaper.file_size_formatted} • ${wallpaper.width}×${wallpaper.height})`,
    });
  };

  // Upload Submission
  const submitBatchUpload = (items: Array<{
    title: string;
    description: string;
    url: string;
    original_filename: string;
    width: number;
    height: number;
    file_size: number;
    file_size_formatted: string;
    orientation: Orientation;
    resolution_tier: ResolutionTier;
    category_id: string;
    category_path: string[];
    tags: string[];
    is_nsfw: boolean;
    thumbnail?: string;
    rawFile?: File;
    dominant_colors?: string[];
  }>, closeModal: boolean = true, statusOverride?: 'Approved' | 'Pending') => {
    if (!items || items.length === 0) return;

    const hasBlob = items.some((item) => (item.url || '').startsWith('blob:'));
    if (hasBlob) {
      showToast({
        type: 'error',
        title: 'Upload Incomplete',
        message: 'One or more wallpapers failed to save to server disk (/uploads/). Please re-select the image and try again.',
      });
      return;
    }

    const baseTimestamp = Date.now();
    const isStaffUploader = currentUser?.role === 'admin' || currentUser?.role === 'moderator';
    const finalStatus: 'Approved' | 'Pending' = statusOverride || (isStaffUploader ? 'Approved' : 'Pending');

    const newWallpapers: Wallpaper[] = items.map((data, idx) => {
      const categoryNode = ALL_CATEGORIES_FLAT.find((c) => c.id === data.category_id);
      const safePath = Array.isArray(data.category_path) && data.category_path.length > 0
        ? data.category_path
        : (categoryNode ? categoryNode.path : ['Abstract']);
      const safeTags = Array.isArray(data.tags) && data.tags.length > 0 ? data.tags : ['wallpaper'];
      const wpId = `wp-${baseTimestamp}-${idx}`;

      const wp: Wallpaper = {
        title: data.title,
        description: data.description,
        url: data.url,
        thumbnail: data.thumbnail || data.url,
        original_filename: data.original_filename,
        width: data.width,
        height: data.height,
        file_size: data.file_size,
        file_size_formatted: data.file_size_formatted,
        orientation: data.orientation,
        resolution_tier: data.resolution_tier,
        category_id: data.category_id,
        category_path: safePath,
        tags: safeTags,
        is_nsfw: data.is_nsfw,
        id: wpId,
        uploader_id: currentUser?.id || 'guest',
        uploader_name: 'Bricktop',
        uploader_avatar: currentUser?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
        uploader_role: currentUser?.role || 'member',
        rating_avg: 0,
        rating_count: 0,
        favorites_count: 0,
        views: 0,
        status: finalStatus,
        watermark_check: isStaffUploader ? 'Clean' : 'Unchecked',
        watermark_note: isStaffUploader ? 'Verified by Administrator upload.' : 'Pending automated or moderator inspection.',
        possible_duplicate: false,
        duplicate_of: null,
        random_key: Math.random(),
        created_at: new Date(baseTimestamp + idx * 1000).toISOString(),
        dominant_colors: Array.isArray(data.dominant_colors) && data.dominant_colors.length > 0
          ? data.dominant_colors
          : ['#0A2A5E', '#05070D', '#3B82F6'],
      };
      saveWallpaperToDB(wp);
      persistWallpaperToServer(wp);

      return wp;
    });

    setWallpapers((prev) => [...newWallpapers, ...prev]);
    if (closeModal) {
      setIsUploadModalOpen(false);
      setDroppedFilesToUpload([]);
    }

    if (finalStatus === 'Approved') {
      showToast({
        type: 'success',
        title: newWallpapers.length > 1 ? `${newWallpapers.length} Wallpapers Published Live` : 'Wallpaper Published Live!',
        message: newWallpapers.length > 1
          ? `${newWallpapers.length} wallpapers added to the live gallery and saved in SQLite database.`
          : `"${newWallpapers[0].title}" is live in the gallery and saved to local server storage.`,
      });
    } else {
      showToast({
        type: 'info',
        title: newWallpapers.length > 1 ? `${newWallpapers.length} Wallpapers Submitted` : 'Wallpaper Submitted for Review',
        message: newWallpapers.length > 1
          ? `${newWallpapers.length} wallpapers queued with status Pending in Moderation Queue.`
          : `"${newWallpapers[0].title}" queued with status Pending in Moderation Queue.`,
      });
    }
  };

  const submitUpload = (data: {
    title: string;
    description: string;
    url: string;
    thumbnail?: string;
    rawFile?: File;
    original_filename: string;
    width: number;
    height: number;
    file_size: number;
    file_size_formatted: string;
    orientation: Orientation;
    resolution_tier: ResolutionTier;
    category_id: string;
    category_path: string[];
    tags: string[];
    is_nsfw: boolean;
    dominant_colors?: string[];
  }, closeModal: boolean = true, statusOverride?: 'Approved' | 'Pending') => {
    submitBatchUpload([data], closeModal, statusOverride);
  };

  // Admin Moderation Queue
  const [auditLog, setAuditLog] = useState<ModerationAuditItem[]>(() => {
    const saved = localStorage.getItem('mywp_bubble_audit_v1');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return INITIAL_AUDIT_LOG;
  });

  useEffect(() => {
    localStorage.setItem('mywp_bubble_audit_v1', JSON.stringify(auditLog));
  }, [auditLog]);

  const pendingWallpapers = useMemo(
    () => wallpapers.filter((w) => w.status === 'Pending'),
    [wallpapers]
  );

  const approveWallpaper = (id: string) => {
    if (!isStaff) {
      showToast({
        type: 'error',
        title: 'Permission Denied',
        message: 'Members cannot approve submissions. Staff Administrator authorization required.',
      });
      return;
    }

    const target = wallpapers.find((w) => w.id === id);
    if (!target) return;

    const approvedWp: Wallpaper = { ...target, status: 'Approved' };
    persistWallpaperToServer(approvedWp);

    setWallpapers((prev) =>
      prev.map((w) => (w.id === id ? approvedWp : w))
    );

    const auditEntry: ModerationAuditItem = {
      id: 'audit-' + Date.now(),
      wallpaper_id: target.id,
      wallpaper_title: target.title,
      wallpaper_thumbnail: target.thumbnail,
      action: 'Approved',
      moderator_name: currentUser?.name || 'Staff',
      timestamp: new Date().toISOString(),
      watermark_status: target.watermark_check,
    };
    setAuditLog((prev) => [auditEntry, ...prev]);

    showToast({
      type: 'success',
      title: 'Wallpaper Approved!',
      message: `"${target.title}" is now live in the community gallery.`,
    });
  };

  const rejectWallpaper = (id: string, reason: string) => {
    if (!isStaff) {
      showToast({
        type: 'error',
        title: 'Permission Denied',
        message: 'Members cannot reject submissions. Staff Administrator authorization required.',
      });
      return;
    }

    const target = wallpapers.find((w) => w.id === id);
    if (!target) return;

    const rejectedWp: Wallpaper = { ...target, status: 'Rejected', rejection_reason: reason };
    persistWallpaperToServer(rejectedWp);

    setWallpapers((prev) =>
      prev.map((w) => (w.id === id ? rejectedWp : w))
    );

    const auditEntry: ModerationAuditItem = {
      id: 'audit-' + Date.now(),
      wallpaper_id: target.id,
      wallpaper_title: target.title,
      wallpaper_thumbnail: target.thumbnail,
      action: 'Rejected',
      moderator_name: currentUser?.name || 'Staff',
      timestamp: new Date().toISOString(),
      reason,
      watermark_status: target.watermark_check,
    };
    setAuditLog((prev) => [auditEntry, ...prev]);

    showToast({
      type: 'warning',
      title: 'Submission Rejected',
      message: `"${target.title}" rejected: ${reason}`,
    });
  };

  const batchApproveWallpapers = (ids: string[]) => {
    if (!isStaff) {
      showToast({
        type: 'error',
        title: 'Permission Denied',
        message: 'Members cannot approve submissions. Staff Administrator authorization required.',
      });
      return;
    }
    if (ids.length === 0) return;
    const now = new Date().toISOString();
    const newAudits: ModerationAuditItem[] = [];

    setWallpapers((prev) =>
      prev.map((w) => {
        if (ids.includes(w.id)) {
          const approved: Wallpaper = { ...w, status: 'Approved' };
          persistWallpaperToServer(approved);
          newAudits.push({
            id: 'audit-' + Math.random().toString(36).substring(2, 9),
            wallpaper_id: w.id,
            wallpaper_title: w.title,
            wallpaper_thumbnail: w.thumbnail,
            action: 'Approved',
            moderator_name: currentUser?.name || 'Staff',
            timestamp: now,
            watermark_status: w.watermark_check,
          });
          return approved;
        }
        return w;
      })
    );

    setAuditLog((prev) => [...newAudits, ...prev]);

    showToast({
      type: 'success',
      title: `Batch Approved ${ids.length} Wallpapers`,
      message: 'All selected submissions are now published live.',
    });
  };

  const batchRejectWallpapers = (ids: string[], reason: string) => {
    if (!isStaff) {
      showToast({
        type: 'error',
        title: 'Permission Denied',
        message: 'Members cannot reject submissions.',
      });
      return;
    }
    if (ids.length === 0) return;
    const now = new Date().toISOString();
    const newAudits: ModerationAuditItem[] = [];

    setWallpapers((prev) =>
      prev.map((w) => {
        if (ids.includes(w.id)) {
          const rejected: Wallpaper = { ...w, status: 'Rejected', rejection_reason: reason };
          persistWallpaperToServer(rejected);
          newAudits.push({
            id: 'audit-' + Math.random().toString(36).substring(2, 9),
            wallpaper_id: w.id,
            wallpaper_title: w.title,
            wallpaper_thumbnail: w.thumbnail,
            action: 'Rejected',
            moderator_name: currentUser?.name || 'Staff',
            timestamp: now,
            reason,
            watermark_status: w.watermark_check,
          });
          return rejected;
        }
        return w;
      })
    );

    setAuditLog((prev) => [...newAudits, ...prev]);

    showToast({
      type: 'warning',
      title: `Batch Rejected ${ids.length} Wallpapers`,
      message: `Reason: ${reason}`,
    });
  };

  const updateWatermarkStatus = (id: string, status: WatermarkStatus, note?: string) => {
    if (!isStaff) {
      showToast({
        type: 'error',
        title: 'Permission Denied',
        message: 'Members cannot modify watermark inspection status.',
      });
      return;
    }
    setWallpapers((prev) =>
      prev.map((w) => {
        if (w.id === id) {
          const updated: Wallpaper = {
            ...w,
            watermark_check: status,
            watermark_note: note !== undefined ? note : w.watermark_note,
          };
          persistWallpaperToServer(updated);
          return updated;
        }
        return w;
      })
    );
    showToast({
      type: 'info',
      title: `Watermark Status: ${status}`,
      message: note || `Updated watermark review for wallpaper`,
    });
  };

  const restoreRejectedWallpaper = (auditItem: ModerationAuditItem) => {
    if (!isStaff) {
      showToast({
        type: 'error',
        title: 'Permission Denied',
        message: 'Only staff can restore rejected submissions.',
      });
      return;
    }
    setWallpapers((prev) =>
      prev.map((w) => {
        if (w.id === auditItem.wallpaper_id) {
          const restored: Wallpaper = { ...w, status: 'Pending' };
          persistWallpaperToServer(restored);
          return restored;
        }
        return w;
      })
    );
    showToast({
      type: 'info',
      title: 'Restored to Pending Queue',
      message: `"${auditItem.wallpaper_title}" is back in the queue for re-evaluation.`,
    });
  };

  const removePendingWallpaper = (id: string) => {
    markWallpaperAsDeleted(id);
    deleteWallpaperOnServer(id);
    deleteWallpaperFromDB(id);
    setWallpapers((prev) => prev.filter((w) => w.id !== id));
    showToast({
      type: 'info',
      title: 'Wallpaper Removed',
      message: 'Pending wallpaper was permanently removed from moderation.',
    });
  };

  const clearAllPendingWallpapers = () => {
    setWallpapers((prev) => {
      const pending = prev.filter((w) => w.status === 'Pending');
      pending.forEach((wp) => {
        markWallpaperAsDeleted(wp.id);
        deleteWallpaperOnServer(wp.id);
        deleteWallpaperFromDB(wp.id);
      });
      return prev.filter((w) => w.status !== 'Pending');
    });
    showToast({
      type: 'success',
      title: 'Pending Queue Cleared',
      message: 'All stuck pending wallpapers have been removed.',
    });
  };

  // ========================================================
  // SIDE-BY-SIDE DUAL MODE: AI-ONLY vs CLASSIC MODE (LIVE)
  // ========================================================
  const [isAiOnlyMode, setIsAiOnlyModeState] = useState<boolean>(() => {
    try {
      if (typeof window !== 'undefined') {
        const p = window.location.pathname.toLowerCase().replace(/\/+$/, '');
        if (p === '/ai-studio' || p === '/ai-wallpaper-generator') {
          return true;
        }
        // Direct navigation to WallScan or a Classic category landing URL must stay in Classic mode
        if (p.startsWith('/wallscan')) {
          return false;
        }
        const urlParams = new URLSearchParams(window.location.search);
        const rawCat = (urlParams.get('category') || '').trim().toLowerCase();
        if (rawCat && rawCat !== 'all') {
          const aiIds = new Set(AI_CATEGORIES_TREE.map((c) => c.id.toLowerCase()));
          if (!aiIds.has(rawCat)) {
            return false;
          }
        }
      }
      const saved = localStorage.getItem('mywp_ai_only_mode');
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });

  // 1. AI-Only Categories Tree (6 simple categories by default)
  const [aiCategoriesTree, setAiCategoriesTree] = useState<CategoryItem[]>(() => {
    try {
      const saved =
        localStorage.getItem('mywp_ai_categories_v2') ||
        localStorage.getItem('mywp_test_ai_categories_v2');
      if (saved) {
        const parsed: CategoryItem[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {}
    return AI_CATEGORIES_TREE;
  });

  // 2. Classic Categories Tree (Live multi-tier categories minus A.I. Creations)
  const [classicCategoriesTree, setClassicCategoriesTree] = useState<CategoryItem[]>(() => {
    try {
      const saved =
        localStorage.getItem('mywp_classic_categories_v2') ||
        localStorage.getItem('mywp_test_classic_categories_v2');
      if (saved) {
        const parsed: CategoryItem[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return stripAiFromClassicCategories(parsed);
        }
      }
    } catch {}
    return CLASSIC_CATEGORIES_TREE;
  });

  // Active categoriesTree automatically switches based on AI-Only vs Classic mode
  const categoriesTree = useMemo(
    () => (isAiOnlyMode ? aiCategoriesTree : classicCategoriesTree),
    [isAiOnlyMode, aiCategoriesTree, classicCategoriesTree]
  );

  // Hydrate dual categories from server SQLite database (deferred past LCP)
  useEffect(() => {
    return scheduleIdleBootTask(() => {
      fetch('/api/categories-dual')
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!data) return;
          if (Array.isArray(data.aiCategories) && data.aiCategories.length > 0) {
            setAiCategoriesTree(data.aiCategories);
            try {
              localStorage.setItem('mywp_ai_categories_v2', JSON.stringify(data.aiCategories));
            } catch {}
          }
          if (Array.isArray(data.classicCategories) && data.classicCategories.length > 0) {
            const cleanClassic = stripAiFromClassicCategories(data.classicCategories);
            setClassicCategoriesTree(cleanClassic);
            try {
              localStorage.setItem('mywp_classic_categories_v2', JSON.stringify(cleanClassic));
            } catch {}
          }
        })
        .catch(() => {});
    }, 5100);
  }, []);

  const persistDualTree = useCallback((mode: 'ai' | 'classic', tree: CategoryItem[]) => {
    try {
      const storageKey = mode === 'ai' ? 'mywp_ai_categories_v2' : 'mywp_classic_categories_v2';
      localStorage.setItem(storageKey, JSON.stringify(tree));
      if (localStorage.getItem('mywp_token')) {
        fetch('/api/categories-dual', {
          method: 'PUT',
          headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ mode, tree }),
        }).catch(() => {});
      }
    } catch {}
  }, []);

  const setIsAiOnlyMode = useCallback((nextMode: boolean) => {
    setIsAiOnlyModeState(nextMode);
    try {
      localStorage.setItem('mywp_ai_only_mode', String(nextMode));
    } catch {}
  }, []);

  const toggleAiOnlyMode = useCallback(() => {
    setIsAiOnlyModeState((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('mywp_ai_only_mode', String(next));
      } catch {}
      return next;
    });
  }, []);

  // Enforce strict mode boundaries when switching between AI-Only and Classic:
  // - AI-Only mode has NO access to WallScan
  // - Classic mode has NO access to AI Studio
  // - Reset selectedCategoryId to 'all' if it doesn't exist in the active mode's categories
  useEffect(() => {
    if (isAiOnlyMode && activeTab === 'wallscan') {
      setActiveTab('gallery');
    }
    if (selectedCategoryId !== 'all') {
      const targetTree = isAiOnlyMode ? aiCategoriesTree : classicCategoriesTree;
      const existsInTarget = targetTree.some(
        (p) => p.id === selectedCategoryId || p.children?.some((c) => c.id === selectedCategoryId)
      );
      if (!existsInTarget) {
        setSelectedCategoryId('all');
      }
    }
  }, [isAiOnlyMode, activeTab, selectedCategoryId, aiCategoriesTree, classicCategoriesTree]);

  // Synchronize client-side Canonical URL, OpenGraph URL, Meta Description, and Document Title dynamically
  useEffect(() => {
    if (typeof document === 'undefined') return;
    try {
      let canonicalUrl = 'https://mydesktop.club/';
      let pageTitle = 'mydesktop.club – Free 4K & 8K Community Wallpapers';
      let pageDesc = 'Find your next perspective, shared by club members. Free community wallpapers across all categories, orientations, and resolutions.';
      const cleanPath = window.location.pathname.toLowerCase().replace(/\/+$/, '');
      const urlParams = new URLSearchParams(window.location.search);
      const activeTagParam = urlParams.get('tag') || urlParams.get('tags');

      const landingSlugSet = new Set(['4k', '8k', '2k', 'qhd', 'fhd', 'hd', 'ultrawide', 'oled', 'mobile', 'dual-monitor']);
      const urlWallpaperSegment = /^\/wallpapers?\//i.test(cleanPath)
        ? cleanPath.replace(/^\/wallpapers?\//i, '').split('/')[0]
        : '';
      const isDirectWallpaperRoute =
        Boolean(urlWallpaperSegment) && !landingSlugSet.has(urlWallpaperSegment.toLowerCase());

      if (selectedWallpaper) {
        canonicalUrl = `https://mydesktop.club/wallpaper/${encodeURIComponent(selectedWallpaper.id)}`;
        pageTitle = `${selectedWallpaper.title} (${selectedWallpaper.width}×${selectedWallpaper.height} ${selectedWallpaper.resolution_tier || '4K'}) – Free Wallpaper | mydesktop.club`;
        pageDesc = buildUniqueWallpaperMetaDescription(selectedWallpaper);
      } else if (isDirectWallpaperRoute) {
        // Preserve server-rendered self-canonical URL on /wallpaper/:id while the wallpaper record loads
        const decodedId = decodeURIComponent(urlWallpaperSegment);
        canonicalUrl = `https://mydesktop.club/wallpaper/${encodeURIComponent(decodedId)}`;
        pageTitle = document.title || `Wallpaper ${decodedId} – mydesktop.club`;
        const existingDesc = document.querySelector<HTMLMetaElement>('meta[name="description"]')?.content;
        if (existingDesc) pageDesc = existingDesc;
      } else if (activeHubSlug && HARDWARE_HUB_SEO[activeHubSlug]) {
        const hubMeta = HARDWARE_HUB_SEO[activeHubSlug];
        canonicalUrl = hubMeta.canonical;
        pageTitle = hubMeta.title;
        pageDesc = hubMeta.description;
      } else if (activeAestheticSlug && AESTHETIC_CLUSTER_SEO[activeAestheticSlug]) {
        const clusterMeta = AESTHETIC_CLUSTER_SEO[activeAestheticSlug];
        canonicalUrl = clusterMeta.canonical;
        pageTitle = clusterMeta.title;
        pageDesc = clusterMeta.description;
      } else if (activePackSlug && AESTHETIC_PACK_SEO[activePackSlug]) {
        const packMeta = AESTHETIC_PACK_SEO[activePackSlug];
        canonicalUrl = packMeta.canonical;
        pageTitle = packMeta.title;
        pageDesc = packMeta.description;
      } else if (activeGuideSlug && EDITORIAL_GUIDE_SEO[activeGuideSlug]) {
        const guideMeta = EDITORIAL_GUIDE_SEO[activeGuideSlug];
        canonicalUrl = guideMeta.canonical;
        pageTitle = guideMeta.title;
        pageDesc = guideMeta.description;
      } else if (activeTrendSlug) {
        const trendMeta = formatTrendMonthLabel(activeTrendSlug);
        canonicalUrl = trendMeta.canonical;
        pageTitle = `${trendMeta.heading} | mydesktop.club`;
        pageDesc = `Live ${trendMeta.monthLabel} desktop setup trend radar tracking fast-rising wallpaper aesthetics, OLED color palettes, and 4K/8K community velocity on mydesktop.club.`;
      } else if (activeTab === 'tools' || cleanPath.startsWith('/tools/')) {
        const toolMeta = INTERACTIVE_TOOL_SEO[activeToolSlug] || INTERACTIVE_TOOL_SEO['ai-prompt-wallpaper-converter'];
        canonicalUrl = toolMeta.canonical;
        pageTitle = toolMeta.title;
        pageDesc = toolMeta.description;
      } else if (activeTab === 'profile' || cleanPath.startsWith('/creator/') || cleanPath.startsWith('/creators/')) {
        const matchedProfileUser = viewingProfileUserId
          ? users.find(
              (u) =>
                u.id === viewingProfileUserId ||
                slugifyCreatorName(u.name) === slugifyCreatorName(viewingProfileUserId) ||
                (slugifyCreatorName(viewingProfileUserId) === 'bricktop' && u.role === 'admin')
            )
          : currentUser;
        const creatorWorks = wallpapers.filter((w) => {
          if (!w || w.status !== 'Approved') return false;
          if (matchedProfileUser) {
            return (
              w.uploader_id === matchedProfileUser.id ||
              (w.uploader_name || '').toLowerCase() === matchedProfileUser.name.toLowerCase()
            );
          }
          return viewingProfileUserId
            ? w.uploader_id === viewingProfileUserId ||
                slugifyCreatorName(w.uploader_name) === slugifyCreatorName(viewingProfileUserId)
            : false;
        });
        const niche = resolveCreatorNiche(creatorWorks);
        const displayName =
          matchedProfileUser?.name ||
          (viewingProfileUserId && slugifyCreatorName(viewingProfileUserId) === 'bricktop'
            ? 'Bricktop'
            : viewingProfileUserId || 'Creator');
        const cleanCreatorPath = buildCreatorUrlPath(matchedProfileUser?.name, viewingProfileUserId || 'bricktop');
        canonicalUrl = `https://mydesktop.club${cleanCreatorPath}`;
        pageTitle = `${displayName} – ${niche.label} Creator Portfolio | mydesktop.club`;
        const gearSnippet = matchedProfileUser?.setup_gear ? ` ${matchedProfileUser.setup_gear}.` : '';
        pageDesc = `Explore ${creatorWorks.length || 'curated'} 4K & 8K ${niche.label.toLowerCase()} wallpapers by ${displayName} on mydesktop.club.${gearSnippet}`.slice(0, 160);
      } else if (isAiStudioOpen || cleanPath === '/ai-studio' || cleanPath === '/ai-wallpaper-generator') {
        canonicalUrl = 'https://mydesktop.club/ai-studio';
        pageTitle = 'AI Wallpaper Studio – Text to 4K Wallpaper Generator | mydesktop.club';
        pageDesc = 'Create custom AI-generated desktop and OLED wallpapers from text prompts with upscaling and prompt sharing on mydesktop.club.';
      } else if (cleanPath.startsWith('/tag/') || cleanPath.startsWith('/tags/') || activeTagParam) {
        const rawTag = activeTagParam || decodeURIComponent(cleanPath.replace(/^\/tags?\//, '').split('/')[0]).replace(/-/g, ' ');
        const resolved = resolveCanonicalTagTarget(rawTag);
        canonicalUrl = resolved.canonicalUrl;
        pageTitle = `${resolved.masterCategoryName} Wallpapers – mydesktop.club`;
        pageDesc = `Explore curated ${resolved.masterCategoryName} backgrounds in 4K, 8K, and ultrawide resolutions on mydesktop.club.`;
      } else if (cleanPath === '/wallpapers/4k' || (selectedResolution === '4K' && selectedCategoryId === 'all')) {
        canonicalUrl = 'https://mydesktop.club/wallpapers/4k';
        pageTitle = 'Free 4K Ultra HD Desktop Wallpapers – mydesktop.club';
        pageDesc = 'Download crisp 4K (3840×2160) desktop and minimalist wallpapers with zero compression on mydesktop.club.';
      } else if (cleanPath === '/wallpapers/8k' || (selectedResolution === '8K' && selectedCategoryId === 'all')) {
        canonicalUrl = 'https://mydesktop.club/wallpapers/8k';
        pageTitle = 'Free 8K Dual-Monitor & Ultra HD Wallpapers – mydesktop.club';
        pageDesc = 'Browse ultra-sharp 8K (7680×4320) dual-monitor and multi-display desktop wallpapers on mydesktop.club.';
      } else if (cleanPath === '/wallpapers/qhd' || cleanPath === '/wallpapers/2k' || (selectedResolution === 'QHD' && selectedCategoryId === 'all')) {
        canonicalUrl = 'https://mydesktop.club/wallpapers/qhd';
        pageTitle = 'Free QHD 1440p Desktop & Laptop Wallpapers (2560×1440) – mydesktop.club';
        pageDesc = 'Discover crisp 1440p QHD desktop and laptop wallpapers tailored for gaming monitors and OLED displays on mydesktop.club.';
      } else if (cleanPath === '/wallpapers/ultrawide' || (selectedOrientation === 'Ultrawide' && selectedCategoryId === 'all')) {
        canonicalUrl = 'https://mydesktop.club/wallpapers/ultrawide';
        pageTitle = 'Free 21:9 & 32:9 Ultrawide Wallpapers – mydesktop.club';
        pageDesc = 'True panoramic 3440×1440, 3840×1600, and 5120×1440 ultrawide monitor wallpapers on mydesktop.club.';
      } else if (cleanPath === '/wallpapers/oled' || (oledFilterMode === 'oled_master' && selectedCategoryId === 'all')) {
        canonicalUrl = 'https://mydesktop.club/wallpapers/oled';
        pageTitle = 'Pure Black OLED Desktop & Mobile Wallpapers – mydesktop.club';
        pageDesc = 'True-black OLED wallpapers engineered for infinite contrast and zero backlight bleed on OLED panels.';
      } else if (cleanPath === '/wallpapers/mobile' || (selectedOrientation === 'Portrait' && selectedCategoryId === 'all')) {
        canonicalUrl = 'https://mydesktop.club/wallpapers/mobile';
        pageTitle = 'Free 4K Portrait & Mobile Wallpapers – mydesktop.club';
        pageDesc = 'Vertical 4K phone and tablet lock-screen wallpapers shared by creators and AI artists on mydesktop.club.';
      } else if ((selectedCategoryId && selectedCategoryId !== 'all') || urlParams.get('category')) {
        const resolved = resolveCanonicalTagTarget(selectedCategoryId !== 'all' ? selectedCategoryId : urlParams.get('category'));
        canonicalUrl = resolved.canonicalUrl;
        pageTitle = `${resolved.masterCategoryName} Wallpapers 4K & 8K – mydesktop.club`;
        pageDesc = `Explore curated ${resolved.masterCategoryName} wallpapers in 4K, 8K, and Ultrawide resolutions on mydesktop.club.`;
      } else if (
        window.location.hostname.toLowerCase() === 'goshawk-os.com' ||
        window.location.hostname.toLowerCase() === 'www.goshawk-os.com' ||
        activeTab === 'goshawk' ||
        cleanPath === '/goshawk' ||
        cleanPath.startsWith('/goshawk/') ||
        cleanPath === '/apexos' ||
        cleanPath.startsWith('/apexos/')
      ) {
        const subPath = cleanPath.replace(/^\/(goshawk|apexos)/i, '') || '/';
        canonicalUrl = `https://goshawk-os.com${subPath}`;
        pageTitle = 'Goshawk OS — Precision Desktop Linux for Speed & Clarity';
        pageDesc = 'Official Goshawk OS (goshawk-os.com): fast, zero-terminal Arch & CachyOS Linux desktop with KDE Plasma 6, direct Cloudflare R2 ISO & BitTorrent downloads, complete installation and feature guides, FAQs, and community support forum.';
      } else if (activeTab === 'clubhouse' || cleanPath.startsWith('/clubhouse')) {
        canonicalUrl = 'https://mydesktop.club/clubhouse';
        pageTitle = 'Clubhouse Forum – Community Discussions | mydesktop.club';
      } else if (activeTab === 'wallscan' || cleanPath.startsWith('/wallscan')) {
        canonicalUrl = 'https://mydesktop.club/wallscan';
        pageTitle = 'WallScan – Visual Discovery & Wallpaper Search | mydesktop.club';
      } else if (activeTab === 'features' || cleanPath.startsWith('/features')) {
        canonicalUrl = 'https://mydesktop.club/features';
        pageTitle = 'Features & Architecture | mydesktop.club';
      } else if (activeTab === 'rules' || cleanPath.startsWith('/rules') || cleanPath.startsWith('/guidelines')) {
        canonicalUrl = 'https://mydesktop.club/rules';
        pageTitle = 'Community Guidelines & Rules | mydesktop.club';
      } else if (cleanPath === '/gallery' || cleanPath.startsWith('/gallery/')) {
        canonicalUrl = 'https://mydesktop.club/gallery';
        pageTitle = 'Wallpaper Gallery – Free 4K & 8K Wallpapers | mydesktop.club';
      } else {
        canonicalUrl = 'https://mydesktop.club/';
        pageTitle = 'mydesktop.club – Free 4K & 8K Community Wallpapers';
      }

      let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'canonical';
        document.head.appendChild(link);
      }
      link.href = canonicalUrl;

      let metaDesc = document.querySelector<HTMLMetaElement>('meta[name="description"]');
      if (metaDesc) {
        metaDesc.content = pageDesc;
      }

      let ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
      if (ogUrl) {
        ogUrl.content = canonicalUrl;
      }

      document.title = pageTitle;
    } catch {}
  }, [selectedWallpaper, selectedCategoryId, categoriesTree, activeTab, activeToolSlug, activeHubSlug, activeAestheticSlug, activePackSlug, activeGuideSlug, activeTrendSlug, viewingProfileUserId, users, currentUser, isAiStudioOpen, selectedResolution, selectedOrientation, oledFilterMode]);

  const addCategory = (
    name: string,
    parentId?: string | null,
    description?: string,
    slug?: string,
    mode?: 'ai' | 'classic'
  ) => {
    const targetMode: 'ai' | 'classic' = mode || (isAiOnlyMode ? 'ai' : 'classic');
    const generatedSlug = slug?.trim() || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const newCategory: CategoryItem = {
      id: generatedSlug || 'cat-' + Date.now(),
      name: name.trim(),
      slug: generatedSlug,
      parentId: parentId || null,
      description: description?.trim() || '',
      children: [],
    };

    const setter = targetMode === 'ai' ? setAiCategoriesTree : setClassicCategoriesTree;
    setter((prev) => {
      let nextTree: CategoryItem[];
      if (!parentId || parentId === 'root' || parentId === 'none') {
        nextTree = [...prev, newCategory];
      } else {
        nextTree = prev.map((parent) => {
          if (parent.id === parentId) {
            return {
              ...parent,
              children: [...(parent.children || []), { ...newCategory, parentId: parent.id }],
            };
          }
          return parent;
        });
      }
      persistDualTree(targetMode, nextTree);
      return nextTree;
    });

    showToast({
      type: 'success',
      title: `${targetMode === 'ai' ? 'AI' : 'Classic'} Category Created`,
      message: `"${name}" was added to ${targetMode === 'ai' ? 'AI-Only' : 'Classic'} categories.`,
    });
  };

  const updateCategory = (
    id: string,
    updates: Partial<CategoryItem>,
    mode?: 'ai' | 'classic'
  ) => {
    const targetMode: 'ai' | 'classic' = mode || (isAiOnlyMode ? 'ai' : 'classic');
    const setter = targetMode === 'ai' ? setAiCategoriesTree : setClassicCategoriesTree;
    const referenceTree = targetMode === 'ai' ? aiCategoriesTree : classicCategoriesTree;

    setter((prev) => {
      let foundItem: CategoryItem | null = null;
      let currentParentId: string | null = null;

      const topIndex = prev.findIndex((p) => p.id === id);
      if (topIndex !== -1) {
        foundItem = { ...prev[topIndex] };
        currentParentId = null;
      } else {
        for (const parent of prev) {
          const childIndex = parent.children?.findIndex((c) => c.id === id) ?? -1;
          if (childIndex !== -1 && parent.children) {
            foundItem = { ...parent.children[childIndex] };
            currentParentId = parent.id;
            break;
          }
        }
      }

      if (!foundItem) return prev;

      const targetParentId =
        updates.parentId !== undefined
          ? updates.parentId === 'root' || updates.parentId === 'none' || !updates.parentId
            ? null
            : updates.parentId
          : currentParentId;

      const updatedItem: CategoryItem = {
        ...foundItem,
        ...updates,
        parentId: targetParentId,
      };

      let nextTree: CategoryItem[];

      if (targetParentId === currentParentId) {
        nextTree = prev.map((parent) => {
          if (parent.id === id) {
            return { ...parent, ...updates, parentId: null };
          }
          if (parent.children) {
            return {
              ...parent,
              children: parent.children.map((child) =>
                child.id === id ? { ...child, ...updates, parentId: parent.id } : child
              ),
            };
          }
          return parent;
        });
      } else {
        const treeWithoutItem = prev
          .filter((p) => p.id !== id)
          .map((parent) => ({
            ...parent,
            children: parent.children ? parent.children.filter((c) => c.id !== id) : [],
          }));

        if (!targetParentId) {
          updatedItem.parentId = null;
          if (!updatedItem.children) {
            updatedItem.children = foundItem.children || [];
          }
          nextTree = [...treeWithoutItem, updatedItem];
        } else {
          updatedItem.parentId = targetParentId;
          nextTree = treeWithoutItem.map((parent) => {
            if (parent.id === targetParentId) {
              const existingChildren = parent.children || [];
              return {
                ...parent,
                children: [...existingChildren.filter((c) => c.id !== id), updatedItem],
              };
            }
            return parent;
          });
        }
      }

      persistDualTree(targetMode, nextTree);
      return nextTree;
    });

    setWallpapers((prev) => {
      const targetParent = referenceTree.find((p) => p.id === updates.parentId);
      const newParentName = targetParent ? targetParent.name : null;

      return prev.map((wp) => {
        if (wp.category_id === id) {
          const finalName = updates.name || (Array.isArray(wp.category_path) && wp.category_path.length > 1 ? wp.category_path[1] : wp.title);
          const newPath = newParentName ? [newParentName, finalName] : [finalName];
          return {
            ...wp,
            category_path: newPath,
          };
        }
        return wp;
      });
    });

    showToast({
      type: 'success',
      title: `${targetMode === 'ai' ? 'AI' : 'Classic'} Category Updated`,
      message: 'Category settings saved and synced live.',
    });
  };

  const deleteCategory = (id: string, mode?: 'ai' | 'classic') => {
    const targetMode: 'ai' | 'classic' = mode || (isAiOnlyMode ? 'ai' : 'classic');
    const setter = targetMode === 'ai' ? setAiCategoriesTree : setClassicCategoriesTree;

    setter((prev) => {
      const filtered = prev.filter((cat) => cat.id !== id);
      const nextTree = filtered.map((parent) => ({
        ...parent,
        children: parent.children?.filter((child) => child.id !== id),
      }));
      persistDualTree(targetMode, nextTree);
      return nextTree;
    });

    showToast({
      type: 'info',
      title: `${targetMode === 'ai' ? 'AI' : 'Classic'} Category Deleted`,
      message: 'The category was removed from this mode.',
    });
  };

  const resetCategoriesToDefault = (mode?: 'ai' | 'classic') => {
    const targetMode: 'ai' | 'classic' = mode || (isAiOnlyMode ? 'ai' : 'classic');
    if (targetMode === 'ai') {
      setAiCategoriesTree(AI_CATEGORIES_TREE);
      persistDualTree('ai', AI_CATEGORIES_TREE);
    } else {
      setClassicCategoriesTree(CLASSIC_CATEGORIES_TREE);
      persistDualTree('classic', CLASSIC_CATEGORIES_TREE);
    }
    showToast({
      type: 'info',
      title: 'Categories Reset',
      message: `${targetMode === 'ai' ? 'AI-Only' : 'Classic'} categories restored to defaults.`,
    });
  };

  // Gallery Wallpapers Administration (Live gallery items + Published AI Studio creations)
  const updateWallpaper = (id: string, updates: Partial<Wallpaper>, fullWallpaperFallback?: Wallpaper) => {
    const target = wallpapers.find((w) => w.id === id) || fullWallpaperFallback;
    if (target) {
      const updatedWp: Wallpaper = {
        ...target,
        ...updates,
        url: resolveWallpaperImageUrl((updates.url || target.url) as string),
        thumbnail: resolveWallpaperImageUrl((updates.thumbnail || target.thumbnail || target.url) as string),
      };
      // Persist to live SQLite server (/api/wallpapers) and IndexedDB
      persistWallpaperToServer(updatedWp);
      saveWallpaperToDB(updatedWp);
    }

    setWallpapers((prev) => {
      const exists = prev.some((w) => w.id === id);
      let updated: Wallpaper[];
      if (exists) {
        updated = prev.map((w) => (w.id === id ? { ...w, ...updates } : w));
      } else if (fullWallpaperFallback) {
        const inserted: Wallpaper = {
          ...fullWallpaperFallback,
          ...updates,
          url: resolveWallpaperImageUrl((updates.url || fullWallpaperFallback.url) as string),
          thumbnail: resolveWallpaperImageUrl((updates.thumbnail || fullWallpaperFallback.thumbnail || fullWallpaperFallback.url) as string),
        };
        updated = [inserted, ...prev];
      } else {
        updated = prev;
      }
      try {
        localStorage.setItem('mywp_bubble_wallpapers_v4', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
    showToast({
      type: 'success',
      title: 'Wallpaper Updated',
      message: 'Changes saved to gallery.',
    });
  };

  const deleteWallpaper = (id: string) => {
    markWallpaperAsDeleted(id);
    deleteWallpaperOnServer(id);
    deleteWallpaperFromDB(id);
    setWallpapers((prev) => prev.filter((w) => w.id !== id));
    showToast({
      type: 'warning',
      title: 'Wallpaper Deleted',
      message: 'Wallpaper was permanently removed from the club gallery.',
    });
  };

  const unpublishWallpaper = (id: string) => {
    const target = wallpapers.find((w) => w.id === id);
    const isStudioItem =
      id.startsWith('wp-ai-') ||
      Boolean(target?.description?.includes('Created in AI Wallpaper Studio')) ||
      target?.watermark_note === 'AI Generated Original';

    if (isStudioItem) {
      fetch(`/api/ai/my-wallpapers/${id}/publish`, {
        method: 'PUT',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ published: false }),
      }).catch(() => {});

      setWallpapers((prev) =>
        prev.map((w) => (w.id === id ? { ...w, status: 'Draft' as any } : w))
      );
      showToast({
        type: 'info',
        title: 'Unpublished from AI Gallery',
        message: 'AI Studio creation was made private and returned to AI Studio drafts.',
      });
      return;
    }

    if (target) {
      persistWallpaperToServer({ ...target, status: 'Pending' });
    }
    setWallpapers((prev) =>
      prev.map((w) => (w.id === id ? { ...w, status: 'Pending' } : w))
    );
    showToast({
      type: 'info',
      title: 'Sent Back to Moderation',
      message: 'Wallpaper was unpublished and moved to pending queue.',
    });
  };

  // Upload Form & Club Settings ("the form etc.")
  const [formSettings, setFormSettings] = useState<FormSettings>(() => {
    const bootForm = getBootPayload()?.siteConfig?.form_settings;
    if (bootForm) {
      return { ...DEFAULT_FORM_SETTINGS, ...bootForm };
    }
    const saved = localStorage.getItem('mywp_bubble_form_settings_v1');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return DEFAULT_FORM_SETTINGS;
  });

  useEffect(() => {
    localStorage.setItem('mywp_bubble_form_settings_v1', JSON.stringify(formSettings));
  }, [formSettings]);

  const [siteVersion, setSiteVersion] = useState<string>(() => {
    const bootVer = getBootPayload()?.siteConfig?.siteVersion;
    if (bootVer && !bootVer.startsWith('v2.5.') && bootVer >= CURRENT_APP_VERSION) {
      return bootVer;
    }
    return CURRENT_APP_VERSION;
  });

  const persistSiteConfigToServer = (
    ver: string,
    form: FormSettings,
    maint: MaintenanceSettings
  ) => {
    if (!localStorage.getItem('mywp_token')) return;
    fetch('/api/site-config', {
      method: 'PUT',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        siteTitle: 'mydesktop.club',
        siteVersion: ver,
        form_settings: form,
        maintenance_settings: maint,
      }),
    }).catch(() => {});
  };

  const updateSiteVersion = (ver: string) => {
    setSiteVersion(ver);
    persistSiteConfigToServer(ver, formSettings, maintenanceSettings);
    showToast({
      type: 'success',
      title: 'Site Version Updated',
      message: `Version updated to ${ver}.`,
    });
  };

  const updateFormSettings = (updates: Partial<FormSettings>) => {
    const updated = { ...formSettings, ...updates };
    setFormSettings(updated);
    persistSiteConfigToServer(siteVersion, updated, maintenanceSettings);
    showToast({
      type: 'success',
      title: 'Form Settings Saved',
      message: 'Upload form and submission rules updated.',
    });
  };

  const updateMaintenanceSettings = (updates: Partial<MaintenanceSettings>) => {
    const updated: MaintenanceSettings = {
      ...maintenanceSettings,
      ...updates,
    };
    setMaintenanceSettings(updated);
    persistSiteConfigToServer(siteVersion, formSettings, updated);
    showToast({
      type: 'success',
      title: 'Maintenance Settings Saved',
      message: 'Maintenance rules updated and synced live.',
    });
  };

  const toggleSectionMaintenance = (section: MaintenanceSection, enabled?: boolean) => {
    const current = maintenanceSettings[section] || DEFAULT_MAINTENANCE_SETTINGS[section] || {
      enabled: false,
      title: 'Under Maintenance',
      message: 'This section is currently undergoing maintenance.',
      estimatedReturn: 'Back soon',
    };
    const newEnabled = enabled !== undefined ? enabled : !current.enabled;
    const updated: MaintenanceSettings = {
      ...maintenanceSettings,
      [section]: {
        ...current,
        enabled: newEnabled,
      },
    };
    setMaintenanceSettings(updated);
    persistSiteConfigToServer(siteVersion, formSettings, updated);
    const label = section === 'apexosDownloads' ? 'Goshawk OS Downloads' : section.toUpperCase();
    showToast({
      type: newEnabled ? 'warning' : 'success',
      title: section === 'apexosDownloads'
        ? (newEnabled ? 'Goshawk OS Downloads Paused (Upload Mode)' : 'Goshawk OS Downloads Live')
        : `${label} ${newEnabled ? 'Turned Off (Under Maintenance)' : 'Brought Online'}`,
      message: section === 'apexosDownloads'
        ? (newEnabled
          ? 'ISO downloads, SHA-256/Torrent redirects, and Web USB Creators are paused while you upload the new build.'
          : 'Goshawk OS ISO downloads and Web USB Creators are now live for everyone.')
        : (newEnabled
          ? `${section} is now offline for members and showing the Under Maintenance page.`
          : `${section} is now active and accessible to all members.`),
    });
  };

  const toggleLightModeDisabled = (disabled?: boolean) => {
    const newDisabled = disabled !== undefined ? disabled : !maintenanceSettings.disableLightMode;
    const updated: MaintenanceSettings = {
      ...maintenanceSettings,
      disableLightMode: newDisabled,
    };
    setMaintenanceSettings(updated);
    persistSiteConfigToServer(siteVersion, formSettings, updated);
    showToast({
      type: newDisabled ? 'warning' : 'success',
      title: newDisabled ? 'Light Mode Disabled' : 'Light Mode Restored',
      message: newDisabled
        ? 'Light mode has been disabled across the site. All users set to dark mode.'
        : 'Light mode has been re-enabled for members.',
    });
  };

  // Admin Active Tab
  const [adminActiveTab, setAdminActiveTab] = useState<'analytics' | 'moderation' | 'categories' | 'categories_ai' | 'categories_classic' | 'wallpapers' | 'wallpapers_ai' | 'wallpapers_classic' | 'form_settings' | 'audit' | 'users' | 'forum' | 'maintenance' | 'updates'>('moderation');

  // Non-blocking search analytics tracking (debounced 1200ms)
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) return;
    const timer = window.setTimeout(() => {
      trackAnalyticsEvent({
        eventType: 'search',
        targetLabel: q.slice(0, 120),
      });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // Non-blocking interactive tool open telemetry
  useEffect(() => {
    if (mockupWallpaper) {
      trackAnalyticsEvent({ eventType: 'tool_open', targetId: mockupWallpaper.id, targetLabel: 'OS Setup Simulator' });
    }
  }, [mockupWallpaper]);
  useEffect(() => {
    if (cropperWallpaper) {
      trackAnalyticsEvent({ eventType: 'tool_open', targetId: cropperWallpaper.id, targetLabel: 'Resolution Cropper' });
    }
  }, [cropperWallpaper]);
  useEffect(() => {
    if (multiDisplayWallpaper) {
      trackAnalyticsEvent({ eventType: 'tool_open', targetId: multiDisplayWallpaper.id, targetLabel: 'Multi-Display Simulator' });
    }
  }, [multiDisplayWallpaper]);
  useEffect(() => {
    if (isAiStudioOpen) {
      trackAnalyticsEvent({ eventType: 'tool_open', targetLabel: 'AI Wallpaper Studio' });
    }
  }, [isAiStudioOpen]);
  useEffect(() => {
    if (isPhotopeaOpen) {
      trackAnalyticsEvent({ eventType: 'tool_open', targetLabel: 'MyDesktop Studio' });
    }
  }, [isPhotopeaOpen]);
  useEffect(() => {
    if (isUpscalerOpen) {
      trackAnalyticsEvent({ eventType: 'tool_open', targetLabel: '4K & 8K Wallpaper Upscaler' });
    }
  }, [isUpscalerOpen]);

  // Clubhouse Forum State (Persisted Topics & Threads synced with Firestore)
  const [forumTopics, setForumTopics] = useState<ForumTopic[]>(() => {
    try {
      const saved = localStorage.getItem('mywp_bubble_forum_topics_v3');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return INITIAL_FORUM_TOPICS;
  });

  // Hydrate clubhouse forum topics from SQLite REST API (on Clubhouse entry or well after Speed Index window)
  useEffect(() => {
    const run = () => {
      fetch('/api/forum/topics')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && Array.isArray(data.topics) && data.topics.length > 0) {
            setForumTopics(data.topics);
          }
        })
        .catch(() => {});
    };
    if (activeTab === 'clubhouse') {
      run();
      return;
    }
    const timer = window.setTimeout(run, 7500);
    return () => window.clearTimeout(timer);
  }, [activeTab === 'clubhouse']);

  useEffect(() => {
    try {
      localStorage.setItem('mywp_bubble_forum_topics_v3', JSON.stringify(forumTopics));
    } catch (e) {}
  }, [forumTopics]);

  const normalizeClubhouseName = (raw?: string | null): string => {
    const trimmed = String(raw || '').trim();
    if (['rob', '@rob', 'rtuckwell'].includes(trimmed.toLowerCase())) {
      return 'Bricktop';
    }
    return trimmed;
  };

  const sanitizeClubhouseSubject = (s: ForumSubject): ForumSubject => ({
    ...s,
    author_name: normalizeClubhouseName(s.author_name) || s.author_name,
  });

  const sanitizeClubhouseThread = (t: ForumThread): ForumThread => {
    const rawThread = t as ForumThread & { author?: { id?: string; name?: string; avatar?: string } };
    const cleanThreadAuthor = normalizeClubhouseName(t.author_name) || t.author_name;
    const sanitized: ForumThread & { author?: { id?: string; name?: string; avatar?: string } } = {
      ...rawThread,
      author_name: cleanThreadAuthor,
      ...(rawThread.author
        ? {
            author: {
              ...rawThread.author,
              name: normalizeClubhouseName(rawThread.author.name) || cleanThreadAuthor,
            },
          }
        : {}),
      posts: Array.isArray(t.posts)
        ? t.posts.map((p) => {
            const rawPost = p as typeof p & { author?: { id?: string; name?: string; avatar?: string } };
            const cleanPostAuthor = normalizeClubhouseName(p.author_name) || p.author_name;
            return {
              ...rawPost,
              author_name: cleanPostAuthor,
              ...(rawPost.author
                ? {
                    author: {
                      ...rawPost.author,
                      name: normalizeClubhouseName(rawPost.author.name) || cleanPostAuthor,
                    },
                  }
                : {}),
            };
          })
        : [],
    };
    return sanitized;
  };

  // Clubhouse Forum Subjects State (In each room, Admin can start a Subject with toggleable replies)
  const [forumSubjects, setForumSubjects] = useState<ForumSubject[]>(() => {
    try {
      localStorage.removeItem('mywp_bubble_forum_subjects_v1');
      const saved = localStorage.getItem('mywp_bubble_forum_subjects_v2');
      if (saved) {
        const parsed: ForumSubject[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed
            .filter((s) => s && s.id && !PREPOPULATED_SUBJECT_IDS.includes(s.id))
            .map(sanitizeClubhouseSubject);
        }
      }
    } catch (e) {}
    return [];
  });

  // Hydrate clubhouse forum subjects from SQLite REST API (on Clubhouse entry or well after Speed Index window)
  useEffect(() => {
    const run = () => {
      fetch('/api/forum/subjects')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && Array.isArray(data.subjects)) {
            const clean = data.subjects
              .filter((s: any) => s && s.id && !PREPOPULATED_SUBJECT_IDS.includes(s.id))
              .map(sanitizeClubhouseSubject);
            setForumSubjects(clean);
          }
        })
        .catch(() => {});
    };
    if (activeTab === 'clubhouse') {
      run();
      return;
    }
    const timer = window.setTimeout(run, 7600);
    return () => window.clearTimeout(timer);
  }, [activeTab === 'clubhouse']);

  useEffect(() => {
    try {
      const clean = forumSubjects.filter((s) => !PREPOPULATED_SUBJECT_IDS.includes(s.id));
      localStorage.setItem('mywp_bubble_forum_subjects_v2', JSON.stringify(clean));
    } catch (e) {}
  }, [forumSubjects]);

  const [forumThreads, setForumThreads] = useState<ForumThread[]>(() => {
    try {
      localStorage.removeItem('mywp_bubble_threads_v1');
      localStorage.removeItem('mywp_bubble_threads_v3');
      const saved = localStorage.getItem('mywp_bubble_threads_v4');
      if (saved) {
        const parsed: ForumThread[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed
            .filter((t) => t && !PREPOPULATED_THREAD_IDS.includes(t.id))
            .map(sanitizeClubhouseThread);
        }
      }
    } catch (e) {}
    return [];
  });

  // Hydrate clubhouse forum discussions from SQLite REST API (on Clubhouse entry or well after Speed Index window)
  useEffect(() => {
    const run = () => {
      fetch('/api/forum/threads')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && Array.isArray(data.threads)) {
            const clean = data.threads
              .filter((t: any) => t && t.id && !PREPOPULATED_THREAD_IDS.includes(t.id))
              .map(sanitizeClubhouseThread);
            setForumThreads(clean);
          }
        })
        .catch(() => {});
    };
    if (activeTab === 'clubhouse') {
      run();
      return;
    }
    const timer = window.setTimeout(run, 7700);
    return () => window.clearTimeout(timer);
  }, [activeTab === 'clubhouse']);

  const persistForumTopicsToServer = (topics: ForumTopic[]) => {
    if (!localStorage.getItem('mywp_token')) return;
    fetch('/api/forum/topics', {
      method: 'PUT',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ topics }),
    }).catch(() => {});
  };

  const persistForumSubjectToServer = (subject: ForumSubject) => {
    if (!localStorage.getItem('mywp_token')) return;
    fetch('/api/forum/subjects', {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(subject),
    }).catch(() => {});
  };

  const deleteForumSubjectOnServer = (id: string) => {
    if (!localStorage.getItem('mywp_token')) return;
    fetch(`/api/forum/subjects/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    }).catch(() => {});
  };

  const persistForumThreadToServer = (thread: ForumThread) => {
    if (!localStorage.getItem('mywp_token')) return;
    fetch('/api/forum/threads', {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(thread),
    }).catch(() => {});
  };

  const deleteForumThreadOnServer = (id: string) => {
    if (!localStorage.getItem('mywp_token')) return;
    fetch(`/api/forum/threads/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    }).catch(() => {});
  };

  useEffect(() => {
    try {
      const clean = forumThreads.filter((t) => !PREPOPULATED_THREAD_IDS.includes(t.id));
      localStorage.setItem('mywp_bubble_threads_v4', JSON.stringify(clean));
    } catch (e) {}
  }, [forumThreads]);

  // Forum Admin & Moderation Methods
  const addForumTopic = (name: string, description: string, icon?: string) => {
    const newTopic: ForumTopic = {
      id: 'topic-' + Date.now(),
      name: name.trim(),
      description: description.trim(),
      icon: icon || 'MessagesSquare',
      subtopics: [],
    };
    setForumTopics((prev) => {
      const next = [...prev, newTopic];
      persistForumTopicsToServer(next);
      return next;
    });
    showToast({
      type: 'success',
      title: 'Forum Topic Created',
      message: `Topic "${name}" was created and saved to live database.`,
    });
  };

  const updateForumTopic = (id: string, updates: Partial<ForumTopic>) => {
    setForumTopics((prev) => {
      const next = prev.map((t) => (t.id === id ? { ...t, ...updates } : t));
      persistForumTopicsToServer(next);
      return next;
    });
    showToast({
      type: 'success',
      title: 'Topic Updated',
      message: 'Forum topic settings saved to live database.',
    });
  };

  const deleteForumTopic = (id: string) => {
    setForumTopics((prev) => {
      const target = prev.find((t) => t.id === id);
      const subtopicIds = target?.subtopics.map((s) => s.id) || [];
      const next = prev.filter((t) => t.id !== id);
      persistForumTopicsToServer(next);
      // Clean up orphaned threads in this topic's subtopics
      setForumThreads((tPrev) => {
        const remaining = tPrev.filter((th) => !subtopicIds.includes(th.subtopic_id || ''));
        tPrev.forEach((th) => {
          if (th.subtopic_id && subtopicIds.includes(th.subtopic_id)) {
            deleteForumThreadOnServer(th.id);
          }
        });
        return remaining;
      });
      return next;
    });
    showToast({
      type: 'info',
      title: 'Topic Deleted',
      message: 'Forum topic and its categories were removed.',
    });
  };

  const addForumSubtopic = (topicId: string, name: string, description: string, icon?: string) => {
    const newSubtopic: ForumSubtopic = {
      id: 'sub-' + Date.now(),
      topic_id: topicId,
      name: name.trim(),
      description: description.trim(),
      icon: icon || 'MessagesSquare',
      thread_count: 0,
      post_count: 0,
      is_unread: false,
    };
    setForumTopics((prev) => {
      const next = prev.map((t) =>
        t.id === topicId ? { ...t, subtopics: [...t.subtopics, newSubtopic] } : t
      );
      persistForumTopicsToServer(next);
      return next;
    });
    showToast({
      type: 'success',
      title: 'Category Created',
      message: `"${name}" added and saved to database.`,
    });
  };

  const updateForumSubtopic = (topicId: string, subtopicId: string, updates: Partial<ForumSubtopic>) => {
    setForumTopics((prev) => {
      const next = prev.map((t) =>
        t.id === topicId
          ? {
              ...t,
              subtopics: t.subtopics.map((s) => (s.id === subtopicId ? { ...s, ...updates } : s)),
            }
          : t
      );
      persistForumTopicsToServer(next);
      return next;
    });
    showToast({
      type: 'success',
      title: 'Category Updated',
      message: 'Category settings saved to live database.',
    });
  };

  const moveForumSubtopic = (subtopicId: string, targetTopicId: string) => {
    setForumTopics((prev) => {
      let subtopicToMove: ForumSubtopic | null = null;
      // 1. Locate and remove from current topic
      const withoutSubtopic = prev.map((t) => {
        const found = t.subtopics.find((s) => s.id === subtopicId);
        if (found) {
          subtopicToMove = { ...found, topic_id: targetTopicId };
          return {
            ...t,
            subtopics: t.subtopics.filter((s) => s.id !== subtopicId),
          };
        }
        return t;
      });

      if (!subtopicToMove) return prev;

      // 2. Attach to target topic
      const next = withoutSubtopic.map((t) => {
        if (t.id === targetTopicId && subtopicToMove) {
          return {
            ...t,
            subtopics: [...t.subtopics, subtopicToMove],
          };
        }
        return t;
      });

      persistForumTopicsToServer(next);
      return next;
    });

    showToast({
      type: 'success',
      title: 'Category Moved',
      message: 'Category successfully relocated to new topic/room.',
    });
  };

  const deleteForumSubtopic = (subtopicId: string) => {
    setForumTopics((prev) => {
      const next = prev.map((t) => ({
        ...t,
        subtopics: t.subtopics.filter((s) => s.id !== subtopicId),
      }));
      persistForumTopicsToServer(next);
      return next;
    });
    setForumThreads((prev) => {
      const orphaned = prev.filter((th) => th.subtopic_id === subtopicId);
      orphaned.forEach((th) => deleteForumThreadOnServer(th.id));
      return prev.filter((th) => th.subtopic_id !== subtopicId);
    });
    showToast({
      type: 'info',
      title: 'Category Deleted',
      message: 'Category and its discussions were permanently removed.',
    });
  };

  const togglePinThread = (threadId: string) => {
    setForumThreads((prev) =>
      prev.map((t) => {
        if (t.id === threadId) {
          const pinned = !t.is_pinned;
          const updatedThread = { ...t, is_pinned: pinned };
          persistForumThreadToServer(updatedThread);
          showToast({
            type: 'info',
            title: pinned ? 'Thread Pinned' : 'Thread Unpinned',
            message: `"${t.title}" is ${pinned ? 'now pinned to top' : 'unpinned'}.`,
          });
          return updatedThread;
        }
        return t;
      })
    );
  };

  const toggleLockThread = (threadId: string) => {
    setForumThreads((prev) =>
      prev.map((t) => {
        if (t.id === threadId) {
          const locked = !t.is_locked;
          const updatedThread = { ...t, is_locked: locked };
          persistForumThreadToServer(updatedThread);
          showToast({
            type: 'warning',
            title: locked ? 'Thread Locked' : 'Thread Unlocked',
            message: `Replies are ${locked ? 'now closed' : 'now allowed'}.`,
          });
          return updatedThread;
        }
        return t;
      })
    );
  };

  const deleteThread = (threadId: string) => {
    const thread = forumThreads.find((t) => t.id === threadId);
    deleteForumThreadOnServer(threadId);
    setForumThreads((prev) => prev.filter((t) => t.id !== threadId));
    if (activeThreadId === threadId) {
      setActiveThreadId(null);
    }
    showToast({
      type: 'warning',
      title: 'Thread Deleted',
      message: `"${thread?.title || 'Thread'}" was permanently deleted from database.`,
    });
  };

  const deletePost = (threadId: string, postId: string) => {
    setForumThreads((prev) =>
      prev.map((t) => {
        if (t.id === threadId) {
          const updatedThread = {
            ...t,
            posts: t.posts.filter((p) => p.id !== postId),
            replies_count: Math.max(0, (t.replies_count ?? t.posts.length) - 1),
            updated_at: new Date().toISOString(),
          };
          persistForumThreadToServer(updatedThread);
          return updatedThread;
        }
        return t;
      })
    );
    showToast({
      type: 'info',
      title: 'Reply Removed',
      message: 'The post was deleted and removed from database.',
    });
  };

  const updateThread = (threadId: string, updates: Partial<ForumThread>) => {
    setForumThreads((prev) =>
      prev.map((t) => {
        if (t.id === threadId) {
          const updated = { ...t, ...updates, updated_at: new Date().toISOString() };
          persistForumThreadToServer(updated);
          return updated;
        }
        return t;
      })
    );
    showToast({
      type: 'success',
      title: 'Thread Updated',
      message: 'Thread changes saved permanently.',
    });
  };

  const moveThread = (threadId: string, targetSubtopicId: string) => {
    setForumThreads((prev) =>
      prev.map((t) => {
        if (t.id === threadId) {
          const updated: ForumThread = {
            ...t,
            subtopic_id: targetSubtopicId,
            updated_at: new Date().toISOString(),
          };
          persistForumThreadToServer(updated);
          return updated;
        }
        return t;
      })
    );
    showToast({
      type: 'success',
      title: 'Thread Relocated',
      message: 'Discussion moved to target category/room.',
    });
  };

  const updatePost = (threadId: string, postId: string, updates: Partial<ForumPost>) => {
    setForumThreads((prev) =>
      prev.map((t) => {
        if (t.id === threadId) {
          const updatedPosts = t.posts.map((p) => (p.id === postId ? { ...p, ...updates } : p));
          const updatedThread: ForumThread = {
            ...t,
            posts: updatedPosts,
            updated_at: new Date().toISOString(),
          };
          persistForumThreadToServer(updatedThread);
          return updatedThread;
        }
        return t;
      })
    );
    showToast({
      type: 'success',
      title: 'Reply Updated',
      message: 'Post edits saved permanently to live database.',
    });
  };

  const movePostToThread = (sourceThreadId: string, postId: string, targetThreadId: string) => {
    if (sourceThreadId === targetThreadId) return;

    setForumThreads((prev) => {
      const sourceThread = prev.find((t) => t.id === sourceThreadId);
      const targetThread = prev.find((t) => t.id === targetThreadId);

      if (!sourceThread || !targetThread) return prev;

      const postToMove = sourceThread.posts.find((p) => p.id === postId);
      if (!postToMove) return prev;

      const relocatedPost: ForumPost = {
        ...postToMove,
        thread_id: targetThreadId,
      };

      const updatedSource: ForumThread = {
        ...sourceThread,
        posts: sourceThread.posts.filter((p) => p.id !== postId),
        replies_count: Math.max(0, (sourceThread.replies_count ?? sourceThread.posts.length) - 1),
        updated_at: new Date().toISOString(),
      };

      const updatedTarget: ForumThread = {
        ...targetThread,
        posts: [...targetThread.posts, relocatedPost],
        replies_count: (targetThread.replies_count ?? targetThread.posts.length) + 1,
        last_post_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      persistForumThreadToServer(updatedSource);
      persistForumThreadToServer(updatedTarget);

      return prev.map((t) => {
        if (t.id === sourceThreadId) return updatedSource;
        if (t.id === targetThreadId) return updatedTarget;
        return t;
      });
    });

    showToast({
      type: 'success',
      title: 'Reply Relocated',
      message: 'Reply was moved to target discussion thread.',
    });
  };

  const [activeSubtopicId, setActiveSubtopicId] = useState<string | null>(null);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [isNewThreadModalOpen, setIsNewThreadModalOpen] = useState(false);

  // Active Clubhouse Forum room/channel state (supports deep-linking e.g. /clubhouse?room=main-hall&subject=subj-apexos-support)
  const [activeRoomId, setActiveRoomId] = useState<string>(() => {
    try {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const room = params.get('room');
        if (room && ['lobby', 'main-hall', 'kitchen', 'garage'].includes(room)) {
          return room;
        }
      }
    } catch {}
    return 'lobby';
  });

  const [highlightedClubhouseSubjectId, setHighlightedClubhouseSubjectId] = useState<string | null>(() => {
    try {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        return params.get('subject');
      }
    } catch {}
    return null;
  });

  const navigateToGoshawkOS = () => {
    setSelectedWallpaper(null);
    setFilterFavouritesOnly(false);
    setActiveTab('goshawk');
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '/goshawk');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const openGoshawkSupportInClubhouse = () => {
    setSelectedWallpaper(null);
    setFilterFavouritesOnly(false);
    setActiveThreadId(null);
    setActiveRoomId('main-hall');
    setActiveSubtopicId('sub-desktop-thread');
    setHighlightedClubhouseSubjectId('subj-apexos-support');
    setActiveTab('clubhouse');
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '/clubhouse?room=main-hall&subject=subj-apexos-support');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Subject Administration Methods (Admin-Only subject creation and reply toggling)
  const createSubject = (
    roomId: string,
    title: string,
    description: string,
    allowReplies: boolean = true,
    icon?: string
  ): ForumSubject | null => {
    if (!currentUser || currentUser.role !== 'admin') {
      showToast({
        type: 'error',
        title: 'Admin Access Required',
        message: 'Only Administrators can start new Subjects in Clubhouse rooms.',
      });
      return null;
    }

    const newSubject: ForumSubject = {
      id: 'subj-' + Date.now(),
      room_id: roomId,
      title: title.trim(),
      description: description.trim(),
      author_id: currentUser.id,
      author_name: currentUser.name,
      author_avatar: currentUser.avatar,
      author_role: currentUser.role,
      created_at: new Date().toISOString(),
      is_pinned: false,
      allow_replies: allowReplies,
      icon: icon || 'MessagesSquare',
      order: forumSubjects.filter((s) => s.room_id === roomId).length + 1,
    };

    persistForumSubjectToServer(newSubject);
    setForumSubjects((prev) => [newSubject, ...prev]);

    showToast({
      type: 'success',
      title: 'Subject Created',
      message: `"${newSubject.title}" has been started in ${roomId}.`,
    });
    return newSubject;
  };

  const updateSubject = (id: string, updates: Partial<ForumSubject>) => {
    if (!currentUser || currentUser.role !== 'admin') {
      showToast({
        type: 'error',
        title: 'Admin Access Required',
        message: 'Only Administrators can edit Clubhouse subjects.',
      });
      return;
    }

    setForumSubjects((prev) =>
      prev.map((s) => {
        if (s.id === id) {
          const updated = { ...s, ...updates, updated_at: new Date().toISOString() };
          persistForumSubjectToServer(updated);
          return updated;
        }
        return s;
      })
    );

    showToast({
      type: 'success',
      title: 'Subject Updated',
      message: 'Subject settings saved to database.',
    });
  };

  const deleteSubject = (id: string) => {
    if (!currentUser || currentUser.role !== 'admin') {
      showToast({
        type: 'error',
        title: 'Admin Access Required',
        message: 'Only Administrators can delete Clubhouse subjects.',
      });
      return;
    }

    deleteForumSubjectOnServer(id);
    setForumSubjects((prev) => prev.filter((s) => s.id !== id));

    // Clean up topics and discussions belonging to this subject
    setForumThreads((prev) => {
      const remaining = prev.filter((t) => t.subject_id !== id);
      prev.forEach((t) => {
        if (t.subject_id === id) {
          deleteForumThreadOnServer(t.id);
        }
      });
      return remaining;
    });

    showToast({
      type: 'warning',
      title: 'Subject Removed',
      message: 'Subject and its topics were deleted.',
    });
  };

  const toggleSubjectReplies = (id: string) => {
    if (!currentUser || currentUser.role !== 'admin') {
      showToast({
        type: 'error',
        title: 'Admin Access Required',
        message: 'Only Administrators have the power to turn off replies.',
      });
      return;
    }

    setForumSubjects((prev) =>
      prev.map((s) => {
        if (s.id === id) {
          const nextAllow = !s.allow_replies;
          const updated = { ...s, allow_replies: nextAllow, updated_at: new Date().toISOString() };
          persistForumSubjectToServer(updated);
          showToast({
            type: nextAllow ? 'success' : 'warning',
            title: nextAllow ? 'Replies Enabled' : 'Replies Turned Off',
            message: nextAllow
              ? `Members can now post topics & replies in "${s.title}".`
              : `Admin turned off replies for "${s.title}".`,
          });
          return updated;
        }
        return s;
      })
    );
  };

  const togglePinSubject = (id: string) => {
    if (!currentUser || currentUser.role !== 'admin') {
      showToast({
        type: 'error',
        title: 'Admin Access Required',
        message: 'Only Administrators can pin subjects.',
      });
      return;
    }

    setForumSubjects((prev) =>
      prev.map((s) => {
        if (s.id === id) {
          const updated = { ...s, is_pinned: !s.is_pinned, updated_at: new Date().toISOString() };
          persistForumSubjectToServer(updated);
          return updated;
        }
        return s;
      })
    );
  };

  const createThread = (
    subjectIdOrSubtopicId: string,
    title: string,
    content: string,
    images?: string[],
    subtopicId?: string,
    roomId?: string
  ) => {
    if (!currentUser) {
      setAuthModalTab('login');
      setIsAuthModalOpen(true);
      showToast({
        type: 'info',
        title: 'Log in required',
        message: 'Join the club to start discussions in the Clubhouse.',
      });
      return;
    }

    // Resolve target subject
    const targetSubject =
      forumSubjects.find((s) => s.id === subjectIdOrSubtopicId) ||
      forumSubjects.find((s) => s.room_id === roomId) ||
      forumSubjects[0];

    const resolvedSubjectId = targetSubject ? targetSubject.id : subjectIdOrSubtopicId;
    const resolvedRoomId = roomId || targetSubject?.room_id || 'lobby';

    // Admin power: check if replies / new topics are turned off for non-admins
    if (targetSubject && targetSubject.allow_replies === false && currentUser.role !== 'admin') {
      showToast({
        type: 'error',
        title: 'Replies Turned Off',
        message: 'The Administrator has turned off replies and new topics in this subject.',
      });
      return;
    }

    const newThreadId = 'thread-' + Date.now();
    const newThread: ForumThread = {
      id: newThreadId,
      subject_id: resolvedSubjectId,
      subtopic_id: subtopicId || targetSubject?.room_id || 'sub-introduce',
      room_id: resolvedRoomId,
      title: title.trim(),
      author_id: currentUser.id,
      author_name: currentUser.name,
      author_avatar: currentUser.avatar,
      author_role: currentUser.role,
      created_at: new Date().toISOString(),
      views: 1,
      replies_count: 0,
      is_pinned: false,
      is_locked: false,
      last_post_at: new Date().toISOString(),
      is_unread: false,
      posts: [
        {
          id: 'post-' + Date.now(),
          thread_id: newThreadId,
          author_id: currentUser.id,
          author_name: currentUser.name,
          author_avatar: currentUser.avatar,
          author_role: currentUser.role,
          author_post_count: (currentUser.forum_post_count || 0) + 1,
          author_signature: currentUser.forum_signature || '',
          content: content.trim(),
          created_at: new Date().toISOString(),
          likes: 0,
          images: Array.isArray(images) && images.length > 0 ? images : undefined,
        },
      ],
    };

    persistForumThreadToServer(newThread);
    setForumThreads((prev) => [newThread, ...prev]);
    setCurrentUser((prev) =>
      prev ? { ...prev, forum_post_count: (prev.forum_post_count || 0) + 1 } : null
    );
    setIsNewThreadModalOpen(false);
    setActiveThreadId(newThreadId);

    showToast({
      type: 'success',
      title: 'Topic Created',
      message: `"${newThread.title}" posted to Clubhouse.`,
    });
  };

  const addPostToThread = (threadId: string, content: string, images?: string[]) => {
    if (!currentUser) {
      setAuthModalTab('login');
      setIsAuthModalOpen(true);
      showToast({
        type: 'info',
        title: 'Log in required',
        message: 'Join the club to post replies in the Clubhouse.',
      });
      return;
    }

    const targetThread = forumThreads.find((t) => t.id === threadId);
    if (!targetThread) return;

    // Check if the thread is locked
    if (targetThread.is_locked && currentUser.role !== 'admin') {
      showToast({
        type: 'error',
        title: 'Topic Locked',
        message: 'This topic has been locked by the administrator.',
      });
      return;
    }

    // Check if parent subject has replies turned off by Admin
    const parentSubject = forumSubjects.find((s) => s.id === targetThread.subject_id);
    if (parentSubject && parentSubject.allow_replies === false && currentUser.role !== 'admin') {
      showToast({
        type: 'error',
        title: 'Replies Turned Off',
        message: 'The Administrator has turned off replies in this subject.',
      });
      return;
    }

    const newPost: ForumPost = {
      id: 'post-' + Date.now(),
      thread_id: threadId,
      author_id: currentUser.id,
      author_name: currentUser.name,
      author_avatar: currentUser.avatar,
      author_role: currentUser.role,
      author_post_count: (currentUser.forum_post_count || 0) + 1,
      author_signature: currentUser.forum_signature || '',
      content: content.trim(),
      created_at: new Date().toISOString(),
      likes: 0,
      images: Array.isArray(images) && images.length > 0 ? images : undefined,
    };

    setForumThreads((prev) =>
      prev.map((t) => {
        if (t.id === threadId) {
          const updatedThread: ForumThread = {
            ...t,
            replies_count: (t.replies_count ?? t.posts.length) + 1,
            last_post_at: newPost.created_at,
            posts: [...t.posts, newPost],
          };
          persistForumThreadToServer(updatedThread);
          return updatedThread;
        }
        return t;
      })
    );

    setCurrentUser((prev) =>
      prev ? { ...prev, forum_post_count: (prev.forum_post_count || 0) + 1 } : null
    );

    showToast({
      type: 'success',
      title: 'Reply Posted',
      message: 'Your message was added to the thread.',
    });
  };

  const togglePostLike = (threadId: string, postId: string) => {
    if (!currentUser) {
      setAuthModalTab('login');
      setIsAuthModalOpen(true);
      return;
    }

    setForumThreads((prev) =>
      prev.map((t) => {
        if (t.id === threadId) {
          const updatedThread: ForumThread = {
            ...t,
            posts: t.posts.map((p) => {
              if (p.id === postId) {
                const liked = !p.user_liked;
                return {
                  ...p,
                  user_liked: liked,
                  likes: liked ? p.likes + 1 : Math.max(0, p.likes - 1),
                };
              }
              return p;
            }),
          };
          persistForumThreadToServer(updatedThread);
          return updatedThread;
        }
        return t;
      })
    );
  };

  const markSubtopicAsRead = (subtopicId: string) => {
    setForumThreads((prev) =>
      prev.map((t) => (t.subtopic_id === subtopicId ? { ...t, is_unread: false } : t))
    );
  };

  const markAllForumAsRead = () => {
    setForumThreads((prev) => prev.map((t) => ({ ...t, is_unread: false })));
    showToast({
      type: 'info',
      title: 'Clubhouse Marked Read',
      message: 'All discussions marked as read.',
    });
  };

  return (
    <AppContext.Provider
      value={{
        theme,
        setTheme: handleSetTheme,
        toggleTheme,
        activeTab,
        setActiveTab,
        navigateToGoshawkOS,
        openGoshawkSupportInClubhouse,
        highlightedClubhouseSubjectId,
        setHighlightedClubhouseSubjectId,
        activeToolSlug,
        openInteractiveTool,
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
        navigateToLandingRoute,
        selectedFeatureSection,
        setSelectedFeatureSection,
        openFeatureSection,
        viewingProfileUserId,
        setViewingProfileUserId,
        openUserProfilePage,
        currentUser,
        isLoggedIn,
        isStaff,
        isAdmin,
        login,
        logout,
        signup,
        verifyEmailCode,
        resendVerificationCode,
        switchUser,
        updateProfileSignature,
        updateProfileAvatar,
        updateProfileBanner,
        updateProfileBio,
        isAuthModalOpen,
        setIsAuthModalOpen,
        authModalTab,
        setAuthModalTab,
        isProfileModalOpen,
        setIsProfileModalOpen,
        isRulesModalOpen,
        setIsRulesModalOpen,
        wallpapers,
        selectedCategoryId,
        setSelectedCategoryId,
        selectedOrientation,
        setSelectedOrientation,
        selectedResolution,
        setSelectedResolution,
        sortOption,
        setSortOption,
        searchQuery,
        setSearchQuery,
        selectedColor,
        setSelectedColor,
        colorTolerance,
        setColorTolerance,
        oledFilterMode,
        setOledFilterMode,
        clearColorAndOledFilters,
        filterFavouritesOnly,
        setFilterFavouritesOnly,
        resetFilters,
        randomSeed,
        shuffleWallpapers,
        visibleCount,
        loadMore,
        defaultFilters,
        setDefaultFilters,
        saveCurrentFiltersAsDefault,
        resetFiltersToDefault,
        isCurrentFiltersDefault,
        isDefaultFiltersModalOpen,
        setIsDefaultFiltersModalOpen,
        showNsfw,
        setShowNsfw,
        isAgeModalOpen,
        setIsAgeModalOpen,
        isAgeVerified,
        verifyAgeDob,
        selectedWallpaper,
        setSelectedWallpaper,
        desktopShopTab,
        setDesktopShopTab,
        openDesktopShop,
        mockupWallpaper,
        setMockupWallpaper,
        cropperWallpaper,
        setCropperWallpaper,
        multiDisplayWallpaper,
        setMultiDisplayWallpaper,
        openMultiDisplaySplitter,
        photopeaWallpaper,
        setPhotopeaWallpaper: setPhotopeaWallpaperRaw,
        isPhotopeaOpen,
        setIsPhotopeaOpen,
        openPhotopeaStudio,
        closePhotopeaStudio,
        upscalerWallpaper,
        setUpscalerWallpaper: setUpscalerWallpaperRaw,
        isUpscalerOpen,
        setIsUpscalerOpen,
        openUpscaler,
        closeUpscaler,
        isCollectionsModalOpen,
        setIsCollectionsModalOpen,
        collections,
        createCollection,
        updateCollection,
        deleteCollection,
        toggleCollectionPrivacy,
        addWallpaperToCollection,
        addCollectionItem,
        removeWallpaperFromCollection,
        isAddToCollectionModalOpen,
        setIsAddToCollectionModalOpen,
        itemToAddToCollection,
        openAddToCollectionModal,
        closeAddToCollectionModal,
        toggleFavorite,
        rateWallpaper,
        downloadWallpaper,
        viewedWallpaperIds,
        markWallpaperAsViewed,
        isUploadModalOpen,
        setIsUploadModalOpen,
        isSearchModalOpen,
        setIsSearchModalOpen,
        isAiStudioOpen,
        setIsAiStudioOpen,
        isAiOnlyMode,
        setIsAiOnlyMode,
        toggleAiOnlyMode,
        isCreditModalOpen,
        setIsCreditModalOpen,
        updateUserCredits,
        refreshUserCredits,
        submitUpload,
        submitBatchUpload,
        pendingWallpapers,
        approveWallpaper,
        rejectWallpaper,
        batchApproveWallpapers,
        batchRejectWallpapers,
        updateWatermarkStatus,
        // Users Management
        users,
        updateUser,
        deleteUser,
        createUser,
        toggleUserSuspended,
        auditLog,
        restoreRejectedWallpaper,
        removePendingWallpaper,
        clearAllPendingWallpapers,
        forumTopics,
        forumThreads,
        forumSubjects,
        createSubject,
        updateSubject,
        deleteSubject,
        toggleSubjectReplies,
        togglePinSubject,
        activeSubtopicId,
        setActiveSubtopicId,
        activeThreadId,
        setActiveThreadId,
        isNewThreadModalOpen,
        setIsNewThreadModalOpen,
        createThread,
        addPostToThread,
        togglePostLike,
        markSubtopicAsRead,
        markAllForumAsRead,
        addForumTopic,
        updateForumTopic,
        deleteForumTopic,
        addForumSubtopic,
        updateForumSubtopic,
        deleteForumSubtopic,
        moveForumSubtopic,
        togglePinThread,
        toggleLockThread,
        deleteThread,
        deletePost,
        updateThread,
        moveThread,
        updatePost,
        movePostToThread,
        activeRoomId,
        setActiveRoomId,
        categoriesTree,
        aiCategoriesTree,
        classicCategoriesTree,
        addCategory,
        updateCategory,
        deleteCategory,
        resetCategoriesToDefault,
        updateWallpaper,
        deleteWallpaper,
        unpublishWallpaper,
        formSettings,
        updateFormSettings,
        adminActiveTab,
        setAdminActiveTab,
        maintenanceSettings,
        updateMaintenanceSettings,
        toggleSectionMaintenance,
        toggleLightModeDisabled,
        adminBypassSections,
        toggleAdminBypass,
        isSectionUnderMaintenance,
        toasts,
        showToast,
        removeToast,
        editingWallpaper,
        setEditingWallpaper,
        droppedFilesToUpload,
        setDroppedFilesToUpload,
        siteVersion,
        updateSiteVersion,
        refreshWallpapersFromServer,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
