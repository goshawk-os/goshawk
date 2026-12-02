import JSZip from 'jszip';
import { WallscanResult } from '../services/wallscanService';
import { recordDownloads } from './downloadTracker';

/**
 * Returns a proxied URL for downloading images cleanly from external servers
 * (such as Wallhaven or Wikimedia) without triggering browser CORS or 403 Forbidden hotlinking blocks.
 */
function getDownloadableUrl(url: string, apiKey?: string): string {
  if (!url) return '';
  // If already a local blob or data URL, fetch directly
  if (url.startsWith('blob:') || url.startsWith('data:')) {
    return url;
  }
  // External URLs (Wallhaven, etc.) are routed through the server-side image proxy
  const params = new URLSearchParams({ url });
  const storedKey = apiKey || (typeof localStorage !== 'undefined' ? localStorage.getItem('wallscan_wh_api_key') || '' : '');
  if (storedKey && url.includes('wallhaven.cc')) {
    params.set('apikey', storedKey);
  }
  return `/api/proxy-image?${params.toString()}`;
}

/**
 * Verifies that a downloaded Blob contains valid image binary data (PNG, JPEG, WEBP, GIF)
 * and is not an HTML error document, JSON payload, or zero-byte response.
 */
async function verifyImageBlob(
  blob: Blob | null,
  contentTypeHeader?: string | null
): Promise<{ valid: boolean; ext: 'png' | 'jpg' | 'webp' | 'gif' }> {
  if (!blob || blob.size < 512) {
    return { valid: false, ext: 'jpg' };
  }

  // Reject text or HTML error pages immediately
  if (contentTypeHeader) {
    const lower = contentTypeHeader.toLowerCase();
    if (lower.includes('text/html') || lower.includes('application/json') || lower.includes('text/plain')) {
      return { valid: false, ext: 'jpg' };
    }
  }

  try {
    const slice = await blob.slice(0, 16).arrayBuffer();
    const bytes = new Uint8Array(slice);
    if (bytes.length < 4) return { valid: false, ext: 'jpg' };

    // Disallow HTML ('<') or JSON ('{')
    const firstChar = String.fromCharCode(bytes[0]);
    if (firstChar === '<' || firstChar === '{') {
      return { valid: false, ext: 'jpg' };
    }

    // PNG: 89 50 4E 47 (0x89 'P' 'N' 'G')
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
      return { valid: true, ext: 'png' };
    }

    // JPEG: FF D8 FF
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return { valid: true, ext: 'jpg' };
    }

    // GIF: 'GIF8'
    if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
      return { valid: true, ext: 'gif' };
    }

    // WEBP: 'RIFF' .... 'WEBP'
    if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) {
      return { valid: true, ext: 'webp' };
    }

    // If MIME type indicates image and no HTML/text tags detected, accept as image
    if (blob.type.startsWith('image/')) {
      const ext = blob.type.includes('png') ? 'png' : blob.type.includes('webp') ? 'webp' : 'jpg';
      return { valid: true, ext };
    }
  } catch (err) {
    console.warn('Image verification check failed:', err);
  }

  return { valid: false, ext: 'jpg' };
}

/**
 * Downloads a list of wallpapers en masse as a single zipped archive (.zip)
 * with real-time progress callbacks and records them in download history.
 * Routes images through server proxy to bypass CORS, rate limits, and 403 blocks.
 */
