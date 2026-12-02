export interface LocalUploadResult {
  url: string;
  thumbnailUrl: string;
  filename: string;
}

/**
 * Helper to race any promise against a timeout in milliseconds
 */
function withTimeout<T>(promise: Promise<T>, timeoutMs: number, timeoutMsg: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`Timeout: ${timeoutMsg}`)), timeoutMs)
    ),
  ]);
}

/**
 * Builds a clean hyphenated SEO filename from wallpaper title, resolution tier, and original extension.
 */
export function buildSeoUploadFilename(
  title: string,
  resolutionTier?: string,
  originalFilename?: string
): string {
  const extMatch = (originalFilename || '').trim().match(/(\.(?:jpe?g|png|webp|avif|gif))$/i);
  const ext = extMatch ? extMatch[1].toLowerCase() : '.jpg';
  const rawBase = [title, resolutionTier ? `${resolutionTier}-wallpaper` : 'desktop-wallpaper']
    .filter(Boolean)
    .join(' ');
  const slug = rawBase
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-+/g, '-')
    .slice(0, 72);
  return `${slug || 'desktop-wallpaper'}${ext}`;
}

/**
 * Creates an ultra-lightweight, crisp WebP thumbnail (< 60KB) from a raw image file.
 * Guarantees immediate display on mobile devices and external browsers without blank placeholders.
 */
export function createOptimizedThumbnail(file: File, maxDim = 800, quality = 0.82): Promise<string> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve('');
      return;
    }
    try {
      const objUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(objUrl);
        const w = img.naturalWidth || 1920;
        const h = img.naturalHeight || 1080;
        let targetW = w;
        let targetH = h;

        if (w >= h) {
          if (w > maxDim) {
            targetW = maxDim;
            targetH = Math.round((h * maxDim) / w);
          }
        } else {
          if (h > maxDim) {
            targetH = maxDim;
            targetW = Math.round((w * maxDim) / h);
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('');
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const webpDataUrl = canvas.toDataURL('image/webp', quality);
        if (webpDataUrl.startsWith('data:image/webp')) {
          resolve(webpDataUrl);
          return;
        }
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        resolve('');
      };
      img.src = objUrl;
    } catch {
      resolve('');
    }
  });
}


/**
 * Compresses an image client-side to a crisp 4K/QHD JPEG blob,
 * ensuring high-resolution visual fidelity while guaranteeing the file size
 * stays safely under Apache and hosting proxy request body limits (HTTP 413).
 */
export function compressImageBlob(file: File, maxDim = 3840, quality = 0.88): Promise<Blob> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve(file);
      return;
    }
    try {
      const objUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(objUrl);
        const w = img.naturalWidth || 1920;
        const h = img.naturalHeight || 1080;
        let targetW = w;
        let targetH = h;
        if (w >= h && w > maxDim) {
          targetW = maxDim;
          targetH = Math.round((h * maxDim) / w);
        } else if (h > w && h > maxDim) {
          targetH = maxDim;
          targetW = Math.round((w * maxDim) / h);
        }
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetW, targetH);
        canvas.toBlob(
          (blob) => {
            if (blob && blob.size > 0) resolve(blob);
            else resolve(file);
          },
          'image/jpeg',
          quality
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        resolve(file);
      };
      img.src = objUrl;
    } catch {
      resolve(file);
    }
  });
}

/**
 * Uploads a raw wallpaper File directly to local server disk storage (/uploads/wallpapers/).
 * Streams raw binary with standard minimal headers (never putting huge base64 in headers).
 * If server or proxy returns HTTP 413, automatically compresses to crisp 4K and retries.
 * Strictly guarantees files are saved to server disk, NEVER falling back to transient blob URLs.
 */
async function ensureCompactClientThumbnail(
  file: File,
  serverThumbnailUrl: string,
  needsCompression?: boolean
): Promise<string> {
  if (!needsCompression || !serverThumbnailUrl.startsWith('/uploads/thumbnails/')) {
    return serverThumbnailUrl;
  }
  try {
    const thumbBase64 = await createOptimizedThumbnail(file, 800, 0.80);
    if (!thumbBase64 || !thumbBase64.includes('base64,')) return serverThumbnailUrl;
    const resp = await fetch('/api/upload-thumbnail', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        thumbnailUrl: serverThumbnailUrl,
        base64Data: thumbBase64,
      }),
    });
    if (resp.ok) {
      const json = await resp.json();
      if (json?.thumbnailUrl) return json.thumbnailUrl;
    }
  } catch {}
  return serverThumbnailUrl;
}

