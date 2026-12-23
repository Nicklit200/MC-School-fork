import { test, expect } from '@playwright/test';
import { createHmac } from 'node:crypto';

// Throw-away local SFU credentials, never production credentials.
const base = 'http://127.0.0.1:7880';
function token(identity, video) {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const body = encode({ alg: 'HS256', typ: 'JWT' }) + '.' + encode({ iss: 'devkey', sub: identity, iat: now, exp: now + 600, video });
  return body + '.' + createHmac('sha256', 'secret').update(body).digest('base64url');
}
/** What the teacher's video shows at a point of the 800 x 600 page. */
const color = (page, x, y) => page.evaluate(([x, y]) => {
  const video = document.querySelector('video');
  if (!video?.videoWidth) return 'none';
  const canvas = Object.assign(document.createElement('canvas'), { width: 800, height: 600 });
  const context = canvas.getContext('2d'); context.drawImage(video, 0, 0, 800, 600);
  const [r, g, b] = context.getImageData(x, y, 1, 1).data;
  return r > 180 && g > 180 && b > 180 ? 'white' : r > 150 && g < 90 && b < 90 ? 'red' : g > 120 && r < 90 && b < 90 ? 'green' : b > 150 && r < 90 ? 'blue' : `${r},${g},${b}`;
}, [x, y]);

test('a pupil without screen capture shows the lesson page to the teacher only, live while writing', async ({ browser, request }) => {
  const room = 'photos-qa-' + Date.now(), pages = {};
  const admin = token('controller', { roomAdmin: true, roomCreate: true, room });
  const call = async (method, data) => {
    const response = await request.post(`${base}/twirp/livekit.RoomService/${method}`, { headers: { Authorization: 'Bearer ' + admin }, data: { room, ...data } });
    expect(response.ok(), await response.text()).toBe(true);
  };
  for (const identity of ['teacher', 'pupil', 'classmate']) {
    const context = await browser.newContext({ viewport: { width: 800, height: 600 } });
    // As in a lesson: pupils may not publish a screen until the teacher asks.
    const grant = { roomJoin: true, room, canPublish: true, canSubscribe: true, canPublishData: true,
      ...(identity === 'teacher' ? {} : { canPublishSources: ['camera', 'microphone'] }) };
    await context.addInitScript(config => { window.pagePhotosConfig = config; }, { identity, token: token(identity + '|tab', grant) });
    pages[identity] = await context.newPage();
    await pages[identity].goto('/e2e/fixtures/page-photos.html');
    await expect(pages[identity].getByTestId('ready')).toHaveText('ready', { timeout: 20000 });
  }
  const { teacher, pupil, classmate } = pages;
  await call('UpdateParticipant', { identity: 'pupil|tab', permission: { can_subscribe: true, can_publish: true, can_publish_data: true,
    can_publish_sources: ['CAMERA', 'MICROPHONE', 'SCREEN_SHARE'] } });
  await call('SendData', { topic: 'mc.class.control.v1', kind: 'RELIABLE',
    data: Buffer.from(JSON.stringify({ v: 1, type: 'screen-share-request', classId: 'photos', userId: 'pupil' })).toString('base64') });
  await expect(pupil.getByRole('alertdialog')).toContainText('Другие приложения');
  await expect(classmate.getByRole('alertdialog')).toHaveCount(0);
  await expect(teacher.getByTestId('screens')).toHaveText('0');
  await pupil.getByRole('button', { name: 'Показать экран' }).click();

  await expect.poll(() => color(teacher, 700, 100), { timeout: 15000 }).toBe('red');
  await expect.poll(() => color(teacher, 200, 400)).toBe('white');
  // The pupil and classmates keep their board.
  await expect(classmate.getByTestId('screens')).toHaveText('0');
  await expect(pupil.getByTestId('screens')).toHaveText('0');

  // Ink arrives while the pencil is still down.
  await pupil.mouse.move(180, 400);
  await pupil.mouse.down();
  await pupil.mouse.move(200, 400, { steps: 3 });
  await pupil.mouse.move(600, 500, { steps: 3 });
  await expect.poll(() => color(teacher, 200, 400), { timeout: 3000 }).toBe('blue');
  await pupil.mouse.up();
  await pupil.getByRole('button', { name: 'Перекрасить' }).click();
  await expect.poll(() => color(teacher, 700, 100), { timeout: 5000 }).toBe('green');

  await pupil.getByRole('button', { name: 'Остановить' }).click();
  await expect(teacher.getByTestId('screens')).toHaveText('0');
});
