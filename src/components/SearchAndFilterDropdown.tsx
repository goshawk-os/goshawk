import React, { useRef, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { Orientation, ResolutionTier, OledFilterMode } from '../types/index';
import {
  Search,
  X,
  Sparkles,
  Check,
  RotateCcw,
} from 'lucide-react';

const OLED_PRESETS: { value: OledFilterMode; label: string; desc: string }[] = [
  { value: 'all', label: 'All Displays', desc: 'Any display' },
  { value: 'oled_master', label: 'OLED Master', desc: '>30% Pure Black' },
  { value: 'deep_shadow', label: 'Deep Shadow', desc: '>50% Dark' },
  { value: 'bright', label: 'Bright', desc: 'Light & Vivid' },
];

const ORIENTATIONS: { label: string; value: Orientation | 'All' }[] = [
  { label: 'All', value: 'All' },
  { label: 'Landscape', value: 'Landscape' },
  { label: 'Portrait', value: 'Portrait' },
  { label: 'Ultrawide', value: 'Ultrawide' },
  { label: 'Square', value: 'Square' },
];

const RESOLUTION_TIERS: { label: string; value: ResolutionTier | 'All' }[] = [
  { label: 'Any Res', value: 'All' },
  { label: '8K UHD', value: '8K' },
  { label: '5K UHD', value: '5K' },
  { label: '4K UHD', value: '4K' },
  { label: '1440p', value: 'QHD' },
  { label: '1080p', value: 'FHD' },
];

const SORT_OPTIONS: { label: string; value: 'Latest' | 'Top rated' | 'Most favorited' | 'Most viewed' | 'Oldest' | 'Random' }[] = [
  { label: 'Newest', value: 'Latest' },
  { label: 'Top rated', value: 'Top rated' },
  { label: 'Favorited', value: 'Most favorited' },
  { label: 'Viewed', value: 'Most viewed' },
  { label: 'Oldest', value: 'Oldest' },
  { label: 'Random', value: 'Random' },
];

interface SearchAndFilterDropdownProps {
  onClose?: () => void;
}

export const SearchAndFilterDropdown: React.FC<SearchAndFilterDropdownProps> = ({ onClose }) => {
  const {
    searchQuery,
    setSearchQuery,
    selectedCategoryId,
    setSelectedCategoryId,
    selectedOrientation,
    setSelectedOrientation,
    selectedResolution,
    setSelectedResolution,
    selectedColor,
    oledFilterMode,
    setOledFilterMode,
    sortOption,
    setSortOption,
    shuffleWallpapers,
    resetFilters,
    categoriesTree,
    wallpapers,
    theme,
    setIsSearchModalOpen,
  } = useApp();

  const searchInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleClose = () => {
    if (onClose) {
      onClose();
    } else {
      setIsSearchModalOpen(false);
    }
  };

  // Keyboard shortcut: Escape closes the dropdown
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Autofocus search input on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 60);
    return () => clearTimeout(timer);
  }, []);

  // Dynamic rotating tags from community wallpapers
  const dynamicPopularTags = useMemo(() => {
    const tagCountMap: Record<string, number> = {};
    const tagOriginalMap: Record<string, string> = {};

    if (Array.isArray(wallpapers)) {
      wallpapers.forEach((wp) => {
        if (Array.isArray(wp.tags)) {
          wp.tags.forEach((rawTag) => {
            if (!rawTag || typeof rawTag !== 'string') return;
            const clean = rawTag.trim().replace(/^#+/, '');
            if (!clean) return;
            const lower = clean.toLowerCase();
            tagCountMap[lower] = (tagCountMap[lower] || 0) + 1;
            if (!tagOriginalMap[lower]) {
              tagOriginalMap[lower] = clean;
            }
          });
        }
      });
    }

    const uniqueTags = Object.keys(tagCountMap).map((lower) => tagOriginalMap[lower]);
    if (uniqueTags.length === 0) return [];

    const now = new Date();
    const seedString = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}-${now.getHours() < 12 ? 'AM' : 'PM'}-tags`;
    let seed = 0;
    for (let i = 0; i < seedString.length; i++) {
      seed = (Math.imul(31, seed) + seedString.charCodeAt(i)) >>> 0;
    }

    const prng = () => {
      let t = (seed += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const shuffled = [...uniqueTags];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(prng() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    return shuffled.slice(0, 20);
  }, [wallpapers]);

  // Find active parent category for subcategories
  const activeParentCat = useMemo(() => {
    if (selectedCategoryId === 'all') return null;
    for (const cat of categoriesTree) {
      if (cat.id === selectedCategoryId) return cat;
      if (cat.children) {
        const sub = cat.children.find((c) => c.id === selectedCategoryId);
        if (sub) return cat;
      }
    }
    return null;
  }, [selectedCategoryId, categoriesTree]);

  // Filter count indicator
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (searchQuery.trim().length > 0) count++;
    if (selectedCategoryId !== 'all') count++;
    if (selectedOrientation !== 'All') count++;
    if (selectedResolution !== 'All') count++;
    if (selectedColor !== null) count++;
    if (oledFilterMode !== 'all') count++;
    if (sortOption !== 'Latest') count++;
    return count;
  }, [searchQuery, selectedCategoryId, selectedOrientation, selectedResolution, selectedColor, oledFilterMode, sortOption]);

  const hasActiveFilters = activeFilterCount > 0;

  return (
    <div
      ref={containerRef}
      className={`w-full rounded-[10px] border shadow-2xl transition-all duration-300 animate-in fade-in slide-in-from-top-2 p-3 sm:p-4 space-y-3 relative z-30 ${
        (theme === 'light' || theme === 'passive')
          ? 'bg-white/75 backdrop-blur-2xl border-slate-300 text-slate-900 shadow-slate-900/10'
          : 'bg-[#070D1B]/75 backdrop-blur-2xl border-white/20 text-white shadow-black/80'
      }`}
    >
      {/* Row 1: Search Bar, Surprise Me Button & Close Filter Button (Top Level, In One Row) */}
      <div className="flex items-center gap-2 sm:gap-3 w-full">
          {/* Search Input Bar (fills available space) */}
          <div className="relative flex-1 min-w-0">
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search 360+ wallpapers by title, tags, artist, colors, anime, games..."
              className={`w-full h-10 px-3.5 pl-10 pr-9 text-xs sm:text-sm font-medium rounded-[10px] border transition-all focus:outline-none shadow-xs ${
                (theme === 'light' || theme === 'passive')
                  ? 'bg-slate-50/90 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-[#0A84FF] focus:bg-white'
                  : 'bg-black/30 border-white/15 text-white placeholder-slate-400 focus:border-[#0A84FF] focus:bg-black/50'
              }`}
            />
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#0A84FF] pointer-events-none" />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1 rounded cursor-pointer"
                title="Clear search query"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Reset All Filters button (visible if active filters) */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="flex items-center gap-1.5 px-3 h-10 rounded-[10px] text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 transition-all cursor-pointer shrink-0"
              title="Reset all filters"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}

          {/* Surprise Me Shuffle Button */}
          <button
            type="button"
            onClick={shuffleWallpapers}
            className={`flex items-center gap-1.5 px-3.5 h-10 rounded-[10px] text-xs font-semibold border transition-all cursor-pointer shrink-0 shadow-xs ${
              (theme === 'light' || theme === 'passive')
                ? 'bg-slate-100/90 hover:bg-slate-200 border-slate-300 text-slate-800'
                : 'bg-white/10 hover:bg-white/15 border-white/15 text-[#409CFF] hover:text-white'
            }`}
            title="Shuffle random wallpapers"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#0A84FF]" />
            <span className="hidden sm:inline">Surprise Me</span>
          </button>

          {/* Close Filter Button */}
          <button
            type="button"
            onClick={handleClose}
            className="flex items-center gap-1.5 px-3.5 h-10 rounded-[10px] text-xs font-bold bg-[#0A84FF] hover:bg-[#0077ED] text-white border border-[#0A84FF] transition-all cursor-pointer shrink-0 shadow-md shadow-blue-500/20"
            title="Close filter dropdown (thumbnails move back up)"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close Filters</span>
          </button>
        </div>

        {/* Row 2: Category Row (Title Removed) */}
        <div className="w-full space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategoryId('all')}
              className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                selectedCategoryId === 'all'
                  ? 'bg-[#0A84FF] text-white border border-[#0A84FF] shadow-sm font-bold'
                  : (theme === 'light' || theme === 'passive')
                  ? 'bg-slate-100/90 hover:bg-slate-200 border border-slate-300 text-slate-700'
                  : 'bg-black/30 hover:bg-white/10 border border-white/15 text-slate-300 hover:text-white'
              }`}
            >
              <span>⚡ All Categories</span>
              {selectedCategoryId === 'all' && <Check className="w-3 h-3 ml-0.5 text-white" />}
            </button>

            {categoriesTree.map((cat) => {
              const isSelected =
                selectedCategoryId === cat.id ||
                (cat.children && cat.children.some((c) => c.id === selectedCategoryId));
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#0A84FF] text-white border border-[#0A84FF] shadow-sm font-bold'
                      : (theme === 'light' || theme === 'passive')
                      ? 'bg-slate-100/90 hover:bg-slate-200 border border-slate-300 text-slate-700'
                      : 'bg-black/30 hover:bg-white/10 border border-white/15 text-slate-300 hover:text-white'
                  }`}
                >
                  <span>{cat.name}</span>
                  {isSelected && <Check className="w-3 h-3 ml-0.5 text-white" />}
                </button>
              );
            })}
          </div>

          {/* Subcategory Row (shown when active parent has children) */}
          {activeParentCat && activeParentCat.children && activeParentCat.children.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pl-2 border-l-2 border-[#0A84FF]/50 pt-1">
              <button
                type="button"
                onClick={() => setSelectedCategoryId(activeParentCat.id)}
                className={`px-2.5 py-1 rounded-[6px] text-[11px] font-semibold transition-all cursor-pointer ${
                  selectedCategoryId === activeParentCat.id
                    ? 'bg-[#0A84FF]/30 text-white border border-[#0A84FF]'
                    : 'bg-black/30 hover:bg-white/10 border border-white/10 text-slate-300'
                }`}
              >
                All {activeParentCat.name}
              </button>
              {activeParentCat.children.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(sub.id)}
                  className={`px-2.5 py-1 rounded-[6px] text-[11px] font-semibold transition-all cursor-pointer ${
                    selectedCategoryId === sub.id
                      ? 'bg-[#0A84FF] text-white border border-[#0A84FF] font-bold shadow-xs'
                      : 'bg-black/30 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  {sub.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Row 3: Filter Bar (Titles Removed - Orientation, Resolution, OLED Engine, Sort By) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 w-full">
          {/* Segment 1: Orientation */}
          <div className="grid grid-cols-5 p-0.5 rounded-[8px] bg-black/40 border border-white/15">
            {ORIENTATIONS.map((opt) => {
              const isActive = selectedOrientation === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSelectedOrientation(opt.value)}
                  className={`py-1.5 px-1 rounded-[6px] text-[11px] font-semibold flex items-center justify-center transition-all cursor-pointer truncate ${
                    isActive
                      ? 'bg-[#0A84FF] text-white shadow-xs font-bold'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                  title={`Orientation: ${opt.label}`}
                >
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* Segment 2: Resolution */}
          <div className="grid grid-cols-6 p-0.5 rounded-[8px] bg-black/40 border border-white/15">
            {RESOLUTION_TIERS.map((opt) => {
              const isActive = selectedResolution === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSelectedResolution(opt.value)}
                  className={`py-1.5 px-0.5 rounded-[6px] text-[10px] font-semibold flex items-center justify-center transition-all cursor-pointer truncate ${
                    isActive
                      ? 'bg-[#0A84FF] text-white shadow-xs font-bold'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                  title={`Resolution: ${opt.label}`}
                >
                  <span>{opt.label.replace(' UHD', '')}</span>
                </button>
              );
            })}
          </div>

          {/* Segment 3: OLED Engine */}
          <div className="grid grid-cols-4 p-0.5 rounded-[8px] bg-black/40 border border-white/15">
            {OLED_PRESETS.map((preset) => {
              const isActive = oledFilterMode === preset.value;
              return (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setOledFilterMode(preset.value)}
                  className={`py-1.5 px-1 rounded-[6px] text-[10px] font-semibold flex items-center justify-center transition-all cursor-pointer truncate ${
                    isActive
                      ? 'bg-[#0A84FF] text-white shadow-xs font-bold'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                  title={`Display: ${preset.label} (${preset.desc})`}
                >
                  <span>{preset.value === 'oled_master' ? 'OLED' : preset.value === 'deep_shadow' ? 'Dark' : preset.value === 'bright' ? 'Bright' : 'All'}</span>
                </button>
              );
            })}
          </div>

          {/* Segment 4: Sort Order */}
          <div className="grid grid-cols-6 p-0.5 rounded-[8px] bg-black/40 border border-white/15">
            {SORT_OPTIONS.map((opt) => {
              const isActive = sortOption === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSortOption(opt.value)}
                  className={`py-1.5 px-0.5 rounded-[6px] text-[10px] font-semibold flex items-center justify-center transition-all cursor-pointer truncate ${
                    isActive
                      ? 'bg-[#0A84FF] text-white shadow-xs font-bold'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                  title={`Sort: ${opt.label}`}
                >
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 4: Tag Section (Full Width, In One Row - Titles Removed) */}
        {dynamicPopularTags.length > 0 && (
          <div className="w-full overflow-x-auto no-scrollbar py-0.5">
            <div className="flex items-center gap-1.5 flex-nowrap">
              {dynamicPopularTags.map((tag) => {
                const isTagActive = searchQuery.toLowerCase().includes(tag.toLowerCase());
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setSearchQuery(isTagActive ? '' : tag);
                    }}
                    className={`px-2.5 py-1 rounded-[6px] border text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-xs ${
                      isTagActive
                        ? 'border-[#0A84FF] text-white bg-[#0A84FF] shadow-xs font-bold'
                        : (theme === 'light' || theme === 'passive')
                        ? 'border-slate-300 text-slate-700 bg-slate-100/90 hover:bg-slate-200'
                        : 'border-white/15 text-slate-300 hover:border-[#64ACFF] hover:text-white bg-black/30 hover:bg-white/10'
                    }`}
                  >
                    #{tag}
                  </button>
                );
              })}
            </div>
          </div>
        )}
    </div>
  );
};
