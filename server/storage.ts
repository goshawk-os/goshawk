import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = process.env.APP_ROOT
  ? path.resolve(process.env.APP_ROOT)
  : (fs.existsSync(path.resolve(process.cwd(), 'uploads')) || fs.existsSync(path.resolve(process.cwd(), 'package.json')))
    ? process.cwd()
    : path.resolve(__dirname, '..');

export const uploadsDir = path.resolve(rootDir, 'uploads');
export const wallpapersDir = path.resolve(uploadsDir, 'wallpapers');
export const thumbnailsDir = path.resolve(uploadsDir, 'thumbnails');

export function ensureUploadDirs() {
  try {
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true, mode: 0o755 });
    if (!fs.existsSync(wallpapersDir)) fs.mkdirSync(wallpapersDir, { recursive: true, mode: 0o755 });
    if (!fs.existsSync(thumbnailsDir)) fs.mkdirSync(thumbnailsDir, { recursive: true, mode: 0o755 });
  } catch (err) {
    console.warn('[Storage] Warning ensuring upload directories:', err);
  }
}

ensureUploadDirs();

export interface SavedFileResult {
  url: string;
  thumbnailUrl: string;
  filename: string;
  size: number;
  thumbnailSize: number;
}

export interface SourceAnchorMeta {
  title?: string;
  creatorName?: string;
  wallpaperUrl?: string;
  description?: string;
  year?: number;
}

/**
 * Embeds clean uncompressed EXIF/IFD0 attribution metadata headers inside an image buffer
 * without altering pixel dimensions or adding visible watermarks, so reverse-image lookups
 * trace back to the canonical mydesktop.club source URL.
 */
export async function embedSourceAnchorsInBuffer(
  buffer: Buffer,
  ext: string,
  meta: SourceAnchorMeta = {}
): Promise<Buffer> {
  if (!buffer || buffer.length === 0 || buffer.length > 25 * 1024 * 1024) {
    return buffer;
  }
  const sharp = await getSharp();
  if (!sharp) return buffer;

  const cleanExt = ext.toLowerCase().replace(/^\./, '');
  const creator = (meta.creatorName || 'Bricktop').trim();
  const year = meta.year || new Date().getUTCFullYear();
  const canonicalUrl = meta.wallpaperUrl || 'https://mydesktop.club/';
  const titleText = (meta.title || 'mydesktop.club Ultra HD Wallpaper').replace(/[\r\n]+/g, ' ').trim();
  const descText = `${titleText} | Original source: ${canonicalUrl} | Shared by ${creator} on mydesktop.club`;

  try {
    let pipeline = sharp(buffer, { failOn: 'none', limitInputPixels: false })
      .keepMetadata()
      .withMetadata({
        exif: {
          IFD0: {
            Artist: creator,
            Copyright: `© ${year} ${creator} — ${canonicalUrl}`,
            ImageDescription: descText.slice(0, 500),
            Software: 'mydesktop.club',
          },
        },
      });

    if (cleanExt === 'jpg' || cleanExt === 'jpeg') {
      pipeline = pipeline.jpeg({ quality: 95, mozjpeg: false });
    } else if (cleanExt === 'webp') {
      pipeline = pipeline.webp({ quality: 95 });
    } else if (cleanExt === 'png') {
      pipeline = pipeline.png({ compressionLevel: 6 });
    } else {
      return buffer;
    }

    const out = await pipeline.toBuffer();
    return out && out.length > 0 ? out : buffer;
  } catch {
    return buffer;
  }
}

export async function embedSourceAnchorsOnDisk(
  diskPath: string,
  meta: SourceAnchorMeta = {}
): Promise<boolean> {
  try {
    if (!diskPath || !fs.existsSync(diskPath) || fs.statSync(diskPath).isDirectory()) return false;
    const size = fs.statSync(diskPath).size;
    if (size === 0 || size > 25 * 1024 * 1024) return false;
    const ext = path.extname(diskPath).toLowerCase();
    if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) return false;

    const raw = fs.readFileSync(diskPath);
    const anchored = await embedSourceAnchorsInBuffer(raw, ext, meta);
    if (!anchored || anchored.length === 0 || anchored === raw) return false;

    const tempPath = `${diskPath}.anchor_${Date.now()}.tmp`;
    fs.writeFileSync(tempPath, anchored);
    if (fs.existsSync(tempPath) && fs.statSync(tempPath).size > 0) {
      fs.renameSync(tempPath, diskPath);
      return true;
    }
    try { if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath); } catch {}
    return false;
  } catch {
    return false;
  }
}

