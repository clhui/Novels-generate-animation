import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    proxy: {
      '/api': {
        target: 'http://localhost:3100',
        changeOrigin: true,
      },
      '/downloads': {
        target: 'http://localhost:3100',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:3100',
        changeOrigin: true,
      },
      '/ws-progress': {
        target: 'ws://localhost:3100',
        ws: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
  },
});
