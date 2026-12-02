import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Edit3, FolderOpen, Globe, ImagePlus, ListPlus, Play, Plus, Shuffle } from 'lucide-react';
import type { AlbumSummary, Playlist, Track } from '../types';
import { formatAudioSpec, formatDuration, formatTotalTime } from '../api';
import { extractAmbientColor } from '../audioEngine';
import { AlbumArt } from './AlbumArt';
import { LoveButton, RatingStars } from './RatingStars';

interface AlbumDetailHeroProps {
  album: AlbumSummary;
  tracks: Track[];
  currentTrackId: number | null;
  isPlaying: boolean;
  playlists: Playlist[];
  onBack: () => void;
  onPlayTrack: (track: Track, list: Track[]) => void;
  onShuffleAlbum: (tracks: Track[]) => void;
  onQueueTracks: (tracks: Track[], next?: boolean) => void;
  onRateTrack: (trackId: number, rating: number) => void;
  onLoveTrack: (trackId: number, loved: boolean) => void;
  onEditTrack: (track: Track) => void;
  onEditAlbum: (tab?: 'details' | 'artwork' | 'tracks') => void;
  onAddToPlaylist: (playlistId: number, trackIds: number[]) => void;
  onChangeAlbumArt: (albumKey: string, file: File) => void;
  onRevealTrack: (trackId: number) => void;
  onSelectArtist: (artist: string) => void;
}

