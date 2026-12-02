import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  X,
  RotateCcw,
  Eye,
  Move,
  RotateCw,
  Minimize2,
  Maximize2,
  Undo2,
  Grid,
  Waves,
} from 'lucide-react';
import { StudioThemeTokens } from './themeTokens';

export type LiquifyToolMode = 'push' | 'twirlCW' | 'twirlCCW' | 'pucker' | 'bloat' | 'reconstruct';

interface LiquifyStudioModalProps {
  open: boolean;
  sourceCanvas: HTMLCanvasElement | null;
  T: StudioThemeTokens;
  onClose: () => void;
  onApply: (title: string, filterFn: (canvas: HTMLCanvasElement) => void) => void;
}

const GRID_COLS = 96;
const GRID_ROWS = 64;

/**
 * Applies a normalized 2D displacement grid onto any target canvas using smooth bilinear sampling.
 */
function renderDisplacedCanvas(
  srcImageData: ImageData,
  outCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  dxGrid: Float32Array,
  dyGrid: Float32Array
): void {
  const src = srcImageData.data;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;
  const colsM1 = GRID_COLS - 1;
  const rowsM1 = GRID_ROWS - 1;

  for (let y = 0; y < h; y++) {
    const gy = (y / Math.max(1, h - 1)) * rowsM1;
    const gy0 = Math.floor(gy);
    const gy1 = Math.min(rowsM1, gy0 + 1);
    const ty = gy - gy0;
    const row0 = gy0 * GRID_COLS;
    const row1 = gy1 * GRID_COLS;

    for (let x = 0; x < w; x++) {
      const gx = (x / Math.max(1, w - 1)) * colsM1;
      const gx0 = Math.floor(gx);
      const gx1 = Math.min(colsM1, gx0 + 1);
      const tx = gx - gx0;

      const i00 = row0 + gx0;
      const i10 = row0 + gx1;
      const i01 = row1 + gx0;
      const i11 = row1 + gx1;

      const dx0 = dxGrid[i00] + (dxGrid[i10] - dxGrid[i00]) * tx;
      const dx1 = dxGrid[i01] + (dxGrid[i11] - dxGrid[i01]) * tx;
      const dx = (dx0 + (dx1 - dx0) * ty) * w;

      const dy0 = dyGrid[i00] + (dyGrid[i10] - dyGrid[i00]) * tx;
      const dy1 = dyGrid[i01] + (dyGrid[i11] - dyGrid[i01]) * tx;
      const dy = (dy0 + (dy1 - dy0) * ty) * h;

      const sx = x - dx;
      const sy = y - dy;
      const di = (y * w + x) * 4;

      if (sx >= 0 && sx < w - 1 && sy >= 0 && sy < h - 1) {
        const sx0 = Math.floor(sx);
        const sy0 = Math.floor(sy);
        const fx = sx - sx0;
        const fy = sy - sy0;
        const p00 = (sy0 * w + sx0) * 4;
        const p10 = p00 + 4;
        const p01 = p00 + w * 4;
        const p11 = p01 + 4;

        for (let c = 0; c < 4; c++) {
          const v0 = src[p00 + c] + (src[p10 + c] - src[p00 + c]) * fx;
          const v1 = src[p01 + c] + (src[p11 + c] - src[p01 + c]) * fx;
          dst[di + c] = Math.round(v0 + (v1 - v0) * fy);
        }
      } else {
        const csx = Math.max(0, Math.min(w - 1, Math.round(sx)));
        const csy = Math.max(0, Math.min(h - 1, Math.round(sy)));
        const pi = (csy * w + csx) * 4;
        dst[di] = src[pi];
        dst[di + 1] = src[pi + 1];
        dst[di + 2] = src[pi + 2];
        dst[di + 3] = src[pi + 3];
      }
    }
  }
  outCtx.putImageData(outImg, 0, 0);
}

