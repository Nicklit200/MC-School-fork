import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './e2e',
  testIgnore: ['board-zoom.spec.mjs', 'board-levels.spec.mjs', 'board-pages.spec.mjs', 'answers-panel.spec.mjs', '**/group1-readiness.spec.mjs', '**/audio-focus.spec.mjs', '**/page-photos.spec.mjs', '**/lesson-recording.spec.mjs', '**/reconnect-connect-race.spec.mjs', '**/floating-cameras.spec.mjs', '**/kolin*.spec.mjs', '**/generated-apps.spec.mjs'],
  timeout: 30000,
  use: { baseURL: 'http://127.0.0.1:4173', browserName: 'chromium', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: { command: 'npm run preview -- --host 127.0.0.1', url: 'http://127.0.0.1:4173', reuseExistingServer: !process.env.CI, timeout: 60000 },
});
