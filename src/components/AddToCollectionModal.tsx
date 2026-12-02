import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { UserCollection } from '../types';
import { UnderMaintenancePage } from './UnderMaintenancePage';
import {
  X,
  Bookmark,
  Plus,
  Lock,
  Globe,
  Check,
  ExternalLink,
  Sparkles,
  Layers,
} from 'lucide-react';

export const AddToCollectionModal: React.FC = () => {
  const {
    isAddToCollectionModalOpen,
    closeAddToCollectionModal,
    itemToAddToCollection,
    collections,
    createCollection,
    addCollectionItem,
    removeWallpaperFromCollection,
    showToast,
    isSectionUnderMaintenance,
  } = useApp();

  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColDesc, setNewColDesc] = useState('');
  const [newColIsPublic, setNewColIsPublic] = useState(true);

  if (!isAddToCollectionModalOpen || !itemToAddToCollection) return null;

  if (isSectionUnderMaintenance('collections')) {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto vault-modal-backdrop flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
        <div className="fixed inset-0 -z-10" onClick={closeAddToCollectionModal} />
        <UnderMaintenancePage section="collections" isModal={true} onCloseModal={closeAddToCollectionModal} />
      </div>
    );
  }

  // Determine item metadata
  const itemId = itemToAddToCollection.id;
  const itemTitle = itemToAddToCollection.title || 'Untitled Wallpaper';
  const itemThumb =
    ('thumbnail' in itemToAddToCollection && itemToAddToCollection.thumbnail) ||
    ('thumbnailUrl' in itemToAddToCollection && itemToAddToCollection.thumbnailUrl) ||
    ('url' in itemToAddToCollection && itemToAddToCollection.url) ||
    '';
  const itemSource =
    ('source' in itemToAddToCollection && itemToAddToCollection.source) || 'Gallery';
  const isWallscanItem =
    itemSource !== 'Gallery' &&
    itemSource !== 'mydesktop.club' &&
    ('sourceUrl' in itemToAddToCollection || 'is_external' in itemToAddToCollection);
  const itemResolution =
    ('resolution' in itemToAddToCollection && itemToAddToCollection.resolution) ||
    ('tier' in itemToAddToCollection && itemToAddToCollection.tier) ||
    '4K';

  const handleToggleCollection = (col: UserCollection) => {
    if (!col || !col.id) return;
    const ids = Array.isArray(col.wallpaper_ids) ? col.wallpaper_ids : [];
    const items = Array.isArray(col.items) ? col.items : [];
    const isAlreadyIn = ids.includes(itemId) || items.some((i) => Boolean(i && i.id === itemId));

    if (isAlreadyIn) {
      removeWallpaperFromCollection(col.id, itemId);
      showToast({
        type: 'info',
        title: 'Removed from Collection',
        message: `Removed from "${col.name}"`,
      });
    } else {
      addCollectionItem(col.id, itemToAddToCollection);
    }
  };

  const handleCreateAndAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) return;

    const newCol = createCollection(newColName.trim(), newColDesc.trim(), newColIsPublic);
    addCollectionItem(newCol.id, itemToAddToCollection);

    setNewColName('');
    setNewColDesc('');
    setIsCreatingNew(false);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto vault-modal-backdrop flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="fixed inset-0 -z-10" onClick={closeAddToCollectionModal} />

      <div className="relative w-full max-w-lg vault-panel rounded-[12px] p-5 sm:p-6 shadow-2xl text-white border border-[#0A84FF]/30 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-[8px] bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30">
              <Bookmark className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Save to Collection / Moodboard</h2>
              <p className="text-xs text-slate-300">
                Organize wallpapers into personal or public sets
              </p>
            </div>
          </div>
          <button
            onClick={closeAddToCollectionModal}
            className="vault-btn !h-8 !w-8 !p-0 cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Selected Wallpaper Mini Preview */}
        <div className="flex items-center gap-3 p-2.5 rounded-[10px] bg-black/40 border border-white/10">
          <div className="w-16 h-12 rounded-[6px] overflow-hidden shrink-0 border border-white/10 bg-[#070D1B]">
            <img
              src={itemThumb}
              alt={itemTitle}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <h3 className="text-xs font-bold text-white truncate">{itemTitle}</h3>
            <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
              <span className="px-1.5 py-0.2 rounded bg-white/10 font-mono text-slate-300">
                {itemResolution}
              </span>
              <span>•</span>
              <span className="font-semibold text-[#409CFF] flex items-center gap-1">
                {itemSource}
                {isWallscanItem && <ExternalLink className="w-2.5 h-2.5" />}
              </span>
            </div>
            {isWallscanItem && (
              <p className="text-[10px] text-emerald-400 font-medium">
                ✓ Original source link preserved (image not uploaded to server)
              </p>
            )}
          </div>
        </div>

        {/* Collections List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-300">Your Collections</span>
            <button
              type="button"
              onClick={() => setIsCreatingNew(!isCreatingNew)}
              className="text-[#409CFF] hover:underline flex items-center gap-1 cursor-pointer font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isCreatingNew ? 'Cancel' : 'New Collection'}</span>
            </button>
          </div>

          <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
            {collections.filter((c): c is UserCollection => Boolean(c && typeof c === 'object' && c.id && c.name)).length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-400 bg-black/20 rounded-[8px] border border-white/5 space-y-1.5">
                <p>No collections created yet.</p>
                <button
                  type="button"
                  onClick={() => setIsCreatingNew(true)}
                  className="text-[#409CFF] hover:underline font-semibold text-xs inline-block"
                >
                  + Create your first collection
                </button>
              </div>
            ) : (
              collections
                .filter((c): c is UserCollection => Boolean(c && typeof c === 'object' && c.id && c.name))
                .map((col) => {
                  const ids = Array.isArray(col.wallpaper_ids) ? col.wallpaper_ids : [];
                  const items = Array.isArray(col.items) ? col.items : [];
                  const isInCollection = ids.includes(itemId) || items.some((i) => Boolean(i && i.id === itemId));
                  const count = items.length > 0 ? items.length : ids.length;

                  return (
                <div
                  key={col.id}
                  onClick={() => handleToggleCollection(col)}
                  className={`p-2.5 rounded-[8px] border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                    isInCollection
                      ? 'bg-[#0A84FF]/20 border-[#0A84FF] shadow-sm'
                      : 'bg-[#0B152B]/40 border-white/10 hover:border-white/20 hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div
                      className={`w-7 h-7 rounded-[6px] flex items-center justify-center shrink-0 ${
                        isInCollection
                          ? 'bg-[#0A84FF] text-white'
                          : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {isInCollection ? (
                        <Check className="w-4 h-4 stroke-[3]" />
                      ) : (
                        <Layers className="w-3.5 h-3.5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-white truncate">{col.name}</span>
                        {col.is_public ? (
                          <span
                            className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[#0A84FF]/20 text-[#409CFF] flex items-center gap-0.5 border border-[#0A84FF]/30 shrink-0"
                            title="Public collection (visible to club)"
                          >
                            <Globe className="w-2.5 h-2.5" />
                            <span>Public</span>
                          </span>
                        ) : (
                          <span
                            className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500/20 text-amber-300 flex items-center gap-0.5 border border-amber-500/30 shrink-0"
                            title="Private collection (only you)"
                          >
                            <Lock className="w-2.5 h-2.5" />
                            <span>Private</span>
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400">
                        {count} {count === 1 ? 'wallpaper' : 'wallpapers'}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`text-[11px] font-bold px-2 py-1 rounded-[6px] shrink-0 ${
                      isInCollection
                        ? 'text-[#409CFF] bg-[#0A84FF]/10 border border-[#0A84FF]/30'
                        : 'text-slate-300 bg-white/5 border border-white/10'
                    }`}
                  >
                    {isInCollection ? 'Added ✓' : '+ Add'}
                  </span>
                </div>
              );
            })
          )}
          </div>
        </div>

        {/* Inline Create New Collection Form */}
        {isCreatingNew && (
          <form
            onSubmit={handleCreateAndAdd}
            className="p-3 rounded-[10px] bg-black/50 border border-[#0A84FF]/40 space-y-3 animate-in slide-in-from-top-2 duration-150"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Create New Collection</span>
              </span>
            </div>

            <div>
              <input
                type="text"
                required
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
                placeholder="Collection name (e.g. Cyberpunk Set, Dual Monitor Picks)..."
                className="vault-input w-full text-xs py-2 px-3 rounded-[8px]"
                maxLength={60}
                autoFocus
              />
            </div>

            <div>
              <input
                type="text"
                value={newColDesc}
                onChange={(e) => setNewColDesc(e.target.value)}
                placeholder="Brief description (optional)..."
                className="vault-input w-full text-xs py-2 px-3 rounded-[8px]"
                maxLength={200}
              />
            </div>

            {/* Public vs Private Selection */}
            <div className="flex items-center justify-between p-2 rounded-[8px] bg-white/5 border border-white/10 text-xs">
              <div className="flex items-center gap-2">
                {newColIsPublic ? (
                  <Globe className="w-4 h-4 text-[#409CFF]" />
                ) : (
                  <Lock className="w-4 h-4 text-amber-400" />
                )}
                <div>
                  <span className="font-semibold text-white block text-[11px]">
                    {newColIsPublic ? 'Public Collection' : 'Private Collection'}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {newColIsPublic
                      ? 'Visible in community showcase'
                      : 'Confidential, visible only to you'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setNewColIsPublic(!newColIsPublic)}
                className={`px-2.5 py-1 rounded-[6px] text-[11px] font-bold border transition-colors cursor-pointer ${
                  newColIsPublic
                    ? 'bg-[#0A84FF]/20 text-[#409CFF] border-[#0A84FF]/40'
                    : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                }`}
              >
                {newColIsPublic ? 'Public 🌐' : 'Private 🔒'}
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsCreatingNew(false)}
                className="vault-btn !h-8 text-xs px-3"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="vault-btn-primary !h-8 text-xs font-bold px-4"
              >
                Create & Add
              </button>
            </div>
          </form>
        )}

        {/* Done / Dismiss */}
        <div className="pt-2 border-t border-white/10 flex justify-end">
          <button
            type="button"
            onClick={closeAddToCollectionModal}
            className="vault-btn !h-8.5 px-4 text-xs font-semibold text-white"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
