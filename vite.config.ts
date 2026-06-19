import { defineConfig } from 'vite'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    // Must come before the React plugin so route codegen runs first.
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  // sql.js is CJS/UMD: let Vite pre-bundle it (do NOT exclude, or the default
  // import breaks). The .wasm is handled via a `?url` import, not optimizeDeps.
  optimizeDeps: {
    include: ['sql.js'],
  },
})
