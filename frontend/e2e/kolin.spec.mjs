import { test, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { randomUUID, createHash } from 'node:crypto';

const TEACHER = '33333333-3333-4333-8333-333333333333';
const OTHER_TEACHER = '44444444-4444-4444-8444-444444444444';
const SOPHIA = '11111111-1111-4111-8111-111111111111';
const MELISSA = '22222222-2222-4222-8222-222222222222';
const SECOND_CLASS = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const firstReply = '1) 1/4 + 1/4\n2) 1/3 + 1/6\n3) 2/5 + 1/5';
const nextReply = 'Второе сложнее: 5/12 + 7/18.';
const panel = page => page.getByRole('complementary', { name: 'Kolyn AI', exact: true });
const input = page => panel(page).getByRole('textbox', { name: 'Напишите Kolyn…', exact: true });
const toggle = page => page.getByRole('button', { name: 'Kolyn AI', exact: true });
const separator = page => page.getByRole('separator', { name: 'Изменить ширину Kolyn', exact: true });
function gate() { let release; const promise = new Promise(resolve => { release = resolve; }); return { promise, release }; }

function worksheetPdf(pageCount = 1) {
  const content = 'BT /F1 20 Tf 50 740 Td (Kolyn worksheet) Tj 0 -40 Td (1. 1/2 + 1/4 = ?) Tj ET';
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [${Array.from({length:pageCount},(_,i)=>`${3+i} 0 R`).join(' ')}] /Count ${pageCount} >>`,
    ...Array.from({length:pageCount},()=>`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${3+pageCount} 0 R >> >> /Contents ${4+pageCount} 0 R >>`),
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', `<< /Length ${content.length} >>\nstream\n${content}\nendstream`];
  let pdf = '%PDF-1.4\n'; const offsets = [0];
  objects.forEach((body, index) => { offsets.push(Buffer.byteLength(pdf)); pdf += `${index + 1} 0 obj\n${body}\nendobj\n`; });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length+1}\n0000000000 65535 f \n${offsets.slice(1).map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}`;
  return Buffer.from(`${pdf}trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
}

async function setup(page, role = 'teacher', automaticReview = false) {
  const state = { teacherId: TEACHER, posts: [], annotationWrites: [], requests: [], errors: [], failOnce: false, failStatusOnce: false, responseGate: null, configured: true, transcriptContext: undefined,
    worksheet: undefined, appends: [], appendFailOnce: false, appendGate: null, automaticReview, savedAnalyses: [] };
  const documents = new Map();
  state.documents = documents;
  page.on('pageerror', error => state.errors.push(error.message));
  await page.route('**/api/v1/**', async route => {
    const request = route.request(), url = new URL(request.url()), path = url.pathname, method = request.method();
    state.requests.push({ path, method });
    if (path.endsWith('/kolin/page-analyses/solutions')) return route.fulfill({ json: url.searchParams.get('studentId') ? [] : state.commonSolutions ?? [] });
    if (path.endsWith('/kolin/page-analyses/enabled')) return route.fulfill({ json: { enabled: state.automaticReview } });
    if (path.endsWith('/kolin/page-analyses/candidates')) return route.fulfill({ json: [] });
    if (path.endsWith('/kolin/page-analyses') && method === 'GET') return route.fulfill({ json: state.savedAnalyses });
    if (path.endsWith('/kolin/review-target')) return route.fulfill({ json: state.review
      ? { state: 'ready', studentId: MELISSA, studentName: 'Мелисса', scope: state.reviewScope ?? 'current_page' } : { state: 'not_requested' } });
    if (path.endsWith('/kolin/status')) {
      if (state.failStatusOnce) { state.failStatusOnce = false; return route.fulfill({ status: 503, json: { message: 'Temporary test error' } }); }
      return route.fulfill({ json: { configured: state.configured } });
    }
    if (state.app && path.endsWith('/kolin/apps/versions/' + state.app.info.versionId)) return route.fulfill({ json: { ...state.app.info, placements: state.app.placements } });
    if (state.app && path.endsWith('/generated-apps/versions/' + state.app.info.versionId + '/source')) return route.fulfill({ json: state.app.source });
    if (state.app && path.endsWith('/kolin/apps/versions/' + state.app.info.versionId + '/review')) {
      state.reviews = [...(state.reviews ?? []), JSON.parse(request.postData())];
      if (state.appAfterReview) { state.app = state.appAfterReview; state.appAfterReview = null; }
      else state.app.info = { ...state.app.info, review: 'OK' };
      return route.fulfill({ json: { ...state.app.info, placements: state.app.placements } });
    }
    if (state.app && path.endsWith('/kolin/apps/versions/' + state.app.info.versionId + '/placements')) {
      const placement = { targetType: request.postDataJSON().targetType, studentId: request.postDataJSON().studentId ?? null, pageNumber: 2, operationId: '77777777-7777-4777-8777-777777777777' };
      state.app.placements.push(placement); return route.fulfill({ json: placement });
    }
    if (path.endsWith('/kolin/messages')) {
      const body = request.postDataJSON();
      const responseContext = state.transcriptContext;
      state.posts.push({ path, body, contentType: request.headers()['content-type'] });
      if (state.responseGate) await state.responseGate.promise;
      if (state.failOnce) { state.failOnce = false; return route.fulfill({ status: 503, json: { errorCode: 'KOLIN_UNAVAILABLE', message: 'Kolyn временно недоступен. Повторите отправку.' } }); }
      if (body.boardReview) {
        const shot = body.boardReview;
        const pages = [shot, ...shot.additionalPages].map(item => ({ pageNumber: item.pageNumber, revision: item.revision,
          imageSha256: createHash('sha256').update(Buffer.from(item.imageDataUrl.split(',')[1], 'base64')).digest('hex') }));
        const { imageDataUrl, observedAt, additionalPages, ...metadata } = shot;
        return route.fulfill({ json: { type: 'text', text: 'Мелисса, страница 3: 1/2 + 1/4 = 3/4. Складываем числители после приведения к общему знаменателю.',
          boardContext: { ...metadata, studentName: 'Мелисса', imageSha256: pages[0].imageSha256, pages } } });
      }
      if (state.app) return route.fulfill({ json: { type: 'app', text: 'Интерактивное объяснение готово. Попробуйте его прямо здесь.', app: { versionId: state.app.info.versionId } } });
      if (state.worksheet) return route.fulfill({ json: { type: 'worksheet', text: 'Задания готовы.', worksheet: state.worksheet } });
      return route.fulfill({ json: { type: 'text', text: state.posts.length === 1 ? firstReply : nextReply,
        ...(responseContext ? { transcriptContext: responseContext } : {}) } });
    }
    if (path.includes('/kolin/worksheets/')) {
      if (path.endsWith('/preview')) {
        // Match the first page of the mocked PDF rather than photographing an empty thumbnail.
        const png = await page.evaluate(() => {
          const canvas = document.createElement('canvas'); canvas.width = 200; canvas.height = 283;
          const context = canvas.getContext('2d'); context.fillStyle = '#fff'; context.fillRect(0, 0, 200, 283);
          context.fillStyle = '#111'; context.font = '8px Arial'; context.fillText('Kolyn worksheet', 17, 34);
          context.fillText('1. 1/2 + 1/4 = ?', 17, 48);
          return canvas.toDataURL('image/png').split(',')[1];
        });
        return route.fulfill({ contentType: 'image/png', body: Buffer.from(png, 'base64') });
      }
      if (path.endsWith('/pdf')) return route.fulfill({ contentType: 'application/pdf', body: worksheetPdf() });
      if (path.endsWith('/append')) {
        state.appends.push({ path, body: request.postData() });
        if (state.appendGate) await state.appendGate.promise;
        if (state.appendFailOnce) { state.appendFailOnce = false; return route.fulfill({ status: 503, json: { message: 'Uncertain append' } }); }
        return route.fulfill({ json: { ...state.worksheet, state: 'ADDED', fromPage: 3, toPage: 3 } });
      }
    }
    if (path.endsWith('/participants') || path.endsWith('/attendance')) return route.fulfill({ json: [
      { userId: state.teacherId, displayName: 'Учитель', classRole: 'HOST', admissionState: 'ADMITTED', connected: true },
      { userId: SOPHIA, displayName: 'София', classRole: 'STUDENT', admissionState: 'ADMITTED', connected: true },
      { userId: MELISSA, displayName: 'Мелисса', classRole: 'STUDENT', admissionState: 'ADMITTED', connected: true },
    ] });
    if (path.endsWith('/personal-workbooks')) return route.fulfill({ json: { enabled: false, students: [] } });
    if (path.endsWith('/answers/metadata')) return route.fulfill({ json: { hasAnswers: false, answersFilename: null, version: 0 } });
    if (path.endsWith('/document/version')) return route.fulfill({ json: { version: state.review && url.searchParams.get('boardId') === `personal-workbook-${MELISSA}` ? 7 : 0 } });
    if (path.endsWith('/document')) return state.review && url.searchParams.get('boardId') === `personal-workbook-${MELISSA}`
      ? route.fulfill({ contentType: 'application/pdf', body: worksheetPdf(3) })
      : route.fulfill({ status: 404, json: { message: 'No workbook in this fixture' } });
    if (path.endsWith('/annotations/documents')) {
      if (method === 'GET') return route.fulfill({ json: [...documents.values()] });
      const targetType = url.searchParams.get('targetType'), targetId = url.searchParams.get('targetId'), pageIndex = Number(url.searchParams.get('pageIndex'));
      let document = [...documents.values()].find(document => document.targetType === targetType && document.targetId === targetId && document.pageIndex === pageIndex);
      if (!document) {
        document = { id: randomUUID(), targetType, targetId, pageIndex, revision: 0, sourceWidth: null, sourceHeight: null, snapshotSavedAt: null };
        documents.set(document.id, document);
      }
      return route.fulfill({ json: document });
    }
    if (path.includes('/annotations/documents/') && path.endsWith('/operations')) {
      if (method === 'GET') return route.fulfill({ json: state.annotationWrites.filter(row => row.path === path).map(row => row.operation) });
      const operation = { ...request.postDataJSON(), id: randomUUID(), sequence: state.annotationWrites.length + 1,
        actorId: state.teacherId, layerOwnerId: state.teacherId, createdAt: new Date().toISOString() };
      state.annotationWrites.push({ path, operation }); return route.fulfill({ json: operation });
    }
    if (path.endsWith('/messages')) return route.fulfill({ json: { messages: [], nextCursor: null, hasMore: false } });
    if (path.endsWith('/join-requests') || path.endsWith('/transcript') || path.endsWith('/recordings')) return route.fulfill({ json: [] });
    if (path.endsWith('/audio-focus')) return route.fulfill({ json: { version: 1, classId: path.split('/')[4], teacherId: state.teacherId, studentId: null, announceAll: false } });
    if (path.endsWith('/homework')) return route.fulfill({ json: { text: '', hasWorkbook: false, workbookFilename: null } });
    return route.fulfill({ status: 404, json: { message: 'Unmocked test endpoint: ' + path } });
  });
  // These checks start from hidden cameras; a lesson itself now opens with them shown.
  await page.addInitScript(() => window.localStorage.setItem('mc.lesson.videosOpen', '0'));
  await page.goto(`/e2e/kolin-room.html?role=${role}`);
  await expect(page.locator('.whiteboard__page:visible').first()).toBeVisible();
  await expect.poll(async () => (await page.locator('.whiteboard__page:visible').first().boundingBox())?.height ?? 0).toBeGreaterThan(100);
  return state;
}

async function openKolin(page) {
  await toggle(page).click();
  await expect(panel(page)).toBeVisible();
  await expect(input(page)).toBeEnabled();
}

async function send(page, state, text) {
  const count = state.posts.length;
  await input(page).fill(text);
  await input(page).press('Enter');
  await expect.poll(() => state.posts.length).toBe(count + 1);
  await expect(panel(page).getByText(count === 0 ? firstReply : nextReply, { exact: true }).last()).toBeVisible();
}

function assertCompact(body) {
  expect(Object.keys(body).sort()).toEqual(['clientMessageId', 'context', 'history', 'text']);
  expect(body.clientMessageId).toMatch(/^[0-9a-f-]{36}$/);
  expect(body.history.length).toBeLessThanOrEqual(8);
  expect(body.history.every(message => ['user', 'assistant'].includes(message.role) && typeof message.text === 'string')).toBe(true);
  expect(Object.keys(body.context).every(key => ['targetType', 'studentId', 'currentWorkbookPage'].includes(key))).toBe(true);
  expect(JSON.stringify(body)).not.toMatch(/input_file|input_image|file_data|base64|data:application|transcript|workbookPdf|answersPdf|api[_-]?key|sk-proj|schoolPrompt/i);
  expect(JSON.stringify(body).length).toBeLessThan(20000);
}

for (const whole of [false, true]) test(`review sees Melissa ${whole ? 'whole workbook' : 'page three'} with PDF and saved writing without changing the board`, async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const state = await setup(page); state.review = true; state.reviewScope = whole ? 'workbook' : 'current_page';
  const boardId = `personal-workbook-${MELISSA}`, documentId = randomUUID();
  state.documents.set(documentId, { id: documentId, targetType: 'WHITEBOARD', targetId: boardId, pageIndex: 2,
    revision: 1, sourceWidth: 595, sourceHeight: 842, snapshotSavedAt: null });
  state.annotationWrites.push({ path: `/api/v1/online-classes/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/annotations/documents/${documentId}/operations`,
    operation: { operationId: randomUUID(), sequence: 1, actorId: MELISSA, layerOwnerId: MELISSA, operationType: 'ADD',
      payload: JSON.stringify({ kind: 'text', color: '#215bc6', x: .12, y: .3, size: .032, text: '1/2 + 1/4 = 2/6' }) } });
  await openKolin(page);
  if (!whole) await page.evaluate(({ pupil, board }) => window.kolinPupilView('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', pupil, board, 2), { pupil: MELISSA, board: boardId });
  const before = state.annotationWrites.length;
  await input(page).fill(whole ? 'Что неправильно решила Мелисса?' : 'Проверь задание у Мелиссы'); await input(page).press('Enter');
  await expect(panel(page).getByText(/Мелисса, страница 3: 1\/2/)).toBeVisible({ timeout: 30000 });
  expect(state.posts[0].body.boardReview).toMatchObject({ studentId: MELISSA, boardId, pageNumber: whole ? 1 : 3, documentVersion: 7, scope: whole ? 'workbook' : 'current_page' });
  expect(state.posts[0].body.boardReview.additionalPages).toHaveLength(whole ? 2 : 0);
  expect(state.posts[0].body.boardReview.imageDataUrl.length).toBeGreaterThan(10000);
  expect(state.annotationWrites).toHaveLength(before);
  await panel(page).getByRole('button', { name: `Открыть проверенную страницу: Мелисса, страница ${whole ? 1 : 3}` }).click();
  if (whole) await page.getByRole('combobox', { name: 'Проверенная страница' }).selectOption('3');
  const dialog = page.getByRole('dialog', { name: 'Мелисса, страница 3' });
  await expect(dialog).toBeVisible();
  expect(await dialog.getByRole('img').evaluate(image => image.naturalWidth)).toBe(1600);
  await page.screenshot({ path: testInfo.outputPath('kolyn-melissa-reviewed-page.png'), fullPage: true });
  await page.keyboard.press('Escape'); await expect(dialog).not.toBeVisible();
  expect(state.errors).toEqual([]);
});

async function bounds(page) {
  return { main: await page.locator('.online-class-room__stage > .online-class-room__main').boundingBox(), panel: await panel(page).boundingBox() };
}

async function assertNoOverlap(page) {
  const { main, panel: pane } = await bounds(page);
  expect(main.width).toBeGreaterThan(0); expect(main.height).toBeGreaterThan(0);
  expect(pane.x).toBeGreaterThanOrEqual(0); expect(pane.y).toBeGreaterThanOrEqual(0);
  expect(pane.x + pane.width).toBeLessThanOrEqual(page.viewportSize().width + 1);
  const overlapWidth = Math.max(0, Math.min(main.x + main.width, pane.x + pane.width) - Math.max(main.x, pane.x));
  const overlapHeight = Math.max(0, Math.min(main.y + main.height, pane.y + pane.height) - Math.max(main.y, pane.y));
  expect(overlapWidth * overlapHeight).toBeLessThan(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
}

for (const viewport of [{ width: 1280, height: 900 }, { width: 820, height: 1180 }, { width: 390, height: 844 }]) {
  test(`Kolyn occupies a resizable right pane without covering the board at ${viewport.width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport); const state = await setup(page);
    const all = page.getByRole('button', { name: 'Все ученики (2×2)', exact: true });
    await expect(all).toBeVisible();
    expect(await all.evaluate(node => node.nextElementSibling?.textContent?.trim())).toBe('Kolyn AI');
    const mainBefore = await page.locator('.online-class-room__stage > .online-class-room__main').boundingBox();
    await openKolin(page); await assertNoOverlap(page);
    await expect(panel(page).getByText('AI-помощник преподавателя', { exact: true })).toBeVisible();
    if (viewport.width > 600) {
      const before = await bounds(page);
      expect(before.panel.x).toBeGreaterThanOrEqual(before.main.x + before.main.width - 1);
      expect(before.main.width).toBeLessThan(mainBefore.width - 100);
      const grip = await separator(page).boundingBox();
      await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
      await page.mouse.down(); await page.mouse.move(grip.x - 90, grip.y + grip.height / 2, { steps: 12 }); await page.mouse.up();
      await expect.poll(async () => (await panel(page).boundingBox()).width).toBeGreaterThan(before.panel.width + 60);
      const dragged = await bounds(page); expect(dragged.main.width).toBeLessThan(before.main.width - 60);
      await separator(page).focus(); await separator(page).press('ArrowRight');
      await expect.poll(async () => (await panel(page).boundingBox()).width).toBeLessThan(dragged.panel.width);
      await assertNoOverlap(page);
      const chosen = (await panel(page).boundingBox()).width;
      await panel(page).getByRole('button', { name: 'Закрыть Kolyn', exact: true }).click(); await expect(panel(page)).not.toBeVisible();
      await openKolin(page); await expect.poll(async () => (await panel(page).boundingBox()).width).toBeCloseTo(chosen, 0);
    }
    await send(page, state, 'Дай 3 задания на сложение дробей');
    const log = panel(page).getByRole('log', { name: 'Переписка с Kolyn' });
    await expect.poll(async () => (await log.boundingBox()).height).toBeGreaterThanOrEqual(64);
    const visibleReplyHeight = await log.evaluate(element => {
      const logBox = element.getBoundingClientRect();
      const replyBox = element.querySelector('[data-role="assistant"]')?.getBoundingClientRect();
      return replyBox ? Math.max(0, Math.min(logBox.bottom, replyBox.bottom) - Math.max(logBox.top, replyBox.top)) : 0;
    });
    expect(visibleReplyHeight).toBeGreaterThanOrEqual(40);
    const videos = page.locator('.online-class-room__videos-toggle');
    await videos.click(); await expect(videos).toHaveAttribute('aria-expanded', 'true');
    const drawer = page.locator('#online-class-videos');
    await expect(drawer).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
    await expect(drawer.locator('.camera-card')).toHaveCount(3);
    const withCameras = await bounds(page), cameraBox = await drawer.boundingBox();
    const cameraOverlapWidth = Math.max(0, Math.min(cameraBox.x + cameraBox.width, withCameras.panel.x + withCameras.panel.width) - Math.max(cameraBox.x, withCameras.panel.x));
    const cameraOverlapHeight = Math.max(0, Math.min(cameraBox.y + cameraBox.height, withCameras.panel.y + withCameras.panel.height) - Math.max(cameraBox.y, withCameras.panel.y));
    expect(cameraOverlapWidth * cameraOverlapHeight).toBeLessThan(2);
    expect(cameraBox.x).toBeGreaterThanOrEqual(withCameras.main.x);
    expect(cameraBox.x + cameraBox.width).toBeLessThanOrEqual(withCameras.main.x + withCameras.main.width + 1);
    expect(await input(page).evaluate(element => {
      const rect = element.getBoundingClientRect();
      return document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) === element;
    })).toBe(true);
    const dir = process.env.KOLIN_ARTIFACT_DIR ? resolve(process.env.KOLIN_ARTIFACT_DIR) : testInfo.outputPath('screenshots');
    await mkdir(dir, { recursive: true }); await page.screenshot({ path: join(dir, `kolin-${viewport.width}.png`), fullPage: false });
    expect(state.errors).toEqual([]);
  });
}