let cachedSharp: any | null | undefined = undefined;
async function getSharp(): Promise<any | null> {
  if (cachedSharp !== undefined) return cachedSharp;
  try {
    const mod = await import('sharp');
    cachedSharp = mod.default || mod;
  } catch {
    cachedSharp = null;
  }
  return cachedSharp;
}

function isWebpBuffer(buf?: Buffer): boolean {
  if (!buf || buf.length < 12) return false;
  return buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP';
}

function sanitizeSeoFilename(rawFilename: string): string {
  const cleaned = (rawFilename || 'wallpaper.jpg').trim().toLowerCase();
  const extMatch = cleaned.match(/(\.(?:jpe?g|png|webp|avif|gif))$/i);
  const ext = extMatch ? extMatch[1].toLowerCase() : '.jpg';
  const baseRaw = extMatch ? cleaned.slice(0, -extMatch[1].length) : cleaned;
  const slugBase = baseRaw
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-+/g, '-')
    .slice(0, 72);
  return `${slugBase || 'desktop-wallpaper'}${ext}`;
}

async function encodeCompactWebpViaSharp(input: string | Buffer, destWebpPath: string): Promise<boolean> {
  const sharp = await getSharp();
  if (!sharp) return false;
  const tempPath = `${destWebpPath}.tmp_${Date.now()}.webp`;
  try {
    await sharp(input, { failOn: 'none', limitInputPixels: false })
      .rotate()
      .resize(800, 800, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80, effort: 4 })
      .toFile(tempPath);

    if (!fs.existsSync(tempPath) || fs.statSync(tempPath).size === 0) {
      try { fs.unlinkSync(tempPath); } catch {}
      return false;
    }

    // Second pass if a highly complex image exceeds 150 KB
    if (fs.statSync(tempPath).size > 150_000) {
      const tempPath2 = `${destWebpPath}.tmp2_${Date.now()}.webp`;
      await sharp(input, { failOn: 'none', limitInputPixels: false })
        .rotate()
        .resize(640, 640, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 68, effort: 4 })
        .toFile(tempPath2);
      if (fs.existsSync(tempPath2) && fs.statSync(tempPath2).size > 0 && fs.statSync(tempPath2).size < fs.statSync(tempPath).size) {
        try { fs.unlinkSync(tempPath); } catch {}
        fs.renameSync(tempPath2, destWebpPath);
        return true;
      }
      try { fs.unlinkSync(tempPath2); } catch {}
    }

    fs.renameSync(tempPath, destWebpPath);
    return fs.existsSync(destWebpPath) && fs.statSync(destWebpPath).size > 0;
  } catch {
    try { if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath); } catch {}
    return false;
  }
}

let cachedJimp: any | null | undefined = undefined;
async function getJimp(): Promise<any | null> {
  if (cachedJimp !== undefined) return cachedJimp;
  try {
    const mod = await import('jimp');
    cachedJimp = mod.Jimp || (mod as any).default?.Jimp || (mod as any).default || mod;
  } catch {
    cachedJimp = null;
  }
  return cachedJimp;
}

async function encodeCompactJpegViaJimp(input: string | Buffer, destJpgPath: string): Promise<boolean> {
  const Jimp = await getJimp();
  if (!Jimp || typeof Jimp.read !== 'function') return false;
  const tempPath = `${destJpgPath}.tmp_${Date.now()}.jpg`;
  try {
    const image = await Jimp.read(input);
    const w = Number(image?.bitmap?.width || image?.width || 0);
    const h = Number(image?.bitmap?.height || image?.height || 0);
    if (w > 800 || h > 800) {
      if (typeof image.scaleToFit === 'function') {
        image.scaleToFit({ w: 800, h: 800 });
      } else if (w >= h) {
        image.resize({ w: 800 });
      } else {
        image.resize({ h: 800 });
      }
    }

    const buf1 = await image.getBuffer('image/jpeg', { quality: 78 });
    fs.writeFileSync(tempPath, buf1);

    if (!fs.existsSync(tempPath) || fs.statSync(tempPath).size === 0) {
      try { fs.unlinkSync(tempPath); } catch {}
      return false;
    }

    if (fs.statSync(tempPath).size > 150_000) {
      if (typeof image.scaleToFit === 'function') {
        image.scaleToFit({ w: 640, h: 640 });
      } else {
        image.resize({ w: 640 });
      }
      const buf2 = await image.getBuffer('image/jpeg', { quality: 68 });
      if (buf2.length > 0 && buf2.length < fs.statSync(tempPath).size) {
        fs.writeFileSync(tempPath, buf2);
      }
    }

    fs.renameSync(tempPath, destJpgPath);
    return fs.existsSync(destJpgPath) && fs.statSync(destJpgPath).size > 0;
  } catch {
    try { if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath); } catch {}
    return false;
  }
}

