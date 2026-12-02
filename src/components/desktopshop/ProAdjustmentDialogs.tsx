import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, RotateCcw, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { StudioThemeTokens } from './themeTokens';
import { createOffscreenCanvas } from './engine';
import {
  DEFAULT_LAYER_STYLES,
  LayerStyles,
  cloneLayerStyles,
} from './types';
import {
  BwMixerConfig,
  ColorBalanceConfig,
  CurvePoint,
  CurvesConfig,
  DEFAULT_LEVELS_CHANNEL,
  HslConfig,
  LevelsConfig,
  applyBlackWhiteMixerFilter,
  applyColorBalanceFilter,
  applyCurvesFilter,
  applyGradientMapFilter,
  applyHueSatLightnessFilter,
  applyLevelsFilter,
  applyShadowsHighlightsFilter,
  buildCurveLUT,
} from './proEngine';

export type ProAdjustmentKind =
  | 'levels'
  | 'curves'
  | 'colorBalance'
  | 'hsl'
  | 'shadowsHighlights'
  | 'bwMixer'
  | 'gradientMap';

/* ========================================================================== */
/* SHARED LIVE PREVIEW CANVAS HOOK                                            */
/* ========================================================================== */

function useLivePreview(
  open: boolean,
  sourceCanvas: HTMLCanvasElement | null,
  showOriginal: boolean,
  applyFn: (canvas: HTMLCanvasElement) => void,
  deps: React.DependencyList
) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!open || !sourceCanvas || !ref.current) return;
    const maxW = 460;
    const maxH = 230;
    const scale = Math.min(
      maxW / Math.max(1, sourceCanvas.width),
      maxH / Math.max(1, sourceCanvas.height),
      1
    );
    const pw = Math.max(1, Math.round(sourceCanvas.width * scale));
    const ph = Math.max(1, Math.round(sourceCanvas.height * scale));

    const work = createOffscreenCanvas(pw, ph);
    const wctx = work.getContext('2d');
    if (wctx) {
      wctx.drawImage(sourceCanvas, 0, 0, pw, ph);
    }
    if (!showOriginal) {
      applyFn(work);
    }

    const out = ref.current;
    out.width = pw;
    out.height = ph;
    const octx = out.getContext('2d');
    if (octx) {
      octx.clearRect(0, 0, pw, ph);
      octx.drawImage(work, 0, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sourceCanvas, showOriginal, ...deps]);

  return ref;
}

/* ========================================================================== */
/* PRO COLOR & TONE ADJUSTMENT DIALOGS (LEVELS, CURVES, COLOR BALANCE, ETC.)  */
/* ========================================================================== */

interface ProAdjustmentDialogProps {
  kind: ProAdjustmentKind | null;
  sourceCanvas: HTMLCanvasElement | null;
  T: StudioThemeTokens;
  onClose: () => void;
  onApply: (title: string, filterFn: (canvas: HTMLCanvasElement) => void) => void;
}

type ChannelKey = 'rgb' | 'r' | 'g' | 'b';

const CURVE_PRESETS: { label: string; rgb: CurvePoint[]; r?: CurvePoint[]; b?: CurvePoint[] }[] = [
  { label: 'Linear', rgb: [{ x: 0, y: 0 }, { x: 255, y: 255 }] },
  { label: 'S-Curve', rgb: [{ x: 0, y: 0 }, { x: 64, y: 46 }, { x: 192, y: 212 }, { x: 255, y: 255 }] },
  { label: 'Matte Fade', rgb: [{ x: 0, y: 28 }, { x: 72, y: 68 }, { x: 195, y: 204 }, { x: 255, y: 240 }] },
  {
    label: 'Cross Process',
    rgb: [{ x: 0, y: 0 }, { x: 128, y: 136 }, { x: 255, y: 255 }],
    r: [{ x: 0, y: 10 }, { x: 140, y: 162 }, { x: 255, y: 255 }],
    b: [{ x: 0, y: 24 }, { x: 128, y: 112 }, { x: 255, y: 220 }],
  },
  { label: 'High Key', rgb: [{ x: 0, y: 22 }, { x: 115, y: 164 }, { x: 255, y: 255 }] },
  { label: 'Negative', rgb: [{ x: 0, y: 255 }, { x: 255, y: 0 }] },
];

const GRADIENT_MAP_PRESETS = [
  { name: 'Cyberpunk', s: '#0F172A', m: '#EC4899', h: '#22D3EE' },
  { name: 'Sunset Gold', s: '#1E1B4B', m: '#EA580C', h: '#FDE047' },
  { name: 'Emerald Noir', s: '#022C22', m: '#10B981', h: '#D1FAE5' },
  { name: 'Thermal IR', s: '#1D4ED8', m: '#EF4444', h: '#FEF08A' },
  { name: 'Platinum Sepia', s: '#1C1917', m: '#A8A29E', h: '#FEF3C7' },
  { name: 'Arctic Cobalt', s: '#082F49', m: '#0EA5E9', h: '#F0F9FF' },
];

