import React, { useEffect, useRef } from 'react';
import { StudioThemeMode } from './themeTokens';

interface ViewportRulersProps {
  viewportRef: React.RefObject<HTMLDivElement | null>;
  docWidth: number;
  docHeight: number;
  zoom: number;
  pan: { x: number; y: number };
  cursorDocPos: { x: number; y: number } | null;
  theme: StudioThemeMode;
  onDragCreateGuide?: (orientation: 'h' | 'v', docPos: number) => void;
}

const RULER_THICKNESS = 20;

function pickTickStep(zoom: number): number {
  const minScreenPx = 64;
  const rawDocPx = minScreenPx / Math.max(0.05, zoom);
  const candidates = [10, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000];
  for (const c of candidates) {
    if (c >= rawDocPx) return c;
  }
  return 5000;
}

export const ViewportRulers: React.FC<ViewportRulersProps> = ({
  viewportRef,
  docWidth,
  docHeight,
  zoom,
  pan,
  cursorDocPos,
  theme,
  onDragCreateGuide,
}) => {
  const topRef = useRef<HTMLCanvasElement>(null);
  const leftRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const vp = viewportRef.current;
    const topCanvas = topRef.current;
    const leftCanvas = leftRef.current;
    if (!vp || !topCanvas || !leftCanvas) return;

    const draw = () => {
      const rect = vp.getBoundingClientRect();
      const vpW = Math.max(1, Math.floor(rect.width));
      const vpH = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      // Artboard top-left in viewport coordinates (matching flex items-center justify-center + translate3d)
      const originX = (vpW - docWidth * zoom) / 2 + pan.x;
      const originY = (vpH - docHeight * zoom) / 2 + pan.y;

      const bgColor = theme === 'dark' ? '#0C1323' : theme === 'passive' ? '#C7D6ED' : '#F1F5F9';
      const borderColor = theme === 'dark' ? 'rgba(255,255,255,0.12)' : theme === 'passive' ? '#8FA6CB' : '#CBD5E1';
      const tickColor = theme === 'dark' ? 'rgba(226,232,240,0.45)' : theme === 'passive' ? '#334B72' : '#64748B';
      const textColor = theme === 'dark' ? 'rgba(226,232,240,0.75)' : theme === 'passive' ? '#13203A' : '#334155';
      const accentColor = '#0A84FF';

      const step = pickTickStep(zoom);
      const minorDivs = 5;
      const minorStep = step / minorDivs;

      // Top Horizontal Ruler
      const topW = Math.max(1, vpW - RULER_THICKNESS);
      topCanvas.width = topW * dpr;
      topCanvas.height = RULER_THICKNESS * dpr;
      topCanvas.style.width = `${topW}px`;
      topCanvas.style.height = `${RULER_THICKNESS}px`;
      const tctx = topCanvas.getContext('2d');
      if (tctx) {
        tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        tctx.fillStyle = bgColor;
        tctx.fillRect(0, 0, topW, RULER_THICKNESS);

        // Highlight active document span
        const docStartX = originX - RULER_THICKNESS;
        const docEndX = docStartX + docWidth * zoom;
        tctx.fillStyle = theme === 'dark' ? 'rgba(10,132,255,0.10)' : 'rgba(10,132,255,0.12)';
        tctx.fillRect(docStartX, 0, docEndX - docStartX, RULER_THICKNESS);

        const firstDocX = Math.floor((-docStartX / zoom) / minorStep) * minorStep;
        const lastDocX = Math.ceil(((topW - docStartX) / zoom) / minorStep) * minorStep;

        tctx.strokeStyle = tickColor;
        tctx.fillStyle = textColor;
        tctx.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace';
        tctx.textBaseline = 'top';

        for (let dx = firstDocX; dx <= lastDocX; dx += minorStep) {
          const sx = Math.round(docStartX + dx * zoom) + 0.5;
          if (sx < 0 || sx > topW) continue;
          const isMajor = Math.abs(dx % step) < 0.001;
          tctx.beginPath();
          tctx.moveTo(sx, RULER_THICKNESS);
          tctx.lineTo(sx, isMajor ? 4 : RULER_THICKNESS - 5);
          tctx.stroke();
          if (isMajor) {
            tctx.fillText(String(Math.round(dx)), sx + 3, 2);
          }
        }

        if (cursorDocPos) {
          const cx = docStartX + cursorDocPos.x * zoom;
          if (cx >= 0 && cx <= topW) {
            tctx.strokeStyle = accentColor;
            tctx.lineWidth = 1.5;
            tctx.beginPath();
            tctx.moveTo(cx, 0);
            tctx.lineTo(cx, RULER_THICKNESS);
            tctx.stroke();
          }
        }

        tctx.strokeStyle = borderColor;
        tctx.lineWidth = 1;
        tctx.beginPath();
        tctx.moveTo(0, RULER_THICKNESS - 0.5);
        tctx.lineTo(topW, RULER_THICKNESS - 0.5);
        tctx.stroke();
      }

      // Left Vertical Ruler
      const leftH = Math.max(1, vpH - RULER_THICKNESS);
      leftCanvas.width = RULER_THICKNESS * dpr;
      leftCanvas.height = leftH * dpr;
      leftCanvas.style.width = `${RULER_THICKNESS}px`;
      leftCanvas.style.height = `${leftH}px`;
      const lctx = leftCanvas.getContext('2d');
      if (lctx) {
        lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        lctx.fillStyle = bgColor;
        lctx.fillRect(0, 0, RULER_THICKNESS, leftH);

        const docStartY = originY - RULER_THICKNESS;
        const docEndY = docStartY + docHeight * zoom;
        lctx.fillStyle = theme === 'dark' ? 'rgba(10,132,255,0.10)' : 'rgba(10,132,255,0.12)';
        lctx.fillRect(0, docStartY, RULER_THICKNESS, docEndY - docStartY);

        const firstDocY = Math.floor((-docStartY / zoom) / minorStep) * minorStep;
        const lastDocY = Math.ceil(((leftH - docStartY) / zoom) / minorStep) * minorStep;

        lctx.strokeStyle = tickColor;
        lctx.fillStyle = textColor;
        lctx.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace';
        lctx.textBaseline = 'top';

        for (let dy = firstDocY; dy <= lastDocY; dy += minorStep) {
          const sy = Math.round(docStartY + dy * zoom) + 0.5;
          if (sy < 0 || sy > leftH) continue;
          const isMajor = Math.abs(dy % step) < 0.001;
          lctx.beginPath();
          lctx.moveTo(RULER_THICKNESS, sy);
          lctx.lineTo(isMajor ? 4 : RULER_THICKNESS - 5, sy);
          lctx.stroke();
          if (isMajor) {
            lctx.save();
            lctx.translate(2, sy + 3);
            lctx.rotate(Math.PI / 2);
            lctx.fillText(String(Math.round(dy)), 0, -9);
            lctx.restore();
          }
        }

        if (cursorDocPos) {
          const cy = docStartY + cursorDocPos.y * zoom;
          if (cy >= 0 && cy <= leftH) {
            lctx.strokeStyle = accentColor;
            lctx.lineWidth = 1.5;
            lctx.beginPath();
            lctx.moveTo(0, cy);
            lctx.lineTo(RULER_THICKNESS, cy);
            lctx.stroke();
          }
        }

        lctx.strokeStyle = borderColor;
        lctx.lineWidth = 1;
        lctx.beginPath();
        lctx.moveTo(RULER_THICKNESS - 0.5, 0);
        lctx.lineTo(RULER_THICKNESS - 0.5, leftH);
        lctx.stroke();
      }
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(vp);
    return () => ro.disconnect();
  }, [viewportRef, docWidth, docHeight, zoom, pan, cursorDocPos, theme]);

  const startGuideDrag = (orientation: 'h' | 'v') => (e: React.PointerEvent) => {
    if (!onDragCreateGuide || !viewportRef.current) return;
    e.stopPropagation();
    const vp = viewportRef.current;
    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointerup', onUp);
      const rect = vp.getBoundingClientRect();
      const originX = (rect.width - docWidth * zoom) / 2 + pan.x;
      const originY = (rect.height - docHeight * zoom) / 2 + pan.y;
      if (orientation === 'h') {
        const docY = Math.round((ev.clientY - rect.top - originY) / Math.max(0.05, zoom));
        if (docY >= 0 && docY <= docHeight) {
          onDragCreateGuide('h', docY);
        }
      } else {
        const docX = Math.round((ev.clientX - rect.left - originX) / Math.max(0.05, zoom));
        if (docX >= 0 && docX <= docWidth) {
          onDragCreateGuide('v', docX);
        }
      }
    };
    window.addEventListener('pointerup', onUp);
  };

  const cornerClass =
    theme === 'dark'
      ? 'bg-[#0C1323] border-white/12 text-slate-400'
      : theme === 'passive'
      ? 'bg-[#C7D6ED] border-[#8FA6CB] text-[#283B5E]'
      : 'bg-slate-100 border-slate-300 text-slate-500';

  return (
    <>
      <div
        className={`pointer-events-none absolute top-0 left-0 w-[20px] h-[20px] z-20 border-r border-b flex items-center justify-center text-[8px] font-mono ${cornerClass}`}
      >
        px
      </div>
      <canvas
        ref={topRef}
        onPointerDown={startGuideDrag('h')}
        title="Drag down from ruler to create a Horizontal Guide"
        className="absolute top-0 left-[20px] z-20 block cursor-ns-resize"
      />
      <canvas
        ref={leftRef}
        onPointerDown={startGuideDrag('v')}
        title="Drag right from ruler to create a Vertical Guide"
        className="absolute top-[20px] left-0 z-20 block cursor-ew-resize"
      />
    </>
  );
};
