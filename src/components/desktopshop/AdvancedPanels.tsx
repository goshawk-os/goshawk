import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  ArrowLeftRight,
  Eye,
  EyeOff,
  Play,
  Circle,
  Square,
  PenTool,
  PaintBucket,
  Sparkles,
  Download,
  Copy,
  Check,
  Pipette,
  Layers,
} from 'lucide-react';
import { StudioThemeTokens } from './themeTokens';
import {
  ChannelVisibility,
  DesktopShopLayer,
  GradientStop,
  SelectionRect,
  StudioMacro,
  VectorPath,
} from './types';
import { selectColorRange } from './proEngine';
import { createOffscreenCanvas, exportDocumentToPsdBlob } from './engine';

/* ========================================================================== */
/* COLOR CONVERSION HELPERS                                                   */
/* ========================================================================== */

function hexToRgbTuple(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  const full = c.length === 3 ? c.split('').map((ch) => ch + ch).join('') : c.padEnd(6, '0');
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ];
}

function rgbToHexStr(r: number, g: number, b: number): string {
  const h = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`.toUpperCase();
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d > 0.0001) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : (d / max) * 100;
  const v = max * 100;
  return [h, s, v];
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const sn = s / 100;
  const vn = v / 100;
  const c = vn * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = vn - c;
  let r = 0,
    g = 0,
    b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

/* ========================================================================== */
/* 1. INTERACTIVE HSV COLOR SPECTRUM PICKER                                   */
/* ========================================================================== */

interface HsvColorWheelPickerProps {
  fgColor: string;
  onSelectFg: (hex: string) => void;
  T: StudioThemeTokens;
}

export const HsvColorWheelPicker: React.FC<HsvColorWheelPickerProps> = ({
  fgColor,
  onSelectFg,
  T,
}) => {
  const svCanvasRef = useRef<HTMLCanvasElement>(null);
  const draggingRef = useRef(false);

  const [r0, g0, b0] = hexToRgbTuple(fgColor);
  const [hInit, sInit, vInit] = rgbToHsv(r0, g0, b0);
  const [hue, setHue] = useState(hInit);
  const [sat, setSat] = useState(sInit);
  const [val, setVal] = useState(vInit);
  const [hexDraft, setHexDraft] = useState(fgColor.toUpperCase());

  useEffect(() => {
    const [r, g, b] = hexToRgbTuple(fgColor);
    const [nh, ns, nv] = rgbToHsv(r, g, b);
    if (ns > 1) setHue(nh);
    setSat(ns);
    setVal(nv);
    setHexDraft(fgColor.toUpperCase());
  }, [fgColor]);

  useEffect(() => {
    const canvas = svCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const [hr, hg, hb] = hsvToRgb(hue, 100, 100);
    ctx.fillStyle = `rgb(${hr},${hg},${hb})`;
    ctx.fillRect(0, 0, w, h);

    const whiteGrad = ctx.createLinearGradient(0, 0, w, 0);
    whiteGrad.addColorStop(0, 'rgba(255,255,255,1)');
    whiteGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = whiteGrad;
    ctx.fillRect(0, 0, w, h);

    const blackGrad = ctx.createLinearGradient(0, 0, 0, h);
    blackGrad.addColorStop(0, 'rgba(0,0,0,0)');
    blackGrad.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = blackGrad;
    ctx.fillRect(0, 0, w, h);
  }, [hue]);

  const emitHsv = (nh: number, ns: number, nv: number) => {
    setHue(nh);
    setSat(ns);
    setVal(nv);
    const [r, g, b] = hsvToRgb(nh, ns, nv);
    const hx = rgbToHexStr(r, g, b);
    setHexDraft(hx);
    onSelectFg(hx);
  };

  const pickSvFromEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const u = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const v = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
    emitHsv(hue, u * 100, (1 - v) * 100);
  };

  const [cr, cg, cb] = hsvToRgb(hue, sat, val);

  return (
    <div className={`rounded-[10px] border p-2.5 space-y-2.5 ${T.card}`}>
      <div className="flex items-center justify-between">
        <span className={`text-[11px] font-bold uppercase tracking-wider ${T.textSecondary}`}>
          Color Spectrum
        </span>
        <span className={`text-[10px] font-mono tabular-nums ${T.textMuted}`}>
          {Math.round(hue)}° · {Math.round(sat)}% · {Math.round(val)}%
        </span>
      </div>

      {/* 2D Saturation/Value Picker */}
      <div className="relative rounded-[7px] overflow-hidden border border-black/30 select-none">
        <canvas
          ref={svCanvasRef}
          width={240}
          height={128}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            draggingRef.current = true;
            pickSvFromEvent(e);
          }}
          onPointerMove={(e) => {
            if (draggingRef.current) pickSvFromEvent(e);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          className="w-full h-[128px] block cursor-crosshair touch-none"
        />
        <div
          className="pointer-events-none absolute w-3.5 h-3.5 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.85)] -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${sat}%`,
            top: `${100 - val}%`,
          }}
        />
      </div>

      {/* Hue Slider */}
      <div className="space-y-1">
        <input
          type="range"
          min={0}
          max={359}
          value={Math.round(hue)}
          onChange={(e) => emitHsv(Number(e.target.value), sat, val)}
          className="w-full h-3 rounded-full appearance-none cursor-pointer"
          style={{
            background:
              'linear-gradient(to right, #FF0000 0%, #FFFF00 17%, #00FF00 33%, #00FFFF 50%, #0000FF 67%, #FF00FF 83%, #FF0000 100%)',
          }}
        />
      </div>

      {/* Hex + RGB Quick Inputs */}
      <div className="grid grid-cols-[1fr_44px_44px_44px] gap-1 items-center">
        <input
          type="text"
          value={hexDraft}
          onChange={(e) => {
            const v = e.target.value;
            setHexDraft(v);
            if (/^#[0-9A-Fa-f]{6}$/.test(v)) {
              onSelectFg(v.toUpperCase());
            }
          }}
          className={`h-7 px-2 rounded-[6px] border text-[11px] font-mono tabular-nums ${T.input}`}
          title="Hex Color"
        />
        {[
          { lbl: 'R', v: cr, set: (nv: number) => onSelectFg(rgbToHexStr(nv, cg, cb)) },
          { lbl: 'G', v: cg, set: (nv: number) => onSelectFg(rgbToHexStr(cr, nv, cb)) },
          { lbl: 'B', v: cb, set: (nv: number) => onSelectFg(rgbToHexStr(cr, cg, nv)) },
        ].map((ch) => (
          <input
            key={ch.lbl}
            type="number"
            min={0}
            max={255}
            value={ch.v}
            onChange={(e) => ch.set(Math.max(0, Math.min(255, Number(e.target.value) || 0)))}
            className={`h-7 px-1 text-center rounded-[6px] border text-[11px] font-mono tabular-nums ${T.input}`}
            title={`${ch.lbl} Channel`}
          />
        ))}
      </div>
    </div>
  );
};

