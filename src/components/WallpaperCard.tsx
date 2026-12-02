import React from 'react';
import { Wallpaper } from '../types';
import { useApp } from '../context/AppContext';
import { resolveWallpaperImageUrl } from '../utils/dbStorage';
import { buildWallpaperAltText } from '../utils/socialShare';
import {
  Download,
  Heart,
  Bookmark,
  Eye,
  Edit3,
  Trash2,
  Sliders,
} from 'lucide-react';

interface WallpaperCardProps {
  wallpaper: Wallpaper;
  priority?: boolean;
  isLcpCandidate?: boolean;
}

export const WallpaperCard: React.FC<WallpaperCardProps> = ({
  wallpaper,
  priority = false,
  isLcpCandidate = false,
}) => {
  const {
    currentUser,
    isAdmin,
    markWallpaperAsViewed,
    setSelectedWallpaper,
    openPhotopeaStudio,
    openUserProfilePage,
    toggleFavorite,
    downloadWallpaper,
    deleteWallpaper,
    setEditingWallpaper,
    collections,
    openAddToCollectionModal,
    theme,
  } = useApp();

  const isFavorited = currentUser ? currentUser.favorites.includes(wallpaper.id) : false;
  const isInAnyCollection = Array.isArray(collections)
    ? collections.some(
        (c) =>
          Boolean(c) &&
          (Boolean(Array.isArray(c.wallpaper_ids) && c.wallpaper_ids.includes(wallpaper.id)) ||
            Boolean(Array.isArray(c.items) && c.items.some((i) => i && i.id === wallpaper.id)))
      )
    : false;

  const [isConfirmingDelete, setIsConfirmingDelete] = React.useState(false);

  React.useEffect(() => {
    if (isConfirmingDelete) {
      const timer = setTimeout(() => setIsConfirmingDelete(false), 4500);
      return () => clearTimeout(timer);
    }
  }, [isConfirmingDelete]);

  const handleClickCard = () => {
    markWallpaperAsViewed(wallpaper.id);
    setSelectedWallpaper(wallpaper);
  };

  const handleAdminEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingWallpaper(wallpaper);
  };

  const handleAdminDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isConfirmingDelete) {
      setIsConfirmingDelete(true);
      return;
    }
    deleteWallpaper(wallpaper.id);
    setIsConfirmingDelete(false);
  };

  const imageSrc = resolveWallpaperImageUrl(wallpaper.thumbnail || wallpaper.url);
  const isLocalThumb = imageSrc.startsWith('/uploads/thumbnails/');
  const thumbSrcSet = isLocalThumb
    ? `${imageSrc}?w=320 320w, ${imageSrc}?w=480 480w`
    : undefined;

  const wallpaperPath = `/wallpaper/${encodeURIComponent(wallpaper.id)}`;
  const canonicalItemUrl = `https://mydesktop.club${wallpaperPath}`;

  const handleAnchorClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    handleClickCard();
  };

  return (
    <article
      onClick={handleClickCard}
      itemScope
      itemType="https://schema.org/ImageObject"
      className="vault-card group relative overflow-hidden flex flex-col cursor-pointer transition-all duration-200 hover:-translate-y-0.5"
    >
      <meta itemProp="name" content={wallpaper.title || 'Ultra HD Wallpaper'} />
      <meta itemProp="url" content={canonicalItemUrl} />
      <meta itemProp="acquireLicensePage" content={canonicalItemUrl} />
      {wallpaper.uploader_name && <meta itemProp="author" content={wallpaper.uploader_name} />}
      {/* Wallpaper Image Container */}
      <div className={`relative w-full h-52 sm:h-56 overflow-hidden ${(theme === 'light' || theme === 'passive') ? 'bg-slate-200' : 'bg-[#070D1B]'}`}>
        <a
          href={wallpaperPath}
          onClick={handleAnchorClick}
          aria-label={`View ${wallpaper.title || 'Ultra HD Wallpaper'} (${wallpaper.resolution_tier || '4K'})`}
          className="block w-full h-full"
        >
          <img
            itemProp="thumbnail"
            src={imageSrc}
            srcSet={thumbSrcSet}
            sizes={isLocalThumb ? '(max-width: 639px) 92vw, (max-width: 1023px) 46vw, 320px' : undefined}
            alt={buildWallpaperAltText(wallpaper)}
            width={640}
            height={360}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={isLcpCandidate ? 'high' : 'auto'}
            decoding={isLcpCandidate ? 'sync' : 'async'}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
            onError={(e) => {
              const target = e.currentTarget;
              const thumbFallback = resolveWallpaperImageUrl(wallpaper.thumbnail) || wallpaper.thumbnail;
              if (thumbFallback && target.src !== thumbFallback && !target.dataset.fallbackApplied) {
                target.dataset.fallbackApplied = '1';
                target.src = thumbFallback;
              }
            }}
          />
        </a>
        <meta itemProp="contentUrl" content={imageSrc} />

        {/* Subtle dark gradient overlay - appears on hover */}
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/85 via-black/20 to-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-200" />

        {/* Top Information Tags & Admin Badges - ONLY shown on mouse hover */}
        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between pointer-events-none z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="image-overlay-badge px-2 py-0.5 rounded-[6px] text-[10px] font-bold font-mono tracking-wider bg-black/60 backdrop-blur-md text-white border border-white/20 shadow-md">
              {wallpaper.resolution_tier}
            </span>
            <span className="image-overlay-badge px-1.5 py-0.5 rounded-[6px] text-[10px] font-medium font-mono bg-black/50 backdrop-blur-md text-slate-200 border border-white/20 shadow-md">
              {wallpaper.width}×{wallpaper.height}
            </span>
            {wallpaper.file_size_formatted && (
              <span className="image-overlay-badge px-1.5 py-0.5 rounded-[6px] text-[10px] font-mono text-slate-300 bg-black/50 backdrop-blur-md border border-white/20 shadow-md hidden sm:inline-block">
                {wallpaper.file_size_formatted}
              </span>
            )}
            {wallpaper.tags?.some((t) => t.toUpperCase() === 'OLED') && (
              <span className="image-overlay-badge px-1.5 py-0.5 rounded-[6px] text-[10px] font-mono font-bold bg-amber-500/20 text-amber-400 border border-amber-500/40 shadow-md">
                OLED
              </span>
            )}
            {wallpaper.is_nsfw && (
              <span className="image-overlay-badge px-1.5 py-0.5 rounded-[6px] text-[10px] font-extrabold tracking-wider bg-rose-600/90 text-white border border-rose-400/80 shadow-md">
                18+ NSFW
              </span>
            )}
          </div>

          {/* Admin Indicator Badge if user is admin */}
          {isAdmin && (
            <div className="flex items-center gap-1 pointer-events-auto">
              <button
                onClick={handleAdminEdit}
                className="p-1.5 rounded-[6px] bg-black/60 backdrop-blur-md hover:bg-[#0A84FF] text-white border border-white/20 transition-colors shadow-md"
                title="Edit Wallpaper Details"
              >
                <Edit3 className="w-3 h-3" />
              </button>

              {isConfirmingDelete ? (
                <button
                  onClick={handleAdminDelete}
                  className="px-2 py-1 rounded-[6px] bg-rose-600 hover:bg-rose-700 text-white border border-rose-400/60 flex items-center gap-1 text-[10px] font-bold shadow-lg animate-pulse"
                  title="Click again to confirm permanent deletion"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Delete?</span>
                </button>
              ) : (
                <button
                  onClick={handleAdminDelete}
                  className="p-1.5 rounded-[6px] bg-black/60 backdrop-blur-md hover:bg-rose-600 text-white border border-white/20 transition-colors shadow-md"
                  title="Admin: Delete from gallery"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Bottom Actions Overlay (visible on mobile, hover-revealed on desktop) */}
        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none z-10 opacity-95 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200">
          {/* Left: Views Counter & Clickable Creator Attribution */}
          <div className="flex items-center gap-1.5 min-w-0 pointer-events-auto">
            <div className="image-overlay-badge flex items-center gap-1 px-2 py-1 rounded-[6px] bg-black/65 backdrop-blur-md text-[11px] !text-white border border-white/20 shadow-md shrink-0">
              <Eye className="w-3 h-3 text-[#409CFF]" />
              <span className="font-mono tabular-nums font-medium !text-white">{wallpaper.views}</span>
            </div>
            {wallpaper.uploader_name && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openUserProfilePage(wallpaper.uploader_id || wallpaper.uploader_name, wallpaper.uploader_name);
                }}
                className="image-overlay-action hidden sm:inline-flex items-center px-2 py-1 rounded-[6px] bg-black/65 hover:bg-black/85 backdrop-blur-md text-[11px] !text-white hover:!text-white border border-white/15 shadow-md truncate max-w-[105px] transition-colors cursor-pointer"
                title={`View ${wallpaper.uploader_name}'s creator portfolio`}
              >
                <span className="truncate !text-white">{wallpaper.uploader_name}</span>
              </button>
            )}
          </div>

          {/* Quick Actions: Preview Setup, Collect, Favorite & Download */}
          <div className="flex items-center gap-1.5 pointer-events-auto shrink-0">
            {/* 1-Click Open in DesktopShop Creative Suite */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                markWallpaperAsViewed(wallpaper.id);
                openPhotopeaStudio(wallpaper);
              }}
              className="image-overlay-action p-1.5 rounded-[6px] border border-white/20 bg-black/65 backdrop-blur-md hover:border-cyan-400 hover:bg-cyan-500/30 transition-all !text-white hover:!text-white shadow-md cursor-pointer"
              title="Open in MyDesktop Studio (Editor, AI Studio, 4K Upscaler, Setup Sim & Multi-Screen)"
            >
              <Sliders className="w-3.5 h-3.5" />
            </button>

            {/* Quick Collection Bookmark Button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openAddToCollectionModal(wallpaper);
              }}
              className={`image-overlay-action p-1.5 rounded-[6px] border border-white/20 bg-black/65 backdrop-blur-md hover:border-[#64ACFF] hover:bg-[#0A84FF]/20 transition-all !text-white hover:!text-white shadow-md cursor-pointer ${
                isInAnyCollection ? 'border-[#0A84FF]/60 bg-[#0A84FF]/30' : ''
              }`}
              title={isInAnyCollection ? 'In collection (click to manage)' : 'Save to Collection / Moodboard'}
            >
              <Bookmark
                className={`w-3.5 h-3.5 transition-colors ${
                  isInAnyCollection ? 'fill-[#409CFF] text-[#409CFF]' : 'hover:text-[#409CFF]'
                }`}
              />
            </button>

            {/* Quick Favorite Heart Button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleFavorite(wallpaper.id);
              }}
              className={`image-overlay-action p-1.5 rounded-[6px] border border-white/20 bg-black/65 backdrop-blur-md hover:border-rose-400 hover:bg-rose-500/20 transition-all !text-white hover:!text-white shadow-md cursor-pointer ${
                isFavorited ? 'border-rose-500/60 bg-rose-500/30' : ''
              }`}
              title={isFavorited ? 'Remove from favourites' : 'Save to favourites'}
            >
              <Heart
                className={`w-3.5 h-3.5 transition-colors ${
                  isFavorited ? 'fill-rose-500 text-rose-500' : 'hover:text-rose-400'
                }`}
              />
            </button>

            {/* Quick Download Button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                downloadWallpaper(wallpaper);
              }}
              className="px-2.5 py-1 rounded-[6px] bg-[#0A84FF] hover:bg-[#0071E3] !text-white hover:!text-white text-[11px] font-bold shadow-md flex items-center gap-1 transition-all cursor-pointer"
              title="Download wallpaper"
            >
              <Download className="w-3 h-3" />
              <span className="hidden xs:inline sm:inline">Download</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
