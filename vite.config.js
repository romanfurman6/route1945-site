import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({ base: './', plugins: [react()], build: { rolldownOptions: { input: process.env.PREVIEW ? 'preview.html' : 'index.html' }, outDir: process.env.PREVIEW ? 'distp' : 'dist', target: 'es2022', chunkSizeWarningLimit: 900 } })