test('teacher can follow up, switch pupils, reopen and use bounded text-only context', async ({ page }) => {
  const state = await setup(page); await openKolin(page);
  await page.getByRole('button', { name: 'Доска ученика: София', exact: true }).click();
  await send(page, state, 'Дай 3 задания на сложение дробей');
  expect(state.posts[0].body.context).toMatchObject({ targetType: 'student', studentId: SOPHIA });
  await panel(page).getByRole('button', { name: 'Закрыть Kolyn', exact: true }).click(); await openKolin(page);
  await expect(panel(page).getByText(firstReply, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Доска ученика: Мелисса', exact: true }).click();
  await send(page, state, 'Сделай второе сложнее');
  expect(state.posts[1].body.history).toEqual([{ role: 'user', text: 'Дай 3 задания на сложение дробей' }, { role: 'assistant', text: firstReply }]);
  expect(state.posts[1].body.context).toMatchObject({ targetType: 'student', studentId: MELISSA });
  for (let index = 0; index < 5; index++) await send(page, state, `Ещё вариант ${index + 1}`);
  expect(state.posts.at(-1).body.history).toHaveLength(8);
  expect(state.posts.at(-1).body.history.map(message => message.text)).not.toContain('Дай 3 задания на сложение дробей');
  for (const post of state.posts) { assertCompact(post.body); expect(post.contentType).toContain('application/json'); }
  expect(state.requests.filter(request => request.method === 'POST' && /\/messages$/.test(request.path) && !request.path.includes('/kolin/'))).toEqual([]);
  expect(state.errors).toEqual([]);
});

test('Enter sends, Shift+Enter adds a line and a failed request can be retried once', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const state = await setup(page); await openKolin(page);
  await input(page).fill('Объясни проще'); await input(page).press('Shift+Enter'); await input(page).pressSequentially('На примере дробей');
  await expect(input(page)).toHaveValue('Объясни проще\nНа примере дробей'); expect(state.posts).toHaveLength(0);
  state.failOnce = true; await input(page).press('Enter');
  const retry = panel(page).getByRole('button', { name: 'Повторить отправку', exact: true }); await expect(retry).toBeVisible();
  await expect.poll(async () => (await panel(page).getByRole('log').boundingBox()).height).toBeGreaterThanOrEqual(64);
  const errorPanel = await panel(page).boundingBox(), retryBox = await retry.boundingBox(), composer = await input(page).boundingBox();
  expect(retryBox.y + retryBox.height).toBeLessThanOrEqual(errorPanel.y + errorPanel.height);
  expect(composer.y + composer.height).toBeLessThanOrEqual(errorPanel.y + errorPanel.height);
  expect(state.posts).toHaveLength(1); const failedRequest = state.posts[0].body;
  await retry.click(); await expect.poll(() => state.posts.length).toBe(2);
  await expect(panel(page).getByText(nextReply, { exact: true })).toBeVisible();
  expect(state.posts[1].body).toEqual(failedRequest);
  await expect(panel(page).getByText('Объясни проще\nНа примере дробей', { exact: true })).toHaveCount(1);
  expect(state.errors).toEqual([]);
});

test('existing board ink survives opening and resizing Kolyn without new annotation writes', async ({ page }) => {
  const state = await setup(page);
  const surface = page.locator('.whiteboard__page[aria-current="page"] .whiteboard__surface:visible');
  const box = await surface.boundingBox(), x = box.x + box.width * .35, y = box.y + box.height * .35;
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 55, y + 25, { steps: 8 }); await page.mouse.up();
  await expect.poll(() => state.annotationWrites.length).toBe(1);
  await expect.poll(() => page.evaluate(() => window.kolinFixture.visibleInkCount())).toBe(1);
  const saved = JSON.stringify(state.annotationWrites);
  await openKolin(page); await separator(page).focus(); await separator(page).press('ArrowLeft');
  await send(page, state, 'Объясни эту тему');
  await panel(page).getByRole('button', { name: 'Закрыть Kolyn', exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.kolinFixture.visibleInkCount())).toBe(1);
  expect(JSON.stringify(state.annotationWrites)).toBe(saved); expect(state.errors).toEqual([]);
});

