import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'saafy-backend',
      // Loaded only for the dev server: the backend checks runtime secrets as soon as it is
      // imported, and a production build must not need them.
      async configureServer(server) {
        const { viteBackendMiddleware } = await import('./src/backend/server.js')
        server.middlewares.use(viteBackendMiddleware)
      }
    }
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
