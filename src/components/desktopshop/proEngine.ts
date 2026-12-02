import {
  AdjustmentLayerConfig,
  AdjustmentLayerKind,
  ChannelVisibility,
  GradientStop,
  LayerStyles,
  SelectionRect,
  TextLayerProps,
  VectorPath,
  hasActiveLayerStyles,
} from './types';

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 0,
      parseInt(clean[1] + clean[1], 16) || 0,
      parseInt(clean[2] + clean[2], 16) || 0,
    ];
  }
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0,
  ];
}

/* ========================================================================== */
/* 1. SELECTION MASK ENGINE (MAGIC WAND, LASSO, FEATHER, MARCHING ANTS)       */
/* ========================================================================== */

/**
 * Generates an outline overlay canvas (marching-ants dashed contour) from an alpha mask canvas.
 */
export function buildSelectionOutlineCanvas(maskCanvas: HTMLCanvasElement, inverted = false): HTMLCanvasElement {
  const w = maskCanvas.width;
  const h = maskCanvas.height;
  const out = makeCanvas(w, h);
  const mctx = maskCanvas.getContext('2d');
  const octx = out.getContext('2d');
  if (!mctx || !octx) return out;

  const src = mctx.getImageData(0, 0, w, h).data;
  const img = octx.createImageData(w, h);
  const dst = img.data;

  const isInside = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return src[(y * w + x) * 4 + 3] >= 128;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!isInside(x, y)) continue;
      if (
        !isInside(x - 1, y) ||
        !isInside(x + 1, y) ||
        !isInside(x, y - 1) ||
        !isInside(x, y + 1)
      ) {
        const idx = (y * w + x) * 4;
        const dash = ((x + y) >> 2) & 1;
        if (dash === 0) {
          dst[idx] = inverted ? 252 : 255;
          dst[idx + 1] = inverted ? 211 : 255;
          dst[idx + 2] = inverted ? 77 : 255;
          dst[idx + 3] = 255;
        } else {
          dst[idx] = 15;
          dst[idx + 1] = 23;
          dst[idx + 2] = 42;
          dst[idx + 3] = 235;
        }
      }
    }
  }
  octx.putImageData(img, 0, 0);
  return out;
}

/**
 * Magic Wand Selection: selects contiguous or global pixels within color tolerance.
 */
