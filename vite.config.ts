import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [
    react(),
    {
      // GitHub Pages erlaubt keine eigenen Kopfzeilen, daher steht die Schutzregel in der Seite.
      name: 'schutzregel',
      apply: 'build',
      transformIndexHtml: () => [{
        tag: 'meta', injectTo: 'head-prepend',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'" },
      }],
    },
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['symbol.svg', 'symbol-180.png'],
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'], cleanupOutdatedCaches: true },
      manifest: {
        id: './', name: 'Gym', short_name: 'Gym', description: 'Private Trainings-App', lang: 'de',
        start_url: './', scope: './', display: 'standalone', orientation: 'portrait',
        background_color: '#0e0b09', theme_color: '#0e0b09',
        icons: [
          { src: 'symbol-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'symbol-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'symbol-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { environment: 'node' },
});
