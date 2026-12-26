import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  optimizeDeps: {
    // Los selectores de las pantallas diferidas deben estar listos antes de navegar.
    include: ['cmdk', '@radix-ui/react-popover', '@radix-ui/react-select'],
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // El reconciliador de PDF comparte React con la SPA. Mantenerlos separados.
            { name: 'react', test: /[\\/]node_modules[\\/]react[\\/]/, priority: 10 },
            { name: 'pdf-fonts', test: /[\\/]node_modules[\\/]fontkit[\\/]/ },
            { name: 'pdf-writer', test: /[\\/]node_modules[\\/](?:@react-pdf[\\/]pdfkit|pdfkit)[\\/]/ },
            { name: 'pdf-reconciler', test: /[\\/]node_modules[\\/]@react-pdf[\\/]reconciler[\\/]/ },
          ],
        },
      },
    },
  },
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