test('late reply and previous history do not cross class or teacher scope', async ({ page }) => {
  const state = await setup(page); await openKolin(page); state.responseGate = gate();
  state.transcriptContext = transcriptSnapshot({ segmentCount: 99 });
  await input(page).fill('Секрет первого урока'); await input(page).press('Enter');
  await expect.poll(() => state.posts.length).toBe(1); await expect(panel(page).getByText('Kolyn думает…', { exact: true })).toBeVisible();
  await expect(input(page)).toBeDisabled();
  await expect(panel(page).getByRole('button', { name: 'Отправить', exact: true })).toBeDisabled();
  state.transcriptContext = undefined;
  await page.evaluate(classId => window.kolinFixture.setSession({ classId }), SECOND_CLASS);
  state.responseGate.release(); state.responseGate = null;
  if (!(await panel(page).isVisible())) await openKolin(page);
  await expect(panel(page).getByText('Секрет первого урока', { exact: true })).toHaveCount(0);
  await expect(panel(page).getByText(firstReply, { exact: true })).toHaveCount(0);
  await expect(panel(page).getByLabel('Контекст расшифровки', { exact: true })).toHaveCount(0);
  await send(page, state, 'Новый урок'); expect(state.posts.at(-1).body.history).toEqual([]);
  state.teacherId = OTHER_TEACHER; await page.evaluate(teacherId => window.kolinFixture.setSession({ teacherId }), OTHER_TEACHER);
  if (!(await panel(page).isVisible())) await openKolin(page);
  await expect(panel(page).getByText('Новый урок', { exact: true })).toHaveCount(0);
  await send(page, state, 'Другой преподаватель'); expect(state.posts.at(-1).body.history).toEqual([]);
  expect(state.errors).toEqual([]);
});

test('Answers continues to open and resize independently of Kolyn', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 }); const state = await setup(page);
  const answersToggle = page.getByRole('button', { name: 'Ответы', exact: true }).first(); await expect(answersToggle).toBeEnabled();
  await answersToggle.click(); const answers = page.locator('#answers-panel'); await expect(answers).toBeVisible();
  const original = await answers.boundingBox(); const grip = page.getByRole('separator', { name: 'Изменить ширину решений', exact: true });
  await grip.focus(); await grip.press('ArrowRight'); await expect.poll(async () => (await answers.boundingBox()).width).toBeGreaterThan(original.width);
  const chosen = (await answers.boundingBox()).width;
  await openKolin(page); await expect(answers).not.toBeVisible();
  await answersToggle.click(); await expect(answers).toBeVisible(); await expect(panel(page)).not.toBeVisible();
  await expect.poll(async () => (await answers.boundingBox()).width).toBeCloseTo(chosen, 0);
  expect(state.errors).toEqual([]);
});

test('student has no Kolyn button, pane or API traffic', async ({ page }) => {
  const state = await setup(page, 'student');
  await expect(toggle(page)).toHaveCount(0); await expect(page.locator('#kolin-panel')).toHaveCount(0);
  await page.getByRole('button', { name: 'Моя доска', exact: true }).click();
  await expect(page.locator('.whiteboard__page:visible').first()).toBeVisible();
  expect(state.requests.filter(request => request.path.includes('/kolin/'))).toEqual([]);
  expect(state.errors).toEqual([]);
});

test('unconfigured Kolyn is readable and disabled without sending a message', async ({ page }) => {
  const state = await setup(page); state.configured = false;
  expect(state.requests.filter(request => request.path.includes('/kolin/') && !request.path.endsWith('/page-analyses/enabled'))).toEqual([]);
  await openKolin(page);
  await expect(panel(page).getByText('Kolyn пока недоступен.', { exact: true })).toBeVisible();
  await input(page).fill('Дай задание'); await input(page).press('Enter');
  await expect(panel(page).getByRole('button', { name: 'Отправить', exact: true })).toBeDisabled();
  expect(state.posts).toEqual([]); expect(state.errors).toEqual([]);
});

test('temporary configuration-check failure can be retried without losing the draft', async ({ page }) => {
  const state = await setup(page); state.failStatusOnce = true;
  await openKolin(page); await input(page).fill('Дай задание');
  await panel(page).getByRole('button', { name: 'Повторить отправку', exact: true }).click();
  await expect(panel(page).getByRole('button', { name: 'Отправить', exact: true })).toBeEnabled();
  await expect(input(page)).toHaveValue('Дай задание');
  await input(page).press('Enter'); await expect.poll(() => state.posts.length).toBe(1);
  await expect(panel(page).getByText(firstReply, { exact: true })).toBeVisible();
  expect(state.errors).toEqual([]);
});

const transcriptSnapshot = (overrides = {}) => ({
  state: 'included', segmentCount: 12, truncated: true,
  latestSegmentAt: '2026-11-07T13:20:00Z', fromMs: 120000, toMs: 525000,
  transcriptionActive: true, ...overrides,
});

test('each answer keeps its own transcript coverage and does not resend transcript metadata', async ({ page }) => {
  const state = await setup(page); state.transcriptContext = transcriptSnapshot();
  await openKolin(page); expect(state.posts).toEqual([]);
  await send(page, state, 'Объясни последнюю ошибку');
  const notes = panel(page).getByLabel('Контекст расшифровки', { exact: true });
  await expect(notes).toHaveCount(1);
  await expect(notes.first()).toHaveAttribute('data-transcript-state', 'included');
  await expect(notes.first()).toContainText('12');
  await expect(notes.first()).toContainText(/фрагмент/i);
  await expect(notes.first().locator('time')).toHaveAttribute('datetime', '2026-11-07T13:20:00Z');
  await panel(page).getByRole('button', { name: 'Закрыть Kolyn', exact: true }).click(); await openKolin(page);
  await expect(notes.first()).toContainText('12');
  state.transcriptContext = transcriptSnapshot({ segmentCount: 2, truncated: false, transcriptionActive: false,
    latestSegmentAt: '2026-11-07T13:21:00Z', fromMs: 530000, toMs: 540000 });
  await send(page, state, 'Сделай похожее задание');
  await expect(notes).toHaveCount(2);
  await expect(notes.first()).toContainText(/фрагмент/i);
  await expect(notes.last()).not.toContainText(/фрагмент/i);
  await expect(notes.last()).toContainText(/неактивна/i);
  expect(state.posts[1].body.history).toEqual([{ role: 'user', text: 'Объясни последнюю ошибку' }, { role: 'assistant', text: firstReply }]);
  for (const post of state.posts) assertCompact(post.body);
  expect(state.requests.filter(request => request.path.includes('/kolin/') && !request.path.endsWith('/review-target') && !request.path.endsWith('/page-analyses/enabled')).map(request => request.method)).toEqual(['GET', 'POST', 'POST']);
  expect(state.requests.filter(request => request.path.endsWith('/review-target'))).toHaveLength(2);
  expect(state.errors).toEqual([]);
});

for (const status of ['empty', 'unavailable']) {
  test(`a readable ${status} transcript does not block a text answer`, async ({ page }) => {
    const state = await setup(page); state.transcriptContext = transcriptSnapshot({ state: status, segmentCount: 0,
      truncated: false, latestSegmentAt: null, fromMs: null, toMs: null, transcriptionActive: false });
    await openKolin(page); await send(page, state, 'Дай пример на дроби');
    const note = panel(page).getByLabel('Контекст расшифровки', { exact: true });
    await expect(note).toHaveAttribute('data-transcript-state', status);
    await expect(note).not.toBeEmpty();
    await expect(note.locator('time')).toHaveCount(0);
    expect(state.posts).toHaveLength(1); assertCompact(state.posts[0].body);
    expect(state.errors).toEqual([]);
  });
}

