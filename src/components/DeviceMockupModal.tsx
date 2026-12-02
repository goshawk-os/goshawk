import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import type { Wallpaper } from '../types';
import { resolveWallpaperImageUrl } from '../utils/dbStorage';
import { loadCanvasSafeImage } from '../utils/imageLoader';
import { getStudioBannerWindowClass } from '../utils/studioWindowClasses';
import {
  X,
  Monitor,
  Smartphone,
  Tv,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Flame,
  Terminal,
  Compass,
  Music,
  Folder,
  Code,
  Layers,
  Sparkles,
  Download,
  Crop,
  Search,
  Wifi,
  Volume2,
  Battery,
  Sliders,
  CheckCircle2,
  Activity,
  Grid,
  Flashlight,
  Camera,
  AppWindow,
} from 'lucide-react';

type OSType = 'windows' | 'macos' | 'phone' | 'dual';
type RoomLighting = 'battlestation' | 'daylight' | 'warm_lamp' | 'minimal';
type MobileViewMode = 'lockscreen' | 'homescreen';
type IconTextStyle = 'shadow' | 'pill' | 'glow';

interface LegibilityReport {
  score: number;
  label: string;
  status: 'excellent' | 'good' | 'moderate' | 'busy';
  avgLuminance: number;
  variance: number;
  recommendation: string;
}

export interface DeviceMockupModalProps {
  embedded?: boolean;
  embeddedWallpaper?: Wallpaper | null;
  onSwitchWorkspace?: (tab: 'editor' | 'upscaler' | 'multiscreen') => void;
}

