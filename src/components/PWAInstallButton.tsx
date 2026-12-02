import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Download, Smartphone, Share, PlusSquare, X, CheckCircle2 } from 'lucide-react';

interface PWAInstallButtonProps {
  className?: string;
  variant?: 'button' | 'badge' | 'compact' | 'bottom-nav';
  showLabel?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  className = '',
  variant = 'button',
  showLabel = true,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSModal, setShowIOSModal] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);

  // If app is already installed and running standalone, do not clutter UI
  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      setIsInstalling(true);
      await install();
      setIsInstalling(false);
    } else if (isIOS) {
      setShowIOSModal(true);
    } else {
      // Ambient browsers without direct prompt: show helpful instructions
      setShowIOSModal(true);
    }
  };

  return (
    <>
      {variant === 'bottom-nav' ? (
        <button
          type="button"
          onClick={handleInstallClick}
          className={`flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-all ${
            className || 'text-cyan-400 hover:text-white'
          }`}
          title="Install mydesktop App on your phone"
        >
          <div className="w-8 h-8 rounded-full bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center">
            <Download className="w-4 h-4 text-cyan-400 animate-pulse" />
          </div>
          <span>Install</span>
        </button>
      ) : variant === 'compact' ? (
        <button
          type="button"
          onClick={handleInstallClick}
          disabled={isInstalling}
          className={`vault-btn !h-8 text-xs flex items-center gap-1.5 border-cyan-500/40 text-cyan-300 hover:text-white hover:border-cyan-400 bg-cyan-950/30 cursor-pointer ${className}`}
          title="Install mydesktop on your phone home screen"
        >
          <Smartphone className="w-3.5 h-3.5 text-cyan-400" />
          {showLabel && <span>Install App</span>}
        </button>
      ) : (
        <button
          type="button"
          onClick={handleInstallClick}
          disabled={isInstalling}
          className={`vault-btn flex items-center gap-1.5 border-cyan-500/40 text-cyan-300 hover:text-white hover:border-cyan-400 bg-cyan-950/25 shadow-sm font-semibold cursor-pointer ${className}`}
          title="Install mydesktop as a standalone app"
        >
          <Download className="w-3.5 h-3.5 text-cyan-400" />
          {showLabel && <span>Install App</span>}
        </button>
      )}

      {/* iOS & Desktop Manual Installation Modal Guide */}
      {showIOSModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-2xl bg-[#0B1528] border border-white/15 p-5 shadow-2xl text-white space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center">
                  <Smartphone className="w-4.5 h-4.5 text-cyan-400" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Install mydesktop App</h3>
                  <p className="text-[11px] text-slate-400">Add to your Home Screen</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSModal(false)}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
              <p className="text-[11px] text-slate-300">
                Install <strong>mydesktop.club</strong> for instant full-screen wallpaper browsing, fast offline caching, and direct wallpaper downloads:
              </p>

              {isIOS ? (
                <ol className="space-y-2.5 bg-black/30 p-3 rounded-xl border border-white/5">
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#0A84FF]/20 text-[#0A84FF] font-bold flex items-center justify-center shrink-0 text-[10px]">
                      1
                    </span>
                    <span>
                      Tap the <strong>Share</strong> button <Share className="w-3.5 h-3.5 inline mx-1 text-[#0A84FF]" /> in your Safari bottom toolbar.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#0A84FF]/20 text-[#0A84FF] font-bold flex items-center justify-center shrink-0 text-[10px]">
                      2
                    </span>
                    <span>
                      Scroll down and tap <strong>Add to Home Screen</strong> <PlusSquare className="w-3.5 h-3.5 inline mx-1 text-emerald-400" />.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#0A84FF]/20 text-[#0A84FF] font-bold flex items-center justify-center shrink-0 text-[10px]">
                      3
                    </span>
                    <span>
                      Tap <strong>Add</strong> in the top right. Launch directly from your home screen!
                    </span>
                  </li>
                </ol>
              ) : (
                <ol className="space-y-2.5 bg-black/30 p-3 rounded-xl border border-white/5">
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#0A84FF]/20 text-[#0A84FF] font-bold flex items-center justify-center shrink-0 text-[10px]">
                      1
                    </span>
                    <span>
                      Open your browser menu (tap the three dots <span className="font-bold">⋮</span> in Chrome/Edge).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#0A84FF]/20 text-[#0A84FF] font-bold flex items-center justify-center shrink-0 text-[10px]">
                      2
                    </span>
                    <span>
                      Select <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#0A84FF]/20 text-[#0A84FF] font-bold flex items-center justify-center shrink-0 text-[10px]">
                      3
                    </span>
                    <span>Confirm to install the standalone application!</span>
                  </li>
                </ol>
              )}

              <div className="flex items-center gap-2 pt-1 text-[11px] text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Zero app store downloads, updates automatically</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowIOSModal(false)}
              className="vault-btn-primary w-full !h-9 text-xs font-bold cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
