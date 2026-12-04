import React from 'react';
import {
  ArrowRight,
  Download,
  Monitor,
  Sliders,
  ShieldCheck,
  Layers,
  BookOpen,
  MessageSquare,
  Check,
  ShoppingBag,
  Usb,
  Gamepad2,
} from 'lucide-react';
import { GoshawkOSLivePreview } from '../GoshawkOSLivePreview';
import heroWorkstationImg from '../../assets/images/apexos_hero_desktop_1795349998610.jpg';
import gamingRigImg from '../../assets/images/calamares_slide_gaming_1795182150295.jpg';
import themesShowcaseImg from '../../assets/images/apexos_themes_showcase_1795349998654.jpg';
import type { GoshawkPageId, GoshawkReleaseInfo } from './types';

interface GoshawkHomePageProps {
  releaseInfo: GoshawkReleaseInfo;
  onNavigate: (page: GoshawkPageId, threadId?: string | null) => void;
}

export const GoshawkHomePage: React.FC<GoshawkHomePageProps> = ({ releaseInfo, onNavigate }) => {
  const scrollToPreview = () => {
    const el = document.getElementById('goshawk-live-preview');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="w-full">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-white/[0.08]">
        <div
          className="pointer-events-none absolute inset-0 opacity-45"
          style={{
            background:
              'radial-gradient(900px 460px at 78% 18%, rgba(10,132,255,0.16), transparent 65%), radial-gradient(620px 380px at 14% 75%, rgba(245,158,11,0.06), transparent 65%)',
          }}
        />
        <div className="relative max-w-7xl mx-auto px-5 sm:px-8 pt-14 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <p className="text-[13px] font-medium text-[#409CFF]">
                Goshawk OS {releaseInfo.version} · Free PC &amp; Gaming Operating System
              </p>

              <h1 className="text-[36px] sm:text-[48px] lg:text-[54px] font-extrabold tracking-[-0.03em] leading-[1.06] text-white">
                A fast, familiar PC — without the clutter.
              </h1>

              <p className="text-[16px] sm:text-[17px] leading-[1.65] text-slate-300 max-w-xl">
                Goshawk OS turns any 64-bit desktop or laptop into a clean, responsive workstation
                and gaming PC in 15 minutes. Install apps in one click with Condor, run Windows
                apps inside Mockingbird, and switch frosted-glass themes effortlessly.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('download')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0A84FF] hover:bg-[#2B96FF] text-white text-[14px] font-semibold transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Goshawk OS</span>
                </button>
                <button
                  type="button"
                  onClick={scrollToPreview}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-white/[0.14] bg-white/[0.04] hover:bg-white/[0.09] text-white text-[14px] font-semibold transition-colors cursor-pointer"
                >
                  <Monitor className="w-4 h-4 text-[#38BDF8]" />
                  <span>Try Live Desktop Preview</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-[13px] text-slate-300">
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Zero ads or forced updates</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Steam &amp; NVIDIA ready</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Keep Windows side-by-side</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-2xl overflow-hidden border border-white/[0.12] bg-[#0F141E] shadow-2xl">
                <img
                  src={heroWorkstationImg}
                  alt="Goshawk OS Workstation"
                  className="w-full aspect-[16/10] object-cover"
                />
                <div className="px-5 py-3.5 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-[12px] text-slate-400">
                  <span>KDE Plasma 6 Wayland · BORE + scx_lavd</span>
                  <span className="text-sky-300 font-medium">{releaseInfo.isoFilename}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Live Desktop Simulator */}
      <section id="goshawk-live-preview" className="border-b border-white/[0.08] bg-[#0B0F17]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16">
          <div className="max-w-2xl mb-8 space-y-2">
            <p className="text-[13px] font-semibold text-[#38BDF8]">Interactive Desktop Tour</p>
            <h2 className="text-[28px] sm:text-[34px] font-bold tracking-[-0.02em] text-white">
              Test Goshawk OS right in your browser
            </h2>
            <p className="text-[15px] text-slate-400 leading-relaxed">
              Switch between Goshawk Dark, Goshawk Light, and Goshawk Coast themes, open Condor
              App Store, drag windows, and try System Settings before downloading.
            </p>
          </div>

          <GoshawkOSLivePreview
            theme="dark"
            panelSurface="bg-[#111620] border-white/[0.1]"
            headingText="text-white"
            bodyText="text-slate-300"
            mutedText="text-slate-400"
            accentText="text-[#38BDF8]"
            dividerClass="border-white/[0.08]"
          />
        </div>
      </section>

      {/* Everyday Pillars */}
      <section className="border-b border-white/[0.08]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: <ShoppingBag className="w-5 h-5 text-[#38BDF8]" />,
                title: 'Condor One-Click App Store',
                desc: 'Install, update, or cleanly remove apps from Flathub and CachyOS repos, or drag-and-drop any .AppImage onto Condor to add it to your menu.',
              },
              {
                icon: <Layers className="w-5 h-5 text-[#38BDF8]" />,
                title: 'Mockingbird Windows & Linux VMs',
                desc: 'Run Windows 11 or Linux distros in hardware-accelerated KVM/QEMU with Coherence mode, a native Windows Start Menu dock widget, seamless Full Desktop switching, and .exe/.msi auto-launch.',
              },
              {
                icon: <Gamepad2 className="w-5 h-5 text-[#38BDF8]" />,
                title: 'Tuned for Smooth PC Gaming',
                desc: 'Ships with the BORE gaming kernel, scx_lavd scheduler, NVIDIA Open KMS, Steam Proton, Gamescope, MangoHud, and NTSync pre-enabled.',
              },
              {
                icon: <Sliders className="w-5 h-5 text-[#38BDF8]" />,
                title: 'Four Frosted-Glass Themes',
                desc: 'Swap between Goshawk Dark, Soft Dove Light, Coast Dark, and Coast Light with magnifying dock and crisp 4K wallpapers.',
              },
              {
                icon: <ShieldCheck className="w-5 h-5 text-[#38BDF8]" />,
                title: 'Built-In Native Utilities',
                desc: 'Includes Vulture PC Cleaner, Merlin Assistant with Live USB Boot Rescue, Lyrebird Music Player, and Aegis Private Browser.',
              },
              {
                icon: <Usb className="w-5 h-5 text-[#38BDF8]" />,
                title: '15-Minute Graphical Setup',
                desc: 'Try everything safely from a Live USB first, then install cleanly or dual-boot beside Windows with the guided Calamares installer.',
              },
            ].map((card) => (
              <div
                key={card.title}
                className="rounded-2xl border border-white/[0.08] bg-[#0F141E] p-6 space-y-3"
              >
                <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-400/20 flex items-center justify-center">
                  {card.icon}
                </div>
                <h3 className="text-[17px] font-bold text-white">{card.title}</h3>
                <p className="text-[14px] leading-relaxed text-slate-400">{card.desc}</p>
              </div>
            ))}
          </div>

          {/* Showcase split */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl overflow-hidden border border-white/[0.1] bg-[#0F141E] flex flex-col">
              <img
                src={themesShowcaseImg}
                alt="Goshawk OS Light and Dark Themes"
                className="w-full h-60 object-cover"
              />
              <div className="p-6 space-y-2 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <h3 className="text-[20px] font-bold text-white">
                    Designed to feel effortless from day one
                  </h3>
                  <p className="text-[14px] text-slate-400 leading-relaxed">
                    Choose a classic centered taskbar or the top-bar Goshawk Coast dock in one
                    click—no config files or terminal tweaks needed.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('features')}
                  className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#38BDF8] hover:text-sky-300 pt-3 cursor-pointer"
                >
                  <span>Explore all Goshawk OS features</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="rounded-2xl overflow-hidden border border-white/[0.1] bg-[#0F141E] flex flex-col">
              <img
                src={gamingRigImg}
                alt="Goshawk OS Gaming Engine"
                className="w-full h-60 object-cover"
              />
              <div className="p-6 space-y-2 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <h3 className="text-[20px] font-bold text-white">
                    Ready for Steam, Proton &amp; high-refresh displays
                  </h3>
                  <p className="text-[14px] text-slate-400 leading-relaxed">
                    Wayland Adaptive Sync (VRR), NVIDIA Open drivers, 10 GB shader cache, and
                    GameMode work immediately after installation.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('install')}
                  className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#38BDF8] hover:text-sky-300 pt-3 cursor-pointer"
                >
                  <span>Read the 15-minute setup guide</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA Strip */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-14">
        <div className="rounded-2xl border border-white/[0.1] bg-[#0F141E] p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <h2 className="text-[24px] font-bold text-white">Ready to try Goshawk OS?</h2>
            <p className="text-[14px] text-slate-400">
              Download the free ISO, follow our plain-English guide, or ask a question in the Help
              Forum.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('download')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A84FF] hover:bg-[#2B96FF] text-white text-[14px] font-semibold cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Free</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('faqs')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/[0.12] hover:bg-white/[0.06] text-slate-200 text-[14px] font-medium cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>Read FAQs</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('forum')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/[0.12] hover:bg-white/[0.06] text-slate-200 text-[14px] font-medium cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Help Forum</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
