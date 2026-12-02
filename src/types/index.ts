export type ResolutionTier = 'HD' | 'FHD' | 'QHD' | '4K' | '5K' | '8K';
export type Orientation = 'Landscape' | 'Portrait' | 'Square' | 'Ultrawide';
export type ModerationStatus = 'Pending' | 'Approved' | 'Rejected';
export type WatermarkStatus = 'Unchecked' | 'Clean' | 'Flagged';
export type FeatureSectionKey =
  | 'gallery'
  | 'wallscan'
  | 'clubhouse'
  | 'simulator'
  | 'cropper'
  | 'multimonitor'
  | 'colorlab'
  | 'collections'
  | 'rules'
  | 'admin'
  | 'aistudio'
  | 'photopea';

export type AiStylePreset =
  | 'photorealistic'
  | 'oled'
  | 'cyberpunk'
  | 'anime'
  | 'minimalist'
  | 'octane_3d'
  | 'synthwave'
  | 'fantasy'
  | 'scifi';

export interface AiCharacter {
  id: string;
  user_id?: string;
  name: string;
  tag: string; // e.g. '@Aria'
  gender_or_type?: string;
  appearance: string; // Detailed facial, hair, eyes, body build, skin, distinctive traits
  default_outfit?: string; // Fallback clothing when prompt doesn't specify
  art_style?: AiStylePreset | 'any';
  avatar_url?: string;
  avatar_thumb?: string; // Compact 128px JPEG data URI fallback for cross-session/cloud sync
  avatar_history?: string[]; // Saved portrait variations generated while tweaking
  created_at: string;
  updated_at?: string;
}

export interface AiGenerationOptions {
  prompt: string;
  stylePreset: AiStylePreset;
  aspectRatio: '16:9' | '21:9' | '9:16' | '1:1';
  negativePrompt?: string;
  customApiKey?: string;
  title?: string;
  category_id?: string;
  characterId?: string;
  characterIds?: string[];
  characterName?: string;
  clothingPrompt?: string;
}

export type OledFilterMode = 'all' | 'oled_master' | 'deep_shadow' | 'bright';

export interface SetupColorFilter {
  hex: string | null;
  tolerance: number; // 20 to 120 (distance)
  name?: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  parentId?: string | null;
  description?: string;
  order?: number;
  depth?: number;
  children?: CategoryItem[];
}

export interface FormSettings {
  allowedResolutions: string[];
  minWidth: number;
  minHeight: number;
  maxFileSizeMb: number;
  requireWatermarkCheck: boolean;
  autoApproveTrustedCreators: boolean;
  allowNsfwSubmissions: boolean;
  guidelinesText: string;
  announcementBannerText: string;
  showAnnouncementBanner: boolean;
}

export interface Wallpaper {
  id: string;
  title: string;
  description: string;
  url: string;
  thumbnail: string;
  original_filename: string;
  width: number;
  height: number;
  file_size: number; // in MB
  file_size_formatted: string;
  orientation: Orientation;
  resolution_tier: ResolutionTier;
  category_id: string;
  category_path: string[]; // e.g. ['Digital Art', 'Cyberpunk']
  tags: string[];
  uploader_id: string;
  uploader_name: string;
  uploader_avatar: string;
  uploader_role: 'member' | 'creator' | 'admin' | 'moderator';
  rating_avg: number;
  rating_count: number;
  user_rating?: number;
  favorites_count: number;
  views: number;
  is_nsfw: boolean;
  status: ModerationStatus;
  watermark_check: WatermarkStatus;
  watermark_note: string;
  possible_duplicate: boolean;
  duplicate_of?: string | null;
  rejection_reason?: string;
  random_key: number;
  created_at: string;
  dominant_colors?: string[];
  base64?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  username: string;
  email?: string;
  avatar: string;
  banner?: string;
  role: 'member' | 'creator' | 'admin' | 'moderator';
  status?: 'active' | 'suspended';
  joined_at?: string;
  forum_post_count: number;
  approved_wallpapers_count?: number;
  forum_signature: string;
  bio?: string;
  setup_gear?: string;
  viewed_wallpaper_ids: string[];
  age_verified: boolean;
  birthdate?: string;
  show_nsfw: boolean;
  theme: 'dark' | 'passive' | 'light';
  favorites: string[];
  default_filters?: DefaultFilters;
  ai_credits?: number;
}

export interface AiCreditPack {
  id: string;
  name: string;
  credits: number;
  priceCents: number;
  priceFormatted: string;
  unitPrice: string;
  badge?: string;
  popular?: boolean;
  description: string;
}

