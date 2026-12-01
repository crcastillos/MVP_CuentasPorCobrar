import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      // Same-origin en desarrollo: la SPA llama a /api y Vite lo reenvía al backend.
      // Así las cookies (refresh token HttpOnly) funcionan sin SameSite=None.
      '/api': {
        target: process.env.TRIBUTO_API_PROXY_TARGET ?? 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
})