export const ProAdjustmentDialog: React.FC<ProAdjustmentDialogProps> = ({
  kind,
  sourceCanvas,
  T,
  onClose,
  onApply,
}) => {
  const [showOriginal, setShowOriginal] = useState(false);

  // 1. Levels state
  const [lvlChannel, setLvlChannel] = useState<ChannelKey>('rgb');
  const [levels, setLevels] = useState<LevelsConfig>({
    rgb: { ...DEFAULT_LEVELS_CHANNEL },
    r: { ...DEFAULT_LEVELS_CHANNEL },
    g: { ...DEFAULT_LEVELS_CHANNEL },
    b: { ...DEFAULT_LEVELS_CHANNEL },
  });

  // 2. Curves state
  const [curveChannel, setCurveChannel] = useState<ChannelKey>('rgb');
  const [curves, setCurves] = useState<CurvesConfig>({
    rgb: [{ x: 0, y: 0 }, { x: 255, y: 255 }],
    r: [{ x: 0, y: 0 }, { x: 255, y: 255 }],
    g: [{ x: 0, y: 0 }, { x: 255, y: 255 }],
    b: [{ x: 0, y: 0 }, { x: 255, y: 255 }],
  });
  const [draggingPointIdx, setDraggingPointIdx] = useState<number | null>(null);
  const svgCurveRef = useRef<SVGSVGElement>(null);

  // 3. Color Balance state
  const [cbTone, setCbTone] = useState<'shadows' | 'midtones' | 'highlights'>('midtones');
  const [colorBalance, setColorBalance] = useState<ColorBalanceConfig>({
    shadows: [0, 0, 0],
    midtones: [0, 0, 0],
    highlights: [0, 0, 0],
    preserveLuminosity: true,
  });

  // 4. HSL / Vibrance state
  const [hsl, setHsl] = useState<HslConfig>({
    hue: 0,
    saturation: 0,
    lightness: 0,
    vibrance: 0,
    colorize: false,
  });

  // 5. Shadows & Highlights state
  const [shShadows, setShShadows] = useState(25);
  const [shHighlights, setShHighlights] = useState(15);
  const [shContrast, setShContrast] = useState(8);

  // 6. B&W Mixer state
  const [bwMixer, setBwMixer] = useState<BwMixerConfig>({
    reds: 40,
    yellows: 60,
    greens: 40,
    cyans: 60,
    blues: 20,
    magentas: 80,
    tintEnabled: false,
    tintColor: '#D97706',
    tintStrength: 30,
  });

  // 7. Gradient Map state
  const [gmShadow, setGmShadow] = useState('#0F172A');
  const [gmMid, setGmMid] = useState('#EC4899');
  const [gmHighlight, setGmHighlight] = useState('#22D3EE');
  const [gmOpacity, setGmOpacity] = useState(85);

  const resetAll = () => {
    setShowOriginal(false);
    setLvlChannel('rgb');
    setLevels({
      rgb: { ...DEFAULT_LEVELS_CHANNEL },
      r: { ...DEFAULT_LEVELS_CHANNEL },
      g: { ...DEFAULT_LEVELS_CHANNEL },
      b: { ...DEFAULT_LEVELS_CHANNEL },
    });
    setCurveChannel('rgb');
    setCurves({
      rgb: [{ x: 0, y: 0 }, { x: 255, y: 255 }],
      r: [{ x: 0, y: 0 }, { x: 255, y: 255 }],
      g: [{ x: 0, y: 0 }, { x: 255, y: 255 }],
      b: [{ x: 0, y: 0 }, { x: 255, y: 255 }],
    });
    setCbTone('midtones');
    setColorBalance({
      shadows: [0, 0, 0],
      midtones: [0, 0, 0],
      highlights: [0, 0, 0],
      preserveLuminosity: true,
    });
    setHsl({ hue: 0, saturation: 0, lightness: 0, vibrance: 0, colorize: false });
    setShShadows(25);
    setShHighlights(15);
    setShContrast(8);
    setBwMixer({
      reds: 40,
      yellows: 60,
      greens: 40,
      cyans: 60,
      blues: 20,
      magentas: 80,
      tintEnabled: false,
      tintColor: '#D97706',
      tintStrength: 30,
    });
    setGmShadow('#0F172A');
    setGmMid('#EC4899');
    setGmHighlight('#22D3EE');
    setGmOpacity(85);
  };

  useEffect(() => {
    if (kind) resetAll();
  }, [kind]);

  // Compute source histogram for Levels / Curves background display
  const sourceBins = useMemo(() => {
    if (!sourceCanvas || (kind !== 'levels' && kind !== 'curves')) return null;
    const sample = createOffscreenCanvas(128, 128);
    const sctx = sample.getContext('2d');
    if (!sctx) return null;
    sctx.drawImage(sourceCanvas, 0, 0, 128, 128);
    const d = sctx.getImageData(0, 0, 128, 128).data;
    const bins = new Array<number>(64).fill(0);
    for (let i = 0; i < d.length; i += 4) {
      const ch = kind === 'levels' ? lvlChannel : curveChannel;
      const v =
        ch === 'r'
          ? d[i]
          : ch === 'g'
          ? d[i + 1]
          : ch === 'b'
          ? d[i + 2]
          : Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
      bins[Math.min(63, v >> 2)]++;
    }
    const maxV = Math.max(1, ...bins);
    return bins.map((b) => b / maxV);
  }, [sourceCanvas, kind, lvlChannel, curveChannel]);

  const applyCurrent = (canvas: HTMLCanvasElement) => {
    if (kind === 'levels') applyLevelsFilter(canvas, levels);
    else if (kind === 'curves') applyCurvesFilter(canvas, curves);
    else if (kind === 'colorBalance') applyColorBalanceFilter(canvas, colorBalance);
    else if (kind === 'hsl') applyHueSatLightnessFilter(canvas, hsl);
    else if (kind === 'shadowsHighlights')
      applyShadowsHighlightsFilter(canvas, shShadows, shHighlights, shContrast);
    else if (kind === 'bwMixer') applyBlackWhiteMixerFilter(canvas, bwMixer);
    else if (kind === 'gradientMap')
      applyGradientMapFilter(canvas, gmShadow, gmMid, gmHighlight, gmOpacity);
  };

  const previewRef = useLivePreview(Boolean(kind), sourceCanvas, showOriginal, applyCurrent, [
    kind,
    levels,
    curves,
    colorBalance,
    hsl,
    shShadows,
    shHighlights,
    shContrast,
    bwMixer,
    gmShadow,
    gmMid,
    gmHighlight,
    gmOpacity,
  ]);

  if (!kind) return null;

  const meta: Record<ProAdjustmentKind, { title: string; subtitle: string }> = {
    levels: { title: 'Levels (Ctrl+L)', subtitle: 'Remap shadows, midtone gamma, and highlights per channel' },
    curves: { title: 'Curves (Ctrl+M)', subtitle: 'Click to add spline control points · Double-click a point to remove' },
    colorBalance: { title: 'Color Balance (Ctrl+B)', subtitle: 'Independent Shadows, Midtones & Highlights color grading' },
    hsl: { title: 'Hue / Saturation / Vibrance (Ctrl+U)', subtitle: 'Precision color shift, smart vibrance & colorize mode' },
    shadowsHighlights: { title: 'Shadows & Highlights', subtitle: 'Recover shadow details and tame blown highlights' },
    bwMixer: { title: 'Black & White Channel Mixer', subtitle: 'Fine-tune monochrome luminance across 6 color bands' },
    gradientMap: { title: 'Gradient Map', subtitle: 'Map image luminance to cinematic 3-stop duotone/tritone palettes' },
  };

  const activeCurvePts = curves[curveChannel];
  const activeCurveLut = kind === 'curves' ? buildCurveLUT(activeCurvePts) : null;
  const curveSvgPath = activeCurveLut
    ? Array.from(activeCurveLut)
        .map((yVal, xVal) => `${xVal === 0 ? 'M' : 'L'} ${xVal} ${255 - yVal}`)
        .join(' ')
    : '';

  const handleCurvePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgCurveRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const x = Math.max(0, Math.min(255, Math.round(((e.clientX - rect.left) / rect.width) * 255)));
    const y = Math.max(0, Math.min(255, Math.round((1 - (e.clientY - rect.top) / rect.height) * 255)));

    // Check if near an existing point
    const hitIdx = activeCurvePts.findIndex((p) => Math.hypot(p.x - x, p.y - y) < 15);
    if (hitIdx >= 0) {
      setDraggingPointIdx(hitIdx);
      svg.setPointerCapture(e.pointerId);
      return;
    }

    // Add a new control point
    const nextPts = [...activeCurvePts, { x, y }].sort((a, b) => a.x - b.x);
    const addedIdx = nextPts.findIndex((p) => p.x === x && p.y === y);
    setCurves((prev) => ({ ...prev, [curveChannel]: nextPts }));
    setDraggingPointIdx(addedIdx);
    svg.setPointerCapture(e.pointerId);
  };

  const handleCurvePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingPointIdx === null || !svgCurveRef.current) return;
    const rect = svgCurveRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(255, Math.round(((e.clientX - rect.left) / rect.width) * 255)));
    const y = Math.max(0, Math.min(255, Math.round((1 - (e.clientY - rect.top) / rect.height) * 255)));

    setCurves((prev) => {
      const list = [...prev[curveChannel]];
      if (!list[draggingPointIdx]) return prev;
      const isFirst = draggingPointIdx === 0;
      const isLast = draggingPointIdx === list.length - 1;
      const clampedX = isFirst
        ? Math.min(x, (list[1]?.x ?? 255) - 2)
        : isLast
        ? Math.max(x, (list[list.length - 2]?.x ?? 0) + 2)
        : Math.max((list[draggingPointIdx - 1]?.x ?? 0) + 2, Math.min(x, (list[draggingPointIdx + 1]?.x ?? 255) - 2));
      list[draggingPointIdx] = { x: clampedX, y };
      return { ...prev, [curveChannel]: list };
    });
  };

  const handleAutoLevels = () => {
    if (!sourceCanvas) return;
    const sample = createOffscreenCanvas(128, 128);
    const sctx = sample.getContext('2d');
    if (!sctx) return;
    sctx.drawImage(sourceCanvas, 0, 0, 128, 128);
    const d = sctx.getImageData(0, 0, 128, 128).data;
    const hist = new Uint32Array(256);
    let total = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 10) continue;
      hist[Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2])]++;
      total++;
    }
    const lowCut = total * 0.01;
    const highCut = total * 0.99;
    let acc = 0,
      lo = 0,
      hi = 255;
    for (let i = 0; i < 256; i++) {
      acc += hist[i];
      if (acc >= lowCut) {
        lo = i;
        break;
      }
    }
    acc = 0;
    for (let i = 0; i < 256; i++) {
      acc += hist[i];
      if (acc >= highCut) {
        hi = i;
        break;
      }
    }
    setLevels((prev) => ({
      ...prev,
      rgb: { ...prev.rgb, inBlack: Math.min(200, lo), inWhite: Math.max(lo + 10, hi) },
    }));
  };

  const curLvl = levels[lvlChannel];

  return (
    <div
      className={`fixed inset-0 z-[140] flex items-center justify-center p-4 ${T.modalOverlay}`}
      onClick={onClose}
    >
      <div
        className={`w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-xl border p-5 space-y-4 ${T.modalPanel}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#0A84FF] shrink-0" />
            <div>
              <h3 className="text-sm font-bold">{meta[kind].title}</h3>
              <p className={`text-[11px] ${T.textMuted}`}>{meta[kind].subtitle}</p>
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
          className={`relative rounded-[10px] border overflow-hidden flex items-center justify-center min-h-[175px] max-h-[245px] p-2 ${T.viewport} ${T.border}`}
        >
          <canvas
            ref={previewRef}
            className="max-w-full max-h-[225px] object-contain rounded-[4px] shadow-md block"
          />
          <button
            type="button"
            onPointerDown={() => setShowOriginal(true)}
            onPointerUp={() => setShowOriginal(false)}
            onPointerLeave={() => setShowOriginal(false)}
            className="absolute bottom-2 right-2 h-7 px-2.5 rounded-[6px] bg-black/70 hover:bg-black/85 text-white text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{showOriginal ? 'Original' : 'Hold to Compare'}</span>
          </button>
        </div>

        {/* 1. LEVELS CONTROLS */}
        {kind === 'levels' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className={`grid grid-cols-4 p-0.5 rounded-[7px] border ${T.tabContainer}`}>
                {(['rgb', 'r', 'g', 'b'] as ChannelKey[]).map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setLvlChannel(ch)}
                    className={`h-6.5 px-2.5 rounded-[5px] text-[11px] font-semibold uppercase cursor-pointer ${
                      lvlChannel === ch ? T.tabActive : T.tabInactive
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleAutoLevels}
                className={`h-7 px-2.5 rounded-[6px] border text-[11px] font-semibold cursor-pointer ${T.btnSecondary}`}
              >
                Auto Levels
              </button>
            </div>

            {/* Embedded Histogram */}
            {sourceBins && (
              <div className={`h-20 rounded-[8px] border px-2 pt-2 flex items-end gap-px overflow-hidden ${T.card}`}>
                {sourceBins.map((v, i) => (
                  <div
                    key={i}
                    className="flex-1 rounded-t-[1px]"
                    style={{
                      height: `${Math.max(2, Math.round(v * 100))}%`,
                      backgroundColor:
                        lvlChannel === 'r'
                          ? '#EF4444'
                          : lvlChannel === 'g'
                          ? '#22C55E'
                          : lvlChannel === 'b'
                          ? '#3B82F6'
                          : '#94A3B8',
                      opacity: 0.78,
                    }}
                  />
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className={T.textSecondary}>Input Black</span>
                  <span className="font-mono font-semibold">{curLvl.inBlack}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, curLvl.inWhite - 2)}
                  value={curLvl.inBlack}
                  onChange={(e) =>
                    setLevels((p) => ({
                      ...p,
                      [lvlChannel]: { ...p[lvlChannel], inBlack: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-[#0A84FF]"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className={T.textSecondary}>Midtone Gamma</span>
                  <span className="font-mono font-semibold">{curLvl.gamma.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={3.0}
                  step={0.05}
                  value={curLvl.gamma}
                  onChange={(e) =>
                    setLevels((p) => ({
                      ...p,
                      [lvlChannel]: { ...p[lvlChannel], gamma: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-[#0A84FF]"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className={T.textSecondary}>Input White</span>
                  <span className="font-mono font-semibold">{curLvl.inWhite}</span>
                </div>
                <input
                  type="range"
                  min={Math.min(254, curLvl.inBlack + 2)}
                  max={255}
                  value={curLvl.inWhite}
                  onChange={(e) =>
                    setLevels((p) => ({
                      ...p,
                      [lvlChannel]: { ...p[lvlChannel], inWhite: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-[#0A84FF]"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <label className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className={T.textSecondary}>Output Black</span>
                  <span className="font-mono font-semibold">{curLvl.outBlack}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={255}
                  value={curLvl.outBlack}
                  onChange={(e) =>
                    setLevels((p) => ({
                      ...p,
                      [lvlChannel]: { ...p[lvlChannel], outBlack: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-[#0A84FF]"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className={T.textSecondary}>Output White</span>
                  <span className="font-mono font-semibold">{curLvl.outWhite}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={255}
                  value={curLvl.outWhite}
                  onChange={(e) =>
                    setLevels((p) => ({
                      ...p,
                      [lvlChannel]: { ...p[lvlChannel], outWhite: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-[#0A84FF]"
                />
              </label>
            </div>
          </div>
        )}

        {/* 2. INTERACTIVE CURVES CONTROLS */}
        {kind === 'curves' && (
          <div className="grid grid-cols-1 sm:grid-cols-[220px_1fr] gap-4 items-start">
            <div className={`relative rounded-[10px] border p-2 ${T.card}`}>
              <svg
                ref={svgCurveRef}
                viewBox="0 0 255 255"
                onPointerDown={handleCurvePointerDown}
                onPointerMove={handleCurvePointerMove}
                onPointerUp={() => setDraggingPointIdx(null)}
                className="w-full aspect-square cursor-crosshair select-none touch-none block"
              >
                {/* Grid */}
                {[64, 128, 192].map((g) => (
                  <React.Fragment key={g}>
                    <line x1={g} y1={0} x2={g} y2={255} stroke="currentColor" strokeOpacity={0.14} strokeWidth={1} />
                    <line x1={0} y1={g} x2={255} y2={g} stroke="currentColor" strokeOpacity={0.14} strokeWidth={1} />
                  </React.Fragment>
                ))}
                {/* Diagonal reference */}
                <line x1={0} y1={255} x2={255} y2={0} stroke="currentColor" strokeOpacity={0.22} strokeDasharray="4 4" />
                {/* Histogram silhouette */}
                {sourceBins &&
                  sourceBins.map((v, idx) => (
                    <rect
                      key={idx}
                      x={idx * 4}
                      y={255 - v * 210}
                      width={4}
                      height={v * 210}
                      fill="currentColor"
                      opacity={0.12}
                    />
                  ))}
                {/* Spline Curve */}
                <path
                  d={curveSvgPath}
                  fill="none"
                  stroke={
                    curveChannel === 'r'
                      ? '#EF4444'
                      : curveChannel === 'g'
                      ? '#22C55E'
                      : curveChannel === 'b'
                      ? '#3B82F6'
                      : '#0A84FF'
                  }
                  strokeWidth={2.5}
                />
                {/* Control Points */}
                {activeCurvePts.map((pt, idx) => (
                  <circle
                    key={`${pt.x}_${pt.y}_${idx}`}
                    cx={pt.x}
                    cy={255 - pt.y}
                    r={6}
                    fill="#FFFFFF"
                    stroke="#0A84FF"
                    strokeWidth={2.5}
                    className="cursor-grab"
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (idx === 0 || idx === activeCurvePts.length - 1) return;
                      setCurves((prev) => ({
                        ...prev,
                        [curveChannel]: prev[curveChannel].filter((_, i) => i !== idx),
                      }));
                    }}
                  />
                ))}
              </svg>
            </div>

            <div className="space-y-3">
              <div>
                <span className={`text-[11px] font-medium block mb-1.5 ${T.textSecondary}`}>Channel</span>
                <div className={`grid grid-cols-4 p-0.5 rounded-[7px] border ${T.tabContainer}`}>
                  {(['rgb', 'r', 'g', 'b'] as ChannelKey[]).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setCurveChannel(ch)}
                      className={`h-7 rounded-[5px] text-[11px] font-semibold uppercase cursor-pointer ${
                        curveChannel === ch ? T.tabActive : T.tabInactive
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className={`text-[11px] font-medium block mb-1.5 ${T.textSecondary}`}>Curve Presets</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {CURVE_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() =>
                        setCurves({
                          rgb: p.rgb.map((pt) => ({ ...pt })),
                          r: (p.r || [{ x: 0, y: 0 }, { x: 255, y: 255 }]).map((pt) => ({ ...pt })),
                          g: [{ x: 0, y: 0 }, { x: 255, y: 255 }],
                          b: (p.b || [{ x: 0, y: 0 }, { x: 255, y: 255 }]).map((pt) => ({ ...pt })),
                        })
                      }
                      className={`h-7.5 px-2 rounded-[6px] border text-[11px] font-medium cursor-pointer ${T.btnSecondary}`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <p className={`text-[11px] ${T.textMuted}`}>
                Tip: Drag curve points smoothly to sculpt contrast. Double-click any interior point to delete it.
              </p>
            </div>
          </div>
        )}

        {/* 3. COLOR BALANCE CONTROLS */}
        {kind === 'colorBalance' && (
          <div className="space-y-3">
            <div className={`grid grid-cols-3 p-0.5 rounded-[8px] border ${T.tabContainer}`}>
              {(['shadows', 'midtones', 'highlights'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setCbTone(t)}
                  className={`h-7 rounded-[6px] text-xs font-semibold capitalize cursor-pointer ${
                    cbTone === t ? T.tabActive : T.tabInactive
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            {(
              [
                { idx: 0, left: 'Cyan', right: 'Red', grad: 'linear-gradient(90deg, #06B6D4, #94A3B8, #EF4444)' },
                { idx: 1, left: 'Magenta', right: 'Green', grad: 'linear-gradient(90deg, #D946EF, #94A3B8, #22C55E)' },
                { idx: 2, left: 'Yellow', right: 'Blue', grad: 'linear-gradient(90deg, #EAB308, #94A3B8, #3B82F6)' },
              ] as const
            ).map((row) => (
              <div key={row.left} className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className={T.textSecondary}>{row.left}</span>
                  <span className="font-mono font-semibold">{colorBalance[cbTone][row.idx]}</span>
                  <span className={T.textSecondary}>{row.right}</span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden mb-1" style={{ background: row.grad }} />
                <input
                  type="range"
                  min={-100}
                  max={100}
                  value={colorBalance[cbTone][row.idx]}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setColorBalance((prev) => {
                      const next = [...prev[cbTone]] as [number, number, number];
                      next[row.idx] = val;
                      return { ...prev, [cbTone]: next };
                    });
                  }}
                  className="w-full accent-[#0A84FF]"
                />
              </div>
            ))}
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={colorBalance.preserveLuminosity}
                onChange={(e) =>
                  setColorBalance((p) => ({ ...p, preserveLuminosity: e.target.checked }))
                }
                className="accent-[#0A84FF]"
              />
              <span>Preserve Luminosity</span>
            </label>
          </div>
        )}

        {/* 4. HUE / SATURATION / VIBRANCE */}
        {kind === 'hsl' && (
          <div className="space-y-2.5">
            {(
              [
                { key: 'hue', label: 'Hue', min: -180, max: 180, unit: '°' },
                { key: 'saturation', label: 'Saturation', min: -100, max: 100, unit: '%' },
                { key: 'vibrance', label: 'Smart Vibrance', min: -100, max: 100, unit: '%' },
                { key: 'lightness', label: 'Lightness', min: -100, max: 100, unit: '%' },
              ] as const
            ).map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className={T.textSecondary}>{s.label}</span>
                  <span className="font-mono font-semibold">
                    {hsl[s.key]}
                    {s.unit}
                  </span>
                </div>
                <input
                  type="range"
                  min={s.min}
                  max={s.max}
                  value={hsl[s.key]}
                  onChange={(e) => setHsl((p) => ({ ...p, [s.key]: Number(e.target.value) }))}
                  className="w-full accent-[#0A84FF]"
                />
              </div>
            ))}
            <label className="flex items-center gap-2 text-xs cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={hsl.colorize}
                onChange={(e) => setHsl((p) => ({ ...p, colorize: e.target.checked }))}
                className="accent-[#0A84FF]"
              />
              <span>Colorize (Monotone Tint)</span>
            </label>
          </div>
        )}

        {/* 5. SHADOWS & HIGHLIGHTS */}
        {kind === 'shadowsHighlights' && (
          <div className="space-y-3">
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className={T.textSecondary}>Recover Shadows</span>
                <span className="font-mono font-semibold">{shShadows}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={shShadows}
                onChange={(e) => setShShadows(Number(e.target.value))}
                className="w-full accent-[#0A84FF]"
              />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className={T.textSecondary}>Tame Highlights</span>
                <span className="font-mono font-semibold">{shHighlights}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={shHighlights}
                onChange={(e) => setShHighlights(Number(e.target.value))}
                className="w-full accent-[#0A84FF]"
              />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className={T.textSecondary}>Midtone Contrast</span>
                <span className="font-mono font-semibold">{shContrast}</span>
              </div>
              <input
                type="range"
                min={-50}
                max={50}
                value={shContrast}
                onChange={(e) => setShContrast(Number(e.target.value))}
                className="w-full accent-[#0A84FF]"
              />
            </div>
          </div>
        )}

        {/* 6. B&W CHANNEL MIXER */}
        {kind === 'bwMixer' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-x-4 gap-y-2">
              {(
                [
                  { key: 'reds', label: 'Reds', color: '#EF4444' },
                  { key: 'yellows', label: 'Yellows', color: '#EAB308' },
                  { key: 'greens', label: 'Greens', color: '#22C55E' },
                  { key: 'cyans', label: 'Cyans', color: '#06B6D4' },
                  { key: 'blues', label: 'Blues', color: '#3B82F6' },
                  { key: 'magentas', label: 'Magentas', color: '#D946EF' },
                ] as const
              ).map((c) => (
                <div key={c.key} className="space-y-0.5">
                  <div className="flex justify-between text-[11px]">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                      {c.label}
                    </span>
                    <span className="font-mono font-semibold">{bwMixer[c.key]}%</span>
                  </div>
                  <input
                    type="range"
                    min={-100}
                    max={200}
                    value={bwMixer[c.key]}
                    onChange={(e) => setBwMixer((p) => ({ ...p, [c.key]: Number(e.target.value) }))}
                    className="w-full accent-[#0A84FF]"
                  />
                </div>
              ))}
            </div>
            <div className="flex items-center gap-3 pt-1">
              <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={bwMixer.tintEnabled}
                  onChange={(e) => setBwMixer((p) => ({ ...p, tintEnabled: e.target.checked }))}
                  className="accent-[#0A84FF]"
                />
                <span>Duotone Tint</span>
              </label>
              {bwMixer.tintEnabled && (
                <>
                  <input
                    type="color"
                    value={bwMixer.tintColor}
                    onChange={(e) => setBwMixer((p) => ({ ...p, tintColor: e.target.value }))}
                    className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent"
                  />
                  <input
                    type="range"
                    min={5}
                    max={100}
                    value={bwMixer.tintStrength}
                    onChange={(e) => setBwMixer((p) => ({ ...p, tintStrength: Number(e.target.value) }))}
                    className="flex-1 accent-[#0A84FF]"
                  />
                </>
              )}
            </div>
          </div>
        )}

        {/* 7. GRADIENT MAP */}
        {kind === 'gradientMap' && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-1.5">
              {GRADIENT_MAP_PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => {
                    setGmShadow(p.s);
                    setGmMid(p.m);
                    setGmHighlight(p.h);
                  }}
                  className={`p-1.5 rounded-[7px] border text-left cursor-pointer ${T.btnSecondary}`}
                >
                  <div
                    className="h-3 rounded-[4px] mb-1"
                    style={{ background: `linear-gradient(90deg, ${p.s}, ${p.m}, ${p.h})` }}
                  />
                  <div className="text-[10px] font-semibold truncate">{p.name}</div>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="color"
                  value={gmShadow}
                  onChange={(e) => setGmShadow(e.target.value)}
                  className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                />
                <span>Shadows</span>
              </label>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="color"
                  value={gmMid}
                  onChange={(e) => setGmMid(e.target.value)}
                  className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                />
                <span>Midtones</span>
              </label>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="color"
                  value={gmHighlight}
                  onChange={(e) => setGmHighlight(e.target.value)}
                  className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                />
                <span>Highlights</span>
              </label>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className={T.textSecondary}>Blend Opacity</span>
                <span className="font-mono font-semibold">{gmOpacity}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={gmOpacity}
                onChange={(e) => setGmOpacity(Number(e.target.value))}
                className="w-full accent-[#0A84FF]"
              />
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={resetAll}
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
                onApply(meta[kind].title.replace(/\s*\([^)]*\)/, ''), applyCurrent);
                onClose();
              }}
              className={`h-9 px-4 rounded-[8px] border text-xs font-semibold cursor-pointer ${T.btnPrimary}`}
            >
              Apply Adjustment
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ========================================================================== */
/* LAYER STYLES (fx) NON-DESTRUCTIVE BLENDING OPTIONS DIALOG                  */
/* ========================================================================== */

interface LayerStylesDialogProps {
  open: boolean;
  layerName: string;
  initialStyles?: LayerStyles;
  T: StudioThemeTokens;
  onClose: () => void;
  onLiveChange: (styles: LayerStyles) => void;
  onCommit: (styles: LayerStyles) => void;
}

export const LayerStylesDialog: React.FC<LayerStylesDialogProps> = ({
  open,
  layerName,
  initialStyles,
  T,
  onClose,
  onLiveChange,
  onCommit,
}) => {
  const [draft, setDraft] = useState<LayerStyles>(() => cloneLayerStyles(initialStyles) || cloneLayerStyles(DEFAULT_LAYER_STYLES)!);
  const [activeEffect, setActiveEffect] = useState<keyof LayerStyles>('dropShadow');
  const origRef = useRef<LayerStyles>(cloneLayerStyles(initialStyles) || cloneLayerStyles(DEFAULT_LAYER_STYLES)!);

  useEffect(() => {
    if (open) {
      const start = cloneLayerStyles(initialStyles) || cloneLayerStyles(DEFAULT_LAYER_STYLES)!;
      origRef.current = cloneLayerStyles(start)!;
      setDraft(start);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const updateDraft = (updater: (prev: LayerStyles) => LayerStyles) => {
    setDraft((prev) => {
      const next = updater(prev);
      onLiveChange(next);
      return next;
    });
  };

  const handleCancel = () => {
    onLiveChange(origRef.current);
    onClose();
  };

  const effectTabs: { key: keyof LayerStyles; label: string }[] = [
    { key: 'dropShadow', label: 'Drop Shadow' },
    { key: 'innerShadow', label: 'Inner Shadow' },
    { key: 'outerGlow', label: 'Outer Glow' },
    { key: 'innerGlow', label: 'Inner Glow' },
    { key: 'bevelEmboss', label: 'Bevel & Emboss' },
    { key: 'stroke', label: 'Stroke' },
    { key: 'colorOverlay', label: 'Color Overlay' },
    { key: 'gradientOverlay', label: 'Gradient Overlay' },
    { key: 'patternOverlay', label: 'Pattern Overlay' },
  ];

  return (
    <div
      className={`fixed inset-0 z-[140] flex items-center justify-center p-4 ${T.modalOverlay}`}
      onClick={handleCancel}
    >
      <div
        className={`w-full max-w-xl rounded-xl border p-5 space-y-4 ${T.modalPanel}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#0A84FF]" />
            <div>
              <h3 className="text-sm font-bold">Layer Styles (fx)</h3>
              <p className={`text-[11px] ${T.textMuted}`}>
                Live non-destructive effects on "{layerName}"
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            className={`w-7 h-7 rounded flex items-center justify-center cursor-pointer ${T.btnGhost}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-4">
          {/* Effect Checklist Sidebar */}
          <div className="space-y-1.5">
            {effectTabs.map((item) => {
              const isEnabled = draft[item.key].enabled;
              const isSelected = activeEffect === item.key;
              return (
                <div
                  key={item.key}
                  onClick={() => setActiveEffect(item.key)}
                  className={`px-2.5 py-2 rounded-[8px] border flex items-center gap-2 cursor-pointer transition-colors ${
                    isSelected ? T.layerActive : T.layerRow
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isEnabled}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setActiveEffect(item.key);
                      updateDraft((p) => ({
                        ...p,
                        [item.key]: { ...p[item.key], enabled: checked },
                      }));
                    }}
                    className="accent-[#0A84FF] cursor-pointer"
                  />
                  <span className="text-xs font-semibold truncate">{item.label}</span>
                </div>
              );
            })}
          </div>

          {/* Active Effect Sliders */}
          <div className={`rounded-[10px] border p-3.5 space-y-3 ${T.card}`}>
            {activeEffect === 'dropShadow' && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">Drop Shadow</span>
                  <input
                    type="color"
                    value={draft.dropShadow.color}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        dropShadow: { ...p.dropShadow, enabled: true, color: e.target.value },
                      }))
                    }
                    className="w-8 h-6 rounded border-0 cursor-pointer bg-transparent"
                  />
                </div>
                {(
                  [
                    { k: 'opacity', label: 'Opacity', min: 5, max: 100, unit: '%' },
                    { k: 'offsetX', label: 'Offset X', min: -80, max: 80, unit: 'px' },
                    { k: 'offsetY', label: 'Offset Y', min: -80, max: 80, unit: 'px' },
                    { k: 'blur', label: 'Blur Radius', min: 0, max: 64, unit: 'px' },
                  ] as const
                ).map((row) => (
                  <label key={row.k} className="block space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className={T.textSecondary}>{row.label}</span>
                      <span className="font-mono font-semibold">
                        {draft.dropShadow[row.k]}
                        {row.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={row.min}
                      max={row.max}
                      value={draft.dropShadow[row.k]}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          dropShadow: { ...p.dropShadow, enabled: true, [row.k]: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-[#0A84FF]"
                    />
                  </label>
                ))}
              </>
            )}

            {activeEffect === 'outerGlow' && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">Outer Glow</span>
                  <input
                    type="color"
                    value={draft.outerGlow.color}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        outerGlow: { ...p.outerGlow, enabled: true, color: e.target.value },
                      }))
                    }
                    className="w-8 h-6 rounded border-0 cursor-pointer bg-transparent"
                  />
                </div>
                {(
                  [
                    { k: 'opacity', label: 'Opacity', min: 5, max: 100, unit: '%' },
                    { k: 'blur', label: 'Glow Spread', min: 2, max: 72, unit: 'px' },
                  ] as const
                ).map((row) => (
                  <label key={row.k} className="block space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className={T.textSecondary}>{row.label}</span>
                      <span className="font-mono font-semibold">
                        {draft.outerGlow[row.k]}
                        {row.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={row.min}
                      max={row.max}
                      value={draft.outerGlow[row.k]}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          outerGlow: { ...p.outerGlow, enabled: true, [row.k]: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-[#0A84FF]"
                    />
                  </label>
                ))}
              </>
            )}

            {activeEffect === 'stroke' && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">Outer Stroke</span>
                  <input
                    type="color"
                    value={draft.stroke.color}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        stroke: { ...p.stroke, enabled: true, color: e.target.value },
                      }))
                    }
                    className="w-8 h-6 rounded border-0 cursor-pointer bg-transparent"
                  />
                </div>
                {(
                  [
                    { k: 'width', label: 'Stroke Size', min: 1, max: 36, unit: 'px' },
                    { k: 'opacity', label: 'Opacity', min: 5, max: 100, unit: '%' },
                  ] as const
                ).map((row) => (
                  <label key={row.k} className="block space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className={T.textSecondary}>{row.label}</span>
                      <span className="font-mono font-semibold">
                        {draft.stroke[row.k]}
                        {row.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={row.min}
                      max={row.max}
                      value={draft.stroke[row.k]}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          stroke: { ...p.stroke, enabled: true, [row.k]: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-[#0A84FF]"
                    />
                  </label>
                ))}
              </>
            )}

            {activeEffect === 'colorOverlay' && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">Color Overlay</span>
                  <input
                    type="color"
                    value={draft.colorOverlay.color}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        colorOverlay: { ...p.colorOverlay, enabled: true, color: e.target.value },
                      }))
                    }
                    className="w-8 h-6 rounded border-0 cursor-pointer bg-transparent"
                  />
                </div>
                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className={T.textSecondary}>Opacity</span>
                    <span className="font-mono font-semibold">{draft.colorOverlay.opacity}%</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    value={draft.colorOverlay.opacity}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        colorOverlay: { ...p.colorOverlay, enabled: true, opacity: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[#0A84FF]"
                  />
                </label>
              </>
            )}

            {activeEffect === 'innerShadow' && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">Inner Shadow</span>
                  <input
                    type="color"
                    value={draft.innerShadow.color}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        innerShadow: { ...p.innerShadow, enabled: true, color: e.target.value },
                      }))
                    }
                    className="w-8 h-6 rounded border-0 cursor-pointer bg-transparent"
                  />
                </div>
                {(
                  [
                    { k: 'opacity', label: 'Opacity', min: 5, max: 100, unit: '%' },
                    { k: 'offsetX', label: 'Offset X', min: -60, max: 60, unit: 'px' },
                    { k: 'offsetY', label: 'Offset Y', min: -60, max: 60, unit: 'px' },
                    { k: 'blur', label: 'Blur Radius', min: 0, max: 48, unit: 'px' },
                  ] as const
                ).map((row) => (
                  <label key={row.k} className="block space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className={T.textSecondary}>{row.label}</span>
                      <span className="font-mono tabular-nums font-semibold">
                        {draft.innerShadow[row.k]}
                        {row.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={row.min}
                      max={row.max}
                      value={draft.innerShadow[row.k]}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          innerShadow: { ...p.innerShadow, enabled: true, [row.k]: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-[#0A84FF]"
                    />
                  </label>
                ))}
              </>
            )}

            {activeEffect === 'innerGlow' && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">Inner Glow</span>
                  <input
                    type="color"
                    value={draft.innerGlow.color}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        innerGlow: { ...p.innerGlow, enabled: true, color: e.target.value },
                      }))
                    }
                    className="w-8 h-6 rounded border-0 cursor-pointer bg-transparent"
                  />
                </div>
                {(
                  [
                    { k: 'opacity', label: 'Opacity', min: 5, max: 100, unit: '%' },
                    { k: 'blur', label: 'Glow Size', min: 2, max: 56, unit: 'px' },
                  ] as const
                ).map((row) => (
                  <label key={row.k} className="block space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className={T.textSecondary}>{row.label}</span>
                      <span className="font-mono tabular-nums font-semibold">
                        {draft.innerGlow[row.k]}
                        {row.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={row.min}
                      max={row.max}
                      value={draft.innerGlow[row.k]}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          innerGlow: { ...p.innerGlow, enabled: true, [row.k]: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-[#0A84FF]"
                    />
                  </label>
                ))}
              </>
            )}

            {activeEffect === 'bevelEmboss' && (
              <>
                <span className="text-xs font-bold block">Bevel &amp; Emboss</span>
                {(
                  [
                    { k: 'depth', label: 'Bevel Depth', min: 1, max: 24, unit: 'px' },
                    { k: 'angle', label: 'Light Angle', min: 0, max: 360, unit: '°' },
                    { k: 'highlightOpacity', label: 'Highlight Opacity', min: 0, max: 100, unit: '%' },
                    { k: 'shadowOpacity', label: 'Shadow Opacity', min: 0, max: 100, unit: '%' },
                  ] as const
                ).map((row) => (
                  <label key={row.k} className="block space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className={T.textSecondary}>{row.label}</span>
                      <span className="font-mono tabular-nums font-semibold">
                        {draft.bevelEmboss[row.k]}
                        {row.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={row.min}
                      max={row.max}
                      value={draft.bevelEmboss[row.k]}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          bevelEmboss: { ...p.bevelEmboss, enabled: true, [row.k]: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-[#0A84FF]"
                    />
                  </label>
                ))}
              </>
            )}

            {activeEffect === 'gradientOverlay' && (
              <>
                <span className="text-xs font-bold block">Gradient Overlay</span>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-1.5 text-xs">
                    <input
                      type="color"
                      value={draft.gradientOverlay.startColor}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          gradientOverlay: { ...p.gradientOverlay, enabled: true, startColor: e.target.value },
                        }))
                      }
                      className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                    />
                    <span>Start</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-xs">
                    <input
                      type="color"
                      value={draft.gradientOverlay.endColor}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          gradientOverlay: { ...p.gradientOverlay, enabled: true, endColor: e.target.value },
                        }))
                      }
                      className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                    />
                    <span>End</span>
                  </label>
                </div>
                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className={T.textSecondary}>Angle</span>
                    <span className="font-mono tabular-nums font-semibold">{draft.gradientOverlay.angle}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={draft.gradientOverlay.angle}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        gradientOverlay: { ...p.gradientOverlay, enabled: true, angle: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[#0A84FF]"
                  />
                </label>
                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className={T.textSecondary}>Opacity</span>
                    <span className="font-mono tabular-nums font-semibold">{draft.gradientOverlay.opacity}%</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    value={draft.gradientOverlay.opacity}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        gradientOverlay: { ...p.gradientOverlay, enabled: true, opacity: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[#0A84FF]"
                  />
                </label>
              </>
            )}

            {activeEffect === 'patternOverlay' && (
              <>
                <span className="text-xs font-bold block">Pattern Overlay</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'diagonal', label: 'Diagonal' },
                      { id: 'dots', label: 'Halftone Dots' },
                      { id: 'grid', label: 'Blueprint Grid' },
                      { id: 'checker', label: 'Checker' },
                      { id: 'weave', label: 'Carbon Weave' },
                    ] as const
                  ).map((pat) => (
                    <button
                      key={pat.id}
                      type="button"
                      onClick={() =>
                        updateDraft((p) => ({
                          ...p,
                          patternOverlay: { ...p.patternOverlay, enabled: true, pattern: pat.id },
                        }))
                      }
                      className={`h-8 px-2 rounded-[7px] border text-[11px] font-semibold cursor-pointer ${
                        draft.patternOverlay.pattern === pat.id ? T.btnActive : T.btnSecondary
                      }`}
                    >
                      {pat.label}
                    </button>
                  ))}
                </div>
                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className={T.textSecondary}>Pattern Scale</span>
                    <span className="font-mono tabular-nums font-semibold">{draft.patternOverlay.scale}px</span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={72}
                    value={draft.patternOverlay.scale}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        patternOverlay: { ...p.patternOverlay, enabled: true, scale: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[#0A84FF]"
                  />
                </label>
                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className={T.textSecondary}>Opacity</span>
                    <span className="font-mono tabular-nums font-semibold">{draft.patternOverlay.opacity}%</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    value={draft.patternOverlay.opacity}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        patternOverlay: { ...p.patternOverlay, enabled: true, opacity: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[#0A84FF]"
                  />
                </label>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => updateDraft(() => cloneLayerStyles(DEFAULT_LAYER_STYLES)!)}
            className={`h-9 px-3 rounded-[8px] border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${T.btnSecondary}`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear All fx
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCancel}
              className={`h-9 px-4 rounded-[8px] border text-xs font-semibold cursor-pointer ${T.btnSecondary}`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onCommit(draft);
                onClose();
              }}
              className={`h-9 px-4 rounded-[8px] border text-xs font-semibold cursor-pointer ${T.btnPrimary}`}
            >
              OK
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