export function magicWandSelect(
  sourceCanvas: HTMLCanvasElement,
  startX: number,
  startY: number,
  tolerance = 32,
  contiguous = true
): SelectionRect | null {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return null;

  const ctx = sourceCanvas.getContext('2d');
  if (!ctx) return null;
  const data = ctx.getImageData(0, 0, w, h).data;
  const tIdx = (sy * w + sx) * 4;
  const tr = data[tIdx];
  const tg = data[tIdx + 1];
  const tb = data[tIdx + 2];
  const ta = data[tIdx + 3];

  const maskCanvas = makeCanvas(w, h);
  const mctx = maskCanvas.getContext('2d');
  if (!mctx) return null;
  const maskImg = mctx.createImageData(w, h);
  const md = maskImg.data;

  const maxDiff = tolerance * 1.45;
  const matches = (i: number) =>
    Math.abs(data[i] - tr) <= maxDiff &&
    Math.abs(data[i + 1] - tg) <= maxDiff &&
    Math.abs(data[i + 2] - tb) <= maxDiff &&
    Math.abs(data[i + 3] - ta) <= maxDiff;

  let minX = w,
    minY = h,
    maxX = -1,
    maxY = -1;

  if (!contiguous) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        if (matches(idx)) {
          md[idx] = 255;
          md[idx + 1] = 255;
          md[idx + 2] = 255;
          md[idx + 3] = 255;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  } else {
    const visited = new Uint8Array(w * h);
    const stack = new Int32Array(w * h * 2);
    let sp = 0;
    stack[sp++] = sx;
    stack[sp++] = sy;

    while (sp > 0) {
      const cy = stack[--sp];
      const cx = stack[--sp];
      const pos = cy * w + cx;
      if (visited[pos]) continue;
      const idx = pos * 4;
      if (!matches(idx)) continue;

      visited[pos] = 1;
      md[idx] = 255;
      md[idx + 1] = 255;
      md[idx + 2] = 255;
      md[idx + 3] = 255;

      if (cx < minX) minX = cx;
      if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;

      if (cx > 0 && !visited[pos - 1]) {
        stack[sp++] = cx - 1;
        stack[sp++] = cy;
      }
      if (cx < w - 1 && !visited[pos + 1]) {
        stack[sp++] = cx + 1;
        stack[sp++] = cy;
      }
      if (cy > 0 && !visited[pos - w]) {
        stack[sp++] = cx;
        stack[sp++] = cy - 1;
      }
      if (cy < h - 1 && !visited[pos + w]) {
        stack[sp++] = cx;
        stack[sp++] = cy + 1;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;
  mctx.putImageData(maskImg, 0, 0);

  return {
    x: minX,
    y: minY,
    w: maxX - minX + 1,
    h: maxY - minY + 1,
    shape: 'mask',
    maskCanvas,
    outlineCanvas: buildSelectionOutlineCanvas(maskCanvas, false),
    inverted: false,
  };
}

/**
 * Rasterizes any SelectionRect (rect, ellipse, lasso polygon, or mask) into a document-sized alpha mask canvas.
 */
export function buildSelectionMaskCanvas(
  selection: SelectionRect,
  docW: number,
  docH: number
): HTMLCanvasElement {
  const out = makeCanvas(docW, docH);
  const ctx = out.getContext('2d');
  if (!ctx) return out;

  if (selection.maskCanvas) {
    ctx.drawImage(selection.maskCanvas, 0, 0, docW, docH);
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    if (selection.shape === 'lasso' && selection.polygon && selection.polygon.length >= 3) {
      ctx.moveTo(selection.polygon[0].x, selection.polygon[0].y);
      for (let i = 1; i < selection.polygon.length; i++) {
        ctx.lineTo(selection.polygon[i].x, selection.polygon[i].y);
      }
      ctx.closePath();
    } else if (selection.shape === 'ellipse') {
      ctx.ellipse(
        selection.x + selection.w / 2,
        selection.y + selection.h / 2,
        Math.max(1, selection.w / 2),
        Math.max(1, selection.h / 2),
        0,
        0,
        Math.PI * 2
      );
    } else {
      ctx.rect(selection.x, selection.y, selection.w, selection.h);
    }
    ctx.fill();
  }

  if (selection.inverted) {
    const inv = makeCanvas(docW, docH);
    const ictx = inv.getContext('2d');
    if (ictx) {
      ictx.fillStyle = '#FFFFFF';
      ictx.fillRect(0, 0, docW, docH);
      ictx.globalCompositeOperation = 'destination-out';
      ictx.drawImage(out, 0, 0);
      return inv;
    }
  }
  return out;
}

/**
 * Feathers any active selection by applying a Gaussian blur to its alpha mask.
 */
export function featherSelection(
  selection: SelectionRect,
  docW: number,
  docH: number,
  radius: number
): SelectionRect {
  const baseMask = buildSelectionMaskCanvas(
    { ...selection, inverted: false },
    docW,
    docH
  );
  const feathered = makeCanvas(docW, docH);
  const fctx = feathered.getContext('2d');
  if (fctx) {
    fctx.filter = `blur(${Math.max(1, radius)}px)`;
    fctx.drawImage(baseMask, 0, 0);
    fctx.filter = 'none';
  }
  return {
    ...selection,
    shape: 'mask',
    maskCanvas: feathered,
    outlineCanvas: buildSelectionOutlineCanvas(feathered, Boolean(selection.inverted)),
    feather: radius,
  };
}

/**
 * Builds a SelectionRect from a closed Lasso polygon.
 */
export function createLassoSelection(
  polygon: { x: number; y: number }[],
  docW: number,
  docH: number
): SelectionRect | null {
  if (polygon.length < 3) return null;
  let minX = docW,
    minY = docH,
    maxX = 0,
    maxY = 0;
  for (const pt of polygon) {
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }
  minX = Math.max(0, Math.floor(minX));
  minY = Math.max(0, Math.floor(minY));
  maxX = Math.min(docW, Math.ceil(maxX));
  maxY = Math.min(docH, Math.ceil(maxY));
  if (maxX - minX < 2 || maxY - minY < 2) return null;

  return {
    x: minX,
    y: minY,
    w: maxX - minX,
    h: maxY - minY,
    shape: 'lasso',
    polygon,
    inverted: false,
  };
}

/* ========================================================================== */
/* 2. PRO RETOUCHING BRUSHES (CLONE, SPOT HEAL, DODGE/BURN, BLUR, SMUDGE)     */
/* ========================================================================== */

/**
 * Clone Stamp Tool: copies pixels from sourceCanvas at (dst + offset) into targetCanvas with soft brush dab.
 */
export function applyCloneStampSegment(
  targetCanvas: HTMLCanvasElement,
  sourceCanvas: HTMLCanvasElement,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  offsetX: number,
  offsetY: number,
  size: number,
  hardness: number,
  opacity: number,
  lockAlpha = false
): void {
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  const radius = Math.max(2, size / 2);
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const step = Math.max(1.5, radius * 0.25);
  const steps = Math.max(1, Math.ceil(dist / step));

  const dabSize = Math.ceil(size + 4);
  const half = dabSize / 2;
  const dab = makeCanvas(dabSize, dabSize);
  const dctx = dab.getContext('2d');
  if (!dctx) return;

  const maskGrad = dctx.createRadialGradient(
    half,
    half,
    radius * Math.min(0.98, Math.max(0.05, hardness / 100)),
    half,
    half,
    radius
  );
  maskGrad.addColorStop(0, 'rgba(255,255,255,1)');
  maskGrad.addColorStop(1, 'rgba(255,255,255,0)');

  ctx.save();
  ctx.globalAlpha = Math.max(0.05, Math.min(1, opacity / 100));
  if (lockAlpha) {
    ctx.globalCompositeOperation = 'source-atop';
  }

  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    const dx = x0 + (x1 - x0) * t;
    const dy = y0 + (y1 - y0) * t;
    const sx = dx + offsetX;
    const sy = dy + offsetY;

    dctx.clearRect(0, 0, dabSize, dabSize);
    dctx.globalCompositeOperation = 'source-over';
    dctx.drawImage(
      sourceCanvas,
      sx - half,
      sy - half,
      dabSize,
      dabSize,
      0,
      0,
      dabSize,
      dabSize
    );
    dctx.globalCompositeOperation = 'destination-in';
    dctx.fillStyle = maskGrad;
    dctx.fillRect(0, 0, dabSize, dabSize);

    ctx.drawImage(dab, dx - half, dy - half);
  }
  ctx.restore();
}

/**
 * Spot Healing Brush: samples the clean ring immediately outside the brush radius
 * and seamlessly blends its color & micro-texture inward to erase blemishes/dust/objects.
 */
export function applySpotHealSegment(
  canvas: HTMLCanvasElement,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  size: number,
  strength = 85
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const radius = Math.max(4, Math.round(size / 2));
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const step = Math.max(3, radius * 0.45);
  const steps = Math.max(1, Math.ceil(dist / step));
  const alphaMix = Math.max(0.2, Math.min(1, strength / 100));

  for (let s = 0; s <= steps; s++) {
    const t = steps === 0 ? 0 : s / steps;
    const cx = Math.round(x0 + (x1 - x0) * t);
    const cy = Math.round(y0 + (y1 - y0) * t);

    const sampleR = Math.round(radius * 1.45);
    const minX = Math.max(0, cx - sampleR);
    const minY = Math.max(0, cy - sampleR);
    const maxX = Math.min(w - 1, cx + sampleR);
    const maxY = Math.min(h - 1, cy + sampleR);
    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    if (bw < 3 || bh < 3) continue;

    const img = ctx.getImageData(minX, minY, bw, bh);
    const d = img.data;
    const orig = new Uint8ClampedArray(d);

    // Collect outer ring samples (radius*1.05 .. radius*1.4)
    const ringR: number[] = [];
    const ringG: number[] = [];
    const ringB: number[] = [];
    let avgR = 0,
      avgG = 0,
      avgB = 0;

    for (let py = 0; py < bh; py++) {
      for (let px = 0; px < bw; px++) {
        const dx = minX + px - cx;
        const dy = minY + py - cy;
        const r = Math.hypot(dx, dy);
        if (r >= radius * 1.02 && r <= radius * 1.42) {
          const i = (py * bw + px) * 4;
          if (orig[i + 3] > 20) {
            ringR.push(orig[i]);
            ringG.push(orig[i + 1]);
            ringB.push(orig[i + 2]);
            avgR += orig[i];
            avgG += orig[i + 1];
            avgB += orig[i + 2];
          }
        }
      }
    }

    const ringCount = ringR.length;
    if (ringCount === 0) continue;
    avgR /= ringCount;
    avgG /= ringCount;
    avgB /= ringCount;

    // Blend interior pixels with directional outer boundary + soft surrounding texture
    for (let py = 0; py < bh; py++) {
      for (let px = 0; px < bw; px++) {
        const dx = minX + px - cx;
        const dy = minY + py - cy;
        const r = Math.hypot(dx, dy);
        if (r >= radius) continue;

        const norm = r / radius;
        const falloff = Math.cos(norm * Math.PI * 0.5);
        const weight = falloff * falloff * alphaMix;

        // Sample opposite edge of ring to preserve linear gradients across the healed patch
        const angle = Math.atan2(dy, dx);
        const ex = Math.min(bw - 1, Math.max(0, Math.round(cx + Math.cos(angle) * (radius + 2) - minX)));
        const ey = Math.min(bh - 1, Math.max(0, Math.round(cy + Math.sin(angle) * (radius + 2) - minY)));
        const eIdx = (ey * bw + ex) * 4;

        // Add subtle organic grain from ring sample to avoid plastic flat blobs
        const hash = Math.abs((px * 73856093) ^ (py * 19349663)) % ringCount;
        const targetR = avgR * 0.45 + orig[eIdx] * 0.35 + ringR[hash] * 0.2;
        const targetG = avgG * 0.45 + orig[eIdx + 1] * 0.35 + ringG[hash] * 0.2;
        const targetB = avgB * 0.45 + orig[eIdx + 2] * 0.35 + ringB[hash] * 0.2;

        const i = (py * bw + px) * 4;
        d[i] = clampByte(orig[i] * (1 - weight) + targetR * weight);
        d[i + 1] = clampByte(orig[i + 1] * (1 - weight) + targetG * weight);
        d[i + 2] = clampByte(orig[i + 2] * (1 - weight) + targetB * weight);
      }
    }

    ctx.putImageData(img, minX, minY);
  }
}

/**
 * Dodge (Lighten), Burn (Darken), or Sponge (Saturate / Desaturate) Brush with Tonal Range weighting.
 */
export function applyDodgeBurnSpongeSegment(
  canvas: HTMLCanvasElement,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  mode: 'dodge' | 'burn' | 'saturate' | 'desaturate',
  range: 'shadows' | 'midtones' | 'highlights',
  size: number,
  exposure: number // 5..100
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const radius = Math.max(3, Math.round(size / 2));
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const step = Math.max(3, radius * 0.38);
  const steps = Math.max(1, Math.ceil(dist / step));
  const power = (exposure / 100) * 0.24;

  for (let s = 0; s <= steps; s++) {
    const t = steps === 0 ? 0 : s / steps;
    const cx = Math.round(x0 + (x1 - x0) * t);
    const cy = Math.round(y0 + (y1 - y0) * t);

    const minX = Math.max(0, cx - radius);
    const minY = Math.max(0, cy - radius);
    const maxX = Math.min(w - 1, cx + radius);
    const maxY = Math.min(h - 1, cy + radius);
    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    if (bw < 1 || bh < 1) continue;

    const img = ctx.getImageData(minX, minY, bw, bh);
    const d = img.data;

    for (let py = 0; py < bh; py++) {
      for (let px = 0; px < bw; px++) {
        const dx = minX + px - cx;
        const dy = minY + py - cy;
        const r = Math.hypot(dx, dy);
        if (r >= radius) continue;

        const i = (py * bw + px) * 4;
        if (d[i + 3] === 0) continue;

        const falloff = 1 - r / radius;
        const smooth = falloff * falloff;

        const cr = d[i];
        const cg = d[i + 1];
        const cb = d[i + 2];
        const lum = (0.299 * cr + 0.587 * cg + 0.114 * cb) / 255;

        let tonalW = 1;
        if (range === 'shadows') tonalW = Math.max(0.05, 1 - lum * 1.45);
        else if (range === 'highlights') tonalW = Math.max(0.05, lum * 1.45 - 0.35);
        else tonalW = 1 - Math.abs(lum - 0.5) * 1.3;

        const eff = smooth * power * Math.max(0.1, tonalW);

        if (mode === 'dodge') {
          d[i] = clampByte(cr + (255 - cr) * eff + 14 * eff);
          d[i + 1] = clampByte(cg + (255 - cg) * eff + 14 * eff);
          d[i + 2] = clampByte(cb + (255 - cb) * eff + 14 * eff);
        } else if (mode === 'burn') {
          d[i] = clampByte(cr * (1 - eff) - 10 * eff);
          d[i + 1] = clampByte(cg * (1 - eff) - 10 * eff);
          d[i + 2] = clampByte(cb * (1 - eff) - 10 * eff);
        } else {
          const gray = 0.299 * cr + 0.587 * cg + 0.114 * cb;
          const satFactor = mode === 'saturate' ? 1 + eff * 1.8 : Math.max(0, 1 - eff * 1.8);
          d[i] = clampByte(gray + (cr - gray) * satFactor);
          d[i + 1] = clampByte(gray + (cg - gray) * satFactor);
          d[i + 2] = clampByte(gray + (cb - gray) * satFactor);
        }
      }
    }

    ctx.putImageData(img, minX, minY);
  }
}

/**
 * Local Blur or Local Sharpen Brush.
 */
export function applyLocalBlurSharpenSegment(
  canvas: HTMLCanvasElement,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  mode: 'blur' | 'sharpen',
  size: number,
  strength: number // 10..100
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const radius = Math.max(4, Math.round(size / 2));
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const step = Math.max(3, radius * 0.4);
  const steps = Math.max(1, Math.ceil(dist / step));
  const alpha = (strength / 100) * (mode === 'blur' ? 0.55 : 0.35);

  for (let s = 0; s <= steps; s++) {
    const t = steps === 0 ? 0 : s / steps;
    const cx = Math.round(x0 + (x1 - x0) * t);
    const cy = Math.round(y0 + (y1 - y0) * t);

    const minX = Math.max(1, cx - radius);
    const minY = Math.max(1, cy - radius);
    const maxX = Math.min(w - 2, cx + radius);
    const maxY = Math.min(h - 2, cy + radius);
    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    if (bw < 3 || bh < 3) continue;

    const img = ctx.getImageData(minX - 1, minY - 1, bw + 2, bh + 2);
    const src = new Uint8ClampedArray(img.data);
    const dst = img.data;
    const stride = bw + 2;

    for (let py = 1; py <= bh; py++) {
      for (let px = 1; px <= bw; px++) {
        const dx = minX - 1 + px - cx;
        const dy = minY - 1 + py - cy;
        const r = Math.hypot(dx, dy);
        if (r >= radius) continue;

        const falloff = 1 - r / radius;
        const wMix = falloff * falloff * alpha;
        const idx = (py * stride + px) * 4;

        for (let c = 0; c < 3; c++) {
          const avg =
            (src[((py - 1) * stride + (px - 1)) * 4 + c] +
              src[((py - 1) * stride + px) * 4 + c] +
              src[((py - 1) * stride + (px + 1)) * 4 + c] +
              src[(py * stride + (px - 1)) * 4 + c] +
              src[(py * stride + px) * 4 + c] +
              src[(py * stride + (px + 1)) * 4 + c] +
              src[((py + 1) * stride + (px - 1)) * 4 + c] +
              src[((py + 1) * stride + px) * 4 + c] +
              src[((py + 1) * stride + (px + 1)) * 4 + c]) /
            9;

          const cur = src[idx + c];
          const target = mode === 'blur' ? avg : cur + (cur - avg) * 1.9;
          dst[idx + c] = clampByte(cur * (1 - wMix) + target * wMix);
        }
      }
    }

    ctx.putImageData(img, minX - 1, minY - 1);
  }
}

/**
 * Smudge Tool: drags and blends pixels along the pointer stroke direction.
 */
export function applySmudgeSegment(
  canvas: HTMLCanvasElement,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  size: number,
  strength: number // 10..95
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const radius = Math.max(4, size / 2);
  const dist = Math.hypot(x1 - x0, y1 - y0);
  if (dist < 0.5) return;

  const step = Math.max(2, radius * 0.25);
  const steps = Math.max(1, Math.ceil(dist / step));
  const dabSize = Math.ceil(size + 2);
  const half = dabSize / 2;
  const dab = makeCanvas(dabSize, dabSize);
  const dctx = dab.getContext('2d');
  if (!dctx) return;

  const grad = dctx.createRadialGradient(half, half, radius * 0.15, half, half, radius);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');

  const alpha = Math.max(0.1, Math.min(0.85, (strength / 100) * 0.72));

  let prevX = x0;
  let prevY = y0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const nx = x0 + (x1 - x0) * t;
    const ny = y0 + (y1 - y0) * t;

    dctx.clearRect(0, 0, dabSize, dabSize);
    dctx.globalCompositeOperation = 'source-over';
    dctx.drawImage(canvas, prevX - half, prevY - half, dabSize, dabSize, 0, 0, dabSize, dabSize);
    dctx.globalCompositeOperation = 'destination-in';
    dctx.fillStyle = grad;
    dctx.fillRect(0, 0, dabSize, dabSize);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(dab, nx - half, ny - half);
    ctx.restore();

    prevX = nx;
    prevY = ny;
  }
}

/* ========================================================================== */
/* 3. LAYER STYLES (fx) COMPOSITING ENGINE                                    */
/* ========================================================================== */

/**
 * Renders a layer's offscreen canvas with Photoshop-grade Layer Styles (Drop Shadow,
 * Outer Glow, Stroke, Color Overlay, Gradient Overlay) into targetCtx.
 */
export function drawCanvasWithLayerStyles(
  targetCtx: CanvasRenderingContext2D,
  layerBuffer: HTMLCanvasElement,
  styles: LayerStyles | undefined,
  docW: number,
  docH: number
): void {
  if (!styles || !hasActiveLayerStyles(styles)) {
    targetCtx.drawImage(layerBuffer, 0, 0);
    return;
  }

  // 1. Drop Shadow (behind layer)
  if (styles.dropShadow.enabled && styles.dropShadow.opacity > 0) {
    targetCtx.save();
    targetCtx.globalAlpha *= styles.dropShadow.opacity / 100;
    const shadowBuf = makeCanvas(docW, docH);
    const sctx = shadowBuf.getContext('2d');
    if (sctx) {
      sctx.drawImage(layerBuffer, 0, 0);
      sctx.globalCompositeOperation = 'source-in';
      sctx.fillStyle = styles.dropShadow.color;
      sctx.fillRect(0, 0, docW, docH);
      targetCtx.filter = styles.dropShadow.blur > 0 ? `blur(${styles.dropShadow.blur}px)` : 'none';
      targetCtx.drawImage(shadowBuf, styles.dropShadow.offsetX, styles.dropShadow.offsetY);
    }
    targetCtx.restore();
  }

  // 2. Outer Glow (behind layer)
  if (styles.outerGlow.enabled && styles.outerGlow.opacity > 0) {
    targetCtx.save();
    targetCtx.globalAlpha *= styles.outerGlow.opacity / 100;
    const glowBuf = makeCanvas(docW, docH);
    const gctx = glowBuf.getContext('2d');
    if (gctx) {
      gctx.drawImage(layerBuffer, 0, 0);
      gctx.globalCompositeOperation = 'source-in';
      gctx.fillStyle = styles.outerGlow.color;
      gctx.fillRect(0, 0, docW, docH);
      targetCtx.filter = `blur(${Math.max(2, styles.outerGlow.blur)}px)`;
      targetCtx.drawImage(glowBuf, 0, 0);
      targetCtx.drawImage(glowBuf, 0, 0);
    }
    targetCtx.restore();
  }

  // 3. Outside Stroke (around layer silhouette)
  if (styles.stroke.enabled && styles.stroke.width > 0 && styles.stroke.opacity > 0) {
    targetCtx.save();
    targetCtx.globalAlpha *= styles.stroke.opacity / 100;
    const strokeBuf = makeCanvas(docW, docH);
    const stctx = strokeBuf.getContext('2d');
    if (stctx) {
      const solid = makeCanvas(docW, docH);
      const slctx = solid.getContext('2d');
      if (slctx) {
        slctx.drawImage(layerBuffer, 0, 0);
        slctx.globalCompositeOperation = 'source-in';
        slctx.fillStyle = styles.stroke.color;
        slctx.fillRect(0, 0, docW, docH);

        const sw = styles.stroke.width;
        const angles = Math.min(24, Math.max(12, Math.round(sw * 2)));
        for (let a = 0; a < angles; a++) {
          const rad = (a / angles) * Math.PI * 2;
          stctx.drawImage(solid, Math.cos(rad) * sw, Math.sin(rad) * sw);
        }
        targetCtx.drawImage(strokeBuf, 0, 0);
      }
    }
    targetCtx.restore();
  }

  // 4. Layer Body + Inner Shadow + Inner Glow + Bevel & Emboss + Overlays
  const needsInner =
    Boolean(styles.innerShadow?.enabled && styles.innerShadow.opacity > 0) ||
    Boolean(styles.innerGlow?.enabled && styles.innerGlow.opacity > 0) ||
    Boolean(styles.bevelEmboss?.enabled) ||
    Boolean(styles.colorOverlay.enabled && styles.colorOverlay.opacity > 0) ||
    Boolean(styles.gradientOverlay.enabled && styles.gradientOverlay.opacity > 0) ||
    Boolean(styles.patternOverlay?.enabled && styles.patternOverlay.opacity > 0);

  if (!needsInner) {
    targetCtx.drawImage(layerBuffer, 0, 0);
    return;
  }

  const body = makeCanvas(docW, docH);
  const bctx = body.getContext('2d');
  if (!bctx) {
    targetCtx.drawImage(layerBuffer, 0, 0);
    return;
  }

  bctx.drawImage(layerBuffer, 0, 0);

  // Color Overlay
  if (styles.colorOverlay.enabled && styles.colorOverlay.opacity > 0) {
    bctx.save();
    bctx.globalCompositeOperation = 'source-atop';
    bctx.globalAlpha = styles.colorOverlay.opacity / 100;
    bctx.fillStyle = styles.colorOverlay.color;
    bctx.fillRect(0, 0, docW, docH);
    bctx.restore();
  }

  // Gradient Overlay
  if (styles.gradientOverlay.enabled && styles.gradientOverlay.opacity > 0) {
    bctx.save();
    bctx.globalCompositeOperation = 'source-atop';
    bctx.globalAlpha = styles.gradientOverlay.opacity / 100;
    const rad = (styles.gradientOverlay.angle * Math.PI) / 180;
    const len = Math.hypot(docW, docH) / 2;
    const cx = docW / 2;
    const cy = docH / 2;
    const grad = bctx.createLinearGradient(
      cx - Math.cos(rad) * len,
      cy - Math.sin(rad) * len,
      cx + Math.cos(rad) * len,
      cy + Math.sin(rad) * len
    );
    grad.addColorStop(0, styles.gradientOverlay.startColor);
    grad.addColorStop(1, styles.gradientOverlay.endColor);
    bctx.fillStyle = grad;
    bctx.fillRect(0, 0, docW, docH);
    bctx.restore();
  }

  // Pattern Overlay
  if (styles.patternOverlay?.enabled && styles.patternOverlay.opacity > 0) {
    const s = Math.max(8, Math.min(80, Math.round(styles.patternOverlay.scale || 24)));
    const tile = makeCanvas(s, s);
    const tctx = tile.getContext('2d');
    if (tctx) {
      tctx.clearRect(0, 0, s, s);
      tctx.strokeStyle = 'rgba(255,255,255,0.85)';
      tctx.fillStyle = 'rgba(255,255,255,0.85)';
      const pat = styles.patternOverlay.pattern;
      if (pat === 'diagonal') {
        tctx.lineWidth = Math.max(1.5, s * 0.12);
        tctx.beginPath();
        tctx.moveTo(0, s);
        tctx.lineTo(s, 0);
        tctx.moveTo(-s * 0.5, s * 0.5);
        tctx.lineTo(s * 0.5, -s * 0.5);
        tctx.moveTo(s * 0.5, s * 1.5);
        tctx.lineTo(s * 1.5, s * 0.5);
        tctx.stroke();
      } else if (pat === 'dots') {
        tctx.beginPath();
        tctx.arc(s / 2, s / 2, Math.max(1.5, s * 0.18), 0, Math.PI * 2);
        tctx.fill();
      } else if (pat === 'grid') {
        tctx.lineWidth = 1;
        tctx.strokeRect(0.5, 0.5, s - 1, s - 1);
      } else if (pat === 'checker') {
        tctx.fillRect(0, 0, s / 2, s / 2);
        tctx.fillRect(s / 2, s / 2, s / 2, s / 2);
      } else {
        // carbon weave
        tctx.fillStyle = 'rgba(255,255,255,0.75)';
        tctx.fillRect(0, 0, s / 2, s / 2);
        tctx.fillStyle = 'rgba(0,0,0,0.45)';
        tctx.fillRect(s / 2, 0, s / 2, s / 2);
        tctx.fillRect(0, s / 2, s / 2, s / 2);
      }
      const canvasPat = bctx.createPattern(tile, 'repeat');
      if (canvasPat) {
        bctx.save();
        bctx.globalCompositeOperation = 'source-atop';
        bctx.globalAlpha = styles.patternOverlay.opacity / 100;
        bctx.fillStyle = canvasPat;
        bctx.fillRect(0, 0, docW, docH);
        bctx.restore();
      }
    }
  }

  // Inner Shadow (inverted alpha silhouette blurred + shifted, clipped inside body)
  if (styles.innerShadow?.enabled && styles.innerShadow.opacity > 0) {
    const inv = makeCanvas(docW, docH);
    const ictx = inv.getContext('2d');
    if (ictx) {
      ictx.fillStyle = styles.innerShadow.color;
      ictx.fillRect(0, 0, docW, docH);
      ictx.globalCompositeOperation = 'destination-out';
      ictx.drawImage(layerBuffer, 0, 0);

      bctx.save();
      bctx.globalCompositeOperation = 'source-atop';
      bctx.globalAlpha = styles.innerShadow.opacity / 100;
      bctx.filter = styles.innerShadow.blur > 0 ? `blur(${styles.innerShadow.blur}px)` : 'none';
      bctx.drawImage(inv, styles.innerShadow.offsetX, styles.innerShadow.offsetY);
      bctx.restore();
    }
  }

  // Inner Glow (inverted alpha blurred around inner perimeter)
  if (styles.innerGlow?.enabled && styles.innerGlow.opacity > 0) {
    const inv = makeCanvas(docW, docH);
    const ictx = inv.getContext('2d');
    if (ictx) {
      ictx.fillStyle = styles.innerGlow.color;
      ictx.fillRect(0, 0, docW, docH);
      ictx.globalCompositeOperation = 'destination-out';
      ictx.drawImage(layerBuffer, 0, 0);

      bctx.save();
      bctx.globalCompositeOperation = 'source-atop';
      bctx.globalAlpha = styles.innerGlow.opacity / 100;
      bctx.filter = `blur(${Math.max(2, styles.innerGlow.blur)}px)`;
      bctx.drawImage(inv, 0, 0);
      bctx.restore();
    }
  }

  // Bevel & Emboss (directional highlight & shadow inner rims)
  if (styles.bevelEmboss?.enabled) {
    const depth = Math.max(1, styles.bevelEmboss.depth);
    const rad = ((styles.bevelEmboss.angle || 135) * Math.PI) / 180;
    const dx = Math.cos(rad) * depth;
    const dy = Math.sin(rad) * depth;

    const invLight = makeCanvas(docW, docH);
    const ilctx = invLight.getContext('2d');
    if (ilctx) {
      ilctx.fillStyle = '#FFFFFF';
      ilctx.fillRect(0, 0, docW, docH);
      ilctx.globalCompositeOperation = 'destination-out';
      ilctx.drawImage(layerBuffer, 0, 0);

      bctx.save();
      bctx.globalCompositeOperation = 'source-atop';
      bctx.globalAlpha = (styles.bevelEmboss.highlightOpacity || 60) / 100;
      bctx.filter = `blur(${Math.max(1, depth * 0.8)}px)`;
      bctx.drawImage(invLight, dx, dy);
      bctx.restore();
    }

    const invDark = makeCanvas(docW, docH);
    const idctx = invDark.getContext('2d');
    if (idctx) {
      idctx.fillStyle = '#000000';
      idctx.fillRect(0, 0, docW, docH);
      idctx.globalCompositeOperation = 'destination-out';
      idctx.drawImage(layerBuffer, 0, 0);

      bctx.save();
      bctx.globalCompositeOperation = 'source-atop';
      bctx.globalAlpha = (styles.bevelEmboss.shadowOpacity || 55) / 100;
      bctx.filter = `blur(${Math.max(1, depth * 0.8)}px)`;
      bctx.drawImage(invDark, -dx, -dy);
      bctx.restore();
    }
  }

  targetCtx.drawImage(body, 0, 0);
}

/* ========================================================================== */
/* 4. PRO COLOR & TONE ADJUSTMENTS (LEVELS, CURVES, COLOR BALANCE, ETC.)      */
/* ========================================================================== */

export interface LevelsChannelParams {
  inBlack: number;  // 0..253
  gamma: number;    // 0.1..5.0
  inWhite: number;  // 2..255
  outBlack: number; // 0..255
  outWhite: number; // 0..255
}

export interface LevelsConfig {
  rgb: LevelsChannelParams;
  r: LevelsChannelParams;
  g: LevelsChannelParams;
  b: LevelsChannelParams;
}

export const DEFAULT_LEVELS_CHANNEL: LevelsChannelParams = {
  inBlack: 0,
  gamma: 1,
  inWhite: 255,
  outBlack: 0,
  outWhite: 255,
};

function buildLevelsLUT(p: LevelsChannelParams): Uint8Array {
  const lut = new Uint8Array(256);
  const span = Math.max(1, p.inWhite - p.inBlack);
  const invGamma = 1 / Math.max(0.1, p.gamma);
  const outSpan = p.outWhite - p.outBlack;
  for (let i = 0; i < 256; i++) {
    const norm = Math.max(0, Math.min(1, (i - p.inBlack) / span));
    const curved = Math.pow(norm, invGamma);
    lut[i] = clampByte(p.outBlack + curved * outSpan);
  }
  return lut;
}

export function applyLevelsFilter(canvas: HTMLCanvasElement, cfg: LevelsConfig): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  const lutMaster = buildLevelsLUT(cfg.rgb);
  const lutR = buildLevelsLUT(cfg.r);
  const lutG = buildLevelsLUT(cfg.g);
  const lutB = buildLevelsLUT(cfg.b);

  for (let i = 0; i < d.length; i += 4) {
    d[i] = lutMaster[lutR[d[i]]];
    d[i + 1] = lutMaster[lutG[d[i + 1]]];
    d[i + 2] = lutMaster[lutB[d[i + 2]]];
  }
  ctx.putImageData(img, 0, 0);
}

