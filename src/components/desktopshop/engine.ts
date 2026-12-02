import { readPsd, writePsd } from 'ag-psd';
import type { Psd, Layer as PsdLayer, BlendMode as PsdBlendMode } from 'ag-psd';
import {
  BLEND_MODE_OPTIONS,
  BlendMode,
  ChannelVisibility,
  DEFAULT_ADJUSTMENTS,
  DesktopShopLayer,
  LayerAdjustments,
  SelectionRect,
  hasActiveLayerStyles,
} from './types';
import {
  applyAdjustmentLayerToCanvas,
  applyChannelVisibility,
  buildSelectionMaskCanvas,
  drawCanvasWithLayerStyles,
  drawWarpedTextOnContext,
} from './proEngine';

export function createOffscreenCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(width));
  c.height = Math.max(1, Math.round(height));
  return c;
}

export function cloneCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const copy = createOffscreenCanvas(source.width, source.height);
  const ctx = copy.getContext('2d');
  if (ctx) {
    ctx.drawImage(source, 0, 0);
  }
  return copy;
}

export function generateLayerId(): string {
  return `layer_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function buildCssFilterString(adj: LayerAdjustments): string {
  const parts: string[] = [];
  if (adj.brightness !== 0) {
    parts.push(`brightness(${Math.max(0.05, 1 + adj.brightness / 100).toFixed(3)})`);
  }
  if (adj.contrast !== 0) {
    parts.push(`contrast(${Math.max(0.05, 1 + adj.contrast / 100).toFixed(3)})`);
  }
  if (adj.saturation !== 0) {
    parts.push(`saturate(${Math.max(0, 1 + adj.saturation / 100).toFixed(3)})`);
  }
  if (adj.hue !== 0) {
    parts.push(`hue-rotate(${adj.hue}deg)`);
  }
  if (adj.blur > 0) {
    parts.push(`blur(${adj.blur}px)`);
  }
  if (adj.sepia > 0) {
    parts.push(`sepia(${(adj.sepia / 100).toFixed(2)})`);
  }
  if (adj.grayscale > 0) {
    parts.push(`grayscale(${(adj.grayscale / 100).toFixed(2)})`);
  }
  if (adj.invert > 0) {
    parts.push(`invert(${(adj.invert / 100).toFixed(2)})`);
  }
  return parts.length > 0 ? parts.join(' ') : 'none';
}

export function hasActiveAdjustments(adj: LayerAdjustments): boolean {
  return (
    adj.brightness !== 0 ||
    adj.contrast !== 0 ||
    adj.saturation !== 0 ||
    adj.hue !== 0 ||
    adj.temperature !== 0 ||
    adj.blur !== 0 ||
    adj.vignette !== 0 ||
    adj.sepia !== 0 ||
    adj.grayscale !== 0 ||
    adj.invert !== 0
  );
}

/**
 * Draw a single layer's visual content into a target 2D context at full document resolution.
 */
function drawLayerContent(
  ctx: CanvasRenderingContext2D,
  layer: DesktopShopLayer,
  docWidth: number,
  docHeight: number
) {
  if (layer.type === 'fill') {
    ctx.fillStyle = layer.fillColor || '#0A84FF';
    ctx.fillRect(0, 0, docWidth, docHeight);
    return;
  }

  if (layer.type === 'text' && layer.textProps) {
    const tp = layer.textProps;
    ctx.save();
    ctx.font = `${tp.italic ? 'italic ' : ''}${tp.fontWeight} ${tp.fontSize}px "${tp.fontFamily}", sans-serif`;
    ctx.fillStyle = tp.color;
    ctx.textAlign = tp.align;
    ctx.textBaseline = 'top';
    if ('letterSpacing' in ctx && typeof tp.letterSpacing === 'number') {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${tp.letterSpacing}px`;
    }
    if (tp.shadow) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = Math.max(4, Math.round(tp.fontSize * 0.18));
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = Math.max(2, Math.round(tp.fontSize * 0.06));
    }
    drawWarpedTextOnContext(ctx, tp);
    ctx.restore();
    return;
  }

  if (layer.type === 'shape' && layer.shapeProps) {
    const sp = layer.shapeProps;
    ctx.save();
    ctx.beginPath();
    if (sp.kind === 'rect') {
      ctx.rect(0, 0, sp.width, sp.height);
    } else if (sp.kind === 'rounded') {
      const r = Math.min(sp.radius, Math.abs(sp.width) / 2, Math.abs(sp.height) / 2);
      ctx.roundRect(0, 0, sp.width, sp.height, r);
    } else if (sp.kind === 'ellipse') {
      ctx.ellipse(
        sp.width / 2,
        sp.height / 2,
        Math.abs(sp.width / 2),
        Math.abs(sp.height / 2),
        0,
        0,
        Math.PI * 2
      );
    } else if (sp.kind === 'polygon' || sp.kind === 'star') {
      const sides = Math.max(3, Math.min(20, Math.round(sp.sides || (sp.kind === 'star' ? 5 : 6))));
      const cx = sp.width / 2;
      const cy = sp.height / 2;
      const rx = Math.abs(sp.width / 2);
      const ry = Math.abs(sp.height / 2);
      if (sp.kind === 'polygon') {
        for (let i = 0; i < sides; i++) {
          const ang = (i / sides) * Math.PI * 2 - Math.PI / 2;
          const px = cx + Math.cos(ang) * rx;
          const py = cy + Math.sin(ang) * ry;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      } else {
        const inner = Math.max(0.18, Math.min(0.88, sp.innerRatio || 0.45));
        const total = sides * 2;
        for (let i = 0; i < total; i++) {
          const ang = (i / total) * Math.PI * 2 - Math.PI / 2;
          const mult = i % 2 === 0 ? 1 : inner;
          const px = cx + Math.cos(ang) * rx * mult;
          const py = cy + Math.sin(ang) * ry * mult;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      }
    } else if (sp.kind === 'line' || sp.kind === 'arrow') {
      ctx.moveTo(0, 0);
      ctx.lineTo(sp.width, sp.height);
    }

    if (sp.fillEnabled && sp.kind !== 'line' && sp.kind !== 'arrow') {
      ctx.fillStyle = sp.fill;
      ctx.fill();
    }
    if (sp.strokeWidth > 0) {
      ctx.strokeStyle = sp.stroke;
      ctx.lineWidth = sp.strokeWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      if (sp.kind === 'arrow') {
        const angle = Math.atan2(sp.height, sp.width);
        const headLen = Math.max(12, sp.strokeWidth * 4);
        ctx.beginPath();
        ctx.moveTo(sp.width, sp.height);
        ctx.lineTo(
          sp.width - headLen * Math.cos(angle - Math.PI / 6),
          sp.height - headLen * Math.sin(angle - Math.PI / 6)
        );
        ctx.moveTo(sp.width, sp.height);
        ctx.lineTo(
          sp.width - headLen * Math.cos(angle + Math.PI / 6),
          sp.height - headLen * Math.sin(angle + Math.PI / 6)
        );
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }

  // Default raster canvas
  ctx.drawImage(layer.canvas, 0, 0);
}

/**
 * Composites all visible layers onto a destination canvas (bottom-to-top).
 * Notice: layers[0] is the TOPMOST layer in Photoshop/PhotoCraft UI order,
 * so we composite from layers.length - 1 down to 0.
 */
export function compositeDocument(
  layers: DesktopShopLayer[],
  docWidth: number,
  docHeight: number,
  targetCanvas?: HTMLCanvasElement,
  options?: {
    drawCheckerboard?: boolean;
    checkerboardTheme?: 'dark' | 'passive' | 'light';
    channels?: ChannelVisibility;
  }
): HTMLCanvasElement {
  const out = targetCanvas || createOffscreenCanvas(docWidth, docHeight);
  if (out.width !== docWidth || out.height !== docHeight) {
    out.width = docWidth;
    out.height = docHeight;
  }
  const ctx = out.getContext('2d');
  if (!ctx) return out;

  ctx.clearRect(0, 0, docWidth, docHeight);

  if (options?.drawCheckerboard) {
    const tile = Math.max(12, Math.round(Math.min(docWidth, docHeight) / 80));
    const c1 =
      options.checkerboardTheme === 'light'
        ? '#F1F5F9'
        : options.checkerboardTheme === 'passive'
        ? '#CBD7EA'
        : '#182032';
    const c2 =
      options.checkerboardTheme === 'light'
        ? '#E2E8F0'
        : options.checkerboardTheme === 'passive'
        ? '#BCCAE0'
        : '#111827';
    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, docWidth, docHeight);
    ctx.fillStyle = c2;
    for (let y = 0; y < docHeight; y += tile) {
      for (let x = ((y / tile) % 2) * tile; x < docWidth; x += tile * 2) {
        ctx.fillRect(x, y, tile, tile);
      }
    }
  }

  // Helper to render a single layer into a doc-sized buffer (with transforms, CSS filters, and layer mask)
  const renderLayerBuffer = (layer: DesktopShopLayer): HTMLCanvasElement => {
    const buf = createOffscreenCanvas(docWidth, docHeight);
    const bctx = buf.getContext('2d');
    if (!bctx) return buf;

    bctx.save();
    const filterStr = buildCssFilterString(layer.adjustments);
    if (filterStr !== 'none') {
      bctx.filter = filterStr;
    }

    const cx =
      layer.type === 'raster'
        ? layer.canvas.width / 2
        : layer.type === 'shape' && layer.shapeProps
        ? layer.shapeProps.width / 2
        : 0;
    const cy =
      layer.type === 'raster'
        ? layer.canvas.height / 2
        : layer.type === 'shape' && layer.shapeProps
        ? layer.shapeProps.height / 2
        : 0;

    if (layer.rotation !== 0 || layer.scaleX !== 1 || layer.scaleY !== 1) {
      bctx.translate(layer.x + cx, layer.y + cy);
      bctx.rotate((layer.rotation * Math.PI) / 180);
      bctx.scale(layer.scaleX, layer.scaleY);
      bctx.translate(-cx, -cy);
    } else if (layer.x !== 0 || layer.y !== 0) {
      bctx.translate(layer.x, layer.y);
    }

    drawLayerContent(bctx, layer, docWidth, docHeight);
    bctx.restore();

    // Apply Layer Mask if present & enabled
    if (layer.maskCanvas && layer.maskEnabled !== false) {
      bctx.save();
      bctx.globalCompositeOperation = layer.maskInverted ? 'destination-out' : 'destination-in';
      bctx.drawImage(layer.maskCanvas, 0, 0, docWidth, docHeight);
      bctx.restore();
    }

    return buf;
  };

  // Map group folder metadata for visibility/opacity inheritance
  const groupMap = new Map<string, DesktopShopLayer>();
  for (const l of layers) {
    if (l.type === 'group') groupMap.set(l.id, l);
  }
  const getEffectiveVisibility = (layer: DesktopShopLayer): boolean => {
    if (!layer.visible) return false;
    let pid = layer.parentId;
    while (pid) {
      const g = groupMap.get(pid);
      if (!g) break;
      if (!g.visible) return false;
      pid = g.parentId;
    }
    return true;
  };
  const getEffectiveOpacity = (layer: DesktopShopLayer): number => {
    let op = layer.opacity / 100;
    let pid = layer.parentId;
    while (pid) {
      const g = groupMap.get(pid);
      if (!g) break;
      op *= g.opacity / 100;
      pid = g.parentId;
    }
    return Math.max(0, Math.min(1, op));
  };

  // Composite bottom-to-top
  let lastBaseAlphaBuffer: HTMLCanvasElement | null = null;

  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i];
    if (layer.type === 'group') continue;

    const effVisible = getEffectiveVisibility(layer);
    const effOpacity = getEffectiveOpacity(layer);
    if (!effVisible || effOpacity <= 0) {
      if (!layer.clippingMask) {
        lastBaseAlphaBuffer = null;
      }
      continue;
    }

    // Non-destructive Adjustment Layer: transforms the current accumulated composite underneath
    if (layer.type === 'adjustment' && layer.adjustmentKind) {
      const snap = createOffscreenCanvas(docWidth, docHeight);
      const sctx = snap.getContext('2d');
      if (sctx) {
        sctx.drawImage(out, 0, 0);
        applyAdjustmentLayerToCanvas(snap, layer.adjustmentKind, layer.adjustmentConfig || {});
        if (layer.maskCanvas && layer.maskEnabled !== false) {
          sctx.save();
          sctx.globalCompositeOperation = layer.maskInverted ? 'destination-out' : 'destination-in';
          sctx.drawImage(layer.maskCanvas, 0, 0, docWidth, docHeight);
          sctx.restore();
        }
        if (layer.clippingMask && lastBaseAlphaBuffer) {
          sctx.save();
          sctx.globalCompositeOperation = 'destination-in';
          sctx.drawImage(lastBaseAlphaBuffer, 0, 0);
          sctx.restore();
        }
        ctx.save();
        ctx.globalAlpha = effOpacity;
        ctx.globalCompositeOperation = layer.blendMode;
        ctx.drawImage(snap, 0, 0);
        ctx.restore();
      }
      continue;
    }

    const usesStyles = hasActiveLayerStyles(layer.styles);
    const usesMask = Boolean(layer.maskCanvas && layer.maskEnabled !== false);
    const usesClip = Boolean(layer.clippingMask && lastBaseAlphaBuffer);
    const nextLayerAboveClips = i > 0 && Boolean(layers[i - 1]?.clippingMask);

    if (usesStyles || usesMask || usesClip || nextLayerAboveClips) {
      const layerBuf = renderLayerBuffer(layer);

      if (!layer.clippingMask) {
        lastBaseAlphaBuffer = layerBuf;
      }

      if (usesClip && lastBaseAlphaBuffer) {
        const clipped = createOffscreenCanvas(docWidth, docHeight);
        const cctx = clipped.getContext('2d');
        if (cctx) {
          drawCanvasWithLayerStyles(cctx, layerBuf, layer.styles, docWidth, docHeight);
          cctx.globalCompositeOperation = 'destination-in';
          cctx.drawImage(lastBaseAlphaBuffer, 0, 0);
          ctx.save();
          ctx.globalAlpha = effOpacity;
          ctx.globalCompositeOperation = layer.blendMode;
          ctx.drawImage(clipped, 0, 0);
          ctx.restore();
        }
      } else {
        ctx.save();
        ctx.globalAlpha = effOpacity;
        ctx.globalCompositeOperation = layer.blendMode;
        drawCanvasWithLayerStyles(ctx, layerBuf, layer.styles, docWidth, docHeight);
        ctx.restore();
      }
    } else {
      lastBaseAlphaBuffer = null;
      ctx.save();
      ctx.globalAlpha = effOpacity;
      ctx.globalCompositeOperation = layer.blendMode;

      const filterStr = buildCssFilterString(layer.adjustments);
      if (filterStr !== 'none') {
        ctx.filter = filterStr;
      }

      const cx =
        layer.type === 'raster'
          ? layer.canvas.width / 2
          : layer.type === 'shape' && layer.shapeProps
          ? layer.shapeProps.width / 2
          : 0;
      const cy =
        layer.type === 'raster'
          ? layer.canvas.height / 2
          : layer.type === 'shape' && layer.shapeProps
          ? layer.shapeProps.height / 2
          : 0;

      if (layer.rotation !== 0 || layer.scaleX !== 1 || layer.scaleY !== 1) {
        ctx.translate(layer.x + cx, layer.y + cy);
        ctx.rotate((layer.rotation * Math.PI) / 180);
        ctx.scale(layer.scaleX, layer.scaleY);
        ctx.translate(-cx, -cy);
      } else if (layer.x !== 0 || layer.y !== 0) {
        ctx.translate(layer.x, layer.y);
      }

      drawLayerContent(ctx, layer, docWidth, docHeight);
      ctx.restore();
    }

    // Non-destructive Temperature tint pass (per-layer)
    if (layer.adjustments.temperature !== 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      const intensity = Math.min(0.45, Math.abs(layer.adjustments.temperature) / 200);
      ctx.fillStyle =
        layer.adjustments.temperature > 0
          ? `rgba(255, 168, 64, ${intensity})`
          : `rgba(64, 156, 255, ${intensity})`;
      ctx.fillRect(0, 0, docWidth, docHeight);
      ctx.restore();
    }

    // Non-destructive Vignette pass (per-layer)
    if (layer.adjustments.vignette > 0) {
      ctx.save();
      const vStrength = (layer.adjustments.vignette / 100) * 0.85;
      const radius = Math.hypot(docWidth, docHeight) * 0.55;
      const grad = ctx.createRadialGradient(
        docWidth / 2,
        docHeight / 2,
        radius * 0.35,
        docWidth / 2,
        docHeight / 2,
        radius
      );
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(0,0,0,${vStrength})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, docWidth, docHeight);
      ctx.restore();
    }
  }

  if (options?.channels && (!options.channels.r || !options.channels.g || !options.channels.b)) {
    applyChannelVisibility(out, options.channels);
  }

  return out;
}

