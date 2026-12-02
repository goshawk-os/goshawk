import React, { useState } from 'react';
import { FolderOpen, FolderPlus, Globe, Loader2, RefreshCw, Square, Trash2, X } from 'lucide-react';
import type { AutoArtworkStatus, LibraryFolder, LibrarySettings, ScanStatus } from '../types';

interface FoldersModalProps {
  folders: LibraryFolder[];
  scanStatus: ScanStatus;
  missingArtCount: number;
  autoArtwork: AutoArtworkStatus;
  settings: LibrarySettings;
  defaultMusicDir: string;
  hasNativePicker: boolean;
  mutagenAvailable: boolean;
  onPickFolder: () => Promise<void>;
  onAddPath: (path: string) => Promise<void>;
  onRemoveFolder: (folderId: number) => Promise<void>;
  onScan: (full: boolean) => Promise<void>;
  onUpdateSettings: (patch: Partial<LibrarySettings>) => Promise<void>;
  onStartAutoArtwork: () => Promise<void>;
  onStopAutoArtwork: () => Promise<void>;
  onClose: () => void;
}

export const FoldersModal: React.FC<FoldersModalProps> = ({
  folders,
  scanStatus,
  missingArtCount,
  autoArtwork,
  settings,
  defaultMusicDir,
  hasNativePicker,
  mutagenAvailable,
  onPickFolder,
  onAddPath,
  onRemoveFolder,
  onScan,
  onUpdateSettings,
  onStartAutoArtwork,
  onStopAutoArtwork,
  onClose,
}) => {
  const [manualPath, setManualPath] = useState(defaultMusicDir || '');
  const [busy, setBusy] = useState(false);

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = manualPath.trim();
    if (!trimmed) return;
    setBusy(true);
    try {
      await onAddPath(trimmed);
      setManualPath('');
    } finally {
      setBusy(false);
    }
  };

  const progressPct =
    scanStatus.total_files > 0
      ? Math.min(100, Math.round((scanStatus.processed_files / scanStatus.total_files) * 100))
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#141419] text-zinc-900 dark:text-zinc-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-white/8">
          <div className="flex items-center gap-3">
            <FolderOpen size={18} className="text-amber-500" />
            <div>
              <h2 className="text-base font-semibold tracking-tight">Music Library Folders</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Add one or more folders containing FLAC, MP3, M4A, Opus, OGG, WAV, or ALAC albums
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/6 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Action Row */}
          <div className="flex flex-wrap items-center gap-3">
            {hasNativePicker && (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onPickFolder();
                  } finally {
                    setBusy(false);
                  }
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                <FolderPlus size={15} />
                Browse Folder…
              </button>
            )}

            <button
              type="button"
              disabled={scanStatus.scanning || folders.length === 0}
              onClick={() => onScan(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-white/12 bg-zinc-50 dark:bg-white/5 hover:bg-zinc-100 dark:hover:bg-white/10 text-xs font-medium transition-colors cursor-pointer disabled:opacity-40"
            >
              <RefreshCw size={13} className={scanStatus.scanning ? 'animate-spin' : ''} />
              Quick Rescan
            </button>

            <button
              type="button"
              disabled={scanStatus.scanning || folders.length === 0}
              onClick={() => onScan(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-white/12 bg-zinc-50 dark:bg-white/5 hover:bg-zinc-100 dark:hover:bg-white/10 text-xs font-medium transition-colors cursor-pointer disabled:opacity-40"
            >
              Rebuild Tags & Art
            </button>
          </div>

          {/* Manual Folder Path Input */}
          <form onSubmit={handleManualAdd} className="flex items-center gap-2">
            <input
              type="text"
              value={manualPath}
              onChange={(e) => setManualPath(e.target.value)}
              placeholder="/home/you/Music or /mnt/media/FLAC"
              className="flex-1 px-3.5 py-2 rounded-lg text-xs font-mono-num bg-zinc-100 dark:bg-white/6 border border-zinc-200 dark:border-white/10 focus:outline-none focus:border-amber-500"
            />
            <button
              type="submit"
              disabled={busy || !manualPath.trim()}
              className="px-4 py-2 rounded-lg bg-zinc-900 dark:bg-white/12 hover:bg-zinc-800 dark:hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40"
            >
              Add Path
            </button>
          </form>

          {/* Live Scan Progress */}
          {scanStatus.scanning && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-amber-700 dark:text-amber-300">
                  Indexing music library…
                </span>
                <span className="font-mono-num text-amber-700 dark:text-amber-300">
                  {scanStatus.processed_files.toLocaleString()} / {scanStatus.total_files.toLocaleString()} ({progressPct}%)
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-amber-500/20 overflow-hidden">
                <div
                  className="h-full bg-amber-500 transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              {scanStatus.current_file && (
                <div className="text-[11px] font-mono-num text-zinc-600 dark:text-zinc-400 truncate">
                  {scanStatus.current_file}
                </div>
              )}
            </div>
          )}

          {/* Watched Folders List */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Watched Folders ({folders.length})
            </div>
            {folders.length === 0 ? (
              <div className="rounded-lg border border-dashed border-zinc-300 dark:border-white/12 p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                No folders added yet. Click <strong>Browse Folder…</strong> or paste a music directory path above.
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto divide-y divide-zinc-200 dark:divide-white/8 rounded-lg border border-zinc-200 dark:border-white/10">
                {folders.map((folder) => (
                  <div key={folder.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-mono-num text-zinc-900 dark:text-zinc-100 truncate">
                        {folder.path}
                      </div>
                      {!folder.exists && (
                        <div className="text-[11px] text-rose-500">Folder currently unavailable or unmounted</div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveFolder(folder.id)}
                      title="Remove folder from library"
                      className="p-1.5 rounded-md text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Automatic Missing Album Art Panel */}
          <div className="rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50/70 dark:bg-white/[0.03] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Globe size={16} className="text-amber-500 shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-zinc-900 dark:text-white">
                    Online Album Art &amp; Auto-Fill
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {missingArtCount > 0
                      ? `${missingArtCount} ${missingArtCount === 1 ? 'album is' : 'albums are'} currently missing cover art`
                      : 'All albums in your library have cover art'}
                  </div>
                </div>
              </div>

              {autoArtwork.running ? (
                <button
                  type="button"
                  onClick={() => void onStopAutoArtwork()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-300 text-xs font-semibold cursor-pointer"
                >
                  <Square size={12} className="fill-current" />
                  Stop ({autoArtwork.processed_albums}/{autoArtwork.total_albums})
                </button>
              ) : (
                <button
                  type="button"
                  disabled={missingArtCount === 0}
                  onClick={() => void onStartAutoArtwork()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40"
                >
                  <Globe size={13} />
                  Find Missing Art Now
                </button>
              )}
            </div>

            {autoArtwork.running && (
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[11px] text-amber-700 dark:text-amber-300 font-mono-num">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Loader2 size={12} className="animate-spin shrink-0" />
                    <span className="truncate">{autoArtwork.current_album || 'Searching online…'}</span>
                  </span>
                  <span className="shrink-0 ml-2">
                    {autoArtwork.found} found · {autoArtwork.skipped} skipped
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-amber-500/20 overflow-hidden">
                  <div
                    className="h-full bg-amber-500 transition-all duration-200"
                    style={{
                      width: `${
                        autoArtwork.total_albums > 0
                          ? Math.min(100, Math.round((autoArtwork.processed_albums / autoArtwork.total_albums) * 100))
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1 text-[11px] text-zinc-600 dark:text-zinc-300">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.auto_fetch_art}
                  onChange={(e) => void onUpdateSettings({ auto_fetch_art: e.target.checked })}
                  className="accent-amber-500"
                />
                Automatically fetch missing album art after library scans
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.embed_fetched_art}
                  onChange={(e) => void onUpdateSettings({ embed_fetched_art: e.target.checked })}
                  className="accent-amber-500"
                />
                Embed covers inside audio files
              </label>
            </div>
          </div>

          <div className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center justify-between pt-1">
            <span>
              Tag engine: {mutagenAvailable ? 'Mutagen (embedded art + read/write tags)' : 'Built-in reader (install python-mutagen for tag write-back)'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
