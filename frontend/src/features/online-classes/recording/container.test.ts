import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { feed, newContainer, seconds } from './container';

const file = (name: string) => new Uint8Array(readFileSync(new URL('./fixtures/' + name, import.meta.url)));
const read = (type: string, data: Uint8Array, step: number) => {
  const state = newContainer(type);
  for (let at = 0; at < data.length; at += step) feed(state, data.slice(at, at + step));
  return state;
};

describe('reading a live recording as it passes by', () => {
  it.each([['video/webm', 'live.webm'], ['video/mp4', 'live.mp4']])('%s: same result however the stream is cut', (type, name) => {
    const data = file(name), whole = read(type, data, data.length);
    expect(seconds(whole)).toBeGreaterThan(11);
    expect(whole.entries.length).toBeGreaterThan(3);
    for (const step of [1, 13, 1000]) expect(read(type, data, step)).toEqual(whole);
  });

  it('webm: every key picture is found at a cluster', () => {
    const data = file('live.webm'), state = read('video/webm', data, 500);
    const keys = state.entries.filter(entry => entry.key);
    expect(keys.length).toBeGreaterThan(3);
    for (const entry of keys) expect([...data.subarray(entry.offset, entry.offset + 4)]).toEqual([0x1f, 0x43, 0xb6, 0x75]);
  });

  it('mp4: the fragments cover the media to the last byte', () => {
    const data = file('live.mp4'), state = read('video/mp4', data, 500);
    const last = state.entries[state.entries.length - 1];
    expect(last.offset + last.size).toBe(data.length);
    expect(state.entries.every(entry => entry.key)).toBe(true);
  });

  it('a header alone has no pictures, and an unknown stream is left alone', () => {
    const data = file('live.webm');
    expect(read('video/webm', data.slice(0, 100), 10).entries).toEqual([]);
    const state = read('video/webm', new Uint8Array(5000).fill(7), 100);
    expect(seconds(state)).toBe(0);
    expect(state.length).toBe(5000);
  });
});
