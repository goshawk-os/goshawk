import React from 'react';
import {
  Cpu,
  Gamepad2,
  Layers,
  Package,
  ShieldCheck,
  Sparkles,
  Sliders,
  HardDrive,
  Monitor,
  Music,
  FolderOpen,
  Bot,
  Download,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import type { GoshawkPageId } from './types';

interface GoshawkFeaturesPageProps {
  onNavigate: (page: GoshawkPageId) => void;
}

const SUITE_APPS = [
  {
    name: 'Condor App Manager',
    tag: 'Universal Software Store',
    icon: Package,
    accent: 'text-cyan-300 bg-cyan-500/15 border-cyan-500/25',
    summary:
      'Install and update native Arch/CachyOS packages, Flatpaks, and drag-and-drop .AppImage bundles from a single calm graphical interface.',
    highlights: [
      'Automatic desktop entry & icon extraction for AppImages',
      'Curated collections for gaming, creative work, and productivity',
      'One-click system updates with clean progress reporting',
    ],
  },
  {
    name: 'Mockingbird VM Studio',
    tag: 'Seamless Windows Apps',
    icon: Monitor,
    accent: 'text-blue-300 bg-blue-500/15 border-blue-500/25',
    summary:
      'Run Windows 11 and Linux VMs inside hardware-accelerated KVM/QEMU with Coherence mode, a native Plasma 6 Windows Start Menu dock widget, and monotone tray controls.',
    highlights: [
      'Native Windows Start Menu widget with pinned & synced Windows apps',
      'One-click Full Desktop ↔ Coherence swapping on the same session',
      'Shared folders, clipboard sync, and automatic .exe / .msi launching',
    ],
  },
  {
    name: 'Vulture PC Cleaner',
    tag: 'Storage & Health',
    icon: HardDrive,
    accent: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/25',
    summary:
      'Keep SSD space spotless by safely clearing pacman caches, orphaned packages, browser caches, and temporary logs in one click.',
    highlights: [
      'Preview exact space savings before cleaning',
      'Safe Btrfs snapshot awareness and journal trim',
      'Zero background bloat or nagging popups',
    ],
  },
  {
    name: 'Goshawk Settings & Themes',
    tag: '4 Curated Frosted-Glass Looks',
    icon: Sliders,
    accent: 'text-indigo-300 bg-indigo-500/15 border-indigo-500/25',
    summary:
      'Switch instantly between Goshawk Dark, Goshawk Light, Goshawk Coast Dark, and Goshawk Coast Light — including dock layout, top menu bar, and icons.',
    highlights: [
      'Classic bottom taskbar or Coast floating dock + top menu bar',
      'Live theme switcher updates Plasma, Kvantum, Aurorae, and wallpapers',
      'Hardware info one-click copy for quick forum troubleshooting',
    ],
  },
  {
    name: 'Merlin Assistant',
    tag: 'Guided Desktop Helper',
    icon: Bot,
    accent: 'text-violet-300 bg-violet-500/15 border-violet-500/25',
    summary:
      'Built-in local desktop helper for troubleshooting Linux commands, finding settings, and helping Windows switchers feel at home fast.',
    highlights: [
      'Explains commands clearly before running anything',
      'Quick links to drivers, displays, audio, and dual-boot fixes',
      'Respects your privacy with opt-in usage',
    ],
  },
  {
    name: 'Dolphin & Lyrebird',
    tag: 'Files & Music',
    icon: Music,
    accent: 'text-amber-300 bg-amber-500/15 border-amber-500/25',
    summary:
      'Pair KDE Dolphin as your default file manager with Lyrebird Music for fast file management, local media playback, and library organization.',
    highlights: [
      'Tabbed browsing, split view, instant search, and Places sidebar in Dolphin',
      'Gapless FLAC, MP3, Ogg, and Opus playback in Lyrebird',
      'Native KDE Plasma 6 media controls & tray integration',
    ],
  },
];

const CORE_PILLARS = [
  {
    icon: Cpu,
    title: 'CachyOS BORE + scx_lavd Kernel',
    body: 'Compiled with x86-64-v3 optimizations and responsive desktop scheduling so apps launch snappily even under heavy CPU load.',
  },
  {
    icon: Gamepad2,
    title: 'Gaming Ready Out of the Box',
    body: 'Steam, Proton, Gamescope, GameMode, MangoHud, and Vulkan drivers (NVIDIA Open, AMD RADV, Intel ANV) are configured automatically.',
  },
  {
    icon: Layers,
    title: 'KDE Plasma 6 Wayland Polish',
    body: 'Fractional display scaling, variable refresh rate (FreeSync / G-Sync), HDR support, and silky frosted-glass desktop blur.',
  },
  {
    icon: ShieldCheck,
    title: 'Zero Telemetry & Ads',
    body: 'No forced online accounts, no lock-screen promotions, no surprise reboots, and full local ownership of your files and updates.',
  },
];

export const GoshawkFeaturesPage: React.FC<GoshawkFeaturesPageProps> = ({ onNavigate }) => {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-14">
      {/* Header */}
      <div className="max-w-3xl space-y-4">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-400">
          <Sparkles className="w-4 h-4" />
          What&apos;s Included
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
          A complete desktop suite built for speed, gaming, and daily calm
        </h1>
        <p className="text-base sm:text-lg text-slate-400 leading-relaxed">
          Goshawk OS pairs a high-performance Arch &amp; CachyOS foundation with native desktop
          tools designed so you never have to fight your operating system.
        </p>
      </div>

      {/* Core Pillars */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {CORE_PILLARS.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <div
              key={pillar.title}
              className="rounded-2xl border border-white/10 bg-[#0b1220] p-6 space-y-3"
            >
              <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-500/25 flex items-center justify-center text-blue-300">
                <Icon className="w-5 h-5" />
              </div>
              <h2 className="text-base font-bold text-white">{pillar.title}</h2>
              <p className="text-sm text-slate-400 leading-relaxed">{pillar.body}</p>
            </div>
          );
        })}
      </div>

      {/* Native Goshawk Suite */}
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-400 mb-2">
              Native Desktop Suite
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              Purpose-built apps, zero terminal guesswork
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="inline-flex items-center gap-2 text-sm font-semibold text-cyan-300 hover:text-cyan-200 transition-colors"
          >
            <FolderOpen className="w-4 h-4" />
            Try the interactive desktop simulator
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {SUITE_APPS.map((app) => {
            const Icon = app.icon;
            return (
              <div
                key={app.name}
                className="rounded-2xl border border-white/10 bg-[#0c1322] p-6 flex flex-col justify-between gap-5 hover:border-white/20 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center ${app.accent}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-400 bg-white/5 border border-white/10 px-2.5 py-1 rounded-full">
                      {app.tag}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-white">{app.name}</h3>
                  <p className="text-sm text-slate-400 leading-relaxed">{app.summary}</p>
                </div>

                <ul className="space-y-2 pt-3 border-t border-white/10">
                  {app.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-xs text-slate-300">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom CTA */}
      <div className="rounded-2xl border border-blue-500/25 bg-gradient-to-r from-blue-600/15 via-[#0c1528] to-cyan-500/15 p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-bold text-white">Ready to experience Goshawk OS?</h2>
          <p className="text-sm text-slate-300">
            Download the live ISO or test Goshawk OS safely from a USB drive today.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('download')}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm transition-colors"
          >
            <Download className="w-4 h-4" />
            Download ISO
          </button>
          <button
            type="button"
            onClick={() => onNavigate('install')}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm border border-white/15 transition-colors"
          >
            Read Install Guide
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