/* ========================================================================== */
/* 2. MULTI-STOP GRADIENT EDITOR PANEL                                        */
/* ========================================================================== */

const GRADIENT_PRESETS: { name: string; stops: GradientStop[] }[] = [
  {
    name: 'Ocean',
    stops: [
      { id: 'o1', offset: 0, color: '#0284C7' },
      { id: 'o2', offset: 0.5, color: '#06B6D4' },
      { id: 'o3', offset: 1, color: '#0F172A' },
    ],
  },
  {
    name: 'Sunset',
    stops: [
      { id: 's1', offset: 0, color: '#F97316' },
      { id: 's2', offset: 0.5, color: '#EC4899' },
      { id: 's3', offset: 1, color: '#4C1D95' },
    ],
  },
  {
    name: 'Aurora',
    stops: [
      { id: 'a1', offset: 0, color: '#10B981' },
      { id: 'a2', offset: 0.5, color: '#3B82F6' },
      { id: 'a3', offset: 1, color: '#9333EA' },
    ],
  },
  {
    name: 'Cyber',
    stops: [
      { id: 'c1', offset: 0, color: '#00F5D4' },
      { id: 'c2', offset: 0.5, color: '#0A84FF' },
      { id: 'c3', offset: 1, color: '#FF007F' },
    ],
  },
  {
    name: 'Gold',
    stops: [
      { id: 'g1', offset: 0, color: '#FEF08A' },
      { id: 'g2', offset: 0.45, color: '#EAB308' },
      { id: 'g3', offset: 1, color: '#78350F' },
    ],
  },
  {
    name: 'Rose',
    stops: [
      { id: 'r1', offset: 0, color: '#FDA4AF' },
      { id: 'r2', offset: 0.55, color: '#E11D48' },
      { id: 'r3', offset: 1, color: '#4C0519' },
    ],
  },
  {
    name: 'Emerald',
    stops: [
      { id: 'e1', offset: 0, color: '#6EE7B7' },
      { id: 'e2', offset: 0.5, color: '#059669' },
      { id: 'e3', offset: 1, color: '#064E3B' },
    ],
  },
  {
    name: 'Noir',
    stops: [
      { id: 'n1', offset: 0, color: '#FFFFFF' },
      { id: 'n2', offset: 0.5, color: '#64748B' },
      { id: 'n3', offset: 1, color: '#09090B' },
    ],
  },
  {
    name: 'Pastel',
    stops: [
      { id: 'p1', offset: 0, color: '#FDE68A' },
      { id: 'p2', offset: 0.5, color: '#FBCFE8' },
      { id: 'p3', offset: 1, color: '#BFDBFE' },
    ],
  },
  {
    name: 'Thermal',
    stops: [
      { id: 't1', offset: 0, color: '#1E1B4B' },
      { id: 't2', offset: 0.38, color: '#DB2777' },
      { id: 't3', offset: 0.72, color: '#F97316' },
      { id: 't4', offset: 1, color: '#FEF08A' },
    ],
  },
];

export function buildGradientCss(stops: GradientStop[]): string {
  const sorted = [...stops].sort((a, b) => a.offset - b.offset);
  return `linear-gradient(90deg, ${sorted.map((s) => `${s.color} ${Math.round(s.offset * 100)}%`).join(', ')})`;
}

