/**
 * Client-Side GPU WebGL2 Super-Resolution & Lifelike Micro-Texture Engine
 * (With True Separable Lanczos-3 CPU Fallback)
 * 100% Client-Side • In-Browser Execution • $0 Server Cost • Zero Model Downloads
 *
 * Pipeline stages:
 * 1. Aspect-preserving Cover Crop (prevents 21:9 horizontal stretching artifacts)
 * 2. Pre-Upscale Joint-Bilateral De-Blocking & Ringing Suppression (smooths 8x8 JPEG blocks before scaling)
 * 3. True Separable 36-Tap Lanczos-3 Sinc Resampling with Anti-Ringing Clamp
 * 4. Multi-Scale Luminance Difference-of-Gaussians (DoG) Clarity + Organic Sensor Micro-Grain
 */

export interface UpscaleOptions {
  scale: 2 | 4;
  targetWidth?: number;
  targetHeight?: number;
  sharpness?: number;  // 0 to 100 (Multi-scale local clarity & micro-detail)
  contrast?: number;   // 0 to 100 (Tonal micro-contrast & shadow depth)
  denoise?: number;    // 0 to 100 (Pre-upscale bilateral JPEG de-blocking)
  microGrain?: number; // 0 to 100 (Organic photographic film/sensor micro-texture)
  fitMode?: 'cover' | 'stretch'; // Default 'cover' prevents aspect distortion
  format?: 'png' | 'jpeg';
  onProgress?: (stage: string, percent: number) => void;
}

export interface UpscaleResult {
  blob: Blob;
  blobUrl: string;
  width: number;
  height: number;
  fileSizeBytes: number;
  fileSizeFormatted: string;
  durationMs: number;
  engine?: 'webgl2' | 'lanczos3-cpu';
}

// Sinc helper function for CPU fallback Lanczos-3
function sinc(x: number): number {
  if (x === 0) return 1.0;
  const pix = Math.PI * x;
  return Math.sin(pix) / pix;
}

// True Lanczos-3 kernel window (a = 3)
function lanczos3(x: number): number {
  const ax = Math.abs(x);
  if (ax === 0) return 1.0;
  if (ax >= 3.0) return 0.0;
  return sinc(ax) * sinc(ax / 3.0);
}

/**
 * Format raw byte size into human readable string
 */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
}

/**
 * Loads an image from URL or data URL with CORS support
 */
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image for upscaling.'));
    img.src = src;
  });
}

/**
 * Computes center-weighted cover crop rectangle in pixel & UV space
 * so mismatched aspect ratios (e.g. 16:9 source -> 21:9 target) crop cleanly
 * without horizontally stretching faces or objects.
 */
function computeSourceCrop(
  srcW: number,
  srcH: number,
  targetW: number,
  targetH: number,
  fitMode: 'cover' | 'stretch'
) {
  const srcAspect = srcW / Math.max(1, srcH);
  const dstAspect = targetW / Math.max(1, targetH);
  const relDiff = Math.abs(srcAspect - dstAspect) / Math.max(srcAspect, dstAspect);

  if (fitMode === 'stretch' || relDiff <= 0.025) {
    return {
      sx: 0,
      sy: 0,
      sw: srcW,
      sh: srcH,
      uvOffsetX: 0,
      uvOffsetY: 0,
      uvScaleX: 1,
      uvScaleY: 1,
    };
  }

  let sw = srcW;
  let sh = srcH;
  if (dstAspect > srcAspect) {
    // Target is wider (e.g. 21:9 from 16:9) -> crop vertically, keep full width
    sh = Math.max(1, Math.round(srcW / dstAspect));
  } else {
    // Target is taller -> crop horizontally, keep full height
    sw = Math.max(1, Math.round(srcH * dstAspect));
  }

  const sx = Math.max(0, Math.round((srcW - sw) * 0.5));
  const sy = Math.max(0, Math.round((srcH - sh) * 0.5));

  return {
    sx,
    sy,
    sw,
    sh,
    uvOffsetX: sx / srcW,
    uvOffsetY: (srcH - sy - sh) / srcH, // Flipped Y in WebGL UV space (t=1 is top)
    uvScaleX: sw / srcW,
    uvScaleY: sh / srcH,
  };
}

// ============================================================================
// GPU WEBGL2 SUPER-RESOLUTION & MICRO-TEXTURE PIPELINE
// ============================================================================