export const LiquifyStudioModal: React.FC<LiquifyStudioModalProps> = ({
  open,
  sourceCanvas,
  T,
  onClose,
  onApply,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const srcPreviewDataRef = useRef<ImageData | null>(null);
  const dxGridRef = useRef<Float32Array>(new Float32Array(GRID_COLS * GRID_ROWS));
  const dyGridRef = useRef<Float32Array>(new Float32Array(GRID_COLS * GRID_ROWS));
  const draggingRef = useRef(false);
  const lastNormRef = useRef<{ u: number; v: number } | null>(null);

  const [tool, setTool] = useState<LiquifyToolMode>('push');
  const [brushSize, setBrushSize] = useState(14); // % of preview width
  const [strength, setStrength] = useState(55); // 10..100
  const [showMesh, setShowMesh] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  const [previewDims, setPreviewDims] = useState({ w: 640, h: 400 });

  const redrawPreview = useCallback(
    (forceOriginal = false) => {
      const canvas = previewCanvasRef.current;
      const srcData = srcPreviewDataRef.current;
      if (!canvas || !srcData) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (forceOriginal || showOriginal) {
        ctx.putImageData(srcData, 0, 0);
      } else {
        renderDisplacedCanvas(
          srcData,
          ctx,
          canvas.width,
          canvas.height,
          dxGridRef.current,
          dyGridRef.current
        );
      }

      if (showMesh && !forceOriginal && !showOriginal) {
        ctx.save();
        ctx.strokeStyle = 'rgba(10, 132, 255, 0.35)';
        ctx.lineWidth = 0.75;
        const stepX = 4;
        const stepY = 4;
        for (let gy = 0; gy < GRID_ROWS; gy += stepY) {
          ctx.beginPath();
          for (let gx = 0; gx < GRID_COLS; gx++) {
            const idx = gy * GRID_COLS + gx;
            const px = (gx / (GRID_COLS - 1) + dxGridRef.current[idx]) * canvas.width;
            const py = (gy / (GRID_ROWS - 1) + dyGridRef.current[idx]) * canvas.height;
            if (gx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        for (let gx = 0; gx < GRID_COLS; gx += stepX) {
          ctx.beginPath();
          for (let gy = 0; gy < GRID_ROWS; gy++) {
            const idx = gy * GRID_COLS + gx;
            const px = (gx / (GRID_COLS - 1) + dxGridRef.current[idx]) * canvas.width;
            const py = (gy / (GRID_ROWS - 1) + dyGridRef.current[idx]) * canvas.height;
            if (gy === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
    },
    [showMesh, showOriginal]
  );

  // Initialize preview buffer on open
  useEffect(() => {
    if (!open || !sourceCanvas) return;
    dxGridRef.current.fill(0);
    dyGridRef.current.fill(0);
    setShowOriginal(false);

    const maxW = 720;
    const maxH = 440;
    const scale = Math.min(1, maxW / sourceCanvas.width, maxH / sourceCanvas.height);
    const pw = Math.max(120, Math.round(sourceCanvas.width * scale));
    const ph = Math.max(90, Math.round(sourceCanvas.height * scale));
    setPreviewDims({ w: pw, h: ph });

    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    canvas.width = pw;
    canvas.height = ph;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, pw, ph);
    ctx.drawImage(sourceCanvas, 0, 0, pw, ph);
    srcPreviewDataRef.current = ctx.getImageData(0, 0, pw, ph);
  }, [open, sourceCanvas]);

  useEffect(() => {
    if (open) redrawPreview();
  }, [open, showMesh, showOriginal, redrawPreview]);

  if (!open || !sourceCanvas) return null;

  const applyBrushImpulse = (u: number, v: number, du: number, dv: number) => {
    const aspect = previewDims.w / Math.max(1, previewDims.h);
    const rad = Math.max(0.03, brushSize / 100);
    const power = (strength / 100) * 0.42;
    const dxArr = dxGridRef.current;
    const dyArr = dyGridRef.current;

    for (let gy = 0; gy < GRID_ROWS; gy++) {
      const gv = gy / (GRID_ROWS - 1);
      const offV = (gv - v) / aspect;
      if (Math.abs(offV) > rad) continue;
      for (let gx = 0; gx < GRID_COLS; gx++) {
        const gu = gx / (GRID_COLS - 1);
        const offU = gu - u;
        if (Math.abs(offU) > rad) continue;
        const dist = Math.hypot(offU, offV);
        if (dist >= rad) continue;

        const falloff = Math.pow(1 - dist / rad, 2);
        const idx = gy * GRID_COLS + gx;

        if (tool === 'push') {
          dxArr[idx] += du * falloff * (0.45 + power * 1.4);
          dyArr[idx] += dv * falloff * (0.45 + power * 1.4);
        } else if (tool === 'twirlCW' || tool === 'twirlCCW') {
          const dir = tool === 'twirlCW' ? 1 : -1;
          const angle = dir * falloff * power * 0.22;
          const cosA = Math.cos(angle);
          const sinA = Math.sin(angle);
          const ru = offU * cosA - offV * sinA - offU;
          const rv = (offU * sinA + offV * cosA - offV) * aspect;
          dxArr[idx] += ru;
          dyArr[idx] += rv;
        } else if (tool === 'pucker') {
          dxArr[idx] -= offU * falloff * power * 0.16;
          dyArr[idx] -= offV * aspect * falloff * power * 0.16;
        } else if (tool === 'bloat') {
          dxArr[idx] += offU * falloff * power * 0.16;
          dyArr[idx] += offV * aspect * falloff * power * 0.16;
        } else if (tool === 'reconstruct') {
          const damp = 1 - Math.min(0.65, falloff * power * 0.9);
          dxArr[idx] *= damp;
          dyArr[idx] *= damp;
        }

        // Clamp displacements so edges stay stable
        dxArr[idx] = Math.max(-0.45, Math.min(0.45, dxArr[idx]));
        dyArr[idx] = Math.max(-0.45, Math.min(0.45, dyArr[idx]));
      }
    }
    redrawPreview();
  };

  const getNormCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    return {
      x,
      y,
      u: Math.max(0, Math.min(1, x / Math.max(1, rect.width))),
      v: Math.max(0, Math.min(1, y / Math.max(1, rect.height))),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    const pt = getNormCoords(e);
    lastNormRef.current = { u: pt.u, v: pt.v };
    setCursorPos({ x: pt.x, y: pt.y });
    if (tool !== 'push') {
      applyBrushImpulse(pt.u, pt.v, 0, 0);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getNormCoords(e);
    setCursorPos({ x: pt.x, y: pt.y });
    if (!draggingRef.current) return;
    const prev = lastNormRef.current || { u: pt.u, v: pt.v };
    const du = pt.u - prev.u;
    const dv = pt.v - prev.v;
    lastNormRef.current = { u: pt.u, v: pt.v };
    applyBrushImpulse(pt.u, pt.v, du, dv);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
    lastNormRef.current = null;
  };

  const handleReset = () => {
    dxGridRef.current.fill(0);
    dyGridRef.current.fill(0);
    redrawPreview();
  };

  const handleApply = () => {
    const dxCopy = new Float32Array(dxGridRef.current);
    const dyCopy = new Float32Array(dyGridRef.current);
    onApply('Liquify Warp', (targetCanvas) => {
      const ctx = targetCanvas.getContext('2d');
      if (!ctx) return;
      const srcData = ctx.getImageData(0, 0, targetCanvas.width, targetCanvas.height);
      renderDisplacedCanvas(srcData, ctx, targetCanvas.width, targetCanvas.height, dxCopy, dyCopy);
    });
    onClose();
  };

  const toolButtons: { id: LiquifyToolMode; label: string; icon: React.ReactNode }[] = [
    { id: 'push', label: 'Forward Warp', icon: <Move className="w-3.5 h-3.5" /> },
    { id: 'twirlCW', label: 'Twirl CW', icon: <RotateCw className="w-3.5 h-3.5" /> },
    { id: 'twirlCCW', label: 'Twirl CCW', icon: <RotateCcw className="w-3.5 h-3.5" /> },
    { id: 'pucker', label: 'Pucker', icon: <Minimize2 className="w-3.5 h-3.5" /> },
    { id: 'bloat', label: 'Bloat', icon: <Maximize2 className="w-3.5 h-3.5" /> },
    { id: 'reconstruct', label: 'Reconstruct', icon: <Undo2 className="w-3.5 h-3.5" /> },
  ];

  const brushDiameterPx = Math.max(14, (brushSize / 100) * previewDims.w * 2);

  return (
    <div
      className={`fixed inset-0 z-[150] flex items-center justify-center p-4 ${T.modalOverlay}`}
      onClick={onClose}
    >
      <div
        className={`w-full max-w-5xl rounded-xl border p-5 space-y-4 ${T.modalPanel}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Waves className="w-4 h-4 text-[#0A84FF]" />
            <div>
              <h3 className="text-sm font-bold">Liquify &amp; Warp Studio</h3>
              <p className={`text-[11px] ${T.textMuted}`}>
                Click and drag directly on the canvas to sculpt, twist, bloat, or reconstruct pixels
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

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_240px] gap-4">
          {/* Interactive Warp Canvas */}
          <div
            className={`relative rounded-[10px] border flex items-center justify-center overflow-hidden p-3 min-h-[360px] ${T.viewport}`}
          >
            <div className="relative inline-block">
              <canvas
                ref={previewCanvasRef}
                width={previewDims.w}
                height={previewDims.h}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={() => {
                  handlePointerUp();
                  setCursorPos(null);
                }}
                className="block rounded-[6px] shadow-lg cursor-none select-none touch-none max-w-full"
                style={{ width: previewDims.w, height: previewDims.h }}
              />
              {cursorPos && (
                <div
                  className="pointer-events-none absolute rounded-full border-2 border-[#0A84FF] shadow-[0_0_0_1px_rgba(255,255,255,0.75)]"
                  style={{
                    width: brushDiameterPx,
                    height: brushDiameterPx,
                    left: cursorPos.x - brushDiameterPx / 2,
                    top: cursorPos.y - brushDiameterPx / 2,
                  }}
                />
              )}
            </div>
          </div>

          {/* Controls Sidebar */}
          <div className={`rounded-[10px] border p-3.5 space-y-4 ${T.card}`}>
            <div className="space-y-1.5">
              <span className={`text-[11px] font-semibold block ${T.textSecondary}`}>Sculpt Tool</span>
              <div className="grid grid-cols-2 gap-1.5">
                {toolButtons.map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => setTool(btn.id)}
                    className={`h-8 px-2 rounded-[7px] border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      tool === btn.id ? T.btnActive : T.btnSecondary
                    }`}
                  >
                    {btn.icon}
                    <span className="truncate">{btn.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <label className="block space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className={T.textSecondary}>Brush Radius</span>
                <span className="font-mono tabular-nums font-semibold">{brushSize}%</span>
              </div>
              <input
                type="range"
                min={4}
                max={34}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-full accent-[#0A84FF]"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className={T.textSecondary}>Pressure / Strength</span>
                <span className="font-mono tabular-nums font-semibold">{strength}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={strength}
                onChange={(e) => setStrength(Number(e.target.value))}
                className="w-full accent-[#0A84FF]"
              />
            </label>

            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={showMesh}
                  onChange={(e) => setShowMesh(e.target.checked)}
                  className="accent-[#0A84FF] cursor-pointer"
                />
                <Grid className="w-3.5 h-3.5 text-[#0A84FF]" />
                <span>Show Warp Mesh</span>
              </label>

              <button
                type="button"
                onPointerDown={() => setShowOriginal(true)}
                onPointerUp={() => setShowOriginal(false)}
                onPointerLeave={() => setShowOriginal(false)}
                className={`w-full h-8 rounded-[7px] border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                  showOriginal ? T.btnActive : T.btnSecondary
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                Hold to Compare
              </button>

              <button
                type="button"
                onClick={handleReset}
                className={`w-full h-8 rounded-[7px] border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${T.btnSecondary}`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Mesh
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className={`h-9 px-4 rounded-[8px] border text-xs font-semibold cursor-pointer ${T.btnSecondary}`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            className={`h-9 px-4 rounded-[8px] border text-xs font-semibold cursor-pointer ${T.btnPrimary}`}
          >
            Apply Liquify
          </button>
        </div>
      </div>
    </div>
  );
};
