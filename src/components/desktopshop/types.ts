export type ToolId =
  | 'move'
  | 'marquee'
  | 'lasso'
  | 'polyLasso'
  | 'wand'
  | 'quickSelect'
  | 'crop'
  | 'brush'
  | 'eraser'
  | 'clone'
  | 'heal'
  | 'dodge'
  | 'blurBrush'
  | 'smudge'
  | 'fill'
  | 'gradient'
  | 'pen'
  | 'text'
  | 'shape'
  | 'eyedropper'
  | 'measure'
  | 'hand'
  | 'zoom';

export type BlendMode =
  | 'source-over'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn'
  | 'hard-light'
  | 'soft-light'
  | 'difference'
  | 'exclusion'
  | 'hue'
  | 'saturation'
  | 'color'
  | 'luminosity';

export const BLEND_MODE_OPTIONS: { value: BlendMode; label: string; psdKey: string }[] = [
  { value: 'source-over', label: 'Normal', psdKey: 'normal' },
  { value: 'multiply', label: 'Multiply', psdKey: 'multiply' },
  { value: 'screen', label: 'Screen', psdKey: 'screen' },
  { value: 'overlay', label: 'Overlay', psdKey: 'overlay' },
  { value: 'darken', label: 'Darken', psdKey: 'darken' },
  { value: 'lighten', label: 'Lighten', psdKey: 'lighten' },
  { value: 'color-dodge', label: 'Color Dodge', psdKey: 'color dodge' },
  { value: 'color-burn', label: 'Color Burn', psdKey: 'color burn' },
  { value: 'hard-light', label: 'Hard Light', psdKey: 'hard light' },
  { value: 'soft-light', label: 'Soft Light', psdKey: 'soft light' },
  { value: 'difference', label: 'Difference', psdKey: 'difference' },
  { value: 'exclusion', label: 'Exclusion', psdKey: 'exclusion' },
  { value: 'hue', label: 'Hue', psdKey: 'hue' },
  { value: 'saturation', label: 'Saturation', psdKey: 'saturation' },
  { value: 'color', label: 'Color', psdKey: 'color' },
  { value: 'luminosity', label: 'Luminosity', psdKey: 'luminosity' },
];

export interface LayerAdjustments {
  brightness: number; // -100 to 100
  contrast: number;   // -100 to 100
  saturation: number; // -100 to 100
  hue: number;        // -180 to 180
  temperature: number;// -100 to 100
  blur: number;       // 0 to 40
  vignette: number;   // 0 to 100
  sepia: number;      // 0 to 100
  grayscale: number;  // 0 to 100
  invert: number;     // 0 to 100
}

export const DEFAULT_ADJUSTMENTS: LayerAdjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  hue: 0,
  temperature: 0,
  blur: 0,
  vignette: 0,
  sepia: 0,
  grayscale: 0,
  invert: 0,
};

export interface LayerStyles {
  dropShadow: {
    enabled: boolean;
    color: string;
    opacity: number; // 0-100
    offsetX: number; // -100..100
    offsetY: number; // -100..100
    blur: number;    // 0..80
  };
  innerShadow: {
    enabled: boolean;
    color: string;
    opacity: number;
    offsetX: number;
    offsetY: number;
    blur: number;
  };
  outerGlow: {
    enabled: boolean;
    color: string;
    opacity: number; // 0-100
    blur: number;    // 0..80
  };
  innerGlow: {
    enabled: boolean;
    color: string;
    opacity: number;
    blur: number;
  };
  bevelEmboss: {
    enabled: boolean;
    depth: number;   // 1..30
    angle: number;   // 0..360
    highlightOpacity: number; // 0..100
    shadowOpacity: number;    // 0..100
  };
  stroke: {
    enabled: boolean;
    color: string;
    width: number;   // 1..40
    opacity: number; // 0-100
  };
  colorOverlay: {
    enabled: boolean;
    color: string;
    opacity: number; // 0-100
  };
  gradientOverlay: {
    enabled: boolean;
    startColor: string;
    endColor: string;
    angle: number;   // 0..360
    opacity: number; // 0-100
  };
  patternOverlay: {
    enabled: boolean;
    pattern: 'diagonal' | 'dots' | 'grid' | 'checker' | 'weave';
    scale: number;   // 8..80
    opacity: number; // 0..100
  };
}