export const AlbumDetailHero: React.FC<AlbumDetailHeroProps> = ({
  album,
  tracks,
  currentTrackId,
  isPlaying,
  playlists,
  onBack,
  onPlayTrack,
  onShuffleAlbum,
  onQueueTracks,
  onRateTrack,
  onLoveTrack,
  onEditTrack,
  onEditAlbum,
  onAddToPlaylist,
  onChangeAlbumArt,
  onRevealTrack,
  onSelectArtist,
}) => {
  const [ambientRgb, setAmbientRgb] = useState('217, 119, 6');
  const [playlistMenuFor, setPlaylistMenuFor] = useState<number | 'album' | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    extractAmbientColor(album.art_hash).then((rgb) => {
      if (active) setAmbientRgb(rgb);
    });
    return () => {
      active = false;
    };
  }, [album.art_hash]);

  const discNumbers = Array.from(new Set(tracks.map((t) => t.disc_num || 1))).sort((a, b) => a - b);
  const isMultiDisc = discNumbers.length > 1;
  const firstTrack = tracks[0];

  return (
    <div className="h-full overflow-y-auto" onClick={() => setPlaylistMenuFor(null)}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onChangeAlbumArt(album.album_key, f);
          e.target.value = '';
        }}
      />

      <div
        className="relative px-8 pt-6 pb-8 border-b border-slate-200/70 dark:border-white/[0.06]"
        style={{
          background: `linear-gradient(180deg, rgba(${ambientRgb}, 0.22) 0%, rgba(${ambientRgb}, 0.04) 68%, transparent 100%)`,
        }}
      >
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white mb-5 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Albums
        </button>

        <div className="flex flex-col md:flex-row items-start md:items-end gap-7">
          <div className="relative group w-56 h-56 shrink-0">
            <AlbumArt
              artHash={album.art_hash}
              title={album.album}
              subtitle={album.album_artist}
              sizeHint="xl"
              rounded="rounded-xl"
              className="w-56 h-56 shadow-2xl ring-1 ring-black/10 dark:ring-white/10"
            />
            <div className="absolute inset-x-2.5 bottom-2.5 opacity-0 group-hover:opacity-100 flex items-center justify-between gap-1.5 transition-opacity">
              <button
                type="button"
                onClick={() => onEditAlbum('artwork')}
                title="Search high-res cover art online"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-amber-500/95 text-slate-950 hover:bg-amber-400 backdrop-blur-md cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5" />
                Find Art
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Upload local cover image"
                className="inline-flex items-center justify-center p-1.5 rounded-lg text-xs font-medium bg-black/75 text-white hover:bg-black/90 backdrop-blur-md cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-3">
            <div className="space-y-1">
              <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white leading-tight" style={{ textWrap: 'balance' }}>
                {album.album}
              </h1>
              <button
                type="button"
                onClick={() => onSelectArtist(album.album_artist)}
                className="text-base font-medium text-amber-600 dark:text-amber-400 hover:underline text-left"
              >
                {album.album_artist}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
              {album.year && (
                <>
                  <span>{album.year}</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              {album.genre && (
                <>
                  <span>{album.genre}</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>{tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}</span>
              <span aria-hidden="true">·</span>
              <span>{formatTotalTime(album.total_duration)}</span>
              {firstTrack && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num text-slate-700 dark:text-slate-300">{formatAudioSpec(firstTrack)}</span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => tracks[0] && onPlayTrack(tracks[0], tracks)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                Play Album
              </button>
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => onShuffleAlbum(tracks)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-slate-200/80 dark:bg-white/[0.08] text-slate-900 dark:text-slate-100 hover:bg-slate-300/80 dark:hover:bg-white/[0.14] transition-colors whitespace-nowrap"
              >
                <Shuffle className="w-4 h-4" />
                Shuffle
              </button>
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => onQueueTracks(tracks, true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-slate-200/80 dark:bg-white/[0.08] text-slate-900 dark:text-slate-100 hover:bg-slate-300/80 dark:hover:bg-white/[0.14] transition-colors whitespace-nowrap"
              >
                <ListPlus className="w-4 h-4" />
                Play Next
              </button>

              {playlists.length > 0 && (
                <div className="relative" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => setPlaylistMenuFor((cur) => (cur === 'album' ? null : 'album'))}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-sm font-medium bg-slate-200/80 dark:bg-white/[0.08] text-slate-900 dark:text-slate-100 hover:bg-slate-300/80 dark:hover:bg-white/[0.14] transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    Playlist
                  </button>
                  {playlistMenuFor === 'album' && (
                    <div className="absolute left-0 mt-1.5 w-48 py-1 rounded-lg bg-white dark:bg-[#171C28] border border-slate-200 dark:border-white/10 shadow-xl z-30">
                      {playlists.map((pl) => (
                        <button
                          key={pl.id}
                          type="button"
                          onClick={() => {
                            onAddToPlaylist(pl.id, tracks.map((t) => t.id));
                            setPlaylistMenuFor(null);
                          }}
                          className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-amber-500/15 truncate"
                        >
                          {pl.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => onEditAlbum('details')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-sm font-medium bg-slate-200/80 dark:bg-white/[0.08] text-slate-900 dark:text-slate-100 hover:bg-slate-300/80 dark:hover:bg-white/[0.14] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                Edit Album
              </button>
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => onEditAlbum('artwork')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-sm font-medium bg-slate-200/80 dark:bg-white/[0.08] text-slate-900 dark:text-slate-100 hover:bg-slate-300/80 dark:hover:bg-white/[0.14] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Globe className="w-4 h-4 text-amber-500" />
                Find Artwork
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="px-6 py-4">
        {discNumbers.map((disc) => {
          const discTracks = tracks.filter((t) => (t.disc_num || 1) === disc);
          return (
            <div key={disc} className="mb-5">
              {isMultiDisc && (
                <div className="px-3 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200/60 dark:border-white/[0.05] mb-1">
                  Disc {disc}
                </div>
              )}
              <div className="divide-y divide-slate-200/50 dark:divide-white/[0.04]">
                {discTracks.map((tr) => {
                  const active = currentTrackId === tr.id;
                  return (
                    <div
                      key={tr.id}
                      onDoubleClick={() => onPlayTrack(tr, tracks)}
                      className={`group grid grid-cols-[40px_1fr_110px_84px_64px_112px] items-center gap-3 px-3 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
                          : 'hover:bg-slate-200/60 dark:hover:bg-white/[0.04] text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onPlayTrack(tr, tracks)}
                        className="w-7 h-7 flex items-center justify-center rounded-md text-xs font-mono-num text-slate-500 dark:text-slate-400 group-hover:text-amber-500"
                      >
                        {active && isPlaying ? (
                          <span className="inline-flex items-end gap-0.5 h-3">
                            <span className="w-0.5 h-full bg-amber-500 lb-playing-bar" />
                            <span className="w-0.5 h-full bg-amber-500 lb-playing-bar" style={{ animationDelay: '0.2s' }} />
                            <span className="w-0.5 h-full bg-amber-500 lb-playing-bar" style={{ animationDelay: '0.4s' }} />
                          </span>
                        ) : (
                          <>
                            <span className="group-hover:hidden">{tr.track_num || '—'}</span>
                            <Play className="w-3.5 h-3.5 hidden group-hover:block fill-current" />
                          </>
                        )}
                      </button>

                      <div className="min-w-0">
                        <div className="font-medium truncate">{tr.title}</div>
                        {tr.artist !== album.album_artist && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{tr.artist}</div>
                        )}
                      </div>

                      <RatingStars rating={tr.rating} onChange={(r) => onRateTrack(tr.id, r)} />

                      <div className="text-right text-[11px] font-mono-num text-slate-400 dark:text-slate-500">
                        {tr.format}{tr.bitrate ? ` · ${tr.bitrate}` : ''}
                      </div>

                      <div className="text-right text-xs font-mono-num text-slate-500 dark:text-slate-400">
                        {formatDuration(tr.duration)}
                      </div>

                      <div className="flex items-center justify-end gap-0.5 opacity-60 group-hover:opacity-100 transition-opacity">
                        <LoveButton loved={tr.loved} onToggle={() => onLoveTrack(tr.id, !tr.loved)} size="xs" />
                        <button type="button" title="Add to Up Next" onClick={(e) => { e.stopPropagation(); onQueueTracks([tr], false); }} className="p-1.5 rounded text-slate-400 hover:text-slate-900 dark:hover:text-white">
                          <ListPlus className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" title="Edit tags & artwork" onClick={(e) => { e.stopPropagation(); onEditTrack(tr); }} className="p-1.5 rounded text-slate-400 hover:text-slate-900 dark:hover:text-white">
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" title="Show in file manager" onClick={(e) => { e.stopPropagation(); onRevealTrack(tr.id); }} className="p-1.5 rounded text-slate-400 hover:text-slate-900 dark:hover:text-white">
                          <FolderOpen className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
