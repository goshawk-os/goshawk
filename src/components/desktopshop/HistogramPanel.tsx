import React, { useEffect, useRef } from 'react';
import { StudioThemeMode } from './themeTokens';

interface HistogramPanelProps {
  data: { r: number[]; g: number[]; b: number[]; l: number[] } | null;
  theme: StudioThemeMode;
}

export const HistogramPanel: React.FC<HistogramPanelProps> = ({ data, theme }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !data) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const bg =
      theme === 'light'
        ? '#F1F5F9'
        : theme === 'passive'
        ? '#CAD8EE'
        : '#070C17';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle quarter grid lines
    ctx.strokeStyle =
      theme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.1)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      const gx = (w / 4) * i;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }

    const maxVal = Math.max(
      1,
      ...data.r,
      ...data.g,
      ...data.b,
      ...data.l
    );

    const drawChannel = (bins: number[], fill: string, stroke: string) => {
      const step = w / (bins.length - 1);
      ctx.beginPath();
      ctx.moveTo(0, h);
      bins.forEach((v, idx) => {
        const norm = Math.pow(v / maxVal, 0.72);
        const y = h - norm * (h - 6);
        ctx.lineTo(idx * step, y);
      });
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    };

    drawChannel(
      data.l,
      theme === 'dark' ? 'rgba(226, 232, 240, 0.20)' : 'rgba(30, 41, 59, 0.16)',
      theme === 'dark' ? 'rgba(226, 232, 240, 0.45)' : 'rgba(30, 41, 59, 0.45)'
    );
    drawChannel(data.r, 'rgba(239, 68, 68, 0.22)', 'rgba(239, 68, 68, 0.75)');
    drawChannel(data.g, 'rgba(16, 185, 129, 0.22)', 'rgba(16, 185, 129, 0.75)');
    drawChannel(data.b, 'rgba(59, 130, 246, 0.24)', 'rgba(59, 130, 246, 0.85)');
  }, [data, theme]);

  return (
    <canvas
      ref={canvasRef}
      width={248}
      height={88}
      className="w-full h-[88px] rounded-[6px] block"
    />
  );
};