const QUAD_VS = `#version 300 es
precision highp float;
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

// Pass 1: Pre-upscale 5x5 Joint-Bilateral De-Blocking & Ringing Suppression
const DEBLOCK_FS = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uTexelSize;
uniform float uDenoise; // 0.0 .. 1.0
in vec2 vUv;
out vec4 outColor;

void main() {
  vec4 center = texture(uTex, vUv);
  if (uDenoise <= 0.005) {
    outColor = center;
    return;
  }

  float spatialSigma = mix(0.9, 1.85, uDenoise);
  float rangeSigma = mix(0.035, 0.12, uDenoise);
  float inv2Spatial = -0.5 / (spatialSigma * spatialSigma);
  float inv2Range = -0.5 / (rangeSigma * rangeSigma);

  vec3 accum = vec3(0.0);
  float wSum = 0.0;

  for (int dy = -2; dy <= 2; dy++) {
    for (int dx = -2; dx <= 2; dx++) {
      vec2 offset = vec2(float(dx), float(dy)) * uTexelSize;
      vec3 s = texture(uTex, clamp(vUv + offset, vec2(0.0), vec2(1.0))).rgb;
      vec3 diff = s - center.rgb;
      float dist2 = float(dx * dx + dy * dy);
      float colorDist2 = dot(diff, vec3(0.299, 0.587, 0.114));
      colorDist2 = colorDist2 * colorDist2 + dot(diff, diff) * 0.25;
      float w = exp(dist2 * inv2Spatial + colorDist2 * inv2Range);
      accum += s * w;
      wSum += w;
    }
  }

  vec3 filtered = accum / max(wSum, 1e-5);
  // Subtle blend preserves natural micro-variation while removing 8x8 JPEG blocks
  vec3 res = mix(center.rgb, filtered, clamp(uDenoise * 0.92, 0.0, 0.92));
  outColor = vec4(res, center.a);
}`;

// Pass 2 & 3: Separable 6-Tap Lanczos-3 Sinc Resampling with Anti-Ringing Clamp
const LANCZOS_1D_FS = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uSrcDims;
uniform vec2 uAxis;       // (1,0) horizontal or (0,1) vertical
uniform vec2 uUvOffset;
uniform vec2 uUvScale;
in vec2 vUv;
out vec4 outColor;

float sinc(float x) {
  if (abs(x) < 1e-5) return 1.0;
  float px = 3.14159265359 * x;
  return sin(px) / px;
}

float lanczos3(float x) {
  float ax = abs(x);
  if (ax >= 3.0) return 0.0;
  return sinc(ax) * sinc(ax * 0.333333333);
}

