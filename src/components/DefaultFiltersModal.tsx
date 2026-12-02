import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { CATEGORIES_TREE, ALL_CATEGORIES_FLAT } from '../data/categoriesData';
import { Orientation, ResolutionTier, SortMode } from '../types';
import {
  X,
  SlidersHorizontal,
  BookmarkCheck,
  RotateCcw,
  Check,
  Sparkles,
  Monitor,
  Smartphone,
  Maximize2,
  Layers,
  ArrowUpDown,
  Heart,
  Eye,
} from 'lucide-react';

const ORIENTATIONS: { label: string; value: Orientation | 'All'; icon: React.ReactNode }[] = [
  { label: 'All Orientations', value: 'All', icon: <Layers className="w-3.5 h-3.5" /> },
  { label: 'Landscape (16:9 / 16:10)', value: 'Landscape', icon: <Monitor className="w-3.5 h-3.5" /> },
  { label: 'Portrait (9:16 Mobile)', value: 'Portrait', icon: <Smartphone className="w-3.5 h-3.5" /> },
  { label: 'Ultrawide (21:9+)', value: 'Ultrawide', icon: <Maximize2 className="w-3.5 h-3.5" /> },
];

const RESOLUTIONS: { label: string; value: ResolutionTier | 'All'; badge: string }[] = [
  { label: 'All Resolutions', value: 'All', badge: 'HD+' },
  { label: 'Full HD (1080p+)', value: 'FHD', badge: '1080p' },
  { label: '4K UHD (3840×2160)', value: '4K', badge: '4K' },
  { label: '5K Retina (5120×2880)', value: '5K', badge: '5K' },
  { label: '8K Ultra (7680×4320)', value: '8K', badge: '8K' },
];

const SORT_OPTIONS: { label: string; value: SortMode; desc: string }[] = [
  { label: 'Latest', value: 'Latest', desc: 'Newest community uploads first' },
  { label: 'Top rated', value: 'Top rated', desc: 'Highest rated wallpapers by community' },
  { label: 'Most favorited', value: 'Most favorited', desc: 'Most saved to member favorites' },
  { label: 'Most viewed', value: 'Most viewed', desc: 'Trending with highest view counts' },
  { label: 'Random', value: 'Random', desc: 'Fresh shuffled discovery on load' },
];

