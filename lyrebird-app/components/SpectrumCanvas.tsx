import React, { useEffect, useRef } from 'react';

interface SpectrumCanvasProps {
  analyser: AnalyserNode | null;
  isPlaying: boolean;
  accentRgb?: string;
  height?: number;
  bars?: number;
  className?: string;
}

export const SpectrumCanvas: React.FC<SpectrumCanvasProps> = ({
  analyser,
  isPlaying,
  accentRgb = '245, 158, 11',
  height = 48,
  bars = 36,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const data = analyser ? new Uint8Array(analyser.frequencyBinCount) : new Uint8Array(64);
    const smoothed = new Float32Array(bars);

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 260;
      const h = height;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      if (analyser && isPlaying) analyser.getByteFrequencyData(data);
      else data.fill(0);

      const gap = 3;
      const barW = Math.max(2, (w - gap * (bars - 1)) / bars);
      const usableBins = Math.min(data.length, 68);

      for (let i = 0; i < bars; i++) {
        const binIdx = Math.min(usableBins - 1, Math.floor((i / bars) * usableBins));
        const target = isPlaying ? data[binIdx] / 255 : 0.04;
        smoothed[i] = smoothed[i] * 0.72 + target * 0.28;
        const barH = Math.max(2, smoothed[i] * (h - 2));
        const x = i * (barW + gap);
        const y = h - barH;
        const alpha = 0.28 + smoothed[i] * 0.72;
        ctx.fillStyle = `rgba(${accentRgb}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, Math.min(3, barW / 2));
        ctx.fill();
      }
      ctx.restore();

      if (isPlaying || smoothed.some((v) => v > 0.05)) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [analyser, isPlaying, accentRgb, height, bars]);

  return <canvas ref={canvasRef} style={{ height }} className={`w-full block ${className}`} />;
};
