import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { isExplicitLogout, isInvalidSession, parseHealthMessage, RequestTimeout, retryRead, webHealthProbe, withDeadline } from './recovery.ts';

test('only explicit authorization failures invalidate a saved token', () => {
  for (const s of [401, 403]) assert.equal(isInvalidSession(s), true);
  for (const s of [0, 400, 408, 429, 500, 503]) assert.equal(isInvalidSession(s), false);
});
test('deadline rejects even when the transport never resolves and aborts its signal', async () => {
  let signal;
  await assert.rejects(withDeadline(s => { signal = s; return new Promise(() => {}); }, 10), RequestTimeout);
  assert.equal(signal.aborted, true);
});
test('read retries are bounded and stop immediately after success', async () => {
  let calls = 0;
  assert.equal(await retryRead(async () => { if (++calls < 3) throw Error('offline'); return 'ok'; }, [0, 0]), 'ok');
  assert.equal(calls, 3);
  calls = 0;
  await assert.rejects(retryRead(async () => { calls++; throw Error('offline'); }, [0, 0]));
  assert.equal(calls, 3);
});
const origin = 'https://school.example';
test('health messages reject a different origin and a stale renderer generation', () => {
  const data = JSON.stringify({ type: 'mindcrafti:health', generation: 7, state: 'ready' });
  assert.equal(parseHealthMessage(origin + '/parent', data, origin, 7), 'ready');
  assert.equal(parseHealthMessage(origin + '.evil.test/parent', data, origin, 7), null);
  assert.equal(parseHealthMessage(origin, data, origin, 8), null);
  assert.equal(isExplicitLogout(origin, '{"type":"mindcrafti:logout"}', origin), true);
  assert.equal(isExplicitLogout(origin + '.evil.test', '{"type":"mindcrafti:logout"}', origin), false);
});
test('health probe distinguishes blank, loading, route error and visible UI', () => {
  for (const expected of ['loading', 'error', 'ready']) {
    const messages = [];
    const window = { location: { origin }, ReactNativeWebView: { postMessage: value => messages.push(value) } };
    window.top = window;
    const root = {
      firstElementChild: {},
      querySelector: selector => expected === 'error' && selector.includes('error') || expected === 'loading' && selector.includes('loading') ? {} : null,
      getBoundingClientRect: () => ({ height: 300 }),
    };
    runInNewContext(webHealthProbe(origin, 4), { window, document: { getElementById: () => root }, getComputedStyle: () => ({ visibility: 'visible', display: 'block' }) });
    assert.equal(parseHealthMessage(origin, messages[0], origin, 4), expected);
  }
  const messages = [];
  const window = { location: { origin }, ReactNativeWebView: { postMessage: value => messages.push(value) } };
  window.top = window;
  runInNewContext(webHealthProbe(origin, 4), { window, document: { getElementById: () => null } });
  assert.equal(parseHealthMessage(origin, messages[0], origin, 4), 'loading');
});

test('a visible fixed classroom is ready even when the React root has zero height', () => {
  for (const [roomHeight, roomVisibility, loading, expected] of [
    [768, 'visible', false, 'ready'],
    [0, 'visible', false, 'loading'],
    [768, 'hidden', false, 'loading'],
    [768, 'visible', true, 'loading'],
  ]) {
    const messages = [];
    const window = { location: { origin }, ReactNativeWebView: { postMessage: value => messages.push(value) } };
    window.top = window;
    const room = { getBoundingClientRect: () => ({ height: roomHeight }) };
    const root = {
      firstElementChild: room,
      querySelector: selector => selector === '.online-class-room' ? room
        : loading && selector.includes('loading') ? {} : null,
      getBoundingClientRect: () => ({ height: 0 }),
    };
    runInNewContext(webHealthProbe(origin, 4), {
      window, document: { getElementById: () => root },
      getComputedStyle: element => ({ visibility: element === room ? roomVisibility : 'visible', display: 'block' }),
    });
    assert.equal(parseHealthMessage(origin, messages[0], origin, 4), expected);
  }
});
