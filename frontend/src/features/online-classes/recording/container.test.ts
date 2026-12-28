import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { feed, finish, join, newContainer, seconds } from './container';

const file = (name: string) => new Uint8Array(readFileSync(new URL('./fixtures/' + name, import.meta.url)));
const read = (type: string, data: Uint8Array, step: number) => {
  const state = newContainer(type);
  for (let at = 0; at < data.length; at += step) feed(state, data.slice(at, at + step));
  return state;
};

describe('adding duration and index to a live recording', () => {
  it.each([['video/webm', 'live.webm'], ['video/mp4', 'live.mp4']])('%s: same result however the stream is cut', (type, name) => {
    const data = file(name), whole = finish(read(type, data, data.length))!;
    expect(whole).not.toBeNull();
    expect(seconds(read(type, data, 777))).toBeGreaterThan(11);
    for (const step of [1, 13, 1000]) expect(finish(read(type, data, step))).toEqual(whole);
    // Media itself is untouched.
    expect(whole.replaces).toBeGreaterThan(100);
    expect(whole.replaces).toBeLessThan(data.length / 2);
  });

  it('webm: every index entry points at a cluster', () => {
    const data = file('live.webm'), state = read('video/webm', data, 500), end = finish(state)!;
    const fixed = join(end.head, data.subarray(end.replaces), end.tail);
    const cluster = [0x1f, 0x43, 0xb6, 0x75], shift = end.head.length - end.replaces;
    const keys = state.entries.filter(entry => entry.key);
    expect(keys.length).toBeGreaterThan(3);
    for (const entry of keys) expect([...fixed.subarray(entry.offset + shift, entry.offset + shift + 4)]).toEqual(cluster);
  });

  it('mp4: the index covers the media to the last fragment', () => {
    const data = file('live.mp4'), state = read('video/mp4', data, 500);
    const last = state.entries[state.entries.length - 1];
    expect(last.offset + last.size).toBe(data.length);
    expect(state.entries.every(entry => entry.key)).toBe(true);
  });

  it('leaves an unknown stream alone', () => {
    const state = read('video/webm', new Uint8Array(5000).fill(7), 100);
    expect(finish(state)).toBeNull();
    expect(state.length).toBe(5000);
  });
});