/**
 * Rasterizes a single layer (baking its transforms & adjustments into a clean raster canvas).
 */
export function rasterizeLayer(
  layer: DesktopShopLayer,
  docWidth: number,
  docHeight: number
): HTMLCanvasElement {
  const temp = compositeDocument([layer], docWidth, docHeight);
  return temp;
}

/**
 * Scanline flood fill on a raster canvas.
 */
export function floodFillCanvas(
  canvas: HTMLCanvasElement,
  startX: number,
  startY: number,
  fillHex: string,
  tolerance = 28
): boolean {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const w = canvas.width;
  const h = canvas.height;
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return false;

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  const targetIdx = (sy * w + sx) * 4;
  const tr = data[targetIdx];
  const tg = data[targetIdx + 1];
  const tb = data[targetIdx + 2];
  const ta = data[targetIdx + 3];

  const clean = fillHex.replace('#', '');
  const fr = parseInt(clean.slice(0, 2), 16) || 0;
  const fg = parseInt(clean.slice(2, 4), 16) || 0;
  const fb = parseInt(clean.slice(4, 6), 16) || 0;
  const fa = 255;

  if (
    Math.abs(tr - fr) <= 2 &&
    Math.abs(tg - fg) <= 2 &&
    Math.abs(tb - fb) <= 2 &&
    Math.abs(ta - fa) <= 2
  ) {
    return false;
  }

  const visited = new Uint8Array(w * h);
  const stack: number[] = [sx, sy];

  const matches = (idx: number) =>
    Math.abs(data[idx] - tr) <= tolerance &&
    Math.abs(data[idx + 1] - tg) <= tolerance &&
    Math.abs(data[idx + 2] - tb) <= tolerance &&
    Math.abs(data[idx + 3] - ta) <= tolerance;

  while (stack.length > 0) {
    const y = stack.pop()!;
    const x = stack.pop()!;

    let lx = x;
    while (lx >= 0 && !visited[y * w + lx] && matches((y * w + lx) * 4)) {
      lx--;
    }
    lx++;

    let spanAbove = false;
    let spanBelow = false;

    while (lx < w && !visited[y * w + lx] && matches((y * w + lx) * 4)) {
      const pIdx = y * w + lx;
      visited[pIdx] = 1;
      const dIdx = pIdx * 4;
      data[dIdx] = fr;
      data[dIdx + 1] = fg;
      data[dIdx + 2] = fb;
      data[dIdx + 3] = fa;

      if (y > 0) {
        const upMatches = !visited[(y - 1) * w + lx] && matches(((y - 1) * w + lx) * 4);
        if (!spanAbove && upMatches) {
          stack.push(lx, y - 1);
          spanAbove = true;
        } else if (spanAbove && !upMatches) {
          spanAbove = false;
        }
      }

      if (y < h - 1) {
        const downMatches = !visited[(y + 1) * w + lx] && matches(((y + 1) * w + lx) * 4);
        if (!spanBelow && downMatches) {
          stack.push(lx, y + 1);
          spanBelow = true;
        } else if (spanBelow && !downMatches) {
          spanBelow = false;
        }
      }
      lx++;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return true;
}

/**
 * Destructive pixel filters (Sharpen, Film Grain, Pixelate, Posterize, Auto-Levels).
 */
export function applySharpenFilter(canvas: HTMLCanvasElement, amount = 0.6) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const src = ctx.getImageData(0, 0, w, h);
  const dst = ctx.createImageData(w, h);
  const s = src.data;
  const d = dst.data;

  const center = 1 + 4 * amount;
  const side = -amount;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
        d[idx] = s[idx];
        d[idx + 1] = s[idx + 1];
        d[idx + 2] = s[idx + 2];
        d[idx + 3] = s[idx + 3];
        continue;
      }
      const up = ((y - 1) * w + x) * 4;
      const dn = ((y + 1) * w + x) * 4;
      const lt = (y * w + (x - 1)) * 4;
      const rt = (y * w + (x + 1)) * 4;
      for (let c = 0; c < 3; c++) {
        const val =
          s[idx + c] * center +
          (s[up + c] + s[dn + c] + s[lt + c] + s[rt + c]) * side;
        d[idx + c] = Math.max(0, Math.min(255, Math.round(val)));
      }
      d[idx + 3] = s[idx + 3];
    }
  }
  ctx.putImageData(dst, 0, 0);
}

