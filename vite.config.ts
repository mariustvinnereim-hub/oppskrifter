import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// VITE_BASE is the folder the app is served from, e.g. "/handleliste/" on GitHub Pages.
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [react()],
})
