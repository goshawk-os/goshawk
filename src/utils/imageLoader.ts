import { resolveWallpaperImageUrl, unregisterPreviewBlobUrl, getCachedPreviewBlobUrl, getWallpapersFromDB } from './dbStorage';

/**
 * Creates an ultra-crisp, dark aesthetic 4K wallpaper blob on an offscreen canvas.
 * Used as an infallible fallback when a remote or local image file is missing (e.g. 404).
 * Guarantees that Cropper, Simulator, and Canvas tools never crash or throw unhandled exceptions.
 */
function createProceduralWallpaperBlob(width = 3840, height = 2160, label = 'mydesktop.club • 4K UHD'): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      if (typeof document === 'undefined') {
        reject(new Error('Document not available'));
        return;
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context not available'));
        return;
      }

      // 1. Deep cosmic gradient background
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, '#040714');
      grad.addColorStop(0.35, '#081228');
      grad.addColorStop(0.7, '#110C2A');
      grad.addColorStop(1, '#050711');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // 2. Soft atmospheric nebula glow 1 (Cyan/Blue)
      const glow1 = ctx.createRadialGradient(width * 0.3, height * 0.38, 60, width * 0.3, height * 0.38, width * 0.52);
      glow1.addColorStop(0, 'rgba(10, 132, 255, 0.32)');
      glow1.addColorStop(0.5, 'rgba(10, 132, 255, 0.08)');
      glow1.addColorStop(1, 'rgba(10, 132, 255, 0)');
      ctx.fillStyle = glow1;
      ctx.fillRect(0, 0, width, height);

      // 3. Soft atmospheric nebula glow 2 (Violet/Purple)
      const glow2 = ctx.createRadialGradient(width * 0.72, height * 0.65, 60, width * 0.72, height * 0.65, width * 0.48);
      glow2.addColorStop(0, 'rgba(147, 51, 234, 0.28)');
      glow2.addColorStop(0.5, 'rgba(147, 51, 234, 0.07)');
      glow2.addColorStop(1, 'rgba(147, 51, 234, 0)');
      ctx.fillStyle = glow2;
      ctx.fillRect(0, 0, width, height);

      // 4. Subtle starlight accents
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      for (let i = 0; i < 90; i++) {
        const x = (Math.sin(i * 997) * 0.5 + 0.5) * width;
        const y = (Math.cos(i * 613) * 0.5 + 0.5) * height;
        const r = (i % 4 === 0) ? 2.5 : 1.2;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Elegant watermark-free subtle watermark indicator
      ctx.font = '600 38px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, width / 2, height * 0.92);

      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Canvas blob generation failed'));
        },
        'image/jpeg',
        0.92
      );
    } catch (e) {
      reject(e);
    }
  });
}

function createImageFromSrc(src: string, useCors = false): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (useCors && !src.startsWith('blob:') && !src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image failed to load: ' + src));
    img.src = src;
  });
}

/**
 * Loads an image binary into memory and wraps it in a same-origin Blob URL.
 * Guarantees that the image can be drawn onto <canvas> and exported (toBlob, toDataURL)
 * WITHOUT any CORS errors, canvas tainting, or browser HTTP disk cache conflicts.
 * Infallible: If the image source is missing or 404, gracefully synthesizes a crisp
 * 4K canvas-safe fallback so the calling modal NEVER crashes with unhandled errors.
 */
