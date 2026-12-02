import React, { useRef, useState } from 'react';
import {
  Upload,
  FolderOpen,
  Package,
  AppWindow,
  Archive,
  FileCode2,
  Sparkles,
  CheckCircle2,
  X,
  AlertCircle,
} from 'lucide-react';
import type { DroppedFileInfo } from '../types';

export const WindowDropOverlay: React.FC<{ visible: boolean }> = ({ visible }) => {
  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-50 pointer-events-none bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-8">
      <div className="w-full max-w-xl rounded-2xl border-2 border-dashed border-blue-500 bg-[#0F172A]/95 p-10 text-center shadow-2xl">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400 mb-4">
          <Upload className="w-7 h-7" />
        </div>
        <h2 className="font-display text-2xl font-bold text-white tracking-tight">
          Drop Any App or Installer
        </h2>
        <p className="text-sm text-slate-300 mt-2 leading-relaxed">
          Release to inspect and install .AppImage, .pkg.tar.zst, .flatpak, .flatpakref, .exe, .msi,
          .tar.gz, .zip, or .desktop files.
        </p>
      </div>
    </div>
  );
};

interface DropInstallWorkspaceProps {
  busy: boolean;
  hasNativePicker: boolean;
  onNativePick: () => void;
  onFileSelected: (file: File) => void;
}

const FORMAT_GUIDE = [
  {
    ext: '.AppImage',
    title: 'Portable AppImages',
    detail: 'Stores cleanly, extracts icon, creates launcher entry & tracks for 1-click removal.',
    icon: AppWindow,
  },
  {
    ext: '.pkg.tar.zst / .xz',
    title: 'Arch & Goshawk Packages',
    detail: 'Installs local pacman archives natively with Polkit authorization.',
    icon: Package,
  },
  {
    ext: '.flatpak / .flatpakref',
    title: 'Flatpak Bundles',
    detail: 'Installs sandboxed Flathub bundles directly for your user account.',
    icon: Sparkles,
  },
  {
    ext: '.exe / .msi',
    title: 'Windows Installers',
    detail: 'Suggests a 1-click native Linux version first, or launches safely in Bottles.',
    icon: FileCode2,
  },
  {
    ext: '.tar.gz / .tar.xz / .zip',
    title: 'Portable Linux Archives',
    detail: 'Safely unpacks, finds the executable and icon, and adds to your App Launcher.',
    icon: Archive,
  },
  {
    ext: '.desktop',
    title: 'Launcher Shortcuts',
    detail: 'Registers custom desktop entries straight into Goshawk App Launcher.',
    icon: CheckCircle2,
  },
];

export const DropInstallWorkspace: React.FC<DropInstallWorkspaceProps> = ({
  busy,
  hasNativePicker,
  onNativePick,
  onFileSelected,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [hoverDrag, setHoverDrag] = useState(false);

  const handleDropZoneDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setHoverDrag(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          Drop to Install
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Drag any downloaded installer anywhere into Condor, or browse your Downloads folder.
        </p>
      </div>

      {/* Primary Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setHoverDrag(true);
        }}
        onDragLeave={() => setHoverDrag(false)}
        onDrop={handleDropZoneDrop}
        className={`rounded-2xl border-2 border-dashed p-10 text-center transition-colors ${
          hoverDrag
            ? 'border-blue-500 bg-blue-500/10'
            : 'border-slate-300 dark:border-white/15 bg-white dark:bg-[#111622] hover:border-blue-500/60'
        }`}
      >
        <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-600/12 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-4">
          <Upload className="w-7 h-7" />
        </div>
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
          {busy ? 'Inspecting dropped package…' : 'Drag & drop an installer file here'}
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5 max-w-lg mx-auto">
          Condor automatically detects the format, integrates shortcuts into your Goshawk App
          Launcher, and registers the app for clean uninstallation.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {hasNativePicker ? (
            <button
              type="button"
              disabled={busy}
              onClick={onNativePick}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <FolderOpen className="w-4 h-4" />
              Browse Downloads…
            </button>
          ) : null}

          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
              hasNativePicker
                ? 'bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.12] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-white/10'
                : 'bg-blue-600 hover:bg-blue-500 text-white'
            }`}
          >
            <Upload className="w-4 h-4" />
            Choose File…
          </button>

          <input
            ref={inputRef}
            type="file"
            className="hidden"
            accept=".AppImage,.appimage,.zst,.xz,.gz,.tgz,.zip,.flatpak,.flatpakref,.exe,.msi,.desktop"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onFileSelected(f);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {/* Supported Formats Grid */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
          Supported Universal Formats
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {FORMAT_GUIDE.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.ext}
                className="rounded-xl p-4 bg-white dark:bg-[#111622] border border-slate-200/80 dark:border-white/[0.07]"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-white/[0.06] flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-mono-num text-xs font-semibold text-blue-600 dark:text-blue-400 truncate">
                      {item.ext}
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {item.title}
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-2.5 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface DroppedFileModalProps {
  file: DroppedFileInfo | null;
  onClose: () => void;
  onConfirm: (file: DroppedFileInfo, customName: string, mode: 'auto' | 'native' | 'bottles') => void;
}

export const DroppedFileModal: React.FC<DroppedFileModalProps> = ({
  file,
  onClose,
  onConfirm,
}) => {
  const [customName, setCustomName] = useState(file?.suggested_name || '');

  React.useEffect(() => {
    if (file) setCustomName(file.suggested_name);
  }, [file]);

  if (!file) return null;

  const isUnsupported = file.kind === 'unsupported';
  const showNameField = file.kind === 'appimage' || file.kind === 'portable-archive';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#111622] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-slate-200/80 dark:border-white/[0.07] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              {file.format_label}
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5 truncate">
              {file.filename}
            </h2>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono-num">
              {file.size_label}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {isUnsupported ? (
            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 text-xs leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{file.description}</span>
            </div>
          ) : (
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {file.description}
            </p>
          )}

          {file.native_match && (
            <div className="p-4 rounded-xl bg-blue-600/10 border border-blue-500/25 space-y-1">
              <div className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                Native Linux Version Available
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {file.native_match.name}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300">
                Runs faster with full GPU acceleration and zero Windows translation overhead.
              </div>
            </div>
          )}

          {showNameField && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                App Launcher Name
              </label>
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder={file.suggested_name}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-300 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 dark:bg-[#0C111B] border-t border-slate-200/80 dark:border-white/[0.07] flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            Cancel
          </button>

          {!isUnsupported && file.kind === 'windows-installer' && file.native_match ? (
            <>
              <button
                type="button"
                onClick={() => onConfirm(file, customName, 'bottles')}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-200/80 dark:bg-white/[0.08] hover:bg-slate-300 dark:hover:bg-white/[0.14] cursor-pointer"
              >
                Run .exe in Bottles Anyway
              </button>
              <button
                type="button"
                onClick={() => onConfirm(file, customName, 'native')}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 cursor-pointer"
              >
                Install Native {file.native_match.name}
              </button>
            </>
          ) : !isUnsupported ? (
            <button
              type="button"
              onClick={() => onConfirm(file, customName, 'auto')}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 cursor-pointer"
            >
              {file.action_label}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};