export async function generateWebpThumbnailFromBuffer(buffer: Buffer, destWebpPath: string): Promise<boolean> {
  if (!buffer || buffer.length === 0) return false;
  return encodeCompactWebpViaSharp(buffer, destWebpPath);
}

export async function generateWebpThumbnailFromFile(sourcePath: string, destWebpPath: string): Promise<boolean> {
  // Tier 1: In-process sharp (fast, zero external binary dependency)
  if (await encodeCompactWebpViaSharp(sourcePath, destWebpPath)) {
    return true;
  }

  // Tier 2: ImageMagick (convert / magick)
  const tempPath = `${destWebpPath}.tmp_${Date.now()}.webp`;
  for (const bin of ['convert', 'magick']) {
    try {
      await execFileAsync(
        bin,
        [sourcePath, '-auto-orient', '-thumbnail', '800x800>', '-quality', '78', '-strip', tempPath],
        { timeout: 20000 }
      );
      if (fs.existsSync(tempPath) && fs.statSync(tempPath).size > 0) {
        fs.renameSync(tempPath, destWebpPath);
        return true;
      }
    } catch {
      try { if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath); } catch {}
    }
  }

  // Tier 3: ffmpeg fallback
  try {
    await execFileAsync(
      'ffmpeg',
      ['-y', '-i', sourcePath, '-vf', "scale='min(800,iw)':-2", '-c:v', 'libwebp', '-quality', '78', tempPath],
      { timeout: 20000 }
    );
    if (fs.existsSync(tempPath) && fs.statSync(tempPath).size > 0) {
      fs.renameSync(tempPath, destWebpPath);
      return true;
    }
  } catch {
    try { if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath); } catch {}
  }

  return false;
}

/**
 * Generates a compact thumbnail file at `<basePathNoExt>.webp` (via sharp/CLI)
 * or `<basePathNoExt>.jpg` (via pure-JS Jimp fallback on hosts without native binaries).
 */
export async function generateCompactThumbnailFromBuffer(buffer: Buffer, basePathNoExt: string): Promise<string | null> {
  if (!buffer || buffer.length === 0) return null;
  const webpPath = `${basePathNoExt}.webp`;
  if (await encodeCompactWebpViaSharp(buffer, webpPath)) {
    return webpPath;
  }
  const jpgPath = `${basePathNoExt}.jpg`;
  if (await encodeCompactJpegViaJimp(buffer, jpgPath)) {
    return jpgPath;
  }
  return null;
}

export async function generateCompactThumbnailFromFile(sourcePath: string, basePathNoExt: string): Promise<string | null> {
  const webpPath = `${basePathNoExt}.webp`;
  if (await generateWebpThumbnailFromFile(sourcePath, webpPath)) {
    return webpPath;
  }
  // Tier 4: Pure-JavaScript Jimp fallback (guarantees compression on shared hosts without sharp/ffmpeg)
  const jpgPath = `${basePathNoExt}.jpg`;
  if (await encodeCompactJpegViaJimp(sourcePath, jpgPath)) {
    return jpgPath;
  }
  return null;
}

/**
 * Saves a binary image buffer directly to the local uploads directory.
 * Preserves untouched full-resolution master in /uploads/wallpapers/ (with clean EXIF source anchors)
 * while generating a lightweight WebP thumbnail in /uploads/thumbnails/ for fast gallery & crawler loads.
 */