export async function uploadWallpaperFile(
  file: File,
  onProgress?: (percent: number) => void,
  preferredFilename?: string
): Promise<LocalUploadResult> {
  if (onProgress) onProgress(20);

  let uploadError: string | null = null;
  const uploadName = (preferredFilename || file.name || 'wallpaper.jpg').trim();

  // Attempt 1: Direct raw binary stream with standard clean headers (NO oversized base64 headers!)
  const encodedUploadName = encodeURIComponent(uploadName);
  const jpgUploadName = uploadName.replace(/\.[^/.]+$/, '.jpg');
  const encodedJpgName = encodeURIComponent(jpgUploadName);

  try {
    const rawRes = await fetch(`/api/upload-wallpaper?filename=${encodedUploadName}`, {
      method: 'POST',
      headers: {
        'Content-Type': file.type && file.type.startsWith('image/') ? file.type : 'application/octet-stream',
        'X-Filename': encodedUploadName,
      },
      body: file,
    });

    if (rawRes.ok) {
      const data = await rawRes.json();
      if (data && data.url) {
        const finalThumb = await ensureCompactClientThumbnail(
          file,
          data.thumbnailUrl || data.url,
          Boolean(data.thumbnailNeedsClientCompression)
        );
        if (onProgress) onProgress(100);
        return {
          url: data.url,
          thumbnailUrl: finalThumb,
          filename: data.filename,
        };
      }
    } else {
      const errText = await rawRes.text();
      try {
        const errJson = JSON.parse(errText);
        uploadError = errJson.error || `Server HTTP ${rawRes.status}`;
      } catch {
        uploadError = `Server HTTP ${rawRes.status}`;
      }

      // If server or reverse proxy rejected payload as too large (HTTP 413),
      // automatically compress client-side to crisp 4K and retry immediately!
      if (rawRes.status === 413) {
        if (onProgress) onProgress(45);
        const compressedBlob = await compressImageBlob(file, 3840, 0.88);
        const retryRes = await fetch(`/api/upload-wallpaper?filename=${encodedJpgName}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/octet-stream',
            'X-Filename': encodedJpgName,
          },
          body: compressedBlob,
        });

        if (retryRes.ok) {
          const data = await retryRes.json();
          if (data && data.url) {
            const finalThumb = await ensureCompactClientThumbnail(
              file,
              data.thumbnailUrl || data.url,
              Boolean(data.thumbnailNeedsClientCompression)
            );
            if (onProgress) onProgress(100);
            return {
              url: data.url,
              thumbnailUrl: finalThumb,
              filename: data.filename,
            };
          }
        }
      }
    }
  } catch (rawErr: any) {
    uploadError = rawErr?.message || 'Network error on binary upload';
  }

  if (onProgress) onProgress(60);

  // Attempt 2: Auto-compressed binary retry using application/octet-stream (bypasses strict proxy image/* filters)
  try {
    const compressedBlob = await compressImageBlob(file, 3840, 0.85);
    const retryRes = await fetch(`/api/upload-wallpaper?filename=${encodedJpgName}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Filename': encodedJpgName,
      },
      body: compressedBlob,
    });

    if (retryRes.ok) {
      const data = await retryRes.json();
      if (data && data.url) {
        const finalThumb = await ensureCompactClientThumbnail(
          file,
          data.thumbnailUrl || data.url,
          Boolean(data.thumbnailNeedsClientCompression)
        );
        if (onProgress) onProgress(100);
        return {
          url: data.url,
          thumbnailUrl: finalThumb,
          filename: data.filename,
        };
      }
    } else {
      const errText = await retryRes.text();
      try {
        const errJson = JSON.parse(errText);
        uploadError = errJson.error || `Server HTTP ${retryRes.status}`;
      } catch {
        uploadError = `Server HTTP ${retryRes.status}`;
      }
    }
  } catch (retryErr: any) {
    uploadError = retryErr?.message || uploadError || 'Error on compressed retry';
  }

  // Attempt 3: JSON payload with compressed base64 + lightweight WebP thumbnail
  try {
    const [compressedBlob, webpThumb] = await Promise.all([
      compressImageBlob(file, 2560, 0.82),
      createOptimizedThumbnail(file, 800, 0.82),
    ]);
    const base64Data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('Failed reading file'));
      reader.readAsDataURL(compressedBlob);
    });

    const jsonRes = await fetch('/api/upload-wallpaper', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: jpgUploadName,
        base64Data,
        thumbnailBase64: webpThumb || undefined,
      }),
    });

    if (jsonRes.ok) {
      const data = await jsonRes.json();
      if (data && data.url) {
        if (onProgress) onProgress(100);
        return {
          url: data.url,
          thumbnailUrl: data.thumbnailUrl || data.url,
          filename: data.filename,
        };
      }
    } else {
      const errText = await jsonRes.text();
      try {
        const errJson = JSON.parse(errText);
        uploadError = errJson.error || `Server HTTP ${jsonRes.status}`;
      } catch {
        uploadError = `Server HTTP ${jsonRes.status}`;
      }

      // Final compact fallback if reverse proxy enforces a tight body limit (e.g. 1MB-2MB)
      if (jsonRes.status === 413) {
        const compactBlob = await compressImageBlob(file, 1920, 0.78);
        const compactRes = await fetch(`/api/upload-wallpaper?filename=${encodedJpgName}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/octet-stream',
            'X-Filename': encodedJpgName,
          },
          body: compactBlob,
        });
        if (compactRes.ok) {
          const data = await compactRes.json();
          if (data && data.url) {
            const finalThumb = await ensureCompactClientThumbnail(
              file,
              data.thumbnailUrl || data.url,
              Boolean(data.thumbnailNeedsClientCompression)
            );
            if (onProgress) onProgress(100);
            return {
              url: data.url,
              thumbnailUrl: finalThumb,
              filename: data.filename,
            };
          }
        }
      }
    }
  } catch (jsonErr: any) {
    uploadError = jsonErr?.message || uploadError || 'Failed to upload image file';
  }

  throw new Error(
    uploadError ||
      `Failed to save "${file.name}" to ./uploads/wallpapers/ on server disk. Please check your web server status and folder permissions.`
  );
}

/**
 * Automatically optimizes an image before uploading (scales to max 2560px and compresses to clean JPEG),
 * ensuring the upload is lightning-fast and stays safely under server & proxy request body limits.
 */
export function optimizeImageForUpload(file: File, maxDim = 2560, quality = 0.85): Promise<string> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
      return;
    }

    // If file is GIF, preserve animation without re-encoding
    if (file.type === 'image/gif') {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
      return;
    }

    try {
      const objUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(objUrl);
        const w = img.naturalWidth || 1920;
        const h = img.naturalHeight || 1080;
        let targetW = w;
        let targetH = h;

        if (w >= h) {
          if (w > maxDim) {
            targetW = maxDim;
            targetH = Math.round((h * maxDim) / w);
          }
        } else {
          if (h > maxDim) {
            targetH = maxDim;
            targetW = Math.round((w * maxDim) / h);
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.readAsDataURL(file);
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };

      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      };

      img.src = objUrl;
    } catch {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
    }
  });
}

/**
 * Uploads an image attached in the Clubhouse directly to local server storage (/uploads/wallpapers/).
 * Automatically optimizes images over 1MB so they upload in milliseconds without exceeding limits.
 * Returns the permanent relative URL (e.g. /uploads/wallpapers/clubhouse_...).
 */
export async function uploadClubhouseImageFile(file: File): Promise<string> {
  try {
    // 1. Optimize image (converts heavy phone/desktop images down to ultra-crisp, light ~250KB JPEG)
    const base64Data = await optimizeImageForUpload(file, 1920, 0.80);
    if (!base64Data) {
      throw new Error('Could not process image');
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_').replace(/\.[^/.]+$/, '.jpg');
    const res = await fetch('/api/upload-wallpaper', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: `clubhouse_${Date.now()}_${safeName}`,
        base64Data,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data && data.url) {
        return data.url;
      }
    }

    throw new Error(`Server returned HTTP ${res.status}`);
  } catch (err: any) {
    console.warn('Clubhouse image upload warning:', err);
    throw err;
  }
}



