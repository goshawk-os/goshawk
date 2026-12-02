import React, { useEffect, useRef } from 'react';
import { ArrowLeftRight, RotateCcw } from 'lucide-react';
import { StudioThemeTokens } from './themeTokens';

const DESIGNER_SWATCHES = [
  '#000000', '#1E293B', '#475569', '#94A3B8', '#CBD5E1', '#F8FAFC', '#FFFFFF', '#0A84FF',
  '#EF4444', '#F97316', '#F59E0B', '#EAB308', '#84CC16', '#22C55E', '#10B981', '#14B8A6',
  '#06B6D4', '#0EA5E9', '#3B82F6', '#6366F1', '#8B5CF6', '#A855F7', '#D946EF', '#EC4899',
  '#F43F5E', '#7F1D1D', '#7C2D12', '#78350F', '#365314', '#14532D', '#134E4A', '#164E63',
  '#1E3A8A', '#312E81', '#4C1D95', '#701A75', '#831843', '#FCA5A5', '#FDBA74', '#FDE047',
  '#BEF264', '#86EFAC', '#5EEAD4', '#7DD3FC', '#A5B4FC', '#D8B4FE', '#F9A8D4', '#FECDD3',
];

interface NavigatorPanelProps {
  sourceCanvas: HTMLCanvasElement | null;
  docWidth: number;
  docHeight: number;
  zoom: number;
  pan: { x: number; y: number };
  viewportSize: { w: number; h: number };
  revision: number;
  T: StudioThemeTokens;
  onChangePan: (pan: { x: number; y: number }) => void;
  onChangeZoom: (zoom: number) => void;
  onFit: () => void;
}

export const NavigatorPanel: React.FC<NavigatorPanelProps> = ({
  sourceCanvas,
  docWidth,
  docHeight,
  zoom,
  pan,
  viewportSize,
  revision,
  T,
  onChangePan,
  onChangeZoom,
  onFit,
}) => {
  const thumbRef = useRef<HTMLCanvasElement>(null);
  const draggingRef = useRef(false);

  const boxW = 240;
  const boxH = Math.max(60, Math.min(138, Math.round((docHeight / Math.max(1, docWidth)) * boxW)));

  useEffect(() => {
    const c = thumbRef.current;
    if (!c || !sourceCanvas) return;
    c.width = boxW;
    c.height = boxH;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, boxW, boxH);
    ctx.drawImage(sourceCanvas, 0, 0, boxW, boxH);
  }, [sourceCanvas, boxW, boxH, revision]);

  // Compute red viewport indicator rect in mini-map coords
  const artW = docWidth * zoom;
  const artH = docHeight * zoom;
  const visW = Math.min(1, viewportSize.w / Math.max(1, artW));
  const visH = Math.min(1, viewportSize.h / Math.max(1, artH));
  const cxNorm = 0.5 - pan.x / Math.max(1, artW);
  const cyNorm = 0.5 - pan.y / Math.max(1, artH);

  const rectW = Math.max(12, visW * boxW);
  const rectH = Math.max(10, visH * boxH);
  const rectX = Math.max(0, Math.min(boxW - rectW, cxNorm * boxW - rectW / 2));
  const rectY = Math.max(0, Math.min(boxH - rectH, cyNorm * boxH - rectH / 2));

  const moveViewportTo = (clientX: number, clientY: number, el: HTMLDivElement) => {
    const r = el.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    const ny = Math.max(0, Math.min(1, (clientY - r.top) / r.height));
    onChangePan({
      x: Math.round((0.5 - nx) * artW),
      y: Math.round((0.5 - ny) * artH),
    });
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className={`text-[11px] font-bold ${T.textPrimary}`}>Navigator</span>
        <button
          type="button"
          onClick={onFit}
          className={`text-[10px] font-mono px-1.5 py-0.5 rounded cursor-pointer ${T.btnGhost}`}
        >
          {Math.round(zoom * 100)}% · Fit
        </button>
      </div>
      <div
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          moveViewportTo(e.clientX, e.clientY, e.currentTarget);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          moveViewportTo(e.clientX, e.clientY, e.currentTarget);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        className={`relative mx-auto rounded-[8px] border overflow-hidden cursor-crosshair select-none ${T.card}`}
        style={{ width: `${boxW}px`, height: `${boxH}px` }}
      >
        <canvas ref={thumbRef} className="w-full h-full block" />
        <div
          className="absolute border-2 border-[#FF3B30] bg-[#FF3B30]/10 pointer-events-none rounded-[2px] shadow-xs"
          style={{
            left: `${rectX}px`,
            top: `${rectY}px`,
            width: `${rectW}px`,
            height: `${rectH}px`,
          }}
        />
      </div>
      <div className="flex items-center gap-2">
        <span className={`text-[10px] font-mono ${T.textMuted}`}>8%</span>
        <input
          type="range"
          min={8}
          max={400}
          value={Math.round(zoom * 100)}
          onChange={(e) => onChangeZoom(Number(e.target.value) / 100)}
          className="flex-1 accent-[#0A84FF] h-1.5"
        />
        <span className={`text-[10px] font-mono ${T.textMuted}`}>400%</span>
      </div>
    </div>
  );
};

