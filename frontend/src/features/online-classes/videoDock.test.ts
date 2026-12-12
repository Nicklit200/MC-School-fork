import { beforeEach, describe, expect, it } from 'vitest';
import { nearestDock, nextDock, rememberVideoDock, rememberVideosOpen, storedVideoDock, videosOpenOnEntry } from './videoDock';

describe('video dock', () => {
  beforeEach(() => window.localStorage.clear());

  it('shows cameras on entry until the person hides them', () => {
    expect(videosOpenOnEntry()).toBe(true);
    rememberVideosOpen(false);
    expect(videosOpenOnEntry()).toBe(false);
    rememberVideosOpen(true);
    expect(videosOpenOnEntry()).toBe(true);
  });

  it('remembers the corner and ignores a damaged value', () => {
    expect(storedVideoDock()).toBe('top-right');
    rememberVideoDock('bottom-left');
    expect(storedVideoDock()).toBe('bottom-left');
    window.localStorage.setItem('mc.lesson.videoDock', 'middle');
    expect(storedVideoDock()).toBe('top-right');
  });

  it('picks the corner nearest to where the cameras were dropped', () => {
    const stage = { left: 0, top: 50, width: 1000, height: 600 };
    expect(nearestDock({ x: 100, y: 100 }, stage)).toBe('top-left');
    expect(nearestDock({ x: 900, y: 100 }, stage)).toBe('top-right');
    expect(nearestDock({ x: 100, y: 600 }, stage)).toBe('bottom-left');
    expect(nearestDock({ x: 900, y: 600 }, stage)).toBe('bottom-right');
  });

  it('a press on the handle walks through all four corners', () => {
    expect([1, 2, 3, 4].reduce((dock) => nextDock(dock), storedVideoDock())).toBe('top-right');
  });
});

describe('camera size', () => {
  it('keeps the cameras between the smallest size and half the stage', async () => {
    const { clampVideoWidth } = await import('./videoDock');
    expect(clampVideoWidth(40, 1200)).toBe(112);
    expect(clampVideoWidth(300, 1200)).toBe(300);
    expect(clampVideoWidth(900, 1200)).toBe(520);
    expect(clampVideoWidth(900, 700)).toBe(350);
  });
  it('remembers the chosen size and ignores a damaged value', async () => {
    const { rememberVideoWidth, storedVideoWidth } = await import('./videoDock');
    window.localStorage.removeItem('mc.lesson.videoWidth');
    expect(storedVideoWidth()).toBeNull();
    rememberVideoWidth(280.4);
    expect(storedVideoWidth()).toBe(280);
    window.localStorage.setItem('mc.lesson.videoWidth', 'wide');
    expect(storedVideoWidth()).toBeNull();
  });
});