export async function saveWallpaperBuffer(
  buffer: Buffer,
  originalFilename: string,
  thumbnailBuffer?: Buffer,
  sourceMeta?: SourceAnchorMeta
): Promise<SavedFileResult> {
  ensureUploadDirs();
  const timestamp = Date.now();
  const safeName = sanitizeSeoFilename(originalFilename);
  const uniqueFilename = `${timestamp}-${safeName}`;
  const baseNoExt = uniqueFilename.replace(/\.[^/.]+$/, '');
  const ext = path.extname(uniqueFilename);

  const wallpaperPath = path.resolve(wallpapersDir, uniqueFilename);
  const masterBuffer = sourceMeta
    ? await embedSourceAnchorsInBuffer(buffer, ext, sourceMeta)
    : buffer;
  fs.writeFileSync(wallpaperPath, masterBuffer);

  // Prefer saving compact client-supplied WebP thumbnails (< 250 KB)
  if (thumbnailBuffer && thumbnailBuffer.length > 0 && isWebpBuffer(thumbnailBuffer) && thumbnailBuffer.length <= 250_000) {
    const webpThumbFilename = `thumb_${baseNoExt}.webp`;
    const webpThumbPath = path.resolve(thumbnailsDir, webpThumbFilename);
    fs.writeFileSync(webpThumbPath, thumbnailBuffer);
    return {
      url: `/uploads/wallpapers/${uniqueFilename}`,
      thumbnailUrl: `/uploads/thumbnails/${webpThumbFilename}`,
      filename: uniqueFilename,
      size: buffer.length,
      thumbnailSize: thumbnailBuffer.length,
    };
  }

  // Server-side compact thumbnail generation from the full-res master (sharp -> convert -> magick -> ffmpeg -> pure-JS jimp)
  const compactThumbBasePath = path.resolve(thumbnailsDir, `thumb_${baseNoExt}`);
  const generatedThumbPath =
    (await generateCompactThumbnailFromBuffer(buffer, compactThumbBasePath)) ||
    (await generateCompactThumbnailFromFile(wallpaperPath, compactThumbBasePath));
  if (generatedThumbPath && fs.existsSync(generatedThumbPath)) {
    const thumbFile = path.basename(generatedThumbPath);
    return {
      url: `/uploads/wallpapers/${uniqueFilename}`,
      thumbnailUrl: `/uploads/thumbnails/${thumbFile}`,
      filename: uniqueFilename,
      size: buffer.length,
      thumbnailSize: fs.statSync(generatedThumbPath).size,
    };
  }

  // Fallback if no server encoder succeeded: use client thumbnail or master buffer
  const thumbFilename = `thumb_${uniqueFilename}`;
  const thumbPath = path.resolve(thumbnailsDir, thumbFilename);
  const finalThumbBuf = thumbnailBuffer && thumbnailBuffer.length > 0 ? thumbnailBuffer : buffer;
  fs.writeFileSync(thumbPath, finalThumbBuf);

  return {
    url: `/uploads/wallpapers/${uniqueFilename}`,
    thumbnailUrl: `/uploads/thumbnails/${thumbFilename}`,
    filename: uniqueFilename,
    size: buffer.length,
    thumbnailSize: finalThumbBuf.length,
  };
}

export interface MissingWallpaperItem {
  id: string;
  title: string;
  url: string;
  thumbnail: string;
  original_filename: string;
  reason: string;
}

/**
 * Scans all wallpapers in the database, downloads any remote URLs to local disk,
 * decodes any base64 images to physical files, verifies existing files in /uploads/,
 * and ensures all database links point directly to /uploads/wallpapers/ & /uploads/thumbnails/.
 * Accurately tracks every missing or broken item.
 */
