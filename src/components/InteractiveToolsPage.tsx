import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { INTERACTIVE_TOOL_SEO } from '../../shared/seoMetadata';
import { loadCanvasSafeImage } from '../utils/imageLoader';
import { buildSeoUploadFilename } from '../services/storageService';
import {
  Sparkles,
  Monitor,
  Crop,
  Download,
  Copy,
  Check,
  Wand2,
  Upload,
  RotateCcw,
  ZoomIn,
  ArrowRight,
  Layers,
  Tv,
  Smartphone,
  Sliders,
  CheckCircle2,
  HelpCircle,
} from 'lucide-react';

interface InteractiveToolsPageProps {
  toolSlug: 'ai-prompt-wallpaper-converter' | 'dual-monitor-wallpaper-cropper';
}

interface MonitorPreset {
  id: string;
  label: string;
  sublabel: string;
  screens: number;
  totalWidth: number;
  totalHeight: number;
  ratio: number;
}

const MONITOR_PRESETS: MonitorPreset[] = [
  {
    id: 'dual-16-9',
    label: 'Dual 16:9 Monitors (32:9)',
    sublabel: '2× 2560×1440 (5120×1440 total)',
    screens: 2,
    totalWidth: 5120,
    totalHeight: 1440,
    ratio: 32 / 9,
  },
  {
    id: 'dual-4k',
    label: 'Dual 4K UHD (2× 3840×2160)',
    sublabel: '7680×2160 8K dual span',
    screens: 2,
    totalWidth: 7680,
    totalHeight: 2160,
    ratio: 32 / 9,
  },
  {
    id: 'triple-16-9',
    label: 'Triple 16:9 Surround (48:9)',
    sublabel: '3× 1920×1080 (5760×1080 total)',
    screens: 3,
    totalWidth: 5760,
    totalHeight: 1080,
    ratio: 48 / 9,
  },
  {
    id: 'ultrawide-21-9',
    label: 'Ultrawide 21:9 (3440×1440)',
    sublabel: '34" / 38" curved display crop',
    screens: 1,
    totalWidth: 3440,
    totalHeight: 1440,
    ratio: 3440 / 1440,
  },
  {
    id: 'single-4k',
    label: '4K Landscape (3840×2160)',
    sublabel: 'Standard 16:9 desktop crop',
    screens: 1,
    totalWidth: 3840,
    totalHeight: 2160,
    ratio: 16 / 9,
  },
];

const PROMPT_TEMPLATES = [
  {
    label: 'Vaporwave Night Skyline',
    prompt: 'retro vaporwave metropolis at night, neon magenta and cyan reflections on wet asphalt, distant synthwave grid horizon, volumetric mist, sharp architectural lines',
    category: 'Digital Art',
  },
  {
    label: 'Misty Pine OLED Forest',
    prompt: 'misty alpine pine forest at twilight, deep obsidian shadows, golden amber rim lighting through fog, ultra clean natural minimalism',
    category: 'Nature',
  },
  {
    label: 'Orbital Ring Station',
    prompt: 'vast orbital ring megastructure above a glowing turquoise planet, deep starfield cosmos, crisp hard-surface sci-fi detailing, dramatic solar eclipse light',
    category: 'Space',
  },
  {
    label: 'Obsidian Fluid Ribbon',
    prompt: 'sculpted matte obsidian silk ribbons with subtle electric cobalt edge highlights floating against a pure black #000000 OLED void',
    category: 'Abstract',
  },
];

