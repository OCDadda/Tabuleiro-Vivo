import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// O servidor (economia + partidas online) roda em http://localhost:8787 (npm run server).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': `http://localhost:${process.env.ECONOMY_PORT ?? 8787}`,
      // Partidas online (WebSocket) no mesmo servidor.
      '/ws': { target: `ws://localhost:${process.env.ECONOMY_PORT ?? 8787}`, ws: true },
    },
  },
  worker: { format: 'es' },
  test: { environment: 'node' },
} as any);
