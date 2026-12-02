import React from 'react';
import { RotateCcw, Sliders, X } from 'lucide-react';
import { DEFAULT_EQ_STATE, EQ_LABELS, EQ_PRESETS } from '../audioEngine';
import type { EqState } from '../types';

interface EqualizerModalProps {
  eq: EqState;
  onChange: (next: EqState) => void;
  onClose: () => void;
}

export const EqualizerModal: React.FC<EqualizerModalProps> = ({ eq, onChange, onClose }) => {
  const handlePreset = (name: string) => {
    const gains = EQ_PRESETS[name];
    if (!gains) return;
    onChange({ ...eq, enabled: true, preset: name, bands: [...gains] });
  };

  const handleBand = (idx: number, val: number) => {
    const nextBands = [...eq.bands];
    nextBands[idx] = val;
    onChange({ ...eq, enabled: true, preset: 'Custom', bands: nextBands });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div
        className="w-full max-w-2xl rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#141419] text-zinc-900 dark:text-zinc-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-white/8">
          <div className="flex items-center gap-3">
            <Sliders size={18} className="text-amber-500" />
            <div>
              <h2 className="text-base font-semibold tracking-tight">10-Band Audiophile Equalizer</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Real-time Web Audio biquad filter bank with preamp compensation
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/6 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onChange({ ...eq, enabled: !eq.enabled })}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  eq.enabled
                    ? 'bg-amber-500 text-zinc-950'
                    : 'bg-zinc-200 dark:bg-white/10 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {eq.enabled ? 'EQ Active' : 'EQ Bypassed'}
              </button>

              <select
                value={eq.preset}
                onChange={(e) => handlePreset(e.target.value)}
                aria-label="Equalizer Preset"
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-100 dark:bg-white/6 border border-zinc-200 dark:border-white/10 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-500"
              >
                {Object.keys(EQ_PRESETS).map((p) => (
                  <option key={p} value={p} className="bg-white dark:bg-[#18181E]">
                    {p}
                  </option>
                ))}
                {eq.preset === 'Custom' && (
                  <option value="Custom" className="bg-white dark:bg-[#18181E]">
                    Custom
                  </option>
                )}
              </select>
            </div>

            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_EQ_STATE, enabled: eq.enabled, crossfade: eq.crossfade })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/6 transition-colors cursor-pointer"
            >
              <RotateCcw size={13} />
              Reset Flat
            </button>
          </div>

          <div className="grid grid-cols-11 gap-2 pt-2">
            <div className="flex flex-col items-center gap-2 pr-2 border-r border-zinc-200 dark:border-white/10">
              <span className="font-mono-num text-[11px] text-amber-600 dark:text-amber-400">
                {eq.preamp > 0 ? `+${eq.preamp.toFixed(1)}` : eq.preamp.toFixed(1)}
              </span>
              <div className="h-44 flex items-center justify-center">
                <input
                  type="range"
                  min={-12}
                  max={12}
                  step={0.5}
                  value={eq.preamp}
                  onChange={(e) => onChange({ ...eq, preamp: parseFloat(e.target.value) })}
                  aria-label="Preamp dB"
                  className="lb-slider w-40 -rotate-90 bg-zinc-200 dark:bg-white/15 rounded-full"
                />
              </div>
              <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">Pre</span>
            </div>

            {EQ_LABELS.map((label, idx) => {
              const val = eq.bands[idx] ?? 0;
              return (
                <div key={label} className="flex flex-col items-center gap-2">
                  <span className="font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400">
                    {val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1)}
                  </span>
                  <div className="h-44 flex items-center justify-center">
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={0.5}
                      value={val}
                      onChange={(e) => handleBand(idx, parseFloat(e.target.value))}
                      aria-label={`${label} Hz`}
                      className="lb-slider w-40 -rotate-90 bg-zinc-200 dark:bg-white/15 rounded-full"
                    />
                  </div>
                  <span className="font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400">{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