interface ColorSwatchesPanelProps {
  fgColor: string;
  bgColor: string;
  recentColors: string[];
  T: StudioThemeTokens;
  onSelectFg: (hex: string) => void;
  onSelectBg: (hex: string) => void;
  onSwap: () => void;
  onResetBw: () => void;
}

export const ColorSwatchesPanel: React.FC<ColorSwatchesPanelProps> = ({
  fgColor,
  bgColor,
  recentColors,
  T,
  onSelectFg,
  onSelectBg,
  onSwap,
  onResetBw,
}) => {
  return (
    <div className="space-y-3">
      {/* Active FG/BG Color Controls */}
      <div className="flex items-center gap-2">
        <label className="flex-1 flex items-center gap-2 p-1.5 rounded-[7px] border cursor-pointer border-current/15">
          <input
            type="color"
            value={fgColor}
            onChange={(e) => onSelectFg(e.target.value)}
            className="w-6 h-6 rounded border-0 cursor-pointer bg-transparent shrink-0"
          />
          <div className="min-w-0">
            <div className={`text-[9px] uppercase font-bold ${T.textMuted}`}>FG</div>
            <div className="text-[11px] font-mono font-semibold truncate">{fgColor.toUpperCase()}</div>
          </div>
        </label>
        <label className="flex-1 flex items-center gap-2 p-1.5 rounded-[7px] border cursor-pointer border-current/15">
          <input
            type="color"
            value={bgColor}
            onChange={(e) => onSelectBg(e.target.value)}
            className="w-6 h-6 rounded border-0 cursor-pointer bg-transparent shrink-0"
          />
          <div className="min-w-0">
            <div className={`text-[9px] uppercase font-bold ${T.textMuted}`}>BG</div>
            <div className="text-[11px] font-mono font-semibold truncate">{bgColor.toUpperCase()}</div>
          </div>
        </label>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onSwap}
          className={`flex-1 h-7 px-2 rounded-[6px] border text-[11px] font-medium flex items-center justify-center gap-1 cursor-pointer ${T.btnSecondary}`}
        >
          <ArrowLeftRight className="w-3 h-3" />
          Swap (X)
        </button>
        <button
          type="button"
          onClick={onResetBw}
          className={`h-7 px-2.5 rounded-[6px] border text-[11px] font-medium flex items-center gap-1 cursor-pointer ${T.btnSecondary}`}
          title="Default Black & White (D)"
        >
          <RotateCcw className="w-3 h-3" />
          B/W (D)
        </button>
      </div>

      {/* Recent Colors */}
      {recentColors.length > 0 && (
        <div className="space-y-1">
          <span className={`text-[10px] font-bold uppercase tracking-wider ${T.textMuted}`}>
            Recent Colors
          </span>
          <div className="grid grid-cols-8 gap-1">
            {recentColors.slice(0, 16).map((hex, i) => (
              <button
                key={`${hex}_${i}`}
                type="button"
                onClick={(e) => (e.altKey ? onSelectBg(hex) : onSelectFg(hex))}
                className="aspect-square rounded-[4px] border border-black/25 cursor-pointer hover:scale-110 transition-transform"
                style={{ backgroundColor: hex }}
                title={`${hex} (Click = FG, Alt+Click = BG)`}
              />
            ))}
          </div>
        </div>
      )}

      {/* Designer Swatch Grid */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <span className={`text-[10px] font-bold uppercase tracking-wider ${T.textMuted}`}>
            Color Swatches
          </span>
          <span className={`text-[10px] ${T.textMuted}`}>Alt+Click = BG</span>
        </div>
        <div className="grid grid-cols-8 gap-1">
          {DESIGNER_SWATCHES.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={(e) => (e.altKey ? onSelectBg(hex) : onSelectFg(hex))}
              className={`aspect-square rounded-[4px] border cursor-pointer hover:scale-110 transition-transform ${
                fgColor.toLowerCase() === hex.toLowerCase()
                  ? 'border-[#0A84FF] ring-1 ring-[#0A84FF]'
                  : 'border-black/20'
              }`}
              style={{ backgroundColor: hex }}
              title={hex}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
