import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    port: 4120,
    host: true,
    proxy: {
      '/api': {
        target: 'https://win.silverruler.cloud',
        changeOrigin: true,
      },
      '/assets': {
        target: 'https://gacha2.silverruler.cloud',
        changeOrigin: true,
      },
    },
  },
  build: {
    target: 'es2022',
  },
});
