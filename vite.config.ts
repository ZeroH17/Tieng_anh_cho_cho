import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    open: false,
  },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('lucide-react')) return 'vendor-icons';
            if (
              id.includes('/react/') ||
              id.includes('\\react\\') ||
              id.includes('/react-dom/') ||
              id.includes('\\react-dom\\') ||
              id.includes('/scheduler/') ||
              id.includes('\\scheduler\\')
            ) {
              return 'vendor-react';
            }
            return 'vendor';
          }
          if (id.includes('dictionary-vi-offline.json')) return 'data-dictionary-vi';
          if (id.includes('dictionary-offline.json')) return 'data-dictionary';
          if (id.includes('reading-writing-a1.json')) return 'data-readwrite-a1';
          if (id.includes('lessons-voa.json')) return 'data-lessons-voa';
          if (id.includes('lessons-intermediate.json')) return 'data-lessons-intermediate';
          if (id.includes('lessons-basic.json')) return 'data-lessons-basic';
          if (id.includes('lessons-a1.json')) return 'data-lessons-a1';
          return undefined;
        },
      },
    },
  },
});