export interface CurvePoint {
  x: number; // 0..255
  y: number; // 0..255
}

export interface CurvesConfig {
  rgb: CurvePoint[];
  r: CurvePoint[];
  g: CurvePoint[];
  b: CurvePoint[];
}

/**
 * Builds a smooth 256-entry LUT from control points using Catmull-Rom spline interpolation.
 */
export function buildCurveLUT(rawPoints: CurvePoint[]): Uint8Array {
  const pts = [...rawPoints].sort((a, b) => a.x - b.x);
  const lut = new Uint8Array(256);
  if (pts.length === 0) {
    for (let i = 0; i < 256; i++) lut[i] = i;
    return lut;
  }
  if (pts.length === 1) {
    lut.fill(clampByte(pts[0].y));
    return lut;
  }

  for (let x = 0; x < 256; x++) {
    if (x <= pts[0].x) {
      lut[x] = clampByte(pts[0].y);
      continue;
    }
    if (x >= pts[pts.length - 1].x) {
      lut[x] = clampByte(pts[pts.length - 1].y);
      continue;
    }
    let seg = 0;
    while (seg < pts.length - 2 && x > pts[seg + 1].x) seg++;

    const p0 = pts[Math.max(0, seg - 1)];
    const p1 = pts[seg];
    const p2 = pts[seg + 1];
    const p3 = pts[Math.min(pts.length - 1, seg + 2)];

    const span = Math.max(0.001, p2.x - p1.x);
    const t = (x - p1.x) / span;
    const t2 = t * t;
    const t3 = t2 * t;

    const y =
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);

    lut[x] = clampByte(y);
  }
  return lut;
}

