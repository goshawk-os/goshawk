export type AppSource =
  | 'flatpak'
  | 'pacman'
  | 'aur'
  | 'appimage'
  | 'portable'
  | 'desktop'
  | 'goshawk'
  | 'system';

export type ThumbMotif =
  | 'chat'
  | 'media'
  | 'gaming'
  | 'creative'
  | 'code'
  | 'browser'
  | 'office'
  | 'system'
  | 'utility';

export type AppCategory =
  | 'All'
  | 'Gaming'
  | 'Creative'
  | 'Internet'
  | 'Media'
  | 'Productivity'
  | 'Developer'
  | 'Utilities';

export type NavSection = 'discover' | 'installed' | 'drop' | 'updates';

export interface CatalogApp {
  id: string;
  name: string;
  summary: string;
  description: string;
  category: Exclude<AppCategory, 'All'>;
  source: AppSource;
  repo?: string;
  package_id: string;
  alt_pacman?: string;
  icon_name?: string;
  accent: string;
  thumb_motif: ThumbMotif;
  size_hint: string;
  developer: string;
  featured?: boolean;
  installed: boolean;
  installed_source: AppSource | null;
  installed_package: string | null;
  version: string;
  icon_url: string | null;
  thumb_url: string | null;
}

export interface InstalledApp {
  id: string;
  name: string;
  summary: string;
  category: Exclude<AppCategory, 'All'>;
  source: AppSource;
  package_id: string;
  desktop_id: string;
  desktop_path: string;
  exec: string;
  version: string;
  size_bytes: number;
  size_label: string;
  removable: boolean;
  protected: boolean;
  accent: string;
  thumb_motif: ThumbMotif;
  icon_url: string | null;
  thumb_url: string | null;
}

export interface NativeWindowsMatch {
  name: string;
  package_id: string;
  source: 'flatpak' | 'pacman';
  note: string;
}

export interface DroppedFileInfo {
  path: string;
  filename: string;
  size_bytes: number;
  size_label: string;
  kind:
    | 'appimage'
    | 'arch-pkg'
    | 'flatpak-file'
    | 'windows-installer'
    | 'portable-archive'
    | 'desktop-file'
    | 'unsupported';
  format_label: string;
  suggested_name: string;
  action_label: string;
  description: string;
  native_match: NativeWindowsMatch | null;
}

export interface UpdateItem {
  id: string;
  name: string;
  source: 'pacman' | 'flatpak';
  current_version: string;
  new_version: string;
}

export interface CondorJob {
  id: string;
  kind: 'install' | 'uninstall' | 'drop-install' | 'update';
  title: string;
  target_id: string;
  status: 'running' | 'completed' | 'failed';
  message: string;
  logs: string[];
  created_at: number;
  finished_at: number | null;
}

export interface BackendHealth {
  ok: boolean;
  app: string;
  version: string;
  pid: number;
  has_flatpak: boolean;
  has_pacman: boolean;
  has_aur_helper: boolean;
  has_native_picker: boolean;
}