export function applyFilmGrainFilter(canvas: HTMLCanvasElement, intensity = 22) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const noise = (Math.random() - 0.5) * intensity * 2;
    data[i] = Math.max(0, Math.min(255, data[i] + noise));
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + noise));
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + noise));
  }
  ctx.putImageData(imgData, 0, 0);
}

export function applyPosterizeFilter(canvas: HTMLCanvasElement, levels = 6) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imgData.data;
  const step = 255 / Math.max(2, levels - 1);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = Math.round(Math.round(data[i] / step) * step);
    data[i + 1] = Math.round(Math.round(data[i + 1] / step) * step);
    data[i + 2] = Math.round(Math.round(data[i + 2] / step) * step);
  }
  ctx.putImageData(imgData, 0, 0);
}

export function applyPixelateFilter(canvas: HTMLCanvasElement, blockSize = 14) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const sw = Math.max(1, Math.round(w / blockSize));
  const sh = Math.max(1, Math.round(h / blockSize));
  const tiny = createOffscreenCanvas(sw, sh);
  const tctx = tiny.getContext('2d');
  if (!tctx) return;
  tctx.drawImage(canvas, 0, 0, sw, sh);
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tiny, 0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
}

export function applyAutoContrastFilter(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imgData.data;
  let minR = 255, maxR = 0, minG = 255, maxG = 0, minB = 255, maxB = 0;
  for (let i = 0; i < data.length; i += 16) {
    if (data[i + 3] < 20) continue;
    if (data[i] < minR) minR = data[i];
    if (data[i] > maxR) maxR = data[i];
    if (data[i + 1] < minG) minG = data[i + 1];
    if (data[i + 1] > maxG) maxG = data[i + 1];
    if (data[i + 2] < minB) minB = data[i + 2];
    if (data[i + 2] > maxB) maxB = data[i + 2];
  }
  const scaleR = maxR > minR ? 255 / (maxR - minR) : 1;
  const scaleG = maxG > minG ? 255 / (maxG - minG) : 1;
  const scaleB = maxB > minB ? 255 / (maxB - minB) : 1;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    data[i] = Math.max(0, Math.min(255, (data[i] - minR) * scaleR));
    data[i + 1] = Math.max(0, Math.min(255, (data[i + 1] - minG) * scaleG));
    data[i + 2] = Math.max(0, Math.min(255, (data[i + 2] - minB) * scaleB));
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Fast 64-bin RGB + Luminance histogram for the Info inspector.
 */
export function computeHistogram(canvas: HTMLCanvasElement): {
  r: number[];
  g: number[];
  b: number[];
  l: number[];
} {
  const bins = 64;
  const r = new Array<number>(bins).fill(0);
  const g = new Array<number>(bins).fill(0);
  const b = new Array<number>(bins).fill(0);
  const l = new Array<number>(bins).fill(0);

  const sampleSize = 180;
  const sample = createOffscreenCanvas(sampleSize, sampleSize);
  const sctx = sample.getContext('2d');
  if (!sctx) return { r, g, b, l };

  sctx.drawImage(canvas, 0, 0, sampleSize, sampleSize);
  const data = sctx.getImageData(0, 0, sampleSize, sampleSize).data;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 10) continue;
    const rv = data[i];
    const gv = data[i + 1];
    const bv = data[i + 2];
    const lv = Math.round(0.2126 * rv + 0.7152 * gv + 0.0722 * bv);
    r[rv >> 2]++;
    g[gv >> 2]++;
    b[bv >> 2]++;
    l[lv >> 2]++;
  }

  return { r, g, b, l };
}