export interface CreditTransaction {
  id: string;
  user_id: string;
  amount: number;
  type: 'purchase' | 'generation' | 'admin_gift';
  description: string;
  created_at: string;
}

export type SortMode = 'Latest' | 'Top rated' | 'Most favorited' | 'Most viewed' | 'Oldest' | 'Random';

export interface DefaultFilters {
  categoryId: string;
  orientation: Orientation | 'All';
  resolution: ResolutionTier | 'All';
  sortOption: SortMode;
  favoritesOnly: boolean;
}

// Forum Types
export interface ForumPost {
  id: string;
  thread_id: string;
  author_id: string;
  author_name: string;
  author_avatar: string;
  author_role: 'member' | 'creator' | 'admin' | 'moderator';
  author_post_count: number;
  author_signature: string;
  content: string;
  created_at: string;
  likes: number;
  user_liked?: boolean;
  images?: string[]; // attached image data URLs or external image URLs
}

export interface ForumSubject {
  id: string;
  room_id: string; // 'lobby' | 'main-hall' | 'kitchen' | 'garage'
  title: string;
  description: string;
  author_id: string;
  author_name: string;
  author_avatar?: string;
  author_role: 'member' | 'creator' | 'admin' | 'moderator';
  created_at: string;
  updated_at?: string;
  is_pinned?: boolean;
  allow_replies: boolean; // Admin power to turn off / on replies
  icon?: string;
  order?: number;
}

export interface ForumThread {
  id: string;
  subject_id: string;
  subtopic_id?: string;
  room_id?: string;
  title: string;
  author_id: string;
  author_name: string;
  author_avatar: string;
  author_role: 'member' | 'creator' | 'admin' | 'moderator';
  author_signature?: string;
  author_post_count?: number;
  created_at: string;
  updated_at?: string;
  views: number;
  replies_count?: number;
  reply_count?: number;
  is_pinned?: boolean;
  is_locked?: boolean;
  last_post_at?: string;
  is_unread?: boolean;
  posts: ForumPost[];
}

export interface ForumSubtopic {
  id: string;
  topic_id: string;
  name: string;
  description: string;
  threads_count?: number;
  thread_count?: number;
  posts_count?: number;
  post_count?: number;
  icon?: string;
  is_unread?: boolean;
}

export interface ForumTopic {
  id: string;
  name: string;
  description: string;
  icon?: string;
  subtopics: ForumSubtopic[];
}

export interface CollectionWallpaperItem {
  id: string;
  title: string;
  thumbnail: string;
  url: string; // original full resolution URL (direct external link for WallScan, or club URL for gallery)
  source: 'Gallery' | 'Wallhaven' | 'Wikimedia Commons' | 'Unsplash' | 'NASA Archive' | 'Art Institute of Chicago' | 'Pixabay' | 'mydesktop.club' | 'External';
  source_url?: string; // external link to original website
  width?: number;
  height?: number;
  resolution?: string;
  orientation?: 'Landscape' | 'Portrait' | 'Ultrawide' | 'Square';
  author?: string;
  is_external?: boolean; // true for WallScan items (links directly to original, not uploaded to our server)
  added_at: string;
}

export interface UserCollection {
  id: string;
  user_id?: string;
  user_name?: string;
  user_avatar?: string;
  name: string;
  description: string;
  created_at: string;
  updated_at?: string;
  wallpaper_ids: string[];
  items?: CollectionWallpaperItem[];
  is_public: boolean;
  cover_image?: string;
}

export interface ModerationAuditItem {
  id: string;
  wallpaper_id: string;
  wallpaper_title: string;
  wallpaper_thumbnail: string;
  action: 'Approved' | 'Rejected';
  moderator_name: string;
  timestamp: string;
  reason?: string;
  watermark_status: WatermarkStatus;
}

export interface MaintenanceSectionConfig {
  enabled: boolean; // true = under maintenance / turned off for users
  title: string;
  message: string;
  estimatedReturn?: string;
}

export interface MaintenanceSettings {
  siteWide?: MaintenanceSectionConfig;
  wallscan: MaintenanceSectionConfig;
  clubhouse: MaintenanceSectionConfig;
  uploads: MaintenanceSectionConfig;
  collections: MaintenanceSectionConfig;
  aiStudio?: MaintenanceSectionConfig;
  apexosDownloads?: MaintenanceSectionConfig;
  disableLightMode: boolean;
  lightModeMessage?: string;
}

export type MaintenanceSection = 'siteWide' | 'wallscan' | 'clubhouse' | 'uploads' | 'collections' | 'aiStudio' | 'apexosDownloads';


