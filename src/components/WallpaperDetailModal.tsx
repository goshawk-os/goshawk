import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { resolveWallpaperImageUrl } from '../utils/dbStorage';
import { buildSocialShareLinks, buildWallpaperAltText } from '../utils/socialShare';
import { extractVisualEntities, extractRelatedEntityEcosystem, buildCreatorUrlPath } from '../../shared/seoMetadata';
import {
  X,
  Download,
  Heart,
  Star,
  Share2,
  Maximize2,
  Minimize2,
  Monitor,
  Crop,
  SidebarClose,
  SidebarOpen,
  Layers,
  Moon,
  Palette,
  Sliders,
  Tag,
  Bookmark,
  Lock,
  Zap,
  Copy,
  Check,
  Smartphone,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import { useWallpaperColorAnalysis } from '../hooks/useWallpaperColorAnalysis';

export const WallpaperDetailModal: React.FC = () => {
  const {
    selectedWallpaper,
    setSelectedWallpaper,
    currentUser,
    toggleFavorite,
    rateWallpaper,
    downloadWallpaper,
    openAddToCollectionModal,
    setMockupWallpaper,
    setCropperWallpaper,
    openMultiDisplaySplitter,
    openPhotopeaStudio,
    openDesktopShop,
    openUpscaler,
    setSelectedColor,
    setSearchQuery,
    resetFilters,
    navigateToAestheticCluster,
    navigateToAestheticPack,
    openUserProfilePage,
    setActiveTab,
    showToast,
    updateWallpaper,
    setIsAuthModalOpen,
    setAuthModalTab,
    theme,
  } = useApp();

  const [newTagInput, setNewTagInput] = useState('');

  const [isZoomed, setIsZoomed] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [isOledDarkroom, setIsOledDarkroom] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showFacebookPanel, setShowFacebookPanel] = useState(false);
  const [showInstagramPanel, setShowInstagramPanel] = useState(false);
  const [copiedInstagramCaption, setCopiedInstagramCaption] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  // Analyze colors and OLED metrics for selected wallpaper
  const { analysis: colorAnalysis, isLoading: isAnalyzingColors } = useWallpaperColorAnalysis(
    selectedWallpaper?.url,
    selectedWallpaper?.thumbnail
  );

  const handleAddTag = () => {
    if (!selectedWallpaper || !newTagInput.trim()) return;
    const cleanTag = newTagInput.trim().replace(/^#+/, '').trim();
    if (!cleanTag) return;

    const currentTags = Array.isArray(selectedWallpaper.tags) ? selectedWallpaper.tags : [];
    const alreadyHas = currentTags.some((t) => t.toLowerCase() === cleanTag.toLowerCase());
    if (alreadyHas) {
      showToast({
        type: 'info',
        title: 'Tag already exists',
        message: `#${cleanTag} is already attached to this wallpaper.`,
      });
      setNewTagInput('');
      return;
    }

    const updatedTags = [...currentTags, cleanTag];
    updateWallpaper(selectedWallpaper.id, { tags: updatedTags });
    setSelectedWallpaper({ ...selectedWallpaper, tags: updatedTags });
    setNewTagInput('');
    showToast({
      type: 'success',
      title: 'Tag Added',
      message: `Added #${cleanTag} to image tags.`,
    });
  };

  const handleRemoveTag = (tagToRemove: string) => {
    if (!selectedWallpaper) return;
    const currentTags = Array.isArray(selectedWallpaper.tags) ? selectedWallpaper.tags : [];
    const updatedTags = currentTags.filter((t) => t.toLowerCase() !== tagToRemove.toLowerCase());
    updateWallpaper(selectedWallpaper.id, { tags: updatedTags });
    setSelectedWallpaper({ ...selectedWallpaper, tags: updatedTags });
    showToast({
      type: 'info',
      title: 'Tag Removed',
      message: `Removed #${tagToRemove.replace(/^#+/, '')}.`,
    });
  };

  const [displayUrl, setDisplayUrl] = useState<string>(() => {
    if (!selectedWallpaper) return '';
    return resolveWallpaperImageUrl(selectedWallpaper.url) || selectedWallpaper.thumbnail || selectedWallpaper.url;
  });

  useEffect(() => {
    if (!selectedWallpaper) {
      setDisplayUrl('');
      return;
    }
    let isMounted = true;
    const initial = resolveWallpaperImageUrl(selectedWallpaper.url) || selectedWallpaper.thumbnail || selectedWallpaper.url;
    setDisplayUrl(initial);

    // Verify if direct candidate URL loads as a real image or returns 404 XML
    const testImg = new Image();
    testImg.onload = () => {
      if (isMounted) setDisplayUrl(initial);
    };
    testImg.onerror = () => {
      const thumbFallback = resolveWallpaperImageUrl(selectedWallpaper.thumbnail) || selectedWallpaper.thumbnail;
      if (isMounted && thumbFallback) {
        setDisplayUrl(thumbFallback);
      }
    };
    testImg.src = initial;

    return () => {
      isMounted = false;
    };
  }, [selectedWallpaper?.id, selectedWallpaper?.url, selectedWallpaper?.thumbnail]);

  useEffect(() => {
    setCopiedLink(false);
    setShowFacebookPanel(false);
    setShowInstagramPanel(false);
    setCopiedInstagramCaption(false);
    setCopiedPrompt(false);
  }, [selectedWallpaper?.id]);

  if (!selectedWallpaper) return null;

  const isFavorited = currentUser ? currentUser.favorites.includes(selectedWallpaper.id) : false;
  const visualEntities = extractVisualEntities(selectedWallpaper);
  const ecosystem = extractRelatedEntityEcosystem(selectedWallpaper);

  const shareLinks = buildSocialShareLinks(selectedWallpaper);
  const canonicalShareUrl = shareLinks.shareUrl;
  const shareTitle = shareLinks.shareTitle;
  const shareText = shareLinks.shareText;

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(canonicalShareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
      showToast({
        type: 'success',
        title: 'Share Link Copied',
        message: 'Direct wallpaper URL copied to clipboard.',
      });
    } catch {
      showToast({
        type: 'error',
        title: 'Copy Failed',
        message: 'Unable to copy link to clipboard.',
      });
    }
  };

  const handleCopyInstagramCaption = async () => {
    try {
      await navigator.clipboard.writeText(shareLinks.instagramCaption);
      setCopiedInstagramCaption(true);
      setTimeout(() => setCopiedInstagramCaption(false), 2500);
      showToast({
        type: 'success',
        title: 'Caption & Hashtags Copied',
        message: 'Paste this caption when posting to Instagram Feed or Stories.',
      });
    } catch {
      showToast({
        type: 'error',
        title: 'Copy Failed',
        message: 'Unable to copy caption to clipboard.',
      });
    }
  };

  const handleInstagramShare = async () => {
    // Copy formatted caption + link automatically
    try {
      await navigator.clipboard.writeText(shareLinks.instagramCaption);
      setCopiedInstagramCaption(true);
      setTimeout(() => setCopiedInstagramCaption(false), 2500);
    } catch {}

    // On mobile browsers that support sharing image files natively, offer direct OS share sheet
    if (typeof navigator !== 'undefined' && typeof (navigator as any).canShare === 'function' && typeof navigator.share === 'function') {
      try {
        const imgSrc = displayUrl || shareLinks.mediaUrl;
        const resp = await fetch(imgSrc);
        if (resp.ok) {
          const blob = await resp.blob();
          const ext = blob.type.includes('png') ? 'png' : 'jpg';
          const safeFileName = `${shareTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'wallpaper'}.${ext}`;
          const file = new File([blob], safeFileName, { type: blob.type || 'image/jpeg' });
          if ((navigator as any).canShare({ files: [file] })) {
            await navigator.share({
              title: shareTitle,
              text: shareLinks.instagramCaption,
              files: [file],
            });
            return;
          }
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }

    setShowFacebookPanel(false);
    setShowInstagramPanel((prev) => !prev);
  };

  const handleFacebookShareClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    // Copy canonical share URL automatically so if Meta's sharer dialog hangs on submit,
    // the user can paste it directly into a Facebook post without losing momentum.
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(canonicalShareUrl).then(() => {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 3000);
      }).catch(() => {});
    }
    setShowInstagramPanel(false);
    setShowFacebookPanel(true);

    // sharer.php relies on calling window.close() after posting, which browsers block on tabs
    // opened via <a target="_blank" rel="noopener">. Opening a sized popup synchronously on
    // top-level domains restores native auto-close and keeps "Share on a Page you manage".
    try {
      if (typeof window !== 'undefined' && window.self === window.top) {
        const w = 640;
        const h = 560;
        const left = Math.max(0, Math.round((window.screen?.width || 1280) / 2 - w / 2));
        const top = Math.max(0, Math.round((window.screen?.height || 800) / 2 - h / 2));
        const popup = window.open(
          shareLinks.facebookPopup,
          'facebook-share-dialog',
          `width=${w},height=${h},left=${left},top=${top},menubar=no,toolbar=no,status=no,scrollbars=yes,resizable=yes`
        );
        if (popup) {
          e.preventDefault();
          popup.focus();
        }
      }
    } catch {}
  };

  const handleNativeDeviceShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: canonicalShareUrl,
        });
        showToast({
          type: 'success',
          title: 'Shared Successfully',
          message: 'Wallpaper link shared.',
        });
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          handleCopyShareLink();
        }
      }
    } else {
      handleCopyShareLink();
    }
  };

  const handleDownload = () => {
    if (displayUrl && (displayUrl.startsWith('blob:') || displayUrl.startsWith('data:'))) {
      const link = document.createElement('a');
      link.href = displayUrl;
      link.download = selectedWallpaper.original_filename || `${selectedWallpaper.title.toLowerCase().replace(/[^a-z0-9]/g, '-')}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast({
        type: 'success',
        title: 'Downloading Wallpaper',
        message: `Saved ${selectedWallpaper.title} in original resolution.`,
      });
    } else {
      downloadWallpaper(selectedWallpaper);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto vault-modal-backdrop flex items-center justify-center p-2 sm:p-3 md:p-4 animate-in fade-in duration-200">
      {/* Backdrop click to close */}
      <div
        className="fixed inset-0 -z-10"
        onClick={() => setSelectedWallpaper(null)}
      />

      {/* Screen-filling Modal Container (occupies 98vw and 95vh) */}
      <div
        itemScope
        itemType="https://schema.org/ItemPage"
        className={`relative w-[98vw] max-w-[1880px] h-[95vh] max-h-[96vh] flex flex-col lg:flex-row vault-panel rounded-[10px] overflow-hidden shadow-2xl ${
          (theme === 'light' || theme === 'passive') ? 'bg-white border border-slate-300 text-slate-900' : 'border border-white/20 text-[#F5F5F7]'
        }`}
      >
        <meta itemProp="url" content={canonicalShareUrl} />
        {/* Floating Close Button */}
        <button
          onClick={() => setSelectedWallpaper(null)}
          className="absolute top-3.5 right-3.5 z-40 vault-btn !h-8.5 !w-8.5 !p-0 shadow-xl"
          title="Close preview (Esc)"
        >
          <X className="w-4 h-4" />
        </button>

        {/* LEFT / CENTER: Grand Expansive High-Res Image Preview (Fills most of screen) */}
        <div
          itemProp="primaryImageOfPage"
          itemScope
          itemType="https://schema.org/ImageObject"
          className={`${
            isSidebarOpen ? 'lg:w-[74%] xl:w-[77%]' : 'w-full'
          } h-[60vh] lg:h-full ${isOledDarkroom ? 'bg-[#000000]' : 'bg-[#03060E]'} relative flex items-center justify-center overflow-hidden p-2 sm:p-4 transition-all duration-300`}
        >
          <meta itemProp="name" content={selectedWallpaper.title || 'Ultra HD Wallpaper'} />
          <meta itemProp="acquireLicensePage" content={canonicalShareUrl} />
          <meta itemProp="thumbnail" content={resolveWallpaperImageUrl(selectedWallpaper.thumbnail || selectedWallpaper.url)} />
          {/* Subtle background glow from wallpaper */}
          {!isOledDarkroom && (
            <div
              className="absolute inset-0 opacity-15 filter blur-3xl pointer-events-none scale-125"
              style={{
                backgroundImage: `url(${displayUrl || resolveWallpaperImageUrl(selectedWallpaper.thumbnail || selectedWallpaper.url)})`,
                backgroundPosition: 'center',
                backgroundSize: 'cover',
              }}
            />
          )}

          {/* Wallpaper Image Container */}
          <div
            className={`w-full h-full flex items-center justify-center cursor-pointer transition-transform duration-300 ${
              isZoomed ? 'scale-125 cursor-zoom-out' : 'cursor-zoom-in'
            }`}
            onClick={() => setIsZoomed(!isZoomed)}
            title={isZoomed ? 'Click to zoom out' : 'Click to zoom in'}
          >
            <img
              itemProp="contentUrl"
              src={displayUrl || resolveWallpaperImageUrl(selectedWallpaper.url)}
              alt={buildWallpaperAltText(selectedWallpaper)}
              className={`max-h-[55vh] lg:max-h-[88vh] w-auto max-w-full object-contain rounded-[8px] select-none shadow-2xl transition-all ${
                isOledDarkroom ? 'border-0 shadow-none' : 'border border-white/5'
              }`}
              onError={(e) => {
                const target = e.currentTarget;
                const thumbFallback = resolveWallpaperImageUrl(selectedWallpaper.thumbnail) || selectedWallpaper.thumbnail;
                if (thumbFallback && target.src !== thumbFallback && !target.dataset.fallbackApplied) {
                  target.dataset.fallbackApplied = '1';
                  target.src = thumbFallback;
                  setDisplayUrl(thumbFallback);
                }
              }}
            />
          </div>

          {/* Floating Image Control Bar */}
          <div className="absolute bottom-3.5 left-3.5 right-3.5 sm:right-auto flex items-center justify-between sm:justify-start gap-2 bg-[#070D1B]/95 border border-[#3A3A3C] rounded-[10px] px-3 py-2 backdrop-blur-md shadow-2xl text-xs text-white z-20">
            {/* Zoom / Fit */}
            <button
              onClick={() => setIsZoomed(!isZoomed)}
              className="flex items-center gap-1.5 hover:text-[#409CFF] transition-colors cursor-pointer"
              title={isZoomed ? 'Fit to Screen' : 'Zoom 125%'}
            >
              {isZoomed ? <Minimize2 className="w-3.5 h-3.5 text-[#409CFF]" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isZoomed ? 'Fit view' : 'Zoom'}</span>
            </button>

            <span className="text-[#3A3A3C]">|</span>

            {/* OLED Darkroom Simulator Toggle */}
            <button
              onClick={() => setIsOledDarkroom(!isOledDarkroom)}
              className={`flex items-center gap-1.5 transition-colors cursor-pointer ${
                isOledDarkroom ? 'text-amber-400 font-bold' : 'hover:text-[#409CFF] text-slate-300'
              }`}
              title="OLED Darkroom Mode: Pitch-black background to preview bezel blending & infinite contrast"
            >
              <Moon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isOledDarkroom ? 'OLED Darkroom: ON' : 'OLED Mode'}</span>
            </button>

            <span className="text-[#3A3A3C]">|</span>

            {/* Resolution and Dimensions */}
            <div className="flex items-center gap-1.5 font-mono text-[11px]">
              <span className="px-1.5 py-0.5 rounded bg-[#0A84FF]/20 text-[#409CFF] font-bold border border-[#0A84FF]/30">
                {selectedWallpaper.resolution_tier} UHD
              </span>
              <span className="text-slate-300">
                {selectedWallpaper.width} × {selectedWallpaper.height}
              </span>
            </div>

            <span className="text-[#3A3A3C]">|</span>

            {/* Toggle Full Screen Immersive View */}
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="hidden lg:flex items-center gap-1.5 hover:text-[#409CFF] transition-colors cursor-pointer"
              title={isSidebarOpen ? 'Collapse specs sidebar (Immersive full screen)' : 'Show specs sidebar'}
            >
              {isSidebarOpen ? (
                <>
                  <SidebarClose className="w-3.5 h-3.5 text-[#409CFF]" />
                  <span>Expand view</span>
                </>
              ) : (
                <>
                  <SidebarOpen className="w-3.5 h-3.5 text-[#409CFF]" />
                  <span>Show details</span>
                </>
              )}
            </button>

            {/* Direct Quick Download */}
            <button
              onClick={() => downloadWallpaper(selectedWallpaper)}
              className="sm:hidden vault-btn !h-7 !px-2 text-[11px]"
            >
              <Download className="w-3 h-3 text-[#409CFF]" />
            </button>
          </div>
        </div>

        {/* RIGHT: Technical Specs, Actions & Details Sidebar */}
        {isSidebarOpen && (
          <div className={`lg:w-[330px] xl:w-[360px] lg:min-w-[320px] h-[40vh] lg:h-full p-4 sm:p-5 flex flex-col justify-between overflow-y-auto space-y-4 border-t lg:border-t-0 lg:border-l shrink-0 transition-colors ${
            (theme === 'light' || theme === 'passive') ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#070D1B] border-[#3A3A3C]'
          }`}>
            <div className="space-y-4">
              {/* Category Breadcrumbs */}
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#0066CC] dark:text-[#409CFF] uppercase tracking-wider">
                  {(Array.isArray(selectedWallpaper.category_path) && selectedWallpaper.category_path.length > 0
                    ? selectedWallpaper.category_path
                    : [selectedWallpaper.category_id || 'General']
                  ).join(' › ')}
                </span>
              </div>

              {/* Title, Creator Attribution & Description / AI Prompt Sharing */}
              <div>
                <h2 itemProp="name" className={`text-lg sm:text-xl font-bold leading-tight ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                  {selectedWallpaper.title}
                </h2>
                {selectedWallpaper.uploader_name && (
                  <div className="mt-1 flex items-center gap-1.5 text-[11px]">
                    <span className={(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}>Curated by</span>
                    <a
                      href={buildCreatorUrlPath(selectedWallpaper.uploader_name, selectedWallpaper.uploader_id)}
                      onClick={(e) => {
                        e.preventDefault();
                        setSelectedWallpaper(null);
                        openUserProfilePage(
                          selectedWallpaper.uploader_id || selectedWallpaper.uploader_name,
                          selectedWallpaper.uploader_name
                        );
                      }}
                      className="font-semibold text-[#0066CC] dark:text-[#409CFF] hover:underline"
                    >
                      {selectedWallpaper.uploader_name}
                    </a>
                  </div>
                )}
                <p className={`text-xs mt-1 leading-relaxed ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-300'}`}>
                  {selectedWallpaper.description}
                </p>
                {(() => {
                  const promptMatch = selectedWallpaper.description?.match(/Prompt:\s*"([^"]+)"/i);
                  const aiPrompt = promptMatch?.[1]?.trim();
                  if (!aiPrompt) return null;
                  return (
                    <div
                      className={`mt-2.5 p-2.5 rounded-[8px] border space-y-1.5 ${
                        (theme === 'light' || theme === 'passive')
                          ? 'bg-blue-50/70 border-blue-200 text-slate-800'
                          : 'bg-[#0A84FF]/10 border-[#0A84FF]/25 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-[#0A84FF] flex items-center gap-1">
                          <Zap className="w-3 h-3" />
                          AI Generation Prompt
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(aiPrompt).then(() => {
                              setCopiedPrompt(true);
                              setTimeout(() => setCopiedPrompt(false), 2000);
                            }).catch(() => {});
                          }}
                          className="text-[10px] font-semibold text-[#0A84FF] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          {copiedPrompt ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedPrompt ? 'Copied!' : 'Copy Prompt'}</span>
                        </button>
                      </div>
                      <p className={`text-[11px] font-mono leading-relaxed select-all ${
                        (theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-200'
                      }`}>
                        &ldquo;{aiPrompt}&rdquo;
                      </p>
                    </div>
                  );
                })()}
              </div>

              {/* Specs Table */}
              <div className={`grid grid-cols-2 gap-2 p-3 rounded-[10px] text-xs border ${
                (theme === 'light' || theme === 'passive') ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-[#0A1224]/80 border-[#3A3A3C]'
              }`}>
                <div>
                  <span className={`text-[10px] uppercase tracking-wider block font-mono ${(theme === 'light' || theme === 'passive') ? 'text-slate-500 font-bold' : 'text-slate-400'}`}>
                    Dimensions
                  </span>
                  <span className={`font-semibold font-mono ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                    {selectedWallpaper.width} × {selectedWallpaper.height}
                  </span>
                </div>
                <div>
                  <span className={`text-[10px] uppercase tracking-wider block font-mono ${(theme === 'light' || theme === 'passive') ? 'text-slate-500 font-bold' : 'text-slate-400'}`}>
                    File Size
                  </span>
                  <span className={`font-semibold font-mono ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                    {selectedWallpaper.file_size_formatted}
                  </span>
                </div>
                <div>
                  <span className={`text-[10px] uppercase tracking-wider block font-mono ${(theme === 'light' || theme === 'passive') ? 'text-slate-500 font-bold' : 'text-slate-400'}`}>
                    Resolution
                  </span>
                  <span className="font-semibold text-[#0066CC] dark:text-[#409CFF]">
                    {selectedWallpaper.resolution_tier} UHD
                  </span>
                </div>
                <div>
                  <span className={`text-[10px] uppercase tracking-wider block font-mono ${(theme === 'light' || theme === 'passive') ? 'text-slate-500 font-bold' : 'text-slate-400'}`}>
                    Orientation
                  </span>
                  <span className={`font-semibold ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                    {selectedWallpaper.orientation}
                  </span>
                </div>
              </div>

              {/* Visual Entity Profile (Style, Finish & Color Models) */}
              <div className={`p-3 rounded-[10px] space-y-1.5 text-xs border ${
                (theme === 'light' || theme === 'passive') ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-[#0A1224]/60 border-white/10 text-slate-300'
              }`}>
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[10px] uppercase tracking-wider font-mono font-bold ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>
                    Visual Entities
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/25 inline-block shrink-0"
                      style={{ backgroundColor: visualEntities.dominantColor }}
                    />
                    <span className={(theme === 'light' || theme === 'passive') ? 'text-slate-900 font-semibold' : 'text-white font-semibold'}>
                      {visualEntities.dominantColor}
                    </span>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] opacity-80">Style / Finish:</span>
                  <span className={`text-[11px] font-semibold text-right ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-slate-100'}`}>
                    {visualEntities.textureStyle} · {visualEntities.finishType}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] opacity-80">Palette:</span>
                  <span className="text-[11px] font-medium text-right text-[#0066CC] dark:text-[#409CFF]">
                    {visualEntities.paletteNames.slice(0, 3).join(', ')}
                  </span>
                </div>
                <div className={`pt-1.5 mt-1 border-t space-y-1 ${(theme === 'light' || theme === 'passive') ? 'border-slate-200' : 'border-white/10'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] opacity-80">Aesthetic:</span>
                    <a
                      href={ecosystem.primaryAesthetic.path}
                      onClick={(e) => {
                        e.preventDefault();
                        setSelectedWallpaper(null);
                        navigateToAestheticCluster(ecosystem.primaryAesthetic.slug);
                      }}
                      className="text-[11px] font-semibold text-right text-[#0066CC] dark:text-[#409CFF] hover:underline"
                    >
                      {ecosystem.primaryAesthetic.shortLabel}
                    </a>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] opacity-80">Setup Pack:</span>
                    <a
                      href={ecosystem.recommendedPack.path}
                      onClick={(e) => {
                        e.preventDefault();
                        setSelectedWallpaper(null);
                        navigateToAestheticPack(ecosystem.recommendedPack.slug);
                      }}
                      className="text-[11px] font-semibold text-right text-emerald-600 dark:text-emerald-400 hover:underline"
                    >
                      {ecosystem.recommendedPack.shortLabel}
                    </a>
                  </div>
                  <div className={`text-[10.5px] leading-relaxed pt-0.5 ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'}`}>
                    <span className="opacity-80 mr-1">Related Entities:</span>
                    {ecosystem.relatedTerms.map((term, idx) => (
                      <React.Fragment key={term}>
                        {idx > 0 && <span className="mx-1" aria-hidden="true">·</span>}
                        <button
                          type="button"
                          onClick={() => {
                            resetFilters();
                            setSearchQuery(term);
                            setSelectedWallpaper(null);
                            setActiveTab('gallery');
                          }}
                          className="hover:underline hover:text-[#409CFF] cursor-pointer"
                        >
                          {term}
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>

              {/* Image Tags Section (View, Edit & Add Tags) */}
              <div className={`p-3 rounded-[10px] space-y-2 border ${
                (theme === 'light' || theme === 'passive') ? 'bg-slate-50 border-slate-200' : 'vault-card border-white/10 bg-[#070D1B]'
              }`}>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-[#0A84FF]" />
                    <span>Image Tags</span>
                    {Array.isArray(selectedWallpaper.tags) && selectedWallpaper.tags.length > 0 && (
                      <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30">
                        {selectedWallpaper.tags.length}
                      </span>
                    )}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    Click &times; to remove
                  </span>
                </div>

                {/* Existing Tag Chips */}
                <div className="flex flex-wrap gap-1.5 min-h-[26px] items-center">
                  {Array.isArray(selectedWallpaper.tags) && selectedWallpaper.tags.length > 0 ? (
                    selectedWallpaper.tags.map((tag, idx) => (
                      <span
                        key={`${tag}-${idx}`}
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[6px] text-xs font-semibold border group transition-colors ${
                          (theme === 'light' || theme === 'passive')
                            ? 'bg-blue-50/90 text-slate-900 border-blue-200 hover:border-[#0A84FF]'
                            : 'bg-[#0A84FF]/15 text-cyan-200 border-[#0A84FF]/30 hover:border-cyan-400'
                        }`}
                      >
                        <span className={(theme === 'light' || theme === 'passive') ? '!text-slate-900' : 'text-cyan-200'}>#{tag.replace(/^#+/, '')}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(tag)}
                          className="w-3.5 h-3.5 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-500/20 transition-colors cursor-pointer"
                          title={`Remove #${tag}`}
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </span>
                    ))
                  ) : (
                    <span className="text-[11px] text-slate-400 italic">No tags added yet. Add one below.</span>
                  )}
                </div>

                {/* Add Tag Input Form */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAddTag();
                  }}
                  className="flex items-center gap-1.5 pt-1"
                >
                  <div className="relative flex-1">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 text-xs font-mono">
                      #
                    </span>
                    <input
                      type="text"
                      value={newTagInput}
                      onChange={(e) => setNewTagInput(e.target.value)}
                      placeholder="Add tag (e.g. Cyberpunk, 4K, Nature)..."
                      className="vault-input w-full pl-6 pr-2 py-1 text-xs text-white placeholder-slate-500 rounded-[6px]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!newTagInput.trim()}
                    className="vault-btn !h-7 !px-2.5 text-xs text-[#409CFF] border-[#0A84FF]/40 hover:bg-[#0A84FF]/20 font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    + Add
                  </button>
                </form>
              </div>

              {/* ColorLab & OLED Pure Black Diagnostics */}
              <div className={`p-3 rounded-[10px] space-y-2.5 border ${
                (theme === 'light' || theme === 'passive') ? 'bg-slate-50 border-slate-200' : 'vault-card border-white/10 bg-[#070D1B]'
              }`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] uppercase tracking-wider font-mono font-bold flex items-center gap-1.5 ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'
                  }`}>
                    <Palette className="w-3.5 h-3.5 text-[#0A84FF]" />
                    ColorLab & OLED Engine
                  </span>
                  {colorAnalysis && (
                    <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                      (theme === 'light' || theme === 'passive') ? 'bg-white border-slate-200 text-slate-700' : 'bg-white/5 border-white/10 text-slate-300'
                    }`}>
                      {colorAnalysis.chord}
                    </span>
                  )}
                </div>

                {/* OLED Pure Black Metric */}
                {colorAnalysis && (
                  <div className={`space-y-1.5 p-2 rounded-lg border ${
                    (theme === 'light' || theme === 'passive') ? 'bg-white border-slate-200' : 'bg-black/40 border-white/5'
                  }`}>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className={`flex items-center gap-1 ${(theme === 'light' || theme === 'passive') ? 'text-slate-700 font-medium' : 'text-slate-300'}`}>
                        <Moon className="w-3 h-3 text-amber-500" />
                        OLED True Black
                      </span>
                      <span className={`font-mono font-bold ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                        {colorAnalysis.oledBlackPercentage}% <span className={`text-[10px] font-normal ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>pure off-pixels</span>
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className={`w-full h-1.5 rounded-full overflow-hidden flex ${(theme === 'light' || theme === 'passive') ? 'bg-slate-200' : 'bg-slate-800'}`}>
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-[#0A84FF] rounded-full transition-all duration-500"
                        style={{ width: `${Math.max(4, colorAnalysis.oledBlackPercentage)}%` }}
                      />
                    </div>

                    <div className={`flex items-center justify-between text-[10px] ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'}`}>
                      <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                        {colorAnalysis.oledRating}
                      </span>
                      <span>{colorAnalysis.oledDeepDarkPercentage}% deep darks</span>
                    </div>
                  </div>
                )}

                {/* Extracted 5-Swatch Palette */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] text-slate-400 font-mono uppercase tracking-wider">
                      Setup Palette (Click to copy · Match to filter)
                    </span>
                    {isAnalyzingColors && (
                      <span className="text-[9px] font-mono text-[#409CFF] animate-pulse">Analyzing...</span>
                    )}
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {(colorAnalysis?.palette.length
                      ? colorAnalysis.palette
                      : (selectedWallpaper.dominant_colors || ['#0B0F19', '#1E293B', '#0284C7', '#38BDF8', '#64748B']).map((hex, idx) => ({
                          hex,
                          role: idx === 0 ? 'Dominant' : idx === 1 ? 'Shadow' : idx === 2 ? 'Accent' : idx === 3 ? 'Highlight' : 'Ambient',
                          percentage: 20,
                        }))
                    ).map((swatch, idx) => (
                      <div
                        key={idx}
                        className={`group relative flex flex-col items-center p-1.5 rounded-lg border transition-all ${
                          (theme === 'light' || theme === 'passive') ? 'bg-white border-slate-200 hover:border-[#0A84FF]' : 'bg-[#050811] border-white/5 hover:border-[#0A84FF]'
                        }`}
                      >
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(swatch.hex);
                            showToast({
                              type: 'info',
                              title: 'Hex Copied',
                              message: `${swatch.hex} copied to clipboard`,
                            });
                          }}
                          className={`w-full h-6 rounded-md border mb-1 transition-transform group-hover:scale-105 shadow-inner cursor-pointer ${
                            (theme === 'light' || theme === 'passive') ? 'border-slate-300' : 'border-white/10'
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                          title={`Click to copy ${swatch.hex}`}
                        />
                        <span className={`text-[9px] font-mono truncate w-full text-center ${(theme === 'light' || theme === 'passive') ? 'text-slate-700 font-semibold' : 'text-slate-300'}`}>
                          {swatch.hex}
                        </span>
                        <span className={`text-[8px] truncate uppercase ${(theme === 'light' || theme === 'passive') ? 'text-slate-500 font-bold' : 'text-slate-500'}`}>
                          {swatch.role}
                        </span>

                        {/* Search Similar Color Quick Action */}
                        <button
                          onClick={() => {
                            setSelectedColor(swatch.hex);
                            setSelectedWallpaper(null);
                            setActiveTab('gallery');
                            showToast({
                              type: 'success',
                              title: 'Setup Color Filter Set',
                              message: `Filtering gallery for wallpapers matching ${swatch.hex}`,
                            });
                          }}
                          className="mt-1 text-[8px] text-[#0066CC] dark:text-[#409CFF] font-semibold hover:underline cursor-pointer"
                          title={`Find wallpapers with ${swatch.hex}`}
                        >
                          Match
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Save to Collection Single Button */}
              <button
                type="button"
                onClick={() => openAddToCollectionModal(selectedWallpaper)}
                className={`w-full !h-9 text-xs font-semibold flex items-center justify-center gap-2 border rounded-[8px] transition-all cursor-pointer shadow-sm ${
                  (theme === 'light' || theme === 'passive')
                    ? 'bg-white border-slate-200 hover:border-[#0A84FF] text-slate-800 hover:text-slate-900'
                    : 'vault-btn text-slate-200 hover:text-white border-white/10 hover:border-[#0A84FF] bg-[#0A1224]/70'
                }`}
                title="Save this wallpaper to your collections and moodboards"
              >
                <Bookmark className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
                <span>Save to Collection</span>
              </button>

              {/* Star Rating Widget */}
              <div className={`p-2.5 rounded-[10px] border ${(theme === 'light' || theme === 'passive') ? 'bg-slate-50 border-slate-200' : 'vault-card'}`}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`text-xs font-semibold ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                    Community Rating
                  </span>
                  <span className="text-xs font-bold text-amber-400 font-mono">
                    ★ {selectedWallpaper.rating_avg.toFixed(1)} ({selectedWallpaper.rating_count})
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-[11px] text-slate-400 mr-1.5">Rate:</span>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(null)}
                      onClick={() => rateWallpaper(selectedWallpaper.id, star)}
                      className="p-1 hover:scale-125 transition-transform cursor-pointer"
                      title={`Rate ${star} Stars`}
                    >
                      <Star
                        className={`w-4 h-4 ${
                          (hoverRating !== null ? star <= hoverRating : star <= Math.round(selectedWallpaper.rating_avg))
                            ? 'text-amber-400 fill-amber-400'
                            : 'text-slate-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Bottom Actions Bar */}
            <div className="space-y-2 pt-3 border-t border-[#3A3A3C]">
              {/* Primary Download CTA */}
              <button
                onClick={handleDownload}
                className="vault-btn-primary w-full !h-10 text-sm font-bold shadow-lg"
              >
                <Download className="w-4 h-4" />
                <span>Download Original ({selectedWallpaper.file_size_formatted})</span>
              </button>

              {/* Unified DesktopShop Creative Suite CTA */}
              <button
                type="button"
                onClick={() => {
                  const activeUrl = displayUrl || resolveWallpaperImageUrl(selectedWallpaper.url) || selectedWallpaper.thumbnail || selectedWallpaper.url;
                  openPhotopeaStudio({
                    ...selectedWallpaper,
                    url: activeUrl,
                  });
                }}
                className="vault-btn w-full !h-auto py-2 px-3 text-xs font-bold text-cyan-300 bg-cyan-500/15 border-cyan-500/40 hover:bg-cyan-500/25 hover:border-cyan-400 flex flex-col items-center justify-center gap-0.5 shadow-sm cursor-pointer"
                title="Open in MyDesktop Studio: Layer Editor, AI Studio, 4K/8K Upscaler, Setup Simulator & Multi-Screen Splitter"
              >
                <span className="flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span>Open in MyDesktop Studio</span>
                </span>
                <span className="text-[10px] font-medium opacity-75">
                  Editor · AI Studio · 4K Upscaler · Setup Sim · Multi-Screen
                </span>
              </button>

              {/* Favorite & Share Row */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => toggleFavorite(selectedWallpaper.id)}
                  className={`vault-btn flex-1 !h-8.5 text-xs font-semibold ${
                    isFavorited ? 'vault-btn-active !text-rose-400 !border-rose-500/50' : ''
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${isFavorited ? 'fill-rose-500 text-rose-500' : 'text-rose-400'}`} />
                  <span>{isFavorited ? 'Favourited' : 'Add to Favourites'}</span>
                </button>

                <button
                  onClick={handleCopyShareLink}
                  className={`vault-btn !h-8.5 !px-3 text-xs transition-colors ${
                    copiedLink ? '!border-emerald-500/60 !text-emerald-500 !bg-emerald-500/10' : ''
                  }`}
                  title={copiedLink ? 'Link Copied!' : 'Copy direct wallpaper share link'}
                >
                  {copiedLink ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Share2 className={`w-3.5 h-3.5 ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-300'}`} />
                  )}
                </button>

                {typeof navigator !== 'undefined' && typeof (navigator as any).share === 'function' && (
                  <button
                    type="button"
                    onClick={handleNativeDeviceShare}
                    className="vault-btn !h-8.5 !px-3 text-xs"
                    title="Share via device menu"
                  >
                    <Smartphone className={`w-3.5 h-3.5 ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-300'}`} />
                  </button>
                )}
              </div>

              {/* Social Media Share Buttons: Pinterest, Facebook, Instagram, X, Reddit */}
              <div className={`pt-2 border-t space-y-2 ${(theme === 'light' || theme === 'passive') ? 'border-slate-200' : 'border-white/10'}`}>
                <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider">
                  <span className={`flex items-center gap-1 font-semibold ${(theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'}`}>
                    <Share2 className="w-3 h-3 text-[#409CFF]" />
                    Share Wallpaper
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="text-[10px] text-[#0A84FF] hover:underline transition-colors flex items-center gap-1 font-sans capitalize font-semibold cursor-pointer"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-500" />
                        <span className="text-emerald-500 font-semibold">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-5 gap-1.5">
                  {/* Pinterest */}
                  <a
                    href={shareLinks.pinterest}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`vault-btn !h-12 !px-1 text-[10px] font-medium flex flex-col items-center justify-center gap-1 hover:border-[#E60023] hover:bg-[#E60023]/15 transition-all cursor-pointer group ${
                      (theme === 'light' || theme === 'passive') ? 'text-slate-700 hover:text-slate-900' : 'text-slate-300 hover:text-white'
                    }`}
                    title="Pin on Pinterest"
                  >
                    <svg className="w-4 h-4 fill-[#E60023] group-hover:scale-110 transition-transform shrink-0" viewBox="0 0 24 24">
                      <path d="M12 0C5.373 0 0 5.372 0 12c0 5.084 3.163 9.426 7.627 11.174-.105-.949-.2-2.405.042-3.441.218-.937 1.407-5.965 1.407-5.965s-.359-.719-.359-1.782c0-1.668.967-2.914 2.171-2.914 1.023 0 1.518.769 1.518 1.69 0 1.029-.655 2.568-.994 3.995-.283 1.194.599 2.169 1.777 2.169 2.133 0 3.772-2.249 3.772-5.495 0-2.873-2.064-4.882-5.012-4.882-3.414 0-5.418 2.561-5.418 5.207 0 1.031.397 2.138.893 2.738.098.119.112.224.083.345-.09.375-.291 1.199-.334 1.365-.053.225-.172.271-.401.165-1.495-.69-2.433-2.878-2.433-4.646 0-3.776 2.748-7.252 7.92-7.252 4.158 0 7.392 2.967 7.392 6.923 0 4.135-2.607 7.462-6.233 7.462-1.214 0-2.354-.629-2.758-1.379l-.749 2.848c-.269 1.045-1.004 2.352-1.498 3.146 1.123.345 2.306.535 3.546.535 6.627 0 12-5.373 12-12 0-6.628-5.373-12-12-12z" />
                    </svg>
                    <span className="text-[9px] tracking-tight">Pinterest</span>
                  </a>

                  {/* Facebook */}
                  <a
                    href={shareLinks.facebook}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleFacebookShareClick}
                    className={`vault-btn !h-12 !px-1 text-[10px] font-medium flex flex-col items-center justify-center gap-1 hover:border-[#1877F2] hover:bg-[#1877F2]/15 transition-all cursor-pointer group ${
                      showFacebookPanel ? '!border-[#1877F2] !bg-[#1877F2]/15' : ''
                    } ${(theme === 'light' || theme === 'passive') ? 'text-slate-700 hover:text-slate-900' : 'text-slate-300 hover:text-white'}`}
                    title="Share on Facebook"
                  >
                    <svg className="w-4 h-4 fill-[#1877F2] group-hover:scale-110 transition-transform shrink-0" viewBox="0 0 24 24">
                      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                    </svg>
                    <span className="text-[9px] tracking-tight">Facebook</span>
                  </a>

                  {/* Instagram */}
                  <button
                    type="button"
                    onClick={handleInstagramShare}
                    className={`vault-btn !h-12 !px-1 text-[10px] font-medium flex flex-col items-center justify-center gap-1 hover:border-[#E4405F] hover:bg-[#E4405F]/15 transition-all cursor-pointer group ${
                      showInstagramPanel ? '!border-[#E4405F] !bg-[#E4405F]/15' : ''
                    } ${(theme === 'light' || theme === 'passive') ? 'text-slate-700 hover:text-slate-900' : 'text-slate-300 hover:text-white'}`}
                    title="Share to Instagram (Download image & copy caption)"
                  >
                    <svg className="w-4 h-4 fill-[#E4405F] group-hover:scale-110 transition-transform shrink-0" viewBox="0 0 24 24">
                      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                    </svg>
                    <span className="text-[9px] tracking-tight">Instagram</span>
                  </button>

                  {/* X (Twitter) */}
                  <a
                    href={shareLinks.x}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`vault-btn !h-12 !px-1 text-[10px] font-medium flex flex-col items-center justify-center gap-1 transition-all cursor-pointer group ${
                      (theme === 'light' || theme === 'passive')
                        ? 'text-slate-700 hover:text-slate-900 hover:border-slate-500 hover:bg-slate-200/70'
                        : 'text-slate-300 hover:text-white hover:border-white/50 hover:bg-white/10'
                    }`}
                    title="Post on X"
                  >
                    <svg className={`w-3.5 h-3.5 fill-current group-hover:scale-110 transition-transform shrink-0 ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`} viewBox="0 0 24 24">
                      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                    </svg>
                    <span className="text-[9px] tracking-tight">X</span>
                  </a>

                  {/* Reddit */}
                  <a
                    href={shareLinks.reddit}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`vault-btn !h-12 !px-1 text-[10px] font-medium flex flex-col items-center justify-center gap-1 hover:border-[#FF4500] hover:bg-[#FF4500]/15 transition-all cursor-pointer group ${
                      (theme === 'light' || theme === 'passive') ? 'text-slate-700 hover:text-slate-900' : 'text-slate-300 hover:text-white'
                    }`}
                    title="Post to Reddit"
                  >
                    <svg className="w-4 h-4 fill-[#FF4500] group-hover:scale-110 transition-transform shrink-0" viewBox="0 0 24 24">
                      <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.703zM9.25 12C8.56 12 8 12.56 8 13.25c0 .69.56 1.25 1.25 1.25.69 0 1.25-.56 1.25-1.25C10.5 12.56 9.94 12 9.25 12zm5.5 0c-.69 0-1.25.56-1.25 1.25 0 .69.56 1.25 1.25 1.25.69 0 1.25-.56 1.25-1.25 0-.69-.56-1.25-1.25-1.25zm-5.466 3.99a.327.327 0 0 0-.231.094.33.33 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.197-2.512-.73a.326.326 0 0 0-.232-.094z"/>
                    </svg>
                    <span className="text-[9px] tracking-tight">Reddit</span>
                  </a>
                </div>

                {/* Facebook Share Helper (shown after clicking Facebook for instant direct-post fallback) */}
                {showFacebookPanel && (
                  <div
                    className={`p-2.5 rounded-[10px] border space-y-2 animate-in fade-in duration-150 ${
                      (theme === 'light' || theme === 'passive')
                        ? 'bg-blue-50/70 border-blue-200 text-slate-800'
                        : 'bg-[#1877F2]/10 border-[#1877F2]/30 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold flex items-center gap-1.5 text-[#1877F2]">
                        <span>Facebook Share Ready</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowFacebookPanel(false)}
                        className={`p-0.5 rounded cursor-pointer ${
                          (theme === 'light' || theme === 'passive') ? 'text-slate-500 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                        }`}
                        title="Close Facebook helper"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <p className={`text-[10px] leading-relaxed ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-300'}`}>
                      Your wallpaper link is copied. To post to a managed Page like <strong className={(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}>mydesktop.club</strong>, choose <strong className={(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}>Share on a Page you manage</strong> in the popup—or click <strong className={(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}>Facebook</strong> below and paste the link directly onto your Page.
                    </p>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={handleCopyShareLink}
                        className={`px-2 py-1.5 rounded-[6px] border text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                          copiedLink
                            ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-500'
                            : (theme === 'light' || theme === 'passive')
                            ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800'
                            : 'bg-white/10 hover:bg-white/15 border-white/15 text-white'
                        }`}
                      >
                        {copiedLink ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleDownload}
                        className={`px-2 py-1.5 rounded-[6px] border text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                          (theme === 'light' || theme === 'passive')
                            ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800'
                            : 'bg-white/10 hover:bg-white/15 border-white/15 text-white'
                        }`}
                      >
                        <Download className="w-3 h-3 text-[#0A84FF]" />
                        <span>Save Image</span>
                      </button>

                      <a
                        href={shareLinks.facebookHome}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2 py-1.5 rounded-[6px] bg-[#1877F2] hover:bg-[#1465d1] text-white text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <span>Facebook</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>
                  </div>
                )}

                {/* Instagram Share Kit Helper */}
                {showInstagramPanel && (
                  <div
                    className={`p-2.5 rounded-[10px] border space-y-2 animate-in fade-in duration-150 ${
                      (theme === 'light' || theme === 'passive')
                        ? 'bg-rose-50/70 border-rose-200 text-slate-800'
                        : 'bg-[#E4405F]/10 border-[#E4405F]/30 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold flex items-center gap-1.5 text-[#E4405F]">
                        <span>Instagram Share Kit</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowInstagramPanel(false)}
                        className={`p-0.5 rounded cursor-pointer ${
                          (theme === 'light' || theme === 'passive') ? 'text-slate-500 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                        }`}
                        title="Close Instagram helper"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <p className={`text-[10px] leading-relaxed ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-300'}`}>
                      Instagram posts require an image upload from your device. Save the wallpaper image below and paste the caption &amp; hashtags into your post or Story.
                    </p>

                    <div
                      className={`p-2 rounded-[6px] border text-[10px] font-mono whitespace-pre-wrap break-words max-h-24 overflow-y-auto ${
                        (theme === 'light' || theme === 'passive') ? 'bg-white border-slate-200 text-slate-700' : 'bg-black/50 border-white/10 text-slate-300'
                      }`}
                    >
                      {shareLinks.instagramCaption}
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={handleCopyInstagramCaption}
                        className={`px-2 py-1.5 rounded-[6px] border text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                          copiedInstagramCaption
                            ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-500'
                            : (theme === 'light' || theme === 'passive')
                            ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800'
                            : 'bg-white/10 hover:bg-white/15 border-white/15 text-white'
                        }`}
                      >
                        {copiedInstagramCaption ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedInstagramCaption ? 'Copied' : 'Caption'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleDownload}
                        className={`px-2 py-1.5 rounded-[6px] border text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                          (theme === 'light' || theme === 'passive')
                            ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800'
                            : 'bg-white/10 hover:bg-white/15 border-white/15 text-white'
                        }`}
                      >
                        <Download className="w-3 h-3 text-[#0A84FF]" />
                        <span>Save Image</span>
                      </button>

                      <a
                        href={shareLinks.instagram}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2 py-1.5 rounded-[6px] bg-[#E4405F] hover:bg-[#d62e4d] text-white text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <span>Instagram</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