export function applyCurvesFilter(canvas: HTMLCanvasElement, cfg: CurvesConfig): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  const lutM = buildCurveLUT(cfg.rgb);
  const lutR = buildCurveLUT(cfg.r);
  const lutG = buildCurveLUT(cfg.g);
  const lutB = buildCurveLUT(cfg.b);

  for (let i = 0; i < d.length; i += 4) {
    d[i] = lutM[lutR[d[i]]];
    d[i + 1] = lutM[lutG[d[i + 1]]];
    d[i + 2] = lutM[lutB[d[i + 2]]];
  }
  ctx.putImageData(img, 0, 0);
}

export interface ColorBalanceConfig {
  shadows: [number, number, number];    // Cyan-Red, Magenta-Green, Yellow-Blue (-100..100)
  midtones: [number, number, number];
  highlights: [number, number, number];
  preserveLuminosity: boolean;
}

export function applyColorBalanceFilter(canvas: HTMLCanvasElement, cfg: ColorBalanceConfig): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    const wS = Math.max(0, 1 - lum * 2);
    const wH = Math.max(0, (lum - 0.5) * 2);
    const wM = 1 - Math.abs(lum - 0.5) * 2;

    const dr = (cfg.shadows[0] * wS + cfg.midtones[0] * wM + cfg.highlights[0] * wH) * 0.9;
    const dg = (cfg.shadows[1] * wS + cfg.midtones[1] * wM + cfg.highlights[1] * wH) * 0.9;
    const db = (cfg.shadows[2] * wS + cfg.midtones[2] * wM + cfg.highlights[2] * wH) * 0.9;

    let nr = clampByte(r + dr);
    let ng = clampByte(g + dg);
    let nb = clampByte(b + db);

    if (cfg.preserveLuminosity) {
      const oldL = 0.299 * r + 0.587 * g + 0.114 * b;
      const newL = 0.299 * nr + 0.587 * ng + 0.114 * nb;
      const diff = oldL - newL;
      nr = clampByte(nr + diff);
      ng = clampByte(ng + diff);
      nb = clampByte(nb + diff);
    }

    d[i] = nr;
    d[i + 1] = ng;
    d[i + 2] = nb;
  }
  ctx.putImageData(img, 0, 0);
}

export interface HslConfig {
  hue: number;        // -180..180
  saturation: number; // -100..100
  lightness: number;  // -100..100
  vibrance: number;   // -100..100
  colorize: boolean;
}

export function applyHueSatLightnessFilter(canvas: HTMLCanvasElement, cfg: HslConfig): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;

  const hueShift = cfg.hue / 360;
  const satShift = cfg.saturation / 100;
  const lightShift = cfg.lightness / 100;
  const vib = cfg.vibrance / 100;

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255;
    const g = d[i + 1] / 255;
    const b = d[i + 2] / 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    let h = 0;
    let s = 0;
    let l = (max + min) / 2;

    if (delta > 0.0001) {
      s = delta / (1 - Math.abs(2 * l - 1));
      if (max === r) h = ((g - b) / delta) % 6;
      else if (max === g) h = (b - r) / delta + 2;
      else h = (r - g) / delta + 4;
      h /= 6;
      if (h < 0) h += 1;
    }

    if (cfg.colorize) {
      h = ((cfg.hue % 360) + 360) % 360 / 360;
      s = Math.max(0, Math.min(1, 0.35 + satShift * 0.65));
    } else {
      h = (h + hueShift + 1) % 1;
      const vibBoost = vib * (1 - s) * 0.85;
      s = Math.max(0, Math.min(1, s + satShift + vibBoost));
    }

    l = Math.max(0, Math.min(1, l + lightShift * 0.5));

    // HSL -> RGB
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h * 6) % 2) - 1));
    const m = l - c / 2;
    let nr = 0,
      ng = 0,
      nb = 0;
    const h6 = h * 6;
    if (h6 < 1) [nr, ng, nb] = [c, x, 0];
    else if (h6 < 2) [nr, ng, nb] = [x, c, 0];
    else if (h6 < 3) [nr, ng, nb] = [0, c, x];
    else if (h6 < 4) [nr, ng, nb] = [0, x, c];
    else if (h6 < 5) [nr, ng, nb] = [x, 0, c];
    else [nr, ng, nb] = [c, 0, x];

    d[i] = clampByte((nr + m) * 255);
    d[i + 1] = clampByte((ng + m) * 255);
    d[i + 2] = clampByte((nb + m) * 255);
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Shadows & Highlights recovery.
 */