void main() {
  vec2 mappedUv = uUvOffset + vUv * uUvScale;
  float coord = dot(mappedUv, uSrcDims * uAxis) - 0.5;
  float baseIdx = floor(coord);
  float frac = coord - baseIdx;

  vec2 orthoUv = mappedUv * (vec2(1.0) - uAxis);
  float axisDim = dot(uSrcDims, uAxis);

  vec4 sum = vec4(0.0);
  float wSum = 0.0;
  vec3 localMin = vec3(1.0);
  vec3 localMax = vec3(0.0);

  for (int i = -2; i <= 3; i++) {
    float idx = clamp(baseIdx + float(i), 0.0, axisDim - 1.0);
    float sampleCoord = (idx + 0.5) / axisDim;
    vec2 sampleUv = orthoUv + uAxis * sampleCoord;
    vec4 s = texture(uTex, sampleUv);
    float w = lanczos3(float(i) - frac);
    sum += s * w;
    wSum += w;
    if (i >= 0 && i <= 1) {
      localMin = min(localMin, s.rgb);
      localMax = max(localMax, s.rgb);
    }
  }

  vec4 lanczosCol = sum / max(wSum, 1e-5);
  // Anti-ringing clamp prevents dark/white halos on high-contrast silhouettes
  vec3 clamped = clamp(lanczosCol.rgb, localMin, localMax);
  vec3 finalRgb = mix(lanczosCol.rgb, clamped, 0.68);
  outColor = vec4(clamp(finalRgb, 0.0, 1.0), clamp(lanczosCol.a, 0.0, 1.0));
}`;

// Pass 4: Multi-Scale Luminance DoG Clarity + Tonal Micro-Contrast + Organic Sensor Micro-Grain
const LIFELIKE_DETAIL_FS = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uTexelSize;
uniform float uSharpness;  // 0.0 .. 1.0
uniform float uContrast;   // 0.0 .. 1.0
uniform float uGrain;      // 0.0 .. 1.0
in vec2 vUv;
out vec4 outColor;

float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

// Interleaved gradient noise for clean, non-repeating photographic film grain
float ign(vec2 p) {
  vec3 magic = vec3(0.06711056, 0.00583715, 52.9829189);
  return fract(magic.z * fract(dot(p, magic.xy)));
}

void main() {
  vec4 center = texture(uTex, vUv);
  vec3 rgb = center.rgb;
  float y = luma(rgb);

  // Fine radius (1.4px) and medium local contrast radius (3.8px)
  vec2 d1 = uTexelSize * 1.4;
  vec2 d2 = uTexelSize * 3.8;

  float blurFine = 0.0;
  blurFine += luma(texture(uTex, clamp(vUv + vec2( d1.x,  0.0),  0.0, 1.0)).rgb);
  blurFine += luma(texture(uTex, clamp(vUv + vec2(-d1.x,  0.0),  0.0, 1.0)).rgb);
  blurFine += luma(texture(uTex, clamp(vUv + vec2( 0.0,   d1.y), 0.0, 1.0)).rgb);
  blurFine += luma(texture(uTex, clamp(vUv + vec2( 0.0,  -d1.y), 0.0, 1.0)).rgb);
  blurFine += luma(texture(uTex, clamp(vUv + vec2( d1.x,  d1.y), 0.0, 1.0)).rgb) * 0.7;
  blurFine += luma(texture(uTex, clamp(vUv + vec2(-d1.x,  d1.y), 0.0, 1.0)).rgb) * 0.7;
  blurFine += luma(texture(uTex, clamp(vUv + vec2( d1.x, -d1.y), 0.0, 1.0)).rgb) * 0.7;
  blurFine += luma(texture(uTex, clamp(vUv + vec2(-d1.x, -d1.y), 0.0, 1.0)).rgb) * 0.7;
  blurFine /= 6.8;

  float blurMed = 0.0;
  blurMed += luma(texture(uTex, clamp(vUv + vec2( d2.x,  0.0),  0.0, 1.0)).rgb);
  blurMed += luma(texture(uTex, clamp(vUv + vec2(-d2.x,  0.0),  0.0, 1.0)).rgb);
  blurMed += luma(texture(uTex, clamp(vUv + vec2( 0.0,   d2.y), 0.0, 1.0)).rgb);
  blurMed += luma(texture(uTex, clamp(vUv + vec2( 0.0,  -d2.y), 0.0, 1.0)).rgb);
  blurMed += luma(texture(uTex, clamp(vUv + vec2( d2.x,  d2.y), 0.0, 1.0)).rgb) * 0.7;
  blurMed += luma(texture(uTex, clamp(vUv + vec2(-d2.x,  d2.y), 0.0, 1.0)).rgb) * 0.7;
  blurMed += luma(texture(uTex, clamp(vUv + vec2( d2.x, -d2.y), 0.0, 1.0)).rgb) * 0.7;
  blurMed += luma(texture(uTex, clamp(vUv + vec2(-d2.x, -d2.y), 0.0, 1.0)).rgb) * 0.7;
  blurMed /= 6.8;

  // Luminance-only multi-scale Difference-of-Gaussians detail
  float fineDetail = y - blurFine;
  float medClarity = blurFine - blurMed;

  // Soft-clamp high-amplitude spikes so hard lines don't halo, while crisp textures pop
  fineDetail = fineDetail / (1.0 + abs(fineDetail) * 10.0);
  medClarity = medClarity / (1.0 + abs(medClarity) * 6.0);

  // Protect pure OLED blacks (<0.025) and specular highlights (>0.96)
  float blackProtect = smoothstep(0.015, 0.075, y);
  float highlightProtect = 1.0 - smoothstep(0.88, 0.99, y);
  float tonalMask = blackProtect * highlightProtect;

  float sharpGain = uSharpness * 1.15;
  float clarityGain = uContrast * 0.72;
  float lumaDelta = (fineDetail * sharpGain + medClarity * clarityGain) * tonalMask;

  // Gentle filmic S-curve micro-contrast preserving pure #000000 OLED blacks
  float sCurveAmount = uContrast * 0.24 * blackProtect;
  float curvedY = clamp(y + lumaDelta, 0.0, 1.0);
  float sY = curvedY * curvedY * (3.0 - 2.0 * curvedY);
  float finalY = mix(curvedY, sY, sCurveAmount);

  // Scale RGB proportionally by luminance delta (preserves natural color accuracy)
  vec3 adjusted = rgb + vec3(finalY - y);
  adjusted = clamp(adjusted, 0.0, 1.0);

  // Subtle organic camera-sensor micro-grain (softly weighted to midtones; zero on pure #000 blacks)
  if (uGrain > 0.005) {
    vec2 pxCoord = gl_FragCoord.xy;
    float n1 = ign(pxCoord);
    float n2 = ign(pxCoord + vec2(17.3, 41.7));
    float triNoise = (n1 + n2 - 1.0); // Triangular distribution centered at 0
    // Slight organic clump feel by mixing two neighbor scales
    float nCoarse = ign(floor(pxCoord * 0.5) + vec2(9.1, 3.7)) * 2.0 - 1.0;
    float grainSample = triNoise * 0.72 + nCoarse * 0.28;

    float midtoneMask = smoothstep(0.025, 0.14, finalY) * (1.0 - smoothstep(0.84, 0.985, finalY));
    float grainStrength = uGrain * 0.026 * midtoneMask;
    adjusted = clamp(adjusted + vec3(grainSample * grainStrength), 0.0, 1.0);
  }

  outColor = vec4(adjusted, center.a);
}`;

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('WebGL2 createShader failed');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader) || 'Unknown shader compile error';
    gl.deleteShader(shader);
    throw new Error(info);
  }
  return shader;
}

function createProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  if (!prog) throw new Error('WebGL2 createProgram failed');
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog) || 'Unknown program link error';
    gl.deleteProgram(prog);
    throw new Error(info);
  }
  return prog;
}

function createRenderTarget(gl: WebGL2RenderingContext, width: number, height: number) {
  const tex = gl.createTexture();
  if (!tex) throw new Error('WebGL2 createTexture failed');
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

  const fbo = gl.createFramebuffer();
  if (!fbo) {
    gl.deleteTexture(tex);
    throw new Error('WebGL2 createFramebuffer failed');
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, null);

  return { tex, fbo };
}

async function runWebGL2Upscale(
  img: HTMLImageElement,
  targetW: number,
  targetH: number,
  options: Required<Pick<UpscaleOptions, 'sharpness' | 'contrast' | 'denoise' | 'microGrain' | 'fitMode' | 'format'>>,
  onProgress?: (stage: string, percent: number) => void
): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;

  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: false,
    preserveDrawingBuffer: true,
    antialias: false,
    depth: false,
    stencil: false,
  });
  if (!gl) return null;

  const maxTexSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096;
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (targetW > maxTexSize || targetH > maxTexSize || srcW > maxTexSize || srcH > maxTexSize) {
    return null;
  }

  const crop = computeSourceCrop(srcW, srcH, targetW, targetH, options.fitMode);
  const cleanupTextures: WebGLTexture[] = [];
  const cleanupFbos: WebGLFramebuffer[] = [];
  const cleanupPrograms: WebGLProgram[] = [];
  let vbo: WebGLBuffer | null = null;
  let vao: WebGLVertexArrayObject | null = null;

  try {
    onProgress?.('De-blocking & suppressing source JPEG artifacts on GPU...', 28);
    await new Promise((r) => setTimeout(r, 16));

    const progDeblock = createProgram(gl, QUAD_VS, DEBLOCK_FS);
    const progLanczos = createProgram(gl, QUAD_VS, LANCZOS_1D_FS);
    const progDetail = createProgram(gl, QUAD_VS, LIFELIKE_DETAIL_FS);
    cleanupPrograms.push(progDeblock, progLanczos, progDetail);

    // Fullscreen quad VAO
    vao = gl.createVertexArray();
    vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // Upload source image with Y-flip so t=1.0 is visual top across all passes
    const srcTex = gl.createTexture();
    if (!srcTex) return null;
    cleanupTextures.push(srcTex);
    gl.bindTexture(gl.TEXTURE_2D, srcTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);

    // Render targets
    const rtDeblock = createRenderTarget(gl, srcW, srcH);
    cleanupTextures.push(rtDeblock.tex);
    cleanupFbos.push(rtDeblock.fbo);

    const rtHoriz = createRenderTarget(gl, targetW, srcH);
    cleanupTextures.push(rtHoriz.tex);
    cleanupFbos.push(rtHoriz.fbo);

    const rtScaled = createRenderTarget(gl, targetW, targetH);
    cleanupTextures.push(rtScaled.tex);
    cleanupFbos.push(rtScaled.fbo);

    // Pass 1: Joint-bilateral de-blocking at source resolution
    gl.bindFramebuffer(gl.FRAMEBUFFER, rtDeblock.fbo);
    gl.viewport(0, 0, srcW, srcH);
    gl.useProgram(progDeblock);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, srcTex);
    gl.uniform1i(gl.getUniformLocation(progDeblock, 'uTex'), 0);
    gl.uniform2f(gl.getUniformLocation(progDeblock, 'uTexelSize'), 1 / srcW, 1 / srcH);
    gl.uniform1f(gl.getUniformLocation(progDeblock, 'uDenoise'), options.denoise / 100);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    onProgress?.(`Running GPU 36-tap Lanczos-3 reconstruction (${targetW} × ${targetH})...`, 55);
    await new Promise((r) => setTimeout(r, 16));

    // Pass 2: Horizontal Lanczos-3 (srcW -> targetW, applying horizontal cover crop)
    gl.bindFramebuffer(gl.FRAMEBUFFER, rtHoriz.fbo);
    gl.viewport(0, 0, targetW, srcH);
    gl.useProgram(progLanczos);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, rtDeblock.tex);
    gl.uniform1i(gl.getUniformLocation(progLanczos, 'uTex'), 0);
    gl.uniform2f(gl.getUniformLocation(progLanczos, 'uSrcDims'), srcW, srcH);
    gl.uniform2f(gl.getUniformLocation(progLanczos, 'uAxis'), 1, 0);
    gl.uniform2f(gl.getUniformLocation(progLanczos, 'uUvOffset'), crop.uvOffsetX, 0);
    gl.uniform2f(gl.getUniformLocation(progLanczos, 'uUvScale'), crop.uvScaleX, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // Pass 3: Vertical Lanczos-3 (srcH -> targetH, applying vertical cover crop)
    gl.bindFramebuffer(gl.FRAMEBUFFER, rtScaled.fbo);
    gl.viewport(0, 0, targetW, targetH);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, rtHoriz.tex);
    gl.uniform2f(gl.getUniformLocation(progLanczos, 'uSrcDims'), targetW, srcH);
    gl.uniform2f(gl.getUniformLocation(progLanczos, 'uAxis'), 0, 1);
    gl.uniform2f(gl.getUniformLocation(progLanczos, 'uUvOffset'), 0, crop.uvOffsetY);
    gl.uniform2f(gl.getUniformLocation(progLanczos, 'uUvScale'), 1, crop.uvScaleY);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    onProgress?.('Synthesizing multi-scale clarity & organic micro-texture...', 78);
    await new Promise((r) => setTimeout(r, 16));

    // Pass 4: Multi-scale DoG clarity + OLED-safe S-curve + Organic Sensor Micro-Grain to main canvas
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, targetW, targetH);
    gl.useProgram(progDetail);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, rtScaled.tex);
    gl.uniform1i(gl.getUniformLocation(progDetail, 'uTex'), 0);
    gl.uniform2f(gl.getUniformLocation(progDetail, 'uTexelSize'), 1 / targetW, 1 / targetH);
    gl.uniform1f(gl.getUniformLocation(progDetail, 'uSharpness'), options.sharpness / 100);
    gl.uniform1f(gl.getUniformLocation(progDetail, 'uContrast'), options.contrast / 100);
    gl.uniform1f(gl.getUniformLocation(progDetail, 'uGrain'), options.microGrain / 100);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.finish();

    // Check for any GL error (e.g., CORS taint or context lost)
    if (gl.getError() !== gl.NO_ERROR) {
      return null;
    }

    onProgress?.(`Encoding crisp ${options.format.toUpperCase()} master...`, 92);
    await new Promise((r) => setTimeout(r, 16));

    const mimeType = options.format === 'png' ? 'image/png' : 'image/jpeg';
    const quality = options.format === 'png' ? undefined : 0.98;

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to encode WebGL2 upscaled buffer.'))),
        mimeType,
        quality
      );
    });

    return blob;
  } catch (err) {
    console.warn('[ImageUpscaler] WebGL2 path fell back to CPU Lanczos-3:', err);
    return null;
  } finally {
    cleanupTextures.forEach((t) => gl.deleteTexture(t));
    cleanupFbos.forEach((f) => gl.deleteFramebuffer(f));
    cleanupPrograms.forEach((p) => gl.deleteProgram(p));
    if (vbo) gl.deleteBuffer(vbo);
    if (vao) gl.deleteVertexArray(vao);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

// ============================================================================
// TRUE SEPARABLE LANCZOS-3 CPU FALLBACK ENGINE
// ============================================================================

function cpuPreDeblock(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  denoiseLevel: number
): Uint8ClampedArray {
  if (denoiseLevel <= 1) return new Uint8ClampedArray(data);
  const out = new Uint8ClampedArray(data.length);
  const rangeSigma = 10 + (denoiseLevel / 100) * 28;
  const invRange = -0.5 / (rangeSigma * rangeSigma);
  const strength = Math.min(0.9, (denoiseLevel / 100) * 0.88);
  const stride = width * 4;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * stride + (x << 2);
      const r0 = data[idx];
      const g0 = data[idx + 1];
      const b0 = data[idx + 2];

      let ar = 0;
      let ag = 0;
      let ab = 0;
      let wSum = 0;

      for (let dy = -1; dy <= 1; dy++) {
        const yy = Math.max(0, Math.min(height - 1, y + dy));
        const rowOff = yy * stride;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = Math.max(0, Math.min(width - 1, x + dx));
          const sIdx = rowOff + (xx << 2);
          const sr = data[sIdx];
          const sg = data[sIdx + 1];
          const sb = data[sIdx + 2];
          const dr = sr - r0;
          const dg = sg - g0;
          const db = sb - b0;
          const dist2 = dr * dr + dg * dg + db * db;
          const w = Math.exp(dist2 * invRange * 0.35);
          ar += sr * w;
          ag += sg * w;
          ab += sb * w;
          wSum += w;
        }
      }

      out[idx] = Math.round(r0 * (1 - strength) + (ar / wSum) * strength);
      out[idx + 1] = Math.round(g0 * (1 - strength) + (ag / wSum) * strength);
      out[idx + 2] = Math.round(b0 * (1 - strength) + (ab / wSum) * strength);
      out[idx + 3] = data[idx + 3];
    }
  }
  return out;
}

