import React from 'react';
import { useApp } from '../context/AppContext';
import { MaintenanceSection } from '../types';
import {
  Wrench,
  Compass,
  MessagesSquare,
  Upload,
  Bookmark,
  ShieldAlert,
  ArrowRight,
  Monitor,
  Eye,
  Settings,
  Sparkles,
  Clock,
  X,
  Server,
  Lock,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';

interface Props {
  section: MaintenanceSection;
  isModal?: boolean;
  onCloseModal?: () => void;
  onBypass?: () => void;
}

export const UnderMaintenancePage: React.FC<Props> = ({
  section,
  isModal = false,
  onCloseModal,
  onBypass,
}) => {
  const {
    maintenanceSettings,
    setActiveTab,
    setAdminActiveTab,
    isAdmin,
    theme,
    toggleAdminBypass,
    adminBypassSections,
    setIsAuthModalOpen,
  } = useApp();

  const config = maintenanceSettings[section] || maintenanceSettings.siteWide;

  const getSectionDetails = () => {
    switch (section) {
      case 'siteWide':
        return {
          name: 'mydesktop.club',
          icon: <Server className="w-8 h-8 text-amber-400" />,
          accentColor: '#F59E0B',
          badgeText: 'HOST MIGRATION & MAINTENANCE',
          defaultTitle: 'mydesktop.club is Moving to Our New Home',
          defaultMessage:
            'We are currently transferring our infrastructure to our high-performance dedicated server. All 72 wallpapers, user accounts, and collections are safely preserved. We will be back online shortly!',
        };
      case 'wallscan':
        return {
          name: 'WallScan Mass Downloader',
          icon: <Compass className="w-8 h-8 text-cyan-400" />,
          accentColor: '#00F0FF',
          badgeText: 'WALLSCAN OFFLINE',
          defaultTitle: 'WallScan Under Scheduled Maintenance',
          defaultMessage:
            'WallScan mass wallpaper scraper & downloader is currently undergoing scheduled optimization and upstream API upgrades. We will be back online shortly.',
        };
      case 'clubhouse':
        return {
          name: 'Clubhouse Community Forum',
          icon: <MessagesSquare className="w-8 h-8 text-[#409CFF]" />,
          accentColor: '#0A84FF',
          badgeText: 'CLUBHOUSE OFFLINE',
          defaultTitle: 'The Clubhouse is Under Maintenance',
          defaultMessage:
            'The Clubhouse forum and community discussions are currently paused for scheduled maintenance and system tuning.',
        };
      case 'uploads':
        return {
          name: 'Wallpaper Uploads & Submissions',
          icon: <Upload className="w-8 h-8 text-emerald-400" />,
          accentColor: '#10B981',
          badgeText: 'UPLOADS PAUSED',
          defaultTitle: 'Uploads Temporarily Suspended',
          defaultMessage:
            'Wallpaper submissions and community uploads are temporarily paused while our moderation team clears the queue and upgrades processing.',
        };
      case 'collections':
        return {
          name: 'Moodboards & Collections',
          icon: <Bookmark className="w-8 h-8 text-indigo-400" />,
          accentColor: '#818CF8',
          badgeText: 'COLLECTIONS OFFLINE',
          defaultTitle: 'Collections Under Maintenance',
          defaultMessage:
            'Moodboards and Collections are currently undergoing database indexing and scheduled maintenance.',
        };
      case 'apexosDownloads':
        return {
          name: 'Goshawk OS ISO Downloads',
          icon: <Lock className="w-8 h-8 text-amber-400" />,
          accentColor: '#F59E0B',
          badgeText: 'GOSHAWK OS BUILD UPLOADING',
          defaultTitle: 'New Goshawk OS Build Uploading',
          defaultMessage:
            'A fresh Goshawk OS ISO build is currently being uploaded to Cloudflare R2 and verified. Downloads will resume shortly.',
        };
      case 'aiStudio':
        return {
          name: 'AI Wallpaper Studio',
          icon: <Sparkles className="w-8 h-8 text-purple-400" />,
          accentColor: '#A855F7',
          badgeText: 'AI STUDIO OFFLINE',
          defaultTitle: 'AI Wallpaper Studio Under Maintenance',
          defaultMessage:
            'AI Wallpaper Studio generation, prompt enhancement, and credit engine are temporarily paused for scheduled maintenance and capacity upgrades.',
        };
    }
  };

  const details = getSectionDetails();
  const title = config?.title?.trim() || details.defaultTitle;
  const message = config?.message?.trim() || details.defaultMessage;
  const estimatedReturn = config?.estimatedReturn?.trim() || 'Back online soon';

  const handleGoToAdminMaintenance = () => {
    if (onCloseModal) onCloseModal();
    setActiveTab('moderation');
    setAdminActiveTab('maintenance' as any);
  };

  const isBypassed = adminBypassSections[section];

  return (
    <div
      className={`w-full flex flex-col items-center justify-center ${
        isModal
          ? 'py-8 px-4 sm:px-6'
          : 'min-h-[580px] py-12 px-4 sm:px-6 lg:px-8'
      }`}
    >
      <div
        className={`w-full max-w-2xl rounded-[18px] border overflow-hidden shadow-2xl relative animate-in fade-in zoom-in-95 duration-200 ${
          (theme === 'light' || theme === 'passive')
            ? 'bg-white/95 border-slate-200 shadow-slate-200/50'
            : 'bg-[#070D1B]/95 border-white/15'
        }`}
      >
        {/* Top Decorative Ambient Strip */}
        <div
          className="h-1.5 w-full bg-gradient-to-r from-amber-500 via-[#0A84FF] to-cyan-400"
        />

        {/* Modal close button if in modal mode */}
        {isModal && onCloseModal && (
          <button
            type="button"
            onClick={onCloseModal}
            className={`absolute top-4 right-4 p-1.5 rounded-[8px] border cursor-pointer transition-colors ${
              (theme === 'light' || theme === 'passive')
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-500 border-slate-300'
                : 'bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border-white/10'
            }`}
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* Admin Super-Banner if admin is logged in */}
        {isAdmin && (
          <div
            className={`p-3.5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
              (theme === 'light' || theme === 'passive')
                ? 'bg-amber-50/90 border-amber-200 text-amber-900'
                : 'bg-amber-500/10 border-amber-500/20 text-amber-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
              <span className="text-xs font-bold">
                Admin Notice: This section is currently hidden from normal members.
              </span>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => {
                  toggleAdminBypass(section);
                  if (onBypass) onBypass();
                }}
                className={`px-2.5 py-1 rounded-[6px] text-xs font-bold border flex items-center gap-1.5 cursor-pointer transition-all ${
                  isBypassed
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : 'bg-amber-500 text-slate-900 border-amber-400 hover:bg-amber-400'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{isBypassed ? 'Maintenance Active (Click to Preview)' : 'Bypass to View Section'}</span>
              </button>

              <button
                type="button"
                onClick={handleGoToAdminMaintenance}
                className={`px-2.5 py-1 rounded-[6px] text-xs font-semibold border flex items-center gap-1 cursor-pointer transition-colors ${
                  (theme === 'light' || theme === 'passive')
                    ? 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                    : 'bg-black/40 text-slate-200 border-white/15 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Settings className="w-3 h-3" />
                <span>Admin Controls</span>
              </button>
            </div>
          </div>
        )}

        {/* Content Body */}
        <div className="p-6 sm:p-10 flex flex-col items-center text-center">
          {/* Animated Icon Container */}
          <div className="relative mb-6">
            <div
              className="w-20 h-20 rounded-2xl flex items-center justify-center border shadow-xl backdrop-blur-md relative z-10"
              style={{
                backgroundColor: (theme === 'light' || theme === 'passive') ? '#F1F5F9' : '#0A152E',
                borderColor: `${details.accentColor}50`,
                boxShadow: `0 0 35px ${details.accentColor}25`,
              }}
            >
              {details.icon}
            </div>

            {/* Glowing Wrench Sub-badge */}
            <div className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center font-bold shadow-lg border-2 border-[#070D1B] animate-bounce z-20">
              <Wrench className="w-4 h-4" />
            </div>
          </div>

          {/* Status Badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider mb-3 bg-amber-500/15 text-amber-500 border border-amber-500/30">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
            <span>{details.badgeText}</span>
          </div>

          {/* Heading */}
          <h2
            className={`text-xl sm:text-2xl font-black tracking-tight mb-3 ${
              (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
            }`}
          >
            {title}
          </h2>

          {/* Description */}
          <p
            className={`text-xs sm:text-sm max-w-lg leading-relaxed mb-6 ${
              (theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-300'
            }`}
          >
            {message}
          </p>

          {/* Estimated Return Status Box */}
          <div
            className={`w-full max-w-md p-3 rounded-[10px] border flex items-center justify-center gap-2 mb-8 ${
              (theme === 'light' || theme === 'passive')
                ? 'bg-slate-50 border-slate-200 text-slate-700'
                : 'bg-white/5 border-white/10 text-slate-300'
            }`}
          >
            <Clock className="w-4 h-4 text-[#409CFF]" />
            <span className="text-xs font-semibold">
              Estimated Return: <strong className={(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}>{estimatedReturn}</strong>
            </span>
          </div>

          {/* Site-Wide Migration Checklist */}
          {section === 'siteWide' && (
            <div className={`w-full max-w-md p-4 rounded-[12px] border text-left space-y-2.5 mb-6 ${
              (theme === 'light' || theme === 'passive') ? 'bg-slate-50 border-slate-200' : 'bg-black/40 border-white/10'
            }`}>
              <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400 font-bold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Migration Safeguards Active</span>
              </div>
              <div className="space-y-1.5 text-xs text-slate-300">
                <div className="flex items-center gap-2 text-emerald-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>All 72 community wallpapers safely preserved on disk</span>
                </div>
                <div className="flex items-center gap-2 text-emerald-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Embedded SQLite relational database ready</span>
                </div>
                <div className="flex items-center gap-2 text-amber-300">
                  <RefreshCw className="w-4 h-4 shrink-0 animate-spin" />
                  <span>Transferring traffic to new host &amp; media storage</span>
                </div>
              </div>
            </div>
          )}

          {/* Navigation Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3 w-full">
            {section === 'siteWide' ? (
              <>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="px-4 py-2.5 rounded-[10px] bg-white/10 hover:bg-white/15 text-white font-semibold text-xs sm:text-sm border border-white/15 flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Check Status</span>
                </button>

                {!isAdmin ? (
                  <button
                    type="button"
                    onClick={() => setIsAuthModalOpen(true)}
                    className="px-4 py-2.5 rounded-[10px] bg-[#0A84FF] hover:bg-blue-600 text-white font-bold text-xs sm:text-sm shadow-lg shadow-[#0A84FF]/25 flex items-center gap-2 cursor-pointer transition-all hover:scale-[1.02]"
                  >
                    <Lock className="w-4 h-4" />
                    <span>Administrator Access</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        toggleAdminBypass('siteWide');
                        if (onBypass) onBypass();
                      }}
                      className="px-4 py-2.5 rounded-[10px] bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-emerald-600/25 flex items-center gap-2 cursor-pointer transition-all"
                    >
                      <Eye className="w-4 h-4" />
                      <span>{isBypassed ? 'Maintenance Active (Preview)' : 'Bypass & Enter Site'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleGoToAdminMaintenance}
                      className="px-4 py-2.5 rounded-[10px] bg-white/10 hover:bg-white/20 text-white font-semibold text-xs sm:text-sm border border-white/15 flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Settings className="w-4 h-4 text-amber-400" />
                      <span>Admin Controls</span>
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (onCloseModal) onCloseModal();
                    setActiveTab('gallery');
                  }}
                  className="px-5 py-2.5 rounded-[10px] bg-[#0A84FF] hover:bg-blue-600 text-white font-bold text-xs sm:text-sm shadow-lg shadow-[#0A84FF]/25 flex items-center gap-2 cursor-pointer transition-all hover:scale-[1.02]"
                >
                  <Monitor className="w-4 h-4" />
                  <span>Explore Wallpaper Gallery</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={handleGoToAdminMaintenance}
                    className={`px-4 py-2.5 rounded-[10px] font-semibold text-xs sm:text-sm border flex items-center gap-2 cursor-pointer transition-colors ${
                      (theme === 'light' || theme === 'passive')
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
                        : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
                    }`}
                  >
                    <Settings className="w-4 h-4 text-amber-400" />
                    <span>Manage Maintenance in Admin</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Footer Accent Note */}
        <div
          className={`px-6 py-3 border-t text-[11px] text-center ${
            (theme === 'light' || theme === 'passive')
              ? 'bg-slate-50 border-slate-200 text-slate-500'
              : 'bg-black/30 border-white/10 text-slate-400'
          }`}
        >
          <span>
            mydesktop.club engineering is actively working to make this experience faster and better. Thank you for your patience!
          </span>
        </div>
      </div>
    </div>
  );
};
