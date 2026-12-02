import React from 'react';
import { X, Download, ExternalLink, Trash2, Shield } from 'lucide-react';
import { AppThumbnail } from './AppThumbnail';
import type { AppSource, ThumbMotif } from '../types';

export interface DetailAppModel {
  id: string;
  name: string;
  summary: string;
  description: string;
  category: string;
  source: AppSource;
  package_id: string;
  version: string;
  size_label: string;
  developer: string;
  accent: string;
  thumb_motif: ThumbMotif;
  icon_url: string | null;
  thumb_url: string | null;
  installed: boolean;
  removable: boolean;
  protected: boolean;
  desktop_id?: string;
  desktop_path?: string;
  exec?: string;
}

interface AppDetailModalProps {
  app: DetailAppModel | null;
  busy: boolean;
  onClose: () => void;
  onInstall: (app: DetailAppModel) => void;
  onLaunch: (app: DetailAppModel) => void;
  onUninstall: (app: DetailAppModel) => void;
}

function sourceLabel(src: AppSource): string {
  switch (src) {
    case 'flatpak':
      return 'Flathub';
    case 'pacman':
      return 'Arch / CachyOS';
    case 'aur':
      return 'AUR';
    case 'appimage':
      return 'AppImage';
    case 'portable':
      return 'Portable';
    case 'goshawk':
      return 'Goshawk Suite';
    case 'desktop':
      return 'User Shortcut';
    default:
      return 'System';
  }
}

export const AppDetailModal: React.FC<AppDetailModalProps> = ({
  app,
  busy,
  onClose,
  onInstall,
  onLaunch,
  onUninstall,
}) => {
  if (!app) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#111622] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative">
          <AppThumbnail
            name={app.name}
            accent={app.accent}
            motif={app.thumb_motif}
            iconUrl={app.icon_url}
            thumbUrl={app.thumb_url}
            className="max-h-64"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="absolute top-3.5 right-3.5 p-2 rounded-xl bg-black/55 hover:bg-black/75 text-white backdrop-blur-sm cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                {app.name}
              </h2>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>{app.developer}</span>
                <span>·</span>
                <span>{app.category}</span>
                <span>·</span>
                <span>{sourceLabel(app.source)}</span>
                <span>·</span>
                <span className="font-mono-num">{app.version}</span>
                {app.size_label && app.size_label !== '—' && (
                  <>
                    <span>·</span>
                    <span className="font-mono-num">{app.size_label}</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {app.installed ? (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onLaunch(app)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open
                  </button>
                  {app.removable && !app.protected ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onUninstall(app)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600/12 hover:bg-rose-600/20 text-rose-600 dark:text-rose-400 text-xs font-semibold cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Uninstall
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <Shield className="w-3.5 h-3.5" />
                      System Core
                    </span>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onInstall(app)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  {busy ? 'Installing…' : 'Install'}
                </button>
              )}
            </div>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {app.description || app.summary}
          </p>

          <div className="pt-4 border-t border-slate-200/80 dark:border-white/[0.07] grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <div className="text-slate-400 dark:text-slate-500">Package ID</div>
              <div className="font-mono-num text-slate-800 dark:text-slate-200 mt-0.5 truncate" title={app.package_id}>
                {app.package_id}
              </div>
            </div>
            <div>
              <div className="text-slate-400 dark:text-slate-500">Source</div>
              <div className="text-slate-800 dark:text-slate-200 mt-0.5">{sourceLabel(app.source)}</div>
            </div>
            <div>
              <div className="text-slate-400 dark:text-slate-500">Status</div>
              <div className="text-slate-800 dark:text-slate-200 mt-0.5">
                {app.installed ? 'Installed' : 'Available'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
