import React, { useState } from 'react';
import {
  Usb,
  ShieldCheck,
  HardDrive,
  Laptop,
  CheckCircle2,
  Copy,
  Check,
  Terminal,
  Download,
  HelpCircle,
  AlertTriangle,
  Sparkles,
  ArrowRight,
  MessageSquare,
} from 'lucide-react';
import type { GoshawkPageId, GoshawkReleaseInfo } from './types';

interface GoshawkInstallPageProps {
  releaseInfo: GoshawkReleaseInfo;
  onNavigate: (page: GoshawkPageId) => void;
}

const BOOT_KEYS = [
  { brand: 'ASUS', key: 'F8 or Esc' },
  { brand: 'Dell / Alienware', key: 'F12' },
  { brand: 'HP', key: 'F9 or Esc' },
  { brand: 'Lenovo / ThinkPad', key: 'F12 (or Novo button)' },
  { brand: 'MSI', key: 'F11' },
  { brand: 'Gigabyte / AORUS', key: 'F12' },
  { brand: 'Acer', key: 'F12' },
  { brand: 'Framework', key: 'F12' },
];

export const GoshawkInstallPage: React.FC<GoshawkInstallPageProps> = ({
  releaseInfo,
  onNavigate,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [installPath, setInstallPath] = useState<'usb' | 'dualboot' | 'overlay'>('usb');

  const copyCommand = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2200);
    } catch {}
  };

  const overlayCmd = 'curl -fsSL https://goshawk-os.com/install-goshawk | bash';
  const ddCmd = `sudo dd bs=4M if=${releaseInfo.isoFilename} of=/dev/sdX status=progress oflag=sync`;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="space-y-4">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-400">
          <Usb className="w-4 h-4" />
          Installation Guide
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
          Install Goshawk OS {releaseInfo.version} in under 15 minutes
        </h1>
        <p className="text-base sm:text-lg text-slate-400 max-w-3xl leading-relaxed">
          Test everything live from a USB stick first without touching your current system. When
          you are ready, use the guided Calamares installer to replace your OS or keep Windows 11
          safely side by side.
        </p>

        <div className="flex flex-wrap gap-2 pt-2">
          {[
            { id: 'usb', label: '1. Fresh Install from USB' },
            { id: 'dualboot', label: '2. Keep Windows (Dual-Boot)' },
            { id: 'overlay', label: '3. Install on Arch / CachyOS' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setInstallPath(tab.id as 'usb' | 'dualboot' | 'overlay')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all border ${
                installPath === tab.id
                  ? 'bg-blue-500/15 text-blue-200 border-blue-500/40'
                  : 'bg-white/[0.03] text-slate-400 border-white/10 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Checklist Bar */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-white/10 bg-[#0c1322] p-5">
          <div className="flex items-center gap-2 text-white font-semibold text-sm mb-1.5">
            <Usb className="w-4 h-4 text-blue-400" />
            8 GB+ USB Flash Drive
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Any USB 3.0 stick with at least 8 GB capacity. All existing files on the USB stick will
            be erased when creating the installer.
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0c1322] p-5">
          <div className="flex items-center gap-2 text-white font-semibold text-sm mb-1.5">
            <HardDrive className="w-4 h-4 text-cyan-400" />
            40 GB+ Free Disk Space
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            We recommend 80 GB+ on an SSD or NVMe drive if you plan to install Steam games or
            Mockingbird Windows virtual machines.
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0c1322] p-5">
          <div className="flex items-center gap-2 text-white font-semibold text-sm mb-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            64-Bit UEFI PC
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Disable Secure Boot in BIOS/UEFI before booting the live USB. Works on Intel, AMD, and
            NVIDIA desktop and laptop hardware.
          </p>
        </div>
      </div>

      {installPath === 'usb' && (
        <div className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-white/10 bg-[#0b1220] p-6 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-blue-400">Step 1</div>
              <h2 className="text-xl font-bold text-white">Download the ISO & Verify Checksum</h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Download <code className="text-slate-200">{releaseInfo.isoFilename}</code> from the
                official Goshawk OS mirror and optionally confirm its SHA-256 checksum matches the
                published file.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('download')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors"
              >
                <Download className="w-4 h-4" />
                Go to Download Page
              </button>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0b1220] p-6 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-blue-400">Step 2</div>
              <h2 className="text-xl font-bold text-white">Write the ISO to Your USB Stick</h2>
              <ul className="space-y-2 text-sm text-slate-300">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-white">Windows:</strong> Use{' '}
                    <span className="text-cyan-300">Rufus</span> (choose DD Image mode when
                    prompted) or <span className="text-cyan-300">Ventoy</span>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-white">macOS / Linux:</strong> Use{' '}
                    <span className="text-cyan-300">Balena Etcher</span>, Fedora Media Writer, or{' '}
                    <code>dd</code>.
                  </span>
                </li>
              </ul>
              <div className="rounded-xl bg-slate-950 border border-white/10 p-3 flex items-center justify-between gap-2">
                <code className="text-xs text-cyan-200 font-mono truncate">{ddCmd}</code>
                <button
                  type="button"
                  onClick={() => copyCommand('dd', ddCmd)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0"
                  title="Copy dd command"
                >
                  {copiedId === 'dd' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0b1220] p-6 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-blue-400">Step 3</div>
              <h2 className="text-xl font-bold text-white">Boot from USB & Try Live Desktop</h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Restart your computer and tap your motherboard&apos;s Boot Menu key. Select the USB
                drive labeled UEFI. Goshawk OS boots directly into a full desktop where you can test
                Wi-Fi, audio, displays, and peripherals before installing.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0b1220] p-6 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-blue-400">Step 4</div>
              <h2 className="text-xl font-bold text-white">Run &ldquo;Install Goshawk OS&rdquo;</h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Click the desktop installer icon. Calamares automatically detects NVIDIA, AMD, or
                Intel GPUs, configures Btrfs snapshots, sets up your timezone and user account, and
                reboots straight into Goshawk OS.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0c1322] p-6">
            <div className="flex items-center gap-2 text-white font-bold text-base mb-4">
              <Laptop className="w-4 h-4 text-cyan-400" />
              Common UEFI Boot Menu Keys
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {BOOT_KEYS.map((row) => (
                <div
                  key={row.brand}
                  className="rounded-xl border border-white/10 bg-slate-950/70 px-3.5 py-2.5"
                >
                  <div className="text-xs text-slate-400">{row.brand}</div>
                  <div className="text-sm font-semibold text-white mt-0.5">{row.key}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {installPath === 'dualboot' && (
        <div className="rounded-2xl border border-white/10 bg-[#0b1220] p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
            <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-100 leading-relaxed">
              <strong>Before shrinking Windows 11:</strong> Suspend BitLocker / Device Encryption in
              Windows Settings and disable Windows Fast Startup so both operating systems can mount
              partitions cleanly without lock errors.
            </div>
          </div>

          <ol className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-300 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <div>
                <strong className="text-white block">Shrink C: in Windows Disk Management</strong>
                Right-click the Windows Start button, open <em>Disk Management</em>, right-click
                your main drive (C:), choose <em>Shrink Volume</em>, and leave at least 80–120 GB as
                Unallocated Space.
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-300 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <div>
                <strong className="text-white block">Disable Fast Startup & Secure Boot</strong>
                Open Windows Control Panel → Power Options → Choose what the power buttons do →
                uncheck <em>Turn on fast startup</em>. Then disable Secure Boot in UEFI settings.
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-300 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <div>
                <strong className="text-white block">Select &ldquo;Install Alongside&rdquo; in Calamares</strong>
                Boot your Goshawk OS USB stick and launch the installer. Choose{' '}
                <em>Install alongside</em> — Goshawk OS installs into the free space and adds a
                boot-time menu so you can pick Goshawk OS or Windows whenever you turn on your PC.
              </div>
            </li>
          </ol>
        </div>
      )}

      {installPath === 'overlay' && (
        <div className="rounded-2xl border border-white/10 bg-[#0b1220] p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2 text-cyan-300 text-xs font-semibold uppercase tracking-wider">
            <Sparkles className="w-4 h-4" />
            Arch Linux & CachyOS Live Overlay
          </div>
          <h2 className="text-2xl font-bold text-white">
            Apply the complete Goshawk OS desktop & suite to an existing Arch/CachyOS PC
          </h2>
          <p className="text-sm text-slate-400 leading-relaxed max-w-3xl">
            Already running Arch Linux or CachyOS with KDE Plasma 6? Run the one-line overlay
            installer below to install Goshawk themes (Dark, Light, Coast Dark, Coast Light),
            Goshawk Settings, Condor App Manager, Vulture PC Cleaner, Mockingbird
            VM Studio, Merlin Assistant, and Lyrebird Music without reinstalling your OS.
          </p>

          <div className="rounded-xl bg-slate-950 border border-white/15 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Terminal className="w-4 h-4 text-cyan-400 shrink-0" />
              <code className="text-sm text-cyan-200 font-mono truncate">{overlayCmd}</code>
            </div>
            <button
              type="button"
              onClick={() => copyCommand('overlay', overlayCmd)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white shrink-0 transition-colors"
            >
              {copiedId === 'overlay' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Need Help Banner */}
      <div className="rounded-2xl border border-white/10 bg-gradient-to-r from-blue-500/10 via-[#0d1526] to-cyan-500/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-white font-bold text-base">
            <HelpCircle className="w-5 h-5 text-blue-400" />
            Need help with your specific laptop or GPU?
          </div>
          <p className="text-sm text-slate-400 mt-1">
            Ask in the Installation &amp; Keeping Windows forum section — most questions receive a
            verified answer quickly.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('forum')}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white text-slate-950 font-semibold text-sm hover:bg-slate-200 transition-colors shrink-0"
        >
          <MessageSquare className="w-4 h-4" />
          Visit Support Forum
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
