/* global process */
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Adresa backendului pentru serverul de dezvoltare
const API_TARGET = process.env.TAPPAY_API_TARGET || 'http://localhost:3000'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,

    // Permite accesul prin tunelul Cloudflare (adrese *.trycloudflare.com),
    // pornit cu start-global.bat din folderul principal al proiectului
    allowedHosts: ['.trycloudflare.com'],

    // Cererile catre backend trec prin serverul Vite, ca aplicatia sa aiba
    // o singura adresa (necesar pentru tunel si pentru acces de pe telefon)
    proxy: {
      '/api': { target: API_TARGET, changeOrigin: true },
      '/socket.io': { target: API_TARGET, changeOrigin: true, ws: true },
      '/reset-password': { target: API_TARGET, changeOrigin: true },
    },
  },
})
