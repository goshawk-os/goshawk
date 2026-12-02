import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

let appMounted = false;
const mountApp = () => {
  if (appMounted) return;
  appMounted = true;
  const rootEl = document.getElementById('root');
  if (rootEl) {
    createRoot(rootEl).render(<App />);
  }
};

// If production SSR deferred main stylesheet for instant first-paint, wait for it before swapping out the SSR shell
if (typeof document !== 'undefined') {
  const cssLink = document.getElementById('mywp-main-css') as HTMLLinkElement | null;
  if (!cssLink || cssLink.media === 'all' || cssLink.dataset.loaded === '1') {
    mountApp();
  } else if (cssLink.sheet) {
    cssLink.media = 'all';
    cssLink.dataset.loaded = '1';
    mountApp();
  } else {
    const finishCss = () => {
      cssLink.media = 'all';
      cssLink.dataset.loaded = '1';
      mountApp();
    };
    cssLink.addEventListener('load', finishCss, { once: true });
    cssLink.addEventListener('error', finishCss, { once: true });
    window.setTimeout(finishCss, 2000);
  }
} else {
  mountApp();
}

// Activate web fonts immediately after initial load and defer SW registration past LCP/TTI quiet window
if (typeof window !== 'undefined') {
  window.addEventListener(
    'load',
    () => {
      const fontsLink = document.getElementById('mywp-fonts-css') as HTMLLinkElement | null;
      if (fontsLink && fontsLink.media !== 'all') {
        fontsLink.media = 'all';
      }
      window.setTimeout(() => {
        import('virtual:pwa-register')
          .then(({ registerSW }) => registerSW({ immediate: true }))
          .catch(() => {});
      }, 5500);
    },
    { once: true }
  );
}
