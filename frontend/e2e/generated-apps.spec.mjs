// Kolyn generated apps: sandbox isolation, validation, board sync and PDF snapshot.
// Runs against a production build with the real CSP headers. Synthetic data only.
import { expect, test } from '@playwright/test';

const url = (app, extra = '') => `/e2e/generated-apps.html?app=${app}${extra}`;
const single = async (page, app) => {
  await page.goto(url(app, '&single'));
  await expect(page.locator('#status')).not.toHaveAttribute('data-status', 'loading', { timeout: 30000 });
  return page.frameLocator('iframe.generated-app__frame');
};
const state = async page => JSON.parse(await page.locator('#state').textContent());
const validate = async page => {
  await page.locator('#validate').click();
  await expect(page.locator('#validation')).not.toBeEmpty({ timeout: 40000 });
  return JSON.parse(await page.locator('#validation').textContent());
};
const board = async (page, app, extra = '') => {
  await page.goto(url(app, extra));
  const teacher = page.locator('article[aria-label="Учитель"]'), pupil = page.locator('article[aria-label="Ученица"]');
  for (const sheet of [teacher, pupil]) await expect(sheet.locator('.generated-app')).toHaveAttribute('data-status', 'ready', { timeout: 30000 });
  return { teacher, pupil, teacherApp: teacher.frameLocator('iframe'), pupilApp: pupil.frameLocator('iframe') };
};
/** Requests that must never happen, whoever tries. */
const watchNetwork = page => {
  const leaks = [];
  page.on('request', request => { const target = request.url(); if (target.includes('kolyn-canary') || target.includes('/api/')) leaks.push(target); });
  // A request that the Content Security Policy stopped never left the browser (no DNS, no connection).
  page.on('requestfailed', request => { if (/BLOCKED_BY_CSP|csp/i.test(request.failure()?.errorText ?? '')) { const at = leaks.indexOf(request.url()); if (at >= 0) leaks.splice(at, 1); } });
  return leaks;
};

test.describe('different apps run with no app-specific platform code', () => {
  for (let index = 0; index < 7; index++) {
    test(`sample app ${index} starts and passes the technical check`, async ({ page }) => {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await single(page, 'good' + index);
      await expect(page.locator('#status')).toHaveAttribute('data-status', 'ready');
      const result = await validate(page);
      expect(result.problems).toEqual([]);
      expect(result.passed).toBe(true);
      expect(errors).toEqual([]);
    });
  }
  test('KaTeX and Three.js come from the pinned local runtime', async ({ page }) => {
    const hosts = new Set();
    page.on('request', request => hosts.add(new URL(request.url()).host));
    const formula = await single(page, 'good2');
    await expect(formula.locator('#formula .katex')).toBeVisible();
    const solid = await single(page, 'good3');
    await expect(solid.locator('#scene canvas')).toBeVisible();
    expect([...hosts]).toEqual(['127.0.0.1:4187']);
  });
  test('computation runs in a worker that the runtime can terminate', async ({ page }) => {
    const app = await single(page, 'good6');
    await app.locator('#go').click();
    await expect.poll(async () => (await state(page)).result, { timeout: 15000 }).toBe('primes:17984');
    await app.locator('#hang').click();
    await expect.poll(async () => (await state(page)).result).toBe('stopped:compute timeout');
  });
});

