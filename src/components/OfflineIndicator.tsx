import React from 'react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { WifiOff } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full bg-amber-500/95 border border-amber-400 px-3.5 py-1.5 text-xs font-bold text-white shadow-xl backdrop-blur-md animate-in slide-in-from-top-2 duration-200">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Viewing cached wallpapers</span>
      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
    </div>
  );
};
