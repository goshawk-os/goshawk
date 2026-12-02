import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Wallpaper, ResolutionTier, Orientation } from '../types';
import { resolveWallpaperImageUrl } from '../utils/dbStorage';
import {
  isWallpaperAiCreated,
  getEffectiveAiCategoryId,
  buildAiSectionUpdates,
  buildClassicSectionUpdates,
  isAiStudioCreation,
} from '../utils/aiDetection';
import {
  X,
  Edit3,
  Check,
  ShieldAlert,
  Layers,
  Tag,
  Maximize2,
  Monitor,
  Trash2,
  Plus,
  Eye,
  Heart,
  Sparkles,
} from 'lucide-react';

export const EditWallpaperModal: React.FC = () => {
  const {
    editingWallpaper,
    setEditingWallpaper,
    updateWallpaper,
    deleteWallpaper,
    aiCategoriesTree,
    classicCategoriesTree,
    showToast,
  } = useApp();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [parentCategoryId, setParentCategoryId] = useState('');
  const [subCategoryId, setSubCategoryId] = useState('');
  const [resolutionTier, setResolutionTier] = useState<ResolutionTier>('4K');
  const [orientation, setOrientation] = useState<Orientation>('Landscape');
  const [isNsfw, setIsNsfw] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState('');
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  const [targetSection, setTargetSection] = useState<'ai' | 'classic'>('classic');

  const isStudioOrigin = editingWallpaper ? isAiStudioCreation(editingWallpaper) : false;
  const activeModalTree = targetSection === 'ai' ? aiCategoriesTree : classicCategoriesTree;

  const syncCategoryForSection = (section: 'ai' | 'classic', wp: Wallpaper) => {
    const tree = section === 'ai' ? aiCategoriesTree : classicCategoriesTree;
    const validAiIds = new Set(aiCategoriesTree.map((c) => c.id));
    const currentCatId =
      section === 'ai'
        ? getEffectiveAiCategoryId(wp, validAiIds)
        : wp.category_id || 'abstract';

    const foundParent = tree.find((p) => p.id === currentCatId);
    if (foundParent) {
      setParentCategoryId(foundParent.id);
      setSubCategoryId('');
    } else {
      const foundChildParent = tree.find((p) => p.children?.some((c) => c.id === currentCatId));
      if (foundChildParent) {
        setParentCategoryId(foundChildParent.id);
        setSubCategoryId(currentCatId);
      } else {
        setParentCategoryId(tree[0]?.id || (section === 'ai' ? 'landscapes' : 'abstract'));
        setSubCategoryId('');
      }
    }
  };

  // Sync state whenever editingWallpaper opens
  useEffect(() => {
    if (editingWallpaper) {
      setTitle(editingWallpaper.title || '');
      setDescription(editingWallpaper.description || '');
      setResolutionTier(editingWallpaper.resolution_tier || '4K');
      setOrientation(editingWallpaper.orientation || 'Landscape');
      setIsNsfw(Boolean(editingWallpaper.is_nsfw));
      setTags(Array.isArray(editingWallpaper.tags) ? [...editingWallpaper.tags] : ['wallpaper']);
      setNewTagInput('');
      setIsConfirmingDelete(false);

      const isAi = isWallpaperAiCreated(editingWallpaper);
      const initialSection: 'ai' | 'classic' = isAi ? 'ai' : 'classic';
      setTargetSection(initialSection);
      syncCategoryForSection(initialSection, editingWallpaper);
    }
  }, [editingWallpaper, aiCategoriesTree, classicCategoriesTree]);

  const handleSwitchTargetSection = (nextSection: 'ai' | 'classic') => {
    if (!editingWallpaper || nextSection === targetSection) return;
    setTargetSection(nextSection);
    syncCategoryForSection(nextSection, editingWallpaper);
  };

  if (!editingWallpaper) return null;

  const currentParentNode = activeModalTree.find((p) => p.id === parentCategoryId) || activeModalTree[0];
  const availableSubcategories = currentParentNode?.children || [];

  const handleParentCategoryChange = (newParentId: string) => {
    setParentCategoryId(newParentId);
    setSubCategoryId(''); // Reset subcategory when switching top tier
  };

  const handleAddTag = (rawInput: string) => {
    const rawTokens = rawInput
      .split(/[,;\s]+/)
      .map((t) => t.trim().toLowerCase().replace(/^#/, ''))
      .filter((t) => t.length > 0 && !tags.includes(t));
    if (rawTokens.length > 0) {
      setTags([...tags, ...rawTokens]);
      setNewTagInput('');
    }
  };

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',' || e.key === ' ') {
      e.preventDefault();
      if (newTagInput.trim()) {
        handleAddTag(newTagInput);
      }
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((t) => t !== tagToRemove));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast({
        type: 'error',
        title: 'Title Required',
        message: 'Please provide a valid title for the wallpaper.',
      });
      return;
    }

    // Include any pending tag typed in the input
    let finalTags = [...tags];
    if (newTagInput.trim()) {
      const extra = newTagInput
        .split(/[,;\s]+/)
        .map((t) => t.trim().toLowerCase().replace(/^#/, ''))
        .filter((t) => t.length > 0 && !finalTags.includes(t));
      finalTags = [...finalTags, ...extra];
    }

    // Determine actual active category ID and section-specific metadata
    const effectiveCategoryId =
      subCategoryId || parentCategoryId || (targetSection === 'ai' ? 'landscapes' : 'abstract');

    const sectionMeta =
      targetSection === 'ai'
        ? buildAiSectionUpdates(
            { ...editingWallpaper, tags: finalTags },
            effectiveCategoryId,
            aiCategoriesTree
          )
        : buildClassicSectionUpdates(
            { ...editingWallpaper, tags: finalTags },
            effectiveCategoryId,
            classicCategoriesTree
          );

    const updates: Partial<Wallpaper> = {
      title: title.trim(),
      description: description.trim(),
      ...sectionMeta,
      resolution_tier: resolutionTier,
      orientation,
      is_nsfw: isNsfw,
    };

    updateWallpaper(editingWallpaper.id, updates);
    setEditingWallpaper(null);

    showToast({
      type: 'success',
      title: targetSection === 'ai' ? 'Saved to AI Gallery' : 'Saved to Classic Gallery',
      message: `"${title.trim()}" is now live in the ${targetSection === 'ai' ? 'AI-Only' : 'Classic'} Gallery.`,
    });
  };

  const handleDelete = () => {
    if (!isConfirmingDelete) {
      setIsConfirmingDelete(true);
      return;
    }
    deleteWallpaper(editingWallpaper.id);
    setEditingWallpaper(null);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto vault-modal-backdrop flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="fixed inset-0 -z-10" onClick={() => setEditingWallpaper(null)} />

      <div className="relative w-full max-w-2xl vault-panel rounded-[12px] p-5 sm:p-7 shadow-2xl space-y-5 text-[#F5F5F7] border border-[#3A3A3C]">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[10px] bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30 flex items-center justify-center shrink-0">
              <Edit3 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-tight">
                Edit Wallpaper Details
              </h2>
              <p className="text-xs text-slate-300">
                Update title, category, subcategory, tags, and display options in real time.
              </p>
            </div>
          </div>
          <button
            onClick={() => setEditingWallpaper(null)}
            className="vault-btn !h-8 !w-8 !p-0"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Thumbnail Preview Banner */}
        <div className="p-3 rounded-[10px] bg-black/40 border border-white/10 flex items-center gap-3.5">
          <div className="w-20 h-14 rounded-[8px] overflow-hidden bg-black/60 border border-white/10 shrink-0">
            <img
              src={resolveWallpaperImageUrl(editingWallpaper.thumbnail || editingWallpaper.url)}
              alt={editingWallpaper.title}
              className="w-full h-full object-cover"
              onError={(e) => {
                const target = e.currentTarget;
                if (editingWallpaper.url && target.src !== editingWallpaper.url) {
                  target.src = editingWallpaper.url;
                }
              }}
            />
          </div>
          <div className="flex-1 min-w-0 text-xs">
            <div className="font-semibold text-white truncate">{editingWallpaper.title}</div>
            <div className="flex items-center gap-2 mt-1 text-slate-400 font-mono text-[11px] flex-wrap">
              <span>{editingWallpaper.width}×{editingWallpaper.height}</span>
              <span>•</span>
              <span className="text-[#409CFF]">{editingWallpaper.resolution_tier}</span>
              <span>•</span>
              <span>{editingWallpaper.file_size_formatted}</span>
              <span>•</span>
              <span className="flex items-center gap-1"><Eye className="w-3 h-3 text-slate-400" /> {editingWallpaper.views}</span>
              <span>•</span>
              <span className="flex items-center gap-1"><Heart className="w-3 h-3 text-rose-400" /> {editingWallpaper.favorites_count}</span>
            </div>
          </div>
        </div>

        {/* Edit Form */}
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          {/* Title */}
          <div>
            <label className="block font-bold uppercase tracking-wider text-slate-300 text-[11px] mb-1.5">
              Wallpaper Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Neon Cyberpunk Shinjuku"
              className="vault-input w-full px-3.5 py-2.5 text-xs text-white"
            />
          </div>

          {/* Gallery Section Switcher: Move between AI Gallery & Classic Gallery */}
          <div className="p-3.5 rounded-[10px] vault-card border border-white/10 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-bold uppercase tracking-wider text-slate-300 text-[11px] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                Gallery Section (Move Between Classic &amp; AI)
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                  targetSection === 'ai'
                    ? 'bg-purple-500/20 text-purple-200 border-purple-500/40'
                    : 'bg-[#0A84FF]/20 text-[#409CFF] border-[#0A84FF]/40'
                }`}
              >
                {targetSection === 'ai' ? '✨ AI-Only Gallery' : '🖼️ Classic Gallery'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleSwitchTargetSection('ai')}
                className={`py-2 px-3 rounded-[8px] text-xs font-bold flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                  targetSection === 'ai'
                    ? 'bg-purple-600/30 border-purple-500 text-white shadow-sm'
                    : 'bg-black/30 border-white/10 text-slate-400 hover:text-white hover:border-purple-500/40'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-purple-300" />
                <span>AI Gallery</span>
              </button>
              <button
                type="button"
                disabled={isStudioOrigin}
                onClick={() => handleSwitchTargetSection('classic')}
                title={
                  isStudioOrigin
                    ? 'AI Wallpaper Studio creations always belong to the AI Gallery'
                    : 'Assign to Classic Non-AI Gallery'
                }
                className={`py-2 px-3 rounded-[8px] text-xs font-bold flex items-center justify-center gap-1.5 border transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  targetSection === 'classic'
                    ? 'bg-[#0A84FF]/30 border-[#0A84FF] text-white shadow-sm'
                    : 'bg-black/30 border-white/10 text-slate-400 hover:text-white hover:border-[#0A84FF]/40'
                }`}
              >
                <Monitor className="w-3.5 h-3.5 text-[#409CFF]" />
                <span>Classic Gallery</span>
              </button>
            </div>
          </div>

          {/* Cascading Category & Subcategory Selection */}
          <div className="p-3.5 rounded-[10px] vault-card space-y-3 border border-white/10">
            <div className="flex items-center justify-between">
              <label className="font-bold uppercase tracking-wider text-slate-300 text-[11px] flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#409CFF]" />
                {targetSection === 'ai' ? 'AI Category *' : 'Classic Category & Subcategory *'}
              </label>
              <div className="px-2 py-0.5 rounded bg-[#0A84FF]/20 text-[#409CFF] font-mono text-[10px] font-bold border border-[#0A84FF]/30">
                {currentParentNode?.name} {subCategoryId ? `› ${availableSubcategories.find((c) => c.id === subCategoryId)?.name || subCategoryId}` : '(General)'}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* 1. Top-Tier Category */}
              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">
                  1. Top-Tier Category
                </label>
                <select
                  value={parentCategoryId}
                  onChange={(e) => handleParentCategoryChange(e.target.value)}
                  className="vault-input w-full px-3 py-2 text-xs cursor-pointer text-white font-semibold"
                >
                  {activeModalTree.map((parent) => (
                    <option key={parent.id} value={parent.id} className="bg-[#070B14] text-white">
                      {parent.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Sub-Category */}
              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">
                  2. Subcategory {availableSubcategories.length > 0 ? `(${availableSubcategories.length} available)` : ''}
                </label>
                <select
                  value={subCategoryId}
                  onChange={(e) => setSubCategoryId(e.target.value)}
                  disabled={availableSubcategories.length === 0}
                  className="vault-input w-full px-3 py-2 text-xs cursor-pointer text-white disabled:opacity-50"
                >
                  <option value="" className="bg-[#070B14] text-slate-300">
                    -- General {currentParentNode?.name} (No subcategory) --
                  </option>
                  {availableSubcategories.map((child) => (
                    <option key={child.id} value={child.id} className="bg-[#070B14] text-white">
                      ↳ {child.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Resolution Tier & Orientation */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-300 text-[11px] mb-1.5 flex items-center gap-1.5">
                <Maximize2 className="w-3.5 h-3.5 text-[#409CFF]" />
                Resolution Tier
              </label>
              <select
                value={resolutionTier}
                onChange={(e) => setResolutionTier(e.target.value as ResolutionTier)}
                className="vault-input w-full px-3 py-2 text-xs cursor-pointer text-white"
              >
                <option value="FHD" className="bg-[#070B14] text-white">Full HD (1080p)</option>
                <option value="QHD" className="bg-[#070B14] text-white">2K QHD (1440p)</option>
                <option value="4K" className="bg-[#070B14] text-white">4K UHD (3840×2160)</option>
                <option value="5K" className="bg-[#070B14] text-white">5K Retina (5120×2880)</option>
                <option value="8K" className="bg-[#070B14] text-white">8K Ultra Master (7680×4320)</option>
                <option value="HD" className="bg-[#070B14] text-white">HD (720p+)</option>
              </select>
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-300 text-[11px] mb-1.5 flex items-center gap-1.5">
                <Monitor className="w-3.5 h-3.5 text-[#409CFF]" />
                Screen Orientation
              </label>
              <select
                value={orientation}
                onChange={(e) => setOrientation(e.target.value as Orientation)}
                className="vault-input w-full px-3 py-2 text-xs cursor-pointer text-white"
              >
                <option value="Landscape" className="bg-[#070B14] text-white">Landscape (16:9 / 16:10)</option>
                <option value="Portrait" className="bg-[#070B14] text-white">Portrait (9:16 Mobile)</option>
                <option value="Ultrawide" className="bg-[#070B14] text-white">Ultrawide (21:9 / 32:9)</option>
                <option value="Square" className="bg-[#070B14] text-white">Square (1:1)</option>
              </select>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block font-bold uppercase tracking-wider text-slate-300 text-[11px] mb-1.5">
              Description / Notes
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional shot details or camera specs..."
              className="vault-input w-full px-3.5 py-2 text-xs text-white"
            />
          </div>

          {/* Tags Editor with Chip List and Comma/Space/Enter Input */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-bold uppercase tracking-wider text-slate-300 text-[11px] flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#409CFF]" />
                Tags (Type comma or space bar to separate)
              </label>
              <span className="text-[10px] text-slate-400 font-mono">
                {tags.length} tag{tags.length !== 1 ? 's' : ''}
              </span>
            </div>

            <div className="vault-input flex flex-wrap items-center gap-1.5 p-2.5 min-h-[46px]">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="flex items-center gap-1 px-2.5 py-0.5 rounded-[6px] bg-[#0A84FF]/20 text-[#409CFF] font-mono text-[11px] border border-[#0A84FF]/30"
                >
                  #{tag}
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    className="hover:text-rose-400 ml-0.5 cursor-pointer text-slate-300"
                    title="Remove tag"
                  >
                    ×
                  </button>
                </span>
              ))}

              <div className="flex items-center gap-1.5 flex-1 min-w-[170px]">
                <input
                  type="text"
                  value={newTagInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    // If user typed comma or semicolon, tokenize immediately
                    if (val.includes(',') || val.includes(';')) {
                      handleAddTag(val);
                    } else {
                      setNewTagInput(val);
                    }
                  }}
                  onKeyDown={handleTagKeyDown}
                  onBlur={() => {
                    if (newTagInput.trim()) {
                      handleAddTag(newTagInput);
                    }
                  }}
                  placeholder="Type tag (use space or comma to add)..."
                  className="bg-transparent text-xs text-white placeholder-slate-400 focus:outline-none flex-1 min-w-[100px]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (newTagInput.trim()) {
                      handleAddTag(newTagInput);
                    }
                  }}
                  disabled={!newTagInput.trim()}
                  className="vault-btn-primary !h-6 !px-2 text-[10px] flex items-center gap-1 shrink-0 disabled:opacity-40"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add</span>
                </button>
              </div>
            </div>
            <p className="text-[10px] text-slate-400 mt-1">
              Tip: You can paste comma-separated or space-separated tags (e.g. <code>dark, minimal, 4k, amoled</code>) to add all at once.
            </p>
          </div>

          {/* NSFW Toggle */}
          <div className="p-3 rounded-[10px] vault-card flex items-center justify-between border-white/10">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0" />
              <div>
                <span className="font-bold text-white block text-xs">
                  Age-Restricted NSFW (18+)
                </span>
                <span className="text-slate-400 text-[11px]">
                  Requires age verification confirmation before viewing.
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsNsfw(false)}
                className={`vault-btn !h-7 !px-3 text-xs ${
                  !isNsfw ? 'vault-btn-active bg-white/20 text-white' : 'text-slate-400'
                }`}
              >
                No (SFW)
              </button>
              <button
                type="button"
                onClick={() => setIsNsfw(true)}
                className={`vault-btn !h-7 !px-3 text-xs ${
                  isNsfw ? 'vault-btn-danger text-white' : 'text-slate-400'
                }`}
              >
                Yes (18+)
              </button>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-white/10">
            <div>
              {isConfirmingDelete ? (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="vault-btn-danger text-xs flex items-center gap-1.5 animate-pulse"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Confirm Permanent Delete?</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="vault-btn text-xs text-rose-400 hover:text-rose-300 hover:border-rose-500/40 flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Wallpaper</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={() => setEditingWallpaper(null)}
                className="vault-btn text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="vault-btn-primary text-xs flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save Changes</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
