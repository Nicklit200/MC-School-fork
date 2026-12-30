import { test, expect } from '@playwright/test';
import { createHmac } from 'node:crypto';
import { writeFileSync } from 'node:fs';

// Throw-away local SFU credentials, never production credentials.
function token(identity, video) {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const body = encode({ alg: 'HS256', typ: 'JWT' }) + '.' + encode({ iss: 'devkey', sub: identity, name: identity, iat: now, exp: now + 600, video });
  return body + '.' + createHmac('sha256', 'secret').update(body).digest('base64url');
}

const STEP = 262144;

/** The parts of the server that matter here, and Google's side of a resumable upload: bytes in order, pieces in multiples of 256 KiB. */
class Server {
  auto = true; recordings = []; storageDown = false; refused = 0; allowed = new Set(['anna']); wrong = [];
  state() {
    return { available: true, autoRecord: this.auto, videoKbps: 900, fps: 12, chunkBytes: STEP,
      pupils: ['anna', 'boris'].map(name => ({ studentId: name, name, allowed: this.allowed.has(name) })) };
  }
  async attach(context) {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': '*', 'access-control-allow-headers': '*', 'access-control-expose-headers': 'Range' };
    await context.route('https://upload.test/**', async route => {
      const request = route.request();
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      if (this.storageDown) { this.refused++; return route.abort('internetdisconnected'); }
      const recording = this.recordings[new URL(request.url()).pathname.slice(1)], body = request.postDataBuffer() ?? Buffer.alloc(0);
      const range = /^bytes (?:(\d+)-(\d+)|\*)\/(\d+|\*)$/.exec(request.headers()['content-range'] ?? '');
      const from = range?.[1] === undefined ? recording.held.length : Number(range[1]);
      // What Google would refuse: no range, a token or cookie, bytes out of order, a piece that is no multiple of the step.
      if (!range || request.headers().authorization || request.headers().cookie || from !== recording.held.length
        || range[3] === '*' && (!body.length || body.length % STEP)) {
        this.wrong.push(request.headers()['content-range'] ?? 'no range');
        return route.fulfill({ status: 400, headers: cors });
      }
      recording.held = Buffer.concat([recording.held, body]); recording.pieces++;
      if (range[3] === '*') return route.fulfill({ status: 308, headers: { ...cors, Range: `bytes=0-${recording.held.length - 1}` } });
      recording.finished = Number(range[3]) === recording.held.length;
      return route.fulfill({ status: recording.finished ? 200 : 400, headers: cors, contentType: 'application/json', body: '{}' });
    });
    await context.route('**/api/v1/**', async route => {
      const path = new URL(route.request().url()).pathname, method = route.request().method(), body = route.request().postDataJSON?.() ?? {};
      const json = value => route.fulfill({ status: value === undefined ? 204 : 200, contentType: 'application/json', body: value === undefined ? '' : JSON.stringify(value) });
      const match = path.match(/browser-recording(?:\/([^/]+))?(?:\/([^/]+))?$/);
      if (!match) return json({});
      const [, id, action] = match, recording = this.recordings[id];
      if (!id && method === 'GET') return json(this.state());
      if (!id) {
        this.recordings.push({ mimeType: body.mimeType, held: Buffer.alloc(0), pieces: 0, finished: false, saved: null });
        return json({ recordingId: String(this.recordings.length - 1), startedAt: new Date().toISOString() });
      }
      if (action === 'target') return json({ url: 'https://upload.test/' + id, uploadedBytes: recording.finished ? -1 : recording.held.length });
      if (action === 'heartbeat') return json({ running: true });
      if (action === 'complete') {
        if (!recording.finished && body.totalBytes !== recording.held.length) return route.fulfill({ status: 409, contentType: 'application/json', body: '{"errorCode":"RECORDING_PARTS_MISSING"}' });
        recording.saved = { file: recording.held, seconds: body.durationSeconds, parts: recording.pieces };
      }
      if (method === 'DELETE') recording.deleted = true;
      return json(undefined);
    });
  }
}

