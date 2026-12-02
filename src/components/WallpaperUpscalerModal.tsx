import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import {
  X,
  Zap,
  Sparkles,
  Download,
  Sliders,
  RotateCcw,
  Upload,
  CheckCircle2,
  Loader2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Layers,
  Monitor,
  Check,
  FileImage,
  ArrowLeftRight,
  Eye,
} from 'lucide-react';
import { upscaleWallpaper, UpscaleResult, formatBytes } from '../utils/imageUpscaler';
import { Wallpaper } from '../types';
import { registerPreviewBlobUrl } from '../utils/dbStorage';
import { getStudioBannerWindowClass } from '../utils/studioWindowClasses';

export interface WallpaperUpscalerModalProps {
  embedded?: boolean;
  embeddedSourceUrl?: string;
  embeddedTitle?: string;
  onApplyToEditor?: (blobUrl: string, width: number, height: number, title: string) => void;
  returnToAiWallpaper?: Wallpaper | null;
  onReturnUpscaledToAi?: (updatedWp: Wallpaper) => void;
}

export const WallpaperUpscalerModal: React.FC<WallpaperUpscalerModalProps> = ({
  embedded = false,
  embeddedSourceUrl,
  embeddedTitle,
  onApplyToEditor,
  returnToAiWallpaper = null,
  onReturnUpscaledToAi,
}) => {
  const {
    isUpscalerOpen,
    closeUpscaler,
    upscalerWallpaper,
    showToast,
    theme,
  } = useApp();

  const isOpen = embedded || isUpscalerOpen;
  const [isLinkedToAi, setIsLinkedToAi] = useState<boolean>(
    Boolean(embedded && returnToAiWallpaper && onReturnUpscaledToAi)
  );

  // Active Image Source
  const [activeImageSrc, setActiveImageSrc] = useState<string>('');
  const [activeTitle, setActiveTitle] = useState<string>('Wallpaper');
  const [origDims, setOrigDims] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

  // Processing Configuration
  const [scaleFactor, setScaleFactor] = useState<2 | 4>(2);
  const [presetTarget, setPresetTarget] = useState<'custom' | '4k' | 'ultrawide' | '5k' | '8k'>('custom');
  const [sharpness, setSharpness] = useState<number>(60);
  const [contrast, setContrast] = useState<number>(38);
  const [denoise, setDenoise] = useState<number>(42);
  const [microGrain, setMicroGrain] = useState<number>(24);
  const [outputFormat, setOutputFormat] = useState<'png' | 'jpeg'>('png');

  // Execution State
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progressStage, setProgressStage] = useState<string>('');
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [upscaleResult, setUpscaleResult] = useState<UpscaleResult | null>(null);

  // Interactive Split Slider State
  const [sliderPosition, setSliderPosition] = useState<number>(50); // 0 to 100%
  const [isDraggingSlider, setIsDraggingSlider] = useState<boolean>(false);
  const [isZoomed, setIsZoomed] = useState<boolean>(false);
  const comparisonContainerRef = useRef<HTMLDivElement>(null);

  // Local File Upload Ref
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load wallpaper when modal opens or source changes
  useEffect(() => {
    if (!isOpen) return;

    const srcUrl = embedded ? (embeddedSourceUrl || '') : (upscalerWallpaper?.url || '');
    const titleStr = embedded ? (embeddedTitle || 'MyDesktop Studio Canvas') : (upscalerWallpaper?.title || 'Wallpaper');

    setIsLinkedToAi(Boolean(embedded && returnToAiWallpaper && onReturnUpscaledToAi));

    if (srcUrl) {
      setActiveImageSrc(srcUrl);
      setActiveTitle(titleStr);
      setUpscaleResult(null);

      // Probe image dimensions
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        setOrigDims({ width: img.naturalWidth, height: img.naturalHeight });
      };
      img.src = srcUrl;
    } else {
      setActiveImageSrc('');
      setActiveTitle('Custom Wallpaper');
      setOrigDims({ width: 0, height: 0 });
      setUpscaleResult(null);
    }
  }, [isOpen, embedded, embeddedSourceUrl, embeddedTitle, upscalerWallpaper, returnToAiWallpaper?.id, Boolean(onReturnUpscaledToAi)]);

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      if (upscaleResult?.blobUrl) {
        URL.revokeObjectURL(upscaleResult.blobUrl);
      }
    };
  }, [upscaleResult]);

  // Split-slider mouse / touch drag handlers
  const handleSliderMove = (clientX: number) => {
    if (!comparisonContainerRef.current) return;
    const rect = comparisonContainerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const percent = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPosition(percent);
  };

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (isDraggingSlider) handleSliderMove(e.clientX);
    };
    const onMouseUp = () => {
      if (isDraggingSlider) setIsDraggingSlider(false);
    };
    const onTouchMove = (e: TouchEvent) => {
      if (isDraggingSlider && e.touches[0]) handleSliderMove(e.touches[0].clientX);
    };
    const onTouchEnd = () => {
      if (isDraggingSlider) setIsDraggingSlider(false);
    };

    if (isDraggingSlider) {
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
      window.addEventListener('touchmove', onTouchMove);
      window.addEventListener('touchend', onTouchEnd);
    }

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [isDraggingSlider]);

  if (!isOpen) return null;

  // Compute calculated target dimensions
  let calculatedW = origDims.width ? Math.round(origDims.width * scaleFactor) : 3840;
  let calculatedH = origDims.height ? Math.round(origDims.height * scaleFactor) : 2160;

  if (presetTarget === '4k') {
    calculatedW = 3840;
    calculatedH = 2160;
  } else if (presetTarget === 'ultrawide') {
    calculatedW = 3440;
    calculatedH = 1440;
  } else if (presetTarget === '5k') {
    calculatedW = 5120;
    calculatedH = 2880;
  } else if (presetTarget === '8k') {
    calculatedW = 7680;
    calculatedH = 4320;
  }

  // Handle local image file drop/upload
  const handleFileUpload = (file: File) => {
    if (!file.type.startsWith('image/')) {
      showToast({ type: 'warning', title: 'Invalid File', message: 'Please select a valid PNG or JPEG image.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setActiveImageSrc(dataUrl);
      setActiveTitle(file.name.replace(/\.[^/.]+$/, ''));
      setUpscaleResult(null);
      setIsLinkedToAi(false);

      const probeImg = new Image();
      probeImg.onload = () => {
        setOrigDims({ width: probeImg.naturalWidth, height: probeImg.naturalHeight });
      };
      probeImg.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleRunUpscale = async () => {
    if (!activeImageSrc) {
      showToast({ type: 'info', title: 'Select an Image', message: 'Please choose or upload a wallpaper to upscale.' });
      return;
    }

    try {
      setIsProcessing(true);
      setProgressStage('Initializing GPU WebGL2 Lanczos-3 Engine...');
      setProgressPercent(15);

      const result = await upscaleWallpaper(activeImageSrc, {
        scale: scaleFactor,
        targetWidth: presetTarget !== 'custom' ? calculatedW : undefined,
        targetHeight: presetTarget !== 'custom' ? calculatedH : undefined,
        sharpness,
        contrast,
        denoise,
        microGrain,
        fitMode: 'cover',
        format: outputFormat,
        onProgress: (stage, pct) => {
          setProgressStage(stage);
          setProgressPercent(pct);
        },
      });

      setUpscaleResult(result);
      setSliderPosition(50);

      // If this image came from AI Studio, save the upscaled output onto the AI creation and automatically return to AI Studio
      if (isLinkedToAi && returnToAiWallpaper && onReturnUpscaledToAi) {
        setProgressStage('Saving upscaled artwork to AI Studio...');
        setProgressPercent(96);

        // Keep binary upload safely below Cloud Run's 32 MiB HTTP/1.1 request ceiling
        const MAX_UPLOAD_BYTES = 16 * 1024 * 1024;
        let uploadBlob: Blob = result.blob;

        if (uploadBlob.size > MAX_UPLOAD_BYTES) {
          setProgressStage('Optimizing high-res file for AI Studio upload...');
          try {
            const img = await new Promise<HTMLImageElement>((resolve, reject) => {
              const el = new Image();
              el.onload = () => resolve(el);
              el.onerror = reject;
              el.src = result.blobUrl;
            });
            const canvas = document.createElement('canvas');
            canvas.width = result.width || img.naturalWidth;
            canvas.height = result.height || img.naturalHeight;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
              for (const quality of [0.94, 0.88, 0.82]) {
                const candidate = await new Promise<Blob | null>((resolve) =>
                  canvas.toBlob((b) => resolve(b), 'image/jpeg', quality)
                );
                if (candidate) {
                  uploadBlob = candidate;
                  if (candidate.size <= MAX_UPLOAD_BYTES) break;
                }
              }
            }
          } catch (encodeErr) {
            console.warn('[Upscaler] High-quality JPEG optimization fallback failed, sending original blob:', encodeErr);
          }
        }

        const resolutionTier: Wallpaper['resolution_tier'] =
          result.width >= 7000
            ? '8K'
            : result.width >= 5000
              ? '5K'
              : result.width >= 3400
                ? '4K'
                : result.width >= 2400
                  ? 'QHD'
                  : 'FHD';

        const token = localStorage.getItem('mywp_token');
        const mimeType = uploadBlob.type || (outputFormat === 'png' ? 'image/png' : 'image/jpeg');
        const headers: Record<string, string> = {
          'Content-Type': mimeType,
          'X-Upscale-Width': String(result.width),
          'X-Upscale-Height': String(result.height),
          'X-Upscale-Tier': resolutionTier,
        };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const qs = new URLSearchParams({
          width: String(result.width),
          height: String(result.height),
          resolutionTier,
        });

        const saveResp = await fetch(`/api/ai/my-wallpapers/${encodeURIComponent(returnToAiWallpaper.id)}/upscale?${qs.toString()}`, {
          method: 'PUT',
          headers,
          body: uploadBlob,
        });

        if (!saveResp.ok) {
          const errBody = await saveResp.json().catch(() => ({}));
          showToast({
            type: 'warning',
            title: 'Upscaled Locally (Save Failed)',
            message:
              errBody.error ||
              `Upscaling succeeded, but saving to AI Studio failed (HTTP ${saveResp.status}). You can still download below.`,
          });
          return;
        }

        const saveData = await saveResp.json();
        const serverWp = saveData?.wallpaper || {};
        const previewObjectUrl = URL.createObjectURL(uploadBlob);
        const updatedWp: Wallpaper = {
          ...returnToAiWallpaper,
          ...serverWp,
          width: serverWp.width || result.width,
          height: serverWp.height || result.height,
          resolution_tier: serverWp.resolution_tier || resolutionTier,
          file_size: serverWp.file_size || uploadBlob.size,
          file_size_formatted: serverWp.file_size_formatted || formatBytes(uploadBlob.size),
          base64: previewObjectUrl,
        } as Wallpaper;

        registerPreviewBlobUrl(updatedWp.url, previewObjectUrl);
        if (updatedWp.thumbnail) {
          registerPreviewBlobUrl(updatedWp.thumbnail, previewObjectUrl);
        }

        showToast({
          type: 'success',
          title: 'Upscaled & Returned to AI Studio!',
          message: `Saved at ${updatedWp.width} × ${updatedWp.height} (${updatedWp.resolution_tier}). Ready to publish to the gallery.`,
        });

        onReturnUpscaledToAi(updatedWp);
        return;
      }

      showToast({
        type: 'success',
        title: 'Super-Sampling Complete!',
        message: `Upscaled to ${result.width} × ${result.height} in ${(result.durationMs / 1000).toFixed(1)}s (${result.engine === 'webgl2' ? 'GPU WebGL2' : 'CPU Lanczos-3'}).`,
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Upscaling Error',
        message: err.message || 'Could not upscale image. Try a smaller scale multiplier.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!upscaleResult) return;
    const a = document.createElement('a');
    a.href = upscaleResult.blobUrl;
    const ext = outputFormat === 'png' ? 'png' : 'jpg';
    const cleanName = activeTitle.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 30);
    a.download = `upscaled_${upscaleResult.width}x${upscaleResult.height}_${cleanName}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    showToast({
      type: 'success',
      title: 'Download Started',
      message: `Saved ${upscaleResult.width} × ${upscaleResult.height} ${outputFormat.toUpperCase()} to your device.`,
    });
  };

  const resetSliders = () => {
    setSharpness(60);
    setContrast(38);
    setDenoise(42);
    setMicroGrain(24);
    showToast({ type: 'info', title: 'Lifelike Defaults Restored', message: 'Reset clarity, contrast, de-blocking, and organic micro-grain.' });
  };

  const applyTuningPreset = (preset: 'lifelike' | 'digital' | 'oled') => {
    if (preset === 'lifelike') {
      setSharpness(60);
      setContrast(38);
      setDenoise(42);
      setMicroGrain(26);
    } else if (preset === 'digital') {
      setSharpness(68);
      setContrast(44);
      setDenoise(36);
      setMicroGrain(8);
    } else {
      setSharpness(64);
      setContrast(58);
      setDenoise(44);
      setMicroGrain(0);
    }
  };

  return (
    <div
      className={
        embedded
          ? `flex-1 min-h-0 flex flex-col w-full h-full overflow-hidden animate-fadeIn ${
              (theme === 'light' || theme === 'passive')
                ? 'bg-[#E5E9EE] text-[#1E293B]'
                : 'dark-immersion-scope bg-[#050A15] text-slate-100'
            }`
          : `${getStudioBannerWindowClass(theme)} animate-fadeIn`
      }
    >
      {/* Hidden File Input */}
      <input
        type="file"
        ref={fileInputRef}
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.[0]) handleFileUpload(e.target.files[0]);
        }}
      />

      {/* Header Bar */}
      <div className={`flex items-center justify-between px-4 sm:px-8 py-3.5 border-b backdrop-blur-md shrink-0 ${
        (theme === 'light' || theme === 'passive') ? 'bg-[#F8FAFC] border-slate-300 text-slate-900 shadow-xs' : 'bg-[#0A1224]/95 border-white/10 text-white'
      }`}>
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shadow-md ${
            (theme === 'light' || theme === 'passive') ? 'bg-cyan-100 border-cyan-300 text-cyan-700' : 'bg-cyan-500/20 border-cyan-500/40 text-cyan-400'
          }`}>
            <Zap className="w-5 h-5 animate-pulse text-cyan-600 dark:text-cyan-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className={`text-base font-bold tracking-tight flex items-center gap-2 ${
                (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
              }`}>
                4K &amp; 8K Wallpaper Upscaler
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-semibold border ${
                  (theme === 'light' || theme === 'passive')
                    ? 'bg-cyan-100 text-cyan-800 border-cyan-300'
                    : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                }`}>
                  WebGL2 Lanczos-3
                </span>
              </h2>
            </div>
            <p className={`text-xs ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'}`}>
              Joint-bilateral de-blocking, 36-tap Lanczos-3 &amp; organic micro-texture &bull; 100% Free &amp; In-Browser
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs ${
              (theme === 'light' || theme === 'passive')
                ? 'bg-white hover:bg-slate-50 border-slate-300 text-slate-700'
                : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
            }`}
            title="Upload any image file from your computer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Upload from PC</span>
          </button>

          {!embedded && (
            <button
              onClick={closeUpscaler}
              className="vault-btn !h-8 !w-8 !p-0"
              title="Close Upscaler"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Workspace Layout: Controls Deck (Left) + Split-View Canvas (Right) */}
      <div className={`flex-1 overflow-hidden flex flex-col lg:flex-row divide-y lg:divide-y-0 lg:divide-x min-h-0 ${
        (theme === 'light' || theme === 'passive') ? 'divide-slate-300' : 'divide-white/10'
      }`}>
        {/* LEFT: Controls, Presets & Sliders Panel */}
        <div className={`w-full lg:w-[420px] xl:w-[460px] shrink-0 p-4 sm:p-6 space-y-4 overflow-y-auto ${
          (theme === 'light' || theme === 'passive') ? 'bg-[#F8FAFC] text-[#1E293B]' : 'bg-[#070D1B]/95 text-white'
        }`}>
          {/* Active Image Card */}
          <div className={`p-3 rounded-xl border flex items-center gap-3 ${
            (theme === 'light' || theme === 'passive') ? 'bg-white border-slate-300 shadow-xs' : 'bg-white/5 border-white/10'
          }`}>
            {activeImageSrc ? (
              <div className="w-14 h-14 rounded-lg overflow-hidden border border-white/20 bg-black shrink-0 relative">
                <img src={activeImageSrc} alt={activeTitle} className="w-full h-full object-cover" />
              </div>
            ) : (
              <div className="w-14 h-14 rounded-lg border border-dashed flex items-center justify-center shrink-0 text-slate-400">
                <FileImage className="w-6 h-6" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className={`text-xs font-bold truncate ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                {activeTitle}
              </div>
              <div className={`text-[11px] font-mono mt-0.5 ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'}`}>
                {origDims.width ? `${origDims.width} × ${origDims.height} px` : 'No dimensions probed'}
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-[11px] font-bold text-cyan-600 dark:text-cyan-400 hover:underline mt-0.5 cursor-pointer"
              >
                Change or upload image...
              </button>
            </div>
          </div>

          {/* Scale Multiplier (2x vs 4x) */}
          <div className="space-y-2">
            <label className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${
              (theme === 'light' || theme === 'passive') ? 'text-slate-800' : 'text-slate-200'
            }`}>
              <Maximize2 className="w-3.5 h-3.5 text-cyan-500" />
              Scale Multiplier
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setScaleFactor(2);
                  setPresetTarget('custom');
                }}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  scaleFactor === 2 && presetTarget === 'custom'
                    ? (theme === 'light' || theme === 'passive')
                      ? 'bg-cyan-50 border-cyan-600 text-cyan-950 shadow-sm ring-1 ring-cyan-600'
                      : 'bg-cyan-950/40 border-cyan-400 text-white shadow-lg ring-1 ring-cyan-400'
                    : (theme === 'light' || theme === 'passive')
                      ? 'bg-white border-slate-300 text-slate-800 hover:border-cyan-300 shadow-xs'
                      : 'bg-[#050A14] border-white/10 text-slate-300 hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-sm">2× Super-Sample</span>
                  <span className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded border ${
                    (theme === 'light' || theme === 'passive') ? 'bg-cyan-100 text-cyan-800 border-cyan-300' : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
                  }`}>4K UHD</span>
                </div>
                <div className={`text-[11px] font-mono ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'}`}>
                  {origDims.width ? `${origDims.width * 2} × ${origDims.height * 2}` : 'Double pixels'}
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setScaleFactor(4);
                  setPresetTarget('custom');
                }}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  scaleFactor === 4 && presetTarget === 'custom'
                    ? (theme === 'light' || theme === 'passive')
                      ? 'bg-purple-50 border-purple-600 text-purple-950 shadow-sm ring-1 ring-purple-600'
                      : 'bg-purple-950/40 border-purple-400 text-white shadow-lg ring-1 ring-purple-400'
                    : (theme === 'light' || theme === 'passive')
                      ? 'bg-white border-slate-300 text-slate-800 hover:border-purple-300 shadow-xs'
                      : 'bg-[#050A14] border-white/10 text-slate-300 hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-sm">4× Ultra-Sample</span>
                  <span className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded border ${
                    (theme === 'light' || theme === 'passive') ? 'bg-purple-100 text-purple-800 border-purple-300' : 'bg-purple-500/20 text-purple-300 border-purple-500/30'
                  }`}>8K Extreme</span>
                </div>
                <div className={`text-[11px] font-mono ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'}`}>
                  {origDims.width ? `${origDims.width * 4} × ${origDims.height * 4}` : '16× total pixels'}
                </div>
              </button>
            </div>
          </div>

          {/* Quick Display Target Presets */}
          <div className="space-y-1.5">
            <span className={`text-[11px] font-bold block ${(theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'}`}>
              Display Standards:
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {[
                { id: '4k', label: '4K UHD', dims: '3840×2160' },
                { id: 'ultrawide', label: 'Ultrawide', dims: '3440×1440' },
                { id: '5k', label: '5K Retina', dims: '5120×2880' },
                { id: '8k', label: '8K Master', dims: '7680×4320' },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPresetTarget(p.id as any)}
                  className={`p-2 rounded-lg border text-center transition-all cursor-pointer ${
                    presetTarget === p.id
                      ? (theme === 'light' || theme === 'passive')
                        ? 'bg-blue-50 border-blue-600 text-blue-900 font-bold ring-1 ring-blue-600'
                        : 'bg-blue-500/20 border-blue-500 text-blue-200 font-bold ring-1 ring-blue-400'
                      : (theme === 'light' || theme === 'passive')
                        ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <div className="text-[11px] font-bold">{p.label}</div>
                  <div className="text-[9px] font-mono text-slate-500 dark:text-slate-400">{p.dims}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Enhancement Sliders */}
          <div className={`p-3.5 rounded-xl border space-y-3 ${
            (theme === 'light' || theme === 'passive') ? 'bg-white border-slate-300 shadow-xs' : 'bg-black/40 border-white/10'
          }`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                (theme === 'light' || theme === 'passive') ? 'text-slate-800' : 'text-slate-200'
              }`}>
                <Sliders className="w-3.5 h-3.5 text-amber-500" />
                Super-Sample Tuning
              </span>
              <button
                type="button"
                onClick={resetSliders}
                className={`text-[11px] flex items-center gap-1 cursor-pointer transition-colors ${
                  (theme === 'light' || theme === 'passive') ? 'text-slate-500 hover:text-slate-800' : 'text-slate-400 hover:text-white'
                }`}
                title="Reset sliders to recommended defaults"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Defaults</span>
              </button>
            </div>

            {/* Tuning Profile Quick Presets */}
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'lifelike' as const, label: 'Lifelike Photo' },
                { id: 'digital' as const, label: 'Crisp 3D / Art' },
                { id: 'oled' as const, label: 'OLED Black' },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyTuningPreset(p.id)}
                  className={`px-2 py-1 rounded-md border text-[10px] font-bold transition-colors cursor-pointer ${
                    (theme === 'light' || theme === 'passive')
                      ? 'bg-slate-50 hover:bg-cyan-50 border-slate-300 text-slate-700 hover:border-cyan-400'
                      : 'bg-white/5 hover:bg-cyan-500/20 border-white/10 text-slate-300 hover:border-cyan-400/40'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Multi-Scale Clarity Slider */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className={(theme === 'light' || theme === 'passive') ? 'text-slate-700 font-semibold' : 'text-slate-300 font-semibold'}>
                  Multi-Scale Detail Clarity
                </span>
                <span className="font-mono text-xs font-bold text-cyan-600 dark:text-cyan-400">{sharpness}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={sharpness}
                onChange={(e) => setSharpness(Number(e.target.value))}
                className="w-full accent-cyan-500 cursor-pointer"
              />
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                Crisps natural textures and fine edges without pixel-block halos
              </div>
            </div>

            {/* Micro-Contrast Slider */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className={(theme === 'light' || theme === 'passive') ? 'text-slate-700 font-semibold' : 'text-slate-300 font-semibold'}>
                  Micro-Contrast &amp; OLED Blacks
                </span>
                <span className="font-mono text-xs font-bold text-amber-600 dark:text-amber-400">{contrast}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={contrast}
                onChange={(e) => setContrast(Number(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer"
              />
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                Enhances local tonal depth while preserving 100% OLED pitch blacks
              </div>
            </div>

            {/* Denoise Slider */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className={(theme === 'light' || theme === 'passive') ? 'text-slate-700 font-semibold' : 'text-slate-300 font-semibold'}>
                  Pre-Upscale De-Block &amp; Denoise
                </span>
                <span className="font-mono text-xs font-bold text-purple-600 dark:text-purple-400">{denoise}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={denoise}
                onChange={(e) => setDenoise(Number(e.target.value))}
                className="w-full accent-purple-500 cursor-pointer"
              />
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                Smooths JPEG blocks before scaling so pixel squares aren&apos;t magnified
              </div>
            </div>

            {/* Organic Sensor Grain Slider */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className={(theme === 'light' || theme === 'passive') ? 'text-slate-700 font-semibold' : 'text-slate-300 font-semibold'}>
                  Organic Micro-Texture (Film Grain)
                </span>
                <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">{microGrain}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={microGrain}
                onChange={(e) => setMicroGrain(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                Replaces waxy/plastic AI patches with subtle natural DSLR sensor texture
              </div>
            </div>
          </div>

          {/* Output Format */}
          <div className="flex items-center justify-between text-xs pt-1">
            <span className={`font-semibold ${(theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'}`}>
              Output Format:
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setOutputFormat('png')}
                className={`px-2.5 py-1 rounded text-xs font-mono font-bold border transition-colors cursor-pointer ${
                  outputFormat === 'png'
                    ? 'bg-cyan-600 text-white border-cyan-600 shadow-xs'
                    : (theme === 'light' || theme === 'passive')
                      ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                PNG (Lossless)
              </button>
              <button
                type="button"
                onClick={() => setOutputFormat('jpeg')}
                className={`px-2.5 py-1 rounded text-xs font-mono font-bold border transition-colors cursor-pointer ${
                  outputFormat === 'jpeg'
                    ? 'bg-cyan-600 text-white border-cyan-600 shadow-xs'
                    : (theme === 'light' || theme === 'passive')
                      ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                JPEG (98% Q)
              </button>
            </div>
          </div>

          {/* Target Dimensions Summary */}
          <div className={`p-2.5 rounded-lg border text-xs flex items-center justify-between ${
            (theme === 'light' || theme === 'passive') ? 'bg-cyan-50/60 border-cyan-200 text-cyan-950' : 'bg-cyan-950/20 border-cyan-500/30 text-cyan-200'
          }`}>
            <span className="font-semibold">Target Render Resolution:</span>
            <span className="font-mono font-bold">{calculatedW} × {calculatedH}</span>
          </div>

          {/* Linked AI Studio Auto-Return Notice */}
          {isLinkedToAi && returnToAiWallpaper && (
            <div className={`p-2.5 rounded-lg border text-[11px] flex items-start gap-2 ${
              (theme === 'light' || theme === 'passive')
                ? 'bg-indigo-50 border-indigo-200 text-indigo-950'
                : 'bg-indigo-950/35 border-indigo-400/30 text-indigo-200'
            }`}>
              <Sparkles className={`w-4 h-4 shrink-0 mt-0.5 ${
                (theme === 'light' || theme === 'passive') ? 'text-indigo-600' : 'text-indigo-400'
              }`} />
              <span>
                <strong>Linked to AI Studio:</strong> After upscaling, this artwork will automatically save at{' '}
                <span className="font-mono font-bold">{calculatedW} × {calculatedH}</span> and return to AI Studio ready to publish.
              </span>
            </div>
          )}

          {/* Process Button */}
          <div className="pt-1 space-y-2">
            <button
              type="button"
              onClick={handleRunUpscale}
              disabled={isProcessing || !activeImageSrc}
              className="vault-btn-primary w-full !h-11 text-sm font-bold shadow-xl shadow-cyan-900/30 bg-gradient-to-r from-cyan-600 via-blue-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Processing Super-Sampling...</span>
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4 animate-pulse" />
                  <span>⚡ Upscale to {calculatedW} × {calculatedH}</span>
                </>
              )}
            </button>

            {/* Progress status */}
            {isProcessing && (
              <div className="space-y-1 animate-fadeIn">
                <div className="flex items-center justify-between text-[11px] font-mono text-cyan-500">
                  <span>{progressStage}</span>
                  <span>{progressPercent}%</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-300 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            )}

            {/* Download & Apply to Editor Buttons (when ready) */}
            {upscaleResult && !isProcessing && (
              <div className="space-y-2 pt-1 animate-fadeIn">
                {embedded && onApplyToEditor && (
                  <button
                    type="button"
                    onClick={() =>
                      onApplyToEditor(
                        upscaleResult.blobUrl,
                        upscaleResult.width,
                        upscaleResult.height,
                        `${activeTitle} (${upscaleResult.width}×${upscaleResult.height})`
                      )
                    }
                    className="w-full !h-10 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#4F46E5] hover:from-[#1D4ED8] hover:to-[#4338CA] text-white font-bold text-xs shadow-lg flex items-center justify-center gap-2 cursor-pointer transition-all"
                  >
                    <Layers className="w-4 h-4 text-white" />
                    <span>Apply Upscaled Result to Editor Canvas</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDownload}
                  className="w-full !h-11 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-sm shadow-xl flex items-center justify-center gap-2 cursor-pointer transition-all"
                >
                  <Download className="w-4 h-4" />
                  <span>Download {upscaleResult.width} × {upscaleResult.height} ({upscaleResult.fileSizeFormatted})</span>
                </button>
                <div className="text-center text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
                  Rendered in {(upscaleResult.durationMs / 1000).toFixed(1)}s on your browser &bull; Zero server data
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: Interactive Split-View Comparison Deck */}
        <div className={`flex-1 p-3 sm:p-5 flex flex-col justify-between overflow-hidden min-h-0 relative ${
          (theme === 'light' || theme === 'passive') ? 'bg-[#EEF2F6] text-slate-900' : 'bg-[#030610] text-white'
        }`}>
          {/* Top Comparison Bar */}
          <div className={`px-3 py-2 rounded-xl border shrink-0 flex items-center justify-between gap-3 ${
            (theme === 'light' || theme === 'passive') ? 'bg-white border-slate-300 text-slate-900 shadow-xs' : 'bg-black/60 border-white/15 text-white'
          }`}>
            <div className="flex items-center gap-2">
              <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded border ${
                (theme === 'light' || theme === 'passive') ? 'bg-slate-100 border-slate-300 text-slate-700' : 'bg-white/5 border-white/10 text-slate-300'
              }`}>
                ◀ Original ({origDims.width} × {origDims.height})
              </span>
              <span className="hidden md:inline text-[11px] text-slate-500 dark:text-slate-400">
                Drag slider to inspect before &amp; after
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded border ${
                upscaleResult
                  ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border-emerald-500/40'
                  : 'bg-cyan-500/20 text-cyan-600 dark:text-cyan-300 border-cyan-500/40'
              }`}>
                {upscaleResult ? `Upscaled Super-Sample (${upscaleResult.width} × ${upscaleResult.height}) ▶` : `Target: ${calculatedW} × ${calculatedH} ▶`}
              </span>

              <button
                type="button"
                onClick={() => setIsZoomed(!isZoomed)}
                className={`p-1 rounded-md border text-xs cursor-pointer transition-colors ${
                  (theme === 'light' || theme === 'passive') ? 'bg-slate-50 border-slate-300 hover:bg-slate-100' : 'bg-white/10 border-white/15 hover:bg-white/20'
                }`}
                title={isZoomed ? 'Fit to Screen' : '100% Pixel Inspection Zoom'}
              >
                {isZoomed ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Interactive Split-Slider Viewport */}
          <div className="flex-1 min-h-0 flex items-center justify-center w-full relative py-2 overflow-hidden select-none">
            {activeImageSrc ? (
              <div
                ref={comparisonContainerRef}
                onMouseDown={() => setIsDraggingSlider(true)}
                onTouchStart={() => setIsDraggingSlider(true)}
                className={`dark-immersion-scope relative rounded-2xl overflow-hidden border border-cyan-500/30 shadow-2xl bg-black max-h-full max-w-full flex items-center justify-center cursor-ew-resize ${
                  isZoomed ? 'scale-150 transition-transform duration-200' : ''
                }`}
                style={{ touchAction: 'none' }}
              >
                {/* Layer 1 (Bottom): Original Image */}
                <img
                  src={activeImageSrc}
                  alt="Original"
                  className="max-h-[60vh] xl:max-h-[64vh] w-auto max-w-full object-contain pointer-events-none block"
                  draggable={false}
                />

                {/* Layer 2 (Top with Clip Path): Upscaled Image */}
                {upscaleResult && (
                  <div
                    className="absolute inset-0 pointer-events-none overflow-hidden"
                    style={{
                      clipPath: `polygon(${sliderPosition}% 0, 100% 0, 100% 100%, ${sliderPosition}% 100%)`,
                    }}
                  >
                    <img
                      src={upscaleResult.blobUrl}
                      alt="Upscaled"
                      className="max-h-[60vh] xl:max-h-[64vh] w-auto max-w-full object-contain pointer-events-none block m-auto"
                      draggable={false}
                    />
                  </div>
                )}

                {/* Draggable Divider Line & Handle */}
                {upscaleResult && (
                  <div
                    className="absolute top-0 bottom-0 z-30 pointer-events-auto"
                    style={{ left: `${sliderPosition}%`, transform: 'translateX(-50%)' }}
                  >
                    {/* Glowing vertical bar */}
                    <div className="w-0.5 h-full bg-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.8)]" />

                    {/* Circular handle with arrows */}
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-cyan-500 border-2 border-white text-white flex items-center justify-center shadow-2xl cursor-ew-resize hover:scale-110 active:scale-95 transition-transform">
                      <ArrowLeftRight className="w-4 h-4" />
                    </div>
                  </div>
                )}

                {/* Badges on preview */}
                <div className="absolute bottom-3 left-3 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-xs text-[10px] font-mono text-white pointer-events-none border border-white/20">
                  Original
                </div>
                {upscaleResult && (
                  <div className="absolute bottom-3 right-3 px-2 py-0.5 rounded-md bg-cyan-600/90 backdrop-blur-xs text-[10px] font-mono font-bold text-white pointer-events-none border border-cyan-400/30">
                    Upscaled Lanczos3
                  </div>
                )}

                {/* Notice when not yet upscaled */}
                {!upscaleResult && (
                  <div className="absolute inset-0 bg-black/40 backdrop-blur-2xs flex flex-col items-center justify-center text-center p-4">
                    <div className="dark-immersion-scope p-4 rounded-2xl bg-black/80 border border-cyan-500/30 max-w-sm space-y-2 shadow-2xl">
                      <Zap className="w-8 h-8 text-cyan-400 mx-auto animate-pulse" />
                      <h4 className="text-sm font-bold text-white">Ready to Super-Sample</h4>
                      <p className="text-xs text-slate-200">
                        Select your scale multiplier on the left and click <strong className="text-white">⚡ Upscale Wallpaper</strong>.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className={`w-full max-w-lg h-72 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center text-center p-6 cursor-pointer transition-colors ${
                  (theme === 'light' || theme === 'passive')
                    ? 'border-slate-300 hover:border-cyan-500 bg-white/50'
                    : 'border-white/15 hover:border-cyan-500/50 bg-white/5'
                }`}
              >
                <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 mb-3 shadow-md">
                  <Upload className="w-8 h-8" />
                </div>
                <h3 className={`text-base font-bold ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                  Drop any wallpaper here
                </h3>
                <p className={`text-xs mt-1 max-w-xs ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'}`}>
                  Drag and drop a PNG or JPEG file from your computer to upscale to native 4K or 8K.
                </p>
              </div>
            )}
          </div>

          {/* Bottom Specs & Tips */}
          <div className={`pt-2 border-t text-[10px] flex items-center justify-between gap-2 shrink-0 ${
            (theme === 'light' || theme === 'passive') ? 'border-slate-300 text-slate-600' : 'border-white/10 text-slate-400'
          }`}>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
              <span>100% In-Browser Super-Sampling &bull; GPU WebGL2 Accelerated &bull; 0 server bandwidth used.</span>
            </div>
            <span className="hidden sm:inline font-mono">
              De-Block &bull; 36-Tap Lanczos-3 &bull; Multi-Scale Clarity &bull; Micro-Grain
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
