import React from 'react';
import type { GenreSummary } from '../types';
import { ArtMosaic } from './AlbumArt';

interface GenresViewProps {
  genres: GenreSummary[];
  onSelectGenre: (genre: string) => void;
}

export const GenresView: React.FC<GenresViewProps> = ({ genres, onSelectGenre }) => {
  return (
    <div className="h-full flex flex-col">
      <div className="px-6 py-3.5 flex items-baseline gap-3 border-b border-slate-200/70 dark:border-white/[0.06] shrink-0">
        <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">Genres</h1>
        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">{genres.length} genres</span>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5">
        {genres.length === 0 ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-500">No genres indexed yet.</div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-5">
            {genres.map((g) => (
              <button
                key={g.name}
                type="button"
                onClick={() => onSelectGenre(g.name)}
                className="group text-left flex flex-col rounded-xl p-3 bg-slate-100/70 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] hover:border-amber-500/40 transition-all"
              >
                <ArtMosaic artHashes={g.art_hashes} label={g.name} className="w-full aspect-square rounded-lg shadow-sm" />
                <div className="mt-3 text-sm font-semibold text-slate-900 dark:text-white truncate">{g.name}</div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {g.album_count} {g.album_count === 1 ? 'album' : 'albums'} · {g.track_count} tracks
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
