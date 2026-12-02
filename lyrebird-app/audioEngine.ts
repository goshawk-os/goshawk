import { artUrl } from './api';
import type { EqState, Track } from './types';

export const EQ_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const;

export const EQ_LABELS = ['32', '64', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'] as const;

export const EQ_PRESETS: Record<string, number[]> = {
  Flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  'Studio Warm': [2.5, 2.0, 1.5, 0.5, 0, -0.5, 0.5, 1.5, 2.0, 1.5],
  'Audiophile Reference': [0.5, 0.5, 0, 0, 0, 0, 0.5, 1.0, 1.0, 0.5],
  Acoustic: [2.0, 1.5, 1.0, 0.5, 1.0, 1.5, 2.0, 2.5, 2.0, 1.0],
  'Vocal Presence': [-1.5, -1.0, 0, 1.5, 3.0, 3.5, 2.5, 1.0, 0, -0.5],
  'Deep Bass': [5.5, 4.5, 3.0, 1.0, 0, 0, 0.5, 1.0, 1.5, 1.0],
  Electronic: [4.5, 3.5, 1.5, 0, -1.0, 0.5, 1.5, 3.0, 4.0, 3.5],
  'Late Night': [3.0, 2.0, 1.0, 0.5, 0, -0.5, -1.0, -1.5, -2.0, -2.5],
};

export const DEFAULT_EQ_STATE: EqState = {
  enabled: false,
  preset: 'Flat',
  preamp: 0,
  bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  crossfade: 0,
};

export class LyrebirdAudioGraph {
  private ctx: AudioContext | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private preampNode: GainNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private analyser: AnalyserNode | null = null;
  private attachedEl: HTMLAudioElement | null = null;

  attach(audioEl: HTMLAudioElement, initialEq: EqState): void {
    if (this.attachedEl === audioEl && this.ctx) {
      this.applyEq(initialEq);
      return;
    }
    this.attachedEl = audioEl;
    if (this.ctx) return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.source = this.ctx.createMediaElementSource(audioEl);
      this.preampNode = this.ctx.createGain();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.8;

      this.filters = EQ_FREQUENCIES.map((freq, idx) => {
        const f = this.ctx!.createBiquadFilter();
        f.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
        f.frequency.value = freq;
        f.Q.value = 1.4;
        f.gain.value = 0;
        return f;
      });

      this.source.connect(this.preampNode);
      let cursor: AudioNode = this.preampNode;
      for (const f of this.filters) {
        cursor.connect(f);
        cursor = f;
      }
      cursor.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
      this.applyEq(initialEq);
    } catch {
      // Fallback gracefully to direct HTMLAudioElement output
    }
  }

  resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  applyEq(eq: EqState): void {
    if (!this.ctx || !this.preampNode || this.filters.length === 0) return;
    const now = this.ctx.currentTime;
    const gainLinear = eq.enabled ? Math.pow(10, eq.preamp / 20) : 1;
    this.preampNode.gain.setTargetAtTime(gainLinear, now, 0.02);

    this.filters.forEach((f, idx) => {
      const db = eq.enabled ? eq.bands[idx] ?? 0 : 0;
      f.gain.setTargetAtTime(db, now, 0.02);
    });
  }

  getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }
}

const colorCache = new Map<string, string>();
const DEFAULT_AMBIENT_RGB = '217, 119, 6';

export function extractAmbientColor(artHash?: string | null): Promise<string> {
  if (!artHash) return Promise.resolve(DEFAULT_AMBIENT_RGB);
  const cached = colorCache.get(artHash);
  if (cached) return Promise.resolve(cached);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 24;
        canvas.height = 24;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(DEFAULT_AMBIENT_RGB);
          return;
        }
        ctx.drawImage(img, 0, 0, 24, 24);
        const data = ctx.getImageData(0, 0, 24, 24).data;
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let weightSum = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const sat = max === 0 ? 0 : (max - min) / max;
          const lum = (max + min) / 510;
          if (lum < 0.08 || lum > 0.94) continue;
          const w = 0.25 + sat * 2.2;
          rSum += r * w;
          gSum += g * w;
          bSum += b * w;
          weightSum += w;
        }

        if (weightSum <= 0) {
          resolve(DEFAULT_AMBIENT_RGB);
          return;
        }
        const rgb = `${Math.round(rSum / weightSum)}, ${Math.round(gSum / weightSum)}, ${Math.round(bSum / weightSum)}`;
        colorCache.set(artHash, rgb);
        resolve(rgb);
      } catch {
        resolve(DEFAULT_AMBIENT_RGB);
      }
    };
    img.onerror = () => resolve(DEFAULT_AMBIENT_RGB);
    img.src = artUrl(artHash);
  });
}

export function updateMediaSession(
  track: Track | null,
  isPlaying: boolean,
  handlers: {
    onPlay: () => void;
    onPause: () => void;
    onPrev: () => void;
    onNext: () => void;
    onSeek: (time: number) => void;
  }
): void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  const ms = navigator.mediaSession;
  if (!track) {
    ms.metadata = null;
    ms.playbackState = 'none';
    return;
  }

  const cover = track.art_hash ? `${window.location.origin}${artUrl(track.art_hash)}` : '';
  try {
    ms.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      album: track.album,
      artwork: cover ? [{ src: cover, sizes: '512x512' }] : [],
    });
    ms.playbackState = isPlaying ? 'playing' : 'paused';
    ms.setActionHandler('play', handlers.onPlay);
    ms.setActionHandler('pause', handlers.onPause);
    ms.setActionHandler('previoustrack', handlers.onPrev);
    ms.setActionHandler('nexttrack', handlers.onNext);
    ms.setActionHandler('seekto', (details) => {
      if (typeof details.seekTime === 'number') handlers.onSeek(details.seekTime);
    });
  } catch {
    // Ignore unsupported media session actions
  }
}
