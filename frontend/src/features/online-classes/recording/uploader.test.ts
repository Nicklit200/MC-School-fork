import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from '../../../api/client';
import { memoryStore } from './store';
import { RecordingUpload } from './uploader';

const fixture = './fixtures/' + 'live.webm';
const video = new Uint8Array(readFileSync(new URL(fixture, import.meta.url)));
const ids = { id: 'r1', classId: 'c1', ownerId: 't1', mimeType: 'video/webm' };

function storage() {
  const parts: Record<number, Uint8Array> = {};
  let saved: Uint8Array | null = null;
  const api = {
    part: vi.fn(async (_class: string, _id: string, number: number) => ({ url: String(number) })),
    remove: vi.fn(async () => undefined),
    complete: vi.fn(async (_class: string, _id: string, body: { partCount: number; totalBytes: number }) => {
      const all = Object.keys(parts).map(Number).sort((a, b) => a - b).flatMap(number => [...parts[number]]);
      if (Object.keys(parts).length !== body.partCount || all.length !== body.totalBytes) throw new ApiRequestError(409, 'RECORDING_PARTS_MISSING', '');
      saved = Uint8Array.from(all);
    }),
  };
  const send = vi.fn(async (url: string, data: Uint8Array) => { parts[Number(url)] = data; });
  return { api, send, parts, file: () => saved, options: { api, send, partBytes: 8000, retryMs: 1 } };
}
const feedAll = async (upload: RecordingUpload, from = 0, to = video.length) => {
  for (let at = from; at < to; at += 1500) await upload.add(video.slice(at, Math.min(to, at + 1500)));
};
/** The same file however bumpy the way was. */
async function expected() {
  const calm = storage(), upload = await RecordingUpload.begin(ids, memoryStore(), calm.options);
  await feedAll(upload);
  expect(await upload.end()).toBe('saved');
  return calm.file()!;
}

describe('uploading a recording', () => {
  it('saves the whole video with its new beginning and keeps nothing on the device', async () => {
    const store = memoryStore(), cloud = storage(), upload = await RecordingUpload.begin(ids, store, cloud.options);
    await feedAll(upload);
    expect(await upload.end()).toBe('saved');
    expect(cloud.file()!.length).toBeGreaterThan(video.length);
    expect(Object.keys(cloud.parts).length).toBeGreaterThan(3);
    expect(await store.list()).toEqual([]);
    expect(await store.get('r1', 'part', 1)).toBeUndefined();
  });

  it('tries again until the storage answers, with a fresh address each time', async () => {
    const cloud = storage(), real = cloud.send.getMockImplementation()!;
    let broken = 5;
    cloud.send.mockImplementation(async (url, data) => { if (broken-- > 0) throw new TypeError('offline'); return real(url, data); });
    const upload = await RecordingUpload.begin(ids, memoryStore(), cloud.options);
    await feedAll(upload);
    expect(await upload.end()).toBe('saved');
    expect(cloud.api.part.mock.calls.length).toBe(cloud.send.mock.calls.length);
    expect(cloud.file()).toEqual(await expected());
  });

  it('a reloaded page finishes exactly the same file', async () => {
    const store = memoryStore(), cloud = storage(), first = await RecordingUpload.begin(ids, store, cloud.options);
    await feedAll(first);
    await vi.waitFor(() => expect(first.waitingParts).toBe(0));
    // The page is gone: only what the store holds is left, including the piece after the last part.
    const [record] = await store.list();
    const second = await RecordingUpload.resume(record, store, cloud.options);
    expect(await second.end()).toBe('saved');
    expect(cloud.file()).toEqual(await expected());
  });

  it('a page closed while finishing can finish again', async () => {
    const store = memoryStore(), cloud = storage(), first = await RecordingUpload.begin(ids, store, cloud.options);
    await feedAll(first);
    cloud.api.complete.mockImplementationOnce(() => new Promise(() => undefined));
    void first.end();
    await vi.waitFor(() => expect(cloud.api.complete).toHaveBeenCalled());
    const [record] = await store.list();
    expect(await (await RecordingUpload.resume(record, store, cloud.options)).end()).toBe('saved');
    expect(cloud.file()).toEqual(await expected());
  });

  it('keeps what was sent when the storage is full, and says so', async () => {
    const cloud = storage(), onStopped = vi.fn();
    cloud.api.part.mockImplementation(async (_class, _id, number) => {
      if (number > 2) throw new ApiRequestError(409, 'RECORDING_TEACHER_LIMIT', '');
      return { url: String(number) };
    });
    const upload = await RecordingUpload.begin(ids, memoryStore(), { ...cloud.options, onStopped });
    await feedAll(upload);
    await vi.waitFor(() => expect(onStopped).toHaveBeenCalledWith('limit'));
    expect(await upload.end()).toBe('partial');
    expect(cloud.file()).toEqual(video.slice(0, cloud.file()!.length));
  });

  it('never calls a header without pictures a recording', async () => {
    const cloud = storage(), upload = await RecordingUpload.begin(ids, memoryStore(), cloud.options);
    await upload.add(video.slice(0, 100));
    expect(await upload.end()).toBe('gone');
    expect(cloud.api.remove).toHaveBeenCalled();
    expect(cloud.api.complete).not.toHaveBeenCalled();
  });
});
