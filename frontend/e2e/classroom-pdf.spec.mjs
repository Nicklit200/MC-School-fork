import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Public smoke test. Full upload/render flow requires seeded classroom credentials.
test('production frontend bundle loads without a fatal browser error', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const response = await page.goto('/');
  expect(response?.ok()).toBeTruthy();
  await expect(page.locator('body')).toBeVisible();
  expect(errors).toEqual([]);
});

test('legacy iOS health probe recognizes a fixed fullscreen classroom', async ({ page }) => {
  await page.setContent('<!doctype html><div id="root"><div class="online-class-room online-class-room--original-v3 lk-room-container">Lesson</div></div>');
  for (const file of ['index.css', 'online-classes.css', 'styles/whiteboard-original-v3.css']) {
    await page.addStyleTag({ content: readFileSync(new URL('../src/' + file, import.meta.url), 'utf8') });
  }
  const health = await page.evaluate(() => {
    const root = document.getElementById('root');
    const room = root.querySelector('.online-class-room');
    return {
      position: getComputedStyle(room).position,
      roomHeight: room.getBoundingClientRect().height,
      rootHeight: root.getBoundingClientRect().height,
      legacyReady: Boolean(root.firstElementChild && !root.querySelector('[data-mindcrafti-state=loading]') &&
        root.getBoundingClientRect().height > 0 && getComputedStyle(root).visibility !== 'hidden' &&
        getComputedStyle(root).display !== 'none'),
    };
  });
  expect(health.position).toBe('fixed');
  expect(health.roomHeight).toBeGreaterThan(0);
  expect(health.rootHeight).toBeGreaterThan(0);
  expect(health.legacyReady).toBe(true);
});