function mapPsdBlendMode(psdMode?: string): BlendMode {
  if (!psdMode) return 'source-over';
  const normalized = psdMode.toLowerCase();
  const match = BLEND_MODE_OPTIONS.find((b) => b.psdKey === normalized);
  return match ? match.value : 'source-over';
}

function mapBlendModeToPsd(mode: BlendMode): PsdBlendMode {
  const match = BLEND_MODE_OPTIONS.find((b) => b.value === mode);
  return (match?.psdKey || 'normal') as PsdBlendMode;
}

/**
 * Native Layered PSD Importer powered by ag-psd.
 */
export function importPsdBuffer(buffer: ArrayBuffer): {
  width: number;
  height: number;
  layers: DesktopShopLayer[];
} {
  const psd = readPsd(buffer, {
    skipLayerImageData: false,
    skipCompositeImageData: false,
    skipThumbnail: true,
  });

  const width = Math.max(1, psd.width || 1920);
  const height = Math.max(1, psd.height || 1080);
  const extracted: DesktopShopLayer[] = [];

  const walk = (children?: PsdLayer[]) => {
    if (!children) return;
    // ag-psd stores children bottom-to-top; DesktopShop UI stores top-to-bottom
    for (let i = children.length - 1; i >= 0; i--) {
      const child = children[i];
      if (child.children && child.children.length > 0) {
        walk(child.children);
        continue;
      }
      if (!child.canvas) continue;
      const fullCanvas = createOffscreenCanvas(width, height);
      const ctx = fullCanvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(child.canvas, child.left || 0, child.top || 0);
      }
      extracted.push({
        id: generateLayerId(),
        name: child.name || `PSD Layer ${extracted.length + 1}`,
        type: 'raster',
        visible: !child.hidden,
        locked: false,
        opacity: Math.round((child.opacity !== undefined ? child.opacity : 1) * 100),
        blendMode: mapPsdBlendMode(child.blendMode),
        x: 0,
        y: 0,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        canvas: fullCanvas,
        adjustments: { ...DEFAULT_ADJUSTMENTS },
      });
    }
  };

  walk(psd.children);

  if (extracted.length === 0 && psd.canvas) {
    const base = createOffscreenCanvas(width, height);
    const ctx = base.getContext('2d');
    if (ctx) ctx.drawImage(psd.canvas, 0, 0);
    extracted.push({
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
      canvas: base,
      adjustments: { ...DEFAULT_ADJUSTMENTS },
    });
  }

  return { width, height, layers: extracted };
}

