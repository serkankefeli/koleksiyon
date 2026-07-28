import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Local geliştirme için API hedefi — backend local çalışıyorsa http://127.0.0.1:4000
const API_TARGET = process.env.VITE_API_URL || 'http://127.0.0.1:4000'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: '0.0.0.0',
    proxy: {
      '/api': { target: API_TARGET, changeOrigin: true, secure: false },
      '/uploads': { target: API_TARGET, changeOrigin: true, secure: false },
      '/sitemap.xml': { target: API_TARGET, changeOrigin: true, secure: false },
      '/robots.txt': { target: API_TARGET, changeOrigin: true, secure: false },
    },
  },
})
