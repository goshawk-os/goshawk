import React, { useState } from 'react';
import { Minimize2, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward } from 'lucide-react';
import type { LyricsResult, RepeatMode, Track } from '../types';
import { formatAudioSpec, formatDuration } from '../api';
import { AlbumArt } from './AlbumArt';
import { LoveButton, RatingStars } from './RatingStars';
import { SpectrumCanvas } from './SpectrumCanvas';

interface TheaterOverlayProps {
  track: Track;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  ambientRgb: string;
  analyser: AnalyserNode | null;
  lyrics: LyricsResult;
  queue: Track[];
  queueIndex: number;
  shuffle: boolean;
  repeat: RepeatMode;
  onClose: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onRateTrack: (trackId: number, rating: number) => void;
  onLoveTrack: (trackId: number, loved: boolean) => void;
  onJumpQueue: (index: number) => void;
}

export const TheaterOverlay: React.FC<TheaterOverlayProps> = ({
  track,
  isPlaying,
  currentTime,
  duration,
  ambientRgb,
  analyser,
  lyrics,
  queue,
  queueIndex,
  shuffle,
  repeat,
  onClose,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onRateTrack,
  onLoveTrack,
  onJumpQueue,
}) => {
  const [sideTab, setSideTab] = useState<'queue' | 'lyrics'>(lyrics.synced.length > 0 || lyrics.plain ? 'lyrics' : 'queue');
  const safeDuration = duration > 0 ? duration : track.duration || 0;
  const pct = safeDuration > 0 ? Math.min(100, (currentTime / safeDuration) * 100) : 0;

  let activeSyncedIdx = -1;
  for (let i = 0; i < lyrics.synced.length; i++) {
    if (lyrics.synced[i].time <= currentTime + 0.15) activeSyncedIdx = i;
    else break;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col text-white overflow-hidden"
      style={{
        background: `radial-gradient(circle at 28% 42%, rgba(${ambientRgb}, 0.34) 0%, rgba(11, 14, 20, 0.96) 58%, #07090E 100%)`,
      }}
    >
      <div className="h-14 px-7 flex items-center justify-between shrink-0">
        <div className="text-xs font-medium text-white/60">
          Theater Mode · <span className="font-mono-num text-white/80">{formatAudioSpec(track)}</span>
        </div>
        <button type="button" onClick={onClose} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/18 text-white transition-colors">
          <Minimize2 className="w-3.5 h-3.5" />
          Exit Theater
        </button>
      </div>

      <div className="flex-1 min-h-0 px-10 pb-8 grid grid-cols-1 lg:grid-cols-[minmax(360px,520px)_1fr] gap-12 items-center max-w-[1280px] w-full mx-auto">
        <div className="flex flex-col items-center">
          <div className="w-full max-w-[440px] rounded-2xl overflow-hidden shadow-[0_32px_90px_rgba(0,0,0,0.65)] ring-1 ring-white/15">
            <AlbumArt artHash={track.art_hash} title={track.album} subtitle={track.album_artist} sizeHint="xl" rounded="rounded-none" className="w-full" />
          </div>
          <div className="w-full max-w-[440px] mt-5">
            <SpectrumCanvas analyser={analyser} isPlaying={isPlaying} accentRgb={ambientRgb} height={54} bars={48} />
          </div>
        </div>

        <div className="flex flex-col h-full max-h-[560px] justify-between min-h-0">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h1 className="text-3xl font-bold tracking-tight text-white leading-tight" style={{ textWrap: 'balance' }}>
                  {track.title}
                </h1>
                <div className="mt-1.5 text-lg font-medium text-amber-300 truncate">{track.artist}</div>
                <div className="mt-0.5 text-sm text-white/60 truncate">
                  {track.album}{track.year ? ` · ${track.year}` : ''}{track.genre ? ` · ${track.genre}` : ''}
                </div>
              </div>
              <LoveButton loved={track.loved} onToggle={() => onLoveTrack(track.id, !track.loved)} size="md" />
            </div>
            <RatingStars rating={track.rating} onChange={(r) => onRateTrack(track.id, r)} size="sm" />
          </div>

          <div className="my-5 flex-1 min-h-0 flex flex-col rounded-xl bg-white/[0.04] border border-white/[0.08] overflow-hidden">
            <div className="px-3 py-2 flex items-center gap-2 border-b border-white/[0.07]">
              <button type="button" onClick={() => setSideTab('lyrics')} className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${sideTab === 'lyrics' ? 'bg-white/15 text-white' : 'text-white/55 hover:text-white'}`}>
                Lyrics
              </button>
              <button type="button" onClick={() => setSideTab('queue')} className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${sideTab === 'queue' ? 'bg-white/15 text-white' : 'text-white/55 hover:text-white'}`}>
                Up Next ({Math.max(0, queue.length - queueIndex - 1)})
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {sideTab === 'lyrics' ? (
                lyrics.synced.length > 0 ? (
                  <div className="space-y-2.5">
                    {lyrics.synced.map((line, i) => (
                      <button
                        key={`${line.time}-${i}`}
                        type="button"
                        onClick={() => onSeek(line.time)}
                        className={`block text-left leading-relaxed transition-colors ${i === activeSyncedIdx ? 'text-lg font-semibold text-amber-300' : 'text-sm text-white/50 hover:text-white/85'}`}
                      >
                        {line.text || '♪'}
                      </button>
                    ))}
                  </div>
                ) : lyrics.plain ? (
                  <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-white/80">{lyrics.plain}</pre>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-white/45">No embedded or .lrc lyrics for this track.</div>
                )
              ) : (
                <div className="space-y-1">
                  {queue.slice(queueIndex + 1, queueIndex + 30).map((qTrack, rel) => {
                    const realIdx = queueIndex + 1 + rel;
                    return (
                      <button key={`${qTrack.id}-${realIdx}`} type="button" onClick={() => onJumpQueue(realIdx)} className="w-full flex items-center gap-3 p-1.5 rounded-lg hover:bg-white/[0.07] text-left transition-colors">
                        <AlbumArt artHash={qTrack.art_hash} title={qTrack.album} sizeHint="sm" className="w-9 h-9" />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium text-white truncate">{qTrack.title}</div>
                          <div className="text-[11px] text-white/55 truncate">{qTrack.artist}</div>
                        </div>
                        <span className="text-xs font-mono-num text-white/50">{formatDuration(qTrack.duration)}</span>
                      </button>
                    );
                  })}
                  {queue.length <= queueIndex + 1 && <div className="py-8 text-center text-xs text-white/45">End of queue.</div>}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="w-10 text-right text-xs font-mono-num text-white/65">{formatDuration(currentTime)}</span>
              <input
                type="range"
                min={0}
                max={safeDuration || 100}
                step={0.1}
                value={Math.min(currentTime, safeDuration || 100)}
                onChange={(e) => onSeek(Number(e.target.value))}
                className="lb-slider flex-1"
                style={{ background: `linear-gradient(to right, #f59e0b ${pct}%, rgba(255,255,255,0.22) ${pct}%)`, height: 5, borderRadius: 999 }}
              />
              <span className="w-10 text-left text-xs font-mono-num text-white/65">{formatDuration(safeDuration)}</span>
            </div>

            <div className="flex items-center justify-center gap-5">
              <button type="button" onClick={onToggleShuffle} className={`p-2 rounded-lg transition-colors ${shuffle ? 'text-amber-400 bg-white/10' : 'text-white/60 hover:text-white'}`}>
                <Shuffle className="w-4 h-4" />
              </button>
              <button type="button" onClick={onPrev} className="p-2 text-white/85 hover:text-white">
                <SkipBack className="w-5 h-5 fill-current" />
              </button>
              <button type="button" onClick={onTogglePlay} className="w-12 h-12 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center shadow-xl">
                {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
              </button>
              <button type="button" onClick={onNext} className="p-2 text-white/85 hover:text-white">
                <SkipForward className="w-5 h-5 fill-current" />
              </button>
              <button type="button" onClick={onCycleRepeat} className={`p-2 rounded-lg transition-colors ${repeat !== 'off' ? 'text-amber-400 bg-white/10' : 'text-white/60 hover:text-white'}`}>
                {repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