export async function normalizeAllMediaToLocalDisk(dbInstance: any): Promise<{
  total: number;
  alreadyLocal: number;
  newlyDownloaded: number;
  updatedLinks: number;
  missingFiles: number;
  verifiedCount: number;
  details: string[];
  missingList: MissingWallpaperItem[];
}> {
  ensureUploadDirs();
  const details: string[] = [];
  const missingList: MissingWallpaperItem[] = [];
  let total = 0;
  let alreadyLocal = 0;
  let newlyDownloaded = 0;
  let updatedLinks = 0;
  let missingFiles = 0;

  try {
    const rows = dbInstance.prepare('SELECT id, title, url, thumbnail, original_filename FROM wallpapers').all() as any[];
    total = rows.length;

    const updateStmt = dbInstance.prepare(`
      UPDATE wallpapers
      SET url = ?, thumbnail = ?
      WHERE id = ?
    `);

    for (const row of rows) {
      const { id, title, original_filename } = row;
      let rawUrl = (row.url || '').trim();
      let rawThumb = (row.thumbnail || '').trim();

      // Normalize if full URL with domain like https://mydesktop.club/uploads/...
      if (rawUrl.includes('/uploads/wallpapers/')) {
        const parts = rawUrl.split('/uploads/wallpapers/');
        rawUrl = `/uploads/wallpapers/${parts[1]}`;
      }
      if (rawThumb.includes('/uploads/thumbnails/')) {
        const parts = rawThumb.split('/uploads/thumbnails/');
        rawThumb = `/uploads/thumbnails/${parts[1]}`;
      }

      // Check for temporary browser blob URLs (failed upload fallback)
      if (rawUrl.startsWith('blob:')) {
        missingFiles++;
        const reason = 'Browser-memory blob URL (image never reached server disk)';
        details.push(`Blob URL on "${title}" (${id}): ${rawUrl}`);
        missingList.push({ id, title, url: rawUrl, thumbnail: rawThumb, original_filename, reason });
        continue;
      }

      // Case 1: Remote URL (e.g. Unsplash, Wikimedia, external CDN)
      if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
        try {
          const resp = await fetch(rawUrl, {
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
              'Referer': rawUrl.includes('wallhaven') ? 'https://wallhaven.cc/' : undefined,
            } as any,
            signal: AbortSignal.timeout(15000),
          });

          if (resp.ok) {
            const arrayBuf = await resp.arrayBuffer();
            const buffer = Buffer.from(arrayBuf);
            let filename = original_filename || path.basename(new URL(rawUrl).pathname) || `${id}.jpg`;
            filename = filename.replace(/[^a-zA-Z0-9.-]/g, '_');
            if (!filename.includes('.')) filename += '.jpg';
            const uniqueFilename = `${Date.now()}_${filename}`;

            const wpPath = path.resolve(wallpapersDir, uniqueFilename);
            const thumbBase = `thumb_${uniqueFilename.replace(/\.[^/.]+$/, '')}`;
            fs.writeFileSync(wpPath, buffer);

            const compactPath =
              (await generateCompactThumbnailFromBuffer(buffer, path.resolve(thumbnailsDir, thumbBase))) ||
              (await generateCompactThumbnailFromFile(wpPath, path.resolve(thumbnailsDir, thumbBase)));
            let thumbFilename = `thumb_${uniqueFilename}`;
            if (!compactPath) {
              fs.writeFileSync(path.resolve(thumbnailsDir, thumbFilename), buffer);
            } else {
              thumbFilename = path.basename(compactPath);
            }

            const newUrl = `/uploads/wallpapers/${uniqueFilename}`;
            const newThumb = `/uploads/thumbnails/${thumbFilename}`;
            updateStmt.run(newUrl, newThumb, id);

            newlyDownloaded++;
            updatedLinks++;
            details.push(`Downloaded & localized remote media for "${title}" (${id})`);
            continue;
          } else {
            missingFiles++;
            const reason = `Remote cloud URL unreachable (HTTP ${resp.status})`;
            details.push(`Could not download remote media for "${title}" (${id}): HTTP ${resp.status}`);
            missingList.push({ id, title, url: rawUrl, thumbnail: rawThumb, original_filename, reason });
            continue;
          }
        } catch (fetchErr: any) {
          missingFiles++;
          const reason = `Remote cloud fetch failed: ${fetchErr?.message || 'Network error'}`;
          details.push(`Could not download remote media for "${title}" (${id}): ${fetchErr?.message}`);
          missingList.push({ id, title, url: rawUrl, thumbnail: rawThumb, original_filename, reason });
          continue;
        }
      }

      // Case 2: Base64 data URL
      if (rawUrl.startsWith('data:image/')) {
        try {
          const base64Data = rawUrl.split(',')[1];
          const buffer = Buffer.from(base64Data, 'base64');
          const uniqueFilename = `wp_${id}_${Date.now()}.jpg`;
          const wpPath = path.resolve(wallpapersDir, uniqueFilename);
          const thumbBase = `thumb_${uniqueFilename.replace(/\.[^/.]+$/, '')}`;
          fs.writeFileSync(wpPath, buffer);

          const compactPath =
            (await generateCompactThumbnailFromBuffer(buffer, path.resolve(thumbnailsDir, thumbBase))) ||
            (await generateCompactThumbnailFromFile(wpPath, path.resolve(thumbnailsDir, thumbBase)));
          let thumbFilename = `thumb_${uniqueFilename}`;
          if (!compactPath) {
            fs.writeFileSync(path.resolve(thumbnailsDir, thumbFilename), buffer);
          } else {
            thumbFilename = path.basename(compactPath);
          }

          const newUrl = `/uploads/wallpapers/${uniqueFilename}`;
          const newThumb = `/uploads/thumbnails/${thumbFilename}`;
          updateStmt.run(newUrl, newThumb, id);

          newlyDownloaded++;
          updatedLinks++;
          details.push(`Decoded base64 data to local file for "${title}" (${id})`);
          continue;
        } catch (err: any) {
          missingFiles++;
          const reason = `Corrupted base64 data: ${err?.message}`;
          details.push(`Failed decoding base64 for "${title}": ${err?.message}`);
          missingList.push({ id, title, url: rawUrl, thumbnail: rawThumb, original_filename, reason });
          continue;
        }
      }

      // Case 3: Local relative URL (/uploads/wallpapers/...)
      if (rawUrl.startsWith('/uploads/wallpapers/')) {
        const filename = rawUrl.replace('/uploads/wallpapers/', '').split('?')[0];
        const wpPath = path.resolve(wallpapersDir, filename);

        if (fs.existsSync(wpPath)) {
          alreadyLocal++;
          // Ensure thumbnail also exists
          let thumbFilename = filename;
          if (rawThumb.startsWith('/uploads/thumbnails/')) {
            thumbFilename = rawThumb.replace('/uploads/thumbnails/', '').split('?')[0];
          }
          const resolvedThumbName = thumbFilename.startsWith('thumb_') ? thumbFilename : `thumb_${thumbFilename}`;
          const thPath = path.resolve(thumbnailsDir, resolvedThumbName);
          const baseNoExt = resolvedThumbName.replace(/\.[^/.]+$/, '');
          const webpCand = path.resolve(thumbnailsDir, `${baseNoExt}.webp`);
          const jpgCand = path.resolve(thumbnailsDir, `${baseNoExt}.jpg`);
          if (!fs.existsSync(thPath) && !fs.existsSync(webpCand) && !fs.existsSync(jpgCand)) {
            try {
              const compactPath = await generateCompactThumbnailFromFile(wpPath, path.resolve(thumbnailsDir, baseNoExt));
              if (compactPath && fs.existsSync(compactPath)) {
                updateStmt.run(`/uploads/wallpapers/${filename}`, `/uploads/thumbnails/${path.basename(compactPath)}`, id);
                updatedLinks++;
              } else {
                fs.copyFileSync(wpPath, thPath);
                updateStmt.run(`/uploads/wallpapers/${filename}`, `/uploads/thumbnails/${path.basename(thPath)}`, id);
                updatedLinks++;
              }
            } catch {}
          }
        } else {
          missingFiles++;
          const reason = 'Local file missing from ./uploads/wallpapers/ directory';
          details.push(`File missing on disk: ${filename} for wallpaper "${title}" (${id})`);
          missingList.push({ id, title, url: rawUrl, thumbnail: rawThumb, original_filename, reason });
        }
        continue;
      }

      // Any other unrecognized or empty URL
      missingFiles++;
      const reason = `Unrecognized or empty image URL: ${rawUrl || '(none)'}`;
      details.push(`Unrecognized URL for "${title}" (${id})`);
      missingList.push({ id, title, url: rawUrl, thumbnail: rawThumb, original_filename, reason });
    }
  } catch (err: any) {
    details.push(`Storage normalization error: ${err?.message}`);
  }

  return {
    total,
    alreadyLocal,
    newlyDownloaded,
    updatedLinks,
    missingFiles,
    verifiedCount: alreadyLocal + newlyDownloaded,
    details: details.slice(0, 50),
    missingList,
  };
}