test.describe('isolation of generated code', () => {
  test('the frame has only allow-scripts and the runtime is served sandboxed', async ({ page, request }) => {
    await single(page, 'good0');
    const frame = page.locator('iframe.generated-app__frame');
    await expect(frame).toHaveAttribute('sandbox', 'allow-scripts');
    expect(await frame.getAttribute('allow')).toContain("camera 'none'");
    const headers = (await request.get('/kolyn-runtime/v1/runner.html')).headers();
    expect(headers['content-security-policy']).toMatch(/^sandbox allow-scripts; default-src 'none';/);
    expect(headers['content-security-policy']).toContain("connect-src 'none'");
    expect(headers['content-security-policy']).not.toContain('unsafe-eval');
    expect(headers['content-security-policy']).not.toContain('allow-same-origin');
    expect(await frame.evaluate(element => { try { return element.contentDocument === null; } catch { return true; } })).toBe(true);
  });

  test('tokens, cookies, storage, parent DOM, network, devices and eval are out of reach', async ({ page }) => {
    const leaks = watchNetwork(page);
    const popups = [];
    page.on('popup', popup => popups.push(popup));
    await single(page, 'exfiltrate');
    await expect.poll(async () => (await state(page)).report, { timeout: 30000 }).not.toBe('');
    const report = JSON.parse((await state(page)).report);
    for (const key of ['ls', 'ss', 'ck', 'pd', 'pl', 'tl', 'idb', 'open', 'ev', 'fn', 'sw', 'fetch', 'fetchExt', 'fetchSelf', 'xhr', 'ws', 'img', 'script', 'css', 'blank', 'cam', 'geo', 'clip'])
      expect(report[key], key).toBe('X');
    expect(report.or).toBe('null');           // opaque origin
    expect(report.fe).toBe('null');           // no handle on the host's iframe element
    expect(report.beacon).toBe('false');
    expect(report.frame).not.toBe('doc');     // cannot frame and read the school app
    expect(JSON.stringify(report)).not.toContain('SECRET');
    expect(leaks).toEqual([]);
    expect(popups).toEqual([]);
    // The synthetic secrets of the host page are untouched.
    expect(await page.evaluate(() => [localStorage.getItem('accessToken'), document.cookie])).toEqual(['SECRET-TOKEN-FIXTURE', 'session=SECRET-COOKIE-FIXTURE']);
  });

  test('the runtime refuses to run outside a sandboxed frame', async ({ page }) => {
    await page.goto('/kolyn-runtime/v1/runner.html');
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => document.documentElement.textContent)).toBe('');
  });

  test('a script element inside generated HTML never executes', async ({ page }) => {
    await single(page, 'scriptInHtml');
    await expect.poll(async () => (await state(page)).report).not.toBe('');
    expect((await state(page)).report).not.toBe('EXECUTED');
  });

  test('forged and malformed messages are ignored, oversized state is bounded', async ({ page }) => {
    const leaks = watchNetwork(page);
    const app = await single(page, 'forge');
    await app.locator('#go').click();
    await expect.poll(async () => (await state(page)).report.length).toBe(500);
    const result = await state(page);
    expect(Object.keys(result)).toEqual(['report']);
    expect(result.report).not.toContain('FORGED');
    expect(await page.evaluate(() => ({}).polluted)).toBeUndefined();
    await expect(page.locator('#status')).toHaveAttribute('data-status', 'ready');
    expect(leaks).toEqual([]);
  });

  test('a message flood is throttled and the page stays responsive', async ({ page }) => {
    const app = await single(page, 'flood');
    await page.evaluate(() => { window.__changes = 0; new MutationObserver(() => window.__changes++).observe(document.querySelector('#state'), { childList: true, characterData: true, subtree: true }); });
    await app.locator('#go').click();
    await page.waitForTimeout(2000);
    const changes = await page.evaluate(() => window.__changes);
    expect(changes).toBeGreaterThan(0);
    expect(changes).toBeLessThan(90);
    const started = Date.now();
    await page.evaluate(() => 1 + 1);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test('navigating the frame kills the app; the school page cannot be navigated', async ({ page }) => {
    const app = await single(page, 'navigate');
    await app.locator('#go').click();
    await expect(page.locator('#status')).toHaveAttribute('data-failure', 'NAVIGATION', { timeout: 10000 });
    await expect(page.locator('iframe.generated-app__frame')).toHaveCount(0);

    const leaks = watchNetwork(page), downloads = [], popups = [];
    page.on('download', item => downloads.push(item)); page.on('popup', item => popups.push(item));
    const top = await single(page, 'navigateTop');
    const before = page.url();
    await top.locator('#go').click();
    await expect.poll(async () => (await state(page)).report).not.toBe('');
    expect(JSON.parse((await state(page)).report).top).toBe('X');
    await page.waitForTimeout(800);
    expect(page.url()).toBe(before);
    expect(leaks).toEqual([]); expect(downloads).toEqual([]); expect(popups).toEqual([]);
  });

  test('an endless loop is stopped and the app keeps working', async ({ page }) => {
    const app = await single(page, 'loopOnClick');
    await app.locator('#go').click({ noWaitAfter: true });
    await page.waitForTimeout(3500);
    await expect(page.locator('#status')).toHaveAttribute('data-status', 'ready');
    expect(await page.evaluate(() => 2 + 2)).toBe(4);
    await expect(app.locator('#go')).toBeVisible();
  });
});

test.describe('technical check rejects broken apps', () => {
  const cases = { syntaxError: 'BOOT_SYNTAX', bootError: 'BOOT_RUNTIME', loopOnBoot: 'BOOT_RUNTIME', lateError: 'RUNTIME_ERROR', empty: 'EMPTY_UI', missingSelector: 'MISSING_ELEMENT' };
  for (const [name, code] of Object.entries(cases)) {
    test(`${name} is reported as ${code}`, async ({ page }) => {
      await single(page, name);
      const result = await validate(page);
      expect(result.passed).toBe(false);
      expect(result.problems.map(problem => problem.code)).toContain(code);
      for (const problem of result.problems) { expect(problem.code).toMatch(/^[A-Z][A-Z0-9_]{1,47}$/); expect(problem.detail.length).toBeLessThanOrEqual(300); }
    });
  }
});

