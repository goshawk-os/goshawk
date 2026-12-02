import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { UserProfile, Wallpaper, ForumThread, ForumPost, UserCollection } from '../types';
import { getAuthHeaders } from '../utils/authHeaders';
import {
  Camera,
  Upload,
  Link as LinkIcon,
  Sparkles,
  Heart,
  Image as ImageIcon,
  MessagesSquare,
  Lock,
  Globe,
  ShieldCheck,
  ShieldAlert,
  User,
  Check,
  Save,
  RotateCcw,
  SlidersHorizontal,
  Zap,
  Calendar,
  Layers,
  Eye,
  Star,
  ExternalLink,
  ChevronRight,
  Clock,
  ArrowLeft,
  Edit3,
  Bookmark,
  FolderPlus,
  Folder,
  Plus,
  Trash2,
  Monitor,
} from 'lucide-react';
import { ALL_CATEGORIES_FLAT } from '../data/categoriesData';
import {
  computeCreatorHubLinks,
  slugifyCreatorName,
  AESTHETIC_CLUSTER_SEO,
  EDITORIAL_GUIDE_SEO,
} from '../../shared/seoMetadata';

const PRESET_AVATARS = [
  { label: 'Cyberpunk Neon', url: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=256&q=80' },
  { label: 'Minimalist Tokyo', url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=256&q=80' },
  { label: 'Synthwave Matrix', url: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=256&q=80' },
  { label: 'Digital Nomad', url: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=256&q=80' },
  { label: 'Dark Mode Artist', url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=256&q=80' },
  { label: 'Futuristic Studio', url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=256&q=80' },
  { label: 'Night City Scout', url: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=256&q=80' },
  { label: 'Monochrome Tech', url: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=256&q=80' },
];

const PRESET_BANNERS = [
  { label: 'Aurora Hologram', url: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?auto=format&fit=crop&w=1600&q=80' },
  { label: 'Obsidian Mountains', url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1600&q=80' },
  { label: 'Cyberpunk Neon Skyline', url: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1600&q=80' },
  { label: 'Deep Cosmic Nebula', url: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=1600&q=80' },
  { label: 'Minimalist Tokyo Mist', url: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1600&q=80' },
];

export const MemberProfilePage: React.FC = () => {
  const {
    currentUser,
    users,
    viewingProfileUserId,
    setViewingProfileUserId,
    setActiveTab,
    wallpapers,
    setSelectedWallpaper,
    forumThreads,
    setActiveThreadId,
    setActiveRoomId,
    updateProfileAvatar,
    updateProfileBanner,
    updateProfileSignature,
    updateProfileBio,
    showToast,
    isAgeVerified,
    setIsAgeModalOpen,
    setIsCreditModalOpen,
    setIsDefaultFiltersModalOpen,
    defaultFilters,
    theme,
    // Collections & AI Studio
    collections,
    createCollection,
    deleteCollection,
    toggleCollectionPrivacy,
    isCollectionsModalOpen,
    setIsCollectionsModalOpen,
    setIsAiStudioOpen,
    isAiOnlyMode,
    navigateToAestheticCluster,
    navigateToGuide,
    setSelectedCategoryId,
    resetFilters,
  } = useApp();

  // Determine which user profile to display (matches clean /creator/:username slugs as well as user IDs)
  const profileUser: UserProfile | null = useMemo(() => {
    if (viewingProfileUserId) {
      const targetSlug = slugifyCreatorName(viewingProfileUserId);
      const match = users.find(
        (u) =>
          u.id === viewingProfileUserId ||
          slugifyCreatorName(u.name) === targetSlug ||
          (targetSlug === 'bricktop' && (u.role === 'admin' || u.name.toLowerCase() === 'bricktop'))
      );
      if (match) return match;
    }
    return currentUser || (users.length > 0 ? users[0] : null);
  }, [viewingProfileUserId, users, currentUser]);

  const isOwner = Boolean(currentUser && profileUser && currentUser.id === profileUser.id);

  // Active view tab in profile
  const [activeSubTab, setActiveSubTab] = useState<
    'overview' | 'uploads' | 'favorites' | 'collections' | 'clubhouse' | 'ai_studio' | 'settings'
  >('overview');

  // Avatar upload/edit modal inside profile
  const [isEditingAvatar, setIsEditingAvatar] = useState(false);
  const [avatarTab, setAvatarTab] = useState<'upload' | 'url' | 'presets'>('upload');
  const [avatarUrlInput, setAvatarUrlInput] = useState('');
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  // Banner upload/edit modal inside profile
  const [isEditingBanner, setIsEditingBanner] = useState(false);
  const [bannerTab, setBannerTab] = useState<'upload' | 'url' | 'presets'>('upload');
  const [bannerUrlInput, setBannerUrlInput] = useState('');
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);

  // Settings form states (bio, hardware/design tools, signature, password)
  const [signatureInput, setSignatureInput] = useState(profileUser?.forum_signature || '');
  const [bioInput, setBioInput] = useState(profileUser?.bio || '');
  const [setupGearInput, setSetupGearInput] = useState(profileUser?.setup_gear || '');
  const [isBioSaved, setIsBioSaved] = useState(false);

  useEffect(() => {
    setSignatureInput(profileUser?.forum_signature || '');
    setBioInput(profileUser?.bio || '');
    setSetupGearInput(profileUser?.setup_gear || '');
  }, [profileUser?.id, profileUser?.bio, profileUser?.setup_gear, profileUser?.forum_signature]);

  // Password change state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isPasswordUpdating, setIsPasswordUpdating] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  // Server AI Wallpapers state
  const [serverAiWallpapers, setServerAiWallpapers] = useState<Wallpaper[]>([]);
  const [isLoadingAiWallpapers, setIsLoadingAiWallpapers] = useState(false);

  // Inline collection creation inside profile
  const [isCreatingCollection, setIsCreatingCollection] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColDesc, setNewColDesc] = useState('');
  const [newColIsPublic, setNewColIsPublic] = useState(true);

  // Fetch AI wallpapers for this member from server API
  useEffect(() => {
    if (!profileUser) return;
    let isCancelled = false;

    const fetchAiCreations = async () => {
      try {
        setIsLoadingAiWallpapers(true);
        const token = typeof window !== 'undefined' ? localStorage.getItem('mywp_token') : null;
        const storedIdsRaw = typeof window !== 'undefined' ? localStorage.getItem('mywp_ai_created_ids') : null;
        const storedIds: string[] = storedIdsRaw ? JSON.parse(storedIdsRaw) : [];

        const headers: Record<string, string> = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const params = new URLSearchParams();
        if (storedIds.length > 0) params.append('ids', storedIds.join(','));
        params.append('userId', profileUser.id);

        const resp = await fetch(`/api/ai/my-wallpapers?${params.toString()}`, { headers });
        if (resp.ok && !isCancelled) {
          const data = await resp.json();
          if (Array.isArray(data.wallpapers)) {
            setServerAiWallpapers(data.wallpapers);
          }
        }
      } catch (err) {
        console.error('Failed to load user AI wallpapers:', err);
      } finally {
        if (!isCancelled) setIsLoadingAiWallpapers(false);
      }
    };

    fetchAiCreations();
    return () => {
      isCancelled = true;
    };
  }, [profileUser]);

  // Robust author/user matching bridging user IDs, names, and admin aliases
  const isMatchingAuthor = (
    authorId?: string | null,
    authorName?: string | null,
    authorObj?: { id?: string; name?: string } | null
  ) => {
    if (!profileUser) return false;
    const aId = authorId || authorObj?.id;
    const aName = authorName || authorObj?.name;
    if (aId && aId === profileUser.id) return true;
    if (aName && aName.toLowerCase() === profileUser.name.toLowerCase()) return true;

    // Bridge admin aliases (Bricktop / rtuckwell / Rob / user-rob / usr-admin-rtuckwell)
    const isAdminUser =
      profileUser.role === 'admin' ||
      profileUser.id === 'usr-admin-rtuckwell' ||
      profileUser.name.toLowerCase() === 'bricktop' ||
      profileUser.name.toLowerCase() === 'rtuckwell' ||
      profileUser.name.toLowerCase() === 'rob';
    if (isAdminUser) {
      if (aId === 'user-rob' || aId === 'usr-admin-rtuckwell') return true;
      if (aName && ['bricktop', 'rob', 'rtuckwell'].includes(aName.toLowerCase())) return true;
    }
    return false;
  };

  // Query this member's uploaded wallpapers
  const memberUploads = useMemo(() => {
    if (!profileUser) return [];
    return wallpapers.filter((w) =>
      isMatchingAuthor(w.uploader_id, w.uploader_name)
    );
  }, [wallpapers, profileUser]);

  const creatorHubLinks = useMemo(
    () => computeCreatorHubLinks(memberUploads),
    [memberUploads]
  );

  // Query this member's favorites
  const memberFavorites = useMemo(() => {
    if (!profileUser) return [];
    const favIds = profileUser.favorites || [];
    return wallpapers.filter((w) => favIds.includes(w.id));
  }, [wallpapers, profileUser]);

  // Query strictly AI Wallpaper Studio creations (No false positives like "mountains" tag)
  const memberAiWallpapers = useMemo(() => {
    if (!profileUser) return [];
    const storedIdsRaw = typeof window !== 'undefined' ? localStorage.getItem('mywp_ai_created_ids') : null;
    const storedIds: string[] = storedIdsRaw ? JSON.parse(storedIdsRaw) : [];

    // Combine server-fetched AI creations with global wallpapers
    const pool: Wallpaper[] = [...serverAiWallpapers];
    wallpapers.forEach((w) => {
      if (!pool.some((p) => p.id === w.id)) {
        pool.push(w);
      }
    });

    return pool.filter((w) => {
      // Must be created with AI Wallpaper Studio:
      // Exact matches: id starts with 'wp-ai-', tags contains 'AI Generated', watermark note contains 'AI Generated', or stored in local AI created IDs
      const isAiStudioCreation =
        (w.id && w.id.startsWith('wp-ai-')) ||
        (Array.isArray(w.tags) &&
          w.tags.some((t) => {
            const lower = t.toLowerCase().trim();
            return lower === 'ai generated' || lower === 'ai wallpaper studio' || lower === 'gemini ai';
          })) ||
        (w.watermark_note && w.watermark_note.toLowerCase().includes('ai generated')) ||
        (isOwner && storedIds.includes(w.id));

      if (!isAiStudioCreation) return false;

      // Must belong to this member
      return isMatchingAuthor(w.uploader_id, w.uploader_name) || (isOwner && storedIds.includes(w.id));
    });
  }, [wallpapers, serverAiWallpapers, profileUser, isOwner]);

  // Query this member's Clubhouse topics and posts
  const memberThreads = useMemo(() => {
    if (!profileUser) return [];
    return forumThreads.filter((t) =>
      isMatchingAuthor(t.author_id, t.author_name, (t as any).author)
    );
  }, [forumThreads, profileUser]);

  // Query threads where this member replied
  const memberReplies = useMemo(() => {
    if (!profileUser) return [];
    const list: { thread: ForumThread; post: ForumPost }[] = [];
    forumThreads.forEach((t) => {
      (t.posts || []).forEach((p) => {
        if (isMatchingAuthor(p.author_id, p.author_name, (p as any).author)) {
          list.push({ thread: t, post: p });
        }
      });
    });
    return list;
  }, [forumThreads, profileUser]);

  // Query this member's Collections
  const memberCollections = useMemo(() => {
    if (!profileUser) return [];
    return (collections || []).filter((c) => {
      if (!c) return false;
      const belongs =
        isMatchingAuthor(c.user_id, c.user_name) ||
        (!c.user_id && isOwner);

      if (!belongs) return false;
      // If viewing another user's profile and not owner, show only public collections
      if (!isOwner && c.is_public === false) return false;
      return true;
    });
  }, [collections, profileUser, isOwner]);

  if (!profileUser) {
    return (
      <div className="max-w-5xl mx-auto py-16 text-center space-y-4">
        <User className="w-12 h-12 mx-auto text-slate-500" />
        <h2 className="text-xl font-bold text-white">Member Profile Not Found</h2>
        <p className="text-sm text-slate-400">The requested user profile does not exist or has been removed.</p>
        <button
          onClick={() => setActiveTab('gallery')}
          className="vault-btn !h-9 text-xs font-semibold text-white px-4"
        >
          Return to Gallery
        </button>
      </div>
    );
  }

  // Avatar upload handler
  const handleAvatarFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast({
        type: 'error',
        title: 'Invalid File',
        message: 'Please choose an image file (PNG, JPG, WEBP, GIF).',
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        const size = 320;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const minDim = Math.min(img.naturalWidth, img.naturalHeight);
        const sx = (img.naturalWidth - minDim) / 2;
        const sy = (img.naturalHeight - minDim) / 2;

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        setAvatarPreview(dataUrl);

        try {
          const res = await fetch('/api/upload-wallpaper', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              filename: `avatar_${Date.now()}.jpg`,
              base64Data: dataUrl,
            }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data && data.url) {
              setAvatarPreview(data.url);
            }
          }
        } catch {}
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleApplyAvatar = (urlToApply?: string) => {
    const finalUrl = urlToApply || avatarPreview || avatarUrlInput.trim();
    if (!finalUrl) {
      showToast({
        type: 'error',
        title: 'No Avatar Selected',
        message: 'Please upload an image, enter a valid URL, or choose a preset.',
      });
      return;
    }
    updateProfileAvatar(finalUrl);
    setAvatarPreview(null);
    setAvatarUrlInput('');
    setIsEditingAvatar(false);
  };

  // Banner upload handler
  const handleBannerFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast({
        type: 'error',
        title: 'Invalid File',
        message: 'Please choose an image file (PNG, JPG, WEBP).',
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        canvas.width = 1600;
        canvas.height = 450;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Draw cover-fitted image
        const targetRatio = 1600 / 450;
        const sourceRatio = img.naturalWidth / img.naturalHeight;
        let sx = 0;
        let sy = 0;
        let sWidth = img.naturalWidth;
        let sHeight = img.naturalHeight;

        if (sourceRatio > targetRatio) {
          sWidth = img.naturalHeight * targetRatio;
          sx = (img.naturalWidth - sWidth) / 2;
        } else {
          sHeight = img.naturalWidth / targetRatio;
          sy = (img.naturalHeight - sHeight) / 2;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, 1600, 450);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
        setBannerPreview(dataUrl);

        try {
          const res = await fetch('/api/upload-wallpaper', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              filename: `banner_${Date.now()}.jpg`,
              base64Data: dataUrl,
            }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data && data.url) {
              setBannerPreview(data.url);
            }
          }
        } catch {}
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleApplyBanner = (urlToApply?: string) => {
    const finalUrl = urlToApply || bannerPreview || bannerUrlInput.trim();
    if (!finalUrl) {
      showToast({
        type: 'error',
        title: 'No Banner Selected',
        message: 'Please upload an image, enter a URL, or choose a preset.',
      });
      return;
    }
    updateProfileBanner(finalUrl);
    setBannerPreview(null);
    setBannerUrlInput('');
    setIsEditingBanner(false);
  };

  // Save Bio, Setup Gear & Signature
  const handleSaveBio = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfileBio(bioInput, setupGearInput);
    updateProfileSignature(signatureInput);
    setIsBioSaved(true);
    setTimeout(() => setIsBioSaved(false), 2500);
  };

  // Change Password
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword.trim() || newPassword.length < 6) {
      showToast({
        type: 'error',
        title: 'Password Too Short',
        message: 'Password must be at least 6 characters long.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast({
        type: 'error',
        title: 'Passwords Do Not Match',
        message: 'Please make sure both password fields match.',
      });
      return;
    }

    setIsPasswordUpdating(true);
    try {
      const res = await fetch('/api/user/change-password', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          userId: profileUser.id,
          newPassword: newPassword.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setPasswordSuccess(true);
        setNewPassword('');
        setConfirmPassword('');
        showToast({
          type: 'success',
          title: 'Password Updated!',
          message: 'Your account password has been updated in the database.',
        });
        setTimeout(() => setPasswordSuccess(false), 3000);
      } else {
        showToast({
          type: 'error',
          title: 'Failed to Update Password',
          message: data.error || 'Please try again.',
        });
      }
    } catch {
      showToast({
        type: 'error',
        title: 'Connection Error',
        message: 'Could not connect to authentication server.',
      });
    } finally {
      setIsPasswordUpdating(false);
    }
  };

  const bannerBackground =
    profileUser.banner || 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?auto=format&fit=crop&w=1600&q=80';

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200 text-[#F5F5F7]">
      {/* Top Breadcrumb / Back button */}
      <div className="flex items-center justify-between gap-4">
        <button
          onClick={() => setActiveTab('gallery')}
          className="vault-btn !h-8 text-xs font-semibold text-slate-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Gallery</span>
        </button>

        {!isOwner && currentUser && (
          <button
            onClick={() => {
              setViewingProfileUserId(null);
            }}
            className="vault-btn !h-8 text-xs font-semibold text-cyan-400 bg-cyan-500/10 border-cyan-500/30 flex items-center gap-1.5"
          >
            <User className="w-3.5 h-3.5" />
            <span>View My Own Profile</span>
          </button>
        )}
      </div>

      {/* Profile Card with Custom Banner & Overlapping Avatar */}
      <div className="relative rounded-[16px] overflow-hidden vault-panel border border-white/15 shadow-2xl">
        {/* Profile Banner */}
        <div className="relative h-48 sm:h-64 lg:h-72 w-full overflow-hidden bg-slate-900 group">
          <img
            src={bannerBackground}
            alt={`${profileUser.name}'s Banner`}
            className="w-full h-full object-cover object-center filter transition-transform duration-500 group-hover:scale-[1.02]"
          />
          {/* Subtle gradient vignette over banner */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/30" />

          {/* Change Banner Button (Only for profile owner) */}
          {isOwner && (
            <button
              onClick={() => setIsEditingBanner(true)}
              className="absolute top-4 right-4 vault-btn !h-8 px-3 text-xs font-bold text-white bg-black/60 backdrop-blur-md border-white/20 hover:bg-black/80 flex items-center gap-2 shadow-lg cursor-pointer transition-all"
              title="Upload or change your profile banner image"
            >
              <Camera className="w-3.5 h-3.5 text-cyan-300" />
              <span>Change Banner</span>
            </button>
          )}
        </div>

        {/* Profile Info Header - Overlaps banner */}
        <div className="relative px-6 sm:px-8 pb-6 pt-0">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-16 sm:-mt-20">
            {/* Avatar & User Identity */}
            <div className="flex items-end gap-4 sm:gap-5">
              <div className="relative group shrink-0">
                <img
                  src={profileUser.avatar}
                  alt={profileUser.name}
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-[20px] object-cover border-4 border-[#070D1B] shadow-2xl bg-[#070D1B]"
                />
                {isOwner && (
                  <button
                    onClick={() => setIsEditingAvatar(true)}
                    className="absolute inset-0 bg-black/65 rounded-[20px] opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white cursor-pointer"
                    title="Change Profile Avatar"
                  >
                    <Camera className="w-5 h-5 text-cyan-300" />
                    <span className="text-[10px] font-bold mt-1 uppercase tracking-wider">Change</span>
                  </button>
                )}
              </div>

              <div className="space-y-1 mb-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                    {profileUser.name}
                  </h1>
                  <span className="text-sm font-mono text-cyan-400 font-semibold">
                    {profileUser.username}
                  </span>
                  {profileUser.role === 'admin' ? (
                    <span className="px-2 py-0.5 rounded-[6px] text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" /> Founder &amp; Admin
                    </span>
                  ) : profileUser.role === 'moderator' ? (
                    <span className="px-2 py-0.5 rounded-[6px] text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" /> Club Moderator
                    </span>
                  ) : profileUser.role === 'creator' ? (
                    <span className="px-2 py-0.5 rounded-[6px] text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> Verified Creator
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-[6px] text-xs font-bold bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30 flex items-center gap-1">
                      <User className="w-3.5 h-3.5" /> Club Member
                    </span>
                  )}
                </div>

                <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
                  {profileUser.bio || profileUser.forum_signature || 'Passionate desktop customizer and high-resolution wallpaper collector on mydesktop.club.'}
                </p>

                {(profileUser.setup_gear || memberUploads.length > 0) && (
                  <div className="flex items-center gap-1.5 text-xs text-cyan-300/95 font-medium pt-0.5">
                    <Monitor className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>
                      {profileUser.setup_gear ||
                        'Designs 4K & 8K desktop, OLED, and ultrawide backgrounds using AI synthesis & GPU color grading'}
                    </span>
                  </div>
                )}

                {creatorHubLinks.length > 0 && (
                  <nav
                    aria-label="Creator Specialty Category and Aesthetic Hubs"
                    className="flex flex-wrap items-center gap-1.5 pt-1"
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
                      Core Hubs:
                    </span>
                    {creatorHubLinks.map((hub) => {
                      const aestheticSlug = hub.kind === 'aesthetic'
                        ? (hub.path.replace('/aesthetics/', '') as keyof typeof AESTHETIC_CLUSTER_SEO)
                        : null;
                      const guideSlug = hub.kind === 'guide'
                        ? (hub.path.replace('/guides/', '') as keyof typeof EDITORIAL_GUIDE_SEO)
                        : null;
                      return (
                        <a
                          key={hub.path}
                          href={hub.path}
                          onClick={(e) => {
                            e.preventDefault();
                            if (aestheticSlug && AESTHETIC_CLUSTER_SEO[aestheticSlug]) {
                              navigateToAestheticCluster(AESTHETIC_CLUSTER_SEO[aestheticSlug].slug);
                            } else if (guideSlug && EDITORIAL_GUIDE_SEO[guideSlug]) {
                              navigateToGuide(EDITORIAL_GUIDE_SEO[guideSlug].slug);
                            } else {
                              let catSlug = 'all';
                              try {
                                const parsed = new URL(hub.url);
                                catSlug = parsed.searchParams.get('category') || 'all';
                              } catch {}
                              resetFilters();
                              setSelectedCategoryId(catSlug);
                              setActiveTab('gallery');
                              window.history.pushState(null, '', hub.path);
                            }
                          }}
                          className={`px-2 py-0.5 rounded-[6px] border text-[11px] font-semibold transition-colors cursor-pointer ${
                            hub.kind === 'guide'
                              ? 'bg-purple-500/15 hover:bg-purple-500/25 border-purple-400/30 text-purple-200 hover:text-white'
                              : 'bg-white/[0.06] hover:bg-[#0A84FF]/20 border-white/15 hover:border-[#409CFF]/50 text-slate-200 hover:text-white'
                          }`}
                        >
                          {hub.label}
                        </a>
                      );
                    })}
                  </nav>
                )}

                <div className="flex items-center gap-4 text-xs text-slate-400 pt-1 flex-wrap">
                  {profileUser.joined_at && (
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>Joined {new Date(profileUser.joined_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}</span>
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <ImageIcon className="w-3.5 h-3.5 text-slate-400" />
                    <span>{memberUploads.length} Uploads</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <Heart className="w-3.5 h-3.5 text-rose-400" />
                    <span>{memberFavorites.length} Favourites</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <Bookmark className="w-3.5 h-3.5 text-indigo-400" />
                    <span>{memberCollections.length} Collections</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                    <span>{memberAiWallpapers.length} AI Wallpapers</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <MessagesSquare className="w-3.5 h-3.5 text-indigo-400" />
                    <span>{memberThreads.length + memberReplies.length} Forum Posts</span>
                  </span>
                  {profileUser.ai_credits !== undefined && (
                    <span className="flex items-center gap-1 text-purple-300 font-semibold">
                      <Zap className="w-3.5 h-3.5 text-purple-400 fill-purple-400" />
                      <span>{profileUser.ai_credits} AI Credits</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Action Buttons */}
            {isOwner && (
              <div className="flex items-center gap-2 self-start sm:self-end mt-2 sm:mt-0">
                <button
                  onClick={() => setIsCreditModalOpen(true)}
                  className="vault-btn !h-9 px-3 text-xs font-bold text-purple-200 bg-purple-500/15 border-purple-500/30 hover:bg-purple-500/25 flex items-center gap-1.5 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5 text-purple-400 fill-purple-400" />
                  <span>Credits ({currentUser?.ai_credits ?? 0})</span>
                </button>

                <button
                  onClick={() => setActiveSubTab('settings')}
                  className="vault-btn !h-9 px-3 text-xs font-bold text-white bg-white/10 hover:bg-white/15 border-white/20 flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Edit Profile</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Profile Sub-Navigation Tabs */}
        <div className="flex items-center gap-1 px-6 sm:px-8 border-t border-white/10 overflow-x-auto no-scrollbar bg-black/20">
          <button
            onClick={() => setActiveSubTab('overview')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeSubTab === 'overview'
                ? 'border-[#0A84FF] text-white font-extrabold'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-[#409CFF]" />
            <span>Profile Overview</span>
          </button>

          <button
            onClick={() => setActiveSubTab('uploads')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeSubTab === 'uploads'
                ? 'border-[#0A84FF] text-white font-extrabold'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5 text-cyan-400" />
            <span>Uploads ({memberUploads.length})</span>
          </button>

          <button
            onClick={() => setActiveSubTab('favorites')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeSubTab === 'favorites'
                ? 'border-[#0A84FF] text-white font-extrabold'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Heart className="w-3.5 h-3.5 text-rose-400" />
            <span>Favourites ({memberFavorites.length})</span>
          </button>

          <button
            onClick={() => setActiveSubTab('collections')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeSubTab === 'collections'
                ? 'border-[#0A84FF] text-white font-extrabold'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5 text-indigo-400" />
            <span>Collections ({memberCollections.length})</span>
          </button>

          <button
            onClick={() => setActiveSubTab('clubhouse')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeSubTab === 'clubhouse'
                ? 'border-[#0A84FF] text-white font-extrabold'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <MessagesSquare className="w-3.5 h-3.5 text-indigo-400" />
            <span>Clubhouse Discussions ({memberThreads.length + memberReplies.length})</span>
          </button>

          <button
            onClick={() => setActiveSubTab('ai_studio')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeSubTab === 'ai_studio'
                ? 'border-[#0A84FF] text-white font-extrabold'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
            <span>AI Studio Wallpapers ({memberAiWallpapers.length})</span>
          </button>

          {isOwner && (
            <button
              onClick={() => setActiveSubTab('settings')}
              className={`py-3 px-4 text-xs font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ml-auto ${
                activeSubTab === 'settings'
                  ? 'border-[#0A84FF] text-white font-extrabold'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
              <span>Account &amp; Settings</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Tab Views */}
      {/* 1. OVERVIEW VIEW */}
      {activeSubTab === 'overview' && (
        <div className="space-y-8">
          {/* Section A: Latest Uploads */}
          <div className="vault-panel rounded-[14px] p-6 border border-white/10 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-cyan-400" />
                <h3 className="text-base font-bold text-white">Latest Uploads</h3>
                <span className="text-xs text-slate-400">({memberUploads.length} total)</span>
              </div>
              {memberUploads.length > 4 && (
                <button
                  onClick={() => setActiveSubTab('uploads')}
                  className="text-xs font-bold text-[#409CFF] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>View All</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {memberUploads.length === 0 ? (
              <div className="py-8 text-center border border-dashed border-white/10 rounded-[10px] space-y-2">
                <p className="text-xs text-slate-400">No wallpapers uploaded by this member yet.</p>
                {isOwner && (
                  <button
                    onClick={() => setActiveTab('gallery')}
                    className="vault-btn !h-8 text-xs font-bold text-cyan-300 bg-cyan-500/15 border-cyan-500/30"
                  >
                    Upload Your First Wallpaper
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {memberUploads.slice(0, 4).map((wp) => (
                  <div
                    key={wp.id}
                    onClick={() => setSelectedWallpaper(wp)}
                    className="group relative aspect-video rounded-[10px] overflow-hidden bg-slate-900 border border-white/10 hover:border-[#0A84FF] cursor-pointer shadow-md transition-all"
                  >
                    <img
                      src={wp.thumbnail || wp.url}
                      alt={wp.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-2.5 flex flex-col justify-end">
                      <p className="text-xs font-bold text-white truncate">{wp.title}</p>
                      <p className="text-[10px] text-slate-300">{wp.resolution_tier} • {wp.orientation}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section B: Member's Favourites */}
          <div className="vault-panel rounded-[14px] p-6 border border-white/10 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Heart className="w-5 h-5 text-rose-400" />
                <h3 className="text-base font-bold text-white">Member Favourites</h3>
                <span className="text-xs text-slate-400">({memberFavorites.length} saved)</span>
              </div>
              {memberFavorites.length > 4 && (
                <button
                  onClick={() => setActiveSubTab('favorites')}
                  className="text-xs font-bold text-[#409CFF] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>View All</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {memberFavorites.length === 0 ? (
              <div className="py-8 text-center border border-dashed border-white/10 rounded-[10px]">
                <p className="text-xs text-slate-400">No favourites saved yet.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {memberFavorites.slice(0, 4).map((wp) => (
                  <div
                    key={wp.id}
                    onClick={() => setSelectedWallpaper(wp)}
                    className="group relative aspect-video rounded-[10px] overflow-hidden bg-slate-900 border border-white/10 hover:border-rose-500/50 cursor-pointer shadow-md transition-all"
                  >
                    <img
                      src={wp.thumbnail || wp.url}
                      alt={wp.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-2.5 flex flex-col justify-end">
                      <p className="text-xs font-bold text-white truncate">{wp.title}</p>
                      <p className="text-[10px] text-rose-200">★ {wp.rating_avg.toFixed(1)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section C: Member's Wallpaper Collections */}
          <div className="vault-panel rounded-[14px] p-6 border border-white/10 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bookmark className="w-5 h-5 text-indigo-400" />
                <h3 className="text-base font-bold text-white">Wallpaper Collections</h3>
                <span className="text-xs text-slate-400">({memberCollections.length} sets)</span>
              </div>
              <div className="flex items-center gap-3">
                {isOwner && (
                  <button
                    onClick={() => setIsCollectionsModalOpen(true)}
                    className="vault-btn !h-8 text-xs font-bold text-indigo-300 bg-indigo-500/15 border-indigo-500/30 flex items-center gap-1.5 cursor-pointer"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    <span>Manage Collections</span>
                  </button>
                )}
                {memberCollections.length > 3 && (
                  <button
                    onClick={() => setActiveSubTab('collections')}
                    className="text-xs font-bold text-[#409CFF] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>View All</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {memberCollections.length === 0 ? (
              <div className="py-8 text-center border border-dashed border-white/10 rounded-[10px] space-y-2">
                <p className="text-xs text-slate-400">No wallpaper collections created yet.</p>
                {isOwner && (
                  <button
                    onClick={() => {
                      setActiveSubTab('collections');
                      setIsCreatingCollection(true);
                    }}
                    className="vault-btn !h-8 text-xs font-bold text-indigo-300 bg-indigo-500/15 border-indigo-500/30 inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Your First Collection</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {memberCollections.slice(0, 3).map((col) => {
                  const previewWallpapers = (col.wallpaper_ids || [])
                    .map((id) => wallpapers.find((w) => w.id === id))
                    .filter(Boolean) as Wallpaper[];
                  const directItems = col.items || [];
                  const previewThumbs = previewWallpapers.map((w) => w.thumbnail || w.url).slice(0, 4);
                  if (previewThumbs.length === 0 && directItems.length > 0) {
                    previewThumbs.push(...directItems.map((it) => it.thumbnail || it.url).slice(0, 4));
                  }

                  const totalCount = Math.max(col.wallpaper_ids?.length || 0, col.items?.length || 0);

                  return (
                    <div
                      key={col.id}
                      onClick={() => setIsCollectionsModalOpen(true)}
                      className="group p-4 rounded-[12px] bg-white/[0.02] hover:bg-white/[0.06] border border-white/10 hover:border-indigo-500/40 cursor-pointer shadow-md transition-all space-y-3"
                    >
                      {/* Preview Image Grid */}
                      <div className="aspect-video w-full rounded-[8px] overflow-hidden bg-slate-900 border border-white/10 relative">
                        {previewThumbs.length >= 4 ? (
                          <div className="grid grid-cols-2 grid-rows-2 w-full h-full gap-0.5">
                            {previewThumbs.map((src, i) => (
                              <img key={i} src={src} alt="" className="w-full h-full object-cover" />
                            ))}
                          </div>
                        ) : previewThumbs.length > 0 ? (
                          <img
                            src={col.cover_image || previewThumbs[0]}
                            alt={col.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-slate-600 gap-1">
                            <Bookmark className="w-6 h-6 text-slate-600" />
                            <span className="text-[10px]">Empty Collection</span>
                          </div>
                        )}

                        {/* Public / Private Badge */}
                        <div className="absolute top-2 right-2 px-1.5 py-0.5 rounded text-[9px] font-bold bg-black/70 backdrop-blur-xs text-white border border-white/20 flex items-center gap-1">
                          {col.is_public !== false ? (
                            <>
                              <Globe className="w-2.5 h-2.5 text-cyan-300" /> Public
                            </>
                          ) : (
                            <>
                              <Lock className="w-2.5 h-2.5 text-amber-300" /> Private
                            </>
                          )}
                        </div>
                      </div>

                      {/* Collection Details */}
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-sm font-bold text-white group-hover:text-indigo-300 transition-colors truncate">
                            {col.name}
                          </h4>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 shrink-0">
                            {totalCount} items
                          </span>
                        </div>
                        {col.description && (
                          <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                            {col.description}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section D: Latest AI Wallpaper Studio Creations */}
          <div className="vault-panel rounded-[14px] p-6 border border-white/10 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-purple-400" />
                <h3 className="text-base font-bold text-white">AI Wallpaper Studio Creations</h3>
                <span className="text-xs text-purple-300">({memberAiWallpapers.length} generated)</span>
              </div>
              <div className="flex items-center gap-3">
                {isOwner && isAiOnlyMode && (
                  <button
                    onClick={() => setIsAiStudioOpen(true)}
                    className="vault-btn !h-8 text-xs font-bold text-purple-300 bg-purple-500/15 border-purple-500/30 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Open AI Studio</span>
                  </button>
                )}
                {memberAiWallpapers.length > 4 && (
                  <button
                    onClick={() => setActiveSubTab('ai_studio')}
                    className="text-xs font-bold text-purple-300 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>View All AI Art</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {memberAiWallpapers.length === 0 ? (
              <div className="py-8 text-center border border-dashed border-white/10 rounded-[10px] space-y-2">
                <p className="text-xs text-slate-400">No AI Wallpaper Studio images generated yet.</p>
                {isOwner && isAiOnlyMode && (
                  <button
                    onClick={() => setIsAiStudioOpen(true)}
                    className="vault-btn !h-8 text-xs font-bold text-purple-300 bg-purple-500/15 border-purple-500/30 inline-flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Generate AI Wallpaper</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {memberAiWallpapers.slice(0, 4).map((wp) => (
                  <div
                    key={wp.id}
                    onClick={() => setSelectedWallpaper(wp)}
                    className="group relative aspect-video rounded-[10px] overflow-hidden bg-slate-900 border border-purple-500/30 hover:border-purple-400 cursor-pointer shadow-md transition-all"
                  >
                    <img
                      src={wp.thumbnail || wp.url}
                      alt={wp.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />
                    <div className="absolute top-2 right-2 px-1.5 py-0.5 rounded text-[9px] font-bold bg-purple-500/30 text-purple-200 border border-purple-500/40 backdrop-blur-xs flex items-center gap-1">
                      <Sparkles className="w-2.5 h-2.5" /> AI
                    </div>
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-2.5 flex flex-col justify-end">
                      <p className="text-xs font-bold text-white truncate">{wp.title}</p>
                      <p className="text-[10px] text-purple-200">{wp.resolution_tier} • Gemini AI</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section D: Clubhouse Forum Activity */}
          <div className="vault-panel rounded-[14px] p-6 border border-white/10 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessagesSquare className="w-5 h-5 text-indigo-400" />
                <h3 className="text-base font-bold text-white">Clubhouse Activity &amp; Discussions</h3>
                <span className="text-xs text-slate-400">({memberThreads.length} topics, {memberReplies.length} replies)</span>
              </div>
              <button
                onClick={() => setActiveTab('clubhouse')}
                className="text-xs font-bold text-indigo-300 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Enter Clubhouse</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {memberThreads.length === 0 && memberReplies.length === 0 ? (
              <div className="py-8 text-center border border-dashed border-white/10 rounded-[10px]">
                <p className="text-xs text-slate-400">No Clubhouse forum discussions or replies yet.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {memberThreads.slice(0, 3).map((t) => (
                  <div
                    key={t.id}
                    onClick={() => {
                      setActiveRoomId(t.room_id || 'lobby');
                      setActiveThreadId(t.id);
                      setActiveTab('clubhouse');
                    }}
                    className="p-3.5 rounded-[10px] bg-white/[0.02] hover:bg-white/[0.05] border border-white/10 hover:border-indigo-500/40 flex items-center justify-between gap-3 cursor-pointer transition-all"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                          Topic
                        </span>
                        <h4 className="text-xs font-bold text-white truncate">{t.title}</h4>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate mt-1">
                        Posted in {t.room_id || 'The Lobby'} • {new Date(t.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 text-xs text-slate-400">
                      <span className="flex items-center gap-1">
                        <MessagesSquare className="w-3.5 h-3.5 text-indigo-400" />
                        <span>{t.posts?.length || t.replies_count || 0}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-500" />
                    </div>
                  </div>
                ))}

                {memberReplies.slice(0, 3).map(({ thread, post }) => (
                  <div
                    key={post.id}
                    onClick={() => {
                      setActiveRoomId(thread.room_id || 'lobby');
                      setActiveThreadId(thread.id);
                      setActiveTab('clubhouse');
                    }}
                    className="p-3.5 rounded-[10px] bg-white/[0.02] hover:bg-white/[0.05] border border-white/10 hover:border-purple-500/40 flex items-center justify-between gap-3 cursor-pointer transition-all"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                          Reply
                        </span>
                        <h4 className="text-xs font-bold text-white truncate">Re: {thread.title}</h4>
                      </div>
                      <p className="text-[11px] text-slate-300 line-clamp-1 mt-1 font-mono">
                        &quot;{post.content}&quot;
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. UPLOADS VIEW */}
      {activeSubTab === 'uploads' && (
        <div className="vault-panel rounded-[14px] p-6 border border-white/10 space-y-4 shadow-xl">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-cyan-400" />
              <span>All Uploaded Wallpapers ({memberUploads.length})</span>
            </h3>
          </div>

          {memberUploads.length === 0 ? (
            <div className="py-12 text-center text-slate-400">
              <p>No wallpapers uploaded yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {memberUploads.map((wp) => (
                <div
                  key={wp.id}
                  onClick={() => setSelectedWallpaper(wp)}
                  className="group relative aspect-video rounded-[10px] overflow-hidden bg-slate-900 border border-white/10 hover:border-[#0A84FF] cursor-pointer shadow-md transition-all"
                >
                  <img
                    src={wp.thumbnail || wp.url}
                    alt={wp.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-3 flex flex-col justify-end">
                    <p className="text-xs font-bold text-white truncate">{wp.title}</p>
                    <p className="text-[10px] text-slate-300">{wp.resolution_tier} • {wp.orientation}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. FAVOURITES VIEW */}
      {activeSubTab === 'favorites' && (
        <div className="vault-panel rounded-[14px] p-6 border border-white/10 space-y-4 shadow-xl">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Heart className="w-5 h-5 text-rose-400" />
            <span>Saved Favourites ({memberFavorites.length})</span>
          </h3>

          {memberFavorites.length === 0 ? (
            <div className="py-12 text-center text-slate-400">
              <p>No favourite wallpapers saved.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {memberFavorites.map((wp) => (
                <div
                  key={wp.id}
                  onClick={() => setSelectedWallpaper(wp)}
                  className="group relative aspect-video rounded-[10px] overflow-hidden bg-slate-900 border border-white/10 hover:border-rose-500/50 cursor-pointer shadow-md transition-all"
                >
                  <img
                    src={wp.thumbnail || wp.url}
                    alt={wp.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-3 flex flex-col justify-end">
                    <p className="text-xs font-bold text-white truncate">{wp.title}</p>
                    <p className="text-[10px] text-rose-300">★ {wp.rating_avg.toFixed(1)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 4. COLLECTIONS VIEW */}
      {activeSubTab === 'collections' && (
        <div className="vault-panel rounded-[14px] p-6 border border-white/10 space-y-6 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Bookmark className="w-5 h-5 text-indigo-400" />
                <span>Wallpaper Collections ({memberCollections.length})</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Custom moodboards and curated wallpaper collections created by {profileUser.name}.
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              {isOwner && (
                <>
                  <button
                    onClick={() => setIsCreatingCollection((prev) => !prev)}
                    className="vault-btn !h-8 px-3 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 border-indigo-500/40 flex items-center gap-1.5 cursor-pointer shadow-md"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isCreatingCollection ? 'Close Form' : 'New Collection'}</span>
                  </button>
                  <button
                    onClick={() => setIsCollectionsModalOpen(true)}
                    className="vault-btn !h-8 px-3 text-xs font-bold text-indigo-200 bg-indigo-500/15 border-indigo-500/30 hover:bg-indigo-500/25 flex items-center gap-1.5 cursor-pointer"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    <span>Collection Studio</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Inline New Collection Creation Form */}
          {isCreatingCollection && isOwner && (
            <div className="p-4 rounded-[12px] bg-indigo-950/30 border border-indigo-500/30 space-y-3 animate-in fade-in duration-150">
              <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-300 flex items-center gap-1.5">
                <FolderPlus className="w-3.5 h-3.5" />
                <span>Create New Wallpaper Collection</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Collection Name *
                  </label>
                  <input
                    type="text"
                    value={newColName}
                    onChange={(e) => setNewColName(e.target.value)}
                    placeholder="e.g. Cyberpunk Aesthetics 4K"
                    className="w-full rounded-[8px] bg-black/50 border border-white/15 px-3 py-2 text-xs text-white focus:outline-hidden focus:border-indigo-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Privacy Setting
                  </label>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setNewColIsPublic(true)}
                      className={`px-3 py-1.5 rounded-[6px] text-xs font-semibold flex items-center gap-1.5 cursor-pointer border ${
                        newColIsPublic
                          ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                          : 'bg-black/30 text-slate-400 border-white/10'
                      }`}
                    >
                      <Globe className="w-3 h-3" /> Public
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewColIsPublic(false)}
                      className={`px-3 py-1.5 rounded-[6px] text-xs font-semibold flex items-center gap-1.5 cursor-pointer border ${
                        !newColIsPublic
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                          : 'bg-black/30 text-slate-400 border-white/10'
                      }`}
                    >
                      <Lock className="w-3 h-3" /> Private (Only You)
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  value={newColDesc}
                  onChange={(e) => setNewColDesc(e.target.value)}
                  placeholder="Short description of what this collection contains..."
                  className="w-full rounded-[8px] bg-black/50 border border-white/15 px-3 py-2 text-xs text-white focus:outline-hidden focus:border-indigo-400"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsCreatingCollection(false)}
                  className="vault-btn !h-8 px-3 text-xs font-medium text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!newColName.trim()) {
                      showToast({
                        type: 'error',
                        title: 'Name Required',
                        message: 'Please enter a name for the collection.',
                      });
                      return;
                    }
                    createCollection(newColName.trim(), newColDesc.trim(), newColIsPublic);
                    setNewColName('');
                    setNewColDesc('');
                    setIsCreatingCollection(false);
                  }}
                  className="vault-btn !h-8 px-4 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 border-indigo-400/50 cursor-pointer"
                >
                  Save Collection
                </button>
              </div>
            </div>
          )}

          {/* Collections Grid */}
          {memberCollections.length === 0 ? (
            <div className="py-16 text-center border border-dashed border-white/10 rounded-[12px] space-y-3">
              <Bookmark className="w-10 h-10 mx-auto text-indigo-400/50" />
              <p className="text-sm font-semibold text-white">No collections found.</p>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Create collections to save, curate, and share wallpaper sets with the community.
              </p>
              {isOwner && (
                <button
                  onClick={() => setIsCreatingCollection(true)}
                  className="vault-btn !h-9 text-xs font-bold text-indigo-200 bg-indigo-500/20 border-indigo-500/40 hover:bg-indigo-500/30 inline-flex items-center gap-2 cursor-pointer mt-2"
                >
                  <Plus className="w-4 h-4 text-indigo-400" />
                  <span>Create Your First Collection</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {memberCollections.map((col) => {
                const previewWallpapers = (col.wallpaper_ids || [])
                  .map((id) => wallpapers.find((w) => w.id === id))
                  .filter(Boolean) as Wallpaper[];
                const directItems = col.items || [];
                const previewThumbs = previewWallpapers.map((w) => w.thumbnail || w.url).slice(0, 4);
                if (previewThumbs.length === 0 && directItems.length > 0) {
                  previewThumbs.push(...directItems.map((it) => it.thumbnail || it.url).slice(0, 4));
                }

                const totalCount = Math.max(col.wallpaper_ids?.length || 0, col.items?.length || 0);

                return (
                  <div
                    key={col.id}
                    className="group rounded-[14px] overflow-hidden bg-white/[0.02] hover:bg-white/[0.04] border border-white/10 hover:border-indigo-500/40 shadow-lg transition-all flex flex-col justify-between"
                  >
                    <div className="space-y-3 p-4">
                      {/* Thumbnail Mosaic Container */}
                      <div
                        onClick={() => setIsCollectionsModalOpen(true)}
                        className="aspect-video w-full rounded-[10px] overflow-hidden bg-slate-900 border border-white/10 relative cursor-pointer"
                      >
                        {previewThumbs.length >= 4 ? (
                          <div className="grid grid-cols-2 grid-rows-2 w-full h-full gap-0.5">
                            {previewThumbs.map((src, i) => (
                              <img key={i} src={src} alt="" className="w-full h-full object-cover" />
                            ))}
                          </div>
                        ) : previewThumbs.length > 0 ? (
                          <img
                            src={col.cover_image || previewThumbs[0]}
                            alt={col.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-slate-600 gap-1.5">
                            <Bookmark className="w-8 h-8 text-slate-600" />
                            <span className="text-xs font-semibold">Empty Collection</span>
                          </div>
                        )}

                        {/* Privacy Badge */}
                        <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded text-[10px] font-bold bg-black/75 backdrop-blur-xs text-white border border-white/20 flex items-center gap-1">
                          {col.is_public !== false ? (
                            <>
                              <Globe className="w-3 h-3 text-cyan-300" /> Public
                            </>
                          ) : (
                            <>
                              <Lock className="w-3 h-3 text-amber-300" /> Private
                            </>
                          )}
                        </div>

                        {/* Item count chip */}
                        <div className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-black/75 backdrop-blur-xs text-indigo-300 border border-indigo-500/30 flex items-center gap-1">
                          <Layers className="w-3 h-3" />
                          <span>{totalCount} wallpapers</span>
                        </div>
                      </div>

                      {/* Info & Description */}
                      <div>
                        <h4
                          onClick={() => setIsCollectionsModalOpen(true)}
                          className="text-base font-bold text-white group-hover:text-indigo-300 cursor-pointer transition-colors truncate"
                        >
                          {col.name}
                        </h4>
                        <p className="text-xs text-slate-400 mt-1 line-clamp-2 min-h-[32px]">
                          {col.description || 'No description provided.'}
                        </p>
                        <p className="text-[10px] text-slate-500 mt-2">
                          Created {new Date(col.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    {/* Bottom Action Bar */}
                    <div className="px-4 py-3 border-t border-white/10 bg-black/20 flex items-center justify-between gap-2">
                      <button
                        onClick={() => setIsCollectionsModalOpen(true)}
                        className="vault-btn !h-8 text-xs font-semibold text-indigo-300 bg-indigo-500/10 hover:bg-indigo-500/20 border-indigo-500/30 flex items-center gap-1.5 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>View Items</span>
                      </button>

                      {isOwner && (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => toggleCollectionPrivacy(col.id)}
                            className="p-1.5 rounded-[6px] hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
                            title={col.is_public ? 'Make Private' : 'Make Public'}
                          >
                            {col.is_public ? (
                              <Globe className="w-4 h-4 text-cyan-400" />
                            ) : (
                              <Lock className="w-4 h-4 text-amber-400" />
                            )}
                          </button>
                          <button
                            onClick={() => {
                              if (window.confirm(`Delete collection "${col.name}"?`)) {
                                deleteCollection(col.id);
                              }
                            }}
                            className="p-1.5 rounded-[6px] hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                            title="Delete Collection"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 5. CLUBHOUSE VIEW */}
      {activeSubTab === 'clubhouse' && (
        <div className="vault-panel rounded-[14px] p-6 border border-white/10 space-y-4 shadow-xl">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <MessagesSquare className="w-5 h-5 text-indigo-400" />
            <span>Clubhouse Discussions &amp; Replies</span>
          </h3>

          <div className="space-y-3">
            {memberThreads.map((t) => (
              <div
                key={t.id}
                onClick={() => {
                  setActiveRoomId(t.room_id || 'lobby');
                  setActiveThreadId(t.id);
                  setActiveTab('clubhouse');
                }}
                className="p-4 rounded-[10px] bg-white/[0.02] hover:bg-white/[0.05] border border-white/10 hover:border-indigo-500/40 flex items-center justify-between gap-3 cursor-pointer transition-all"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                      Topic Created
                    </span>
                    <h4 className="text-sm font-bold text-white truncate">{t.title}</h4>
                  </div>
                  <p className="text-xs text-slate-300 mt-1 line-clamp-1">{t.posts?.[0]?.content || t.title}</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Room: {t.room_id || 'Lobby'} • {new Date(t.created_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-400 shrink-0">
                  <span>{t.posts?.length || t.replies_count || 0} replies</span>
                  <ChevronRight className="w-4 h-4 text-slate-500" />
                </div>
              </div>
            ))}

            {memberReplies.map(({ thread, post }) => (
              <div
                key={post.id}
                onClick={() => {
                  setActiveRoomId(thread.room_id || 'lobby');
                  setActiveThreadId(thread.id);
                  setActiveTab('clubhouse');
                }}
                className="p-4 rounded-[10px] bg-white/[0.02] hover:bg-white/[0.05] border border-white/10 hover:border-purple-500/40 flex items-center justify-between gap-3 cursor-pointer transition-all"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                      Reply in
                    </span>
                    <h4 className="text-sm font-bold text-white truncate">{thread.title}</h4>
                  </div>
                  <p className="text-xs text-slate-300 mt-1 line-clamp-2 italic bg-black/30 p-2 rounded">
                    &quot;{post.content}&quot;
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Replied on {new Date(post.created_at).toLocaleDateString()}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. AI STUDIO VIEW */}
      {activeSubTab === 'ai_studio' && (
        <div className="vault-panel rounded-[14px] p-6 border border-white/10 space-y-4 shadow-xl">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-purple-400" />
              <span>AI Wallpaper Studio Gallery ({memberAiWallpapers.length})</span>
            </h3>
            {isOwner && isAiOnlyMode && (
              <button
                onClick={() => setIsAiStudioOpen(true)}
                className="vault-btn !h-8 text-xs font-bold text-purple-300 bg-purple-500/15 border-purple-500/30 flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Open AI Studio</span>
              </button>
            )}
          </div>

          {memberAiWallpapers.length === 0 ? (
            <div className="py-14 text-center border border-dashed border-white/10 rounded-[12px] space-y-3">
              <Sparkles className="w-10 h-10 mx-auto text-purple-400/50" />
              <p className="text-sm font-semibold text-white">No AI Wallpaper Studio creations found for this member.</p>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Only wallpapers generated using our AI Wallpaper Studio (Gemini powered) appear here.
              </p>
              {isOwner && isAiOnlyMode && (
                <button
                  onClick={() => setIsAiStudioOpen(true)}
                  className="vault-btn !h-9 text-xs font-bold text-purple-200 bg-purple-500/20 border-purple-500/40 hover:bg-purple-500/30 inline-flex items-center gap-2 cursor-pointer mt-2"
                >
                  <Sparkles className="w-4 h-4 text-purple-400" />
                  <span>Launch AI Wallpaper Studio</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {memberAiWallpapers.map((wp) => (
                <div
                  key={wp.id}
                  onClick={() => setSelectedWallpaper(wp)}
                  className="group relative aspect-video rounded-[10px] overflow-hidden bg-slate-900 border border-purple-500/30 hover:border-purple-400 cursor-pointer shadow-md transition-all"
                >
                  <img
                    src={wp.thumbnail || wp.url}
                    alt={wp.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                  <div className="absolute top-2 right-2 px-1.5 py-0.5 rounded text-[9px] font-bold bg-purple-500/30 text-purple-200 border border-purple-500/40 backdrop-blur-xs flex items-center gap-1">
                    <Sparkles className="w-2.5 h-2.5" /> AI
                  </div>
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-3 flex flex-col justify-end">
                    <p className="text-xs font-bold text-white truncate">{wp.title}</p>
                    <p className="text-[10px] text-purple-200">{wp.resolution_tier} • Gemini AI</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 7. SETTINGS VIEW (Replaces old popup settings) */}
      {activeSubTab === 'settings' && isOwner && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Box 1: Bio & Community Forum Signature */}
          <div className="vault-panel rounded-[14px] p-6 border border-white/10 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Edit3 className="w-4 h-4 text-cyan-400" />
              <span>Bio &amp; Community Signature</span>
            </h3>

            <form onSubmit={handleSaveBio} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Profile Bio
                </label>
                <textarea
                  value={bioInput}
                  onChange={(e) => setBioInput(e.target.value)}
                  placeholder="Share a few words about your setup, aesthetic tastes, or battlestation..."
                  rows={3}
                  className="w-full rounded-[8px] bg-black/40 border border-white/15 px-3 py-2 text-xs text-white focus:outline-hidden focus:border-[#0A84FF]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Hardware Setup &amp; Design Tools (Public Creator Portfolio)
                </label>
                <input
                  type="text"
                  value={setupGearInput}
                  onChange={(e) => setSetupGearInput(e.target.value)}
                  placeholder="e.g. Designs 8K ultrawide backgrounds using Blender & Octane on Mac Studio"
                  className="w-full rounded-[8px] bg-black/40 border border-white/15 px-3 py-2 text-xs text-white focus:outline-hidden focus:border-[#0A84FF]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Forum Signature Line
                </label>
                <input
                  type="text"
                  value={signatureInput}
                  onChange={(e) => setSignatureInput(e.target.value)}
                  placeholder="e.g. Dell Alienware 34' QD-OLED • Custom Mech Keyboard"
                  className="w-full rounded-[8px] bg-black/40 border border-white/15 px-3 py-2 text-xs text-white focus:outline-hidden focus:border-[#0A84FF]"
                />
              </div>

              <button
                type="submit"
                className="vault-btn !h-9 text-xs font-bold text-white bg-[#0A84FF] hover:bg-[#0077ED] px-4 flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                {isBioSaved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                <span>{isBioSaved ? 'Saved to Portfolio!' : 'Save Bio, Tools & Signature'}</span>
              </button>
            </form>
          </div>

          {/* Box 2: Account Password */}
          <div className="vault-panel rounded-[14px] p-6 border border-white/10 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-400" />
              <span>Change Account Password</span>
            </h3>

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-[8px] bg-black/40 border border-white/15 px-3 py-2 text-xs text-white focus:outline-hidden focus:border-[#0A84FF]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="w-full rounded-[8px] bg-black/40 border border-white/15 px-3 py-2 text-xs text-white focus:outline-hidden focus:border-[#0A84FF]"
                />
              </div>

              <button
                type="submit"
                disabled={isPasswordUpdating}
                className="vault-btn !h-9 text-xs font-bold text-amber-300 bg-amber-500/15 border-amber-500/30 hover:bg-amber-500/25 px-4 flex items-center gap-1.5 cursor-pointer shadow-md disabled:opacity-50"
              >
                {passwordSuccess ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Lock className="w-3.5 h-3.5" />}
                <span>{passwordSuccess ? 'Password Updated!' : isPasswordUpdating ? 'Updating...' : 'Update Password'}</span>
              </button>
            </form>
          </div>

          {/* Box 3: Preferred Default Homepage Filters */}
          <div className="vault-panel rounded-[14px] p-6 border border-white/10 space-y-4 shadow-xl md:col-span-2">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#409CFF]" />
                <span>Default Homepage Filter Preferences</span>
              </h3>
              <button
                onClick={() => setIsDefaultFiltersModalOpen(true)}
                className="vault-btn !h-8 text-xs font-semibold text-cyan-300 bg-cyan-500/10 border-cyan-500/30"
              >
                Configure Defaults
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Current defaults: Category:{' '}
              <strong className="text-white">
                {defaultFilters.categoryId === 'all'
                  ? 'All Categories'
                  : ALL_CATEGORIES_FLAT.find((c) => c.id === defaultFilters.categoryId)?.name || defaultFilters.categoryId}
              </strong>
              , Orientation: <strong className="text-white">{defaultFilters.orientation}</strong>, Resolution:{' '}
              <strong className="text-white">{defaultFilters.resolution}</strong>, Sort Mode:{' '}
              <strong className="text-white">{defaultFilters.sortOption}</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Modal: Change Avatar */}
      {isEditingAvatar && (
        <div className="fixed inset-0 z-50 overflow-y-auto vault-modal-backdrop flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="fixed inset-0 -z-10" onClick={() => setIsEditingAvatar(false)} />
          <div className="relative w-full max-w-lg vault-panel rounded-[12px] p-6 border border-white/15 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Camera className="w-4 h-4 text-cyan-400" />
                <span>Change Profile Avatar</span>
              </h3>
              <button
                onClick={() => setIsEditingAvatar(false)}
                className="text-slate-400 hover:text-white text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Avatar Tab switch */}
            <div className="grid grid-cols-3 p-0.5 rounded-[8px] bg-black/40 border border-white/15">
              <button
                type="button"
                onClick={() => setAvatarTab('upload')}
                className={`py-1.5 text-xs font-semibold rounded-[6px] transition-colors cursor-pointer ${
                  avatarTab === 'upload' ? 'bg-[#0A84FF] text-white font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Upload File
              </button>
              <button
                type="button"
                onClick={() => setAvatarTab('url')}
                className={`py-1.5 text-xs font-semibold rounded-[6px] transition-colors cursor-pointer ${
                  avatarTab === 'url' ? 'bg-[#0A84FF] text-white font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Direct URL
              </button>
              <button
                type="button"
                onClick={() => setAvatarTab('presets')}
                className={`py-1.5 text-xs font-semibold rounded-[6px] transition-colors cursor-pointer ${
                  avatarTab === 'presets' ? 'bg-[#0A84FF] text-white font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Presets
              </button>
            </div>

            {/* Tab content */}
            {avatarTab === 'upload' && (
              <div className="space-y-3">
                <label className="block p-6 rounded-[10px] border-2 border-dashed border-white/20 hover:border-[#0A84FF] bg-white/[0.02] text-center cursor-pointer transition-colors">
                  <Upload className="w-6 h-6 mx-auto text-[#409CFF] mb-2" />
                  <span className="text-xs font-bold text-white block">Click to upload image</span>
                  <span className="text-[11px] text-slate-400 block mt-1">PNG, JPG, or WEBP (Max 10MB)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarFileUpload}
                    className="hidden"
                  />
                </label>
                {avatarPreview && (
                  <div className="flex items-center gap-3 p-2 rounded-[8px] bg-white/5 border border-white/10">
                    <img src={avatarPreview} alt="Preview" className="w-12 h-12 rounded-full object-cover" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-white">Preview Ready</p>
                      <p className="text-[10px] text-slate-400">Cropped to standard circular profile ratio</p>
                    </div>
                    <button
                      onClick={() => handleApplyAvatar()}
                      className="vault-btn !h-8 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 px-3 cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                )}
              </div>
            )}

            {avatarTab === 'url' && (
              <div className="space-y-3">
                <input
                  type="url"
                  value={avatarUrlInput}
                  onChange={(e) => setAvatarUrlInput(e.target.value)}
                  placeholder="https://example.com/avatar.jpg"
                  className="w-full rounded-[8px] bg-black/40 border border-white/15 px-3 py-2 text-xs text-white focus:outline-hidden focus:border-[#0A84FF]"
                />
                <button
                  onClick={() => handleApplyAvatar()}
                  className="w-full vault-btn !h-9 text-xs font-bold text-white bg-[#0A84FF] hover:bg-[#0077ED] cursor-pointer"
                >
                  Apply Avatar URL
                </button>
              </div>
            )}

            {avatarTab === 'presets' && (
              <div className="grid grid-cols-4 gap-2">
                {PRESET_AVATARS.map((p) => (
                  <button
                    key={p.url}
                    onClick={() => handleApplyAvatar(p.url)}
                    className="group flex flex-col items-center gap-1 p-2 rounded-[8px] bg-white/[0.02] hover:bg-white/[0.08] border border-white/10 hover:border-cyan-400 cursor-pointer transition-all"
                  >
                    <img src={p.url} alt={p.label} className="w-12 h-12 rounded-full object-cover" />
                    <span className="text-[10px] text-slate-300 truncate w-full text-center">{p.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Change Banner */}
      {isEditingBanner && (
        <div className="fixed inset-0 z-50 overflow-y-auto vault-modal-backdrop flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="fixed inset-0 -z-10" onClick={() => setIsEditingBanner(false)} />
          <div className="relative w-full max-w-xl vault-panel rounded-[12px] p-6 border border-white/15 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Camera className="w-4 h-4 text-cyan-400" />
                <span>Change Profile Header Banner</span>
              </h3>
              <button
                onClick={() => setIsEditingBanner(false)}
                className="text-slate-400 hover:text-white text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Banner Tab switch */}
            <div className="grid grid-cols-3 p-0.5 rounded-[8px] bg-black/40 border border-white/15">
              <button
                type="button"
                onClick={() => setBannerTab('upload')}
                className={`py-1.5 text-xs font-semibold rounded-[6px] transition-colors cursor-pointer ${
                  bannerTab === 'upload' ? 'bg-[#0A84FF] text-white font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Upload File
              </button>
              <button
                type="button"
                onClick={() => setBannerTab('url')}
                className={`py-1.5 text-xs font-semibold rounded-[6px] transition-colors cursor-pointer ${
                  bannerTab === 'url' ? 'bg-[#0A84FF] text-white font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Direct URL
              </button>
              <button
                type="button"
                onClick={() => setBannerTab('presets')}
                className={`py-1.5 text-xs font-semibold rounded-[6px] transition-colors cursor-pointer ${
                  bannerTab === 'presets' ? 'bg-[#0A84FF] text-white font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Presets
              </button>
            </div>

            {/* Tab content */}
            {bannerTab === 'upload' && (
              <div className="space-y-3">
                <label className="block p-6 rounded-[10px] border-2 border-dashed border-white/20 hover:border-[#0A84FF] bg-white/[0.02] text-center cursor-pointer transition-colors">
                  <Upload className="w-6 h-6 mx-auto text-[#409CFF] mb-2" />
                  <span className="text-xs font-bold text-white block">Upload custom header banner</span>
                  <span className="text-[11px] text-slate-400 block mt-1">Recommended ratio: 16:9 or 32:9 (PNG, JPG, WEBP)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleBannerFileUpload}
                    className="hidden"
                  />
                </label>
                {bannerPreview && (
                  <div className="space-y-2">
                    <img src={bannerPreview} alt="Banner Preview" className="w-full h-24 object-cover rounded-[8px] border border-white/10" />
                    <button
                      onClick={() => handleApplyBanner()}
                      className="w-full vault-btn !h-9 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 cursor-pointer"
                    >
                      Apply Banner
                    </button>
                  </div>
                )}
              </div>
            )}

            {bannerTab === 'url' && (
              <div className="space-y-3">
                <input
                  type="url"
                  value={bannerUrlInput}
                  onChange={(e) => setBannerUrlInput(e.target.value)}
                  placeholder="https://example.com/banner.jpg"
                  className="w-full rounded-[8px] bg-black/40 border border-white/15 px-3 py-2 text-xs text-white focus:outline-hidden focus:border-[#0A84FF]"
                />
                <button
                  onClick={() => handleApplyBanner()}
                  className="w-full vault-btn !h-9 text-xs font-bold text-white bg-[#0A84FF] hover:bg-[#0077ED] cursor-pointer"
                >
                  Apply Banner URL
                </button>
              </div>
            )}

            {bannerTab === 'presets' && (
              <div className="grid grid-cols-2 gap-2.5">
                {PRESET_BANNERS.map((b) => (
                  <button
                    key={b.url}
                    onClick={() => handleApplyBanner(b.url)}
                    className="group text-left rounded-[8px] overflow-hidden border border-white/10 hover:border-cyan-400 cursor-pointer transition-all bg-black/30"
                  >
                    <img src={b.url} alt={b.label} className="w-full h-16 object-cover" />
                    <p className="p-1.5 text-[11px] font-bold text-slate-200 truncate">{b.label}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
