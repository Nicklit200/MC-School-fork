import test from 'node:test';
import assert from 'node:assert/strict';
import { edgeOffsets, parseFullscreenMessage } from './fullscreen.ts';

const origin = 'https://mc-school-production.up.railway.app';

test('only the school origin can ask for the whole screen', () => {
  const on = JSON.stringify({ type: 'mindcrafti:fullscreen', on: true });
  assert.equal(parseFullscreenMessage(origin + '/games', on, origin), true);
  assert.equal(parseFullscreenMessage(origin, JSON.stringify({ type: 'mindcrafti:fullscreen', on: false }), origin), false);
  assert.equal(parseFullscreenMessage(origin + '.example/games', on, origin), null);
  for (const data of ['null', '{', '{"type":"mindcrafti:fullscreen"}', '{"type":"mindcrafti:shell-theme","on":true}']) {
    assert.equal(parseFullscreenMessage(origin, data, origin), null);
  }
});

test('the page reaches every edge in portrait and landscape', () => {
  assert.deepEqual(edgeOffsets({ x: 0, y: 0, width: 393, height: 852 }, { x: 0, y: 59, width: 393, height: 759 }),
    { top: -59, left: 0, right: 0, bottom: -34 });
  assert.deepEqual(edgeOffsets({ x: 0, y: 0, width: 852, height: 393 }, { x: 59, y: 0, width: 734, height: 372 }),
    { top: 0, left: -59, right: -59, bottom: -21 });
  assert.deepEqual(edgeOffsets(null, null), { top: 0, left: 0, right: 0, bottom: 0 });
});