for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
  test(`transcript context stays readable beside the answer at ${viewport.width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    const state = await setup(page); state.transcriptContext = transcriptSnapshot();
    await openKolin(page); await send(page, state, 'Что объяснить ученице ещё раз?');
    const note = panel(page).getByLabel('Контекст расшифровки', { exact: true });
    await expect(note).toBeVisible(); await note.scrollIntoViewIfNeeded();
    const pane = await panel(page).boundingBox(), noteBox = await note.boundingBox();
    expect(noteBox.x).toBeGreaterThanOrEqual(pane.x);
    expect(noteBox.x + noteBox.width).toBeLessThanOrEqual(pane.x + pane.width + 1);
    await assertNoOverlap(page);
    const artifacts = process.env.KOLIN_ARTIFACT_DIR || testInfo.outputPath('screenshots');
    await mkdir(artifacts, { recursive: true });
    await page.screenshot({ path: join(artifacts, `kolin-transcript-${viewport.width}.png`), fullPage: true });
    assertCompact(state.posts[0].body); expect(state.errors).toEqual([]);
  });
}

for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
  test(`worksheet confirmation and PDF preview preserve the pupil at ${viewport.width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    const state = await setup(page);
    state.worksheet = { id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', studentId: SOPHIA,
      studentName: 'София', taskCount: 3, pageCount: 1, state: 'READY' };
    await page.getByRole('button', { name: 'Доска ученика: София', exact: true }).click();
    await openKolin(page);
    await input(page).fill('Создай и добавь три задания');
    await input(page).press('Enter');
    const card = panel(page).locator('.kolin-worksheet');
    const add = card.getByRole('button', { name: 'Добавить Софии', exact: true });
    await expect(add).toBeVisible();
    await expect(card.getByRole('img', { name: 'Первая страница PDF' })).toBeVisible();
    expect(state.appends).toHaveLength(0);
    await expect(card.getByRole('button')).toHaveCount(2);
    await expect(card).toHaveText('София3 задания · 1 стр.Добавить Софии');
    const thumb = card.getByRole('button', { name: 'Предпросмотр PDF для София' });
    const thumbBox = await thumb.boundingBox();
    expect(thumbBox.width).toBeLessThanOrEqual(80);
    await thumb.click();
    const dialog = page.getByRole('dialog', { name: 'Предпросмотр PDF для София' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('img', { name: 'Страница 1' })).toBeVisible();
    const previewBox = await dialog.boundingBox();
    expect(previewBox.width).toBeLessThanOrEqual(viewport.width);
    expect(previewBox.width).toBeGreaterThan(thumbBox.width * 3);
    const artifacts = process.env.KOLIN_ARTIFACT_DIR || testInfo.outputPath('screenshots');
    await mkdir(artifacts, { recursive: true });
    await page.screenshot({ path: join(artifacts, `kolin-worksheet-preview-${viewport.width}.png`), fullPage: false });
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await page.getByRole('button', { name: 'Доска ученика: Мелисса', exact: true }).click();
    await expect(add).toHaveText('Добавить Софии');
    state.appendFailOnce = true;
    await add.click();
    await expect(card.getByRole('alert')).toContainText('Добавление не подтверждено');
    await add.click();
    await expect(card.getByRole('button', { name: 'Добавлено ✓', exact: true })).toBeDisabled();
    expect(state.appends).toHaveLength(2);
    expect(state.appends[0]).toEqual(state.appends[1]);
    expect(state.appends[0].path).toContain(state.worksheet.id);
    expect(state.appends[0].body).toBeNull();
    expect(state.posts).toHaveLength(1);
    assertCompact(state.posts[0].body);
    await assertNoOverlap(page);
    await page.screenshot({ path: join(artifacts, `kolin-worksheet-${viewport.width}.png`), fullPage: false });
    expect(state.errors).toEqual([]);
  });
}

test('each worksheet review scrolls with its own page, and chat reuses it without a new image', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const state = await setup(page, 'teacher', true);
  const boardId = 'personal-' + MELISSA;
  const docId = randomUUID();
  state.documents.set(docId, { id: docId, targetType: 'WHITEBOARD', targetId: boardId, pageIndex: 1,
    revision: 1, sourceWidth: 595, sourceHeight: 842, snapshotSavedAt: null });
  state.savedAnalyses = [
    { id: randomUUID(), studentId: MELISSA, boardId, pageNumber: 1, documentVersion: 0, sharedDocumentVersion: 0, revision: 4, state: 'READY',
      text: '✅ Правильно: $\\frac{1}{2}$\n❌ Ошибка: неверный знак',
      capturedAt: new Date().toISOString(), finishedAt: new Date().toISOString(), failureCode: null },
    { id: randomUUID(), studentId: MELISSA, boardId, pageNumber: 2, documentVersion: 0, sharedDocumentVersion: 0, revision: 1, state: 'READY',
      text: '💡 Совет: проверь вторую строку',
      capturedAt: new Date().toISOString(), finishedAt: new Date().toISOString(), failureCode: null }
  ];
  await page.getByRole('button', { name: 'Доска ученика: Мелисса', exact: true }).click();
  const first = page.getByRole('complementary', { name: 'Проверка листа · 1', exact: true });
  const second = page.getByRole('complementary', { name: 'Проверка листа · 2', exact: true });
  await expect(first.getByText(/неверный знак/)).toBeVisible();
  await expect(second.getByText(/проверь вторую строку/)).toBeAttached();
  await expect(first.locator('.kolin-rich__callout--correct .katex')).toHaveCount(1);
  const rail = page.locator('.whiteboard--page-reviews:visible .whiteboard__pages--continuous');
  const paper = rail.locator('.whiteboard__page[data-page-index="0"] > .whiteboard__page-surface');
  const [left, right] = await Promise.all([paper.boundingBox(), first.boundingBox()]);
  expect(left.width).toBeGreaterThan(150);
  expect(right.x).toBeGreaterThanOrEqual(left.x + left.width - 1);
  expect(Math.abs(left.y - right.y)).toBeLessThan(2);
  expect(await first.evaluate(node => node.closest('.whiteboard__page').dataset.pageIndex)).toBe('0');
  expect(await second.evaluate(node => node.closest('.whiteboard__page').dataset.pageIndex)).toBe('1');
  const initialTop = await first.evaluate(node => node.getBoundingClientRect().top);
  const distance = await rail.evaluate(node => {
    const a = node.querySelector('[data-page-index="0"]'), b = node.querySelector('[data-page-index="1"]');
    const distance = b.offsetTop - a.offsetTop;
    node.scrollTop += distance;
    return distance;
  });
  await expect.poll(async () => first.evaluate(node => node.getBoundingClientRect().top)).toBeLessThan(initialTop - Math.min(distance / 2, 100));
  await expect(second).toBeInViewport();
  const [paperTop, feedbackTop] = await Promise.all([
    rail.locator('.whiteboard__page[data-page-index="1"]').evaluate(node => node.getBoundingClientRect().top),
    second.evaluate(node => node.getBoundingClientRect().top),
  ]);
  expect(Math.abs(paperTop - feedbackTop)).toBeLessThan(2);
  await expect(first).not.toContainText('проверь вторую строку');
  await expect(panel(page)).not.toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('automatic-page-review.png') });
  state.review = true;
  await openKolin(page);
  await send(page, state, 'Проверь лист');
  expect(state.posts[0].body.boardReview).toBeUndefined();
  assertCompact(state.posts[0].body);
  expect(state.requests.filter(r => r.method === 'POST' && r.path.endsWith('/page-analyses'))).toEqual([]);
  expect(state.errors).toEqual([]);
});

test('only the owner gets the light room, the short tool bar and one tool island that writes on a pupil\'s board in "All students"', async ({ page }) => {
  const OWNER = '14e3c7c1-1fc8-41bd-858a-6c20efdd957a';
  await page.setViewportSize({ width: 1194, height: 834 });
  const state = await setup(page, 'teacher', true);
  await page.getByRole('button', { name: /Все ученики/ }).first().click();
  await expect(page.locator('.student-workspaces--overview')).toBeVisible();
  await expect(page.locator('.online-class-room--light')).toHaveCount(0);
  await expect(page.locator('.student-workspaces__tools')).toHaveCount(0);

  state.teacherId = OWNER;
  await page.evaluate(teacherId => window.kolinFixture.setSession({ teacherId }), OWNER);
  await expect(page.locator('.online-class-room--light')).toHaveCount(1);
  if (!await page.locator('.student-workspaces--overview').isVisible()) await page.getByRole('button', { name: /Все ученики/ }).first().click();
  const island = page.locator('.student-workspaces__tools .board-toolbar__island');
  await expect(island).toBeVisible();
  // On a wide screen the island sits in the top bar, left of the board tabs and above the tiles.
  const islandBox = await island.boundingBox();
  const tileBox = await page.locator('.student-workspace').first().boundingBox();
  const tabsBox = await page.locator('.board-switcher').boundingBox();
  expect(islandBox.x).toBeLessThan(40);
  expect(islandBox.x + islandBox.width).toBeLessThan(tabsBox.x);
  expect(islandBox.y + islandBox.height).toBeLessThanOrEqual(tileBox.y + 1);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.online-class-room')).backgroundColor)).toBe('rgb(242, 242, 247)');

  const undo = page.locator('.student-workspaces__tools').getByRole('button', { name: 'Отменить' });
  await expect(undo).toBeDisabled();
  const paper = await page.locator('.student-workspace').first().locator('.whiteboard__surface').first().boundingBox();
  const before = state.annotationWrites.length;
  await page.mouse.move(paper.x + 40, paper.y + paper.height / 2); await page.mouse.down();
  for (let step = 1; step <= 10; step++) await page.mouse.move(paper.x + 40 + step * 10, paper.y + paper.height / 2 + (step % 2) * 12);
  await page.mouse.up();
  await expect.poll(() => state.annotationWrites.length).toBe(before + 1);
  await expect(undo).toBeEnabled();

  // Kolyn is a button of its own and opens over the lesson without squeezing the boards.
  const tileWidth = (await page.locator('.student-workspace').first().boundingBox()).width;
  await expect(page.locator('.board-switcher .online-class-room__kolyn-toggle')).toHaveCount(0);
  await page.locator('.online-class-room__kolyn-toggle').click();
  await expect(page.locator('#kolin-panel')).toBeVisible();
  await expect(page.locator('.answers-panel-resizer')).toHaveCount(0);
  expect((await page.locator('.student-workspace').first().boundingBox()).width).toBeCloseTo(tileWidth, 0);
  await page.locator('.online-class-room__kolyn-toggle').click();
  await expect(page.locator('#kolin-panel')).toHaveCount(0);

  // On one pupil's board the bar has no "answers" or "save" buttons; they wait in the menu.
  await page.getByRole('button', { name: 'Открыть' }).first().click();
  const bar = page.locator('.student-workspace:not([hidden]) .board-toolbar__island');
  await expect(bar).toBeVisible();
  await expect(bar.locator('.board-toolbar__primary-actions')).toHaveCount(0);
  expect(state.errors).toEqual([]);
});

