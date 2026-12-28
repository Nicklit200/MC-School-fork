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

/** The parts of the server that matter here, with the storage's rule that parts are only joined when all are there. */
class Server {
  consents = {}; connected = new Set(); recordings = []; storageDown = false; refused = 0;
  state(identity) {
    return { available: true, enabled: true, autoRecord: true, viewerConsent: this.consents[identity] ?? 'UNKNOWN',
      pupils: identity === 'teacher' ? [...this.connected].map(id => ({ studentId: id, name: id, consent: this.consents[id] ?? 'UNKNOWN', connected: true })) : [],
      videoKbps: 900, fps: 12, minPartBytes: 60_000 };
  }
  async attach(context, identity) {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': '*', 'access-control-allow-headers': '*' };
    await context.route('https://storage.test/**', async route => {
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      if (this.storageDown) { this.refused++; return route.abort('internetdisconnected'); }
      const [, recording, part] = new URL(route.request().url()).pathname.split('/');
      this.recordings[recording].parts[part] = route.request().postDataBuffer();
      return route.fulfill({ status: 200, headers: cors });
    });
    await context.route('**/api/v1/**', async route => {
      const path = new URL(route.request().url()).pathname, method = route.request().method(), body = route.request().postDataJSON?.() ?? {};
      const json = value => route.fulfill({ status: value === undefined ? 204 : 200, contentType: 'application/json', body: value === undefined ? '' : JSON.stringify(value) });
      if (path.endsWith('/recording-settings')) return json({ available: true, autoRecord: true, guardianConsentConfirmed: true, retentionDays: 7, usedBytes: 0, limitBytes: 1e10 });
      const match = path.match(/browser-recording(?:\/([^/]+))?(?:\/([^/]+))?$/);
      if (!match) return json({});
      const [, id, action] = match, recording = this.recordings[id];
      if (id === 'consent') { this.consents[identity] = body.granted ? 'GRANTED' : 'DENIED'; return json(undefined); }
      if (!id && method === 'GET') return json(this.state(identity));
      if (!id) {
        if ([...this.connected].some(pupil => this.consents[pupil] !== 'GRANTED')) return route.fulfill({ status: 409, contentType: 'application/json', body: '{"errorCode":"RECORDING_CONSENT_MISSING"}' });
        this.recordings.push({ mimeType: body.mimeType, parts: {}, saved: null });
        return json({ recordingId: String(this.recordings.length - 1), startedAt: new Date().toISOString() });
      }
      if (action === 'parts') return json({ url: `https://storage.test/${id}/${body.partNumber}` });
      if (action === 'heartbeat') return json({ running: true });
      if (action === 'complete') {
        const parts = Object.keys(recording.parts).map(Number).sort((a, b) => a - b).map(number => recording.parts[number]);
        const file = Buffer.concat(parts);
        if (parts.length !== body.partCount || file.length !== body.totalBytes) return route.fulfill({ status: 409, contentType: 'application/json', body: '{"errorCode":"RECORDING_PARTS_MISSING"}' });
        recording.saved = { file, seconds: body.durationSeconds, parts: parts.length };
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
    await server.attach(context, identity);
    await context.addInitScript(config => { window.lessonConfig = config; }, { identity, camera,
      token: token(identity + '|tab', { roomJoin: true, room, canPublish: true, canSubscribe: true, canPublishData: true }) });
    // Firefox and older browsers record WebM only.
    if (webmOnly) await context.addInitScript(() => { const can = MediaRecorder.isTypeSupported.bind(MediaRecorder); MediaRecorder.isTypeSupported = type => !type.includes('mp4') && can(type); });
    const page = await context.newPage();
    page.on('dialog', dialog => void dialog.accept());
    await page.goto('http://127.0.0.1:4185/e2e/fixtures/lesson-recording.html');
    await expect(page.getByTestId('ready')).toHaveText('ready', { timeout: 20000 });
    if (identity !== 'teacher') server.connected.add(identity);
    return page;
  };
  return { server, join };
}

test('a lesson is recorded with consent only, survives a lost storage and a reload, and plays with seeking', async ({ browser }) => {
  const { server, join } = await lesson(browser);
  const teacher = await join('teacher', true), anna = await join('anna', true);
  const timer = teacher.getByRole('timer');

  // Automatic, but never before the pupil said yes.
  await expect(anna.getByRole('alertdialog')).toContainText('Можно записывать уроки?');
  await teacher.waitForTimeout(6000);
  expect(server.recordings).toHaveLength(0);
  await anna.getByRole('button', { name: 'Да, можно' }).click();
  await expect(timer).toBeVisible({ timeout: 8000 });

  // The storage disappears; the recording goes on and catches up later.
  await teacher.waitForTimeout(5000);
  server.storageDown = true;
  await expect.poll(() => server.refused, { timeout: 20000 }).toBeGreaterThan(0);
  await expect(teacher.getByText('Нет связи, запись продолжается')).toBeVisible();
  server.storageDown = false;

  // Somebody new who has not answered is not recorded.
  const boris = await join('boris', false);
  await expect(timer).toContainText('Пауза', { timeout: 8000 });
  await teacher.evaluate(() => window.paint('#0000ff'));
  await teacher.waitForTimeout(2000);
  await boris.getByRole('button', { name: 'Да, можно' }).click();
  await teacher.evaluate(() => window.paint('#00c000'));
  await expect(timer).not.toContainText('Пауза', { timeout: 8000 });
  await teacher.waitForTimeout(6000);
  if (process.env.RECORDING_OUT) await teacher.screenshot({ path: process.env.RECORDING_OUT + '/teacher.png' });

  await teacher.getByRole('button', { name: 'Остановить' }).click();
  await expect(teacher.getByText('Запись сохранена')).toBeVisible({ timeout: 20000 });
  const first = server.recordings[0], seen = await watch(boris, first, [0.1, 0.9]);
  expect(first.saved.parts).toBeGreaterThan(1);
  expect(seen).toMatchObject({ width: 1280, colors: ['red', 'green'] });
  expect(seen.loudest).toBeGreaterThan(0.02);
  expect(Math.abs(seen.duration - first.saved.seconds)).toBeLessThan(2);
  // The call itself went on, and the stopped lesson is not recorded again by itself.
  expect(await teacher.evaluate(() => window.room.state + window.room.remoteParticipants.size)).toBe('connected2');
  await teacher.waitForTimeout(5500);
  expect(server.recordings).toHaveLength(1);

  // A reload in the middle: what was recorded is saved by the next page, and recording starts anew.
  await teacher.getByRole('button', { name: 'Запись', exact: true }).click();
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
});

test('a browser without MP4 makes a WebM that has a length and can be searched', async ({ browser }) => {
  const { server, join } = await lesson(browser, true);
  const teacher = await join('teacher', true), anna = await join('anna', true);
  await anna.getByRole('button', { name: 'Да, можно' }).click();
  await expect(teacher.getByRole('timer')).toBeVisible({ timeout: 8000 });
  await teacher.waitForTimeout(6000);
  await teacher.evaluate(() => window.paint('#0000ff'));
  await teacher.waitForTimeout(6000);
  // Saying no ends the recording at once; what was allowed until then is saved.
  await anna.getByRole('button', { name: 'Не записывать меня' }).click();
  await expect(teacher.getByText('Запись сохранена')).toBeVisible({ timeout: 20000 });
  expect(server.recordings[0].mimeType).toContain('webm');
  const seen = await watch(anna, server.recordings[0], [0.1, 0.85]);
  expect(seen).toMatchObject({ width: 1280, colors: ['red', 'blue'] });
  expect(seen.duration).toBeGreaterThan(9);
  expect(seen.loudest).toBeGreaterThan(0.02);
});
