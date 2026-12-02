import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { loadCanvasSafeImage } from '../utils/imageLoader';
import { getStudioBannerWindowClass, getStudioBannerHeaderClass } from '../utils/studioWindowClasses';
import {
  X,
  Crop,
  Download,
  Monitor,
  Smartphone,
  Tv,
  Square,
  Loader2,
  AlertCircle,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Move,
  Hand,
  Layers,
} from 'lucide-react';

interface CropPreset {
  label: string;
  ratio: number;
  width: number;
  height: number;
  icon: React.ReactNode;
}

const PRESETS: CropPreset[] = [
  { label: '16:9 4K', ratio: 16 / 9, width: 3840, height: 2160, icon: <Monitor className="w-3.5 h-3.5" /> },
  { label: '9:16 Mobile', ratio: 9 / 16, width: 2160, height: 3840, icon: <Smartphone className="w-3.5 h-3.5" /> },
  { label: '21:9 Ultrawide', ratio: 21 / 9, width: 3440, height: 1440, icon: <Tv className="w-3.5 h-3.5" /> },
  { label: '32:9 Super Wide', ratio: 32 / 9, width: 5120, height: 1440, icon: <Tv className="w-3.5 h-3.5" /> },
  { label: '1:1 Square', ratio: 1, width: 3000, height: 3000, icon: <Square className="w-3.5 h-3.5" /> },
];

