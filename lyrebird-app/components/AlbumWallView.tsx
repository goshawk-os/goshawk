import React from 'react';
import { Edit3, Globe, ListPlus, Loader2, Play, Square } from 'lucide-react';
import type { AlbumSummary, AutoArtworkStatus } from '../types';
import { AlbumArt } from './AlbumArt';

interface AlbumWallViewProps {
  albums: AlbumSummary[];
  coverSize: number;
  onCoverSizeChange: (v: number) => void;
  sort: string;
  onSortChange: (v: string) => void;
  activeGenre: string;
  onClearGenre: () => void;
  missingArtCount: number;
  autoArtwork: AutoArtworkStatus;
  onStartAutoArtwork: () => void;
  onStopAutoArtwork: () => void;
  onSelectAlbum: (album: AlbumSummary) => void;
  onPlayAlbum: (album: AlbumSummary) => void;
  onQueueAlbum: (album: AlbumSummary) => void;
  onEditAlbum: (album: AlbumSummary, tab?: 'details' | 'artwork' | 'tracks') => void;
  onSelectArtist: (artist: string) => void;
}

export const AlbumWallView: React.FC<AlbumWallViewProps> = ({
  albums,
  coverSize,
  onCoverSizeChange,
  sort,
  onSortChange,
  activeGenre,
  onClearGenre,
  missingArtCount,
  autoArtwork,
  onStartAutoArtwork,
  onStopAutoArtwork,
  onSelectAlbum,
  onPlayAlbum,
  onQueueAlbum,
  onEditAlbum,
  onSelectArtist,
}) => {
  return (
    <div className="h-full flex flex-col">
      <div className="px-6 py-3 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/70 dark:border-white/[0.06] shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            {activeGenre ? `${activeGenre} Albums` : 'Album Wall'}
          </h1>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
            {albums.length.toLocaleString()} {albums.length === 1 ? 'album' : 'albums'}
          </span>
          {activeGenre && (
            <button type="button" onClick={onClearGenre} className="text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline whitespace-nowrap">
              Clear genre filter
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {autoArtwork.running ? (
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-medium">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span className="font-mono-num whitespace-nowrap">
                Art {autoArtwork.processed_albums}/{autoArtwork.total_albums} ({autoArtwork.found} found)
              </span>
              <button
                type="button"
                onClick={onStopAutoArtwork}
                title="Stop fetching missing artwork"
                className="p-0.5 rounded hover:bg-amber-500/20 cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
              </button>
            </div>
          ) : missingArtCount > 0 ? (
            <button
              type="button"
              onClick={onStartAutoArtwork}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              Find Missing Art ({missingArtCount})
            </button>
          ) : null}

          <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="whitespace-nowrap">Cover Size</span>
            <input
              type="range"
              min={136}
              max={260}
              step={8}
              value={coverSize}
              onChange={(e) => onCoverSizeChange(Number(e.target.value))}
              className="lb-slider w-24 accent-amber-500"
              style={{
                background: `linear-gradient(to right, #f59e0b ${((coverSize - 136) / 124) * 100}%, rgba(148,163,184,0.28) 0%)`,
                height: 4,
                borderRadius: 999,
              }}
            />
          </label>

          <select
            value={sort}
            onChange={(e) => onSortChange(e.target.value)}
            aria-label="Sort albums"
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-[#151A25] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-amber-500"
          >
            <option value="artist">Sort: Album Artist</option>
            <option value="album">Sort: Album Title</option>
            <option value="year_desc">Sort: Year (Newest)</option>
            <option value="year_asc">Sort: Year (Oldest)</option>
            <option value="recent">Sort: Recently Added</option>
            <option value="plays">Sort: Most Played</option>
            <option value="rating">Sort: Highest Rated</option>
          </select>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5">
        {albums.length === 0 ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
            No matching albums found.
          </div>
        ) : (
          <div className="grid gap-5" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${coverSize}px, 1fr))` }}>
            {albums.map((alb) => (
              <div key={alb.album_key} onClick={() => onSelectAlbum(alb)} className="group cursor-pointer flex flex-col">
                <div className="relative rounded-xl overflow-hidden shadow-md ring-1 ring-black/5 dark:ring-white/[0.08] transition-transform duration-200 ease-out group-hover:-translate-y-1">
                  <AlbumArt
                    artHash={alb.art_hash}
                    title={alb.album}
                    subtitle={alb.album_artist}
                    sizeHint={coverSize >= 200 ? 'lg' : 'md'}
                    rounded="rounded-none"
                    className="w-full"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex flex-col justify-between p-2.5">
                    <div className="flex justify-end">
                      <button
                        type="button"
                        title="Edit album tags & find cover art"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditAlbum(alb, alb.art_hash ? 'details' : 'artwork');
                        }}
                        className="w-8 h-8 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center backdrop-blur-md transition-transform hover:scale-105 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-end justify-between">
                      <button
                        type="button"
                        title="Add album to queue"
                        onClick={(e) => { e.stopPropagation(); onQueueAlbum(alb); }}
                        className="w-9 h-9 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center backdrop-blur-md transition-transform hover:scale-105 cursor-pointer"
                      >
                        <ListPlus className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        title="Play album"
                        onClick={(e) => { e.stopPropagation(); onPlayAlbum(alb); }}
                        className="w-10 h-10 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center shadow-lg transition-transform hover:scale-105 cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 min-w-0 px-0.5">
                  <div className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate leading-snug">
                    {alb.album}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-slate-500 dark:text-slate-400 truncate">
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onSelectArtist(alb.album_artist); }}
                      className="truncate hover:text-amber-600 dark:hover:text-amber-400 hover:underline text-left"
                    >
                      {alb.album_artist}
                    </button>
                    {alb.year && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums shrink-0">{alb.year}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
