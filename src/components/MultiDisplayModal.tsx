import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import type { Wallpaper } from '../types';
import { loadCanvasSafeImage } from '../utils/imageLoader';
import { getStudioBannerWindowClass } from '../utils/studioWindowClasses';
import JSZip from 'jszip';
import {
  X,
  Monitor,
  Tv,
  Download,
  Sliders,
  Move,
  ZoomIn,
  RotateCcw,
  FolderArchive,
  Layers,
  Eye,
  Loader2,
} from 'lucide-react';

export interface DisplayScreen {
  id: string;
  name: string;
  role: 'primary' | 'secondary' | 'tertiary';
  aspectRatio: number; // width / height
  outputWidth: number;
  outputHeight: number;
  label: string;
  sublabel: string;
}

export interface MultiDisplayLayout {
  id: string;
  name: string;
  description: string;
  screenCount: 2 | 3;
  screens: DisplayScreen[];
}

const MULTI_DISPLAY_LAYOUTS: MultiDisplayLayout[] = [
  {
    id: 'dual-16-9',
    name: 'Dual 16:9 Landscape',
    description: 'Most popular 2-monitor battle station (2x 1080p, 1440p, or 4K)',
    screenCount: 2,
    screens: [
      {
        id: 'screen-left',
        name: 'Left Display',
        role: 'primary',
        aspectRatio: 16 / 9,
        outputWidth: 2560,
        outputHeight: 1440,
        label: 'Monitor 1 (Left)',
        sublabel: '2560 × 1440 (16:9)',
      },
      {
        id: 'screen-right',
        name: 'Right Display',
        role: 'secondary',
        aspectRatio: 16 / 9,
        outputWidth: 2560,
        outputHeight: 1440,
        label: 'Monitor 2 (Right)',
        sublabel: '2560 × 1440 (16:9)',
      },
    ],
  },
  {
    id: 'triple-16-9',
    name: 'Triple 16:9 Panoramic',
    description: 'Ultrawide 3-screen flight sim, racing, and productivity panorama',
    screenCount: 3,
    screens: [
      {
        id: 'screen-left',
        name: 'Left Wing',
        role: 'secondary',
        aspectRatio: 16 / 9,
        outputWidth: 2560,
        outputHeight: 1440,
        label: 'Monitor 1 (Left)',
        sublabel: '2560 × 1440 (16:9)',
      },
      {
        id: 'screen-center',
        name: 'Center Main',
        role: 'primary',
        aspectRatio: 16 / 9,
        outputWidth: 2560,
        outputHeight: 1440,
        label: 'Monitor 2 (Center)',
        sublabel: '2560 × 1440 (16:9)',
      },
      {
        id: 'screen-right',
        name: 'Right Wing',
        role: 'tertiary',
        aspectRatio: 16 / 9,
        outputWidth: 2560,
        outputHeight: 1440,
        label: 'Monitor 3 (Right)',
        sublabel: '2560 × 1440 (16:9)',
      },
    ],
  },
  {
    id: 'ultrawide-vertical',
    name: '21:9 Ultrawide + Vertical 9:16',
    description: 'Developer / Streamer setup: Main curved ultrawide with portrait code/chat screen',
    screenCount: 2,
    screens: [
      {
        id: 'screen-main-uw',
        name: 'Ultrawide Main',
        role: 'primary',
        aspectRatio: 21 / 9,
        outputWidth: 3440,
        outputHeight: 1440,
        label: 'Monitor 1 (Ultrawide)',
        sublabel: '3440 × 1440 (21:9)',
      },
      {
        id: 'screen-vert',
        name: 'Vertical Companion',
        role: 'secondary',
        aspectRatio: 9 / 16,
        outputWidth: 1440,
        outputHeight: 2560,
        label: 'Monitor 2 (Portrait)',
        sublabel: '1440 × 2560 (9:16)',
      },
    ],
  },
  {
    id: 'super-32-9-split',
    name: '32:9 Super Ultrawide Split',
    description: 'Splits Samsung G9 / 49" super-ultrawide (5120x1440) into two 16:9 slices',
    screenCount: 2,
    screens: [
      {
        id: 'screen-32-left',
        name: 'Left Half',
        role: 'primary',
        aspectRatio: 16 / 9,
        outputWidth: 2560,
        outputHeight: 1440,
        label: 'Left Half',
        sublabel: '2560 × 1440',
      },
      {
        id: 'screen-32-right',
        name: 'Right Half',
        role: 'secondary',
        aspectRatio: 16 / 9,
        outputWidth: 2560,
        outputHeight: 1440,
        label: 'Right Half',
        sublabel: '2560 × 1440',
      },
    ],
  },
];

