export interface DownloadRecord {
  id: string;
  title: string;
  url: string;
  thumbnailUrl?: string;
  source: string;
  resolution?: string;
  downloadedAt: string; // ISO timestamp
}

const STORAGE_KEY_PREFIX = 'wallscan_downloads_history_';

/**
 * Returns the storage key for a user (or guest)
 */
function getStorageKey(userId?: string): string {
  return `${STORAGE_KEY_PREFIX}${userId || 'guest'}`;
}

/**
 * Retrieves all download records from local storage
 */
export function getDownloadHistory(userId?: string): Record<string, DownloadRecord> {
  try {
    const key = getStorageKey(userId);
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch (err) {
    console.warn('Error reading download history:', err);
    return {};
  }
}

/**
 * Checks whether a specific wallpaper ID has been downloaded
 */
export function isWallpaperDownloaded(id: string, userId?: string): boolean {
  if (!id) return false;
  const history = getDownloadHistory(userId);
  return Boolean(history[id]);
}

/**
 * Retrieves a single download record if it exists
 */
export function getDownloadRecord(id: string, userId?: string): DownloadRecord | undefined {
  if (!id) return undefined;
  const history = getDownloadHistory(userId);
  return history[id];
}

/**
 * Records one or more wallpapers into the persistent download history
 */
export function recordDownloads(
  items: Array<{
    id: string;
    title: string;
    fullUrl?: string;
    url?: string;
    thumbnailUrl?: string;
    source?: string;
    resolution?: string;
  }>,
  userId?: string
): void {
  if (!items || items.length === 0) return;

  try {
    const history = getDownloadHistory(userId);
    const now = new Date().toISOString();

    for (const item of items) {
      if (!item.id) continue;
      history[item.id] = {
        id: item.id,
        title: item.title || 'Untitled Wallpaper',
        url: item.fullUrl || item.url || '',
        thumbnailUrl: item.thumbnailUrl,
        source: item.source || 'WallScan',
        resolution: item.resolution,
        downloadedAt: now,
      };
    }

    const key = getStorageKey(userId);
    localStorage.setItem(key, JSON.stringify(history));

    // Dispatch event for UI reactivity
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('wallscan-downloads-changed', {
          detail: { count: Object.keys(history).length, lastUpdated: now },
        })
      );
    }
  } catch (err) {
    console.error('Failed to save download history:', err);
  }
}

/**
 * Clears the user's download history
 */
export function clearDownloadHistory(userId?: string): void {
  try {
    const key = getStorageKey(userId);
    localStorage.removeItem(key);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('wallscan-downloads-changed', {
          detail: { count: 0, lastUpdated: new Date().toISOString() },
        })
      );
    }
  } catch (err) {
    console.error('Failed to clear download history:', err);
  }
}

/**
 * Removes a single wallpaper download record
 */
export function removeDownloadRecord(id: string, userId?: string): void {
  try {
    const history = getDownloadHistory(userId);
    if (history[id]) {
      delete history[id];
      const key = getStorageKey(userId);
      localStorage.setItem(key, JSON.stringify(history));

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('wallscan-downloads-changed', {
            detail: { count: Object.keys(history).length, lastUpdated: new Date().toISOString() },
          })
        );
      }
    }
  } catch (err) {
    console.error('Failed to remove download record:', err);
  }
}
