import { test, expect } from '@playwright/test';

async function openBoard(page, query = '') {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`/e2e/fixtures/board-levels.html${query}`);
  await expect(page.locator('.whiteboard__surface').first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.boardLevelsFixture.images()[0]?.length ?? 0)).toBeGreaterThan(0);
  return errors;
}

async function zoom(page) {
  const label = await page.locator('.whiteboard__zoom-label').innerText();
  return label.includes('%') ? parseInt(label, 10) / 100 : 1;
}

const renders = page => page.evaluate(() => window.boardLevelsFixture.renders.slice());
const images = page => page.evaluate(() => window.boardLevelsFixture.images()[0] ?? []);

/** Two fingers that first drift together, then spread or squeeze, without lifting. */
async function driftThenPinch(page, anchor, from, to) {
  const session = await page.context().newCDPSession(page);
  const contacts = (distance, dy) => [
    { x: anchor.x - distance / 2, y: anchor.y + dy, id: 1 },
    { x: anchor.x + distance / 2, y: anchor.y + dy, id: 2 },
  ];
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: contacts(from, 0) });
  for (const dy of [4, 8, 12]) await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: contacts(from, dy) });
  const step = to > from ? 10 : -10;
  for (let distance = from + step; step > 0 ? distance <= to : distance >= to; distance += step) {
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: contacts(distance, 12) });
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await session.detach();
}

test('a page opens from fixed levels: the small one first, then the sharp one', async ({ page }) => {
  const errors = await openBoard(page);
  await expect.poll(async () => (await renders(page)).filter(entry => entry.startsWith('level:0:')).length).toBeGreaterThan(1);
  const all = await renders(page);
  expect(all.filter(entry => entry.startsWith('width:'))).toEqual([]);
  expect(all.find(entry => entry.startsWith('level:0:'))).toBe('level:0:600');
  for (const entry of all.filter(entry => entry.startsWith('level:'))) expect(['600', '1200', '2400']).toContain(entry.split(':')[2]);
  // Pages further down are kept at the small level until they are looked at.
  expect(all.filter(entry => entry.startsWith('tile:'))).toEqual([]);
  expect(errors).toEqual([]);
});

test('deep zoom draws tiles of the visible part only and stays within the page level', async ({ page }) => {
  const errors = await openBoard(page);
  for (let i = 0; i < 8; i++) await page.getByRole('button', { name: 'Увеличить', exact: true }).click();
  await expect.poll(() => zoom(page)).toBeGreaterThan(4);
  await expect.poll(async () => (await images(page)).length).toBeGreaterThan(1);
  const drawn = await images(page);
  expect(drawn[0].width).toBeLessThanOrEqual(2400);
  expect(drawn.length).toBeLessThanOrEqual(21);
  for (const tile of drawn.slice(1)) { expect(tile.width).toBeLessThanOrEqual(801); expect(tile.height).toBeLessThanOrEqual(801); }
  // Back at the page size no tile stays on the board.
  for (let i = 0; i < 8; i++) await page.getByRole('button', { name: 'Уменьшить', exact: true }).click();
  await expect.poll(async () => (await images(page)).length).toBe(1);
  expect(errors).toEqual([]);
});

test('a pinch that starts as a small drift still zooms in and back out', async ({ page }) => {
  const errors = await openBoard(page);
  await driftThenPinch(page, { x: 500, y: 450 }, 120, 260);
  await expect.poll(() => zoom(page)).toBeGreaterThan(1.3);
  const zoomed = await zoom(page);
  await driftThenPinch(page, { x: 500, y: 450 }, 260, 150);
  await expect.poll(() => zoom(page)).toBeLessThan(zoomed - .2);
  expect(errors).toEqual([]);
});

test('the released board keeps its own renderer', async ({ page }) => {
  const errors = await openBoard(page, '?pilot=0');
  const all = await renders(page);
  expect(all.some(entry => entry.startsWith('width:'))).toBe(true);
  expect(all.filter(entry => !entry.startsWith('width:'))).toEqual([]);
  expect(errors).toEqual([]);
});