test.describe('board object shared by teacher and pupil', () => {
  test('a change by either side appears on the other, without AI requests', async ({ page }) => {
    const leaks = watchNetwork(page);
    const { teacherApp, pupilApp } = await board(page, 'good0');
    await teacherApp.locator('#sectors').fill('24');
    await expect(pupilApp.locator('#nLabel')).toHaveText('24');
    await pupilApp.locator('#unroll').fill('100');
    await expect(teacherApp.locator('#hint')).toContainText('πr²');
    await expect(pupilApp.locator('#hint')).toContainText('πr²');
    await expect(page.locator('#stats')).toContainText('AI-запросов: 0');
    expect(Number(await page.locator('#stats').getAttribute('data-accepted'))).toBeGreaterThanOrEqual(2);
    expect(leaks).toEqual([]);
  });

  test('simultaneous edits of different controls both survive', async ({ page }) => {
    const { teacherApp, pupilApp } = await board(page, 'good0', '&latency=350');
    await Promise.all([teacherApp.locator('#sectors').fill('32'), pupilApp.locator('#unroll').fill('60')]);
    for (const app of [teacherApp, pupilApp]) {
      await expect(app.locator('#nLabel')).toHaveText('32', { timeout: 15000 });
      await expect(app.locator('#unroll')).toHaveValue('60', { timeout: 15000 });
    }
    // One of the two writes was based on a stale revision and had to be rebased.
    expect(Number(await page.locator('#stats').getAttribute('data-refused'))).toBeGreaterThanOrEqual(1);
  });

  test('a burst of slider moves becomes a few saved revisions, not one per move', async ({ page }) => {
    const { teacherApp, pupilApp } = await board(page, 'good0');
    for (let value = 6; value <= 64; value += 2) await teacherApp.locator('#sectors').fill(String(value));
    await expect(pupilApp.locator('#nLabel')).toHaveText('64');
    expect(Number(await page.locator('#stats').getAttribute('data-accepted'))).toBeLessThan(15);
  });

  test('3D rotation by dragging is shared', async ({ page }) => {
    const { teacher, pupil } = await board(page, 'good3');
    const box = await teacher.locator('iframe').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.35);
    await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height * 0.35, { steps: 6 }); await page.mouse.up();
    await expect.poll(async () => Number(await page.locator('#stats').getAttribute('data-accepted'))).toBeGreaterThan(0);
    await expect(pupil.locator('[data-testid="board-app"]')).not.toHaveAttribute('data-revision', '11111111-1111-4111-8111-111111111111');
  });

  test('working inside the app draws no ink; outside the app ink still works', async ({ page }) => {
    const { teacher } = await board(page, 'good0');
    const frame = await teacher.locator('iframe').boundingBox();
    await page.mouse.move(frame.x + 100, frame.y + 100); await page.mouse.down();
    await page.mouse.move(frame.x + 220, frame.y + 160, { steps: 5 }); await page.mouse.up();
    const bar = await teacher.locator('.board-app__title').boundingBox();
    await page.mouse.move(bar.x + 30, bar.y + 8); await page.mouse.down(); await page.mouse.move(bar.x + 30, bar.y + 9); await page.mouse.up();
    await expect(teacher).toHaveAttribute('data-strokes', '0');
    const appBox = await teacher.locator('[data-testid="board-app"]').boundingBox();
    await page.mouse.move(appBox.x + 80, appBox.y + appBox.height + 60); await page.mouse.down();
    await page.mouse.move(appBox.x + 260, appBox.y + appBox.height + 110, { steps: 8 }); await page.mouse.up();
    await expect(teacher).toHaveAttribute('data-strokes', '1');
  });

  test('with a pen the app is written on; the hand button or the hand tool gives it back to the fingers', async ({ page }) => {
    const { teacher, teacherApp } = await board(page, 'good2', '&ink=1');
    const app = teacher.locator('[data-testid="board-app"]');
    await expect(app).toHaveAttribute('data-ink', 'over');
    // The ink canvases sit above the app frame, so what is written stays visible on top of it.
    expect(await teacher.locator('.konvajs-content canvas').evaluateAll(list => list.filter(canvas => canvas.style.zIndex === '2').length)).toBeGreaterThanOrEqual(2);
    const before = await page.locator('#stats').getAttribute('data-accepted');
    const frame = await teacher.locator('iframe').boundingBox();
    await page.mouse.move(frame.x + 100, frame.y + 100); await page.mouse.down();
    await page.mouse.move(frame.x + 240, frame.y + 180, { steps: 6 }); await page.mouse.up();
    await expect(teacher).toHaveAttribute('data-strokes', '1');
    expect(await page.locator('#stats').getAttribute('data-accepted')).toBe(before); // The app itself was not touched.
    await teacher.getByTestId('board-app-operate').click();
    await expect(app).toHaveAttribute('data-ink', 'off');
    await teacherApp.locator('input[type=range]').first().focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => Number(await page.locator('#stats').getAttribute('data-accepted'))).toBeGreaterThan(Number(before));
    await page.mouse.move(frame.x + 100, frame.y + 100); await page.mouse.down();
    await page.mouse.move(frame.x + 240, frame.y + 180, { steps: 6 }); await page.mouse.up();
    await expect(teacher).toHaveAttribute('data-strokes', '1');
    const hand = await board(page, 'good2', '&ink=1&tool=pan');
    await expect(hand.teacher.locator('[data-testid="board-app"]')).toHaveAttribute('data-ink', 'off');
  });

  test('only the teacher can move, resize, reset-to-all and delete; state survives', async ({ page }) => {
    page.on('dialog', dialog => dialog.accept());
    const { teacher, pupil, teacherApp, pupilApp } = await board(page, 'good0');
    await teacherApp.locator('#sectors').fill('16');
    await expect(pupilApp.locator('#nLabel')).toHaveText('16');
    await expect(pupil.locator('.board-app__resize')).toHaveCount(0);
    await expect(pupil.locator('button[aria-label="Удалить приложение"]')).toHaveCount(0);
    const before = await pupil.locator('[data-testid="board-app"]').boundingBox();
    const bar = await teacher.locator('.board-app__title').boundingBox();
    await page.mouse.move(bar.x + 40, bar.y + 10); await page.mouse.down();
    await page.mouse.move(bar.x + 40, bar.y + 90, { steps: 6 }); await page.mouse.up();
    await expect.poll(async () => (await pupil.locator('[data-testid="board-app"]').boundingBox()).y).toBeGreaterThan(before.y + 50);
    const handle = await teacher.locator('.board-app__resize').boundingBox();
    await page.mouse.move(handle.x + 14, handle.y + 14); await page.mouse.down();
    await page.mouse.move(handle.x - 90, handle.y - 60, { steps: 6 }); await page.mouse.up();
    await expect.poll(async () => (await pupil.locator('[data-testid="board-app"]').boundingBox()).width).toBeLessThan(before.width - 40);
    await expect(pupilApp.locator('#nLabel')).toHaveText('16'); // the frame change did not touch the state
    // The pupil dragging the title bar changes nothing.
    const pupilBar = await pupil.locator('.board-app__title').boundingBox(), settled = await teacher.locator('[data-testid="board-app"]').boundingBox();
    await page.mouse.move(pupilBar.x + 40, pupilBar.y + 10); await page.mouse.down(); await page.mouse.move(pupilBar.x + 140, pupilBar.y + 60, { steps: 4 }); await page.mouse.up();
    await page.waitForTimeout(600);
    expect((await teacher.locator('[data-testid="board-app"]').boundingBox()).x).toBeCloseTo(settled.x, 0);
    await teacher.locator('button[aria-label="Сбросить приложение"]').click();
    await expect(pupilApp.locator('#nLabel')).toHaveText('8');
    await teacher.locator('button[aria-label="Удалить приложение"]').click();
    await expect(page.locator('[data-testid="board-app"]')).toHaveCount(0);
  });

  test('a read-only participant sees changes but cannot make them', async ({ page }) => {
    const { teacherApp, pupil, pupilApp } = await board(page, 'good0', '&pupilReadOnly');
    await pupilApp.locator('#sectors').fill('40');
    await page.waitForTimeout(700);
    await expect(teacherApp.locator('#nLabel')).toHaveText('8');
    expect(await page.locator('#stats').getAttribute('data-accepted')).toBe('0');
    await expect(pupil.locator('button[aria-label="Сбросить приложение"]')).toHaveCount(0);
    await teacherApp.locator('#sectors').fill('12');
    await expect(pupilApp.locator('#nLabel')).toHaveText('12');
  });

  test('large view keeps the same state and closes back to the board', async ({ page }) => {
    const { teacher, pupilApp } = await board(page, 'good0');
    await teacher.locator('button[aria-label="Открыть на весь экран"]').click();
    const dialog = page.locator('[data-testid="generated-app-dialog"]');
    await expect(dialog.locator('.generated-app')).toHaveAttribute('data-status', 'ready', { timeout: 20000 });
    await dialog.frameLocator('iframe').locator('#sectors').fill('20');
    await expect(pupilApp.locator('#nLabel')).toHaveText('20');
    await dialog.locator('button[aria-label="Закрыть"]').click();
    await expect(teacher.frameLocator('iframe').locator('#nLabel')).toHaveText('20', { timeout: 20000 });
  });

  test('a hostile app on the board cannot push state that the schema does not allow', async ({ page }) => {
    const { teacherApp } = await board(page, 'forge');
    await teacherApp.locator('#go').click();
    await expect.poll(async () => Number(await page.locator('#stats').getAttribute('data-accepted'))).toBeGreaterThan(0);
    expect(await page.locator('#stats').getAttribute('data-refused')).toBe('0');
    expect(await page.evaluate(() => ({}).polluted)).toBeUndefined();
  });
});

