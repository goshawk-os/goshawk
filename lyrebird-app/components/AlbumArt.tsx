import React, { useState } from 'react';
import { Disc3 } from 'lucide-react';
import { artUrl } from '../api';

const PALETTES = [
  ['#1E293B', '#0F172A', '#F59E0B'],
  ['#1E1B4B', '#0F172A', '#38BDF8'],
  ['#142823', '#0B1312', '#2DD4BF'],
  ['#2D1924', '#130D14', '#FB7185'],
  ['#292017', '#13100C', '#FBBF24'],
  ['#1A2433', '#0D131C', '#60A5FA'],
];

function hashSeed(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

interface AlbumArtProps {
  artHash: string | null | undefined;
  title: string;
  subtitle?: string;
  className?: string;
  sizeHint?: 'sm' | 'md' | 'lg' | 'xl';
  rounded?: string;
}

export const AlbumArt: React.FC<AlbumArtProps> = ({
  artHash,
  title,
  subtitle,
  className = '',
  sizeHint = 'md',
  rounded = 'rounded-lg',
}) => {
  const [failed, setFailed] = useState(false);
  const src = artHash && !failed ? artUrl(artHash) : null;
  const palette = PALETTES[hashSeed(`${title}:${subtitle || ''}`) % PALETTES.length];
  const initials = (title || 'LB')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <div
      className={`relative aspect-square overflow-hidden shrink-0 select-none bg-slate-900 ${rounded} ${className}`}
      style={!src ? { background: `radial-gradient(circle at 22% 18%, ${palette[0]} 0%, ${palette[1]} 100%)` } : undefined}
    >
      {src ? (
        <img
          src={src}
          alt={title}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center p-2 text-center">
          <Disc3
            className={
              sizeHint === 'sm' ? 'w-4 h-4 opacity-50' : sizeHint === 'xl' ? 'w-16 h-16 opacity-35' : 'w-8 h-8 opacity-40'
            }
            style={{ color: palette[2] }}
          />
          {sizeHint !== 'sm' && (
            <span
              className={`mt-1.5 font-semibold tracking-tight text-slate-200/85 line-clamp-1 ${
                sizeHint === 'xl' ? 'text-2xl' : sizeHint === 'lg' ? 'text-base' : 'text-xs'
              }`}
            >
              {initials}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

interface ArtMosaicProps {
  artHashes: string[];
  label: string;
  className?: string;
}

export const ArtMosaic: React.FC<ArtMosaicProps> = ({ artHashes, label, className = 'w-12 h-12' }) => {
  const unique = artHashes.filter(Boolean).slice(0, 4);
  if (unique.length === 0) {
    return <AlbumArt artHash={null} title={label} sizeHint="sm" className={className} rounded="rounded-md" />;
  }
  if (unique.length < 4) {
    return <AlbumArt artHash={unique[0]} title={label} sizeHint="sm" className={className} rounded="rounded-md" />;
  }
  return (
    <div className={`grid grid-cols-2 grid-rows-2 overflow-hidden rounded-md shrink-0 bg-slate-900 ${className}`}>
      {unique.map((h, i) => (
        <img
          key={`${h}-${i}`}
          src={artUrl(h) || ''}
          alt={label}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
      ))}
    </div>
  );
};
