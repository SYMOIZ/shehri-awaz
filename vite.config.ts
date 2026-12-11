/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative base so the same build works on Vercel and inside the Capacitor Android WebView.
export default defineConfig({
  base: './',
  plugins: [react()],
  // `npm run dev:api` serves /api locally on port 3001
  server: { proxy: { '/api': 'http://localhost:3001' } },
  build: {
    chunkSizeWarningLimit: 700,
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
})
