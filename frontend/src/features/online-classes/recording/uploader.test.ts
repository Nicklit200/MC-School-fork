import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from '../../../api/client';
import { join } from './container';
import { memoryStore } from './store';
import { DriveFullError, put, RecordingUpload, SessionGoneError } from './uploader';

const fixture = './fixtures/' + 'live.webm';
const video = new Uint8Array(readFileSync(new URL(fixture, import.meta.url)));
const ids = { id: 'r1', classId: 'c1', ownerId: 't1', mimeType: 'video/webm' };
const STEP = 1000;

/** Google's side of a resumable upload: bytes in order, every piece but the last a multiple of the step. */
function drive() {
  let held: Uint8Array = new Uint8Array(0), finished = false, saved: Uint8Array | null = null;
  const pieces: number[] = [];
  const api = {
    target: vi.fn(async () => ({ url: 'session', uploadedBytes: finished ? -1 : held.length })),
    remove: vi.fn(async () => undefined),
    complete: vi.fn(async (_class: string, _id: string, body: { totalBytes: number }) => {
      if (!finished && body.totalBytes !== held.length) throw new ApiRequestError(409, 'RECORDING_PARTS_MISSING', '');
      finished = true; saved = held;
    }),
  };
  const send = vi.fn(async (_url: string, data: Uint8Array, from: number, total: number | null): Promise<'more' | 'done'> => {
    if (finished) throw new Error('already finished');
    if (from !== held.length) throw new Error(`Google holds ${held.length} bytes, not ${from}`);
    held = join(held, data);
    pieces.push(data.length);
    if (total == null) { if (!data.length || data.length % STEP) throw new Error('not a multiple of the step'); return 'more'; }
    if (total !== held.length) throw new Error('wrong total');
    finished = true;
    return 'done';
  });
  return { api, send, pieces, held: () => held, file: () => saved, options: { api, send, partBytes: 8000, stepBytes: STEP, retryMs: 1 } };
}
const feedAll = async (upload: RecordingUpload, from = 0, to = video.length) => {
  for (let at = from; at < to; at += 1500) await upload.add(video.slice(at, Math.min(to, at + 1500)));
};

describe('uploading a recording to Google Drive', () => {
  it('saves the video byte for byte, in several pieces, and keeps nothing on the device', async () => {
    const store = memoryStore(), cloud = drive(), upload = await RecordingUpload.begin(ids, store, cloud.options);
    await feedAll(upload);
    expect(await upload.end()).toBe('saved');
    expect(cloud.file()).toEqual(video);
    expect(cloud.pieces.length).toBeGreaterThan(3);
    expect(cloud.api.complete).toHaveBeenCalledWith('c1', 'r1', expect.objectContaining({ totalBytes: video.length }));
    expect(await store.list()).toEqual([]);
    expect(await store.get('r1', 'part', 1)).toBeUndefined();
  });

  it('tries again until Google answers, and asks every time where to go on', async () => {
    const cloud = drive(), real = cloud.send.getMockImplementation()!;
    let broken = 5;
    cloud.send.mockImplementation(async (...call) => { if (broken-- > 0) throw new TypeError('offline'); return real(...call); });
    const upload = await RecordingUpload.begin(ids, memoryStore(), cloud.options);
    await feedAll(upload);
    expect(await upload.end()).toBe('saved');
    expect(cloud.api.target.mock.calls.length).toBe(6);
    expect(cloud.file()).toEqual(video);
  });

  it('sends nothing twice when Google took a piece but the answer got lost', async () => {
    const cloud = drive(), real = cloud.send.getMockImplementation()!;
    let lost = 2;
    cloud.send.mockImplementation(async (...call) => { const answer = await real(...call); if (lost-- > 0) throw new TypeError('connection reset'); return answer; });
    const upload = await RecordingUpload.begin(ids, memoryStore(), cloud.options);
    await feedAll(upload);
    expect(await upload.end()).toBe('saved');
    expect(cloud.file()).toEqual(video);
  });

  it('goes on in the middle of a piece when Google kept only a part of it', async () => {
    const cloud = drive(), real = cloud.send.getMockImplementation()!;
    let once = true;
    cloud.send.mockImplementation(async (url, data, from, total) => {
      if (once && data.length > 3 * STEP) { once = false; await real(url, data.subarray(0, 3 * STEP), from, null); throw new TypeError('cut off'); }
      return real(url, data, from, total);
    });
    const upload = await RecordingUpload.begin(ids, memoryStore(), cloud.options);
    await feedAll(upload);
    expect(await upload.end()).toBe('saved');
    expect(cloud.file()).toEqual(video);
  });

  it('a reloaded page finishes exactly the same file', async () => {
    const store = memoryStore(), cloud = drive(), first = await RecordingUpload.begin(ids, store, cloud.options);
    await feedAll(first);
    await vi.waitFor(() => expect(first.waitingParts).toBe(0));
    expect(cloud.held().length).toBeLessThan(video.length);
    // The page is gone: only what the store holds is left, including the piece after the last part.
    const [record] = await store.list();
    const second = await RecordingUpload.resume(record, store, cloud.options);
    expect(await second.end()).toBe('saved');
    expect(cloud.file()).toEqual(video);
    expect(Math.round(second.seconds)).toBeGreaterThan(11);
  });

  it('a page closed while finishing can finish again', async () => {
    const store = memoryStore(), cloud = drive(), first = await RecordingUpload.begin(ids, store, cloud.options);
    await feedAll(first);
    cloud.api.complete.mockImplementationOnce(() => new Promise(() => undefined));
    void first.end();
    await vi.waitFor(() => expect(cloud.api.complete).toHaveBeenCalled());
    const [record] = await store.list();
    expect(await (await RecordingUpload.resume(record, store, cloud.options)).end()).toBe('saved');
    expect(cloud.file()).toEqual(video);
  });

  it('a recording that ends exactly on a piece only tells Google the total', async () => {
    const cloud = drive(), upload = await RecordingUpload.begin(ids, memoryStore(), cloud.options);
    await upload.add(video.slice(0, 16000));
    await vi.waitFor(() => expect(upload.waitingParts).toBe(0));
    expect(await upload.end()).toBe('saved');
    expect(cloud.pieces[cloud.pieces.length - 1]).toBe(0);
    expect(cloud.file()).toEqual(video.slice(0, 16000));
  });

  it('keeps what was sent when the Drive is full, and says so', async () => {
    const cloud = drive(), real = cloud.send.getMockImplementation()!, onStopped = vi.fn();
    cloud.send.mockImplementation(async (url, data, from, total) => { if (from >= 16000) throw new DriveFullError(); return real(url, data, from, total); });
    const upload = await RecordingUpload.begin(ids, memoryStore(), { ...cloud.options, onStopped });
    await feedAll(upload);
    await vi.waitFor(() => expect(onStopped).toHaveBeenCalledWith('limit'));
    expect(await upload.end()).toBe('partial');
    expect(cloud.file()!.length).toBeGreaterThanOrEqual(16000);
    expect(cloud.file()).toEqual(video.slice(0, cloud.file()!.length));
  });

  it('gives up when the session is gone, and never calls a header without pictures a recording', async () => {
    const gone = drive();
    gone.send.mockRejectedValue(new SessionGoneError());
    const lost = await RecordingUpload.begin(ids, memoryStore(), gone.options);
    await feedAll(lost);
    expect(await lost.end()).toBe('gone');
    expect(gone.api.complete).not.toHaveBeenCalled();

    const cloud = drive(), upload = await RecordingUpload.begin(ids, memoryStore(), cloud.options);
    await upload.add(video.slice(0, 100));
    expect(await upload.end()).toBe('gone');
    expect(cloud.api.remove).toHaveBeenCalled();
    expect(cloud.api.complete).not.toHaveBeenCalled();
  });
});

