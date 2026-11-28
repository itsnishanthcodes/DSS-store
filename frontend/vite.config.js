import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  build: {
    target: 'es2022',
    // Hashed build output goes to /static so it can be cached forever (see public/_headers)
    // without touching the un-hashed banner images that live under /assets.
    assetsDir: 'static',
    // Inline only tiny assets; larger images stay as separate cacheable files.
    assetsInlineLimit: 4096,
    rolldownOptions: {
      output: {
        // Long-lived vendor chunks: app deploys don't invalidate the cached React runtime,
        // and heavy libraries only load with the routes that use them.
        advancedChunks: {
          groups: [
            { name: 'react-vendor', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 30 },
            { name: 'three', test: /node_modules[\\/]three[\\/]/, priority: 20 },
            { name: 'gsap', test: /node_modules[\\/]gsap[\\/]/, priority: 20 },
          ],
        },
      },
    },
  },
  server: {
    host: true,
    allowedHosts: [
      '2407-2409-40f4-2018-bdaa-fdc2-ffec-c4bb-d848.ngrok-free.app',
      '.ngrok-free.app',
    ],
  },
});