/**
 * Native Layered PSD Exporter powered by ag-psd.
 */
export function exportDocumentToPsdBlob(
  layers: DesktopShopLayer[],
  docWidth: number,
  docHeight: number
): Blob {
  const composite = compositeDocument(layers, docWidth, docHeight);
  // ag-psd expects children bottom-to-top
  const psdChildren: PsdLayer[] = [];
  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i];
    const raster = rasterizeLayer(layer, docWidth, docHeight);
    psdChildren.push({
      name: layer.name,
      hidden: !layer.visible,
      opacity: Math.max(0, Math.min(1, layer.opacity / 100)),
      blendMode: mapBlendModeToPsd(layer.blendMode),
      left: 0,
      top: 0,
      canvas: raster,
    });
  }

  const psdDoc: Psd = {
    width: docWidth,
    height: docHeight,
    channels: 4,
    bitsPerChannel: 8,
    canvas: composite,
    children: psdChildren,
  };

  const buffer = writePsd(psdDoc, { generateThumbnail: false });
  return new Blob([buffer], { type: 'application/octet-stream' });
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

export function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

/**
 * Helper to build a selection clipping path on a 2D context, honoring both normal and inverted selections.
 */
export function clipContextToSelection(
  ctx: CanvasRenderingContext2D,
  selection: SelectionRect,
  offsetX = 0,
  offsetY = 0,
  canvasWidth = ctx.canvas.width,
  canvasHeight = ctx.canvas.height
): void {
  const sx = selection.x - offsetX;
  const sy = selection.y - offsetY;
  ctx.beginPath();
  if (selection.inverted) {
    ctx.rect(0, 0, canvasWidth, canvasHeight);
  }
  if (selection.shape === 'lasso' && selection.polygon && selection.polygon.length >= 3) {
    ctx.moveTo(selection.polygon[0].x - offsetX, selection.polygon[0].y - offsetY);
    for (let i = 1; i < selection.polygon.length; i++) {
      ctx.lineTo(selection.polygon[i].x - offsetX, selection.polygon[i].y - offsetY);
    }
    ctx.closePath();
  } else if (selection.shape === 'ellipse') {
    ctx.ellipse(
      sx + selection.w / 2,
      sy + selection.h / 2,
      Math.max(0.5, Math.abs(selection.w / 2)),
      Math.max(0.5, Math.abs(selection.h / 2)),
      0,
      0,
      Math.PI * 2
    );
  } else {
    ctx.rect(sx, sy, selection.w, selection.h);
  }
  ctx.clip(selection.inverted ? 'evenodd' : 'nonzero');
}

/**
 * Runs a destructive pixel filter while respecting any active selection (marquee, lasso, magic wand, or feathered mask).
 */
export function applyFilterWithSelection(
  canvas: HTMLCanvasElement,
  filterFn: (target: HTMLCanvasElement) => void,
  selection?: SelectionRect | null,
  layerX = 0,
  layerY = 0
): void {
  if (!selection || selection.w <= 1 || selection.h <= 1) {
    filterFn(canvas);
    return;
  }
  const filtered = cloneCanvas(canvas);
  filterFn(filtered);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (selection.maskCanvas) {
    const mask = buildSelectionMaskCanvas(
      selection,
      Math.max(canvas.width + Math.abs(layerX), selection.maskCanvas.width),
      Math.max(canvas.height + Math.abs(layerY), selection.maskCanvas.height)
    );
    const maskedFiltered = createOffscreenCanvas(canvas.width, canvas.height);
    const mfctx = maskedFiltered.getContext('2d');
    if (mfctx) {
      mfctx.drawImage(filtered, 0, 0);
      mfctx.globalCompositeOperation = 'destination-in';
      mfctx.drawImage(mask, -layerX, -layerY);

      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.drawImage(mask, -layerX, -layerY);
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(maskedFiltered, 0, 0);
      ctx.restore();
    }
    return;
  }

  ctx.save();
  clipContextToSelection(ctx, selection, layerX, layerY, canvas.width, canvas.height);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(filtered, 0, 0);
  ctx.restore();
}

