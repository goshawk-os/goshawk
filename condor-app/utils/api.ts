import type {
  BackendHealth,
  CatalogApp,
  CondorJob,
  DroppedFileInfo,
  InstalledApp,
  UpdateItem,
} from '../types';

// Keep per-launch session token strictly in memory — never persist in localStorage/sessionStorage
let sessionApiToken = '';

export function initSessionTokenFromHash(): void {
  if (typeof window === 'undefined') return;
  const rawHash = window.location.hash || '';
  const match = rawHash.match(/(?:^|[#&])token=([^&]+)/);
  if (match && match[1]) {
    try {
      sessionApiToken = decodeURIComponent(match[1]);
    } catch {
      sessionApiToken = match[1];
    }
    // Strip token from browser address bar immediately
    const cleanUrl = `${window.location.pathname}${window.location.search}`;
    window.history.replaceState(null, '', cleanUrl);
  }
}

export function hasSessionToken(): boolean {
  return Boolean(sessionApiToken);
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) };
  if (sessionApiToken) {
    headers.Authorization = `Bearer ${sessionApiToken}`;
  }
  return headers;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(url, init);
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const msg =
      typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${resp.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export async function pingBackend(): Promise<void> {
  await fetch('/api/ping', { cache: 'no-store' });
}

export async function getBackendHealth(): Promise<BackendHealth | null> {
  try {
    const data = await fetchJson<BackendHealth>('/api/health', { cache: 'no-store' });
    return data?.ok && data.app === 'Condor' ? data : null;
  } catch {
    return null;
  }
}

export async function fetchCatalog(): Promise<CatalogApp[]> {
  const data = await fetchJson<{ apps: CatalogApp[] }>('/api/catalog', { cache: 'no-store' });
  return data.apps || [];
}

export async function searchApps(query: string, source: string): Promise<CatalogApp[]> {
  const params = new URLSearchParams({ q: query, source });
  const data = await fetchJson<{ apps: CatalogApp[] }>(`/api/search?${params.toString()}`, {
    cache: 'no-store',
  });
  return data.apps || [];
}

export async function fetchInstalled(includeCli: boolean): Promise<InstalledApp[]> {
  const data = await fetchJson<{ apps: InstalledApp[] }>(
    `/api/installed?cli=${includeCli ? '1' : '0'}`,
    { cache: 'no-store' }
  );
  return data.apps || [];
}

export async function fetchUpdates(): Promise<UpdateItem[]> {
  const data = await fetchJson<{ updates: UpdateItem[] }>('/api/updates', { cache: 'no-store' });
  return data.updates || [];
}

export async function fetchJobs(): Promise<CondorJob[]> {
  const data = await fetchJson<{ jobs: CondorJob[] }>('/api/jobs', { cache: 'no-store' });
  return data.jobs || [];
}

export async function startInstall(payload: {
  source: string;
  package_id: string;
  name: string;
}): Promise<string> {
  const data = await fetchJson<{ ok: boolean; job_id: string }>('/api/install', {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return data.job_id;
}

export async function startUninstall(payload: {
  source: string;
  package_id: string;
  name: string;
  desktop_path: string;
  remove_data: boolean;
}): Promise<string> {
  const data = await fetchJson<{ ok: boolean; job_id: string }>('/api/uninstall', {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return data.job_id;
}

export async function launchApp(payload: {
  desktop_id: string;
  source: string;
  package_id: string;
  exec: string;
}): Promise<boolean> {
  const data = await fetchJson<{ ok: boolean }>('/api/launch', {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return Boolean(data.ok);
}

export async function uploadDroppedFile(file: File): Promise<DroppedFileInfo> {
  const data = await fetchJson<{ file: DroppedFileInfo }>('/api/upload-drop', {
    method: 'POST',
    headers: authHeaders({
      'Content-Type': 'application/octet-stream',
      'X-File-Name': encodeURIComponent(file.name),
    }),
    body: file,
  });
  return data.file;
}

export async function pickNativeFile(): Promise<DroppedFileInfo | null> {
  const data = await fetchJson<{ file: DroppedFileInfo | null }>('/api/pick-file', {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({}),
  });
  return data.file || null;
}

export async function inspectLocalFile(filePath: string): Promise<DroppedFileInfo> {
  const data = await fetchJson<{ file: DroppedFileInfo }>('/api/inspect-file', {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ path: filePath }),
  });
  return data.file;
}

export async function startInstallDroppedFile(payload: {
  path: string;
  name: string;
  mode: 'auto' | 'native' | 'bottles';
}): Promise<string> {
  const data = await fetchJson<{ ok: boolean; job_id: string }>('/api/install-file', {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return data.job_id;
}

export async function startUpdateAll(): Promise<string> {
  const data = await fetchJson<{ ok: boolean; job_id: string }>('/api/updates/run', {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({}),
  });
  return data.job_id;
}

export function inspectDroppedFileLocally(file: File): DroppedFileInfo {
  const fname = file.name;
  const low = fname.toLowerCase();
  const sz = file.size;
  const sizeLabel =
    sz >= 1024 * 1024
      ? `${(sz / (1024 * 1024)).toFixed(1)} MB`
      : sz >= 1024
        ? `${Math.round(sz / 1024)} KB`
        : `${sz} B`;

  const suggested =
    fname
      .replace(
        /(\.appimage|\.pkg\.tar(\.(zst|xz|gz))?|\.flatpakref|\.flatpak|\.tar\.(gz|xz|zst)|\.tgz|\.zip|\.exe|\.msi|\.desktop)$/i,
        ''
      )
      .replace(/[-_]+/g, ' ')
      .trim() || 'Application';

  if (low.endsWith('.appimage')) {
    return {
      path: `preview://${fname}`,
      filename: fname,
      size_bytes: sz,
      size_label: sizeLabel,
      kind: 'appimage',
      format_label: 'AppImage Portable App',
      suggested_name: suggested,
      action_label: 'Install AppImage & Add to Launcher',
      description:
        'Condor stores this AppImage cleanly, extracts its icon, creates an App Launcher shortcut, and tracks it for 1-click uninstall.',
      native_match: null,
    };
  }
  if (
    low.endsWith('.pkg.tar.zst') ||
    low.endsWith('.pkg.tar.xz') ||
    low.endsWith('.pkg.tar.gz') ||
    low.endsWith('.pkg.tar')
  ) {
    return {
      path: `preview://${fname}`,
      filename: fname,
      size_bytes: sz,
      size_label: sizeLabel,
      kind: 'arch-pkg',
      format_label: 'Arch / Goshawk Package Archive',
      suggested_name: suggested,
      action_label: 'Install System Package',
      description:
        'Installs this local Arch Linux package via pacman and tracks it inside Installed Apps.',
      native_match: null,
    };
  }
  if (low.endsWith('.flatpak') || low.endsWith('.flatpakref')) {
    return {
      path: `preview://${fname}`,
      filename: fname,
      size_bytes: sz,
      size_label: sizeLabel,
      kind: 'flatpak-file',
      format_label: 'Flatpak Application Bundle',
      suggested_name: suggested,
      action_label: 'Install Flatpak App',
      description:
        'Installs this sandboxed Flatpak bundle for your account and adds it to the App Launcher.',
      native_match: null,
    };
  }
  if (low.endsWith('.exe') || low.endsWith('.msi')) {
    const matchDiscord = low.includes('discord');
    const matchSpotify = low.includes('spotify');
    const matchObs = low.includes('obs');
    const nativeMatch = matchDiscord
      ? {
          name: 'Discord',
          package_id: 'com.discordapp.Discord',
          source: 'flatpak' as const,
          note: 'Official native Linux Discord client available in 1 click.',
        }
      : matchSpotify
        ? {
            name: 'Spotify',
            package_id: 'com.spotify.Client',
            source: 'flatpak' as const,
            note: 'Official native Linux Spotify client available in 1 click.',
          }
        : matchObs
          ? {
              name: 'OBS Studio',
              package_id: 'com.obsproject.Studio',
              source: 'flatpak' as const,
              note: 'Native Linux OBS Studio with NVENC & PipeWire capture.',
            }
          : null;
    return {
      path: `preview://${fname}`,
      filename: fname,
      size_bytes: sz,
      size_label: sizeLabel,
      kind: 'windows-installer',
      format_label: 'Windows Installer (.exe / .msi)',
      suggested_name: suggested,
      action_label: nativeMatch
        ? `Install Native ${nativeMatch.name}`
        : 'Run with Bottles (Windows Layer)',
      description: nativeMatch
        ? nativeMatch.note
        : 'Run this Windows installer safely inside Bottles (automatically installed from Flathub if needed).',
      native_match: nativeMatch,
    };
  }
  if (
    low.endsWith('.tar.gz') ||
    low.endsWith('.tgz') ||
    low.endsWith('.tar.xz') ||
    low.endsWith('.tar.zst') ||
    low.endsWith('.zip')
  ) {
    return {
      path: `preview://${fname}`,
      filename: fname,
      size_bytes: sz,
      size_label: sizeLabel,
      kind: 'portable-archive',
      format_label: 'Portable Linux Archive',
      suggested_name: suggested,
      action_label: 'Extract & Install Portable App',
      description:
        'Condor unpacks this archive safely, detects the executable and icon, creates a launcher shortcut, and tracks it for clean uninstall.',
      native_match: null,
    };
  }
  if (low.endsWith('.desktop')) {
    return {
      path: `preview://${fname}`,
      filename: fname,
      size_bytes: sz,
      size_label: sizeLabel,
      kind: 'desktop-file',
      format_label: 'Desktop Launcher (.desktop)',
      suggested_name: suggested,
      action_label: 'Add to App Launcher',
      description: 'Installs this .desktop shortcut into your Goshawk App Launcher.',
      native_match: null,
    };
  }
  return {
    path: `preview://${fname}`,
    filename: fname,
    size_bytes: sz,
    size_label: sizeLabel,
    kind: 'unsupported',
    format_label: 'Unrecognized Installer File',
    suggested_name: suggested,
    action_label: 'Unsupported Format',
    description:
      'Supported formats: .AppImage, .pkg.tar.zst, .flatpak, .flatpakref, .exe, .msi, .tar.gz, .tar.xz, .zip, and .desktop.',
    native_match: null,
  };
}
