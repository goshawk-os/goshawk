import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const WORKSPACE_ROOT = process.cwd();

const stubEmpty = path.resolve(WORKSPACE_ROOT, 'kingfisher-app/stubEmpty.tsx');
const stubAppContext = path.resolve(WORKSPACE_ROOT, 'kingfisher-app/stubAppContext.tsx');

export default defineConfig({
  root: path.resolve(WORKSPACE_ROOT, 'kingfisher-app'),
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      { find: '../../context/AppContext', replacement: stubAppContext },
      { find: '../AiWallpaperStudioModal', replacement: stubEmpty },
      { find: '../WallpaperUpscalerModal', replacement: stubEmpty },
      { find: '../DeviceMockupModal', replacement: stubEmpty },
      { find: '../MultiDisplayModal', replacement: stubEmpty },
      { find: '../../utils/dbStorage', replacement: stubEmpty },
      { find: '../../utils/studioWindowClasses', replacement: stubEmpty },
    ],
  },
  build: {
    outDir: path.resolve(WORKSPACE_ROOT, 'kingfisher/web'),
    emptyOutDir: true,
    sourcemap: false,
    minify: 'esbuild',
    rollupOptions: {
      output: {
        manualChunks: undefined,
      },
    },
  },
});
