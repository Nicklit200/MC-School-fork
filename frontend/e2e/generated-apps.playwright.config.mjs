import { defineConfig } from '@playwright/test';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const frontendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export default defineConfig({
  testDir: '.', testMatch: 'generated-apps.spec.mjs', workers: 1, timeout: 60000,
  outputDir: resolve(frontendRoot, 'test-results/generated-apps'),
  use: { baseURL: 'http://127.0.0.1:4187', browserName: 'chromium', viewport: { width: 1500, height: 1000 },
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined },
    trace: 'off', screenshot: 'only-on-failure' },
  webServer: { command: 'node e2e/generated-apps-start-vite.mjs', url: 'http://127.0.0.1:4187/e2e/generated-apps.html',
    cwd: frontendRoot, reuseExistingServer: !process.env.CI, timeout: 180000 },
});