/**
 * Deletes one or more wallpaper records from the SQLite database.
 */
export function deleteWallpapersFromDB(dbInstance: any, ids: string[]): { deletedCount: number } {
  if (!ids || ids.length === 0) return { deletedCount: 0 };
  const placeholders = ids.map(() => '?').join(',');
  const stmt = dbInstance.prepare(`DELETE FROM wallpapers WHERE id IN (${placeholders})`);
  const info = stmt.run(...ids);
  return { deletedCount: info.changes };
}

/**
 * Fast, read-only audit of wallpaper media on local disk without modifying files or database links.
 */
export function auditMediaStorageReadOnly(dbInstance: any): {
  total: number;
  verifiedCount: number;
  missingFiles: number;
  missingList: MissingWallpaperItem[];
  details: string[];
} {
  ensureUploadDirs();
  const details: string[] = [];
  const missingList: MissingWallpaperItem[] = [];
  let total = 0;
  let verifiedCount = 0;
  let missingFiles = 0;

  try {
    const rows = dbInstance.prepare('SELECT id, title, url, thumbnail, original_filename FROM wallpapers').all() as any[];
    total = rows.length;

    for (const row of rows) {
      const { id, title, original_filename } = row;
      let rawUrl = (row.url || '').trim();
      const rawThumb = (row.thumbnail || '').trim();

      if (rawUrl.includes('/uploads/wallpapers/')) {
        rawUrl = `/uploads/wallpapers/${rawUrl.split('/uploads/wallpapers/')[1]}`;
      }

      if (rawUrl.startsWith('/uploads/wallpapers/')) {
        const filename = rawUrl.replace('/uploads/wallpapers/', '').split('?')[0];
        const wpPath = path.resolve(wallpapersDir, filename);
        if (fs.existsSync(wpPath)) {
          verifiedCount++;
        } else {
          missingFiles++;
          const reason = 'Local file missing from ./uploads/wallpapers/ directory';
          details.push(`File missing on disk: ${filename} for wallpaper "${title}" (${id})`);
          missingList.push({ id, title, url: rawUrl, thumbnail: rawThumb, original_filename, reason });
        }
      } else if (rawUrl.startsWith('data:image/')) {
        verifiedCount++;
      } else if (rawUrl.startsWith('blob:')) {
        missingFiles++;
        const reason = 'Browser-memory blob URL (image never reached server disk)';
        details.push(`Blob URL on "${title}" (${id}): ${rawUrl}`);
        missingList.push({ id, title, url: rawUrl, thumbnail: rawThumb, original_filename, reason });
      } else if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
        missingFiles++;
        const reason = 'External unlocalized remote URL';
        details.push(`Remote URL pending localization on "${title}" (${id}): ${rawUrl}`);
        missingList.push({ id, title, url: rawUrl, thumbnail: rawThumb, original_filename, reason });
      } else {
        missingFiles++;
        const reason = `Unrecognized or empty image URL: ${rawUrl || '(none)'}`;
        details.push(`Unrecognized URL for "${title}" (${id})`);
        missingList.push({ id, title, url: rawUrl, thumbnail: rawThumb, original_filename, reason });
      }
    }
  } catch (err: any) {
    details.push(`Read-only audit error: ${err?.message}`);
  }

  return {
    total,
    verifiedCount,
    missingFiles,
    missingList,
    details: details.slice(0, 50),
  };
}

