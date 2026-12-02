import React, { useState } from 'react';
import {
  Terminal,
  Gamepad2,
  Palette,
  Globe,
  Play,
  FileText,
  Cpu,
  MessageSquare,
  Box,
} from 'lucide-react';
import type { ThumbMotif } from '../types';

interface AppThumbnailProps {
  name: string;
  accent: string;
  motif: ThumbMotif;
  iconUrl: string | null;
  thumbUrl: string | null;
  compact?: boolean;
  className?: string;
}

function getInitials(name: string): string {
  const parts = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'A';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

const MotifIcon: React.FC<{ motif: ThumbMotif; className?: string }> = ({ motif, className }) => {
  switch (motif) {
    case 'chat':
      return <MessageSquare className={className} />;
    case 'media':
      return <Play className={className} />;
    case 'gaming':
      return <Gamepad2 className={className} />;
    case 'creative':
      return <Palette className={className} />;
    case 'code':
      return <Terminal className={className} />;
    case 'browser':
      return <Globe className={className} />;
    case 'office':
      return <FileText className={className} />;
    case 'system':
      return <Cpu className={className} />;
    default:
      return <Box className={className} />;
  }
};

/**
 * Miniature vector desktop UI preview artwork tailored to each app category.
 * Gives every app card an authentic software thumbnail even offline or for Arch/AppImage packages.
 */
const CategoryWireframePreview: React.FC<{ motif: ThumbMotif; accent: string }> = ({
  motif,
  accent,
}) => {
  return (
    <svg
      viewBox="0 0 320 200"
      className="w-full h-full object-cover select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`bg-${motif}-${accent.replace('#', '')}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.26" />
          <stop offset="55%" stopColor="#0F172A" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#0B0F17" stopOpacity="0.98" />
        </linearGradient>
      </defs>

      <rect width="320" height="200" fill={`url(#bg-${motif}-${accent.replace('#', '')})`} />

      {/* Subtle ambient glow */}
      <circle cx="268" cy="34" r="78" fill={accent} fillOpacity="0.16" />

      {/* Miniature desktop window frame */}
      <g transform="translate(22, 18)">
        <rect
          width="276"
          height="164"
          rx="10"
          fill="#0E1420"
          fillOpacity="0.92"
          stroke="#FFFFFF"
          strokeOpacity="0.1"
        />
        {/* Title bar */}
        <path
          d="M 10 0 H 266 A 10 10 0 0 1 276 10 V 22 H 0 V 10 A 10 10 0 0 1 10 0 Z"
          fill="#FFFFFF"
          fillOpacity="0.04"
        />
        <circle cx="14" cy="11" r="2.6" fill="#94A3B8" fillOpacity="0.45" />
        <circle cx="24" cy="11" r="2.6" fill="#94A3B8" fillOpacity="0.3" />
        <circle cx="34" cy="11" r="2.6" fill="#94A3B8" fillOpacity="0.2" />

        {motif === 'code' && (
          <g transform="translate(0, 22)">
            <rect x="0" y="0" width="52" height="142" fill="#FFFFFF" fillOpacity="0.025" />
            <rect x="10" y="12" width="28" height="4" rx="2" fill="#94A3B8" fillOpacity="0.35" />
            <rect x="10" y="24" width="32" height="4" rx="2" fill={accent} fillOpacity="0.7" />
            <rect x="10" y="36" width="24" height="4" rx="2" fill="#94A3B8" fillOpacity="0.28" />
            <rect x="10" y="48" width="30" height="4" rx="2" fill="#94A3B8" fillOpacity="0.25" />
            {/* Code lines */}
            <rect x="68" y="16" width="66" height="5" rx="2.5" fill={accent} fillOpacity="0.8" />
            <rect x="142" y="16" width="44" height="5" rx="2.5" fill="#E2E8F0" fillOpacity="0.35" />
            <rect x="82" y="30" width="110" height="5" rx="2.5" fill="#94A3B8" fillOpacity="0.32" />
            <rect x="82" y="44" width="84" height="5" rx="2.5" fill="#38BDF8" fillOpacity="0.55" />
            <rect x="82" y="58" width="132" height="5" rx="2.5" fill="#94A3B8" fillOpacity="0.25" />
            <rect x="68" y="74" width="54" height="5" rx="2.5" fill={accent} fillOpacity="0.65" />
            {/* Mini terminal strip */}
            <rect x="52" y="102" width="224" height="40" fill="#070B12" fillOpacity="0.8" />
            <rect x="66" y="114" width="96" height="4" rx="2" fill="#34D399" fillOpacity="0.65" />
            <rect x="66" y="124" width="138" height="4" rx="2" fill="#94A3B8" fillOpacity="0.3" />
          </g>
        )}

        {motif === 'gaming' && (
          <g transform="translate(0, 22)">
            <rect x="14" y="12" width="152" height="84" rx="7" fill={accent} fillOpacity="0.28" />
            <rect x="26" y="64" width="76" height="7" rx="3.5" fill="#FFFFFF" fillOpacity="0.82" />
            <rect x="26" y="77" width="48" height="5" rx="2.5" fill="#FFFFFF" fillOpacity="0.4" />
            <rect x="176" y="12" width="86" height="38" rx="6" fill="#FFFFFF" fillOpacity="0.06" />
            <rect x="176" y="58" width="86" height="38" rx="6" fill="#FFFFFF" fillOpacity="0.05" />
            <rect x="14" y="106" width="58" height="26" rx="5" fill="#FFFFFF" fillOpacity="0.06" />
            <rect x="80" y="106" width="58" height="26" rx="5" fill="#FFFFFF" fillOpacity="0.06" />
            <rect x="146" y="106" width="58" height="26" rx="5" fill="#FFFFFF" fillOpacity="0.06" />
            <rect x="212" y="106" width="50" height="26" rx="5" fill={accent} fillOpacity="0.55" />
          </g>
        )}

        {motif === 'creative' && (
          <g transform="translate(0, 22)">
            <rect x="0" y="0" width="32" height="142" fill="#FFFFFF" fillOpacity="0.03" />
            <rect x="10" y="14" width="12" height="12" rx="3" fill={accent} fillOpacity="0.8" />
            <rect x="10" y="34" width="12" height="12" rx="3" fill="#FFFFFF" fillOpacity="0.14" />
            <rect x="10" y="54" width="12" height="12" rx="3" fill="#FFFFFF" fillOpacity="0.14" />
            {/* Canvas */}
            <rect x="46" y="14" width="160" height="106" rx="6" fill="#151D2C" stroke="#FFFFFF" strokeOpacity="0.08" />
            <circle cx="110" cy="64" r="32" fill={accent} fillOpacity="0.5" />
            <rect x="116" y="48" width="56" height="44" rx="8" fill="#38BDF8" fillOpacity="0.35" />
            {/* Layers panel */}
            <rect x="218" y="0" width="58" height="142" fill="#FFFFFF" fillOpacity="0.025" />
            <rect x="226" y="16" width="42" height="12" rx="3" fill={accent} fillOpacity="0.4" />
            <rect x="226" y="34" width="42" height="12" rx="3" fill="#FFFFFF" fillOpacity="0.08" />
            <rect x="226" y="52" width="42" height="12" rx="3" fill="#FFFFFF" fillOpacity="0.06" />
          </g>
        )}

        {motif === 'media' && (
          <g transform="translate(0, 22)">
            <rect x="14" y="10" width="248" height="92" rx="6" fill="#070B12" stroke="#FFFFFF" strokeOpacity="0.08" />
            <circle cx="138" cy="56" r="20" fill={accent} fillOpacity="0.85" />
            <polygon points="133,47 133,65 148,56" fill="#FFFFFF" />
            {/* Scrubber & waveform */}
            <rect x="14" y="114" width="248" height="5" rx="2.5" fill="#FFFFFF" fillOpacity="0.12" />
            <rect x="14" y="114" width="144" height="5" rx="2.5" fill={accent} />
            <rect x="14" y="126" width="42" height="5" rx="2.5" fill="#94A3B8" fillOpacity="0.35" />
            <rect x="214" y="126" width="48" height="5" rx="2.5" fill="#94A3B8" fillOpacity="0.28" />
          </g>
        )}

        {motif === 'chat' && (
          <g transform="translate(0, 22)">
            <rect x="0" y="0" width="64" height="142" fill="#FFFFFF" fillOpacity="0.03" />
            <circle cx="18" cy="22" r="7" fill={accent} fillOpacity="0.8" />
            <rect x="30" y="19" width="24" height="5" rx="2.5" fill="#E2E8F0" fillOpacity="0.45" />
            <circle cx="18" cy="46" r="7" fill="#64748B" fillOpacity="0.5" />
            <rect x="30" y="43" width="22" height="5" rx="2.5" fill="#94A3B8" fillOpacity="0.3" />
            <circle cx="18" cy="70" r="7" fill="#64748B" fillOpacity="0.35" />
            <rect x="30" y="67" width="26" height="5" rx="2.5" fill="#94A3B8" fillOpacity="0.25" />
            {/* Chat bubbles */}
            <rect x="80" y="18" width="128" height="22" rx="7" fill="#FFFFFF" fillOpacity="0.08" />
            <rect x="128" y="48" width="132" height="22" rx="7" fill={accent} fillOpacity="0.55" />
            <rect x="80" y="78" width="146" height="22" rx="7" fill="#FFFFFF" fillOpacity="0.07" />
            <rect x="80" y="114" width="180" height="16" rx="6" fill="#FFFFFF" fillOpacity="0.05" stroke="#FFFFFF" strokeOpacity="0.08" />
          </g>
        )}

        {motif === 'browser' && (
          <g transform="translate(0, 22)">
            <rect x="14" y="8" width="248" height="16" rx="6" fill="#FFFFFF" fillOpacity="0.07" />
            <rect x="24" y="14" width="110" height="4" rx="2" fill="#94A3B8" fillOpacity="0.4" />
            <rect x="14" y="34" width="248" height="46" rx="7" fill={accent} fillOpacity="0.25" />
            <rect x="26" y="48" width="120" height="7" rx="3.5" fill="#FFFFFF" fillOpacity="0.7" />
            <rect x="26" y="61" width="84" height="5" rx="2.5" fill="#FFFFFF" fillOpacity="0.35" />
            <rect x="14" y="88" width="118" height="44" rx="6" fill="#FFFFFF" fillOpacity="0.05" />
            <rect x="144" y="88" width="118" height="44" rx="6" fill="#FFFFFF" fillOpacity="0.05" />
          </g>
        )}

        {motif === 'office' && (
          <g transform="translate(0, 22)">
            <rect x="0" y="0" width="276" height="18" fill="#FFFFFF" fillOpacity="0.04" />
            <rect x="14" y="6" width="24" height="5" rx="2" fill={accent} fillOpacity="0.85" />
            <rect x="46" y="6" width="22" height="5" rx="2" fill="#94A3B8" fillOpacity="0.35" />
            <rect x="76" y="6" width="28" height="5" rx="2" fill="#94A3B8" fillOpacity="0.35" />
            {/* Document sheet */}
            <rect x="52" y="28" width="172" height="106" rx="5" fill="#FFFFFF" fillOpacity="0.09" />
            <rect x="68" y="42" width="88" height="7" rx="3" fill={accent} fillOpacity="0.8" />
            <rect x="68" y="58" width="138" height="4.5" rx="2" fill="#E2E8F0" fillOpacity="0.35" />
            <rect x="68" y="69" width="128" height="4.5" rx="2" fill="#E2E8F0" fillOpacity="0.28" />
            <rect x="68" y="80" width="140" height="4.5" rx="2" fill="#E2E8F0" fillOpacity="0.28" />
            <rect x="68" y="96" width="94" height="4.5" rx="2" fill="#E2E8F0" fillOpacity="0.22" />
          </g>
        )}

        {(motif === 'system' || motif === 'utility') && (
          <g transform="translate(0, 22)">
            <rect x="14" y="14" width="118" height="54" rx="6" fill="#FFFFFF" fillOpacity="0.05" />
            <path
              d="M 24 54 L 46 44 L 66 48 L 88 28 L 118 36"
              fill="none"
              stroke={accent}
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect x="144" y="14" width="118" height="54" rx="6" fill="#FFFFFF" fillOpacity="0.05" />
            <rect x="156" y="28" width="64" height="6" rx="3" fill="#E2E8F0" fillOpacity="0.5" />
            <rect x="156" y="42" width="92" height="5" rx="2.5" fill={accent} fillOpacity="0.65" />
            <rect x="14" y="78" width="248" height="52" rx="6" fill="#FFFFFF" fillOpacity="0.04" />
            <rect x="26" y="92" width="88" height="5" rx="2.5" fill="#94A3B8" fillOpacity="0.4" />
            <rect x="26" y="106" width="188" height="6" rx="3" fill={accent} fillOpacity="0.45" />
          </g>
        )}
      </g>
    </svg>
  );
};

export const AppThumbnail: React.FC<AppThumbnailProps> = ({
  name,
  accent,
  motif,
  iconUrl,
  thumbUrl,
  compact = false,
  className = '',
}) => {
  const [thumbLoaded, setThumbLoaded] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [iconFailed, setIconFailed] = useState(false);

  if (compact) {
    return (
      <div
        className={`relative shrink-0 w-11 h-11 rounded-xl overflow-hidden flex items-center justify-center border border-black/10 dark:border-white/10 ${className}`}
        style={{
          background: `linear-gradient(135deg, ${accent}28, ${accent}52)`,
        }}
      >
        {iconUrl && !iconFailed ? (
          <img
            src={iconUrl}
            alt={name}
            loading="lazy"
            onError={() => setIconFailed(true)}
            className="w-7 h-7 object-contain"
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center text-white font-display font-bold text-xs tracking-tight"
            style={{ backgroundColor: accent }}
          >
            {getInitials(name)}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative w-full aspect-[16/10] overflow-hidden bg-[#0E1420] border-b border-slate-200/70 dark:border-white/[0.06] ${className}`}
    >
      {/* Crisp miniature category UI canvas (always ready — zero blank states) */}
      <CategoryWireframePreview motif={motif} accent={accent} />

      {/* Real cached Flathub screenshot thumbnail when available */}
      {thumbUrl && !thumbFailed && (
        <img
          src={thumbUrl}
          alt={`${name} preview`}
          loading="lazy"
          onLoad={() => setThumbLoaded(true)}
          onError={() => setThumbFailed(true)}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
            thumbLoaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      {/* Subtle bottom scrim for icon legibility */}
      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/70 via-black/25 to-transparent pointer-events-none" />

      {/* Floating crisp app icon tile */}
      <div className="absolute left-3.5 bottom-3 flex items-center gap-2.5">
        <div
          className="w-10 h-10 rounded-[11px] flex items-center justify-center overflow-hidden shadow-lg ring-1 ring-white/20 bg-[#121826]/95 backdrop-blur-sm"
          style={
            !iconUrl || iconFailed
              ? { background: `linear-gradient(135deg, ${accent}, #0F172A)` }
              : undefined
          }
        >
          {iconUrl && !iconFailed ? (
            <img
              src={iconUrl}
              alt={name}
              loading="lazy"
              onError={() => setIconFailed(true)}
              className="w-7 h-7 object-contain"
            />
          ) : (
            <MotifIcon motif={motif} className="w-5 h-5 text-white" />
          )}
        </div>
      </div>
    </div>
  );
};