export async function downloadWallpapersAsZip(
  wallpapers: WallscanResult[],
  onProgress?: (percent: number, currentFileName: string) => void,
  userId?: string
): Promise<void> {
  const zip = new JSZip();
  const folder = zip.folder('wallscan-collection') || zip;

  const total = wallpapers.length;
  let completed = 0;
  const successfullyDownloaded: WallscanResult[] = [];

  const apiKey = typeof localStorage !== 'undefined' ? localStorage.getItem('wallscan_wh_api_key') || '' : '';

  for (let i = 0; i < total; i++) {
    const wp = wallpapers[i];
    const safeTitle = wp.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const preferredExt = wp.fileFormat.toLowerCase() === 'png' ? 'png' : 'jpg';
    let baseFileName = `${String(i + 1).padStart(2, '0')}_${safeTitle}_${wp.resolution}`;

    if (onProgress) {
      onProgress(Math.round((i / total) * 90), `${baseFileName}.${preferredExt}`);
    }

    let fetched = false;

    // 1. Try full resolution image via server proxy
    const fullProxyUrl = getDownloadableUrl(wp.fullUrl, apiKey);
    try {
      const response = await fetch(fullProxyUrl);
      if (response.ok) {
        const contentType = response.headers.get('content-type');
        const blob = await response.blob();
        const verification = await verifyImageBlob(blob, contentType);

        if (verification.valid) {
          const finalName = `${baseFileName}.${verification.ext}`;
          folder.file(finalName, blob);
          successfullyDownloaded.push(wp);
          fetched = true;
        } else {
          console.warn(`[Proxy Warning] ${wp.title} returned invalid image data (${blob.size} bytes). Falling back to thumbnail.`);
        }
      } else {
        console.warn(`[Proxy Warning] ${wp.title} returned HTTP ${response.status}`);
      }
    } catch (err) {
      console.warn(`Could not fetch full image via proxy for ${wp.title}, trying thumbnail fallback:`, err);
    }

    // 2. Fallback to thumbnail via proxy if full image failed
    if (!fetched && wp.thumbnailUrl) {
      try {
        const thumbProxyUrl = getDownloadableUrl(wp.thumbnailUrl, apiKey);
        const thumbRes = await fetch(thumbProxyUrl);
        if (thumbRes.ok) {
          const thumbContentType = thumbRes.headers.get('content-type');
          const thumbBlob = await thumbRes.blob();
          const thumbVerification = await verifyImageBlob(thumbBlob, thumbContentType);

          if (thumbVerification.valid) {
            const finalName = `${baseFileName}_preview.${thumbVerification.ext}`;
            folder.file(finalName, thumbBlob);
            successfullyDownloaded.push(wp);
            fetched = true;
          }
        }
      } catch (fallbackErr) {
        console.error(`Failed to download fallback thumbnail for ${wp.title}:`, fallbackErr);
      }
    }

    completed++;
    if (onProgress) {
      onProgress(Math.round((completed / total) * 90), `${baseFileName}.${preferredExt}`);
    }

    // Gentle throttling delay between items to respect Wallhaven's rate limits (45 req/min)
    if (i < total - 1) {
      await new Promise((r) => setTimeout(r, 220));
    }
  }

  if (onProgress) {
    onProgress(95, 'Compressing ZIP archive...');
  }

  const zipBlob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  if (onProgress) {
    onProgress(100, 'Download complete!');
  }

  // Trigger browser download of ZIP file
  const timestamp = new Date().toISOString().slice(0, 10);
  const zipUrl = URL.createObjectURL(zipBlob);
  const a = document.createElement('a');
  a.href = zipUrl;
  a.download = `wallscan-collection-${timestamp}.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(zipUrl), 30000);

  // Record successfully downloaded wallpapers in history
  if (successfullyDownloaded.length > 0) {
    recordDownloads(successfullyDownloaded, userId);
  }
}

/**
 * Downloads wallpapers individually with slight staggered delays so the browser does not throttle
 */
export async function downloadWallpapersIndividually(
  wallpapers: WallscanResult[],
  onProgress?: (percent: number) => void,
  userId?: string
): Promise<void> {
  for (let i = 0; i < wallpapers.length; i++) {
    const wp = wallpapers[i];
    await downloadSingleWallpaper(wp, userId);

    if (onProgress) {
      onProgress(Math.round(((i + 1) / wallpapers.length) * 100));
    }

    // Delay 300ms between browser download triggers
    await new Promise((r) => setTimeout(r, 300));
  }
}

/**
 * Downloads a single wallpaper cleanly via blob stream and records it in history
 */
export async function downloadSingleWallpaper(
  wallpaper: WallscanResult,
  userId?: string
): Promise<void> {
  const safeTitle = wallpaper.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const extension = wallpaper.fileFormat.toLowerCase() === 'png' ? 'png' : 'jpg';
  const fileName = `${safeTitle}_${wallpaper.resolution}.${extension}`;

  const proxyUrl = getDownloadableUrl(wallpaper.fullUrl);
  try {
    const res = await fetch(proxyUrl);
    if (res.ok) {
      const contentType = res.headers.get('content-type');
      const blob = await res.blob();
      const verification = await verifyImageBlob(blob, contentType);
      if (verification.valid) {
        const targetFileName = `${safeTitle}_${wallpaper.resolution}.${verification.ext}`;
        const objUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = objUrl;
        link.download = targetFileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(objUrl), 30000);
        recordDownloads([wallpaper], userId);
        return;
      }
    }
  } catch (err) {
    console.warn('Proxy download error for single file, falling back:', err);
  }

  // Fallback: direct browser navigation
  const link = document.createElement('a');
  link.href = wallpaper.fullUrl;
  link.download = fileName;
  link.target = '_blank';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  recordDownloads([wallpaper], userId);
}