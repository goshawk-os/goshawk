import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Link2,
  Unlink2,
  Eye,
  RotateCcw,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpLeft,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowDownRight,
  CircleDot,
} from 'lucide-react';
import { StudioThemeTokens } from './themeTokens';
import { CANVAS_PRESETS } from './types';
import {
  applyBoxBlurFilter,
  applyEmbossFilter,
  applyFilmGrainFilter,
  applyGaussianBlurFilter,
  applyMotionBlurFilter,
  applyPixelateFilter,
  applyPosterizeFilter,
  applySolarizeFilter,
  applyThresholdFilter,
  applyUnsharpMaskFilter,
  applyVignetteBakeFilter,
  createOffscreenCanvas,
} from './engine';
import {
  applyChromaticAberrationFilter,
  applyCloudsRenderFilter,
  applyGlitchScanlinesFilter,
  applyHalftoneFilter,
  applyHighPassFilter,
  applyLensBlurFilter,
  applyLensCorrectionFilter,
  applyLightingEffectsFilter,
  applyOilPaintFilter,
  applyPencilSketchFilter,
  applyRadialBlurFilter,
  applySpherizeDistortFilter,
  applySurfaceBlurFilter,
  applyTiltShiftFilter,
  applyTwirlDistortFilter,
} from './proEngine';

/* -------------------------------------------------------------------------- */
/* 1. IMAGE SIZE DIALOG                                                       */
/* -------------------------------------------------------------------------- */

interface ImageSizeDialogProps {
  open: boolean;
  currentWidth: number;
  currentHeight: number;
  T: StudioThemeTokens;
  onClose: () => void;
  onApply: (width: number, height: number) => void;
}

export const ImageSizeDialog: React.FC<ImageSizeDialogProps> = ({
  open,
  currentWidth,
  currentHeight,
  T,
  onClose,
  onApply,
}) => {
  const [w, setW] = useState(currentWidth);
  const [h, setH] = useState(currentHeight);
  const [lockAspect, setLockAspect] = useState(true);

  useEffect(() => {
    if (open) {
      setW(currentWidth);
      setH(currentHeight);
    }
  }, [open, currentWidth, currentHeight]);

  if (!open) return null;

  const aspect = currentWidth / Math.max(1, currentHeight);
  const megapixels = ((w * h) / 1_000_000).toFixed(2);

  return (
    <div
      className={`fixed inset-0 z-[140] flex items-center justify-center p-4 ${T.modalOverlay}`}
      onClick={onClose}
    >
      <div
        className={`w-full max-w-md rounded-xl border p-5 space-y-4 ${T.modalPanel}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold">Image Size</h3>
            <p className={`text-[11px] font-mono ${T.textMuted}`}>
              Current: {currentWidth} × {currentHeight} px · Target: {megapixels} MP
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`w-7 h-7 rounded flex items-center justify-center cursor-pointer ${T.btnGhost}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Dimensions + Aspect Lock */}
        <div className="flex items-end gap-2">
          <label className="flex-1 space-y-1">
            <span className={`text-[11px] font-medium ${T.textSecondary}`}>Width (px)</span>
            <input
              type="number"
              min={16}
              max={8192}
              value={w}
              onChange={(e) => {
                const nw = Math.max(16, Math.min(8192, Number(e.target.value) || 16));
                setW(nw);
                if (lockAspect) setH(Math.max(16, Math.round(nw / aspect)));
              }}
              className={`w-full h-9 px-2.5 rounded-[7px] border text-xs font-mono ${T.input}`}
            />
          </label>
          <button
            type="button"
            onClick={() => setLockAspect((v) => !v)}
            className={`h-9 w-9 rounded-[7px] border flex items-center justify-center cursor-pointer shrink-0 ${
              lockAspect ? T.btnActive : T.btnSecondary
            }`}
            title={lockAspect ? 'Aspect Ratio Locked' : 'Aspect Ratio Unlocked'}
          >
            {lockAspect ? <Link2 className="w-4 h-4" /> : <Unlink2 className="w-4 h-4" />}
          </button>
          <label className="flex-1 space-y-1">
            <span className={`text-[11px] font-medium ${T.textSecondary}`}>Height (px)</span>
            <input
              type="number"
              min={16}
              max={8192}
              value={h}
              onChange={(e) => {
                const nh = Math.max(16, Math.min(8192, Number(e.target.value) || 16));
                setH(nh);
                if (lockAspect) setW(Math.max(16, Math.round(nh * aspect)));
              }}
              className={`w-full h-9 px-2.5 rounded-[7px] border text-xs font-mono ${T.input}`}
            />
          </label>
        </div>

        {/* Percentage quick scale */}
        <div className="space-y-1.5">
          <span className={`text-[11px] font-medium ${T.textSecondary}`}>Quick Scale</span>
          <div className="grid grid-cols-4 gap-1.5">
            {[0.5, 0.75, 1.5, 2].map((mult) => (
              <button
                key={mult}
                type="button"
                onClick={() => {
                  setW(Math.min(8192, Math.max(16, Math.round(currentWidth * mult))));
                  setH(Math.min(8192, Math.max(16, Math.round(currentHeight * mult))));
                }}
                className={`h-7.5 rounded-[6px] border text-[11px] font-mono font-semibold cursor-pointer ${T.btnSecondary}`}
              >
                {Math.round(mult * 100)}%
              </button>
            ))}
          </div>
        </div>

        {/* Wallpaper Presets */}
        <div className="space-y-1.5">
          <span className={`text-[11px] font-medium ${T.textSecondary}`}>Target Resolution Presets</span>
          <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto pr-0.5">
            {CANVAS_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setW(p.width);
                  setH(p.height);
                }}
                className={`p-2 rounded-[7px] border text-left cursor-pointer transition-colors ${
                  w === p.width && h === p.height ? T.layerActive : T.btnSecondary
                }`}
              >
                <div className="text-[11px] font-semibold truncate">{p.label}</div>
                <div className={`text-[10px] font-mono ${T.textMuted}`}>
                  {p.width} × {p.height}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className={`h-9 px-4 rounded-[8px] border text-xs font-semibold cursor-pointer ${T.btnSecondary}`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onApply(w, h);
              onClose();
            }}
            className={`h-9 px-4 rounded-[8px] border text-xs font-semibold cursor-pointer ${T.btnPrimary}`}
          >
            Resample Image
          </button>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. CANVAS SIZE DIALOG (9-Point Anchor Grid + Extension Fill)               */
