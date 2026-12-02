import type {
  AlbumSummary,
  ArtistSummary,
  ArtworkSearchResult,
  AutoArtworkStatus,
  GenreSummary,
  LibraryFolder,
  LibrarySettings,
  LibraryStats,
  LyricsResult,
  Playlist,
  ScanStatus,
  Track,
} from './types';

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function artUrl(artHash?: string | null): string {
  return artHash ? `/api/art/${encodeURIComponent(artHash)}` : '';
}

export function streamUrl(trackId: number): string {
  return `/api/track/${trackId}/stream`;
}

export const api = {
  health: () =>
    fetchJson<{
      ok: boolean;
      app: string;
      mutagen: boolean;
      default_music_dir: string;
      has_native_picker: boolean;
    }>('/api/health'),

  stats: () => fetchJson<LibraryStats>('/api/stats'),

  folders: () => fetchJson<{ folders: LibraryFolder[] }>('/api/folders'),

  pickFolder: (startDir?: string) =>
    fetchJson<{ path: string | null }>('/api/pick-folder', {
      method: 'POST',
      body: JSON.stringify({ start_dir: startDir || '' }),
    }),

  addFolder: (path: string, scan = true) =>
    fetchJson<{ folder: LibraryFolder; folders: LibraryFolder[] }>('/api/folders', {
      method: 'POST',
      body: JSON.stringify({ path, scan }),
    }),

  removeFolder: (folderId: number) =>
    fetchJson<{ ok: boolean; folders: LibraryFolder[] }>(`/api/folders/${folderId}`, {
      method: 'DELETE',
    }),

  scanStatus: () => fetchJson<ScanStatus>('/api/scan/status'),

  startScan: (full = false) =>
    fetchJson<{ started: boolean; status: ScanStatus }>('/api/scan', {
      method: 'POST',
      body: JSON.stringify({ full }),
    }),

  albums: (params: { q?: string; artist?: string; genre?: string; lossless?: boolean; sort?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.artist) qs.set('artist', params.artist);
    if (params.genre) qs.set('genre', params.genre);
    if (params.lossless) qs.set('lossless', '1');
    if (params.sort) qs.set('sort', params.sort);
    return fetchJson<{ albums: AlbumSummary[] }>(`/api/albums?${qs.toString()}`);
  },

  artists: (params: { q?: string; genre?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.genre) qs.set('genre', params.genre);
    return fetchJson<{ artists: ArtistSummary[] }>(`/api/artists?${qs.toString()}`);
  },

  genres: () => fetchJson<{ genres: GenreSummary[] }>('/api/genres'),

  tracks: (params: {
    q?: string;
    album_key?: string;
    artist?: string;
    genre?: string;
    filter?: string;
    playlist_id?: number;
    sort?: string;
    limit?: number;
    offset?: number;
  } = {}) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.album_key) qs.set('album_key', params.album_key);
    if (params.artist) qs.set('artist', params.artist);
    if (params.genre) qs.set('genre', params.genre);
    if (params.filter) qs.set('filter', params.filter);
    if (params.playlist_id !== undefined) qs.set('playlist_id', String(params.playlist_id));
    if (params.sort) qs.set('sort', params.sort);
    if (params.limit !== undefined) qs.set('limit', String(params.limit));
    if (params.offset !== undefined) qs.set('offset', String(params.offset));
    return fetchJson<{ tracks: Track[]; total: number }>(`/api/tracks?${qs.toString()}`);
  },

  track: (trackId: number) => fetchJson<{ track: Track }>(`/api/track/${trackId}`),

  lyrics: (trackId: number) => fetchJson<LyricsResult>(`/api/track/${trackId}/lyrics`),

  recordPlay: (trackId: number) =>
    fetchJson<{ ok: boolean }>(`/api/track/${trackId}/played`, {
      method: 'POST',
      body: '{}',
    }),

  updateRating: (trackId: number, payload: { rating?: number; loved?: boolean }) =>
    fetchJson<{ track: Track }>(`/api/track/${trackId}/rating`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  settings: () => fetchJson<LibrarySettings>('/api/settings'),

  updateSettings: (payload: Partial<LibrarySettings>) =>
    fetchJson<LibrarySettings>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  searchArtwork: (params: { artist?: string; album?: string; q?: string; mb?: boolean }) => {
    const qs = new URLSearchParams();
    if (params.artist) qs.set('artist', params.artist);
    if (params.album) qs.set('album', params.album);
    if (params.q) qs.set('q', params.q);
    if (params.mb === false) qs.set('mb', '0');
    return fetchJson<{ results: ArtworkSearchResult[] }>(`/api/artwork/search?${qs.toString()}`);
  },

  autoArtworkStatus: () => fetchJson<AutoArtworkStatus>('/api/artwork/auto/status'),

  startAutoArtwork: (payload: { embed_in_files?: boolean; save_cover_file?: boolean } = {}) =>
    fetchJson<{ started: boolean; status: AutoArtworkStatus }>('/api/artwork/auto', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  stopAutoArtwork: () =>
    fetchJson<{ ok: boolean; status: AutoArtworkStatus }>('/api/artwork/auto', {
      method: 'DELETE',
    }),

  updateTrackMeta: (
    trackId: number,
    payload: {
      title?: string;
      artist?: string;
      album_artist?: string;
      album?: string;
      genre?: string;
      year?: number | null;
      track_num?: number;
      track_total?: number;
      disc_num?: number;
      disc_total?: number;
      composer?: string;
      comment?: string;
      publisher?: string;
      bpm?: number;
      rating?: number;
      lyrics?: string;
      image_base64?: string;
      image_url?: string;
      apply_art_to_album?: boolean;
      embed_art_in_album?: boolean;
    }
  ) =>
    fetchJson<{ track: Track; file_written: boolean; message: string }>(`/api/track/${trackId}/meta`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  updateAlbumMeta: (
    albumKey: string,
    payload: {
      album?: string;
      album_artist?: string;
      artist?: string;
      apply_artist_to_all?: boolean;
      genre?: string;
      year?: number | null;
      track_total?: number;
      disc_total?: number;
      composer?: string;
      comment?: string;
      publisher?: string;
      track_updates?: Array<{ id: number; title?: string; artist?: string; track_num?: number; disc_num?: number }>;
      image_base64?: string;
      image_url?: string;
      save_cover_file?: boolean;
      embed_art_in_files?: boolean;
    }
  ) =>
    fetchJson<{
      album_key: string;
      updated_tracks: number;
      files_written: number;
      art_hash: string | null;
      saved_folder_cover: boolean;
      message: string;
    }>(`/api/album/${encodeURIComponent(albumKey)}/meta`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  updateAlbumArt: (
    albumKey: string,
    imageBase64: string,
    saveCoverFile = true,
    embedInFiles = true
  ) =>
    fetchJson<{ art_hash: string; saved_folder_cover: boolean; embedded_files: number }>(
      `/api/album/${encodeURIComponent(albumKey)}/art`,
      {
        method: 'POST',
        body: JSON.stringify({
          image_base64: imageBase64,
          save_cover_file: saveCoverFile,
          embed_in_files: embedInFiles,
        }),
      }
    ),

  updateAlbumArtFromUrl: (
    albumKey: string,
    imageUrl: string,
    saveCoverFile = true,
    embedInFiles = true
  ) =>
    fetchJson<{ art_hash: string; saved_folder_cover: boolean; embedded_files: number }>(
      `/api/album/${encodeURIComponent(albumKey)}/art`,
      {
        method: 'POST',
        body: JSON.stringify({
          image_url: imageUrl,
          save_cover_file: saveCoverFile,
          embed_in_files: embedInFiles,
        }),
      }
    ),

  revealInFileManager: (trackId: number) =>
    fetchJson<{ ok: boolean }>('/api/reveal', {
      method: 'POST',
      body: JSON.stringify({ track_id: trackId }),
    }),

  playlists: () => fetchJson<{ playlists: Playlist[] }>('/api/playlists'),

  createPlaylist: (name: string) =>
    fetchJson<{ playlist: Playlist; playlists: Playlist[] }>('/api/playlists', {
      method: 'POST',
      body: JSON.stringify({ name }),
    }),

  renamePlaylist: (playlistId: number, name: string) =>
    fetchJson<{ ok: boolean; playlists: Playlist[] }>(`/api/playlists/${playlistId}`, {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    }),

  deletePlaylist: (playlistId: number) =>
    fetchJson<{ ok: boolean; playlists: Playlist[] }>(`/api/playlists/${playlistId}`, {
      method: 'DELETE',
    }),

  addTracksToPlaylist: (playlistId: number, trackIds: number[]) =>
    fetchJson<{ ok: boolean; playlists: Playlist[] }>(`/api/playlists/${playlistId}/tracks`, {
      method: 'POST',
      body: JSON.stringify({ track_ids: trackIds }),
    }),

  removeTrackFromPlaylist: (playlistId: number, trackId: number) =>
    fetchJson<{ ok: boolean; playlists: Playlist[] }>(`/api/playlists/${playlistId}/tracks/${trackId}`, {
      method: 'DELETE',
    }),

  autoDj: (seedTrackId: number | null, excludeIds: number[], count = 8) => {
    const qs = new URLSearchParams();
    if (seedTrackId !== null) qs.set('seed', String(seedTrackId));
    if (excludeIds.length > 0) qs.set('exclude', excludeIds.slice(-80).join(','));
    qs.set('count', String(count));
    return fetchJson<{ tracks: Track[] }>(`/api/autodj?${qs.toString()}`);
  },
};

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatTotalTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0 min';
  const totalMin = Math.round(seconds / 60);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins} min`;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(idx >= 2 ? 1 : 0)} ${units[idx]}`;
}

export function formatAudioSpec(track: Track): string {
  const parts: string[] = [];
  if (track.format) parts.push(track.format);
  if (track.bit_depth > 0 && track.sample_rate > 0) {
    const khz = (track.sample_rate / 1000).toFixed(track.sample_rate % 1000 === 0 ? 0 : 1);
    parts.push(`${track.bit_depth}-bit / ${khz} kHz`);
  } else if (track.sample_rate > 0) {
    const khz = (track.sample_rate / 1000).toFixed(track.sample_rate % 1000 === 0 ? 0 : 1);
    parts.push(`${khz} kHz`);
  }
  if (track.bitrate > 0) parts.push(`${track.bitrate} kbps`);
  return parts.join(' · ');
}