/**
 * Compresses an oversized thumbnail file on disk into a compact <=800px WebP (or JPEG via pure-JS Jimp fallback)
 * and cleans up the legacy bloated file, updating SQLite references if provided.
 */
export async function compressSingleThumbnailOnDisk(
  thumbPath: string,
  dbInstance?: any,
  minBytesThreshold = 150_000
): Promise<{ converted: boolean; newPath: string; bytesSaved: number }> {
  try {
    if (!fs.existsSync(thumbPath) || fs.statSync(thumbPath).isDirectory()) {
      return { converted: false, newPath: thumbPath, bytesSaved: 0 };
    }
    const oldSize = fs.statSync(thumbPath).size;
    if (oldSize <= minBytesThreshold) {
      return { converted: false, newPath: thumbPath, bytesSaved: 0 };
    }

    const oldFile = path.basename(thumbPath);
    const baseNoExt = oldFile.replace(/\.[^/.]+$/, '');
    const baseNoExtPath = path.resolve(thumbnailsDir, baseNoExt);

    // Prefer master in wallpapersDir when available so quality is pristine
    const masterBase = oldFile.replace(/^thumb_/, '');
    const masterCandidate = path.resolve(wallpapersDir, masterBase);
    const sourcePath = fs.existsSync(masterCandidate) ? masterCandidate : thumbPath;

    const outPath = await generateCompactThumbnailFromFile(sourcePath, baseNoExtPath);
    if (!outPath || !fs.existsSync(outPath)) {
      return { converted: false, newPath: thumbPath, bytesSaved: 0 };
    }

    const newSize = fs.statSync(outPath).size;
    if (newSize === 0 || (thumbPath === outPath && newSize >= oldSize)) {
      return { converted: false, newPath: thumbPath, bytesSaved: 0 };
    }

    if (thumbPath !== outPath) {
      try { fs.unlinkSync(thumbPath); } catch {}
    }

    const newFile = path.basename(outPath);
    const oldRel = `/uploads/thumbnails/${oldFile}`;
    const newRel = `/uploads/thumbnails/${newFile}`;
    if (dbInstance && oldRel !== newRel) {
      try {
        dbInstance.prepare('UPDATE wallpapers SET thumbnail = ? WHERE thumbnail = ?').run(newRel, oldRel);
        dbInstance.prepare('UPDATE collections SET cover_url = ? WHERE cover_url = ?').run(newRel, oldRel);
        dbInstance.prepare('UPDATE audit_log SET wallpaper_thumbnail = ? WHERE wallpaper_thumbnail = ?').run(newRel, oldRel);
        const colRows = dbInstance.prepare('SELECT id, items_json FROM collections WHERE items_json LIKE ?').all(`%${oldFile}%`) as Array<{ id: string; items_json: string }>;
        for (const col of colRows) {
          const updatedJson = col.items_json.split(oldRel).join(newRel);
          if (updatedJson !== col.items_json) {
            dbInstance.prepare('UPDATE collections SET items_json = ? WHERE id = ?').run(updatedJson, col.id);
          }
        }
      } catch {}
    }

    return {
      converted: true,
      newPath: outPath,
      bytesSaved: Math.max(0, oldSize - newSize),
    };
  } catch {
    return { converted: false, newPath: thumbPath, bytesSaved: 0 };
  }
}

