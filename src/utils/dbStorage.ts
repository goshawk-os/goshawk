// IndexedDB helper for robust, quota-free storage of uploaded wallpapers and assets
const DB_NAME = 'mydesktop_club_db';
const DB_VERSION = 1;
const STORE_NAME = 'uploaded_wallpapers';

let dbPromise: Promise<IDBDatabase> | null = null;

// In-memory cache mapping canonical local URLs (/uploads/wallpapers/...)
// to local Object URLs (blob:...) so images render instantaneously on every screen
const previewBlobMap = new Map<string, string>();

export function registerPreviewBlobUrl(url: string, blobOrObjectUrl: Blob | string) {
  if (!url) return;
  if (typeof blobOrObjectUrl === 'string') {
    previewBlobMap.set(url, blobOrObjectUrl);
  } else {
    try {
      const objUrl = URL.createObjectURL(blobOrObjectUrl);
      previewBlobMap.set(url, objUrl);
    } catch {}
  }
}

export function unregisterPreviewBlobUrl(url: string | undefined) {
  if (!url) return;
  previewBlobMap.delete(url);
}

export function getCachedPreviewBlobUrl(url: string): string | undefined {
  return previewBlobMap.get(url);
}

export function resolveWallpaperImageUrl(url: string | undefined): string {
  if (!url) return '';
  if (url.startsWith('blob:') || url.startsWith('data:')) return url;
  const cached = previewBlobMap.get(url);
  if (cached) return cached;

  // Clean url and extract filename
  const cleanUrl = url.split('?')[0].split('#')[0];
  const filename = cleanUrl.split('/').pop() || '';

  // 1. Normalize absolute same-site URLs (e.g., http://localhost:3000/uploads/... or https://mydesktop.club/uploads/...) to relative
  if (url.includes('/uploads/wallpapers/')) {
    return `/uploads/wallpapers/${filename}`;
  }
  if (url.includes('/uploads/thumbnails/')) {
    return `/uploads/thumbnails/${filename}`;
  }

  // 2. If filename is a club upload filename (starts with numeric timestamp like 1792... or 1793...)
  if (/^179\d{10}_/.test(filename) || /^thumb_179\d{10}_/.test(filename)) {
    if (filename.startsWith('thumb_')) {
      return `/uploads/thumbnails/${filename}`;
    }
    return `/uploads/wallpapers/${filename}`;
  }

  if (/^http:\/\/(www\.)?mydesktop\.club/i.test(url)) {
    return url.replace(/^http:\/\/(www\.)?mydesktop\.club/i, 'https://mydesktop.club');
  }

  return url;
}

function getDB(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (typeof window === 'undefined' || !window.indexedDB) {
        reject(new Error('IndexedDB not supported'));
        return;
      }
      try {
        const request = window.indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      } catch (e) {
        reject(e);
      }
    });
  }
  return dbPromise;
}

export async function saveWallpaperToDB(wallpaper: any): Promise<void> {
  try {
    const db = await getDB();
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(wallpaper);
        req.onsuccess = () => resolve();
        req.onerror = () => {
          console.warn('IDB put note:', req.error);
          resolve(); // Resolve anyway to never block caller
        };
      } catch (err) {
        console.warn('IDB tx error:', err);
        resolve();
      }
    });
  } catch (err) {
    console.warn('Could not save to IndexedDB:', err);
  }
}

export async function getWallpapersFromDB(): Promise<any[]> {
  try {
    const db = await getDB();
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => {
          const items = req.result || [];
          // Pre-populate previewBlobMap from any cached blobs
          items.forEach((item) => {
            if (item.url && item.blob) {
              registerPreviewBlobUrl(item.url, item.blob);
            }
          });
          resolve(items);
        };
        req.onerror = () => resolve([]);
      } catch (e) {
        resolve([]);
      }
    });
  } catch (err) {
    console.warn('Could not read from IndexedDB:', err);
    return [];
  }
}

export async function deleteWallpaperFromDB(id: string): Promise<void> {
  try {
    const db = await getDB();
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.delete(id);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
      } catch (e) {
        resolve();
      }
    });
  } catch (err) {
    console.warn('Could not delete from IndexedDB:', err);
  }
}