/** Opens the finished file like a viewer: length, a jump into the middle, the picture there, and whether there is sound. */
async function watch(page, recording, at) {
  if (process.env.RECORDING_OUT) writeFileSync(`${process.env.RECORDING_OUT}/${recording.saved.parts}-parts.${recording.mimeType.includes('mp4') ? 'mp4' : 'webm'}`, recording.saved.file);
  return page.evaluate(async ([data, type, at]) => {
    const bytes = Uint8Array.from(atob(data), letter => letter.charCodeAt(0));
    const video = document.createElement('video'); video.muted = true;
    video.src = URL.createObjectURL(new Blob([bytes], { type }));
    await new Promise((resolve, reject) => { video.onloadeddata = resolve; video.onerror = () => reject(new Error('does not play: ' + video.error?.message));
      setTimeout(() => reject(new Error('does not start')), 10000); });
    // The file is the stream as it was recorded: a browser learns its length by going to its end once.
    if (!Number.isFinite(video.duration)) await new Promise(resolve => { video.ondurationchange = () => { if (Number.isFinite(video.duration)) resolve(); }; video.currentTime = 1e101; });
    const colors = [];
    for (const part of at) {
      await new Promise(resolve => { video.onseeked = resolve; video.currentTime = video.duration * part; });
      const canvas = Object.assign(document.createElement('canvas'), { width: 1280, height: 720 }), pen = canvas.getContext('2d');
      pen.drawImage(video, 0, 0);
      const [r, g, b] = pen.getImageData(500, 500, 1, 1).data;
      colors.push(r > 180 && g < 90 ? 'red' : g > 120 && r < 90 ? 'green' : b > 150 && r < 90 ? 'blue' : `${r},${g},${b}`);
    }
    const sound = (await new AudioContext().decodeAudioData(bytes.buffer.slice(0))).getChannelData(0);
    return { duration: video.duration, width: video.videoWidth, colors, loudest: sound.reduce((max, value) => Math.max(max, Math.abs(value)), 0) };
  }, [recording.saved.file.toString('base64'), recording.mimeType.split(';')[0], at]);
}

async function lesson(browser, webmOnly = false) {
  const room = 'recording-qa-' + Date.now(), server = new Server();
  const join = async (identity, camera) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['camera', 'microphone'] });
    await server.attach(context);
    await context.addInitScript(config => { window.lessonConfig = config; }, { identity, camera,
      token: token(identity + '|tab', { roomJoin: true, room, canPublish: true, canSubscribe: true, canPublishData: true }) });
    // Firefox and older browsers record WebM only.
    if (webmOnly) await context.addInitScript(() => { const can = MediaRecorder.isTypeSupported.bind(MediaRecorder); MediaRecorder.isTypeSupported = type => !type.includes('mp4') && can(type); });
    const page = await context.newPage();
    page.on('dialog', dialog => void dialog.accept());
    await page.goto('http://127.0.0.1:4185/e2e/fixtures/lesson-recording.html');
    await expect(page.getByTestId('ready')).toHaveText('ready', { timeout: 20000 });
    return page;
  };
  return { server, join };
}