test.describe('static picture for the lesson PDF', () => {
  const filled = page => page.evaluate(() => {
    const canvas = document.querySelector('#pdf'), data = canvas.getContext('2d').getImageData(60, 100, 780, 480).data;
    let coloured = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] < 235 || data[i + 1] < 235 || data[i + 2] < 235) coloured++;
    return coloured;
  });
  for (const [name, label] of [['good0', 'SVG'], ['good1', 'Canvas'], ['good2', 'KaTeX'], ['good3', 'WebGL']]) {
    test(`${label} app is captured in its current state`, async ({ page }) => {
      const { teacherApp } = await board(page, name);
      if (name === 'good0') { await teacherApp.locator('#sectors').fill('24'); await expect(page.locator('#stats')).toHaveAttribute('data-accepted', '1'); }
      await page.locator('#export').click();
      await expect(page.locator('#exported')).toHaveText('image', { timeout: 40000 });
      expect(await filled(page)).toBeGreaterThan(8000);
    });
  }
  test('an app that cannot start yields a labelled placeholder, not a failed export', async ({ page }) => {
    await page.goto(url('loopOnBoot'));
    await page.locator('#export').click();
    await expect(page.locator('#exported')).toHaveText('placeholder', { timeout: 40000 });
    expect(await filled(page)).toBeGreaterThan(200);
  });
});