test('a blank page added to one pupil in "All students" stays in reach by scrolling that tile', async ({ page }) => {
  const OWNER = '14e3c7c1-1fc8-41bd-858a-6c20efdd957a';
  await page.setViewportSize({ width: 1194, height: 834 });
  const state = await setup(page, 'teacher', true);
  state.teacherId = OWNER;
  await page.evaluate(teacherId => window.kolinFixture.setSession({ teacherId }), OWNER);
  await expect(page.locator('.online-class-room--light')).toHaveCount(1);
  if (!await page.locator('.student-workspaces--overview').isVisible()) await page.getByRole('button', { name: /Все ученики/ }).first().click();
  const tiles = page.locator('.student-workspace:not(.student-workspace--waiting)');
  const pages = tile => tile.locator('.whiteboard__page:not([hidden])');
  const others = await pages(tiles.nth(1)).count();
  await tiles.first().getByRole('button', { name: /Добавить пустую страницу/ }).click();
  await expect(pages(tiles.first())).toHaveCount(2);
  // The tile shows one dot per sheet; a pupil with a single sheet shows none.
  await expect(tiles.first().locator('.whiteboard__page-dots > span')).toHaveCount(2);
  await expect(tiles.nth(1).locator('.whiteboard__page-dots')).toHaveCount(0);
  await expect(pages(tiles.nth(1))).toHaveCount(others);
  const scroller = tiles.first().locator('.whiteboard__pages--continuous');
  await expect.poll(() => scroller.evaluate(node => node.scrollHeight > node.clientHeight)).toBe(true);
  await scroller.evaluate(node => { node.scrollTop = 0; });
  await expect.poll(() => scroller.evaluate(node => node.scrollTop)).toBe(0);
});

test('the owner sees the shared workbook\'s solutions beside the shared board, and a long one scrolls inside its sheet', async ({ page }) => {
  const OWNER = '14e3c7c1-1fc8-41bd-858a-6c20efdd957a';
  await page.setViewportSize({ width: 1194, height: 834 });
  const state = await setup(page, 'teacher', true);
  const long = Array.from({ length: 60 }, (_, index) => `**Шаг ${index + 1}.** Делим обе части на $\\frac{3}{4}$ и получаем $x = \\sqrt{${index + 2}}$.`).join('\n\n');
  state.commonSolutions = [{ pageNumber: 1, text: `### Задание 1\n\n${long}\n\n✅ Ответ: $x = 2$` }];
  const sheet = page.locator('.online-class-room__board:not([hidden]) .kolin-saved-page--solution-only');
  // Another teacher's shared board stays as it was.
  await page.waitForTimeout(600);
  await expect(sheet).toHaveCount(0);

  state.teacherId = OWNER;
  await page.evaluate(teacherId => window.kolinFixture.setSession({ teacherId }), OWNER);
  await expect(page.locator('.online-class-room--light')).toHaveCount(1);
  await expect(sheet.first()).toBeVisible();
  await expect(sheet.first().getByText('Как решать')).toBeVisible();
  await expect(sheet.first().getByRole('button', { name: /Проверить/ })).toHaveCount(0);
  await expect(sheet.first().locator('.katex').first()).toBeVisible();
  const body = sheet.first().locator('.kolin-saved-page__scroll-body');
  const pages = page.locator('.online-class-room__board:not([hidden]) .whiteboard__pages');
  const before = await pages.evaluate(element => element.scrollTop);
  expect(await body.evaluate(element => element.scrollHeight > element.clientHeight + 200)).toBe(true);
  await body.hover();
  await page.mouse.wheel(0, 900);
  await expect.poll(() => body.evaluate(element => element.scrollTop)).toBeGreaterThan(300);
  expect(await pages.evaluate(element => element.scrollTop)).toBe(before);
  expect(state.errors).toEqual([]);
});

test('the owner\'s cameras are an island over the lesson: "All" keeps its width and a corner handle resizes every camera at once', async ({ page }) => {
  const OWNER = '14e3c7c1-1fc8-41bd-858a-6c20efdd957a';
  await page.setViewportSize({ width: 1440, height: 900 });
  const state = await setup(page, 'teacher', true);
  state.teacherId = OWNER;
  await page.evaluate(teacherId => window.kolinFixture.setSession({ teacherId }), OWNER);
  await expect(page.locator('.online-class-room--light')).toHaveCount(1);
  if (!await page.locator('.student-workspaces--overview').isVisible()) await page.getByRole('button', { name: /Все ученики/ }).first().click();
  const drawer = page.locator('#online-class-videos');
  if (!await drawer.evaluate(element => element.classList.contains('is-open'))) await page.locator('.online-class-room__videos-toggle').click();
  await expect(drawer).toHaveClass(/is-open/);
  // The tiles use the whole width: the cameras lie over them.
  const grid = await page.locator('.student-workspaces--overview').evaluate(element => { const style = getComputedStyle(element); return [style.paddingLeft, style.paddingRight]; });
  expect(Number.parseFloat(grid[0])).toBeLessThan(30);
  expect(Number.parseFloat(grid[1])).toBeLessThan(30);
  const handle = drawer.getByRole('button', { name: 'Изменить размер камер' });
  await expect(handle).toBeVisible();
  const before = (await drawer.boundingBox()).width;
  // Camera cards arrive one by one and push the handle down: wait until it rests.
  let box = await handle.boundingBox(), rests = 0;
  await expect.poll(async () => { const next = await handle.boundingBox(); rests = Math.abs(next.y - box.y) < 1 ? rests + 1 : 0; box = next; return rests; }, { intervals: [200] }).toBeGreaterThanOrEqual(3);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 140, box.y + box.height / 2 + 30, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => Math.round((await drawer.boundingBox()).width)).toBe(Math.round(before + 140));
  expect(await page.evaluate(() => window.localStorage.getItem('mc.lesson.videoWidth'))).toBe(String(Math.round(before + 140)));
  expect(state.errors).toEqual([]);
});

test('on an iPad the owner\'s light room keeps white tool islands, nothing overlaps, and "All" stacks its tiles in portrait', async ({ browser }) => {
  const OWNER = '14e3c7c1-1fc8-41bd-858a-6c20efdd957a';
  const overlap = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  for (const viewport of [{ width: 1194, height: 834 }, { width: 834, height: 1194 }, { width: 1366, height: 1024 }]) {
    const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true, baseURL: 'http://127.0.0.1:4183' });
    const page = await context.newPage();
    const state = await setup(page, 'teacher', true);
    state.teacherId = OWNER;
    await page.evaluate(teacherId => window.kolinFixture.setSession({ teacherId }), OWNER);
    await expect(page.locator('.online-class-room--light')).toHaveCount(1);
    const tabs = await page.locator('.board-switcher').first().boundingBox();

    // Shared board: a white island under the tabs, inside the screen.
    await page.getByRole('button', { name: 'Общая группа' }).first().click();
    const shared = page.locator('.online-class-room__board:not([hidden]) .board-toolbar__island').first();
    await expect(shared).toBeVisible();
    expect(await shared.evaluate(element => getComputedStyle(element).backgroundColor)).toContain('255, 255, 255');
    const sharedBox = await shared.boundingBox();
    expect(sharedBox.x).toBeGreaterThanOrEqual(0);
    expect(sharedBox.x + sharedBox.width).toBeLessThanOrEqual(viewport.width);
    expect(overlap(sharedBox, tabs)).toBe(false);

    // One pupil: tools and "Check / Follow" share the row without touching, above the sheet card.
    await page.getByRole('button', { name: 'София' }).first().click();
    const workspace = page.locator('.student-workspace:not([hidden])').first();
    const tools = await workspace.locator('.board-toolbar__island').first().boundingBox();
    const buttons = await workspace.locator('.online-class-room__student-tile-header').boundingBox();
    const card = await workspace.locator('.kolin-saved-page--inline').first().boundingBox();
    expect(overlap(tools, buttons)).toBe(false);
    expect(overlap(tools, tabs)).toBe(false);
    expect(overlap(buttons, tabs)).toBe(false);
    expect(overlap(buttons, card)).toBe(false);
    expect(buttons.x + buttons.width).toBeLessThanOrEqual(viewport.width);
    // The eraser's settings open inside the screen.
    await workspace.locator('.board-toolbar').getByRole('button', { name: /Ластик/i }).first().click();
    const settings = workspace.locator('.board-toolbar__settings');
    if (!(await settings.count())) await workspace.locator('.board-toolbar').getByRole('button', { name: /Ластик/i }).first().click();
    const settingsBox = await settings.boundingBox();
    expect(settingsBox.x).toBeGreaterThanOrEqual(0);
    expect(settingsBox.x + settingsBox.width).toBeLessThanOrEqual(viewport.width);
    await page.keyboard.press('Escape');

    // "All": side by side in landscape, one under another in portrait.
    await page.getByRole('button', { name: /Все ученики/ }).first().click();
    const tiles = page.locator('.student-workspaces--overview .student-workspace:not([hidden])');
    await expect(tiles).toHaveCount(2);
    const first = await tiles.nth(0).boundingBox(), second = await tiles.nth(1).boundingBox();
    if (viewport.height > viewport.width) expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
    else expect(second.x).toBeGreaterThanOrEqual(first.x + first.width);

    // A zoomed tile enlarges the paper only: the sheet beside it keeps its size.
    const sheet = tiles.nth(0).locator('.kolin-saved-page--inline').first();
    const paper = tiles.nth(0).locator('.whiteboard__page').first();
    const sheetBefore = await sheet.boundingBox(), paperBefore = await paper.boundingBox();
    await tiles.nth(0).locator('.whiteboard__zoom button').last().click();
    await expect.poll(async () => (await paper.boundingBox()).width).toBeGreaterThan(paperBefore.width + 20);
    const sheetAfter = await sheet.boundingBox();
    expect(Math.abs(sheetAfter.width - sheetBefore.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(sheetAfter.x - sheetBefore.x)).toBeLessThanOrEqual(1);

    // The whole page is visible on the shared board, and in landscape the tools share the row with the tabs.
    await page.getByRole('button', { name: 'Общая группа' }).first().click();
    const sharedPaper = await page.locator('.online-class-room__board:not([hidden]) .whiteboard__page').first().boundingBox();
    expect(sharedPaper.y + sharedPaper.height).toBeLessThanOrEqual(viewport.height);
    if (viewport.width >= 1100) {
      const row = await page.locator('.online-class-room__board:not([hidden]) .board-toolbar__island').first().boundingBox();
      const controls = await page.locator('.online-class-room__board-controls').boundingBox();
      expect(row.y).toBeLessThan(controls.y + controls.height);
      expect(overlap(row, controls)).toBe(false);
    }
    // The bottom buttons stay in one line.
    const islands = await page.locator('.online-class-room__controls > .online-class-room__control-island').evaluateAll(list => list.map(e => { const b = e.getBoundingClientRect(); return [Math.round(b.y), Math.round(b.height)]; }));
    expect(new Set(islands.map(([y, h]) => y + h)).size).toBe(1);
    expect(Math.max(...islands.map(([, h]) => h))).toBeLessThanOrEqual(46);
    await page.getByRole('button', { name: /Все ученики/ }).first().click();
    const island = await page.locator('.student-workspaces__tools .board-toolbar__island').boundingBox();
    expect(overlap(island, first)).toBe(false);
    expect(overlap(island, tabs)).toBe(false);
    expect(state.errors).toEqual([]);
    await context.close();
  }
});

