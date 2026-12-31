import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// @ts-ignore plain module shared with the e2e servers
import { kolynRuntimePlugin } from './kolynRuntimeHeaders.mjs';

// Dev server runs on 5173 (allowed by the backend CORS defaults).
export default defineConfig({
  plugins: [react(), kolynRuntimePlugin()],
  build: { rollupOptions: { input: ['index.html', 'racer-v6/private.html', 'sever/index.html', 'sever/kent/index.html', 'sever/vip/index.html'] } },
  server: {
    port: 5173,
  },
});
