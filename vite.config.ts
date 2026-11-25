import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { normalizeBasePath } from './src/base-path'
import { cspMetaPlugin } from './src/csp'

// GitHub Pages: BASE_PATH=/<repo>/ setzen, sonst "/".
const base = normalizeBasePath(process.env.BASE_PATH)

export default defineConfig({
  base,
  plugins: [
    react(),
    cspMetaPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Fitness Tracker',
        short_name: 'Fitness',
        description: 'Essen, Training und Körpergewicht tracken – lokal auf dem Gerät.',
        lang: 'de',
        display: 'standalone',
        orientation: 'portrait',
        // relativ zum Manifest, passt damit immer zu base
        start_url: './',
        scope: './',
        id: './',
        theme_color: '#ffffff',
        background_color: '#ffffff',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        navigateFallback: `${base}index.html`,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    globals: false,
  },
})