test('on a phone the lesson room keeps every island on the screen and apart, in portrait and in landscape', async ({ browser }) => {
  const OWNER = '14e3c7c1-1fc8-41bd-858a-6c20efdd957a';
  const out = process.env.PHONE_SHOTS; // a folder for screenshots when the layout is being reviewed by eye
  const overlap = (a, b) => a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1;
  const inside = (box, viewport, name) => { expect(box, name).not.toBeNull();
    expect(box.x, name).toBeGreaterThanOrEqual(0); expect(box.y, name).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, name).toBeLessThanOrEqual(viewport.width + .5); expect(box.y + box.height, name).toBeLessThanOrEqual(viewport.height + .5); };
  const apart = (boxes) => { const names = Object.keys(boxes);
    for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++)
      expect(overlap(boxes[names[i]], boxes[names[j]]), `${names[i]} over ${names[j]}`).toBe(false); };
  const open = async (viewport, role) => {
    const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true, baseURL: 'http://127.0.0.1:4183' });
    const page = await context.newPage();
    const state = await setup(page, role, true);
    if (role === 'teacher') { state.teacherId = OWNER; await page.evaluate(teacherId => window.kolinFixture.setSession({ teacherId }), OWNER);
      await expect(page.locator('.online-class-room--light')).toHaveCount(1); }
    return { context, page };
  };
  for (const viewport of [{ width: 390, height: 844 }, { width: 360, height: 740 }, { width: 844, height: 390 }, { width: 667, height: 375 }]) {
    const tag = `${viewport.width}x${viewport.height}`, portrait = viewport.width < viewport.height;
    const { context, page } = await open(viewport, 'teacher');
    const board = page.locator('.online-class-room__board:not([hidden]), .student-workspace:not([hidden])').first();
    const box = selector => page.locator(selector).first().boundingBox();

    // Shared board: tabs, tools, page, zoom and the bottom row do not touch; every tool is on the screen.
    await page.getByRole('button', { name: 'Общая группа' }).first().click();
    const sharedBoard = page.locator('.online-class-room__board:not([hidden])').first();
    await expect(sharedBoard.locator('.board-toolbar__island')).toBeVisible();
    const tools = sharedBoard.locator('.board-toolbar__island > button, .board-toolbar__island .board-toolbar__quick-color, .board-toolbar__file-action > button, .board-toolbar__more > button');
    const toolBoxes = [];
    for (const tool of await tools.all()) if (await tool.isVisible()) { const b = await tool.boundingBox(); inside(b, viewport, `${tag} tool`); expect(b.width, `${tag} tool width`).toBeGreaterThanOrEqual(24); toolBoxes.push(b); }
    expect(toolBoxes.length).toBeGreaterThanOrEqual(12);
    for (let i = 1; i < toolBoxes.length; i++) expect(overlap(toolBoxes[i - 1], toolBoxes[i]), `${tag} tools ${i - 1} and ${i}`).toBe(false);
    const shared = { tabs: await box('.online-class-room__board-controls'), tools: await sharedBoard.locator('.board-toolbar__island').boundingBox(),
      zoom: await sharedBoard.locator('.whiteboard__zoom').boundingBox(), dock: await box('.online-class-room__control-island'), exit: await box('.online-class-room__control-island--exit') };
    for (const [name, b] of Object.entries(shared)) inside(b, viewport, `${tag} ${name}`);
    apart(shared);
    const sheet = await sharedBoard.locator('.whiteboard__page').first().boundingBox();
    const scrolled = await sharedBoard.locator('.whiteboard__pages').first().evaluate(element => element.scrollTop);
    expect(sheet.width, `${tag} page fills the width`).toBeGreaterThan(viewport.width - 40);
    expect(sheet.y + scrolled, `${tag} page starts under the tools`).toBeGreaterThanOrEqual(shared.tools.y + shared.tools.height - 1);

    // Tool menus stay on the screen.
    await sharedBoard.locator('.board-toolbar__more > button').click();
    inside(await sharedBoard.locator('.board-toolbar__more-menu').boundingBox(), viewport, `${tag} more menu`);
    const actions = [];
    for (const action of await sharedBoard.locator('.board-toolbar__more-actions button').all()) if (await action.isVisible()) actions.push(await action.boundingBox());
    for (let i = 1; i < actions.length; i++) expect(overlap(actions[i - 1], actions[i]), `${tag} menu actions ${i - 1} and ${i}`).toBe(false);
    if (out) await page.screenshot({ path: `${out}/t-${tag}-more.png` });
    await sharedBoard.locator('.board-toolbar__more > button').click();
    await sharedBoard.locator('.board-toolbar__file-action > button').click();
    inside(await sharedBoard.locator('.board-toolbar__add-menu').boundingBox(), viewport, `${tag} add menu`);
    await sharedBoard.locator('.board-toolbar__file-action > button').click();

    // Kolyn lies over the lesson: the tools and the page under it stay where they were, below the board tabs.
    await toggle(page).click();
    await page.waitForTimeout(400);
    expect((await sharedBoard.locator('.board-toolbar__island').boundingBox()).y, `${tag} shared tools under Kolyn`).toBeCloseTo(shared.tools.y, 0);
    expect((await sharedBoard.locator('.whiteboard__page').first().boundingBox()).y, `${tag} shared page under Kolyn`).toBeCloseTo(sheet.y, 0);
    await panel(page).getByRole('button', { name: /Закрыть|Скрыть/ }).first().click();
    await expect(panel(page)).toHaveCount(0);

    // One pupil: the page takes the width (no sheet beside it), "Check / Follow" and zoom share the bottom.
    await page.getByRole('button', { name: 'София' }).first().click();
    const workspace = page.locator('.student-workspace:not([hidden])').first();
    await expect(workspace.locator('.whiteboard__page').first()).toBeVisible();
    await expect(workspace.locator('.kolin-saved-page--inline')).toHaveCount(0);
    const pupil = { tabs: await box('.online-class-room__board-controls'), tools: await workspace.locator('.board-toolbar__island').boundingBox(),
      actions: await workspace.locator('.online-class-room__student-tile-header').boundingBox(), zoom: await workspace.locator('.whiteboard__zoom').boundingBox(),
      dock: await box('.online-class-room__control-island'), exit: await box('.online-class-room__control-island--exit') };
    for (const [name, b] of Object.entries(pupil)) inside(b, viewport, `${tag} pupil ${name}`);
    apart(pupil);
    expect((await workspace.locator('.whiteboard__page').first().boundingBox()).width).toBeGreaterThan(viewport.width - 40);
    if (out) await page.screenshot({ path: `${out}/t-${tag}-pupil.png` });

    // Kolyn and "Chat and participants" open across the screen and can be closed again.
    const toolsBefore = await workspace.locator('.board-toolbar__island').boundingBox();
    await toggle(page).click();
    await page.waitForTimeout(400); // the panel slides in
    // Kolyn lies over the lesson: the tools under it do not jump up into the row of board tabs.
    expect((await workspace.locator('.board-toolbar__island').boundingBox()).y, `${tag} tools under Kolyn`).toBeCloseTo(toolsBefore.y, 0);
    const kolyn = await panel(page).boundingBox();
    inside(kolyn, viewport, `${tag} Kolyn`);
    inside(await input(page).boundingBox(), viewport, `${tag} Kolyn input`);
    if (portrait) expect(kolyn.width).toBeGreaterThan(viewport.width - 24);
    if (out) await page.screenshot({ path: `${out}/t-${tag}-kolyn.png` });
    await panel(page).getByRole('button', { name: /Закрыть|Скрыть/ }).first().click();
    await expect(panel(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Чат и участники' }).click();
    await page.waitForTimeout(400);
    const drawer = await box('.online-class-room__drawer');
    inside(drawer, viewport, `${tag} chat`);
    for (const control of await page.locator('.online-class-room__drawer').locator('button, input, textarea').all())
      if (await control.isVisible()) { const b = await control.boundingBox(); expect(b.x + b.width, `${tag} chat control`).toBeLessThanOrEqual(drawer.x + drawer.width + .5); }
    expect(overlap(drawer, await page.getByRole('button', { name: 'Чат и участники' }).boundingBox())).toBe(false);
    if (out) await page.screenshot({ path: `${out}/t-${tag}-chat.png` });
    await page.getByRole('button', { name: 'Чат и участники' }).click();

    // A real lesson has more bottom buttons than the fixture: with them the row wraps, nothing leaves the screen or overlaps.
    if (portrait) {
      await page.evaluate(() => {
        const island = document.querySelector('.online-class-room__control-island:not(.online-class-room__control-island--exit)');
        for (const label of ['Микрофон', 'Камера', 'Выключить расшифровку', 'Демонстрация']) { const button = document.createElement('button'); button.type = 'button'; button.textContent = label; island.prepend(button); }
        const end = document.createElement('button'); end.type = 'button'; end.className = 'online-class-room__end'; end.textContent = 'Завершить';
        document.querySelector('.online-class-room__control-island--exit').append(end);
      });
      await page.waitForTimeout(300);
      const dock = await box('.online-class-room__control-island:not(.online-class-room__control-island--exit)'), exit = await box('.online-class-room__control-island--exit');
      inside(dock, viewport, `${tag} full dock`); inside(exit, viewport, `${tag} full exit`);
      expect(overlap(dock, exit), `${tag} full dock over exit`).toBe(false);
      for (const button of await page.locator('.online-class-room__controls button').all()) if (await button.isVisible()) inside(await button.boundingBox(), viewport, `${tag} bottom button`);
      // The board keeps clear of the taller dock: the room measures it.
      const zoomNow = await workspace.locator('.whiteboard__zoom').boundingBox(), actionsNow = await workspace.locator('.online-class-room__student-tile-header').boundingBox();
      expect(overlap(zoomNow, dock) || overlap(zoomNow, exit) || overlap(actionsNow, dock) || overlap(actionsNow, exit), `${tag} board islands over the dock`).toBe(false);
      if (out) await page.screenshot({ path: `${out}/t-${tag}-dock.png` });
    }

    // "All": each tile shows its page and its sheet without a zoom capsule over them.
    if (portrait) {
      await page.getByRole('button', { name: 'Все' }).first().click();
      await expect(page.locator('.student-workspaces--overview .student-workspace').first()).toBeVisible();
      await expect(page.locator('.student-workspaces--overview .student-workspace')).toHaveCount(2);
      for (const tile of await page.locator('.student-workspaces--overview .student-workspace').all()) {
        await expect(tile.locator('.whiteboard__page').first()).toBeVisible();
        inside(await tile.boundingBox(), viewport, `${tag} tile`);
        const paper = await tile.locator('.whiteboard__page').first().boundingBox(), card = await tile.locator('.kolin-saved-page--inline').first().boundingBox();
        expect(paper.width, `${tag} tile page`).toBeGreaterThan(90); expect(card.width, `${tag} tile sheet`).toBeGreaterThan(90);
      }
      await expect(page.locator('.student-workspaces--overview .whiteboard__zoom:visible')).toHaveCount(0);
      if (out) await page.screenshot({ path: `${out}/t-${tag}-all.png` });
    }
    await context.close();

    // The pupil's room: one row of buttons at the bottom, nothing over the tools.
    const pupilRoom = await open(viewport, 'student');
    const p = pupilRoom.page, pbox = selector => p.locator(selector).first().boundingBox();
    await expect(p.locator('.board-toolbar__island').first()).toBeVisible();
    const room = { top: await pbox('.online-class-room__board-controls'), tools: await pbox('.board-toolbar__island'), zoom: await pbox('.whiteboard__zoom'),
      dock: await pbox('.online-class-room__control-island'), exit: await pbox('.online-class-room__control-island--exit') };
    for (const [name, b] of Object.entries(room)) inside(b, viewport, `${tag} pupil room ${name}`);
    apart(room);
    expect(Math.abs(room.dock.y + room.dock.height - room.exit.y - room.exit.height), `${tag} one bottom row`).toBeLessThan(12);
    for (const tool of await p.locator('.board-toolbar__island > button').all()) if (await tool.isVisible()) inside(await tool.boundingBox(), viewport, `${tag} pupil tool`);
    if (out) await p.screenshot({ path: `${out}/s-${tag}.png` });
    await pupilRoom.context.close();
  }
});

