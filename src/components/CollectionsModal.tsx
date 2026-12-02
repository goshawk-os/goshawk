import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { UserCollection, CollectionWallpaperItem } from '../types';
import {
  X,
  Bookmark,
  Plus,
  Trash2,
  MessagesSquare,
  Lock,
  Globe,
  Share2,
  ExternalLink,
  Download,
  Edit3,
  Check,
  Eye,
  Sparkles,
  Layers,
  Image as ImageIcon,
  Info,
} from 'lucide-react';
import { UnderMaintenancePage } from './UnderMaintenancePage';

export const CollectionsModal: React.FC = () => {
  const {
    isCollectionsModalOpen,
    setIsCollectionsModalOpen,
    collections,
    createCollection,
    updateCollection,
    deleteCollection,
    toggleCollectionPrivacy,
    removeWallpaperFromCollection,
    wallpapers,
    setSelectedWallpaper,
    setActiveTab,
    createThread,
    currentUser,
    showToast,
    isSectionUnderMaintenance,
  } = useApp();

  // Safe sanitized collections array
  const safeCollections: UserCollection[] = useMemo(() => {
    if (!Array.isArray(collections)) return [];
    return collections.filter(
      (c): c is UserCollection => Boolean(c && typeof c === 'object' && c.id && c.name)
    );
  }, [collections]);

  // Navigation & Filtering
  const [activeTabFilter, setActiveTabFilter] = useState<'my' | 'explore'>('my');
  const [privacyFilter, setPrivacyFilter] = useState<'all' | 'public' | 'private'>('all');
  const [selectedColId, setSelectedColId] = useState<string>('');

  // Keep selectedColId in sync with available collections
  useEffect(() => {
    if (safeCollections.length > 0) {
      if (!selectedColId || !safeCollections.some((c) => c.id === selectedColId)) {
        setSelectedColId(safeCollections[0].id);
      }
    }
  }, [safeCollections, selectedColId]);

  // Edit / Creation states
  const [isCreating, setIsCreating] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColDesc, setNewColDesc] = useState('');
  const [newColIsPublic, setNewColIsPublic] = useState(true);

  const [isEditing, setIsEditing] = useState(false);
  const [editColName, setEditColName] = useState('');
  const [editColDesc, setEditColDesc] = useState('');

  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  // Preview item inside collection
  const [previewItem, setPreviewItem] = useState<CollectionWallpaperItem | null>(null);

  // Filtered collections list
  const filteredCollections = safeCollections.filter((c) => {
    if (activeTabFilter === 'explore') {
      return Boolean(c.is_public);
    }
    // "my" collections tab
    if (privacyFilter === 'public') return Boolean(c.is_public);
    if (privacyFilter === 'private') return !c.is_public;
    return true;
  });

  const activeCollection: UserCollection | undefined =
    safeCollections.find((c) => c.id === selectedColId) || filteredCollections[0] || safeCollections[0];

  // Resolve items in active collection: combine rich items and legacy wallpaper_ids
  const resolvedItems: CollectionWallpaperItem[] = useMemo(() => {
    if (!activeCollection) return [];

    const list: CollectionWallpaperItem[] = [];
    const seenIds = new Set<string>();

    // 1. Primary rich items (contains external WallScan + Gallery items)
    if (Array.isArray(activeCollection.items)) {
      for (const it of activeCollection.items) {
        if (!it || typeof it !== 'object' || !it.id) continue;
        const itemId = String(it.id);
        if (!seenIds.has(itemId)) {
          seenIds.add(itemId);
          list.push({
            id: itemId,
            title: String(it.title || 'Wallpaper'),
            thumbnail: String(it.thumbnail || it.url || ''),
            url: String(it.url || it.thumbnail || ''),
            source: (it.source || 'Gallery') as any,
            source_url: it.source_url ? String(it.source_url) : undefined,
            width: typeof it.width === 'number' ? it.width : 3840,
            height: typeof it.height === 'number' ? it.height : 2160,
            resolution: String(it.resolution || (it.width && it.height ? `${it.width}×${it.height}` : '4K')),
            orientation: (it.orientation || 'Landscape') as any,
            author: it.author ? String(it.author) : undefined,
            is_external: Boolean(it.is_external),
            added_at: String(it.added_at || new Date().toISOString()),
          });
        }
      }
    }

    // 2. Legacy wallpaper_ids fallback from Gallery
    if (Array.isArray(activeCollection.wallpaper_ids)) {
      for (const wpId of activeCollection.wallpaper_ids) {
        if (!wpId) continue;
        const stringId = String(wpId);
        if (!seenIds.has(stringId)) {
          const wp = Array.isArray(wallpapers) ? wallpapers.find((w) => w && w.id === stringId) : undefined;
          if (wp) {
            seenIds.add(wp.id);
            list.push({
              id: wp.id,
              title: wp.title || 'Wallpaper',
              thumbnail: wp.thumbnail || wp.url || '',
              url: wp.url || wp.thumbnail || '',
              source: 'Gallery',
              width: wp.width || 3840,
              height: wp.height || 2160,
              resolution: `${wp.width || 3840}×${wp.height || 2160}`,
              orientation: wp.orientation || 'Landscape',
              author: wp.uploader_name || 'Bricktop',
              is_external: false,
              added_at: wp.created_at || new Date().toISOString(),
            });
          }
        }
      }
    }

    return list;
  }, [activeCollection, wallpapers]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) return;

    const created = createCollection(newColName.trim(), newColDesc.trim(), newColIsPublic);
    setSelectedColId(created.id);
    setNewColName('');
    setNewColDesc('');
    setIsCreating(false);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCollection || !editColName.trim()) return;

    updateCollection(activeCollection.id, {
      name: editColName.trim(),
      description: editColDesc.trim(),
    });
    setIsEditing(false);
  };

  const handleDelete = () => {
    if (!activeCollection) return;
    if (!isConfirmingDelete) {
      setIsConfirmingDelete(true);
      return;
    }
    deleteCollection(activeCollection.id);
    setIsConfirmingDelete(false);
    setSelectedColId(collections[0]?.id || '');
  };

  const handleTogglePrivacy = () => {
    if (!activeCollection) return;
    toggleCollectionPrivacy(activeCollection.id);
  };

  const handleShareInForum = () => {
    if (!activeCollection) return;
    const body = `Hey club! Check out my wallpaper collection: "${activeCollection.name}".\n\n${activeCollection.description || 'Curated wallpapers for battlestations & mobile setups.'}\n\nIncludes ${resolvedItems.length} wallpapers across Community Gallery and WallScan. What do you think?`;
    createThread('sub-battlestations', `[Moodboard] ${activeCollection.name}`, body);
    setIsCollectionsModalOpen(false);
    setActiveTab('clubhouse');
    showToast({
      type: 'success',
      title: 'Shared to Forum!',
      message: 'Created a new Clubhouse thread showcasing your collection.',
    });
  };

  const handleCopyShareLink = () => {
    if (!activeCollection) return;
    const shareUrl = `${window.location.origin}/#collection-${activeCollection.id}`;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(shareUrl);
      }
    } catch {}
    showToast({
      type: 'success',
      title: 'Collection Link Copied!',
      message: 'Direct link to this moodboard copied to clipboard.',
    });
  };

  const handleSetCover = (item: CollectionWallpaperItem) => {
    if (!activeCollection) return;
    updateCollection(activeCollection.id, { cover_image: item.thumbnail || item.url });
    showToast({
      type: 'success',
      title: 'Cover Image Updated',
      message: 'Set as the collection showcase preview.',
    });
  };

  if (!isCollectionsModalOpen) return null;

  if (isSectionUnderMaintenance('collections')) {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto vault-modal-backdrop flex items-center justify-center p-2 sm:p-4 md:p-6 animate-in fade-in duration-200">
        <div className="fixed inset-0 -z-10" onClick={() => setIsCollectionsModalOpen(false)} />
        <UnderMaintenancePage section="collections" isModal={true} onCloseModal={() => setIsCollectionsModalOpen(false)} />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto vault-modal-backdrop flex items-center justify-center p-2 sm:p-4 md:p-6 animate-in fade-in duration-200">
      <div className="fixed inset-0 -z-10" onClick={() => setIsCollectionsModalOpen(false)} />

      <div className="relative w-full max-w-5xl max-h-[92vh] vault-panel rounded-[12px] overflow-hidden shadow-2xl flex flex-col text-[#F5F5F7] border border-white/10">
        {/* Top Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-white/10 bg-[#0B152B]/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-[10px] bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30">
              <Bookmark className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <span>Collections & Moodboards</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30">
                  {collections.length} Sets
                </span>
              </h2>
              <p className="text-xs text-slate-300">
                Organize Gallery & WallScan wallpapers into custom private and public community sets
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setIsCreating(true);
                setIsEditing(false);
              }}
              className="vault-btn-primary !h-8.5 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Collection</span>
            </button>
            <button
              onClick={() => setIsCollectionsModalOpen(false)}
              className="vault-btn !h-8.5 !w-8.5 !p-0 cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab Controls: My Collections vs Explore Public Collections */}
        <div className="px-4 py-2 border-b border-white/10 bg-black/40 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setActiveTabFilter('my');
                setIsCreating(false);
              }}
              className={`px-3 py-1.5 rounded-[8px] font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTabFilter === 'my'
                  ? 'bg-[#0A84FF] text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>My Collections</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTabFilter('explore');
                setIsCreating(false);
              }}
              className={`px-3 py-1.5 rounded-[8px] font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTabFilter === 'explore'
                  ? 'bg-[#0A84FF] text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Globe className="w-3.5 h-3.5 text-cyan-300" />
              <span>Explore Public Collections</span>
            </button>
          </div>

          {/* Privacy filter for "my" tab */}
          {activeTabFilter === 'my' && (
            <div className="flex items-center gap-1 bg-white/5 p-0.5 rounded-[6px] border border-white/10 text-[11px]">
              <button
                type="button"
                onClick={() => setPrivacyFilter('all')}
                className={`px-2 py-0.5 rounded transition-all cursor-pointer ${
                  privacyFilter === 'all'
                    ? 'bg-[#0A84FF] text-white font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setPrivacyFilter('public')}
                className={`px-2 py-0.5 rounded transition-all cursor-pointer flex items-center gap-1 ${
                  privacyFilter === 'public'
                    ? 'bg-[#0A84FF] text-white font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Globe className="w-3 h-3 text-[#409CFF]" />
                <span>Public</span>
              </button>
              <button
                type="button"
                onClick={() => setPrivacyFilter('private')}
                className={`px-2 py-0.5 rounded transition-all cursor-pointer flex items-center gap-1 ${
                  privacyFilter === 'private'
                    ? 'bg-amber-500 text-black font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Lock className="w-3 h-3 text-amber-400" />
                <span>Private</span>
              </button>
            </div>
          )}
        </div>

        {/* Content: Sidebar Collections & Grid */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0">
          {/* Sidebar Collections Navigation */}
          <div className="md:w-72 border-b md:border-b-0 md:border-r border-white/10 p-3 space-y-2 overflow-y-auto bg-black/25 shrink-0 max-h-56 md:max-h-full">
            {filteredCollections.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-400">
                No collections found in this view.
              </div>
            ) : (
              filteredCollections.map((col: UserCollection) => {
                const isSelected = activeCollection?.id === col.id;
                const itemCount = Array.isArray(col.items)
                  ? col.items.length
                  : Array.isArray(col.wallpaper_ids)
                  ? col.wallpaper_ids.length
                  : 0;

                return (
                  <button
                    key={col.id}
                    onClick={() => {
                      setSelectedColId(col.id);
                      setIsEditing(false);
                      setIsConfirmingDelete(false);
                    }}
                    className={`w-full p-3 rounded-[10px] text-left transition-all cursor-pointer border flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'border-[#0A84FF] text-white bg-[#0A84FF]/20 shadow-md'
                        : 'border-white/5 bg-[#0B152B]/40 text-slate-300 hover:text-white hover:border-white/20'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold truncate text-white">{col.name}</span>
                        {col.is_public ? (
                          <span
                            className="text-[#409CFF] shrink-0"
                            title="Public collection"
                          >
                            <Globe className="w-3 h-3" />
                          </span>
                        ) : (
                          <span
                            className="text-amber-400 shrink-0"
                            title="Private collection"
                          >
                            <Lock className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono truncate">
                        {itemCount} {itemCount === 1 ? 'wallpaper' : 'wallpapers'}
                        {col.user_name && ` • by ${col.user_name}`}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Active Collection Showcase */}
          <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-5 bg-[#070D1B]">
            {activeCollection ? (
              <>
                {/* Active Collection Header Bar */}
                <div className="vault-card rounded-[10px] p-4 sm:p-5 border border-white/10 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-lg font-bold text-white truncate">
                          {activeCollection.name}
                        </h3>

                        {/* Privacy Badge & 1-Click Privacy Switch */}
                        <div className="flex items-center gap-1.5">
                          {activeCollection.is_public ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/40 flex items-center gap-1">
                              <Globe className="w-3 h-3" />
                              <span>Public (Visible to Club)</span>
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1">
                              <Lock className="w-3 h-3" />
                              <span>Private (Only You)</span>
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={handleTogglePrivacy}
                            className="vault-btn !h-6 px-2 text-[10px] text-slate-300 hover:text-white cursor-pointer"
                            title={
                              activeCollection.is_public
                                ? 'Switch to Private (hide from club)'
                                : 'Switch to Public (share with club)'
                            }
                          >
                            {activeCollection.is_public ? 'Make Private 🔒' : 'Make Public 🌐'}
                          </button>
                        </div>
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed">
                        {activeCollection.description || 'No description provided.'}
                      </p>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditColName(activeCollection.name);
                          setEditColDesc(activeCollection.description);
                          setIsEditing(!isEditing);
                        }}
                        className="vault-btn !h-8 px-2.5 text-xs text-slate-300 hover:text-white"
                        title="Edit name and description"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      {activeCollection.is_public && (
                        <>
                          <button
                            type="button"
                            onClick={handleCopyShareLink}
                            className="vault-btn !h-8 px-2.5 text-xs text-slate-300 hover:text-white"
                            title="Copy link"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>Link</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleShareInForum}
                            className="vault-btn !h-8 px-2.5 text-xs text-[#409CFF] hover:text-white"
                            title="Post collection in Clubhouse forum"
                          >
                            <MessagesSquare className="w-3.5 h-3.5" />
                            <span>Share in Forum</span>
                          </button>
                        </>
                      )}

                      {/* Delete */}
                      {isConfirmingDelete ? (
                        <button
                          type="button"
                          onClick={handleDelete}
                          className="px-2.5 py-1 rounded-[6px] bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold border border-rose-400 animate-pulse cursor-pointer"
                          title="Confirm permanent deletion"
                        >
                          Confirm Delete?
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleDelete}
                          className="vault-btn !h-8 px-2.5 text-xs text-rose-400 hover:text-rose-300 hover:border-rose-500/40"
                          title="Delete collection"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Inline Edit Form */}
                  {isEditing && (
                    <form
                      onSubmit={handleSaveEdit}
                      className="pt-3 border-t border-white/10 space-y-2.5 animate-in fade-in duration-150"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          value={editColName}
                          onChange={(e) => setEditColName(e.target.value)}
                          placeholder="Collection name..."
                          className="vault-input text-xs py-2 px-3"
                          maxLength={60}
                        />
                        <input
                          type="text"
                          value={editColDesc}
                          onChange={(e) => setEditColDesc(e.target.value)}
                          placeholder="Description..."
                          className="vault-input text-xs py-2 px-3"
                          maxLength={200}
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setIsEditing(false)}
                          className="vault-btn !h-7.5 px-3 text-xs"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="vault-btn-primary !h-7.5 px-3 text-xs font-bold"
                        >
                          Save Changes
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                {/* Wallpapers inside active collection */}
                {resolvedItems.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {resolvedItems.map((item) => {
                      const isExternal =
                        item.is_external ||
                        (item.source !== 'Gallery' && item.source !== 'mydesktop.club');

                      return (
                        <div
                          key={item.id}
                          className="vault-card group rounded-[10px] overflow-hidden border border-white/10 flex flex-col bg-[#070D1B]"
                        >
                          {/* Thumbnail Image Container */}
                          <div className="relative aspect-[16/10] overflow-hidden bg-black/60">
                            <img
                              src={item.thumbnail || item.url}
                              alt={item.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              referrerPolicy="no-referrer"
                            />

                            {/* Top Badges */}
                            <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1 z-10">
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-black/75 backdrop-blur-md text-white border border-white/15">
                                {item.resolution || '4K'}
                              </span>

                              {/* Source Badge with External Indicator */}
                              <span
                                className={`px-2 py-0.5 rounded text-[9px] font-bold backdrop-blur-md border flex items-center gap-1 ${
                                  isExternal
                                    ? 'bg-[#0A84FF]/80 text-white border-[#0A84FF]'
                                    : 'bg-emerald-600/80 text-white border-emerald-400/40'
                                }`}
                              >
                                {isExternal ? (
                                  <>
                                    <span>{item.source} Link</span>
                                    <ExternalLink className="w-2.5 h-2.5" />
                                  </>
                                ) : (
                                  <span>Club Gallery</span>
                                )}
                              </span>
                            </div>

                            {/* Hover Actions Overlay */}
                            <div className="absolute inset-0 bg-black/65 opacity-0 group-hover:opacity-100 transition-opacity p-2.5 flex flex-col justify-between pointer-events-none">
                              <div className="flex items-center justify-between pointer-events-auto">
                                <button
                                  type="button"
                                  onClick={() => handleSetCover(item)}
                                  className="p-1.5 rounded-[6px] bg-black/70 hover:bg-white/20 text-slate-200 hover:text-white transition-colors"
                                  title="Set as Collection Cover"
                                >
                                  <ImageIcon className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    removeWallpaperFromCollection(activeCollection.id, item.id)
                                  }
                                  className="p-1.5 rounded-[6px] bg-rose-600/80 hover:bg-rose-600 text-white transition-colors"
                                  title="Remove from collection"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <div className="flex items-center justify-center gap-2 pointer-events-auto">
                                <button
                                  type="button"
                                  onClick={() => setPreviewItem(item)}
                                  className="vault-btn !h-8 px-3 text-xs text-white"
                                  title="Inspect wallpaper"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Inspect</span>
                                </button>

                                <a
                                  href={item.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="vault-btn-primary !h-8 px-3 text-xs font-bold flex items-center gap-1.5"
                                  title="Direct full-resolution download link"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Download</span>
                                </a>
                              </div>
                            </div>
                          </div>

                          {/* Item Metadata */}
                          <div className="p-3 space-y-1.5 flex-1 flex flex-col justify-between">
                            <div>
                              <h4
                                className="text-xs font-bold text-white truncate"
                                title={item.title}
                              >
                                {item.title}
                              </h4>
                              <p className="text-[11px] text-slate-400 truncate">
                                {item.author || item.source}
                              </p>
                            </div>

                            <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[11px]">
                              {isExternal && item.source_url ? (
                                <a
                                  href={item.source_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[10px] text-[#409CFF] hover:underline flex items-center gap-1 font-semibold"
                                >
                                  <span>Open on {item.source}</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              ) : (
                                <span className="text-[10px] text-slate-400">
                                  {item.orientation || 'Landscape'}
                                </span>
                              )}

                              <a
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#409CFF] hover:text-white font-medium flex items-center gap-1 text-[11px]"
                              >
                                <Download className="w-3 h-3" />
                                <span>Get</span>
                              </a>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-10 text-center text-xs text-slate-400 vault-card rounded-[12px] space-y-2 border border-white/10">
                    <Bookmark className="w-8 h-8 text-slate-500 mx-auto" />
                    <h4 className="text-sm font-bold text-white">This collection is currently empty</h4>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto">
                      Save wallpapers directly from the <strong>Gallery</strong> or <strong>WallScan</strong> using the Bookmark icon.
                    </p>
                  </div>
                )}
              </>
            ) : (
              <div className="h-full min-h-[300px] flex flex-col items-center justify-center p-8 text-center space-y-3">
                <div className="w-12 h-12 rounded-[12px] bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30 flex items-center justify-center">
                  <Bookmark className="w-6 h-6" />
                </div>
                <h4 className="text-base font-bold text-white">No collections created yet</h4>
                <p className="text-xs text-slate-400 max-w-sm">
                  Create your first collection to group and save your favorite wallpapers across devices.
                </p>
                <button
                  type="button"
                  onClick={() => setIsCreating(true)}
                  className="vault-btn-primary !h-8.5 text-xs font-bold mt-2"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Your First Collection</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Drawer: Create New Collection Form */}
        {isCreating && (
          <div className="p-4 sm:p-5 border-t border-white/10 bg-black/50">
            <form onSubmit={handleCreate} className="space-y-3 max-w-xl mx-auto">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>Create New Collection</span>
                </h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  placeholder="Collection Name (e.g. Nordic Landscapes, AMOLED Neon)..."
                  className="vault-input w-full px-3 py-2 text-xs"
                  maxLength={60}
                  autoFocus
                />
                <input
                  type="text"
                  value={newColDesc}
                  onChange={(e) => setNewColDesc(e.target.value)}
                  placeholder="Brief description (optional)..."
                  className="vault-input w-full px-3 py-2 text-xs"
                  maxLength={200}
                />
              </div>

              {/* Public vs Private Selection */}
              <div className="flex items-center justify-between p-2.5 rounded-[8px] bg-white/5 border border-white/10 text-xs">
                <div className="flex items-center gap-2">
                  {newColIsPublic ? (
                    <Globe className="w-4 h-4 text-[#409CFF]" />
                  ) : (
                    <Lock className="w-4 h-4 text-amber-400" />
                  )}
                  <div>
                    <span className="font-semibold text-white block text-[11px]">
                      {newColIsPublic ? 'Public Collection (Club Shared)' : 'Private Collection (Confidential)'}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {newColIsPublic
                        ? 'Visible to community members in the Explore tab'
                        : 'Visible only to you when logged in'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setNewColIsPublic(!newColIsPublic)}
                  className={`px-3 py-1 rounded-[6px] text-xs font-bold border transition-colors cursor-pointer ${
                    newColIsPublic
                      ? 'bg-[#0A84FF]/20 text-[#409CFF] border-[#0A84FF]/40'
                      : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  }`}
                >
                  {newColIsPublic ? 'Public 🌐' : 'Private 🔒'}
                </button>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  className="vault-btn !h-8 text-xs px-3"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="vault-btn-primary !h-8 text-xs font-bold px-4"
                >
                  Create Collection
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Item Full Preview Modal */}
      {previewItem && (
        <div className="fixed inset-0 z-60 overflow-y-auto vault-modal-backdrop flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150">
          <div className="fixed inset-0 -z-10" onClick={() => setPreviewItem(null)} />
          <div className="relative w-full max-w-3xl vault-panel rounded-[12px] p-5 shadow-2xl space-y-4 text-white border border-[#0A84FF]/40">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-white truncate">{previewItem.title}</h3>
                <p className="text-xs text-slate-300">
                  {previewItem.source} • {previewItem.resolution || '4K'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="vault-btn !h-8 !w-8 !p-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative rounded-[8px] overflow-hidden bg-black max-h-[60vh] flex items-center justify-center border border-white/10">
              <img
                src={previewItem.url || previewItem.thumbnail}
                alt={previewItem.title}
                className="max-h-[60vh] w-auto object-contain"
                referrerPolicy="no-referrer"
              />
            </div>

            {previewItem.is_external && (
              <div className="p-3 rounded-[8px] bg-[#0A84FF]/10 border border-[#0A84FF]/30 flex items-center gap-2 text-xs text-[#409CFF]">
                <Info className="w-4 h-4 shrink-0" />
                <span>
                  This wallpaper was collected from <strong>{previewItem.source}</strong> via WallScan.
                  The full image is linked directly to the original provider and is not hosted on our server.
                </span>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              {previewItem.source_url ? (
                <a
                  href={previewItem.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vault-btn !h-9 px-3 text-xs flex items-center gap-1.5 text-[#409CFF]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open {previewItem.source} Page</span>
                </a>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="vault-btn !h-9 px-3 text-xs"
                >
                  Close
                </button>
                <a
                  href={previewItem.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vault-btn-primary !h-9 px-4 text-xs font-bold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Direct Download Link</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