interface GradientEditorPanelProps {
  stops: GradientStop[];
  onChangeStops: (stops: GradientStop[]) => void;
  T: StudioThemeTokens;
}

export const GradientEditorPanel: React.FC<GradientEditorPanelProps> = ({
  stops,
  onChangeStops,
  T,
}) => {
  const [selectedId, setSelectedId] = useState<string>(stops[0]?.id || '');
  const activeStop = stops.find((s) => s.id === selectedId) || stops[0];

  const handleAddStop = () => {
    const newId = `st-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const next: GradientStop = {
      id: newId,
      offset: 0.5,
      color: activeStop?.color || '#0A84FF',
    };
    onChangeStops([...stops, next].sort((a, b) => a.offset - b.offset));
    setSelectedId(newId);
  };

  const handleDeleteStop = () => {
    if (stops.length <= 2 || !activeStop) return;
    const rem = stops.filter((s) => s.id !== activeStop.id);
    onChangeStops(rem);
    setSelectedId(rem[0]?.id || '');
  };

  const handleReverse = () => {
    onChangeStops(
      stops
        .map((s) => ({ ...s, offset: Number((1 - s.offset).toFixed(2)) }))
        .sort((a, b) => a.offset - b.offset)
    );
  };

  return (
    <div className={`rounded-[10px] border p-2.5 space-y-2.5 ${T.card}`}>
      <div className="flex items-center justify-between gap-1">
        <span className={`text-[11px] font-bold uppercase tracking-wider ${T.textSecondary}`}>
          Gradient Editor
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleAddStop}
            className={`h-6 px-1.5 rounded border text-[10px] font-semibold flex items-center gap-0.5 cursor-pointer ${T.btnSecondary}`}
            title="Add Color Stop"
          >
            <Plus className="w-3 h-3" />
            Stop
          </button>
          <button
            type="button"
            onClick={handleReverse}
            className={`h-6 w-6 rounded border flex items-center justify-center cursor-pointer ${T.btnSecondary}`}
            title="Reverse Gradient"
          >
            <ArrowLeftRight className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={handleDeleteStop}
            disabled={stops.length <= 2}
            className={`h-6 w-6 rounded border flex items-center justify-center cursor-pointer disabled:opacity-40 ${T.btnSecondary}`}
            title="Delete Selected Stop"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Gradient Preview Bar + Stop Handles */}
      <div className="relative pt-1 pb-4">
        <div
          className="h-7 rounded-[6px] border border-black/30"
          style={{ background: buildGradientCss(stops) }}
        />
        <div className="relative h-4 mt-1">
          {stops.map((st) => {
            const isSel = activeStop?.id === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setSelectedId(st.id)}
                className={`absolute top-0 -translate-x-1/2 w-3.5 h-3.5 rounded-[3px] border-2 cursor-pointer transition-transform ${
                  isSel ? 'border-[#0A84FF] scale-110 z-10' : 'border-white/90'
                }`}
                style={{ left: `${st.offset * 100}%`, backgroundColor: st.color }}
                title={`Stop ${Math.round(st.offset * 100)}%`}
              />
            );
          })}
        </div>
      </div>

      {/* Active Stop Controls */}
      {activeStop && (
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={activeStop.color}
            onChange={(e) =>
              onChangeStops(
                stops.map((s) => (s.id === activeStop.id ? { ...s, color: e.target.value } : s))
              )
            }
            className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent shrink-0"
          />
          <div className="flex-1 space-y-0.5">
            <div className="flex justify-between text-[10px]">
              <span className={T.textMuted}>Stop Position</span>
              <span className="font-mono tabular-nums font-semibold">
                {Math.round(activeStop.offset * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(activeStop.offset * 100)}
              onChange={(e) =>
                onChangeStops(
                  stops.map((s) =>
                    s.id === activeStop.id ? { ...s, offset: Number(e.target.value) / 100 } : s
                  )
                )
              }
              className="w-full accent-[#0A84FF]"
            />
          </div>
        </div>
      )}

      {/* 10 Designer Presets */}
      <div className="grid grid-cols-5 gap-1">
        {GRADIENT_PRESETS.map((preset) => (
          <button
            key={preset.name}
            type="button"
            onClick={() => {
              const cloned = preset.stops.map((s, idx) => ({
                ...s,
                id: `${preset.name}-${idx}-${Date.now()}`,
              }));
              onChangeStops(cloned);
              setSelectedId(cloned[0].id);
            }}
            className="h-5 rounded-[4px] border border-black/30 cursor-pointer hover:scale-105 transition-transform"
            style={{ background: buildGradientCss(preset.stops) }}
            title={preset.name}
          />
        ))}
      </div>
    </div>
  );
};

/* ========================================================================== */
/* 3. CHANNELS & SAVED VECTOR PATHS PANEL                                     */
/* ========================================================================== */

interface ChannelsPathsPanelProps {
  channels: ChannelVisibility;
  onChangeChannels: (next: ChannelVisibility) => void;
  paths: VectorPath[];
  onStrokePath: (path: VectorPath) => void;
  onFillPath: (path: VectorPath) => void;
  onPathToSelection: (path: VectorPath) => void;
  onDeletePath: (id: string) => void;
  T: StudioThemeTokens;
}

export const ChannelsPathsPanel: React.FC<ChannelsPathsPanelProps> = ({
  channels,
  onChangeChannels,
  paths,
  onStrokePath,
  onFillPath,
  onPathToSelection,
  onDeletePath,
  T,
}) => {
  const allOn = channels.r && channels.g && channels.b;

  const channelRows: { key: 'r' | 'g' | 'b'; label: string; dot: string }[] = [
    { key: 'r', label: 'Red', dot: '#EF4444' },
    { key: 'g', label: 'Green', dot: '#22C55E' },
    { key: 'b', label: 'Blue', dot: '#3B82F6' },
  ];

  return (
    <div className="space-y-3">
      {/* RGB Channels */}
      <div className={`rounded-[10px] border p-2.5 space-y-1.5 ${T.card}`}>
        <div className="flex items-center justify-between">
          <span className={`text-[11px] font-bold uppercase tracking-wider ${T.textSecondary}`}>
            Channels
          </span>
          {!allOn && (
            <button
              type="button"
              onClick={() => onChangeChannels({ r: true, g: true, b: true })}
              className={`text-[10px] font-semibold text-[#0A84FF] hover:underline cursor-pointer`}
            >
              Reset RGB
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onChangeChannels({ r: true, g: true, b: true })}
          className={`w-full px-2 py-1.5 rounded-[7px] border flex items-center justify-between text-xs font-semibold cursor-pointer ${
            allOn ? T.layerActive : T.layerRow
          }`}
        >
          <span className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-gradient-to-tr from-red-500 via-green-400 to-blue-500" />
            RGB Composite
          </span>
          <Eye className="w-3.5 h-3.5 opacity-80" />
        </button>

        {channelRows.map((ch) => {
          const isSolo =
            channels[ch.key] &&
            channelRows.every((o) => o.key === ch.key || !channels[o.key]);
          return (
            <div
              key={ch.key}
              className={`px-2 py-1.5 rounded-[7px] border flex items-center justify-between text-xs ${
                isSolo ? T.layerActive : T.layerRow
              }`}
            >
              <button
                type="button"
                onClick={() =>
                  onChangeChannels({
                    r: ch.key === 'r',
                    g: ch.key === 'g',
                    b: ch.key === 'b',
                  })
                }
                className="flex-1 flex items-center gap-2 text-left cursor-pointer"
                title={`Solo ${ch.label} channel`}
              >
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: ch.dot }} />
                <span className="font-medium">{ch.label}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onChangeChannels({
                    ...channels,
                    [ch.key]: !channels[ch.key],
                  })
                }
                className={`w-6 h-6 rounded flex items-center justify-center cursor-pointer ${T.btnGhost}`}
                title={`Toggle ${ch.label} visibility`}
              >
                {channels[ch.key] ? (
                  <Eye className="w-3.5 h-3.5" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5 opacity-40" />
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Saved Vector Paths */}
      <div className={`rounded-[10px] border p-2.5 space-y-2 ${T.card}`}>
        <div className="flex items-center justify-between">
          <span className={`text-[11px] font-bold uppercase tracking-wider ${T.textSecondary}`}>
            Saved Paths
          </span>
          <span className={`text-[10px] font-mono tabular-nums ${T.textMuted}`}>
            {paths.length}
          </span>
        </div>

        {paths.length === 0 ? (
          <p className={`text-[11px] leading-relaxed ${T.textMuted}`}>
            Use the Pen Tool (P) to draw Bézier curves, then click Save Path to reuse strokes, fills, and selections.
          </p>
        ) : (
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
            {paths.map((p) => (
              <div
                key={p.id}
                className={`p-2 rounded-[7px] border flex items-center justify-between gap-1.5 ${T.layerRow}`}
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold truncate">{p.name}</div>
                  <div className={`text-[10px] font-mono ${T.textMuted}`}>
                    {p.points.length} pts · {p.closed ? 'Closed' : 'Open'}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onStrokePath(p)}
                    className={`w-6 h-6 rounded border flex items-center justify-center cursor-pointer ${T.btnSecondary}`}
                    title="Stroke Path with Brush"
                  >
                    <PenTool className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onFillPath(p)}
                    className={`w-6 h-6 rounded border flex items-center justify-center cursor-pointer ${T.btnSecondary}`}
                    title="Fill Path with Foreground Color"
                  >
                    <PaintBucket className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onPathToSelection(p)}
                    className={`w-6 h-6 rounded border flex items-center justify-center cursor-pointer ${T.btnSecondary}`}
                    title="Load Path as Selection"
                  >
                    <Sparkles className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePath(p.id)}
                    className={`w-6 h-6 rounded border flex items-center justify-center cursor-pointer ${T.btnSecondary}`}
                    title="Delete Path"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/* ========================================================================== */
/* 4. ACTIONS & MACRO RECORDER PANEL                                          */
/* ========================================================================== */

interface ActionsMacroPanelProps {
  macros: StudioMacro[];
  isRecording: boolean;
  recordedCount: number;
  onToggleRecord: () => void;
  onRunMacro: (macro: StudioMacro) => void;
  onDeleteMacro: (id: string) => void;
  T: StudioThemeTokens;
}

export const ActionsMacroPanel: React.FC<ActionsMacroPanelProps> = ({
  macros,
  isRecording,
  recordedCount,
  onToggleRecord,
  onRunMacro,
  onDeleteMacro,
  T,
}) => {
  return (
    <div className={`rounded-[10px] border p-2.5 space-y-2 ${T.card}`}>
      <div className="flex items-center justify-between gap-2">
        <span className={`text-[11px] font-bold uppercase tracking-wider ${T.textSecondary}`}>
          Actions &amp; Macros
        </span>
        <button
          type="button"
          onClick={onToggleRecord}
          className={`h-6 px-2 rounded-[6px] border text-[10px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
            isRecording
              ? 'bg-red-500/20 border-red-500 text-red-400'
              : T.btnSecondary
          }`}
          title={isRecording ? 'Stop & Save Recorded Action' : 'Record New Custom Action'}
        >
          {isRecording ? (
            <>
              <Square className="w-2.5 h-2.5 fill-current" />
              Stop ({recordedCount})
            </>
          ) : (
            <>
              <Circle className="w-2.5 h-2.5 fill-red-500 text-red-500" />
              Record
            </>
          )}
        </button>
      </div>

      {isRecording && (
        <p className="text-[10px] text-red-400">
          Recording filters &amp; adjustments… apply edits, then click Stop to save.
        </p>
      )}

      <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
        {macros.map((macro) => (
          <div
            key={macro.id}
            className={`px-2 py-1.5 rounded-[7px] border flex items-center justify-between gap-1.5 ${T.layerRow}`}
          >
            <div className="min-w-0">
              <div className="text-[11px] font-semibold truncate">{macro.name}</div>
              <div className={`text-[10px] font-mono ${T.textMuted}`}>
                {macro.steps.length} {macro.steps.length === 1 ? 'step' : 'steps'}
                {macro.builtIn ? ' · Pro' : ' · Custom'}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onRunMacro(macro)}
                className={`h-6 px-2 rounded border text-[10px] font-semibold flex items-center gap-1 cursor-pointer ${T.btnPrimary}`}
                title={`Play "${macro.name}"`}
              >
                <Play className="w-2.5 h-2.5 fill-current" />
                Play
              </button>
              {!macro.builtIn && (
                <button
                  type="button"
                  onClick={() => onDeleteMacro(macro.id)}
                  className={`h-6 w-6 rounded border flex items-center justify-center cursor-pointer ${T.btnSecondary}`}
                  title="Delete Action"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ========================================================================== */
/* 5. SELECT -> COLOR RANGE DIALOG                                            */
/* ========================================================================== */

interface ColorRangeDialogProps {
  open: boolean;
  sourceCanvas: HTMLCanvasElement | null;
  initialColor: string;
  T: StudioThemeTokens;
  onClose: () => void;
  onApplySelection: (sel: SelectionRect) => void;
}

export const ColorRangeDialog: React.FC<ColorRangeDialogProps> = ({
  open,
  sourceCanvas,
  initialColor,
  T,
  onClose,
  onApplySelection,
}) => {
  const previewRef = useRef<HTMLCanvasElement>(null);
  const [targetHex, setTargetHex] = useState(initialColor);
  const [fuzziness, setFuzziness] = useState(46);
  const [showMaskOnly, setShowMaskOnly] = useState(true);

  useEffect(() => {
    if (open) setTargetHex(initialColor);
  }, [open, initialColor]);

  useEffect(() => {
    if (!open || !sourceCanvas) return;
    const canvas = previewRef.current;
    if (!canvas) return;
    const maxW = 540;
    const maxH = 320;
    const scale = Math.min(1, maxW / sourceCanvas.width, maxH / sourceCanvas.height);
    const pw = Math.max(80, Math.round(sourceCanvas.width * scale));
    const ph = Math.max(60, Math.round(sourceCanvas.height * scale));
    canvas.width = pw;
    canvas.height = ph;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scaled = createOffscreenCanvas(pw, ph);
    scaled.getContext('2d')?.drawImage(sourceCanvas, 0, 0, pw, ph);

    const sel = selectColorRange(scaled, targetHex, fuzziness);
    if (showMaskOnly) {
      ctx.fillStyle = '#09090B';
      ctx.fillRect(0, 0, pw, ph);
      if (sel?.maskCanvas) {
        ctx.drawImage(sel.maskCanvas, 0, 0);
      }
    } else {
      ctx.drawImage(scaled, 0, 0);
      if (sel?.maskCanvas) {
        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = '#0A84FF';
        const tint = createOffscreenCanvas(pw, ph);
        const tctx = tint.getContext('2d');
        if (tctx) {
          tctx.drawImage(sel.maskCanvas, 0, 0);
          tctx.globalCompositeOperation = 'source-in';
          tctx.fillStyle = '#0A84FF';
          tctx.fillRect(0, 0, pw, ph);
          ctx.drawImage(tint, 0, 0);
        }
        ctx.restore();
      }
    }
  }, [open, sourceCanvas, targetHex, fuzziness, showMaskOnly]);

  if (!open || !sourceCanvas) return null;

  const handleSampleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const u = Math.max(0, Math.min(0.999, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const v = Math.max(0, Math.min(0.999, (e.clientY - rect.top) / Math.max(1, rect.height)));
    const sx = Math.floor(u * sourceCanvas.width);
    const sy = Math.floor(v * sourceCanvas.height);
    const px = sourceCanvas.getContext('2d')?.getImageData(sx, sy, 1, 1).data;
    if (px) {
      setTargetHex(rgbToHexStr(px[0], px[1], px[2]));
    }
  };

  return (
    <div
      className={`fixed inset-0 z-[150] flex items-center justify-center p-4 ${T.modalOverlay}`}
      onClick={onClose}
    >
      <div
        className={`w-full max-w-2xl rounded-xl border p-5 space-y-4 ${T.modalPanel}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Pipette className="w-4 h-4 text-[#0A84FF]" />
            <div>
              <h3 className="text-sm font-bold">Select → Color Range</h3>
              <p className={`text-[11px] ${T.textMuted}`}>
                Click anywhere on the preview to sample a color, then refine Fuzziness
              </p>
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

        <div className={`rounded-[10px] border p-3 flex items-center justify-center ${T.viewport}`}>
          <canvas
            ref={previewRef}
            onClick={handleSampleClick}
            className="max-w-full rounded-[6px] cursor-crosshair shadow-md"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={targetHex}
              onChange={(e) => setTargetHex(e.target.value.toUpperCase())}
              className="w-9 h-9 rounded border-0 cursor-pointer bg-transparent"
            />
            <div>
              <div className="text-xs font-semibold">Sampled Color</div>
              <div className={`text-[11px] font-mono ${T.textMuted}`}>{targetHex}</div>
            </div>
            <label className="ml-auto flex items-center gap-1.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={showMaskOnly}
                onChange={(e) => setShowMaskOnly(e.target.checked)}
                className="accent-[#0A84FF]"
              />
              <span>Mask View</span>
            </label>
          </div>

          <label className="block space-y-1">
            <div className="flex justify-between text-xs">
              <span className={T.textSecondary}>Fuzziness</span>
              <span className="font-mono tabular-nums font-semibold">{fuzziness}</span>
            </div>
            <input
              type="range"
              min={5}
              max={120}
              value={fuzziness}
              onChange={(e) => setFuzziness(Number(e.target.value))}
              className="w-full accent-[#0A84FF]"
            />
          </label>
        </div>

        <div className="flex justify-end gap-2">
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
              const sel = selectColorRange(sourceCanvas, targetHex, fuzziness);
              if (sel) onApplySelection(sel);
              onClose();
            }}
            className={`h-9 px-4 rounded-[8px] border text-xs font-semibold cursor-pointer ${T.btnPrimary}`}
          >
            Create Selection
          </button>
        </div>
      </div>
    </div>
  );
};

/* ========================================================================== */
/* 6. SMART EXPORT ("SAVE FOR WEB & DEVICES") MODAL                           */
/* ========================================================================== */

export type SmartExportFormat = 'png' | 'jpeg' | 'webp' | 'psd' | 'bmp' | 'ico' | 'svg';

function encodeBmpBlob(canvas: HTMLCanvasElement): Blob {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  const data = ctx ? ctx.getImageData(0, 0, w, h).data : new Uint8ClampedArray(w * h * 4);
  const rowSize = w * 4;
  const pixelBytes = rowSize * h;
  const fileSize = 54 + pixelBytes;
  const buf = new ArrayBuffer(fileSize);
  const view = new DataView(buf);
  const u8 = new Uint8Array(buf);

  view.setUint16(0, 0x4d42, true); // 'BM'
  view.setUint32(2, fileSize, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, w, true);
  view.setInt32(22, -h, true); // top-down
  view.setUint16(26, 1, true);
  view.setUint16(28, 32, true);
  view.setUint32(34, pixelBytes, true);

  let off = 54;
  for (let i = 0; i < data.length; i += 4) {
    u8[off++] = data[i + 2]; // B
    u8[off++] = data[i + 1]; // G
    u8[off++] = data[i];     // R
    u8[off++] = data[i + 3]; // A
  }
  return new Blob([buf], { type: 'image/bmp' });
}

async function encodeIcoBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  const icoSize = Math.min(256, Math.max(16, Math.min(canvas.width, canvas.height)));
  const sq = createOffscreenCanvas(icoSize, icoSize);
  sq.getContext('2d')?.drawImage(canvas, 0, 0, icoSize, icoSize);
  const pngBlob = await new Promise<Blob>((resolve) =>
    sq.toBlob((b) => resolve(b || new Blob()), 'image/png')
  );
  const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
  const buf = new ArrayBuffer(22 + pngBytes.length);
  const view = new DataView(buf);
  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true); // ICO
  view.setUint16(4, 1, true); // 1 image
  view.setUint8(6, icoSize >= 256 ? 0 : icoSize);
  view.setUint8(7, icoSize >= 256 ? 0 : icoSize);
  view.setUint16(10, 1, true);
  view.setUint16(12, 32, true);
  view.setUint32(14, pngBytes.length, true);
  view.setUint32(18, 22, true);
  new Uint8Array(buf, 22).set(pngBytes);
  return new Blob([buf], { type: 'image/x-icon' });
}

function encodeSvgBlob(canvas: HTMLCanvasElement): Blob {
  const dataUrl = canvas.toDataURL('image/png');
  const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${canvas.width} ${canvas.height}">\n  <image href="${dataUrl}" width="${canvas.width}" height="${canvas.height}" />\n</svg>`;
  return new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
}

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface SmartExportModalProps {
  open: boolean;
  initialFormat?: SmartExportFormat;
  docTitle: string;
  docWidth: number;
  docHeight: number;
  layers: DesktopShopLayer[];
  getCompositeCanvas: () => HTMLCanvasElement;
  T: StudioThemeTokens;
  onClose: () => void;
  onSaveToGallery?: (blob: Blob, title: string) => void;
}

export const SmartExportModal: React.FC<SmartExportModalProps> = ({
  open,
  initialFormat,
  docTitle,
  docWidth,
  docHeight,
  layers,
  getCompositeCanvas,
  T,
  onClose,
}) => {
  const [format, setFormat] = useState<SmartExportFormat>(initialFormat || 'png');
  const [quality, setQuality] = useState(92);
  const [scalePercent, setScalePercent] = useState(100);
  const [fileName, setFileName] = useState(docTitle || 'mydesktop-studio');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [estimatedSize, setEstimatedSize] = useState<string>('—');
  const [copied, setCopied] = useState(false);

  const outW = Math.max(16, Math.round((docWidth * scalePercent) / 100));
  const outH = Math.max(16, Math.round((docHeight * scalePercent) / 100));

  useEffect(() => {
    if (open) {
      setFileName(docTitle || 'mydesktop-studio');
      if (initialFormat) setFormat(initialFormat);
    }
  }, [open, docTitle, initialFormat]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const comp = getCompositeCanvas();
      const target =
        scalePercent === 100
          ? comp
          : (() => {
              const c = createOffscreenCanvas(outW, outH);
              const ctx = c.getContext('2d');
              if (ctx) {
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(comp, 0, 0, outW, outH);
              }
              return c;
            })();

      let blob: Blob | null = null;
      if (format === 'png') {
        blob = await new Promise((res) => target.toBlob((b) => res(b), 'image/png'));
      } else if (format === 'jpeg') {
        const opaque = createOffscreenCanvas(target.width, target.height);
        const octx = opaque.getContext('2d');
        if (octx) {
          octx.fillStyle = '#FFFFFF';
          octx.fillRect(0, 0, target.width, target.height);
          octx.drawImage(target, 0, 0);
        }
        blob = await new Promise((res) =>
          opaque.toBlob((b) => res(b), 'image/jpeg', quality / 100)
        );
      } else if (format === 'webp') {
        blob = await new Promise((res) =>
          target.toBlob((b) => res(b), 'image/webp', quality / 100)
        );
      } else if (format === 'bmp') {
        blob = encodeBmpBlob(target);
      } else if (format === 'ico') {
        blob = await encodeIcoBlob(target);
      } else if (format === 'svg') {
        blob = encodeSvgBlob(target);
      } else if (format === 'psd') {
        try {
          blob = exportDocumentToPsdBlob(layers, docWidth, docHeight);
        } catch {
          blob = null;
        }
      }

      if (cancelled) return;
      if (blob) {
        setEstimatedSize(formatByteSize(blob.size));
        if (format === 'png' || format === 'jpeg' || format === 'webp') {
          const url = URL.createObjectURL(blob);
          setPreviewUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return url;
          });
        } else {
          setPreviewUrl(target.toDataURL('image/png'));
        }
      }
    }, 90);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, format, quality, scalePercent, outW, outH, layers, docWidth, docHeight, getCompositeCanvas]);

  if (!open) return null;

  const handleDownload = async () => {
    const comp = getCompositeCanvas();
    const target =
      scalePercent === 100
        ? comp
        : (() => {
            const c = createOffscreenCanvas(outW, outH);
            const ctx = c.getContext('2d');
            if (ctx) {
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = 'high';
              ctx.drawImage(comp, 0, 0, outW, outH);
            }
            return c;
          })();

    let blob: Blob | null = null;
    let ext: string = format;
    if (format === 'png') {
      blob = await new Promise((res) => target.toBlob((b) => res(b), 'image/png'));
    } else if (format === 'jpeg') {
      ext = 'jpg';
      const opaque = createOffscreenCanvas(target.width, target.height);
      const octx = opaque.getContext('2d');
      if (octx) {
        octx.fillStyle = '#FFFFFF';
        octx.fillRect(0, 0, target.width, target.height);
        octx.drawImage(target, 0, 0);
      }
      blob = await new Promise((res) =>
        opaque.toBlob((b) => res(b), 'image/jpeg', quality / 100)
      );
    } else if (format === 'webp') {
      blob = await new Promise((res) =>
        target.toBlob((b) => res(b), 'image/webp', quality / 100)
      );
    } else if (format === 'bmp') {
      blob = encodeBmpBlob(target);
    } else if (format === 'ico') {
      blob = await encodeIcoBlob(target);
    } else if (format === 'svg') {
      blob = encodeSvgBlob(target);
    } else if (format === 'psd') {
      blob = exportDocumentToPsdBlob(layers, docWidth, docHeight);
    }

    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileName.trim() || 'mydesktop-studio'}.${ext}`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    onClose();
  };

  const handleCopyPng = async () => {
    try {
      const comp = getCompositeCanvas();
      const blob = await new Promise<Blob | null>((res) => comp.toBlob((b) => res(b), 'image/png'));
      if (blob && navigator.clipboard && 'ClipboardItem' in window) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      // Clipboard API may be restricted in some iframe contexts
    }
  };

  const formats: { id: SmartExportFormat; label: string; desc: string }[] = [
    { id: 'png', label: 'PNG', desc: 'Lossless + Alpha' },
    { id: 'jpeg', label: 'JPG', desc: 'Compact Photo' },
    { id: 'webp', label: 'WebP', desc: 'Modern Web' },
    { id: 'psd', label: 'PSD', desc: 'Layered Project' },
    { id: 'bmp', label: 'BMP', desc: 'Uncompressed' },
    { id: 'ico', label: 'ICO', desc: 'Desktop Icon' },
    { id: 'svg', label: 'SVG', desc: 'Vector Wrapper' },
  ];

  return (
    <div
      className={`fixed inset-0 z-[150] flex items-center justify-center p-4 ${T.modalOverlay}`}
      onClick={onClose}
    >
      <div
        className={`w-full max-w-4xl rounded-xl border p-5 space-y-4 ${T.modalPanel}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold">Smart Export — Save for Web &amp; Devices</h3>
            <p className={`text-[11px] font-mono tabular-nums ${T.textMuted}`}>
              {outW} × {outH} px · {format.toUpperCase()} · Est. {estimatedSize}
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

        <div className="grid grid-cols-1 md:grid-cols-[1fr_290px] gap-4">
          {/* Live Compressed Preview */}
          <div
            className={`rounded-[10px] border p-4 flex flex-col items-center justify-center min-h-[300px] ${T.viewport}`}
          >
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Export preview"
                className="max-w-full max-h-[340px] object-contain rounded-[6px] shadow-lg"
              />
            ) : (
              <div className={`text-xs ${T.textMuted}`}>Rendering preview…</div>
            )}
            <div className={`mt-3 text-[11px] font-mono tabular-nums ${T.textMuted}`}>
              {format === 'psd' ? (
                <span className="inline-flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#0A84FF]" />
                  Preserves {layers.length} layers ({docWidth} × {docHeight})
                </span>
              ) : (
                <>
                  Output: {outW} × {outH} px · Estimated File Size: <strong>{estimatedSize}</strong>
                </>
              )}
            </div>
          </div>

          {/* Export Controls */}
          <div className={`rounded-[10px] border p-3.5 space-y-3.5 ${T.card}`}>
            <label className="block space-y-1">
              <span className={`text-[11px] font-semibold ${T.textSecondary}`}>Filename</span>
              <input
                type="text"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                className={`w-full h-8 px-2.5 rounded-[7px] border text-xs ${T.input}`}
              />
            </label>

            <div className="space-y-1.5">
              <span className={`text-[11px] font-semibold block ${T.textSecondary}`}>Format</span>
              <div className="grid grid-cols-4 gap-1">
                {formats.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFormat(f.id)}
                    className={`h-8 rounded-[6px] border text-[11px] font-bold cursor-pointer ${
                      format === f.id ? T.btnActive : T.btnSecondary
                    }`}
                    title={f.desc}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <p className={`text-[10px] ${T.textMuted}`}>
                {formats.find((f) => f.id === format)?.desc}
              </p>
            </div>

            {(format === 'jpeg' || format === 'webp') && (
              <label className="block space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className={T.textSecondary}>Compression Quality</span>
                  <span className="font-mono tabular-nums font-semibold">{quality}%</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={100}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="w-full accent-[#0A84FF]"
                />
              </label>
            )}

            {format !== 'psd' && format !== 'ico' && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px]">
                  <span className={T.textSecondary}>Export Scale</span>
                  <span className="font-mono tabular-nums font-semibold">{scalePercent}%</span>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {[25, 50, 100, 200].map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setScalePercent(sc)}
                      className={`h-7 rounded-[6px] border text-[11px] font-mono font-semibold cursor-pointer ${
                        scalePercent === sc ? T.btnActive : T.btnSecondary
                      }`}
                    >
                      {sc}%
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={handleDownload}
                className={`w-full h-9 rounded-[8px] border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${T.btnPrimary}`}
              >
                <Download className="w-3.5 h-3.5" />
                Download {format.toUpperCase()} ({estimatedSize})
              </button>
              <button
                type="button"
                onClick={handleCopyPng}
                className={`w-full h-8 rounded-[8px] border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${T.btnSecondary}`}
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied PNG to Clipboard' : 'Copy PNG to Clipboard'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