test('Kolyn checks the picture of a ready scene against the request and swaps in the corrected version', async ({ page }) => {
  const { readFileSync } = await import('node:fs');
  const read = name => JSON.parse(readFileSync(new URL(`../../backend/src/test/resources/kolyn-quick/${name}.json`, import.meta.url), 'utf8'));
  const draft = (versionId, scene, extra) => ({ placements: [], info: { versionId, latestVersionId: versionId, appId: versionId, versionNo: 1, status: 'VALID', requestKind: 'CREATE', repairAttempt: 0, maxRepairs: 2,
      failureCode: null, confirmed: false, title: scene.title, goal: scene.goal, description: '', engine: 'scene', tier: 'quick', targets: [{ targetType: 'group' }], ...extra },
    source: { versionId, runtimeVersion: '1', sha256: '', title: scene.title, instructions: '', language: 'ru', html: '', css: '', libraries: ['katex', 'scene'],
      js: `KolynScene.mount(Mindcrafti,${JSON.stringify(scene)});`, aspectRatio: 1.2,
      initialState: Object.fromEntries(scene.vars.map(item => [item.name, item.value])), stateSchema: scene.vars.map(item => ({ key: item.name, type: 'number', min: item.min, max: item.max })) } });
  const state = await setup(page);
  state.app = draft('77777777-7777-4777-8777-777777777771', read('fractions'), { reviewEnabled: true, review: null });
  state.appAfterReview = draft('77777777-7777-4777-8777-777777777772', read('rhombus'), { reviewEnabled: true, review: null, requestKind: 'REPAIR' });
  await openKolin(page);
  await input(page).fill('Создай графику: ромб с равными сторонами'); await input(page).press('Enter');
  const card = panel(page).getByTestId('kolin-app-card');
  await expect(card.getByTestId('kolin-app-reviewing')).toBeVisible({ timeout: 15000 });
  await expect(card.getByTestId('kolin-app-inline')).toHaveCount(0);
  await expect(card.locator('.kolin-app-card__actions')).toHaveCount(0);
  await expect(card).toHaveAttribute('data-version-id', '77777777-7777-4777-8777-777777777772', { timeout: 30000 });
  await expect(card.getByText('Ромб', { exact: true })).toBeVisible();
  await expect(card.getByTestId('kolin-app-inline').frameLocator('iframe').locator('.ks-stage')).toHaveAttribute('data-theme', 'chalk', { timeout: 20000 });
  // One flat initial view for the stepper, then a four-panel sheet for the corrected slider scene.
  expect(state.reviews).toHaveLength(2);
  expect(state.reviews[0].picture).toMatch(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]{2000,}$/);
  const widths = await page.evaluate(async pictures => Promise.all(pictures.map(async picture => {
    const img = new Image();
    img.src = picture;
    await img.decode();
    return img.width;
  })), state.reviews.map(item => item.picture));
  expect(widths).toEqual([760, 1520]);
  const frame = card.getByTestId('kolin-app-inline').frameLocator('iframe');
  await expect(frame.locator('input[type=range]').first()).toHaveValue('0');
  await page.waitForTimeout(1500);
  expect(state.reviews).toHaveLength(2);
  expect(state.annotationWrites).toHaveLength(0);
});

test('a Kolyn Quick scene is usable right inside the message, stays private, and is added only by the button', async ({ page }) => {
  const { readFileSync } = await import('node:fs');
  const scene = JSON.parse(readFileSync(new URL('../../backend/src/test/resources/kolyn-quick/parabola.json', import.meta.url), 'utf8'));
  const versionId = '66666666-6666-4666-8666-666666666666';
  const state = await setup(page);
  state.app = { placements: [], info: { versionId, latestVersionId: versionId, appId: versionId, versionNo: 1, status: 'VALID', requestKind: 'CREATE', repairAttempt: 0, maxRepairs: 2,
      failureCode: null, confirmed: false, title: scene.title, goal: scene.goal, description: '', engine: 'scene', tier: 'quick', targets: [{ targetType: 'group' }] },
    source: { versionId, runtimeVersion: '1', sha256: '', title: scene.title, instructions: '', language: 'ru', html: '', css: '', libraries: ['katex', 'scene'],
      js: `KolynScene.mount(Mindcrafti,${JSON.stringify(scene)});`, aspectRatio: 1.2,
      initialState: { a: 1, b: 0 }, stateSchema: [{ key: 'a', type: 'number', min: -3, max: 3 }, { key: 'b', type: 'number', min: -3, max: 5 }] } };
  await openKolin(page);
  await input(page).fill('Покажи параболу с ползунками'); await input(page).press('Enter');
  const card = panel(page).getByTestId('kolin-app-card');
  await expect(card).toHaveAttribute('data-status', 'VALID');
  // No extra click: the illustration runs in the message.
  const inline = card.getByTestId('kolin-app-inline');
  await expect(inline.locator('.generated-app')).toHaveAttribute('data-status', 'ready', { timeout: 30000 });
  const app = inline.frameLocator('iframe');
  await expect(inline.locator('iframe')).toHaveAttribute('sandbox', 'allow-scripts');
  await app.locator('input[type=range]').first().fill('2');
  await expect(app.locator('.ks-row output').first()).toHaveText('2');
  await expect(app.locator('.ks-tex .katex')).toContainText('2x');
  if (process.env.QUICK_SHOTS) await page.screenshot({ path: process.env.QUICK_SHOTS + '/chat-inline.png' });
  // Controls keep a finger-sized height although the message column is narrow.
  expect((await app.locator('input[type=range]').first().boundingBox()).height).toBeGreaterThanOrEqual(36);
  // Moving the slider talks to nobody: no board write and no further Kolyn request.
  expect(state.posts).toHaveLength(1); expect(state.annotationWrites).toHaveLength(0); expect(state.app.placements).toHaveLength(0);
  await card.getByRole('button', { name: 'На весь экран', exact: true }).click();
  await expect(page.locator('.generated-app-dialog .generated-app')).toHaveAttribute('data-status', 'ready', { timeout: 30000 });
  await expect(page.locator('.generated-app-dialog').frameLocator('iframe').locator('.ks-row output').first()).toHaveText('2'); // same state as inline
  await page.locator('.generated-app-dialog header button').last().click();
  await card.getByRole('button', { name: 'На общую доску', exact: true }).click();
  await expect(card.getByRole('button', { name: 'Добавлено ✓', exact: true })).toBeVisible();
  expect(state.app.placements).toEqual([expect.objectContaining({ targetType: 'group' })]);
});