test('a lesson is recorded by itself with consent only, survives lost internet and a reload, and the file plays', async ({ browser }) => {
  const { server, join } = await lesson(browser);
  const teacher = await join('teacher', true), timer = teacher.getByRole('timer');

  // Automatic, but not in an empty room; nobody is asked anything.
  await teacher.waitForTimeout(6000);
  expect(server.recordings).toHaveLength(0);
  const anna = await join('anna', true);
  await expect(timer).toBeVisible({ timeout: 8000 });
  await expect(anna.getByRole('alertdialog')).toHaveCount(0);

  // Google cannot be reached; the recording goes on and catches up later.
  await teacher.waitForTimeout(5000);
  server.storageDown = true;
  await expect.poll(() => server.refused, { timeout: 20000 }).toBeGreaterThan(0);
  await expect(teacher.getByText('Нет связи, запись продолжается')).toBeVisible();
  server.storageDown = false;
  await teacher.evaluate(() => window.paint('#00c000'));
  await teacher.waitForTimeout(6000);
  if (process.env.RECORDING_OUT) await teacher.screenshot({ path: process.env.RECORDING_OUT + '/teacher.png' });

  // Somebody whose consent is not noted comes in: the recording ends there and is saved.
  const boris = await join('boris', false);
  await expect(teacher.getByText('Нет согласия на запись: boris')).toBeVisible({ timeout: 10000 });
  await expect(teacher.getByText('Запись сохранена')).toBeVisible({ timeout: 20000 });
  await expect(teacher.getByRole('button', { name: 'Начать запись' })).toBeDisabled();
  const first = server.recordings[0], seen = await watch(boris, first, [0.1, 0.9]);
  expect(first.saved.parts).toBeGreaterThan(1);
  expect(first.saved.file.length % STEP).not.toBe(0);
  expect(seen).toMatchObject({ width: 1280, colors: ['red', 'green'] });
  expect(seen.loudest).toBeGreaterThan(0.02);
  expect(Math.abs(seen.duration - first.saved.seconds)).toBeLessThan(2);
  // The call itself went on, and nothing is recorded while he is there without consent.
  expect(await teacher.evaluate(() => window.room.state + window.room.remoteParticipants.size)).toBe('connected2');
  await teacher.waitForTimeout(5500);
  expect(server.recordings).toHaveLength(1);

  // The teacher notes his consent. A reload in the middle: what was recorded is saved by the next page, and recording starts anew.
  server.allowed.add('boris');
  await expect(teacher.getByRole('button', { name: 'Начать запись' })).toBeEnabled({ timeout: 8000 });
  await teacher.getByRole('button', { name: 'Начать запись' }).click();
  await expect(timer).toBeVisible();
  await teacher.waitForTimeout(9000);
  await teacher.reload();
  await expect.poll(() => Boolean(server.recordings[1].saved), { timeout: 20000 }).toBe(true);
  const second = await watch(boris, server.recordings[1], [0.5]);
  expect(second.colors).toEqual(['green']);
  expect(second.duration).toBeGreaterThan(5);

  // Cancelling throws the new one away.
  await expect(timer).toBeVisible({ timeout: 10000 });
  await teacher.getByRole('button', { name: 'Удалить' }).click();
  await expect.poll(() => server.recordings[2].deleted).toBe(true);
  expect(server.recordings[2].saved).toBeNull();
  expect(server.wrong).toEqual([]);
});

test('a browser without MP4 makes a WebM that plays to its end', async ({ browser }) => {
  const { server, join } = await lesson(browser, true);
  server.auto = false;
  const teacher = await join('teacher', true), anna = await join('anna', true);
  // Switched off in the settings: only the button starts it.
  await teacher.waitForTimeout(6000);
  expect(server.recordings).toHaveLength(0);
  await teacher.getByRole('button', { name: 'Начать запись' }).click();
  await expect(teacher.getByRole('timer')).toBeVisible({ timeout: 8000 });
  await teacher.waitForTimeout(6000);
  await teacher.evaluate(() => window.paint('#0000ff'));
  await teacher.waitForTimeout(6000);
  await teacher.getByRole('button', { name: 'Остановить' }).click();
  await expect(teacher.getByText('Запись сохранена')).toBeVisible({ timeout: 20000 });
  expect(server.recordings[0].mimeType).toContain('webm');
  const seen = await watch(anna, server.recordings[0], [0.1, 0.85]);
  expect(seen).toMatchObject({ width: 1280, colors: ['red', 'blue'] });
  expect(seen.duration).toBeGreaterThan(9);
  expect(seen.loudest).toBeGreaterThan(0.02);
});