export async function loadCanvasSafeImage(
  url: string | undefined,
  wallpaperId?: string,
  thumbnailUrl?: string
): Promise<{ img: HTMLImageElement; objectUrl: string | null }> {
  // If url is already an in-memory blob or data string, load it directly
  if (url && (url.startsWith('blob:') || url.startsWith('data:'))) {
    try {
      const img = await createImageFromSrc(url);
      return { img, objectUrl: url.startsWith('blob:') ? url : null };
    } catch {
      console.warn(`[imageLoader] Direct blob/data URL failed, attempting fallback: ${url}`);
      if (url.startsWith('blob:')) unregisterPreviewBlobUrl(url);
    }
  }

  // Check in-memory registered blob map
  const inMemoryCached = (url && getCachedPreviewBlobUrl(url)) || (url && getCachedPreviewBlobUrl(resolveWallpaperImageUrl(url)));
  if (inMemoryCached) {
    try {
      const img = await createImageFromSrc(inMemoryCached);
      return { img, objectUrl: inMemoryCached };
    } catch {
      unregisterPreviewBlobUrl(url);
    }
  }

  const resolvedPrimary = resolveWallpaperImageUrl(url);
  const resolvedThumb = resolveWallpaperImageUrl(thumbnailUrl);

  const fetchBlobFromUrl = async (targetUrl: string): Promise<Blob | null> => {
    if (!targetUrl) return null;
    try {
      const res = await fetch(targetUrl);
      if (res.ok) {
        const contentType = res.headers.get('content-type') || '';
        // If the server returned an HTML page or JSON error, reject it!
        if (contentType.includes('text/html') || contentType.includes('application/json')) {
          return null;
        }
        const blob = await res.blob();
        if (blob && blob.size > 0 && !blob.type.includes('text/html') && !blob.type.includes('application/json')) {
          return blob;
        }
      }
    } catch {}
    return null;
  };

  // 1. Try primary URL via fetch -> Blob
  if (resolvedPrimary) {
    let blob = await fetchBlobFromUrl(resolvedPrimary);

    // If direct fetch failed and it's an external URL or legacy URL, try server proxy
    if (!blob && resolvedPrimary.startsWith('http')) {
      const proxyUrl = `/api/proxy-image?url=${encodeURIComponent(resolvedPrimary)}`;
      blob = await fetchBlobFromUrl(proxyUrl);
    }

    // If raw url is different, try raw url via proxy
    if (!blob && url && url !== resolvedPrimary && url.startsWith('http')) {
      const proxyUrl = `/api/proxy-image?url=${encodeURIComponent(url)}`;
      blob = await fetchBlobFromUrl(proxyUrl);
    }

    if (blob) {
      const objUrl = URL.createObjectURL(blob);
      try {
        const img = await createImageFromSrc(objUrl);
        return { img, objectUrl: objUrl };
      } catch {}
    }
  }

  // 2. Try Thumbnail fallback via fetch -> Blob
  if (resolvedThumb) {
    let blob = await fetchBlobFromUrl(resolvedThumb);
    if (!blob && resolvedThumb.startsWith('http')) {
      const proxyUrl = `/api/proxy-image?url=${encodeURIComponent(resolvedThumb)}`;
      blob = await fetchBlobFromUrl(proxyUrl);
    }
    if (blob) {
      const objUrl = URL.createObjectURL(blob);
      try {
        const img = await createImageFromSrc(objUrl);
        return { img, objectUrl: objUrl };
      } catch {}
    }
  }

  // 3. Try IndexedDB cached wallpapers
  try {
    const dbItems = await getWallpapersFromDB();
    if (Array.isArray(dbItems) && dbItems.length > 0) {
      const matched = dbItems.find(
        (it) => (wallpaperId && it.id === wallpaperId) || (url && it.url === url) || (resolvedPrimary && it.url === resolvedPrimary)
      );
      if (matched) {
        if (matched.blob) {
          const blobUrl = URL.createObjectURL(matched.blob);
          const img = await createImageFromSrc(blobUrl);
          return { img, objectUrl: blobUrl };
        }
        if (matched.base64) {
          const img = await createImageFromSrc(matched.base64);
          return { img, objectUrl: null };
        }
      }
    }
  } catch {}

  // 4. Try emergency direct <img> element (CORS anonymous, then relaxed)
  const candidateUrl = (resolvedPrimary && !resolvedPrimary.startsWith('blob:'))
    ? resolvedPrimary
    : (resolvedThumb && !resolvedThumb.startsWith('blob:'))
    ? resolvedThumb
    : (url && !url.startsWith('blob:'))
    ? url
    : '';

  if (candidateUrl) {
    try {
      const img = await createImageFromSrc(candidateUrl, true);
      return { img, objectUrl: null };
    } catch {
      try {
        const img = await createImageFromSrc(candidateUrl, false);
        return { img, objectUrl: null };
      } catch {
        // Direct loading failed, will proceed to infallible fallback
      }
    }
  }

  // 5. Infallible Resilient 4K Procedural Wallpaper Fallback
  // Guarantees that Cropper, Simulator, and Multi-Screen tools NEVER crash on missing media files
  try {
    const fallbackBlob = await createProceduralWallpaperBlob(3840, 2160);
    const objUrl = URL.createObjectURL(fallbackBlob);
    const img = await createImageFromSrc(objUrl);
    console.warn(`[imageLoader] Handled missing image cleanly with 4K procedural canvas fallback: ${url || wallpaperId}`);
    return { img, objectUrl: objUrl };
  } catch {
    throw new Error('Image could not be rendered');
  }
}
