import React from 'react';
import { Folder, Info, LayoutGrid, Palette, Power, RotateCcw, Settings, ShieldAlert } from 'lucide-react';
import type { CCPageId, DolphinFolder, SimTheme, WinId } from './types';

interface CoastSystemMenuProps {
  isSimLight: boolean;
  simTheme: SimTheme;
  recentWinIds: WinId[];
  winMeta: Record<WinId, { title: string; icon: string }>;
  onClose: () => void;
  onFocusWin: (id: WinId) => void;
  onNavigateCC: (page: CCPageId) => void;
  onOpenDolphinFolder: (folder: DolphinFolder) => void;
  onApplyTheme: (theme: SimTheme) => void;
  onOpenAppGrid: () => void;
  onOpenForceQuit: () => void;
  onResetSession: () => void;
  onShowToast: (msg: string) => void;
}

export const CoastSystemMenu: React.FC<CoastSystemMenuProps> = ({
  isSimLight,
  simTheme,
  recentWinIds,
  winMeta,
  onClose,
  onFocusWin,
  onNavigateCC,
  onOpenDolphinFolder,
  onApplyTheme,
  onOpenAppGrid,
  onOpenForceQuit,
  onResetSession,
  onShowToast,
}) => {
  const itemClass = `w-full px-3 py-1.5 rounded-[6px] flex items-center gap-2 text-left text-[12px] transition-colors cursor-pointer ${
    isSimLight ? 'hover:bg-[#0A84FF] hover:text-white' : 'hover:bg-[#0A84FF] hover:text-white'
  }`;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className={`absolute left-2 top-2 z-50 w-64 rounded-[12px] border p-1.5 backdrop-blur-2xl shadow-2xl text-xs ${
        isSimLight
          ? 'bg-[#ECEEF2]/95 border-black/14 text-[#111827]'
          : 'bg-[#191C24]/95 border-white/15 text-[#F1F5F9]'
      }`}
    >
      <div className="px-2.5 py-2 mb-1 rounded-[8px] bg-current/[0.05]">
        <div className="font-bold text-[12px]">Goshawk OS 1.0</div>
        <div className="text-[10px] opacity-65">KDE Plasma 6 · BORE + scx_lavd</div>
      </div>

      <button
        type="button"
        onClick={() => {
          onFocusWin('control-centre');
          onNavigateCC('about');
          onClose();
        }}
        className={itemClass}
      >
        <Info className="w-3.5 h-3.5" />
        <span>About This PC</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onFocusWin('control-centre');
          onNavigateCC('home');
          onClose();
        }}
        className={itemClass}
      >
        <Settings className="w-3.5 h-3.5" />
        <span>System Settings…</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onOpenAppGrid();
          onClose();
        }}
        className={itemClass}
      >
        <LayoutGrid className="w-3.5 h-3.5" />
        <span>Goshawk App Grid</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onOpenDolphinFolder('home');
          onClose();
        }}
        className={itemClass}
      >
        <Folder className="w-3.5 h-3.5" />
        <span>Open Home Folder</span>
      </button>

      <div className="my-1 border-t border-current/10" />

      <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider opacity-55 flex items-center gap-1.5">
        <Palette className="w-3 h-3" />
        <span>Quick Theme</span>
      </div>
      <div className="grid grid-cols-2 gap-1 px-1 pb-1">
        {(
          [
            ['dark', 'Dark'],
            ['light', 'Light'],
            ['coast-dark', 'Coast Dark'],
            ['coast-light', 'Coast Light'],
          ] as Array<[SimTheme, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              onApplyTheme(id);
              onClose();
            }}
            className={`px-2 py-1 rounded-[5px] text-[11px] font-medium cursor-pointer ${
              simTheme === id
                ? 'bg-[#0A84FF] text-white'
                : 'bg-current/[0.06] hover:bg-current/[0.12]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {recentWinIds.length > 0 && (
        <>
          <div className="my-1 border-t border-current/10" />
          <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider opacity-55">
            Recent Apps
          </div>
          {recentWinIds.slice(0, 3).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                onFocusWin(id);
                onClose();
              }}
              className={itemClass}
            >
              <img src={winMeta[id].icon} alt="" className="w-3.5 h-3.5 object-contain" />
              <span className="truncate">{winMeta[id].title.split(' — ')[0]}</span>
            </button>
          ))}
        </>
      )}

      <div className="my-1 border-t border-current/10" />

      <button
        type="button"
        onClick={() => {
          onClose();
          onOpenForceQuit();
        }}
        className={itemClass}
      >
        <ShieldAlert className="w-3.5 h-3.5" />
        <span>Force Quit…</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onResetSession();
          onClose();
        }}
        className={itemClass}
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>Restart Preview</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onShowToast('Shut Down simulated — real PC uses clean systemd poweroff');
          onClose();
        }}
        className={itemClass}
      >
        <Power className="w-3.5 h-3.5" />
        <span>Shut Down…</span>
      </button>
    </div>
  );
};
