import React, { useState } from 'react';
import {
  Clock,
  Columns3,
  Disc3,
  FolderPlus,
  Heart,
  LayoutGrid,
  ListMusic,
  Music2,
  Plus,
  RefreshCw,
  Sparkles,
  Star,
  Tags,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { LibraryStats, Playlist, ScanStatus, ViewMode } from '../types';
import { formatTotalTime } from '../api';
import lyrebirdIcon from '../../lyrebird/assets/lyrebird.svg';

interface SidebarProps {
  view: ViewMode;
  activePlaylistId: number | null;
  onSelectView: (v: ViewMode) => void;
  onSelectPlaylist: (id: number) => void;
  playlists: Playlist[];
  onCreatePlaylist: (name: string) => void;
  onDeletePlaylist: (id: number) => void;
  stats: LibraryStats;
  scanStatus: ScanStatus;
  onOpenFolders: () => void;
  onRescan: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  view,
  activePlaylistId,
  onSelectView,
  onSelectPlaylist,
  playlists,
  onCreatePlaylist,
  onDeletePlaylist,
  stats,
  scanStatus,
  onOpenFolders,
  onRescan,
}) => {
  const [creatingPl, setCreatingPl] = useState(false);
  const [newPlName, setNewPlName] = useState('');

  const submitPlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPlName.trim();
    if (!trimmed) return;
    onCreatePlaylist(trimmed);
    setNewPlName('');
    setCreatingPl(false);
  };

  const navBtn = (active: boolean) =>
    `w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap ${
      active
        ? 'bg-amber-500/14 text-amber-700 dark:text-amber-300'
        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.05] hover:text-slate-950 dark:hover:text-white'
    }`;

  const scanPct =
    scanStatus.total_files > 0
      ? Math.min(100, Math.round((scanStatus.processed_files / scanStatus.total_files) * 100))
      : 0;

  return (
    <aside className="w-[244px] shrink-0 h-full flex flex-col border-r border-slate-200/80 dark:border-white/[0.07] bg-slate-50/90 dark:bg-[#0D1017]">
      <div className="px-4 h-14 flex items-center gap-2.5 shrink-0 border-b border-slate-200/70 dark:border-white/[0.06]">
        <img src={lyrebirdIcon} alt="Lyrebird" className="w-7 h-7 rounded-md shrink-0" referrerPolicy="no-referrer" />
        <span className="text-[16px] font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
          Lyrebird
        </span>
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        <div>
          <div className="px-3 mb-1.5 text-[11px] font-semibold tracking-wide text-slate-400 dark:text-slate-500">
            Library
          </div>
          <nav className="space-y-0.5">
            <button type="button" onClick={() => onSelectView('albums')} className={navBtn(view === 'albums')}>
              <span className="flex items-center gap-2.5 min-w-0">
                <LayoutGrid className="w-4 h-4 shrink-0 opacity-80" />
                <span className="truncate">Album Wall</span>
              </span>
              <span className="text-[11px] tabular-nums text-slate-400 dark:text-slate-500">{stats.albums}</span>
            </button>
            <button type="button" onClick={() => onSelectView('split')} className={navBtn(view === 'split')}>
              <span className="flex items-center gap-2.5 min-w-0">
                <Columns3 className="w-4 h-4 shrink-0 opacity-80" />
                <span className="truncate">Column Browser</span>
              </span>
            </button>
            <button type="button" onClick={() => onSelectView('artists')} className={navBtn(view === 'artists')}>
              <span className="flex items-center gap-2.5 min-w-0">
                <Users className="w-4 h-4 shrink-0 opacity-80" />
                <span className="truncate">Artists</span>
              </span>
              <span className="text-[11px] tabular-nums text-slate-400 dark:text-slate-500">{stats.artists}</span>
            </button>
            <button type="button" onClick={() => onSelectView('tracks')} className={navBtn(view === 'tracks')}>
              <span className="flex items-center gap-2.5 min-w-0">
                <Music2 className="w-4 h-4 shrink-0 opacity-80" />
                <span className="truncate">All Tracks</span>
              </span>
              <span className="text-[11px] tabular-nums text-slate-400 dark:text-slate-500">{stats.tracks}</span>
            </button>
            <button type="button" onClick={() => onSelectView('genres')} className={navBtn(view === 'genres')}>
              <span className="flex items-center gap-2.5 min-w-0">
                <Tags className="w-4 h-4 shrink-0 opacity-80" />
                <span className="truncate">Genres</span>
              </span>
              <span className="text-[11px] tabular-nums text-slate-400 dark:text-slate-500">{stats.genres}</span>
            </button>
          </nav>
        </div>

        <div>
          <div className="px-3 mb-1.5 text-[11px] font-semibold tracking-wide text-slate-400 dark:text-slate-500">
            Smart Lists
          </div>
          <nav className="space-y-0.5">
            <button type="button" onClick={() => onSelectView('recent')} className={navBtn(view === 'recent')}>
              <span className="flex items-center gap-2.5 min-w-0">
                <Clock className="w-4 h-4 shrink-0 opacity-80" />
                <span className="truncate">Recently Added</span>
              </span>
            </button>
            <button type="button" onClick={() => onSelectView('most_played')} className={navBtn(view === 'most_played')}>
              <span className="flex items-center gap-2.5 min-w-0">
                <TrendingUp className="w-4 h-4 shrink-0 opacity-80" />
                <span className="truncate">Most Played</span>
              </span>
            </button>
            <button type="button" onClick={() => onSelectView('top_rated')} className={navBtn(view === 'top_rated')}>
              <span className="flex items-center gap-2.5 min-w-0">
                <Star className="w-4 h-4 shrink-0 opacity-80" />
                <span className="truncate">Top Rated (4+★)</span>
              </span>
            </button>
            <button type="button" onClick={() => onSelectView('loved')} className={navBtn(view === 'loved')}>
              <span className="flex items-center gap-2.5 min-w-0">
                <Heart className="w-4 h-4 shrink-0 opacity-80" />
                <span className="truncate">Loved Tracks</span>
              </span>
            </button>
            <button type="button" onClick={() => onSelectView('lossless')} className={navBtn(view === 'lossless')}>
              <span className="flex items-center gap-2.5 min-w-0">
                <Sparkles className="w-4 h-4 shrink-0 opacity-80" />
                <span className="truncate">Lossless Studio</span>
              </span>
              {stats.lossless_count > 0 && (
                <span className="text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                  {stats.lossless_count}
                </span>
              )}
            </button>
          </nav>
        </div>

        <div>
          <div className="px-3 mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wide text-slate-400 dark:text-slate-500">
              Playlists
            </span>
            <button
              type="button"
              onClick={() => setCreatingPl((v) => !v)}
              title="New Playlist"
              className="p-1 rounded text-slate-400 hover:text-amber-500 dark:hover:text-amber-400 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {creatingPl && (
            <form onSubmit={submitPlaylist} className="px-2 mb-2">
              <input
                type="text"
                autoFocus
                value={newPlName}
                onChange={(e) => setNewPlName(e.target.value)}
                onBlur={() => {
                  if (!newPlName.trim()) setCreatingPl(false);
                }}
                placeholder="Playlist name..."
                className="w-full px-2.5 py-1.5 text-xs rounded-md bg-white dark:bg-[#161B26] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
              />
            </form>
          )}

          <div className="space-y-0.5">
            {playlists.length === 0 && !creatingPl && (
              <p className="px-3 py-1 text-[12px] text-slate-400 dark:text-slate-500">No playlists yet</p>
            )}
            {playlists.map((pl) => {
              const active = view === 'playlist' && activePlaylistId === pl.id;
              return (
                <div key={pl.id} className="group flex items-center">
                  <button type="button" onClick={() => onSelectPlaylist(pl.id)} className={`${navBtn(active)} flex-1 min-w-0`}>
                    <span className="flex items-center gap-2.5 min-w-0">
                      <ListMusic className="w-4 h-4 shrink-0 opacity-75" />
                      <span className="truncate">{pl.name}</span>
                    </span>
                    <span className="text-[11px] tabular-nums text-slate-400 dark:text-slate-500">{pl.track_count}</span>
                  </button>
                  <button
                    type="button"
                    title="Delete playlist"
                    onClick={() => onDeletePlaylist(pl.id)}
                    className="opacity-0 group-hover:opacity-100 p-1.5 text-slate-400 hover:text-rose-500 transition-opacity"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="p-3 border-t border-slate-200/70 dark:border-white/[0.06] space-y-2.5 shrink-0">
        {scanStatus.scanning ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-amber-600 dark:text-amber-400 font-medium">
              <span className="flex items-center gap-1.5">
                <RefreshCw className="w-3 h-3 animate-spin" />
                Scanning library
              </span>
              <span className="tabular-nums">{scanPct}%</span>
            </div>
            <div className="h-1 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
              <div className="h-full bg-amber-500 transition-all duration-150" style={{ width: `${Math.max(4, scanPct)}%` }} />
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {scanStatus.processed_files.toLocaleString()} / {scanStatus.total_files.toLocaleString()} · {scanStatus.current_file}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums px-1">
            <span className="flex items-center gap-1.5 truncate">
              <Disc3 className="w-3.5 h-3.5 shrink-0 opacity-70" />
              {stats.tracks.toLocaleString()} tracks · {formatTotalTime(stats.total_duration)}
            </span>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenFolders}
            className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-200/80 dark:bg-white/[0.07] text-slate-800 dark:text-slate-200 hover:bg-slate-300/80 dark:hover:bg-white/[0.12] transition-colors whitespace-nowrap"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            Folders
          </button>
          <button
            type="button"
            disabled={scanStatus.scanning}
            onClick={onRescan}
            title="Scan folders for new or updated music"
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-200/80 dark:bg-white/[0.07] text-slate-700 dark:text-slate-200 hover:bg-slate-300/80 dark:hover:bg-white/[0.12] disabled:opacity-45 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanStatus.scanning ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>
    </aside>
  );
};
