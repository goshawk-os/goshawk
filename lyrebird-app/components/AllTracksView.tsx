import React, { useState } from 'react';
import { Edit3, FolderOpen, ListPlus, Play, Plus, Shuffle, Trash2 } from 'lucide-react';
import type { Playlist, Track } from '../types';
import { formatDuration } from '../api';
import { AlbumArt } from './AlbumArt';
import { LoveButton, RatingStars } from './RatingStars';

interface AllTracksViewProps {
  title: string;
  subtitle?: string;
  tracks: Track[];
  total: number;
  loading: boolean;
  sort: string;
  onSortChange: (s: string) => void;
  hasMore: boolean;
  onLoadMore: () => void;
  currentTrackId: number | null;
  isPlaying: boolean;
  playlists: Playlist[];
  activePlaylistId?: number | null;
  onPlayTrack: (track: Track, list: Track[]) => void;
  onShuffleTracks: (tracks: Track[]) => void;
  onQueueTracks: (tracks: Track[], next?: boolean) => void;
  onRateTrack: (trackId: number, rating: number) => void;
  onLoveTrack: (trackId: number, loved: boolean) => void;
  onEditTrack: (track: Track) => void;
  onAddToPlaylist: (playlistId: number, trackIds: number[]) => void;
  onRemoveFromPlaylist?: (playlistId: number, trackId: number) => void;
  onRevealTrack: (trackId: number) => void;
  onOpenAlbum: (albumKey: string) => void;
}

