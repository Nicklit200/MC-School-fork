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