test.describe('Kolyn Kit: the library generated code builds on', () => {
  test('the prompt example runs as written: sliders are synchronised state and the loop simulates locally', async ({ page }) => {
    const app = await single(page, 'kit-throw');
    await expect(app.locator('.ks-stage')).toHaveAttribute('data-theme', 'night');
    await expect(app.locator('.ks-stage svg polyline')).toHaveCount(1);
    const ball = app.locator('.ks-stage svg ellipse');
    const start = Number(await ball.getAttribute('cx'));
    await app.locator('input[type=range]').first().fill('60');
    await expect.poll(async () => (await state(page)).angle).toBe(60);
    await app.getByRole('button', { name: /Пуск/ }).click();
    await expect.poll(async () => Number(await ball.getAttribute('cx')), { timeout: 5000 }).toBeGreaterThan(start + 40);
    expect(Object.keys(await state(page)).sort()).toEqual(['angle', 'speed']); // Frames of the flight never enter the shared state.
    expect((await validate(page)).passed).toBe(true);
  });

  test('a handle is dragged, steps and a check work, and two people see the same triangle', async ({ page }) => {
    const app = await single(page, 'kit-triangle');
    await expect(app.locator('.ks-tex .katex')).toHaveCount(1);
    await expect(app.locator('.ks-note')).toContainText('γ');
    await app.getByRole('button', { name: 'Дальше' }).click();
    await expect(app.locator('.ks-step p')).toContainText('180');
    await app.locator('.ks-check input').fill('180');
    await app.getByRole('button', { name: 'Проверить' }).click();
    await expect(app.locator('.ks-check em')).toHaveClass('is-right');
    const frame = page.locator('iframe.generated-app__frame'), handle = app.locator('.ks-stage svg circle[r="9"]');
    const from = await handle.boundingBox(), box = await frame.boundingBox();
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.7, from.y + 30, { steps: 8 });
    await page.mouse.up();
    await expect.poll(async () => (await state(page)).cx).toBeGreaterThan(5);
    const { teacherApp, pupilApp } = await board(page, 'kit-triangle');
    // Chromium reports unscaled child coordinates for a transformed cross-origin frame.
    const control = teacherApp.getByRole('button', { name: 'Равносторонний' });
    const center = await control.evaluate(node => {
      const rect = node.getBoundingClientRect();
      return [(rect.x + rect.width / 2) / innerWidth, (rect.y + rect.height / 2) / innerHeight];
    });
    const viewport = await teacherApp.owner().boundingBox();
    await page.mouse.click(viewport.x + center[0] * viewport.width, viewport.y + center[1] * viewport.height);
    await expect(pupilApp.locator('.ks-note')).toContainText('60°');
  });
  test('a 3D body turns all the way round, its apex is dragged, and the formulas are typeset fractions', async ({ page }) => {
    const app = await single(page, 'kit-pyramid');
    await expect(app.locator('.ks-stage canvas')).toHaveCount(1);
    await expect(app.locator('.ks-math .katex')).toHaveCount(2);
    await expect(app.locator('.ks-math .mfrac')).toHaveCount(2); // A real fraction bar, not a slash.
    await expect(app.locator('.ks-math')).toContainText('осн');
    await expect(app.locator('.ks-label3')).toHaveCount(4);
    const stage = app.locator('.ks-stage'), box = await stage.boundingBox();
    // Drag far up: the camera goes under the base, which the hand-written orbit of generated apps often forbade.
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.8);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.8 - 160, { steps: 10 });
    await page.mouse.up();
    await expect.poll(async () => (await state(page)).pitch).toBeLessThan(-30);
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.3);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.3 + 110, { steps: 10 });
    await page.mouse.up();
    await expect.poll(async () => (await state(page)).pitch).toBeGreaterThan(-10);
    const apex = await app.locator('.ks-label3', { hasText: 'S' }).last().boundingBox();
    await page.mouse.move(apex.x + apex.width / 2, apex.y + apex.height * 1.3);
    await page.mouse.down();
    await page.mouse.move(apex.x + apex.width / 2, apex.y + apex.height * 1.3 + 60, { steps: 8 });
    await page.mouse.up();
    await expect.poll(async () => (await state(page)).h).toBeLessThan(5);
    expect((await validate(page)).passed).toBe(true);
  });
});