/**
 * Converts ALL oversized thumbnails (> minBytesThreshold) in both SQLite and /uploads/thumbnails/
 * into compact WebP/JPEG while keeping full-resolution masters in /uploads/wallpapers/ untouched.
 */
export async function optimizeOversizedThumbnailsToWebp(
  dbInstance: any,
  minBytesThreshold = 150_000
): Promise<{ checked: number; converted: number; bytesSaved: number; oversizedRemaining: number }> {
  ensureUploadDirs();
  let checked = 0;
  let converted = 0;
  let bytesSaved = 0;
  let oversizedRemaining = 0;
  const processedPaths = new Set<string>();

  try {
    // Pass 1: Scan all wallpapers referenced in SQLite
    const rows = dbInstance.prepare('SELECT id, url, thumbnail FROM wallpapers').all() as {
      id: string;
      url: string;
      thumbnail: string;
    }[];

    for (const row of rows) {
      checked++;
      const thumbRel = (row.thumbnail || '').trim();
      if (!thumbRel.startsWith('/uploads/thumbnails/')) continue;

      const thumbFile = thumbRel.replace(/^\/uploads\/thumbnails\//, '').split('?')[0];
      if (!thumbFile) continue;

      const thumbPath = path.resolve(thumbnailsDir, thumbFile);
      processedPaths.add(thumbPath);
      const res = await compressSingleThumbnailOnDisk(thumbPath, dbInstance, minBytesThreshold);
      if (res.converted) {
        converted++;
        bytesSaved += res.bytesSaved;
        const newRel = `/uploads/thumbnails/${path.basename(res.newPath)}`;
        if (newRel !== thumbRel) {
          try {
            dbInstance.prepare('UPDATE wallpapers SET thumbnail = ? WHERE id = ?').run(newRel, row.id);
          } catch {}
        }
      } else if (fs.existsSync(thumbPath) && !fs.statSync(thumbPath).isDirectory() && fs.statSync(thumbPath).size > minBytesThreshold) {
        oversizedRemaining++;
      }
    }

    // Pass 2: Scan all physical files in /uploads/thumbnails/ (catches orphaned, seeded, or collection thumbnails)
    if (fs.existsSync(thumbnailsDir)) {
      const files = fs.readdirSync(thumbnailsDir);
      for (const file of files) {
        if (file.includes('.tmp_')) continue;
        const fullPath = path.resolve(thumbnailsDir, file);
        if (processedPaths.has(fullPath)) continue;
        checked++;
        const res = await compressSingleThumbnailOnDisk(fullPath, dbInstance, minBytesThreshold);
        if (res.converted) {
          converted++;
          bytesSaved += res.bytesSaved;
        } else if (fs.existsSync(fullPath) && !fs.statSync(fullPath).isDirectory() && fs.statSync(fullPath).size > minBytesThreshold) {
          oversizedRemaining++;
        }
      }
    }

    if (converted > 0 && dbInstance) {
      try {
        dbInstance.prepare("DELETE FROM site_config WHERE key = 'sitemap_cache'").run();
      } catch {}
    }
  } catch (err) {
    console.warn('[Storage] Thumbnail optimization warning:', err);
  }

  return { checked, converted, bytesSaved, oversizedRemaining };
}