export interface MultiDisplayModalProps {
  embedded?: boolean;
  embeddedWallpaper?: Wallpaper | null;
}

export const MultiDisplayModal: React.FC<MultiDisplayModalProps> = ({
  embedded = false,
  embeddedWallpaper,
}) => {
  const { theme, multiDisplayWallpaper: ctxMultiDisplayWallpaper, setMultiDisplayWallpaper, showToast, currentUser } = useApp();
  const multiDisplayWallpaper = embedded ? (embeddedWallpaper ?? null) : ctxMultiDisplayWallpaper;
  const isLight = theme === 'light' || theme === 'passive';

  const [selectedLayout, setSelectedLayout] = useState<MultiDisplayLayout>(MULTI_DISPLAY_LAYOUTS[0]);
  const [bezelGapMm, setBezelGapMm] = useState<number>(12); // Bezel compensation in mm (0 to 30)
  const [zoom, setZoom] = useState<number>(1.0);
  const [panX, setPanX] = useState<number>(0);
  const [panY, setPanY] = useState<number>(0);
  const [showLaserGuide, setShowLaserGuide] = useState<boolean>(true);
  const [showBezelFrames, setShowBezelFrames] = useState<boolean>(true);
  const [isPackagingZip, setIsPackagingZip] = useState<boolean>(false);
  const [isExportingSingle, setIsExportingSingle] = useState<string | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const sourceImageRef = useRef<HTMLImageElement | null>(null);
  const [imageLoaded, setImageLoaded] = useState<boolean>(false);
  const [isLoadingImage, setIsLoadingImage] = useState<boolean>(true);

  // Drag interaction
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStartRef = useRef<{ x: number; y: number; startPanX: number; startPanY: number }>({
    x: 0,
    y: 0,
    startPanX: 0,
    startPanY: 0,
  });

  // Canvas-safe binary image loader
  useEffect(() => {
    if (!multiDisplayWallpaper) return;
    let isMounted = true;
    let createdBlobUrl: string | null = null;
    setIsLoadingImage(true);
    setImageLoaded(false);

    loadCanvasSafeImage(
      multiDisplayWallpaper.url,
      multiDisplayWallpaper.id,
      multiDisplayWallpaper.thumbnail
    )
      .then(({ img, objectUrl }) => {
        if (!isMounted) {
          if (objectUrl) URL.revokeObjectURL(objectUrl);
          return;
        }
        createdBlobUrl = objectUrl;
        sourceImageRef.current = img;
        setImageLoaded(true);
        setIsLoadingImage(false);

        // Auto-fit initial zoom based on aspect ratio
        const totalAspect = selectedLayout.screens.reduce((acc, s) => acc + s.aspectRatio, 0);
        const imgAspect = (img.naturalWidth || 1920) / (img.naturalHeight || 1080);
        if (imgAspect < totalAspect) {
          setZoom(Number((totalAspect / imgAspect).toFixed(2)));
        } else {
          setZoom(1.0);
        }
        setPanX(0);
        setPanY(0);
      })
      .catch((err) => {
        console.error('Failed to load wallpaper for multi-display slicing:', err);
        if (isMounted) {
          setIsLoadingImage(false);
          showToast({
            type: 'error',
            title: 'Image Unavailable',
            message: 'Could not load wallpaper image. If testing on a test server, ensure media files are in /uploads/ or upload a wallpaper directly.',
          });
        }
      });

    return () => {
      isMounted = false;
      sourceImageRef.current = null;
      setImageLoaded(false);
      if (createdBlobUrl) {
        URL.revokeObjectURL(createdBlobUrl);
      }
    };
  }, [multiDisplayWallpaper?.id, multiDisplayWallpaper?.url]);

  // Adjust framing when switching layouts without reloading image from network
  useEffect(() => {
    const img = sourceImageRef.current;
    if (!img) return;
    const totalAspect = selectedLayout.screens.reduce((acc, s) => acc + s.aspectRatio, 0);
    const imgAspect = (img.naturalWidth || 1920) / (img.naturalHeight || 1080);
    if (imgAspect < totalAspect) {
      setZoom(Number((totalAspect / imgAspect).toFixed(2)));
    } else {
      setZoom(1.0);
    }
    setPanX(0);
    setPanY(0);
  }, [selectedLayout.id]);

  // Render preview canvas
  const drawPreview = useCallback(() => {
    const canvas = previewCanvasRef.current;
    const img = sourceImageRef.current;
    if (!canvas || !img || !imageLoaded) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const canvasWidth = canvas.width;
    const canvasHeight = canvas.height;
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    // Darkroom backdrop
    ctx.fillStyle = '#060A14';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    // Compute layout bounds
    const screens = selectedLayout.screens;
    const screenCount = screens.length;

    // Bezel gap fraction: 1mm ~ 0.5% screen width offset
    const bezelPixelGap = showBezelFrames ? Math.round((bezelGapMm / 30) * 16) : 2;

    // Available width after subtracting gaps and margins
    const marginX = 24;
    const marginY = 32;
    const totalGaps = (screenCount - 1) * bezelPixelGap;
    const availableWidth = canvasWidth - marginX * 2 - totalGaps;
    const availableHeight = canvasHeight - marginY * 2;

    // Calculate normalized screen widths based on aspect ratios
    const sumAspect = screens.reduce((acc, s) => acc + s.aspectRatio, 0);
    const scale = Math.min(availableWidth / sumAspect, availableHeight);

    const renderedScreens = screens.map((s, idx) => {
      const w = s.aspectRatio * scale;
      const h = scale;
      return { screen: s, w, h, index: idx };
    });

    const totalRenderedWidth = renderedScreens.reduce((acc, r) => acc + r.w, 0) + totalGaps;
    const startX = (canvasWidth - totalRenderedWidth) / 2;
    const centerY = canvasHeight / 2;

    // Source image dimensions and transformation
    const imgW = img.naturalWidth;
    const imgH = img.naturalHeight;

    // Bezel compensation virtual source offset
    // When bezel gap > 0, pixels in the gap area are hidden behind bezels
    const virtualBezelSourceGap = (bezelGapMm / 100) * (imgW / screenCount);

    let currentX = startX;

    // Pre-calculate source slices for each screen
    renderedScreens.forEach((item, idx) => {
      const { screen, w, h } = item;
      const topY = centerY - h / 2;

      // Calculate slice of source image
      // Spread across screens with zoom and pan
      const baseSliceWidth = imgW / (sumAspect / screen.aspectRatio);
      const scaledSliceWidth = baseSliceWidth / zoom;
      const scaledSliceHeight = (baseSliceWidth / screen.aspectRatio) / zoom;

      // Calculate source X with bezel gap compensation
      const normalizedPos = idx / (screenCount - 1 || 1);
      const bezelOffset = (idx - (screenCount - 1) / 2) * virtualBezelSourceGap;

      const srcCenterBaseX = (imgW * (idx + 0.5)) / screenCount + bezelOffset;
      const srcCenterX = srcCenterBaseX - (panX * imgW) / 100;
      const srcCenterY = imgH / 2 - (panY * imgH) / 100;

      const srcX = Math.max(0, Math.min(imgW - scaledSliceWidth, srcCenterX - scaledSliceWidth / 2));
      const srcY = Math.max(0, Math.min(imgH - scaledSliceHeight, srcCenterY - scaledSliceHeight / 2));

      // 1. Draw monitor outer frame if enabled
      if (showBezelFrames) {
        ctx.save();
        ctx.fillStyle = '#111827';
        ctx.strokeStyle = '#374151';
        ctx.lineWidth = 2;
        const framePad = 6;
        ctx.beginPath();
        ctx.roundRect(currentX - framePad, topY - framePad, w + framePad * 2, h + framePad * 2 + 6, 8);
        ctx.fill();
        ctx.stroke();

        // Monitor chin bar
        ctx.fillStyle = '#1F2937';
        ctx.fillRect(currentX - framePad, topY + h + 1, w + framePad * 2, 5);

        // Power LED dot
        ctx.fillStyle = idx === 0 ? '#10B981' : '#3B82F6';
        ctx.beginPath();
        ctx.arc(currentX + w - 4, topY + h + 4, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 2. Draw screen content
      ctx.save();
      ctx.beginPath();
      ctx.rect(currentX, topY, w, h);
      ctx.clip();

      ctx.drawImage(
        img,
        srcX,
        srcY,
        Math.min(scaledSliceWidth, imgW - srcX),
        Math.min(scaledSliceHeight, imgH - srcY),
        currentX,
        topY,
        w,
        h
      );

      // Subtle screen glass reflection gradient
      const grad = ctx.createLinearGradient(currentX, topY, currentX + w, topY + h);
      grad.addColorStop(0, 'rgba(255,255,255,0.04)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.15)');
      ctx.fillStyle = grad;
      ctx.fillRect(currentX, topY, w, h);

      ctx.restore();

      // Screen label overlay
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.fillRect(currentX + 6, topY + 6, 90, 20);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '10px monospace';
      ctx.fillText(`M${idx + 1}: ${screen.outputWidth}×${screen.outputHeight}`, currentX + 10, topY + 20);
      ctx.restore();

      currentX += w + bezelPixelGap;
    });

    // 3. Draw Horizon Laser Continuity Guide
    if (showLaserGuide) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.5;

      // Diagonal alignment ray across all monitors
      const rayY = centerY;
      ctx.beginPath();
      ctx.moveTo(startX, rayY - 20);
      ctx.lineTo(startX + totalRenderedWidth, rayY + 20);
      ctx.stroke();

      // Horizontal center alignment guide
      ctx.strokeStyle = 'rgba(234, 179, 8, 0.6)';
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.moveTo(startX, centerY);
      ctx.lineTo(startX + totalRenderedWidth, centerY);
      ctx.stroke();
      ctx.restore();
    }
  }, [selectedLayout, bezelGapMm, zoom, panX, panY, showLaserGuide, showBezelFrames, imageLoaded]);

  useEffect(() => {
    drawPreview();
  }, [drawPreview]);

  // Drag pan handlers
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      startPanX: panX,
      startPanY: panY,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    // Map mouse movement to percentage pan
    setPanX(Math.max(-50, Math.min(50, dragStartRef.current.startPanX + dx * 0.15)));
    setPanY(Math.max(-50, Math.min(50, dragStartRef.current.startPanY - dy * 0.15)));
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Generate slice canvas for high-resolution download
  const renderHighResScreenSlice = (screenIdx: number): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const img = sourceImageRef.current;
      if (!img) return reject(new Error('Image not loaded'));

      const screen = selectedLayout.screens[screenIdx];
      const screenCount = selectedLayout.screens.length;

      const outW = screen.outputWidth;
      const outH = screen.outputHeight;

      const offCanvas = document.createElement('canvas');
      offCanvas.width = outW;
      offCanvas.height = outH;
      const ctx = offCanvas.getContext('2d');
      if (!ctx) return reject(new Error('Canvas 2D context failed'));

      const imgW = img.naturalWidth;
      const imgH = img.naturalHeight;

      const sumAspect = selectedLayout.screens.reduce((acc, s) => acc + s.aspectRatio, 0);
      const baseSliceWidth = imgW / (sumAspect / screen.aspectRatio);
      const scaledSliceWidth = baseSliceWidth / zoom;
      const scaledSliceHeight = (baseSliceWidth / screen.aspectRatio) / zoom;

      // Bezel compensation virtual source offset
      const virtualBezelSourceGap = (bezelGapMm / 100) * (imgW / screenCount);
      const bezelOffset = (screenIdx - (screenCount - 1) / 2) * virtualBezelSourceGap;

      const srcCenterBaseX = (imgW * (screenIdx + 0.5)) / screenCount + bezelOffset;
      const srcCenterX = srcCenterBaseX - (panX * imgW) / 100;
      const srcCenterY = imgH / 2 - (panY * imgH) / 100;

      const srcX = Math.max(0, Math.min(imgW - scaledSliceWidth, srcCenterX - scaledSliceWidth / 2));
      const srcY = Math.max(0, Math.min(imgH - scaledSliceHeight, srcCenterY - scaledSliceHeight / 2));

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      ctx.drawImage(
        img,
        srcX,
        srcY,
        Math.min(scaledSliceWidth, imgW - srcX),
        Math.min(scaledSliceHeight, imgH - srcY),
        0,
        0,
        outW,
        outH
      );

      offCanvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Export blob failed'));
        },
        'image/png',
        0.98
      );
    });
  };

  // Download individual screen
  const handleDownloadSingle = async (screenIdx: number) => {
    const screen = selectedLayout.screens[screenIdx];
    try {
      setIsExportingSingle(screen.id);
      const blob = await renderHighResScreenSlice(screenIdx);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeTitle = (multiDisplayWallpaper?.title || 'wallpaper').replace(/[^a-z0-9_-]/gi, '_');
      a.download = `${safeTitle}-Screen-${screenIdx + 1}-${screen.name.replace(/\s+/g, '-')}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast({
        type: 'success',
        title: 'Screen Exported',
        message: `${screen.label} exported at ${screen.outputWidth}×${screen.outputHeight}`,
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Export Failed',
        message: err.message || 'Could not export slice.',
      });
    } finally {
      setIsExportingSingle(null);
    }
  };

  // Download Complete Multi-Display Zip Bundle
  const handleDownloadZipPackage = async () => {
    if (!multiDisplayWallpaper) return;
    try {
      setIsPackagingZip(true);
      const zip = new JSZip();
      const safeTitle = multiDisplayWallpaper.title.replace(/[^a-z0-9_-]/gi, '_');

      for (let i = 0; i < selectedLayout.screens.length; i++) {
        const screen = selectedLayout.screens[i];
        const blob = await renderHighResScreenSlice(i);
        const arrayBuffer = await blob.arrayBuffer();
        const filename = `Monitor-${i + 1}-${screen.name.replace(/\s+/g, '-')}-${screen.outputWidth}x${screen.outputHeight}.png`;
        zip.file(filename, arrayBuffer);
      }

      // Add Readme Setup Guide
      const guideText = `=====================================================
mydesktop.club Multi-Display Battlestation Setup
Wallpaper: ${multiDisplayWallpaper.title}
Layout: ${selectedLayout.name}
Bezel Compensation: ${bezelGapMm}mm
Generated: ${new Date().toLocaleString()}
=====================================================

HOW TO APPLY ON WINDOWS 11:
1. Open Windows Settings -> Personalization -> Background.
2. Under "Personalize your background", choose "Picture".
3. Right-click each downloaded image thumbnail:
   - Assign Monitor-1 to your Left display.
   - Assign Monitor-2 to your Right display.
   (Select "Choose picture" -> Right-click -> "Set for desktop -> Desktop 1 / 2").

HOW TO APPLY ON MACOS:
1. Open System Settings -> Wallpaper.
2. Select your respective display at the top bar.
3. Click "Add Folder or Photo" and select the corresponding screen slice.

BEZEL COMPENSATION NOTES:
This package compensated for ${bezelGapMm}mm of physical bezel borders.
Horizon lines and perspective elements will align seamlessly across physical screens.

Enjoy your seamless desktop!
https://mydesktop.club
`;
      zip.file('Setup-Instructions.txt', guideText);

      const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeTitle}-multidisplay-setup.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      showToast({
        type: 'success',
        title: 'Multi-Display Setup Packaged!',
        message: `Downloaded .zip with ${selectedLayout.screens.length} screens + setup guide.`,
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Packaging Failed',
        message: err.message || 'Could not build zip bundle.',
      });
    } finally {
      setIsPackagingZip(false);
    }
  };

  if (!multiDisplayWallpaper || (!embedded && !currentUser)) return null;

  return (
    <div
      className={
        embedded
          ? `flex-1 min-h-0 w-full h-full flex flex-col select-none overflow-hidden animate-in fade-in duration-150 ${
              isLight
                ? 'bg-[#E5E9EE] text-[#1E293B]'
                : 'dark-immersion-scope bg-[#070D1B] text-[#F5F5F7]'
            }`
          : `${getStudioBannerWindowClass(theme)} select-none animate-in fade-in duration-150`
      }
    >
      {/* Top Header Bar */}
      <div
        className={`flex items-center justify-between px-5 py-3.5 border-b shrink-0 ${
          isLight
            ? 'border-slate-300 bg-[#F8FAFC] text-slate-900 shadow-xs'
            : 'border-white/10 bg-[#0E1424] text-white'
        }`}
      >
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center border ${
              isLight
                ? 'bg-blue-100 border-blue-300 text-blue-700'
                : 'bg-[#0A84FF]/20 border-[#0A84FF]/30 text-[#409CFF]'
            }`}>
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className={`text-sm font-semibold tracking-wide ${isLight ? 'text-slate-900' : '!text-white'}`}>
                  Multi-Display Panoramic Splitter
                </h2>
                <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono border ${
                  isLight
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300 font-semibold'
                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                }`}>
                  Bezel Sync Active
                </span>
              </div>
              <p className={`text-xs truncate max-w-md ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                {multiDisplayWallpaper.title} · {multiDisplayWallpaper.width} × {multiDisplayWallpaper.height}
              </p>
            </div>
          </div>

          {!embedded && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setMultiDisplayWallpaper(null)}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  isLight
                    ? 'text-slate-700 hover:text-slate-950 hover:bg-slate-200/80'
                    : '!text-slate-200 hover:!text-white hover:bg-white/10'
                }`}
                title="Close (Esc)"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>

        {/* Layout Preset Selector Tabs */}
        <div
          className={`px-5 py-2.5 border-b flex items-center gap-2 overflow-x-auto scrollbar-none shrink-0 ${
            isLight
              ? 'bg-slate-100 border-slate-300'
              : 'bg-[#090D18] border-white/5'
          }`}
        >
          <span className={`text-xs font-medium shrink-0 mr-1 flex items-center gap-1 ${isLight ? 'text-slate-700' : 'text-slate-400'}`}>
            <Monitor className={`w-3.5 h-3.5 ${isLight ? 'text-blue-600' : 'text-[#409CFF]'}`} /> Layout:
          </span>
          {MULTI_DISPLAY_LAYOUTS.map((layout) => (
            <button
              key={layout.id}
              onClick={() => setSelectedLayout(layout)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
                selectedLayout.id === layout.id
                  ? 'bg-[#005CC5] text-white shadow-md'
                  : isLight
                  ? 'bg-white text-slate-800 hover:bg-blue-50 border border-slate-300'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white border border-white/5'
              }`}
            >
              <span>{layout.name}</span>
              <span className="text-[10px] opacity-80 font-mono">({layout.screenCount} screens)</span>
            </button>
          ))}
        </div>

        {/* Main Content Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 flex flex-col gap-4">
          {/* Interactive Canvas Viewport */}
          <div className="dark-immersion-scope relative w-full rounded-xl bg-[#060A14] border border-slate-700/60 overflow-hidden flex flex-col items-center justify-center p-3 select-none flex-1 min-h-[300px]">
            {isLoadingImage && (
              <div className="absolute inset-0 bg-[#060A14]/85 backdrop-blur-sm flex flex-col items-center justify-center gap-2.5 z-20">
                <Loader2 className="w-8 h-8 text-[#0A84FF] animate-spin" />
                <span className="text-xs text-slate-300 font-medium">Loading high-res panoramic image...</span>
              </div>
            )}
            <canvas
              ref={previewCanvasRef}
              width={1440}
              height={500}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              className={`w-full h-full max-h-[55vh] object-contain rounded-lg ${
                isDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            />

            {/* Quick Canvas Controls Floating Overlay */}
            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between pointer-events-none">
              <div className="flex items-center gap-1.5 bg-black/70 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/10 pointer-events-auto text-[11px] text-slate-300">
                <Move className="w-3.5 h-3.5 text-[#409CFF]" />
                <span>Drag canvas to position wallpaper</span>
              </div>

              <div className="flex items-center gap-2 bg-black/70 backdrop-blur-md px-2.5 py-1.5 rounded-lg border border-white/10 pointer-events-auto">
                <button
                  onClick={() => setShowLaserGuide(!showLaserGuide)}
                  className={`px-2 py-1 rounded text-[11px] flex items-center gap-1 transition-colors ${
                    showLaserGuide ? 'bg-[#0A84FF]/30 text-[#409CFF]' : 'text-slate-400 hover:text-white'
                  }`}
                  title="Toggle horizon line guide to check bezel alignment"
                >
                  <Eye className="w-3 h-3" /> Horizon Guide
                </button>
                <div className="w-[1px] h-3 bg-white/20" />
                <button
                  onClick={() => setShowBezelFrames(!showBezelFrames)}
                  className={`px-2 py-1 rounded text-[11px] flex items-center gap-1 transition-colors ${
                    showBezelFrames ? 'bg-[#0A84FF]/30 text-[#409CFF]' : 'text-slate-400 hover:text-white'
                  }`}
                  title="Toggle monitor plastic frames"
                >
                  <Tv className="w-3 h-3" /> Frames
                </button>
                <div className="w-[1px] h-3 bg-white/20" />
                <button
                  onClick={() => {
                    setZoom(1.0);
                    setPanX(0);
                    setPanY(0);
                  }}
                  className="p-1 rounded text-slate-400 hover:text-white transition-colors"
                  title="Reset Alignment"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>

          {/* Precision Controls Row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Bezel Gap Slider */}
            <div className={`p-3.5 rounded-xl border space-y-2 ${isLight ? 'bg-[#F8FAFC] border-slate-300' : 'bg-[#0D1424] border-white/5'}`}>
              <div className="flex items-center justify-between">
                <span className={`text-xs font-medium flex items-center gap-1.5 ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  <Sliders className={`w-3.5 h-3.5 ${isLight ? 'text-blue-600' : 'text-[#409CFF]'}`} /> Bezel Gap Compensation
                </span>
                <span className={`text-xs font-mono font-semibold px-2 py-0.5 rounded ${
                  isLight ? 'text-blue-700 bg-blue-100' : 'text-[#409CFF] bg-[#0A84FF]/15'
                }`}>
                  {bezelGapMm} mm
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="30"
                step="1"
                value={bezelGapMm}
                onChange={(e) => setBezelGapMm(Number(e.target.value))}
                className={`w-full accent-[#0A84FF] h-1.5 rounded-lg cursor-pointer ${isLight ? 'bg-slate-300' : 'bg-slate-800'}`}
              />
              <p className={`text-[11px] leading-tight ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                Hides pixels behind monitor borders so continuous perspective never breaks across physical gaps.
              </p>
            </div>

            {/* Zoom Slider */}
            <div className={`p-3.5 rounded-xl border space-y-2 ${isLight ? 'bg-[#F8FAFC] border-slate-300' : 'bg-[#0D1424] border-white/5'}`}>
              <div className="flex items-center justify-between">
                <span className={`text-xs font-medium flex items-center gap-1.5 ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  <ZoomIn className={`w-3.5 h-3.5 ${isLight ? 'text-blue-600' : 'text-[#409CFF]'}`} /> Panoramic Scale
                </span>
                <span className={`text-xs font-mono font-semibold px-2 py-0.5 rounded ${
                  isLight ? 'text-emerald-800 bg-emerald-100' : 'text-emerald-400 bg-emerald-500/15'
                }`}>
                  {zoom.toFixed(2)}×
                </span>
              </div>
              <input
                type="range"
                min="0.8"
                max="2.5"
                step="0.05"
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className={`w-full accent-emerald-500 h-1.5 rounded-lg cursor-pointer ${isLight ? 'bg-slate-300' : 'bg-slate-800'}`}
              />
              <p className={`text-[11px] leading-tight ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                Scale to fill multiple displays without stretching or distorting original proportions.
              </p>
            </div>

            {/* Vertical / Horizontal Alignment */}
            <div className={`p-3.5 rounded-xl border space-y-2 ${isLight ? 'bg-[#F8FAFC] border-slate-300' : 'bg-[#0D1424] border-white/5'}`}>
              <div className="flex items-center justify-between">
                <span className={`text-xs font-medium flex items-center gap-1.5 ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  <Move className={`w-3.5 h-3.5 ${isLight ? 'text-blue-600' : 'text-[#409CFF]'}`} /> Pan Offsets
                </span>
                <span className={`text-[11px] font-mono ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                  X: {panX.toFixed(0)}% · Y: {panY.toFixed(0)}%
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-slate-500 uppercase font-mono">X</span>
                <input
                  type="range"
                  min="-50"
                  max="50"
                  value={panX}
                  onChange={(e) => setPanX(Number(e.target.value))}
                  className={`flex-1 accent-[#0A84FF] h-1 rounded cursor-pointer ${isLight ? 'bg-slate-300' : 'bg-slate-800'}`}
                />
                <span className="text-[10px] text-slate-500 uppercase font-mono">Y</span>
                <input
                  type="range"
                  min="-50"
                  max="50"
                  value={panY}
                  onChange={(e) => setPanY(Number(e.target.value))}
                  className={`flex-1 accent-[#0A84FF] h-1 rounded cursor-pointer ${isLight ? 'bg-slate-300' : 'bg-slate-800'}`}
                />
              </div>
              <p className={`text-[11px] leading-tight ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                Center focal points and horizons exactly where you want them.
              </p>
            </div>
          </div>

          {/* Export & Download Section */}
          <div className={`p-4 rounded-xl border space-y-3 ${isLight ? 'bg-[#F8FAFC] border-slate-300' : 'bg-[#0D1424] border-white/10'}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className={`text-xs font-semibold tracking-wide flex items-center gap-1.5 ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  <Download className={`w-4 h-4 ${isLight ? 'text-blue-600' : 'text-[#409CFF]'}`} /> Multi-Monitor Export Station
                </h3>
                <p className={`text-[11px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                  Export individual native displays or package the complete numbered setup into a 1-click Zip bundle.
                </p>
              </div>

              {/* 1-Click Master Zip Download */}
              <button
                onClick={handleDownloadZipPackage}
                disabled={isPackagingZip || !imageLoaded}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0A84FF] to-[#0055FF] text-white text-xs font-semibold hover:from-[#409CFF] hover:to-[#0A84FF] transition-all shadow-lg shadow-[#0A84FF]/25 flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer shrink-0"
              >
                <FolderArchive className="w-4 h-4 text-white" />
                <span className="text-white">{isPackagingZip ? 'Building Setup Zip...' : 'Download Complete Setup (.zip)'}</span>
              </button>
            </div>

            {/* Individual Screens Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-1">
              {selectedLayout.screens.map((screen, idx) => (
                <div
                  key={screen.id}
                  className={`p-3 rounded-lg border flex items-center justify-between gap-3 shadow-sm ${
                    isLight
                      ? 'bg-white border-slate-300'
                      : 'bg-[#070B14] border-white/10'
                  }`}
                >
                  <div>
                    <span className={`text-xs font-semibold block ${isLight ? 'text-slate-900' : '!text-white'}`}>{screen.label}</span>
                    <span className={`text-[11px] font-mono block ${isLight ? 'text-slate-600' : '!text-slate-300'}`}>
                      {screen.outputWidth} × {screen.outputHeight}
                    </span>
                  </div>
                  <button
                    onClick={() => handleDownloadSingle(idx)}
                    disabled={isExportingSingle === screen.id || !imageLoaded}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-sm border ${
                      isLight
                        ? 'bg-[#005CC5] hover:bg-[#004BA3] text-white border-[#005CC5]'
                        : 'bg-white/15 hover:bg-white/25 !text-white border-white/15'
                    }`}
                  >
                    <Download className="w-3.5 h-3.5 text-white" />
                    <span className="text-white">{isExportingSingle === screen.id ? 'Saving...' : 'Export'}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
    </div>
  );
};