function cpuSeparableLanczos3(
  src: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): Uint8ClampedArray {
  // Pass 1: Horizontal (srcW -> dstW)
  const temp = new Float32Array(dstW * srcH * 4);
  const scaleX = srcW / dstW;

  const xIndices = new Int32Array(dstW * 6);
  const xWeights = new Float32Array(dstW * 6);

  for (let dx = 0; dx < dstW; dx++) {
    const center = (dx + 0.5) * scaleX - 0.5;
    const base = Math.floor(center);
    const frac = center - base;
    let wSum = 0;
    for (let k = 0; k < 6; k++) {
      const tap = k - 2;
      const sx = Math.max(0, Math.min(srcW - 1, base + tap));
      const w = lanczos3(tap - frac);
      xIndices[dx * 6 + k] = sx;
      xWeights[dx * 6 + k] = w;
      wSum += w;
    }
    const inv = wSum !== 0 ? 1 / wSum : 1;
    for (let k = 0; k < 6; k++) xWeights[dx * 6 + k] *= inv;
  }

  for (let y = 0; y < srcH; y++) {
    const srcRow = y * srcW * 4;
    const dstRow = y * dstW * 4;
    for (let dx = 0; dx < dstW; dx++) {
      let r = 0, g = 0, b = 0, a = 0;
      const baseK = dx * 6;
      for (let k = 0; k < 6; k++) {
        const sx = xIndices[baseK + k];
        const w = xWeights[baseK + k];
        const sIdx = srcRow + (sx << 2);
        r += src[sIdx] * w;
        g += src[sIdx + 1] * w;
        b += src[sIdx + 2] * w;
        a += src[sIdx + 3] * w;
      }
      const dIdx = dstRow + (dx << 2);
      temp[dIdx] = r;
      temp[dIdx + 1] = g;
      temp[dIdx + 2] = b;
      temp[dIdx + 3] = a;
    }
  }

  // Pass 2: Vertical (srcH -> dstH)
  const out = new Uint8ClampedArray(dstW * dstH * 4);
  const scaleY = srcH / dstH;
  const yIndices = new Int32Array(dstH * 6);
  const yWeights = new Float32Array(dstH * 6);

  for (let dy = 0; dy < dstH; dy++) {
    const center = (dy + 0.5) * scaleY - 0.5;
    const base = Math.floor(center);
    const frac = center - base;
    let wSum = 0;
    for (let k = 0; k < 6; k++) {
      const tap = k - 2;
      const sy = Math.max(0, Math.min(srcH - 1, base + tap));
      const w = lanczos3(tap - frac);
      yIndices[dy * 6 + k] = sy;
      yWeights[dy * 6 + k] = w;
      wSum += w;
    }
    const inv = wSum !== 0 ? 1 / wSum : 1;
    for (let k = 0; k < 6; k++) yWeights[dy * 6 + k] *= inv;
  }

  for (let dy = 0; dy < dstH; dy++) {
    const dstRow = dy * dstW * 4;
    const baseK = dy * 6;
    for (let x = 0; x < dstW; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let k = 0; k < 6; k++) {
        const sy = yIndices[baseK + k];
        const w = yWeights[baseK + k];
        const tIdx = (sy * dstW + x) * 4;
        r += temp[tIdx] * w;
        g += temp[tIdx + 1] * w;
        b += temp[tIdx + 2] * w;
        a += temp[tIdx + 3] * w;
      }
      const dIdx = dstRow + (x << 2);
      out[dIdx] = Math.max(0, Math.min(255, Math.round(r)));
      out[dIdx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      out[dIdx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      out[dIdx + 3] = Math.max(0, Math.min(255, Math.round(a)));
    }
  }

  return out;
}

function cpuMultiScaleClarityAndGrain(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  sharpnessLevel: number,
  contrastLevel: number,
  grainLevel: number
): void {
  const copy = new Uint8ClampedArray(data);
  const stride = width * 4;
  const sharpAmt = (sharpnessLevel / 100) * 0.95;
  const contrastAmt = (contrastLevel / 100) * 0.45;
  const grainAmt = (grainLevel / 100) * 6.5;

  const lumaAt = (idx: number) => 0.2126 * copy[idx] + 0.7152 * copy[idx + 1] + 0.0722 * copy[idx + 2];

  for (let y = 2; y < height - 2; y++) {
    const row0 = y * stride;
    const rowM1 = (y - 1) * stride;
    const rowP1 = (y + 1) * stride;
    const rowM2 = (y - 2) * stride;
    const rowP2 = (y + 2) * stride;

    for (let x = 2; x < width - 2; x++) {
      const idx = row0 + (x << 2);
      const r = copy[idx];
      const g = copy[idx + 1];
      const b = copy[idx + 2];
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

      const avg1 =
        (lumaAt(idx - 4) + lumaAt(idx + 4) + lumaAt(rowM1 + (x << 2)) + lumaAt(rowP1 + (x << 2))) * 0.25;
      const avg2 =
        (lumaAt(idx - 8) + lumaAt(idx + 8) + lumaAt(rowM2 + (x << 2)) + lumaAt(rowP2 + (x << 2))) * 0.25;

      const fine = lum - avg1;
      const med = avg1 - avg2;
      const norm = lum / 255;
      const blackProtect = Math.max(0, Math.min(1, (norm - 0.015) / 0.06));
      const whiteProtect = 1 - Math.max(0, Math.min(1, (norm - 0.88) / 0.11));
      const mask = blackProtect * whiteProtect;

      const delta = (fine * sharpAmt + med * contrastAmt) * mask;
      let nNoise = 0;
      if (grainAmt > 0.05) {
        // Fast deterministic hash noise
        const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const hash = (seed - Math.floor(seed)) * 2 - 1;
        nNoise = hash * grainAmt * mask;
      }

      const adj = delta + nNoise;
      data[idx] = Math.max(0, Math.min(255, Math.round(r + adj)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(g + adj)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(b + adj)));
    }
  }
}

async function runCpuLanczos3Upscale(
  img: HTMLImageElement,
  targetW: number,
  targetH: number,
  options: Required<Pick<UpscaleOptions, 'sharpness' | 'contrast' | 'denoise' | 'microGrain' | 'fitMode' | 'format'>>,
  onProgress?: (stage: string, percent: number) => void
): Promise<Blob> {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const crop = computeSourceCrop(srcW, srcH, targetW, targetH, options.fitMode);

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = crop.sw;
  srcCanvas.height = crop.sh;
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  if (!srcCtx) throw new Error('Canvas 2D context unavailable');
  srcCtx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, crop.sw, crop.sh);
  const srcImgData = srcCtx.getImageData(0, 0, crop.sw, crop.sh);

  onProgress?.('De-blocking & smoothing source artifacts...', 30);
  await new Promise((r) => setTimeout(r, 16));
  const deblocked = cpuPreDeblock(srcImgData.data, crop.sw, crop.sh, options.denoise);

  onProgress?.(`Running separable Lanczos-3 reconstruction (${targetW} × ${targetH})...`, 58);
  await new Promise((r) => setTimeout(r, 16));
  const scaledData = cpuSeparableLanczos3(deblocked, crop.sw, crop.sh, targetW, targetH);

  onProgress?.('Applying multi-scale clarity & organic micro-texture...', 80);
  await new Promise((r) => setTimeout(r, 16));
  cpuMultiScaleClarityAndGrain(scaledData, targetW, targetH, options.sharpness, options.contrast, options.microGrain);

  const dstCanvas = document.createElement('canvas');
  dstCanvas.width = targetW;
  dstCanvas.height = targetH;
  const dstCtx = dstCanvas.getContext('2d');
  if (!dstCtx) throw new Error('Could not create output canvas context');
  const outImageData = new ImageData(new Uint8ClampedArray(scaledData), targetW, targetH);
  dstCtx.putImageData(outImageData, 0, 0);

  onProgress?.(`Encoding crisp ${options.format.toUpperCase()} buffer...`, 92);
  await new Promise((r) => setTimeout(r, 16));

  const mimeType = options.format === 'png' ? 'image/png' : 'image/jpeg';
  const quality = options.format === 'png' ? undefined : 0.98;

  return new Promise<Blob>((resolve, reject) => {
    dstCanvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode upscaled canvas blob.'))),
      mimeType,
      quality
    );
  });
}