export const DEFAULT_LAYER_STYLES: LayerStyles = {
  dropShadow: {
    enabled: false,
    color: '#000000',
    opacity: 65,
    offsetX: 8,
    offsetY: 12,
    blur: 20,
  },
  innerShadow: {
    enabled: false,
    color: '#000000',
    opacity: 55,
    offsetX: 4,
    offsetY: 6,
    blur: 14,
  },
  outerGlow: {
    enabled: false,
    color: '#38BDF8',
    opacity: 75,
    blur: 24,
  },
  innerGlow: {
    enabled: false,
    color: '#FDE047',
    opacity: 65,
    blur: 18,
  },
  bevelEmboss: {
    enabled: false,
    depth: 6,
    angle: 135,
    highlightOpacity: 60,
    shadowOpacity: 55,
  },
  stroke: {
    enabled: false,
    color: '#FFFFFF',
    width: 6,
    opacity: 100,
  },
  colorOverlay: {
    enabled: false,
    color: '#0A84FF',
    opacity: 50,
  },
  gradientOverlay: {
    enabled: false,
    startColor: '#0A84FF',
    endColor: '#A855F7',
    angle: 135,
    opacity: 60,
  },
  patternOverlay: {
    enabled: false,
    pattern: 'diagonal',
    scale: 24,
    opacity: 35,
  },
};

export function cloneLayerStyles(styles?: LayerStyles): LayerStyles | undefined {
  if (!styles) return undefined;
  return {
    dropShadow: { ...DEFAULT_LAYER_STYLES.dropShadow, ...styles.dropShadow },
    innerShadow: { ...DEFAULT_LAYER_STYLES.innerShadow!, ...(styles.innerShadow || {}) },
    outerGlow: { ...DEFAULT_LAYER_STYLES.outerGlow, ...styles.outerGlow },
    innerGlow: { ...DEFAULT_LAYER_STYLES.innerGlow!, ...(styles.innerGlow || {}) },
    bevelEmboss: { ...DEFAULT_LAYER_STYLES.bevelEmboss!, ...(styles.bevelEmboss || {}) },
    stroke: { ...DEFAULT_LAYER_STYLES.stroke, ...styles.stroke },
    colorOverlay: { ...DEFAULT_LAYER_STYLES.colorOverlay, ...styles.colorOverlay },
    gradientOverlay: { ...DEFAULT_LAYER_STYLES.gradientOverlay, ...styles.gradientOverlay },
    patternOverlay: { ...DEFAULT_LAYER_STYLES.patternOverlay!, ...(styles.patternOverlay || {}) },
  };
}

export function hasActiveLayerStyles(styles?: LayerStyles): boolean {
  if (!styles) return false;
  return Boolean(
    styles.dropShadow?.enabled ||
      styles.innerShadow?.enabled ||
      styles.outerGlow?.enabled ||
      styles.innerGlow?.enabled ||
      styles.bevelEmboss?.enabled ||
      styles.stroke?.enabled ||
      styles.colorOverlay?.enabled ||
      styles.gradientOverlay?.enabled ||
      styles.patternOverlay?.enabled
  );
}

export type TextWarpStyle = 'none' | 'arc' | 'wave' | 'bulge' | 'flag';

export interface TextLayerProps {
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  color: string;
  align: CanvasTextAlign;
  shadow: boolean;
  italic?: boolean;
  letterSpacing?: number;
  lineHeight?: number;
  strokeColor?: string;
  strokeWidth?: number;
  warp?: TextWarpStyle;
  warpAmount?: number; // -100..100
}

export type ShapeKind = 'rect' | 'rounded' | 'ellipse' | 'polygon' | 'star' | 'line' | 'arrow';

export interface ShapeLayerProps {
  kind: ShapeKind;
  width: number;
  height: number;
  fill: string;
  fillEnabled: boolean;
  stroke: string;
  strokeWidth: number;
  radius: number;
  sides?: number;
  innerRatio?: number;
}

