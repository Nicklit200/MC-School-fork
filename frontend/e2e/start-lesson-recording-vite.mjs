import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, preview } from 'vite';
import react from '@vitejs/plugin-react';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, '../../lesson-recording-browser-dist');
await build({ root, configFile: false, plugins: [react()], build: {
  outDir, emptyOutDir: false, rollupOptions: { input: resolve(root, 'e2e/fixtures/lesson-recording.html') },
} });
await preview({ root, configFile: false, build: { outDir }, preview: { host: '127.0.0.1', port: 4185, strictPort: true } });