export const AllTracksView: React.FC<AllTracksViewProps> = ({
  title,
  subtitle,
  tracks,
  total,
  loading,
  sort,
  onSortChange,
  hasMore,
  onLoadMore,
  currentTrackId,
  isPlaying,
  playlists,
  activePlaylistId,
  onPlayTrack,
  onShuffleTracks,
  onQueueTracks,
  onRateTrack,
  onLoveTrack,
  onEditTrack,
  onAddToPlaylist,
  onRemoveFromPlaylist,
  onRevealTrack,
  onOpenAlbum,
}) => {
  const [playlistMenuId, setPlaylistMenuId] = useState<number | null>(null);

  return (
    <div className="h-full flex flex-col" onClick={() => setPlaylistMenuId(null)}>
      <div className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/70 dark:border-white/[0.06] shrink-0">
        <div className="flex items-baseline gap-3 min-w-0">
          <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white truncate">{title}</h1>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
            {total.toLocaleString()} {total === 1 ? 'track' : 'tracks'}
            {subtitle ? ` · ${subtitle}` : ''}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!activePlaylistId && (
            <select
              value={sort}
              onChange={(e) => onSortChange(e.target.value)}
              aria-label="Sort tracks"
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-[#151A25] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-amber-500"
            >
              <option value="album">Sort: Artist / Album</option>
              <option value="title">Sort: Title (A–Z)</option>
              <option value="artist">Sort: Artist (A–Z)</option>
              <option value="year_desc">Sort: Year (Newest)</option>
              <option value="recent">Sort: Recently Added</option>
              <option value="plays">Sort: Most Played</option>
              <option value="rating">Sort: Top Rated</option>
              <option value="duration">Sort: Longest</option>
            </select>
          )}
          <button
            type="button"
            disabled={tracks.length === 0}
            onClick={() => tracks[0] && onPlayTrack(tracks[0], tracks)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 disabled:opacity-45 transition-colors whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Play
          </button>
          <button
            type="button"
            disabled={tracks.length === 0}
            onClick={() => onShuffleTracks(tracks)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-200/80 dark:bg-white/[0.08] text-slate-900 dark:text-slate-100 hover:bg-slate-300/80 dark:hover:bg-white/[0.14] disabled:opacity-45 transition-colors whitespace-nowrap"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Shuffle
          </button>
        </div>
      </div>

      <div className="grid grid-cols-[44px_minmax(180px,2fr)_minmax(130px,1.2fr)_minmax(140px,1.3fr)_54px_96px_64px_56px_112px] items-center gap-3 px-6 py-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200/70 dark:border-white/[0.06] shrink-0">
        <span></span>
        <span>Title</span>
        <span>Artist</span>
        <span>Album</span>
        <span className="text-right">Year</span>
        <span>Rating</span>
        <span className="text-right">Format</span>
        <span className="text-right">Time</span>
        <span></span>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-1.5">
        {loading && tracks.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">Loading tracks...</div>
        ) : tracks.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">No tracks in this view yet.</div>
        ) : (
          <div className="divide-y divide-slate-200/40 dark:divide-white/[0.035]">
            {tracks.map((tr) => {
              const active = currentTrackId === tr.id;
              return (
                <div
                  key={tr.id}
                  onDoubleClick={() => onPlayTrack(tr, tracks)}
                  className={`group grid grid-cols-[44px_minmax(180px,2fr)_minmax(130px,1.2fr)_minmax(140px,1.3fr)_54px_96px_64px_56px_112px] items-center gap-3 px-2 py-1.5 rounded-lg text-[13px] cursor-pointer transition-colors ${
                    active
                      ? 'bg-amber-500/14 text-amber-700 dark:text-amber-300'
                      : 'hover:bg-slate-200/60 dark:hover:bg-white/[0.04] text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <button type="button" onClick={() => onPlayTrack(tr, tracks)} className="relative w-9 h-9 rounded overflow-hidden shrink-0">
                    <AlbumArt artHash={tr.art_hash} title={tr.album} sizeHint="sm" className="w-9 h-9" rounded="rounded" />
                    <span className={`absolute inset-0 bg-black/50 flex items-center justify-center text-white transition-opacity ${active && isPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                      <Play className="w-3.5 h-3.5 fill-current" />
                    </span>
                  </button>

                  <div className="font-medium truncate">{tr.title}</div>
                  <div className="text-slate-600 dark:text-slate-400 truncate text-xs">{tr.artist}</div>
                  <button type="button" onClick={(e) => { e.stopPropagation(); onOpenAlbum(tr.album_key); }} className="text-left text-slate-600 dark:text-slate-400 hover:text-amber-500 truncate text-xs">
                    {tr.album}
                  </button>
                  <div className="text-right text-xs tabular-nums text-slate-500 dark:text-slate-500">{tr.year || '—'}</div>
                  <RatingStars rating={tr.rating} onChange={(r) => onRateTrack(tr.id, r)} />
                  <div className="text-right text-[11px] font-mono-num text-slate-400 dark:text-slate-500">{tr.format}</div>
                  <div className="text-right text-xs font-mono-num text-slate-500 dark:text-slate-400">{formatDuration(tr.duration)}</div>

                  <div className="relative flex items-center justify-end gap-0.5 opacity-55 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                    <LoveButton loved={tr.loved} onToggle={() => onLoveTrack(tr.id, !tr.loved)} size="xs" />
                    <button type="button" title="Play Next" onClick={() => onQueueTracks([tr], true)} className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white">
                      <ListPlus className="w-3.5 h-3.5" />
                    </button>
                    {playlists.length > 0 && !activePlaylistId && (
                      <button type="button" title="Add to playlist" onClick={() => setPlaylistMenuId((cur) => (cur === tr.id ? null : tr.id))} className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white">
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {activePlaylistId && onRemoveFromPlaylist && (
                      <button type="button" title="Remove from playlist" onClick={() => onRemoveFromPlaylist(activePlaylistId, tr.id)} className="p-1 text-slate-400 hover:text-rose-500">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button type="button" title="Edit tags & artwork" onClick={() => onEditTrack(tr)} className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white">
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" title="Show in file manager" onClick={() => onRevealTrack(tr.id)} className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white">
                      <FolderOpen className="w-3.5 h-3.5" />
                    </button>

                    {playlistMenuId === tr.id && (
                      <div className="absolute right-0 top-7 w-44 py-1 rounded-lg bg-white dark:bg-[#171C28] border border-slate-200 dark:border-white/10 shadow-xl z-30">
                        {playlists.map((pl) => (
                          <button
                            key={pl.id}
                            type="button"
                            onClick={() => {
                              onAddToPlaylist(pl.id, [tr.id]);
                              setPlaylistMenuId(null);
                            }}
                            className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-amber-500/15 truncate"
                          >
                            {pl.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {hasMore && (
              <div className="py-4 text-center">
                <button
                  type="button"
                  onClick={onLoadMore}
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-slate-200/80 dark:bg-white/[0.08] text-slate-800 dark:text-slate-200 hover:bg-slate-300/80 dark:hover:bg-white/[0.14]"
                >
                  Load more tracks ({tracks.length.toLocaleString()} of {total.toLocaleString()})
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