export type AdjustmentLayerKind =
  | 'exposure'
  | 'hueSat'
  | 'levels'
  | 'colorBalance'
  | 'blackWhite'
  | 'gradientMap'
  | 'invert'
  | 'posterize'
  | 'threshold';

export interface AdjustmentLayerConfig {
  exposure?: number;      // -100..100
  contrast?: number;      // -100..100
  gamma?: number;         // 0.25..3
  hue?: number;           // -180..180
  saturation?: number;    // -100..100
  vibrance?: number;      // -100..100
  lightness?: number;     // -100..100
  inBlack?: number;       // 0..250
  inWhite?: number;       // 5..255
  redCyan?: number;       // -100..100
  greenMagenta?: number;  // -100..100
  blueYellow?: number;    // -100..100
  shadowColor?: string;
  midColor?: string;
  highlightColor?: string;
  levels?: number;        // posterize 2..16
  threshold?: number;     // 0..255
}

export interface DesktopShopLayer {
  id: string;
  name: string;
  type: 'raster' | 'text' | 'shape' | 'fill' | 'group' | 'adjustment';
  visible: boolean;
  locked: boolean;
  lockAlpha?: boolean;
  parentId?: string | null;
  collapsed?: boolean;
  opacity: number; // 0 to 100
  blendMode: BlendMode;
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotation: number; // degrees
  canvas: HTMLCanvasElement;
  adjustments: LayerAdjustments;
  styles?: LayerStyles;
  maskCanvas?: HTMLCanvasElement;
  maskEnabled?: boolean;
  maskInverted?: boolean;
  clippingMask?: boolean;
  textProps?: TextLayerProps;
  shapeProps?: ShapeLayerProps;
  fillColor?: string;
  adjustmentKind?: AdjustmentLayerKind;
  adjustmentConfig?: AdjustmentLayerConfig;
}

export interface SelectionRect {
  x: number;
  y: number;
  w: number;
  h: number;
  shape: 'rect' | 'ellipse' | 'lasso' | 'mask';
  inverted?: boolean;
  polygon?: { x: number; y: number }[];
  maskCanvas?: HTMLCanvasElement;
  outlineCanvas?: HTMLCanvasElement;
  feather?: number;
}

export interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface GuideLine {
  id: string;
  orientation: 'h' | 'v';
  position: number; // document pixels
}

export type SymmetryMode = 'none' | 'horizontal' | 'vertical' | 'quad' | 'radial';

export interface BrushDynamics {
  spacing: number;     // 10..200 (% of brush size)
  scatter: number;     // 0..100
  sizeJitter: number;  // 0..100
  flow: number;        // 10..100
  symmetry: SymmetryMode;
}

export const DEFAULT_BRUSH_DYNAMICS: BrushDynamics = {
  spacing: 18,
  scatter: 0,
  sizeJitter: 0,
  flow: 100,
  symmetry: 'none',
};

export interface GradientStop {
  id: string;
  offset: number; // 0..1
  color: string;
}

export interface VectorPathPoint {
  x: number;
  y: number;
  inX: number;
  inY: number;
  outX: number;
  outY: number;
}

export interface VectorPath {
  id: string;
  name: string;
  closed: boolean;
  points: VectorPathPoint[];
}

export interface ChannelVisibility {
  r: boolean;
  g: boolean;
  b: boolean;
}

export interface StudioActionStep {
  id: string;
  label: string;
  action: string;
  payload?: Record<string, unknown>;
}

export interface StudioMacro {
  id: string;
  name: string;
  builtIn?: boolean;
  steps: StudioActionStep[];
}

export interface DocumentTabState {
  id: string;
  title: string;
  width: number;
  height: number;
  layers: DesktopShopLayer[];
  activeLayerId: string;
  history: HistorySnapshot[];
  historyIndex: number;
  zoom: number;
  pan: { x: number; y: number };
  guides: GuideLine[];
  paths: VectorPath[];
  channels: ChannelVisibility;
  originalCanvas?: HTMLCanvasElement | null;
  savedHistoryId?: string | null;
  hasUncommittedChanges?: boolean;
}

