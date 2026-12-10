import { test, expect } from '@playwright/test';
import { createHmac } from 'node:crypto';

// Throw-away local SFU credentials, never production credentials.
const base = 'http://127.0.0.1:7880';
function token(identity, room, admin = false) {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const payload = encode({ iss: 'devkey', sub: identity, iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 600, video: admin
      ? { roomAdmin: true, roomCreate: true, room } : { roomJoin: true, room, canPublish: true, canSubscribe: true } });
  const body = encode({ alg: 'HS256', typ: 'JWT' }) + '.' + payload;
  return body + '.' + createHmac('sha256', 'secret').update(body).digest('base64url');
}

/** Identities whose tone is actually arriving (RMS of the decoded remote track), not just subscribed. */
async function audible(page) {
  return page.evaluate(async () => {
    const fixture = window.audioFocusFixture;
    fixture.analysis ??= { context: new AudioContext(), tracks: new Map() };
    await fixture.analysis.context.resume();
    const result = [];
    for (const peer of fixture.room.remoteParticipants.values()) {
      const mic = [...peer.trackPublications.values()].find(p => p.source === 'microphone');
      const track = mic?.track?.mediaStreamTrack;
      if (!mic?.isSubscribed || !track || track.readyState !== 'live') continue;
      let analyser = fixture.analysis.tracks.get(track.id);
      if (!analyser) {
        analyser = fixture.analysis.context.createAnalyser();
        analyser.fftSize = 2048;
        fixture.analysis.context.createMediaStreamSource(new MediaStream([track])).connect(analyser);
        fixture.analysis.tracks.set(track.id, analyser);
      }
      const samples = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(samples);
      if (Math.sqrt(samples.reduce((sum, n) => sum + n * n, 0) / samples.length) > .03) result.push(peer.identity.split('|')[0]);
    }
    return result.sort();
  });
}

/**
 * Experiment A vs B for the audit: the production page re-rendered every 2 s
 * and LiveKitRoom then called room.connect() again. livekit-client 2.22.3 only
 * ignores that call when Connected. Here the pupil's page performs exactly
 * those calls while the SDK is reconnecting, and we measure real audio.
 */
for (const scenario of ['resume-reconnect', 'full-reconnect']) {
  for (const extraConnect of [false, true]) {
    test(`${scenario}: two-way audio after reconnect ${extraConnect ? 'WITH' : 'without'} repeated room.connect()`, async ({ browser, request }, testInfo) => {
      const roomName = `race-${scenario}-${extraConnect}-${Date.now()}`;
      const admin = token('test-controller', roomName, true);
      const clients = new Map();
      try {
        for (const identity of ['teacher', 'a']) {
          const context = await browser.newContext();
          const config = { identity, token: token(identity + '|browser', roomName) };
          await context.addInitScript(value => { window.audioFocusTestConfig = value; }, config);
          const page = await context.newPage();
          clients.set(identity, { context, page, config });
          await page.goto('/e2e/fixtures/audio-focus.html');
          await expect(page.getByTestId('ready')).toHaveText('ready', { timeout: 20000 });
        }
        const teacher = clients.get('teacher').page;
        const pupil = clients.get('a').page;
        await expect.poll(() => audible(teacher), { timeout: 15000 }).toEqual(['a']);
        await expect.poll(() => audible(pupil), { timeout: 15000 }).toEqual(['teacher']);

        const log = await pupil.evaluate(async ({ scenario, extraConnect, token }) => {
          const room = window.audioFocusFixture.room;
          const events = [];
          const t0 = performance.now();
          const mark = name => events.push(`${Math.round(performance.now() - t0)}ms ${name}`);
          room.on('connectionStateChanged', state => mark('state=' + state));
          room.on('disconnected', reason => mark('disconnected reason=' + reason));
          room.on('reconnected', () => mark('reconnected'));
          room.on('signalReconnecting', () => mark('signalReconnecting'));
          room.on('reconnecting', () => mark('reconnecting'));
          const reconnecting = new Promise(resolve => {
            const handler = state => { if (/reconnecting/i.test(state)) { room.off('connectionStateChanged', handler); resolve(); } };
            room.on('connectionStateChanged', handler);
          });
          void room.simulateScenario(scenario).catch(error => mark('simulate error ' + error));
          await Promise.race([reconnecting, new Promise(resolve => setTimeout(resolve, 5000))]);
          mark('observed ' + room.state);
          if (extraConnect) {
            // What LiveKitRoom did on each 2 s re-render of the production page.
            for (let i = 0; i < 3; i++) {
              mark('room.connect() #' + (i + 1) + ' in state ' + room.state);
              room.connect('ws://127.0.0.1:7880', token).then(() => mark('connect resolved'), error => mark('connect rejected ' + error?.name));
              await new Promise(resolve => setTimeout(resolve, 700));
            }
          }
          await new Promise(resolve => setTimeout(resolve, 12000));
          mark('final state ' + room.state + ' localPublications=' + room.localParticipant.trackPublications.size
            + ' remotes=' + room.remoteParticipants.size);
          return events;
        }, { scenario, extraConnect, token: clients.get('a').config.token });

        const settle = async (page, wanted) => {
          try { await expect.poll(() => audible(page), { timeout: 20000 }).toEqual(wanted); return 'ok'; }
          catch { return 'heard ' + JSON.stringify(await audible(page)); }
        };
        const result = {
          scenario, extraConnect,
          teacherHearsPupil: await settle(teacher, ['a']),
          pupilHearsTeacher: await settle(pupil, ['teacher']),
          pupilLog: log,
        };
        console.log(JSON.stringify(result, null, 1));
        await testInfo.attach('result', { body: JSON.stringify(result, null, 2), contentType: 'application/json' });
        if (!extraConnect) {
          // The control (the fixed code path) must always recover two-way audio.
          expect(result.teacherHearsPupil).toBe('ok');
          expect(result.pupilHearsTeacher).toBe('ok');
        }
      } finally {
        await Promise.all([...clients.values()].map(client => client.context.close()));
        await request.post(base + '/twirp/livekit.RoomService/DeleteRoom', { headers: { Authorization: 'Bearer ' + admin }, data: { room: roomName } });
      }
    });
  }
}
