import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'
import { readBuild } from './scripts/updates.mjs'

export default defineConfig(({ mode }) => ({
  // the desktop app has a second window, the mini player
  build: mode === 'desktop' ? { rollupOptions: { input: ['index.html', 'widget.html'] } } : {},
  plugins: [
    react(),
    {
      // the last-updated date and build number of this build
      name: 'saafy-build',
      resolveId: (id) => (id === 'virtual:saafy-build' ? '\0saafy-build' : null),
      load: (id) => (id === '\0saafy-build'
        ? Object.entries(readBuild()).map(([k, v]) => `export const ${k} = ${JSON.stringify(v)}`).join('\n')
        : null),
    },
    {
      name: 'saafy-backend',
      // Loaded only for the dev server: the backend checks runtime secrets as soon as it is
      // imported, and a production build must not need them.
      async configureServer(server) {
        const { viteBackendMiddleware } = await import('./src/backend/server.js')
        server.middlewares.use(viteBackendMiddleware)
      }
    },
    VitePWA({
      // The app asks before swapping in a new version, so a song is never cut off by an update.
      registerType: 'prompt',
      injectRegister: null,
      includeAssets: ['logo.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: 'Saafy',
        short_name: 'Saafy',
        description: 'Stream music, build playlists and get recommendations that fit your taste.',
        lang: 'en',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#07070b',
        theme_color: '#07070b',
        categories: ['music', 'entertainment'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Search', short_name: 'Search', url: '/#/search', icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Your library', short_name: 'Library', url: '/#/library', icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }] },
        ],
      },
      workbox: {
        // The app shell only. The 2048px logo files are huge and never shown in the UI.
        globPatterns: ['**/*.{js,css,html,svg,woff2}', 'icons/*.png'],
        // Voice-mode workers are large and only loaded on demand, so they stay out of the install-time cache.
        globIgnores: ['logo.png', 'icon.png', 'assets/*.worker-*.js', 'assets/ort*', 'assets/*.wasm'],
        navigateFallback: '/index.html',
        // Server routes and the speech models must never be answered by the app shell.
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        runtimeCaching: [
          // Album art: it never changes, and it makes lists load instantly on a second visit.
          {
            urlPattern: ({ request, url }) => request.destination === 'image' && /(saavncdn|jiocdn|jiosaavn)\.com$/.test(url.hostname),
            handler: 'CacheFirst',
            options: { cacheName: 'saafy-covers', expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 30 }, cacheableResponse: { statuses: [0, 200] } },
          },
          // Song search and browse: fresh when online, the last copy when not.
          {
            urlPattern: ({ url }) => url.hostname === 'saafy-api.atharva070720.workers.dev',
            handler: 'NetworkFirst',
            options: { cacheName: 'saafy-catalogue', networkTimeoutSeconds: 4, expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 }, cacheableResponse: { statuses: [200] } },
          },
          // Own server calls (accounts, playlists, the assistant) and audio are never cached.
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
}))
