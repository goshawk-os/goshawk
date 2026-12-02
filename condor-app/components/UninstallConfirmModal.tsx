import React, { useState } from 'react';
import { Trash2, X, AlertTriangle } from 'lucide-react';
import type { AppSource } from '../types';

export interface UninstallTarget {
  name: string;
  source: AppSource;
  package_id: string;
  desktop_path: string;
  size_label: string;
}

interface UninstallConfirmModalProps {
  target: UninstallTarget | null;
  onCancel: () => void;
  onConfirm: (target: UninstallTarget, removeData: boolean) => void;
}

export const UninstallConfirmModal: React.FC<UninstallConfirmModalProps> = ({
  target,
  onCancel,
  onConfirm,
}) => {
  const [removeData, setRemoveData] = useState(false);

  React.useEffect(() => {
    setRemoveData(false);
  }, [target]);

  if (!target) return null;

  const supportsDataCleanup =
    target.source === 'flatpak' || target.source === 'pacman' || target.source === 'aur';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#111622] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-slate-200/80 dark:border-white/[0.07] flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Uninstall {target.name}?
              </h2>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num mt-0.5">
                {target.package_id}
                {target.size_label && target.size_label !== '—' ? ` · ${target.size_label}` : ''}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            This will remove <span className="font-semibold text-slate-900 dark:text-white">{target.name}</span> and
            its Goshawk App Launcher shortcut from your computer.
            {target.source === 'pacman' || target.source === 'aur'
              ? ' You may be prompted for your password to authorize system package removal.'
              : ''}
          </p>

          {supportsDataCleanup && (
            <label className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-white/[0.08] cursor-pointer">
              <input
                type="checkbox"
                checked={removeData}
                onChange={(e) => setRemoveData(e.target.checked)}
                className="mt-0.5 rounded border-slate-400 text-rose-600 focus:ring-rose-500"
              />
              <div className="text-xs leading-relaxed">
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  Also remove leftover settings and cache files
                </div>
                <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                  Cleans app configuration folders so a fresh reinstall starts clean.
                </div>
              </div>
            </label>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 dark:bg-[#0C111B] border-t border-slate-200/80 dark:border-white/[0.07] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(target, removeData)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 cursor-pointer transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Uninstall App
          </button>
        </div>
      </div>
    </div>
  );
};