export interface HistorySnapshot {
  id: string;
  label: string;
  timestamp: number;
  width: number;
  height: number;
  activeLayerId: string;
  layers: {
    id: string;
    name: string;
    type: DesktopShopLayer['type'];
    visible: boolean;
    locked: boolean;
    lockAlpha?: boolean;
    parentId?: string | null;
    collapsed?: boolean;
    opacity: number;
    blendMode: BlendMode;
    x: number;
    y: number;
    scaleX: number;
    scaleY: number;
    rotation: number;
    adjustments: LayerAdjustments;
    styles?: LayerStyles;
    maskDataUrl?: string;
    maskEnabled?: boolean;
    maskInverted?: boolean;
    clippingMask?: boolean;
    textProps?: TextLayerProps;
    shapeProps?: ShapeLayerProps;
    fillColor?: string;
    adjustmentKind?: AdjustmentLayerKind;
    adjustmentConfig?: AdjustmentLayerConfig;
    imageDataUrl: string;
    canvasWidth: number;
    canvasHeight: number;
  }[];
}

export interface CommandSpec {
  id: string;
  label: string;
  category: 'Studio' | 'Tool' | 'Layer' | 'Edit' | 'Adjust' | 'Filter' | 'View' | 'File';
  shortcut?: string;
  run: () => void;
}

export interface ColorGradingPreset {
  id: string;
  name: string;
  swatch: string;
  adjustments: Partial<LayerAdjustments>;
}

export const COLOR_GRADING_PRESETS: ColorGradingPreset[] = [
  {
    id: 'original',
    name: 'Original',
    swatch: 'linear-gradient(135deg, #64748b, #cbd5e1)',
    adjustments: { ...DEFAULT_ADJUSTMENTS },
  },
  {
    id: 'cinematic',
    name: 'Teal & Amber',
    swatch: 'linear-gradient(135deg, #0ea5e9, #f59e0b)',
    adjustments: { contrast: 18, saturation: 14, temperature: 12, vignette: 35, brightness: -4 },
  },
  {
    id: 'nordic',
    name: 'Nordic Frost',
    swatch: 'linear-gradient(135deg, #38bdf8, #818cf8)',
    adjustments: { contrast: 10, saturation: -18, temperature: -28, brightness: 6, vignette: 20 },
  },
  {
    id: 'golden',
    name: 'Golden Hour',
    swatch: 'linear-gradient(135deg, #fb923c, #facc15)',
    adjustments: { brightness: 6, contrast: 12, saturation: 22, temperature: 36, vignette: 25 },
  },
  {
    id: 'velvia',
    name: 'Vivid Velvia',
    swatch: 'linear-gradient(135deg, #10b981, #3b82f6)',
    adjustments: { contrast: 24, saturation: 38, brightness: 2, vignette: 18 },
  },
  {
    id: 'matte',
    name: 'Matte Film',
    swatch: 'linear-gradient(135deg, #94a3b8, #d6b896)',
    adjustments: { contrast: -14, saturation: -16, brightness: 8, sepia: 18, vignette: 30 },
  },
  {
    id: 'nocturne',
    name: 'Deep Nocturne',
    swatch: 'linear-gradient(135deg, #1e1b4b, #6366f1)',
    adjustments: { brightness: -14, contrast: 28, saturation: 24, temperature: -22, vignette: 48 },
  },
  {
    id: 'noir',
    name: 'Monochrome Noir',
    swatch: 'linear-gradient(135deg, #0f172a, #e2e8f0)',
    adjustments: { grayscale: 100, contrast: 34, brightness: -6, vignette: 45 },
  },
];

export const CANVAS_PRESETS = [
  { label: '4K UHD Desktop', width: 3840, height: 2160 },
  { label: 'QHD 1440p Desktop', width: 2560, height: 1440 },
  { label: 'Full HD 1080p', width: 1920, height: 1080 },
  { label: 'Ultrawide 21:9', width: 3440, height: 1440 },
  { label: 'Dual-Monitor 32:9', width: 5120, height: 1440 },
  { label: 'Mobile Portrait 9:19.5', width: 1290, height: 2796 },
  { label: 'Square Artwork 1:1', width: 2048, height: 2048 },
];

export const FONT_FAMILIES = [
  'Plus Jakarta Sans',
  'Outfit',
  'Playfair Display',
  'JetBrains Mono',
  'Georgia',
  'Impact',
  'system-ui',
];
