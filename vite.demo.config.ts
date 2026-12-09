import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

// Preview the UI with fake in-browser data: `npm run demo`
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@supabase/supabase-js': fileURLToPath(new URL('./demo/fake-supabase.ts', import.meta.url)) } },
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('demo'),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('demo'),
  },
})
