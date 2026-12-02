import React from 'react';
import { Heart, Star } from 'lucide-react';

interface RatingStarsProps {
  rating: number;
  onChange: (next: number) => void;
  size?: 'xs' | 'sm';
}

export const RatingStars: React.FC<RatingStarsProps> = ({ rating, onChange, size = 'xs' }) => {
  const iconCls = size === 'sm' ? 'w-3.5 h-3.5' : 'w-3 h-3';
  return (
    <div className="inline-flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
      {[1, 2, 3, 4, 5].map((star) => {
        const active = star <= rating;
        return (
          <button
            key={star}
            type="button"
            title={`Rate ${star} star${star > 1 ? 's' : ''}`}
            onClick={() => onChange(rating === star ? 0 : star)}
            className={`p-0.5 rounded transition-colors ${
              active ? 'text-amber-400 hover:text-amber-300' : 'text-slate-400/35 dark:text-slate-600 hover:text-amber-400/80'
            }`}
          >
            <Star className={iconCls} fill={active ? 'currentColor' : 'none'} />
          </button>
        );
      })}
    </div>
  );
};

interface LoveButtonProps {
  loved: boolean;
  onToggle: () => void;
  size?: 'xs' | 'sm' | 'md';
}

export const LoveButton: React.FC<LoveButtonProps> = ({ loved, onToggle, size = 'sm' }) => {
  const iconCls = size === 'md' ? 'w-4 h-4' : size === 'sm' ? 'w-3.5 h-3.5' : 'w-3 h-3';
  return (
    <button
      type="button"
      title={loved ? 'Remove from Loved' : 'Love track'}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={`p-1.5 rounded-md transition-colors ${
        loved ? 'text-rose-500 hover:text-rose-400' : 'text-slate-400 hover:text-rose-400 dark:text-slate-500 dark:hover:text-rose-400'
      }`}
    >
      <Heart className={iconCls} fill={loved ? 'currentColor' : 'none'} />
    </button>
  );
};