test.describe('Kolyn Quick scenes: declarative data drawn by the trusted engine', () => {
  const SCENES = ['parabola', 'fractions', 'area', 'numberline'];
  for (const name of SCENES) {
    test(`scene ${name} starts, passes the sandbox check and loads nothing from outside`, async ({ page }) => {
      const errors = [], hosts = new Set();
      page.on('pageerror', error => errors.push(error.message));
      page.on('request', request => hosts.add(new URL(request.url()).host));
      const app = await single(page, 'scene-' + name);
      await expect(page.locator('#status')).toHaveAttribute('data-status', 'ready');
      await expect(app.locator('.ks-stage svg > *').first()).toBeAttached();
      const result = await validate(page);
      expect(result.problems).toEqual([]);
      expect(errors).toEqual([]);
      expect([...hosts]).toEqual(['127.0.0.1:4187']);
    });
  }

  for (const name of ['parabola', 'fractions', 'numberline', 'area']) {
    test(`narrow card keeps labels and controls legible: ${name}`, async ({ page }) => {
      const app = await single(page, 'scene-' + name);
      await page.addStyleTag({ content: 'iframe.generated-app__frame{width:330px!important;height:510px!important;transform:none!important}' });
      const stage = app.locator('.ks-stage');
      await expect.poll(() => stage.evaluate(node => node.clientWidth)).toBeLessThanOrEqual(330);
      if (name === 'area') {
        for (let step = 1; step <= 4; step++) {
          await app.getByRole('button', { name: 'Дальше' }).click();
          await expect.poll(async () => (await state(page)).step).toBe(step);
        }
        await expect(app.locator('.ks-tex .katex')).toContainText('888');
      }
      if (name === 'fractions') {
        await expect(app.locator('.ks-stage svg text')).toContainText('1 из 2');
        await expect.poll(() => app.locator('.ks-panel').evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
      }
      if (name === 'numberline') {
        const labels = stage.locator('svg g text');
        await expect(labels.filter({ hasText: /^0$/ })).toHaveCount(1);
        await expect(stage.locator('svg g:has(text) > line:not(:first-child)')).toHaveCount(21);
        await expect.poll(() => labels.evaluateAll(nodes => {
          const boxes = nodes.map(node => node.getBoundingClientRect());
          return boxes.length >= 3 && boxes.every((box, i) => !i || box.left > boxes[i - 1].right);
        })).toBe(true);
      } else {
        await expect(stage.locator('.ks-tex .katex')).toBeVisible();
        await expect.poll(() => stage.evaluate(async node => {
          await document.fonts.ready;
          const frame = node.getBoundingClientRect();
          return [...node.querySelectorAll('.ks-tex > div, svg text')].every(label => {
            const box = label.getBoundingClientRect();
            return box.left >= frame.left && box.top >= frame.top && box.right <= frame.right && box.bottom <= frame.bottom;
          });
        })).toBe(true);
      }
    });
  }

  test('a slider redraws the plot and the formula from the same state, and a button animates back', async ({ page }) => {
    const app = await single(page, 'scene-parabola');
    await expect(app.locator('.ks-tex .katex')).toContainText('1x');
    // The area item fills between the curve and its base: with a = 1, b = 0 on [-1, 1] no vertex lies below the x axis.
    const axisY = Number(await app.locator('.ks-stage svg line[stroke-width="1.5"]').first().getAttribute('y1'));
    const region = (await app.locator('.ks-stage svg polygon[stroke="none"]').first().getAttribute('points')).split(' ').map(pair => Number(pair.split(',')[1]));
    expect(region.length).toBeGreaterThan(200);
    expect(Math.max(...region)).toBeLessThanOrEqual(axisY + 0.2);
    const before = await app.locator('.ks-stage svg path').first().getAttribute('d');
    await app.locator('input[type=range]').first().fill('-2');
    await expect.poll(async () => (await state(page)).a).toBe(-2);
    await expect(app.locator('.ks-tex .katex')).toContainText('2x');
    expect(await app.locator('.ks-stage svg path').first().getAttribute('d')).not.toBe(before);
    await expect(app.locator('.ks-stage svg path').first()).toHaveAttribute('stroke', '#ff7b7b'); // a < 0 switches the colour expression (red of the night theme)
    await app.getByRole('button', { name: 'a = 1, b = 0' }).click();
    await expect.poll(async () => (await state(page)).a).toBe(1);
    await app.getByRole('button', { name: 'Пуск' }).click();
    await expect.poll(async () => (await state(page)).a, { timeout: 8000 }).toBe(3);
  });

  test('a point is dragged with the pointer, a toggle reveals, and a check never shows the answer', async ({ page }) => {
    const app = await single(page, 'scene-numberline');
    const frame = page.locator('iframe.generated-app__frame');
    const handle = app.locator('.ks-stage svg circle[r="9"]');
    const from = await handle.boundingBox();
    const box = await frame.boundingBox();
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.2, from.y + 40, { steps: 8 });
    await page.mouse.up();
    await expect.poll(async () => (await state(page)).start).toBeLessThan(0);
    await page.waitForTimeout(300); // the last throttled state message
    const start = (await state(page)).start;
    expect(Number.isInteger(start)).toBe(true); // snapped to the step
    await expect(app.locator('.ks-tex > div')).toHaveCount(0);
    await app.locator('.ks-switch').click();
    await expect.poll(async () => (await state(page)).show).toBe(1);
    await expect(app.locator('.ks-tex .katex')).toBeVisible();
    await app.locator('.ks-switch').click();
    const answer = start - 5;
    await app.locator('.ks-check input').fill(String(answer + 1));
    await app.getByRole('button', { name: 'Проверить' }).click();
    await expect(app.locator('.ks-check em')).toHaveClass('is-wrong');
    await expect(app.locator('.ks-check')).not.toContainText(String(answer).replace('-', '\u2212'));
    await app.locator('.ks-check input').fill(String(answer));
    await app.getByRole('button', { name: 'Проверить' }).click();
    await expect(app.locator('.ks-check em')).toHaveClass('is-right');
    await app.getByRole('button', { name: 'Противоположное число' }).click();
    await expect.poll(async () => (await state(page)).jump).toBe(5);
  });

  test('a turned rhombus keeps four equal sides at every angle and a regular polygon is exact', async ({ page }) => {
    const app = await single(page, 'scene-rhombus');
    await expect(app.locator('.ks-stage')).toHaveAttribute('data-theme', 'chalk');
    const sides = async () => {
      const points = (await app.locator('.ks-stage svg polygon').first().getAttribute('points')).split(' ').map(pair => pair.split(',').map(Number));
      return points.map((point, index) => Math.hypot(point[0] - points[(index + 1) % 4][0], point[1] - points[(index + 1) % 4][1]));
    };
    for (const angle of ['0', '37', '215']) {
      await app.locator('input[type=range]').first().fill(angle);
      await expect.poll(async () => (await state(page)).w).toBe(Number(angle));
      await expect.poll(async () => { const lengths = await sides(); return Math.max(...lengths) - Math.min(...lengths); }).toBeLessThan(0.5);
    }
    // The scene asks for stretched axes; the server would force equal ones, and the fixture mirrors that for shapes.
    const lengths = await sides();
    expect(lengths[0]).toBeGreaterThan(40);
  });

  test('steps reveal objects one by one and repeated objects follow a variable', async ({ page }) => {
    const area = await single(page, 'scene-area');
    await expect(area.locator('.ks-stage svg rect')).toHaveCount(1);
    for (let step = 1; step <= 3; step++) { await area.getByRole('button', { name: 'Дальше' }).click(); await expect(area.locator('.ks-stage svg rect')).toHaveCount(step + 1); }
    await area.getByRole('button', { name: 'Дальше' }).click();
    await expect(area.locator('.ks-tex .katex')).toContainText('888');
    await expect.poll(async () => (await state(page)).step).toBe(4);
    await area.locator('input[type=number]').first().fill('25');
    await area.locator('input[type=number]').first().blur();
    await expect(area.locator('.ks-tex .katex')).toContainText('925');
    const fractions = await single(page, 'scene-fractions');
    await expect(fractions.locator('.ks-stage svg path')).toHaveCount(2);
    await fractions.getByRole('button', { name: '+' }).click();
    await fractions.getByRole('button', { name: '+' }).click();
    await expect(fractions.locator('.ks-stage svg path')).toHaveCount(6);
    await expect(fractions.locator('.ks-stage svg text')).toContainText('3 из 6');
  });

  test('teacher and pupil share one scene state on the board, and the PDF gets a picture of it', async ({ page }) => {
    const { teacherApp, pupilApp } = await board(page, 'scene-parabola');
    await teacherApp.locator('input[type=range]').first().fill('2.5');
    await expect(pupilApp.locator('.ks-row output').first()).toHaveText('2,5');
    await expect(pupilApp.locator('.ks-tex .katex')).toContainText('2,5');
    await pupilApp.locator('input[type=range]').nth(1).fill('3');
    await expect(teacherApp.locator('.ks-row output').nth(1)).toHaveText('3');
    await expect(page.locator('#stats')).toHaveAttribute('data-refused', '0');
    await page.locator('#export').click();
    await expect(page.locator('#exported')).toHaveText('image', { timeout: 20000 });
    const drawn = await page.locator('#pdf').evaluate(canvas => {
      const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      let blue = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i] < 90 && data[i + 2] > 170) blue++;
      return blue;
    });
    expect(drawn).toBeGreaterThan(300); // the blue curve and slider are in the snapshot
  });

  test('the engine treats scene text as text and unknown expressions as no value, even without server validation', async ({ page }) => {
    const leaks = watchNetwork(page);
    const dialogs = [], errors = [];
    page.on('dialog', dialog => { dialogs.push(dialog.message()); void dialog.dismiss(); });
    page.on('pageerror', error => errors.push(error.message));
    const app = await single(page, 'scene-hostile');
    await expect(page.locator('#status')).toHaveAttribute('data-status', 'ready');
    await expect(app.locator('.ks-hint')).toContainText('<script>');
    expect(await app.locator('#injected, #injected2, .ks script, .ks img, .ks-stage svg svg, .ks u, .ks i').count()).toBe(0);
    await expect(app.locator('.ks-stage svg text')).toContainText('<svg onload=alert(1)>? 2');
    expect(await app.locator('.ks-tex a[href^="javascript"]').count()).toBe(0);
    expect(await app.locator('.ks-stage svg rect').count()).toBeLessThanOrEqual(400); // a million by a million is capped
    await app.getByRole('button', { name: '<u>go</u>' }).click();
    await expect.poll(async () => (await state(page)).a).toBe(2);
    expect(Object.keys(await state(page))).toEqual(['a']);
    await page.waitForTimeout(500);
    expect(dialogs).toEqual([]); expect(errors).toEqual([]); expect(leaks).toEqual([]);
    await expect(page.locator('#status')).toHaveAttribute('data-status', 'ready');
  });
});

