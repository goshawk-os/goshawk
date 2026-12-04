import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileCheck,
  HardDrive,
  Terminal,
  Usb,
} from 'lucide-react';
import type { GoshawkPageId, GoshawkReleaseInfo } from './types';

interface GoshawkDownloadPageProps {
  releaseInfo: GoshawkReleaseInfo;
  onNavigate: (page: GoshawkPageId) => void;
}

export const GoshawkDownloadPage: React.FC<GoshawkDownloadPageProps> = ({
  releaseInfo,
  onNavigate,
}) => {
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [copiedMbCmd, setCopiedMbCmd] = useState(false);
  const installCmd = 'curl -fsSL https://goshawk-os.com/install-goshawk | bash';
  const mockingbirdInstallCmd = 'curl -fsSL https://goshawk-os.com/install-mockingbird | sudo bash';

  const copyCommand = () => {
    navigator.clipboard?.writeText(installCmd).catch(() => {});
    setCopiedCmd(true);
    window.setTimeout(() => setCopiedCmd(false), 2200);
  };

  const copyMockingbirdCommand = () => {
    navigator.clipboard?.writeText(mockingbirdInstallCmd).catch(() => {});
    setCopiedMbCmd(true);
    window.setTimeout(() => setCopiedMbCmd(false), 2200);
  };

  return (
    <div className="max-w-5xl mx-auto px-5 sm:px-8 py-14 space-y-10">
      <div className="space-y-3">
        <p className="text-[13px] font-semibold text-[#38BDF8]">
          Goshawk OS {releaseInfo.version} ({releaseInfo.codename})
        </p>
        <h1 className="text-[34px] sm:text-[42px] font-extrabold tracking-[-0.02em] text-white">
          Download Goshawk OS
        </h1>
        <p className="text-[15px] text-slate-300 max-w-2xl leading-relaxed">
          Free for desktop and laptop PCs. Boot the Live USB to test everything safely before
          installing, or install directly alongside Windows.
        </p>
      </div>

      {releaseInfo.pauseState?.paused && (
        <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-5 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-[15px] font-bold text-amber-200">{releaseInfo.pauseState.title}</h2>
            <p className="text-[13px] text-amber-100/90">{releaseInfo.pauseState.message}</p>
            <p className="text-[12px] text-amber-300/80">
              Estimated return: {releaseInfo.pauseState.estimatedReturn}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-7 rounded-2xl border border-white/[0.12] bg-[#0F141E] p-6 space-y-5">
          <div className="space-y-1">
            <h2 className="text-[20px] font-bold text-white">Full Bootable ISO Image</h2>
            <p className="text-[13px] text-slate-400">
              {releaseInfo.isoFilename} · {releaseInfo.architecture}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-[13px]">
            <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-3">
              <div className="text-[11px] text-slate-400">Desktop</div>
              <div className="font-semibold text-white mt-0.5">{releaseInfo.desktop}</div>
            </div>
            <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-3">
              <div className="text-[11px] text-slate-400">Kernel Stack</div>
              <div className="font-semibold text-white mt-0.5">{releaseInfo.kernel}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <a
              href={releaseInfo.r2IsoUrl}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0A84FF] hover:bg-[#2B96FF] text-white text-[14px] font-semibold transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Direct Download ISO</span>
            </a>
            <a
              href={releaseInfo.r2TorrentUrl}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-white/[0.14] hover:bg-white/[0.06] text-slate-200 text-[14px] font-medium"
            >
              <span>Download Torrent</span>
            </a>
            <a
              href={releaseInfo.r2Sha256Url}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-white/[0.14] hover:bg-white/[0.06] text-slate-300 text-[14px] font-medium"
            >
              <FileCheck className="w-4 h-4" />
              <span>SHA256</span>
            </a>
          </div>

          <div className="text-[12px] text-slate-400">
            Mirror: <span className="text-slate-200">{releaseInfo.r2MirrorHost}</span> · Live USB
            login: <code className="text-sky-300">apex</code> / <code className="text-sky-300">apex</code>
          </div>
        </div>

        <div className="md:col-span-5 rounded-2xl border border-white/[0.1] bg-[#0F141E] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Usb className="w-5 h-5 text-[#38BDF8]" />
            <h2 className="text-[17px] font-bold text-white">Minimum PC Requirements</h2>
          </div>
          <ul className="space-y-2.5 text-[13px] text-slate-300">
            <li className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-slate-400 shrink-0" />
              <span>64-bit Intel or AMD processor (x86-64-v3 recommended)</span>
            </li>
            <li className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-slate-400 shrink-0" />
              <span>4 GB RAM minimum (8 GB+ recommended for gaming)</span>
            </li>
            <li className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-slate-400 shrink-0" />
              <span>30 GB free disk space + 8 GB USB stick</span>
            </li>
          </ul>
          <button
            type="button"
            onClick={() => onNavigate('install')}
            className="w-full py-2.5 rounded-xl border border-white/[0.14] hover:bg-white/[0.06] text-white text-[13px] font-semibold cursor-pointer"
          >
            Open Step-by-Step USB Setup Guide
          </button>
        </div>
      </div>

      {/* Existing Arch/CachyOS Overlay Installer */}
      <div className="rounded-2xl border border-white/[0.1] bg-[#0F141E] p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Terminal className="w-5 h-5 text-[#38BDF8]" />
          <h2 className="text-[18px] font-bold text-white">
            Already on Arch Linux or CachyOS? Install the Goshawk Desktop &amp; Apps
          </h2>
        </div>
        <p className="text-[14px] text-slate-400">
          Pull the latest Goshawk themes, wallpapers, Mockingbird, Condor, Vulture, Merlin
          Assistant, and Lyrebird directly onto an existing Arch-based KDE Plasma 6 system:
        </p>
        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#070A0F] border border-white/[0.1] px-4 py-3 font-mono text-[13px] text-sky-300 overflow-x-auto">
          <code className="whitespace-nowrap">{installCmd}</code>
          <button
            type="button"
            onClick={copyCommand}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white text-[12px] font-sans font-semibold shrink-0 cursor-pointer"
          >
            {copiedCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedCmd ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* Standalone Mockingbird VM Studio for Linux / KDE Plasma 6 */}
      <div className="rounded-2xl border border-white/[0.1] bg-[#0F141E] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/goshawk-preview/icons/mockingbird.svg"
              alt="Mockingbird VM Studio"
              className="w-9 h-9 object-contain shrink-0"
            />
            <div>
              <h2 className="text-[18px] font-bold text-white">
                Mockingbird VM Studio — Windows Coherence &amp; Native Start Menu (Linux)
              </h2>
              <p className="text-[13px] text-slate-400">
                KVM/QEMU Windows 11 &amp; Linux VMs · Seamless Coherence windows · Plasma 6 Windows Start Menu dock widget · Tray mode
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/download/mockingbird.tar.gz"
              download="mockingbird.tar.gz"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0A84FF] hover:bg-[#2B96FF] text-white text-[13px] font-semibold transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Download for Linux (.tar.gz)</span>
            </a>
          </div>
        </div>
        <p className="text-[12.5px] text-slate-400 leading-relaxed">
          Included preinstalled in Goshawk OS, or install standalone on any Linux KDE Plasma 6
          desktop. Run Windows 11 programs directly alongside native Linux apps with Coherence mode,
          pin or unpin synced Windows apps in the native{' '}
          <strong className="text-slate-200">Windows Start Menu (Mockingbird)</strong> dock widget,
          swap cleanly between Full Desktop and Coherence without sign-in prompts, and open{' '}
          <code className="text-sky-300">.exe</code> / <code className="text-sky-300">.msi</code>{' '}
          installers automatically.
        </p>
        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#070A0F] border border-white/[0.1] px-4 py-3 font-mono text-[13px] text-sky-300 overflow-x-auto">
          <code className="whitespace-nowrap">{mockingbirdInstallCmd}</code>
          <button
            type="button"
            onClick={copyMockingbirdCommand}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white text-[12px] font-sans font-semibold shrink-0 cursor-pointer"
          >
            {copiedMbCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedMbCmd ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* Standalone Aegis Private Browser for Windows & Linux */}
      <div className="rounded-2xl border border-white/[0.1] bg-[#0F141E] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/goshawk-preview/icons/aegis.svg"
              alt="Aegis Browser"
              className="w-9 h-9 object-contain shrink-0"
            />
            <div>
              <h2 className="text-[18px] font-bold text-white">
                Aegis Private Browser 2.0 — Native Qt6 WebEngine (Windows &amp; Linux)
              </h2>
              <p className="text-[13px] text-slate-400">
                100% custom Goshawk UI · Blink/V8 engine · Zero Firefox or Google telemetry · Native uBlock filter shield · Add-on Firewall
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/download/aegis-windows.zip"
              download="Aegis-Browser-Windows.zip"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0A84FF] hover:bg-[#2B96FF] text-white text-[13px] font-semibold transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Download for Windows (.zip)</span>
            </a>
            <a
              href="/download/aegis.tar.gz"
              download="aegis.tar.gz"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/[0.14] hover:bg-white/[0.06] text-slate-200 text-[13px] font-medium transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Linux (.tar.gz)</span>
            </a>
          </div>
        </div>
        <p className="text-[12.5px] text-slate-400 leading-relaxed">
          Built as a standalone native <strong className="text-slate-200">Qt6 + Chromium Blink/V8 WebEngine</strong>{' '}
          browser with zero Firefox or Google bloat. Extract the Windows zip anywhere and double-click{' '}
          <code className="text-sky-300">Aegis.cmd</code> (or run the GitHub Actions{' '}
          <code className="text-sky-300">Build Aegis Browser</code> workflow for a zero-dependency{' '}
          <code className="text-sky-300">Aegis.exe</code>). Includes built-in EasyList/uBlock network blocking,
          deep anti-fingerprinting, Add-on Firewall, compact bookmarks bar, and zero-trace Incognito mode.
        </p>
      </div>
    </div>
  );
};
