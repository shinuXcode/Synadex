import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'maskable-512.png'],
      manifest: {
        name: 'Synadex — Study Operating System',
        short_name: 'Synadex',
        description: 'Zero-cost, offline-first intelligent study operating system.',
        theme_color: '#0f0f0e',
        background_color: '#0f0f0e',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,wasm,woff2}'],
        clientsClaim: true,
        skipWaiting: true
      }
    })
  ],
  optimizeDeps: {
    exclude: ['@sqlite.org/sqlite-wasm']
  },
  worker: {
    format: 'es'
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('@sqlite.org/sqlite-wasm')) return 'sqlite-wasm';
          if (id.includes('node_modules/dexie')) return 'dexie';
          if (id.includes('node_modules/katex')) return 'katex';
          if (id.includes('node_modules/cytoscape')) return 'cytoscape';
          if (id.includes('node_modules/pdfjs-dist')) return 'pdfjs';
          if (id.includes('node_modules/ts-fsrs')) return 'fsrs';
          if (id.includes('node_modules/perfect-freehand')) return 'freehand';
          if (id.includes('node_modules/motion') || id.includes('node_modules/framer-motion')) return 'motion-vendor';
          if (id.includes('node_modules/gsap') || id.includes('node_modules/lenis')) return 'gsap-lenis';
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) return 'react-vendor';
          if (id.includes('node_modules/lucide-react')) return 'icons';
          return undefined;
        }
      }
    }
  }
});
