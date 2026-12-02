import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  X,
  User,
  ShieldCheck,
  Heart,
  MessagesSquare,
  Check,
  LogOut,
  SlidersHorizontal,
  Lock,
  Camera,
  Upload,
  Link as LinkIcon,
  Sparkles,
  RotateCcw,
  Sun,
  Moon,
  Contrast,
} from 'lucide-react';
import { ALL_CATEGORIES_FLAT } from '../data/categoriesData';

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

export const UserProfileModal: React.FC = () => {
  const {
    currentUser,
    isProfileModalOpen,
    setIsProfileModalOpen,
    updateProfileSignature,
    updateProfileAvatar,
    logout,
    wallpapers,
    setSelectedWallpaper,
    defaultFilters,
    setIsDefaultFiltersModalOpen,
    theme,
    setTheme,
    showToast,
    isAgeVerified,
  } = useApp();

  const [signature, setSignature] = useState(currentUser?.forum_signature || '');
  const [isSaved, setIsSaved] = useState(false);
  const [newAdminPass, setNewAdminPass] = useState('');
  const [isPassSaved, setIsPassSaved] = useState(false);

  // Custom Avatar state (open by default so users immediately see avatar controls)
  const [isEditingAvatar, setIsEditingAvatar] = useState(true);
  const [avatarTab, setAvatarTab] = useState<'upload' | 'url' | 'presets'>('upload');
  const [avatarUrlInput, setAvatarUrlInput] = useState('');
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  if (!isProfileModalOpen || !currentUser) return null;

  const handleSaveSignature = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfileSignature(signature);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2500);
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminPass.trim() || newAdminPass.length < 6) {
      showToast({
        type: 'error',
        title: 'Password too short',
        message: 'Admin password must be at least 6 characters long.',
      });
      return;
    }
    localStorage.setItem('mywp_admin_pass', newAdminPass.trim());
    setIsPassSaved(true);
    setNewAdminPass('');
    showToast({
      type: 'success',
      title: 'Admin Password Saved',
      message: 'Your administrator password has been updated.',
    });
    setTimeout(() => setIsPassSaved(false), 2500);
  };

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
        // Create crisp square thumbnail for avatar (256x256)
        const canvas = document.createElement('canvas');
        const size = 256;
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

        const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
        setAvatarPreview(dataUrl);

        // Persist avatar to server local storage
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
      img.onerror = () => {
        showToast({
          type: 'error',
          title: 'Image Load Error',
          message: 'Could not decode image file.',
        });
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

  const handleResetToDefault = () => {
    const defaultAvatar = currentUser.role === 'admin'
      ? 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80'
      : 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80';
    updateProfileAvatar(defaultAvatar);
    setAvatarPreview(null);
    setIsEditingAvatar(false);
  };

  const favoriteWallpapers = wallpapers.filter((w) => currentUser.favorites.includes(w.id));

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto vault-modal-backdrop flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="fixed inset-0 -z-10" onClick={() => setIsProfileModalOpen(false)} />

      <div className="relative w-full max-w-2xl vault-panel rounded-[10px] p-6 sm:p-8 shadow-2xl space-y-6 text-[#F5F5F7]">
        <button
          onClick={() => setIsProfileModalOpen(false)}
          className="vault-btn !h-8 !w-8 !p-0 absolute top-4 right-4"
          title="Close profile"
        >
          <X className="w-4 h-4" />
        </button>

        {/* User Profile Header with Interactive Avatar */}
        <div className="flex items-center gap-4 pb-5 border-b border-white/10">
          <div className="relative group shrink-0">
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-16 h-16 rounded-[12px] object-cover border-2 border-white/20 shadow-md transition-all group-hover:border-[#0A84FF]"
            />
            <button
              type="button"
              onClick={() => setIsEditingAvatar(!isEditingAvatar)}
              className="absolute inset-0 bg-black/65 rounded-[12px] opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white cursor-pointer"
              title="Change Profile Avatar"
            >
              <Camera className="w-5 h-5 text-[#409CFF]" />
              <span className="text-[9px] font-bold mt-0.5 uppercase tracking-wider">Change</span>
            </button>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-bold text-white truncate">
                {currentUser.name}
              </h2>
              <span className="text-xs font-mono text-slate-300">
                {currentUser.username}
              </span>
              {currentUser.role === 'admin' ? (
                <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-[6px] text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  <ShieldCheck className="w-3 h-3" /> Founder &amp; Admin
                </span>
              ) : (
                <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-[6px] text-[10px] font-bold bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30">
                  <User className="w-3 h-3" /> Club Member
                </span>
              )}
              <button
                type="button"
                onClick={() => setIsEditingAvatar(!isEditingAvatar)}
                className="vault-btn !h-6.5 !px-2.5 text-[11px] text-[#409CFF] flex items-center gap-1.5 ml-auto hover:text-white"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{isEditingAvatar ? 'Close Editor' : 'Custom Avatar'}</span>
              </button>
            </div>

            <p className="text-xs text-slate-300 mt-1.5 flex items-center gap-3 flex-wrap">
              <span>Posts: <strong className="text-white">{currentUser.forum_post_count}</strong></span>
              <span>•</span>
              <span>Favourites: <strong className="text-white">{currentUser.favorites.length}</strong></span>
              <span>•</span>
              <span>18+ NSFW: <strong className="text-white">{(currentUser.age_verified || isAgeVerified) ? 'Verified' : 'Unverified'}</strong></span>
            </p>
          </div>
        </div>

        {/* Custom Avatar Customizer Panel */}
        {isEditingAvatar && (
          <div className="p-4 sm:p-5 rounded-[10px] vault-card border border-[#0A84FF]/30 bg-[#070D1B]/95 space-y-4 animate-in slide-in-from-top-2 duration-200">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Camera className="w-4 h-4 text-[#409CFF]" />
                <span className="text-xs font-bold uppercase tracking-wider text-white">
                  Choose Custom Profile Avatar
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setAvatarTab('upload')}
                  className={`vault-btn !h-7 !px-2.5 text-[11px] ${avatarTab === 'upload' ? 'vault-btn-active' : ''}`}
                >
                  <Upload className="w-3 h-3" />
                  <span>Upload Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAvatarTab('url')}
                  className={`vault-btn !h-7 !px-2.5 text-[11px] ${avatarTab === 'url' ? 'vault-btn-active' : ''}`}
                >
                  <LinkIcon className="w-3 h-3" />
                  <span>Image URL</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAvatarTab('presets')}
                  className={`vault-btn !h-7 !px-2.5 text-[11px] ${avatarTab === 'presets' ? 'vault-btn-active' : ''}`}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Club Presets</span>
                </button>
              </div>
            </div>

            {/* TAB 1: UPLOAD PHOTO */}
            {avatarTab === 'upload' && (
              <div className="space-y-3">
                <label className="border border-dashed border-[#3A3A3C] hover:border-[#0A84FF] rounded-[10px] p-5 flex flex-col items-center justify-center text-center cursor-pointer transition-colors bg-black/30 group">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarFileUpload}
                    className="hidden"
                  />
                  <Upload className="w-6 h-6 text-slate-400 group-hover:text-[#409CFF] transition-colors mb-1.5" />
                  <span className="text-xs font-semibold text-white">
                    Click to browse your photos or drop an image file
                  </span>
                  <span className="text-[10px] text-slate-400 mt-1">
                    PNG, JPG, WEBP, or GIF up to 8MB. Automatically square-cropped and optimized.
                  </span>
                </label>
              </div>
            )}

            {/* TAB 2: IMAGE URL */}
            {avatarTab === 'url' && (
              <div className="space-y-2">
                <label className="text-[11px] font-semibold text-slate-300 block">
                  Paste Direct Web Image URL:
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={avatarUrlInput}
                    onChange={(e) => {
                      setAvatarUrlInput(e.target.value);
                      setAvatarPreview(e.target.value.trim() || null);
                    }}
                    placeholder="https://images.unsplash.com/... or Discord avatar link"
                    className="vault-input flex-1 px-3 py-1.5 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleApplyAvatar(avatarUrlInput.trim())}
                    disabled={!avatarUrlInput.trim()}
                    className="vault-btn-primary !h-8 text-xs shrink-0 disabled:opacity-50"
                  >
                    Apply URL
                  </button>
                </div>
              </div>
            )}

            {/* TAB 3: CLUB PRESETS */}
            {avatarTab === 'presets' && (
              <div className="space-y-2.5">
                <span className="text-[11px] font-semibold text-slate-300 block">
                  Select a Curated Club Member Avatar (1-Click Apply):
                </span>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                  {PRESET_AVATARS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => {
                        setAvatarPreview(preset.url);
                        handleApplyAvatar(preset.url);
                      }}
                      className={`relative aspect-square rounded-[8px] overflow-hidden border-2 transition-all cursor-pointer ${
                        currentUser.avatar === preset.url
                          ? 'border-[#0A84FF] scale-105 shadow-md shadow-[#0A84FF]/30'
                          : 'border-white/10 hover:border-white/40'
                      }`}
                      title={preset.label}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        className="w-full h-full object-cover"
                      />
                      {currentUser.avatar === preset.url && (
                        <div className="absolute top-1 right-1 w-3.5 h-3.5 rounded-full bg-[#0A84FF] text-white flex items-center justify-center text-[9px] font-bold shadow">
                          ✓
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Live Preview & Confirm */}
            {avatarPreview && avatarTab !== 'presets' && (
              <div className="flex items-center justify-between p-3 rounded-[8px] bg-black/50 border border-white/15">
                <div className="flex items-center gap-3">
                  <img
                    src={avatarPreview}
                    alt="New avatar preview"
                    className="w-12 h-12 rounded-[10px] object-cover border-2 border-emerald-400/50 shadow"
                    onError={() => {
                      showToast({
                        type: 'error',
                        title: 'Invalid Image',
                        message: 'The preview image could not be loaded. Please check the URL.',
                      });
                      setAvatarPreview(null);
                    }}
                  />
                  <div>
                    <span className="text-xs font-bold text-white block">
                      New Avatar Ready
                    </span>
                    <span className="text-[10px] text-emerald-400">
                      Click Save to apply across all forum posts &amp; collections
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarPreview(null);
                      setAvatarUrlInput('');
                    }}
                    className="vault-btn !h-8 !px-2.5 text-xs text-slate-400"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyAvatar()}
                    className="vault-btn-primary !h-8 !px-3.5 text-xs !bg-emerald-600 hover:!bg-emerald-500 font-semibold"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Save Avatar</span>
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-1 border-t border-white/10 text-xs">
              <button
                type="button"
                onClick={handleResetToDefault}
                className="text-slate-400 hover:text-white flex items-center gap-1.5 text-[11px]"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset to Default Avatar</span>
              </button>
              <button
                type="button"
                onClick={() => setIsEditingAvatar(false)}
                className="text-slate-400 hover:text-white text-[11px]"
              >
                Close Editor
              </button>
            </div>
          </div>
        )}

        {/* Forum Signature Editor */}
        <form onSubmit={handleSaveSignature} className="p-4 rounded-[10px] vault-card space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
              <MessagesSquare className="w-3.5 h-3.5 text-[#409CFF]" />
              Clubhouse Forum Signature
            </label>
            <span className="text-[10px] text-slate-400 font-mono">
              Displayed under your posts
            </span>
          </div>
          <input
            type="text"
            value={signature}
            onChange={(e) => setSignature(e.target.value)}
            placeholder="e.g. Dual 4K OLED • RTX 4090 • Minimalist dark setup"
            className="vault-input w-full px-3.5 py-2 text-xs text-white"
          />
          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-slate-300 italic truncate max-w-sm">
              Preview: "{signature || 'No signature set'}"
            </span>
            <button
              type="submit"
              className="vault-btn-primary !h-8 text-xs"
            >
              {isSaved ? <Check className="w-3.5 h-3.5" /> : null}
              <span>{isSaved ? 'Saved!' : 'Save Signature'}</span>
            </button>
          </div>
        </form>

        {/* Admin Security: Change Password */}
        {currentUser.role === 'admin' && (
          <form onSubmit={handleChangePassword} className="p-4 rounded-[10px] vault-card space-y-2 border border-emerald-500/20 bg-emerald-950/10">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
                Admin Account Password
              </label>
              <span className="text-[10px] text-slate-400 font-mono">
                Private to founder
              </span>
            </div>
            <p className="text-xs text-slate-300">
              Set a secure password for your administrator account (<span className="text-white font-mono">{currentUser.email || 'rtuckwell@gmail.com'}</span>).
            </p>
            <div className="flex items-center gap-2 pt-1">
              <input
                type="password"
                value={newAdminPass}
                onChange={(e) => setNewAdminPass(e.target.value)}
                placeholder="Enter new admin password"
                className="vault-input flex-1 px-3.5 py-1.5 text-xs text-white"
              />
              <button
                type="submit"
                className="vault-btn-primary !h-8 text-xs !bg-emerald-600 hover:!bg-emerald-500 shrink-0"
              >
                {isPassSaved ? <Check className="w-3.5 h-3.5" /> : null}
                <span>{isPassSaved ? 'Password Saved!' : 'Update Password'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Default Homepage Filters Preference */}
        <div className="p-4 rounded-[10px] vault-card space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#409CFF]" />
              Default Homepage Filters
            </label>
            <button
              type="button"
              onClick={() => {
                setIsProfileModalOpen(false);
                setIsDefaultFiltersModalOpen(true);
              }}
              className="vault-btn !h-7 text-[11px] text-[#409CFF] hover:text-white"
            >
              Configure defaults
            </button>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Your customized view applied automatically whenever you open or refresh the wallpapers gallery.
          </p>
          <div className="flex items-center gap-2 flex-wrap text-xs pt-0.5">
            <span className="px-2.5 py-1 rounded-[6px] bg-white/5 border border-white/10 font-mono text-[11px] text-white">
              Category: <strong className="text-[#409CFF]">{defaultFilters.categoryId === 'all' ? 'All Categories' : (ALL_CATEGORIES_FLAT.find((c) => c.id === defaultFilters.categoryId)?.name || defaultFilters.categoryId)}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-[6px] bg-white/5 border border-white/10 font-mono text-[11px] text-white">
              Orientation: <strong className="text-[#409CFF]">{defaultFilters.orientation}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-[6px] bg-white/5 border border-white/10 font-mono text-[11px] text-white">
              Resolution: <strong className="text-[#409CFF]">{defaultFilters.resolution}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-[6px] bg-white/5 border border-white/10 font-mono text-[11px] text-white">
              Sort: <strong className="text-amber-300">{defaultFilters.sortOption}</strong>
            </span>
            {defaultFilters.favoritesOnly && (
              <span className="px-2.5 py-1 rounded-[6px] bg-rose-500/20 border border-rose-500/30 font-mono text-[11px] text-rose-300 font-semibold">
                Favourites only
              </span>
            )}
          </div>
        </div>

        {/* Theme Appearance Setting */}
        <div className="p-4 rounded-[10px] vault-card space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
              {theme === 'dark' ? (
                <Moon className="w-3.5 h-3.5 text-[#409CFF]" />
              ) : theme === 'passive' ? (
                <Contrast className="w-3.5 h-3.5 text-sky-300" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-amber-500" />
              )}
              Theme Appearance
            </label>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
              theme === 'light'
                ? 'bg-amber-500/20 text-amber-600 border border-amber-500/30'
                : theme === 'passive'
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white border border-indigo-400/50'
                : 'bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30'
            }`}>
              {theme === 'light' ? 'Light Theme Active' : theme === 'passive' ? 'Passive Mode Active' : 'Dark Theme Active'}
            </span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Choose your preferred interface theme: sleek Dark obsidian, softly colourful Passive horizon mist, or crisp porcelain Light mode.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`p-3 rounded-[8px] flex items-center justify-between text-left transition-all cursor-pointer ${
                theme === 'dark'
                  ? 'bg-[#0A84FF]/25 border border-[#0A84FF]/50 shadow-md'
                  : 'bg-white/5 border border-white/10 hover:border-white/25'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-full bg-[#05070D] border border-white/20 flex items-center justify-center text-[#409CFF] shrink-0">
                  <Moon className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">Dark Theme</p>
                  <p className="text-[10px] text-slate-400 truncate">Deep obsidian &amp; cobalt</p>
                </div>
              </div>
              {theme === 'dark' && <Check className="w-4 h-4 text-[#409CFF] shrink-0" />}
            </button>

            <button
              type="button"
              onClick={() => setTheme('passive')}
              className={`p-3 rounded-[8px] flex items-center justify-between text-left transition-all cursor-pointer ${
                theme === 'passive'
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 border border-indigo-400 shadow-md text-white'
                  : 'bg-white/5 border border-white/10 hover:border-white/25'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-sky-300 via-indigo-300 to-teal-200 border border-indigo-400/60 flex items-center justify-center text-indigo-900 shrink-0">
                  <Contrast className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">Passive Mode</p>
                  <p className="text-[10px] text-slate-400 truncate">Soft colourful horizon mist</p>
                </div>
              </div>
              {theme === 'passive' && <Check className="w-4 h-4 text-white shrink-0" />}
            </button>

            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`p-3 rounded-[8px] flex items-center justify-between text-left transition-all cursor-pointer ${
                theme === 'light'
                  ? 'bg-white border border-slate-300 shadow-md text-slate-900'
                  : 'bg-white/5 border border-white/10 hover:border-white/25'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-full bg-slate-100 border border-slate-300 flex items-center justify-center text-amber-500 shrink-0">
                  <Sun className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">Light Theme</p>
                  <p className="text-[10px] text-slate-400 truncate">Crisp porcelain glass</p>
                </div>
              </div>
              {theme === 'light' && <Check className="w-4 h-4 text-amber-600 shrink-0" />}
            </button>
          </div>
        </div>

        {/* Saved Favourites Preview */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200 mb-2.5 flex items-center gap-1.5">
            <Heart className="w-3.5 h-3.5 text-rose-500" />
            Your Saved Favourites ({favoriteWallpapers.length})
          </h3>
          {favoriteWallpapers.length > 0 ? (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 max-h-52 overflow-y-auto pr-1">
              {favoriteWallpapers.map((wp) => (
                <div
                  key={wp.id}
                  onClick={() => {
                    setIsProfileModalOpen(false);
                    setSelectedWallpaper(wp);
                  }}
                  className="vault-card group relative aspect-[16/10] rounded-[8px] overflow-hidden cursor-pointer hover:border-[#64ACFF] transition-all"
                >
                  <img
                    src={wp.thumbnail}
                    alt={wp.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-1 text-center">
                    <span className="text-[10px] font-bold text-white leading-tight">
                      {wp.title}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 rounded-[10px] vault-card text-center text-xs text-slate-300">
              No saved favourites yet. Click the heart icon on any wallpaper to add it here.
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-4 border-t border-white/10">
          <button
            type="button"
            onClick={() => {
              logout();
              setIsProfileModalOpen(false);
            }}
            className="vault-btn-danger !h-8.5 text-xs"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Log out</span>
          </button>

          <button
            type="button"
            onClick={() => setIsProfileModalOpen(false)}
            className="vault-btn !h-8.5 text-xs"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
