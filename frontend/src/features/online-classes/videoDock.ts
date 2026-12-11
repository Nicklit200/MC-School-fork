/**
 * Where the floating camera column sits, and whether it is shown on entry.
 * Remembered per browser: a teacher who moved the cameras off the waiting
 * room or the chat finds them there in the next lesson too.
 */
export type VideoDock = 'top-right' | 'bottom-right' | 'bottom-left' | 'top-left';

export const VIDEO_DOCKS: readonly VideoDock[] = ['top-right', 'bottom-right', 'bottom-left', 'top-left'];
const DOCK_KEY = 'mc.lesson.videoDock';
const OPEN_KEY = 'mc.lesson.videosOpen';

function read(key: string): string | null {
  try { return window.localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string) {
  try { window.localStorage.setItem(key, value); } catch { /* private mode: the choice lasts for this lesson */ }
}

export function storedVideoDock(): VideoDock {
  const value = read(DOCK_KEY);
  return VIDEO_DOCKS.includes(value as VideoDock) ? value as VideoDock : 'top-right';
}
export function rememberVideoDock(dock: VideoDock) { write(DOCK_KEY, dock); }

/** Cameras are shown on entry unless this person hid them last time. */
export function videosOpenOnEntry(): boolean {
  return read(OPEN_KEY) !== '0';
}
export function rememberVideosOpen(open: boolean) { write(OPEN_KEY, open ? '1' : '0'); }

/** The corner nearest to a point of the stage. */
export function nearestDock(point: { x: number; y: number }, stage: { left: number; top: number; width: number; height: number }): VideoDock {
  const right = point.x >= stage.left + stage.width / 2;
  const bottom = point.y >= stage.top + stage.height / 2;
  return `${bottom ? 'bottom' : 'top'}-${right ? 'right' : 'left'}` as VideoDock;
}

export function nextDock(dock: VideoDock): VideoDock {
  return VIDEO_DOCKS[(VIDEO_DOCKS.indexOf(dock) + 1) % VIDEO_DOCKS.length];
}