/* -------------------------------------------------------------------------- */

export type CanvasAnchor = 0 | 1 | 2;
export type CanvasFillMode = 'transparent' | 'black' | 'white' | 'foreground' | 'background';

interface CanvasSizeDialogProps {
  open: boolean;
  currentWidth: number;
  currentHeight: number;
  fgColor: string;
  bgColor: string;
  T: StudioThemeTokens;
  onClose: () => void;
  onApply: (
    width: number,
    height: number,
    anchorX: CanvasAnchor,
    anchorY: CanvasAnchor,
    fillMode: CanvasFillMode
  ) => void;
}

export const CanvasSizeDialog: React.FC<CanvasSizeDialogProps> = ({
  open,
  currentWidth,
  currentHeight,
  fgColor,
  bgColor,
  T,
  onClose,
  onApply,
}) => {
  const [w, setW] = useState(currentWidth);
  const [h, setH] = useState(currentHeight);
  const [anchorX, setAnchorX] = useState<CanvasAnchor>(1);
  const [anchorY, setAnchorY] = useState<CanvasAnchor>(1);
  const [fillMode, setFillMode] = useState<CanvasFillMode>('transparent');

  useEffect(() => {
    if (open) {
      setW(currentWidth);
      setH(currentHeight);
      setAnchorX(1);
      setAnchorY(1);
    }
  }, [open, currentWidth, currentHeight]);

  if (!open) return null;

  const deltaW = w - currentWidth;
  const deltaH = h - currentHeight;

  const getCellIcon = (cx: CanvasAnchor, cy: CanvasAnchor) => {
    if (cx === anchorX && cy === anchorY) {
      return <CircleDot className="w-3.5 h-3.5" />;
    }
    const dx = cx - anchorX;
    const dy = cy - anchorY;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) return null;
    if (dx === 0 && dy === -1) return <ArrowUp className="w-3 h-3 opacity-70" />;
    if (dx === 0 && dy === 1) return <ArrowDown className="w-3 h-3 opacity-70" />;
    if (dx === -1 && dy === 0) return <ArrowLeft className="w-3 h-3 opacity-70" />;
    if (dx === 1 && dy === 0) return <ArrowRight className="w-3 h-3 opacity-70" />;
    if (dx === -1 && dy === -1) return <ArrowUpLeft className="w-3 h-3 opacity-70" />;
    if (dx === 1 && dy === -1) return <ArrowUpRight className="w-3 h-3 opacity-70" />;
    if (dx === -1 && dy === 1) return <ArrowDownLeft className="w-3 h-3 opacity-70" />;
    if (dx === 1 && dy === 1) return <ArrowDownRight className="w-3 h-3 opacity-70" />;
    return null;
  };

  return (
    <div
      className={`fixed inset-0 z-[140] flex items-center justify-center p-4 ${T.modalOverlay}`}
      onClick={onClose}
    >
      <div
        className={`w-full max-w-md rounded-xl border p-5 space-y-4 ${T.modalPanel}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold">Canvas Size</h3>
            <p className={`text-[11px] font-mono ${T.textMuted}`}>
              Current: {currentWidth} × {currentHeight} px ({deltaW >= 0 ? `+${deltaW}` : deltaW}W,{' '}
              {deltaH >= 0 ? `+${deltaH}` : deltaH}H)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`w-7 h-7 rounded flex items-center justify-center cursor-pointer ${T.btnGhost}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* New Dimensions */}
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className={`text-[11px] font-medium ${T.textSecondary}`}>Width (px)</span>
            <input
              type="number"
              min={16}
              max={8192}
              value={w}
              onChange={(e) => setW(Math.max(16, Math.min(8192, Number(e.target.value) || 16)))}
              className={`w-full h-9 px-2.5 rounded-[7px] border text-xs font-mono ${T.input}`}
            />
          </label>
          <label className="space-y-1">
            <span className={`text-[11px] font-medium ${T.textSecondary}`}>Height (px)</span>
            <input
              type="number"
              min={16}
              max={8192}
              value={h}
              onChange={(e) => setH(Math.max(16, Math.min(8192, Number(e.target.value) || 16)))}
              className={`w-full h-9 px-2.5 rounded-[7px] border text-xs font-mono ${T.input}`}
            />
          </label>
        </div>

        {/* Anchor Grid + Extension Fill */}
        <div className="grid grid-cols-[120px_1fr] gap-4 items-start">
          <div className="space-y-1.5">
            <span className={`text-[11px] font-medium block ${T.textSecondary}`}>Anchor</span>
            <div className="grid grid-cols-3 gap-1 w-[112px]">
              {([0, 1, 2] as CanvasAnchor[]).map((cy) =>
                ([0, 1, 2] as CanvasAnchor[]).map((cx) => {
                  const isSelected = cx === anchorX && cy === anchorY;
                  return (
                    <button
                      key={`${cx}-${cy}`}
                      type="button"
                      onClick={() => {
                        setAnchorX(cx);
                        setAnchorY(cy);
                      }}
                      className={`h-8 rounded-[6px] border flex items-center justify-center cursor-pointer transition-colors ${
                        isSelected ? T.btnActive : T.btnSecondary
                      }`}
                      title={`Anchor (${cx === 0 ? 'Left' : cx === 1 ? 'Center' : 'Right'}, ${
                        cy === 0 ? 'Top' : cy === 1 ? 'Middle' : 'Bottom'
                      })`}
                    >
                      {getCellIcon(cx, cy)}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="space-y-2">
            <span className={`text-[11px] font-medium block ${T.textSecondary}`}>
              Canvas Extension Fill
            </span>
            <div className="grid grid-cols-1 gap-1.5">
              {(
                [
                  { id: 'transparent', label: 'Transparent', swatch: null },
                  { id: 'black', label: 'Black (#000000)', swatch: '#000000' },
                  { id: 'white', label: 'White (#FFFFFF)', swatch: '#FFFFFF' },
                  { id: 'foreground', label: `Foreground (${fgColor})`, swatch: fgColor },
                  { id: 'background', label: `Background (${bgColor})`, swatch: bgColor },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFillMode(opt.id)}
                  className={`h-7 px-2.5 rounded-[6px] border text-[11px] font-medium flex items-center gap-2 cursor-pointer transition-colors ${
                    fillMode === opt.id ? T.btnActive : T.btnSecondary
                  }`}
                >
                  {opt.swatch ? (
                    <span
                      className="w-3.5 h-3.5 rounded-[3px] border border-black/30 shrink-0"
                      style={{ backgroundColor: opt.swatch }}
                    />
                  ) : (
                    <span className="w-3.5 h-3.5 rounded-[3px] border border-current/30 bg-[repeating-conic-gradient(#94a3b8_0%_25%,#cbd5e1_0%_50%)] bg-[length:6px_6px] shrink-0" />
                  )}
                  <span className="truncate">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className={`h-9 px-4 rounded-[8px] border text-xs font-semibold cursor-pointer ${T.btnSecondary}`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onApply(w, h, anchorX, anchorY, fillMode);
              onClose();
            }}
            className={`h-9 px-4 rounded-[8px] border text-xs font-semibold cursor-pointer ${T.btnPrimary}`}
          >
            Resize Canvas
          </button>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. FILL / STROKE DIALOG                                                    */
/* -------------------------------------------------------------------------- */

interface FillStrokeDialogProps {
  mode: 'fill' | 'stroke' | null;
  hasSelection: boolean;
  fgColor: string;
  bgColor: string;
  T: StudioThemeTokens;
  onClose: () => void;
  onApplyFill: (color: string, opacity: number) => void;
  onApplyStroke: (color: string, width: number, position: 'inside' | 'center' | 'outside', opacity: number) => void;
}

export const FillStrokeDialog: React.FC<FillStrokeDialogProps> = ({
  mode,
  hasSelection,
  fgColor,
  bgColor,
  T,
  onClose,
  onApplyFill,
  onApplyStroke,
}) => {
  const [color, setColor] = useState(fgColor);
  const [opacity, setOpacity] = useState(100);
  const [strokeWidth, setStrokeWidth] = useState(6);
  const [position, setPosition] = useState<'inside' | 'center' | 'outside'>('inside');

  useEffect(() => {
    if (mode) {
      setColor(fgColor);
      setOpacity(100);
    }
  }, [mode, fgColor]);

  if (!mode) return null;

  return (
    <div
      className={`fixed inset-0 z-[140] flex items-center justify-center p-4 ${T.modalOverlay}`}
      onClick={onClose}
    >
      <div
        className={`w-full max-w-sm rounded-xl border p-5 space-y-4 ${T.modalPanel}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold">{mode === 'fill' ? 'Fill Region' : 'Stroke Selection / Border'}</h3>
            <p className={`text-[11px] ${T.textMuted}`}>
              Target: {hasSelection ? 'Active Marquee Selection' : 'Entire Active Layer'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`w-7 h-7 rounded flex items-center justify-center cursor-pointer ${T.btnGhost}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Color & Quick Swatches */}
        <div className="space-y-2">
          <span className={`text-[11px] font-medium block ${T.textSecondary}`}>Color</span>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="w-10 h-9 rounded-[6px] border border-black/25 cursor-pointer bg-transparent"
            />
            <input
              type="text"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className={`flex-1 h-9 px-2.5 rounded-[7px] border text-xs font-mono ${T.input}`}
            />
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {[
              { label: 'FG', val: fgColor },
              { label: 'BG', val: bgColor },
              { label: 'Black', val: '#000000' },
              { label: 'White', val: '#FFFFFF' },
            ].map((sw) => (
              <button
                key={sw.label}
                type="button"
                onClick={() => setColor(sw.val)}
                className={`h-7 px-2 rounded-[6px] border text-[11px] font-medium flex items-center justify-center gap-1.5 cursor-pointer ${T.btnSecondary}`}
              >
                <span
                  className="w-3 h-3 rounded-[2px] border border-black/30 shrink-0"
                  style={{ backgroundColor: sw.val }}
                />
                <span>{sw.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Stroke-specific controls */}
        {mode === 'stroke' && (
          <>
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className={T.textSecondary}>Stroke Width</span>
                <span className="font-mono font-semibold">{strokeWidth} px</span>
              </div>
              <input
                type="range"
                min={1}
                max={80}
                value={strokeWidth}
                onChange={(e) => setStrokeWidth(Number(e.target.value))}
                className="w-full accent-[#0A84FF]"
              />
            </div>

            <div className="space-y-1.5">
              <span className={`text-[11px] font-medium block ${T.textSecondary}`}>Location</span>
              <div className={`grid grid-cols-3 p-0.5 rounded-[8px] border ${T.tabContainer}`}>
                {(['inside', 'center', 'outside'] as const).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => setPosition(pos)}
                    className={`h-7 rounded-[6px] text-xs font-semibold capitalize cursor-pointer ${
                      position === pos ? T.tabActive : T.tabInactive
                    }`}
                  >
                    {pos}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Opacity */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className={T.textSecondary}>Opacity</span>
            <span className="font-mono font-semibold">{opacity}%</span>
          </div>
          <input
            type="range"
            min={5}
            max={100}
            value={opacity}
            onChange={(e) => setOpacity(Number(e.target.value))}
            className="w-full accent-[#0A84FF]"
          />
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className={`h-9 px-4 rounded-[8px] border text-xs font-semibold cursor-pointer ${T.btnSecondary}`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              if (mode === 'fill') {
                onApplyFill(color, opacity);
              } else {
                onApplyStroke(color, strokeWidth, position, opacity);
              }
              onClose();
            }}
            className={`h-9 px-4 rounded-[8px] border text-xs font-semibold cursor-pointer ${T.btnPrimary}`}
          >
            {mode === 'fill' ? 'Apply Fill' : 'Apply Stroke'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. INTERACTIVE FILTER STUDIO DIALOG (Live Preview + Parameter Sliders)     */
/* -------------------------------------------------------------------------- */

export type FilterStudioKind =
  | 'gaussianBlur'
  | 'boxBlur'
  | 'motionBlur'
  | 'radialBlur'
  | 'tiltShift'
  | 'lensBlur'
  | 'surfaceBlur'
  | 'unsharpMask'
  | 'highPass'
  | 'chromaticAberration'
  | 'lensCorrection'
  | 'twirl'
  | 'spherize'
  | 'halftone'
  | 'oilPaint'
  | 'pencilSketch'
  | 'glitch'
  | 'clouds'
  | 'lightingEffects'
  | 'pixelate'
  | 'posterize'
  | 'threshold'
  | 'solarize'
  | 'filmGrain'
  | 'emboss'
  | 'vignette';

interface FilterParamSpec {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
  defaultValue: number;
}

interface FilterMeta {
  title: string;
  subtitle: string;
  params: FilterParamSpec[];
  apply: (canvas: HTMLCanvasElement, values: Record<string, number>, scaleFactor: number) => void;
}

export const FILTER_STUDIO_SPECS: Record<FilterStudioKind, FilterMeta> = {
  gaussianBlur: {
    title: 'Gaussian Blur',
    subtitle: 'Smooth, natural optical blur with edge clamping',
    params: [{ key: 'radius', label: 'Blur Radius', min: 1, max: 48, step: 0.5, unit: 'px', defaultValue: 8 }],
    apply: (c, v, scale) => applyGaussianBlurFilter(c, Math.max(0.5, v.radius * scale)),
  },
  boxBlur: {
    title: 'Box Blur',
    subtitle: 'Uniform kernel averaging blur',
    params: [{ key: 'radius', label: 'Kernel Radius', min: 1, max: 20, step: 1, unit: 'px', defaultValue: 5 }],
    apply: (c, v, scale) => applyBoxBlurFilter(c, Math.max(1, Math.round(v.radius * scale))),
  },
  motionBlur: {
    title: 'Motion Blur',
    subtitle: 'Directional high-speed linear camera streak',
    params: [
      { key: 'distance', label: 'Distance', min: 4, max: 64, step: 1, unit: 'px', defaultValue: 22 },
      { key: 'angle', label: 'Angle', min: -180, max: 180, step: 1, unit: '°', defaultValue: 0 },
    ],
    apply: (c, v, scale) => applyMotionBlurFilter(c, Math.max(2, Math.round(v.distance * scale)), v.angle),
  },
  unsharpMask: {
    title: 'Unsharp Mask',
    subtitle: 'Precision micro-contrast edge sharpening',
    params: [
      { key: 'amount', label: 'Amount', min: 20, max: 300, step: 5, unit: '%', defaultValue: 130 },
      { key: 'radius', label: 'Radius', min: 0.5, max: 10, step: 0.5, unit: 'px', defaultValue: 2.5 },
    ],
    apply: (c, v, scale) => applyUnsharpMaskFilter(c, v.amount / 100, Math.max(0.5, v.radius * scale)),
  },
  pixelate: {
    title: 'Pixelate Mosaic',
    subtitle: 'Crisp retro pixel-grid quantization',
    params: [{ key: 'size', label: 'Cell Size', min: 3, max: 64, step: 1, unit: 'px', defaultValue: 16 }],
    apply: (c, v, scale) => applyPixelateFilter(c, Math.max(2, Math.round(v.size * scale))),
  },
  posterize: {
    title: 'Posterize',
    subtitle: 'Stylized tonal band reduction',
    params: [{ key: 'levels', label: 'Color Levels', min: 2, max: 16, step: 1, unit: '', defaultValue: 6 }],
    apply: (c, v) => applyPosterizeFilter(c, v.levels),
  },
  threshold: {
    title: 'Threshold',
    subtitle: 'High-contrast pure black & white ink cutoff',
    params: [{ key: 'cutoff', label: 'Threshold Level', min: 10, max: 245, step: 1, unit: '', defaultValue: 128 }],
    apply: (c, v) => applyThresholdFilter(c, v.cutoff),
  },
  solarize: {
    title: 'Solarize',
    subtitle: 'Darkroom Sabattier tonal inversion above threshold',
    params: [{ key: 'threshold', label: 'Cutoff', min: 20, max: 235, step: 1, unit: '', defaultValue: 128 }],
    apply: (c, v) => applySolarizeFilter(c, v.threshold),
  },
  filmGrain: {
    title: 'Analog Film Grain',
    subtitle: 'Organic cinema noise texture',
    params: [{ key: 'amount', label: 'Grain Strength', min: 5, max: 80, step: 1, unit: '%', defaultValue: 24 }],
    apply: (c, v) => applyFilmGrainFilter(c, v.amount),
  },
  emboss: {
    title: 'Relief Emboss',
    subtitle: '3D directional stone-relief contour highlight',
    params: [{ key: 'strength', label: 'Relief Depth', min: 0.4, max: 3.5, step: 0.1, unit: '×', defaultValue: 1.4 }],
    apply: (c, v) => applyEmbossFilter(c, v.strength),
  },
  vignette: {
    title: 'Radial Vignette',
    subtitle: 'Bake soft cinematic edge darkening into pixels',
    params: [{ key: 'strength', label: 'Intensity', min: 10, max: 100, step: 2, unit: '%', defaultValue: 55 }],
    apply: (c, v) => applyVignetteBakeFilter(c, v.strength),
  },
  radialBlur: {
    title: 'Radial Blur (Zoom / Spin)',
    subtitle: 'Optical zoom-burst or rotational spin blur from center',
    params: [
      { key: 'amount', label: 'Blur Amount', min: 4, max: 60, step: 1, unit: '%', defaultValue: 20 },
      { key: 'mode', label: 'Mode (0 = Zoom, 1 = Spin)', min: 0, max: 1, step: 1, unit: '', defaultValue: 0 },
    ],
    apply: (c, v) => applyRadialBlurFilter(c, v.amount, v.mode),
  },
  tiltShift: {
    title: 'Tilt-Shift Miniature Blur',
    subtitle: 'Selective horizontal focal plane with creamy bokeh falloff',
    params: [
      { key: 'focus', label: 'Focus Position (Y)', min: 10, max: 90, step: 1, unit: '%', defaultValue: 50 },
      { key: 'band', label: 'Sharp Band Size', min: 8, max: 60, step: 1, unit: '%', defaultValue: 22 },
      { key: 'blur', label: 'Bokeh Strength', min: 2, max: 28, step: 0.5, unit: 'px', defaultValue: 10 },
    ],
    apply: (c, v, scale) => applyTiltShiftFilter(c, v.focus, v.band, Math.max(1, v.blur * scale)),
  },
  highPass: {
    title: 'High Pass Filter',
    subtitle: 'Isolates fine edge detail on 50% gray — ideal with Overlay or Soft Light',
    params: [{ key: 'radius', label: 'Radius', min: 0.5, max: 24, step: 0.5, unit: 'px', defaultValue: 4 }],
    apply: (c, v, scale) => applyHighPassFilter(c, Math.max(0.5, v.radius * scale)),
  },
  chromaticAberration: {
    title: 'Chromatic Aberration',
    subtitle: 'Prismatic RGB lens-shift color fringing',
    params: [
      { key: 'shiftX', label: 'Horizontal Shift', min: -40, max: 40, step: 1, unit: 'px', defaultValue: 10 },
      { key: 'shiftY', label: 'Vertical Shift', min: -30, max: 30, step: 1, unit: 'px', defaultValue: 2 },
    ],
    apply: (c, v, scale) =>
      applyChromaticAberrationFilter(
        c,
        Math.round(v.shiftX * Math.max(0.4, scale)),
        Math.round(v.shiftY * Math.max(0.4, scale))
      ),
  },
  twirl: {
    title: 'Twirl Distort',
    subtitle: 'Swirls pixels around the canvas center',
    params: [
      { key: 'angle', label: 'Twirl Angle', min: -360, max: 360, step: 5, unit: '°', defaultValue: 110 },
      { key: 'radius', label: 'Effect Radius', min: 20, max: 120, step: 2, unit: '%', defaultValue: 75 },
    ],
    apply: (c, v) => applyTwirlDistortFilter(c, v.angle, v.radius),
  },
  spherize: {
    title: 'Spherize / Pinch Distort',
    subtitle: 'Positive values create fisheye bulge; negative values pinch inward',
    params: [{ key: 'strength', label: 'Strength', min: -100, max: 100, step: 2, unit: '%', defaultValue: 55 }],
    apply: (c, v) => applySpherizeDistortFilter(c, v.strength),
  },
  halftone: {
    title: 'Halftone Dot Screen',
    subtitle: 'Pop-art retro newspaper & comic halftone matrix',
    params: [
      { key: 'dotSize', label: 'Dot Pitch', min: 4, max: 28, step: 1, unit: 'px', defaultValue: 9 },
      { key: 'colorMode', label: 'Mode (0 = Ink, 1 = Full Color)', min: 0, max: 1, step: 1, unit: '', defaultValue: 1 },
    ],
    apply: (c, v, scale) => applyHalftoneFilter(c, Math.max(4, Math.round(v.dotSize * Math.max(0.5, scale))), v.colorMode),
  },
  oilPaint: {
    title: 'Oil Painting',
    subtitle: 'Painterly impasto brush-stroke smoothing',
    params: [
      { key: 'radius', label: 'Brush Radius', min: 1, max: 5, step: 1, unit: 'px', defaultValue: 3 },
      { key: 'levels', label: 'Color Bins', min: 6, max: 28, step: 1, unit: '', defaultValue: 16 },
    ],
    apply: (c, v) => applyOilPaintFilter(c, v.radius, v.levels),
  },
  pencilSketch: {
    title: 'Graphite Pencil Sketch',
    subtitle: 'Hand-drawn charcoal and pencil line art stylization',
    params: [
      { key: 'radius', label: 'Stroke Width', min: 2, max: 20, step: 1, unit: 'px', defaultValue: 7 },
      { key: 'contrast', label: 'Graphite Contrast', min: 0.7, max: 2.4, step: 0.1, unit: '×', defaultValue: 1.3 },
    ],
    apply: (c, v, scale) => applyPencilSketchFilter(c, Math.max(1.5, v.radius * Math.max(0.5, scale)), v.contrast),
  },
  glitch: {
    title: 'Glitch & VHS Scanlines',
    subtitle: 'Cyberpunk horizontal slice distortion, RGB split & CRT scanlines',
    params: [
      { key: 'intensity', label: 'Glitch Intensity', min: 5, max: 80, step: 1, unit: '%', defaultValue: 30 },
      { key: 'scanlines', label: 'Scanline Opacity', min: 0, max: 70, step: 2, unit: '%', defaultValue: 24 },
    ],
    apply: (c, v) => applyGlitchScanlinesFilter(c, v.intensity, v.scanlines),
  },
  lensBlur: {
    title: 'Lens Blur (Bokeh)',
    subtitle: 'Optical depth-of-field blur with specular highlight bloom',
    params: [
      { key: 'radius', label: 'Aperture Radius', min: 1, max: 28, step: 0.5, unit: 'px', defaultValue: 8 },
      { key: 'highlight', label: 'Specular Bloom', min: 0, max: 100, step: 2, unit: '%', defaultValue: 55 },
    ],
    apply: (c, v, scale) => applyLensBlurFilter(c, Math.max(1, v.radius * Math.max(0.45, scale)), v.highlight),
  },
  surfaceBlur: {
    title: 'Surface Blur (Bilateral)',
    subtitle: 'Edge-preserving skin & surface noise smoothing',
    params: [
      { key: 'radius', label: 'Kernel Radius', min: 1, max: 7, step: 1, unit: 'px', defaultValue: 4 },
      { key: 'threshold', label: 'Edge Threshold', min: 8, max: 90, step: 2, unit: '', defaultValue: 28 },
    ],
    apply: (c, v) => applySurfaceBlurFilter(c, v.radius, v.threshold),
  },
  lensCorrection: {
    title: 'Lens Correction',
    subtitle: 'Corrects wide-angle barrel/pincushion distortion & edge vignette',
    params: [
      { key: 'distortion', label: 'Geometric Distortion', min: -100, max: 100, step: 2, unit: '', defaultValue: -20 },
      { key: 'vignette', label: 'Edge Vignette Lift', min: -100, max: 100, step: 2, unit: '%', defaultValue: 15 },
    ],
    apply: (c, v) => applyLensCorrectionFilter(c, v.distortion, v.vignette),
  },
  clouds: {
    title: 'Render Fractal Clouds',
    subtitle: 'Procedural multi-octave atmospheric cloud noise texture',
    params: [
      { key: 'scale', label: 'Cloud Scale', min: 12, max: 160, step: 2, unit: 'px', defaultValue: 52 },
      { key: 'contrast', label: 'Contrast', min: 0.6, max: 2.6, step: 0.05, unit: '×', defaultValue: 1.3 },
    ],
    apply: (c, v, scale) => applyCloudsRenderFilter(c, Math.max(10, v.scale * Math.max(0.4, scale)), v.contrast),
  },
  lightingEffects: {
    title: 'Studio Lighting Effects',
    subtitle: 'Directional spotlight illumination with customizable ambient falloff',
    params: [
      { key: 'spotX', label: 'Light Position X', min: 0, max: 100, step: 1, unit: '%', defaultValue: 50 },
      { key: 'spotY', label: 'Light Position Y', min: 0, max: 100, step: 1, unit: '%', defaultValue: 32 },
      { key: 'radius', label: 'Beam Spread', min: 15, max: 120, step: 2, unit: '%', defaultValue: 58 },
      { key: 'intensity', label: 'Spotlight Intensity', min: 10, max: 140, step: 2, unit: '%', defaultValue: 70 },
      { key: 'ambient', label: 'Ambient Mood', min: 10, max: 100, step: 2, unit: '%', defaultValue: 45 },
    ],
    apply: (c, v) => applyLightingEffectsFilter(c, v.spotX, v.spotY, v.radius, v.intensity, v.ambient),
  },
};

interface FilterStudioDialogProps {
  kind: FilterStudioKind | null;
  sourceCanvas: HTMLCanvasElement | null;
  T: StudioThemeTokens;
  onClose: () => void;
  onApply: (title: string, filterFn: (canvas: HTMLCanvasElement) => void) => void;
}

export const FilterStudioDialog: React.FC<FilterStudioDialogProps> = ({
  kind,
  sourceCanvas,
  T,
  onClose,
  onApply,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const [params, setParams] = useState<Record<string, number>>({});
  const [showOriginal, setShowOriginal] = useState(false);

  const spec = kind ? FILTER_STUDIO_SPECS[kind] : null;

  useEffect(() => {
    if (!kind || !spec) return;
    const defaults: Record<string, number> = {};
    spec.params.forEach((p) => {
      defaults[p.key] = p.defaultValue;
    });
    setParams(defaults);
    setShowOriginal(false);
  }, [kind, spec]);

  // Render live preview whenever parameters or compare mode change
  useEffect(() => {
    if (!kind || !spec || !sourceCanvas || !previewCanvasRef.current) return;
    const maxW = 460;
    const maxH = 260;
    const scale = Math.min(maxW / Math.max(1, sourceCanvas.width), maxH / Math.max(1, sourceCanvas.height), 1);
    const pw = Math.max(1, Math.round(sourceCanvas.width * scale));
    const ph = Math.max(1, Math.round(sourceCanvas.height * scale));

    const work = createOffscreenCanvas(pw, ph);
    const wctx = work.getContext('2d');
    if (wctx) {
      wctx.drawImage(sourceCanvas, 0, 0, pw, ph);
    }

    if (!showOriginal) {
      const merged: Record<string, number> = {};
      spec.params.forEach((p) => {
        merged[p.key] = params[p.key] ?? p.defaultValue;
      });
      spec.apply(work, merged, scale);
    }

    const out = previewCanvasRef.current;
    out.width = pw;
    out.height = ph;
    const octx = out.getContext('2d');
    if (octx) {
      octx.clearRect(0, 0, pw, ph);
      octx.drawImage(work, 0, 0);
    }
  }, [kind, spec, sourceCanvas, params, showOriginal]);

  if (!kind || !spec) return null;

  const handleReset = () => {
    const defaults: Record<string, number> = {};
    spec.params.forEach((p) => {
      defaults[p.key] = p.defaultValue;
    });
    setParams(defaults);
  };

  return (
    <div
      className={`fixed inset-0 z-[140] flex items-center justify-center p-4 ${T.modalOverlay}`}
      onClick={onClose}
    >
      <div
        className={`w-full max-w-lg rounded-xl border p-5 space-y-4 ${T.modalPanel}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#0A84FF] shrink-0" />
            <div>
              <h3 className="text-sm font-bold">{spec.title}</h3>
              <p className={`text-[11px] ${T.textMuted}`}>{spec.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`w-7 h-7 rounded flex items-center justify-center cursor-pointer ${T.btnGhost}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Preview Stage */}
        <div
          className={`relative rounded-[10px] border overflow-hidden flex items-center justify-center min-h-[200px] max-h-[270px] p-2 ${T.viewport} ${T.border}`}
        >
          <canvas
            ref={previewCanvasRef}
            className="max-w-full max-h-[250px] object-contain rounded-[4px] shadow-md block"
          />
          <button
            type="button"
            onPointerDown={() => setShowOriginal(true)}
            onPointerUp={() => setShowOriginal(false)}
            onPointerLeave={() => setShowOriginal(false)}
            className="absolute bottom-2.5 right-2.5 h-7 px-2.5 rounded-[6px] bg-black/70 hover:bg-black/85 text-white text-[11px] font-semibold flex items-center gap-1.5 backdrop-blur-xs cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{showOriginal ? 'Original' : 'Hold to Compare'}</span>
          </button>
        </div>

        {/* Parameter Sliders */}
        <div className="space-y-3">
          {spec.params.map((p) => {
            const val = params[p.key] ?? p.defaultValue;
            return (
              <div key={p.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className={T.textSecondary}>{p.label}</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {val}
                    {p.unit || ''}
                  </span>
                </div>
                <input
                  type="range"
                  min={p.min}
                  max={p.max}
                  step={p.step}
                  value={val}
                  onChange={(e) =>
                    setParams((prev) => ({
                      ...prev,
                      [p.key]: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-[#0A84FF]"
                />
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={handleReset}
            className={`h-9 px-3 rounded-[8px] border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${T.btnSecondary}`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className={`h-9 px-4 rounded-[8px] border text-xs font-semibold cursor-pointer ${T.btnSecondary}`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                const finalParams: Record<string, number> = {};
                spec.params.forEach((p) => {
                  finalParams[p.key] = params[p.key] ?? p.defaultValue;
                });
                onApply(spec.title, (target) => spec.apply(target, finalParams, 1));
                onClose();
              }}
              className={`h-9 px-4 rounded-[8px] border text-xs font-semibold cursor-pointer ${T.btnPrimary}`}
            >
              Apply Filter
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
