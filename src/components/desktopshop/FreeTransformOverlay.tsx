import React, { useRef } from 'react';
import { Check, RotateCw, X } from 'lucide-react';
import { DesktopShopLayer } from './types';
import { StudioThemeTokens } from './themeTokens';

interface FreeTransformOverlayProps {
  layer: DesktopShopLayer;
  docWidth: number;
  docHeight: number;
  zoom: number;
  T: StudioThemeTokens;
  onUpdate: (patch: { x?: number; y?: number; scaleX?: number; scaleY?: number; rotation?: number }) => void;
  onCommit: () => void;
  onCancel: () => void;
}

type HandleKind = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'rotate' | 'move';

export const FreeTransformOverlay: React.FC<FreeTransformOverlayProps> = ({
  layer,
  docWidth,
  docHeight,
  zoom,
  T,
  onUpdate,
  onCommit,
  onCancel,
}) => {
  const dragRef = useRef<{
    handle: HandleKind;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origScaleX: number;
    origScaleY: number;
    origRotation: number;
    baseW: number;
    baseH: number;
    centerClientX: number;
    centerClientY: number;
    startAngle: number;
  } | null>(null);

  const boxRef = useRef<HTMLDivElement>(null);

  // Estimate layer's untransformed bounding box
  const baseW =
    layer.type === 'raster'
      ? layer.canvas.width
      : layer.type === 'shape' && layer.shapeProps
      ? Math.max(24, Math.abs(layer.shapeProps.width))
      : layer.type === 'text' && layer.textProps
      ? Math.max(120, Math.round(layer.textProps.text.length * layer.textProps.fontSize * 0.56))
      : docWidth;
  const baseH =
    layer.type === 'raster'
      ? layer.canvas.height
      : layer.type === 'shape' && layer.shapeProps
      ? Math.max(24, Math.abs(layer.shapeProps.height))
      : layer.type === 'text' && layer.textProps
      ? Math.max(40, Math.round(layer.textProps.text.split('\n').length * layer.textProps.fontSize * (layer.textProps.lineHeight || 1.25)))
      : docHeight;

  const effW = Math.max(12, baseW * Math.abs(layer.scaleX));
  const effH = Math.max(12, baseH * Math.abs(layer.scaleY));

  const cx =
    layer.type === 'raster'
      ? layer.x + layer.canvas.width / 2
      : layer.type === 'shape' && layer.shapeProps
      ? layer.x + layer.shapeProps.width / 2
      : layer.x + effW / 2;
  const cy =
    layer.type === 'raster'
      ? layer.y + layer.canvas.height / 2
      : layer.type === 'shape' && layer.shapeProps
      ? layer.y + layer.shapeProps.height / 2
      : layer.y + effH / 2;

  const leftPx = (cx - effW / 2) * zoom;
  const topPx = (cy - effH / 2) * zoom;
  const widthPx = effW * zoom;
  const heightPx = effH * zoom;

  const beginDrag = (handle: HandleKind) => (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);

    const rect = boxRef.current?.getBoundingClientRect();
    const centerClientX = rect ? rect.left + rect.width / 2 : e.clientX;
    const centerClientY = rect ? rect.top + rect.height / 2 : e.clientY;
    const startAngle = Math.atan2(e.clientY - centerClientY, e.clientX - centerClientX);

    dragRef.current = {
      handle,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: layer.x,
      origY: layer.y,
      origScaleX: layer.scaleX,
      origScaleY: layer.scaleY,
      origRotation: layer.rotation,
      baseW,
      baseH,
      centerClientX,
      centerClientY,
      startAngle,
    };
  };

  const handleMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    e.stopPropagation();

    const dxDoc = (e.clientX - d.startClientX) / zoom;
    const dyDoc = (e.clientY - d.startClientY) / zoom;

    if (d.handle === 'move') {
      onUpdate({
        x: Math.round(d.origX + dxDoc),
        y: Math.round(d.origY + dyDoc),
      });
      return;
    }

    if (d.handle === 'rotate') {
      const curAngle = Math.atan2(e.clientY - d.centerClientY, e.clientX - d.centerClientX);
      let deg = d.origRotation + ((curAngle - d.startAngle) * 180) / Math.PI;
      if (e.shiftKey) {
        deg = Math.round(deg / 15) * 15;
      } else {
        deg = Math.round(deg);
      }
      onUpdate({ rotation: ((deg + 180) % 360 + 360) % 360 - 180 });
      return;
    }

    // Corner or edge resize (relative to layer center)
    const signX = Math.sign(d.origScaleX || 1);
    const signY = Math.sign(d.origScaleY || 1);
    let nextAbsSX = Math.abs(d.origScaleX);
    let nextAbsSY = Math.abs(d.origScaleY);

    if (d.handle.includes('e')) {
      nextAbsSX = Math.max(0.05, Math.min(6, Math.abs(d.origScaleX) + (dxDoc * 2) / Math.max(1, d.baseW)));
    } else if (d.handle.includes('w')) {
      nextAbsSX = Math.max(0.05, Math.min(6, Math.abs(d.origScaleX) - (dxDoc * 2) / Math.max(1, d.baseW)));
    }
    if (d.handle.includes('s')) {
      nextAbsSY = Math.max(0.05, Math.min(6, Math.abs(d.origScaleY) + (dyDoc * 2) / Math.max(1, d.baseH)));
    } else if (d.handle.includes('n')) {
      nextAbsSY = Math.max(0.05, Math.min(6, Math.abs(d.origScaleY) - (dyDoc * 2) / Math.max(1, d.baseH)));
    }

    // Proportional lock on corner handles when Shift is held (or default for corners unless Alt held)
    const isCorner = d.handle.length === 2;
    if (isCorner && !e.altKey) {
      const ratio =
        Math.abs(nextAbsSX - Math.abs(d.origScaleX)) >= Math.abs(nextAbsSY - Math.abs(d.origScaleY))
          ? nextAbsSX / Math.max(0.01, Math.abs(d.origScaleX))
          : nextAbsSY / Math.max(0.01, Math.abs(d.origScaleY));
      nextAbsSX = Math.max(0.05, Math.min(6, Math.abs(d.origScaleX) * ratio));
      nextAbsSY = Math.max(0.05, Math.min(6, Math.abs(d.origScaleY) * ratio));
    }

    onUpdate({
      scaleX: Number((signX * nextAbsSX).toFixed(3)),
      scaleY: Number((signY * nextAbsSY).toFixed(3)),
    });
  };

  const endDrag = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    e.stopPropagation();
    dragRef.current = null;
  };

  const handles: { kind: HandleKind; style: React.CSSProperties; cursor: string }[] = [
    { kind: 'nw', style: { top: -5, left: -5 }, cursor: 'nwse-resize' },
    { kind: 'n', style: { top: -5, left: '50%', transform: 'translateX(-50%)' }, cursor: 'ns-resize' },
    { kind: 'ne', style: { top: -5, right: -5 }, cursor: 'nesw-resize' },
    { kind: 'e', style: { top: '50%', right: -5, transform: 'translateY(-50%)' }, cursor: 'ew-resize' },
    { kind: 'se', style: { bottom: -5, right: -5 }, cursor: 'nwse-resize' },
    { kind: 's', style: { bottom: -5, left: '50%', transform: 'translateX(-50%)' }, cursor: 'ns-resize' },
    { kind: 'sw', style: { bottom: -5, left: -5 }, cursor: 'nesw-resize' },
    { kind: 'w', style: { top: '50%', left: -5, transform: 'translateY(-50%)' }, cursor: 'ew-resize' },
  ];

  return (
    <div
      ref={boxRef}
      onPointerDown={beginDrag('move')}
      onPointerMove={handleMove}
      onPointerUp={endDrag}
      className="absolute z-20 border-2 border-[#0A84FF] shadow-[0_0_0_1px_rgba(255,255,255,0.85)] cursor-move select-none"
      style={{
        left: `${leftPx}px`,
        top: `${topPx}px`,
        width: `${widthPx}px`,
        height: `${heightPx}px`,
        transform: `rotate(${layer.rotation}deg)`,
        transformOrigin: 'center center',
      }}
    >
      {/* Center crosshair */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 pointer-events-none">
        <div className="absolute left-1/2 top-0 bottom-0 w-px bg-[#0A84FF]" />
        <div className="absolute top-1/2 left-0 right-0 h-px bg-[#0A84FF]" />
      </div>

      {/* Rotation Stem & Knob */}
      <div
        className="absolute left-1/2 -top-8 -translate-x-1/2 flex flex-col items-center"
        onPointerDown={beginDrag('rotate')}
        onPointerMove={handleMove}
        onPointerUp={endDrag}
        title="Drag to rotate (Hold Shift for 15° snap)"
      >
        <div className="w-5 h-5 rounded-full bg-[#0A84FF] border-2 border-white shadow-md flex items-center justify-center cursor-grab active:cursor-grabbing">
          <RotateCw className="w-2.5 h-2.5 text-white" />
        </div>
        <div className="w-0.5 h-3 bg-[#0A84FF]" />
      </div>

      {/* 8 Resize Handles */}
      {handles.map((h) => (
        <div
          key={h.kind}
          onPointerDown={beginDrag(h.kind)}
          onPointerMove={handleMove}
          onPointerUp={endDrag}
          style={{ ...h.style, cursor: h.cursor }}
          className="absolute w-2.5 h-2.5 bg-white border-2 border-[#0A84FF] rounded-[2px] shadow-xs"
        />
      ))}

      {/* Floating Commit / Cancel Action Pill */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className={`absolute left-1/2 -bottom-11 -translate-x-1/2 flex items-center gap-1.5 px-2 py-1 rounded-[8px] border shadow-lg whitespace-nowrap ${T.modalPanel}`}
        style={{ transform: `translateX(-50%) rotate(${-layer.rotation}deg)` }}
      >
        <span className="font-mono text-[10px] font-semibold px-1">
          {Math.round(Math.abs(layer.scaleX) * 100)}% × {Math.round(Math.abs(layer.scaleY) * 100)}% · {layer.rotation}°
        </span>
        <button
          type="button"
          onClick={onCommit}
          className={`h-6 px-2 rounded-[5px] border text-[10px] font-semibold flex items-center gap-1 cursor-pointer ${T.btnPrimary}`}
          title="Commit Transform (Enter)"
        >
          <Check className="w-3 h-3 text-white" />
          Apply
        </button>
        <button
          type="button"
          onClick={onCancel}
          className={`h-6 px-1.5 rounded-[5px] border text-[10px] font-medium flex items-center gap-0.5 cursor-pointer ${T.btnSecondary}`}
          title="Cancel Transform (Esc)"
        >
          <X className="w-3 h-3" />
          Cancel
        </button>
      </div>
    </div>
  );
};
