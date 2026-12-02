import React from 'react';
import { useApp } from '../context/AppContext';
import { X, ShieldCheck, CheckCircle2, AlertTriangle, Sparkles, BookOpen } from 'lucide-react';

export const ClubRulesModal: React.FC = () => {
  const { isRulesModalOpen, setIsRulesModalOpen } = useApp();

  if (!isRulesModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto vault-modal-backdrop flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="fixed inset-0 -z-10" onClick={() => setIsRulesModalOpen(false)} />

      <div className="relative w-full max-w-2xl vault-panel rounded-[10px] p-6 sm:p-8 shadow-2xl space-y-6 text-[#F5F5F7]">
        <button
          onClick={() => setIsRulesModalOpen(false)}
          className="vault-btn !h-8 !w-8 !p-0 absolute top-4 right-4"
          title="Close rules"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3.5 pb-4 border-b border-white/10">
          <div className="p-2.5 rounded-[10px] bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight">
              Club Rules | mydesktop.club
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Read the club rules for sharing wallpapers and joining community discussions.
            </p>
          </div>
        </div>

        {/* Content list */}
        <div className="space-y-3 text-xs text-slate-200">
          <div className="vault-card rounded-[10px] p-4 space-y-1">
            <h3 className="font-bold text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              1. High-Resolution & Lossless Masters
            </h3>
            <p className="text-slate-300 leading-relaxed pl-6">
              Share wallpapers in Full HD (1920×1080), 2K (2560×1440), 4K (3840×2160), or 5K+ with crisp aspect ratios (Landscape, Portrait, Square, Ultrawide). Avoid heavy compression artifacts or upscaled low-res images.
            </p>
          </div>

          <div className="vault-card rounded-[10px] p-4 space-y-1">
            <h3 className="font-bold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              2. Clean Source & Watermark Policy
            </h3>
            <p className="text-slate-300 leading-relaxed pl-6">
              Wallpapers should be clean desktop backgrounds. Do not upload images containing prominent commercial logos, watermarks, social media handles, or promotional banners. Submissions with watermarks will be flagged or rejected during moderation.
            </p>
          </div>

          <div className="vault-card rounded-[10px] p-4 space-y-1">
            <h3 className="font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#409CFF]" />
              3. Age Verification & NSFW Policy
            </h3>
            <p className="text-slate-300 leading-relaxed pl-6">
              Sensitive or adult wallpapers must be explicitly marked as NSFW upon upload. Accessing 18+ wallpapers requires age confirmation via the date of birth prompt.
            </p>
          </div>

          <div className="vault-card rounded-[10px] p-4 space-y-1">
            <h3 className="font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-400" />
              4. Clubhouse Etiquette & Moderation
            </h3>
            <p className="text-slate-300 leading-relaxed pl-6">
              The Clubhouse is our community forum for sharing setups, discussing desktop customisation, and suggesting improvements. Be respectful, helpful, and keep shared screenshot file sizes reasonable to assist members on all connections.
            </p>
          </div>

          <div id="licensing" className="vault-card rounded-[10px] p-4 space-y-1">
            <h3 className="font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              5. Personal-Use Licensing &amp; Creator Rights
            </h3>
            <p className="text-slate-300 leading-relaxed pl-6">
              Wallpapers published on mydesktop.club are free to download for personal desktop, ultrawide, and mobile background customization. Original creators retain full copyright and attribution; bulk redistribution, re-licensing, or commercial resale without creator permission is prohibited.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end pt-3 border-t border-white/10">
          <button
            onClick={() => setIsRulesModalOpen(false)}
            className="vault-btn-primary"
          >
            I Understand & Agree
          </button>
        </div>
      </div>
    </div>
  );
};