/**
 * Edge-clamped Gaussian blur using native GPU-accelerated Canvas filter without transparent edge haloing.
 */
export function applyGaussianBlurFilter(canvas: HTMLCanvasElement, radius = 6): void {
  const r = Math.max(0.5, Math.min(80, radius));
  const w = canvas.width;
  const h = canvas.height;
  const pad = Math.ceil(r * 2);
  const padded = createOffscreenCanvas(w + pad * 2, h + pad * 2);
  const pctx = padded.getContext('2d');
  if (!pctx) return;

  // Draw center + edge-replicated borders to eliminate alpha edge darkening
  pctx.drawImage(canvas, pad, pad);
  pctx.drawImage(canvas, 0, 0, w, 1, pad, 0, w, pad);
  pctx.drawImage(canvas, 0, h - 1, w, 1, pad, pad + h, w, pad);
  pctx.drawImage(canvas, 0, 0, 1, h, 0, pad, pad, h);
  pctx.drawImage(canvas, w - 1, 0, 1, h, pad + w, pad, pad, h);

  const blurred = createOffscreenCanvas(w + pad * 2, h + pad * 2);
  const bctx = blurred.getContext('2d');
  if (!bctx) return;
  bctx.filter = `blur(${r}px)`;
  bctx.drawImage(padded, 0, 0);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(blurred, pad, pad, w, h, 0, 0, w, h);
}

/**
 * Separable fast Box Blur.
 */
export function applyBoxBlurFilter(canvas: HTMLCanvasElement, radius = 4): void {
  const r = Math.max(1, Math.min(24, Math.round(radius)));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const imgData = ctx.getImageData(0, 0, w, h);
  const src = imgData.data;
  const temp = new Uint8ClampedArray(src.length);
  const out = new Uint8ClampedArray(src.length);
  const div = r * 2 + 1;

  // Horizontal pass
  for (let y = 0; y < h; y++) {
    let sr = 0, sg = 0, sb = 0, sa = 0;
    for (let k = -r; k <= r; k++) {
      const cx = Math.max(0, Math.min(w - 1, k));
      const i = (y * w + cx) * 4;
      sr += src[i]; sg += src[i + 1]; sb += src[i + 2]; sa += src[i + 3];
    }
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      temp[idx] = sr / div;
      temp[idx + 1] = sg / div;
      temp[idx + 2] = sb / div;
      temp[idx + 3] = sa / div;
      const rx = Math.max(0, x - r);
      const ax = Math.min(w - 1, x + r + 1);
      const ri = (y * w + rx) * 4;
      const ai = (y * w + ax) * 4;
      sr += src[ai] - src[ri];
      sg += src[ai + 1] - src[ri + 1];
      sb += src[ai + 2] - src[ri + 2];
      sa += src[ai + 3] - src[ri + 3];
    }
  }

  // Vertical pass
  for (let x = 0; x < w; x++) {
    let sr = 0, sg = 0, sb = 0, sa = 0;
    for (let k = -r; k <= r; k++) {
      const cy = Math.max(0, Math.min(h - 1, k));
      const i = (cy * w + x) * 4;
      sr += temp[i]; sg += temp[i + 1]; sb += temp[i + 2]; sa += temp[i + 3];
    }
    for (let y = 0; y < h; y++) {
      const idx = (y * w + x) * 4;
      out[idx] = sr / div;
      out[idx + 1] = sg / div;
      out[idx + 2] = sb / div;
      out[idx + 3] = sa / div;
      const ry = Math.max(0, y - r);
      const ay = Math.min(h - 1, y + r + 1);
      const ri = (ry * w + x) * 4;
      const ai = (ay * w + x) * 4;
      sr += temp[ai] - temp[ri];
      sg += temp[ai + 1] - temp[ri + 1];
      sb += temp[ai + 2] - temp[ri + 2];
      sa += temp[ai + 3] - temp[ri + 3];
    }
  }

  imgData.data.set(out);
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Directional Motion Blur filter.
 */
