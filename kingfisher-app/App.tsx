import React, { useEffect } from 'react';
import { DesktopShopModal } from '../src/components/desktopshop/DesktopShopModal';
import { KingfisherContextProvider, useApp } from './stubAppContext';
import kingfisherIcon from '../kingfisher/assets/kingfisher.svg';

const KingfisherToastStack: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-[220] flex flex-col gap-2 max-w-sm pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const accent =
          t.type === 'error'
            ? 'border-rose-500/40 bg-[#1A1014]/95 text-rose-100'
            : t.type === 'warning'
            ? 'border-amber-500/40 bg-[#1B170E]/95 text-amber-100'
            : t.type === 'success'
            ? 'border-emerald-500/40 bg-[#0F1B15]/95 text-emerald-100'
            : 'border-blue-500/40 bg-[#101624]/95 text-slate-100';
        return (
          <div
            key={t.id}
            onClick={() => dismissToast(t.id)}
            className={`pointer-events-auto cursor-pointer rounded-lg border px-3.5 py-2.5 shadow-xl backdrop-blur-md transition-opacity ${accent}`}
          >
            <div className="text-xs font-semibold leading-tight">{t.title}</div>
            {t.message && <div className="mt-0.5 text-[11px] opacity-85 leading-snug">{t.message}</div>}
          </div>
        );
      })}
    </div>
  );
};

const KingfisherShell: React.FC = () => {
  const { showToast } = useApp();

  // If Kingfisher was launched with a .psd file from the file manager, fetch and dispatch it into the editor
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const token = params.get('token');
      const name = params.get('name') || '';
      if (token && name.toLowerCase().endsWith('.psd')) {
        fetch(`/api/initial-file?token=${encodeURIComponent(token)}`)
          .then((res) => {
            if (!res.ok) throw new Error('Could not read file');
            return res.blob();
          })
          .then((blob) => {
            const file = new File([blob], name, { type: 'application/octet-stream' });
            const dt = new DataTransfer();
            dt.items.add(file);
            const dropTarget = document.querySelector('input[type="file"][accept*=".psd"]') as HTMLInputElement | null;
            if (dropTarget) {
              dropTarget.files = dt.files;
              dropTarget.dispatchEvent(new Event('change', { bubbles: true }));
            }
          })
          .catch(() => {
            showToast({
              type: 'warning',
              title: 'Could Not Auto-Open PSD',
              message: 'Use File → Open or drag the PSD file onto the canvas.',
            });
          });
      }
    } catch {
      // ignore
    }
  }, [showToast]);

  return (
    <>
      <DesktopShopModal
        standalone={{
          appName: 'Kingfisher',
          iconSrc: kingfisherIcon,
          onExit: () => window.close(),
        }}
      />
      <KingfisherToastStack />
    </>
  );
};

export const KingfisherApp: React.FC = () => (
  <KingfisherContextProvider>
    <KingfisherShell />
  </KingfisherContextProvider>
);

export default KingfisherApp;
