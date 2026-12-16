import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In dev, run `npm run dev:server` (port 3000) next to `npm run dev`; Vite proxies the socket.
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    proxy: { '/ws': { target: 'ws://localhost:3000', ws: true } },
  },
});
