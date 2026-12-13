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

for (const layout of ['continuous', 'paged']) {
  test(`long solutions scroll independently in each ${layout} page review`, async ({ page }) => {
    await openBoard(page, `?reviews=1&longReviews=1&layout=${layout}`);
    // The sheet's shell stays put; its body is the one that scrolls.
    const first = page.locator('.kolin-saved-page--inline[data-review-page="1"] .kolin-saved-page__scroll-body');
    const rail = page.locator('.whiteboard__pages');
    await expect(first).toContainText('Шаг 1.60');
    await expect.poll(() => first.evaluate(node => node.scrollHeight - node.clientHeight)).toBeGreaterThan(100);
    const before = await rail.evaluate(node => node.scrollTop);
    await first.hover({ position: { x: 25, y: 120 } });
    await page.mouse.wheel(0, 400);
    await expect.poll(() => first.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
    expect(await rail.evaluate(node => node.scrollTop)).toBe(before);
    await first.evaluate(node => { node.scrollTop = node.scrollHeight; });
    await page.mouse.wheel(0, 1000);
    await page.waitForTimeout(100);
    expect(await rail.evaluate(node => node.scrollTop)).toBe(before);
    if (layout === 'continuous') {
      const second = page.locator('.kolin-saved-page--inline[data-review-page="2"] .kolin-saved-page__scroll-body');
      expect(await second.evaluate(node => node.scrollTop)).toBe(0);
      await rail.evaluate(node => { node.scrollTop = node.querySelector('[data-page-index="1"]').offsetTop; });
      await expect(second).toBeInViewport();
      await second.hover({ position: { x: 25, y: 120 } });
      await page.mouse.wheel(0, 300);
      await expect.poll(() => second.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
      expect(await first.evaluate(node => node.scrollTop)).toBeGreaterThan(300);
    }
  });
}

test('in the owner\'s light room a long solution scrolls inside its sheet card and the pages stay put', async ({ page }) => {
  await openBoard(page, '?reviews=1&longReviews=1&owner=1');
  const body = page.locator('.kolin-saved-page--inline[data-review-page="1"] .kolin-saved-page__scroll-body');
  const rail = page.locator('.whiteboard__pages');
  await expect(body).toContainText('Шаг 1.60');
  await expect.poll(() => body.evaluate(node => node.scrollHeight - node.clientHeight)).toBeGreaterThan(100);
  const before = await rail.evaluate(node => node.scrollTop);
  await body.hover({ position: { x: 25, y: 120 } });
  await page.mouse.wheel(0, 400);
  await expect.poll(() => body.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
  expect(await rail.evaluate(node => node.scrollTop)).toBe(before);
  // The last step can be reached: nothing is cut off at the bottom.
  await body.evaluate(node => { node.scrollTop = node.scrollHeight; });
  const last = body.getByText('Шаг 1.60', { exact: false });
  await expect(last).toBeInViewport();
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

const moreTool = async (page, name) => {
  // Selecting and typing sit on the bar itself; shapes are in the menu.
  const direct = page.locator(`.board-toolbar__island > button[aria-label="${name}"]`);
  if (await direct.count()) { await direct.click(); await page.keyboard.press('Escape'); return; }
  await page.getByRole('button', { name: 'Другие инструменты' }).click();
  await page.locator(`.board-toolbar__more-menu button[aria-label="${name}"]`).click();
  await page.keyboard.press('Escape');
};
const inkShapes = page => page.evaluate(() => {
  let count = 0;
  for (const stage of window.boardLevelsKonva.stages) count += stage.find('Shape').filter(node => node.getClassName() === 'Shape').length;
  return count;
});

test('undo removes the newest stroke at once, even while it is still being saved', async ({ page }) => {
  const errors = await openBoard(page, '?saveDelay=1500');
  await page.getByRole('button', { name: 'Перо' }).click();
  for (const offset of [0, 60]) {
    await page.mouse.move(500 + offset, 300);
    await page.mouse.down();
    for (let step = 1; step <= 12; step++) await page.mouse.move(500 + offset + step * 6, 300 + step * 5);
    await page.mouse.up();
  }
  await expect.poll(() => inkShapes(page)).toBe(2);
  const before = Date.now();
  await page.keyboard.press('Control+z');
  await expect.poll(() => inkShapes(page), { intervals: [20], timeout: 600 }).toBe(1);
  expect(Date.now() - before).toBeLessThan(700);
  // Redo brings the same stroke back, again without waiting for the server.
  await page.keyboard.press('Control+Shift+z');
  await expect.poll(() => inkShapes(page), { intervals: [20], timeout: 600 }).toBe(2);
  // The server receives the undo only after the stroke it names.
  await expect.poll(() => page.evaluate(() => window.boardLevelsFixture.saved.map(entry => entry.operationType).join(',')), { timeout: 8000 })
    .toBe('ADD,ADD,UNDO,REDO');
  expect(errors).toEqual([]);
});

test('text is typed where it will stay, centred on the click, at any zoom', async ({ page }) => {
  const errors = await openBoard(page);
  let first = true;
  const place = async () => {
    const click = { x: 560, y: 430 };
    if (!(await page.locator('.whiteboard__text-input').count()) && first) { await moreTool(page, 'Текст'); first = false; }
    await page.mouse.click(click.x, click.y);
    const input = page.locator('.whiteboard__text-input');
    await expect(input).toBeVisible();
    const typed = await input.evaluate(node => { const r = node.getBoundingClientRect(), style = getComputedStyle(node);
      return { x: r.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft), y: r.top + parseFloat(style.borderTopWidth) + parseFloat(style.paddingTop), size: parseFloat(style.fontSize) }; });
    await page.keyboard.type('Hxg');
    await page.keyboard.press('Control+Enter');
    await expect(input).toHaveCount(0);
    const drawn = await page.evaluate(() => { const out = [];
      for (const stage of window.boardLevelsKonva.stages) for (const node of stage.find('Text')) { const box = stage.container().getBoundingClientRect(), at = node.getAbsolutePosition();
        out.push({ x: box.left + at.x, y: box.top + at.y, size: node.fontSize() * node.getAbsoluteScale().y }); }
      return out.pop(); });
    return { click, typed, drawn };
  };
  const check = ({ click, typed, drawn }) => {
    // The box shows the text exactly where and how large it is drawn afterwards.
    expect(Math.abs(typed.x - drawn.x)).toBeLessThan(1.5);
    expect(Math.abs(typed.y - drawn.y)).toBeLessThan(1.5);
    expect(Math.abs(typed.size - drawn.size)).toBeLessThan(0.5);
    // The click is inside the first letter: half a line down, a little right of the start.
    expect(Math.abs(drawn.y + drawn.size * 0.61 - click.y)).toBeLessThan(2);
    expect(click.x - drawn.x).toBeGreaterThan(drawn.size * 0.15);
    expect(click.x - drawn.x).toBeLessThan(drawn.size * 0.5);
  };
  check(await place());
  await page.mouse.move(500, 300);
  await page.keyboard.down('Control');
  for (let notch = 0; notch < 6; notch++) await page.mouse.wheel(0, -120);
  await page.keyboard.up('Control');
  await expect.poll(() => zoom(page)).toBeGreaterThan(1.5);
  await page.waitForTimeout(1800);
  check(await place());
  const saved = await page.evaluate(() => window.boardLevelsFixture.saved.filter(entry => entry.operationType === 'ADD').map(entry => JSON.parse(entry.payload)));
  // Both texts were clicked at the same point of the page or scrolled away from it; each is stored in page fractions.
  for (const shape of saved) { expect(shape.x).toBeGreaterThan(0); expect(shape.x).toBeLessThan(1); expect(shape.size).toBeCloseTo(0.03, 5); }
  expect(errors).toEqual([]);
});

const lastSaved = page => page.evaluate(() => JSON.parse(window.boardLevelsFixture.saved.filter(entry => entry.operationType === 'ADD').pop().payload));
const savedCount = page => page.evaluate(() => window.boardLevelsFixture.saved.length);
async function drag(page, from, to, keys = []) {
  await page.mouse.move(from.x, from.y);
  for (const key of keys) await page.keyboard.down(key);
  await page.mouse.down();
  for (let step = 1; step <= 10; step++) await page.mouse.move(from.x + (to.x - from.x) * step / 10, from.y + (to.y - from.y) * step / 10);
  await page.mouse.up();
  for (const key of keys) await page.keyboard.up(key);
}

test('letter keys pick tools, and Shift and Ctrl constrain lines, pen and shapes', async ({ page }) => {
  const errors = await openBoard(page);
  const surface = page.locator('.whiteboard__surface').first();
  await surface.click({ position: { x: 5, y: 5 } });
  const pressed = name => page.locator(`.board-toolbar button[aria-label="${name}"]`).first().getAttribute('aria-pressed');
  await page.keyboard.press('e');
  expect(await pressed('Ластик')).toBe('true');
  await page.keyboard.press('p');
  expect(await pressed('Перо')).toBe('true');

  // Pen + Shift: a straight horizontal line that shortens when the pen comes back.
  let before = await savedCount(page);
  await page.mouse.move(500, 400);
  await page.keyboard.down('Shift');
  await page.mouse.down();
  for (const [x, y] of [[520, 403], [600, 410], [700, 395], [620, 420]]) await page.mouse.move(x, y);
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await expect.poll(() => savedCount(page)).toBe(before + 1);
  const straight = await lastSaved(page);
  expect(straight.kind).toBe('pen');
  expect(straight.points).toHaveLength(2);
  expect(straight.points[1][1]).toBe(straight.points[0][1]);
  const box = await surface.boundingBox();
  expect(Math.abs((straight.points[1][0] - straight.points[0][0]) * box.width - 120)).toBeLessThan(3);

  // Line + Shift: vertical when the drag is mostly vertical.
  await page.keyboard.press('l');
  before = await savedCount(page);
  await drag(page, { x: 500, y: 300 }, { x: 530, y: 500 }, ['Shift']);
  await expect.poll(() => savedCount(page)).toBe(before + 1);
  const line = await lastSaved(page);
  expect(line.kind).toBe('line');
  expect(line.x2).toBe(line.x1);
  expect(line.y2).toBeGreaterThan(line.y1);

  // Rectangle + Shift + Ctrl: a square on screen around the point first pressed.
  await page.keyboard.press('r');
  before = await savedCount(page);
  await drag(page, { x: 560, y: 440 }, { x: 640, y: 470 }, ['Shift', 'Control']);
  await expect.poll(() => savedCount(page)).toBe(before + 1);
  const square = await lastSaved(page);
  expect(square.kind).toBe('rect');
  expect(Math.abs(Math.abs(square.w) * box.width - Math.abs(square.h) * box.height)).toBeLessThan(2);
  expect(Math.abs(Math.abs(square.w) * box.width - 160)).toBeLessThan(3);
  expect(Math.abs((square.x + square.w / 2) * box.width + box.x - 560)).toBeLessThan(2);
  expect(Math.abs((square.y + square.h / 2) * box.height + box.y - 440)).toBeLessThan(2);
  expect(errors).toEqual([]);
});

test('a ring shows the eraser at its real width under the pointer', async ({ page }) => {
  const errors = await openBoard(page);
  await page.locator('.whiteboard__surface').first().click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('p');
  await page.mouse.move(520, 420);
  const ring = page.locator('.whiteboard__brush').first();
  await expect(ring).toBeVisible();
  const pen = await ring.boundingBox();
  expect(Math.abs(pen.x + pen.width / 2 - 520)).toBeLessThan(1.5);
  expect(Math.abs(pen.y + pen.height / 2 - 420)).toBeLessThan(1.5);
  await page.keyboard.press('e');
  await page.mouse.move(530, 430);
  const eraser = await ring.boundingBox();
  expect(eraser.width).toBeGreaterThan(pen.width * 2);
  // No ring for tools that have no width.
  await page.keyboard.press('v');
  await page.mouse.move(540, 440);
  await expect(ring).toBeHidden();
  expect(errors).toEqual([]);
});

const savedOps = (page, type) => page.evaluate(kind => window.boardLevelsFixture.saved.filter(entry => entry.operationType === kind).map(entry => JSON.parse(entry.payload)), type);

test('a second press on a label opens it for rewriting with its style, and saves the change in place', async ({ page }) => {
  const errors = await openBoard(page);
  await moreTool(page, 'Текст');
  await page.mouse.click(520, 400);
  const input = page.locator('.whiteboard__text-input');
  await expect(input).toBeVisible();
  await page.keyboard.type('Hello world');
  await page.keyboard.press('Control+Enter');
  await expect(input).toHaveCount(0);
  await expect.poll(() => savedOps(page, 'ADD').then(list => list.length)).toBe(1);
  const [added] = await savedOps(page, 'ADD');

  await page.keyboard.press('KeyV');
  await page.mouse.dblclick(540, 402);
  await expect(input).toBeVisible();
  await expect(input).toHaveValue('Hello world');
  // The same settings as for a new text, showing this label's own style.
  const size = page.getByLabel('Размер текста / Schriftgröße');
  await expect(size).toBeVisible();
  await expect(size).toHaveValue('24');
  await size.fill('40');
  await expect(input).toBeVisible();
  await input.click();
  await input.press('Control+a');
  await page.keyboard.type('Bye');
  await page.keyboard.press('Control+Enter');
  await expect(input).toHaveCount(0);
  await expect.poll(() => savedOps(page, 'UPDATE').then(list => list.length)).toBe(1);
  const [updated] = await savedOps(page, 'UPDATE');
  expect(updated.text).toBe('Bye');
  expect(updated.size).toBeCloseTo(40 / 800, 5);
  expect(updated.x).toBe(added.x);
  expect(updated.y).toBe(added.y);
  expect(updated.targetOperationId).toBeTruthy();
  // The borrowed text tool is handed back.
  await expect(size).toHaveCount(0);
  expect(await savedOps(page, 'ADD')).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('dragging the select tool over empty paper selects everything the band touches', async ({ page }) => {
  const errors = await openBoard(page);
  await page.keyboard.press('KeyP');
  await drag(page, { x: 420, y: 360 }, { x: 480, y: 380 });
  await drag(page, { x: 560, y: 420 }, { x: 620, y: 440 });
  await drag(page, { x: 480, y: 620 }, { x: 540, y: 640 });
  await expect.poll(() => savedOps(page, 'ADD').then(list => list.length)).toBe(3);
  await page.keyboard.press('KeyV');
  // A band around the first two strokes only.
  await drag(page, { x: 390, y: 330 }, { x: 650, y: 470 });
  // Dragging one of them moves both.
  await drag(page, { x: 450, y: 370 }, { x: 450, y: 520 });
  await expect.poll(() => savedOps(page, 'UPDATE').then(list => list.length)).toBe(2);
  // And Delete removes both, leaving the third.
  await page.keyboard.press('Delete');
  await expect.poll(() => savedOps(page, 'UNDO').then(list => list.length)).toBe(2);
  expect(errors).toEqual([]);
});


test('on a tablet a text box takes taps, and a touch beside it finishes it so the page can be written on again', async ({ browser }) => {
  const { devices } = await import('@playwright/test');
  const context = await browser.newContext({ ...devices['iPad Pro 11 landscape'] });
  const page = await context.newPage();
  const errors = await openBoard(page);
  // The tools are on the bar, not hidden in a menu.
  await page.locator('.board-toolbar__island > button[aria-label="Текст"]').tap();
  await page.touchscreen.tap(500, 420);
  const input = page.locator('.whiteboard__text-input');
  await expect(input).toBeVisible();
  await expect(input).toBeFocused();
  // The ink driver leaves the box alone: tapping it keeps it and its focus.
  await input.tap();
  await expect(input).toBeFocused();
  await page.keyboard.type('Привет');
  await page.touchscreen.tap(820, 620);
  await expect(input).toHaveCount(0);
  await expect.poll(() => savedOps(page, 'ADD').then(list => list.map(shape => shape.text))).toEqual(['Привет']);
  // An empty box closes the same way and leaves nothing behind.
  await page.touchscreen.tap(500, 520);
  await expect(input).toBeVisible();
  await page.touchscreen.tap(820, 620);
  await expect(input).toHaveCount(0);
  expect(await savedOps(page, 'ADD')).toHaveLength(1);
  // A second tap on the label with the select tool opens it again.
  await page.locator('.board-toolbar__island > button[aria-label="Выделение"]').tap();
  await page.touchscreen.tap(520, 422);
  await page.touchscreen.tap(520, 422);
  await expect(input).toBeVisible();
  await expect(input).toHaveValue('Привет');
  await page.touchscreen.tap(820, 620);
  await expect(input).toHaveCount(0);
  expect(errors).toEqual([]);
  await context.close();
});

test('on a tablet the text box takes focus when the touch lifts, which is when Safari opens the keyboard', async ({ browser }) => {
  const { devices } = await import('@playwright/test');
  const context = await browser.newContext({ ...devices['iPad Pro 11 landscape'] });
  const page = await context.newPage();
  const errors = await openBoard(page);
  await page.locator('.board-toolbar__island > button[aria-label="Текст"]').tap();
  const cdp = await context.newCDPSession(page);
  const input = page.locator('.whiteboard__text-input');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 500, y: 420, id: 1 }] });
  // While the touch is down the box is not focused yet: a focus made here opens no keyboard on an iPad.
  expect(await page.evaluate(() => document.activeElement?.className ?? '')).not.toContain('whiteboard__text-input');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(input).toBeVisible();
  await expect(input).toBeFocused();
  expect(errors).toEqual([]);
  await context.close();
});

test('what the eraser removed from a stroke stays removed when the stroke is moved', async ({ page }) => {
  const errors = await openBoard(page);
  // Dark pixels in a 9 x 9 px patch of the screen, read from a screenshot.
  const dark = async (x, y) => {
    const shot = (await page.screenshot({ clip: { x: x - 4, y: y - 4, width: 9, height: 9 } })).toString('base64');
    return page.evaluate(async data => {
      const image = new Image(); image.src = 'data:image/png;base64,' + data; await image.decode();
      const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
      const context = canvas.getContext('2d'); context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let i = 0; i < pixels.length; i += 4) if (pixels[i] + pixels[i + 1] + pixels[i + 2] < 600) count++;
      return count;
    }, shot);
  };
  const empty = { left: await dark(450, 400), moved: await dark(450, 560) };
  await page.keyboard.press('KeyP');
  await drag(page, { x: 420, y: 400 }, { x: 620, y: 400 });
  await expect.poll(() => savedCount(page)).toBe(1);
  // Rub out the middle of it with the partial eraser.
  await page.keyboard.press('KeyE');
  await drag(page, { x: 520, y: 370 }, { x: 520, y: 430 });
  await expect.poll(() => savedCount(page)).toBe(2);
  const eraser = (await page.evaluate(() => window.boardLevelsFixture.saved.map(entry => JSON.parse(entry.payload)))).find(shape => shape.kind === 'erase');
  expect(eraser).toBeTruthy();
  await page.keyboard.press('KeyV');
  await drag(page, { x: 450, y: 400 }, { x: 450, y: 560 });
  // One update, the stroke itself. The eraser mark is not rewritten: the cut is
  // replayed inside the moved stroke at the place it had there (eraserCarry.ts).
  await expect.poll(() => savedOps(page, 'UPDATE').then(list => list.length)).toBe(1);
  const [stroke] = await savedOps(page, 'UPDATE');
  expect(stroke.kind).toBe('pen');
  expect(stroke.points[0][1]).toBeGreaterThan((await savedOps(page, 'ADD'))[0].points[0][1] + 0.05);
  expect((await savedOps(page, 'ADD')).filter(shape => shape.kind === 'erase').length + (await savedOps(page, 'ERASE')).length).toBe(1);
  // What is drawn: ink on both sides of the cut at the new place, the cut still open, nothing left behind.
  await page.mouse.click(800, 700); // drop the selection frame, it is not ink
  await expect.poll(() => dark(450, 560)).toBeGreaterThan(empty.moved);
  expect(await dark(590, 560)).toBeGreaterThan(empty.moved);
  expect(await dark(520, 560)).toBe(empty.moved);
  expect(await dark(450, 400)).toBe(empty.left);
  expect(await dark(590, 400)).toBe(empty.left);
  expect(errors).toEqual([]);
});