export function applyMotionBlurFilter(canvas: HTMLCanvasElement, distance = 18, angleDeg = 0): void {
  const dist = Math.max(2, Math.min(80, Math.round(distance)));
  const samples = Math.min(24, Math.max(6, Math.round(dist / 2) * 2));
  const rad = (angleDeg * Math.PI) / 180;
  const dx = Math.cos(rad) * dist;
  const dy = Math.sin(rad) * dist;

  const orig = cloneCanvas(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  for (let i = 0; i < samples; i++) {
    const t = samples === 1 ? 0 : i / (samples - 1) - 0.5;
    ctx.globalAlpha = 1 / (i + 1);
    ctx.drawImage(orig, dx * t, dy * t);
  }
  ctx.restore();
}

/**
 * Unsharp Mask: orig + amount * (orig - gaussianBlur(orig, radius))
 */
export function applyUnsharpMaskFilter(canvas: HTMLCanvasElement, amount = 1.2, radius = 2.5): void {
  const blurred = cloneCanvas(canvas);
  applyGaussianBlurFilter(blurred, radius);

  const ctx = canvas.getContext('2d');
  const bctx = blurred.getContext('2d');
  if (!ctx || !bctx) return;

  const origData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const blurData = bctx.getImageData(0, 0, canvas.width, canvas.height);
  const o = origData.data;
  const b = blurData.data;

  for (let i = 0; i < o.length; i += 4) {
    o[i] = Math.max(0, Math.min(255, o[i] + amount * (o[i] - b[i])));
    o[i + 1] = Math.max(0, Math.min(255, o[i + 1] + amount * (o[i + 1] - b[i + 1])));
    o[i + 2] = Math.max(0, Math.min(255, o[i + 2] + amount * (o[i + 2] - b[i + 2])));
  }
  ctx.putImageData(origData, 0, 0);
}

/**
 * 3x3 Relief Emboss filter.
 */
export function applyEmbossFilter(canvas: HTMLCanvasElement, strength = 1.2): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const imgData = ctx.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(imgData.data);
  const dst = imgData.data;
  const s = Math.max(0.2, Math.min(4, strength));

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = (y * w + x) * 4;
      const tl = ((y - 1) * w + (x - 1)) * 4;
      const br = ((y + 1) * w + (x + 1)) * 4;
      for (let c = 0; c < 3; c++) {
        const diff = (src[br + c] - src[tl + c]) * s;
        dst[idx + c] = Math.max(0, Math.min(255, 128 + diff));
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Sobel Edge Detect filter.
 */
export function applyEdgeDetectFilter(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const imgData = ctx.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(imgData.data);
  const dst = imgData.data;

  const luma = (px: number, py: number) => {
    const i = (py * w + px) * 4;
    return 0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2];
  };

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const gx =
        -luma(x - 1, y - 1) + luma(x + 1, y - 1) -
        2 * luma(x - 1, y) + 2 * luma(x + 1, y) -
        luma(x - 1, y + 1) + luma(x + 1, y + 1);
      const gy =
        -luma(x - 1, y - 1) - 2 * luma(x, y - 1) - luma(x + 1, y - 1) +
        luma(x - 1, y + 1) + 2 * luma(x, y + 1) + luma(x + 1, y + 1);
      const mag = Math.min(255, Math.sqrt(gx * gx + gy * gy));
      const idx = (y * w + x) * 4;
      dst[idx] = mag;
      dst[idx + 1] = mag;
      dst[idx + 2] = mag;
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Black & White Threshold cutoff filter.
 */
export function applyThresholdFilter(canvas: HTMLCanvasElement, cutoff = 128): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const v = lum >= cutoff ? 255 : 0;
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Solarize (Sabattier effect) — inverts channels above threshold.
 */
export function applySolarizeFilter(canvas: HTMLCanvasElement, threshold = 128): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    if (d[i] > threshold) d[i] = 255 - d[i];
    if (d[i + 1] > threshold) d[i + 1] = 255 - d[i + 1];
    if (d[i + 2] > threshold) d[i + 2] = 255 - d[i + 2];
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Invert RGB pixels destructively.
 */
export function applyInvertPixelsFilter(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    d[i] = 255 - d[i];
    d[i + 1] = 255 - d[i + 1];
    d[i + 2] = 255 - d[i + 2];
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Desaturate pixels to perceptual luminance grayscale.
 */
export function applyDesaturatePixelsFilter(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const g = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    d[i] = g;
    d[i + 1] = g;
    d[i + 2] = g;
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Warm vintage Sepia tone pixel filter.
 */
export function applySepiaPixelsFilter(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2];
    d[i] = Math.min(255, 0.393 * r + 0.769 * g + 0.189 * b);
    d[i + 1] = Math.min(255, 0.349 * r + 0.686 * g + 0.168 * b);
    d[i + 2] = Math.min(255, 0.272 * r + 0.534 * g + 0.131 * b);
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Auto Color (Gray-world automatic white balance + subtle contrast normalization).
 */
export function applyAutoColorFilter(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imgData.data;
  let sr = 0, sg = 0, sb = 0, count = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 10) continue;
    sr += d[i];
    sg += d[i + 1];
    sb += d[i + 2];
    count++;
  }
  if (count === 0) return;
  const mr = sr / count;
  const mg = sg / count;
  const mb = sb / count;
  const avg = (mr + mg + mb) / 3;
  const kr = Math.max(0.6, Math.min(1.6, avg / Math.max(1, mr)));
  const kg = Math.max(0.6, Math.min(1.6, avg / Math.max(1, mg)));
  const kb = Math.max(0.6, Math.min(1.6, avg / Math.max(1, mb)));

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 10) continue;
    d[i] = Math.max(0, Math.min(255, d[i] * kr));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] * kg));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] * kb));
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Auto Tone (independent per-channel 1%/99% histogram stretch).
 */
export function applyAutoToneFilter(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imgData.data;
  const histR = new Uint32Array(256);
  const histG = new Uint32Array(256);
  const histB = new Uint32Array(256);
  let total = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 10) continue;
    histR[d[i]]++;
    histG[d[i + 1]]++;
    histB[d[i + 2]]++;
    total++;
  }
  if (total === 0) return;
  const findBounds = (hist: Uint32Array) => {
    let low = 0, high = 255, acc = 0;
    const lowTarget = total * 0.008;
    const highTarget = total * 0.992;
    for (let i = 0; i < 256; i++) {
      acc += hist[i];
      if (acc >= lowTarget) { low = i; break; }
    }
    acc = 0;
    for (let i = 0; i < 256; i++) {
      acc += hist[i];
      if (acc >= highTarget) { high = i; break; }
    }
    return { low, scale: 255 / Math.max(1, high - low) };
  };
  const bR = findBounds(histR);
  const bG = findBounds(histG);
  const bB = findBounds(histB);

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 10) continue;
    d[i] = Math.max(0, Math.min(255, (d[i] - bR.low) * bR.scale));
    d[i + 1] = Math.max(0, Math.min(255, (d[i + 1] - bG.low) * bG.scale));
    d[i + 2] = Math.max(0, Math.min(255, (d[i + 2] - bB.low) * bB.scale));
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Swap RGB color channels for creative duotone / surreal palettes.
 */
export function applyChannelSwapFilter(canvas: HTMLCanvasElement, mode: 'rbg' | 'gbr' | 'bgr'): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2];
    if (mode === 'rbg') {
      d[i] = r; d[i + 1] = b; d[i + 2] = g;
    } else if (mode === 'gbr') {
      d[i] = g; d[i + 1] = b; d[i + 2] = r;
    } else {
      d[i] = b; d[i + 1] = g; d[i + 2] = r;
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * 3x3 Median Denoise filter to strip salt-and-pepper noise while preserving sharp edges.
 */
export function applyMedianDenoiseFilter(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const imgData = ctx.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(imgData.data);
  const dst = imgData.data;
  const winR = new Uint8Array(9);
  const winG = new Uint8Array(9);
  const winB = new Uint8Array(9);

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      let n = 0;
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const i = ((y + ky) * w + (x + kx)) * 4;
          winR[n] = src[i];
          winG[n] = src[i + 1];
          winB[n] = src[i + 2];
          n++;
        }
      }
      winR.sort();
      winG.sort();
      winB.sort();
      const idx = (y * w + x) * 4;
      dst[idx] = winR[4];
      dst[idx + 1] = winG[4];
      dst[idx + 2] = winB[4];
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Bake radial vignette directly onto a raster canvas.
 */
