export type ThemeMode = 'dark' | 'midnight' | 'light';

export type ViewMode =
  | 'albums'
  | 'split'
  | 'artists'
  | 'tracks'
  | 'genres'
  | 'recent'
  | 'most_played'
  | 'top_rated'
  | 'loved'
  | 'lossless'
  | 'playlist';

export type InspectorTab = 'now_playing' | 'queue' | 'lyrics';

export type RepeatMode = 'off' | 'all' | 'one';

export interface LibraryFolder {
  id: number;
  path: string;
  added_at: number;
  exists: boolean;
}

export interface LibraryStats {
  tracks: number;
  albums: number;
  artists: number;
  genres: number;
  total_duration: number;
  total_size: number;
  lossless_count: number;
  missing_art_albums?: number;
}

export interface ScanStatus {
  scanning: boolean;
  total_files: number;
  processed_files: number;
  added: number;
  updated: number;
  removed: number;
  current_file: string;
  error: string | null;
  last_finished: number | null;
}

export interface Track {
  id: number;
  path: string;
  title: string;
  artist: string;
  album_artist: string;
  album: string;
  album_key: string;
  genre: string;
  year: number | null;
  track_num: number;
  track_total?: number;
  disc_num: number;
  disc_total?: number;
  composer?: string;
  comment?: string;
  publisher?: string;
  bpm?: number;
  duration: number;
  bitrate: number;
  sample_rate: number;
  bit_depth: number;
  format: string;
  file_size: number;
  art_hash: string | null;
  rating: number;
  loved: boolean;
  play_count: number;
  last_played: number | null;
  date_added: number;
}

export interface AlbumSummary {
  album_key: string;
  album: string;
  album_artist: string;
  year: number | null;
  genre: string;
  track_count: number;
  total_duration: number;
  art_hash: string | null;
  formats: string;
  avg_rating: number;
  total_plays: number;
  date_added: number;
}

export interface ArtistSummary {
  name: string;
  album_count: number;
  track_count: number;
  total_duration: number;
  art_hashes: string[];
}

export interface GenreSummary {
  name: string;
  track_count: number;
  album_count: number;
  art_hashes: string[];
}

export interface Playlist {
  id: number;
  name: string;
  created_at: number;
  track_count: number;
  art_hashes: string[];
}

export interface SyncedLyricLine {
  time: number;
  text: string;
}

export interface LyricsResult {
  synced: SyncedLyricLine[];
  plain: string;
  source: string;
}

export interface EqState {
  enabled: boolean;
  preset: string;
  preamp: number;
  bands: number[];
  crossfade: number;
}

export interface ToastMessage {
  id: string;
  title: string;
  detail?: string;
  tone: 'info' | 'success' | 'error';
}

export interface ArtworkSearchResult {
  id: string;
  source: string;
  title: string;
  artist: string;
  year: number | null;
  preview_url: string;
  image_url: string;
  resolution: string;
  score: number;
}

export interface AutoArtworkStatus {
  running: boolean;
  total_albums: number;
  processed_albums: number;
  found: number;
  skipped: number;
  current_album: string;
  error: string | null;
  last_finished: number | null;
}

export interface LibrarySettings {
  auto_fetch_art: boolean;
  embed_fetched_art: boolean;
}
