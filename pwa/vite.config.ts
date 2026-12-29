import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/icon-192.svg', 'icons/icon-512.svg', 'fonts/archivo_variable.ttf'],
      manifest: {
        name: 'NeaCode — UNINA Informatica',
        short_name: 'NeaCode',
        description: 'PWA della community studentesca di Informatica UNINA Federico II: archivio materiali, orario, esami, libretto e calcolo laurea.',
        theme_color: '#1D4ED8',
        background_color: '#0A111F',
        display: 'standalone',
        orientation: 'portrait-primary',
        start_url: '/',
        scope: '/',
        lang: 'it',
        categories: ['education', 'productivity', 'utilities'],
        icons: [
          {
            src: 'icons/icon-192.svg',
            sizes: '192x192',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
          {
            src: 'icons/icon-512.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,ttf}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/carloj005\.github\.io\/UNINA-INFORMATICA\/api\/v1\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'unina-api-cache',
              expiration: {
                maxEntries: 30,
                maxAgeSeconds: 60 * 60 * 24 * 7,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/raw\.githubusercontent\.com\/Carloj005\/UNINA-INFORMATICA\/status-data\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'unina-status-cache',
              expiration: {
                maxEntries: 5,
                maxAgeSeconds: 60 * 15,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
