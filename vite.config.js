import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const apiTarget = process.env.VITE_API_PROXY || 'http://localhost:5000'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    proxy: { '/api': apiTarget, '/uploads': apiTarget },
  },
  preview: {
    port: 5174,
    proxy: { '/api': apiTarget, '/uploads': apiTarget },
  },
})
