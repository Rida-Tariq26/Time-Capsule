import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { handleCapsuleRequest } from './server/capsuleHandler.js';

function localCapsuleApiPlugin(): Plugin {
  return {
    name: 'local-capsule-api',
    configureServer(server) {
      server.middlewares.use('/api/capsule', (req, res, next) => {
        handleCapsuleRequest(req, res, { allowDevPreview1: true }).catch(next);
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/capsule', (req, res, next) => {
        handleCapsuleRequest(req, res, { allowDevPreview1: false }).catch(next);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localCapsuleApiPlugin()],
  build: {
    target: 'esnext',
    rollupOptions: {
      output: {
        manualChunks: {
          motion: ['framer-motion'],
          icons: ['lucide-react'],
        },
      },
    },
  },
});
