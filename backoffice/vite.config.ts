import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';

/**
 * Builds the standalone /admin Back Office directly into <repo-root>/admin
 * so Vercel serves it cleanly at https://www.taieb-lexpert.com/admin
 * alongside your existing public website and /api/contact serverless function.
 */
export default defineConfig({
  base: '/admin/',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: '../admin',
    emptyOutDir: true,
    sourcemap: false,
  },
});