export function applyShadowsHighlightsFilter(
  canvas: HTMLCanvasElement,
  shadows: number,        // 0..100 (lift darks)
  highlights: number,     // 0..100 (recover brights)
  midtoneContrast: number // -50..50
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;

  const sAmt = shadows / 100;
  const hAmt = highlights / 100;
  const mAmt = midtoneContrast / 100;

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255;
    const g = d[i + 1] / 255;
    const b = d[i + 2] / 255;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    const shadowW = Math.pow(1 - lum, 2.2);
    const highlightW = Math.pow(lum, 2.2);
    const lift = shadowW * sAmt * 0.55 - highlightW * hAmt * 0.48;
    const contrastDelta = (lum - 0.5) * mAmt * 0.65;
    const delta = (lift + contrastDelta) * 255;

    d[i] = clampByte(d[i] + delta);
    d[i + 1] = clampByte(d[i + 1] + delta);
    d[i + 2] = clampByte(d[i + 2] + delta);
  }
  ctx.putImageData(img, 0, 0);
}

export interface BwMixerConfig {
  reds: number;     // -100..200 (default 40)
  yellows: number;  // default 60
  greens: number;   // default 40
  cyans: number;    // default 60
  blues: number;    // default 20
  magentas: number; // default 80
  tintEnabled: boolean;
  tintColor: string;
  tintStrength: number; // 0..100
}