export const ResolutionCropperModal: React.FC = () => {
  const { theme, cropperWallpaper, setCropperWallpaper, openMultiDisplaySplitter, showToast, wallpapers, currentUser } = useApp();
  const isLight = theme === 'light' || theme === 'passive';

  const [selectedPreset, setSelectedPreset] = useState<CropPreset>(PRESETS[0]);
  const [zoom, setZoom] = useState<number>(1);
  const [offsetY, setOffsetY] = useState<number>(0);
  const [offsetX, setOffsetX] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isLoadingImage, setIsLoadingImage] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  // Live gesture tracking state
  const gestureStateRef = useRef<{
    isDragging: boolean;
    startDist: number;
    startZoom: number;
    startOffsetX: number;
    startOffsetY: number;
    startMouseX: number;
    startMouseY: number;
  }>({
    isDragging: false,
    startDist: 0,
    startZoom: 1,
    startOffsetX: 0,
    startOffsetY: 0,
    startMouseX: 0,
    startMouseY: 0,
  });

  const handleResetTransform = () => {
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
  };

  const handleZoomStep = (delta: number) => {
    setZoom((prev) => Math.max(1, Math.min(5, Math.round((prev + delta) * 10) / 10)));
  };

  const renderPreview = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const targetRatio = selectedPreset.ratio;
    canvas.width = 800;
    canvas.height = 800 / targetRatio;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const imgW = img.naturalWidth || 800;
    const imgH = img.naturalHeight || 600;
    const imgRatio = imgW / imgH;

    // Dimensions of crop window in source image before zoom
    let baseCropW = imgW;
    let baseCropH = imgH;
    if (imgRatio > targetRatio) {
      baseCropW = imgH * targetRatio;
      baseCropH = imgH;
    } else {
      baseCropW = imgW;
      baseCropH = imgW / targetRatio;
    }

    // After zoom, crop window gets smaller (showing closer detail)
    const currentZoom = Math.max(1, zoom);
    const sWidth = baseCropW / currentZoom;
    const sHeight = baseCropH / currentZoom;

    // Available pan bounds in source pixels
    const maxPanX = Math.max(0, imgW - sWidth);
    const maxPanY = Math.max(0, imgH - sHeight);

    // offsetX & offsetY: -50 to +50 range, 0 is centered
    let sx = (maxPanX / 2) + ((offsetX / 50) * (maxPanX / 2));
    let sy = (maxPanY / 2) + ((offsetY / 50) * (maxPanY / 2));

    sx = Math.max(0, Math.min(maxPanX, sx));
    sy = Math.max(0, Math.min(maxPanY, sy));

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, canvas.width, canvas.height);
  }, [selectedPreset, zoom, offsetX, offsetY]);

  useEffect(() => {
    if (!cropperWallpaper) return;
    let isMounted = true;
    let createdBlobUrl: string | null = null;
    setIsLoadingImage(true);
    setLoadError(null);

    loadCanvasSafeImage(
      cropperWallpaper.url,
      cropperWallpaper.id,
      cropperWallpaper.thumbnail
    )
      .then(({ img, objectUrl }) => {
        if (!isMounted) {
          if (objectUrl) URL.revokeObjectURL(objectUrl);
          return;
        }
        createdBlobUrl = objectUrl;
        imageRef.current = img;
        setIsLoadingImage(false);
        renderPreview();
      })
      .catch((err) => {
        console.error('Failed to load wallpaper for cropping:', err);
        if (isMounted) {
          setIsLoadingImage(false);
          setLoadError('Failed to load wallpaper image for cropping. If testing on a test server, please ensure media files are in /uploads/ or upload a wallpaper directly.');
        }
      });

    return () => {
      isMounted = false;
      if (createdBlobUrl) {
        URL.revokeObjectURL(createdBlobUrl);
      }
    };
  }, [cropperWallpaper?.id, cropperWallpaper?.url, renderPreview]);

  useEffect(() => {
    if (imageRef.current) {
      renderPreview();
    }
  }, [selectedPreset, zoom, offsetX, offsetY, renderPreview]);

  // Touch and wheel interaction handlers for zoom and pan
  useEffect(() => {
    const container = previewContainerRef.current;
    if (!container) return;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        e.preventDefault();
        gestureStateRef.current.isDragging = true;
        gestureStateRef.current.startMouseX = e.touches[0].clientX;
        gestureStateRef.current.startMouseY = e.touches[0].clientY;
        gestureStateRef.current.startOffsetX = offsetX;
        gestureStateRef.current.startOffsetY = offsetY;
        gestureStateRef.current.startZoom = zoom;
        gestureStateRef.current.startDist = 0;
        setIsDragging(true);
      } else if (e.touches.length >= 2) {
        e.preventDefault();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        const midX = (t1.clientX + t2.clientX) / 2;
        const midY = (t1.clientY + t2.clientY) / 2;
        gestureStateRef.current.isDragging = true;
        gestureStateRef.current.startDist = dist;
        gestureStateRef.current.startZoom = zoom;
        gestureStateRef.current.startMouseX = midX;
        gestureStateRef.current.startMouseY = midY;
        gestureStateRef.current.startOffsetX = offsetX;
        gestureStateRef.current.startOffsetY = offsetY;
        setIsDragging(true);
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!gestureStateRef.current.isDragging) return;
      e.preventDefault();

      if (e.touches.length >= 2 && gestureStateRef.current.startDist > 0) {
        // Pinch zoom & two-finger pan
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        const midX = (t1.clientX + t2.clientX) / 2;
        const midY = (t1.clientY + t2.clientY) / 2;

        const scale = dist / gestureStateRef.current.startDist;
        const targetZoom = Math.max(1, Math.min(5, gestureStateRef.current.startZoom * scale));
        setZoom(Math.round(targetZoom * 100) / 100);

        // Two finger pan
        const deltaX = midX - gestureStateRef.current.startMouseX;
        const deltaY = midY - gestureStateRef.current.startMouseY;
        const sensitivity = 0.35 / (targetZoom || 1);
        const newOffsetX = Math.max(-50, Math.min(50, gestureStateRef.current.startOffsetX - deltaX * sensitivity));
        const newOffsetY = Math.max(-50, Math.min(50, gestureStateRef.current.startOffsetY - deltaY * sensitivity));
        setOffsetX(Math.round(newOffsetX));
        setOffsetY(Math.round(newOffsetY));
      } else if (e.touches.length === 1) {
        // Single finger pan
        const t = e.touches[0];
        const deltaX = t.clientX - gestureStateRef.current.startMouseX;
        const deltaY = t.clientY - gestureStateRef.current.startMouseY;
        const currentZoom = zoom || 1;
        const sensitivity = 0.35 / currentZoom;
        const newOffsetX = Math.max(-50, Math.min(50, gestureStateRef.current.startOffsetX - deltaX * sensitivity));
        const newOffsetY = Math.max(-50, Math.min(50, gestureStateRef.current.startOffsetY - deltaY * sensitivity));
        setOffsetX(Math.round(newOffsetX));
        setOffsetY(Math.round(newOffsetY));
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        gestureStateRef.current.startMouseX = e.touches[0].clientX;
        gestureStateRef.current.startMouseY = e.touches[0].clientY;
        gestureStateRef.current.startOffsetX = offsetX;
        gestureStateRef.current.startOffsetY = offsetY;
        gestureStateRef.current.startZoom = zoom;
        gestureStateRef.current.startDist = 0;
      } else if (e.touches.length === 0) {
        gestureStateRef.current.isDragging = false;
        gestureStateRef.current.startDist = 0;
        setIsDragging(false);
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const zoomFactor = e.deltaY < 0 ? 0.15 : -0.15;
      setZoom((prev) => Math.max(1, Math.min(5, Math.round((prev + zoomFactor) * 100) / 100)));
    };

    container.addEventListener('touchstart', onTouchStart, { passive: false });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: false });
    window.addEventListener('touchcancel', onTouchEnd, { passive: false });
    container.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      container.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      container.removeEventListener('wheel', onWheel);
    };
  }, [offsetX, offsetY, zoom]);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    gestureStateRef.current.isDragging = true;
    gestureStateRef.current.startMouseX = e.clientX;
    gestureStateRef.current.startMouseY = e.clientY;
    gestureStateRef.current.startOffsetX = offsetX;
    gestureStateRef.current.startOffsetY = offsetY;
    gestureStateRef.current.startZoom = zoom;
    setIsDragging(true);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!gestureStateRef.current.isDragging) return;
    const deltaX = e.clientX - gestureStateRef.current.startMouseX;
    const deltaY = e.clientY - gestureStateRef.current.startMouseY;
    const sensitivity = 0.35 / (zoom || 1);
    const newOffsetX = Math.max(-50, Math.min(50, gestureStateRef.current.startOffsetX - deltaX * sensitivity));
    const newOffsetY = Math.max(-50, Math.min(50, gestureStateRef.current.startOffsetY - deltaY * sensitivity));
    setOffsetX(Math.round(newOffsetX));
    setOffsetY(Math.round(newOffsetY));
  };

  const handleMouseUp = () => {
    gestureStateRef.current.isDragging = false;
    setIsDragging(false);
  };

  const handleExportCropped = () => {
    const img = imageRef.current;
    if (!img || !cropperWallpaper) return;

    setIsProcessing(true);

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = selectedPreset.width;
    exportCanvas.height = selectedPreset.height;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) {
      setIsProcessing(false);
      return;
    }

    const targetRatio = selectedPreset.ratio;
    const imgW = img.naturalWidth || 800;
    const imgH = img.naturalHeight || 600;
    const imgRatio = imgW / imgH;

    let baseCropW = imgW;
    let baseCropH = imgH;
    if (imgRatio > targetRatio) {
      baseCropW = imgH * targetRatio;
      baseCropH = imgH;
    } else {
      baseCropW = imgW;
      baseCropH = imgW / targetRatio;
    }

    const currentZoom = Math.max(1, zoom);
    const sWidth = baseCropW / currentZoom;
    const sHeight = baseCropH / currentZoom;

    const maxPanX = Math.max(0, imgW - sWidth);
    const maxPanY = Math.max(0, imgH - sHeight);

    let sx = (maxPanX / 2) + ((offsetX / 50) * (maxPanX / 2));
    let sy = (maxPanY / 2) + ((offsetY / 50) * (maxPanY / 2));

    sx = Math.max(0, Math.min(maxPanX, sx));
    sy = Math.max(0, Math.min(maxPanY, sy));

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, exportCanvas.width, exportCanvas.height);

    try {
      exportCanvas.toBlob(
        (blob) => {
          if (blob) {
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            const cleanName = cropperWallpaper.title.toLowerCase().replace(/[^a-z0-9]/g, '_');
            link.download = `cropped_${selectedPreset.label.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${cleanName}.png`;
            link.href = url;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);

            showToast({
              type: 'success',
              title: 'Custom Crop Exported!',
              message: `Exported ${selectedPreset.width}×${selectedPreset.height} PNG cleanly.`,
            });
          } else {
            showToast({
              type: 'error',
              title: 'Export Failed',
              message: 'Could not generate image blob.',
            });
          }
          setIsProcessing(false);
        },
        'image/png',
        0.95
      );
    } catch {
      // In case canvas is tainted due to external CORS, download the image directly
      const link = document.createElement('a');
      link.href = img.src;
      link.download = `${cropperWallpaper.title.toLowerCase().replace(/[^a-z0-9]/g, '_')}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast({
        type: 'info',
        title: 'Original Image Downloaded',
        message: 'Direct crop was protected by browser security; downloaded original image.',
      });
      setIsProcessing(false);
    }
  };

  if (!cropperWallpaper || !currentUser) return null;

  return (
    <div
      className={`${getStudioBannerWindowClass(theme)} select-none animate-in fade-in duration-150`}
    >
      {/* Header */}
      <div
        className={`flex items-center justify-between p-3 sm:px-6 border-b shrink-0 ${getStudioBannerHeaderClass(theme)}`}
      >
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-[10px] border ${
              isLight
                ? 'bg-blue-100 text-blue-700 border-blue-300'
                : 'bg-[#0A84FF]/20 text-[#409CFF] border-[#0A84FF]/30'
            }`}>
              <Crop className="w-5 h-5" />
            </div>
            <div>
              <h2 className={`text-base font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                Client-Side Resolution Cropper & Resizer
              </h2>
              <p className={`text-xs ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                Custom crop to 16:9, 9:16 mobile, or 32:9 ultrawide with pixel-perfect output
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (cropperWallpaper) {
                  openMultiDisplaySplitter(cropperWallpaper);
                  setCropperWallpaper(null);
                }
              }}
              className={`vault-btn !h-8.5 px-2.5 text-xs flex items-center gap-1.5 cursor-pointer shadow-sm ${
                isLight
                  ? 'text-emerald-800 border-emerald-400 hover:bg-emerald-50'
                  : 'text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20 hover:border-emerald-400'
              }`}
              title="Switch to Dual & Triple Screen Splitter with Bezel Compensation"
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Multi-Monitor Splitter</span>
            </button>

            <button
              onClick={() => setCropperWallpaper(null)}
              className="vault-btn !h-8.5 !w-8.5 !p-0 cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

      {/* Content Body */}
      <div className="flex-1 p-3 sm:p-5 flex flex-col gap-3 min-h-0 overflow-y-auto">
          {/* Preset Buttons */}
          <div>
            <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
              Select Output Ratio & Resolution:
            </label>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  onClick={() => setSelectedPreset(preset)}
                  className={`vault-btn !h-9 text-xs ${
                    selectedPreset.label === preset.label ? 'vault-btn-active' : ''
                  }`}
                >
                  {preset.icon}
                  <span>{preset.label}</span>
                  <span className="text-[10px] opacity-75 font-mono">
                    ({preset.width}×{preset.height})
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Canvas Preview Area with Touch Screen Gestures & Pan/Zoom */}
          <div
            ref={previewContainerRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            style={{ touchAction: 'none' }}
            className={`dark-immersion-scope rounded-[10px] border border-slate-700/60 p-2 flex items-center justify-center flex-1 min-h-[300px] overflow-hidden bg-[#03060E] relative select-none cursor-${
              isDragging ? 'grabbing' : 'grab'
            }`}
          >
            {/* Top-Right Floating Quick Controls Toolbar */}
            {!isLoadingImage && !loadError && (
              <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5 p-1 rounded-[8px] bg-black/75 border border-white/10 backdrop-blur-md shadow-xl">
                <button
                  type="button"
                  onClick={() => handleZoomStep(-0.2)}
                  disabled={zoom <= 1}
                  className="vault-btn !h-7 !w-7 !p-0 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>

                <span className="px-2 text-[11px] font-mono font-bold !text-sky-300 min-w-[36px] text-center">
                  {zoom.toFixed(1)}x
                </span>

                <button
                  type="button"
                  onClick={() => handleZoomStep(0.2)}
                  disabled={zoom >= 5}
                  className="vault-btn !h-7 !w-7 !p-0 !text-slate-200 hover:!text-white disabled:opacity-30 cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>

                <div className="h-4 w-px bg-white/20 mx-0.5" />

                <button
                  type="button"
                  onClick={handleResetTransform}
                  className="vault-btn !h-7 !px-2 text-[10px] font-semibold flex items-center gap-1 !text-slate-200 hover:!text-white cursor-pointer"
                  title="Reset Zoom & Pan to Center"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>
            )}

            {/* Bottom Gesture Guide Floating Pill */}
            {!isLoadingImage && !loadError && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded-full bg-black/85 border border-white/20 backdrop-blur-md text-[10px] sm:text-[11px] !text-slate-200 flex items-center gap-2 pointer-events-none shadow-lg">
                <Hand className="w-3.5 h-3.5 !text-sky-300 shrink-0" />
                <span className="!text-slate-200">
                  <strong className="!text-white font-semibold">Touch screen:</strong> 1-finger drag to move • 2-finger pinch to zoom
                </span>
              </div>
            )}

            {isLoadingImage && (
              <div className="flex flex-col items-center justify-center gap-2 text-slate-300 py-12">
                <Loader2 className="w-7 h-7 text-[#409CFF] animate-spin" />
                <span className="text-xs font-mono">Loading wallpaper image for cropping...</span>
              </div>
            )}

            {loadError && !isLoadingImage && (
              <div className="flex flex-col items-center justify-center gap-3 text-rose-400 py-12 px-4 text-center max-w-md">
                <AlertCircle className="w-8 h-8 text-rose-400 shrink-0" />
                <span className="text-xs text-rose-300">{loadError}</span>
                <div className="flex items-center gap-2 mt-2">
                  {wallpapers && wallpapers.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const fallback = wallpapers.find((w) => w && w.id !== cropperWallpaper?.id) || wallpapers[0];
                        if (fallback) setCropperWallpaper(fallback);
                      }}
                      className="vault-btn-primary text-xs !h-8.5 px-3 flex items-center gap-1.5 cursor-pointer font-bold"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Load Gallery Wallpaper</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setCropperWallpaper(null)}
                    className="vault-btn text-xs !h-8.5 px-3 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}

            <canvas
              ref={canvasRef}
              className={`max-h-[380px] max-w-full object-contain rounded-[8px] shadow-2xl border border-white/10 transition-shadow ${
                isLoadingImage || loadError ? 'hidden' : 'block'
              } ${isDragging ? 'ring-2 ring-[#0A84FF]/60' : ''}`}
            />
          </div>

          {/* Adjustments: Zoom & Pan Sliders + Quick Shortcuts */}
          <div className={`space-y-3 p-4 rounded-[10px] vault-card text-xs ${isLight ? 'text-slate-800' : ''}`}>
            <div className={`flex items-center justify-between pb-1 border-b ${isLight ? 'text-slate-700 border-slate-300' : 'text-slate-300 border-white/5'}`}>
              <span className={`font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>
                <Move className="w-3.5 h-3.5 text-[#0A84FF]" />
                Crop Frame Adjustments & Pan
              </span>
              <button
                type="button"
                onClick={handleResetTransform}
                className={`text-[11px] hover:underline flex items-center gap-1 cursor-pointer font-medium ${isLight ? 'text-blue-700' : 'text-[#409CFF]'}`}
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset View</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <div>
                <div className={`flex items-center justify-between mb-1 font-semibold ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                  <span>Zoom Scale:</span>
                  <div className="flex items-center gap-1">
                    <span className={`font-mono font-bold ${isLight ? 'text-blue-700' : 'text-[#409CFF]'}`}>{zoom.toFixed(1)}x</span>
                    <span className={`text-[10px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>(Pinch)</span>
                  </div>
                </div>
                <input
                  type="range"
                  min="1"
                  max="5"
                  step="0.05"
                  value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="w-full cursor-pointer accent-[#0A84FF]"
                />
              </div>

              <div>
                <div className={`flex items-center justify-between mb-1 font-semibold ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                  <span>Vertical Alignment:</span>
                  <div className="flex items-center gap-1">
                    <span className={`font-mono font-bold ${isLight ? 'text-blue-700' : 'text-[#409CFF]'}`}>{offsetY}%</span>
                    <span className={`text-[10px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>(Drag ↕)</span>
                  </div>
                </div>
                <input
                  type="range"
                  min="-50"
                  max="50"
                  value={offsetY}
                  onChange={(e) => setOffsetY(parseInt(e.target.value))}
                  className="w-full cursor-pointer accent-[#0A84FF]"
                />
              </div>

              <div>
                <div className={`flex items-center justify-between mb-1 font-semibold ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                  <span>Horizontal Alignment:</span>
                  <div className="flex items-center gap-1">
                    <span className={`font-mono font-bold ${isLight ? 'text-blue-700' : 'text-[#409CFF]'}`}>{offsetX}%</span>
                    <span className={`text-[10px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>(Drag ↔)</span>
                  </div>
                </div>
                <input
                  type="range"
                  min="-50"
                  max="50"
                  value={offsetX}
                  onChange={(e) => setOffsetX(parseInt(e.target.value))}
                  className="w-full cursor-pointer accent-[#0A84FF]"
                />
              </div>
            </div>
          </div>

          {/* Action Export Buttons */}
          <div className={`flex items-center justify-between pt-2 border-t shrink-0 ${isLight ? 'border-slate-300' : 'border-white/10'}`}>
            <span className={`text-xs font-mono ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
              Output Canvas: <strong className={isLight ? 'text-slate-950' : 'text-white'}>{selectedPreset.width} × {selectedPreset.height} px</strong>
            </span>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setCropperWallpaper(null)}
                className="vault-btn"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExportCropped}
                disabled={isProcessing || isLoadingImage}
                className="vault-btn-primary disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>{isProcessing ? 'Rendering...' : 'Export & Download Cropped File'}</span>
              </button>
            </div>
          </div>
        </div>
    </div>
  );
};