test('for the school owner cameras stand beside "Chat and participants", never over it', async ({ page }, testInfo) => {
  const OWNER = '14e3c7c1-1fc8-41bd-858a-6c20efdd957a';
  await page.setViewportSize({ width: 1440, height: 900 });
  const state = await setup(page);
  state.teacherId = OWNER;
  await page.evaluate(teacherId => window.kolinFixture.setSession({ teacherId }), OWNER);
  await expect(page.locator('.online-class-room--light')).toHaveCount(1);
  await page.locator('.online-class-room__videos-toggle').click();
  const cameras = page.locator('#online-class-videos'), chat = page.locator('#online-class-drawer');
  await expect(cameras).toHaveClass(/is-open/);
  await expect(page.locator('.camera-card').first()).toBeVisible();
  // They slide in; measure once they rest at the edge of the lesson.
  const rightEdge = async () => { const box = await cameras.boundingBox(); return Math.round(box.x + box.width); };
  await expect.poll(rightEdge).toBe(1428);
  await page.locator('button[aria-controls="online-class-drawer"]').click();
  for (const viewport of [{ width: 1440, height: 900 }, { width: 1024, height: 768 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(viewport);
    await expect.poll(async () => {
      const video = await cameras.boundingBox(), panel = await chat.boundingBox();
      const gap = panel.x - (video.x + video.width);
      return video.x >= 0 && gap >= 4 && gap <= 24;
    }).toBe(true);
    await expect(page.getByRole('button', { name: 'Попросить показать экран София' })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`cameras-beside-chat-${viewport.width}.png`) });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('button[aria-controls="online-class-drawer"]').click();
  await expect.poll(rightEdge).toBe(1428);
  expect(state.errors).toEqual([]);
});

test('a pupil sees the request to show the screen and can refuse', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  const state = await setup(page, 'student');
  await page.evaluate(userId => window.kolinServerPacket({ v: 1, type: 'screen-share-request',
    classId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', userId }), SOPHIA);
  const dialog = page.getByRole('alertdialog', { name: 'Учитель просит показать экран' });
  await expect(dialog.getByRole('button', { name: 'Показать экран' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('screen-share-request.png') });
  await dialog.getByRole('button', { name: 'Не сейчас' }).click();
  await expect(dialog).toHaveCount(0);
  expect(state.errors).toEqual([]);
});

test('other teachers keep the room as it was: no screen request, cameras stay at the edge', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const state = await setup(page);
  await page.locator('.online-class-room__videos-toggle').click();
  const cameras = page.locator('#online-class-videos');
  const rightEdge = async () => { const box = await cameras.boundingBox(); return Math.round(box.x + box.width); };
  await expect.poll(rightEdge).toBe(1428);
  await page.locator('button[aria-controls="online-class-drawer"]').click();
  await expect(page.locator('#online-class-drawer').getByText('София').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Попросить показать экран/ })).toHaveCount(0);
  await page.waitForTimeout(500);
  expect(await rightEdge()).toBe(1428);
  expect(state.errors).toEqual([]);
});

test('a pupil on a tablet shows the real lesson page, with ink while writing', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.addInitScript(() => { delete MediaDevices.prototype.getDisplayMedia; });
  const state = await setup(page, 'student');
  await page.evaluate(userId => window.kolinServerPacket({ v: 1, type: 'screen-share-request',
    classId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', userId }), SOPHIA);
  await page.getByRole('alertdialog').getByRole('button', { name: 'Показать экран' }).click();
  await expect(page.getByText('Учитель видит эту страницу')).toBeVisible();
  // The note must not lie over the tools the teacher is explaining.
  const note = await page.locator('.screen-share-request--active').boundingBox(), tools = await page.locator('.whiteboard__topline').first().boundingBox();
  expect(note.y).toBeGreaterThan(tools.y + tools.height);
  await page.evaluate(async () => {
    const video = Object.assign(document.createElement('video'), { muted: true, srcObject: new MediaStream([window.kolinPublishedScreen]) });
    window.teacherVideo = video; await video.play();
  });
  // Dark pixels of the received picture inside a part of the page.
  const ink = box => page.evaluate(box => {
    const video = window.teacherVideo, canvas = Object.assign(document.createElement('canvas'), { width: innerWidth, height: innerHeight });
    const context = canvas.getContext('2d'); context.drawImage(video, 0, 0, innerWidth, innerHeight);
    const data = context.getImageData(box.x, box.y, box.width, box.height).data;
    let dark = 0; for (let i = 0; i < data.length; i += 4) if (data[i] + data[i + 1] + data[i + 2] < 500) dark++;
    return dark;
  }, box);
  const sheet = await page.locator('.whiteboard__page:visible').first().boundingBox();
  const area = { x: Math.round(sheet.x + 100), y: Math.round(sheet.y + 150), width: 230, height: 120 };
  expect(await ink(area)).toBe(0);
  await page.mouse.move(area.x + 20, area.y + 60);
  await page.mouse.down();
  for (let i = 0; i < 20; i++) await page.mouse.move(area.x + 20 + i * 10, area.y + 60 + Math.sin(i) * 35);
  await expect.poll(() => ink(area), { timeout: 3000 }).toBeGreaterThan(100);
  const picture = await page.evaluate(() => { const v = window.teacherVideo, c = Object.assign(document.createElement('canvas'), { width: v.videoWidth, height: v.videoHeight });
    c.getContext('2d').drawImage(v, 0, 0); return c.toDataURL('image/png').split(',')[1]; });
  await writeFile(testInfo.outputPath('teacher-sees-tablet.png'), Buffer.from(picture, 'base64'));
  await page.screenshot({ path: testInfo.outputPath('pupil-tablet.png') });
  await page.mouse.up();
  await page.getByRole('button', { name: 'Остановить' }).click();
  await expect(page.getByText('Учитель видит эту страницу')).toHaveCount(0);
  expect(state.errors).toEqual([]);
});

test('independent teachers get the full lesson room without Kolyn, a lone pupil keeps half of "All"', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => localStorage.setItem('mindcrafti.productMode', 'STUNDO'));
  const state = await setup(page);
  await page.route('**/api/v1/public/product', route => route.fulfill({ json: { mode: 'STUNDO' } }));
  await page.route('**/participants', route => route.fulfill({ json: [
    { userId: TEACHER, displayName: 'Учитель', classRole: 'HOST', admissionState: 'ADMITTED', connected: true },
    { userId: SOPHIA, displayName: 'София', classRole: 'STUDENT', admissionState: 'ADMITTED', connected: true }] }));
  state.requests.length = 0;
  await page.reload();
  await expect(page.locator('.online-class-room--light')).toHaveCount(1);
  await page.getByRole('button', { name: /^Все/ }).first().click();
  const waiting = page.locator('.student-workspace--waiting');
  await expect(waiting).toContainText('Второй ученик не подключён');
  await expect.poll(async () => {
    const pupil = await page.locator('.student-workspace:not(.student-workspace--waiting):visible').first().boundingBox(), other = await waiting.boundingBox();
    return Math.abs(pupil.width - other.width) < 4 && other.x >= pupil.x + pupil.width;
  }).toBe(true);
  await expect(page.getByRole('toolbar', { name: 'Инструменты для досок всех учеников' })).toBeVisible();
  // The tools stand in the middle, and never on the board tabs or the boards.
  for (const width of [1920, 1440, 1280, 1120]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(async () => {
      const island = await page.locator('.student-workspaces__tools .board-toolbar__island').boundingBox();
      const tabs = await page.locator('.online-class-room__board-controls').boundingBox(), tile = await waiting.boundingBox();
      return Math.abs(island.x + island.width / 2 - width / 2) < 3 && island.y + island.height <= tile.y
        && (island.x + island.width <= tabs.x || island.y >= tabs.y + tabs.height - 1);
    }, { message: `tools at ${width}` }).toBe(true);
    if (process.env.SERVICE_SHOTS) { await page.waitForTimeout(900); await page.screenshot({ path: `${process.env.SERVICE_SHOTS}/all-${width}.png` }); }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.getByText('Kolyn AI')).toHaveCount(0);
  await page.waitForTimeout(900); // the tiles fade in
  await page.screenshot({ path: testInfo.outputPath('service-all.png') });
  await page.locator('button[aria-controls="online-class-drawer"]').click();
  await expect(page.getByRole('button', { name: 'Попросить показать экран София' })).toBeVisible();
  expect(state.requests.filter(request => request.path.includes('/kolin/'))).toEqual([]);
  expect(state.errors).toEqual([]);
});

test('the service records the real boards of the room, without panels, and stops without touching the lesson', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => localStorage.setItem('mindcrafti.productMode', 'STUNDO'));
  await setup(page);
  await page.route('**/api/v1/public/product', route => route.fulfill({ json: { mode: 'STUNDO' } }));
  const pupils = [['11111111-1111-4111-8111-111111111111', 'София'], ['22222222-2222-4222-8222-222222222222', 'Мелисса']]
    .map(([studentId, name]) => ({ studentId, name, consent: 'GRANTED', connected: true }));
  const parts = [], asked = [];
  await page.route('**/api/v1/online-classes/recording-settings', route => route.fulfill({ json: { available: true, autoRecord: false, guardianConsentConfirmed: true, retentionDays: 7, usedBytes: 0, limitBytes: 1e10 } }));
  await page.route('**/browser-recording**', route => route.request().method() === 'GET'
    ? route.fulfill({ json: { available: true, enabled: true, autoRecord: false, viewerConsent: 'GRANTED', pupils, videoKbps: 900, fps: 12, minPartBytes: 5242880 } })
    : route.fulfill({ json: { recordingId: 'one', startedAt: new Date().toISOString() } }));
  await page.route('**/browser-recording/one/*', async route => {
    const action = route.request().url().split('/').pop();
    asked.push(action);
    await route.fulfill(action === 'parts' ? { json: { url: '/fixture-storage' } } : action === 'heartbeat' ? { json: { running: true } } : { status: 204 });
  });
  await page.route('**/fixture-storage', route => { parts.push(route.request().postDataBuffer()); return route.fulfill({ status: 200 }); });
  await page.goto('/e2e/kolin-room.html?role=TEACHER');
  await page.getByRole('button', { name: /^Все/ }).first().click();
  await page.getByRole('button', { name: 'Запись', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Запись урока' })).toBeVisible();
  if (process.env.RECORDING_OUT) await page.screenshot({ path: process.env.RECORDING_OUT + '/room-panel.png' });
  await page.getByRole('button', { name: 'Начать запись' }).click();
  await expect(page.locator('.lesson-rec__live')).toBeVisible();
  await page.waitForTimeout(6000);
  if (process.env.RECORDING_OUT) await page.screenshot({ path: process.env.RECORDING_OUT + '/room.png' });
  await page.getByRole('button', { name: 'Остановить', exact: true }).click();
  await expect.poll(() => asked.includes('complete'), { timeout: 15000 }).toBe(true);
  await expect(page.getByRole('button', { name: 'Запись', exact: true })).toBeVisible();
  const picture = await page.evaluate(async data => {
    const video = document.createElement('video'); video.muted = true;
    video.src = URL.createObjectURL(new Blob([Uint8Array.from(atob(data), letter => letter.charCodeAt(0))]));
    await new Promise((resolve, reject) => { video.onloadeddata = resolve; video.onerror = reject; });
    await new Promise(resolve => { video.onseeked = resolve; video.currentTime = video.duration - 1; });
    const canvas = Object.assign(document.createElement('canvas'), { width: 1280, height: 720 }), pen = canvas.getContext('2d');
    pen.drawImage(video, 0, 0);
    const white = x => { const all = pen.getImageData(x, 0, 200, 720).data; let count = 0; for (let i = 0; i < all.length; i += 4) if (all[i] > 247 && all[i + 1] > 247) count++; return count / (all.length / 4); };
    return { left: white(200), right: white(750), image: canvas.toDataURL('image/png') };
  }, Buffer.concat(parts).toString('base64'));
  if (process.env.RECORDING_OUT) (await import('node:fs')).writeFileSync(process.env.RECORDING_OUT + '/room-frame.png', Buffer.from(picture.image.split(',')[1], 'base64'));
  // Both pupils' white sheets are in the picture.
  expect(picture.left).toBeGreaterThan(0.3);
  expect(picture.right).toBeGreaterThan(0.3);
});