/**
 * Main Upscaling Function
 * Upgrades wallpapers cleanly in the browser using WebGL2 Separable Lanczos-3,
 * pre-upscale bilateral de-blocking, multi-scale clarity, and organic micro-texture.
 */
export async function upscaleWallpaper(
  sourceImage: HTMLImageElement | string,
  options: UpscaleOptions
): Promise<UpscaleResult> {
  const startTime = performance.now();
  const {
    scale = 2,
    sharpness = 62,
    contrast = 38,
    denoise = 40,
    microGrain = 24,
    fitMode = 'cover',
    format = 'png',
    onProgress,
  } = options;

  onProgress?.('Loading source buffer...', 10);
  const img = typeof sourceImage === 'string' ? await loadImage(sourceImage) : sourceImage;

  const naturalW = img.naturalWidth || img.width || 1376;
  const naturalH = img.naturalHeight || img.height || 768;

  // Determine target dimensions
  let targetW = options.targetWidth || Math.round(naturalW * scale);
  let targetH = options.targetHeight || Math.round(naturalH * scale);

  // Cap maximum dimensions for browser memory safety (up to 8K Extreme 7680x4320 or 33.2 Megapixels)
  const MAX_PIXELS = 7680 * 4320;
  if (targetW * targetH > MAX_PIXELS) {
    const ratio = Math.sqrt(MAX_PIXELS / (targetW * targetH));
    targetW = Math.round(targetW * ratio);
    targetH = Math.round(targetH * ratio);
  }

  const resolvedOpts = {
    sharpness,
    contrast,
    denoise,
    microGrain,
    fitMode,
    format,
  };

  let engine: 'webgl2' | 'lanczos3-cpu' = 'webgl2';
  let blob = await runWebGL2Upscale(img, targetW, targetH, resolvedOpts, onProgress);

  if (!blob) {
    engine = 'lanczos3-cpu';
    blob = await runCpuLanczos3Upscale(img, targetW, targetH, resolvedOpts, onProgress);
  }

  const blobUrl = URL.createObjectURL(blob);
  const durationMs = Math.round(performance.now() - startTime);

  onProgress?.('Upscale complete!', 100);

  return {
    blob,
    blobUrl,
    width: targetW,
    height: targetH,
    fileSizeBytes: blob.size,
    fileSizeFormatted: formatBytes(blob.size),
    durationMs,
    engine,
  };
}
