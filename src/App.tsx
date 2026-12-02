import React, { Suspense, lazy } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GoshawkSiteShell } from './components/goshawk-site/GoshawkSiteShell';

const GoshawkOfficeApp = lazy(() =>
  import('../goshawk-office-app/App').then((m) => ({ default: m.GoshawkOfficeApp }))
);
const CondorApp = lazy(() =>
  import('../condor-app/App').then((m) => ({ default: m.CondorApp }))
);
const GoshawkR2UploaderApp = lazy(() =>
  import('./components/goshawk-r2/GoshawkR2UploaderApp').then((m) => ({
    default: m.GoshawkR2UploaderApp,
  }))
);

function getRequestedOfficeMode(): 'writer' | 'sheets' | null {
  if (typeof window === 'undefined') return null;
  const path = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const appParam = (params.get('app') || '').toLowerCase();
  if (
    path === '/sheets' ||
    path.startsWith('/sheets/') ||
    path === '/gannet' ||
    path.startsWith('/gannet/') ||
    path === '/gannet-sheets' ||
    path.startsWith('/gannet-sheets/') ||
    path === '/office/sheets' ||
    appParam === 'sheets' ||
    appParam === 'gannet'
  ) {
    return 'sheets';
  }
  if (
    path === '/writer' ||
    path.startsWith('/writer/') ||
    path === '/swift' ||
    path.startsWith('/swift/') ||
    path === '/swift-writer' ||
    path.startsWith('/swift-writer/') ||
    path === '/office' ||
    path.startsWith('/office/') ||
    appParam === 'office' ||
    appParam === 'writer' ||
    appParam === 'swift'
  ) {
    return 'writer';
  }
  return null;
}

function isCondorRequested(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const appParam = (params.get('app') || '').toLowerCase();
  return path === '/condor' || path.startsWith('/condor/') || appParam === 'condor';
}

function isGoshawkR2Requested(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const appParam = (params.get('app') || '').toLowerCase();
  return (
    path === '/r2-uploader' ||
    path.startsWith('/r2-uploader/') ||
    path === '/r2' ||
    path.startsWith('/r2/') ||
    appParam === 'r2-uploader' ||
    appParam === 'r2'
  );
}

export const App: React.FC = () => {
  if (isGoshawkR2Requested()) {
    return (
      <ErrorBoundary>
        <Suspense
          fallback={
            <div className="h-screen w-screen flex items-center justify-center bg-[#0B0F17] text-slate-300 text-sm font-medium">
              Loading Goshawk R2 Uploader…
            </div>
          }
        >
          <GoshawkR2UploaderApp />
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (isCondorRequested()) {
    return (
      <ErrorBoundary>
        <Suspense
          fallback={
            <div className="h-screen w-screen flex items-center justify-center bg-[#0B0F17] text-slate-300 text-sm font-medium">
              Loading Condor App Manager…
            </div>
          }
        >
          <CondorApp />
        </Suspense>
      </ErrorBoundary>
    );
  }

  const officeMode = getRequestedOfficeMode();
  if (officeMode) {
    return (
      <ErrorBoundary>
        <Suspense
          fallback={
            <div className="h-screen w-screen flex items-center justify-center bg-[#F3F2F1] text-slate-700 text-sm font-medium">
              Loading Goshawk Office…
            </div>
          }
        >
          <GoshawkOfficeApp initialMode={officeMode} />
        </Suspense>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <GoshawkSiteShell />
    </ErrorBoundary>
  );
};

export default App;