export function applyVignetteBakeFilter(canvas: HTMLCanvasElement, strength = 55): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const grad = ctx.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.22,
    w / 2,
    h / 2,
    Math.hypot(w, h) * 0.56
  );
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, `rgba(0,0,0,${Math.max(0, Math.min(0.95, (strength / 100) * 0.88))})`);
  ctx.save();
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/**
 * Rotate or flip an entire canvas by 90° CW, 90° CCW, 180°, Flip Horizontal, or Flip Vertical.
 */
export function transformCanvasGeometry(
  source: HTMLCanvasElement,
  op: 'cw' | 'ccw' | '180' | 'flipH' | 'flipV'
): HTMLCanvasElement {
  const sw = source.width;
  const sh = source.height;
  const swapDims = op === 'cw' || op === 'ccw';
  const out = createOffscreenCanvas(swapDims ? sh : sw, swapDims ? sw : sh);
  const ctx = out.getContext('2d');
  if (!ctx) return out;

  ctx.save();
  if (op === 'cw') {
    ctx.translate(sh, 0);
    ctx.rotate(Math.PI / 2);
  } else if (op === 'ccw') {
    ctx.translate(0, sw);
    ctx.rotate(-Math.PI / 2);
  } else if (op === '180') {
    ctx.translate(sw, sh);
    ctx.rotate(Math.PI);
  } else if (op === 'flipH') {
    ctx.translate(sw, 0);
    ctx.scale(-1, 1);
  } else if (op === 'flipV') {
    ctx.translate(0, sh);
    ctx.scale(1, -1);
  }
  ctx.drawImage(source, 0, 0);
  ctx.restore();
  return out;
}

/**
 * Resize canvas dimensions (without scaling artwork) using a 3x3 anchor grid (0=start, 1=center, 2=end).
 */
export function computeAnchorOffset(
  oldSize: number,
  newSize: number,
  anchor: 0 | 1 | 2
): number {
  if (anchor === 0) return 0;
  if (anchor === 1) return Math.round((newSize - oldSize) / 2);
  return newSize - oldSize;
}

/**
 * Compute tightest bounding box of non-transparent pixels for Image > Trim Transparent Pixels.
 */
export function computeTrimBounds(
  canvas: HTMLCanvasElement
): { x: number; y: number; w: number; h: number } | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const w = canvas.width;
  const h = canvas.height;
  const d = ctx.getImageData(0, 0, w, h).data;

  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = d[(y * w + x) * 4 + 3];
      if (a > 4) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

/**
 * Stroke a selection rectangle/ellipse or full canvas border onto a raster canvas.
 */
export function strokeRegionOnCanvas(
  canvas: HTMLCanvasElement,
  selection: SelectionRect | null,
  layerX: number,
  layerY: number,
  color: string,
  width: number,
  position: 'inside' | 'center' | 'outside',
  opacity = 100
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const strokeW = Math.max(1, Math.min(200, width));
  const rx = selection ? selection.x - layerX : 0;
  const ry = selection ? selection.y - layerY : 0;
  const rw = selection ? selection.w : canvas.width;
  const rh = selection ? selection.h : canvas.height;
  const isEllipse = selection?.shape === 'ellipse';
  const isLasso = selection?.shape === 'lasso' && selection.polygon && selection.polygon.length >= 3;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, opacity / 100));
  ctx.strokeStyle = color;

  const drawShapePath = (pad: number) => {
    ctx.beginPath();
    if (isLasso && selection?.polygon) {
      ctx.moveTo(selection.polygon[0].x - layerX, selection.polygon[0].y - layerY);
      for (let i = 1; i < selection.polygon.length; i++) {
        ctx.lineTo(selection.polygon[i].x - layerX, selection.polygon[i].y - layerY);
      }
      ctx.closePath();
    } else if (isEllipse) {
      ctx.ellipse(
        rx + rw / 2,
        ry + rh / 2,
        Math.max(1, rw / 2 + pad),
        Math.max(1, rh / 2 + pad),
        0,
        0,
        Math.PI * 2
      );
    } else {
      ctx.rect(rx - pad, ry - pad, Math.max(1, rw + pad * 2), Math.max(1, rh + pad * 2));
    }
  };

  if (position === 'inside') {
    drawShapePath(0);
    ctx.clip();
    ctx.lineWidth = strokeW * 2;
    drawShapePath(0);
    ctx.stroke();
  } else if (position === 'outside') {
    ctx.lineWidth = strokeW;
    drawShapePath(strokeW / 2);
    ctx.stroke();
  } else {
    ctx.lineWidth = strokeW;
    drawShapePath(0);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Fill a selection region (or entire layer) with a color and opacity, supporting masks & lasso.
 */
export function fillRegionOnCanvas(
  canvas: HTMLCanvasElement,
  selection: SelectionRect | null,
  layerX: number,
  layerY: number,
  color: string,
  opacity = 100
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (selection && selection.maskCanvas && selection.w > 1 && selection.h > 1) {
    const fillBuf = createOffscreenCanvas(canvas.width, canvas.height);
    const fctx = fillBuf.getContext('2d');
    if (fctx) {
      const mask = buildSelectionMaskCanvas(
        selection,
        Math.max(canvas.width + Math.abs(layerX), selection.maskCanvas.width),
        Math.max(canvas.height + Math.abs(layerY), selection.maskCanvas.height)
      );
      fctx.fillStyle = color;
      fctx.fillRect(0, 0, canvas.width, canvas.height);
      fctx.globalCompositeOperation = 'destination-in';
      fctx.drawImage(mask, -layerX, -layerY);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, opacity / 100));
      ctx.drawImage(fillBuf, 0, 0);
      ctx.restore();
    }
    return;
  }

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, opacity / 100));
  if (selection && selection.w > 1 && selection.h > 1) {
    clipContextToSelection(ctx, selection, layerX, layerY, canvas.width, canvas.height);
  }
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
}

