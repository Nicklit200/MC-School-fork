import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './e2e', testMatch: 'lesson-recording.spec.mjs', workers: 2, fullyParallel: true, timeout: 120000,
  use: { baseURL: 'http://127.0.0.1:4185', browserName: 'chromium',
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
      args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }, permissions: ['camera', 'microphone'], trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: { command: 'node e2e/start-lesson-recording-vite.mjs', url: 'http://127.0.0.1:4185/e2e/fixtures/lesson-recording.html',
    timeout: 60000, reuseExistingServer: !process.env.CI },
});
