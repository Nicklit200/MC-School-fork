import { describe, expect, it, vi } from 'vitest';
import { LIVE_BACKGROUND_FRAME_CALLBACK_TIMEOUT_MS, scheduleLiveBackgroundRedraw } from './liveBackgroundRedraw';

function fakeWindow() {
  let now = 1000;
  let id = 0;
  const frames = new Map<number, FrameRequestCallback>();
  const win = {
    performance: { now: () => now },
    requestAnimationFrame: vi.fn((callback: FrameRequestCallback) => { frames.set(++id, callback); return id; }),
    cancelAnimationFrame: vi.fn((handle: number) => { frames.delete(handle); }),
  } as unknown as Window;
  return {
    win,
    refresh(ms = 1000 / 120) {
      now += ms;
      const due = [...frames.values()]; frames.clear();
      due.forEach(callback => callback(now));
    },
    pending: () => frames.size,
  };
}

function playingVideo(withFrameCallbacks: boolean) {
  const video = document.createElement('video');
  Object.defineProperty(video, 'readyState', { value: 4 });
  Object.defineProperty(video, 'paused', { value: false });
  const callbacks: (() => void)[] = [];
  if (withFrameCallbacks) {
    Object.assign(video, {
      requestVideoFrameCallback: vi.fn((callback: () => void) => { callbacks.push(callback); return callbacks.length; }),
      cancelVideoFrameCallback: vi.fn(),
    });
  }
  return { video, deliverFrame: () => callbacks.at(-1)?.() };
}

describe('scheduleLiveBackgroundRedraw', () => {
  it('paints at most 30 times per second on a 120 Hz display when no frame callbacks exist', () => {
    const { win, refresh } = fakeWindow();
    const redraw = vi.fn();
    const stop = scheduleLiveBackgroundRedraw(document.createElement('canvas'), redraw, win);
    for (let i = 0; i < 120; i++) refresh();
    // One immediate paint plus about 30 for one second of display refreshes.
    expect(redraw.mock.calls.length).toBeGreaterThanOrEqual(29);
    expect(redraw.mock.calls.length).toBeLessThanOrEqual(32);
    stop();
  });

  it('follows the camera frames of a video instead of the display refresh rate', () => {
    const { win, refresh } = fakeWindow();
    const { video, deliverFrame } = playingVideo(true);
    const redraw = vi.fn();
    const stop = scheduleLiveBackgroundRedraw(video, redraw, win);
    expect(redraw).toHaveBeenCalledTimes(1);
    for (let frame = 0; frame < 20; frame++) {
      deliverFrame();
      for (let i = 0; i < 6; i++) refresh();
    }
    expect(redraw).toHaveBeenCalledTimes(21);
    stop();
    deliverFrame();
    expect(redraw).toHaveBeenCalledTimes(21);
  });

  it('falls back to the capped timer when a playing hidden video never reports a frame', () => {
    const { win, refresh } = fakeWindow();
    const { video } = playingVideo(true);
    const redraw = vi.fn();
    const stop = scheduleLiveBackgroundRedraw(video, redraw, win);
    for (let elapsed = 0; elapsed < LIVE_BACKGROUND_FRAME_CALLBACK_TIMEOUT_MS; elapsed += 50) refresh(50);
    redraw.mockClear();
    for (let i = 0; i < 60; i++) refresh(1000 / 60);
    expect(redraw.mock.calls.length).toBeGreaterThanOrEqual(25);
    expect(redraw.mock.calls.length).toBeLessThanOrEqual(31);
    stop();
  });

  it('releases every scheduled callback when stopped', () => {
    const { win, refresh, pending } = fakeWindow();
    const redraw = vi.fn();
    const stop = scheduleLiveBackgroundRedraw(document.createElement('canvas'), redraw, win);
    refresh();
    stop();
    expect(pending()).toBe(0);
    redraw.mockClear();
    refresh();
    expect(redraw).not.toHaveBeenCalled();
  });
});
