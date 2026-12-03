import React, { useState } from 'react';
import { Search, X } from 'lucide-react';
import { APP_CATALOG, type CCPageId, type WinId } from './types';

interface LaunchpadOverlayProps {
  isSimLight: boolean;
  installedAppImages: Array<{ name: string; file: string; icon?: string }>;
  installedAppIds: string[];
  onClose: () => void;
  onFocusWin: (id: WinId) => void;
  onNavigateCC: (page: CCPageId) => void;
  onShowToast: (msg: string) => void;
}

export const LaunchpadOverlay: React.FC<LaunchpadOverlayProps> = ({
  isSimLight,
  installedAppImages,
  installedAppIds,
  onClose,
  onFocusWin,
  onNavigateCC,
  onShowToast,
}) => {
  const [query, setQuery] = useState('');

  const items = [
    { id: 'dolphin', name: 'Files', icon: '/goshawk-preview/icons/dolphin.svg', run: () => onFocusWin('dolphin') },
    { id: 'aegis', name: 'Aegis', icon: '/goshawk-preview/icons/aegis.svg', run: () => onFocusWin('aegis') },
    { id: 'brave', name: 'Brave', icon: '/goshawk-preview/icons/brave.svg', run: () => onFocusWin('brave') },
    { id: 'condor', name: 'Condor', icon: '/goshawk-preview/icons/condor.svg', run: () => onFocusWin('condor') },
    { id: 'steam', name: 'Steam', icon: '/goshawk-preview/icons/steam.svg', run: () => onFocusWin('steam') },
    {
      id: 'settings',
      name: 'Settings',
      icon: '/goshawk-preview/icons/systemsettings.svg',
      run: () => {
        onFocusWin('control-centre');
        onNavigateCC('home');
      },
    },
    { id: 'kate', name: 'Kate', icon: '/goshawk-preview/icons/okular.svg', run: () => onFocusWin('wps') },
    { id: 'vlc', name: 'VLC', icon: '/goshawk-preview/icons/vlc.svg', run: () => onFocusWin('vlc') },
    { id: 'konsole', name: 'Konsole', icon: '/goshawk-preview/icons/konsole.svg', run: () => onFocusWin('konsole') },
    ...APP_CATALOG.filter((a) => installedAppIds.includes(a.id)).map((a) => ({
      id: a.id,
      name: a.name,
      icon: a.icon,
      run: () => onShowToast(`Launched ${a.name}`),
    })),
    ...installedAppImages.map((img) => ({
      id: img.file,
      name: img.name,
      icon: img.icon || '/goshawk-preview/icons/condor.svg',
      run: () => onShowToast(`Launched ${img.name}`),
    })),
  ].filter((a) => !query.trim() || a.name.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div
      onClick={onClose}
      className={`absolute inset-0 z-50 backdrop-blur-2xl flex flex-col items-center p-6 ${
        isSimLight ? 'bg-white/75 text-[#111827]' : 'bg-[#0B0F17]/82 text-white'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl flex flex-col items-center gap-6"
      >
        <div className="w-full flex items-center justify-between gap-3">
          <div className="w-8" />
          <div
            className={`w-72 flex items-center gap-2 px-3 py-1.5 rounded-full border ${
              isSimLight ? 'bg-white/80 border-black/15' : 'bg-white/10 border-white/15'
            }`}
          >
            <Search className="w-3.5 h-3.5 opacity-60" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Goshawk App Grid"
              className="w-full bg-transparent outline-none text-xs"
              autoFocus
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-current/10 cursor-pointer"
            aria-label="Close App Grid"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="w-full grid grid-cols-4 sm:grid-cols-5 gap-4">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                item.run();
                onClose();
              }}
              className="group flex flex-col items-center gap-2 p-2.5 rounded-2xl hover:bg-current/10 transition-all cursor-pointer"
            >
              <img
                src={item.icon}
                alt=""
                className="w-11 h-11 object-contain transition-transform duration-150 group-hover:scale-110 drop-shadow-lg"
              />
              <span className="text-[11px] font-medium text-center leading-tight line-clamp-2">
                {item.name}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
