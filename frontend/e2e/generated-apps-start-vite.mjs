// Production-like server for the generated app suite: built bundle, the real main-app CSP on the page,
// and the real runtime headers on /kolyn-runtime/ (see kolynRuntimeHeaders.mjs and nginx.conf.template).
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, preview } from 'vite';
import react from '@vitejs/plugin-react';
import { kolynRuntimePlugin } from '../kolynRuntimeHeaders.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'test-results/generated-apps-build');
await build({ root, configFile: false, plugins: [react()], resolve: { preserveSymlinks: true }, logLevel: 'warn',
  build: { outDir, emptyOutDir: true, rollupOptions: { input: resolve(root, 'e2e/generated-apps.html') } } });
const server = await preview({ root, configFile: false, build: { outDir }, plugins: [kolynRuntimePlugin({ mainCsp: true })],
  preview: { host: '127.0.0.1', port: 4187, strictPort: true } });
server.printUrls();