export const DefaultFiltersModal: React.FC = () => {
  const {
    isDefaultFiltersModalOpen,
    setIsDefaultFiltersModalOpen,
    defaultFilters,
    setDefaultFilters,
    selectedCategoryId,
    selectedOrientation,
    selectedResolution,
    sortOption,
    filterFavouritesOnly,
    setSelectedCategoryId,
    setSelectedOrientation,
    setSelectedResolution,
    setSortOption,
    setFilterFavouritesOnly,
    showToast,
  } = useApp();

  const [tempCategory, setTempCategory] = useState<string>(defaultFilters.categoryId);
  const [tempOrientation, setTempOrientation] = useState<Orientation | 'All'>(defaultFilters.orientation);
  const [tempResolution, setTempResolution] = useState<ResolutionTier | 'All'>(defaultFilters.resolution);
  const [tempSort, setTempSort] = useState<SortMode>(defaultFilters.sortOption);
  const [tempFavoritesOnly, setTempFavoritesOnly] = useState<boolean>(defaultFilters.favoritesOnly);
  const [applyImmediately, setApplyImmediately] = useState<boolean>(true);

  // Sync with current defaultFilters whenever opened
  useEffect(() => {
    if (isDefaultFiltersModalOpen) {
      setTempCategory(defaultFilters.categoryId);
      setTempOrientation(defaultFilters.orientation);
      setTempResolution(defaultFilters.resolution);
      setTempSort(defaultFilters.sortOption);
      setTempFavoritesOnly(defaultFilters.favoritesOnly);
      setApplyImmediately(true);
    }
  }, [isDefaultFiltersModalOpen, defaultFilters]);

  if (!isDefaultFiltersModalOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const newDefaults = {
      categoryId: tempCategory,
      orientation: tempOrientation,
      resolution: tempResolution,
      sortOption: tempSort,
      favoritesOnly: tempFavoritesOnly,
    };

    setDefaultFilters(newDefaults);

    if (applyImmediately) {
      setSelectedCategoryId(tempCategory);
      setSelectedOrientation(tempOrientation);
      setSelectedResolution(tempResolution);
      setSortOption(tempSort);
      setFilterFavouritesOnly(tempFavoritesOnly);
    }

    setIsDefaultFiltersModalOpen(false);
  };

  const handleCopyCurrentActiveFilters = () => {
    setTempCategory(selectedCategoryId);
    setTempOrientation(selectedOrientation);
    setTempResolution(selectedResolution);
    setTempSort(sortOption);
    setTempFavoritesOnly(filterFavouritesOnly);
    showToast({
      type: 'info',
      title: 'Active Filters Loaded',
      message: 'Active gallery filters copied into the default preference form.',
    });
  };

  const handleResetToStandardDefaults = () => {
    setTempCategory('all');
    setTempOrientation('All');
    setTempResolution('All');
    setTempSort('Latest');
    setTempFavoritesOnly(false);
  };

  const getCategoryName = (id: string) => {
    if (id === 'all') return 'All Categories';
    const found = ALL_CATEGORIES_FLAT.find((c) => c.id === id);
    return found ? found.name : id;
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto vault-modal-backdrop flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="fixed inset-0 -z-10" onClick={() => setIsDefaultFiltersModalOpen(false)} />

      <div className="relative w-full max-w-2xl vault-panel rounded-[12px] p-6 sm:p-8 shadow-2xl space-y-6 text-[#F5F5F7] border border-[#3A3A3C]">
        <button
          onClick={() => setIsDefaultFiltersModalOpen(false)}
          className="vault-btn !h-8 !w-8 !p-0 absolute top-4 right-4"
          title="Close dialog"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-start gap-3.5 pb-4 border-b border-white/10">
          <div className="w-10 h-10 rounded-[10px] bg-[#0A84FF]/20 border border-[#0A84FF]/40 flex items-center justify-center text-[#409CFF] shrink-0">
            <SlidersHorizontal className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight">
              Default Homepage Filters
            </h2>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              Choose the category, orientation, resolution, and sort order you want applied automatically whenever you open or refresh the homepage.
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          {/* 1. Default Category */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#409CFF]" />
                Default Category
              </label>
              <span className="text-[11px] text-[#409CFF] font-medium">
                Current: {getCategoryName(tempCategory)}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-1 p-1 rounded-[8px] bg-black/30 border border-white/5">
              <button
                type="button"
                onClick={() => setTempCategory('all')}
                className={`px-3 py-2 rounded-[6px] text-xs font-semibold text-left transition-colors flex items-center justify-between ${
                  tempCategory === 'all'
                    ? 'bg-[#0A84FF] text-white shadow'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span>All Categories</span>
                {tempCategory === 'all' && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>

              {CATEGORIES_TREE.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setTempCategory(cat.id)}
                  className={`px-3 py-2 rounded-[6px] text-xs font-semibold text-left transition-colors flex items-center justify-between ${
                    tempCategory === cat.id
                      ? 'bg-[#0A84FF] text-white shadow'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="truncate">{cat.name}</span>
                  {tempCategory === cat.id && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              ))}
            </div>

            {/* Subcategories selector if parent is selected */}
            {tempCategory !== 'all' && (
              <div className="flex flex-wrap gap-1.5 pt-1 pl-1">
                <span className="text-[11px] text-slate-400 self-center mr-1">Subcategories:</span>
                {CATEGORIES_TREE.find((c) => c.id === tempCategory || c.children?.some((sub) => sub.id === tempCategory))?.children?.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setTempCategory(sub.id)}
                    className={`px-2 py-1 rounded text-[11px] transition-colors border ${
                      tempCategory === sub.id
                        ? 'border-[#0A84FF] bg-[#0A84FF]/20 text-[#409CFF] font-semibold'
                        : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    {sub.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 2. Orientation & Resolution Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Orientation */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
                <Monitor className="w-3.5 h-3.5 text-[#409CFF]" />
                Default Orientation
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {ORIENTATIONS.map((ori) => (
                  <button
                    key={ori.value}
                    type="button"
                    onClick={() => setTempOrientation(ori.value)}
                    className={`px-3 py-2 rounded-[8px] text-xs font-medium text-left flex items-center justify-between transition-colors border ${
                      tempOrientation === ori.value
                        ? 'border-[#0A84FF] bg-[#0A84FF]/20 text-white font-semibold'
                        : 'border-white/5 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {ori.icon}
                      <span>{ori.label}</span>
                    </div>
                    {tempOrientation === ori.value && <Check className="w-3.5 h-3.5 text-[#409CFF]" />}
                  </button>
                ))}
              </div>
            </div>

            {/* Minimum Resolution Tier */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
                <Maximize2 className="w-3.5 h-3.5 text-[#409CFF]" />
                Default Resolution Tier
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {RESOLUTIONS.map((res) => (
                  <button
                    key={res.value}
                    type="button"
                    onClick={() => setTempResolution(res.value)}
                    className={`px-3 py-2 rounded-[8px] text-xs font-medium text-left flex items-center justify-between transition-colors border ${
                      tempResolution === res.value
                        ? 'border-[#0A84FF] bg-[#0A84FF]/20 text-white font-semibold'
                        : 'border-white/5 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 font-mono font-bold text-slate-300">
                        {res.badge}
                      </span>
                      <span>{res.label}</span>
                    </div>
                    {tempResolution === res.value && <Check className="w-3.5 h-3.5 text-[#409CFF]" />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 3. Default Sort Order */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#409CFF]" />
              Default Sort Order
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {SORT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setTempSort(opt.value)}
                  className={`p-2.5 rounded-[8px] text-left transition-colors border ${
                    tempSort === opt.value
                      ? 'border-[#0A84FF] bg-[#0A84FF]/20 text-white'
                      : 'border-white/5 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>{opt.label}</span>
                    {tempSort === opt.value && <Check className="w-3.5 h-3.5 text-[#409CFF]" />}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">
                    {opt.desc}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* 4. Additional Options */}
          <div className="p-3.5 rounded-[8px] bg-white/5 border border-white/10 space-y-2.5">
            <label className="flex items-center gap-2.5 cursor-pointer text-xs text-slate-200">
              <input
                type="checkbox"
                checked={tempFavoritesOnly}
                onChange={(e) => setTempFavoritesOnly(e.target.checked)}
                className="w-4 h-4 rounded border-white/20 bg-black/40 text-[#0A84FF] focus:ring-0 focus:ring-offset-0"
              />
              <span className="flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5 text-rose-400" />
                Default to My Favourites only (requires wallpapers saved in favourites)
              </span>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer text-xs text-slate-200 pt-1 border-t border-white/5">
              <input
                type="checkbox"
                checked={applyImmediately}
                onChange={(e) => setApplyImmediately(e.target.checked)}
                className="w-4 h-4 rounded border-white/20 bg-black/40 text-[#0A84FF] focus:ring-0 focus:ring-offset-0"
              />
              <span>Apply these filter settings to the homepage view immediately upon saving</span>
            </label>
          </div>

          {/* Summary Preview */}
          <div className="p-3 rounded-[8px] bg-[#0A84FF]/10 border border-[#0A84FF]/30 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-slate-400 font-semibold">New default view:</span>
              <span className="px-2 py-0.5 rounded bg-black/40 text-white font-mono text-[11px] border border-white/10">
                {getCategoryName(tempCategory)}
              </span>
              <span className="text-slate-500">•</span>
              <span className="text-[#409CFF] font-medium">{tempOrientation}</span>
              <span className="text-slate-500">•</span>
              <span className="text-[#409CFF] font-medium">{tempResolution}</span>
              <span className="text-slate-500">•</span>
              <span className="text-amber-300 font-medium">{tempSort}</span>
            </div>

            <button
              type="button"
              onClick={handleCopyCurrentActiveFilters}
              className="text-[11px] text-[#409CFF] hover:text-white underline shrink-0 whitespace-nowrap"
            >
              Copy active view
            </button>
          </div>

          {/* Footer Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={handleResetToStandardDefaults}
              className="vault-btn text-xs text-slate-400 hover:text-white w-full sm:w-auto flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Standard defaults</span>
            </button>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setIsDefaultFiltersModalOpen(false)}
                className="vault-btn text-xs w-full sm:w-auto"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="vault-btn-primary text-xs w-full sm:w-auto flex items-center justify-center gap-1.5"
              >
                <BookmarkCheck className="w-3.5 h-3.5" />
                <span>Save Default Filters</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