export const InteractiveToolsPage: React.FC<InteractiveToolsPageProps> = ({ toolSlug }) => {
  const {
    theme,
    wallpapers,
    isAiOnlyMode,
    setIsAiOnlyMode,
    setIsAiStudioOpen,
    openInteractiveTool,
    navigateToLandingRoute,
    setActiveTab,
    openMultiDisplaySplitter,
    currentUser,
    showToast,
  } = useApp();

  const meta = INTERACTIVE_TOOL_SEO[toolSlug];
  const isLight = theme === 'light' || theme === 'passive';

  // --- AI Prompt Converter State ---
  const [rawIdea, setRawIdea] = useState(PROMPT_TEMPLATES[0].prompt);
  const [targetRatio, setTargetRatio] = useState<'16:9 4K' | '21:9 Ultrawide' | '32:9 Dual-Monitor' | '9:16 Mobile'>('16:9 4K');
  const [styleModifier, setStyleModifier] = useState('True Black OLED Contrast');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const builtPrompt = `${rawIdea.trim()}${styleModifier ? `, ${styleModifier}` : ''}, framed seamlessly for ${targetRatio} desktop display, razor-sharp 8K detail, zero text or watermarks`;
  const seoFilenamePreview = buildSeoUploadFilename(
    rawIdea.split(',')[0] || 'ai-desktop-wallpaper',
    targetRatio.includes('Mobile') ? '4K' : targetRatio.includes('32:9') ? '8K' : '4K',
    'wallpaper.webp'
  );

  const handleCopyPrompt = () => {
    try {
      navigator.clipboard.writeText(builtPrompt);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
      showToast({
        type: 'success',
        title: 'AI Prompt Copied',
        message: 'Ready to paste into the AI Wallpaper Studio or share with the community.',
      });
    } catch {}
  };

  const handleLaunchAiStudio = () => {
    try {
      localStorage.setItem('mywp_draft_ai_prompt', builtPrompt);
    } catch {}
    if (!isAiOnlyMode) {
      setIsAiOnlyMode(true);
    }
    setIsAiStudioOpen(true);
  };

  // --- Dual-Monitor Cropper State ---
  const [selectedPreset, setSelectedPreset] = useState<MonitorPreset>(MONITOR_PRESETS[0]);
  const [cropSourceUrl, setCropSourceUrl] = useState<string>(() => wallpapers[0]?.url || wallpapers[0]?.thumbnail || '');
  const [cropSourceTitle, setCropSourceTitle] = useState<string>(() => wallpapers[0]?.title || 'dual-monitor-wallpaper');
  const [zoom, setZoom] = useState<number>(1);
  const [panX, setPanX] = useState<number>(0);
  const [panY, setPanY] = useState<number>(0);
  const [isLoadingImg, setIsLoadingImg] = useState<boolean>(false);
  const [imgDimensions, setImgDimensions] = useState<{ w: number; h: number } | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!cropSourceUrl && wallpapers.length > 0) {
      setCropSourceUrl(wallpapers[0].url || wallpapers[0].thumbnail);
      setCropSourceTitle(wallpapers[0].title);
    }
  }, [wallpapers, cropSourceUrl]);

  const drawPreview = useCallback(() => {
    const canvas = previewCanvasRef.current;
    const img = loadedImageRef.current;
    if (!canvas || !img) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const previewW = 960;
    const previewH = Math.max(180, Math.round(previewW / selectedPreset.ratio));
    canvas.width = previewW;
    canvas.height = previewH;

    ctx.fillStyle = '#05070D';
    ctx.fillRect(0, 0, previewW, previewH);

    const imgRatio = img.naturalWidth / img.naturalHeight;
    const canvasRatio = previewW / previewH;

    let baseDrawW: number;
    let baseDrawH: number;
    if (imgRatio > canvasRatio) {
      baseDrawH = previewH;
      baseDrawW = baseDrawH * imgRatio;
    } else {
      baseDrawW = previewW;
      baseDrawH = baseDrawW / imgRatio;
    }

    const drawW = baseDrawW * zoom;
    const drawH = baseDrawH * zoom;
    const maxOffsetX = Math.max(0, (drawW - previewW) / 2);
    const maxOffsetY = Math.max(0, (drawH - previewH) / 2);
    const drawX = (previewW - drawW) / 2 + (panX / 100) * maxOffsetX;
    const drawY = (previewH - drawH) / 2 + (panY / 100) * maxOffsetY;

    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    // Draw monitor bezel divider guides
    if (selectedPreset.screens > 1) {
      ctx.save();
      ctx.strokeStyle = 'rgba(10, 132, 255, 0.9)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      for (let i = 1; i < selectedPreset.screens; i++) {
        const x = (previewW / selectedPreset.screens) * i;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, previewH);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      for (let i = 0; i < selectedPreset.screens; i++) {
        const segW = previewW / selectedPreset.screens;
        const label =
          selectedPreset.screens === 2
            ? i === 0
              ? 'Monitor 1 (Left)'
              : 'Monitor 2 (Right)'
            : `Monitor ${i + 1}`;
        ctx.fillStyle = 'rgba(5, 7, 13, 0.72)';
        ctx.fillRect(i * segW + 10, 10, 128, 24);
        ctx.fillStyle = '#F5F5F7';
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText(label, i * segW + 18, 26);
      }
      ctx.restore();
    }
  }, [selectedPreset, zoom, panX, panY]);

  useEffect(() => {
    if (toolSlug !== 'dual-monitor-wallpaper-cropper' || !cropSourceUrl) return;
    let cancelled = false;
    let tempObjUrl: string | null = null;
    setIsLoadingImg(true);
    loadCanvasSafeImage(cropSourceUrl)
      .then(({ img, objectUrl }) => {
        if (cancelled) {
          if (objectUrl) URL.revokeObjectURL(objectUrl);
          return;
        }
        tempObjUrl = objectUrl;
        loadedImageRef.current = img;
        setImgDimensions({ w: img.naturalWidth, h: img.naturalHeight });
        setIsLoadingImg(false);
        drawPreview();
      })
      .catch(() => {
        if (!cancelled) setIsLoadingImg(false);
      });
    return () => {
      cancelled = true;
      if (tempObjUrl) URL.revokeObjectURL(tempObjUrl);
    };
  }, [cropSourceUrl, toolSlug, drawPreview]);

  useEffect(() => {
    drawPreview();
  }, [drawPreview]);

  const handleLocalFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objUrl = URL.createObjectURL(file);
    setCropSourceUrl(objUrl);
    setCropSourceTitle(file.name.replace(/\.[^/.]+$/, ''));
    setZoom(1);
    setPanX(0);
    setPanY(0);
  };

  const handleExportSlice = (screenIndex: number | 'all') => {
    const img = loadedImageRef.current;
    if (!img) return;

    const fullW = selectedPreset.totalWidth;
    const fullH = selectedPreset.totalHeight;
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const targetRatioVal = fullW / fullH;

    let baseDrawW: number;
    let baseDrawH: number;
    if (imgRatio > targetRatioVal) {
      baseDrawH = fullH;
      baseDrawW = baseDrawH * imgRatio;
    } else {
      baseDrawW = fullW;
      baseDrawH = baseDrawW / imgRatio;
    }

    const drawW = baseDrawW * zoom;
    const drawH = baseDrawH * zoom;
    const maxOffsetX = Math.max(0, (drawW - fullW) / 2);
    const maxOffsetY = Math.max(0, (drawH - fullH) / 2);
    const drawX = (fullW - drawW) / 2 + (panX / 100) * maxOffsetX;
    const drawY = (fullH - drawH) / 2 + (panY / 100) * maxOffsetY;

    const sliceCount = screenIndex === 'all' ? 1 : selectedPreset.screens;
    const sliceW = Math.round(fullW / sliceCount);
    const sliceIdx = screenIndex === 'all' ? 0 : screenIndex;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = sliceW;
    outCanvas.height = fullH;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, sliceW, fullH);
    ctx.drawImage(img, drawX - sliceIdx * sliceW, drawY, drawW, drawH);

    const slug = cropSourceTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'wallpaper';
    const suffix = screenIndex === 'all' ? `${fullW}x${fullH}` : `monitor-${sliceIdx + 1}-${sliceW}x${fullH}`;
    const filename = `${slug}-${suffix}.png`;

    outCanvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast({
        type: 'success',
        title: 'Cropped Wallpaper Exported',
        message: `Saved ${filename} (${sliceW}×${fullH}px).`,
      });
    }, 'image/png');
  };

  return (
    <div className="max-w-6xl mx-auto py-4 space-y-6">
      {/* Tool Switcher & Breadcrumbs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <button
            type="button"
            onClick={() => setActiveTab('gallery')}
            className="hover:text-[#409CFF] transition-colors cursor-pointer"
          >
            Home
          </button>
          <span>/</span>
          <span className={isLight ? 'text-slate-900 font-semibold' : 'text-white font-semibold'}>
            {meta.heading}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openInteractiveTool('ai-prompt-wallpaper-converter')}
            className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
              toolSlug === 'ai-prompt-wallpaper-converter'
                ? 'bg-[#0A84FF] text-white border-[#0A84FF]'
                : isLight
                ? 'bg-white border-slate-300 text-slate-700 hover:border-[#0A84FF]'
                : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI Prompt Converter
          </button>
          <button
            type="button"
            onClick={() => openInteractiveTool('dual-monitor-wallpaper-cropper')}
            className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
              toolSlug === 'dual-monitor-wallpaper-cropper'
                ? 'bg-[#0A84FF] text-white border-[#0A84FF]'
                : isLight
                ? 'bg-white border-slate-300 text-slate-700 hover:border-[#0A84FF]'
                : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
            }`}
          >
            <Crop className="w-3.5 h-3.5" />
            Dual-Monitor Cropper
          </button>
        </div>
      </div>

      {/* Hero Header */}
      <section className="vault-panel rounded-[12px] p-6 sm:p-8 space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[6px] bg-[#0A84FF]/15 border border-[#0A84FF]/30 text-[#409CFF] text-[11px] font-bold uppercase tracking-wider">
          {toolSlug === 'ai-prompt-wallpaper-converter' ? (
            <>
              <Wand2 className="w-3.5 h-3.5" /> Interactive AI Creator Utility
            </>
          ) : (
            <>
              <Layers className="w-3.5 h-3.5" /> Client-Side Canvas Splitter
            </>
          )}
        </div>
        <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
          {meta.heading}
        </h1>
        <p className={`text-sm leading-relaxed max-w-3xl ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
          {meta.summary}
        </p>
      </section>

      {/* Interactive Tool Body */}
      {toolSlug === 'ai-prompt-wallpaper-converter' ? (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 vault-panel rounded-[12px] p-5 sm:p-6 space-y-5">
            <div className="space-y-2">
              <label className={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-slate-200'}`}>
                1. Describe Your Wallpaper Scene
              </label>
              <textarea
                rows={3}
                value={rawIdea}
                onChange={(e) => setRawIdea(e.target.value)}
                placeholder="e.g., Misty pine forest at twilight with glowing aurora and crisp obsidian shadows..."
                className="w-full vault-input !h-auto py-3 px-3.5 text-sm leading-relaxed resize-y"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {PROMPT_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => setRawIdea(tpl.prompt)}
                    className={`px-2.5 py-1 rounded-[6px] text-[11px] font-medium border transition-colors cursor-pointer ${
                      isLight
                        ? 'bg-slate-100 border-slate-300 text-slate-700 hover:border-[#0A84FF]'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:border-[#0A84FF] hover:text-white'
                    }`}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${isLight ? 'text-slate-700' : 'text-slate-200'}`}>
                  <Monitor className="w-3.5 h-3.5 text-[#409CFF]" />
                  2. Target Display Aspect Ratio
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['16:9 4K', '21:9 Ultrawide', '32:9 Dual-Monitor', '9:16 Mobile'] as const).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setTargetRatio(ratio)}
                      className={`px-2.5 py-2 rounded-[8px] text-xs font-semibold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        targetRatio === ratio
                          ? 'bg-[#0A84FF] text-white border-[#0A84FF]'
                          : isLight
                          ? 'bg-white border-slate-300 text-slate-700'
                          : 'bg-white/5 border-white/10 text-slate-300'
                      }`}
                    >
                      {ratio.includes('Mobile') ? <Smartphone className="w-3.5 h-3.5" /> : <Tv className="w-3.5 h-3.5" />}
                      {ratio}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${isLight ? 'text-slate-700' : 'text-slate-200'}`}>
                  <Sliders className="w-3.5 h-3.5 text-purple-400" />
                  3. Panel & Lighting Style
                </label>
                <select
                  value={styleModifier}
                  onChange={(e) => setStyleModifier(e.target.value)}
                  className="w-full vault-input text-xs font-medium"
                >
                  <option value="True Black OLED Contrast">True Black OLED Contrast</option>
                  <option value="Cinematic Anamorphic Lighting">Cinematic Anamorphic Lighting</option>
                  <option value="Minimalist Nordic Matte">Minimalist Nordic Matte</option>
                  <option value="Crisp 3D Octane Render">Crisp 3D Octane Render</option>
                  <option value="Retro Synthwave Glow">Retro Synthwave Glow</option>
                </select>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 vault-panel rounded-[12px] p-5 sm:p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className={`text-sm font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  Formatted Production Prompt
                </h2>
                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  className="vault-btn !h-7 px-2.5 text-[11px] flex items-center gap-1"
                >
                  {copiedPrompt ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  {copiedPrompt ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className={`p-3.5 rounded-[8px] border text-xs leading-relaxed font-mono ${isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-black/40 border-white/10 text-slate-200'}`}>
                {builtPrompt}
              </div>
              <div className="text-[11px] text-slate-400">
                <span className="font-semibold text-slate-300">SEO Asset Filename Preview:</span>{' '}
                <code className="text-[#409CFF]">{seoFilenamePreview}</code>
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={handleLaunchAiStudio}
                className="w-full vault-btn-primary !h-10 text-xs font-bold flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                Open in AI Wallpaper Studio
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigateToLandingRoute('oled')}
                className="w-full vault-btn !h-9 text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                Browse Community AI &amp; OLED Vault
              </button>
            </div>
          </div>
        </section>
      ) : (
        <section className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Controls Column */}
            <div className="lg:col-span-4 vault-panel rounded-[12px] p-5 space-y-4">
              <div className="space-y-2">
                <label className={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-slate-200'}`}>
                  1. Monitor Layout Preset
                </label>
                <div className="space-y-1.5">
                  {MONITOR_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setSelectedPreset(preset)}
                      className={`w-full text-left px-3 py-2 rounded-[8px] border transition-all cursor-pointer ${
                        selectedPreset.id === preset.id
                          ? 'bg-[#0A84FF]/15 border-[#0A84FF] text-white'
                          : isLight
                          ? 'bg-white border-slate-200 text-slate-800 hover:border-[#0A84FF]'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className={`text-xs font-bold ${selectedPreset.id === preset.id && isLight ? 'text-[#0A84FF]' : ''}`}>
                        {preset.label}
                      </div>
                      <div className="text-[11px] text-slate-400">{preset.sublabel}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-slate-200'}`}>
                  2. Load Image (Local or Gallery)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLocalFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full vault-btn !h-9 text-xs font-semibold flex items-center justify-center gap-2"
                >
                  <Upload className="w-3.5 h-3.5 text-[#409CFF]" />
                  Choose Local 4K/8K Image
                </button>
              </div>

              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold flex items-center gap-1">
                    <ZoomIn className="w-3.5 h-3.5 text-[#409CFF]" /> Zoom ({zoom.toFixed(2)}×)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(1);
                      setPanX(0);
                      setPanY(0);
                    }}
                    className="text-[11px] text-[#409CFF] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset
                  </button>
                </div>
                <input
                  type="range"
                  min="1"
                  max="2.5"
                  step="0.05"
                  value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="w-full accent-[#0A84FF]"
                />
                <div className="grid grid-cols-2 gap-3 text-[11px] text-slate-400">
                  <div>
                    <span>Horizontal Pan</span>
                    <input
                      type="range"
                      min="-100"
                      max="100"
                      value={panX}
                      onChange={(e) => setPanX(parseInt(e.target.value, 10))}
                      className="w-full accent-[#0A84FF]"
                    />
                  </div>
                  <div>
                    <span>Vertical Pan</span>
                    <input
                      type="range"
                      min="-100"
                      max="100"
                      value={panY}
                      onChange={(e) => setPanY(parseInt(e.target.value, 10))}
                      className="w-full accent-[#0A84FF]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Canvas & Export Column */}
            <div className="lg:col-span-8 vault-panel rounded-[12px] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className={`text-sm font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                    Live Bezel &amp; Resolution Preview
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    {imgDimensions ? `Source: ${imgDimensions.w}×${imgDimensions.h}px` : 'Loading preview...'} · Target: {selectedPreset.totalWidth}×{selectedPreset.totalHeight}px
                  </p>
                </div>
                {currentUser && wallpapers[0] && (
                  <button
                    type="button"
                    onClick={() => openMultiDisplaySplitter(wallpapers[0])}
                    className="vault-btn !h-8 text-[11px] px-3"
                  >
                    Open Full Multi-Display Modal
                  </button>
                )}
              </div>

              <div className="relative rounded-[10px] overflow-hidden border border-white/10 bg-[#05070D] flex items-center justify-center min-h-[200px]">
                <canvas ref={previewCanvasRef} className="w-full h-auto block" />
                {isLoadingImg && (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-xs text-white">
                    Rendering high-resolution canvas...
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {selectedPreset.screens > 1 &&
                  Array.from({ length: selectedPreset.screens }).map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleExportSlice(idx)}
                      className="vault-btn-primary !h-9 px-3.5 text-xs font-bold flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Monitor {idx + 1} ({Math.round(selectedPreset.totalWidth / selectedPreset.screens)}×{selectedPreset.totalHeight})
                    </button>
                  ))}
                <button
                  type="button"
                  onClick={() => handleExportSlice('all')}
                  className="vault-btn !h-9 px-3.5 text-xs font-semibold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#409CFF]" />
                  Download Full Span ({selectedPreset.totalWidth}×{selectedPreset.totalHeight} PNG)
                </button>
              </div>

              {wallpapers.length > 0 && (
                <div className="pt-2 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Or Test With Featured Gallery Wallpapers
                  </div>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {wallpapers.slice(0, 6).map((wp) => (
                      <button
                        key={wp.id}
                        type="button"
                        onClick={() => {
                          setCropSourceUrl(wp.url || wp.thumbnail);
                          setCropSourceTitle(wp.title);
                          setZoom(1);
                          setPanX(0);
                          setPanY(0);
                        }}
                        className="shrink-0 w-24 h-14 rounded-[6px] overflow-hidden border border-white/15 hover:border-[#0A84FF] transition-all cursor-pointer"
                        title={`Load ${wp.title} (${wp.width}×${wp.height})`}
                      >
                        <img
                          src={wp.thumbnail || wp.url}
                          alt={wp.title}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Indexable Capabilities & FAQs */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="vault-panel rounded-[12px] p-5 sm:p-6 space-y-3">
          <h2 className={`text-sm font-bold flex items-center gap-2 ${isLight ? 'text-slate-900' : 'text-white'}`}>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Key Capabilities
          </h2>
          <ul className="space-y-2 text-xs leading-relaxed">
            {meta.featureList.map((item) => (
              <li key={item} className={`flex items-start gap-2 ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                <span className="text-[#0A84FF] font-bold mt-0.5">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="vault-panel rounded-[12px] p-5 sm:p-6 space-y-3">
          <h2 className={`text-sm font-bold flex items-center gap-2 ${isLight ? 'text-slate-900' : 'text-white'}`}>
            <HelpCircle className="w-4 h-4 text-[#409CFF]" />
            Frequently Asked Questions
          </h2>
          <div className="space-y-3">
            {meta.faqs.map((faq) => (
              <div key={faq.question} className="space-y-1">
                <h3 className={`text-xs font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  {faq.question}
                </h3>
                <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