describe('one request to the upload session', () => {
  afterEach(() => vi.unstubAllGlobals());
  const answer = (status: number, body = '', headers: Record<string, string> = {}) => {
    const fetched = vi.fn(async (_url: string, _init: RequestInit) => new Response(status === 308 ? null : body, { status: status === 308 ? 200 : status, headers }));
    // A 308 cannot be built with the Response constructor; only its status is read.
    if (status === 308) fetched.mockImplementation(async () => ({ status: 308, headers: { get: (name: string) => headers[name] ?? null }, text: async () => '' }) as unknown as Response);
    vi.stubGlobal('fetch', fetched);
    return fetched;
  };
  const range = (fetched: ReturnType<typeof answer>) => (fetched.mock.calls[0][1].headers as Record<string, string>)['Content-Range'];

  it('says where the bytes belong and never sends a token or a cookie', async () => {
    const more = answer(308, '', { Range: 'bytes=0-1047' });
    expect(await put('https://upload.test/s', new Uint8Array(24), 1024, null)).toBe('more');
    expect(range(more)).toBe('bytes 1024-1047/*');
    expect(more.mock.calls[0][1]).toMatchObject({ method: 'PUT', credentials: 'omit' });
    expect(Object.keys(more.mock.calls[0][1].headers as object)).toEqual(['Content-Range']);

    const last = answer(200, '{}');
    expect(await put('https://upload.test/s', new Uint8Array(10), 2048, 2058)).toBe('done');
    expect(range(last)).toBe('bytes 2048-2057/2058');
    const total = answer(201, '{}');
    expect(await put('https://upload.test/s', new Uint8Array(0), 2058, 2058)).toBe('done');
    expect(range(total)).toBe('bytes */2058');
  });

  it('tells a full Drive, a lost session and a piece Google kept only partly from a passing failure', async () => {
    answer(403, '{"error":{"errors":[{"reason":"storageQuotaExceeded"}]}}');
    await expect(put('u', new Uint8Array(4), 0, null)).rejects.toBeInstanceOf(DriveFullError);
    answer(404);
    await expect(put('u', new Uint8Array(4), 0, null)).rejects.toBeInstanceOf(SessionGoneError);
    answer(403, '{"error":{"errors":[{"reason":"userRateLimitExceeded"}]}}');
    await expect(put('u', new Uint8Array(4), 0, null)).rejects.not.toBeInstanceOf(DriveFullError);
    answer(308, '', { Range: 'bytes=0-1' });
    await expect(put('u', new Uint8Array(4), 0, null)).rejects.toThrow('part of the piece');
    answer(503);
    await expect(put('u', new Uint8Array(4), 0, null)).rejects.toThrow('503');
  });
});
