import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Room } from 'livekit-client';
import { PHOTO_LIMIT_MS, PHOTO_PAUSE_MS, startPagePhotos } from './pagePhotos';

vi.mock('@livekit/components-react', () => ({ useTracks: () => [] }));
const track = { stop: vi.fn() };
const listeners = new Map<string, (value?: unknown) => void>();
const localParticipant = { publishTrack: vi.fn(), unpublishTrack: vi.fn() };
const room = { localParticipant, on: (name: string, listener: () => void) => listeners.set(name, listener),
  off: (name: string) => listeners.delete(name) } as unknown as Room;
const context = { drawImage: vi.fn(), beginPath: vi.fn(), arc: vi.fn(), fill: vi.fn() };
const photo = vi.fn(), ended = vi.fn();
const pointer = (type: string) => window.dispatchEvent(new Event(type));

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
  Object.assign(HTMLCanvasElement.prototype, { captureStream: () => ({ getVideoTracks: () => [track] }) });
  photo.mockImplementation(async () => document.createElement('canvas'));
  localParticipant.publishTrack.mockResolvedValue({ id: 'publication' });
  localParticipant.unpublishTrack.mockResolvedValue(undefined);
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
const start = () => startPagePhotos(room, document.body, ended, photo);

it('publishes the page as a help screen and keeps photographing until stopped', async () => {
  const stop = await start();
  expect(localParticipant.publishTrack).toHaveBeenCalledWith(track,
    expect.objectContaining({ source: 'screen_share', name: 'mc-help-screen', simulcast: false }));
  await vi.advanceTimersByTimeAsync(PHOTO_PAUSE_MS * 3);
  expect(photo.mock.calls.length).toBeGreaterThanOrEqual(3);
  stop();
  const taken = photo.mock.calls.length;
  await vi.advanceTimersByTimeAsync(PHOTO_PAUSE_MS * 3);
  expect(photo).toHaveBeenCalledTimes(taken);
  expect(localParticipant.unpublishTrack).toHaveBeenCalledWith(track);
  expect(ended).toHaveBeenCalledTimes(1);
});

it('waits while the pupil writes and shows the result of a tap soon', async () => {
  const stop = await start();
  await vi.advanceTimersByTimeAsync(400);
  const before = photo.mock.calls.length;
  pointer('pointerdown');
  window.dispatchEvent(new MouseEvent('pointermove', { clientX: 40, clientY: 50 }));
  await vi.advanceTimersByTimeAsync(PHOTO_PAUSE_MS * 4);
  expect(photo).toHaveBeenCalledTimes(before);
  // Meanwhile the finger is painted many times a second.
  expect(context.arc.mock.calls.length).toBeGreaterThan(20);
  pointer('pointerup');
  await vi.advanceTimersByTimeAsync(400);
  expect(photo).toHaveBeenCalledTimes(before + 1);
  stop();
});

it('ends after a lost connection, repeated failures or the time limit', async () => {
  await start();
  listeners.get('disconnected')?.();
  expect(ended).toHaveBeenCalledTimes(1);
  await start();
  photo.mockRejectedValue(new Error('broken'));
  await vi.advanceTimersByTimeAsync(PHOTO_PAUSE_MS * 5);
  expect(ended).toHaveBeenCalledTimes(2);
  photo.mockImplementation(async () => document.createElement('canvas'));
  await start();
  await vi.advanceTimersByTimeAsync(PHOTO_LIMIT_MS);
  expect(ended).toHaveBeenCalledTimes(3);
});

it('leaves nothing running when the server refuses the track', async () => {
  localParticipant.publishTrack.mockRejectedValue(new Error('not allowed'));
  await expect(start()).rejects.toThrow('not allowed');
  expect(track.stop).toHaveBeenCalled();
  expect(ended).not.toHaveBeenCalled();
});
