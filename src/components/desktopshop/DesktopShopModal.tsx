import React, { useState, useEffect, useRef, useCallback, useMemo, Suspense, lazy } from 'react';
import { useApp } from '../../context/AppContext';
import { Wallpaper } from '../../types';
import {
  X,
  Maximize2,
  Minimize2,
  Download,
  Layers,
  Loader2,
  Move,
  SquareDashed,
  Crop,
  Brush,
  Eraser,
  PaintBucket,
  Blend,
  Type,
  Shapes,
  Pipette,
  Hand,
  ZoomIn,
  ZoomOut,
  Undo2,
  Redo2,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Plus,
  Copy,
  Trash2,
  ArrowUp,
  ArrowDown,
  Sliders,
  BarChart3,
  Upload,
  FilePlus2,
  Command,
  RotateCw,
  FlipHorizontal,
  FlipVertical,
  Check,
  Sun,
  Moon,
  Contrast,
  RefreshCw,
  PanelRightClose,
  PanelRightOpen,
  Clipboard,
  Search,
  Sparkles,
  Zap,
  Monitor,
  LayoutGrid,
  Lasso,
  Wand2,
  Stamp,
  Bandage,
  Droplet,
  Fingerprint,
  Palette,
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignCenterHorizontal,
  AlignEndHorizontal,
  Scan,
  Columns2,
  CornerDownRight,
  CircleDot,
  Grid,
  PenTool,
  Hexagon,
  Sparkle,
  Ruler,
  Folder,
  FolderOpen,
  FolderPlus,
  ChevronRight,
  ChevronDown,
  SlidersHorizontal,
  Waves,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlertTriangle,
} from 'lucide-react';
import {
  AdjustmentLayerConfig,
  AdjustmentLayerKind,
  BLEND_MODE_OPTIONS,
  BlendMode,
  BrushDynamics,
  CANVAS_PRESETS,
  COLOR_GRADING_PRESETS,
  ChannelVisibility,
  CommandSpec,
  CropRect,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_BRUSH_DYNAMICS,
  DEFAULT_LAYER_STYLES,
  DesktopShopLayer,
  DocumentTabState,
  FONT_FAMILIES,
  GradientStop,
  GuideLine,
  HistorySnapshot,
  LayerAdjustments,
  LayerStyles,
  SelectionRect,
  ShapeKind,
  StudioActionStep,
  StudioMacro,
  SymmetryMode,
  TextWarpStyle,
  ToolId,
  VectorPath,
  cloneLayerStyles,
  hasActiveLayerStyles,
} from './types';
import {
  applyAutoColorFilter,
  applyAutoContrastFilter,
  applyAutoToneFilter,
  applyChannelSwapFilter,
  applyDesaturatePixelsFilter,
  applyEdgeDetectFilter,
  applyFilmGrainFilter,
  applyFilterWithSelection,
  applyInvertPixelsFilter,
  applyMedianDenoiseFilter,
  applyPixelateFilter,
  applyPosterizeFilter,
  applySepiaPixelsFilter,
  applySharpenFilter,
  clipContextToSelection,
  cloneCanvas,
  compositeDocument,
  computeAnchorOffset,
  computeHistogram,
  computeTrimBounds,
  createOffscreenCanvas,
  exportDocumentToPsdBlob,
  fillRegionOnCanvas,
  floodFillCanvas,
  generateLayerId,
  hasActiveAdjustments,
  importPsdBuffer,
  loadImageElement,
  rasterizeLayer,
  rgbToHex,
  strokeRegionOnCanvas,
  transformCanvasGeometry,
} from './engine';
import {
  applyChromaticAberrationFilter,
  applyCloneStampSegment,
  applyContentAwareFill,
  applyDodgeBurnSpongeSegment,
  applyGlitchScanlinesFilter,
  applyHighPassFilter,
  applyLensBlurFilter,
  applyLocalBlurSharpenSegment,
  applySmudgeSegment,
  applySpotHealSegment,
  buildSelectionMaskCanvas,
  buildSelectionOutlineCanvas,
  createLassoSelection,
  drawMultiStopGradient,
  featherSelection,
  fillVectorPathOnCanvas,
  magicWandSelect,
  quickSelectAtPoint,
  strokeVectorPathOnCanvas,
  vectorPathToSelection,
} from './proEngine';
import { getStudioTokens, StudioThemeMode } from './themeTokens';
import { HistogramPanel } from './HistogramPanel';
import { EditorMenuBar, TopLevelMenu } from './EditorMenuBar';
import {
  CanvasAnchor,
  CanvasFillMode,
  CanvasSizeDialog,
  FillStrokeDialog,
  FilterStudioDialog,
  FilterStudioKind,
  ImageSizeDialog,
} from './EditorDialogs';
import {
  LayerStylesDialog,
  ProAdjustmentDialog,
  ProAdjustmentKind,
} from './ProAdjustmentDialogs';
import { ColorSwatchesPanel, NavigatorPanel } from './NavigatorSwatches';
import { FreeTransformOverlay } from './FreeTransformOverlay';
import { ViewportRulers } from './ViewportRulers';
import { LiquifyStudioModal } from './LiquifyStudioModal';
import {
  ActionsMacroPanel,
  buildGradientCss,
  ChannelsPathsPanel,
  ColorRangeDialog,
  GradientEditorPanel,
  HsvColorWheelPicker,
  SmartExportModal,
} from './AdvancedPanels';
import { resolveWallpaperImageUrl } from '../../utils/dbStorage';
import { getStudioBannerWindowClass } from '../../utils/studioWindowClasses';

const AiWallpaperStudioModal = lazy(() =>
  import('../AiWallpaperStudioModal').then((m) => ({ default: m.AiWallpaperStudioModal }))
);
const WallpaperUpscalerModal = lazy(() =>
  import('../WallpaperUpscalerModal').then((m) => ({ default: m.WallpaperUpscalerModal }))
);
const DeviceMockupModal = lazy(() =>
  import('../DeviceMockupModal').then((m) => ({ default: m.DeviceMockupModal }))
);
const MultiDisplayModal = lazy(() =>
  import('../MultiDisplayModal').then((m) => ({ default: m.MultiDisplayModal }))
);

type DesktopShopWorkspace = 'editor' | 'ai' | 'upscaler' | 'simulator' | 'multiscreen';

const WORKSPACE_TABS: {
  id: DesktopShopWorkspace;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'editor', label: 'Layer Editor', shortLabel: 'Editor', icon: Layers },
  { id: 'ai', label: 'AI Studio', shortLabel: 'AI Studio', icon: Sparkles },
  { id: 'upscaler', label: '4K Upscaler', shortLabel: 'Upscaler', icon: Zap },
  { id: 'simulator', label: 'Setup Sim', shortLabel: 'Setup Sim', icon: Monitor },
  { id: 'multiscreen', label: 'Multi-Screen', shortLabel: 'Multi-Screen', icon: LayoutGrid },
];

const MAX_HISTORY = 24;

interface ToolDef {
  id: ToolId;
  label: string;
  shortcut: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TOOLS: ToolDef[] = [
  { id: 'move', label: 'Move & Transform', shortcut: 'V', icon: Move },
  { id: 'marquee', label: 'Marquee Select', shortcut: 'M', icon: SquareDashed },
  { id: 'lasso', label: 'Lasso Select', shortcut: 'L', icon: Lasso },
  { id: 'polyLasso', label: 'Polygonal Lasso', shortcut: 'K', icon: Hexagon },
  { id: 'quickSelect', label: 'Quick Selection', shortcut: 'A', icon: Sparkle },
  { id: 'wand', label: 'Magic Wand', shortcut: 'W', icon: Wand2 },
  { id: 'crop', label: 'Crop Canvas', shortcut: 'C', icon: Crop },
  { id: 'brush', label: 'Brush', shortcut: 'B', icon: Brush },
  { id: 'eraser', label: 'Eraser', shortcut: 'E', icon: Eraser },
  { id: 'clone', label: 'Clone Stamp', shortcut: 'S', icon: Stamp },
  { id: 'heal', label: 'Spot Healing Brush', shortcut: 'J', icon: Bandage },
  { id: 'dodge', label: 'Dodge / Burn / Sponge', shortcut: 'O', icon: CircleDot },
  { id: 'blurBrush', label: 'Blur / Sharpen Brush', shortcut: 'R', icon: Droplet },
  { id: 'smudge', label: 'Smudge Tool', shortcut: 'Y', icon: Fingerprint },
  { id: 'fill', label: 'Paint Bucket', shortcut: 'G', icon: PaintBucket },
  { id: 'gradient', label: 'Gradient', shortcut: 'Q', icon: Blend },
  { id: 'pen', label: 'Pen / Bézier Path', shortcut: 'P', icon: PenTool },
  { id: 'text', label: 'Type Tool', shortcut: 'T', icon: Type },
  { id: 'shape', label: 'Vector Shapes', shortcut: 'U', icon: Shapes },
  { id: 'eyedropper', label: 'Eyedropper', shortcut: 'I', icon: Pipette },
  { id: 'measure', label: 'Ruler / Measure', shortcut: 'N', icon: Ruler },
  { id: 'hand', label: 'Pan View', shortcut: 'H', icon: Hand },
  { id: 'zoom', label: 'Zoom', shortcut: 'Z', icon: ZoomIn },
];

const ADJUSTMENT_LAYER_META: Record<
  AdjustmentLayerKind,
  { label: string; defaultConfig: AdjustmentLayerConfig }
> = {
  exposure: { label: 'Exposure / Contrast', defaultConfig: { exposure: 15, contrast: 10, gamma: 1 } },
  hueSat: { label: 'Hue / Saturation', defaultConfig: { hue: 0, saturation: 20, vibrance: 15, lightness: 0 } },
  levels: { label: 'Levels', defaultConfig: { inBlack: 10, gamma: 1.05, inWhite: 245 } },
  colorBalance: { label: 'Color Balance', defaultConfig: { redCyan: 10, greenMagenta: 0, blueYellow: -10 } },
  blackWhite: { label: 'Black & White', defaultConfig: {} },
  gradientMap: {
    label: 'Gradient Map',
    defaultConfig: { shadowColor: '#0F172A', midColor: '#0A84FF', highlightColor: '#FDE047' },
  },
  invert: { label: 'Invert Colors', defaultConfig: {} },
  posterize: { label: 'Posterize', defaultConfig: { levels: 5 } },
  threshold: { label: 'Threshold', defaultConfig: { threshold: 128 } },
};

const BUILTIN_PRO_MACROS: StudioMacro[] = [
  {
    id: 'macro-cinematic',
    name: 'Cinematic Moody Grade',
    builtIn: true,
    steps: [
      { id: 'm1', label: 'Auto Contrast', action: 'autoContrast' },
      { id: 'm2', label: 'Film Grain', action: 'filmGrain' },
    ],
  },
  {
    id: 'macro-hdr',
    name: 'Vivid HDR Pop',
    builtIn: true,
    steps: [
      { id: 'm3', label: 'Auto Tone', action: 'autoTone' },
      { id: 'm4', label: 'Crisp Sharpen', action: 'sharpen' },
    ],
  },
  {
    id: 'macro-noir',
    name: 'Noir Film Contrast',
    builtIn: true,
    steps: [
      { id: 'm5', label: 'Desaturate', action: 'desaturate' },
      { id: 'm6', label: 'Auto Contrast', action: 'autoContrast' },
      { id: 'm7', label: 'Film Grain', action: 'filmGrain' },
    ],
  },
  {
    id: 'macro-dreamy',
    name: 'Soft Dreamy Glow',
    builtIn: true,
    steps: [
      { id: 'm8', label: 'Lens Bokeh Bloom', action: 'lensBlur' },
      { id: 'm9', label: 'Auto Color', action: 'autoColor' },
    ],
  },
  {
    id: 'macro-cyber',
    name: 'Cyberpunk Glitch FX',
    builtIn: true,
    steps: [
      { id: 'm10', label: 'Chromatic RGB Split', action: 'chromatic' },
      { id: 'm11', label: 'VHS Glitch Scanlines', action: 'glitch' },
    ],
  },
];

const BRUSH_PRESETS = [
  { id: 'soft', label: 'Soft Round', hardness: 15, opacity: 85 },
  { id: 'hard', label: 'Hard Round', hardness: 96, opacity: 100 },
  { id: 'airbrush', label: 'Airbrush', hardness: 0, opacity: 32 },
  { id: 'ink', label: 'Ink Pen', hardness: 100, opacity: 100 },
  { id: 'glow', label: 'Soft Glow', hardness: 5, opacity: 50 },
];

async function loadImageClean(rawUrl: string): Promise<HTMLImageElement> {
  let url = rawUrl;
  if (typeof window !== 'undefined' && !url.startsWith('http://') && !url.startsWith('https://') && !url.startsWith('blob:') && !url.startsWith('data:')) {
    url = `${window.location.origin}${url.startsWith('/') ? '' : '/'}${url}`;
  }
  try {
    const res = await fetch(url, { mode: 'cors' });
    if (res.ok) {
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      try {
        const img = await loadImageElement(objUrl);
        return img;
      } finally {
        setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
      }
    }
  } catch {
    // Fallback to direct image load
  }
  return loadImageElement(url);
}

const LayerThumbnail: React.FC<{
  layer: DesktopShopLayer;
  docWidth: number;
  docHeight: number;
  revision: number;
}> = ({ layer, docWidth, docHeight, revision }) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const tw = c.width;
    const th = c.height;
    ctx.clearRect(0, 0, tw, th);

    // Checkerboard
    const s = 5;
    for (let y = 0; y < th; y += s) {
      for (let x = 0; x < tw; x += s) {
        ctx.fillStyle = ((x / s + y / s) % 2 === 0) ? '#cbd5e1' : '#94a3b8';
        ctx.fillRect(x, y, s, s);
      }
    }

    const preview = compositeDocument([layer], docWidth, docHeight);
    const scale = Math.min(tw / docWidth, th / docHeight);
    const dw = docWidth * scale;
    const dh = docHeight * scale;
    ctx.drawImage(preview, (tw - dw) / 2, (th - dh) / 2, dw, dh);
  }, [layer, docWidth, docHeight, revision]);

  if (layer.type === 'group') {
    return (
      <div className="w-[38px] h-[28px] rounded-[4px] border border-[#0A84FF]/35 bg-[#0A84FF]/15 text-[#0A84FF] flex items-center justify-center shrink-0">
        {layer.collapsed ? <Folder className="w-4 h-4" /> : <FolderOpen className="w-4 h-4" />}
      </div>
    );
  }

  if (layer.type === 'adjustment') {
    return (
      <div className="w-[38px] h-[28px] rounded-[4px] border border-amber-400/40 bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
        <SlidersHorizontal className="w-4 h-4" />
      </div>
    );
  }

  return (
    <canvas
      ref={ref}
      width={38}
      height={28}
      className="w-[38px] h-[28px] rounded-[4px] border border-black/20 shrink-0 block"
    />
  );
};

const MaskThumbnail: React.FC<{
  maskCanvas: HTMLCanvasElement;
  inverted?: boolean;
  disabled?: boolean;
  active?: boolean;
  revision: number;
  onClick: (e: React.MouseEvent) => void;
}> = ({ maskCanvas, inverted, disabled, active, revision, onClick }) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const tw = c.width;
    const th = c.height;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, tw, th);
    ctx.save();
    if (inverted) {
      ctx.filter = 'invert(1)';
    }
    ctx.drawImage(maskCanvas, 0, 0, tw, th);
    ctx.restore();
  }, [maskCanvas, inverted, revision]);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative w-[30px] h-[28px] rounded-[4px] overflow-hidden shrink-0 cursor-pointer border transition-all ${
        active
          ? 'ring-2 ring-[#0A84FF] border-white'
          : 'border-black/30 hover:border-[#0A84FF]/70'
      }`}
      title={active ? 'Editing Layer Mask (paint white to reveal, black to hide)' : 'Click to edit Layer Mask'}
    >
      <canvas ref={ref} width={30} height={28} className="w-full h-full block" />
      {disabled && (
        <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-rose-400 font-bold text-xs">
          ×
        </span>
      )}
    </button>
  );
};

const SelectionOutlineOverlay: React.FC<{
  outlineCanvas: HTMLCanvasElement;
}> = ({ outlineCanvas }) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = outlineCanvas.width;
    c.height = outlineCanvas.height;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(outlineCanvas, 0, 0);
  }, [outlineCanvas]);

  return (
    <canvas
      ref={ref}
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ imageRendering: 'pixelated' }}
    />
  );
};

export interface DesktopShopStandaloneConfig {
  appName: string;
  iconSrc: string;
  onExit?: () => void;
}

export interface DesktopShopModalProps {
  standalone?: DesktopShopStandaloneConfig;
}

export const DesktopShopModal: React.FC<DesktopShopModalProps> = ({ standalone }) => {
  const {
    isPhotopeaOpen,
    closePhotopeaStudio,
    photopeaWallpaper,
    desktopShopTab,
    setDesktopShopTab,
    showToast,
    theme,
    setTheme,
  } = useApp();

  const isStandalone = Boolean(standalone);
  const brandName = standalone?.appName || 'MyDesktop Studio';
  const brandIconSrc = standalone?.iconSrc || '/mydesktop-logo.png?v=2';
  const brandSlug = brandName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'kingfisher';
  const effectiveIsOpen = isStandalone ? true : isPhotopeaOpen;
  const effectiveTab: DesktopShopWorkspace = isStandalone ? 'editor' : desktopShopTab;
  const skipBeforeUnloadRef = useRef(false);
  const performExitApp = useCallback(() => {
    skipBeforeUnloadRef.current = true;
    if (standalone?.onExit) {
      standalone.onExit();
    } else if (isStandalone) {
      window.close();
    } else {
      closePhotopeaStudio();
    }
  }, [standalone, isStandalone, closePhotopeaStudio]);

  const studioTheme: StudioThemeMode =
    theme === 'light' || theme === 'passive' ? theme : 'dark';
  const T = useMemo(() => getStudioTokens(studioTheme), [studioTheme]);

  // Document state
  const [docTitle, setDocTitle] = useState('Untitled Artwork');
  const [docWidth, setDocWidth] = useState(1920);
  const [docHeight, setDocHeight] = useState(1080);
  const [layers, setLayers] = useState<DesktopShopLayer[]>([]);
  const [activeLayerId, setActiveLayerId] = useState<string>('');
  const [renderRev, setRenderRev] = useState(0);
  const [isInitializing, setIsInitializing] = useState(false);

  // History stack
  const [history, setHistory] = useState<HistorySnapshot[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  // Viewport transform
  const [zoom, setZoom] = useState(0.5);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isSpaceHeld, setIsSpaceHeld] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Active tool & tool options
  const [activeTool, setActiveTool] = useState<ToolId>('move');
  const [fgColor, setFgColor] = useState('#0A84FF');
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [brushSize, setBrushSize] = useState(28);
  const [brushHardness, setBrushHardness] = useState(75);
  const [brushOpacity, setBrushOpacity] = useState(100);
  const [fillTolerance, setFillTolerance] = useState(32);
  const [gradientType, setGradientType] = useState<'linear' | 'radial'>('linear');
  const [gradientToTransparent, setGradientToTransparent] = useState(false);
  const [marqueeShape, setMarqueeShape] = useState<'rect' | 'ellipse'>('rect');
  const [shapeKind, setShapeKind] = useState<ShapeKind>('rounded');
  const [shapeFillEnabled, setShapeFillEnabled] = useState(true);
  const [shapeStrokeWidth, setShapeStrokeWidth] = useState(4);
  const [shapeSides, setShapeSides] = useState(6);
  const [textFont, setTextFont] = useState(FONT_FAMILIES[0]);
  const [textSize, setTextSize] = useState(72);
  const [textWeight, setTextWeight] = useState(700);
  const [textShadow, setTextShadow] = useState(true);
  const [textItalic, setTextItalic] = useState(false);

  // PhotoCraft Pro Tool Options (Wand, Lasso, Clone, Heal, Dodge/Burn, Blur/Sharpen, Smudge)
  const [wandTolerance, setWandTolerance] = useState(32);
  const [wandContiguous, setWandContiguous] = useState(true);
  const [cloneSource, setCloneSource] = useState<{ x: number; y: number } | null>(null);
  const [cloneAligned, setCloneAligned] = useState(true);
  const cloneOffsetRef = useRef<{ dx: number; dy: number } | null>(null);
  const cloneSnapshotRef = useRef<HTMLCanvasElement | null>(null);
  const [healStrength, setHealStrength] = useState(85);
  const [dodgeMode, setDodgeMode] = useState<'dodge' | 'burn' | 'saturate' | 'desaturate'>('dodge');
  const [dodgeRange, setDodgeRange] = useState<'shadows' | 'midtones' | 'highlights'>('midtones');
  const [dodgeExposure, setDodgeExposure] = useState(45);
  const [blurBrushMode, setBlurBrushMode] = useState<'blur' | 'sharpen'>('blur');
  const [blurBrushStrength, setBlurBrushStrength] = useState(55);
  const [smudgeStrength, setSmudgeStrength] = useState(60);

  // Active mask editing target (true = painting on activeLayer.maskCanvas instead of layer pixels)
  const [editingMaskLayerId, setEditingMaskLayerId] = useState<string | null>(null);

  // Active in-place on-canvas text editing target
  const [editingTextLayerId, setEditingTextLayerId] = useState<string | null>(null);
  const editingTextOrigRef = useRef<{ id: string; text: string; isNew: boolean } | null>(null);
  const inlineTextAreaRef = useRef<HTMLTextAreaElement | null>(null);

  // Interactive Free Transform (Ctrl+T)
  const [isFreeTransforming, setIsFreeTransforming] = useState(false);
  const freeTransformOrigRef = useRef<{
    id: string;
    x: number;
    y: number;
    scaleX: number;
    scaleY: number;
    rotation: number;
  } | null>(null);

  // Smart Guides, Custom Guides & Before/After Split Compare
  const [smartGuidesEnabled, setSmartGuidesEnabled] = useState(true);
  const [activeSmartGuide, setActiveSmartGuide] = useState<{ x?: number; y?: number } | null>(null);
  const [guides, setGuides] = useState<GuideLine[]>([]);
  const [splitCompare, setSplitCompare] = useState(false);
  const [splitPosition, setSplitPosition] = useState(50);
  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const compareCanvasRef = useRef<HTMLCanvasElement>(null);

  // Recent color history for Swatches panel
  const [recentColors, setRecentColors] = useState<string[]>([
    '#0A84FF',
    '#FFFFFF',
    '#000000',
    '#F59E0B',
    '#10B981',
    '#EC4899',
  ]);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({ w: 960, h: 640 });

  // Active Lasso draft path while drawing
  const [lassoDraft, setLassoDraft] = useState<{ x: number; y: number }[] | null>(null);

  // Selection & Crop
  const [selection, setSelection] = useState<SelectionRect | null>(null);
  const [cropRect, setCropRect] = useState<CropRect | null>(null);
  const [cropAspect, setCropAspect] = useState<number | null>(null);

  // Live cursor & sampled pixel
  const [cursorDocPos, setCursorDocPos] = useState<{ x: number; y: number } | null>(null);
  const [cursorScreenPos, setCursorScreenPos] = useState<{ x: number; y: number } | null>(null);
  const [sampledHex, setSampledHex] = useState<string>('#0A84FF');
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Right inspector & sub-modals
  const [inspectorTab, setInspectorTab] = useState<'layers' | 'adjust' | 'color' | 'info'>('layers');
  const [isInspectorOpen, setIsInspectorOpen] = useState(true);
  const [renamingLayerId, setRenamingLayerId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [histogramData, setHistogramData] = useState<{
    r: number[];
    g: number[];
    b: number[];
    l: number[];
  } | null>(null);

  // Modals inside DesktopShop
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [isNewDocModalOpen, setIsNewDocModalOpen] = useState(false);
  const [newDocW, setNewDocW] = useState(2560);
  const [newDocH, setNewDocH] = useState(1440);
  const [newDocBg, setNewDocBg] = useState<'transparent' | 'dark' | 'white'>('dark');
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<'png' | 'jpeg' | 'webp' | 'psd'>('png');
  const [exportQuality, setExportQuality] = useState(92);
  const [exportFilename, setExportFilename] = useState('desktopshop-edit');
  const [isExporting, setIsExporting] = useState(false);
  const [resizeW, setResizeW] = useState(1920);
  const [resizeH, setResizeH] = useState(1080);
  const [keepAspectResize, setKeepAspectResize] = useState(true);

  // PhotoCraft Menu Bar dialogs & viewport view overlays
  const [isImageSizeOpen, setIsImageSizeOpen] = useState(false);
  const [isCanvasSizeOpen, setIsCanvasSizeOpen] = useState(false);
  const [fillStrokeMode, setFillStrokeMode] = useState<'fill' | 'stroke' | null>(null);
  const [activeFilterDialog, setActiveFilterDialog] = useState<FilterStudioKind | null>(null);
  const [activeProAdjustment, setActiveProAdjustment] = useState<ProAdjustmentKind | null>(null);
  const [isLayerStylesOpen, setIsLayerStylesOpen] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [showRulers, setShowRulers] = useState(false);
  const [showCheckerboard, setShowCheckerboard] = useState(true);

  // Full PhotoCraft Parity State: Multi-Document Tabs, Brush Dynamics/Symmetry, Multi-Stop Gradients,
  // Vector Paths, Polygonal Lasso, Measure Ruler, RGB Channels, Drag-Drop Layers, Context Menus, Macros, Liquify & Color Range
  const [docTabs, setDocTabs] = useState<DocumentTabState[]>([]);
  const [activeDocTabId, setActiveDocTabId] = useState<string>('doc-main');

  // Unsaved-changes guard state (per-document saved history snapshot + uncommitted live edits)
  const [savedHistoryId, setSavedHistoryId] = useState<string | null>(null);
  const [hasUncommittedChanges, setHasUncommittedChanges] = useState(false);
  const [isSavingBeforeContinue, setIsSavingBeforeContinue] = useState(false);
  const [unsavedPrompt, setUnsavedPrompt] = useState<{
    fileName: string;
    actionDescription: string;
    onDiscard: () => void;
  } | null>(null);

  const currentHistoryId = historyIndex >= 0 ? (history[historyIndex]?.id ?? null) : null;
  const isCurrentDocDirty = hasUncommittedChanges || currentHistoryId !== savedHistoryId;

  const isDocumentTabDirty = useCallback(
    (tab: Pick<DocumentTabState, 'id' | 'history' | 'historyIndex' | 'savedHistoryId' | 'hasUncommittedChanges'>) => {
      if (tab.id === activeDocTabId) return isCurrentDocDirty;
      const tabCurId =
        tab.historyIndex >= 0 ? (tab.history[tab.historyIndex]?.id ?? null) : null;
      return Boolean(tab.hasUncommittedChanges) || tabCurId !== (tab.savedHistoryId ?? null);
    },
    [activeDocTabId, isCurrentDocDirty]
  );

  const hasAnyUnsavedChanges = useMemo(
    () =>
      isCurrentDocDirty ||
      docTabs.some((t) => t.id !== activeDocTabId && isDocumentTabDirty(t)),
    [isCurrentDocDirty, docTabs, activeDocTabId, isDocumentTabDirty]
  );

  const markCurrentDocSaved = useCallback(() => {
    setSavedHistoryId(currentHistoryId);
    setHasUncommittedChanges(false);
  }, [currentHistoryId]);

  const handleExitApp = useCallback(() => {
    if (!hasAnyUnsavedChanges) {
      performExitApp();
      return;
    }
    setUnsavedPrompt({
      fileName: docTitle || 'Untitled Artwork',
      actionDescription: `closing ${brandName}`,
      onDiscard: performExitApp,
    });
  }, [hasAnyUnsavedChanges, performExitApp, docTitle, brandName]);

  // Keep standalone window title synced with unsaved indicator (•)
  useEffect(() => {
    if (!isStandalone) return;
    const baseTitle = docTitle?.trim() || 'Untitled Artwork';
    document.title = `${hasAnyUnsavedChanges ? '• ' : ''}${baseTitle} — ${brandName}`;
  }, [isStandalone, docTitle, hasAnyUnsavedChanges, brandName]);

  // Warn before closing browser/standalone window when there are unsaved changes
  useEffect(() => {
    if (!effectiveIsOpen || !hasAnyUnsavedChanges) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (skipBeforeUnloadRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [effectiveIsOpen, hasAnyUnsavedChanges]);
  const [brushDynamics, setBrushDynamics] = useState<BrushDynamics>({ ...DEFAULT_BRUSH_DYNAMICS });
  const [gradientStops, setGradientStops] = useState<GradientStop[]>([
    { id: 'gs-0', offset: 0, color: '#0A84FF' },
    { id: 'gs-1', offset: 1, color: '#FFFFFF' },
  ]);
  const [useCustomGradient, setUseCustomGradient] = useState(false);
  const [paths, setPaths] = useState<VectorPath[]>([]);
  const [activePathDraft, setActivePathDraft] = useState<VectorPath | null>(null);
  const [polyDraft, setPolyDraft] = useState<{ x: number; y: number }[] | null>(null);
  const [measureLine, setMeasureLine] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [channelVis, setChannelVis] = useState<ChannelVisibility>({ r: true, g: true, b: true });
  const [dragLayerId, setDragLayerId] = useState<string | null>(null);
  const [dropTargetLayerId, setDropTargetLayerId] = useState<string | null>(null);
  const [showAdjMenu, setShowAdjMenu] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    kind: 'canvas' | 'layer';
    layerId?: string;
  } | null>(null);
  const [macros, setMacros] = useState<StudioMacro[]>(BUILTIN_PRO_MACROS);
  const [isRecordingMacro, setIsRecordingMacro] = useState(false);
  const [recordedSteps, setRecordedSteps] = useState<StudioActionStep[]>([]);
  const [isLiquifyOpen, setIsLiquifyOpen] = useState(false);
  const [isColorRangeOpen, setIsColorRangeOpen] = useState(false);

  // Shared Live Canvas Snapshot for embedded companion workspaces
  const [liveSnapshotUrl, setLiveSnapshotUrl] = useState<string>('');
  const liveSnapshotUrlRef = useRef<string>('');
  const snapshotRevisionRef = useRef<number>(-1);
  const hasFittedEditorRef = useRef<boolean>(false);
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  // Linked AI Studio <-> 4K Upscaler round-trip state
  const [activeAiCreation, setActiveAiCreation] = useState<Wallpaper | null>(null);
  const [returnedUpscaledAiWp, setReturnedUpscaledAiWp] = useState<Wallpaper | null>(null);

  // Refs
  const viewportRef = useRef<HTMLDivElement>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const commandInputRef = useRef<HTMLInputElement>(null);
  const clipboardBufferRef = useRef<{ canvas: HTMLCanvasElement; name: string } | null>(null);
  const pointerStateRef = useRef<{
    active: boolean;
    mode: ToolId | 'pan';
    startScreenX: number;
    startScreenY: number;
    startDocX: number;
    startDocY: number;
    lastDocX: number;
    lastDocY: number;
    origPanX: number;
    origPanY: number;
    origLayerX: number;
    origLayerY: number;
    gradientEnd?: { x: number; y: number };
    shapeLayerId?: string;
    didMutate: boolean;
  }>({
    active: false,
    mode: 'move',
    startScreenX: 0,
    startScreenY: 0,
    startDocX: 0,
    startDocY: 0,
    lastDocX: 0,
    lastDocY: 0,
    origPanX: 0,
    origPanY: 0,
    origLayerX: 0,
    origLayerY: 0,
    didMutate: false,
  });

  const activeLayer = useMemo(
    () => layers.find((l) => l.id === activeLayerId) || layers[0] || null,
    [layers, activeLayerId]
  );

  // Fit canvas to viewport helper
  const fitCanvasToViewport = useCallback(
    (w: number, h: number) => {
      const vp = viewportRef.current;
      if (!vp) {
        setZoom(0.45);
        setPan({ x: 0, y: 0 });
        return;
      }
      const rect = vp.getBoundingClientRect();
      if (rect.width < 80 || rect.height < 80) {
        return;
      }
      const pad = 64;
      const availW = Math.max(200, rect.width - pad);
      const availH = Math.max(200, rect.height - pad);
      const nextZoom = Math.min(1.5, Math.max(0.08, Math.min(availW / w, availH / h)));
      setZoom(Number(nextZoom.toFixed(3)));
      setPan({ x: 0, y: 0 });
      hasFittedEditorRef.current = true;
    },
    []
  );

  // Capture history snapshot
  const pushHistory = useCallback(
    (
      label: string,
      nextLayers: DesktopShopLayer[],
      nextWidth: number,
      nextHeight: number,
      nextActiveId: string,
      options?: { resetAsSaved?: boolean }
    ) => {
      const snap: HistorySnapshot = {
        id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label,
        timestamp: Date.now(),
        width: nextWidth,
        height: nextHeight,
        activeLayerId: nextActiveId,
        layers: nextLayers.map((l) => ({
          id: l.id,
          name: l.name,
          type: l.type,
          visible: l.visible,
          locked: l.locked,
          lockAlpha: l.lockAlpha,
          opacity: l.opacity,
          blendMode: l.blendMode,
          x: l.x,
          y: l.y,
          scaleX: l.scaleX,
          scaleY: l.scaleY,
          rotation: l.rotation,
          adjustments: { ...l.adjustments },
          styles: cloneLayerStyles(l.styles),
          maskDataUrl: l.maskCanvas ? l.maskCanvas.toDataURL('image/png') : undefined,
          maskEnabled: l.maskEnabled,
          maskInverted: l.maskInverted,
          clippingMask: l.clippingMask,
          textProps: l.textProps ? { ...l.textProps } : undefined,
          shapeProps: l.shapeProps ? { ...l.shapeProps } : undefined,
          fillColor: l.fillColor,
          parentId: l.parentId,
          collapsed: l.collapsed,
          adjustmentKind: l.adjustmentKind,
          adjustmentConfig: l.adjustmentConfig ? { ...l.adjustmentConfig } : undefined,
          imageDataUrl: l.type === 'raster' ? l.canvas.toDataURL('image/png') : '',
          canvasWidth: l.canvas.width,
          canvasHeight: l.canvas.height,
        })),
      };

      if (options?.resetAsSaved) {
        setHistory([snap]);
        setHistoryIndex(0);
        setSavedHistoryId(snap.id);
        setHasUncommittedChanges(false);
        return;
      }

      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        const updated = [...sliced, snap].slice(-MAX_HISTORY);
        setHistoryIndex(updated.length - 1);
        return updated;
      });
      setHasUncommittedChanges(false);
    },
    [historyIndex]
  );

  // Restore history snapshot
  const restoreHistoryAt = useCallback(async (snap: HistorySnapshot, idx: number) => {
    const restoredLayers: DesktopShopLayer[] = await Promise.all(
      snap.layers.map(async (item) => {
        const canvas = createOffscreenCanvas(item.canvasWidth, item.canvasHeight);
        if (item.type === 'raster' && item.imageDataUrl) {
          try {
            const img = await loadImageElement(item.imageDataUrl);
            const ctx = canvas.getContext('2d');
            ctx?.drawImage(img, 0, 0);
          } catch {}
        }
        let maskCanvas: HTMLCanvasElement | undefined;
        if (item.maskDataUrl) {
          maskCanvas = createOffscreenCanvas(snap.width, snap.height);
          try {
            const mimg = await loadImageElement(item.maskDataUrl);
            maskCanvas.getContext('2d')?.drawImage(mimg, 0, 0);
          } catch {}
        }
        return {
          id: item.id,
          name: item.name,
          type: item.type,
          visible: item.visible,
          locked: item.locked,
          lockAlpha: item.lockAlpha,
          opacity: item.opacity,
          blendMode: item.blendMode,
          x: item.x,
          y: item.y,
          scaleX: item.scaleX,
          scaleY: item.scaleY,
          rotation: item.rotation,
          canvas,
          adjustments: { ...item.adjustments },
          styles: cloneLayerStyles(item.styles),
          maskCanvas,
          maskEnabled: item.maskEnabled,
          maskInverted: item.maskInverted,
          clippingMask: item.clippingMask,
          textProps: item.textProps ? { ...item.textProps } : undefined,
          shapeProps: item.shapeProps ? { ...item.shapeProps } : undefined,
          fillColor: item.fillColor,
          parentId: item.parentId,
          collapsed: item.collapsed,
          adjustmentKind: item.adjustmentKind,
          adjustmentConfig: item.adjustmentConfig ? { ...item.adjustmentConfig } : undefined,
        };
      })
    );
    setDocWidth(snap.width);
    setDocHeight(snap.height);
    setResizeW(snap.width);
    setResizeH(snap.height);
    setLayers(restoredLayers);
    setActiveLayerId(snap.activeLayerId);
    setHistoryIndex(idx);
    setHasUncommittedChanges(false);
    setRenderRev((r) => r + 1);
  }, []);

  const handleUndo = useCallback(() => {
    if (historyIndex <= 0) return;
    const prevIdx = historyIndex - 1;
    const snap = history[prevIdx];
    if (snap) {
      restoreHistoryAt(snap, prevIdx);
    }
  }, [history, historyIndex, restoreHistoryAt]);

  const handleRedo = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    const nextIdx = historyIndex + 1;
    const snap = history[nextIdx];
    if (snap) {
      restoreHistoryAt(snap, nextIdx);
    }
  }, [history, historyIndex, restoreHistoryAt]);

  // Initialize document when modal opens
  useEffect(() => {
    if (!isPhotopeaOpen) return;
    let cancelled = false;

    const init = async () => {
      setIsInitializing(true);
      setSelection(null);
      setCropRect(null);
      setHistory([]);
      setHistoryIndex(-1);
      setActiveAiCreation(null);
      setReturnedUpscaledAiWp(null);

      if (photopeaWallpaper?.url) {
        try {
          const img = await loadImageClean(photopeaWallpaper.url);
          if (cancelled) return;
          const w = Math.max(1, img.naturalWidth || photopeaWallpaper.width || 1920);
          const h = Math.max(1, img.naturalHeight || photopeaWallpaper.height || 1080);
          const baseCanvas = createOffscreenCanvas(w, h);
          const ctx = baseCanvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, w, h);

          const baseLayer: DesktopShopLayer = {
            id: generateLayerId(),
            name: photopeaWallpaper.title || (isStandalone ? 'Image Layer' : 'Wallpaper Layer'),
            type: 'raster',
            visible: true,
            locked: false,
            opacity: 100,
            blendMode: 'source-over',
            x: 0,
            y: 0,
            scaleX: 1,
            scaleY: 1,
            rotation: 0,
            canvas: baseCanvas,
            adjustments: { ...DEFAULT_ADJUSTMENTS },
          };

          const cleanSlug = (photopeaWallpaper.title || (isStandalone ? `${brandSlug}-artwork` : 'desktopshop-wallpaper'))
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '');

          setDocTitle(photopeaWallpaper.title || (isStandalone ? 'Untitled Artwork' : 'Wallpaper Studio'));
          setExportFilename(isStandalone ? (cleanSlug || `${brandSlug}-artwork`) : `${cleanSlug || 'mydesktop'}-desktopshop`);
          setDocWidth(w);
          setDocHeight(h);
          setResizeW(w);
          setResizeH(h);
          setLayers([baseLayer]);
          setActiveLayerId(baseLayer.id);
          originalCanvasRef.current = cloneCanvas(baseCanvas);
          setRenderRev((r) => r + 1);
          setTimeout(() => fitCanvasToViewport(w, h), 50);

          // Initial history entry
          const initSnap: HistorySnapshot = {
            id: `hist_init_${Date.now()}`,
            label: isStandalone ? 'Opened Image' : 'Opened Wallpaper',
            timestamp: Date.now(),
            width: w,
            height: h,
            activeLayerId: baseLayer.id,
            layers: [
              {
                id: baseLayer.id,
                name: baseLayer.name,
                type: 'raster',
                visible: true,
                locked: false,
                opacity: 100,
                blendMode: 'source-over',
                x: 0,
                y: 0,
                scaleX: 1,
                scaleY: 1,
                rotation: 0,
                adjustments: { ...DEFAULT_ADJUSTMENTS },
                imageDataUrl: baseCanvas.toDataURL('image/png'),
                canvasWidth: w,
                canvasHeight: h,
              },
            ],
          };
          setHistory([initSnap]);
          setHistoryIndex(0);
          setSavedHistoryId(initSnap.id);
          setHasUncommittedChanges(false);
          skipBeforeUnloadRef.current = false;
        } catch (err) {
          if (cancelled) return;
          showToastRef.current({
            type: 'error',
            title: 'Could Not Load Wallpaper',
            message: 'Opened a blank 1920×1080 canvas instead. You can drag & drop any image or PSD.',
          });
          createBlankDoc(1920, 1080, 'dark', 'Untitled Canvas');
        } finally {
          if (!cancelled) setIsInitializing(false);
        }
      } else {
        createBlankDoc(1920, 1080, 'dark', 'Untitled Artwork');
        setIsInitializing(false);
      }
    };

    const createBlankDoc = (
      w: number,
      h: number,
      bg: 'transparent' | 'dark' | 'white',
      title: string
    ) => {
      const c = createOffscreenCanvas(w, h);
      const ctx = c.getContext('2d');
      if (ctx && bg !== 'transparent') {
        if (bg === 'dark') {
          const grad = ctx.createLinearGradient(0, 0, w, h);
          grad.addColorStop(0, '#0B1224');
          grad.addColorStop(1, '#162447');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);
        } else {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
        }
      }
      const bgLayer: DesktopShopLayer = {
        id: generateLayerId(),
        name: bg === 'transparent' ? 'Layer 1' : 'Background',
        type: 'raster',
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: 'source-over',
        x: 0,
        y: 0,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        canvas: c,
        adjustments: { ...DEFAULT_ADJUSTMENTS },
      };
      setDocTitle(title);
      setExportFilename(isStandalone ? `${brandSlug}-artwork` : 'desktopshop-artwork');
      setDocWidth(w);
      setDocHeight(h);
      setResizeW(w);
      setResizeH(h);
      setLayers([bgLayer]);
      setActiveLayerId(bgLayer.id);
      originalCanvasRef.current = cloneCanvas(c);
      setRenderRev((r) => r + 1);
      setTimeout(() => fitCanvasToViewport(w, h), 50);

      const snap: HistorySnapshot = {
        id: `hist_blank_${Date.now()}`,
        label: 'New Document',
        timestamp: Date.now(),
        width: w,
        height: h,
        activeLayerId: bgLayer.id,
        layers: [
          {
            id: bgLayer.id,
            name: bgLayer.name,
            type: 'raster',
            visible: true,
            locked: false,
            opacity: 100,
            blendMode: 'source-over',
            x: 0,
            y: 0,
            scaleX: 1,
            scaleY: 1,
            rotation: 0,
            adjustments: { ...DEFAULT_ADJUSTMENTS },
            imageDataUrl: c.toDataURL('image/png'),
            canvasWidth: w,
            canvasHeight: h,
          },
        ],
      };
      setHistory([snap]);
      setHistoryIndex(0);
      setSavedHistoryId(snap.id);
      setHasUncommittedChanges(false);
      skipBeforeUnloadRef.current = false;
    };

    init();
    return () => {
      cancelled = true;
    };
  }, [isPhotopeaOpen, photopeaWallpaper?.id, photopeaWallpaper?.url, fitCanvasToViewport]);

  // Monitor fullscreen state
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Re-composite display canvas whenever layers, dimensions, theme, checkerboard, channels, or rev changes
  useEffect(() => {
    const canvas = displayCanvasRef.current;
    if (!canvas || layers.length === 0) return;
    const renderLayers = editingTextLayerId
      ? layers.map((l) =>
          l.id === editingTextLayerId && (!l.textProps?.warp || l.textProps.warp === 'none')
            ? { ...l, visible: false }
            : l
        )
      : layers;
    compositeDocument(renderLayers, docWidth, docHeight, canvas, {
      drawCheckerboard: showCheckerboard,
      checkerboardTheme: studioTheme,
      channels: channelVis,
    });

    if (splitCompare && compareCanvasRef.current && originalCanvasRef.current) {
      const cc = compareCanvasRef.current;
      cc.width = docWidth;
      cc.height = docHeight;
      const cctx = cc.getContext('2d');
      if (cctx) {
        cctx.clearRect(0, 0, docWidth, docHeight);
        cctx.drawImage(originalCanvasRef.current, 0, 0, docWidth, docHeight);
      }
    }

    if (inspectorTab === 'info') {
      const clean = compositeDocument(layers, docWidth, docHeight);
      setHistogramData(computeHistogram(clean));
    }
  }, [layers, docWidth, docHeight, renderRev, studioTheme, inspectorTab, showCheckerboard, splitCompare, channelVis, editingTextLayerId]);

  // Track viewport container dimensions for Navigator mini-map
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const syncSize = () => {
      const r = vp.getBoundingClientRect();
      if (r.width > 40 && r.height > 40) {
        setViewportSize({ w: r.width, h: r.height });
      }
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(vp);
    return () => ro.disconnect();
  }, [isPhotopeaOpen, isInspectorOpen, desktopShopTab]);

  // Clean up blob snapshot URL on unmount
  useEffect(() => {
    return () => {
      if (liveSnapshotUrlRef.current && liveSnapshotUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(liveSnapshotUrlRef.current);
      }
    };
  }, []);

  // Composite active DesktopShop document into a fresh PNG Blob URL for companion studios
  const refreshLiveSnapshot = useCallback(
    async (targetLayers: DesktopShopLayer[], w: number, h: number) => {
      if (targetLayers.length === 0) return '';
      try {
        const flat = compositeDocument(targetLayers, w, h);
        const blob = await new Promise<Blob | null>((res) => flat.toBlob(res, 'image/png'));
        if (!blob) return '';
        const url = URL.createObjectURL(blob);
        if (liveSnapshotUrlRef.current && liveSnapshotUrlRef.current.startsWith('blob:')) {
          URL.revokeObjectURL(liveSnapshotUrlRef.current);
        }
        liveSnapshotUrlRef.current = url;
        setLiveSnapshotUrl(url);
        return url;
      } catch {
        return '';
      }
    },
    []
  );

  // Sync live canvas snapshot whenever entering AI Studio, Upscaler, Setup Sim, or Multi-Screen
  useEffect(() => {
    if (!isPhotopeaOpen) return;
    if (
      (desktopShopTab === 'ai' ||
        desktopShopTab === 'upscaler' ||
        desktopShopTab === 'simulator' ||
        desktopShopTab === 'multiscreen') &&
      layers.length > 0 &&
      snapshotRevisionRef.current !== renderRev
    ) {
      snapshotRevisionRef.current = renderRev;
      // Only encode a fresh PNG blob when the user actually edited the canvas or created a blank/imported doc.
      // For an untouched gallery wallpaper, photopeaWallpaper.url is already lossless and instantaneous.
      if (historyIndex > 0 || layers.length > 1 || !photopeaWallpaper?.url) {
        refreshLiveSnapshot(layers, docWidth, docHeight);
      }
    }
  }, [
    isPhotopeaOpen,
    desktopShopTab,
    layers,
    docWidth,
    docHeight,
    renderRev,
    historyIndex,
    photopeaWallpaper?.url,
    refreshLiveSnapshot,
  ]);

  // Fit editor viewport cleanly if DesktopShop originally opened on a non-editor tab
  useEffect(() => {
    if (isPhotopeaOpen && desktopShopTab === 'editor' && layers.length > 0 && !hasFittedEditorRef.current) {
      const t = setTimeout(() => fitCanvasToViewport(docWidth, docHeight), 40);
      return () => clearTimeout(t);
    }
  }, [isPhotopeaOpen, desktopShopTab, layers.length, docWidth, docHeight, fitCanvasToViewport]);

  // Live Wallpaper object representing the active multi-layer DesktopShop canvas
  const liveWallpaperSnapshot: Wallpaper | null = useMemo(() => {
    const url = liveSnapshotUrl || photopeaWallpaper?.url || '';
    if (!url) return null;
    const tier: Wallpaper['resolution_tier'] =
      docWidth >= 7000
        ? '8K'
        : docWidth >= 5000
        ? '5K'
        : docWidth >= 3400
        ? '4K'
        : docWidth >= 2400
        ? 'QHD'
        : docWidth >= 1800
        ? 'FHD'
        : 'HD';
    const ratio = docWidth / Math.max(1, docHeight);
    const orientation: Wallpaper['orientation'] =
      ratio >= 2.2
        ? 'Ultrawide'
        : Math.abs(ratio - 1) < 0.08
        ? 'Square'
        : ratio > 1
        ? 'Landscape'
        : 'Portrait';
    const base: Wallpaper = photopeaWallpaper || {
      id: 'desktopshop-live-canvas',
      title: docTitle || 'MyDesktop Studio Artwork',
      description: 'Live MyDesktop Studio canvas',
      url,
      thumbnail: url,
      original_filename: `${exportFilename || 'mydesktop-studio'}.png`,
      width: docWidth,
      height: docHeight,
      file_size: 0,
      file_size_formatted: 'Live Canvas',
      orientation,
      resolution_tier: tier,
      category_id: 'custom',
      category_path: ['MyDesktop Studio'],
      tags: ['mydesktop-studio'],
      uploader_id: 'desktopshop',
      uploader_name: 'MyDesktop Studio',
      uploader_avatar: '',
      uploader_role: 'creator',
      rating_avg: 5,
      rating_count: 1,
      favorites_count: 0,
      views: 0,
      is_nsfw: false,
      status: 'Approved',
      watermark_check: 'Clean',
      watermark_note: '',
      possible_duplicate: false,
      random_key: 0.5,
      created_at: new Date().toISOString(),
      dominant_colors: [fgColor],
    };
    return {
      ...base,
      title: docTitle || base.title,
      url,
      thumbnail: url,
      width: docWidth,
      height: docHeight,
      orientation,
      resolution_tier: tier,
    };
  }, [liveSnapshotUrl, photopeaWallpaper, docTitle, docWidth, docHeight, fgColor, exportFilename]);

  // Bridge: receive generated artwork from AI Studio directly into the Editor canvas/layers
  const handleReceiveFromAi = useCallback(
    async (imageUrl: string, title: string, mode: 'replace' | 'layer') => {
      setActiveAiCreation(null);
      try {
        const img = await loadImageClean(imageUrl);
        if (mode === 'replace') {
          const w = Math.max(1, img.naturalWidth || 1920);
          const h = Math.max(1, img.naturalHeight || 1080);
          const baseCanvas = createOffscreenCanvas(w, h);
          const ctx = baseCanvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, w, h);

          const baseLayer: DesktopShopLayer = {
            id: generateLayerId(),
            name: title || 'AI Artwork',
            type: 'raster',
            visible: true,
            locked: false,
            opacity: 100,
            blendMode: 'source-over',
            x: 0,
            y: 0,
            scaleX: 1,
            scaleY: 1,
            rotation: 0,
            canvas: baseCanvas,
            adjustments: { ...DEFAULT_ADJUSTMENTS },
          };

          const slug = (title || 'ai-artwork')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '');

          setDocTitle(title || 'AI Studio Artwork');
          setExportFilename(`${slug || 'ai-artwork'}-desktopshop`);
          setDocWidth(w);
          setDocHeight(h);
          setResizeW(w);
          setResizeH(h);
          setLayers([baseLayer]);
          setActiveLayerId(baseLayer.id);
          setSelection(null);
          setCropRect(null);
          hasFittedEditorRef.current = false;
          setRenderRev((r) => r + 1);
          pushHistory(`AI Studio: ${title || 'Artwork'}`, [baseLayer], w, h, baseLayer.id);
          setDesktopShopTab('editor');
          setTimeout(() => fitCanvasToViewport(w, h), 60);
          showToast({
            type: 'success',
            title: 'Loaded into Layer Editor',
            message: `Opened "${title}" (${w}×${h}) on the active canvas.`,
          });
        } else {
          const c = createOffscreenCanvas(docWidth, docHeight);
          const ctx = c.getContext('2d');
          if (ctx) {
            const scale = Math.min(docWidth / img.naturalWidth, docHeight / img.naturalHeight);
            const dw = img.naturalWidth * scale;
            const dh = img.naturalHeight * scale;
            ctx.drawImage(img, (docWidth - dw) / 2, (docHeight - dh) / 2, dw, dh);
          }
          const newLayer: DesktopShopLayer = {
            id: generateLayerId(),
            name: title || 'AI Layer',
            type: 'raster',
            visible: true,
            locked: false,
            opacity: 100,
            blendMode: 'source-over',
            x: 0,
            y: 0,
            scaleX: 1,
            scaleY: 1,
            rotation: 0,
            canvas: c,
            adjustments: { ...DEFAULT_ADJUSTMENTS },
          };
          const next = [newLayer, ...layers];
          setLayers(next);
          setActiveLayerId(newLayer.id);
          setRenderRev((r) => r + 1);
          pushHistory(`AI Layer: ${title || 'Artwork'}`, next, docWidth, docHeight, newLayer.id);
          setDesktopShopTab('editor');
          showToast({
            type: 'success',
            title: 'Added as New Layer',
            message: `Placed "${title}" on top of your layer stack.`,
          });
        }
      } catch {
        showToast({
          type: 'error',
          title: 'Could Not Transfer Artwork',
          message: 'Unable to load the AI image into the editor canvas.',
        });
      }
    },
    [docWidth, docHeight, layers, fitCanvasToViewport, pushHistory, setDesktopShopTab, showToast]
  );

  // Bridge: jump from AI Studio straight to Setup Sim / Multi-Screen / 4K Upscaler with generated wallpaper
  const handleSwitchFromAi = useCallback(
    async (tab: 'editor' | 'upscaler' | 'simulator' | 'multiscreen', wp?: Wallpaper) => {
      if (tab === 'upscaler') {
        if (wp?.id?.startsWith('wp-ai-')) {
          setActiveAiCreation(wp);
        } else {
          setActiveAiCreation(null);
        }
        setDesktopShopTab('upscaler');
        return;
      }

      if (wp?.url) {
        try {
          const img = await loadImageClean(wp.url);
          const w = Math.max(1, img.naturalWidth || wp.width || 1920);
          const h = Math.max(1, img.naturalHeight || wp.height || 1080);
          const baseCanvas = createOffscreenCanvas(w, h);
          const ctx = baseCanvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, w, h);

          const baseLayer: DesktopShopLayer = {
            id: generateLayerId(),
            name: wp.title || 'AI Artwork',
            type: 'raster',
            visible: true,
            locked: false,
            opacity: 100,
            blendMode: 'source-over',
            x: 0,
            y: 0,
            scaleX: 1,
            scaleY: 1,
            rotation: 0,
            canvas: baseCanvas,
            adjustments: { ...DEFAULT_ADJUSTMENTS },
          };

          setDocTitle(wp.title || 'AI Studio Artwork');
          setDocWidth(w);
          setDocHeight(h);
          setResizeW(w);
          setResizeH(h);
          setLayers([baseLayer]);
          setActiveLayerId(baseLayer.id);
          setSelection(null);
          setCropRect(null);
          hasFittedEditorRef.current = false;
          setRenderRev((r) => r + 1);
          pushHistory(`AI Studio: ${wp.title || 'Artwork'}`, [baseLayer], w, h, baseLayer.id);
          await refreshLiveSnapshot([baseLayer], w, h);
        } catch {
          // Fallback to tab switch even if CORS blocks canvas read
        }
      }
      setDesktopShopTab(tab);
    },
    [pushHistory, refreshLiveSnapshot, setDesktopShopTab]
  );

  // Bridge: return upscaled AI Studio creation straight back to AI Studio at its new resolution
  const handleReturnUpscaledToAi = useCallback(
    (updatedWp: Wallpaper) => {
      setActiveAiCreation(updatedWp);
      setReturnedUpscaledAiWp(updatedWp);
      setDesktopShopTab('ai');
    },
    [setDesktopShopTab]
  );

  // Bridge: apply super-sampled 4K/8K Upscaler output straight back onto the Editor canvas
  const handleApplyUpscaled = useCallback(
    async (blobUrl: string, width: number, height: number, title: string) => {
      setActiveAiCreation(null);
      try {
        const img = await loadImageElement(blobUrl);
        const w = Math.max(1, width || img.naturalWidth);
        const h = Math.max(1, height || img.naturalHeight);
        const baseCanvas = createOffscreenCanvas(w, h);
        const ctx = baseCanvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, w, h);

        const upscaledLayer: DesktopShopLayer = {
          id: generateLayerId(),
          name: `${title || docTitle} (${w}×${h})`,
          type: 'raster',
          visible: true,
          locked: false,
          opacity: 100,
          blendMode: 'source-over',
          x: 0,
          y: 0,
          scaleX: 1,
          scaleY: 1,
          rotation: 0,
          canvas: baseCanvas,
          adjustments: { ...DEFAULT_ADJUSTMENTS },
        };

        setDocWidth(w);
        setDocHeight(h);
        setResizeW(w);
        setResizeH(h);
        setLayers([upscaledLayer]);
        setActiveLayerId(upscaledLayer.id);
        setSelection(null);
        setCropRect(null);
        hasFittedEditorRef.current = false;
        setRenderRev((r) => r + 1);
        pushHistory(`4K Upscale (${w}×${h})`, [upscaledLayer], w, h, upscaledLayer.id);
        setDesktopShopTab('editor');
        setTimeout(() => fitCanvasToViewport(w, h), 60);
        showToast({
          type: 'success',
          title: 'Upscaled Canvas Applied',
          message: `Active document upgraded to ${w} × ${h} px in Layer Editor.`,
        });
      } catch {
        showToast({
          type: 'error',
          title: 'Could Not Apply Upscale',
          message: 'Use the Download button to save the upscaled PNG directly.',
        });
      }
    },
    [docTitle, fitCanvasToViewport, pushHistory, setDesktopShopTab, showToast]
  );

  // Layer helper mutators
  const updateActiveLayer = useCallback(
    (updater: (layer: DesktopShopLayer) => DesktopShopLayer, historyLabel?: string) => {
      setLayers((prev) => {
        const next = prev.map((l) => (l.id === activeLayerId ? updater(l) : l));
        if (historyLabel) {
          pushHistory(historyLabel, next, docWidth, docHeight, activeLayerId);
        } else {
          setHasUncommittedChanges(true);
        }
        return next;
      });
      setRenderRev((r) => r + 1);
    },
    [activeLayerId, docWidth, docHeight, pushHistory]
  );

  const addNewRasterLayer = useCallback(
    (name?: string) => {
      const c = createOffscreenCanvas(docWidth, docHeight);
      const newLayer: DesktopShopLayer = {
        id: generateLayerId(),
        name: name || `Layer ${layers.length + 1}`,
        type: 'raster',
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: 'source-over',
        x: 0,
        y: 0,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        canvas: c,
        adjustments: { ...DEFAULT_ADJUSTMENTS },
      };
      const next = [newLayer, ...layers];
      setLayers(next);
      setActiveLayerId(newLayer.id);
      setRenderRev((r) => r + 1);
      pushHistory(`Add ${newLayer.name}`, next, docWidth, docHeight, newLayer.id);
    },
    [docWidth, docHeight, layers, pushHistory]
  );

  const addFillLayer = useCallback(() => {
    const newLayer: DesktopShopLayer = {
      id: generateLayerId(),
      name: `Color Fill (${fgColor})`,
      type: 'fill',
      visible: true,
      locked: false,
      opacity: 60,
      blendMode: 'overlay',
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      canvas: createOffscreenCanvas(1, 1),
      adjustments: { ...DEFAULT_ADJUSTMENTS },
      fillColor: fgColor,
    };
    const next = [newLayer, ...layers];
    setLayers(next);
    setActiveLayerId(newLayer.id);
    setRenderRev((r) => r + 1);
    pushHistory('Add Color Fill Layer', next, docWidth, docHeight, newLayer.id);
  }, [fgColor, layers, docWidth, docHeight, pushHistory]);

  const duplicateActiveLayer = useCallback(() => {
    if (!activeLayer) return;
    const copy: DesktopShopLayer = {
      ...activeLayer,
      id: generateLayerId(),
      name: `${activeLayer.name} Copy`,
      x: activeLayer.x + 12,
      y: activeLayer.y + 12,
      canvas: cloneCanvas(activeLayer.canvas),
      adjustments: { ...activeLayer.adjustments },
      styles: cloneLayerStyles(activeLayer.styles),
      maskCanvas: activeLayer.maskCanvas ? cloneCanvas(activeLayer.maskCanvas) : undefined,
      textProps: activeLayer.textProps ? { ...activeLayer.textProps } : undefined,
      shapeProps: activeLayer.shapeProps ? { ...activeLayer.shapeProps } : undefined,
    };
    const idx = layers.findIndex((l) => l.id === activeLayer.id);
    const next = [...layers.slice(0, idx), copy, ...layers.slice(idx)];
    setLayers(next);
    setActiveLayerId(copy.id);
    setRenderRev((r) => r + 1);
    pushHistory('Duplicate Layer', next, docWidth, docHeight, copy.id);
  }, [activeLayer, layers, docWidth, docHeight, pushHistory]);

  const deleteLayer = useCallback(
    (id: string) => {
      if (layers.length <= 1) {
        showToast({
          type: 'info',
          title: 'Cannot Delete Last Layer',
          message: 'A document must have at least one layer.',
        });
        return;
      }
      const next = layers.filter((l) => l.id !== id);
      const nextActive = activeLayerId === id ? next[0].id : activeLayerId;
      setLayers(next);
      setActiveLayerId(nextActive);
      setRenderRev((r) => r + 1);
      pushHistory('Delete Layer', next, docWidth, docHeight, nextActive);
    },
    [layers, activeLayerId, docWidth, docHeight, pushHistory, showToast]
  );

  const moveLayerOrder = useCallback(
    (id: string, dir: -1 | 1) => {
      const idx = layers.findIndex((l) => l.id === id);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= layers.length) return;
      const next = [...layers];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      setLayers(next);
      setRenderRev((r) => r + 1);
      pushHistory('Reorder Layer', next, docWidth, docHeight, activeLayerId);
    },
    [layers, docWidth, docHeight, activeLayerId, pushHistory]
  );

  const mergeLayerDown = useCallback(() => {
    const idx = layers.findIndex((l) => l.id === activeLayerId);
    if (idx < 0 || idx >= layers.length - 1) return;
    const upper = layers[idx];
    const lower = layers[idx + 1];
    const mergedCanvas = compositeDocument([upper, lower], docWidth, docHeight);
    const merged: DesktopShopLayer = {
      id: lower.id,
      name: lower.name,
      type: 'raster',
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'source-over',
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      canvas: mergedCanvas,
      adjustments: { ...DEFAULT_ADJUSTMENTS },
    };
    const next = [...layers.slice(0, idx), merged, ...layers.slice(idx + 2)];
    setLayers(next);
    setActiveLayerId(merged.id);
    setRenderRev((r) => r + 1);
    pushHistory('Merge Down', next, docWidth, docHeight, merged.id);
  }, [layers, activeLayerId, docWidth, docHeight, pushHistory]);

  const flattenDocument = useCallback(() => {
    if (layers.length <= 1 && activeLayer?.type === 'raster' && !hasActiveAdjustments(activeLayer.adjustments)) {
      return;
    }
    const flatCanvas = compositeDocument(layers, docWidth, docHeight);
    const flatLayer: DesktopShopLayer = {
      id: generateLayerId(),
      name: 'Flattened Image',
      type: 'raster',
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'source-over',
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      canvas: flatCanvas,
      adjustments: { ...DEFAULT_ADJUSTMENTS },
    };
    setLayers([flatLayer]);
    setActiveLayerId(flatLayer.id);
    setRenderRev((r) => r + 1);
    pushHistory('Flatten Image', [flatLayer], docWidth, docHeight, flatLayer.id);
    showToast({ type: 'success', title: 'Image Flattened', message: 'All visible layers merged into one raster layer.' });
  }, [layers, activeLayer, docWidth, docHeight, pushHistory, showToast]);

  const rasterizeActiveLayer = useCallback(() => {
    if (!activeLayer) return;
    const baked = rasterizeLayer(activeLayer, docWidth, docHeight);
    updateActiveLayer(
      (l) => ({
        ...l,
        type: 'raster',
        canvas: baked,
        x: 0,
        y: 0,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        adjustments: { ...DEFAULT_ADJUSTMENTS },
        textProps: undefined,
        shapeProps: undefined,
        fillColor: undefined,
      }),
      'Rasterize / Bake Layer'
    );
  }, [activeLayer, docWidth, docHeight, updateActiveLayer]);

  // Destructive pixel filter runner (selection-aware)
  const runPixelFilter = useCallback(
    (name: string, fn: (canvas: HTMLCanvasElement) => void) => {
      if (!activeLayer || activeLayer.locked) return;
      const isRaster = activeLayer.type === 'raster';
      const base = isRaster
        ? cloneCanvas(activeLayer.canvas)
        : rasterizeLayer(activeLayer, docWidth, docHeight);
      applyFilterWithSelection(
        base,
        fn,
        selection,
        isRaster ? activeLayer.x : 0,
        isRaster ? activeLayer.y : 0
      );
      updateActiveLayer(
        (l) => ({
          ...l,
          type: 'raster',
          canvas: base,
          x: isRaster ? l.x : 0,
          y: isRaster ? l.y : 0,
          scaleX: isRaster ? l.scaleX : 1,
          scaleY: isRaster ? l.scaleY : 1,
          rotation: isRaster ? l.rotation : 0,
          textProps: undefined,
          shapeProps: undefined,
          fillColor: undefined,
        }),
        `Filter: ${name}`
      );
      showToast({ type: 'success', title: `${name} Applied`, message: `Updated "${activeLayer.name}".` });
      if (isRecordingMacro) {
        const slugMap: Record<string, string> = {
          'Auto Contrast': 'autoContrast',
          'Auto Tone': 'autoTone',
          'Auto Color': 'autoColor',
          Sharpen: 'sharpen',
          Desaturate: 'desaturate',
          Grayscale: 'desaturate',
          Sepia: 'sepia',
          'Invert Colors': 'invert',
          Invert: 'invert',
          'Median Denoise': 'denoise',
          'Edge Detect': 'edgeDetect',
        };
        const actionKey = slugMap[name] || (name.toLowerCase().includes('grain') ? 'filmGrain' : name.toLowerCase().includes('chromatic') ? 'chromatic' : name.toLowerCase().includes('glitch') ? 'glitch' : name.toLowerCase().includes('lens blur') ? 'lensBlur' : 'sharpen');
        setRecordedSteps((prev) => [
          ...prev,
          { id: `step_${Date.now()}_${prev.length}`, label: name, action: actionKey },
        ]);
      }
    },
    [activeLayer, docWidth, docHeight, selection, updateActiveLayer, showToast, isRecordingMacro]
  );

  // Layer Groups (Folders), Non-Destructive Adjustment Layers & Drag-and-Drop Reorder
  const addLayerGroup = useCallback(() => {
    const groupId = generateLayerId();
    const groupLayer: DesktopShopLayer = {
      id: groupId,
      name: `Group ${layers.filter((l) => l.type === 'group').length + 1}`,
      type: 'group',
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'source-over',
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      canvas: createOffscreenCanvas(1, 1),
      adjustments: { ...DEFAULT_ADJUSTMENTS },
      collapsed: false,
    };
    const next = [
      groupLayer,
      ...layers.map((l) => (l.id === activeLayerId && l.type !== 'group' ? { ...l, parentId: groupId } : l)),
    ];
    setLayers(next);
    setActiveLayerId(groupId);
    setRenderRev((r) => r + 1);
    pushHistory('New Layer Group', next, docWidth, docHeight, groupId);
  }, [layers, activeLayerId, docWidth, docHeight, pushHistory]);

  const toggleGroupCollapse = useCallback((groupId: string) => {
    setLayers((prev) =>
      prev.map((l) => (l.id === groupId ? { ...l, collapsed: !l.collapsed } : l))
    );
  }, []);

  const addAdjustmentLayer = useCallback(
    (kind: AdjustmentLayerKind) => {
      const meta = ADJUSTMENT_LAYER_META[kind];
      const adjLayer: DesktopShopLayer = {
        id: generateLayerId(),
        name: `${meta.label} Adj`,
        type: 'adjustment',
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: 'source-over',
        x: 0,
        y: 0,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        canvas: createOffscreenCanvas(1, 1),
        adjustments: { ...DEFAULT_ADJUSTMENTS },
        adjustmentKind: kind,
        adjustmentConfig: { ...meta.defaultConfig },
      };
      const idx = layers.findIndex((l) => l.id === activeLayerId);
      const next = [...layers];
      next.splice(Math.max(0, idx), 0, adjLayer);
      setLayers(next);
      setActiveLayerId(adjLayer.id);
      setShowAdjMenu(false);
      setRenderRev((r) => r + 1);
      pushHistory(`Add ${meta.label} Adjustment Layer`, next, docWidth, docHeight, adjLayer.id);
    },
    [layers, activeLayerId, docWidth, docHeight, pushHistory]
  );

  const handleDropLayerOn = useCallback(
    (targetId: string) => {
      if (!dragLayerId || dragLayerId === targetId) {
        setDragLayerId(null);
        setDropTargetLayerId(null);
        return;
      }
      const fromIdx = layers.findIndex((l) => l.id === dragLayerId);
      const toIdx = layers.findIndex((l) => l.id === targetId);
      if (fromIdx < 0 || toIdx < 0) return;

      const targetLayer = layers[toIdx];
      const dragged = { ...layers[fromIdx] };
      if (targetLayer.type === 'group' && dragged.type !== 'group') {
        dragged.parentId = targetLayer.id;
      } else {
        dragged.parentId = targetLayer.parentId;
      }

      const next = [...layers];
      next.splice(fromIdx, 1);
      const insertIdx = next.findIndex((l) => l.id === targetId);
      next.splice(targetLayer.type === 'group' ? insertIdx + 1 : insertIdx, 0, dragged);

      setLayers(next);
      setDragLayerId(null);
      setDropTargetLayerId(null);
      setRenderRev((r) => r + 1);
      pushHistory('Reorder Layer', next, docWidth, docHeight, dragged.id);
    },
    [dragLayerId, layers, docWidth, docHeight, pushHistory]
  );

  // Content-Aware Inpaint Fill
  const handleContentAwareFill = useCallback(() => {
    if (!selection || selection.w < 2 || selection.h < 2) {
      showToast({
        type: 'info',
        title: 'Selection Required',
        message: 'Select an area with Marquee, Lasso, Quick Select, or Magic Wand first.',
      });
      return;
    }
    if (!activeLayer || activeLayer.locked) return;
    const isRaster = activeLayer.type === 'raster';
    const base = isRaster ? cloneCanvas(activeLayer.canvas) : rasterizeLayer(activeLayer, docWidth, docHeight);
    const localSel: SelectionRect = {
      ...selection,
      x: selection.x - (isRaster ? activeLayer.x : 0),
      y: selection.y - (isRaster ? activeLayer.y : 0),
    };
    applyContentAwareFill(base, localSel);
    updateActiveLayer(
      (l) => ({
        ...l,
        type: 'raster',
        canvas: base,
        x: isRaster ? l.x : 0,
        y: isRaster ? l.y : 0,
      }),
      'Content-Aware Fill'
    );
    showToast({
      type: 'success',
      title: 'Content-Aware Fill Complete',
      message: 'Reconstructed selected region from surrounding pixels.',
    });
  }, [selection, activeLayer, docWidth, docHeight, updateActiveLayer, showToast]);

  // Saved Vector Path Actions
  const handleStrokeVectorPath = useCallback(
    (path: VectorPath) => {
      if (!activeLayer || activeLayer.locked) return;
      const isRaster = activeLayer.type === 'raster';
      const base = isRaster ? cloneCanvas(activeLayer.canvas) : rasterizeLayer(activeLayer, docWidth, docHeight);
      const localPath: VectorPath = {
        ...path,
        points: path.points.map((p) => ({
          x: p.x - (isRaster ? activeLayer.x : 0),
          y: p.y - (isRaster ? activeLayer.y : 0),
          inX: p.inX - (isRaster ? activeLayer.x : 0),
          inY: p.inY - (isRaster ? activeLayer.y : 0),
          outX: p.outX - (isRaster ? activeLayer.x : 0),
          outY: p.outY - (isRaster ? activeLayer.y : 0),
        })),
      };
      strokeVectorPathOnCanvas(base, localPath, fgColor, Math.max(2, Math.round(brushSize / 2)), brushOpacity);
      updateActiveLayer((l) => ({ ...l, type: 'raster', canvas: base }), `Stroke Path (${path.name})`);
    },
    [activeLayer, docWidth, docHeight, fgColor, brushSize, brushOpacity, updateActiveLayer]
  );

  const handleFillVectorPath = useCallback(
    (path: VectorPath) => {
      if (!activeLayer || activeLayer.locked) return;
      const isRaster = activeLayer.type === 'raster';
      const base = isRaster ? cloneCanvas(activeLayer.canvas) : rasterizeLayer(activeLayer, docWidth, docHeight);
      const localPath: VectorPath = {
        ...path,
        points: path.points.map((p) => ({
          x: p.x - (isRaster ? activeLayer.x : 0),
          y: p.y - (isRaster ? activeLayer.y : 0),
          inX: p.inX - (isRaster ? activeLayer.x : 0),
          inY: p.inY - (isRaster ? activeLayer.y : 0),
          outX: p.outX - (isRaster ? activeLayer.x : 0),
          outY: p.outY - (isRaster ? activeLayer.y : 0),
        })),
      };
      fillVectorPathOnCanvas(base, localPath, fgColor, brushOpacity);
      updateActiveLayer((l) => ({ ...l, type: 'raster', canvas: base }), `Fill Path (${path.name})`);
    },
    [activeLayer, docWidth, docHeight, fgColor, brushOpacity, updateActiveLayer]
  );

  const handleVectorPathToSelection = useCallback(
    (path: VectorPath) => {
      const sel = vectorPathToSelection(path, docWidth, docHeight);
      if (sel) {
        setSelection(sel);
        showToast({ type: 'success', title: 'Path Loaded as Selection', message: `Selected ${sel.w} × ${sel.h} px.` });
      }
    },
    [docWidth, docHeight, showToast]
  );

  const handleSaveActivePath = useCallback(() => {
    if (!activePathDraft || activePathDraft.points.length < 2) return;
    const saved: VectorPath = {
      ...activePathDraft,
      id: `path_${Date.now()}`,
      name: `Work Path ${paths.length + 1}`,
    };
    setPaths((prev) => [saved, ...prev]);
    setActivePathDraft(null);
    showToast({ type: 'success', title: 'Path Saved', message: `Saved "${saved.name}" to Studio > Paths.` });
  }, [activePathDraft, paths.length, showToast]);

  // Actions / Macro Recorder
  const toggleRecordMacro = useCallback(() => {
    if (!isRecordingMacro) {
      setRecordedSteps([]);
      setIsRecordingMacro(true);
      showToast({ type: 'info', title: 'Recording Action', message: 'Apply filters or adjustments, then click Stop to save.' });
    } else {
      setIsRecordingMacro(false);
      if (recordedSteps.length > 0) {
        const newMacro: StudioMacro = {
          id: `macro_${Date.now()}`,
          name: `Custom Action ${macros.filter((m) => !m.builtIn).length + 1}`,
          steps: recordedSteps,
        };
        setMacros((prev) => [newMacro, ...prev]);
        showToast({ type: 'success', title: 'Action Saved', message: `Saved "${newMacro.name}" (${recordedSteps.length} steps).` });
      }
      setRecordedSteps([]);
    }
  }, [isRecordingMacro, recordedSteps, macros, showToast]);

  const runStudioMacro = useCallback(
    (macro: StudioMacro) => {
      if (!activeLayer || activeLayer.locked) return;
      const isRaster = activeLayer.type === 'raster';
      const base = isRaster ? cloneCanvas(activeLayer.canvas) : rasterizeLayer(activeLayer, docWidth, docHeight);
      macro.steps.forEach((step) => {
        if (step.action === 'autoContrast') applyAutoContrastFilter(base);
        else if (step.action === 'autoTone') applyAutoToneFilter(base);
        else if (step.action === 'autoColor') applyAutoColorFilter(base);
        else if (step.action === 'sharpen') applySharpenFilter(base, 0.55);
        else if (step.action === 'desaturate') applyDesaturatePixelsFilter(base);
        else if (step.action === 'sepia') applySepiaPixelsFilter(base);
        else if (step.action === 'invert') applyInvertPixelsFilter(base);
        else if (step.action === 'denoise') applyMedianDenoiseFilter(base);
        else if (step.action === 'edgeDetect') applyEdgeDetectFilter(base);
        else if (step.action === 'filmGrain') applyFilmGrainFilter(base, 20);
        else if (step.action === 'lensBlur') applyLensBlurFilter(base, 6, 65);
        else if (step.action === 'chromatic') applyChromaticAberrationFilter(base, 9, 2);
        else if (step.action === 'glitch') applyGlitchScanlinesFilter(base, 26, 22);
        else if (step.action === 'highPass') applyHighPassFilter(base, 4);
      });
      updateActiveLayer((l) => ({ ...l, type: 'raster', canvas: base }), `Action: ${macro.name}`);
      showToast({ type: 'success', title: `Played "${macro.name}"`, message: `Executed ${macro.steps.length} steps.` });
    },
    [activeLayer, docWidth, docHeight, updateActiveLayer, showToast]
  );

  // Multi-Document Tab Helpers
  const buildCurrentTabState = useCallback(
    (): DocumentTabState => ({
      id: activeDocTabId,
      title: docTitle,
      width: docWidth,
      height: docHeight,
      layers,
      activeLayerId,
      history,
      historyIndex,
      zoom,
      pan,
      guides,
      paths,
      channels: channelVis,
      savedHistoryId,
      hasUncommittedChanges,
    }),
    [
      activeDocTabId,
      docTitle,
      docWidth,
      docHeight,
      layers,
      activeLayerId,
      history,
      historyIndex,
      zoom,
      pan,
      guides,
      paths,
      channelVis,
      savedHistoryId,
      hasUncommittedChanges,
    ]
  );

  const switchDocumentTab = useCallback(
    (targetId: string) => {
      if (targetId === activeDocTabId) return;
      const currentSnap = buildCurrentTabState();
      const targetTab = docTabs.find((t) => t.id === targetId);
      if (!targetTab) return;

      setDocTabs((prev) => {
        const exists = prev.some((t) => t.id === currentSnap.id);
        return exists ? prev.map((t) => (t.id === currentSnap.id ? currentSnap : t)) : [currentSnap, ...prev];
      });
      setActiveDocTabId(targetTab.id);
      setDocTitle(targetTab.title);
      setDocWidth(targetTab.width);
      setDocHeight(targetTab.height);
      setResizeW(targetTab.width);
      setResizeH(targetTab.height);
      setLayers(targetTab.layers);
      setActiveLayerId(targetTab.activeLayerId);
      setHistory(targetTab.history);
      setHistoryIndex(targetTab.historyIndex);
      setSavedHistoryId(targetTab.savedHistoryId ?? null);
      setHasUncommittedChanges(Boolean(targetTab.hasUncommittedChanges));
      setZoom(targetTab.zoom);
      setPan(targetTab.pan);
      setGuides(targetTab.guides);
      setPaths(targetTab.paths);
      setChannelVis(targetTab.channels);
      setSelection(null);
      setActivePathDraft(null);
      setPolyDraft(null);
      setMeasureLine(null);
      setRenderRev((r) => r + 1);
    },
    [activeDocTabId, buildCurrentTabState, docTabs]
  );

  const createBlankDocumentTab = useCallback(() => {
    const currentSnap = buildCurrentTabState();
    const tabId = `doc_${Date.now()}`;
    const w = 1920;
    const h = 1080;
    const canvas = createOffscreenCanvas(w, h);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, w, h);
    }
    const baseLayer: DesktopShopLayer = {
      id: generateLayerId(),
      name: 'Background',
      type: 'raster',
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'source-over',
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      canvas,
      adjustments: { ...DEFAULT_ADJUSTMENTS },
    };
    const newTab: DocumentTabState = {
      id: tabId,
      title: `Canvas ${Math.max(2, docTabs.length + 1)}`,
      width: w,
      height: h,
      layers: [baseLayer],
      activeLayerId: baseLayer.id,
      history: [],
      historyIndex: -1,
      savedHistoryId: null,
      hasUncommittedChanges: false,
      zoom: 0.45,
      pan: { x: 0, y: 0 },
      guides: [],
      paths: [],
      channels: { r: true, g: true, b: true },
    };
    setDocTabs((prev) => {
      const base = prev.length === 0 ? [currentSnap] : prev.map((t) => (t.id === currentSnap.id ? currentSnap : t));
      return [...base, newTab];
    });
    setActiveDocTabId(tabId);
    setDocTitle(newTab.title);
    setDocWidth(w);
    setDocHeight(h);
    setResizeW(w);
    setResizeH(h);
    setLayers([baseLayer]);
    setActiveLayerId(baseLayer.id);
    setHistory([]);
    setHistoryIndex(-1);
    setSavedHistoryId(null);
    setHasUncommittedChanges(false);
    setGuides([]);
    setPaths([]);
    setChannelVis({ r: true, g: true, b: true });
    setSelection(null);
    setRenderRev((r) => r + 1);
    setTimeout(() => fitCanvasToViewport(w, h), 30);
  }, [buildCurrentTabState, docTabs.length, fitCanvasToViewport]);

  const duplicateCurrentDocumentTab = useCallback(() => {
    const currentSnap = buildCurrentTabState();
    const tabId = `doc_${Date.now()}`;
    const clonedLayers = layers.map((l) => ({
      ...l,
      id: generateLayerId(),
      canvas: cloneCanvas(l.canvas),
      maskCanvas: l.maskCanvas ? cloneCanvas(l.maskCanvas) : undefined,
      adjustments: { ...l.adjustments },
      styles: cloneLayerStyles(l.styles),
      textProps: l.textProps ? { ...l.textProps } : undefined,
      shapeProps: l.shapeProps ? { ...l.shapeProps } : undefined,
      adjustmentConfig: l.adjustmentConfig ? { ...l.adjustmentConfig } : undefined,
    }));
    const newTab: DocumentTabState = {
      ...currentSnap,
      id: tabId,
      title: `${docTitle} Copy`,
      layers: clonedLayers,
      activeLayerId: clonedLayers[0]?.id || '',
      history: [],
      historyIndex: -1,
      savedHistoryId: null,
      hasUncommittedChanges: true,
    };
    setDocTabs((prev) => {
      const base = prev.length === 0 ? [currentSnap] : prev.map((t) => (t.id === currentSnap.id ? currentSnap : t));
      return [...base, newTab];
    });
    setActiveDocTabId(tabId);
    setDocTitle(newTab.title);
    setLayers(clonedLayers);
    setActiveLayerId(newTab.activeLayerId);
    setHistory([]);
    setHistoryIndex(-1);
    setSavedHistoryId(null);
    setHasUncommittedChanges(true);
    setRenderRev((r) => r + 1);
  }, [buildCurrentTabState, layers, docTitle]);

  const performCloseDocumentTab = useCallback(
    (tabId: string) => {
      const all = docTabs.length === 0 ? [buildCurrentTabState()] : docTabs;
      if (all.length <= 1) return;
      const remaining = all.filter((t) => t.id !== tabId);
      setDocTabs(remaining);
      if (tabId === activeDocTabId && remaining[0]) {
        const next = remaining[0];
        setActiveDocTabId(next.id);
        setDocTitle(next.title);
        setDocWidth(next.width);
        setDocHeight(next.height);
        setLayers(next.layers);
        setActiveLayerId(next.activeLayerId);
        setHistory(next.history);
        setHistoryIndex(next.historyIndex);
        setSavedHistoryId(next.savedHistoryId ?? null);
        setHasUncommittedChanges(Boolean(next.hasUncommittedChanges));
        setZoom(next.zoom);
        setPan(next.pan);
        setGuides(next.guides);
        setPaths(next.paths);
        setChannelVis(next.channels);
        setRenderRev((r) => r + 1);
      }
    },
    [docTabs, activeDocTabId, buildCurrentTabState]
  );

  const closeDocumentTab = useCallback(
    (tabId: string) => {
      const all = docTabs.length === 0 ? [buildCurrentTabState()] : docTabs;
      if (all.length <= 1) return;
      const target = all.find((t) => t.id === tabId);
      if (!target) return;
      if (!isDocumentTabDirty(target)) {
        performCloseDocumentTab(tabId);
        return;
      }
      if (tabId !== activeDocTabId) {
        switchDocumentTab(tabId);
      }
      setUnsavedPrompt({
        fileName: target.title || 'Untitled Artwork',
        actionDescription: `closing "${target.title || 'Untitled Artwork'}"`,
        onDiscard: () => performCloseDocumentTab(tabId),
      });
    },
    [docTabs, activeDocTabId, buildCurrentTabState, isDocumentTabDirty, performCloseDocumentTab, switchDocumentTab]
  );

  // Arrange layer order: front / forward / backward / back
  const handleArrangeLayer = useCallback(
    (target: 'front' | 'forward' | 'backward' | 'back') => {
      const idx = layers.findIndex((l) => l.id === activeLayerId);
      if (idx < 0 || layers.length <= 1) return;
      const next = [...layers];
      const [moved] = next.splice(idx, 1);
      if (target === 'front') {
        if (idx === 0) return;
        next.unshift(moved);
      } else if (target === 'forward') {
        if (idx === 0) return;
        next.splice(idx - 1, 0, moved);
      } else if (target === 'backward') {
        if (idx === layers.length - 1) return;
        next.splice(idx + 1, 0, moved);
      } else {
        if (idx === layers.length - 1) return;
        next.push(moved);
      }
      setLayers(next);
      setRenderRev((r) => r + 1);
      pushHistory(`Arrange Layer (${target})`, next, docWidth, docHeight, activeLayerId);
    },
    [layers, activeLayerId, docWidth, docHeight, pushHistory]
  );

  // Merge all visible layers into one (keeping hidden layers untouched)
  const handleMergeVisible = useCallback(() => {
    const visibleLayers = layers.filter((l) => l.visible);
    if (visibleLayers.length < 2) return;
    const mergedCanvas = compositeDocument(visibleLayers, docWidth, docHeight);
    const merged: DesktopShopLayer = {
      id: generateLayerId(),
      name: 'Merged Visible',
      type: 'raster',
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'source-over',
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      canvas: mergedCanvas,
      adjustments: { ...DEFAULT_ADJUSTMENTS },
    };
    const hiddenLayers = layers.filter((l) => !l.visible);
    const next = [merged, ...hiddenLayers];
    setLayers(next);
    setActiveLayerId(merged.id);
    setRenderRev((r) => r + 1);
    pushHistory('Merge Visible', next, docWidth, docHeight, merged.id);
    showToast({ type: 'success', title: 'Merged Visible Layers', message: `Combined ${visibleLayers.length} visible layers.` });
  }, [layers, docWidth, docHeight, pushHistory, showToast]);

  // Stamp Visible to New Top Layer (non-destructive composite snapshot)
  const handleStampVisible = useCallback(() => {
    if (layers.length === 0) return;
    const stampedCanvas = compositeDocument(layers, docWidth, docHeight);
    const stamped: DesktopShopLayer = {
      id: generateLayerId(),
      name: 'Stamped Composite',
      type: 'raster',
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'source-over',
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      canvas: stampedCanvas,
      adjustments: { ...DEFAULT_ADJUSTMENTS },
    };
    const next = [stamped, ...layers];
    setLayers(next);
    setActiveLayerId(stamped.id);
    setRenderRev((r) => r + 1);
    pushHistory('Stamp Visible', next, docWidth, docHeight, stamped.id);
    showToast({ type: 'success', title: 'Stamped Visible', message: 'Created a composite snapshot layer on top.' });
  }, [layers, docWidth, docHeight, pushHistory, showToast]);

  // Hit-test visible unlocked text layers at document coordinates (top-to-bottom)
  const findTextLayerAtPoint = useCallback(
    (docX: number, docY: number, candidateLayers: DesktopShopLayer[] = layers): DesktopShopLayer | null => {
      const measureCanvas = document.createElement('canvas');
      const mctx = measureCanvas.getContext('2d');
      const pad = Math.max(10, 14 / Math.max(0.15, zoom));
      for (const layer of candidateLayers) {
        if (!layer.visible || layer.locked || layer.type !== 'text' || !layer.textProps) continue;
        const tp = layer.textProps;
        const lines = (tp.text || ' ').split('\n');
        const lineHeight = tp.fontSize * (tp.lineHeight || 1.2);
        let maxW = tp.fontSize * 0.8;
        if (mctx) {
          mctx.font = `${tp.italic ? 'italic ' : ''}${tp.fontWeight} ${tp.fontSize}px "${tp.fontFamily}", sans-serif`;
          for (const line of lines) {
            const w = mctx.measureText(line || ' ').width + Math.max(0, line.length - 1) * (tp.letterSpacing || 0);
            if (w > maxW) maxW = w;
          }
        }
        const totalH = Math.max(tp.fontSize, lines.length * lineHeight);
        const sx = Math.abs(layer.scaleX || 1);
        const sy = Math.abs(layer.scaleY || 1);
        const scaledW = maxW * sx;
        const scaledH = totalH * sy;
        const left =
          tp.align === 'center'
            ? layer.x - scaledW / 2
            : tp.align === 'right'
            ? layer.x - scaledW
            : layer.x;
        const top = layer.y;
        if (docX >= left - pad && docX <= left + scaledW + pad && docY >= top - pad && docY <= top + scaledH + pad) {
          return layer;
        }
      }
      return null;
    },
    [layers, zoom]
  );

  // Commit or cancel live on-canvas text editing
  const commitTextEdit = useCallback(
    (overrideLayers?: DesktopShopLayer[]) => {
      if (!editingTextLayerId) return overrideLayers || layers;
      const targetId = editingTextLayerId;
      const orig = editingTextOrigRef.current;
      const sourceLayers = overrideLayers || layers;
      const target = sourceLayers.find((l) => l.id === targetId);
      setEditingTextLayerId(null);
      editingTextOrigRef.current = null;

      if (!target || target.type !== 'text' || !target.textProps) {
        return sourceLayers;
      }

      const rawText = target.textProps.text;
      if (rawText.trim().length === 0) {
        const cleaned = sourceLayers.filter((l) => l.id !== targetId);
        const fallbackId = cleaned[0]?.id || '';
        setLayers(cleaned);
        setActiveLayerId(fallbackId);
        setRenderRev((r) => r + 1);
        if (!orig?.isNew) {
          pushHistory('Delete Empty Text Layer', cleaned, docWidth, docHeight, fallbackId);
        }
        return cleaned;
      }

      const firstLine = rawText.split('\n').find((line) => line.trim().length > 0)?.trim() || 'Text Layer';
      const updated = sourceLayers.map((l) =>
        l.id === targetId ? { ...l, name: firstLine.slice(0, 24) } : l
      );
      setLayers(updated);
      setRenderRev((r) => r + 1);
      if (!orig || orig.isNew || orig.text !== rawText) {
        pushHistory(orig?.isNew ? 'Add Text Layer' : 'Edit Text', updated, docWidth, docHeight, targetId);
      }
      return updated;
    },
    [editingTextLayerId, layers, docWidth, docHeight, pushHistory]
  );

  const cancelTextEdit = useCallback(() => {
    if (!editingTextLayerId) return;
    const targetId = editingTextLayerId;
    const orig = editingTextOrigRef.current;
    setEditingTextLayerId(null);
    editingTextOrigRef.current = null;

    if (orig && orig.isNew) {
      const cleaned = layers.filter((l) => l.id !== targetId);
      setLayers(cleaned);
      setActiveLayerId(cleaned[0]?.id || '');
      setRenderRev((r) => r + 1);
      return;
    }

    if (orig) {
      const reverted = layers.map((l) =>
        l.id === targetId && l.textProps
          ? {
              ...l,
              name: orig.text.split('\n')[0]?.trim().slice(0, 24) || 'Text Layer',
              textProps: { ...l.textProps, text: orig.text },
            }
          : l
      );
      setLayers(reverted);
      setRenderRev((r) => r + 1);
    }
  }, [editingTextLayerId, layers]);

  // Auto-focus the on-canvas textarea whenever live text editing opens
  useEffect(() => {
    if (!editingTextLayerId) return;
    const raf = requestAnimationFrame(() => {
      const el = inlineTextAreaRef.current;
      if (el) {
        el.focus();
        const len = el.value.length;
        el.setSelectionRange(len, len);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [editingTextLayerId]);

  // Auto-commit active on-canvas text edit if the user switches away from the Type tool
  useEffect(() => {
    if (editingTextLayerId && activeTool !== 'text') {
      commitTextEdit();
    }
  }, [activeTool, editingTextLayerId, commitTextEdit]);

  // Quick add centered Text / Shape layers directly from Layer > New menu
  const handleAddCenteredTextLayer = useCallback(() => {
    const baseLayers = editingTextLayerId ? commitTextEdit() : layers;
    const newTextLayer: DesktopShopLayer = {
      id: generateLayerId(),
      name: 'Text Layer',
      type: 'text',
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'source-over',
      x: Math.round(docWidth * 0.5),
      y: Math.round(docHeight * 0.5),
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      canvas: createOffscreenCanvas(1, 1),
      adjustments: { ...DEFAULT_ADJUSTMENTS },
      textProps: {
        text: '',
        fontFamily: textFont,
        fontSize: textSize,
        fontWeight: textWeight,
        color: fgColor,
        align: 'center',
        shadow: textShadow,
        italic: textItalic,
        letterSpacing: 0,
        lineHeight: 1.2,
        strokeColor: '#000000',
        strokeWidth: 0,
      },
    };
    const next = [newTextLayer, ...baseLayers];
    setLayers(next);
    setActiveLayerId(newTextLayer.id);
    setActiveTool('text');
    editingTextOrigRef.current = { id: newTextLayer.id, text: '', isNew: true };
    setEditingTextLayerId(newTextLayer.id);
    setRenderRev((r) => r + 1);
  }, [docWidth, docHeight, textFont, textSize, textWeight, textItalic, fgColor, textShadow, layers, editingTextLayerId, commitTextEdit]);

  const handleAddCenteredShapeLayer = useCallback(() => {
    const sw = Math.max(120, Math.round(docWidth * 0.25));
    const sh = Math.max(120, Math.round(docHeight * 0.25));
    const shapeLayer: DesktopShopLayer = {
      id: generateLayerId(),
      name: `${shapeKind.charAt(0).toUpperCase() + shapeKind.slice(1)} Shape`,
      type: 'shape',
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'source-over',
      x: Math.round((docWidth - sw) / 2),
      y: Math.round((docHeight - sh) / 2),
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      canvas: createOffscreenCanvas(1, 1),
      adjustments: { ...DEFAULT_ADJUSTMENTS },
      shapeProps: {
        kind: shapeKind,
        width: sw,
        height: sh,
        fill: fgColor,
        fillEnabled: shapeFillEnabled,
        stroke: bgColor,
        strokeWidth: shapeStrokeWidth,
        radius: 22,
      },
    };
    const next = [shapeLayer, ...layers];
    setLayers(next);
    setActiveLayerId(shapeLayer.id);
    setActiveTool('move');
    setRenderRev((r) => r + 1);
    pushHistory('New Shape Layer', next, docWidth, docHeight, shapeLayer.id);
  }, [docWidth, docHeight, shapeKind, fgColor, shapeFillEnabled, bgColor, shapeStrokeWidth, layers, pushHistory]);

  // Document-wide rotation / flip (Image > Image Rotation)
  const handleTransformDocument = useCallback(
    (op: 'cw' | 'ccw' | '180' | 'flipH' | 'flipV') => {
      if (layers.length === 0) return;
      const swapDims = op === 'cw' || op === 'ccw';
      const nw = swapDims ? docHeight : docWidth;
      const nh = swapDims ? docWidth : docHeight;

      const nextLayers = layers.map((layer) => {
        const baked = rasterizeLayer(layer, docWidth, docHeight);
        const transformed = transformCanvasGeometry(baked, op);
        return {
          ...layer,
          type: 'raster' as const,
          x: 0,
          y: 0,
          scaleX: 1,
          scaleY: 1,
          rotation: 0,
          canvas: transformed,
          adjustments: { ...DEFAULT_ADJUSTMENTS },
          textProps: undefined,
          shapeProps: undefined,
          fillColor: undefined,
        };
      });

      const labelMap: Record<typeof op, string> = {
        cw: 'Rotate Canvas 90° CW',
        ccw: 'Rotate Canvas 90° CCW',
        '180': 'Rotate Canvas 180°',
        flipH: 'Flip Canvas Horizontal',
        flipV: 'Flip Canvas Vertical',
      };

      setDocWidth(nw);
      setDocHeight(nh);
      setResizeW(nw);
      setResizeH(nh);
      setLayers(nextLayers);
      setSelection(null);
      setCropRect(null);
      setRenderRev((r) => r + 1);
      setTimeout(() => fitCanvasToViewport(nw, nh), 40);
      pushHistory(labelMap[op], nextLayers, nw, nh, activeLayerId);
      showToast({ type: 'success', title: labelMap[op], message: `Document updated (${nw} × ${nh} px).` });
    },
    [layers, docWidth, docHeight, activeLayerId, fitCanvasToViewport, pushHistory, showToast]
  );

  // Canvas Size with 9-point anchor + optional background extension fill
  const handleApplyCanvasSize = useCallback(
    (
      nwRaw: number,
      nhRaw: number,
      anchorX: CanvasAnchor,
      anchorY: CanvasAnchor,
      fillMode: CanvasFillMode
    ) => {
      const nw = Math.max(16, Math.min(8192, Math.round(nwRaw)));
      const nh = Math.max(16, Math.min(8192, Math.round(nhRaw)));
      if (nw === docWidth && nh === docHeight) return;

      const dx = computeAnchorOffset(docWidth, nw, anchorX);
      const dy = computeAnchorOffset(docHeight, nh, anchorY);

      const fillHex =
        fillMode === 'black'
          ? '#000000'
          : fillMode === 'white'
          ? '#FFFFFF'
          : fillMode === 'foreground'
          ? fgColor
          : fillMode === 'background'
          ? bgColor
          : null;

      const nextLayers = layers.map((layer, idx) => {
        const isBottom = idx === layers.length - 1;
        if (layer.type === 'raster') {
          const out = createOffscreenCanvas(nw, nh);
          const ctx = out.getContext('2d');
          if (ctx) {
            if (isBottom && fillHex) {
              ctx.fillStyle = fillHex;
              ctx.fillRect(0, 0, nw, nh);
            }
            ctx.drawImage(layer.canvas, layer.x + dx, layer.y + dy);
          }
          return { ...layer, x: 0, y: 0, canvas: out };
        }
        return { ...layer, x: layer.x + dx, y: layer.y + dy };
      });

      setDocWidth(nw);
      setDocHeight(nh);
      setResizeW(nw);
      setResizeH(nh);
      setLayers(nextLayers);
      setSelection(null);
      setCropRect(null);
      setRenderRev((r) => r + 1);
      setTimeout(() => fitCanvasToViewport(nw, nh), 40);
      pushHistory(`Canvas Size (${nw}×${nh})`, nextLayers, nw, nh, activeLayerId);
      showToast({ type: 'success', title: 'Canvas Resized', message: `New canvas bounds: ${nw} × ${nh} px.` });
    },
    [docWidth, docHeight, fgColor, bgColor, layers, activeLayerId, fitCanvasToViewport, pushHistory, showToast]
  );

  // Image > Trim Transparent Pixels
  const handleTrimTransparent = useCallback(() => {
    if (layers.length === 0) return;
    const flat = compositeDocument(layers, docWidth, docHeight);
    const bounds = computeTrimBounds(flat);
    if (!bounds) {
      showToast({ type: 'info', title: 'Nothing to Trim', message: 'Canvas has no visible opaque pixels.' });
      return;
    }
    if (bounds.x === 0 && bounds.y === 0 && bounds.w === docWidth && bounds.h === docHeight) {
      showToast({ type: 'info', title: 'Already Tightly Cropped', message: 'No transparent border margins were found.' });
      return;
    }
    const nextLayers = layers.map((layer) => {
      if (layer.type === 'raster') {
        const cropped = createOffscreenCanvas(bounds.w, bounds.h);
        const ctx = cropped.getContext('2d');
        ctx?.drawImage(layer.canvas, bounds.x - layer.x, bounds.y - layer.y, bounds.w, bounds.h, 0, 0, bounds.w, bounds.h);
        return { ...layer, x: 0, y: 0, canvas: cropped };
      }
      return { ...layer, x: layer.x - bounds.x, y: layer.y - bounds.y };
    });
    setDocWidth(bounds.w);
    setDocHeight(bounds.h);
    setResizeW(bounds.w);
    setResizeH(bounds.h);
    setLayers(nextLayers);
    setSelection(null);
    setCropRect(null);
    setRenderRev((r) => r + 1);
    setTimeout(() => fitCanvasToViewport(bounds.w, bounds.h), 40);
    pushHistory(`Trim Transparent (${bounds.w}×${bounds.h})`, nextLayers, bounds.w, bounds.h, activeLayerId);
    showToast({ type: 'success', title: 'Trimmed Transparent Margins', message: `Canvas trimmed to ${bounds.w} × ${bounds.h} px.` });
  }, [layers, docWidth, docHeight, activeLayerId, fitCanvasToViewport, pushHistory, showToast]);

  // Internal Clipboard: Copy / Copy Merged / Cut / Paste as New Layer / Layer via Copy
  const handleCopyRegion = useCallback(
    (merged: boolean, cut: boolean) => {
      if (layers.length === 0) return;
      if (!merged && !activeLayer) return;

      const source = merged
        ? compositeDocument(layers, docWidth, docHeight)
        : rasterizeLayer(activeLayer!, docWidth, docHeight);

      const copyCanvas = createOffscreenCanvas(docWidth, docHeight);
      const ctx = copyCanvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      if (selection && selection.w > 1 && selection.h > 1) {
        clipContextToSelection(ctx, selection, 0, 0, docWidth, docHeight);
      }
      ctx.drawImage(source, 0, 0);
      ctx.restore();

      clipboardBufferRef.current = {
        canvas: copyCanvas,
        name: merged ? 'Merged Copy' : `${activeLayer!.name} Copy`,
      };

      if (cut && !merged && activeLayer && !activeLayer.locked) {
        const base =
          activeLayer.type === 'raster'
            ? cloneCanvas(activeLayer.canvas)
            : rasterizeLayer(activeLayer, docWidth, docHeight);
        const bctx = base.getContext('2d');
        if (bctx) {
          bctx.save();
          if (selection && selection.w > 1 && selection.h > 1) {
            clipContextToSelection(
              bctx,
              selection,
              activeLayer.type === 'raster' ? activeLayer.x : 0,
              activeLayer.type === 'raster' ? activeLayer.y : 0,
              base.width,
              base.height
            );
          }
          bctx.clearRect(0, 0, base.width, base.height);
          bctx.restore();
        }
        updateActiveLayer(
          (l) => ({
            ...l,
            type: 'raster',
            canvas: base,
            textProps: undefined,
            shapeProps: undefined,
            fillColor: undefined,
          }),
          'Cut Selection'
        );
        showToast({ type: 'success', title: 'Cut to Clipboard', message: 'Press Ctrl+V to paste as a new layer.' });
      } else {
        showToast({
          type: 'success',
          title: merged ? 'Copied Merged Canvas' : 'Copied to Clipboard',
          message: 'Press Ctrl+V to paste as a new layer.',
        });
      }
    },
    [layers, activeLayer, docWidth, docHeight, selection, updateActiveLayer, showToast]
  );

  const handlePasteAsLayer = useCallback(() => {
    const clip = clipboardBufferRef.current;
    if (!clip) {
      showToast({ type: 'info', title: 'Clipboard Empty', message: 'Copy a selection or layer first (Ctrl+C).' });
      return;
    }
    const pasted: DesktopShopLayer = {
      id: generateLayerId(),
      name: clip.name || 'Pasted Layer',
      type: 'raster',
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'source-over',
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      canvas: cloneCanvas(clip.canvas),
      adjustments: { ...DEFAULT_ADJUSTMENTS },
    };
    const next = [pasted, ...layers];
    setLayers(next);
    setActiveLayerId(pasted.id);
    setRenderRev((r) => r + 1);
    pushHistory('Paste as New Layer', next, docWidth, docHeight, pasted.id);
  }, [layers, docWidth, docHeight, pushHistory, showToast]);

  const handleLayerViaCopy = useCallback(() => {
    if (!activeLayer) return;
    if (!selection || selection.w <= 1 || selection.h <= 1) {
      duplicateActiveLayer();
      return;
    }
    const src = rasterizeLayer(activeLayer, docWidth, docHeight);
    const out = createOffscreenCanvas(docWidth, docHeight);
    const ctx = out.getContext('2d');
    if (ctx) {
      ctx.save();
      clipContextToSelection(ctx, selection, 0, 0, docWidth, docHeight);
      ctx.drawImage(src, 0, 0);
      ctx.restore();
    }
    const newLayer: DesktopShopLayer = {
      id: generateLayerId(),
      name: `${activeLayer.name} (Selection)`,
      type: 'raster',
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'source-over',
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      canvas: out,
      adjustments: { ...DEFAULT_ADJUSTMENTS },
    };
    const idx = layers.findIndex((l) => l.id === activeLayer.id);
    const next = [...layers.slice(0, idx), newLayer, ...layers.slice(idx)];
    setLayers(next);
    setActiveLayerId(newLayer.id);
    setRenderRev((r) => r + 1);
    pushHistory('Layer via Copy', next, docWidth, docHeight, newLayer.id);
    showToast({ type: 'success', title: 'Layer via Copy', message: 'Selection duplicated onto a new layer.' });
  }, [activeLayer, selection, duplicateActiveLayer, docWidth, docHeight, layers, pushHistory, showToast]);

  // Fill / Stroke with custom color & opacity
  const handleApplyFillDialog = useCallback(
    (color: string, opacity: number) => {
      if (!activeLayer || activeLayer.locked) return;
      const isRaster = activeLayer.type === 'raster';
      const base = isRaster
        ? cloneCanvas(activeLayer.canvas)
        : rasterizeLayer(activeLayer, docWidth, docHeight);
      fillRegionOnCanvas(
        base,
        selection,
        isRaster ? activeLayer.x : 0,
        isRaster ? activeLayer.y : 0,
        color,
        opacity
      );
      updateActiveLayer(
        (l) => ({
          ...l,
          type: 'raster',
          canvas: base,
          textProps: undefined,
          shapeProps: undefined,
          fillColor: undefined,
        }),
        `Fill (${color})`
      );
    },
    [activeLayer, docWidth, docHeight, selection, updateActiveLayer]
  );

  const handleApplyStrokeDialog = useCallback(
    (color: string, width: number, position: 'inside' | 'center' | 'outside', opacity: number) => {
      if (!activeLayer || activeLayer.locked) return;
      const isRaster = activeLayer.type === 'raster';
      const base = isRaster
        ? cloneCanvas(activeLayer.canvas)
        : rasterizeLayer(activeLayer, docWidth, docHeight);
      strokeRegionOnCanvas(
        base,
        selection,
        isRaster ? activeLayer.x : 0,
        isRaster ? activeLayer.y : 0,
        color,
        width,
        position,
        opacity
      );
      updateActiveLayer(
        (l) => ({
          ...l,
          type: 'raster',
          canvas: base,
          textProps: undefined,
          shapeProps: undefined,
          fillColor: undefined,
        }),
        `Stroke (${width}px)`
      );
    },
    [activeLayer, docWidth, docHeight, selection, updateActiveLayer]
  );

  // Selection helpers: Select All, Inverse, Expand / Contract
  const handleSelectAll = useCallback(() => {
    setSelection({ x: 0, y: 0, w: docWidth, h: docHeight, shape: 'rect', inverted: false });
  }, [docWidth, docHeight]);

  const handleInvertSelection = useCallback(() => {
    if (!selection || selection.w <= 1 || selection.h <= 1) {
      handleSelectAll();
      return;
    }
    setSelection((prev) => {
      if (!prev) return null;
      const nextInv = !prev.inverted;
      return {
        ...prev,
        inverted: nextInv,
        outlineCanvas: prev.maskCanvas ? buildSelectionOutlineCanvas(prev.maskCanvas, nextInv) : undefined,
      };
    });
  }, [selection, handleSelectAll]);

  const handleModifySelection = useCallback(
    (delta: number) => {
      if (!selection || selection.w <= 1 || selection.h <= 1) return;
      const nx = Math.max(0, Math.min(docWidth - 4, selection.x - delta));
      const ny = Math.max(0, Math.min(docHeight - 4, selection.y - delta));
      const nw = Math.max(4, Math.min(docWidth - nx, selection.w + delta * 2));
      const nh = Math.max(4, Math.min(docHeight - ny, selection.h + delta * 2));
      setSelection({ ...selection, x: nx, y: ny, w: nw, h: nh });
    },
    [selection, docWidth, docHeight]
  );

  const handleFeatherSelection = useCallback(
    (radius: number) => {
      if (!selection || selection.w <= 1 || selection.h <= 1) return;
      const feathered = featherSelection(selection, docWidth, docHeight, radius);
      setSelection(feathered);
      showToast({ type: 'success', title: `Feathered Selection (${radius}px)`, message: 'Softened selection edges for smooth blending.' });
    },
    [selection, docWidth, docHeight, showToast]
  );

  // Remember picked color in Recent Colors list
  const pushRecentColor = useCallback((hex: string) => {
    const norm = hex.toUpperCase();
    setRecentColors((prev) => [norm, ...prev.filter((c) => c.toUpperCase() !== norm)].slice(0, 16));
  }, []);

  const selectFgColor = useCallback(
    (hex: string) => {
      setFgColor(hex);
      pushRecentColor(hex);
    },
    [pushRecentColor]
  );

  const selectBgColor = useCallback(
    (hex: string) => {
      setBgColor(hex);
      pushRecentColor(hex);
    },
    [pushRecentColor]
  );

  // Layer Mask Operations (Add Reveal-All, Hide-All, From Selection, Invert, Toggle, Delete)
  const handleAddLayerMask = useCallback(
    (mode: 'reveal' | 'hide' | 'selection') => {
      if (!activeLayer) return;
      const mask = createOffscreenCanvas(docWidth, docHeight);
      const mctx = mask.getContext('2d');
      if (mctx) {
        if (mode === 'reveal') {
          mctx.fillStyle = '#FFFFFF';
          mctx.fillRect(0, 0, docWidth, docHeight);
        } else if (mode === 'selection' && selection && selection.w > 1 && selection.h > 1) {
          const selMask = buildSelectionMaskCanvas(selection, docWidth, docHeight);
          mctx.drawImage(selMask, 0, 0);
        }
      }
      updateActiveLayer(
        (l) => ({ ...l, maskCanvas: mask, maskEnabled: true, maskInverted: false }),
        `Add Layer Mask (${mode})`
      );
      setEditingMaskLayerId(activeLayer.id);
      setActiveTool('brush');
      showToast({
        type: 'success',
        title: 'Layer Mask Added',
        message: 'Paint with Brush (White reveals, Black hides) or Eraser directly on the mask.',
      });
    },
    [activeLayer, docWidth, docHeight, selection, updateActiveLayer, showToast]
  );

  const handleDeleteLayerMask = useCallback(() => {
    if (!activeLayer?.maskCanvas) return;
    updateActiveLayer(
      (l) => ({ ...l, maskCanvas: undefined, maskEnabled: undefined, maskInverted: undefined }),
      'Delete Layer Mask'
    );
    setEditingMaskLayerId(null);
  }, [activeLayer, updateActiveLayer]);

  const handleToggleLayerMask = useCallback(() => {
    if (!activeLayer?.maskCanvas) return;
    updateActiveLayer(
      (l) => ({ ...l, maskEnabled: l.maskEnabled === false ? true : false }),
      'Toggle Layer Mask'
    );
  }, [activeLayer, updateActiveLayer]);

  const handleInvertLayerMask = useCallback(() => {
    if (!activeLayer?.maskCanvas) return;
    updateActiveLayer(
      (l) => ({ ...l, maskInverted: !l.maskInverted }),
      'Invert Layer Mask'
    );
  }, [activeLayer, updateActiveLayer]);

  const handleToggleClippingMask = useCallback(() => {
    if (!activeLayer) return;
    const idx = layers.findIndex((l) => l.id === activeLayer.id);
    if (idx < 0 || idx >= layers.length - 1) {
      showToast({ type: 'info', title: 'Base Layer Needed', message: 'Clipping Mask clips this layer to the layer directly below it.' });
      return;
    }
    updateActiveLayer((l) => ({ ...l, clippingMask: !l.clippingMask }), 'Toggle Clipping Mask');
  }, [activeLayer, layers, updateActiveLayer, showToast]);

  // Layer Alignment relative to Canvas or Selection
  const handleAlignLayer = useCallback(
    (dir: 'left' | 'centerH' | 'right' | 'top' | 'centerV' | 'bottom') => {
      if (!activeLayer || activeLayer.locked) return;
      const refX = selection && selection.w > 2 ? selection.x : 0;
      const refY = selection && selection.h > 2 ? selection.y : 0;
      const refW = selection && selection.w > 2 ? selection.w : docWidth;
      const refH = selection && selection.h > 2 ? selection.h : docHeight;

      const lw =
        activeLayer.type === 'raster'
          ? activeLayer.canvas.width * Math.abs(activeLayer.scaleX)
          : activeLayer.type === 'shape' && activeLayer.shapeProps
          ? Math.abs(activeLayer.shapeProps.width * activeLayer.scaleX)
          : activeLayer.type === 'text' && activeLayer.textProps
          ? activeLayer.textProps.text.length * activeLayer.textProps.fontSize * 0.55
          : docWidth;
      const lh =
        activeLayer.type === 'raster'
          ? activeLayer.canvas.height * Math.abs(activeLayer.scaleY)
          : activeLayer.type === 'shape' && activeLayer.shapeProps
          ? Math.abs(activeLayer.shapeProps.height * activeLayer.scaleY)
          : activeLayer.type === 'text' && activeLayer.textProps
          ? activeLayer.textProps.fontSize * 1.25
          : docHeight;

      updateActiveLayer((l) => {
        if (dir === 'left') return { ...l, x: Math.round(refX) };
        if (dir === 'centerH') return { ...l, x: Math.round(refX + (refW - lw) / 2) };
        if (dir === 'right') return { ...l, x: Math.round(refX + refW - lw) };
        if (dir === 'top') return { ...l, y: Math.round(refY) };
        if (dir === 'centerV') return { ...l, y: Math.round(refY + (refH - lh) / 2) };
        return { ...l, y: Math.round(refY + refH - lh) };
      }, `Align Layer (${dir})`);
    },
    [activeLayer, selection, docWidth, docHeight, updateActiveLayer]
  );

  // Interactive Free Transform (Ctrl+T) enter / commit / cancel
  const startFreeTransform = useCallback(() => {
    if (!activeLayer || activeLayer.locked) return;
    freeTransformOrigRef.current = {
      id: activeLayer.id,
      x: activeLayer.x,
      y: activeLayer.y,
      scaleX: activeLayer.scaleX,
      scaleY: activeLayer.scaleY,
      rotation: activeLayer.rotation,
    };
    setActiveTool('move');
    setIsFreeTransforming(true);
  }, [activeLayer]);

  const commitFreeTransform = useCallback(() => {
    setIsFreeTransforming(false);
    freeTransformOrigRef.current = null;
    pushHistory('Free Transform', layers, docWidth, docHeight, activeLayerId);
  }, [layers, docWidth, docHeight, activeLayerId, pushHistory]);

  const cancelFreeTransform = useCallback(() => {
    const orig = freeTransformOrigRef.current;
    if (orig) {
      setLayers((prev) =>
        prev.map((l) =>
          l.id === orig.id
            ? { ...l, x: orig.x, y: orig.y, scaleX: orig.scaleX, scaleY: orig.scaleY, rotation: orig.rotation }
            : l
        )
      );
      setRenderRev((r) => r + 1);
    }
    setIsFreeTransforming(false);
    freeTransformOrigRef.current = null;
  }, []);

  // Custom Guide Lines
  const handleAddGuide = useCallback(
    (orientation: 'h' | 'v', pos?: number) => {
      const p = pos ?? Math.round((orientation === 'h' ? docHeight : docWidth) / 2);
      setGuides((prev) => [
        ...prev,
        { id: `g_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, orientation, position: p },
      ]);
    },
    [docWidth, docHeight]
  );

  // Revert document to initial state (history[0])
  const handleRevertToOriginal = useCallback(() => {
    if (history.length > 0 && historyIndex > 0) {
      restoreHistoryAt(history[0], 0);
      showToast({ type: 'info', title: 'Reverted to Original', message: 'Restored the initial canvas snapshot.' });
    }
  }, [history, historyIndex, restoreHistoryAt, showToast]);

  // One-click Quick Export PNG
  const handleQuickExportPng = useCallback(async () => {
    if (layers.length === 0) return;
    try {
      const flat = compositeDocument(layers, docWidth, docHeight);
      const blob = await new Promise<Blob | null>((res) => flat.toBlob(res, 'image/png'));
      if (!blob) return;
      const safeName = (exportFilename || 'desktopshop-edit').replace(/[^a-z0-9._-]+/gi, '-');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeName}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 6000);
      markCurrentDocSaved();
      showToast({ type: 'success', title: 'Quick Exported PNG', message: `Saved ${safeName}.png (${docWidth}×${docHeight}).` });
    } catch {
      showToast({ type: 'error', title: 'Quick Export Failed', message: 'Please use File > Export As...' });
    }
  }, [layers, docWidth, docHeight, exportFilename, markCurrentDocSaved, showToast]);

  // Import local files (PNG, JPG, WebP, PSD)
  const handleImportFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files);
      if (list.length === 0) return;

      for (const file of list) {
        const lower = file.name.toLowerCase();
        if (lower.endsWith('.psd')) {
          try {
            const buf = await file.arrayBuffer();
            const parsed = importPsdBuffer(buf);
            setDocTitle(file.name.replace(/\.psd$/i, ''));
            setExportFilename(file.name.replace(/\.psd$/i, ''));
            setDocWidth(parsed.width);
            setDocHeight(parsed.height);
            setResizeW(parsed.width);
            setResizeH(parsed.height);
            setLayers(parsed.layers);
            setActiveLayerId(parsed.layers[0]?.id || '');
            setSelection(null);
            setCropRect(null);
            setRenderRev((r) => r + 1);
            setTimeout(() => fitCanvasToViewport(parsed.width, parsed.height), 40);
            pushHistory(
              `Imported PSD (${parsed.layers.length} layers)`,
              parsed.layers,
              parsed.width,
              parsed.height,
              parsed.layers[0]?.id || '',
              { resetAsSaved: !isCurrentDocDirty }
            );
            showToast({
              type: 'success',
              title: 'PSD Loaded',
              message: `Imported ${parsed.layers.length} layers (${parsed.width}×${parsed.height}).`,
            });
          } catch (err: any) {
            showToast({
              type: 'error',
              title: 'PSD Import Failed',
              message: err?.message || 'Could not parse this PSD file.',
            });
          }
          continue;
        }

        if (file.type.startsWith('image/')) {
          try {
            const objUrl = URL.createObjectURL(file);
            const img = await loadImageElement(objUrl);
            URL.revokeObjectURL(objUrl);

            const c = createOffscreenCanvas(docWidth, docHeight);
            const ctx = c.getContext('2d');
            if (ctx) {
              // Fit neatly inside current document preserving aspect ratio
              const scale = Math.min(docWidth / img.naturalWidth, docHeight / img.naturalHeight, 1);
              const dw = img.naturalWidth * scale;
              const dh = img.naturalHeight * scale;
              ctx.drawImage(img, (docWidth - dw) / 2, (docHeight - dh) / 2, dw, dh);
            }

            const newLayer: DesktopShopLayer = {
              id: generateLayerId(),
              name: file.name.replace(/\.[^.]+$/, ''),
              type: 'raster',
              visible: true,
              locked: false,
              opacity: 100,
              blendMode: 'source-over',
              x: 0,
              y: 0,
              scaleX: 1,
              scaleY: 1,
              rotation: 0,
              canvas: c,
              adjustments: { ...DEFAULT_ADJUSTMENTS },
            };
            const next = [newLayer, ...layers];
            setLayers(next);
            setActiveLayerId(newLayer.id);
            setRenderRev((r) => r + 1);
            pushHistory(`Import ${newLayer.name}`, next, docWidth, docHeight, newLayer.id);
            showToast({
              type: 'success',
              title: 'Image Placed as Layer',
              message: `Added "${newLayer.name}" onto the layer stack.`,
            });
          } catch {
            showToast({ type: 'error', title: 'Import Error', message: `Could not read ${file.name}.` });
          }
        }
      }
    },
    [docWidth, docHeight, layers, fitCanvasToViewport, pushHistory, showToast, isCurrentDocDirty]
  );

  // Create new document from modal (guarded if current canvas has unsaved changes)
  const applyCreateNewDoc = () => {
    const w = Math.max(64, Math.min(8192, Math.round(newDocW)));
    const h = Math.max(64, Math.min(8192, Math.round(newDocH)));
    const c = createOffscreenCanvas(w, h);
    const ctx = c.getContext('2d');
    if (ctx && newDocBg !== 'transparent') {
      ctx.fillStyle = newDocBg === 'dark' ? '#0B1224' : '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
    }
    const base: DesktopShopLayer = {
      id: generateLayerId(),
      name: newDocBg === 'transparent' ? 'Layer 1' : 'Background',
      type: 'raster',
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'source-over',
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      canvas: c,
      adjustments: { ...DEFAULT_ADJUSTMENTS },
    };
    const newSnap: HistorySnapshot = {
      id: `hist_new_${Date.now()}`,
      label: `New ${w}×${h} Canvas`,
      timestamp: Date.now(),
      width: w,
      height: h,
      activeLayerId: base.id,
      layers: [
        {
          id: base.id,
          name: base.name,
          type: 'raster',
          visible: true,
          locked: false,
          opacity: 100,
          blendMode: 'source-over',
          x: 0,
          y: 0,
          scaleX: 1,
          scaleY: 1,
          rotation: 0,
          adjustments: { ...DEFAULT_ADJUSTMENTS },
          imageDataUrl: c.toDataURL('image/png'),
          canvasWidth: w,
          canvasHeight: h,
        },
      ],
    };
    setDocTitle(`Canvas ${w}×${h}`);
    setExportFilename(isStandalone ? `${brandSlug}-${w}x${h}` : `desktopshop-${w}x${h}`);
    setDocWidth(w);
    setDocHeight(h);
    setResizeW(w);
    setResizeH(h);
    setLayers([base]);
    setActiveLayerId(base.id);
    setSelection(null);
    setCropRect(null);
    setIsNewDocModalOpen(false);
    setHistory([newSnap]);
    setHistoryIndex(0);
    setSavedHistoryId(newSnap.id);
    setHasUncommittedChanges(false);
    setRenderRev((r) => r + 1);
    setTimeout(() => fitCanvasToViewport(w, h), 40);
  };

  const handleCreateNewDoc = () => {
    if (!isCurrentDocDirty) {
      applyCreateNewDoc();
      return;
    }
    setIsNewDocModalOpen(false);
    setUnsavedPrompt({
      fileName: docTitle || 'Untitled Artwork',
      actionDescription: 'creating a new document',
      onDiscard: applyCreateNewDoc,
    });
  };

  // Apply Crop
  const applyCrop = useCallback(
    (rect: CropRect) => {
      const cx = Math.max(0, Math.round(rect.x));
      const cy = Math.max(0, Math.round(rect.y));
      const cw = Math.max(16, Math.min(docWidth - cx, Math.round(rect.w)));
      const ch = Math.max(16, Math.min(docHeight - cy, Math.round(rect.h)));

      const nextLayers = layers.map((layer) => {
        if (layer.type === 'raster') {
          const cropped = createOffscreenCanvas(cw, ch);
          const ctx = cropped.getContext('2d');
          ctx?.drawImage(layer.canvas, cx - layer.x, cy - layer.y, cw, ch, 0, 0, cw, ch);
          return { ...layer, x: 0, y: 0, canvas: cropped };
        }
        return { ...layer, x: layer.x - cx, y: layer.y - cy };
      });

      setDocWidth(cw);
      setDocHeight(ch);
      setResizeW(cw);
      setResizeH(ch);
      setLayers(nextLayers);
      setCropRect(null);
      setSelection(null);
      setActiveTool('move');
      setRenderRev((r) => r + 1);
      setTimeout(() => fitCanvasToViewport(cw, ch), 40);
      pushHistory(`Crop (${cw}×${ch})`, nextLayers, cw, ch, activeLayerId);
      showToast({ type: 'success', title: 'Canvas Cropped', message: `New dimensions: ${cw} × ${ch} px.` });
    },
    [docWidth, docHeight, layers, activeLayerId, fitCanvasToViewport, pushHistory, showToast]
  );

  // Resize entire image/document (reusable for Image > Image Size dialog & Info panel)
  const applyImageResizeDimensions = useCallback(
    (targetW: number, targetH: number) => {
      const nw = Math.max(16, Math.min(8192, Math.round(targetW)));
      const nh = Math.max(16, Math.min(8192, Math.round(targetH)));
      if (nw === docWidth && nh === docHeight) return;
      const sx = nw / docWidth;
      const sy = nh / docHeight;

      const nextLayers = layers.map((layer) => {
        if (layer.type === 'raster') {
          const resized = createOffscreenCanvas(nw, nh);
          const ctx = resized.getContext('2d');
          if (ctx) {
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(layer.canvas, 0, 0, nw, nh);
          }
          return { ...layer, x: Math.round(layer.x * sx), y: Math.round(layer.y * sy), canvas: resized };
        }
        if (layer.type === 'text' && layer.textProps) {
          return {
            ...layer,
            x: Math.round(layer.x * sx),
            y: Math.round(layer.y * sy),
            textProps: { ...layer.textProps, fontSize: Math.max(8, Math.round(layer.textProps.fontSize * ((sx + sy) / 2))) },
          };
        }
        if (layer.type === 'shape' && layer.shapeProps) {
          return {
            ...layer,
            x: Math.round(layer.x * sx),
            y: Math.round(layer.y * sy),
            shapeProps: {
              ...layer.shapeProps,
              width: Math.round(layer.shapeProps.width * sx),
              height: Math.round(layer.shapeProps.height * sy),
            },
          };
        }
        return layer;
      });

      setDocWidth(nw);
      setDocHeight(nh);
      setResizeW(nw);
      setResizeH(nh);
      setLayers(nextLayers);
      setSelection(null);
      setCropRect(null);
      setRenderRev((r) => r + 1);
      setTimeout(() => fitCanvasToViewport(nw, nh), 40);
      pushHistory(`Image Size (${nw}×${nh})`, nextLayers, nw, nh, activeLayerId);
      showToast({ type: 'success', title: 'Document Resized', message: `Scaled all layers to ${nw} × ${nh} px.` });
    },
    [docWidth, docHeight, layers, activeLayerId, fitCanvasToViewport, pushHistory, showToast]
  );

  const handleApplyResize = () => {
    applyImageResizeDimensions(resizeW, resizeH);
  };

  // Selection operations (Delete / Fill) — honors inverted, lasso, and Magic Wand/feathered mask selections
  const deleteSelectedPixels = useCallback(() => {
    if (!selection || !activeLayer || activeLayer.locked || activeLayer.type !== 'raster') return;
    const ctx = activeLayer.canvas.getContext('2d');
    if (!ctx) return;
    if (selection.maskCanvas) {
      const mask = buildSelectionMaskCanvas(selection, docWidth, docHeight);
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.drawImage(mask, -activeLayer.x, -activeLayer.y);
      ctx.restore();
    } else {
      ctx.save();
      clipContextToSelection(ctx, selection, activeLayer.x, activeLayer.y, activeLayer.canvas.width, activeLayer.canvas.height);
      ctx.clearRect(0, 0, activeLayer.canvas.width, activeLayer.canvas.height);
      ctx.restore();
    }
    setRenderRev((r) => r + 1);
    pushHistory('Clear Selection', layers, docWidth, docHeight, activeLayerId);
  }, [selection, activeLayer, layers, docWidth, docHeight, activeLayerId, pushHistory]);

  const fillSelection = useCallback(() => {
    if (!selection || !activeLayer || activeLayer.locked || activeLayer.type !== 'raster') return;
    fillRegionOnCanvas(activeLayer.canvas, selection, activeLayer.x, activeLayer.y, fgColor, 100);
    setRenderRev((r) => r + 1);
    pushHistory('Fill Selection', layers, docWidth, docHeight, activeLayerId);
  }, [selection, activeLayer, fgColor, layers, docWidth, docHeight, activeLayerId, pushHistory]);

  // Export document (PNG / JPG / WebP / Layered PSD)
  const handleExportDownload = useCallback(async () => {
    if (layers.length === 0) return;
    setIsExporting(true);
    try {
      const safeName = (exportFilename || 'desktopshop-edit').replace(/[^a-z0-9._-]+/gi, '-');
      let blob: Blob;
      let ext: string;

      if (exportFormat === 'psd') {
        blob = exportDocumentToPsdBlob(layers, docWidth, docHeight);
        ext = 'psd';
      } else {
        const flat = compositeDocument(layers, docWidth, docHeight);
        const mime =
          exportFormat === 'jpeg'
            ? 'image/jpeg'
            : exportFormat === 'webp'
            ? 'image/webp'
            : 'image/png';
        ext = exportFormat === 'jpeg' ? 'jpg' : exportFormat;
        blob = await new Promise<Blob>((resolve, reject) => {
          flat.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('Could not encode image'))),
            mime,
            exportQuality / 100
          );
        });
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeName}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 8000);

      setIsExportModalOpen(false);
      markCurrentDocSaved();
      showToast({
        type: 'success',
        title: `Exported ${ext.toUpperCase()}`,
        message: `Saved ${safeName}.${ext} (${docWidth}×${docHeight}) to your device.`,
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Export Failed',
        message: err?.message || 'Unable to generate file.',
      });
    } finally {
      setIsExporting(false);
    }
  }, [layers, docWidth, docHeight, exportFilename, exportFormat, exportQuality, markCurrentDocSaved, showToast]);

  // Save active document directly (PSD when multi-layer, PNG when flat) and proceed from Unsaved Changes modal
  const handleSaveAndContinueUnsaved = useCallback(async () => {
    if (!unsavedPrompt || layers.length === 0) return;
    setIsSavingBeforeContinue(true);
    try {
      const saveAsPsd = layers.length > 1 || layers.some((l) => l.type !== 'raster');
      const safeName = (exportFilename || docTitle || `${brandSlug}-artwork`).replace(/[^a-z0-9._-]+/gi, '-');
      let blob: Blob;
      let ext: string;

      if (saveAsPsd) {
        blob = exportDocumentToPsdBlob(layers, docWidth, docHeight);
        ext = 'psd';
      } else {
        const flat = compositeDocument(layers, docWidth, docHeight);
        blob = await new Promise<Blob>((resolve, reject) => {
          flat.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode image'))), 'image/png');
        });
        ext = 'png';
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeName}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 8000);

      markCurrentDocSaved();
      showToast({
        type: 'success',
        title: `Saved ${ext.toUpperCase()}`,
        message: `Saved ${safeName}.${ext} (${docWidth}×${docHeight}).`,
      });
      const nextAction = unsavedPrompt.onDiscard;
      setUnsavedPrompt(null);
      setTimeout(() => nextAction(), 180);
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Save Failed',
        message: err?.message || 'Could not save your artwork.',
      });
    } finally {
      setIsSavingBeforeContinue(false);
    }
  }, [unsavedPrompt, layers, exportFilename, docTitle, brandSlug, docWidth, docHeight, markCurrentDocSaved, showToast]);

  const handleCopyToClipboard = useCallback(async () => {
    try {
      const flat = compositeDocument(layers, docWidth, docHeight);
      const blob = await new Promise<Blob | null>((res) => flat.toBlob(res, 'image/png'));
      if (!blob || !navigator.clipboard || typeof ClipboardItem === 'undefined') {
        throw new Error('Clipboard image copy is not supported in this browser.');
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      showToast({
        type: 'success',
        title: 'Copied to Clipboard',
        message: 'Full-resolution PNG image is ready to paste.',
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Copy Unavailable',
        message: err?.message || 'Use Download instead.',
      });
    }
  }, [layers, docWidth, docHeight, showToast]);

  // Convert pointer event to document coordinates
  const screenToDoc = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = displayCanvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const rect = canvas.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * docWidth;
      const y = ((clientY - rect.top) / rect.height) * docHeight;
      return { x, y };
    },
    [docWidth, docHeight]
  );

  // Stamp brush/eraser segment cleanly (supports Layer Masks, Lock Alpha, Brush Dynamics & Symmetry Mirroring!)
  const paintStrokeSegment = useCallback(
    (
      layer: DesktopShopLayer,
      x0: number,
      y0: number,
      x1: number,
      y1: number,
      isEraser: boolean
    ) => {
      const isPaintingMask = editingMaskLayerId === layer.id && Boolean(layer.maskCanvas);
      const targetCanvas = isPaintingMask ? layer.maskCanvas! : layer.canvas;
      const ctx = targetCanvas.getContext('2d');
      if (!ctx) return;

      const ox = isPaintingMask ? 0 : layer.x;
      const oy = isPaintingMask ? 0 : layer.y;

      // Build mirrored symmetry coordinate pairs in document space
      const cx = docWidth / 2;
      const cy = docHeight / 2;
      const segs: [number, number, number, number][] = [[x0, y0, x1, y1]];
      if (brushDynamics.symmetry === 'horizontal' || brushDynamics.symmetry === 'quad') {
        segs.push([docWidth - x0, y0, docWidth - x1, y1]);
      }
      if (brushDynamics.symmetry === 'vertical' || brushDynamics.symmetry === 'quad') {
        segs.push([x0, docHeight - y0, x1, docHeight - y1]);
      }
      if (brushDynamics.symmetry === 'quad') {
        segs.push([docWidth - x0, docHeight - y0, docWidth - x1, docHeight - y1]);
      }
      if (brushDynamics.symmetry === 'radial') {
        const folds = 6;
        for (let f = 1; f < folds; f++) {
          const ang = (f * Math.PI * 2) / folds;
          const cos = Math.cos(ang);
          const sin = Math.sin(ang);
          const rx0 = cx + (x0 - cx) * cos - (y0 - cy) * sin;
          const ry0 = cy + (x0 - cx) * sin + (y0 - cy) * cos;
          const rx1 = cx + (x1 - cx) * cos - (y1 - cy) * sin;
          const ry1 = cy + (x1 - cx) * sin + (y1 - cy) * cos;
          segs.push([rx0, ry0, rx1, ry1]);
        }
      }

      ctx.save();
      if (!isPaintingMask && selection && selection.w > 1 && selection.h > 1 && !selection.maskCanvas) {
        clipContextToSelection(ctx, selection, layer.x, layer.y, targetCanvas.width, targetCanvas.height);
      }

      let strokeColor: string;
      if (isPaintingMask) {
        const clean = fgColor.replace('#', '');
        const r = parseInt(clean.slice(0, 2), 16) || 0;
        const g = parseInt(clean.slice(2, 4), 16) || 0;
        const b = parseInt(clean.slice(4, 6), 16) || 0;
        const isDark = (r + g + b) / 3 < 128;
        const hidePixels = isEraser || isDark;
        ctx.globalCompositeOperation = hidePixels ? 'destination-out' : 'source-over';
        strokeColor = hidePixels ? 'rgba(0,0,0,1)' : '#FFFFFF';
      } else {
        ctx.globalCompositeOperation = isEraser
          ? 'destination-out'
          : layer.lockAlpha
          ? 'source-atop'
          : 'source-over';
        strokeColor = isEraser ? 'rgba(0,0,0,1)' : fgColor;
      }

      const effAlpha = (brushOpacity / 100) * (brushDynamics.flow / 100);
      ctx.globalAlpha = Math.max(0.02, Math.min(1, effAlpha));
      ctx.strokeStyle = strokeColor;
      ctx.fillStyle = strokeColor;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const blurRadius = ((100 - brushHardness) / 100) * (brushSize * 0.45);
      if (blurRadius > 0.5) {
        ctx.shadowColor = strokeColor;
        ctx.shadowBlur = blurRadius;
      }

      const useDabs =
        brushDynamics.scatter > 0 || brushDynamics.sizeJitter > 0 || brushDynamics.spacing > 28;

      for (const [sx0, sy0, sx1, sy1] of segs) {
        const lx0 = sx0 - ox;
        const ly0 = sy0 - oy;
        const lx1 = sx1 - ox;
        const ly1 = sy1 - oy;

        if (!useDabs) {
          ctx.lineWidth = brushSize;
          ctx.beginPath();
          ctx.moveTo(lx0, ly0);
          ctx.lineTo(lx1, ly1);
          ctx.stroke();
        } else {
          const dist = Math.hypot(lx1 - lx0, ly1 - ly0);
          const stepPx = Math.max(2, (brushDynamics.spacing / 100) * brushSize);
          const steps = Math.max(1, Math.ceil(dist / stepPx));
          for (let s = 0; s <= steps; s++) {
            const t = steps === 0 ? 0 : s / steps;
            const scAmt = (brushDynamics.scatter / 100) * brushSize * 1.4;
            const jx = scAmt > 0 ? (Math.random() - 0.5) * 2 * scAmt : 0;
            const jy = scAmt > 0 ? (Math.random() - 0.5) * 2 * scAmt : 0;
            const sizeScale =
              brushDynamics.sizeJitter > 0
                ? Math.max(0.15, 1 - Math.random() * (brushDynamics.sizeJitter / 100))
                : 1;
            const rad = Math.max(1, (brushSize * sizeScale) / 2);
            ctx.beginPath();
            ctx.arc(lx0 + (lx1 - lx0) * t + jx, ly0 + (ly1 - ly0) * t + jy, rad, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    },
    [brushSize, brushHardness, brushOpacity, brushDynamics, docWidth, docHeight, fgColor, selection, editingMaskLayerId]
  );

  // Sample pixel color from composite canvas
  const samplePixelColor = useCallback(
    (docX: number, docY: number, setBg = false) => {
      const canvas = displayCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const px = Math.max(0, Math.min(docWidth - 1, Math.floor(docX)));
      const py = Math.max(0, Math.min(docHeight - 1, Math.floor(docY)));
      const d = ctx.getImageData(px, py, 1, 1).data;
      const hex = rgbToHex(d[0], d[1], d[2]);
      setSampledHex(hex);
      if (setBg) {
        selectBgColor(hex);
      } else {
        selectFgColor(hex);
      }
    },
    [docWidth, docHeight, selectBgColor, selectFgColor]
  );

  // Pointer handlers on viewport
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.button !== 1) return;
    if (isFreeTransforming) return;
    e.currentTarget.setPointerCapture(e.pointerId);

    const docPt = screenToDoc(e.clientX, e.clientY);
    const effectiveMode: ToolId | 'pan' =
      e.button === 1 || isSpaceHeld || activeTool === 'hand' ? 'pan' : activeTool;

    // Double-clicking a text layer with the Move tool jumps straight into live on-canvas editing
    if (effectiveMode === 'move' && e.detail >= 2) {
      const hitText = findTextLayerAtPoint(docPt.x, docPt.y);
      if (hitText && hitText.textProps) {
        setActiveTool('text');
        setActiveLayerId(hitText.id);
        editingTextOrigRef.current = { id: hitText.id, text: hitText.textProps.text, isNew: false };
        setEditingTextLayerId(hitText.id);
        return;
      }
    }

    // If a text layer is actively being edited and the user clicks outside with another tool, commit first
    if (editingTextLayerId && effectiveMode !== 'text' && effectiveMode !== 'pan') {
      commitTextEdit();
    }

    const ps = pointerStateRef.current;
    ps.active = true;
    ps.mode = effectiveMode;
    ps.startScreenX = e.clientX;
    ps.startScreenY = e.clientY;
    ps.startDocX = docPt.x;
    ps.startDocY = docPt.y;
    ps.lastDocX = docPt.x;
    ps.lastDocY = docPt.y;
    ps.origPanX = pan.x;
    ps.origPanY = pan.y;
    ps.origLayerX = activeLayer?.x || 0;
    ps.origLayerY = activeLayer?.y || 0;
    ps.didMutate = false;
    ps.gradientEnd = undefined;
    ps.shapeLayerId = undefined;

    if (effectiveMode === 'zoom') {
      const factor = e.altKey ? 0.78 : 1.28;
      setZoom((z) => Number(Math.max(0.08, Math.min(8, z * factor)).toFixed(3)));
      ps.active = false;
      return;
    }

    if (effectiveMode === 'eyedropper') {
      samplePixelColor(docPt.x, docPt.y, e.altKey);
      return;
    }

    if (effectiveMode === 'wand') {
      const targetSrc =
        activeLayer && activeLayer.type === 'raster'
          ? rasterizeLayer(activeLayer, docWidth, docHeight)
          : compositeDocument(layers, docWidth, docHeight);
      const sel = magicWandSelect(targetSrc, docPt.x, docPt.y, wandTolerance, wandContiguous);
      if (sel) {
        setSelection(sel);
        showToast({
          type: 'success',
          title: 'Magic Wand Selection',
          message: `Selected ${sel.w} × ${sel.h} px region (Tolerance ${wandTolerance}).`,
        });
      }
      ps.active = false;
      return;
    }

    if (effectiveMode === 'lasso') {
      setLassoDraft([{ x: docPt.x, y: docPt.y }]);
      return;
    }

    if (effectiveMode === 'polyLasso') {
      setPolyDraft((prev) => {
        if (!prev || prev.length === 0) return [{ x: docPt.x, y: docPt.y }];
        const first = prev[0];
        if (prev.length >= 3 && Math.hypot(docPt.x - first.x, docPt.y - first.y) < 14 / Math.max(0.2, zoom)) {
          const sel = createLassoSelection(prev, docWidth, docHeight);
          if (sel) setSelection(sel);
          return null;
        }
        return [...prev, { x: docPt.x, y: docPt.y }];
      });
      ps.active = false;
      return;
    }

    if (effectiveMode === 'quickSelect') {
      const targetSrc =
        activeLayer && activeLayer.type === 'raster'
          ? rasterizeLayer(activeLayer, docWidth, docHeight)
          : compositeDocument(layers, docWidth, docHeight);
      const nextSel = quickSelectAtPoint(
        targetSrc,
        docPt.x,
        docPt.y,
        Math.max(10, brushSize / 2),
        wandTolerance,
        selection,
        e.altKey
      );
      setSelection(nextSel);
      return;
    }

    if (effectiveMode === 'pen') {
      setActivePathDraft((prev) => {
        const base: VectorPath = prev || {
          id: `draft_${Date.now()}`,
          name: 'Work Path',
          points: [],
          closed: false,
        };
        if (
          base.points.length >= 3 &&
          Math.hypot(docPt.x - base.points[0].x, docPt.y - base.points[0].y) < 14 / Math.max(0.2, zoom)
        ) {
          return { ...base, closed: true };
        }
        return {
          ...base,
          points: [
            ...base.points,
            {
              x: docPt.x,
              y: docPt.y,
              inX: docPt.x,
              inY: docPt.y,
              outX: docPt.x,
              outY: docPt.y,
            },
          ],
        };
      });
      return;
    }

    if (effectiveMode === 'measure') {
      setMeasureLine({ x0: docPt.x, y0: docPt.y, x1: docPt.x, y1: docPt.y });
      return;
    }

    if (effectiveMode === 'clone') {
      if (e.altKey) {
        setCloneSource({ x: Math.round(docPt.x), y: Math.round(docPt.y) });
        cloneOffsetRef.current = null;
        showToast({
          type: 'info',
          title: 'Clone Source Set',
          message: `Anchor locked at X ${Math.round(docPt.x)}, Y ${Math.round(docPt.y)}. Paint anywhere to clone.`,
        });
        ps.active = false;
        return;
      }
      if (!activeLayer || activeLayer.locked) {
        ps.active = false;
        return;
      }
      if (activeLayer.type !== 'raster') {
        showToast({ type: 'info', title: 'Raster Layer Required', message: 'Rasterize or select a raster layer to use Clone Stamp.' });
        ps.active = false;
        return;
      }
      if (!cloneSource) {
        showToast({ type: 'info', title: 'Set Clone Source First', message: 'Hold Alt + Click on the image to set the clone sampling point.' });
        ps.active = false;
        return;
      }
      cloneSnapshotRef.current = cloneCanvas(activeLayer.canvas);
      if (!cloneAligned || !cloneOffsetRef.current) {
        cloneOffsetRef.current = {
          dx: cloneSource.x - docPt.x,
          dy: cloneSource.y - docPt.y,
        };
      }
      applyCloneStampSegment(
        activeLayer.canvas,
        cloneSnapshotRef.current,
        docPt.x - activeLayer.x,
        docPt.y - activeLayer.y,
        docPt.x - activeLayer.x,
        docPt.y - activeLayer.y,
        cloneOffsetRef.current.dx,
        cloneOffsetRef.current.dy,
        brushSize,
        brushHardness,
        brushOpacity,
        Boolean(activeLayer.lockAlpha)
      );
      ps.didMutate = true;
      setRenderRev((r) => r + 1);
      return;
    }

    if (effectiveMode === 'heal' || effectiveMode === 'dodge' || effectiveMode === 'blurBrush' || effectiveMode === 'smudge') {
      if (!activeLayer || activeLayer.locked) {
        ps.active = false;
        return;
      }
      if (activeLayer.type !== 'raster') {
        showToast({ type: 'info', title: 'Raster Layer Required', message: 'Select or rasterize a raster layer to use retouching brushes.' });
        ps.active = false;
        return;
      }
      const lx = docPt.x - activeLayer.x;
      const ly = docPt.y - activeLayer.y;
      if (effectiveMode === 'heal') {
        applySpotHealSegment(activeLayer.canvas, lx, ly, lx, ly, brushSize, healStrength);
      } else if (effectiveMode === 'dodge') {
        applyDodgeBurnSpongeSegment(activeLayer.canvas, lx, ly, lx, ly, dodgeMode, dodgeRange, brushSize, dodgeExposure);
      } else if (effectiveMode === 'blurBrush') {
        applyLocalBlurSharpenSegment(activeLayer.canvas, lx, ly, lx, ly, blurBrushMode, brushSize, blurBrushStrength);
      }
      ps.didMutate = true;
      setRenderRev((r) => r + 1);
      return;
    }

    if (effectiveMode === 'fill') {
      if (!activeLayer || activeLayer.locked) return;
      if (activeLayer.type !== 'raster') {
        showToast({ type: 'info', title: 'Raster Layer Required', message: 'Select or add a raster layer to use Paint Bucket.' });
        return;
      }
      const changed = floodFillCanvas(
        activeLayer.canvas,
        docPt.x - activeLayer.x,
        docPt.y - activeLayer.y,
        fgColor,
        fillTolerance
      );
      if (changed) {
        setRenderRev((r) => r + 1);
        pushHistory('Paint Bucket Fill', layers, docWidth, docHeight, activeLayerId);
      }
      ps.active = false;
      return;
    }

    if (effectiveMode === 'text') {
      // If currently typing on canvas, clicking outside commits the active text edit cleanly
      if (editingTextLayerId) {
        const committedLayers = commitTextEdit();
        const hitOther = findTextLayerAtPoint(docPt.x, docPt.y, committedLayers);
        if (hitOther && hitOther.id !== editingTextLayerId && hitOther.textProps) {
          setActiveLayerId(hitOther.id);
          editingTextOrigRef.current = { id: hitOther.id, text: hitOther.textProps.text, isNew: false };
          setEditingTextLayerId(hitOther.id);
        }
        ps.active = false;
        return;
      }

      // Clicking an existing text layer opens it for live in-place editing instead of duplicating
      const hitText = findTextLayerAtPoint(docPt.x, docPt.y);
      if (hitText && hitText.textProps) {
        setActiveLayerId(hitText.id);
        editingTextOrigRef.current = { id: hitText.id, text: hitText.textProps.text, isNew: false };
        setEditingTextLayerId(hitText.id);
        ps.active = false;
        return;
      }

      // Clicking empty canvas places a fresh blank text cursor ready to type immediately
      const newTextLayer: DesktopShopLayer = {
        id: generateLayerId(),
        name: 'Text Layer',
        type: 'text',
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: 'source-over',
        x: Math.round(docPt.x),
        y: Math.round(docPt.y),
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        canvas: createOffscreenCanvas(1, 1),
        adjustments: { ...DEFAULT_ADJUSTMENTS },
        textProps: {
          text: '',
          fontFamily: textFont,
          fontSize: textSize,
          fontWeight: textWeight,
          color: fgColor,
          align: 'left',
          shadow: textShadow,
          italic: textItalic,
          letterSpacing: 0,
          lineHeight: 1.2,
          strokeColor: '#000000',
          strokeWidth: 0,
        },
      };
      const next = [newTextLayer, ...layers];
      setLayers(next);
      setActiveLayerId(newTextLayer.id);
      editingTextOrigRef.current = { id: newTextLayer.id, text: '', isNew: true };
      setEditingTextLayerId(newTextLayer.id);
      setRenderRev((r) => r + 1);
      ps.active = false;
      return;
    }

    if (effectiveMode === 'brush' || effectiveMode === 'eraser') {
      if (!activeLayer || activeLayer.locked) return;
      const isPaintingMask = editingMaskLayerId === activeLayer.id && Boolean(activeLayer.maskCanvas);
      if (!isPaintingMask && activeLayer.type !== 'raster') {
        showToast({
          type: 'info',
          title: 'Raster Layer Required',
          message: 'Click "Add Layer" or rasterize the active layer before painting.',
        });
        ps.active = false;
        return;
      }
      paintStrokeSegment(
        activeLayer,
        docPt.x,
        docPt.y,
        docPt.x + 0.1,
        docPt.y + 0.1,
        effectiveMode === 'eraser'
      );
      ps.didMutate = true;
      setRenderRev((r) => r + 1);
      return;
    }

    if (effectiveMode === 'shape') {
      const id = generateLayerId();
      const shapeLayer: DesktopShopLayer = {
        id,
        name: `${shapeKind.charAt(0).toUpperCase() + shapeKind.slice(1)} Shape`,
        type: 'shape',
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: 'source-over',
        x: Math.round(docPt.x),
        y: Math.round(docPt.y),
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        canvas: createOffscreenCanvas(1, 1),
        adjustments: { ...DEFAULT_ADJUSTMENTS },
        shapeProps: {
          kind: shapeKind,
          width: 4,
          height: 4,
          fill: fgColor,
          fillEnabled: shapeFillEnabled,
          stroke: bgColor,
          strokeWidth: shapeStrokeWidth,
          radius: 18,
          sides: shapeSides,
          innerRatio: 0.45,
        },
      };
      ps.shapeLayerId = id;
      ps.didMutate = true;
      setLayers((prev) => [shapeLayer, ...prev]);
      setActiveLayerId(id);
      setRenderRev((r) => r + 1);
      return;
    }

    if (effectiveMode === 'marquee') {
      setSelection({ x: docPt.x, y: docPt.y, w: 0, h: 0, shape: marqueeShape });
      return;
    }

    if (effectiveMode === 'crop') {
      setCropRect({ x: docPt.x, y: docPt.y, w: 0, h: 0 });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const docPt = screenToDoc(e.clientX, e.clientY);
    setCursorDocPos({ x: Math.round(docPt.x), y: Math.round(docPt.y) });
    if (viewportRef.current) {
      const vpRect = viewportRef.current.getBoundingClientRect();
      setCursorScreenPos({ x: e.clientX - vpRect.left, y: e.clientY - vpRect.top });
    }

    const ps = pointerStateRef.current;
    if (!ps.active) return;

    if (ps.mode === 'pan') {
      setPan({
        x: ps.origPanX + (e.clientX - ps.startScreenX),
        y: ps.origPanY + (e.clientY - ps.startScreenY),
      });
      return;
    }

    if (ps.mode === 'move' && activeLayer && !activeLayer.locked) {
      let nx = ps.origLayerX + Math.round(docPt.x - ps.startDocX);
      let ny = ps.origLayerY + Math.round(docPt.y - ps.startDocY);
      const snapGuide: { x?: number; y?: number } = {};

      if (smartGuidesEnabled) {
        const snapDist = Math.max(8, Math.round(12 / Math.max(0.2, zoom)));
        const lw =
          activeLayer.type === 'raster'
            ? activeLayer.canvas.width
            : activeLayer.type === 'shape' && activeLayer.shapeProps
            ? activeLayer.shapeProps.width
            : 0;
        const lh =
          activeLayer.type === 'raster'
            ? activeLayer.canvas.height
            : activeLayer.type === 'shape' && activeLayer.shapeProps
            ? activeLayer.shapeProps.height
            : 0;

        const centerX = nx + lw / 2;
        const centerY = ny + lh / 2;
        if (Math.abs(centerX - docWidth / 2) < snapDist) {
          nx = Math.round(docWidth / 2 - lw / 2);
          snapGuide.x = docWidth / 2;
        } else if (Math.abs(nx) < snapDist) {
          nx = 0;
          snapGuide.x = 0;
        }
        if (Math.abs(centerY - docHeight / 2) < snapDist) {
          ny = Math.round(docHeight / 2 - lh / 2);
          snapGuide.y = docHeight / 2;
        } else if (Math.abs(ny) < snapDist) {
          ny = 0;
          snapGuide.y = 0;
        }
      }

      setActiveSmartGuide(snapGuide.x !== undefined || snapGuide.y !== undefined ? snapGuide : null);
      ps.didMutate = nx !== ps.origLayerX || ny !== ps.origLayerY;
      setLayers((prev) =>
        prev.map((l) => (l.id === activeLayer.id ? { ...l, x: nx, y: ny } : l))
      );
      setRenderRev((r) => r + 1);
      return;
    }

    if (ps.mode === 'lasso') {
      setLassoDraft((prev) => {
        if (!prev) return [{ x: docPt.x, y: docPt.y }];
        const last = prev[prev.length - 1];
        if (last && Math.hypot(docPt.x - last.x, docPt.y - last.y) < 3) return prev;
        return [...prev, { x: docPt.x, y: docPt.y }];
      });
      return;
    }

    if (ps.mode === 'quickSelect') {
      if (Math.hypot(docPt.x - ps.lastDocX, docPt.y - ps.lastDocY) >= 8) {
        const targetSrc =
          activeLayer && activeLayer.type === 'raster'
            ? rasterizeLayer(activeLayer, docWidth, docHeight)
            : compositeDocument(layers, docWidth, docHeight);
        const nextSel = quickSelectAtPoint(
          targetSrc,
          docPt.x,
          docPt.y,
          Math.max(10, brushSize / 2),
          wandTolerance,
          selection,
          e.altKey
        );
        setSelection(nextSel);
        ps.lastDocX = docPt.x;
        ps.lastDocY = docPt.y;
      }
      return;
    }

    if (ps.mode === 'pen') {
      setActivePathDraft((prev) => {
        if (!prev || prev.points.length === 0) return prev;
        const pts = [...prev.points];
        const last = { ...pts[pts.length - 1] };
        const dx = docPt.x - last.x;
        const dy = docPt.y - last.y;
        last.outX = last.x + dx;
        last.outY = last.y + dy;
        last.inX = last.x - dx;
        last.inY = last.y - dy;
        pts[pts.length - 1] = last;
        return { ...prev, points: pts };
      });
      return;
    }

    if (ps.mode === 'measure') {
      setMeasureLine({ x0: ps.startDocX, y0: ps.startDocY, x1: docPt.x, y1: docPt.y });
      return;
    }

    if ((ps.mode === 'brush' || ps.mode === 'eraser') && activeLayer) {
      const isPaintingMask = editingMaskLayerId === activeLayer.id && Boolean(activeLayer.maskCanvas);
      if (!isPaintingMask && activeLayer.type !== 'raster') return;
      paintStrokeSegment(
        activeLayer,
        ps.lastDocX,
        ps.lastDocY,
        docPt.x,
        docPt.y,
        ps.mode === 'eraser'
      );
      ps.lastDocX = docPt.x;
      ps.lastDocY = docPt.y;
      ps.didMutate = true;
      setRenderRev((r) => r + 1);
      return;
    }

    if (ps.mode === 'clone' && activeLayer && activeLayer.type === 'raster' && cloneOffsetRef.current && cloneSnapshotRef.current) {
      applyCloneStampSegment(
        activeLayer.canvas,
        cloneSnapshotRef.current,
        ps.lastDocX - activeLayer.x,
        ps.lastDocY - activeLayer.y,
        docPt.x - activeLayer.x,
        docPt.y - activeLayer.y,
        cloneOffsetRef.current.dx,
        cloneOffsetRef.current.dy,
        brushSize,
        brushHardness,
        brushOpacity,
        Boolean(activeLayer.lockAlpha)
      );
      ps.lastDocX = docPt.x;
      ps.lastDocY = docPt.y;
      ps.didMutate = true;
      setRenderRev((r) => r + 1);
      return;
    }

    if (ps.mode === 'heal' && activeLayer && activeLayer.type === 'raster') {
      applySpotHealSegment(
        activeLayer.canvas,
        ps.lastDocX - activeLayer.x,
        ps.lastDocY - activeLayer.y,
        docPt.x - activeLayer.x,
        docPt.y - activeLayer.y,
        brushSize,
        healStrength
      );
      ps.lastDocX = docPt.x;
      ps.lastDocY = docPt.y;
      ps.didMutate = true;
      setRenderRev((r) => r + 1);
      return;
    }

    if (ps.mode === 'dodge' && activeLayer && activeLayer.type === 'raster') {
      applyDodgeBurnSpongeSegment(
        activeLayer.canvas,
        ps.lastDocX - activeLayer.x,
        ps.lastDocY - activeLayer.y,
        docPt.x - activeLayer.x,
        docPt.y - activeLayer.y,
        dodgeMode,
        dodgeRange,
        brushSize,
        dodgeExposure
      );
      ps.lastDocX = docPt.x;
      ps.lastDocY = docPt.y;
      ps.didMutate = true;
      setRenderRev((r) => r + 1);
      return;
    }

    if (ps.mode === 'blurBrush' && activeLayer && activeLayer.type === 'raster') {
      applyLocalBlurSharpenSegment(
        activeLayer.canvas,
        ps.lastDocX - activeLayer.x,
        ps.lastDocY - activeLayer.y,
        docPt.x - activeLayer.x,
        docPt.y - activeLayer.y,
        blurBrushMode,
        brushSize,
        blurBrushStrength
      );
      ps.lastDocX = docPt.x;
      ps.lastDocY = docPt.y;
      ps.didMutate = true;
      setRenderRev((r) => r + 1);
      return;
    }

    if (ps.mode === 'smudge' && activeLayer && activeLayer.type === 'raster') {
      applySmudgeSegment(
        activeLayer.canvas,
        ps.lastDocX - activeLayer.x,
        ps.lastDocY - activeLayer.y,
        docPt.x - activeLayer.x,
        docPt.y - activeLayer.y,
        brushSize,
        smudgeStrength
      );
      ps.lastDocX = docPt.x;
      ps.lastDocY = docPt.y;
      ps.didMutate = true;
      setRenderRev((r) => r + 1);
      return;
    }

    if (ps.mode === 'eyedropper') {
      samplePixelColor(docPt.x, docPt.y, e.altKey);
      return;
    }

    if (ps.mode === 'marquee') {
      const x = Math.min(ps.startDocX, docPt.x);
      const y = Math.min(ps.startDocY, docPt.y);
      const w = Math.abs(docPt.x - ps.startDocX);
      const h = Math.abs(docPt.y - ps.startDocY);
      setSelection({ x, y, w, h, shape: marqueeShape });
      return;
    }

    if (ps.mode === 'crop') {
      let rawW = docPt.x - ps.startDocX;
      let rawH = docPt.y - ps.startDocY;
      if (cropAspect) {
        const signH = rawH >= 0 ? 1 : -1;
        rawH = (Math.abs(rawW) / cropAspect) * signH;
      }
      const x = Math.max(0, Math.min(ps.startDocX, ps.startDocX + rawW));
      const y = Math.max(0, Math.min(ps.startDocY, ps.startDocY + rawH));
      const w = Math.min(docWidth - x, Math.abs(rawW));
      const h = Math.min(docHeight - y, Math.abs(rawH));
      setCropRect({ x, y, w, h });
      return;
    }

    if (ps.mode === 'gradient') {
      ps.gradientEnd = { x: docPt.x, y: docPt.y };
      setRenderRev((r) => r + 1);
      return;
    }

    if (ps.mode === 'shape' && ps.shapeLayerId) {
      const isLineLike = shapeKind === 'line' || shapeKind === 'arrow';
      const dx = docPt.x - ps.startDocX;
      const dy = docPt.y - ps.startDocY;
      setLayers((prev) =>
        prev.map((l) => {
          if (l.id !== ps.shapeLayerId || !l.shapeProps) return l;
          if (isLineLike) {
            return {
              ...l,
              x: Math.round(ps.startDocX),
              y: Math.round(ps.startDocY),
              shapeProps: { ...l.shapeProps, width: Math.round(dx), height: Math.round(dy) },
            };
          }
          return {
            ...l,
            x: Math.round(Math.min(ps.startDocX, docPt.x)),
            y: Math.round(Math.min(ps.startDocY, docPt.y)),
            shapeProps: {
              ...l.shapeProps,
              width: Math.max(4, Math.round(Math.abs(dx))),
              height: Math.max(4, Math.round(Math.abs(dy))),
            },
          };
        })
      );
      setRenderRev((r) => r + 1);
    }
  };

  const handlePointerUp = () => {
    const ps = pointerStateRef.current;
    if (!ps.active) return;
    ps.active = false;
    setActiveSmartGuide(null);

    if (ps.mode === 'lasso') {
      if (lassoDraft && lassoDraft.length >= 3) {
        const sel = createLassoSelection(lassoDraft, docWidth, docHeight);
        if (sel) setSelection(sel);
      }
      setLassoDraft(null);
      return;
    }

    if (ps.mode === 'gradient' && ps.gradientEnd && activeLayer && !activeLayer.locked) {
      if (activeLayer.type !== 'raster') {
        showToast({ type: 'info', title: 'Raster Layer Required', message: 'Select a raster layer to paint a gradient.' });
      } else {
        const ctx = activeLayer.canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          if (selection && selection.w > 1 && selection.h > 1 && !selection.maskCanvas) {
            clipContextToSelection(ctx, selection, activeLayer.x, activeLayer.y, activeLayer.canvas.width, activeLayer.canvas.height);
          }
          const x0 = ps.startDocX - activeLayer.x;
          const y0 = ps.startDocY - activeLayer.y;
          const x1 = ps.gradientEnd.x - activeLayer.x;
          const y1 = ps.gradientEnd.y - activeLayer.y;
          const stopsToDraw: GradientStop[] = useCustomGradient
            ? gradientStops
            : [
                { id: 'fg', offset: 0, color: fgColor },
                { id: 'bg', offset: 1, color: gradientToTransparent ? 'rgba(0,0,0,0)' : bgColor },
              ];
          drawMultiStopGradient(
            ctx,
            activeLayer.canvas.width,
            activeLayer.canvas.height,
            x0,
            y0,
            x1,
            y1,
            gradientType,
            stopsToDraw
          );
          ctx.restore();
          setRenderRev((r) => r + 1);
          pushHistory('Apply Gradient', layers, docWidth, docHeight, activeLayerId);
        }
      }
      ps.gradientEnd = undefined;
      return;
    }

    if (ps.didMutate) {
      const labelMap: Partial<Record<ToolId | 'pan', string>> = {
        brush: editingMaskLayerId === activeLayer?.id ? 'Paint Layer Mask' : 'Brush Stroke',
        eraser: editingMaskLayerId === activeLayer?.id ? 'Erase Layer Mask' : 'Eraser Stroke',
        clone: 'Clone Stamp',
        heal: 'Spot Healing',
        dodge: dodgeMode === 'dodge' ? 'Dodge Brush' : dodgeMode === 'burn' ? 'Burn Brush' : 'Sponge Brush',
        blurBrush: blurBrushMode === 'blur' ? 'Blur Brush' : 'Sharpen Brush',
        smudge: 'Smudge Brush',
        move: 'Move Layer',
        shape: 'Draw Shape',
      };
      pushHistory(labelMap[ps.mode] || 'Edit', layers, docWidth, docHeight, activeLayerId);
    }
  };

  // Mouse wheel zoom on viewport
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Number(Math.max(0.08, Math.min(8, z * factor)).toFixed(3)));
  };

  // Preview canvas for Filter Studio, Pro Adjustments, Liquify & Color Range
  const filterPreviewSource = useMemo(() => {
    if ((!activeFilterDialog && !activeProAdjustment && !isLiquifyOpen && !isColorRangeOpen) || !activeLayer) return null;
    if (isColorRangeOpen) {
      return compositeDocument(layers, docWidth, docHeight);
    }
    return activeLayer.type === 'raster'
      ? activeLayer.canvas
      : rasterizeLayer(activeLayer, docWidth, docHeight);
  }, [activeFilterDialog, activeProAdjustment, isLiquifyOpen, isColorRangeOpen, activeLayer, layers, docWidth, docHeight]);

  // Registered PhotoCraft-inspired Command Specs
  const commands: CommandSpec[] = useMemo(
    () => [
      ...(isStandalone
        ? []
        : [
            {
              id: 'studio.editor',
              label: 'Workspace: Layer Editor',
              category: 'Studio' as const,
              run: () => setDesktopShopTab('editor'),
            },
            {
              id: 'studio.ai',
              label: 'Workspace: AI Wallpaper Studio',
              category: 'Studio' as const,
              run: () => setDesktopShopTab('ai'),
            },
            {
              id: 'studio.upscaler',
              label: 'Workspace: 4K / 8K Upscaler',
              category: 'Studio' as const,
              run: () => setDesktopShopTab('upscaler'),
            },
            {
              id: 'studio.simulator',
              label: 'Workspace: Setup Simulator',
              category: 'Studio' as const,
              run: () => setDesktopShopTab('simulator'),
            },
            {
              id: 'studio.multiscreen',
              label: 'Workspace: Multi-Screen Splitter',
              category: 'Studio' as const,
              run: () => setDesktopShopTab('multiscreen'),
            },
          ]),
      ...TOOLS.map((t) => ({
        id: `tool.${t.id}`,
        label: `Select Tool: ${t.label}`,
        category: 'Tool' as const,
        shortcut: t.shortcut,
        run: () => {
          setDesktopShopTab('editor');
          setActiveTool(t.id);
        },
      })),
      {
        id: 'file.new',
        label: 'File: New Blank Canvas...',
        category: 'File',
        shortcut: 'Ctrl+N',
        run: () => setIsNewDocModalOpen(true),
      },
      {
        id: 'file.open',
        label: 'File: Open / Place Image or PSD...',
        category: 'File',
        shortcut: 'Ctrl+O',
        run: () => fileInputRef.current?.click(),
      },
      {
        id: 'file.quickExportPng',
        label: 'File: Quick Export as PNG',
        category: 'File',
        run: handleQuickExportPng,
      },
      {
        id: 'file.export',
        label: 'File: Export As (PNG / JPG / WebP / PSD)...',
        category: 'File',
        shortcut: 'Ctrl+S',
        run: () => setIsExportModalOpen(true),
      },
      {
        id: 'file.revert',
        label: 'File: Revert Document to Original',
        category: 'File',
        run: handleRevertToOriginal,
      },
      {
        id: 'file.clipboard',
        label: 'File: Copy Composite PNG to System Clipboard',
        category: 'File',
        run: () => handleCopyToClipboard(),
      },
      {
        id: 'edit.undo',
        label: 'Edit: Undo',
        category: 'Edit',
        shortcut: 'Ctrl+Z',
        run: handleUndo,
      },
      {
        id: 'edit.redo',
        label: 'Edit: Redo',
        category: 'Edit',
        shortcut: 'Ctrl+Shift+Z',
        run: handleRedo,
      },
      {
        id: 'edit.cut',
        label: 'Edit: Cut Selection / Layer',
        category: 'Edit',
        shortcut: 'Ctrl+X',
        run: () => handleCopyRegion(false, true),
      },
      {
        id: 'edit.copy',
        label: 'Edit: Copy Selection / Layer',
        category: 'Edit',
        shortcut: 'Ctrl+C',
        run: () => handleCopyRegion(false, false),
      },
      {
        id: 'edit.copyMerged',
        label: 'Edit: Copy Merged',
        category: 'Edit',
        shortcut: 'Ctrl+Shift+C',
        run: () => handleCopyRegion(true, false),
      },
      {
        id: 'edit.paste',
        label: 'Edit: Paste as New Layer',
        category: 'Edit',
        shortcut: 'Ctrl+V',
        run: handlePasteAsLayer,
      },
      {
        id: 'edit.fill',
        label: 'Edit: Fill Selection / Layer...',
        category: 'Edit',
        run: () => setFillStrokeMode('fill'),
      },
      {
        id: 'edit.stroke',
        label: 'Edit: Stroke Selection / Border...',
        category: 'Edit',
        run: () => setFillStrokeMode('stroke'),
      },
      {
        id: 'image.imageSize',
        label: 'Image: Image Size...',
        category: 'Edit',
        run: () => setIsImageSizeOpen(true),
      },
      {
        id: 'image.canvasSize',
        label: 'Image: Canvas Size...',
        category: 'Edit',
        run: () => setIsCanvasSizeOpen(true),
      },
      {
        id: 'image.trim',
        label: 'Image: Trim Transparent Pixels',
        category: 'Edit',
        run: handleTrimTransparent,
      },
      {
        id: 'image.rotCW',
        label: 'Image: Rotate Canvas 90° Clockwise',
        category: 'Edit',
        run: () => handleTransformDocument('cw'),
      },
      {
        id: 'image.rotCCW',
        label: 'Image: Rotate Canvas 90° Counter-Clockwise',
        category: 'Edit',
        run: () => handleTransformDocument('ccw'),
      },
      {
        id: 'image.rot180',
        label: 'Image: Rotate Canvas 180°',
        category: 'Edit',
        run: () => handleTransformDocument('180'),
      },
      {
        id: 'image.flipH',
        label: 'Image: Flip Canvas Horizontal',
        category: 'Edit',
        run: () => handleTransformDocument('flipH'),
      },
      {
        id: 'image.flipV',
        label: 'Image: Flip Canvas Vertical',
        category: 'Edit',
        run: () => handleTransformDocument('flipV'),
      },
      {
        id: 'select.all',
        label: 'Select: Select All',
        category: 'Edit',
        shortcut: 'Ctrl+A',
        run: handleSelectAll,
      },
      {
        id: 'select.deselect',
        label: 'Select: Deselect',
        category: 'Edit',
        shortcut: 'Ctrl+D',
        run: () => setSelection(null),
      },
      {
        id: 'select.inverse',
        label: 'Select: Inverse Selection',
        category: 'Edit',
        shortcut: 'Ctrl+Shift+I',
        run: handleInvertSelection,
      },
      {
        id: 'layer.new',
        label: 'Layer: New Raster Layer',
        category: 'Layer',
        shortcut: 'Shift+N',
        run: () => addNewRasterLayer(),
      },
      {
        id: 'layer.fill',
        label: 'Layer: New Color Fill Layer',
        category: 'Layer',
        run: addFillLayer,
      },
      {
        id: 'layer.text',
        label: 'Layer: New Text Layer',
        category: 'Layer',
        run: handleAddCenteredTextLayer,
      },
      {
        id: 'layer.shape',
        label: 'Layer: New Shape Layer',
        category: 'Layer',
        run: handleAddCenteredShapeLayer,
      },
      {
        id: 'layer.duplicate',
        label: 'Layer: Duplicate / Layer via Copy',
        category: 'Layer',
        shortcut: 'Ctrl+J',
        run: handleLayerViaCopy,
      },
      {
        id: 'layer.mergeDown',
        label: 'Layer: Merge Down',
        category: 'Layer',
        shortcut: 'Ctrl+E',
        run: mergeLayerDown,
      },
      {
        id: 'layer.mergeVisible',
        label: 'Layer: Merge Visible',
        category: 'Layer',
        shortcut: 'Ctrl+Shift+E',
        run: handleMergeVisible,
      },
      {
        id: 'layer.stampVisible',
        label: 'Layer: Stamp Visible to New Layer',
        category: 'Layer',
        shortcut: 'Ctrl+Alt+Shift+E',
        run: handleStampVisible,
      },
      {
        id: 'layer.flatten',
        label: 'Layer: Flatten Image',
        category: 'Layer',
        run: flattenDocument,
      },
      {
        id: 'layer.rasterize',
        label: 'Layer: Rasterize Active Layer',
        category: 'Layer',
        run: rasterizeActiveLayer,
      },
      {
        id: 'layer.flipH',
        label: 'Layer: Flip Active Layer Horizontally',
        category: 'Layer',
        run: () => updateActiveLayer((l) => ({ ...l, scaleX: l.scaleX * -1 }), 'Flip Horizontal'),
      },
      {
        id: 'layer.flipV',
        label: 'Layer: Flip Active Layer Vertically',
        category: 'Layer',
        run: () => updateActiveLayer((l) => ({ ...l, scaleY: l.scaleY * -1 }), 'Flip Vertical'),
      },
      {
        id: 'layer.rot90',
        label: 'Layer: Rotate Active Layer 90° Clockwise',
        category: 'Layer',
        run: () => updateActiveLayer((l) => ({ ...l, rotation: (l.rotation + 90) % 360 }), 'Rotate 90°'),
      },
      {
        id: 'layer.freeTransform',
        label: 'Edit: Free Transform Layer (Resize & Rotate)',
        category: 'Edit',
        shortcut: 'Ctrl+T',
        run: startFreeTransform,
      },
      {
        id: 'layer.styles',
        label: 'Layer: Layer Styles (Drop Shadow, Glow, Stroke, Overlays)...',
        category: 'Layer',
        run: () => setIsLayerStylesOpen(true),
      },
      {
        id: 'layer.maskReveal',
        label: 'Layer: Add Layer Mask (Reveal All)',
        category: 'Layer',
        run: () => handleAddLayerMask('reveal'),
      },
      {
        id: 'layer.maskSelection',
        label: 'Layer: Add Layer Mask from Selection',
        category: 'Layer',
        run: () => handleAddLayerMask('selection'),
      },
      {
        id: 'layer.clipMask',
        label: 'Layer: Toggle Clipping Mask',
        category: 'Layer',
        run: handleToggleClippingMask,
      },
      {
        id: 'adj.levels',
        label: 'Adjustment: Levels (Histogram)...',
        category: 'Adjust',
        shortcut: 'Ctrl+L',
        run: () => setActiveProAdjustment('levels'),
      },
      {
        id: 'adj.curves',
        label: 'Adjustment: Interactive RGB Curves...',
        category: 'Adjust',
        shortcut: 'Ctrl+M',
        run: () => setActiveProAdjustment('curves'),
      },
      {
        id: 'adj.colorBalance',
        label: 'Adjustment: Color Balance (Shadows / Midtones / Highlights)...',
        category: 'Adjust',
        shortcut: 'Ctrl+B',
        run: () => setActiveProAdjustment('colorBalance'),
      },
      {
        id: 'adj.hsl',
        label: 'Adjustment: Hue / Saturation / Vibrance...',
        category: 'Adjust',
        shortcut: 'Ctrl+U',
        run: () => setActiveProAdjustment('hsl'),
      },
      {
        id: 'adj.shadowsHighlights',
        label: 'Adjustment: Shadows & Highlights Recovery...',
        category: 'Adjust',
        run: () => setActiveProAdjustment('shadowsHighlights'),
      },
      {
        id: 'adj.bwMixer',
        label: 'Adjustment: Black & White 6-Band Channel Mixer...',
        category: 'Adjust',
        run: () => setActiveProAdjustment('bwMixer'),
      },
      {
        id: 'adj.gradientMap',
        label: 'Adjustment: 3-Stop Gradient Map...',
        category: 'Adjust',
        run: () => setActiveProAdjustment('gradientMap'),
      },
      {
        id: 'filter.gaussianBlur',
        label: 'Filter: Gaussian Blur...',
        category: 'Filter',
        run: () => setActiveFilterDialog('gaussianBlur'),
      },
      {
        id: 'filter.motionBlur',
        label: 'Filter: Motion Blur...',
        category: 'Filter',
        run: () => setActiveFilterDialog('motionBlur'),
      },
      {
        id: 'filter.radialBlur',
        label: 'Filter: Radial Zoom / Spin Blur...',
        category: 'Filter',
        run: () => setActiveFilterDialog('radialBlur'),
      },
      {
        id: 'filter.tiltShift',
        label: 'Filter: Tilt-Shift Miniature Blur...',
        category: 'Filter',
        run: () => setActiveFilterDialog('tiltShift'),
      },
      {
        id: 'filter.unsharpMask',
        label: 'Filter: Unsharp Mask...',
        category: 'Filter',
        run: () => setActiveFilterDialog('unsharpMask'),
      },
      {
        id: 'filter.highPass',
        label: 'Filter: High Pass (Detail Enhance)...',
        category: 'Filter',
        run: () => setActiveFilterDialog('highPass'),
      },
      {
        id: 'filter.chromatic',
        label: 'Filter: Chromatic Aberration (RGB Split)...',
        category: 'Filter',
        run: () => setActiveFilterDialog('chromaticAberration'),
      },
      {
        id: 'filter.twirl',
        label: 'Filter: Twirl Distortion...',
        category: 'Filter',
        run: () => setActiveFilterDialog('twirl'),
      },
      {
        id: 'filter.spherize',
        label: 'Filter: Spherize / Pinch Distortion...',
        category: 'Filter',
        run: () => setActiveFilterDialog('spherize'),
      },
      {
        id: 'filter.oilPaint',
        label: 'Filter: Oil Painting Stylize...',
        category: 'Filter',
        run: () => setActiveFilterDialog('oilPaint'),
      },
      {
        id: 'filter.halftone',
        label: 'Filter: Halftone Dot Screen...',
        category: 'Filter',
        run: () => setActiveFilterDialog('halftone'),
      },
      {
        id: 'filter.pencilSketch',
        label: 'Filter: Graphite Pencil Sketch...',
        category: 'Filter',
        run: () => setActiveFilterDialog('pencilSketch'),
      },
      {
        id: 'filter.glitch',
        label: 'Filter: Glitch & VHS Scanlines...',
        category: 'Filter',
        run: () => setActiveFilterDialog('glitch'),
      },
      {
        id: 'filter.sharpen',
        label: 'Filter: Crisp Sharpen',
        category: 'Filter',
        run: () => runPixelFilter('Sharpen', (c) => applySharpenFilter(c, 0.55)),
      },
      {
        id: 'filter.autoTone',
        label: 'Filter: Auto Tone Levels',
        category: 'Filter',
        run: () => runPixelFilter('Auto Tone', applyAutoToneFilter),
      },
      {
        id: 'filter.autocontrast',
        label: 'Filter: Auto Contrast Levels',
        category: 'Filter',
        run: () => runPixelFilter('Auto Contrast', applyAutoContrastFilter),
      },
      {
        id: 'filter.autoColor',
        label: 'Filter: Auto Color Balance',
        category: 'Filter',
        run: () => runPixelFilter('Auto Color', applyAutoColorFilter),
      },
      {
        id: 'filter.emboss',
        label: 'Filter: Relief Emboss...',
        category: 'Filter',
        run: () => setActiveFilterDialog('emboss'),
      },
      {
        id: 'filter.edgeDetect',
        label: 'Filter: Edge Detect (Sobel)',
        category: 'Filter',
        run: () => runPixelFilter('Edge Detect', applyEdgeDetectFilter),
      },
      {
        id: 'filter.grain',
        label: 'Filter: Analog Film Grain...',
        category: 'Filter',
        run: () => setActiveFilterDialog('filmGrain'),
      },
      {
        id: 'filter.median',
        label: 'Filter: Median Denoise',
        category: 'Filter',
        run: () => runPixelFilter('Median Denoise', applyMedianDenoiseFilter),
      },
      {
        id: 'filter.posterize',
        label: 'Filter: Posterize...',
        category: 'Filter',
        run: () => setActiveFilterDialog('posterize'),
      },
      {
        id: 'filter.pixelate',
        label: 'Filter: Pixelate Mosaic...',
        category: 'Filter',
        run: () => setActiveFilterDialog('pixelate'),
      },
      {
        id: 'filter.threshold',
        label: 'Filter: Threshold...',
        category: 'Filter',
        run: () => setActiveFilterDialog('threshold'),
      },
      {
        id: 'filter.solarize',
        label: 'Filter: Solarize...',
        category: 'Filter',
        run: () => setActiveFilterDialog('solarize'),
      },
      {
        id: 'view.fit',
        label: 'View: Fit Canvas to Screen',
        category: 'View',
        shortcut: 'Ctrl+0',
        run: () => fitCanvasToViewport(docWidth, docHeight),
      },
      {
        id: 'view.100',
        label: 'View: Actual Pixels (100%)',
        category: 'View',
        shortcut: 'Ctrl+1',
        run: () => {
          setZoom(1);
          setPan({ x: 0, y: 0 });
        },
      },
      {
        id: 'view.compare',
        label: 'View: Toggle Before / After Split Compare',
        category: 'View',
        shortcut: '\\',
        run: () => setSplitCompare((v) => !v),
      },
      {
        id: 'view.smartGuides',
        label: 'View: Toggle Smart Snap Guides',
        category: 'View',
        run: () => setSmartGuidesEnabled((v) => !v),
      },
      {
        id: 'view.grid',
        label: 'View: Toggle Pixel Grid Overlay',
        category: 'View',
        shortcut: "Ctrl+'",
        run: () => setShowGrid((g) => !g),
      },
      {
        id: 'view.rulers',
        label: 'View: Toggle Canvas Rulers',
        category: 'View',
        shortcut: 'Ctrl+R',
        run: () => setShowRulers((r) => !r),
      },
      {
        id: 'view.themeDark',
        label: 'Theme: Switch to Dark Mode',
        category: 'View',
        run: () => setTheme('dark'),
      },
      {
        id: 'view.themePassive',
        label: 'Theme: Switch to Passive Mode',
        category: 'View',
        run: () => setTheme('passive'),
      },
      {
        id: 'view.themeLight',
        label: 'Theme: Switch to Light Mode',
        category: 'View',
        run: () => setTheme('light'),
      },
    ],
    [
      addFillLayer,
      addNewRasterLayer,
      docHeight,
      docWidth,
      fitCanvasToViewport,
      flattenDocument,
      handleAddCenteredShapeLayer,
      handleAddCenteredTextLayer,
      handleAddLayerMask,
      handleCopyRegion,
      handleCopyToClipboard,
      handleInvertSelection,
      handleLayerViaCopy,
      handleMergeVisible,
      handlePasteAsLayer,
      handleQuickExportPng,
      handleRedo,
      handleRevertToOriginal,
      handleSelectAll,
      handleStampVisible,
      handleToggleClippingMask,
      handleTransformDocument,
      handleTrimTransparent,
      handleUndo,
      mergeLayerDown,
      rasterizeActiveLayer,
      runPixelFilter,
      setDesktopShopTab,
      setTheme,
      startFreeTransform,
      updateActiveLayer,
    ]
  );

  const filteredCommands = useMemo(() => {
    const q = commandQuery.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) => c.label.toLowerCase().includes(q) || c.category.toLowerCase().includes(q)
    );
  }, [commands, commandQuery]);

  // Classic PhotoCraft Top Menu Bar specification (File, Edit, Image, Layer, Select, Filter, View, Window)
  const activeLayerIdx = useMemo(
    () => layers.findIndex((l) => l.id === activeLayerId),
    [layers, activeLayerId]
  );
  const hasActiveSelection = Boolean(selection && selection.w > 1 && selection.h > 1);
  const layerEditable = Boolean(activeLayer && !activeLayer.locked);
  const visibleLayerCount = useMemo(() => layers.filter((l) => l.visible).length, [layers]);

  const editorMenus: TopLevelMenu[] = useMemo(
    () => [
      {
        id: 'file',
        label: 'File',
        items: [
          { id: 'f.new', label: 'New Document...', shortcut: 'Ctrl+N', onSelect: () => setIsNewDocModalOpen(true) },
          { id: 'f.newTab', label: 'New Canvas Tab', onSelect: createBlankDocumentTab },
          { id: 'f.dupTab', label: 'Duplicate Document Tab', onSelect: duplicateCurrentDocumentTab },
          { id: 'f.open', label: 'Open / Import PSD or Image...', shortcut: 'Ctrl+O', onSelect: () => fileInputRef.current?.click() },
          { id: 'f.place', label: 'Place Embedded Layer...', onSelect: () => fileInputRef.current?.click() },
          { type: 'separator', id: 'f.s1' },
          {
            id: 'f.revert',
            label: 'Revert to Original',
            disabled: historyIndex <= 0,
            onSelect: handleRevertToOriginal,
          },
          { type: 'separator', id: 'f.s2' },
          { id: 'f.quickPng', label: 'Quick Export as PNG', onSelect: handleQuickExportPng },
          {
            id: 'f.exportAs',
            label: 'Save for Web & Smart Export...',
            shortcut: 'Ctrl+S',
            onSelect: () => setIsExportModalOpen(true),
          },
          {
            id: 'f.exportPsd',
            label: 'Save Layered PSD...',
            onSelect: () => {
              setExportFormat('psd');
              setIsExportModalOpen(true);
            },
          },
          { id: 'f.copyPng', label: 'Copy Composite PNG to Clipboard', onSelect: handleCopyToClipboard },
          ...(isStandalone
            ? []
            : [
                { type: 'separator' as const, id: 'f.s3' },
                {
                  id: 'f.sendTo',
                  label: 'Send Canvas to Suite',
                  submenu: [
                    { id: 'f.send.ai', label: 'AI Wallpaper Studio', onSelect: () => setDesktopShopTab('ai') },
                    { id: 'f.send.upscaler', label: '4K / 8K Upscaler', onSelect: () => setDesktopShopTab('upscaler') },
                    { id: 'f.send.sim', label: 'Setup Simulator', onSelect: () => setDesktopShopTab('simulator') },
                    { id: 'f.send.multi', label: 'Multi-Screen Splitter', onSelect: () => setDesktopShopTab('multiscreen') },
                  ],
                },
              ]),
          { type: 'separator', id: 'f.s4' },
          { id: 'f.close', label: isStandalone ? `Exit ${brandName}` : 'Close MyDesktop Studio', danger: true, onSelect: handleExitApp },
        ],
      },
      {
        id: 'edit',
        label: 'Edit',
        items: [
          {
            id: 'e.undo',
            label: historyIndex > 0 ? `Undo ${history[historyIndex]?.label || ''}` : 'Undo',
            shortcut: 'Ctrl+Z',
            disabled: historyIndex <= 0,
            onSelect: handleUndo,
          },
          {
            id: 'e.redo',
            label: historyIndex < history.length - 1 ? `Redo ${history[historyIndex + 1]?.label || ''}` : 'Redo',
            shortcut: 'Ctrl+Shift+Z',
            disabled: historyIndex >= history.length - 1,
            onSelect: handleRedo,
          },
          { type: 'separator', id: 'e.s1' },
          { id: 'e.cut', label: 'Cut', shortcut: 'Ctrl+X', disabled: !layerEditable, onSelect: () => handleCopyRegion(false, true) },
          { id: 'e.copy', label: 'Copy', shortcut: 'Ctrl+C', disabled: !activeLayer, onSelect: () => handleCopyRegion(false, false) },
          { id: 'e.copyMerged', label: 'Copy Merged', shortcut: 'Ctrl+Shift+C', disabled: layers.length === 0, onSelect: () => handleCopyRegion(true, false) },
          { id: 'e.paste', label: 'Paste as New Layer', shortcut: 'Ctrl+V', onSelect: handlePasteAsLayer },
          {
            id: 'e.clear',
            label: 'Clear Selection',
            shortcut: 'Del',
            disabled: !hasActiveSelection || !layerEditable || activeLayer?.type !== 'raster',
            onSelect: deleteSelectedPixels,
          },
          { type: 'separator', id: 'e.s2' },
          { id: 'e.caf', label: 'Content-Aware Fill (Inpaint)', disabled: !hasActiveSelection || !layerEditable, onSelect: handleContentAwareFill },
          { id: 'e.fill', label: 'Fill...', disabled: !layerEditable, onSelect: () => setFillStrokeMode('fill') },
          { id: 'e.fillFg', label: 'Fill with Foreground Color', disabled: !layerEditable, onSelect: () => handleApplyFillDialog(fgColor, 100) },
          { id: 'e.fillBg', label: 'Fill with Background Color', disabled: !layerEditable, onSelect: () => handleApplyFillDialog(bgColor, 100) },
          { id: 'e.stroke', label: 'Stroke...', disabled: !layerEditable, onSelect: () => setFillStrokeMode('stroke') },
          { type: 'separator', id: 'e.s3' },
          {
            id: 'e.transform',
            label: 'Transform Layer',
            disabled: !layerEditable,
            submenu: [
              { id: 'e.tr.free', label: 'Free Transform (Resize & Rotate)', shortcut: 'Ctrl+T', onSelect: startFreeTransform },
              { id: 'e.tr.move', label: 'Move Tool', shortcut: 'V', onSelect: () => setActiveTool('move') },
              { type: 'separator', id: 'e.tr.s1' },
              {
                id: 'e.tr.rot90cw',
                label: 'Rotate Layer 90° CW',
                onSelect: () => updateActiveLayer((l) => ({ ...l, rotation: (l.rotation + 90) % 360 }), 'Rotate Layer 90° CW'),
              },
              {
                id: 'e.tr.rot90ccw',
                label: 'Rotate Layer 90° CCW',
                onSelect: () => updateActiveLayer((l) => ({ ...l, rotation: (l.rotation - 90 + 360) % 360 }), 'Rotate Layer 90° CCW'),
              },
              {
                id: 'e.tr.rot180',
                label: 'Rotate Layer 180°',
                onSelect: () => updateActiveLayer((l) => ({ ...l, rotation: (l.rotation + 180) % 360 }), 'Rotate Layer 180°'),
              },
              { type: 'separator', id: 'e.tr.s2' },
              {
                id: 'e.tr.flipH',
                label: 'Flip Layer Horizontal',
                onSelect: () => updateActiveLayer((l) => ({ ...l, scaleX: l.scaleX * -1 }), 'Flip Layer Horizontal'),
              },
              {
                id: 'e.tr.flipV',
                label: 'Flip Layer Vertical',
                onSelect: () => updateActiveLayer((l) => ({ ...l, scaleY: l.scaleY * -1 }), 'Flip Layer Vertical'),
              },
              { type: 'separator', id: 'e.tr.s3' },
              {
                id: 'e.tr.reset',
                label: 'Reset Layer Transform',
                onSelect: () => updateActiveLayer((l) => ({ ...l, x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 }), 'Reset Transform'),
              },
            ],
          },
          { type: 'separator', id: 'e.s4' },
          {
            id: 'e.palette',
            label: 'Command Palette...',
            shortcut: 'Ctrl+K',
            onSelect: () => {
              setIsCommandPaletteOpen(true);
              setCommandQuery('');
              setTimeout(() => commandInputRef.current?.focus(), 20);
            },
          },
        ],
      },
      {
        id: 'image',
        label: 'Image',
        items: [
          {
            id: 'i.adjustments',
            label: 'Adjustments',
            submenu: [
              { id: 'i.adj.levels', label: 'Levels (Histogram)...', shortcut: 'Ctrl+L', disabled: !layerEditable, onSelect: () => setActiveProAdjustment('levels') },
              { id: 'i.adj.curves', label: 'Curves (RGB Spline)...', shortcut: 'Ctrl+M', disabled: !layerEditable, onSelect: () => setActiveProAdjustment('curves') },
              { id: 'i.adj.colorBal', label: 'Color Balance...', shortcut: 'Ctrl+B', disabled: !layerEditable, onSelect: () => setActiveProAdjustment('colorBalance') },
              { id: 'i.adj.hsl', label: 'Hue / Saturation / Vibrance...', shortcut: 'Ctrl+U', disabled: !layerEditable, onSelect: () => setActiveProAdjustment('hsl') },
              { id: 'i.adj.sh', label: 'Shadows & Highlights...', disabled: !layerEditable, onSelect: () => setActiveProAdjustment('shadowsHighlights') },
              { id: 'i.adj.bw', label: 'Black & White Mixer...', disabled: !layerEditable, onSelect: () => setActiveProAdjustment('bwMixer') },
              { id: 'i.adj.gm', label: 'Gradient Map...', disabled: !layerEditable, onSelect: () => setActiveProAdjustment('gradientMap') },
              { type: 'separator', id: 'i.adj.s0' },
              { id: 'i.adj.panel', label: 'Non-Destructive Adjustments Sidebar', onSelect: () => { setIsInspectorOpen(true); setInspectorTab('adjust'); } },
              { type: 'separator', id: 'i.adj.s1' },
              { id: 'i.adj.autoTone', label: 'Auto Tone', disabled: !layerEditable, onSelect: () => runPixelFilter('Auto Tone', applyAutoToneFilter) },
              { id: 'i.adj.autoContrast', label: 'Auto Contrast', disabled: !layerEditable, onSelect: () => runPixelFilter('Auto Contrast', applyAutoContrastFilter) },
              { id: 'i.adj.autoColor', label: 'Auto Color', disabled: !layerEditable, onSelect: () => runPixelFilter('Auto Color', applyAutoColorFilter) },
              { type: 'separator', id: 'i.adj.s2' },
              { id: 'i.adj.desat', label: 'Desaturate (Grayscale)', disabled: !layerEditable, onSelect: () => runPixelFilter('Desaturate', applyDesaturatePixelsFilter) },
              { id: 'i.adj.sepia', label: 'Warm Sepia Tone', disabled: !layerEditable, onSelect: () => runPixelFilter('Sepia', applySepiaPixelsFilter) },
              { id: 'i.adj.invert', label: 'Invert Colors', disabled: !layerEditable, onSelect: () => runPixelFilter('Invert Colors', applyInvertPixelsFilter) },
              { id: 'i.adj.threshold', label: 'Threshold...', disabled: !layerEditable, onSelect: () => setActiveFilterDialog('threshold') },
              { id: 'i.adj.posterize', label: 'Posterize...', disabled: !layerEditable, onSelect: () => setActiveFilterDialog('posterize') },
              { type: 'separator', id: 'i.adj.s3' },
              {
                id: 'i.adj.reset',
                label: 'Reset Non-Destructive Adjustments',
                disabled: !activeLayer,
                onSelect: () => updateActiveLayer((l) => ({ ...l, adjustments: { ...DEFAULT_ADJUSTMENTS } }), 'Reset Adjustments'),
              },
            ],
          },
          { type: 'separator', id: 'i.s1' },
          { id: 'i.imageSize', label: 'Image Size...', onSelect: () => setIsImageSizeOpen(true) },
          { id: 'i.canvasSize', label: 'Canvas Size...', onSelect: () => setIsCanvasSizeOpen(true) },
          { type: 'separator', id: 'i.s2' },
          {
            id: 'i.rotation',
            label: 'Image Rotation',
            submenu: [
              { id: 'i.rot.180', label: '180°', onSelect: () => handleTransformDocument('180') },
              { id: 'i.rot.cw', label: '90° Clockwise', onSelect: () => handleTransformDocument('cw') },
              { id: 'i.rot.ccw', label: '90° Counter-Clockwise', onSelect: () => handleTransformDocument('ccw') },
              { type: 'separator', id: 'i.rot.s1' },
              { id: 'i.rot.flipH', label: 'Flip Canvas Horizontal', onSelect: () => handleTransformDocument('flipH') },
              { id: 'i.rot.flipV', label: 'Flip Canvas Vertical', onSelect: () => handleTransformDocument('flipV') },
            ],
          },
          { type: 'separator', id: 'i.s3' },
          {
            id: 'i.cropSel',
            label: 'Crop to Selection',
            disabled: !hasActiveSelection || Boolean(selection?.inverted),
            onSelect: () => {
              if (selection && !selection.inverted) {
                applyCrop({ x: selection.x, y: selection.y, w: selection.w, h: selection.h });
              }
            },
          },
          { id: 'i.cropTool', label: 'Crop Tool (Interactive)', shortcut: 'C', onSelect: () => setActiveTool('crop') },
          { id: 'i.trim', label: 'Trim Transparent Pixels', onSelect: handleTrimTransparent },
        ],
      },
      {
        id: 'layer',
        label: 'Layer',
        items: [
          {
            id: 'l.new',
            label: 'New',
            submenu: [
              { id: 'l.new.raster', label: 'Raster Layer', shortcut: 'Shift+N', onSelect: () => addNewRasterLayer() },
              { id: 'l.new.group', label: 'Layer Group (Folder)', onSelect: addLayerGroup },
              { id: 'l.new.fill', label: 'Color Fill Layer', onSelect: addFillLayer },
              { id: 'l.new.text', label: 'Text Layer', onSelect: handleAddCenteredTextLayer },
              { id: 'l.new.shape', label: 'Vector Shape Layer', onSelect: handleAddCenteredShapeLayer },
              { type: 'separator', id: 'l.new.s1' },
              { id: 'l.new.viaCopy', label: 'Layer via Copy', shortcut: 'Ctrl+J', disabled: !activeLayer, onSelect: handleLayerViaCopy },
            ],
          },
          {
            id: 'l.newAdj',
            label: 'New Adjustment Layer',
            submenu: (Object.keys(ADJUSTMENT_LAYER_META) as AdjustmentLayerKind[]).map((k) => ({
              id: `l.adj.${k}`,
              label: ADJUSTMENT_LAYER_META[k].label,
              onSelect: () => addAdjustmentLayer(k),
            })),
          },
          { id: 'l.dup', label: 'Duplicate Layer', disabled: !activeLayer, onSelect: duplicateActiveLayer },
          {
            id: 'l.rename',
            label: 'Rename Active Layer',
            disabled: !activeLayer,
            onSelect: () => {
              if (!activeLayer) return;
              setIsInspectorOpen(true);
              setInspectorTab('layers');
              setRenamingLayerId(activeLayer.id);
              setRenameDraft(activeLayer.name);
            },
          },
          {
            id: 'l.delete',
            label: 'Delete Active Layer',
            danger: true,
            disabled: layers.length <= 1 || !activeLayer,
            onSelect: () => activeLayer && deleteLayer(activeLayer.id),
          },
          { type: 'separator', id: 'l.s1' },
          {
            id: 'l.styles',
            label: 'Layer Styles (fx)...',
            disabled: !activeLayer,
            onSelect: () => setIsLayerStylesOpen(true),
          },
          {
            id: 'l.mask',
            label: 'Layer Mask',
            disabled: !activeLayer,
            submenu: [
              { id: 'l.m.reveal', label: 'Reveal All (White Mask)', onSelect: () => handleAddLayerMask('reveal') },
              { id: 'l.m.hide', label: 'Hide All (Black Mask)', onSelect: () => handleAddLayerMask('hide') },
              { id: 'l.m.sel', label: 'Reveal Selection', disabled: !hasActiveSelection, onSelect: () => handleAddLayerMask('selection') },
              { type: 'separator', id: 'l.m.s1' },
              { id: 'l.m.invert', label: 'Invert Mask', disabled: !activeLayer?.maskCanvas, onSelect: handleInvertLayerMask },
              { id: 'l.m.toggle', label: activeLayer?.maskEnabled === false ? 'Enable Mask' : 'Disable Mask', disabled: !activeLayer?.maskCanvas, onSelect: handleToggleLayerMask },
              { id: 'l.m.del', label: 'Delete Mask', danger: true, disabled: !activeLayer?.maskCanvas, onSelect: handleDeleteLayerMask },
            ],
          },
          {
            id: 'l.clip',
            label: activeLayer?.clippingMask ? 'Release Clipping Mask' : 'Create Clipping Mask',
            disabled: !activeLayer || activeLayerIdx >= layers.length - 1,
            onSelect: handleToggleClippingMask,
          },
          {
            id: 'l.lockAlpha',
            label: 'Lock Transparent Pixels (α)',
            checked: Boolean(activeLayer?.lockAlpha),
            disabled: !activeLayer,
            onSelect: () => updateActiveLayer((l) => ({ ...l, lockAlpha: !l.lockAlpha }), 'Toggle Lock Transparent Pixels'),
          },
          { type: 'separator', id: 'l.s1b' },
          {
            id: 'l.visibility',
            label: activeLayer?.visible ? 'Hide Active Layer' : 'Show Active Layer',
            disabled: !activeLayer,
            onSelect: () => updateActiveLayer((l) => ({ ...l, visible: !l.visible }), 'Toggle Layer Visibility'),
          },
          {
            id: 'l.lock',
            label: activeLayer?.locked ? 'Unlock Active Layer' : 'Lock Active Layer',
            disabled: !activeLayer,
            onSelect: () => updateActiveLayer((l) => ({ ...l, locked: !l.locked }), 'Toggle Layer Lock'),
          },
          { id: 'l.rasterize', label: 'Rasterize / Bake Layer', disabled: !activeLayer, onSelect: rasterizeActiveLayer },
          { type: 'separator', id: 'l.s2' },
          {
            id: 'l.align',
            label: 'Align Layer to Canvas',
            disabled: !layerEditable,
            submenu: [
              { id: 'l.al.left', label: 'Align Left Edge', onSelect: () => handleAlignLayer('left') },
              { id: 'l.al.ch', label: 'Align Center Horizontal', onSelect: () => handleAlignLayer('centerH') },
              { id: 'l.al.right', label: 'Align Right Edge', onSelect: () => handleAlignLayer('right') },
              { type: 'separator', id: 'l.al.s1' },
              { id: 'l.al.top', label: 'Align Top Edge', onSelect: () => handleAlignLayer('top') },
              { id: 'l.al.cv', label: 'Align Center Vertical', onSelect: () => handleAlignLayer('centerV') },
              { id: 'l.al.bottom', label: 'Align Bottom Edge', onSelect: () => handleAlignLayer('bottom') },
            ],
          },
          {
            id: 'l.arrange',
            label: 'Arrange',
            disabled: layers.length <= 1,
            submenu: [
              { id: 'l.arr.front', label: 'Bring to Front', disabled: activeLayerIdx <= 0, onSelect: () => handleArrangeLayer('front') },
              { id: 'l.arr.forward', label: 'Bring Forward', disabled: activeLayerIdx <= 0, onSelect: () => handleArrangeLayer('forward') },
              { id: 'l.arr.backward', label: 'Send Backward', disabled: activeLayerIdx < 0 || activeLayerIdx >= layers.length - 1, onSelect: () => handleArrangeLayer('backward') },
              { id: 'l.arr.back', label: 'Send to Back', disabled: activeLayerIdx < 0 || activeLayerIdx >= layers.length - 1, onSelect: () => handleArrangeLayer('back') },
            ],
          },
          { type: 'separator', id: 'l.s3' },
          {
            id: 'l.mergeDown',
            label: 'Merge Down',
            shortcut: 'Ctrl+E',
            disabled: activeLayerIdx < 0 || activeLayerIdx >= layers.length - 1,
            onSelect: mergeLayerDown,
          },
          {
            id: 'l.mergeVis',
            label: 'Merge Visible',
            shortcut: 'Ctrl+Shift+E',
            disabled: visibleLayerCount < 2,
            onSelect: handleMergeVisible,
          },
          {
            id: 'l.stampVis',
            label: 'Stamp Visible to New Layer',
            shortcut: 'Ctrl+Alt+Shift+E',
            disabled: layers.length === 0,
            onSelect: handleStampVisible,
          },
          { id: 'l.flatten', label: 'Flatten Image', disabled: layers.length <= 1, onSelect: flattenDocument },
        ],
      },
      {
        id: 'select',
        label: 'Select',
        items: [
          { id: 's.all', label: 'Select All', shortcut: 'Ctrl+A', onSelect: handleSelectAll },
          { id: 's.deselect', label: 'Deselect', shortcut: 'Ctrl+D', disabled: !hasActiveSelection, onSelect: () => setSelection(null) },
          { id: 's.inverse', label: 'Inverse Selection', shortcut: 'Ctrl+Shift+I', disabled: !hasActiveSelection, onSelect: handleInvertSelection },
          { type: 'separator', id: 's.s0' },
          { id: 's.colorRange', label: 'Color Range...', onSelect: () => setIsColorRangeOpen(true) },
          { id: 's.quick', label: 'Quick Selection Brush', shortcut: 'A', onSelect: () => setActiveTool('quickSelect') },
          { id: 's.wand', label: 'Magic Wand Tool', shortcut: 'W', onSelect: () => setActiveTool('wand') },
          { id: 's.lasso', label: 'Freehand Lasso Tool', shortcut: 'L', onSelect: () => setActiveTool('lasso') },
          { id: 's.poly', label: 'Polygonal Lasso Tool', shortcut: 'K', onSelect: () => setActiveTool('polyLasso') },
          { type: 'separator', id: 's.s1' },
          { id: 's.feather8', label: 'Feather Selection (8 px)', disabled: !hasActiveSelection, onSelect: () => handleFeatherSelection(8) },
          { id: 's.feather20', label: 'Feather Selection (20 px)', disabled: !hasActiveSelection, onSelect: () => handleFeatherSelection(20) },
          { id: 's.expand', label: 'Expand Selection (+16 px)', disabled: !hasActiveSelection, onSelect: () => handleModifySelection(16) },
          { id: 's.contract', label: 'Contract Selection (-16 px)', disabled: !hasActiveSelection, onSelect: () => handleModifySelection(-16) },
          {
            id: 's.shape',
            label: 'Marquee Shape',
            submenu: [
              {
                id: 's.shape.rect',
                label: 'Rectangular Marquee',
                checked: marqueeShape === 'rect',
                onSelect: () => {
                  setMarqueeShape('rect');
                  setActiveTool('marquee');
                  if (selection) setSelection({ ...selection, shape: 'rect' });
                },
              },
              {
                id: 's.shape.ellipse',
                label: 'Elliptical Marquee',
                checked: marqueeShape === 'ellipse',
                onSelect: () => {
                  setMarqueeShape('ellipse');
                  setActiveTool('marquee');
                  if (selection) setSelection({ ...selection, shape: 'ellipse' });
                },
              },
            ],
          },
          { type: 'separator', id: 's.s2' },
          { id: 's.viaCopy', label: 'Copy Selection to New Layer', shortcut: 'Ctrl+J', disabled: !hasActiveSelection || !activeLayer, onSelect: handleLayerViaCopy },
          { id: 's.toMask', label: 'Create Layer Mask from Selection', disabled: !hasActiveSelection || !activeLayer, onSelect: () => handleAddLayerMask('selection') },
          { id: 's.caf', label: 'Content-Aware Fill Selection', disabled: !hasActiveSelection || !layerEditable, onSelect: handleContentAwareFill },
          { id: 's.fill', label: 'Fill Selection...', disabled: !hasActiveSelection || !layerEditable, onSelect: () => setFillStrokeMode('fill') },
          { id: 's.stroke', label: 'Stroke Selection...', disabled: !hasActiveSelection || !layerEditable, onSelect: () => setFillStrokeMode('stroke') },
          {
            id: 's.crop',
            label: 'Crop Canvas to Selection',
            disabled: !hasActiveSelection || Boolean(selection?.inverted),
            onSelect: () => {
              if (selection && !selection.inverted) {
                applyCrop({ x: selection.x, y: selection.y, w: selection.w, h: selection.h });
              }
            },
          },
        ],
      },
      {
        id: 'filter',
        label: 'Filter',
        items: [
          {
            id: 'fl.liquify',
            label: 'Liquify & Warp Studio...',
            disabled: !layerEditable,
            onSelect: () => setIsLiquifyOpen(true),
          },
          { type: 'separator', id: 'fl.s0' },
          {
            id: 'fl.blur',
            label: 'Blur',
            disabled: !layerEditable,
            submenu: [
              { id: 'fl.blur.gauss', label: 'Gaussian Blur...', onSelect: () => setActiveFilterDialog('gaussianBlur') },
              { id: 'fl.blur.lens', label: 'Lens Blur (Bokeh)...', onSelect: () => setActiveFilterDialog('lensBlur') },
              { id: 'fl.blur.surface', label: 'Surface Blur (Bilateral)...', onSelect: () => setActiveFilterDialog('surfaceBlur') },
              { id: 'fl.blur.box', label: 'Box Blur...', onSelect: () => setActiveFilterDialog('boxBlur') },
              { id: 'fl.blur.motion', label: 'Motion Blur...', onSelect: () => setActiveFilterDialog('motionBlur') },
              { id: 'fl.blur.radial', label: 'Radial Zoom / Spin Blur...', onSelect: () => setActiveFilterDialog('radialBlur') },
              { id: 'fl.blur.tilt', label: 'Tilt-Shift Miniature Blur...', onSelect: () => setActiveFilterDialog('tiltShift') },
            ],
          },
          {
            id: 'fl.sharpen',
            label: 'Sharpen',
            disabled: !layerEditable,
            submenu: [
              { id: 'fl.sh.crisp', label: 'Crisp Sharpen', onSelect: () => runPixelFilter('Sharpen', (c) => applySharpenFilter(c, 0.55)) },
              { id: 'fl.sh.usm', label: 'Unsharp Mask...', onSelect: () => setActiveFilterDialog('unsharpMask') },
              { id: 'fl.sh.hp', label: 'High Pass (Detail Enhance)...', onSelect: () => setActiveFilterDialog('highPass') },
            ],
          },
          {
            id: 'fl.distort',
            label: 'Distort & Optics',
            disabled: !layerEditable,
            submenu: [
              { id: 'fl.ds.lensCorr', label: 'Lens Correction (Barrel / Vignette)...', onSelect: () => setActiveFilterDialog('lensCorrection') },
              { id: 'fl.ds.chrom', label: 'Chromatic Aberration (RGB Split)...', onSelect: () => setActiveFilterDialog('chromaticAberration') },
              { id: 'fl.ds.twirl', label: 'Twirl Distortion...', onSelect: () => setActiveFilterDialog('twirl') },
              { id: 'fl.ds.spherize', label: 'Spherize / Pinch...', onSelect: () => setActiveFilterDialog('spherize') },
            ],
          },
          {
            id: 'fl.render',
            label: 'Render & Lighting',
            disabled: !layerEditable,
            submenu: [
              { id: 'fl.rn.lights', label: 'Studio Lighting Effects...', onSelect: () => setActiveFilterDialog('lightingEffects') },
              { id: 'fl.rn.clouds', label: 'Fractal Clouds Render...', onSelect: () => setActiveFilterDialog('clouds') },
            ],
          },
          {
            id: 'fl.stylize',
            label: 'Stylize & Artistic',
            disabled: !layerEditable,
            submenu: [
              { id: 'fl.st.oil', label: 'Oil Painting...', onSelect: () => setActiveFilterDialog('oilPaint') },
              { id: 'fl.st.pencil', label: 'Graphite Pencil Sketch...', onSelect: () => setActiveFilterDialog('pencilSketch') },
              { id: 'fl.st.halftone', label: 'Halftone Dot Screen...', onSelect: () => setActiveFilterDialog('halftone') },
              { id: 'fl.st.glitch', label: 'Glitch & VHS Scanlines...', onSelect: () => setActiveFilterDialog('glitch') },
              { type: 'separator', id: 'fl.st.s1' },
              { id: 'fl.st.emboss', label: 'Relief Emboss...', onSelect: () => setActiveFilterDialog('emboss') },
              { id: 'fl.st.edge', label: 'Edge Detect (Sobel)', onSelect: () => runPixelFilter('Edge Detect', applyEdgeDetectFilter) },
              { id: 'fl.st.pixel', label: 'Pixelate Mosaic...', onSelect: () => setActiveFilterDialog('pixelate') },
              { id: 'fl.st.post', label: 'Posterize...', onSelect: () => setActiveFilterDialog('posterize') },
              { id: 'fl.st.thresh', label: 'Threshold...', onSelect: () => setActiveFilterDialog('threshold') },
              { id: 'fl.st.solar', label: 'Solarize...', onSelect: () => setActiveFilterDialog('solarize') },
              { id: 'fl.st.vignette', label: 'Bake Radial Vignette...', onSelect: () => setActiveFilterDialog('vignette') },
            ],
          },
          {
            id: 'fl.noise',
            label: 'Noise',
            disabled: !layerEditable,
            submenu: [
              { id: 'fl.no.grain', label: 'Add Analog Film Grain...', onSelect: () => setActiveFilterDialog('filmGrain') },
              { id: 'fl.no.median', label: 'Median Denoise (3×3)', onSelect: () => runPixelFilter('Median Denoise', applyMedianDenoiseFilter) },
            ],
          },
          {
            id: 'fl.color',
            label: 'Color & Tone',
            disabled: !layerEditable,
            submenu: [
              { id: 'fl.co.tone', label: 'Auto Tone', onSelect: () => runPixelFilter('Auto Tone', applyAutoToneFilter) },
              { id: 'fl.co.contrast', label: 'Auto Contrast', onSelect: () => runPixelFilter('Auto Contrast', applyAutoContrastFilter) },
              { id: 'fl.co.color', label: 'Auto Color Balance', onSelect: () => runPixelFilter('Auto Color', applyAutoColorFilter) },
              { type: 'separator', id: 'fl.co.s1' },
              { id: 'fl.co.gray', label: 'Grayscale', onSelect: () => runPixelFilter('Grayscale', applyDesaturatePixelsFilter) },
              { id: 'fl.co.sepia', label: 'Vintage Sepia', onSelect: () => runPixelFilter('Sepia', applySepiaPixelsFilter) },
              { id: 'fl.co.inv', label: 'Invert Colors', onSelect: () => runPixelFilter('Invert', applyInvertPixelsFilter) },
              { type: 'separator', id: 'fl.co.s2' },
              { id: 'fl.co.bgr', label: 'Channel Swap: RGB → BGR', onSelect: () => runPixelFilter('Channel Swap (BGR)', (c) => applyChannelSwapFilter(c, 'bgr')) },
              { id: 'fl.co.rbg', label: 'Channel Swap: RGB → RBG', onSelect: () => runPixelFilter('Channel Swap (RBG)', (c) => applyChannelSwapFilter(c, 'rbg')) },
              { id: 'fl.co.gbr', label: 'Channel Swap: RGB → GBR', onSelect: () => runPixelFilter('Channel Swap (GBR)', (c) => applyChannelSwapFilter(c, 'gbr')) },
            ],
          },
        ],
      },
      {
        id: 'view',
        label: 'View',
        items: [
          {
            id: 'v.zoomIn',
            label: 'Zoom In',
            shortcut: 'Ctrl++',
            onSelect: () => setZoom((z) => Number(Math.min(8, z * 1.25).toFixed(3))),
          },
          {
            id: 'v.zoomOut',
            label: 'Zoom Out',
            shortcut: 'Ctrl+-',
            onSelect: () => setZoom((z) => Number(Math.max(0.08, z * 0.8).toFixed(3))),
          },
          { id: 'v.fit', label: 'Fit on Screen', shortcut: 'Ctrl+0', onSelect: () => fitCanvasToViewport(docWidth, docHeight) },
          {
            id: 'v.100',
            label: 'Actual Pixels (100%)',
            shortcut: 'Ctrl+1',
            onSelect: () => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            },
          },
          {
            id: 'v.200',
            label: '200% Magnification',
            onSelect: () => {
              setZoom(2);
              setPan({ x: 0, y: 0 });
            },
          },
          { type: 'separator', id: 'v.s1' },
          { id: 'v.compare', label: 'Before / After Split Compare', shortcut: '\\', checked: splitCompare, onSelect: () => setSplitCompare((v) => !v) },
          { id: 'v.smart', label: 'Smart Guides (Magnetic Snap)', checked: smartGuidesEnabled, onSelect: () => setSmartGuidesEnabled((v) => !v) },
          { id: 'v.rulers', label: 'Show Rulers', shortcut: 'Ctrl+R', checked: showRulers, onSelect: () => setShowRulers((r) => !r) },
          { id: 'v.grid', label: 'Show Grid Overlay', shortcut: "Ctrl+'", checked: showGrid, onSelect: () => setShowGrid((g) => !g) },
          { id: 'v.checker', label: 'Transparency Checkerboard', checked: showCheckerboard, onSelect: () => setShowCheckerboard((c) => !c) },
          { type: 'separator', id: 'v.s1b' },
          {
            id: 'v.guides',
            label: 'Guides',
            submenu: [
              { id: 'v.g.h', label: 'Add Horizontal Center Guide', onSelect: () => handleAddGuide('h') },
              { id: 'v.g.v', label: 'Add Vertical Center Guide', onSelect: () => handleAddGuide('v') },
              { type: 'separator', id: 'v.g.s1' },
              { id: 'v.g.clear', label: 'Clear All Guides', disabled: guides.length === 0, onSelect: () => setGuides([]) },
            ],
          },
          { type: 'separator', id: 'v.s2' },
          {
            id: 'v.theme',
            label: 'Interface Theme',
            submenu: [
              { id: 'v.th.dark', label: 'Dark Mode', checked: studioTheme === 'dark', onSelect: () => setTheme('dark') },
              { id: 'v.th.passive', label: 'Passive Mode', checked: studioTheme === 'passive', onSelect: () => setTheme('passive') },
              { id: 'v.th.light', label: 'Light Mode', checked: studioTheme === 'light', onSelect: () => setTheme('light') },
            ],
          },
        ],
      },
      {
        id: 'window',
        label: 'Window',
        items: [
          {
            id: 'w.inspector',
            label: 'Inspector Sidebar',
            checked: isInspectorOpen,
            onSelect: () => setIsInspectorOpen((o) => !o),
          },
          { type: 'separator', id: 'w.s1' },
          {
            id: 'w.layers',
            label: 'Layers Panel',
            checked: isInspectorOpen && inspectorTab === 'layers',
            onSelect: () => {
              setIsInspectorOpen(true);
              setInspectorTab('layers');
            },
          },
          {
            id: 'w.adjust',
            label: 'Color & Adjustments Panel',
            checked: isInspectorOpen && inspectorTab === 'adjust',
            onSelect: () => {
              setIsInspectorOpen(true);
              setInspectorTab('adjust');
            },
          },
          {
            id: 'w.color',
            label: 'Navigator & Swatches Panel',
            checked: isInspectorOpen && inspectorTab === 'color',
            onSelect: () => {
              setIsInspectorOpen(true);
              setInspectorTab('color');
            },
          },
          {
            id: 'w.info',
            label: 'Histogram, Info & History Panel',
            checked: isInspectorOpen && inspectorTab === 'info',
            onSelect: () => {
              setIsInspectorOpen(true);
              setInspectorTab('info');
            },
          },
          ...(isStandalone
            ? []
            : [
                { type: 'separator' as const, id: 'w.s2' },
                {
                  id: 'w.suite',
                  label: 'Creative Suite Workspaces',
                  submenu: WORKSPACE_TABS.map((ws) => ({
                    id: `w.ws.${ws.id}`,
                    label: ws.label,
                    checked: desktopShopTab === ws.id,
                    onSelect: () => setDesktopShopTab(ws.id),
                  })),
                },
              ]),
        ],
      },
    ],
    [
      activeLayer,
      activeLayerIdx,
      addFillLayer,
      addNewRasterLayer,
      applyCrop,
      bgColor,
      closePhotopeaStudio,
      deleteLayer,
      deleteSelectedPixels,
      desktopShopTab,
      docHeight,
      docWidth,
      duplicateActiveLayer,
      fgColor,
      fitCanvasToViewport,
      flattenDocument,
      guides.length,
      handleAddCenteredShapeLayer,
      handleAddCenteredTextLayer,
      handleAddGuide,
      handleAddLayerMask,
      handleAlignLayer,
      handleApplyFillDialog,
      handleArrangeLayer,
      handleCopyRegion,
      handleCopyToClipboard,
      handleDeleteLayerMask,
      handleFeatherSelection,
      handleInvertLayerMask,
      handleInvertSelection,
      handleLayerViaCopy,
      handleMergeVisible,
      handleModifySelection,
      handlePasteAsLayer,
      handleQuickExportPng,
      handleRedo,
      handleRevertToOriginal,
      handleSelectAll,
      handleStampVisible,
      handleToggleClippingMask,
      handleToggleLayerMask,
      handleTransformDocument,
      handleTrimTransparent,
      handleUndo,
      hasActiveSelection,
      history,
      historyIndex,
      inspectorTab,
      isInspectorOpen,
      layerEditable,
      layers.length,
      marqueeShape,
      mergeLayerDown,
      rasterizeActiveLayer,
      runPixelFilter,
      selection,
      setDesktopShopTab,
      setTheme,
      showCheckerboard,
      showGrid,
      showRulers,
      smartGuidesEnabled,
      splitCompare,
      startFreeTransform,
      studioTheme,
      updateActiveLayer,
      visibleLayerCount,
    ]
  );

  // Global keyboard shortcuts while DesktopShop is open
  useEffect(() => {
    if (!isPhotopeaOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((o) => !o);
        setCommandQuery('');
        setTimeout(() => commandInputRef.current?.focus(), 20);
        return;
      }

      if (e.key === 'Escape') {
        if (activeProAdjustment) {
          setActiveProAdjustment(null);
          return;
        }
        if (isLayerStylesOpen) {
          setIsLayerStylesOpen(false);
          return;
        }
        if (unsavedPrompt) {
          if (!isSavingBeforeContinue) setUnsavedPrompt(null);
          return;
        }
        if (editingTextLayerId) {
          cancelTextEdit();
          return;
        }
        if (isFreeTransforming) {
          cancelFreeTransform();
          return;
        }
        if (activeFilterDialog) {
          setActiveFilterDialog(null);
          return;
        }
        if (fillStrokeMode) {
          setFillStrokeMode(null);
          return;
        }
        if (isCanvasSizeOpen) {
          setIsCanvasSizeOpen(false);
          return;
        }
        if (isImageSizeOpen) {
          setIsImageSizeOpen(false);
          return;
        }
        if (isCommandPaletteOpen) {
          setIsCommandPaletteOpen(false);
          return;
        }
        if (isExportModalOpen) {
          setIsExportModalOpen(false);
          return;
        }
        if (isNewDocModalOpen) {
          setIsNewDocModalOpen(false);
          return;
        }
        if (lassoDraft) {
          setLassoDraft(null);
          return;
        }
        if (cropRect) {
          setCropRect(null);
          return;
        }
        if (selection) {
          setSelection(null);
          return;
        }
        if (isFullscreen) {
          setIsFullscreen(false);
          try {
            if (document.fullscreenElement) {
              document.exitFullscreen().catch(() => {});
            }
          } catch {}
          setTimeout(() => fitCanvasToViewport(docWidth, docHeight), 60);
          return;
        }
        return;
      }

      if (e.key === 'Enter' && isFreeTransforming && !isInput) {
        e.preventDefault();
        commitFreeTransform();
        return;
      }

      if (isInput) return;
      if (desktopShopTab !== 'editor') return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsSpaceHeld(true);
        return;
      }

      const mod = e.metaKey || e.ctrlKey;
      const keyLow = e.key.toLowerCase();

      if (mod && keyLow === 't') {
        e.preventDefault();
        startFreeTransform();
        return;
      }

      if (mod && keyLow === 'l') {
        e.preventDefault();
        setActiveProAdjustment('levels');
        return;
      }

      if (mod && keyLow === 'm') {
        e.preventDefault();
        setActiveProAdjustment('curves');
        return;
      }

      if (mod && keyLow === 'b') {
        e.preventDefault();
        setActiveProAdjustment('colorBalance');
        return;
      }

      if (mod && keyLow === 'u') {
        e.preventDefault();
        setActiveProAdjustment('hsl');
        return;
      }

      if (!mod && e.key === '\\') {
        e.preventDefault();
        setSplitCompare((v) => !v);
        return;
      }

      if (mod && keyLow === 'n') {
        e.preventDefault();
        setIsNewDocModalOpen(true);
        return;
      }

      if (mod && keyLow === 'o') {
        e.preventDefault();
        fileInputRef.current?.click();
        return;
      }

      if (mod && keyLow === 's') {
        e.preventDefault();
        setIsExportModalOpen(true);
        return;
      }

      if (mod && keyLow === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }

      if (mod && keyLow === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (mod && keyLow === 'a') {
        e.preventDefault();
        handleSelectAll();
        return;
      }

      if (mod && keyLow === 'c') {
        e.preventDefault();
        handleCopyRegion(e.shiftKey, false);
        return;
      }

      if (mod && keyLow === 'x') {
        e.preventDefault();
        handleCopyRegion(false, true);
        return;
      }

      if (mod && keyLow === 'v') {
        e.preventDefault();
        handlePasteAsLayer();
        return;
      }

      if (mod && e.shiftKey && keyLow === 'i') {
        e.preventDefault();
        handleInvertSelection();
        return;
      }

      if (mod && keyLow === 'j') {
        e.preventDefault();
        handleLayerViaCopy();
        return;
      }

      if (mod && keyLow === 'e') {
        e.preventDefault();
        if (e.shiftKey && e.altKey) handleStampVisible();
        else if (e.shiftKey) handleMergeVisible();
        else mergeLayerDown();
        return;
      }

      if (mod && keyLow === 'd') {
        e.preventDefault();
        setSelection(null);
        return;
      }

      if (mod && keyLow === 'r') {
        e.preventDefault();
        setShowRulers((r) => !r);
        return;
      }

      if (mod && e.key === "'") {
        e.preventDefault();
        setShowGrid((g) => !g);
        return;
      }

      if (mod && e.key === '0') {
        e.preventDefault();
        fitCanvasToViewport(docWidth, docHeight);
        return;
      }

      if (mod && e.key === '1') {
        e.preventDefault();
        setZoom(1);
        setPan({ x: 0, y: 0 });
        return;
      }

      if (mod && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        setZoom((z) => Number(Math.min(8, z * 1.25).toFixed(3)));
        return;
      }

      if (mod && e.key === '-') {
        e.preventDefault();
        setZoom((z) => Number(Math.max(0.08, z * 0.8).toFixed(3)));
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selection) {
          e.preventDefault();
          deleteSelectedPixels();
        }
        return;
      }

      // Brush size brackets
      if (e.key === '[') {
        setBrushSize((s) => Math.max(1, s - 4));
        return;
      }
      if (e.key === ']') {
        setBrushSize((s) => Math.min(240, s + 4));
        return;
      }

      // Swap / reset colors
      if (keyLow === 'x' && !mod) {
        setFgColor(bgColor);
        setBgColor(fgColor);
        return;
      }
      if (keyLow === 'd' && !mod) {
        setFgColor('#000000');
        setBgColor('#FFFFFF');
        return;
      }

      // New layer shortcut Shift+N
      if (e.shiftKey && !mod && keyLow === 'n') {
        e.preventDefault();
        addNewRasterLayer();
        return;
      }

      // Tool hotkeys
      const k = e.key.toUpperCase();
      const matched = TOOLS.find((t) => t.shortcut === k);
      if (matched && !e.ctrlKey && !e.metaKey && !e.altKey) {
        setActiveTool(matched.id);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setIsSpaceHeld(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    isPhotopeaOpen,
    desktopShopTab,
    activeFilterDialog,
    activeProAdjustment,
    isLayerStylesOpen,
    editingTextLayerId,
    cancelTextEdit,
    isFreeTransforming,
    lassoDraft,
    fillStrokeMode,
    isCanvasSizeOpen,
    isImageSizeOpen,
    isCommandPaletteOpen,
    isExportModalOpen,
    isNewDocModalOpen,
    isFullscreen,
    cropRect,
    selection,
    bgColor,
    fgColor,
    docWidth,
    docHeight,
    addNewRasterLayer,
    cancelFreeTransform,
    commitFreeTransform,
    startFreeTransform,
    handleUndo,
    handleRedo,
    handleSelectAll,
    handleCopyRegion,
    handlePasteAsLayer,
    handleInvertSelection,
    handleLayerViaCopy,
    handleMergeVisible,
    handleStampVisible,
    mergeLayerDown,
    fitCanvasToViewport,
    deleteSelectedPixels,
    unsavedPrompt,
    isSavingBeforeContinue,
  ]);

  if (!effectiveIsOpen) return null;

  const toggleFullscreen = () => {
    const next = !isFullscreen;
    setIsFullscreen(next);
    try {
      if (next && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else if (!next && document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    } catch {}
    setTimeout(() => fitCanvasToViewport(docWidth, docHeight), 60);
  };

  const isBrushRingTool =
    activeTool === 'brush' ||
    activeTool === 'eraser' ||
    activeTool === 'clone' ||
    activeTool === 'heal' ||
    activeTool === 'dodge' ||
    activeTool === 'blurBrush' ||
    activeTool === 'smudge' ||
    activeTool === 'quickSelect';

  const viewportCursor = isSpaceHeld || activeTool === 'hand'
    ? 'cursor-grab active:cursor-grabbing'
    : activeTool === 'move'
    ? 'cursor-move'
    : activeTool === 'zoom'
    ? 'cursor-zoom-in'
    : activeTool === 'text'
    ? 'cursor-text'
    : isBrushRingTool
    ? 'cursor-none'
    : 'cursor-crosshair';

  const setAdjustment = (key: keyof LayerAdjustments, val: number) => {
    updateActiveLayer((l) => ({
      ...l,
      adjustments: { ...l.adjustments, [key]: val },
    }));
  };

  const applyPreset = (presetAdj: Partial<LayerAdjustments>, presetName: string) => {
    updateActiveLayer(
      (l) => ({
        ...l,
        adjustments: { ...DEFAULT_ADJUSTMENTS, ...presetAdj },
      }),
      `Preset: ${presetName}`
    );
  };

  const gradientPreview = pointerStateRef.current.active && pointerStateRef.current.mode === 'gradient' && pointerStateRef.current.gradientEnd
    ? {
        x0: pointerStateRef.current.startDocX,
        y0: pointerStateRef.current.startDocY,
        x1: pointerStateRef.current.gradientEnd.x,
        y1: pointerStateRef.current.gradientEnd.y,
      }
    : null;

  return (
    <div
      className={
        isStandalone || isFullscreen
          ? `fixed inset-0 z-[120] w-screen h-screen rounded-none border-0 flex flex-col select-none overflow-hidden ${T.shell}`
          : `${getStudioBannerWindowClass(studioTheme)} select-none animate-in fade-in duration-150`
      }
      onDragOver={(e) => {
        if (effectiveTab !== 'editor') return;
        e.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={(e) => {
        if (effectiveTab !== 'editor') return;
        if (e.currentTarget === e.target) setIsDraggingFile(false);
      }}
      onDrop={(e) => {
        if (effectiveTab !== 'editor') return;
        e.preventDefault();
        setIsDraggingFile(false);
        if (e.dataTransfer.files?.length) {
          handleImportFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Hidden File Input (Images & PSD) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.psd"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            handleImportFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* 1. TOP APPLICATION HEADER BAR */}
      <header className={`h-11 w-full border-b flex items-center justify-between gap-2 px-3 shrink-0 ${T.bar}`}>
        {/* Left: Studio Branding & Active Canvas Dimensions */}
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          <div
            className="w-7 h-7 flex items-center justify-center shrink-0"
            title={isStandalone ? `${brandName} — Photo & Digital Art Studio` : 'MyDesktop Studio — mydesktop.club Creative Suite'}
          >
            <img
              src={brandIconSrc}
              alt={brandName}
              width={28}
              height={28}
              className="w-full h-full object-contain drop-shadow-[0_1px_4px_rgba(0,0,0,0.35)]"
            />
          </div>
          <div className="flex items-center gap-1.5 min-w-0">
            <span className={`text-xs font-bold tracking-tight whitespace-nowrap shrink-0 ${T.textPrimary}`}>
              {brandName}
            </span>
            <span className={`hidden sm:inline ${T.textMuted}`}>·</span>
            <span className={`text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0 hidden sm:inline ${T.textMuted}`}>
              {docWidth} × {docHeight}
            </span>
          </div>
        </div>

        {/* Center: 5-Workspace Suite Switcher (hidden in standalone Kingfisher mode) */}
        {!isStandalone && (
          <nav
            aria-label="MyDesktop Studio Workspaces"
            className={`flex items-center p-0.5 rounded-[8px] border overflow-x-auto max-w-full ${T.tabContainer}`}
          >
            {WORKSPACE_TABS.map((ws) => {
              const Icon = ws.icon;
              const isActive = desktopShopTab === ws.id;
              return (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => {
                    if (ws.id === 'editor') {
                      setActiveAiCreation(null);
                    }
                    setDesktopShopTab(ws.id);
                  }}
                  className={`h-7 px-2.5 rounded-[6px] text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive ? T.tabActive : T.tabInactive
                  }`}
                  title={ws.label}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden md:inline">{ws.shortLabel}</span>
                </button>
              );
            })}
          </nav>
        )}

        {/* Right: Command Palette, Live 3-Theme Switcher, Export, Inspector, Fullscreen, Close */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setIsCommandPaletteOpen(true);
              setCommandQuery('');
              setTimeout(() => commandInputRef.current?.focus(), 20);
            }}
            className={`hidden xl:flex h-7.5 px-2 rounded-[7px] border text-[11px] font-medium items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${T.btnSecondary}`}
            title="Open Command Palette (Ctrl+K)"
          >
            <Command className="w-3 h-3" />
            <kbd className={`px-1 py-0.2 rounded border text-[10px] font-mono ${T.kbd}`}>Ctrl+K</kbd>
          </button>

          {/* 3-Mode Theme Switcher */}
          <div className={`hidden sm:flex items-center p-0.5 rounded-[7px] border ${T.tabContainer}`} title="Switch studio theme">
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`h-6 px-2 rounded-[5px] text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                studioTheme === 'dark' ? T.tabActive : T.tabInactive
              }`}
              title="Dark Mode"
            >
              <Moon className="w-3 h-3" />
              <span className="hidden 2xl:inline">Dark</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('passive')}
              className={`h-6 px-2 rounded-[5px] text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                studioTheme === 'passive' ? T.tabActive : T.tabInactive
              }`}
              title="Passive Mode"
            >
              <Contrast className="w-3 h-3" />
              <span className="hidden 2xl:inline">Passive</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`h-6 px-2 rounded-[5px] text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                studioTheme === 'light' ? T.tabActive : T.tabInactive
              }`}
              title="Light Mode"
            >
              <Sun className="w-3 h-3" />
              <span className="hidden 2xl:inline">Light</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsExportModalOpen(true)}
            className={`h-7.5 px-2.5 sm:px-3 rounded-[7px] border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${T.btnPrimary}`}
            title="Export active canvas as PNG, JPG, WebP, or Layered PSD (Ctrl+S)"
          >
            <Download className="w-3.5 h-3.5 text-white" />
            <span className="hidden sm:inline">Export</span>
          </button>

          {effectiveTab === 'editor' && (
            <button
              type="button"
              onClick={() => setIsInspectorOpen((o) => !o)}
              className={`h-7.5 w-7.5 rounded-[7px] flex items-center justify-center transition-colors cursor-pointer ${T.btnGhost}`}
              title={isInspectorOpen ? 'Collapse Inspector' : 'Open Inspector'}
            >
              {isInspectorOpen ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />}
            </button>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            className={`h-7.5 w-7.5 rounded-[7px] hidden sm:flex items-center justify-center transition-colors cursor-pointer ${T.btnGhost}`}
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>

          {!isStandalone && (
            <button
              type="button"
              onClick={handleExitApp}
              className={`h-7.5 w-7.5 rounded-[7px] flex items-center justify-center transition-colors cursor-pointer hover:bg-rose-500/20 hover:text-rose-500 ${T.btnGhost}`}
              title="Exit MyDesktop Studio"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* 1B. CLASSIC PHOTOCRAFT MENU BAR (File, Edit, Image, Layer, Select, Filter, View, Window) */}
      {desktopShopTab === 'editor' && (
        <EditorMenuBar
          menus={editorMenus}
          T={T}
          docTitle={docTitle}
          docDimensions={`${docWidth} × ${docHeight} px`}
          activeSelectionLabel={
            hasActiveSelection && selection
              ? `${selection.inverted ? 'Inverted ' : ''}Selection: ${Math.round(selection.w)}×${Math.round(selection.h)}`
              : null
          }
        />
      )}

      {/* 1C. MULTI-DOCUMENT TAB BAR */}
      {desktopShopTab === 'editor' && (
        <div className={`h-7.5 w-full border-b px-2 flex items-center gap-1 overflow-x-auto shrink-0 ${T.bar}`}>
          {(docTabs.length > 0
            ? docTabs
            : [
                {
                  id: activeDocTabId,
                  title: docTitle,
                  width: docWidth,
                  height: docHeight,
                  history,
                  historyIndex,
                  savedHistoryId,
                  hasUncommittedChanges,
                },
              ]
          ).map((tab) => {
            const isCur = tab.id === activeDocTabId;
            const titleLabel = isCur ? docTitle : tab.title;
            const dimsLabel = isCur ? `${docWidth}×${docHeight}` : `${tab.width}×${tab.height}`;
            const tabDirty = isDocumentTabDirty(tab);
            return (
              <div
                key={tab.id}
                onClick={() => switchDocumentTab(tab.id)}
                className={`h-6 px-2.5 rounded-t-[6px] border-x border-t text-[11px] flex items-center gap-2 cursor-pointer shrink-0 transition-colors ${
                  isCur ? T.tabActive : `${T.btnGhost} border-transparent`
                }`}
              >
                <span className="font-semibold max-w-[140px] truncate flex items-center gap-1">
                  {tabDirty && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0"
                      title="Unsaved changes"
                    />
                  )}
                  <span className="truncate">{titleLabel}</span>
                </span>
                <span className={`text-[10px] font-mono tabular-nums ${isCur ? 'opacity-80' : T.textMuted}`}>
                  {dimsLabel}
                </span>
                {docTabs.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeDocumentTab(tab.id);
                    }}
                    className="w-4 h-4 rounded hover:bg-black/20 flex items-center justify-center cursor-pointer"
                    title="Close Tab"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={createBlankDocumentTab}
            className={`h-5.5 px-1.5 rounded-[5px] text-[10px] font-semibold flex items-center gap-1 cursor-pointer shrink-0 ${T.btnGhost}`}
            title="New Canvas Tab"
          >
            <Plus className="w-3 h-3" />
            <span>New Tab</span>
          </button>
        </div>
      )}

      {/* 2. CONTEXTUAL TOOL OPTIONS BAR (Editor Workspace) */}
      <div className={`${desktopShopTab === 'editor' ? 'flex' : 'hidden'} h-9.5 w-full border-b px-3 items-center gap-2.5 overflow-x-auto shrink-0 text-xs ${T.subBar}`}>
        {/* Document File & Undo/Redo Quick Controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setIsNewDocModalOpen(true)}
            className={`h-6.5 px-2 rounded-[5px] text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${T.btnGhost}`}
            title="Create new blank canvas"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`h-6.5 px-2 rounded-[5px] text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${T.btnGhost}`}
            title="Import PNG, JPG, WebP, or layered PSD"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Open / PSD</span>
          </button>
          <div className={`w-px h-3.5 mx-0.5 ${T.divider}`} />
          <button
            type="button"
            onClick={handleUndo}
            disabled={historyIndex <= 0}
            className={`h-6.5 w-6.5 rounded-[5px] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${T.btnGhost}`}
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={historyIndex >= history.length - 1}
            className={`h-6.5 w-6.5 rounded-[5px] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${T.btnGhost}`}
            title="Redo (Ctrl+Shift+Z)"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className={`w-px h-4 shrink-0 ${T.divider}`} />
        <span className={`font-semibold whitespace-nowrap shrink-0 ${T.textPrimary}`}>
          {TOOLS.find((t) => t.id === activeTool)?.label}
        </span>
        <div className={`w-px h-4 shrink-0 ${T.divider}`} />

        {/* Move & Transform Options */}
        {activeTool === 'move' && activeLayer && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={isFreeTransforming ? commitFreeTransform : startFreeTransform}
              className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                isFreeTransforming ? T.btnPrimary : T.btnSecondary
              }`}
              title="Interactive Free Transform Handles (Ctrl+T)"
            >
              <Scan className="w-3 h-3" />
              <span>{isFreeTransforming ? 'Apply Transform' : 'Free Transform'}</span>
            </button>
            <div className={`w-px h-3.5 ${T.divider}`} />
            <div className="flex items-center gap-0.5" title="Align Active Layer to Canvas">
              <button type="button" onClick={() => handleAlignLayer('left')} className={`w-6 h-6 rounded flex items-center justify-center cursor-pointer ${T.btnGhost}`} title="Align Left">
                <AlignStartVertical className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => handleAlignLayer('centerH')} className={`w-6 h-6 rounded flex items-center justify-center cursor-pointer ${T.btnGhost}`} title="Align Center Horizontal">
                <AlignCenterVertical className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => handleAlignLayer('right')} className={`w-6 h-6 rounded flex items-center justify-center cursor-pointer ${T.btnGhost}`} title="Align Right">
                <AlignEndVertical className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => handleAlignLayer('top')} className={`w-6 h-6 rounded flex items-center justify-center cursor-pointer ${T.btnGhost}`} title="Align Top">
                <AlignStartHorizontal className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => handleAlignLayer('centerV')} className={`w-6 h-6 rounded flex items-center justify-center cursor-pointer ${T.btnGhost}`} title="Align Center Vertical">
                <AlignCenterHorizontal className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => handleAlignLayer('bottom')} className={`w-6 h-6 rounded flex items-center justify-center cursor-pointer ${T.btnGhost}`} title="Align Bottom">
                <AlignEndHorizontal className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className={`w-px h-3.5 ${T.divider}`} />
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={T.textMuted}>Scale</span>
              <input
                type="range"
                min={10}
                max={300}
                value={Math.round(Math.abs(activeLayer.scaleX) * 100)}
                onChange={(e) => {
                  const s = Number(e.target.value) / 100;
                  updateActiveLayer((l) => ({
                    ...l,
                    scaleX: Math.sign(l.scaleX || 1) * s,
                    scaleY: Math.sign(l.scaleY || 1) * s,
                  }));
                }}
                className="w-16 accent-[#0A84FF]"
              />
              <span className="font-mono text-[11px] tabular-nums w-8">
                {Math.round(Math.abs(activeLayer.scaleX) * 100)}%
              </span>
            </label>
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={T.textMuted}>Angle</span>
              <input
                type="range"
                min={-180}
                max={180}
                value={activeLayer.rotation}
                onChange={(e) => updateActiveLayer((l) => ({ ...l, rotation: Number(e.target.value) }))}
                className="w-16 accent-[#0A84FF]"
              />
              <span className="font-mono text-[11px] tabular-nums w-7">{activeLayer.rotation}°</span>
            </label>
            <button
              type="button"
              onClick={() => updateActiveLayer((l) => ({ ...l, scaleX: l.scaleX * -1 }), 'Flip Horizontal')}
              className={`h-6.5 px-1.5 rounded-[5px] border flex items-center cursor-pointer ${T.btnSecondary}`}
              title="Flip Horizontal"
            >
              <FlipHorizontal className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => updateActiveLayer((l) => ({ ...l, scaleY: l.scaleY * -1 }), 'Flip Vertical')}
              className={`h-6.5 px-1.5 rounded-[5px] border flex items-center cursor-pointer ${T.btnSecondary}`}
              title="Flip Vertical"
            >
              <FlipVertical className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => updateActiveLayer((l) => ({ ...l, rotation: (l.rotation + 90) % 360 }), 'Rotate 90°')}
              className={`h-6.5 px-1.5 rounded-[5px] border flex items-center cursor-pointer ${T.btnSecondary}`}
              title="Rotate 90°"
            >
              <RotateCw className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => updateActiveLayer((l) => ({ ...l, x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 }), 'Reset Transform')}
              className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-medium cursor-pointer whitespace-nowrap ${T.btnSecondary}`}
            >
              Reset
            </button>
          </div>
        )}

        {/* Brush / Eraser Options */}
        {(activeTool === 'brush' || activeTool === 'eraser') && (
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-1">
              {BRUSH_PRESETS.map((bp) => (
                <button
                  key={bp.label}
                  type="button"
                  onClick={() => {
                    setBrushHardness(bp.hardness);
                    setBrushOpacity(bp.opacity);
                  }}
                  className={`h-6 px-2 rounded-[5px] border text-[10px] font-medium cursor-pointer whitespace-nowrap ${
                    brushHardness === bp.hardness && brushOpacity === bp.opacity ? T.btnActive : T.btnSecondary
                  }`}
                >
                  {bp.label}
                </button>
              ))}
            </div>
            <div className={`w-px h-3.5 ${T.divider}`} />
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={T.textMuted}>Size</span>
              <input
                type="range"
                min={1}
                max={240}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-20 accent-[#0A84FF]"
              />
              <span className="font-mono text-[11px] tabular-nums w-8">{brushSize}px</span>
            </label>
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={T.textMuted}>Hardness</span>
              <input
                type="range"
                min={0}
                max={100}
                value={brushHardness}
                onChange={(e) => setBrushHardness(Number(e.target.value))}
                className="w-16 accent-[#0A84FF]"
              />
              <span className="font-mono text-[11px] tabular-nums w-8">{brushHardness}%</span>
            </label>
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={T.textMuted}>Opacity</span>
              <input
                type="range"
                min={5}
                max={100}
                value={brushOpacity}
                onChange={(e) => setBrushOpacity(Number(e.target.value))}
                className="w-16 accent-[#0A84FF]"
              />
              <span className="font-mono text-[11px] tabular-nums w-8">{brushOpacity}%</span>
            </label>
            <label className="flex items-center gap-1.5 whitespace-nowrap" title="Brush Flow">
              <span className={T.textMuted}>Flow</span>
              <input
                type="range"
                min={10}
                max={100}
                value={brushDynamics.flow}
                onChange={(e) => setBrushDynamics((d) => ({ ...d, flow: Number(e.target.value) }))}
                className="w-14 accent-[#0A84FF]"
              />
              <span className="font-mono text-[11px] tabular-nums w-7">{brushDynamics.flow}%</span>
            </label>
            <label className="flex items-center gap-1.5 whitespace-nowrap" title="Dab Scatter Jitter">
              <span className={T.textMuted}>Scatter</span>
              <input
                type="range"
                min={0}
                max={100}
                value={brushDynamics.scatter}
                onChange={(e) => setBrushDynamics((d) => ({ ...d, scatter: Number(e.target.value) }))}
                className="w-14 accent-[#0A84FF]"
              />
            </label>
            <select
              value={brushDynamics.symmetry}
              onChange={(e) => setBrushDynamics((d) => ({ ...d, symmetry: e.target.value as SymmetryMode }))}
              className={`h-6.5 px-1.5 rounded-[5px] border text-[11px] ${T.input}`}
              title="Brush Symmetry Mirroring"
            >
              <option value="none">Symmetry: Off</option>
              <option value="horizontal">Mirror Horizontal</option>
              <option value="vertical">Mirror Vertical</option>
              <option value="quad">Quad Mirror (4×)</option>
              <option value="radial">Mandala Radial (6×)</option>
            </select>
            {editingMaskLayerId && editingMaskLayerId === activeLayer?.id && (
              <button
                type="button"
                onClick={() => setEditingMaskLayerId(null)}
                className="h-6 px-2 rounded-[5px] bg-[#0A84FF] text-white text-[10px] font-semibold cursor-pointer whitespace-nowrap"
                title="Currently painting on Layer Mask (white reveals, black hides). Click to return to pixels."
              >
                Editing Mask · Exit
              </button>
            )}
          </div>
        )}

        {/* Clone Stamp Options */}
        {activeTool === 'clone' && (
          <div className="flex items-center gap-2.5 shrink-0">
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={T.textMuted}>Size</span>
              <input type="range" min={4} max={200} value={brushSize} onChange={(e) => setBrushSize(Number(e.target.value))} className="w-20 accent-[#0A84FF]" />
              <span className="font-mono text-[11px] w-8">{brushSize}px</span>
            </label>
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={T.textMuted}>Hardness</span>
              <input type="range" min={0} max={100} value={brushHardness} onChange={(e) => setBrushHardness(Number(e.target.value))} className="w-16 accent-[#0A84FF]" />
              <span className="font-mono text-[11px] w-8">{brushHardness}%</span>
            </label>
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={T.textMuted}>Opacity</span>
              <input type="range" min={10} max={100} value={brushOpacity} onChange={(e) => setBrushOpacity(Number(e.target.value))} className="w-16 accent-[#0A84FF]" />
              <span className="font-mono text-[11px] w-8">{brushOpacity}%</span>
            </label>
            <label className="flex items-center gap-1 cursor-pointer whitespace-nowrap">
              <input type="checkbox" checked={cloneAligned} onChange={(e) => setCloneAligned(e.target.checked)} className="accent-[#0A84FF]" />
              <span>Aligned</span>
            </label>
            <span className={`font-mono text-[11px] px-2 py-0.5 rounded border ${T.card}`}>
              {cloneSource ? `Source: ${Math.round(cloneSource.x)}, ${Math.round(cloneSource.y)}` : 'Alt+Click to set sample source'}
            </span>
          </div>
        )}

        {/* Spot Healing Brush Options */}
        {activeTool === 'heal' && (
          <div className="flex items-center gap-3 shrink-0">
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={T.textMuted}>Size</span>
              <input type="range" min={6} max={160} value={brushSize} onChange={(e) => setBrushSize(Number(e.target.value))} className="w-24 accent-[#0A84FF]" />
              <span className="font-mono text-[11px] w-8">{brushSize}px</span>
            </label>
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={T.textMuted}>Strength</span>
              <input type="range" min={15} max={100} value={healStrength} onChange={(e) => setHealStrength(Number(e.target.value))} className="w-20 accent-[#0A84FF]" />
              <span className="font-mono text-[11px] w-8">{healStrength}%</span>
            </label>
            <span className={`text-[11px] ${T.textMuted}`}>Paint over blemishes, dust, or wires to seamlessly blend surrounding texture</span>
          </div>
        )}

        {/* Dodge / Burn / Sponge Options */}
        {activeTool === 'dodge' && (
          <div className="flex items-center gap-2.5 shrink-0">
            <div className={`flex items-center p-0.5 rounded-[6px] border ${T.tabContainer}`}>
              {(
                [
                  { id: 'dodge', label: 'Dodge' },
                  { id: 'burn', label: 'Burn' },
                  { id: 'saturate', label: 'Saturate' },
                  { id: 'desaturate', label: 'Desaturate' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDodgeMode(m.id)}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${dodgeMode === m.id ? T.tabActive : T.tabInactive}`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <select
              value={dodgeRange}
              onChange={(e) => setDodgeRange(e.target.value as 'shadows' | 'midtones' | 'highlights')}
              className={`h-6.5 px-2 rounded-[5px] border text-[11px] ${T.input}`}
              title="Tonal Range"
            >
              <option value="shadows">Shadows</option>
              <option value="midtones">Midtones</option>
              <option value="highlights">Highlights</option>
            </select>
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={T.textMuted}>Size</span>
              <input type="range" min={6} max={220} value={brushSize} onChange={(e) => setBrushSize(Number(e.target.value))} className="w-20 accent-[#0A84FF]" />
              <span className="font-mono text-[11px] w-8">{brushSize}px</span>
            </label>
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={T.textMuted}>Exposure</span>
              <input type="range" min={5} max={100} value={dodgeExposure} onChange={(e) => setDodgeExposure(Number(e.target.value))} className="w-16 accent-[#0A84FF]" />
              <span className="font-mono text-[11px] w-8">{dodgeExposure}%</span>
            </label>
          </div>
        )}

        {/* Blur / Sharpen Brush Options */}
        {activeTool === 'blurBrush' && (
          <div className="flex items-center gap-2.5 shrink-0">
            <div className={`flex items-center p-0.5 rounded-[6px] border ${T.tabContainer}`}>
              <button
                type="button"
                onClick={() => setBlurBrushMode('blur')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${blurBrushMode === 'blur' ? T.tabActive : T.tabInactive}`}
              >
                Soften / Blur
              </button>
              <button
                type="button"
                onClick={() => setBlurBrushMode('sharpen')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${blurBrushMode === 'sharpen' ? T.tabActive : T.tabInactive}`}
              >
                Crisp Sharpen
              </button>
            </div>
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={T.textMuted}>Size</span>
              <input type="range" min={6} max={180} value={brushSize} onChange={(e) => setBrushSize(Number(e.target.value))} className="w-20 accent-[#0A84FF]" />
              <span className="font-mono text-[11px] w-8">{brushSize}px</span>
            </label>
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={T.textMuted}>Strength</span>
              <input type="range" min={10} max={100} value={blurBrushStrength} onChange={(e) => setBlurBrushStrength(Number(e.target.value))} className="w-20 accent-[#0A84FF]" />
              <span className="font-mono text-[11px] w-8">{blurBrushStrength}%</span>
            </label>
          </div>
        )}

        {/* Smudge Brush Options */}
        {activeTool === 'smudge' && (
          <div className="flex items-center gap-3 shrink-0">
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={T.textMuted}>Size</span>
              <input type="range" min={6} max={180} value={brushSize} onChange={(e) => setBrushSize(Number(e.target.value))} className="w-24 accent-[#0A84FF]" />
              <span className="font-mono text-[11px] w-8">{brushSize}px</span>
            </label>
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={T.textMuted}>Strength</span>
              <input type="range" min={10} max={95} value={smudgeStrength} onChange={(e) => setSmudgeStrength(Number(e.target.value))} className="w-20 accent-[#0A84FF]" />
              <span className="font-mono text-[11px] w-8">{smudgeStrength}%</span>
            </label>
            <span className={`text-[11px] ${T.textMuted}`}>Drag across pixels to push and blend wet paint smoothly</span>
          </div>
        )}

        {/* Marquee Options */}
        {activeTool === 'marquee' && (
          <div className="flex items-center gap-2 shrink-0">
            <div className={`flex items-center p-0.5 rounded-[6px] border ${T.tabContainer}`}>
              <button
                type="button"
                onClick={() => setMarqueeShape('rect')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${marqueeShape === 'rect' ? T.tabActive : T.tabInactive}`}
              >
                Rectangle
              </button>
              <button
                type="button"
                onClick={() => setMarqueeShape('ellipse')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${marqueeShape === 'ellipse' ? T.tabActive : T.tabInactive}`}
              >
                Ellipse
              </button>
            </div>
            {selection && selection.w > 2 && selection.h > 2 && (
              <>
                <button type="button" onClick={() => handleFeatherSelection(8)} className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-medium cursor-pointer whitespace-nowrap ${T.btnSecondary}`}>
                  Feather 8px
                </button>
                <button type="button" onClick={fillSelection} className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-medium cursor-pointer whitespace-nowrap ${T.btnSecondary}`}>
                  Fill
                </button>
                <button type="button" onClick={deleteSelectedPixels} className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-medium cursor-pointer whitespace-nowrap ${T.btnSecondary}`}>
                  Clear
                </button>
                <button type="button" onClick={() => handleAddLayerMask('selection')} className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-medium cursor-pointer whitespace-nowrap ${T.btnSecondary}`}>
                  To Mask
                </button>
                <button
                  type="button"
                  onClick={() => applyCrop({ x: selection.x, y: selection.y, w: selection.w, h: selection.h })}
                  className={`h-6.5 px-2.5 rounded-[5px] border text-[11px] font-semibold cursor-pointer whitespace-nowrap ${T.btnPrimary}`}
                >
                  Crop
                </button>
                <button type="button" onClick={() => setSelection(null)} className={`h-6.5 px-2 rounded-[5px] text-[11px] cursor-pointer ${T.btnGhost}`}>
                  Deselect
                </button>
              </>
            )}
          </div>
        )}

        {/* Freehand Lasso Options */}
        {activeTool === 'lasso' && (
          <div className="flex items-center gap-2 shrink-0">
            <span className={`text-[11px] ${T.textMuted}`}>Draw a freehand loop around any subject</span>
            {selection && selection.w > 2 && selection.h > 2 && (
              <>
                <button type="button" onClick={() => handleFeatherSelection(8)} className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-medium cursor-pointer whitespace-nowrap ${T.btnSecondary}`}>
                  Feather 8px
                </button>
                <button type="button" onClick={handleLayerViaCopy} className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-medium cursor-pointer whitespace-nowrap ${T.btnSecondary}`}>
                  Layer via Copy
                </button>
                <button type="button" onClick={() => handleAddLayerMask('selection')} className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-medium cursor-pointer whitespace-nowrap ${T.btnSecondary}`}>
                  Mask
                </button>
                <button type="button" onClick={deleteSelectedPixels} className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-medium cursor-pointer whitespace-nowrap ${T.btnSecondary}`}>
                  Clear
                </button>
                <button type="button" onClick={() => setSelection(null)} className={`h-6.5 px-2 rounded-[5px] text-[11px] cursor-pointer ${T.btnGhost}`}>
                  Deselect
                </button>
              </>
            )}
          </div>
        )}

        {/* Magic Wand Options */}
        {activeTool === 'wand' && (
          <div className="flex items-center gap-2.5 shrink-0">
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={T.textMuted}>Tolerance</span>
              <input type="range" min={0} max={140} value={wandTolerance} onChange={(e) => setWandTolerance(Number(e.target.value))} className="w-24 accent-[#0A84FF]" />
              <span className="font-mono text-[11px] w-7">{wandTolerance}</span>
            </label>
            <label className="flex items-center gap-1 cursor-pointer whitespace-nowrap">
              <input type="checkbox" checked={wandContiguous} onChange={(e) => setWandContiguous(e.target.checked)} className="accent-[#0A84FF]" />
              <span>Contiguous</span>
            </label>
            {selection && selection.w > 2 && selection.h > 2 ? (
              <>
                <button type="button" onClick={() => handleFeatherSelection(6)} className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-medium cursor-pointer whitespace-nowrap ${T.btnSecondary}`}>
                  Feather
                </button>
                <button type="button" onClick={handleInvertSelection} className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-medium cursor-pointer whitespace-nowrap ${T.btnSecondary}`}>
                  Inverse
                </button>
                <button type="button" onClick={() => handleAddLayerMask('selection')} className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-medium cursor-pointer whitespace-nowrap ${T.btnSecondary}`}>
                  To Mask
                </button>
                <button type="button" onClick={deleteSelectedPixels} className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-medium cursor-pointer whitespace-nowrap ${T.btnSecondary}`}>
                  Delete Pixels
                </button>
                <button type="button" onClick={() => setSelection(null)} className={`h-6.5 px-2 rounded-[5px] text-[11px] cursor-pointer ${T.btnGhost}`}>
                  Deselect
                </button>
              </>
            ) : (
              <span className={`text-[11px] ${T.textMuted}`}>Click any color region to select matching pixels</span>
            )}
          </div>
        )}

        {/* Crop Options */}
        {activeTool === 'crop' && (
          <div className="flex items-center gap-2 shrink-0">
            {[
              { label: 'Free', ratio: null },
              { label: '16:9', ratio: 16 / 9 },
              { label: '21:9', ratio: 21 / 9 },
              { label: '32:9', ratio: 32 / 9 },
              { label: '9:16', ratio: 9 / 16 },
              { label: '1:1', ratio: 1 },
              { label: '4:3', ratio: 4 / 3 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setCropAspect(p.ratio)}
                className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                  cropAspect === p.ratio ? T.btnActive : T.btnSecondary
                }`}
              >
                {p.label}
              </button>
            ))}
            {cropRect && cropRect.w > 16 && cropRect.h > 16 ? (
              <>
                <span className={`font-mono text-[11px] tabular-nums ml-1 ${T.textMuted}`}>
                  {Math.round(cropRect.w)} × {Math.round(cropRect.h)}
                </span>
                <button
                  type="button"
                  onClick={() => applyCrop(cropRect)}
                  className={`h-6.5 px-2.5 rounded-[5px] border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${T.btnPrimary}`}
                >
                  <Check className="w-3 h-3 text-white" />
                  Apply Crop
                </button>
                <button
                  type="button"
                  onClick={() => setCropRect(null)}
                  className={`h-6.5 px-2 rounded-[5px] text-[11px] cursor-pointer ${T.btnGhost}`}
                >
                  Cancel
                </button>
              </>
            ) : (
              <span className={`text-[11px] ${T.textMuted}`}>Drag across the canvas to define crop bounds</span>
            )}
          </div>
        )}

        {/* Fill Options */}
        {activeTool === 'fill' && (
          <div className="flex items-center gap-3 shrink-0">
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={T.textMuted}>Tolerance</span>
              <input
                type="range"
                min={0}
                max={120}
                value={fillTolerance}
                onChange={(e) => setFillTolerance(Number(e.target.value))}
                className="w-24 accent-[#0A84FF]"
              />
              <span className="font-mono text-[11px] tabular-nums w-7">{fillTolerance}</span>
            </label>
            <span className={`text-[11px] ${T.textMuted}`}>Click any region on a raster layer to flood-fill with foreground color</span>
          </div>
        )}

        {/* Gradient Options */}
        {activeTool === 'gradient' && (
          <div className="flex items-center gap-2.5 shrink-0">
            <div className={`flex items-center p-0.5 rounded-[6px] border ${T.tabContainer}`}>
              <button
                type="button"
                onClick={() => setGradientType('linear')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${gradientType === 'linear' ? T.tabActive : T.tabInactive}`}
              >
                Linear
              </button>
              <button
                type="button"
                onClick={() => setGradientType('radial')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${gradientType === 'radial' ? T.tabActive : T.tabInactive}`}
              >
                Radial
              </button>
            </div>
            <label className="flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={useCustomGradient}
                onChange={(e) => setUseCustomGradient(e.target.checked)}
                className="accent-[#0A84FF]"
              />
              <span>Multi-Stop</span>
            </label>
            {useCustomGradient ? (
              <button
                type="button"
                onClick={() => {
                  setIsInspectorOpen(true);
                  setInspectorTab('color');
                }}
                className="h-5 w-24 rounded-[4px] border border-black/30 cursor-pointer shrink-0"
                style={{ background: buildGradientCss(gradientStops) }}
                title="Edit Multi-Stop Gradient in Color Inspector"
              />
            ) : (
              <label className="flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={gradientToTransparent}
                  onChange={(e) => setGradientToTransparent(e.target.checked)}
                  className="accent-[#0A84FF]"
                />
                <span>Fade to transparent</span>
              </label>
            )}
            <span className={`text-[11px] ${T.textMuted}`}>Drag on canvas from start to end</span>
          </div>
        )}

        {/* Pen / Bézier Path Options */}
        {activeTool === 'pen' && (
          <div className="flex items-center gap-2 shrink-0">
            <span className={`text-[11px] font-mono tabular-nums ${T.textMuted}`}>
              {activePathDraft ? `${activePathDraft.points.length} anchor pts` : 'Click to place points · Drag to curve'}
            </span>
            {activePathDraft && activePathDraft.points.length >= 2 && (
              <>
                <button
                  type="button"
                  onClick={() => handleStrokeVectorPath(activePathDraft)}
                  className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-semibold cursor-pointer whitespace-nowrap ${T.btnSecondary}`}
                >
                  Stroke Path
                </button>
                {activePathDraft.points.length >= 3 && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleFillVectorPath(activePathDraft)}
                      className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-semibold cursor-pointer whitespace-nowrap ${T.btnSecondary}`}
                    >
                      Fill Path
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVectorPathToSelection(activePathDraft)}
                      className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-semibold cursor-pointer whitespace-nowrap ${T.btnPrimary}`}
                    >
                      To Selection
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={handleSaveActivePath}
                  className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-medium cursor-pointer whitespace-nowrap ${T.btnSecondary}`}
                >
                  Save Path
                </button>
                <button
                  type="button"
                  onClick={() => setActivePathDraft(null)}
                  className={`h-6.5 px-2 rounded-[5px] text-[11px] cursor-pointer ${T.btnGhost}`}
                >
                  Clear
                </button>
              </>
            )}
          </div>
        )}

        {/* Polygonal Lasso Options */}
        {activeTool === 'polyLasso' && (
          <div className="flex items-center gap-2 shrink-0">
            <span className={`text-[11px] ${T.textMuted}`}>
              {polyDraft ? `${polyDraft.length} vertices · Double-click or click start to close` : 'Click points to trace crisp polygonal edges'}
            </span>
            {polyDraft && polyDraft.length >= 3 && (
              <button
                type="button"
                onClick={() => {
                  const sel = createLassoSelection(polyDraft, docWidth, docHeight);
                  if (sel) setSelection(sel);
                  setPolyDraft(null);
                }}
                className={`h-6.5 px-2.5 rounded-[5px] border text-[11px] font-semibold cursor-pointer whitespace-nowrap ${T.btnPrimary}`}
              >
                Close Selection
              </button>
            )}
            {polyDraft && (
              <button
                type="button"
                onClick={() => setPolyDraft(null)}
                className={`h-6.5 px-2 rounded-[5px] text-[11px] cursor-pointer ${T.btnGhost}`}
              >
                Cancel
              </button>
            )}
            {selection && selection.w > 2 && selection.h > 2 && (
              <>
                <button type="button" onClick={handleContentAwareFill} className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-semibold cursor-pointer whitespace-nowrap ${T.btnSecondary}`}>
                  Content-Aware Fill
                </button>
                <button type="button" onClick={() => setSelection(null)} className={`h-6.5 px-2 rounded-[5px] text-[11px] cursor-pointer ${T.btnGhost}`}>
                  Deselect
                </button>
              </>
            )}
          </div>
        )}

        {/* Quick Selection Brush Options */}
        {activeTool === 'quickSelect' && (
          <div className="flex items-center gap-2.5 shrink-0">
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={T.textMuted}>Brush</span>
              <input type="range" min={10} max={180} value={brushSize} onChange={(e) => setBrushSize(Number(e.target.value))} className="w-20 accent-[#0A84FF]" />
              <span className="font-mono text-[11px] tabular-nums w-8">{brushSize}px</span>
            </label>
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={T.textMuted}>Edge Tol</span>
              <input type="range" min={8} max={100} value={wandTolerance} onChange={(e) => setWandTolerance(Number(e.target.value))} className="w-16 accent-[#0A84FF]" />
              <span className="font-mono text-[11px] tabular-nums w-6">{wandTolerance}</span>
            </label>
            {selection && selection.w > 2 && selection.h > 2 ? (
              <>
                <button type="button" onClick={handleContentAwareFill} className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-semibold cursor-pointer whitespace-nowrap ${T.btnPrimary}`}>
                  Content-Aware Fill
                </button>
                <button type="button" onClick={() => handleAddLayerMask('selection')} className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-medium cursor-pointer whitespace-nowrap ${T.btnSecondary}`}>
                  To Mask
                </button>
                <button type="button" onClick={() => setSelection(null)} className={`h-6.5 px-2 rounded-[5px] text-[11px] cursor-pointer ${T.btnGhost}`}>
                  Deselect
                </button>
              </>
            ) : (
              <span className={`text-[11px] ${T.textMuted}`}>Paint to add to selection · Hold Alt to subtract</span>
            )}
          </div>
        )}

        {/* Measure / Ruler Options */}
        {activeTool === 'measure' && (
          <div className="flex items-center gap-3 shrink-0">
            {measureLine ? (
              <>
                <span className="font-mono text-[11px] tabular-nums font-semibold text-[#0A84FF]">
                  D: {Math.hypot(measureLine.x1 - measureLine.x0, measureLine.y1 - measureLine.y0).toFixed(1)} px
                </span>
                <span className={`font-mono text-[11px] tabular-nums ${T.textSecondary}`}>
                  ΔX: {Math.round(measureLine.x1 - measureLine.x0)} · ΔY: {Math.round(measureLine.y1 - measureLine.y0)} · Angle:{' '}
                  {((Math.atan2(measureLine.y1 - measureLine.y0, measureLine.x1 - measureLine.x0) * 180) / Math.PI).toFixed(1)}°
                </span>
                <button type="button" onClick={() => setMeasureLine(null)} className={`h-6 px-2 rounded text-[11px] cursor-pointer ${T.btnGhost}`}>
                  Clear
                </button>
              </>
            ) : (
              <span className={`text-[11px] ${T.textMuted}`}>Drag between any two points on the canvas to measure pixel distance and angle</span>
            )}
          </div>
        )}

        {/* Text Options */}
        {activeTool === 'text' && (
          <div className="flex items-center gap-2 shrink-0">
            {activeLayer?.type === 'text' && activeLayer.textProps ? (
              <>
                <input
                  type="text"
                  value={activeLayer.textProps.text}
                  onChange={(e) =>
                    updateActiveLayer((l) =>
                      l.textProps ? { ...l, name: e.target.value.split('\n')[0]?.trim().slice(0, 24) || 'Text Layer', textProps: { ...l.textProps, text: e.target.value } } : l
                    )
                  }
                  className={`h-6.5 px-2 rounded-[5px] border text-xs w-36 ${T.input}`}
                  placeholder="Type text..."
                />
                {editingTextLayerId === activeLayer.id ? (
                  <button
                    type="button"
                    onClick={() => commitTextEdit()}
                    className="h-6.5 px-2 rounded-[5px] bg-[#0A84FF] hover:bg-[#0071E3] text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    title="Commit text (Ctrl+Enter)"
                  >
                    <Check className="w-3 h-3" />
                    Done
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (!activeLayer.textProps) return;
                      editingTextOrigRef.current = { id: activeLayer.id, text: activeLayer.textProps.text, isNew: false };
                      setEditingTextLayerId(activeLayer.id);
                    }}
                    className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-medium cursor-pointer ${T.btnSecondary}`}
                    title="Edit text directly on canvas"
                  >
                    Edit on Canvas
                  </button>
                )}
                <select
                  value={activeLayer.textProps.fontFamily}
                  onChange={(e) =>
                    updateActiveLayer((l) =>
                      l.textProps ? { ...l, textProps: { ...l.textProps, fontFamily: e.target.value } } : l
                    )
                  }
                  className={`h-6.5 px-2 rounded-[5px] border text-[11px] ${T.input}`}
                >
                  {FONT_FAMILIES.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
                <input
                  type="number"
                  min={12}
                  max={400}
                  value={activeLayer.textProps.fontSize}
                  onChange={(e) =>
                    updateActiveLayer((l) =>
                      l.textProps ? { ...l, textProps: { ...l.textProps, fontSize: Math.max(12, Number(e.target.value) || 48) } } : l
                    )
                  }
                  className={`h-6.5 w-14 px-1.5 rounded-[5px] border text-[11px] font-mono ${T.input}`}
                />
                <div className="flex items-center gap-0.5">
                  {(
                    [
                      { a: 'left', icon: AlignLeft },
                      { a: 'center', icon: AlignCenter },
                      { a: 'right', icon: AlignRight },
                    ] as const
                  ).map((al) => {
                    const Icon = al.icon;
                    return (
                      <button
                        key={al.a}
                        type="button"
                        onClick={() =>
                          updateActiveLayer((l) =>
                            l.textProps ? { ...l, textProps: { ...l.textProps, align: al.a } } : l
                          )
                        }
                        className={`h-6.5 w-6 rounded-[5px] border flex items-center justify-center cursor-pointer ${
                          activeLayer.textProps?.align === al.a ? T.btnActive : T.btnSecondary
                        }`}
                        title={`Align ${al.a}`}
                      >
                        <Icon className="w-3 h-3" />
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateActiveLayer((l) =>
                      l.textProps ? { ...l, textProps: { ...l.textProps, italic: !l.textProps.italic } } : l
                    )
                  }
                  className={`h-6.5 w-6.5 rounded-[5px] border text-xs italic font-serif cursor-pointer ${
                    activeLayer.textProps.italic ? T.btnActive : T.btnSecondary
                  }`}
                  title="Italic"
                >
                  I
                </button>
                <input
                  type="color"
                  value={activeLayer.textProps.color}
                  onChange={(e) =>
                    updateActiveLayer((l) =>
                      l.textProps ? { ...l, textProps: { ...l.textProps, color: e.target.value } } : l
                    )
                  }
                  className="w-6.5 h-6.5 rounded border-0 cursor-pointer bg-transparent"
                  title="Text color"
                />
                <select
                  value={activeLayer.textProps.warp || 'none'}
                  onChange={(e) =>
                    updateActiveLayer((l) =>
                      l.textProps
                        ? {
                            ...l,
                            textProps: {
                              ...l.textProps,
                              warp: e.target.value as TextWarpStyle,
                              warpAmount: l.textProps.warpAmount ?? 45,
                            },
                          }
                        : l
                    )
                  }
                  className={`h-6.5 px-1.5 rounded-[5px] border text-[11px] ${T.input}`}
                  title="Text Warp Style"
                >
                  <option value="none">Warp: None</option>
                  <option value="arc">Warp: Arc</option>
                  <option value="wave">Warp: Wave</option>
                  <option value="bulge">Warp: Bulge</option>
                  <option value="flag">Warp: Flag</option>
                </select>
                {activeLayer.textProps.warp && activeLayer.textProps.warp !== 'none' && (
                  <input
                    type="range"
                    min={-100}
                    max={100}
                    value={activeLayer.textProps.warpAmount ?? 45}
                    onChange={(e) =>
                      updateActiveLayer((l) =>
                        l.textProps
                          ? { ...l, textProps: { ...l.textProps, warpAmount: Number(e.target.value) } }
                          : l
                      )
                    }
                    className="w-16 accent-[#0A84FF]"
                    title="Warp Bend Amount"
                  />
                )}
                <label className="flex items-center gap-1 whitespace-nowrap">
                  <span className={T.textMuted}>Track</span>
                  <input
                    type="number"
                    min={-10}
                    max={60}
                    value={activeLayer.textProps.letterSpacing || 0}
                    onChange={(e) =>
                      updateActiveLayer((l) =>
                        l.textProps ? { ...l, textProps: { ...l.textProps, letterSpacing: Number(e.target.value) || 0 } } : l
                      )
                    }
                    className={`h-6.5 w-12 px-1 rounded-[5px] border text-[11px] font-mono ${T.input}`}
                  />
                </label>
                <label className="flex items-center gap-1 whitespace-nowrap">
                  <span className={T.textMuted}>Outline</span>
                  <input
                    type="number"
                    min={0}
                    max={24}
                    value={activeLayer.textProps.strokeWidth || 0}
                    onChange={(e) =>
                      updateActiveLayer((l) =>
                        l.textProps
                          ? {
                              ...l,
                              textProps: {
                                ...l.textProps,
                                strokeWidth: Math.max(0, Number(e.target.value) || 0),
                                strokeColor: l.textProps.strokeColor || '#000000',
                              },
                            }
                          : l
                      )
                    }
                    className={`h-6.5 w-12 px-1 rounded-[5px] border text-[11px] font-mono ${T.input}`}
                  />
                  <input
                    type="color"
                    value={activeLayer.textProps.strokeColor || '#000000'}
                    onChange={(e) =>
                      updateActiveLayer((l) =>
                        l.textProps ? { ...l, textProps: { ...l.textProps, strokeColor: e.target.value } } : l
                      )
                    }
                    className="w-6 h-6 rounded border-0 cursor-pointer bg-transparent"
                    title="Text Outline Color"
                  />
                </label>
                <label className="flex items-center gap-1 cursor-pointer whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={activeLayer.textProps.shadow}
                    onChange={(e) =>
                      updateActiveLayer((l) =>
                        l.textProps ? { ...l, textProps: { ...l.textProps, shadow: e.target.checked } } : l
                      )
                    }
                    className="accent-[#0A84FF]"
                  />
                  <span>Shadow</span>
                </label>
              </>
            ) : (
              <>
                <select
                  value={textFont}
                  onChange={(e) => setTextFont(e.target.value)}
                  className={`h-6.5 px-2 rounded-[5px] border text-[11px] ${T.input}`}
                >
                  {FONT_FAMILIES.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
                <input
                  type="number"
                  min={12}
                  max={400}
                  value={textSize}
                  onChange={(e) => setTextSize(Math.max(12, Number(e.target.value) || 64))}
                  className={`h-6.5 w-16 px-1.5 rounded-[5px] border text-[11px] font-mono ${T.input}`}
                />
                <select
                  value={textWeight}
                  onChange={(e) => setTextWeight(Number(e.target.value))}
                  className={`h-6.5 px-2 rounded-[5px] border text-[11px] ${T.input}`}
                >
                  <option value={400}>Regular</option>
                  <option value={600}>SemiBold</option>
                  <option value={700}>Bold</option>
                  <option value={800}>ExtraBold</option>
                </select>
                <button
                  type="button"
                  onClick={() => setTextItalic((v) => !v)}
                  className={`h-6.5 w-6.5 rounded-[5px] border text-xs italic font-serif cursor-pointer ${
                    textItalic ? T.btnActive : T.btnSecondary
                  }`}
                  title="Italic"
                >
                  I
                </button>
                <label className="flex items-center gap-1 cursor-pointer whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={textShadow}
                    onChange={(e) => setTextShadow(e.target.checked)}
                    className="accent-[#0A84FF]"
                  />
                  <span>Shadow</span>
                </label>
                <span className={`text-[11px] ${T.textMuted}`}>Click anywhere on canvas to start typing</span>
              </>
            )}
          </div>
        )}

        {/* Shape Options */}
        {activeTool === 'shape' && (
          <div className="flex items-center gap-1.5 shrink-0">
            {(['rect', 'rounded', 'ellipse', 'polygon', 'star', 'line', 'arrow'] as ShapeKind[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setShapeKind(k)}
                className={`h-6.5 px-2 rounded-[5px] border text-[11px] font-medium capitalize cursor-pointer ${
                  shapeKind === k ? T.btnActive : T.btnSecondary
                }`}
              >
                {k}
              </button>
            ))}
            {(shapeKind === 'polygon' || shapeKind === 'star') && (
              <label className="flex items-center gap-1 whitespace-nowrap ml-1">
                <span className={T.textMuted}>Sides</span>
                <input
                  type="number"
                  min={3}
                  max={16}
                  value={shapeSides}
                  onChange={(e) => setShapeSides(Math.max(3, Math.min(16, Number(e.target.value) || 5)))}
                  className={`h-6.5 w-12 px-1 rounded-[5px] border text-[11px] font-mono ${T.input}`}
                />
              </label>
            )}
            <label className="flex items-center gap-1 cursor-pointer ml-1 whitespace-nowrap">
              <input
                type="checkbox"
                checked={shapeFillEnabled}
                onChange={(e) => setShapeFillEnabled(e.target.checked)}
                className="accent-[#0A84FF]"
              />
              <span>Fill</span>
            </label>
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={T.textMuted}>Stroke</span>
              <input
                type="range"
                min={0}
                max={32}
                value={shapeStrokeWidth}
                onChange={(e) => setShapeStrokeWidth(Number(e.target.value))}
                className="w-20 accent-[#0A84FF]"
              />
              <span className="font-mono text-[11px] tabular-nums w-7">{shapeStrokeWidth}px</span>
            </label>
          </div>
        )}

        {/* Eyedropper / Hand / Zoom hints */}
        {activeTool === 'eyedropper' && (
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 rounded border border-black/25 shrink-0" style={{ backgroundColor: sampledHex }} />
            <span className="font-mono text-[11px]">{sampledHex}</span>
            <span className={`text-[11px] ${T.textMuted}`}>Click to set foreground · Alt+Click for background</span>
          </div>
        )}
        {activeTool === 'hand' && (
          <span className={`text-[11px] ${T.textMuted}`}>Drag to pan canvas · Hold Spacebar from any tool to pan temporarily</span>
        )}
        {activeTool === 'zoom' && (
          <span className={`text-[11px] ${T.textMuted}`}>Click to zoom in · Alt+Click to zoom out · Scroll wheel zooms anytime</span>
        )}
      </div>

      {/* 3. MAIN WORKSPACE ROW: Layer Editor (kept mounted in memory across tab switches) */}
      <div className={`${desktopShopTab === 'editor' ? 'flex' : 'hidden'} flex-1 min-h-0 overflow-hidden`}>
        {/* LEFT 2-COLUMN PHOTOCRAFT PRO TOOL DOCK */}
        <aside className={`w-[78px] border-r flex flex-col items-center justify-between py-2 shrink-0 ${T.dock}`}>
          <div className="grid grid-cols-2 gap-1 overflow-y-auto px-1.5 w-full">
            {TOOLS.map((tool) => {
              const Icon = tool.icon;
              const isActive = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setActiveTool(tool.id)}
                  className={`h-8 rounded-[7px] border flex items-center justify-center relative transition-all cursor-pointer ${
                    isActive ? T.btnActive : `border-transparent ${T.btnGhost}`
                  }`}
                  title={`${tool.label} (${tool.shortcut})`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : ''}`} />
                  <span
                    className={`absolute bottom-0.5 right-0.5 text-[7px] font-mono leading-none ${
                      isActive ? 'text-white/85' : 'opacity-45'
                    }`}
                  >
                    {tool.shortcut}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Foreground / Background Color Swatches */}
          <div className="flex flex-col items-center gap-1.5 pt-2 border-t border-current/10 w-full px-1.5">
            <div className="relative w-10 h-9">
              <label
                className="w-6 h-6 rounded-[5px] border-2 border-white/80 shadow-sm absolute bottom-0 right-0 cursor-pointer overflow-hidden"
                style={{ backgroundColor: bgColor }}
                title={`Background Color (${bgColor})`}
              >
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => selectBgColor(e.target.value)}
                  className="opacity-0 w-full h-full cursor-pointer"
                />
              </label>
              <label
                className="w-6 h-6 rounded-[5px] border-2 border-white shadow-md absolute top-0 left-0 cursor-pointer overflow-hidden z-10"
                style={{ backgroundColor: fgColor }}
                title={`Foreground Color (${fgColor})`}
              >
                <input
                  type="color"
                  value={fgColor}
                  onChange={(e) => selectFgColor(e.target.value)}
                  className="opacity-0 w-full h-full cursor-pointer"
                />
              </label>
            </div>
            <div className="flex items-center gap-1 w-full justify-center">
              <button
                type="button"
                onClick={() => {
                  const prevFg = fgColor;
                  setFgColor(bgColor);
                  setBgColor(prevFg);
                }}
                className={`h-5 px-1.5 rounded text-[9px] font-mono font-semibold flex items-center justify-center cursor-pointer ${T.btnGhost}`}
                title="Swap Colors (X)"
              >
                ⇄
              </button>
              <button
                type="button"
                onClick={() => {
                  setFgColor('#000000');
                  setBgColor('#FFFFFF');
                }}
                className={`h-5 px-1.5 rounded text-[9px] font-mono font-semibold flex items-center justify-center cursor-pointer ${T.btnGhost}`}
                title="Default Black & White (D)"
              >
                D
              </button>
            </div>
          </div>
        </aside>

        {/* CENTER INTERACTIVE ARTBOARD VIEWPORT */}
        <div className="flex-1 min-w-0 flex flex-col relative overflow-hidden">
          <div
            ref={viewportRef}
            onPointerDown={(e) => {
              if (contextMenu) setContextMenu(null);
              handlePointerDown(e);
            }}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={() => setCursorScreenPos(null)}
            onDoubleClick={() => {
              if (activeTool === 'polyLasso' && polyDraft && polyDraft.length >= 3) {
                const sel = createLassoSelection(polyDraft, docWidth, docHeight);
                if (sel) setSelection(sel);
                setPolyDraft(null);
              }
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              setContextMenu({ x: e.clientX, y: e.clientY, kind: 'canvas' });
            }}
            onWheel={handleWheel}
            className={`flex-1 relative overflow-hidden flex items-center justify-center ${T.viewport} ${viewportCursor}`}
          >
            {/* Loading overlay */}
            {isInitializing && (
              <div className={`absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 ${T.modalOverlay}`}>
                <Loader2 className="w-8 h-8 animate-spin text-[#0A84FF]" />
                <p className="text-sm font-semibold text-white">Preparing {brandName} Workspace...</p>
              </div>
            )}

            {/* Drag-and-Drop Overlay */}
            {isDraggingFile && (
              <div className="absolute inset-4 z-40 rounded-2xl border-2 border-dashed border-[#0A84FF] bg-[#0A84FF]/15 backdrop-blur-xs flex flex-col items-center justify-center pointer-events-none">
                <Upload className="w-10 h-10 text-[#0A84FF] mb-2" />
                <p className={`text-base font-bold ${T.textPrimary}`}>Drop PNG, JPG, WebP, or Layered PSD</p>
                <p className={`text-xs ${T.textMuted}`}>Images are placed as layers · PSD files open with full layer stack</p>
              </div>
            )}

            {/* Optional Pixel Rulers (View > Show Rulers — drag off rulers to create guides!) */}
            {showRulers && (
              <ViewportRulers
                viewportRef={viewportRef}
                docWidth={docWidth}
                docHeight={docHeight}
                zoom={zoom}
                pan={pan}
                cursorDocPos={cursorDocPos}
                theme={studioTheme}
                onDragCreateGuide={handleAddGuide}
              />
            )}

            {/* Transformed Artboard Wrapper */}
            <div
              className="relative shadow-2xl"
              style={{
                width: `${docWidth * zoom}px`,
                height: `${docHeight * zoom}px`,
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0)`,
                transformOrigin: 'center center',
              }}
            >
              <canvas
                ref={displayCanvasRef}
                width={docWidth}
                height={docHeight}
                className="w-full h-full block ring-1 ring-black/25"
                style={{ imageRendering: zoom >= 3 ? 'pixelated' : 'auto' }}
              />

              {/* Before / After Original Split Compare Overlay (\) */}
              {splitCompare && (
                <>
                  <canvas
                    ref={compareCanvasRef}
                    width={docWidth}
                    height={docHeight}
                    className="absolute inset-0 w-full h-full block pointer-events-none"
                    style={{
                      clipPath: `inset(0 ${100 - splitPosition}% 0 0)`,
                      imageRendering: zoom >= 3 ? 'pixelated' : 'auto',
                    }}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.8)] z-20 cursor-ew-resize"
                    style={{ left: `${splitPosition}%` }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      const parent = e.currentTarget.parentElement;
                      if (!parent) return;
                      const move = (ev: PointerEvent) => {
                        const rect = parent.getBoundingClientRect();
                        const pct = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 100;
                        setSplitPosition(Math.max(2, Math.min(98, Math.round(pct))));
                      };
                      const up = () => {
                        window.removeEventListener('pointermove', move);
                        window.removeEventListener('pointerup', up);
                      };
                      window.addEventListener('pointermove', move);
                      window.addEventListener('pointerup', up);
                    }}
                  >
                    <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-white text-slate-900 shadow-lg flex items-center justify-center text-[10px] font-bold">
                      ⇄
                    </div>
                    <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-black/75 text-white text-[10px] font-semibold pointer-events-none whitespace-nowrap">
                      Before
                    </span>
                    <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#0A84FF] text-white text-[10px] font-semibold pointer-events-none whitespace-nowrap">
                      After
                    </span>
                  </div>
                </>
              )}

              {/* Optional Canvas Grid Overlay (View > Show Grid Overlay) */}
              {showGrid && (
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, rgba(10,132,255,0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(10,132,255,0.28) 1px, transparent 1px)',
                    backgroundSize: `${Math.max(12, Math.round(64 * zoom))}px ${Math.max(12, Math.round(64 * zoom))}px`,
                  }}
                />
              )}

              {/* Draggable Custom Cyan Guides (drag to move, drag outside artboard to delete) */}
              {guides.map((g) => (
                <div
                  key={g.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const parent = e.currentTarget.parentElement;
                    if (!parent) return;
                    const onMove = (ev: PointerEvent) => {
                      const rect = parent.getBoundingClientRect();
                      const rawPos =
                        g.orientation === 'h'
                          ? (ev.clientY - rect.top) / Math.max(0.05, zoom)
                          : (ev.clientX - rect.left) / Math.max(0.05, zoom);
                      setGuides((prev) =>
                        prev.map((item) => (item.id === g.id ? { ...item, position: Math.round(rawPos) } : item))
                      );
                    };
                    const onUp = (ev: PointerEvent) => {
                      window.removeEventListener('pointermove', onMove);
                      window.removeEventListener('pointerup', onUp);
                      const rect = parent.getBoundingClientRect();
                      const rawPos =
                        g.orientation === 'h'
                          ? (ev.clientY - rect.top) / Math.max(0.05, zoom)
                          : (ev.clientX - rect.left) / Math.max(0.05, zoom);
                      const limit = g.orientation === 'h' ? docHeight : docWidth;
                      if (rawPos < 0 || rawPos > limit) {
                        setGuides((prev) => prev.filter((item) => item.id !== g.id));
                      }
                    };
                    window.addEventListener('pointermove', onMove);
                    window.addEventListener('pointerup', onUp);
                  }}
                  className={`absolute z-15 ${
                    g.orientation === 'h'
                      ? 'left-0 right-0 h-[5px] -translate-y-[2px] cursor-ns-resize flex items-center'
                      : 'top-0 bottom-0 w-[5px] -translate-x-[2px] cursor-ew-resize flex justify-center'
                  }`}
                  style={
                    g.orientation === 'h'
                      ? { top: `${g.position * zoom}px` }
                      : { left: `${g.position * zoom}px` }
                  }
                  title="Drag guide to reposition · Drag outside canvas to delete"
                >
                  <div
                    className={
                      g.orientation === 'h'
                        ? 'w-full h-px bg-cyan-400/90 shadow-[0_0_2px_rgba(0,0,0,0.6)]'
                        : 'h-full w-px bg-cyan-400/90 shadow-[0_0_2px_rgba(0,0,0,0.6)]'
                    }
                  />
                </div>
              ))}

              {/* Brush Symmetry Axis Preview Lines */}
              {(activeTool === 'brush' || activeTool === 'eraser') && brushDynamics.symmetry !== 'none' && (
                <div className="absolute inset-0 pointer-events-none z-15">
                  {(brushDynamics.symmetry === 'horizontal' || brushDynamics.symmetry === 'quad') && (
                    <div className="absolute top-0 bottom-0 left-1/2 w-px border-l border-dashed border-violet-400/85" />
                  )}
                  {(brushDynamics.symmetry === 'vertical' || brushDynamics.symmetry === 'quad') && (
                    <div className="absolute left-0 right-0 top-1/2 h-px border-t border-dashed border-violet-400/85" />
                  )}
                  {brushDynamics.symmetry === 'radial' && (
                    <svg className="absolute inset-0 w-full h-full overflow-visible" viewBox={`0 0 ${docWidth} ${docHeight}`}>
                      {[0, 30, 60, 90, 120, 150].map((deg) => {
                        const rad = (deg * Math.PI) / 180;
                        const len = Math.hypot(docWidth, docHeight);
                        return (
                          <line
                            key={deg}
                            x1={docWidth / 2 - Math.cos(rad) * len}
                            y1={docHeight / 2 - Math.sin(rad) * len}
                            x2={docWidth / 2 + Math.cos(rad) * len}
                            y2={docHeight / 2 + Math.sin(rad) * len}
                            stroke="rgba(167,139,250,0.55)"
                            strokeWidth={1 / zoom}
                            strokeDasharray={`${5 / zoom} ${4 / zoom}`}
                          />
                        );
                      })}
                    </svg>
                  )}
                </div>
              )}

              {/* Polygonal Lasso Live Vertices Preview */}
              {polyDraft && polyDraft.length >= 1 && (
                <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible z-20" viewBox={`0 0 ${docWidth} ${docHeight}`}>
                  {polyDraft.length >= 2 && (
                    <polyline
                      points={polyDraft.map((p) => `${p.x},${p.y}`).join(' ')}
                      fill="rgba(10,132,255,0.1)"
                      stroke="#0A84FF"
                      strokeWidth={Math.max(1.5, 2 / zoom)}
                    />
                  )}
                  {polyDraft.map((p, i) => (
                    <circle
                      key={i}
                      cx={p.x}
                      cy={p.y}
                      r={(i === 0 ? 5 : 3.5) / zoom}
                      fill={i === 0 ? '#0A84FF' : '#FFFFFF'}
                      stroke="#000000"
                      strokeWidth={1 / zoom}
                    />
                  ))}
                </svg>
              )}

              {/* Pen Tool Live Bézier Path & Handle Nodes Overlay */}
              {activePathDraft && activePathDraft.points.length >= 1 && (
                <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible z-20" viewBox={`0 0 ${docWidth} ${docHeight}`}>
                  {activePathDraft.points.length >= 2 && (
                    <path
                      d={
                        `M ${activePathDraft.points[0].x} ${activePathDraft.points[0].y} ` +
                        activePathDraft.points
                          .slice(1)
                          .map((pt, idx) => {
                            const prev = activePathDraft.points[idx];
                            return `C ${prev.outX} ${prev.outY}, ${pt.inX} ${pt.inY}, ${pt.x} ${pt.y}`;
                          })
                          .join(' ') +
                        (activePathDraft.closed && activePathDraft.points.length >= 3
                          ? ` C ${activePathDraft.points[activePathDraft.points.length - 1].outX} ${activePathDraft.points[activePathDraft.points.length - 1].outY}, ${activePathDraft.points[0].inX} ${activePathDraft.points[0].inY}, ${activePathDraft.points[0].x} ${activePathDraft.points[0].y} Z`
                          : '')
                      }
                      fill={activePathDraft.closed ? 'rgba(10,132,255,0.12)' : 'none'}
                      stroke="#0A84FF"
                      strokeWidth={Math.max(1.5, 2 / zoom)}
                    />
                  )}
                  {activePathDraft.points.map((pt, i) => (
                    <g key={i}>
                      {(pt.inX !== pt.x || pt.inY !== pt.y || pt.outX !== pt.x || pt.outY !== pt.y) && (
                        <>
                          <line x1={pt.inX} y1={pt.inY} x2={pt.outX} y2={pt.outY} stroke="#38BDF8" strokeWidth={1 / zoom} />
                          <circle cx={pt.inX} cy={pt.inY} r={2.5 / zoom} fill="#38BDF8" />
                          <circle cx={pt.outX} cy={pt.outY} r={2.5 / zoom} fill="#38BDF8" />
                        </>
                      )}
                      <rect
                        x={pt.x - 3.5 / zoom}
                        y={pt.y - 3.5 / zoom}
                        width={7 / zoom}
                        height={7 / zoom}
                        fill={i === 0 ? '#0A84FF' : '#FFFFFF'}
                        stroke="#0A84FF"
                        strokeWidth={1.2 / zoom}
                      />
                    </g>
                  ))}
                </svg>
              )}

              {/* Measure / Ruler Live Measurement Overlay */}
              {measureLine && (
                <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible z-20" viewBox={`0 0 ${docWidth} ${docHeight}`}>
                  <line
                    x1={measureLine.x0}
                    y1={measureLine.y0}
                    x2={measureLine.x1}
                    y2={measureLine.y1}
                    stroke="#FACC15"
                    strokeWidth={Math.max(1.5, 2 / zoom)}
                    strokeDasharray={`${5 / zoom} ${3 / zoom}`}
                  />
                  <circle cx={measureLine.x0} cy={measureLine.y0} r={4 / zoom} fill="#FACC15" stroke="#000" strokeWidth={1 / zoom} />
                  <circle cx={measureLine.x1} cy={measureLine.y1} r={4 / zoom} fill="#FACC15" stroke="#000" strokeWidth={1 / zoom} />
                </svg>
              )}

              {/* Live Magenta Smart Snap Guides */}
              {activeSmartGuide?.x !== undefined && (
                <div
                  className="absolute top-0 bottom-0 w-px bg-pink-500 pointer-events-none z-20"
                  style={{ left: `${activeSmartGuide.x * zoom}px` }}
                />
              )}
              {activeSmartGuide?.y !== undefined && (
                <div
                  className="absolute left-0 right-0 h-px bg-pink-500 pointer-events-none z-20"
                  style={{ top: `${activeSmartGuide.y * zoom}px` }}
                />
              )}

              {/* Active Selection Overlay (Magic Wand Mask / Lasso Polygon / Marquee Rect & Ellipse) */}
              {selection && selection.w > 1 && selection.h > 1 && (
                <>
                  {selection.inverted && (
                    <div className="absolute inset-0 pointer-events-none border-2 border-dashed border-amber-300 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.75)]" />
                  )}
                  {selection.outlineCanvas ? (
                    <SelectionOutlineOverlay outlineCanvas={selection.outlineCanvas} />
                  ) : selection.shape === 'lasso' && selection.polygon && selection.polygon.length >= 3 ? (
                    <svg
                      className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
                      viewBox={`0 0 ${docWidth} ${docHeight}`}
                    >
                      <polygon
                        points={selection.polygon.map((p) => `${p.x},${p.y}`).join(' ')}
                        fill="rgba(10,132,255,0.08)"
                        stroke="#000000"
                        strokeWidth={Math.max(1.5, 2 / zoom)}
                      />
                      <polygon
                        points={selection.polygon.map((p) => `${p.x},${p.y}`).join(' ')}
                        fill="none"
                        stroke={selection.inverted ? '#FCD34D' : '#FFFFFF'}
                        strokeWidth={Math.max(1.5, 2 / zoom)}
                        strokeDasharray={`${6 / zoom} ${4 / zoom}`}
                      />
                    </svg>
                  ) : (
                    <div
                      className={`absolute pointer-events-none border-2 border-dashed ${
                        selection.inverted ? 'border-amber-300' : 'border-white'
                      } shadow-[0_0_0_1px_rgba(0,0,0,0.8)]`}
                      style={{
                        left: `${selection.x * zoom}px`,
                        top: `${selection.y * zoom}px`,
                        width: `${selection.w * zoom}px`,
                        height: `${selection.h * zoom}px`,
                        borderRadius: selection.shape === 'ellipse' ? '9999px' : '0px',
                      }}
                    />
                  )}
                </>
              )}

              {/* Live Freehand Lasso Path Preview */}
              {lassoDraft && lassoDraft.length >= 2 && (
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
                  viewBox={`0 0 ${docWidth} ${docHeight}`}
                >
                  <polyline
                    points={lassoDraft.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="rgba(10,132,255,0.12)"
                    stroke="#0A84FF"
                    strokeWidth={Math.max(1.5, 2 / zoom)}
                    strokeDasharray={`${5 / zoom} ${4 / zoom}`}
                  />
                </svg>
              )}

              {/* Clone Stamp Sample Source Crosshair */}
              {activeTool === 'clone' && cloneSource && (
                <div
                  className="absolute pointer-events-none z-20 -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${cloneSource.x * zoom}px`, top: `${cloneSource.y * zoom}px` }}
                >
                  <div className="w-5 h-5 rounded-full border-2 border-cyan-400 shadow-[0_0_0_1px_rgba(0,0,0,0.85)] flex items-center justify-center">
                    <div className="w-1 h-1 rounded-full bg-cyan-300" />
                  </div>
                </div>
              )}

              {/* Interactive Free Transform Handles (Ctrl+T) */}
              {isFreeTransforming && activeLayer && (
                <FreeTransformOverlay
                  layer={activeLayer}
                  docWidth={docWidth}
                  docHeight={docHeight}
                  zoom={zoom}
                  T={T}
                  onUpdate={(patch) => updateActiveLayer((l) => ({ ...l, ...patch }))}
                  onCommit={commitFreeTransform}
                  onCancel={cancelFreeTransform}
                />
              )}

              {/* Live In-Place On-Canvas Text Editor */}
              {editingTextLayerId && (() => {
                const editLayer = layers.find((l) => l.id === editingTextLayerId);
                if (!editLayer || editLayer.type !== 'text' || !editLayer.textProps) return null;
                const tp = editLayer.textProps;
                const scaledFontSize = Math.max(8, tp.fontSize * zoom);
                const lineHeightVal = tp.lineHeight || 1.2;
                const scaledTracking = (tp.letterSpacing || 0) * zoom;
                const alignTranslate =
                  tp.align === 'center' ? '-50%' : tp.align === 'right' ? '-100%' : '0%';
                const originX =
                  tp.align === 'center' ? 'center' : tp.align === 'right' ? 'right' : 'left';
                const textShadowCss = tp.shadow
                  ? `0 ${Math.max(1, Math.round(tp.fontSize * 0.06 * zoom))}px ${Math.max(2, Math.round(tp.fontSize * 0.18 * zoom))}px rgba(0,0,0,0.55)`
                  : 'none';
                const hasWarp = Boolean(tp.warp && tp.warp !== 'none');
                const mirrorText = (tp.text || 'Type here...') + (tp.text.endsWith('\n') ? ' ' : ' ');

                return (
                  <div
                    className="absolute z-30"
                    style={{
                      left: `${editLayer.x * zoom}px`,
                      top: `${editLayer.y * zoom}px`,
                      transform: `translateX(${alignTranslate}) rotate(${editLayer.rotation}deg) scale(${editLayer.scaleX}, ${editLayer.scaleY})`,
                      transformOrigin: `top ${originX}`,
                    }}
                    onPointerDown={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Compact floating Commit / Cancel bar above live text box */}
                    <div
                      className="absolute bottom-full left-0 mb-1.5 flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-950/90 border border-white/15 shadow-lg backdrop-blur-md whitespace-nowrap select-none"
                      style={{
                        transform: `scale(${1 / Math.max(0.25, Math.abs(editLayer.scaleX))}, ${1 / Math.max(0.25, Math.abs(editLayer.scaleY))})`,
                        transformOrigin: 'bottom left',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => commitTextEdit()}
                        className="px-1.5 py-0.5 rounded bg-[#0A84FF] hover:bg-[#0071E3] text-white text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                        title="Commit text (Ctrl+Enter or click outside)"
                      >
                        <Check className="w-2.5 h-2.5" />
                        Done
                      </button>
                      <button
                        type="button"
                        onClick={cancelTextEdit}
                        className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-slate-200 text-[10px] font-medium flex items-center gap-1 cursor-pointer"
                        title="Cancel (Esc)"
                      >
                        <X className="w-2.5 h-2.5" />
                        Cancel
                      </button>
                      <span className="text-[10px] text-slate-400 pl-1 pr-0.5">
                        Ctrl+Enter to finish
                      </span>
                    </div>

                    {/* Pixel-aligned CSS Grid auto-grow live textarea */}
                    <div
                      className="inline-grid rounded-[2px] border border-dashed border-[#0A84FF] shadow-[0_0_0_1px_rgba(0,0,0,0.45)]"
                      style={{ minWidth: `${Math.max(96, scaledFontSize * 2.2)}px` }}
                    >
                      <span
                        aria-hidden="true"
                        className="col-start-1 row-start-1 invisible whitespace-pre pointer-events-none px-0.5"
                        style={{
                          fontFamily: `"${tp.fontFamily}", sans-serif`,
                          fontSize: `${scaledFontSize}px`,
                          fontWeight: tp.fontWeight,
                          fontStyle: tp.italic ? 'italic' : 'normal',
                          lineHeight: lineHeightVal,
                          letterSpacing: `${scaledTracking}px`,
                          textAlign: tp.align,
                        }}
                      >
                        {mirrorText}
                      </span>
                      <textarea
                        ref={inlineTextAreaRef}
                        value={tp.text}
                        placeholder="Type here..."
                        spellCheck={false}
                        rows={1}
                        onChange={(e) => {
                          const val = e.target.value;
                          setLayers((prev) =>
                            prev.map((l) =>
                              l.id === editLayer.id && l.textProps
                                ? {
                                    ...l,
                                    name: val.split('\n').find((ln) => ln.trim())?.trim().slice(0, 24) || 'Text Layer',
                                    textProps: { ...l.textProps, text: val },
                                  }
                                : l
                            )
                          );
                          setRenderRev((r) => r + 1);
                        }}
                        onKeyDown={(e) => {
                          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                            e.preventDefault();
                            e.stopPropagation();
                            commitTextEdit();
                            return;
                          }
                          if (e.key === 'Escape') {
                            e.preventDefault();
                            e.stopPropagation();
                            cancelTextEdit();
                            return;
                          }
                          e.stopPropagation();
                        }}
                        className="col-start-1 row-start-1 w-full h-full resize-none overflow-hidden bg-transparent outline-none px-0.5 placeholder:text-white/40"
                        style={{
                          fontFamily: `"${tp.fontFamily}", sans-serif`,
                          fontSize: `${scaledFontSize}px`,
                          fontWeight: tp.fontWeight,
                          fontStyle: tp.italic ? 'italic' : 'normal',
                          lineHeight: lineHeightVal,
                          letterSpacing: `${scaledTracking}px`,
                          color: hasWarp ? 'rgba(255,255,255,0.28)' : tp.color,
                          caretColor: tp.color,
                          textAlign: tp.align,
                          textShadow: hasWarp ? 'none' : textShadowCss,
                          whiteSpace: 'pre',
                        }}
                      />
                    </div>
                  </div>
                );
              })()}

              {/* Crop Frame Overlay with Rule of Thirds */}
              {cropRect && cropRect.w > 4 && cropRect.h > 4 && (
                <div
                  className="absolute pointer-events-none border-2 border-[#0A84FF] bg-[#0A84FF]/10 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
                  style={{
                    left: `${cropRect.x * zoom}px`,
                    top: `${cropRect.y * zoom}px`,
                    width: `${cropRect.w * zoom}px`,
                    height: `${cropRect.h * zoom}px`,
                  }}
                >
                  <div className="absolute inset-0 grid grid-cols-3 grid-rows-3">
                    {Array.from({ length: 9 }).map((_, i) => (
                      <div key={i} className="border border-white/30" />
                    ))}
                  </div>
                </div>
              )}

              {/* Live Gradient Line Guide */}
              {gradientPreview && (
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
                  viewBox={`0 0 ${docWidth} ${docHeight}`}
                >
                  <line
                    x1={gradientPreview.x0}
                    y1={gradientPreview.y0}
                    x2={gradientPreview.x1}
                    y2={gradientPreview.y1}
                    stroke="#0A84FF"
                    strokeWidth={Math.max(2, 2 / zoom)}
                    strokeDasharray={`${6 / zoom} ${4 / zoom}`}
                  />
                  <circle cx={gradientPreview.x0} cy={gradientPreview.y0} r={5 / zoom} fill="#FFFFFF" stroke="#0A84FF" strokeWidth={2 / zoom} />
                  <circle cx={gradientPreview.x1} cy={gradientPreview.y1} r={5 / zoom} fill="#0A84FF" stroke="#FFFFFF" strokeWidth={2 / zoom} />
                </svg>
              )}
            </div>

            {/* Custom Brush / Retouching Tool Cursor Ring */}
            {cursorScreenPos && isBrushRingTool && !isSpaceHeld && (
              <div
                className="pointer-events-none absolute rounded-full border border-white shadow-[0_0_0_1px_rgba(0,0,0,0.75)]"
                style={{
                  width: `${Math.max(4, brushSize * zoom)}px`,
                  height: `${Math.max(4, brushSize * zoom)}px`,
                  left: `${cursorScreenPos.x}px`,
                  top: `${cursorScreenPos.y}px`,
                  transform: 'translate(-50%, -50%)',
                }}
              />
            )}
          </div>

          {/* BOTTOM COMPACT CANVAS STATUS BAR */}
          <div className={`h-8 border-t px-3 flex items-center justify-between text-[11px] shrink-0 ${T.bar}`}>
            <div className="flex items-center gap-3 font-mono tabular-nums">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Number(Math.max(0.08, z * 0.85).toFixed(3)))}
                  className={`w-6 h-6 rounded flex items-center justify-center cursor-pointer ${T.btnGhost}`}
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="w-12 text-center font-semibold">{Math.round(zoom * 100)}%</span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Number(Math.min(8, z * 1.18).toFixed(3)))}
                  className={`w-6 h-6 rounded flex items-center justify-center cursor-pointer ${T.btnGhost}`}
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => fitCanvasToViewport(docWidth, docHeight)}
                  className={`h-5.5 px-1.5 rounded text-[10px] font-sans font-semibold cursor-pointer ${T.btnGhost}`}
                  title="Fit Canvas to Screen (Ctrl+0)"
                >
                  Fit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  className={`h-5.5 px-1.5 rounded text-[10px] font-sans font-semibold cursor-pointer ${T.btnGhost}`}
                  title="100% Actual Pixels (Ctrl+1)"
                >
                  100%
                </button>
              </div>
              <span className={`hidden sm:inline ${T.textMuted}`}>|</span>
              <span className={`hidden sm:inline ${T.textMuted}`}>
                {cursorDocPos ? `X ${cursorDocPos.x}  Y ${cursorDocPos.y}` : `${docWidth} × ${docHeight}`}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {editingMaskLayerId && editingMaskLayerId === activeLayer?.id && (
                <button
                  type="button"
                  onClick={() => setEditingMaskLayerId(null)}
                  className="px-2 py-0.5 rounded bg-[#0A84FF] text-white text-[10px] font-semibold cursor-pointer"
                  title="Click to exit Layer Mask painting"
                >
                  Mask Mode
                </button>
              )}
              <button
                type="button"
                onClick={() => setSmartGuidesEnabled((v) => !v)}
                className={`flex items-center gap-1 text-[11px] font-medium cursor-pointer px-1.5 py-0.5 rounded ${
                  smartGuidesEnabled ? T.btnActive : T.btnGhost
                }`}
                title="Toggle Magnetic Smart Guides"
              >
                <Grid className="w-3 h-3" />
                <span className="hidden lg:inline">Snap</span>
              </button>
              <button
                type="button"
                onClick={() => setSplitCompare((v) => !v)}
                className={`flex items-center gap-1 text-[11px] font-medium cursor-pointer px-1.5 py-0.5 rounded ${
                  splitCompare ? T.btnActive : T.btnGhost
                }`}
                title="Before / After Original Split Compare (\)"
              >
                <Columns2 className="w-3 h-3" />
                <span className="hidden sm:inline">Compare</span>
              </button>
              <span className={`hidden md:inline font-mono text-[11px] ${T.textMuted}`}>
                {layers.length} {layers.length === 1 ? 'Layer' : 'Layers'}
              </span>
              <button
                type="button"
                onClick={handleCopyToClipboard}
                className={`flex items-center gap-1 text-[11px] font-medium cursor-pointer px-1.5 py-0.5 rounded ${T.btnGhost}`}
                title="Copy full-res image to clipboard"
              >
                <Clipboard className="w-3 h-3" />
                <span className="hidden sm:inline">Copy PNG</span>
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT INSPECTOR DOCK */}
        {isInspectorOpen && (
          <aside className={`w-76 border-l flex flex-col shrink-0 overflow-hidden ${T.panel}`}>
            {/* Inspector 4-Tab Switcher */}
            <div className={`p-2 border-b ${T.border}`}>
              <div className={`grid grid-cols-4 p-0.5 rounded-[8px] border ${T.tabContainer}`}>
                <button
                  type="button"
                  onClick={() => setInspectorTab('layers')}
                  className={`h-7 rounded-[6px] text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                    inspectorTab === 'layers' ? T.tabActive : T.tabInactive
                  }`}
                >
                  <Layers className="w-3 h-3" />
                  <span>Layers</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectorTab('adjust')}
                  className={`h-7 rounded-[6px] text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                    inspectorTab === 'adjust' ? T.tabActive : T.tabInactive
                  }`}
                >
                  <Sliders className="w-3 h-3" />
                  <span>Adjust</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectorTab('color')}
                  className={`h-7 rounded-[6px] text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                    inspectorTab === 'color' ? T.tabActive : T.tabInactive
                  }`}
                >
                  <Palette className="w-3 h-3" />
                  <span>Color</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectorTab('info')}
                  className={`h-7 rounded-[6px] text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                    inspectorTab === 'info' ? T.tabActive : T.tabInactive
                  }`}
                >
                  <BarChart3 className="w-3 h-3" />
                  <span>Studio</span>
                </button>
              </div>
            </div>

            {/* TAB 1: LAYERS */}
            {inspectorTab === 'layers' && (
              <div className="flex-1 min-h-0 flex flex-col">
                {/* Blend Mode, Opacity & Pro Layer Controls */}
                {activeLayer && (
                  <div className={`p-3 border-b space-y-2 ${T.border}`}>
                    <div className="flex items-center gap-2">
                      <select
                        value={activeLayer.blendMode}
                        onChange={(e) =>
                          updateActiveLayer(
                            (l) => ({ ...l, blendMode: e.target.value as BlendMode }),
                            'Change Blend Mode'
                          )
                        }
                        className={`flex-1 h-7.5 px-2 rounded-[6px] border text-xs font-medium ${T.input}`}
                        title="Layer Blend Mode"
                      >
                        {BLEND_MODE_OPTIONS.map((b) => (
                          <option key={b.value} value={b.value}>
                            {b.label}
                          </option>
                        ))}
                      </select>
                      <span className="font-mono text-xs tabular-nums w-10 text-right font-semibold">
                        {activeLayer.opacity}%
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-[11px] ${T.textMuted}`}>Opacity</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={activeLayer.opacity}
                        onChange={(e) =>
                          updateActiveLayer((l) => ({ ...l, opacity: Number(e.target.value) }))
                        }
                        className="flex-1 accent-[#0A84FF]"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-1 pt-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveLayer((l) => ({ ...l, lockAlpha: !l.lockAlpha }), 'Toggle Lock Transparent Pixels')
                        }
                        className={`h-6 px-2 rounded-[5px] border text-[10px] font-semibold cursor-pointer transition-colors ${
                          activeLayer.lockAlpha ? T.btnActive : T.btnSecondary
                        }`}
                        title="Lock Transparent Pixels (paint only inside existing alpha)"
                      >
                        Lock α
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsLayerStylesOpen(true)}
                        className={`h-6 px-2 rounded-[5px] border text-[10px] font-bold italic cursor-pointer transition-colors ${
                          hasActiveLayerStyles(activeLayer.styles) ? T.btnActive : T.btnSecondary
                        }`}
                        title="Layer Styles: Drop Shadow, Outer Glow, Stroke, Overlays"
                      >
                        fx Styles
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddLayerMask(hasActiveSelection ? 'selection' : 'reveal')}
                        className={`h-6 px-2 rounded-[5px] border text-[10px] font-semibold cursor-pointer transition-colors ${
                          activeLayer.maskCanvas ? T.btnActive : T.btnSecondary
                        }`}
                        title={hasActiveSelection ? 'Add Layer Mask from Selection' : 'Add Reveal-All Layer Mask'}
                      >
                        Mask
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleClippingMask}
                        disabled={activeLayerIdx >= layers.length - 1}
                        className={`h-6 px-2 rounded-[5px] border text-[10px] font-semibold cursor-pointer disabled:opacity-35 transition-colors ${
                          activeLayer.clippingMask ? T.btnActive : T.btnSecondary
                        }`}
                        title="Clip this layer to the layer directly underneath"
                      >
                        Clip
                      </button>
                    </div>
                    {activeLayer.maskCanvas && (
                      <div className={`flex items-center justify-between gap-1 px-2 py-1 rounded-[6px] border text-[10px] ${T.card}`}>
                        <span className={T.textSecondary}>
                          Mask: {editingMaskLayerId === activeLayer.id ? 'Painting Mask' : 'Active'}
                        </span>
                        <div className="flex items-center gap-1">
                          <button type="button" onClick={handleInvertLayerMask} className={`px-1.5 py-0.5 rounded cursor-pointer ${T.btnGhost}`} title="Invert Mask">
                            Inv
                          </button>
                          <button type="button" onClick={handleToggleLayerMask} className={`px-1.5 py-0.5 rounded cursor-pointer ${T.btnGhost}`} title="Enable/Disable Mask">
                            {activeLayer.maskEnabled === false ? 'Enable' : 'Mute'}
                          </button>
                          <button type="button" onClick={handleDeleteLayerMask} className="px-1.5 py-0.5 rounded text-rose-400 hover:bg-rose-500/15 cursor-pointer" title="Delete Mask">
                            Del
                          </button>
                        </div>
                      </div>
                    )}
                    {activeLayer.type === 'fill' && (
                      <div className="flex items-center justify-between pt-1">
                        <span className={`text-[11px] ${T.textMuted}`}>Fill Color</span>
                        <input
                          type="color"
                          value={activeLayer.fillColor || '#0A84FF'}
                          onChange={(e) =>
                            updateActiveLayer((l) => ({
                              ...l,
                              fillColor: e.target.value,
                              name: `Color Fill (${e.target.value})`,
                            }))
                          }
                          className="w-8 h-6 rounded cursor-pointer border-0 bg-transparent"
                        />
                      </div>
                    )}
                    {activeLayer.type === 'adjustment' && activeLayer.adjustmentKind && (
                      <div className={`mt-2 p-2 rounded-[8px] border space-y-2 ${T.card}`}>
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-amber-400">
                            Live {ADJUSTMENT_LAYER_META[activeLayer.adjustmentKind].label}
                          </span>
                          <span className={`text-[10px] ${T.textMuted}`}>Non-Destructive</span>
                        </div>
                        {activeLayer.adjustmentKind === 'exposure' && (
                          <>
                            {(
                              [
                                { k: 'exposure', label: 'Exposure', min: -100, max: 100, step: 1, def: 0 },
                                { k: 'contrast', label: 'Contrast', min: -80, max: 80, step: 1, def: 0 },
                                { k: 'gamma', label: 'Gamma', min: 0.3, max: 2.5, step: 0.05, def: 1 },
                              ] as const
                            ).map((sl) => (
                              <label key={sl.k} className="block space-y-0.5">
                                <div className="flex justify-between text-[10px]">
                                  <span className={T.textSecondary}>{sl.label}</span>
                                  <span className="font-mono tabular-nums">{activeLayer.adjustmentConfig?.[sl.k] ?? sl.def}</span>
                                </div>
                                <input
                                  type="range"
                                  min={sl.min}
                                  max={sl.max}
                                  step={sl.step}
                                  value={activeLayer.adjustmentConfig?.[sl.k] ?? sl.def}
                                  onChange={(e) =>
                                    updateActiveLayer((l) => ({
                                      ...l,
                                      adjustmentConfig: { ...(l.adjustmentConfig || {}), [sl.k]: Number(e.target.value) },
                                    }))
                                  }
                                  className="w-full accent-[#0A84FF]"
                                />
                              </label>
                            ))}
                          </>
                        )}
                        {activeLayer.adjustmentKind === 'hueSat' && (
                          <>
                            {(
                              [
                                { k: 'hue', label: 'Hue', min: -180, max: 180, def: 0 },
                                { k: 'saturation', label: 'Saturation', min: -100, max: 100, def: 0 },
                                { k: 'vibrance', label: 'Vibrance', min: -100, max: 100, def: 0 },
                                { k: 'lightness', label: 'Lightness', min: -100, max: 100, def: 0 },
                              ] as const
                            ).map((sl) => (
                              <label key={sl.k} className="block space-y-0.5">
                                <div className="flex justify-between text-[10px]">
                                  <span className={T.textSecondary}>{sl.label}</span>
                                  <span className="font-mono tabular-nums">{activeLayer.adjustmentConfig?.[sl.k] ?? sl.def}</span>
                                </div>
                                <input
                                  type="range"
                                  min={sl.min}
                                  max={sl.max}
                                  value={activeLayer.adjustmentConfig?.[sl.k] ?? sl.def}
                                  onChange={(e) =>
                                    updateActiveLayer((l) => ({
                                      ...l,
                                      adjustmentConfig: { ...(l.adjustmentConfig || {}), [sl.k]: Number(e.target.value) },
                                    }))
                                  }
                                  className="w-full accent-[#0A84FF]"
                                />
                              </label>
                            ))}
                          </>
                        )}
                        {activeLayer.adjustmentKind === 'levels' && (
                          <>
                            {(
                              [
                                { k: 'inBlack', label: 'Shadow Clip', min: 0, max: 200, step: 1, def: 0 },
                                { k: 'gamma', label: 'Midtones', min: 0.2, max: 3, step: 0.05, def: 1 },
                                { k: 'inWhite', label: 'Highlight Clip', min: 55, max: 255, step: 1, def: 255 },
                              ] as const
                            ).map((sl) => (
                              <label key={sl.k} className="block space-y-0.5">
                                <div className="flex justify-between text-[10px]">
                                  <span className={T.textSecondary}>{sl.label}</span>
                                  <span className="font-mono tabular-nums">{activeLayer.adjustmentConfig?.[sl.k] ?? sl.def}</span>
                                </div>
                                <input
                                  type="range"
                                  min={sl.min}
                                  max={sl.max}
                                  step={sl.step}
                                  value={activeLayer.adjustmentConfig?.[sl.k] ?? sl.def}
                                  onChange={(e) =>
                                    updateActiveLayer((l) => ({
                                      ...l,
                                      adjustmentConfig: { ...(l.adjustmentConfig || {}), [sl.k]: Number(e.target.value) },
                                    }))
                                  }
                                  className="w-full accent-[#0A84FF]"
                                />
                              </label>
                            ))}
                          </>
                        )}
                        {activeLayer.adjustmentKind === 'colorBalance' && (
                          <>
                            {(
                              [
                                { k: 'redCyan', label: 'Cyan ↔ Red', min: -100, max: 100 },
                                { k: 'greenMagenta', label: 'Magenta ↔ Green', min: -100, max: 100 },
                                { k: 'blueYellow', label: 'Yellow ↔ Blue', min: -100, max: 100 },
                              ] as const
                            ).map((sl) => (
                              <label key={sl.k} className="block space-y-0.5">
                                <div className="flex justify-between text-[10px]">
                                  <span className={T.textSecondary}>{sl.label}</span>
                                  <span className="font-mono tabular-nums">{activeLayer.adjustmentConfig?.[sl.k] ?? 0}</span>
                                </div>
                                <input
                                  type="range"
                                  min={sl.min}
                                  max={sl.max}
                                  value={activeLayer.adjustmentConfig?.[sl.k] ?? 0}
                                  onChange={(e) =>
                                    updateActiveLayer((l) => ({
                                      ...l,
                                      adjustmentConfig: { ...(l.adjustmentConfig || {}), [sl.k]: Number(e.target.value) },
                                    }))
                                  }
                                  className="w-full accent-[#0A84FF]"
                                />
                              </label>
                            ))}
                          </>
                        )}
                        {activeLayer.adjustmentKind === 'gradientMap' && (
                          <div className="flex items-center justify-between gap-2">
                            {(
                              [
                                { k: 'shadowColor', label: 'Shadow', def: '#0F172A' },
                                { k: 'midColor', label: 'Mid', def: '#0A84FF' },
                                { k: 'highlightColor', label: 'Light', def: '#FDE047' },
                              ] as const
                            ).map((c) => (
                              <label key={c.k} className="flex items-center gap-1 text-[10px]">
                                <input
                                  type="color"
                                  value={activeLayer.adjustmentConfig?.[c.k] || c.def}
                                  onChange={(e) =>
                                    updateActiveLayer((l) => ({
                                      ...l,
                                      adjustmentConfig: { ...(l.adjustmentConfig || {}), [c.k]: e.target.value },
                                    }))
                                  }
                                  className="w-6 h-6 rounded border-0 cursor-pointer bg-transparent"
                                />
                                <span>{c.label}</span>
                              </label>
                            ))}
                          </div>
                        )}
                        {activeLayer.adjustmentKind === 'posterize' && (
                          <label className="block space-y-0.5">
                            <div className="flex justify-between text-[10px]">
                              <span className={T.textSecondary}>Levels</span>
                              <span className="font-mono tabular-nums">{activeLayer.adjustmentConfig?.levels ?? 5}</span>
                            </div>
                            <input
                              type="range"
                              min={2}
                              max={16}
                              value={activeLayer.adjustmentConfig?.levels ?? 5}
                              onChange={(e) =>
                                updateActiveLayer((l) => ({
                                  ...l,
                                  adjustmentConfig: { ...(l.adjustmentConfig || {}), levels: Number(e.target.value) },
                                }))
                              }
                              className="w-full accent-[#0A84FF]"
                            />
                          </label>
                        )}
                        {activeLayer.adjustmentKind === 'threshold' && (
                          <label className="block space-y-0.5">
                            <div className="flex justify-between text-[10px]">
                              <span className={T.textSecondary}>Cutoff</span>
                              <span className="font-mono tabular-nums">{activeLayer.adjustmentConfig?.threshold ?? 128}</span>
                            </div>
                            <input
                              type="range"
                              min={10}
                              max={245}
                              value={activeLayer.adjustmentConfig?.threshold ?? 128}
                              onChange={(e) =>
                                updateActiveLayer((l) => ({
                                  ...l,
                                  adjustmentConfig: { ...(l.adjustmentConfig || {}), threshold: Number(e.target.value) },
                                }))
                              }
                              className="w-full accent-[#0A84FF]"
                            />
                          </label>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Layer Stack List (Drag-and-Drop Reorder + Collapsible Groups + Right-Click Context Menu) */}
                <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
                  {layers.map((layer, idx) => {
                    // Hide children when parent folder is collapsed
                    if (layer.parentId) {
                      const parent = layers.find((g) => g.id === layer.parentId);
                      if (parent?.collapsed) return null;
                    }
                    const isActive = layer.id === activeLayer?.id;
                    const isMaskEditing = editingMaskLayerId === layer.id;
                    const hasFx = hasActiveLayerStyles(layer.styles);
                    const isDropTarget = dropTargetLayerId === layer.id && dragLayerId !== layer.id;
                    return (
                      <div
                        key={layer.id}
                        draggable
                        onDragStart={(e) => {
                          setDragLayerId(layer.id);
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dropTargetLayerId !== layer.id) setDropTargetLayerId(layer.id);
                        }}
                        onDragLeave={() => {
                          if (dropTargetLayerId === layer.id) setDropTargetLayerId(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          handleDropLayerOn(layer.id);
                        }}
                        onDragEnd={() => {
                          setDragLayerId(null);
                          setDropTargetLayerId(null);
                        }}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          setActiveLayerId(layer.id);
                          setContextMenu({ x: e.clientX, y: e.clientY, kind: 'layer', layerId: layer.id });
                        }}
                        onClick={() => {
                          setActiveLayerId(layer.id);
                          if (editingMaskLayerId && editingMaskLayerId !== layer.id) {
                            setEditingMaskLayerId(null);
                          }
                        }}
                        className={`p-1.5 rounded-[8px] border flex items-center gap-1.5 cursor-pointer transition-colors ${
                          layer.parentId ? 'ml-4' : ''
                        } ${isDropTarget ? 'ring-2 ring-[#0A84FF]' : ''} ${
                          isActive ? T.layerActive : T.layerRow
                        }`}
                      >
                        {layer.type === 'group' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleGroupCollapse(layer.id);
                            }}
                            className={`w-4 h-5 rounded flex items-center justify-center shrink-0 cursor-pointer ${T.btnGhost}`}
                            title={layer.collapsed ? 'Expand Group' : 'Collapse Group'}
                          >
                            {layer.collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setLayers((prev) =>
                              prev.map((l) =>
                                l.id === layer.id ? { ...l, visible: !l.visible } : l
                              )
                            );
                            setRenderRev((r) => r + 1);
                          }}
                          className={`w-6 h-6 rounded flex items-center justify-center shrink-0 cursor-pointer ${T.btnGhost}`}
                          title={layer.visible ? 'Hide Layer' : 'Show Layer'}
                        >
                          {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 opacity-45" />}
                        </button>

                        {layer.clippingMask && (
                          <span title="Clipped to layer below" className="shrink-0">
                            <CornerDownRight className="w-3.5 h-3.5 text-[#0A84FF]" />
                          </span>
                        )}

                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveLayerId(layer.id);
                            setEditingMaskLayerId(null);
                          }}
                          className={`rounded-[5px] shrink-0 ${
                            isActive && !isMaskEditing && layer.maskCanvas ? 'ring-2 ring-[#0A84FF]' : ''
                          }`}
                          title="Click to target layer pixels"
                        >
                          <LayerThumbnail
                            layer={layer}
                            docWidth={docWidth}
                            docHeight={docHeight}
                            revision={renderRev}
                          />
                        </div>

                        {layer.maskCanvas && (
                          <MaskThumbnail
                            maskCanvas={layer.maskCanvas}
                            inverted={layer.maskInverted}
                            disabled={layer.maskEnabled === false}
                            active={isActive && isMaskEditing}
                            revision={renderRev}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveLayerId(layer.id);
                              setEditingMaskLayerId(isMaskEditing ? null : layer.id);
                              if (!isMaskEditing && activeTool !== 'brush' && activeTool !== 'eraser') {
                                setActiveTool('brush');
                              }
                            }}
                          />
                        )}

                        <div className="flex-1 min-w-0">
                          {renamingLayerId === layer.id ? (
                            <input
                              type="text"
                              value={renameDraft}
                              autoFocus
                              onChange={(e) => setRenameDraft(e.target.value)}
                              onBlur={() => {
                                setLayers((prev) =>
                                  prev.map((l) =>
                                    l.id === layer.id
                                      ? { ...l, name: renameDraft.trim() || l.name }
                                      : l
                                  )
                                );
                                setRenamingLayerId(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  (e.target as HTMLInputElement).blur();
                                }
                              }}
                              onClick={(e) => e.stopPropagation()}
                              className={`w-full h-6 px-1.5 rounded border text-xs ${T.input}`}
                            />
                          ) : (
                            <div
                              onDoubleClick={(e) => {
                                e.stopPropagation();
                                setRenamingLayerId(layer.id);
                                setRenameDraft(layer.name);
                              }}
                              className="text-xs font-semibold truncate flex items-center gap-1"
                              title="Double-click to rename · Drag to reorder · Right-click for options"
                            >
                              <span className="truncate">{layer.name}</span>
                              {hasFx && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveLayerId(layer.id);
                                    setIsLayerStylesOpen(true);
                                  }}
                                  className="px-1 py-0 rounded bg-[#0A84FF]/20 text-[#0A84FF] text-[9px] font-bold italic shrink-0 cursor-pointer"
                                  title="Edit Layer Styles (fx)"
                                >
                                  fx
                                </button>
                              )}
                            </div>
                          )}
                          <div className={`text-[10px] truncate ${T.textMuted}`}>
                            {layer.type} · {layer.opacity}%
                            {layer.lockAlpha ? ' · α' : ''}
                            {layer.blendMode !== 'source-over' ? ` · ${layer.blendMode}` : ''}
                          </div>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              moveLayerOrder(layer.id, -1);
                            }}
                            disabled={idx === 0}
                            className={`w-5 h-5 rounded flex items-center justify-center disabled:opacity-25 cursor-pointer ${T.btnGhost}`}
                            title="Move Layer Up"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              moveLayerOrder(layer.id, 1);
                            }}
                            disabled={idx === layers.length - 1}
                            className={`w-5 h-5 rounded flex items-center justify-center disabled:opacity-25 cursor-pointer ${T.btnGhost}`}
                            title="Move Layer Down"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setLayers((prev) =>
                                prev.map((l) =>
                                  l.id === layer.id ? { ...l, locked: !l.locked } : l
                                )
                              );
                            }}
                            className={`w-5 h-5 rounded flex items-center justify-center cursor-pointer ${T.btnGhost}`}
                            title={layer.locked ? 'Unlock Layer' : 'Lock Layer'}
                          >
                            {layer.locked ? <Lock className="w-3 h-3 text-amber-500" /> : <Unlock className="w-3 h-3 opacity-45" />}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Layer Footer Action Bar (+ Layer, + Group, + Live Adjustment Layer, Duplicate, Merge, Delete) */}
                <div className={`relative p-2 border-t flex items-center justify-between gap-1 ${T.border}`}>
                  {showAdjMenu && (
                    <div
                      className={`absolute bottom-11 left-2 right-2 z-30 rounded-[10px] border p-1.5 shadow-xl grid grid-cols-2 gap-1 ${T.modalPanel}`}
                    >
                      {(Object.keys(ADJUSTMENT_LAYER_META) as AdjustmentLayerKind[]).map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => addAdjustmentLayer(k)}
                          className={`px-2 py-1.5 rounded-[6px] text-left text-[11px] font-medium cursor-pointer truncate ${T.btnGhost}`}
                        >
                          {ADJUSTMENT_LAYER_META[k].label}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => addNewRasterLayer()}
                      className={`h-7 px-2 rounded-[6px] border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${T.btnSecondary}`}
                      title="New Raster Layer (Shift+N)"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Layer</span>
                    </button>
                    <button
                      type="button"
                      onClick={addLayerGroup}
                      className={`h-7 w-7 rounded-[6px] border flex items-center justify-center cursor-pointer ${T.btnSecondary}`}
                      title="New Layer Group (Folder)"
                    >
                      <FolderPlus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAdjMenu((v) => !v)}
                      className={`h-7 px-1.5 rounded-[6px] border text-[10px] font-semibold flex items-center gap-1 cursor-pointer ${
                        showAdjMenu ? T.btnActive : T.btnSecondary
                      }`}
                      title="Add Non-Destructive Adjustment Layer"
                    >
                      <SlidersHorizontal className="w-3 h-3" />
                      <span>Adj</span>
                    </button>
                    <button
                      type="button"
                      onClick={duplicateActiveLayer}
                      className={`h-7 w-7 rounded-[6px] border flex items-center justify-center cursor-pointer ${T.btnSecondary}`}
                      title="Duplicate Layer (Ctrl+J)"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={mergeLayerDown}
                      disabled={layers.findIndex((l) => l.id === activeLayer?.id) >= layers.length - 1}
                      className={`h-7 px-2 rounded-[6px] border text-[11px] font-medium disabled:opacity-35 cursor-pointer ${T.btnSecondary}`}
                      title="Merge Active Layer Down (Ctrl+E)"
                    >
                      Merge
                    </button>
                    <button
                      type="button"
                      onClick={() => activeLayer && deleteLayer(activeLayer.id)}
                      disabled={layers.length <= 1}
                      className={`h-7 w-7 rounded-[6px] border flex items-center justify-center text-rose-500 disabled:opacity-35 cursor-pointer ${T.btnSecondary}`}
                      title="Delete Active Layer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: PRO ADJUSTMENTS, PRESETS & PIXEL FILTERS */}
            {inspectorTab === 'adjust' && activeLayer && (
              <div className="flex-1 overflow-y-auto p-3 space-y-4">
                {/* Pro Tone & Color Studio Dialogs */}
                <div>
                  <span className={`text-[11px] font-bold block mb-2 ${T.textPrimary}`}>Pro Tone & Color Studios</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'levels', label: 'Levels (Ctrl+L)' },
                        { id: 'curves', label: 'Curves (Ctrl+M)' },
                        { id: 'colorBalance', label: 'Color Balance' },
                        { id: 'hsl', label: 'Hue / Sat / Vib' },
                        { id: 'shadowsHighlights', label: 'Shadows / HL' },
                        { id: 'bwMixer', label: 'B&W Mixer' },
                        { id: 'gradientMap', label: 'Gradient Map' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveProAdjustment(item.id)}
                        className={`h-7.5 px-2 rounded-[7px] border text-[11px] font-semibold text-left truncate cursor-pointer transition-colors ${T.btnSecondary}`}
                      >
                        {item.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setIsLayerStylesOpen(true)}
                      className={`h-7.5 px-2 rounded-[7px] border text-[11px] font-semibold text-left truncate cursor-pointer transition-colors ${T.btnSecondary}`}
                    >
                      Layer Styles (fx)
                    </button>
                  </div>
                </div>

                {/* Color Grading Presets */}
                <div className={`pt-3 border-t ${T.border}`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className={`text-[11px] font-bold ${T.textPrimary}`}>Color Grading Looks</span>
                    <button
                      type="button"
                      onClick={() => applyPreset(DEFAULT_ADJUSTMENTS, 'Reset')}
                      className={`text-[11px] font-medium flex items-center gap-1 cursor-pointer px-1.5 py-0.5 rounded ${T.btnGhost}`}
                    >
                      <RefreshCw className="w-3 h-3" />
                      Reset
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {COLOR_GRADING_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset.adjustments, preset.name)}
                        className={`p-1.5 rounded-[7px] border flex items-center gap-2 text-left transition-colors cursor-pointer ${T.btnSecondary}`}
                      >
                        <span
                          className="w-5 h-5 rounded-[4px] shrink-0 border border-black/15"
                          style={{ background: preset.swatch }}
                        />
                        <span className="text-[11px] font-medium truncate">{preset.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Non-Destructive Adjustment Sliders */}
                <div className={`pt-3 border-t space-y-2.5 ${T.border}`}>
                  <span className={`text-[11px] font-bold block ${T.textPrimary}`}>Live Non-Destructive Sliders</span>
                  {(
                    [
                      { key: 'brightness', label: 'Exposure', min: -100, max: 100 },
                      { key: 'contrast', label: 'Contrast', min: -100, max: 100 },
                      { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
                      { key: 'hue', label: 'Hue Shift', min: -180, max: 180 },
                      { key: 'temperature', label: 'Temperature', min: -100, max: 100 },
                      { key: 'blur', label: 'Gaussian Blur', min: 0, max: 35 },
                      { key: 'vignette', label: 'Vignette', min: 0, max: 100 },
                      { key: 'sepia', label: 'Warm Sepia', min: 0, max: 100 },
                      { key: 'grayscale', label: 'Monochrome', min: 0, max: 100 },
                      { key: 'invert', label: 'Invert', min: 0, max: 100 },
                    ] as const
                  ).map((item) => (
                    <div key={item.key} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className={T.textSecondary}>{item.label}</span>
                        <span className={`font-mono tabular-nums ${T.textMuted}`}>
                          {activeLayer.adjustments[item.key]}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={item.min}
                        max={item.max}
                        value={activeLayer.adjustments[item.key]}
                        onChange={(e) => setAdjustment(item.key, Number(e.target.value))}
                        onMouseUp={() =>
                          pushHistory(`Adjust ${item.label}`, layers, docWidth, docHeight, activeLayerId)
                        }
                        className="w-full accent-[#0A84FF] h-1.5"
                      />
                    </div>
                  ))}
                </div>

                {/* Pro Filter Studios */}
                <div className={`pt-3 border-t space-y-2 ${T.border}`}>
                  <span className={`text-[11px] font-bold block ${T.textPrimary}`}>Pro Pixel &amp; Warp Studios</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIsLiquifyOpen(true)}
                      className={`h-7.5 px-2 rounded-[7px] border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer truncate ${T.btnPrimary}`}
                    >
                      <Waves className="w-3 h-3 shrink-0" />
                      <span>Liquify Warp</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsColorRangeOpen(true)}
                      className={`h-7.5 px-2 rounded-[7px] border text-[11px] font-semibold cursor-pointer truncate ${T.btnSecondary}`}
                    >
                      Color Range Sel
                    </button>
                    {(
                      [
                        { id: 'lensBlur', label: 'Lens Blur (Bokeh)' },
                        { id: 'surfaceBlur', label: 'Surface Blur' },
                        { id: 'lensCorrection', label: 'Lens Correction' },
                        { id: 'lightingEffects', label: 'Studio Lighting' },
                        { id: 'clouds', label: 'Fractal Clouds' },
                        { id: 'highPass', label: 'High Pass' },
                        { id: 'tiltShift', label: 'Tilt-Shift' },
                        { id: 'radialBlur', label: 'Radial Blur' },
                        { id: 'chromaticAberration', label: 'Chromatic RGB' },
                        { id: 'oilPaint', label: 'Oil Painting' },
                        { id: 'pencilSketch', label: 'Pencil Sketch' },
                        { id: 'halftone', label: 'Halftone Dots' },
                        { id: 'glitch', label: 'Glitch / VHS' },
                        { id: 'twirl', label: 'Twirl Warp' },
                        { id: 'spherize', label: 'Spherize' },
                      ] as const
                    ).map((fl) => (
                      <button
                        key={fl.id}
                        type="button"
                        onClick={() => setActiveFilterDialog(fl.id)}
                        className={`h-7.5 px-2 rounded-[7px] border text-[11px] font-medium cursor-pointer truncate ${T.btnSecondary}`}
                      >
                        {fl.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={handleContentAwareFill}
                      className={`h-7.5 px-2 rounded-[7px] border text-[11px] font-medium cursor-pointer truncate ${T.btnSecondary}`}
                    >
                      Content-Aware
                    </button>
                    <button
                      type="button"
                      onClick={() => runPixelFilter('Sharpen', (c) => applySharpenFilter(c, 0.55))}
                      className={`h-7.5 px-2 rounded-[7px] border text-[11px] font-medium cursor-pointer ${T.btnSecondary}`}
                    >
                      Crisp Sharpen
                    </button>
                    <button
                      type="button"
                      onClick={() => runPixelFilter('Auto Contrast', applyAutoContrastFilter)}
                      className={`h-7.5 px-2 rounded-[7px] border text-[11px] font-medium cursor-pointer ${T.btnSecondary}`}
                    >
                      Auto Contrast
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: NAVIGATOR MINI-MAP, HSV SPECTRUM, GRADIENT EDITOR & SWATCHES */}
            {inspectorTab === 'color' && (
              <div className="flex-1 overflow-y-auto p-3 space-y-3.5">
                <NavigatorPanel
                  sourceCanvas={displayCanvasRef.current}
                  docWidth={docWidth}
                  docHeight={docHeight}
                  zoom={zoom}
                  pan={pan}
                  viewportSize={viewportSize}
                  revision={renderRev}
                  T={T}
                  onChangePan={setPan}
                  onChangeZoom={(z) => setZoom(Math.max(0.08, Math.min(8, z)))}
                  onFit={() => fitCanvasToViewport(docWidth, docHeight)}
                />
                <HsvColorWheelPicker
                  fgColor={fgColor}
                  onSelectFg={selectFgColor}
                  T={T}
                />
                <GradientEditorPanel
                  stops={gradientStops}
                  onChangeStops={(nextStops) => {
                    setGradientStops(nextStops);
                    setUseCustomGradient(true);
                  }}
                  T={T}
                />
                <div className={`pt-2 border-t ${T.border}`}>
                  <ColorSwatchesPanel
                    fgColor={fgColor}
                    bgColor={bgColor}
                    recentColors={recentColors}
                    T={T}
                    onSelectFg={selectFgColor}
                    onSelectBg={selectBgColor}
                    onSwap={() => {
                      const prevFg = fgColor;
                      setFgColor(bgColor);
                      setBgColor(prevFg);
                    }}
                    onResetBw={() => {
                      setFgColor('#000000');
                      setBgColor('#FFFFFF');
                    }}
                  />
                </div>
              </div>
            )}

            {/* TAB 4: STUDIO (HISTOGRAM, CHANNELS, PATHS, ACTIONS/MACROS, RESIZE & HISTORY) */}
            {inspectorTab === 'info' && (
              <div className="flex-1 overflow-y-auto p-3 space-y-4">
                {/* RGB Histogram */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className={`text-[11px] font-bold ${T.textPrimary}`}>RGB Histogram</span>
                    <span className={`text-[10px] font-mono ${T.textMuted}`}>8-bit sRGB</span>
                  </div>
                  <div className={`p-1.5 rounded-[8px] border ${T.card}`}>
                    <HistogramPanel data={histogramData} theme={studioTheme} />
                  </div>
                </div>

                {/* RGB Channels & Saved Vector Paths */}
                <ChannelsPathsPanel
                  channels={channelVis}
                  onChangeChannels={setChannelVis}
                  paths={paths}
                  onStrokePath={handleStrokeVectorPath}
                  onFillPath={handleFillVectorPath}
                  onPathToSelection={handleVectorPathToSelection}
                  onDeletePath={(id) => setPaths((prev) => prev.filter((p) => p.id !== id))}
                  T={T}
                />

                {/* Actions & Macro Recorder */}
                <ActionsMacroPanel
                  macros={macros}
                  isRecording={isRecordingMacro}
                  recordedCount={recordedSteps.length}
                  onToggleRecord={toggleRecordMacro}
                  onRunMacro={runStudioMacro}
                  onDeleteMacro={(id) => setMacros((prev) => prev.filter((m) => m.id !== id))}
                  T={T}
                />

                {/* Image Resize */}
                <div className={`pt-3 border-t space-y-2 ${T.border}`}>
                  <span className={`text-[11px] font-bold block ${T.textPrimary}`}>Resize Document</span>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className={`text-[10px] ${T.textMuted}`}>Width (px)</span>
                      <input
                        type="number"
                        min={64}
                        max={8192}
                        value={resizeW}
                        onChange={(e) => {
                          const w = Number(e.target.value) || 64;
                          setResizeW(w);
                          if (keepAspectResize && docWidth > 0) {
                            setResizeH(Math.round((w / docWidth) * docHeight));
                          }
                        }}
                        className={`w-full h-7.5 px-2 rounded-[6px] border text-xs font-mono ${T.input}`}
                      />
                    </label>
                    <label className="space-y-1">
                      <span className={`text-[10px] ${T.textMuted}`}>Height (px)</span>
                      <input
                        type="number"
                        min={64}
                        max={8192}
                        value={resizeH}
                        onChange={(e) => {
                          const h = Number(e.target.value) || 64;
                          setResizeH(h);
                          if (keepAspectResize && docHeight > 0) {
                            setResizeW(Math.round((h / docHeight) * docWidth));
                          }
                        }}
                        className={`w-full h-7.5 px-2 rounded-[6px] border text-xs font-mono ${T.input}`}
                      />
                    </label>
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={keepAspectResize}
                        onChange={(e) => setKeepAspectResize(e.target.checked)}
                        className="accent-[#0A84FF]"
                      />
                      <span>Lock aspect ratio</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleApplyResize}
                      className={`h-7 px-3 rounded-[6px] border text-[11px] font-semibold cursor-pointer ${T.btnPrimary}`}
                    >
                      Resize
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {[
                      { label: '4K', w: 3840, h: 2160 },
                      { label: '1440p', w: 2560, h: 1440 },
                      { label: '1080p', w: 1920, h: 1080 },
                      { label: 'Ultrawide', w: 3440, h: 1440 },
                    ].map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => {
                          setResizeW(p.w);
                          setResizeH(p.h);
                        }}
                        className={`px-2 py-0.5 rounded border text-[10px] font-mono cursor-pointer ${T.btnSecondary}`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* History Stack */}
                <div className={`pt-3 border-t space-y-1.5 ${T.border}`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-[11px] font-bold ${T.textPrimary}`}>History</span>
                    <span className={`text-[10px] font-mono ${T.textMuted}`}>
                      {historyIndex + 1} / {history.length}
                    </span>
                  </div>
                  <div className="space-y-1 max-h-56 overflow-y-auto">
                    {history.map((snap, idx) => (
                      <button
                        key={snap.id}
                        type="button"
                        onClick={() => restoreHistoryAt(snap, idx)}
                        className={`w-full px-2.5 py-1.5 rounded-[6px] border text-left text-[11px] flex items-center justify-between cursor-pointer transition-colors ${
                          idx === historyIndex
                            ? T.layerActive
                            : idx > historyIndex
                            ? `${T.layerRow} opacity-50`
                            : T.layerRow
                        }`}
                      >
                        <span className="truncate font-medium">{snap.label}</span>
                        <span className={`text-[10px] font-mono shrink-0 ml-2 ${T.textMuted}`}>#{idx + 1}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Flatten Shortcut */}
                <div className={`pt-3 border-t ${T.border}`}>
                  <button
                    type="button"
                    onClick={flattenDocument}
                    className={`w-full h-8 rounded-[7px] border text-xs font-semibold cursor-pointer ${T.btnSecondary}`}
                  >
                    Flatten All Layers
                  </button>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* 3B. INTEGRATED COMPANION WORKSPACES (AI Studio, 4K Upscaler, Setup Sim, Multi-Screen) */}
      {!isStandalone && desktopShopTab !== 'editor' && (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <Suspense
            fallback={
              <div className={`flex-1 flex flex-col items-center justify-center gap-3 ${T.viewport}`}>
                <Loader2 className="w-7 h-7 animate-spin text-[#0A84FF]" />
                <span className={`text-xs font-medium ${T.textSecondary}`}>
                  Loading workspace...
                </span>
              </div>
            }
          >
            {desktopShopTab === 'ai' && (
              <AiWallpaperStudioModal
                embedded
                embeddedWallpaper={liveWallpaperSnapshot}
                embeddedCanvasRevision={renderRev}
                isCanvasEdited={historyIndex > 0}
                returnedUpscaledAiWp={returnedUpscaledAiWp}
                onConsumeReturnedUpscaled={() => setReturnedUpscaledAiWp(null)}
                onActiveAiWallpaperChange={setActiveAiCreation}
                onSendToEditor={handleReceiveFromAi}
                onSwitchWorkspace={handleSwitchFromAi}
              />
            )}
            {desktopShopTab === 'upscaler' && (
              <WallpaperUpscalerModal
                embedded
                embeddedSourceUrl={
                  activeAiCreation?.id?.startsWith('wp-ai-')
                    ? ((activeAiCreation as any).base64 || resolveWallpaperImageUrl(activeAiCreation.url) || activeAiCreation.url)
                    : (liveSnapshotUrl || photopeaWallpaper?.url)
                }
                embeddedTitle={activeAiCreation?.id?.startsWith('wp-ai-') ? activeAiCreation.title : docTitle}
                returnToAiWallpaper={activeAiCreation?.id?.startsWith('wp-ai-') ? activeAiCreation : null}
                onReturnUpscaledToAi={handleReturnUpscaledToAi}
                onApplyToEditor={handleApplyUpscaled}
              />
            )}
            {desktopShopTab === 'simulator' && (
              <DeviceMockupModal
                embedded
                embeddedWallpaper={liveWallpaperSnapshot}
                onSwitchWorkspace={(tab) => setDesktopShopTab(tab)}
              />
            )}
            {desktopShopTab === 'multiscreen' && (
              <MultiDisplayModal
                embedded
                embeddedWallpaper={liveWallpaperSnapshot}
              />
            )}
          </Suspense>
        </div>
      )}

      {/* 4. COMMAND PALETTE MODAL (PhotoCraft-style Command Dispatcher) */}
      {isCommandPaletteOpen && (
        <div
          className={`fixed inset-0 z-[140] flex items-start justify-center pt-20 p-4 ${T.modalOverlay}`}
          onClick={() => setIsCommandPaletteOpen(false)}
        >
          <div
            className={`w-full max-w-lg rounded-xl border overflow-hidden ${T.modalPanel}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`p-3 border-b flex items-center gap-2 ${T.border}`}>
              <Search className={`w-4 h-4 shrink-0 ${T.textMuted}`} />
              <input
                ref={commandInputRef}
                type="text"
                value={commandQuery}
                onChange={(e) => setCommandQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filteredCommands[0]) {
                    filteredCommands[0].run();
                    setIsCommandPaletteOpen(false);
                  }
                }}
                placeholder="Type a command (e.g. Sharpen, Flatten, Export, Passive)..."
                className="flex-1 bg-transparent text-sm outline-none"
              />
              <kbd className={`px-1.5 py-0.5 rounded border text-[10px] font-mono ${T.kbd}`}>Esc</kbd>
            </div>
            <div className="max-h-80 overflow-y-auto p-1.5 space-y-0.5">
              {filteredCommands.map((cmd) => (
                <button
                  key={cmd.id}
                  type="button"
                  onClick={() => {
                    cmd.run();
                    setIsCommandPaletteOpen(false);
                  }}
                  className={`w-full px-3 py-2 rounded-[7px] text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${T.btnGhost}`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`text-[10px] font-mono uppercase w-12 shrink-0 ${T.textMuted}`}>
                      {cmd.category}
                    </span>
                    <span className="font-medium truncate">{cmd.label}</span>
                  </div>
                  {cmd.shortcut && (
                    <kbd className={`px-1.5 py-0.5 rounded border text-[10px] font-mono shrink-0 ${T.kbd}`}>
                      {cmd.shortcut}
                    </kbd>
                  )}
                </button>
              ))}
              {filteredCommands.length === 0 && (
                <div className={`py-8 text-center text-xs ${T.textMuted}`}>No matching commands</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. NEW DOCUMENT MODAL */}
      {isNewDocModalOpen && (
        <div
          className={`fixed inset-0 z-[140] flex items-center justify-center p-4 ${T.modalOverlay}`}
          onClick={() => setIsNewDocModalOpen(false)}
        >
          <div
            className={`w-full max-w-md rounded-xl border p-5 space-y-4 ${T.modalPanel}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">New {brandName} Canvas</h3>
              <button
                type="button"
                onClick={() => setIsNewDocModalOpen(false)}
                className={`w-7 h-7 rounded flex items-center justify-center cursor-pointer ${T.btnGhost}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {CANVAS_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setNewDocW(p.width);
                    setNewDocH(p.height);
                  }}
                  className={`p-2 rounded-[8px] border text-left cursor-pointer transition-colors ${
                    newDocW === p.width && newDocH === p.height ? T.layerActive : T.btnSecondary
                  }`}
                >
                  <div className="text-xs font-semibold truncate">{p.label}</div>
                  <div className={`text-[10px] font-mono ${T.textMuted}`}>
                    {p.width} × {p.height}
                  </div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className={`text-[11px] font-medium ${T.textSecondary}`}>Width (px)</span>
                <input
                  type="number"
                  min={64}
                  max={8192}
                  value={newDocW}
                  onChange={(e) => setNewDocW(Number(e.target.value) || 1920)}
                  className={`w-full h-9 px-2.5 rounded-[7px] border text-xs font-mono ${T.input}`}
                />
              </label>
              <label className="space-y-1">
                <span className={`text-[11px] font-medium ${T.textSecondary}`}>Height (px)</span>
                <input
                  type="number"
                  min={64}
                  max={8192}
                  value={newDocH}
                  onChange={(e) => setNewDocH(Number(e.target.value) || 1080)}
                  className={`w-full h-9 px-2.5 rounded-[7px] border text-xs font-mono ${T.input}`}
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <span className={`text-[11px] font-medium ${T.textSecondary}`}>Background</span>
              <div className={`grid grid-cols-3 p-0.5 rounded-[8px] border ${T.tabContainer}`}>
                {(['dark', 'white', 'transparent'] as const).map((bg) => (
                  <button
                    key={bg}
                    type="button"
                    onClick={() => setNewDocBg(bg)}
                    className={`h-7.5 rounded-[6px] text-xs font-semibold capitalize cursor-pointer ${
                      newDocBg === bg ? T.tabActive : T.tabInactive
                    }`}
                  >
                    {bg}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsNewDocModalOpen(false)}
                className={`h-9 px-4 rounded-[8px] border text-xs font-semibold cursor-pointer ${T.btnSecondary}`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateNewDoc}
                className={`h-9 px-4 rounded-[8px] border text-xs font-semibold cursor-pointer ${T.btnPrimary}`}
              >
                Create Canvas
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. SMART EXPORT MODAL ("Save for Web & Devices": PNG, JPG, WebP, PSD, BMP, ICO, SVG + Live File Size) */}
      <SmartExportModal
        open={isExportModalOpen}
        initialFormat={exportFormat}
        docTitle={docTitle}
        docWidth={docWidth}
        docHeight={docHeight}
        layers={layers}
        getCompositeCanvas={() => compositeDocument(layers, docWidth, docHeight, undefined, { channels: channelVis })}
        T={T}
        onClose={() => setIsExportModalOpen(false)}
      />

      {/* 7. IMAGE SIZE DIALOG */}
      <ImageSizeDialog
        open={isImageSizeOpen}
        currentWidth={docWidth}
        currentHeight={docHeight}
        T={T}
        onClose={() => setIsImageSizeOpen(false)}
        onApply={applyImageResizeDimensions}
      />

      {/* 8. CANVAS SIZE DIALOG (9-Point Anchor Grid + Extension Fill) */}
      <CanvasSizeDialog
        open={isCanvasSizeOpen}
        currentWidth={docWidth}
        currentHeight={docHeight}
        fgColor={fgColor}
        bgColor={bgColor}
        T={T}
        onClose={() => setIsCanvasSizeOpen(false)}
        onApply={handleApplyCanvasSize}
      />

      {/* 9. FILL / STROKE DIALOG */}
      <FillStrokeDialog
        mode={fillStrokeMode}
        hasSelection={hasActiveSelection}
        fgColor={fgColor}
        bgColor={bgColor}
        T={T}
        onClose={() => setFillStrokeMode(null)}
        onApplyFill={handleApplyFillDialog}
        onApplyStroke={handleApplyStrokeDialog}
      />

      {/* 10. INTERACTIVE FILTER STUDIO DIALOG (Live Preview + Parameter Sliders) */}
      <FilterStudioDialog
        kind={activeFilterDialog}
        sourceCanvas={filterPreviewSource}
        T={T}
        onClose={() => setActiveFilterDialog(null)}
        onApply={(title, fn) => runPixelFilter(title, fn)}
      />

      {/* 11. PRO TONE & COLOR ADJUSTMENT STUDIOS (Levels, Curves, Color Balance, HSL, Shadows/HL, B&W, Gradient Map) */}
      <ProAdjustmentDialog
        kind={activeProAdjustment}
        sourceCanvas={filterPreviewSource}
        T={T}
        onClose={() => setActiveProAdjustment(null)}
        onApply={(title, fn) => runPixelFilter(title, fn)}
      />

      {/* 12. NON-DESTRUCTIVE LAYER STYLES (fx) DIALOG */}
      <LayerStylesDialog
        open={isLayerStylesOpen && Boolean(activeLayer)}
        layerName={activeLayer?.name || 'Layer'}
        initialStyles={activeLayer?.styles || DEFAULT_LAYER_STYLES}
        T={T}
        onClose={() => setIsLayerStylesOpen(false)}
        onLiveChange={(styles: LayerStyles) =>
          updateActiveLayer((l) => ({ ...l, styles: cloneLayerStyles(styles) }))
        }
        onCommit={(styles: LayerStyles) => {
          updateActiveLayer((l) => ({ ...l, styles: cloneLayerStyles(styles) }), 'Layer Styles (fx)');
          setIsLayerStylesOpen(false);
        }}
      />

      {/* 13. LIQUIFY & WARP STUDIO MODAL */}
      <LiquifyStudioModal
        open={isLiquifyOpen}
        sourceCanvas={filterPreviewSource}
        T={T}
        onClose={() => setIsLiquifyOpen(false)}
        onApply={(title, fn) => runPixelFilter(title, fn)}
      />

      {/* 14. SELECT -> COLOR RANGE DIALOG */}
      <ColorRangeDialog
        open={isColorRangeOpen}
        sourceCanvas={filterPreviewSource}
        initialColor={fgColor}
        T={T}
        onClose={() => setIsColorRangeOpen(false)}
        onApplySelection={(sel) => {
          setSelection(sel);
          showToast({ type: 'success', title: 'Color Range Selected', message: `Selected ${sel.w} × ${sel.h} px.` });
        }}
      />

      {/* 15. RIGHT-CLICK CONTEXT MENU (Canvas & Layer Rows) */}
      {contextMenu && (
        <div
          className="fixed inset-0 z-[160]"
          onClick={() => setContextMenu(null)}
          onContextMenu={(e) => {
            e.preventDefault();
            setContextMenu(null);
          }}
        >
          <div
            className={`fixed min-w-[190px] rounded-[10px] border p-1.5 shadow-2xl space-y-0.5 text-xs ${T.modalPanel}`}
            style={{
              left: Math.min(window.innerWidth - 210, Math.max(8, contextMenu.x)),
              top: Math.min(window.innerHeight - 280, Math.max(8, contextMenu.y)),
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {contextMenu.kind === 'layer' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setIsLayerStylesOpen(true);
                    setContextMenu(null);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-[6px] text-left cursor-pointer ${T.btnGhost}`}
                >
                  Blending Options / Layer Styles (fx)...
                </button>
                <button
                  type="button"
                  onClick={() => {
                    duplicateActiveLayer();
                    setContextMenu(null);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-[6px] text-left cursor-pointer ${T.btnGhost}`}
                >
                  Duplicate Layer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (activeLayer) {
                      setRenamingLayerId(activeLayer.id);
                      setRenameDraft(activeLayer.name);
                    }
                    setContextMenu(null);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-[6px] text-left cursor-pointer ${T.btnGhost}`}
                >
                  Rename Layer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleAddLayerMask(hasActiveSelection ? 'selection' : 'reveal');
                    setContextMenu(null);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-[6px] text-left cursor-pointer ${T.btnGhost}`}
                >
                  Add Layer Mask
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleToggleClippingMask();
                    setContextMenu(null);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-[6px] text-left cursor-pointer ${T.btnGhost}`}
                >
                  Toggle Clipping Mask
                </button>
                <button
                  type="button"
                  onClick={() => {
                    rasterizeActiveLayer();
                    setContextMenu(null);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-[6px] text-left cursor-pointer ${T.btnGhost}`}
                >
                  Rasterize / Bake Layer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    mergeLayerDown();
                    setContextMenu(null);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-[6px] text-left cursor-pointer ${T.btnGhost}`}
                >
                  Merge Down
                </button>
                <div className={`my-1 border-t ${T.border}`} />
                <button
                  type="button"
                  disabled={layers.length <= 1}
                  onClick={() => {
                    if (contextMenu.layerId) deleteLayer(contextMenu.layerId);
                    setContextMenu(null);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-[6px] text-left text-rose-400 hover:bg-rose-500/15 disabled:opacity-40 cursor-pointer"
                >
                  Delete Layer
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    startFreeTransform();
                    setContextMenu(null);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-[6px] text-left cursor-pointer ${T.btnGhost}`}
                >
                  Free Transform (Ctrl+T)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsLiquifyOpen(true);
                    setContextMenu(null);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-[6px] text-left cursor-pointer ${T.btnGhost}`}
                >
                  Liquify &amp; Warp Studio...
                </button>
                {hasActiveSelection && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        handleContentAwareFill();
                        setContextMenu(null);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-[6px] text-left cursor-pointer ${T.btnGhost}`}
                    >
                      Content-Aware Fill Selection
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleLayerViaCopy();
                        setContextMenu(null);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-[6px] text-left cursor-pointer ${T.btnGhost}`}
                    >
                      Layer via Copy
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelection(null);
                        setContextMenu(null);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-[6px] text-left cursor-pointer ${T.btnGhost}`}
                    >
                      Deselect
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setFillStrokeMode('fill');
                    setContextMenu(null);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-[6px] text-left cursor-pointer ${T.btnGhost}`}
                >
                  Fill...
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsColorRangeOpen(true);
                    setContextMenu(null);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-[6px] text-left cursor-pointer ${T.btnGhost}`}
                >
                  Select Color Range...
                </button>
                <div className={`my-1 border-t ${T.border}`} />
                <button
                  type="button"
                  onClick={() => {
                    fitCanvasToViewport(docWidth, docHeight);
                    setContextMenu(null);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-[6px] text-left cursor-pointer ${T.btnGhost}`}
                >
                  Fit Canvas on Screen
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Unsaved Changes Confirmation Dialog */}
      {unsavedPrompt && (
        <div
          className="fixed inset-0 z-[260] flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
          onClick={() => {
            if (!isSavingBeforeContinue) setUnsavedPrompt(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="kingfisher-unsaved-title"
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-xl border shadow-2xl p-5 space-y-4 ${T.panel} ${T.border} ${T.textPrimary}`}
          >
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 bg-amber-500/15 text-amber-400">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <h3
                  id="kingfisher-unsaved-title"
                  className="text-[15px] font-semibold leading-snug"
                >
                  Save changes to &ldquo;{unsavedPrompt.fileName}&rdquo;?
                </h3>
                <p className={`text-[12.5px] leading-relaxed ${T.textMuted}`}>
                  You have unsaved changes in {brandName}. Your edits will be lost if you continue
                  with {unsavedPrompt.actionDescription}.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isSavingBeforeContinue}
                onClick={() => setUnsavedPrompt(null)}
                className={`px-3.5 py-1.5 rounded-lg text-[12.5px] font-medium border transition-colors cursor-pointer disabled:opacity-50 ${T.border} ${T.btnGhost}`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSavingBeforeContinue}
                onClick={() => {
                  const action = unsavedPrompt.onDiscard;
                  setUnsavedPrompt(null);
                  action();
                }}
                className="px-3.5 py-1.5 rounded-lg text-[12.5px] font-medium bg-rose-600/15 hover:bg-rose-600/25 text-rose-400 border border-rose-500/30 transition-colors cursor-pointer disabled:opacity-50"
              >
                Don&apos;t Save
              </button>
              <button
                type="button"
                disabled={isSavingBeforeContinue}
                onClick={handleSaveAndContinueUnsaved}
                className="px-4 py-1.5 rounded-lg text-[12.5px] font-semibold bg-[#0A84FF] hover:bg-[#0071E3] text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSavingBeforeContinue
                  ? 'Saving…'
                  : layers.length > 1 || layers.some((l) => l.type !== 'raster')
                  ? 'Save PSD & Continue'
                  : 'Save PNG & Continue'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