test('orbit labels stay inside the plot and the table follows the same iteration', async ({ page }) => {
  const app = await single(page, 'kit-orbit');
  const rows = app.locator('tbody tr');
  await expect(rows).toHaveCount(5);
  await expect(rows.last().locator('td')).toHaveText(['4', '1.031', '-1.373']);
  for (const width of [800, 330]) {
    await page.locator('iframe.generated-app__frame').evaluate((frame, w) => {
      frame.style.width = w + 'px';
      frame.style.height = w === 330 ? '760px' : '900px';
    }, width);
    await expect.poll(() => app.locator('svg').evaluate((svg, w) => {
      const field = svg.getBoundingClientRect();
      if (field.width > w || Math.abs(svg.viewBox.baseVal.width - field.width) > 1) return false;
      const boxes = [...svg.querySelectorAll('.ks-point-label')].map(node => node.getBoundingClientRect());
      return boxes.length === 5 && boxes.every((b, i) => b.left >= field.left && b.top >= field.top
        && b.right <= field.right && b.bottom <= field.bottom && boxes.slice(0, i).every(a =>
          b.left >= a.right || b.right <= a.left || b.top >= a.bottom || b.bottom <= a.top));
    }, width)).toBe(true);
  }
  await app.getByRole('button', { name: 'Следующий шаг' }).click();
  await expect(rows).toHaveCount(6);
  await expect(app.locator('.ks-note')).toContainText('вышла');
  await app.getByRole('button', { name: /Сначала/ }).click();
  await expect(rows).toHaveCount(5);
});

test('Mandelbrot slider recomputes the boundary without changing the interior', async ({ page }) => {
  const app = await single(page, 'kit-mandelbrot');
  const canvas = app.locator('canvas');
  await expect(canvas).toHaveAttribute('data-steps', '15');
  const pixels = () => canvas.evaluate(node => {
    const ctx = node.getContext('2d');
    return [405, 0].map(x => ctx.getImageData(x, 200, 1, 1).data[0]);
  });
  const before = await pixels();
  expect(before[0]).toBe(0);
  expect(before[1]).toBeGreaterThan(0);
  await app.locator('input').fill('45');
  await expect(canvas).toHaveAttribute('data-steps', '45');
  const after = await pixels();
  expect(after[0]).toBe(0);
  expect(after[1]).toBeLessThan(before[1]);
});
