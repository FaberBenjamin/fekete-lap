import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

// This computer's WiFi address, so a TV page opened on localhost during `npm run dev`
// can show the phones a QR code they can actually reach.
function lanHost() {
  const ips = Object.values(os.networkInterfaces())
    .flat()
    .filter((a) => a?.family === 'IPv4' && !a.internal)
    .map((a) => a.address);
  const rank = (ip) => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : ip.startsWith('172.') ? 2 : 3);
  return ips.sort((a, b) => rank(a) - rank(b))[0] ?? '';
}

const page = (p) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig(({ command }) => ({
  // Relative paths: the site works under any address, e.g. https://<user>.github.io/<repo>/
  base: './',
  plugins: [react()],
  define: { __LAN_HOST__: JSON.stringify(command === 'serve' ? lanHost() : '') },
  server: { host: true },
  preview: { host: true },
  build: { rollupOptions: { input: { main: page('index.html'), tv: page('tv/index.html') } } },
}));