export function applyBlackWhiteMixerFilter(canvas: HTMLCanvasElement, cfg: BwMixerConfig): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  const [tr, tg, tb] = hexToRgb(cfg.tintColor);
  const tMix = cfg.tintEnabled ? cfg.tintStrength / 100 : 0;

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;

    let lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (delta > 0) {
      let hue = 0;
      if (max === r) hue = ((g - b) / delta) % 6;
      else if (max === g) hue = (b - r) / delta + 2;
      else hue = (r - g) / delta + 4;
      hue *= 60;
      if (hue < 0) hue += 360;

      const weights = [cfg.reds, cfg.yellows, cfg.greens, cfg.cyans, cfg.blues, cfg.magentas];
      const sector = Math.floor(hue / 60) % 6;
      const nextSector = (sector + 1) % 6;
      const frac = (hue % 60) / 60;
      const w = (weights[sector] * (1 - frac) + weights[nextSector] * frac) / 100;
      const sat = delta / Math.max(1, max);
      lum = lum * (1 - sat * 0.65) + max * w * (sat * 0.85);
    }

    const gVal = clampByte(lum);
    if (tMix > 0) {
      const f = gVal / 255;
      d[i] = clampByte(gVal * (1 - tMix) + (tr * f * 1.15) * tMix);
      d[i + 1] = clampByte(gVal * (1 - tMix) + (tg * f * 1.15) * tMix);
      d[i + 2] = clampByte(gVal * (1 - tMix) + (tb * f * 1.15) * tMix);
    } else {
      d[i] = gVal;
      d[i + 1] = gVal;
      d[i + 2] = gVal;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Gradient Map: maps image luminance (0..255) onto a 3-color gradient (Shadows -> Midtones -> Highlights).
 */
export function applyGradientMapFilter(
  canvas: HTMLCanvasElement,
  shadowHex: string,
  midHex: string,
  highlightHex: string,
  opacity = 100
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;

  const [sr, sg, sb] = hexToRgb(shadowHex);
  const [mr, mg, mb] = hexToRgb(midHex);
  const [hr, hg, hb] = hexToRgb(highlightHex);
  const mix = Math.max(0, Math.min(1, opacity / 100));

  for (let i = 0; i < d.length; i += 4) {
    const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
    let gr: number, gg: number, gb: number;
    if (lum < 0.5) {
      const t = lum * 2;
      gr = sr + (mr - sr) * t;
      gg = sg + (mg - sg) * t;
      gb = sb + (mb - sb) * t;
    } else {
      const t = (lum - 0.5) * 2;
      gr = mr + (hr - mr) * t;
      gg = mg + (hg - mg) * t;
      gb = mb + (hb - mb) * t;
    }
    d[i] = clampByte(d[i] * (1 - mix) + gr * mix);
    d[i + 1] = clampByte(d[i + 1] * (1 - mix) + gg * mix);
    d[i + 2] = clampByte(d[i + 2] * (1 - mix) + gb * mix);
  }
  ctx.putImageData(img, 0, 0);
}

/* ========================================================================== */
/* 5. 10 NEW PHOTOCRAFT PIXEL FILTERS                                         */
/* ========================================================================== */

/**
 * 1. High Pass Filter (128 + orig - blur) — essential for Overlay/Soft-Light sharpening!
 */
export function applyHighPassFilter(canvas: HTMLCanvasElement, radius = 4): void {
  const w = canvas.width;
  const h = canvas.height;
  const blurred = makeCanvas(w, h);
  const bctx = blurred.getContext('2d');
  const ctx = canvas.getContext('2d');
  if (!ctx || !bctx) return;

  bctx.filter = `blur(${Math.max(0.5, radius)}px)`;
  bctx.drawImage(canvas, 0, 0);
  bctx.filter = 'none';

  const orig = ctx.getImageData(0, 0, w, h);
  const blur = bctx.getImageData(0, 0, w, h);
  const o = orig.data;
  const b = blur.data;

  for (let i = 0; i < o.length; i += 4) {
    o[i] = clampByte(128 + (o[i] - b[i]));
    o[i + 1] = clampByte(128 + (o[i + 1] - b[i + 1]));
    o[i + 2] = clampByte(128 + (o[i + 2] - b[i + 2]));
  }
  ctx.putImageData(orig, 0, 0);
}

/**
 * 2. Chromatic Aberration (RGB Lens Prism Split).
 */
export function applyChromaticAberrationFilter(
  canvas: HTMLCanvasElement,
  shiftX = 10,
  shiftY = 2
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const img = ctx.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(img.data);
  const dst = img.data;
  const sx = Math.round(shiftX);
  const sy = Math.round(shiftY);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const rx = Math.max(0, Math.min(w - 1, x - sx));
      const ry = Math.max(0, Math.min(h - 1, y - sy));
      const bx = Math.max(0, Math.min(w - 1, x + sx));
      const by = Math.max(0, Math.min(h - 1, y + sy));
      dst[idx] = src[(ry * w + rx) * 4];
      dst[idx + 1] = src[idx + 1];
      dst[idx + 2] = src[(by * w + bx) * 4 + 2];
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * 3. Radial Blur (Zoom or Spin from center).
 */
export function applyRadialBlurFilter(
  canvas: HTMLCanvasElement,
  amount = 18,
  spinMode = 0 // 0 = Zoom Blur, 1 = Spin Blur
): void {
  const w = canvas.width;
  const h = canvas.height;
  const orig = makeCanvas(w, h);
  orig.getContext('2d')?.drawImage(canvas, 0, 0);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const samples = 14;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  for (let i = 0; i < samples; i++) {
    const t = i / (samples - 1);
    ctx.globalAlpha = 1 / (i + 1);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    if (spinMode >= 0.5) {
      const angle = ((t - 0.5) * amount * Math.PI) / 180;
      ctx.rotate(angle);
    } else {
      const sc = 1 + t * (amount / 120);
      ctx.scale(sc, sc);
    }
    ctx.translate(-w / 2, -h / 2);
    ctx.drawImage(orig, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

/**
 * 4. Tilt-Shift Miniature Blur (sharp horizontal focal band with smooth optical bokeh above & below).
 */
export function applyTiltShiftFilter(
  canvas: HTMLCanvasElement,
  focusPercent = 50,
  bandPercent = 24,
  blurRadius = 10
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const blurred = makeCanvas(w, h);
  const bctx = blurred.getContext('2d');
  if (!bctx) return;
  bctx.filter = `blur(${Math.max(1, blurRadius)}px)`;
  bctx.drawImage(canvas, 0, 0);
  bctx.filter = 'none';

  // Mask out the sharp focal strip from the blurred layer
  const center = (focusPercent / 100) * h;
  const halfBand = ((bandPercent / 100) * h) / 2;
  const feather = Math.max(12, h * 0.16);

  bctx.globalCompositeOperation = 'destination-out';
  const grad = bctx.createLinearGradient(0, Math.max(0, center - halfBand - feather), 0, Math.min(h, center + halfBand + feather));
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.32, 'rgba(0,0,0,1)');
  grad.addColorStop(0.68, 'rgba(0,0,0,1)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  bctx.fillStyle = grad;
  bctx.fillRect(0, 0, w, h);

  ctx.drawImage(blurred, 0, 0);
}

/**
 * 5. Twirl Distort Filter.
 */
export function applyTwirlDistortFilter(
  canvas: HTMLCanvasElement,
  angleDeg = 90,
  radiusPct = 70
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const img = ctx.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(img.data);
  const dst = img.data;

  const cx = w / 2;
  const cy = h / 2;
  const maxR = (Math.min(w, h) / 2) * (radiusPct / 100);
  const maxRad = (angleDeg * Math.PI) / 180;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const r = Math.hypot(dx, dy);
      if (r < maxR && r > 0.001) {
        const pct = (maxR - r) / maxR;
        const theta = Math.atan2(dy, dx) + pct * pct * maxRad;
        const sx = Math.max(0, Math.min(w - 1, Math.round(cx + Math.cos(theta) * r)));
        const sy = Math.max(0, Math.min(h - 1, Math.round(cy + Math.sin(theta) * r)));
        const dIdx = (y * w + x) * 4;
        const sIdx = (sy * w + sx) * 4;
        dst[dIdx] = src[sIdx];
        dst[dIdx + 1] = src[sIdx + 1];
        dst[dIdx + 2] = src[sIdx + 2];
        dst[dIdx + 3] = src[sIdx + 3];
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * 6. Spherize / Pinch Distort Filter (+strength = fisheye bulge, -strength = pinch).
 */
export function applySpherizeDistortFilter(
  canvas: HTMLCanvasElement,
  strength = 55 // -100..100
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const img = ctx.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(img.data);
  const dst = img.data;

  const cx = w / 2;
  const cy = h / 2;
  const maxR = Math.min(w, h) / 2;
  const k = strength / 100;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (x - cx) / maxR;
      const dy = (y - cy) / maxR;
      const r = Math.hypot(dx, dy);
      if (r < 1 && r > 0.0001) {
        const nr = k >= 0 ? Math.pow(r, 1 + k * 1.35) : Math.pow(r, 1 / (1 - k * 1.35));
        const factor = nr / r;
        const sx = Math.max(0, Math.min(w - 1, Math.round(cx + dx * factor * maxR)));
        const sy = Math.max(0, Math.min(h - 1, Math.round(cy + dy * factor * maxR)));
        const dIdx = (y * w + x) * 4;
        const sIdx = (sy * w + sx) * 4;
        dst[dIdx] = src[sIdx];
        dst[dIdx + 1] = src[sIdx + 1];
        dst[dIdx + 2] = src[sIdx + 2];
        dst[dIdx + 3] = src[sIdx + 3];
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * 7. Pop-Art Halftone Dot Screen Filter.
 */
export function applyHalftoneFilter(canvas: HTMLCanvasElement, dotSize = 8, colorMode = 1): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const step = Math.max(4, Math.min(36, Math.round(dotSize)));
  const src = ctx.getImageData(0, 0, w, h).data;

  ctx.save();
  ctx.fillStyle = colorMode >= 0.5 ? '#0B1220' : '#F8FAFC';
  ctx.fillRect(0, 0, w, h);

  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const sx = Math.min(w - 1, x + (step >> 1));
      const sy = Math.min(h - 1, y + (step >> 1));
      const i = (sy * w + sx) * 4;
      const r = src[i];
      const g = src[i + 1];
      const b = src[i + 2];
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      const rad =
        colorMode >= 0.5
          ? (step * 0.52) * Math.max(0.15, lum)
          : (step * 0.52) * Math.max(0.1, 1 - lum);

      ctx.beginPath();
      ctx.fillStyle = colorMode >= 0.5 ? `rgb(${r},${g},${b})` : '#0F172A';
      ctx.arc(x + step / 2, y + step / 2, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * 8. Oil Painting Stylize Filter (Intensity-bin histogram smoothing).
 */
export function applyOilPaintFilter(canvas: HTMLCanvasElement, radius = 3, intensityLevels = 18): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const r = Math.max(1, Math.min(6, Math.round(radius)));
  const levels = Math.max(4, Math.min(32, Math.round(intensityLevels)));

  const img = ctx.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(img.data);
  const dst = img.data;

  const counts = new Int32Array(levels);
  const sumR = new Int32Array(levels);
  const sumG = new Int32Array(levels);
  const sumB = new Int32Array(levels);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      counts.fill(0);
      sumR.fill(0);
      sumG.fill(0);
      sumB.fill(0);

      let maxCount = 0;
      let maxBin = 0;
      const yMin = Math.max(0, y - r);
      const yMax = Math.min(h - 1, y + r);
      const xMin = Math.max(0, x - r);
      const xMax = Math.min(w - 1, x + r);

      for (let ky = yMin; ky <= yMax; ky++) {
        for (let kx = xMin; kx <= xMax; kx++) {
          const i = (ky * w + kx) * 4;
          const cr = src[i];
          const cg = src[i + 1];
          const cb = src[i + 2];
          const bin = Math.min(levels - 1, Math.floor(((cr + cg + cb) / 768) * levels));
          counts[bin]++;
          sumR[bin] += cr;
          sumG[bin] += cg;
          sumB[bin] += cb;
          if (counts[bin] > maxCount) {
            maxCount = counts[bin];
            maxBin = bin;
          }
        }
      }

      const idx = (y * w + x) * 4;
      if (maxCount > 0) {
        dst[idx] = sumR[maxBin] / maxCount;
        dst[idx + 1] = sumG[maxBin] / maxCount;
        dst[idx + 2] = sumB[maxBin] / maxCount;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * 9. Graphite Pencil Sketch Filter (Grayscale + Color-Dodge Inverted Gaussian Blur).
 */
export function applyPencilSketchFilter(canvas: HTMLCanvasElement, radius = 6, contrast = 1.2): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const baseImg = ctx.getImageData(0, 0, w, h);
  const grayCanvas = makeCanvas(w, h);
  const gctx = grayCanvas.getContext('2d');
  if (!gctx) return;

  const invData = gctx.createImageData(w, h);
  const b = baseImg.data;
  const iv = invData.data;

  for (let i = 0; i < b.length; i += 4) {
    const lum = clampByte(0.299 * b[i] + 0.587 * b[i + 1] + 0.114 * b[i + 2]);
    b[i] = b[i + 1] = b[i + 2] = lum;
    const inv = 255 - lum;
    iv[i] = iv[i + 1] = iv[i + 2] = inv;
    iv[i + 3] = b[i + 3];
  }
  gctx.putImageData(invData, 0, 0);

  const blurred = makeCanvas(w, h);
  const blctx = blurred.getContext('2d');
  if (!blctx) return;
  blctx.filter = `blur(${Math.max(1, radius)}px)`;
  blctx.drawImage(grayCanvas, 0, 0);
  blctx.filter = 'none';

  const bl = blctx.getImageData(0, 0, w, h).data;

  for (let i = 0; i < b.length; i += 4) {
    const base = b[i];
    const blend = bl[i];
    const dodged = blend >= 254 ? 255 : Math.min(255, (base << 8) / (255 - blend));
    const finalV = clampByte((dodged - 128) * contrast + 128);
    b[i] = b[i + 1] = b[i + 2] = finalV;
  }
  ctx.putImageData(baseImg, 0, 0);
}

/**
 * 10. Glitch / VHS Scanlines Filter.
 */
export function applyGlitchScanlinesFilter(
  canvas: HTMLCanvasElement,
  intensity = 28,
  scanlineOpacity = 25
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  // 1. Subtle RGB split
  applyChromaticAberrationFilter(canvas, Math.max(2, Math.round(intensity * 0.25)), 0);

  // 2. Horizontal glitch block slices (deterministic pseudo-random so preview doesn't flicker wildly)
  const snapshot = makeCanvas(w, h);
  snapshot.getContext('2d')?.drawImage(canvas, 0, 0);

  const sliceCount = Math.max(4, Math.round(intensity * 0.45));
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let s = 0; s < sliceCount; s++) {
    const sy = Math.floor(rand() * h);
    const sh = Math.max(2, Math.floor(rand() * (h * 0.045)));
    const shift = Math.round((rand() - 0.5) * intensity * 3.2);
    ctx.drawImage(snapshot, 0, sy, w, sh, shift, sy, w, sh);
  }

  // 3. CRT Scanlines
  if (scanlineOpacity > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(0,0,0,${Math.min(0.85, scanlineOpacity / 100)})`;
    const gap = Math.max(2, Math.round(h / 260));
    for (let y = 0; y < h; y += gap * 2) {
      ctx.fillRect(0, y, w, gap);
    }
    ctx.restore();
  }
}

/* ========================================================================== */
/* 6. ADDITIONAL PHOTOCRAFT FILTERS (LENS BLUR, SURFACE BLUR, LENS, CLOUDS)   */
/* ========================================================================== */

/**
 * 11. Lens Blur (Bokeh Highlight Bloom).
 */
export function applyLensBlurFilter(
  canvas: HTMLCanvasElement,
  radius = 8,
  highlightBoost = 55
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const src = makeCanvas(w, h);
  src.getContext('2d')?.drawImage(canvas, 0, 0);

  // Soft disk blur pass
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.filter = `blur(${Math.max(1, radius)}px)`;
  ctx.drawImage(src, 0, 0);
  ctx.restore();

  // Bokeh specular bloom pass for bright highlights
  if (highlightBoost > 0) {
    const hi = makeCanvas(w, h);
    const hctx = hi.getContext('2d');
    if (hctx) {
      hctx.drawImage(src, 0, 0);
      const img = hctx.getImageData(0, 0, w, h);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        if (lum < 195) {
          d[i + 3] = 0;
        } else {
          const factor = (lum - 195) / 60;
          d[i + 3] = clampByte(d[i + 3] * factor);
        }
      }
      hctx.putImageData(img, 0, 0);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = Math.min(0.9, highlightBoost / 100);
      ctx.filter = `blur(${Math.max(2, radius * 1.45)}px)`;
      ctx.drawImage(hi, 0, 0);
      ctx.restore();
    }
  }
}

/**
 * 12. Surface Blur (Edge-Preserving Bilateral Smoothing).
 */
export function applySurfaceBlurFilter(
  canvas: HTMLCanvasElement,
  radius = 4,
  threshold = 28
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const img = ctx.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(img.data);
  const dst = img.data;
  const r = Math.max(1, Math.min(7, Math.round(radius)));
  const threshSq = Math.max(16, threshold * threshold * 3);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const cr = src[idx];
      const cg = src[idx + 1];
      const cb = src[idx + 2];
      let sr = 0,
        sg = 0,
        sb = 0,
        wt = 0;

      for (let ky = -r; ky <= r; ky++) {
        const ny = y + ky;
        if (ny < 0 || ny >= h) continue;
        for (let kx = -r; kx <= r; kx++) {
          const nx = x + kx;
          if (nx < 0 || nx >= w) continue;
          const ni = (ny * w + nx) * 4;
          const dr = src[ni] - cr;
          const dg = src[ni + 1] - cg;
          const db = src[ni + 2] - cb;
          const distSq = dr * dr + dg * dg + db * db;
          if (distSq <= threshSq) {
            const weight = 1 - distSq / (threshSq + 1);
            sr += src[ni] * weight;
            sg += src[ni + 1] * weight;
            sb += src[ni + 2] * weight;
            wt += weight;
          }
        }
      }
      if (wt > 0) {
        dst[idx] = clampByte(sr / wt);
        dst[idx + 1] = clampByte(sg / wt);
        dst[idx + 2] = clampByte(sb / wt);
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * 13. Lens Correction (Barrel / Pincushion Distortion + Edge Vignette Fix).
 */
export function applyLensCorrectionFilter(
  canvas: HTMLCanvasElement,
  distortion = -20, // -100..100 (negative = pincushion fix / barrel)
  vignetteFix = 0   // -100..100
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const srcImg = ctx.getImageData(0, 0, w, h);
  const src = srcImg.data;
  const outImg = ctx.createImageData(w, h);
  const dst = outImg.data;

  const cx = w / 2;
  const cy = h / 2;
  const maxR = Math.hypot(cx, cy);
  const k = (distortion / 100) * 0.45;
  const vAmt = vignetteFix / 100;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (x - cx) / maxR;
      const dy = (y - cy) / maxR;
      const r2 = dx * dx + dy * dy;
      const factor = 1 + k * r2;
      const sx = Math.round(cx + dx * factor * maxR);
      const sy = Math.round(cy + dy * factor * maxR);
      const di = (y * w + x) * 4;
      if (sx >= 0 && sx < w && sy >= 0 && sy < h) {
        const si = (sy * w + sx) * 4;
        const vGain = 1 + vAmt * r2 * 0.75;
        dst[di] = clampByte(src[si] * vGain);
        dst[di + 1] = clampByte(src[si + 1] * vGain);
        dst[di + 2] = clampByte(src[si + 2] * vGain);
        dst[di + 3] = src[si + 3];
      }
    }
  }
  ctx.putImageData(outImg, 0, 0);
}

/**
 * 14. Procedural Fractal Clouds Render (blends FG/BG colors with multi-octave noise).
 */
export function applyCloudsRenderFilter(
  canvas: HTMLCanvasElement,
  scale = 48,
  contrast = 1.25,
  fgHex = '#FFFFFF',
  bgHex = '#0F172A'
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const [fr, fg, fb] = hexToRgb(fgHex);
  const [br, bg, bb] = hexToRgb(bgHex);

  const hash = (ix: number, iy: number) => {
    const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  };
  const vNoise = (x: number, y: number) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy);
    const b = hash(ix + 1, iy);
    const c = hash(ix, iy + 1);
    const e = hash(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + e) * ux * uy;
  };

  const baseFreq = 1 / Math.max(8, scale);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let val = 0;
      let amp = 0.52;
      let freq = baseFreq;
      for (let oct = 0; oct < 4; oct++) {
        val += vNoise(x * freq, y * freq) * amp;
        freq *= 2.05;
        amp *= 0.5;
      }
      const t = Math.max(0, Math.min(1, (val - 0.5) * contrast + 0.5));
      const i = (y * w + x) * 4;
      d[i] = clampByte(br + (fr - br) * t);
      d[i + 1] = clampByte(bg + (fg - bg) * t);
      d[i + 2] = clampByte(bb + (fb - bb) * t);
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * 15. Studio Lighting Effects (Directional Spotlight + Ambient Mood).
 */
export function applyLightingEffectsFilter(
  canvas: HTMLCanvasElement,
  spotXPercent = 50,
  spotYPercent = 35,
  radiusPercent = 55,
  intensity = 65,
  ambient = 45
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  const lx = (spotXPercent / 100) * w;
  const ly = (spotYPercent / 100) * h;
  const maxRad = Math.max(20, (radiusPercent / 100) * Math.hypot(w, h) * 0.65);
  const amb = Math.max(0.1, ambient / 100);
  const boost = (intensity / 100) * 1.15;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dist = Math.hypot(x - lx, y - ly);
      const falloff = Math.max(0, 1 - dist / maxRad);
      const light = amb + falloff * falloff * boost;
      const i = (y * w + x) * 4;
      d[i] = clampByte(d[i] * light);
      d[i + 1] = clampByte(d[i + 1] * light);
      d[i + 2] = clampByte(d[i + 2] * light);
    }
  }
  ctx.putImageData(img, 0, 0);
}

/* ========================================================================== */
/* 7. CONTENT-AWARE INPAINT FILL, COLOR RANGE & QUICK SELECTION               */
/* ========================================================================== */

/**
 * Content-Aware Fill: seamlessly reconstructs pixels inside the active selection
 * by iteratively propagating boundary colors & local texture inward.
 */
export function applyContentAwareFill(
  canvas: HTMLCanvasElement,
  selection: SelectionRect
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const maskCanvas = buildSelectionMaskCanvas(selection, w, h);
  const mctx = maskCanvas.getContext('2d');
  if (!mctx) return;

  const maskData = mctx.getImageData(0, 0, w, h).data;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  const total = w * h;
  const unknown = new Uint8Array(total);
  let remaining = 0;
  for (let p = 0; p < total; p++) {
    if (maskData[p * 4 + 3] > 20) {
      unknown[p] = 1;
      remaining++;
    }
  }
  if (remaining === 0) return;

  // Iterative onion-peel boundary diffusion (inward fill from known pixels)
  const maxPasses = Math.min(280, Math.max(24, Math.round(Math.max(selection.w, selection.h) * 0.75)));
  const nextUnknown = new Uint8Array(unknown);

  for (let pass = 0; pass < maxPasses && remaining > 0; pass++) {
    let filledThisPass = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        if (!unknown[p]) continue;

        let sr = 0,
          sg = 0,
          sb = 0,
          sa = 0,
          cnt = 0;
        for (let oy = -2; oy <= 2; oy++) {
          const ny = y + oy;
          if (ny < 0 || ny >= h) continue;
          for (let ox = -2; ox <= 2; ox++) {
            const nx = x + ox;
            if (nx < 0 || nx >= w) continue;
            const np = ny * w + nx;
            if (!unknown[np]) {
              const wt = ox === 0 || oy === 0 ? 2 : 1;
              const ni = np * 4;
              sr += d[ni] * wt;
              sg += d[ni + 1] * wt;
              sb += d[ni + 2] * wt;
              sa += d[ni + 3] * wt;
              cnt += wt;
            }
          }
        }

        if (cnt > 0) {
          const pi = p * 4;
          const jitter = ((x * 37 + y * 17 + pass * 13) % 7) - 3;
          d[pi] = clampByte(sr / cnt + jitter);
          d[pi + 1] = clampByte(sg / cnt + jitter);
          d[pi + 2] = clampByte(sb / cnt + jitter);
          d[pi + 3] = clampByte(sa / cnt);
          nextUnknown[p] = 0;
          filledThisPass++;
          remaining--;
        }
      }
    }
    if (filledThisPass === 0) break;
    unknown.set(nextUnknown);
  }

  // Soft 2-pass smoothing inside the filled region to erase seam lines
  const copy = new Uint8ClampedArray(d);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      if (maskData[p * 4 + 3] <= 20) continue;
      const pi = p * 4;
      for (let c = 0; c < 3; c++) {
        d[pi + c] = clampByte(
          (copy[pi + c] * 2 +
            copy[((y - 1) * w + x) * 4 + c] +
            copy[((y + 1) * w + x) * 4 + c] +
            copy[(y * w + x - 1) * 4 + c] +
            copy[(y * w + x + 1) * 4 + c]) /
            6
        );
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Select -> Color Range: creates a mask selection of all pixels matching a target RGB color.
 */
export function selectColorRange(
  sourceCanvas: HTMLCanvasElement,
  targetHex: string,
  fuzziness = 48
): SelectionRect | null {
  const ctx = sourceCanvas.getContext('2d');
  if (!ctx) return null;
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const d = ctx.getImageData(0, 0, w, h).data;
  const [tr, tg, tb] = hexToRgb(targetHex);

  const maskCanvas = makeCanvas(w, h);
  const mctx = maskCanvas.getContext('2d');
  if (!mctx) return null;
  const out = mctx.createImageData(w, h);
  const od = out.data;

  const tol = Math.max(4, fuzziness * 1.9);
  const softSpan = tol * 0.35;
  let minX = w,
    minY = h,
    maxX = 0,
    maxY = 0,
    count = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const dist = Math.hypot(d[i] - tr, d[i + 1] - tg, d[i + 2] - tb);
      if (dist <= tol + softSpan) {
        const alpha =
          dist <= tol ? 255 : clampByte(255 * (1 - (dist - tol) / Math.max(1, softSpan)));
        if (alpha > 12) {
          od[i] = 255;
          od[i + 1] = 255;
          od[i + 2] = 255;
          od[i + 3] = alpha;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          count++;
        }
      }
    }
  }
  if (count === 0) return null;
  mctx.putImageData(out, 0, 0);

  return {
    x: minX,
    y: minY,
    w: Math.max(1, maxX - minX + 1),
    h: Math.max(1, maxY - minY + 1),
    shape: 'mask',
    maskCanvas,
    outlineCanvas: buildSelectionOutlineCanvas(maskCanvas),
  };
}

/**
 * Quick Selection Brush: paints an edge-aware region expansion into the existing selection mask.
 */
export function quickSelectAtPoint(
  sourceCanvas: HTMLCanvasElement,
  docX: number,
  docY: number,
  brushRadius: number,
  tolerance = 36,
  existingSelection: SelectionRect | null,
  subtract = false
): SelectionRect | null {
  const ctx = sourceCanvas.getContext('2d');
  if (!ctx) return existingSelection;
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const sx = Math.max(0, Math.min(w - 1, Math.round(docX)));
  const sy = Math.max(0, Math.min(h - 1, Math.round(docY)));
  const srcData = ctx.getImageData(0, 0, w, h).data;
  const si = (sy * w + sx) * 4;
  const tr = srcData[si];
  const tg = srcData[si + 1];
  const tb = srcData[si + 2];

  const maskCanvas = existingSelection
    ? buildSelectionMaskCanvas(existingSelection, w, h)
    : makeCanvas(w, h);
  const mctx = maskCanvas.getContext('2d');
  if (!mctx) return existingSelection;
  const mImg = mctx.getImageData(0, 0, w, h);
  const md = mImg.data;

  const r = Math.max(6, Math.round(brushRadius * 1.4));
  const x0 = Math.max(0, sx - r);
  const y0 = Math.max(0, sy - r);
  const x1 = Math.min(w - 1, sx + r);
  const y1 = Math.min(h - 1, sy + r);
  const tolSq = (tolerance * 1.8) ** 2;
  const rSq = r * r;

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - sx;
      const dy = y - sy;
      if (dx * dx + dy * dy > rSq) continue;
      const i = (y * w + x) * 4;
      const dr = srcData[i] - tr;
      const dg = srcData[i + 1] - tg;
      const db = srcData[i + 2] - tb;
      if (dr * dr + dg * dg + db * db <= tolSq) {
        if (subtract) {
          md[i + 3] = 0;
        } else {
          md[i] = 255;
          md[i + 1] = 255;
          md[i + 2] = 255;
          md[i + 3] = 255;
        }
      }
    }
  }
  mctx.putImageData(mImg, 0, 0);

  // Recompute bounding box
  let minX = w,
    minY = h,
    maxX = 0,
    maxY = 0,
    any = false;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (md[(y * w + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        any = true;
      }
    }
  }
  if (!any) return null;

  return {
    x: minX,
    y: minY,
    w: Math.max(1, maxX - minX + 1),
    h: Math.max(1, maxY - minY + 1),
    shape: 'mask',
    maskCanvas,
    outlineCanvas: buildSelectionOutlineCanvas(maskCanvas),
  };
}

/* ========================================================================== */
/* 8. VECTOR BÉZIER PATHS, ADJUSTMENT LAYERS, CHANNELS, GRADIENTS & TEXT WARP */
/* ========================================================================== */

export function traceVectorPath(ctx: CanvasRenderingContext2D, path: VectorPath): void {
  const pts = path.points;
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    ctx.bezierCurveTo(prev.outX, prev.outY, curr.inX, curr.inY, curr.x, curr.y);
  }
  if (path.closed && pts.length >= 3) {
    const last = pts[pts.length - 1];
    const first = pts[0];
    ctx.bezierCurveTo(last.outX, last.outY, first.inX, first.inY, first.x, first.y);
    ctx.closePath();
  }
}

export function strokeVectorPathOnCanvas(
  canvas: HTMLCanvasElement,
  path: VectorPath,
  color: string,
  width: number,
  opacity = 100
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx || path.points.length < 2) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0.05, Math.min(1, opacity / 100));
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, width);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  traceVectorPath(ctx, path);
  ctx.stroke();
  ctx.restore();
}

export function fillVectorPathOnCanvas(
  canvas: HTMLCanvasElement,
  path: VectorPath,
  color: string,
  opacity = 100
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx || path.points.length < 3) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0.05, Math.min(1, opacity / 100));
  ctx.fillStyle = color;
  traceVectorPath(ctx, { ...path, closed: true });
  ctx.fill();
  ctx.restore();
}

export function vectorPathToSelection(
  path: VectorPath,
  docW: number,
  docH: number
): SelectionRect | null {
  if (path.points.length < 3) return null;
  const maskCanvas = makeCanvas(docW, docH);
  const mctx = maskCanvas.getContext('2d');
  if (!mctx) return null;
  mctx.fillStyle = '#FFFFFF';
  traceVectorPath(mctx, { ...path, closed: true });
  mctx.fill();

  const md = mctx.getImageData(0, 0, docW, docH).data;
  let minX = docW,
    minY = docH,
    maxX = 0,
    maxY = 0,
    any = false;
  for (let y = 0; y < docH; y++) {
    for (let x = 0; x < docW; x++) {
      if (md[(y * docW + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        any = true;
      }
    }
  }
  if (!any) return null;

  return {
    x: minX,
    y: minY,
    w: Math.max(1, maxX - minX + 1),
    h: Math.max(1, maxY - minY + 1),
    shape: 'mask',
    maskCanvas,
    outlineCanvas: buildSelectionOutlineCanvas(maskCanvas),
  };
}

/**
 * Applies a Non-Destructive Adjustment Layer live to a working composite canvas.
 */
export function applyAdjustmentLayerToCanvas(
  canvas: HTMLCanvasElement,
  kind: AdjustmentLayerKind,
  cfg: AdjustmentLayerConfig = {}
): void {
  if (kind === 'exposure') {
    const exp = cfg.exposure ?? 0;
    const con = cfg.contrast ?? 0;
    const gamma = cfg.gamma ?? 1;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = img.data;
    const expGain = Math.pow(2, exp / 55);
    const cFactor = (259 * (con * 2.2 + 255)) / (255 * (259 - con * 2.2));
    const invG = 1 / Math.max(0.2, gamma);
    for (let i = 0; i < d.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        let v = d[i + c] * expGain;
        v = cFactor * (v - 128) + 128;
        v = Math.pow(Math.max(0, Math.min(1, v / 255)), invG) * 255;
        d[i + c] = clampByte(v);
      }
    }
    ctx.putImageData(img, 0, 0);
  } else if (kind === 'hueSat') {
    applyHueSatLightnessFilter(canvas, {
      hue: cfg.hue ?? 0,
      saturation: cfg.saturation ?? 0,
      vibrance: cfg.vibrance ?? 0,
      lightness: cfg.lightness ?? 0,
      colorize: false,
    });
  } else if (kind === 'levels') {
    applyLevelsFilter(canvas, {
      rgb: {
        inBlack: cfg.inBlack ?? 0,
        gamma: cfg.gamma ?? 1,
        inWhite: cfg.inWhite ?? 255,
        outBlack: 0,
        outWhite: 255,
      },
      r: { ...DEFAULT_LEVELS_CHANNEL },
      g: { ...DEFAULT_LEVELS_CHANNEL },
      b: { ...DEFAULT_LEVELS_CHANNEL },
    });
  } else if (kind === 'colorBalance') {
    const rc = cfg.redCyan ?? 0;
    const gm = cfg.greenMagenta ?? 0;
    const by = cfg.blueYellow ?? 0;
    applyColorBalanceFilter(canvas, {
      shadows: [rc * 0.5, gm * 0.5, by * 0.5],
      midtones: [rc, gm, by],
      highlights: [rc * 0.4, gm * 0.4, by * 0.4],
      preserveLuminosity: true,
    });
  } else if (kind === 'blackWhite') {
    applyBlackWhiteMixerFilter(canvas, {
      reds: 40,
      yellows: 60,
      greens: 40,
      cyans: 60,
      blues: 20,
      magentas: 80,
      tintEnabled: false,
      tintColor: '#D97706',
      tintStrength: 0,
    });
  } else if (kind === 'gradientMap') {
    applyGradientMapFilter(
      canvas,
      cfg.shadowColor || '#0F172A',
      cfg.midColor || '#0A84FF',
      cfg.highlightColor || '#FDE047',
      100
    );
  } else if (kind === 'invert') {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = 255 - d[i];
      d[i + 1] = 255 - d[i + 1];
      d[i + 2] = 255 - d[i + 2];
    }
    ctx.putImageData(img, 0, 0);
  } else if (kind === 'posterize') {
    const levels = Math.max(2, Math.min(16, Math.round(cfg.levels ?? 5)));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = img.data;
    const step = 255 / (levels - 1);
    for (let i = 0; i < d.length; i += 4) {
      d[i] = clampByte(Math.round(d[i] / step) * step);
      d[i + 1] = clampByte(Math.round(d[i + 1] / step) * step);
      d[i + 2] = clampByte(Math.round(d[i + 2] / step) * step);
    }
    ctx.putImageData(img, 0, 0);
  } else if (kind === 'threshold') {
    const th = cfg.threshold ?? 128;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const v = lum >= th ? 255 : 0;
      d[i] = d[i + 1] = d[i + 2] = v;
    }
    ctx.putImageData(img, 0, 0);
  }
}

/**
 * Filters rendered canvas RGB channels when user toggles channels in the Channels panel.
 */
export function applyChannelVisibility(
  canvas: HTMLCanvasElement,
  channels: ChannelVisibility
): void {
  if (channels.r && channels.g && channels.b) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  const soloR = channels.r && !channels.g && !channels.b;
  const soloG = !channels.r && channels.g && !channels.b;
  const soloB = !channels.r && !channels.g && channels.b;

  for (let i = 0; i < d.length; i += 4) {
    if (soloR) {
      d[i + 1] = d[i];
      d[i + 2] = d[i];
    } else if (soloG) {
      d[i] = d[i + 1];
      d[i + 2] = d[i + 1];
    } else if (soloB) {
      d[i] = d[i + 2];
      d[i + 1] = d[i + 2];
    } else {
      if (!channels.r) d[i] = 0;
      if (!channels.g) d[i + 1] = 0;
      if (!channels.b) d[i + 2] = 0;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Draws a multi-stop linear or radial gradient across a canvas.
 */
export function drawMultiStopGradient(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  type: 'linear' | 'radial',
  stops: GradientStop[]
): void {
  const sorted = [...stops].sort((a, b) => a.offset - b.offset);
  const grad =
    type === 'linear'
      ? ctx.createLinearGradient(x0, y0, x1, y1)
      : ctx.createRadialGradient(x0, y0, 0, x0, y0, Math.max(4, Math.hypot(x1 - x0, y1 - y0)));

  sorted.forEach((st) => {
    grad.addColorStop(Math.max(0, Math.min(1, st.offset)), st.color);
  });
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

/**
 * Renders warped text (Arc, Wave, Bulge, Flag) along character positions.
 */
export function drawWarpedTextOnContext(
  ctx: CanvasRenderingContext2D,
  tp: TextLayerProps
): void {
  const warp = tp.warp || 'none';
  const amount = (tp.warpAmount ?? 40) / 100;
  const lines = tp.text.split('\n');
  const lineHeight = tp.fontSize * (tp.lineHeight || 1.2);
  const tracking = tp.letterSpacing || 0;

  lines.forEach((line, lineIdx) => {
    const baseY = lineIdx * lineHeight;
    if (warp === 'none' || Math.abs(amount) < 0.01) {
      if (tp.strokeWidth && tp.strokeWidth > 0) {
        ctx.save();
        ctx.strokeStyle = tp.strokeColor || '#000000';
        ctx.lineWidth = tp.strokeWidth * 2;
        ctx.lineJoin = 'round';
        ctx.strokeText(line, 0, baseY);
        ctx.restore();
      }
      ctx.fillText(line, 0, baseY);
      return;
    }

    const chars = Array.from(line);
    const widths = chars.map((ch) => ctx.measureText(ch).width + tracking);
    const totalW = Math.max(1, widths.reduce((a, b) => a + b, 0));
    const startX = tp.align === 'center' ? -totalW / 2 : tp.align === 'right' ? -totalW : 0;

    let cursor = 0;
    chars.forEach((ch, idx) => {
      const cw = widths[idx];
      const u = (cursor + cw * 0.5) / totalW; // 0..1
      const norm = u * 2 - 1; // -1..1
      let ox = startX + cursor + cw * 0.5;
      let oy = baseY;
      let rot = 0;
      let sy = 1;

      if (warp === 'arc') {
        const bend = amount * tp.fontSize * 1.45;
        oy += (norm * norm - 0.5) * bend;
        rot = norm * amount * 0.65;
      } else if (warp === 'wave') {
        const amp = amount * tp.fontSize * 0.55;
        oy += Math.sin(u * Math.PI * 2) * amp;
        rot = Math.cos(u * Math.PI * 2) * amount * 0.3;
      } else if (warp === 'flag') {
        const amp = amount * tp.fontSize * 0.6;
        oy += Math.sin(u * Math.PI * 2) * amp;
      } else if (warp === 'bulge') {
        const bulge = 1 + (1 - norm * norm) * amount * 0.85;
        sy = Math.max(0.35, bulge);
      }

      ctx.save();
      ctx.translate(ox, oy + tp.fontSize * 0.5);
      ctx.rotate(rot);
      ctx.scale(1, sy);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (tp.strokeWidth && tp.strokeWidth > 0) {
        ctx.strokeStyle = tp.strokeColor || '#000000';
        ctx.lineWidth = tp.strokeWidth * 2;
        ctx.lineJoin = 'round';
        ctx.strokeText(ch, 0, 0);
      }
      ctx.fillText(ch, 0, 0);
      ctx.restore();
      cursor += cw;
    });
  });
}
