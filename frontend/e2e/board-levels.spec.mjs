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

test('the review column keeps its size and place while the workbook zooms, and leaves with its page', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/e2e/fixtures/board-levels.html?reviews=1');
  const card = page.locator('.kolin-saved-page--inline').first();
  await expect(card).toBeVisible();
  await expect(card).toContainText('Как решать');
  const box = () => card.evaluate(node => { const rect = node.getBoundingClientRect(); return { x: rect.left, y: rect.top, width: rect.width, height: rect.height }; });
  const fit = await box();
  // Nothing may lie over the card at the fitted zoom: a neighbouring page's
  // card once covered it with its own background, leaving the panel empty.
  const clip = { x: fit.x + 4, y: fit.y + 4, width: fit.width - 8, height: 60 };
  const shown = await page.screenshot({ clip });
  await card.evaluate(node => { node.style.visibility = 'hidden'; });
  const hidden = await page.screenshot({ clip });
  await card.evaluate(node => { node.style.visibility = ''; });
  expect(shown.equals(hidden)).toBe(false);
  // In the middle of a pinch, with the fingers still down.
  const session = await page.context().newCDPSession(page);
  const contacts = distance => [{ x: 400 - distance / 2, y: 430, id: 1 }, { x: 400 + distance / 2, y: 430, id: 2 }];
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: contacts(120) });
  for (let distance = 130; distance <= 300; distance += 10) await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: contacts(distance) });
  await page.waitForTimeout(150);
  const during = await box();
  expect(Math.abs(during.width - fit.width)).toBeLessThan(1);
  expect(Math.abs(during.x - fit.x)).toBeLessThan(2);
  expect(Math.abs(during.y - fit.y)).toBeLessThan(2);
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await session.detach();
  await expect.poll(() => zoom(page)).toBeGreaterThan(2);
  const zoomed = await box();
  expect(Math.abs(zoomed.width - fit.width)).toBeLessThan(1);
  expect(Math.abs(zoomed.height - fit.height)).toBeLessThan(1);
  expect(Math.abs(zoomed.y - fit.y)).toBeLessThan(2);
  expect(zoomed.x + zoomed.width).toBeLessThanOrEqual(1000);
  // Scrolling within the page keeps it; scrolling to the next page takes it away.
  await page.mouse.move(400, 430);
  await page.mouse.wheel(0, 400);
  await expect.poll(async () => Math.abs((await box()).y - fit.y)).toBeLessThan(2);
  await page.mouse.wheel(0, 6000);
  await expect.poll(async () => (await box()).y).toBeLessThan(-200);
  expect(errors).toEqual([]);
});

test('ready pictures show the page before the PDF is usable, and the sharp level follows', async ({ page }) => {
  const errors = await openBoard(page, '?server=2500');
  // Well before the PDF opens, the page is already on screen from pictures.
  const early = await renders(page);
  expect(early.some(entry => entry.startsWith('server:0:600'))).toBe(true);
  expect(early.some(entry => entry.startsWith('level:'))).toBe(false);
  await expect.poll(async () => (await images(page)).some(image => image.width === 1200)).toBe(true);
  expect((await renders(page)).some(entry => entry.startsWith('level:'))).toBe(false);
  // Deep zoom needs the PDF: tiles appear once it has opened.
  const box = await page.locator('.whiteboard__surface').first().boundingBox();
  await driftThenPinch(page, { x: box.x + box.width / 2, y: box.y + 200 }, 80, 400);
  await expect.poll(() => zoom(page)).toBeGreaterThan(2);
  await expect.poll(async () => (await images(page)).length, { timeout: 15000 }).toBeGreaterThan(1);
  expect(errors).toEqual([]);
});
