import React from 'react';
import {
  Maximize2,
  PanelRight,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatAudioSpec, formatDuration } from '../api';
import type { EqState, RepeatMode, Track } from '../types';
import { AlbumArt } from './AlbumArt';
import { LoveButton, RatingStars } from './RatingStars';

interface PlayerBarProps {
  track: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  eq: EqState;
  isTheater: boolean;
  inspectorOpen: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (seconds: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onOpenEq: () => void;
  onToggleTheater: () => void;
  onToggleInspector: () => void;
  onRateTrack: (trackId: number, rating: number) => void;
  onLoveTrack: (trackId: number, loved: boolean) => void;
  onArtistClick: (artist: string) => void;
  onAlbumClick: (albumKey: string) => void;
}

export const PlayerBar: React.FC<PlayerBarProps> = ({
  track,
  isPlaying,
  currentTime,
  duration,
  volume,
  muted,
  shuffle,
  repeat,
  eq,
  isTheater,
  inspectorOpen,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onOpenEq,
  onToggleTheater,
  onToggleInspector,
  onRateTrack,
  onLoveTrack,
  onArtistClick,
  onAlbumClick,
}) => {
  const safeDuration = duration > 0 ? duration : track?.duration || 0;
  const pct = safeDuration > 0 ? Math.min(100, (currentTime / safeDuration) * 100) : 0;

  return (
    <footer className="h-[82px] shrink-0 border-t border-zinc-200 dark:border-white/10 bg-white/95 dark:bg-[#0E0E13]/98 backdrop-blur-md px-4 flex items-center justify-between gap-4 z-30">
      {/* Left: Now Playing Cover + Title + Artist/Album */}
      <div className="flex items-center gap-3.5 min-w-0 w-[29%] max-w-[370px]">
        {track ? (
          <>
            <button
              type="button"
              onClick={onToggleTheater}
              title={isTheater ? 'Exit Theater Mode' : 'Open Theater Mode (T)'}
              className="group relative shrink-0 cursor-pointer"
            >
              <AlbumArt
                artHash={track.art_hash}
                title={track.album}
                subtitle={track.album_artist}
                sizeHint="sm"
                rounded="rounded-md"
                className="w-[54px] h-[54px] shadow-md"
              />
              <span className="absolute inset-0 rounded-md bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                <Maximize2 size={14} />
              </span>
            </button>

            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[13px] font-semibold text-zinc-900 dark:text-white truncate">
                  {track.title}
                </span>
                <LoveButton
                  loved={track.loved}
                  onToggle={() => onLoveTrack(track.id, !track.loved)}
                  size="sm"
                />
              </div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                <button
                  type="button"
                  onClick={() => onArtistClick(track.album_artist || track.artist)}
                  className="hover:text-zinc-900 dark:hover:text-white hover:underline cursor-pointer"
                >
                  {track.artist}
                </button>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onAlbumClick(track.album_key)}
                  className="hover:text-zinc-900 dark:hover:text-white hover:underline cursor-pointer"
                >
                  {track.album}
                </button>
              </div>
              <div className="hidden sm:flex items-center gap-2 pt-0.5">
                <RatingStars rating={track.rating} onChange={(r) => onRateTrack(track.id, r)} size="xs" />
                <span className="font-mono-num text-[10px] text-zinc-400 dark:text-zinc-500 truncate">
                  {formatAudioSpec(track)}
                </span>
              </div>
            </div>
          </>
        ) : (
          <div className="text-xs text-zinc-400 dark:text-zinc-500 pl-1">
            Select any track or album to begin listening
          </div>
        )}
      </div>

      {/* Center: Transport Controls + Scrubber */}
      <div className="flex-1 max-w-xl flex flex-col items-center gap-1.5 min-w-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleShuffle}
            title="Shuffle (S)"
            aria-label="Toggle Shuffle"
            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
              shuffle
                ? 'text-amber-500 dark:text-amber-400'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <Shuffle size={15} />
          </button>

          <button
            type="button"
            onClick={onPrev}
            disabled={!track}
            title="Previous Track (Ctrl+Left)"
            aria-label="Previous Track"
            className="p-1.5 rounded-md text-zinc-700 dark:text-zinc-200 hover:text-zinc-950 dark:hover:text-white disabled:opacity-35 transition-colors cursor-pointer"
          >
            <SkipBack size={18} className="fill-current" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!track}
            title="Play / Pause (Space)"
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-10 h-10 rounded-full bg-amber-500 hover:bg-amber-400 text-zinc-950 flex items-center justify-center shadow-md transition-transform duration-150 hover:scale-105 disabled:opacity-35 cursor-pointer"
          >
            {isPlaying ? <Pause size={18} className="fill-current" /> : <Play size={18} className="fill-current ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={onNext}
            disabled={!track}
            title="Next Track (Ctrl+Right)"
            aria-label="Next Track"
            className="p-1.5 rounded-md text-zinc-700 dark:text-zinc-200 hover:text-zinc-950 dark:hover:text-white disabled:opacity-35 transition-colors cursor-pointer"
          >
            <SkipForward size={18} className="fill-current" />
          </button>

          <button
            type="button"
            onClick={onCycleRepeat}
            title={`Repeat: ${repeat} (R)`}
            aria-label="Cycle Repeat Mode"
            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
              repeat !== 'off'
                ? 'text-amber-500 dark:text-amber-400'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            {repeat === 'one' ? <Repeat1 size={15} /> : <Repeat size={15} />}
          </button>
        </div>

        {/* Progress Scrubber */}
        <div className="w-full flex items-center gap-2.5">
          <span className="font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400 w-10 text-right shrink-0">
            {formatDuration(currentTime)}
          </span>
          <div className="relative flex-1 h-4 flex items-center">
            <div className="w-full h-1 rounded-full bg-zinc-200 dark:bg-white/12 overflow-hidden pointer-events-none">
              <div className="h-full bg-amber-500 rounded-full" style={{ width: `${pct}%` }} />
            </div>
            <input
              type="range"
              min={0}
              max={safeDuration || 1}
              step={0.25}
              value={Math.min(currentTime, safeDuration || 1)}
              disabled={!track}
              onChange={(e) => onSeek(parseFloat(e.target.value))}
              aria-label="Seek track position"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-default"
            />
          </div>
          <span className="font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400 w-10 shrink-0">
            {formatDuration(safeDuration)}
          </span>
        </div>
      </div>

      {/* Right: EQ, Theater, Inspector Drawer, Volume */}
      <div className="flex items-center justify-end gap-2 w-[26%] max-w-[300px] shrink-0">
        <button
          type="button"
          onClick={onOpenEq}
          title={eq.enabled ? `Equalizer (${eq.preset})` : 'Equalizer (Off)'}
          className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
            eq.enabled
              ? 'bg-amber-500/18 text-amber-600 dark:text-amber-300'
              : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/8'
          }`}
        >
          <Sliders size={14} />
          <span className="hidden xl:inline">EQ</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheater}
          title="Theater Showcase Mode (T)"
          aria-label="Toggle Theater Mode"
          className={`p-1.5 rounded-md transition-colors cursor-pointer ${
            isTheater
              ? 'bg-amber-500/18 text-amber-600 dark:text-amber-300'
              : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/8'
          }`}
        >
          <Maximize2 size={15} />
        </button>

        <button
          type="button"
          onClick={onToggleInspector}
          title="Toggle Now Playing, Queue & Lyrics Panel"
          aria-label="Toggle Inspector Panel"
          className={`p-1.5 rounded-md transition-colors cursor-pointer ${
            inspectorOpen
              ? 'bg-amber-500/18 text-amber-600 dark:text-amber-300'
              : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/8'
          }`}
        >
          <PanelRight size={15} />
        </button>

        <div className="hidden sm:flex items-center gap-2 pl-1">
          <button
            type="button"
            onClick={onToggleMute}
            title="Mute (M)"
            aria-label={muted || volume === 0 ? 'Unmute' : 'Mute'}
            className="p-1.5 rounded-md text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
          >
            {muted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          {(() => {
            const effectiveVol = muted ? 0 : volume;
            const volPct = Math.round(Math.max(0, Math.min(1, effectiveVol)) * 100);
            return (
              <div
                className="relative w-24 h-5 flex items-center"
                title={`Volume: ${volPct}%`}
              >
                <div className="w-full h-1.5 rounded-full bg-zinc-300 dark:bg-white/20 overflow-hidden pointer-events-none">
                  <div
                    className="h-full bg-amber-500 rounded-full transition-[width] duration-75"
                    style={{ width: `${volPct}%` }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={effectiveVol}
                  onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                  aria-label="Volume"
                  className="lb-slider lb-slider-overlay absolute inset-0 w-full h-full"
                />
              </div>
            );
          })()}
        </div>
      </div>
    </footer>
  );
};