export const DeviceMockupModal: React.FC<DeviceMockupModalProps> = ({
  embedded = false,
  embeddedWallpaper,
  onSwitchWorkspace,
}) => {
  const { theme, mockupWallpaper: ctxMockupWallpaper, setMockupWallpaper, setCropperWallpaper, openMultiDisplaySplitter, downloadWallpaper, currentUser } = useApp();
  const mockupWallpaper = embedded ? (embeddedWallpaper ?? null) : ctxMockupWallpaper;
  const isLight = theme === 'light' || theme === 'passive';

  const [osType, setOsType] = useState<OSType>('windows');
  const [mobileView, setMobileView] = useState<MobileViewMode>('lockscreen');
  const [roomLighting, setRoomLighting] = useState<RoomLighting>('battlestation');
  const [showOverlays, setShowOverlays] = useState<boolean>(true);
  const [showMockWindow, setShowMockWindow] = useState<boolean>(false);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(false);
  const [iconTextStyle, setIconTextStyle] = useState<IconTextStyle>('shadow');
  const [iconDensity, setIconDensity] = useState<'standard' | 'minimal' | 'none'>('standard');
  const [dualSpanMode, setDualSpanMode] = useState<'span' | 'duplicate'>('span');

  // Interactive OS States
  const [isStartMenuOpen, setIsStartMenuOpen] = useState(false);
  const [isAppleMenuOpen, setIsAppleMenuOpen] = useState(false);
  const [activeRgbColor, setActiveRgbColor] = useState('#0A84FF');

  // Legibility Analysis State
  const [legibility, setLegibility] = useState<LegibilityReport | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Live Wallpaper Image URL Resolution
  const [displayUrl, setDisplayUrl] = useState<string>(() => {
    if (!mockupWallpaper) return '';
    return resolveWallpaperImageUrl(mockupWallpaper.url) || mockupWallpaper.thumbnail || mockupWallpaper.url;
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!mockupWallpaper) {
      setDisplayUrl('');
      setLegibility(null);
      return;
    }
    let isMounted = true;
    const initial = resolveWallpaperImageUrl(mockupWallpaper.url) || mockupWallpaper.thumbnail || mockupWallpaper.url;
    setDisplayUrl(initial);

    // Pick initial RGB bias glow from dominant colors if present
    if (mockupWallpaper.dominant_colors && mockupWallpaper.dominant_colors.length > 0) {
      setActiveRgbColor(mockupWallpaper.dominant_colors[0]);
    }

    let createdBlobUrl: string | null = null;
    loadCanvasSafeImage(
      mockupWallpaper.url,
      mockupWallpaper.id,
      mockupWallpaper.thumbnail
    )
      .then(({ img, objectUrl }) => {
        if (!isMounted) {
          if (objectUrl) URL.revokeObjectURL(objectUrl);
          return;
        }
        createdBlobUrl = objectUrl;
        setDisplayUrl(objectUrl || img.src);
        analyzeImageLegibility(img);
      })
      .catch(() => {
        if (isMounted) {
          setDisplayUrl(initial);
          setDefaultLegibility();
          setIsAnalyzing(false);
        }
      });

    return () => {
      isMounted = false;
      if (createdBlobUrl) {
        URL.revokeObjectURL(createdBlobUrl);
      }
    };
  }, [mockupWallpaper?.id, mockupWallpaper?.url, mockupWallpaper?.thumbnail]);

  // Real-time Canvas Pixel Sampling for Legibility & Visual Noise
  const analyzeImageLegibility = (img: HTMLImageElement) => {
    setIsAnalyzing(true);
    try {
      const offscreen = document.createElement('canvas');
      const ctx = offscreen.getContext('2d');
      if (!ctx) {
        setDefaultLegibility();
        return;
      }

      // Sample left desktop icon zone (left 25% width, top 70% height)
      const sampleW = 80;
      const sampleH = 80;
      offscreen.width = sampleW;
      offscreen.height = sampleH;

      // Draw the icon area of the wallpaper
      ctx.drawImage(img, 0, 0, (img.naturalWidth || 1920) * 0.28, (img.naturalHeight || 1080) * 0.75, 0, 0, sampleW, sampleH);

      const imgData = ctx.getImageData(0, 0, sampleW, sampleH).data;
      let totalLuminance = 0;
      const luminances: number[] = [];

      for (let i = 0; i < imgData.length; i += 4) {
        const r = imgData[i];
        const g = imgData[i + 1];
        const b = imgData[i + 2];
        // Standard relative perceived luminance formula
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        luminances.push(lum);
        totalLuminance += lum;
      }

      const avgLum = totalLuminance / luminances.length;

      // Calculate variance / standard deviation (measure of busy-ness/texture noise)
      let varianceSum = 0;
      for (let i = 0; i < luminances.length; i++) {
        varianceSum += Math.pow(luminances[i] - avgLum, 2);
      }
      const stdDev = Math.sqrt(varianceSum / luminances.length);

      // Calculate composite legibility score (0 to 100)
      let score = 100;

      // Penalty for high brightness (white icons get washed out)
      if (avgLum > 180) score -= (avgLum - 180) * 0.5;
      if (avgLum > 220) score -= 15;

      // Penalty for extreme texture variance (visual noise creates icon camouflaging)
      if (stdDev > 40) score -= (stdDev - 40) * 0.8;
      if (stdDev > 65) score -= 15;

      score = Math.max(25, Math.min(99, Math.round(score)));

      let status: LegibilityReport['status'] = 'good';
      let label = 'High Legibility';
      let recommendation = 'Standard white desktop icons with drop shadows will be easily readable.';

      if (score >= 82) {
        status = 'excellent';
        label = 'Superior Clarity';
        recommendation = 'Perfect desktop background. Smooth contrast ensures all icons and widgets pop instantly.';
      } else if (score >= 68) {
        status = 'good';
        label = 'Good Legibility';
        recommendation = 'Clean composition. Standard white icon text will read comfortably.';
      } else if (score >= 50) {
        status = 'moderate';
        label = 'Moderate Contrast';
        recommendation = 'Some high-detail zones on the left. Toggle "Pill Badge" text or minimal icons for optimal comfort.';
      } else {
        status = 'busy';
        label = 'High Visual Noise';
        recommendation = 'Vibrant detailed artwork. Best suited for clean/dockless setups, curved ultrawides, or mobile lockscreens.';
      }

      setLegibility({
        score,
        label,
        status,
        avgLuminance: Math.round(avgLum),
        variance: Math.round(stdDev),
        recommendation,
      });
    } catch {
      setDefaultLegibility();
    } finally {
      setIsAnalyzing(false);
    }
  };

  const setDefaultLegibility = () => {
    setLegibility({
      score: 84,
      label: 'Good Legibility',
      status: 'good',
      avgLuminance: 65,
      variance: 32,
      recommendation: 'Standard white desktop icons with drop shadows will render clearly across this wallpaper.',
    });
  };

  // Keyboard navigation & accessibility
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isStartMenuOpen || isAppleMenuOpen) {
          setIsStartMenuOpen(false);
          setIsAppleMenuOpen(false);
        } else if (!embedded) {
          setMockupWallpaper(null);
        }
      }
      if (e.key === '1') setOsType('windows');
      if (e.key === '2') setOsType('macos');
      if (e.key === '3') setOsType('phone');
      if (e.key === '4') setOsType('dual');
      if (e.key === 'h' || e.key === 'H') setShowHeatmap((prev) => !prev);
      if (e.key === 'o' || e.key === 'O') setShowOverlays((prev) => !prev);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isStartMenuOpen, isAppleMenuOpen, setMockupWallpaper, embedded]);

  if (!mockupWallpaper || (!embedded && !currentUser)) return null;

  const activeImageSrc = displayUrl || resolveWallpaperImageUrl(mockupWallpaper.url) || mockupWallpaper.thumbnail || mockupWallpaper.url;

  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dateStrShort = now.toLocaleDateString([], { month: 'numeric', day: 'numeric', year: 'numeric' });
  const dateStrFull = now.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });

  // Handle direct crop transition
  const handleOpenCropper = () => {
    setCropperWallpaper({
      ...mockupWallpaper,
      url: activeImageSrc,
    });
    setMockupWallpaper(null);
  };

  // Icon style classes
  const getIconTextClass = () => {
    if (iconTextStyle === 'pill') {
      return isLight
        ? 'bg-white/90 px-1.5 py-0.5 rounded text-slate-900 font-semibold border border-slate-300 shadow-sm'
        : 'bg-black/75 px-1.5 py-0.5 rounded text-white font-medium border border-white/20';
    }
    if (iconTextStyle === 'glow') {
      return 'text-white font-bold drop-shadow-[0_0_8px_rgba(0,0,0,1)]';
    }
    return 'text-white font-medium drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]';
  };

  return (
    <div
      className={
        embedded
          ? `flex-1 min-h-0 w-full h-full flex flex-col select-none overflow-hidden animate-in fade-in duration-150 ${
              isLight ? 'bg-[#E5E9EE] text-[#1E293B]' : 'bg-[#070D1B] text-[#F5F5F7]'
            }`
          : `${getStudioBannerWindowClass(theme)} select-none animate-in fade-in duration-150`
      }
    >
      {/* Top Header Bar */}
      <div
        className={`flex flex-wrap items-center justify-between py-2 px-3 sm:px-5 border-b gap-2 shrink-0 ${
          isLight ? 'border-slate-300 bg-[#F8FAFC]/95 text-slate-900' : 'border-white/10 bg-[#070D1B]/95'
        }`}
      >
          <div className="flex items-center gap-3">
            <div
              className={`p-2 rounded-[8px] border shrink-0 ${
                isLight
                  ? 'bg-blue-50 text-blue-600 border-blue-200'
                  : 'bg-[#0A84FF]/20 text-[#409CFF] border-[#0A84FF]/30'
              }`}
            >
              <Monitor className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className={`text-sm sm:text-base font-bold tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  Desktop &amp; OS Setup Simulator
                </h2>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border hidden sm:inline-block ${
                    isLight
                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                      : 'bg-[#0A84FF]/20 text-[#409CFF] border-[#0A84FF]/30'
                  }`}
                >
                  Live Preview
                </span>
              </div>
              <p className={`text-xs truncate max-w-xs sm:max-w-md ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                Testing &quot;{mockupWallpaper.title}&quot; under real taskbars, docks, and ambient desk lighting
              </p>
            </div>
          </div>

          {/* OS Environment Switcher */}
          <div
            className={`flex items-center gap-1 p-1 rounded-[8px] border overflow-x-auto max-w-full ${
              isLight ? 'bg-slate-200/80 border-slate-300' : 'bg-black/60 border-white/10'
            }`}
          >
            <button
              onClick={() => {
                setOsType('windows');
                setIsStartMenuOpen(false);
              }}
              className={`px-2.5 sm:px-3 py-1.5 rounded-[6px] text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                osType === 'windows'
                  ? 'dark-immersion-scope bg-[#0A84FF] text-white shadow-md'
                  : isLight
                  ? 'text-slate-700 hover:text-slate-950 hover:bg-white/70'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <span>❖</span>
              <span>Windows 11</span>
            </button>

            <button
              onClick={() => {
                setOsType('macos');
                setIsAppleMenuOpen(false);
              }}
              className={`px-2.5 sm:px-3 py-1.5 rounded-[6px] text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                osType === 'macos'
                  ? isLight
                    ? 'bg-white text-slate-950 shadow-sm border border-slate-300'
                    : 'bg-slate-200 text-black shadow-md'
                  : isLight
                  ? 'text-slate-700 hover:text-slate-950 hover:bg-white/70'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <span></span>
              <span>macOS</span>
            </button>

            <button
              onClick={() => setOsType('phone')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-[6px] text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                osType === 'phone'
                  ? 'dark-immersion-scope bg-[#0A84FF] text-white shadow-md'
                  : isLight
                  ? 'text-slate-700 hover:text-slate-950 hover:bg-white/70'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Mobile</span>
            </button>

            <button
              onClick={() => setOsType('dual')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-[6px] text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                osType === 'dual'
                  ? 'dark-immersion-scope bg-[#0A84FF] text-white shadow-md'
                  : isLight
                  ? 'text-slate-700 hover:text-slate-950 hover:bg-white/70'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Tv className="w-3.5 h-3.5" />
              <span>Dual Battlestation</span>
            </button>
          </div>

          {/* Header Action Tools */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (embedded && onSwitchWorkspace) {
                  onSwitchWorkspace('multiscreen');
                  return;
                }
                openMultiDisplaySplitter(mockupWallpaper);
                setMockupWallpaper(null);
              }}
              className={`vault-btn !h-8 text-xs flex items-center gap-1.5 cursor-pointer shadow-sm ${
                isLight
                  ? 'text-emerald-700 border-emerald-300 bg-emerald-50 hover:border-emerald-400'
                  : 'text-emerald-300 border-emerald-500/30 hover:border-emerald-400 bg-emerald-950/20'
              }`}
              title="Open Dual & Triple Monitor Splitter with Bezel Gap Compensation"
            >
              <Layers className={`w-3.5 h-3.5 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`} />
              <span className="hidden sm:inline">Multi-Screen</span>
            </button>

            <button
              onClick={() => {
                if (embedded && onSwitchWorkspace) {
                  onSwitchWorkspace('editor');
                  return;
                }
                handleOpenCropper();
              }}
              className={`vault-btn !h-8 text-xs flex items-center gap-1.5 cursor-pointer ${
                isLight
                  ? 'text-purple-700 border-purple-300 bg-purple-50 hover:border-purple-400'
                  : 'text-purple-300 border-purple-500/30 hover:border-purple-400 bg-purple-950/20'
              }`}
              title={embedded ? 'Return to MyDesktop Studio Layer Editor & Crop Tool' : 'Fine-tune wallpaper framing in the Resolution Cropper'}
            >
              <Crop className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{embedded ? 'Edit / Crop' : 'Adjust Crop'}</span>
            </button>

            <button
              onClick={() => downloadWallpaper(mockupWallpaper)}
              className="dark-immersion-scope vault-btn-primary !h-8 text-xs font-bold flex items-center gap-1.5 shadow-md"
              title="Download wallpaper"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download</span>
            </button>

            {!embedded && (
              <button
                onClick={() => setMockupWallpaper(null)}
                className={`vault-btn !h-8 px-2.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  isLight
                    ? 'text-slate-700 hover:text-rose-700'
                    : 'text-slate-200 hover:text-white bg-white/5 hover:bg-rose-500/20 hover:border-rose-500/50'
                }`}
                title="Exit Simulator (Esc)"
              >
                <X className={`w-3.5 h-3.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`} />
                <span>Exit Simulator</span>
              </button>
            )}
          </div>
        </div>

        {/* Simulator Control & Inspection Strip */}
        <div
          className={`flex flex-wrap items-center justify-between px-3 sm:px-5 py-1.5 border-b gap-2 text-xs shrink-0 ${
            isLight ? 'bg-[#F1F5F9] border-slate-300 text-slate-800' : 'bg-[#050A14] border-white/10'
          }`}
        >
          {/* Left: Legibility Score & Visual Heatmap */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <div
              className={`flex items-center gap-2 px-2.5 py-1 rounded-[6px] border ${
                isLight ? 'bg-white border-slate-300 shadow-xs' : 'bg-black/60 border-white/10'
              }`}
            >
              <Activity className={`w-3.5 h-3.5 ${isLight ? 'text-blue-600' : 'text-[#409CFF]'}`} />
              <span className={`text-[11px] font-mono ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                Icon Legibility:
              </span>
              {legibility ? (
                <span
                  className={`font-mono font-bold px-1.5 py-0.5 rounded text-[10px] ${
                    legibility.score >= 80
                      ? isLight
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      : legibility.score >= 60
                      ? isLight
                        ? 'bg-blue-50 text-blue-700 border border-blue-200'
                        : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                      : isLight
                      ? 'bg-amber-50 text-amber-800 border border-amber-200'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  {legibility.score}/100 ({legibility.label})
                </span>
              ) : (
                <span className={`font-mono text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Analyzing...</span>
              )}
            </div>

            {/* Heatmap Toggle */}
            <button
              onClick={() => setShowHeatmap(!showHeatmap)}
              className={`px-2.5 py-1 rounded-[6px] font-semibold text-[11px] transition-all flex items-center gap-1.5 border cursor-pointer ${
                showHeatmap
                  ? 'dark-immersion-scope bg-emerald-600 text-white border-emerald-500 font-bold shadow-sm'
                  : isLight
                  ? 'bg-white text-slate-700 border-slate-300 hover:border-emerald-500 hover:text-emerald-700'
                  : 'bg-black/50 text-slate-300 border-white/10 hover:border-emerald-500/40 hover:text-emerald-300'
              }`}
              title="Toggle visual noise and icon-safety heatmap"
            >
              <Sparkles className="w-3 h-3" />
              <span>{showHeatmap ? 'Heatmap Active' : 'Show Noise Heatmap'}</span>
            </button>

            {/* Mobile View Toggle */}
            {osType === 'phone' && (
              <div
                className={`flex items-center gap-1 p-0.5 rounded-[6px] border ${
                  isLight ? 'bg-white border-slate-300' : 'bg-black/50 border-white/10'
                }`}
              >
                <button
                  onClick={() => setMobileView('lockscreen')}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                    mobileView === 'lockscreen'
                      ? 'dark-immersion-scope bg-[#0A84FF] text-white'
                      : isLight
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Lock Screen
                </button>
                <button
                  onClick={() => setMobileView('homescreen')}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                    mobileView === 'homescreen'
                      ? 'dark-immersion-scope bg-[#0A84FF] text-white'
                      : isLight
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Home Apps
                </button>
              </div>
            )}
          </div>

          {/* Right: Lighting & Display Customizers */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Ambient Room Lighting Selector */}
            <div
              className={`flex items-center gap-1 p-1 rounded-[6px] border ${
                isLight ? 'bg-white border-slate-300' : 'bg-black/50 border-white/10'
              }`}
            >
              <span className={`text-[10px] font-mono px-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Lighting:</span>
              <button
                onClick={() => setRoomLighting('battlestation')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
                  roomLighting === 'battlestation'
                    ? 'dark-immersion-scope bg-indigo-600 text-white'
                    : isLight
                    ? 'text-slate-700 hover:text-slate-950 hover:bg-slate-100'
                    : 'text-slate-300 hover:text-white'
                }`}
                title="RGB Bias Glow Lighting"
              >
                <Flame className={`w-3 h-3 ${roomLighting === 'battlestation' ? 'text-cyan-300' : isLight ? 'text-indigo-500' : 'text-cyan-400'}`} />
                <span className="hidden sm:inline">RGB Glow</span>
              </button>
              <button
                onClick={() => setRoomLighting('daylight')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
                  roomLighting === 'daylight'
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : isLight
                    ? 'text-slate-700 hover:text-slate-950 hover:bg-slate-100'
                    : 'text-slate-300 hover:text-white'
                }`}
                title="Natural Daylight Office Glare"
              >
                <Sun className="w-3 h-3" />
                <span className="hidden sm:inline">Daylight</span>
              </button>
              <button
                onClick={() => setRoomLighting('warm_lamp')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
                  roomLighting === 'warm_lamp'
                    ? 'dark-immersion-scope bg-amber-800 text-amber-100'
                    : isLight
                    ? 'text-slate-700 hover:text-slate-950 hover:bg-slate-100'
                    : 'text-slate-300 hover:text-white'
                }`}
                title="Cosy Warm Desk Lamp"
              >
                <Moon className={`w-3 h-3 ${roomLighting === 'warm_lamp' ? 'text-amber-300' : isLight ? 'text-amber-600' : 'text-amber-300'}`} />
                <span className="hidden sm:inline">Cosy Lamp</span>
              </button>
              <button
                onClick={() => setRoomLighting('minimal')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
                  roomLighting === 'minimal'
                    ? 'dark-immersion-scope bg-slate-700 text-white'
                    : isLight
                    ? 'text-slate-700 hover:text-slate-950 hover:bg-slate-100'
                    : 'text-slate-300 hover:text-white'
                }`}
                title="Pure Clean Display (Zero Glow)"
              >
                <span>Pure</span>
              </button>
            </div>

            {/* Desktop Overlays Toggle (White text in UI Off mode) */}
            <button
              onClick={() => setShowOverlays(!showOverlays)}
              className={`dark-immersion-scope h-7 px-2.5 rounded-[8px] text-xs font-semibold inline-flex items-center gap-1.5 border transition-all cursor-pointer ${
                showOverlays
                  ? 'bg-[#0A84FF] hover:bg-[#0071E3] text-white border-[#0A84FF] shadow-sm'
                  : 'bg-slate-800 hover:bg-slate-700 text-white border-slate-600 shadow-xs'
              }`}
              title={showOverlays ? 'Hide UI widgets & icons' : 'Show UI widgets & icons'}
            >
              {showOverlays ? <Eye className="w-3.5 h-3.5 text-white" /> : <EyeOff className="w-3.5 h-3.5 text-white" />}
              <span className="hidden sm:inline text-white">{showOverlays ? 'UI On' : 'UI Off'}</span>
            </button>

            {/* Mock App Window Toggle */}
            {osType !== 'phone' && (
              <button
                onClick={() => setShowMockWindow(!showMockWindow)}
                className={`vault-btn !h-7 !px-2.5 text-xs ${showMockWindow ? 'vault-btn-active text-cyan-300' : ''}`}
                title="Toggle a realistic application window over the wallpaper"
              >
                <AppWindow className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">App Window</span>
              </button>
            )}

            {/* Icon Text Style Toggle */}
            {osType !== 'phone' && showOverlays && (
              <button
                onClick={() => {
                  setIconTextStyle((prev) => (prev === 'shadow' ? 'pill' : prev === 'pill' ? 'glow' : 'shadow'));
                }}
                className={`vault-btn !h-7 !px-2 text-[10px] font-mono ${isLight ? 'text-slate-700' : 'text-slate-300 hover:text-white'}`}
                title="Switch icon text style (Shadow / Pill Badge / Glow)"
              >
                Style: {iconTextStyle.toUpperCase()}
              </button>
            )}
          </div>
        </div>

        {/* Mockup Canvas Stage */}
        <div
          style={{ containerType: 'size' }}
          className={`relative flex-1 min-h-0 p-2 sm:p-3 md:p-4 flex items-center justify-center overflow-hidden transition-colors duration-500 ${
            isLight
              ? roomLighting === 'battlestation'
                ? 'bg-gradient-to-br from-slate-200 via-[#E5E9EE] to-slate-300'
                : roomLighting === 'daylight'
                ? 'bg-gradient-to-tr from-sky-100 via-slate-100 to-amber-50'
                : roomLighting === 'warm_lamp'
                ? 'bg-gradient-to-br from-amber-100/80 via-[#EFE7DC] to-stone-200'
                : 'bg-[#E5E9EE]'
              : roomLighting === 'battlestation'
              ? 'bg-[#01040A]'
              : roomLighting === 'daylight'
              ? 'bg-gradient-to-tr from-[#1E293B] via-[#0F172A] to-[#1E293B]'
              : roomLighting === 'warm_lamp'
              ? 'bg-[#0E0B07]'
              : 'bg-[#02050D]'
          }`}
          onClick={() => {
            setIsStartMenuOpen(false);
            setIsAppleMenuOpen(false);
          }}
        >
          {/* Dedicated Exit Simulator Button on Right Side of Preview Stage (standalone only) */}
          {!embedded && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsStartMenuOpen(false);
                setIsAppleMenuOpen(false);
                setMockupWallpaper(null);
              }}
              className="dark-immersion-scope absolute top-3 right-3 sm:top-4 sm:right-6 z-40 px-3 py-1.5 rounded-[8px] bg-[#070D1B]/90 hover:bg-rose-600 text-white text-xs font-semibold backdrop-blur-md border border-white/20 hover:border-rose-400 shadow-xl flex items-center gap-1.5 transition-all cursor-pointer group"
              title="Exit Simulator (Esc)"
            >
              <X className="w-3.5 h-3.5 text-slate-300 group-hover:text-white transition-colors" />
              <span>Exit Simulator</span>
            </button>
          )}

          {/* Ambient Bias Glow behind display */}
          {roomLighting === 'battlestation' && (
            <div
              className="absolute w-4/5 h-4/5 rounded-full blur-[110px] opacity-35 pointer-events-none transition-all duration-700 animate-pulse"
              style={{ backgroundColor: activeRgbColor }}
            />
          )}

          {roomLighting === 'warm_lamp' && (
            <div className="absolute right-10 top-10 w-96 h-96 rounded-full bg-amber-500/15 blur-[100px] pointer-events-none" />
          )}

          {roomLighting === 'daylight' && (
            <div className="absolute -left-20 -top-20 w-[600px] h-[600px] rounded-full bg-sky-400/10 blur-[130px] pointer-events-none" />
          )}

          {/* =========================================================================
              1. WINDOWS 11 DESKTOP SIMULATOR
             ========================================================================= */}
          {osType === 'windows' && (
            <div
              style={{ width: 'min(95cqw, calc(94cqh * 16 / 9), 1120px)' }}
              className={`relative aspect-[16/9] max-h-full rounded-[10px] border-[5px] shadow-2xl flex flex-col justify-between overflow-hidden select-none shrink-0 ${
                isLight ? 'bg-slate-200 border-slate-300' : 'bg-neutral-900 border-[#1C1F26]'
              }`}
            >
              {/* Wallpaper Background */}
              <img
                src={activeImageSrc}
                alt={mockupWallpaper.title}
                className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
              />

              {/* Noise Heatmap Overlay */}
              {showHeatmap && (
                <div className="dark-immersion-scope absolute inset-0 z-20 pointer-events-none bg-gradient-to-r from-emerald-500/20 via-amber-500/10 to-rose-500/15 backdrop-blur-[0.5px]">
                  {/* Results Box positioned top-right, completely away from Recycle Bin and desktop icons */}
                  <div className="absolute top-2.5 right-2.5 sm:top-4 sm:right-4 p-2.5 sm:p-3 rounded-[10px] bg-black/85 backdrop-blur-md border border-emerald-500/40 shadow-2xl text-left font-mono max-w-[220px] sm:max-w-xs">
                    <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10 text-[10px] sm:text-xs">
                      <span className="text-emerald-400 font-bold flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        Windows 11 Analysis
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30 text-[10px]">
                        {legibility?.score || 85}/100
                      </span>
                    </div>
                    <div className="pt-1.5 text-[9px] sm:text-[10px] text-white space-y-1 leading-snug">
                      <div>🟢 Left Icon Zone: <span className="text-emerald-300">Clean &amp; Readable</span></div>
                      <div>🟡 Center Taskbar: <span className="text-amber-200">Luminance {legibility?.avgLuminance || 65}%</span></div>
                      <div className="text-slate-200 pt-0.5 border-t border-white/10">
                        Quality: <span className="text-white font-semibold">{legibility?.label || 'Good Legibility'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Windows Desktop Icons Grid (Left column) */}
              {showOverlays && (
                <div className={`relative z-10 p-3 sm:p-4 grid grid-cols-1 gap-2 sm:gap-3 w-24 sm:w-28 text-center text-xs ${iconTextStyle === 'pill' && isLight ? '' : 'dark-immersion-scope'}`}>
                  {/* Recycle Bin */}
                  <div className="flex flex-col items-center group cursor-pointer hover:bg-white/15 p-1 rounded-[6px] transition-colors">
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-[6px] bg-blue-600/30 backdrop-blur-md flex items-center justify-center text-blue-300 border border-white/25 shadow">
                      <Folder className="w-4 h-4 sm:w-5 sm:h-5 text-sky-400" />
                    </div>
                    <span className={`text-[10px] mt-1 ${getIconTextClass()}`}>
                      Recycle Bin
                    </span>
                  </div>

                  {/* This PC */}
                  <div className="flex flex-col items-center group cursor-pointer hover:bg-white/15 p-1 rounded-[6px] transition-colors">
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-[6px] bg-indigo-600/30 backdrop-blur-md flex items-center justify-center text-indigo-300 border border-white/25 shadow">
                      <Monitor className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-400" />
                    </div>
                    <span className={`text-[10px] mt-1 ${getIconTextClass()}`}>
                      This PC
                    </span>
                  </div>

                  {/* Visual Studio Code */}
                  <div className="flex flex-col items-center group cursor-pointer hover:bg-white/15 p-1 rounded-[6px] transition-colors">
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-[6px] bg-sky-500/30 backdrop-blur-md flex items-center justify-center text-sky-300 border border-white/25 shadow">
                      <Code className="w-4 h-4 sm:w-5 sm:h-5 text-sky-400" />
                    </div>
                    <span className={`text-[10px] mt-1 ${getIconTextClass()}`}>
                      VS Code
                    </span>
                  </div>

                  {/* Terminal */}
                  <div className="flex flex-col items-center group cursor-pointer hover:bg-white/15 p-1 rounded-[6px] transition-colors">
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-[6px] bg-purple-600/30 backdrop-blur-md flex items-center justify-center text-purple-300 border border-white/25 shadow">
                      <Terminal className="w-4 h-4 sm:w-5 sm:h-5 text-purple-300" />
                    </div>
                    <span className={`text-[10px] mt-1 ${getIconTextClass()}`}>
                      Terminal
                    </span>
                  </div>
                </div>
              )}

              {/* Optional Real Mock Workflow Window (Centered) */}
              {showMockWindow && (
                <div
                  className={`absolute z-20 top-12 left-1/4 right-1/4 bottom-24 rounded-[10px] backdrop-blur-xl border shadow-2xl flex flex-col overflow-hidden text-xs ${
                    isLight
                      ? 'bg-white/95 border-slate-300 text-slate-800'
                      : 'dark-immersion-scope bg-[#0A0F1D]/80 border-white/20 text-slate-200'
                  }`}
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Window Titlebar */}
                  <div
                    className={`px-3 py-2 border-b flex items-center justify-between ${
                      isLight ? 'bg-slate-100/95 border-slate-200' : 'bg-black/50 border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Code className={`w-3.5 h-3.5 ${isLight ? 'text-blue-600' : 'text-blue-400'}`} />
                      <span className={`font-semibold text-[11px] ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                        mydesktop-workspace · Visual Studio Code
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${isLight ? 'bg-slate-300' : 'bg-slate-600'}`} />
                      <span className={`w-2.5 h-2.5 rounded-full ${isLight ? 'bg-slate-300' : 'bg-slate-600'}`} />
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                    </div>
                  </div>
                  {/* Window Body */}
                  <div className={`p-4 font-mono text-[11px] space-y-1.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    <div className={isLight ? 'text-emerald-700' : 'text-emerald-400'}>// Wallpaper Legibility &amp; Focal Test</div>
                    <div>const wallpaper = &quot;{mockupWallpaper.title}&quot;;</div>
                    <div>const resolution = &quot;{mockupWallpaper.width}x{mockupWallpaper.height}&quot;;</div>
                    <div>const status = &quot;{legibility?.label || 'Good'}&quot;;</div>
                    <div className={`pt-2 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      &gt; Testing how foreground work apps interact with wallpaper contrast.
                    </div>
                  </div>
                </div>
              )}

              {/* Interactive Windows 11 Start Menu Flyout */}
              {isStartMenuOpen && (
                <div
                  className={`absolute z-30 bottom-14 left-1/2 -translate-x-1/2 w-[380px] rounded-[12px] backdrop-blur-2xl border shadow-2xl p-4 space-y-3.5 animate-in fade-in slide-in-from-bottom-2 duration-150 ${
                    isLight
                      ? 'bg-[#F3F6FA]/95 border-slate-300 text-slate-900'
                      : 'dark-immersion-scope bg-[#0A0F1D]/90 border-white/20 text-white'
                  }`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="relative">
                    <Search className={`w-3.5 h-3.5 absolute left-3 top-2.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`} />
                    <input
                      type="text"
                      readOnly
                      placeholder="Type here to search..."
                      className={`w-full pl-8 pr-3 py-1.5 rounded-[6px] border text-xs focus:outline-none ${
                        isLight
                          ? 'bg-white border-slate-300 text-slate-900 placeholder-slate-500'
                          : 'bg-black/60 border-white/10 text-white placeholder-slate-400'
                      }`}
                    />
                  </div>

                  <div>
                    <div className={`flex items-center justify-between text-[11px] mb-2 font-medium ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                      <span>Pinned Apps</span>
                      <span className={`${isLight ? 'text-blue-600' : 'text-[#409CFF]'} hover:underline cursor-pointer`}>All apps &gt;</span>
                    </div>
                    <div className="grid grid-cols-4 gap-2 text-center text-[10px]">
                      {['Edge', 'Terminal', 'Spotify', 'VS Code', 'Steam', 'Settings', 'Files', 'Photos'].map((app) => (
                        <div
                          key={app}
                          className={`p-2 rounded transition-colors cursor-pointer flex flex-col items-center ${
                            isLight ? 'hover:bg-slate-200/70 text-slate-800' : 'hover:bg-white/10 text-slate-200'
                          }`}
                        >
                          <div
                            className={`w-7 h-7 rounded flex items-center justify-center mb-1 shadow ${
                              isLight ? 'bg-blue-600 text-white dark-immersion-scope' : 'bg-blue-600/30 text-white'
                            }`}
                          >
                            ❖
                          </div>
                          <span className="truncate w-full">{app}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className={`pt-2 border-t flex items-center justify-between text-[11px] ${isLight ? 'border-slate-200 text-slate-600' : 'border-white/10 text-slate-400'}`}>
                    <div className="flex items-center gap-2">
                      <div className="dark-immersion-scope w-6 h-6 rounded-full bg-slate-700 flex items-center justify-center text-white font-bold text-[10px]">
                        U
                      </div>
                      <span className={`font-semibold ${isLight ? 'text-slate-900' : 'text-white'}`}>Desktop User</span>
                    </div>
                    <button
                      onClick={() => setIsStartMenuOpen(false)}
                      className={`text-xs ${isLight ? 'text-slate-500 hover:text-slate-900' : 'text-slate-400 hover:text-white'}`}
                    >
                      ⏻
                    </button>
                  </div>
                </div>
              )}

              {/* Windows 11 Centered Frosted Acrylic Taskbar */}
              {showOverlays && (
                <div
                  className={`relative z-20 w-full mt-auto backdrop-blur-xl border-t px-4 py-1.5 flex items-center justify-between text-xs shadow-xl ${
                    isLight
                      ? 'bg-white/85 border-slate-300/80 text-slate-900'
                      : 'dark-immersion-scope bg-black/55 border-white/15 text-white'
                  }`}
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Left: Weather Widget */}
                  <div
                    className={`flex items-center gap-2 px-2 py-1 rounded cursor-pointer transition-colors ${
                      isLight ? 'hover:bg-black/5 text-slate-800' : 'hover:bg-white/10 text-slate-200'
                    }`}
                  >
                    <Sun className="w-4 h-4 text-amber-400" />
                    <span className="text-[11px] font-medium hidden sm:inline">72°F Mostly Sunny</span>
                  </div>

                  {/* Center: Windows 11 App Icons & Start Button */}
                  <div
                    className={`flex items-center gap-1.5 px-2 py-0.5 rounded-[8px] border ${
                      isLight ? 'bg-white/60 border-slate-300/70' : 'bg-white/5 border-white/10'
                    }`}
                  >
                    {/* Start Button */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsStartMenuOpen(!isStartMenuOpen);
                      }}
                      className={`w-7 h-7 rounded-[6px] flex items-center justify-center text-sm font-bold transition-all ${
                        isStartMenuOpen
                          ? 'dark-immersion-scope bg-[#0A84FF] text-white shadow-md'
                          : isLight
                          ? 'hover:bg-black/5 text-[#0066CC]'
                          : 'hover:bg-white/10 text-[#409CFF]'
                      }`}
                      title="Windows Start Menu"
                    >
                      ❖
                    </button>

                    {/* Search Pill */}
                    <div
                      className={`hidden md:flex items-center gap-1.5 px-2 py-1 rounded-[6px] text-[11px] border w-28 ${
                        isLight
                          ? 'bg-white text-slate-500 border-slate-300/80'
                          : 'bg-black/40 text-slate-400 border-white/10'
                      }`}
                    >
                      <Search className={`w-3 h-3 ${isLight ? 'text-slate-500' : 'text-slate-400'}`} />
                      <span>Search</span>
                    </div>

                    {/* Pinned Taskbar Apps with Running Indicators */}
                    <div className="flex items-center gap-1">
                      <div className={`w-7 h-7 rounded flex flex-col items-center justify-center cursor-pointer ${isLight ? 'hover:bg-black/5' : 'hover:bg-white/10'}`}>
                        <Folder className={`w-4 h-4 ${isLight ? 'text-amber-500' : 'text-amber-400'}`} />
                        <span className="w-1.5 h-0.5 rounded-full bg-[#0A84FF] mt-0.5" />
                      </div>
                      <div className={`w-7 h-7 rounded flex flex-col items-center justify-center cursor-pointer ${isLight ? 'hover:bg-black/5' : 'hover:bg-white/10'}`}>
                        <Compass className={`w-4 h-4 ${isLight ? 'text-sky-600' : 'text-sky-400'}`} />
                        <span className="w-1.5 h-0.5 rounded-full bg-[#0A84FF] mt-0.5" />
                      </div>
                      <div className={`w-7 h-7 rounded flex flex-col items-center justify-center cursor-pointer ${isLight ? 'hover:bg-black/5' : 'hover:bg-white/10'}`}>
                        <Code className={`w-4 h-4 ${isLight ? 'text-blue-600' : 'text-blue-400'}`} />
                        <span className="w-1.5 h-0.5 rounded-full bg-slate-400 mt-0.5" />
                      </div>
                      <div className={`w-7 h-7 rounded flex flex-col items-center justify-center cursor-pointer ${isLight ? 'hover:bg-black/5' : 'hover:bg-white/10'}`}>
                        <Music className={`w-4 h-4 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`} />
                        <span className="w-1.5 h-0.5 rounded-full bg-slate-400 mt-0.5" />
                      </div>
                    </div>
                  </div>

                  {/* Right: System Tray & Clock */}
                  <div className={`flex items-center gap-2.5 font-mono text-[11px] ${isLight ? 'text-slate-700' : 'text-slate-200'}`}>
                    <Wifi className={`w-3.5 h-3.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`} />
                    <Volume2 className={`w-3.5 h-3.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`} />
                    <Battery className={`w-3.5 h-3.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`} />
                    <div className={`text-right leading-tight cursor-pointer px-1.5 py-0.5 rounded transition-colors ${isLight ? 'hover:bg-black/5' : 'hover:bg-white/10'}`}>
                      <div className={`font-semibold ${isLight ? 'text-slate-900' : 'text-white'}`}>{timeStr}</div>
                      <div className={`text-[9px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>{dateStrShort}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =========================================================================
              2. macOS SONOMA / SEQUOIA DESKTOP SIMULATOR
             ========================================================================= */}
          {osType === 'macos' && (
            <div
              style={{ width: 'min(95cqw, calc(94cqh * 16 / 9), 1120px)' }}
              className={`relative aspect-[16/9] max-h-full rounded-[12px] border-[5px] shadow-2xl flex flex-col justify-between overflow-hidden select-none shrink-0 ${
                isLight ? 'bg-slate-200 border-slate-300' : 'bg-neutral-900 border-[#1C1F26]'
              }`}
            >
              {/* Wallpaper Background */}
              <img
                src={activeImageSrc}
                alt={mockupWallpaper.title}
                className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
              />

              {/* Noise Heatmap Overlay */}
              {showHeatmap && (
                <div className="dark-immersion-scope absolute inset-0 z-20 pointer-events-none bg-gradient-to-b from-amber-500/10 via-emerald-500/15 to-rose-500/15 backdrop-blur-[0.5px]">
                  <div className="absolute top-8 left-2.5 sm:top-10 sm:left-4 p-2.5 sm:p-3 rounded-[10px] bg-black/85 backdrop-blur-md border border-emerald-500/40 shadow-2xl text-left font-mono max-w-[220px] sm:max-w-xs">
                    <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10 text-[10px] sm:text-xs">
                      <span className="text-emerald-400 font-bold flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        macOS Analysis
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30 text-[10px]">
                        {legibility?.score || 85}/100
                      </span>
                    </div>
                    <div className="pt-1.5 text-[9px] sm:text-[10px] text-white space-y-1 leading-snug">
                      <div>🟢 Dock Clearance: <span className="text-emerald-300">Optimal</span></div>
                      <div>🟡 Top Menu Variance: <span className="text-amber-200">{legibility?.variance || 32} (Stable)</span></div>
                      <div className="text-slate-200 pt-0.5 border-t border-white/10">
                        Quality: <span className="text-white font-semibold">{legibility?.label || 'Good Legibility'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* macOS Top Menu Bar */}
              {showOverlays && (
                <div
                  className={`relative z-20 w-full backdrop-blur-xl border-b px-4 py-1 flex items-center justify-between text-xs shadow-sm ${
                    isLight
                      ? 'bg-white/75 border-black/10 text-slate-900'
                      : 'dark-immersion-scope bg-black/35 border-white/10 text-white'
                  }`}
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Left: Apple Menu & App Items */}
                  <div className="flex items-center gap-3.5 text-[11px] font-medium">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsAppleMenuOpen(!isAppleMenuOpen);
                      }}
                      className={`text-sm leading-none ${isLight ? 'text-slate-900 hover:text-black' : 'text-white hover:text-slate-300'}`}
                      title="Apple Menu"
                    >
                      
                    </button>
                    <span className={`font-bold ${isLight ? 'text-slate-950' : 'text-white'}`}>Finder</span>
                    <span className={`cursor-pointer hidden sm:inline ${isLight ? 'hover:text-black' : 'hover:text-slate-300'}`}>File</span>
                    <span className={`cursor-pointer hidden sm:inline ${isLight ? 'hover:text-black' : 'hover:text-slate-300'}`}>Edit</span>
                    <span className={`cursor-pointer hidden sm:inline ${isLight ? 'hover:text-black' : 'hover:text-slate-300'}`}>View</span>
                    <span className={`cursor-pointer hidden sm:inline ${isLight ? 'hover:text-black' : 'hover:text-slate-300'}`}>Go</span>
                    <span className={`cursor-pointer hidden sm:inline ${isLight ? 'hover:text-black' : 'hover:text-slate-300'}`}>Window</span>
                    <span className={`cursor-pointer hidden sm:inline ${isLight ? 'hover:text-black' : 'hover:text-slate-300'}`}>Help</span>
                  </div>

                  {/* Right: Menu Extras & Time */}
                  <div className={`flex items-center gap-3 text-[11px] ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                    <Battery className="w-3.5 h-3.5" />
                    <Wifi className="w-3.5 h-3.5" />
                    <Search className="w-3 h-3 cursor-pointer" />
                    <Sliders className="w-3.5 h-3.5 cursor-pointer" />
                    <span className={`font-medium ${isLight ? 'text-slate-950' : 'text-white'}`}>{dateStrFull} {timeStr}</span>
                  </div>
                </div>
              )}

              {/* Interactive Apple Menu Dropdown */}
              {isAppleMenuOpen && (
                <div
                  className={`absolute z-30 top-7 left-3 w-52 rounded-[8px] backdrop-blur-2xl border shadow-2xl py-1.5 text-xs space-y-0.5 animate-in fade-in duration-100 ${
                    isLight
                      ? 'bg-white/95 border-slate-300/90 text-slate-800'
                      : 'dark-immersion-scope bg-[#1E1E24]/90 border-white/20 text-slate-200'
                  }`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="px-3 py-1 hover:bg-[#0A84FF] hover:text-white cursor-pointer rounded-sm">
                    About This Mac
                  </div>
                  <div className={`h-px my-1 ${isLight ? 'bg-slate-200' : 'bg-white/10'}`} />
                  <div className="px-3 py-1 hover:bg-[#0A84FF] hover:text-white cursor-pointer rounded-sm">
                    System Settings...
                  </div>
                  <div className="px-3 py-1 hover:bg-[#0A84FF] hover:text-white cursor-pointer rounded-sm">
                    App Store...
                  </div>
                  <div className={`h-px my-1 ${isLight ? 'bg-slate-200' : 'bg-white/10'}`} />
                  <div className="px-3 py-1 hover:bg-[#0A84FF] hover:text-white cursor-pointer rounded-sm">
                    Lock Screen
                  </div>
                  <div className="px-3 py-1 hover:bg-[#0A84FF] hover:text-white cursor-pointer rounded-sm">
                    Shut Down...
                  </div>
                </div>
              )}

              {/* macOS Desktop Drives on Right */}
              {showOverlays && (
                <div className={`relative z-10 self-end p-5 space-y-4 text-center text-xs ${iconTextStyle === 'pill' && isLight ? '' : 'dark-immersion-scope'}`}>
                  <div className="flex flex-col items-center cursor-pointer group">
                    <div className="w-10 h-10 rounded-[8px] bg-slate-700/60 backdrop-blur-md border border-white/25 flex items-center justify-center text-white shadow">
                      💾
                    </div>
                    <span className={`text-[10px] mt-1 ${getIconTextClass()}`}>
                      Macintosh HD
                    </span>
                  </div>
                  <div className="flex flex-col items-center cursor-pointer group">
                    <div className="w-10 h-10 rounded-[8px] bg-blue-600/40 backdrop-blur-md border border-white/25 flex items-center justify-center text-white shadow">
                      📁
                    </div>
                    <span className={`text-[10px] mt-1 ${getIconTextClass()}`}>
                      Screenshots
                    </span>
                  </div>
                </div>
              )}

              {/* Optional Mock macOS App Window */}
              {showMockWindow && (
                <div
                  className={`absolute z-20 top-16 left-1/4 right-1/4 bottom-24 rounded-[10px] backdrop-blur-2xl border shadow-2xl flex flex-col overflow-hidden text-xs ${
                    isLight
                      ? 'bg-white/95 border-slate-300/90 text-slate-900'
                      : 'dark-immersion-scope bg-[#141824]/85 border-white/25 text-white'
                  }`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div
                    className={`px-3 py-2 border-b flex items-center gap-2 ${
                      isLight ? 'bg-slate-100/90 border-slate-200' : 'bg-black/40 border-white/10'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full bg-rose-500 cursor-pointer" />
                    <span className="w-3 h-3 rounded-full bg-amber-500 cursor-pointer" />
                    <span className="w-3 h-3 rounded-full bg-emerald-500 cursor-pointer" />
                    <span className={`text-[11px] font-semibold ml-2 ${isLight ? 'text-slate-700' : 'text-slate-200'}`}>
                      Music · Now Playing
                    </span>
                  </div>
                  <div className="p-4 flex items-center gap-4">
                    <div className="dark-immersion-scope w-14 h-14 rounded-[8px] bg-gradient-to-tr from-[#0A84FF] to-purple-600 flex items-center justify-center text-xl text-white shadow">
                      ♪
                    </div>
                    <div>
                      <div className={`font-bold text-sm ${isLight ? 'text-slate-900' : 'text-white'}`}>{mockupWallpaper.title}</div>
                      <div className={`text-xs mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Community Soundscapes · 4K Hi-Res</div>
                    </div>
                  </div>
                </div>
              )}

              {/* Floating Bottom Frosted Glass Dock */}
              {showOverlays && (
                <div
                  className={`relative z-20 mx-auto mb-3 p-1.5 rounded-[18px] backdrop-blur-2xl border flex items-center gap-2 shadow-2xl ${
                    isLight
                      ? 'bg-white/60 border-white/85'
                      : 'bg-black/45 border-white/25'
                  }`}
                >
                  {/* Dock Icons with Hover Scale */}
                  {[
                    { label: 'Finder', icon: '🙂', color: 'bg-blue-500' },
                    { label: 'Safari', icon: '🧭', color: 'bg-sky-400' },
                    { label: 'Messages', icon: '💬', color: 'bg-emerald-500' },
                    { label: 'Mail', icon: '✉️', color: 'bg-blue-600' },
                    { label: 'Photos', icon: '🌸', color: 'bg-rose-500' },
                    { label: 'Music', icon: '🎵', color: 'bg-rose-600' },
                    { label: 'Terminal', icon: '⌨️', color: 'bg-neutral-800' },
                    { label: 'Settings', icon: '⚙️', color: 'bg-slate-500' },
                  ].map((dockItem) => (
                    <div
                      key={dockItem.label}
                      className="group relative flex flex-col items-center transition-all duration-200 hover:-translate-y-2 hover:scale-125 cursor-pointer"
                      title={dockItem.label}
                    >
                      <div
                        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-[10px] backdrop-blur-md border flex items-center justify-center text-lg shadow-md ${
                          isLight ? 'bg-white/80 border-white' : 'bg-white/20 border-white/20'
                        }`}
                      >
                        {dockItem.icon}
                      </div>
                      <span className={`w-1 h-1 rounded-full mt-1 ${isLight ? 'bg-slate-700/80' : 'bg-white/70'}`} />
                    </div>
                  ))}
                  <div className={`w-px h-8 mx-0.5 ${isLight ? 'bg-slate-400/40' : 'bg-white/20'}`} />
                  <div
                    className="group relative flex flex-col items-center transition-all duration-200 hover:-translate-y-2 hover:scale-125 cursor-pointer"
                    title="Trash"
                  >
                    <div
                      className={`w-9 h-9 sm:w-10 sm:h-10 rounded-[10px] backdrop-blur-md border flex items-center justify-center text-lg shadow-md ${
                        isLight ? 'bg-white/80 border-white' : 'bg-white/20 border-white/20'
                      }`}
                    >
                      🗑️
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =========================================================================
              3. SMARTPHONE (iOS 18 / ANDROID LOCKSCREEN & HOMESCREEN)
             ========================================================================= */}
          {osType === 'phone' && (
            <div className="flex flex-col items-center justify-center w-full h-full select-none gap-2">
              {/* Noise Heatmap Diagnostic Results Bar (Positioned above phone to never obscure apps or widgets) */}
              {showHeatmap && (
                <div className="dark-immersion-scope w-full max-w-xs sm:max-w-sm p-2.5 rounded-[10px] bg-black/90 backdrop-blur-md border border-emerald-500/40 shadow-2xl font-mono text-xs flex flex-col gap-1 animate-in fade-in duration-150 shrink-0">
                  <div className="flex items-center justify-between border-b border-white/10 pb-1">
                    <span className="text-emerald-400 font-bold flex items-center gap-1.5 text-[11px]">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      Mobile Heatmap Analysis
                    </span>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30 text-[10px]">
                      {legibility?.score || 85}/100 ({legibility?.label || 'Good'})
                    </span>
                  </div>
                  <div className="text-[10px] text-emerald-300">
                    🟢 {mobileView === 'lockscreen' ? 'Lockscreen Clock & Widget Area: Clear Contrast' : 'Home App Icon Grid: Clean Background Separation'}
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-200 pt-0.5 border-t border-white/10">
                    <span>Luminance: {legibility?.avgLuminance || 65}%</span>
                    <span>Noise Index: {legibility?.variance || 32}</span>
                    <span>Status: {legibility?.status || 'Good'}</span>
                  </div>
                </div>
              )}

              <div
                style={{
                  height: showHeatmap ? 'min(76cqh, 520px)' : 'min(94cqh, 560px)',
                }}
                className={`relative aspect-[9/19.5] max-w-full rounded-[34px] sm:rounded-[38px] p-2.5 border-[5px] shadow-2xl flex flex-col justify-between overflow-hidden mx-auto shrink-0 ${
                  isLight ? 'bg-slate-100 border-slate-300' : 'bg-neutral-900 border-[#252830]'
                }`}
              >
                {/* Wallpaper Background */}
                <img
                  src={activeImageSrc}
                  alt={mockupWallpaper.title}
                  className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
                />

                {/* Dynamic Island Pill */}
                <div className="relative z-30 mx-auto w-24 h-6 rounded-full bg-black flex items-center justify-between px-2.5 shadow">
                  <div className="w-2 h-2 rounded-full bg-neutral-800" />
                  <div className="w-2.5 h-2.5 rounded-full bg-blue-900/60 flex items-center justify-center">
                    <div className="w-1 h-1 rounded-full bg-blue-400" />
                  </div>
                </div>

                {/* Noise Heatmap Overlay on Wallpaper */}
                {showHeatmap && (
                  <div className="absolute inset-0 z-10 pointer-events-none bg-gradient-to-b from-emerald-500/20 via-transparent to-amber-500/20" />
                )}

              {/* View 1: Lock Screen */}
              {mobileView === 'lockscreen' && showOverlays && (
                <>
                  {/* Large Typography Clock */}
                  <div className="dark-immersion-scope relative z-20 text-center text-white mt-2 sm:mt-4 space-y-0.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-100 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                      {dateStrFull}
                    </div>
                    <div className="text-4xl sm:text-5xl font-black tracking-tight font-mono drop-shadow-[0_2px_12px_rgba(0,0,0,0.8)]">
                      {timeStr}
                    </div>
                  </div>

                  {/* Lock Screen Notification Banner */}
                  <div
                    className={`relative z-20 mx-1 sm:mx-2 p-2 sm:p-2.5 rounded-[14px] sm:rounded-[16px] backdrop-blur-xl border text-xs shadow-lg space-y-1 ${
                      isLight
                        ? 'bg-white/85 border-white/95 text-slate-900'
                        : 'dark-immersion-scope bg-black/45 border-white/20 text-white'
                    }`}
                  >
                    <div className={`flex items-center justify-between text-[10px] ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                      <span className={`font-bold ${isLight ? 'text-[#0066CC]' : 'text-[#409CFF]'}`}>MYDESKTOP.CLUB</span>
                      <span>now</span>
                    </div>
                    <div className="font-semibold text-[11px] truncate">{mockupWallpaper.title}</div>
                    <div className={`text-[10px] leading-tight ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                      Wallpaper fits in {mockupWallpaper.resolution_tier} with clean focal composition.
                    </div>
                  </div>

                  {/* Bottom Quick Actions (Torch & Camera) */}
                  <div className="relative z-20 pb-2 sm:pb-3 px-3 flex items-center justify-between">
                    <div
                      className={`p-2.5 sm:p-3 rounded-full backdrop-blur-md border shadow-md cursor-pointer ${
                        isLight
                          ? 'bg-white/75 border-white/90 text-slate-900 hover:bg-white'
                          : 'dark-immersion-scope bg-black/50 border-white/20 text-white hover:bg-black/70'
                      }`}
                    >
                      <Flashlight className="w-4 h-4" />
                    </div>
                    <div
                      className={`p-2.5 sm:p-3 rounded-full backdrop-blur-md border shadow-md cursor-pointer ${
                        isLight
                          ? 'bg-white/75 border-white/90 text-slate-900 hover:bg-white'
                          : 'dark-immersion-scope bg-black/50 border-white/20 text-white hover:bg-black/70'
                      }`}
                    >
                      <Camera className="w-4 h-4" />
                    </div>
                  </div>
                </>
              )}

              {/* View 2: Home Screen Apps & Widgets */}
              {mobileView === 'homescreen' && showOverlays && (
                <div className="relative z-20 flex-1 flex flex-col justify-between py-3 sm:py-4 px-2">
                  {/* Widgets Row */}
                  <div className="grid grid-cols-2 gap-2 pt-1 sm:pt-2">
                    <div
                      className={`p-2 sm:p-2.5 rounded-[16px] sm:rounded-[18px] backdrop-blur-xl border shadow flex flex-col justify-between h-20 sm:h-24 ${
                        isLight
                          ? 'bg-white/85 border-white/95 text-slate-900'
                          : 'dark-immersion-scope bg-black/45 border-white/20 text-white'
                      }`}
                    >
                      <div className={`flex items-center justify-between text-[10px] ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                        <span>Weather</span>
                        <Sun className="w-3.5 h-3.5 text-amber-400" />
                      </div>
                      <div>
                        <div className="text-xl sm:text-2xl font-bold font-mono">72°</div>
                        <div className={`text-[9px] sm:text-[10px] ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>Mostly Sunny</div>
                      </div>
                    </div>

                    <div
                      className={`p-2 sm:p-2.5 rounded-[16px] sm:rounded-[18px] backdrop-blur-xl border shadow flex flex-col justify-between h-20 sm:h-24 ${
                        isLight
                          ? 'bg-white/85 border-white/95 text-slate-900'
                          : 'dark-immersion-scope bg-black/45 border-white/20 text-white'
                      }`}
                    >
                      <div className={`flex items-center justify-between text-[10px] ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                        <span>Battery</span>
                        <Battery className={`w-3.5 h-3.5 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`} />
                      </div>
                      <div>
                        <div className={`text-xl sm:text-2xl font-bold font-mono ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`}>94%</div>
                        <div className={`text-[9px] sm:text-[10px] ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>Fast Charging</div>
                      </div>
                    </div>
                  </div>

                  {/* App Grid */}
                  <div className="dark-immersion-scope grid grid-cols-4 gap-2 sm:gap-3 text-center text-[10px] py-2 sm:py-4 text-white">
                    {['Photos', 'Camera', 'Maps', 'Clock', 'Mail', 'Notes', 'Music', 'Settings'].map((app) => (
                      <div key={app} className="flex flex-col items-center cursor-pointer">
                        <div
                          className={`w-10 h-10 sm:w-11 sm:h-11 rounded-[12px] backdrop-blur-md border flex items-center justify-center text-base sm:text-lg shadow-md mb-1 ${
                            isLight ? 'bg-white/75 border-white' : 'bg-white/25 border-white/20'
                          }`}
                        >
                          📱
                        </div>
                        <span className="drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] truncate w-full text-[9px] sm:text-[10px] font-medium">{app}</span>
                      </div>
                    ))}
                  </div>

                  {/* Bottom Mobile Dock */}
                  <div
                    className={`p-2 rounded-[22px] sm:rounded-[24px] backdrop-blur-2xl border flex items-center justify-around mb-1 sm:mb-2 ${
                      isLight ? 'bg-white/60 border-white/85' : 'bg-black/50 border-white/20'
                    }`}
                  >
                    {['📞', '💬', '🧭', '🎵'].map((icon, idx) => (
                      <div
                        key={idx}
                        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-[12px] backdrop-blur-md border flex items-center justify-center text-base sm:text-lg shadow ${
                          isLight ? 'bg-white/80 border-white' : 'bg-white/20 border-white/20'
                        }`}
                      >
                        {icon}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Bottom Home Indicator Bar */}
              <div className="relative z-30 mx-auto w-24 sm:w-28 h-1 rounded-full bg-white/85 shadow mb-1" />
            </div>
          </div>
        )}

          {/* =========================================================================
              4. DUAL-MONITOR SPANNING BATTLESTATION (2x 16:9 DISPLAYS SIDE-BY-SIDE)
             ========================================================================= */}
          {osType === 'dual' && (
            <div
              style={{ width: 'min(96cqw, calc(80cqh * 32 / 9), 1160px)' }}
              className="relative max-h-full flex flex-col items-center gap-2.5 select-none shrink-0"
            >
              {/* Dual Mode Switcher Banner */}
              <div className="dark-immersion-scope flex flex-wrap items-center justify-center gap-2 bg-black/75 px-3 py-1.5 rounded-[8px] border border-white/15 text-xs shadow-lg">
                <span className="text-slate-100 font-mono text-[11px] font-medium">Display Configuration:</span>
                <button
                  onClick={() => setDualSpanMode('span')}
                  className={`px-2.5 py-0.5 rounded text-[11px] font-bold transition-colors cursor-pointer ${
                    dualSpanMode === 'span'
                      ? 'bg-[#0A84FF] text-white shadow-sm'
                      : 'text-slate-100 hover:text-white hover:bg-white/15'
                  }`}
                >
                  Span Across Monitors (32:9 Aspect)
                </button>
                <button
                  onClick={() => setDualSpanMode('duplicate')}
                  className={`px-2.5 py-0.5 rounded text-[11px] font-bold transition-colors cursor-pointer ${
                    dualSpanMode === 'duplicate'
                      ? 'bg-[#0A84FF] text-white shadow-sm'
                      : 'text-slate-100 hover:text-white hover:bg-white/15'
                  }`}
                >
                  Individual Screens (Clone)
                </button>
              </div>

              {/* Dual Battlestation Heatmap Diagnostic Results */}
              {showHeatmap && (
                <div className="dark-immersion-scope w-full p-2.5 sm:p-3 rounded-[10px] bg-black/85 backdrop-blur-md border border-emerald-500/40 shadow-xl font-mono text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 animate-in fade-in duration-150">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                    <span className="text-emerald-400 font-bold text-[11px] sm:text-xs">
                      Dual Screen Spanning Heatmap
                    </span>
                    <span className="text-slate-200 text-[10px] hidden md:inline">
                      | Center Bezel Split &amp; Multi-Monitor Visual Balance
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] sm:text-[11px]">
                    <span className="text-white">Composite Legibility:</span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                      {legibility?.score || 85}/100 ({legibility?.label || 'Good'})
                    </span>
                    <span className="text-slate-200 hidden sm:inline">
                      · Noise Index: {legibility?.variance || 32}
                    </span>
                  </div>
                </div>
              )}

              {/* Dual Monitor Hardware Frames with Center Bezel */}
              <div
                className={`relative w-full grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3 p-2.5 sm:p-3 rounded-[12px] border shadow-2xl ${
                  isLight ? 'bg-slate-200/90 border-slate-300' : 'bg-[#0E131F]/90 border-white/15'
                }`}
              >
                {/* Left Screen (Monitor 1) */}
                <div
                  className={`relative aspect-[16/9] rounded-[8px] border-[5px] overflow-hidden shadow-lg flex flex-col justify-between ${
                    isLight ? 'bg-slate-200 border-slate-300' : 'bg-neutral-900 border-[#1C1F26]'
                  }`}
                >
                  <div
                    className="absolute inset-0 bg-cover bg-left select-none pointer-events-none"
                    style={{
                      backgroundImage: `url(${activeImageSrc})`,
                      backgroundSize: dualSpanMode === 'span' ? '200% 100%' : 'cover',
                      backgroundPosition: 'left center',
                    }}
                  />
                  {/* Heatmap Overlay for Monitor 1 (Pinned to Top-Left) */}
                  {showHeatmap && (
                    <div className="dark-immersion-scope absolute top-2.5 left-2.5 z-10 pointer-events-none p-1 rounded bg-black/85 text-emerald-300 font-mono text-[9px] border border-emerald-500/40 shadow">
                      🟢 Primary Screen Safe Zone
                    </div>
                  )}
                  {showOverlays && (
                    <div className="relative z-20 p-3 flex flex-col justify-between h-full pointer-events-none">
                      {/* Pinned to Top-Right to prevent covering the heatmap diagnostic on the left */}
                      <div className="dark-immersion-scope text-[10px] font-mono text-white bg-black/75 px-2 py-0.5 rounded border border-white/15 w-fit self-end shadow-md">
                        Monitor 1 · Primary Display
                      </div>
                      <div
                        className={`backdrop-blur-md px-3 py-1 rounded border text-[10px] flex items-center justify-between ${
                          isLight
                            ? 'bg-white/85 border-slate-300/80 text-slate-900 font-medium shadow-sm'
                            : 'dark-immersion-scope bg-black/60 border-white/10 text-white'
                        }`}
                      >
                        <span>❖ Windows 11</span>
                        <span>{timeStr}</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Screen (Monitor 2) */}
                <div
                  className={`relative aspect-[16/9] rounded-[8px] border-[5px] overflow-hidden shadow-lg flex flex-col justify-between ${
                    isLight ? 'bg-slate-200 border-slate-300' : 'bg-neutral-900 border-[#1C1F26]'
                  }`}
                >
                  <div
                    className="absolute inset-0 bg-cover bg-right select-none pointer-events-none"
                    style={{
                      backgroundImage: `url(${activeImageSrc})`,
                      backgroundSize: dualSpanMode === 'span' ? '200% 100%' : 'cover',
                      backgroundPosition: dualSpanMode === 'span' ? 'right center' : 'center',
                    }}
                  />
                  {/* Heatmap Overlay for Monitor 2 (Pinned to Top-Left) */}
                  {showHeatmap && (
                    <div className="dark-immersion-scope absolute top-2.5 left-2.5 z-10 pointer-events-none p-1 rounded bg-black/85 text-amber-300 font-mono text-[9px] border border-amber-500/40 shadow">
                      🟡 Secondary Screen Noise: Low
                    </div>
                  )}
                  {showOverlays && (
                    <div className="relative z-20 p-3 flex flex-col justify-between h-full pointer-events-none">
                      {/* Pinned to Top-Right to prevent covering the heatmap diagnostic on the left */}
                      <div className="dark-immersion-scope text-[10px] font-mono text-white bg-black/75 px-2 py-0.5 rounded border border-white/15 w-fit self-end shadow-md">
                        Monitor 2 · Secondary Display
                      </div>
                      <div
                        className={`backdrop-blur-md px-3 py-1 rounded border text-[10px] flex items-center justify-between ${
                          isLight
                            ? 'bg-white/85 border-slate-300/80 text-slate-900 font-medium shadow-sm'
                            : 'dark-immersion-scope bg-black/60 border-white/10 text-slate-200'
                        }`}
                      >
                        <span>Terminal / Code</span>
                        <span>Discord active</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Central Monitor Stand Simulation */}
                <div
                  className={`hidden md:block col-span-2 mx-auto w-36 h-3 rounded-b border border-t-0 ${
                    isLight
                      ? 'bg-gradient-to-b from-slate-300 to-slate-400 border-slate-300'
                      : 'bg-gradient-to-b from-[#2A2E39] to-[#14161D] border-white/10'
                  }`}
                />
              </div>
            </div>
          )}
        </div>

        {/* Bottom Recommendation & Actions Footer */}
        <div
          className={`py-2 px-3 sm:px-5 backdrop-blur-md border-t flex flex-col sm:flex-row items-center justify-between gap-2 text-xs shrink-0 ${
            isLight ? 'bg-[#F8FAFC]/95 border-slate-300 text-slate-800' : 'bg-[#070D1B]/95 border-white/10'
          }`}
        >
          <div className={`flex items-center gap-2 w-full sm:w-auto ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
            <CheckCircle2 className={`w-4 h-4 shrink-0 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`} />
            <span className="leading-tight text-[11px] sm:text-xs">
              {legibility?.recommendation ||
                'This wallpaper has been tested under real OS taskbars, docks, and desktop shortcuts.'}
            </span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              onClick={handleOpenCropper}
              className={`vault-btn !h-9 flex-1 sm:flex-none text-xs flex items-center justify-center gap-1.5 ${
                isLight ? 'text-purple-700 border-purple-300 bg-purple-50 hover:bg-purple-100' : 'text-purple-300 border-purple-500/40 hover:bg-purple-950/30'
              }`}
            >
              <Crop className="w-3.5 h-3.5" />
              <span>Customize Crop</span>
            </button>

            <button
              onClick={() => downloadWallpaper(mockupWallpaper)}
              className="dark-immersion-scope vault-btn-primary !h-9 flex-1 sm:flex-none text-xs font-bold flex items-center justify-center gap-1.5 shadow-md"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Wallpaper ({mockupWallpaper.resolution_tier})</span>
            </button>
          </div>
        </div>
    </div>
  );
};
