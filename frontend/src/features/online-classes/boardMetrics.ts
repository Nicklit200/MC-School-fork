/**
 * Measurements of the board on this device: how long a document takes to
 * appear, how smooth gestures are, and how the connection behaved. Collecting
 * is a few assignments; the frame sampler only runs while the panel is on.
 */
export interface BoardMetrics {
  /** Where the first picture of a page came from. */
  pageSource?: 'server' | 'device';
  pagesInfoMs?: number;
  pdfDownloadMs?: number;
  pdfOpenMs?: number;
  /** From the start of loading a document to its first visible page. */
  firstPageMs?: number;
  /** ...and to that page at its sharp level. */
  sharpPageMs?: number;
  /** Last two-finger or drag gesture. */
  gestureFps?: number;
  gestureWorstFrameMs?: number;
  /** Longest frame within 0.7 s after the fingers were lifted. */
  releaseWorstFrameMs?: number;
  /** Connection incidents seen by this device, by category. */
  incidents: Record<string, number>;
}

const ENABLED_KEY = 'mc.board.metrics';
let state: BoardMetrics = { incidents: {} };
let documentStart: number | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(listener => listener());

export const boardMetrics = {
  get: () => state,
  subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
  set: (patch: Partial<BoardMetrics>) => { state = { ...state, ...patch }; emit(); },
  documentStarted: (at: number) => {
    documentStart = at;
    state = { incidents: state.incidents, gestureFps: state.gestureFps, gestureWorstFrameMs: state.gestureWorstFrameMs, releaseWorstFrameMs: state.releaseWorstFrameMs };
    emit();
  },
  /** A page became visible; `sharp` when it is the level the screen asked for. */
  pageShown: (sharp: boolean) => {
    if (documentStart === null) return;
    const elapsed = performance.now() - documentStart;
    const next = { ...state };
    if (next.firstPageMs === undefined) next.firstPageMs = elapsed;
    if (sharp && next.sharpPageMs === undefined) next.sharpPageMs = elapsed;
    if (next.firstPageMs === state.firstPageMs && next.sharpPageMs === state.sharpPageMs) return;
    state = next;
    emit();
  },
  incident: (category: string) => {
    state = { ...state, incidents: { ...state.incidents, [category]: (state.incidents[category] ?? 0) + 1 } };
    emit();
  },
  enabled: (): boolean => {
    try { return localStorage.getItem(ENABLED_KEY) === '1'; } catch { return false; }
  },
  setEnabled: (on: boolean) => {
    try { if (on) localStorage.setItem(ENABLED_KEY, '1'); else localStorage.removeItem(ENABLED_KEY); } catch { /* private mode */ }
    emit();
  },
};

const RELEASE_WINDOW_MS = 700;

/** Summarises frame gaps of one gesture. Pure, so it can be tested. */
export function summariseFrames(gaps: readonly number[]): { fps: number; worst: number } | null {
  if (gaps.length < 3) return null;
  const total = gaps.reduce((sum, gap) => sum + gap, 0);
  return { fps: Math.round(1000 * gaps.length / total), worst: Math.round(Math.max(...gaps)) };
}

/**
 * Samples frames while fingers (or a pressed pointer) are on the screen and for
 * a short while after they lift. Returns a function that stops it.
 */
export function watchGestureFrames(target: Window = window): () => void {
  let down = 0, frame = 0, last = 0, releasedAt = 0, sampling = false;
  let gaps: number[] = [], after: number[] = [];
  const finish = () => {
    sampling = false;
    const summary = summariseFrames(gaps);
    if (summary) boardMetrics.set({ gestureFps: summary.fps, gestureWorstFrameMs: summary.worst,
      releaseWorstFrameMs: after.length ? Math.round(Math.max(...after)) : 0 });
  };
  const tick = (now: number) => {
    const gap = now - last;
    last = now;
    if (down > 0) gaps.push(gap);
    else if (now - releasedAt <= RELEASE_WINDOW_MS + gap) after.push(gap);
    if (down === 0 && now - releasedAt > RELEASE_WINDOW_MS) { finish(); return; }
    frame = target.requestAnimationFrame(tick);
  };
  const press = (count: number) => {
    const before = down;
    down = Math.max(0, count);
    if (down > 0 && before === 0) {
      if (!sampling) { gaps = []; after = []; sampling = true; last = performance.now(); frame = target.requestAnimationFrame(tick); }
      else { gaps = []; after = []; }
    }
    if (down === 0 && before > 0) releasedAt = performance.now();
  };
  const touch = (event: TouchEvent) => press(event.touches.length);
  const mouseDown = (event: PointerEvent) => { if (event.pointerType === 'mouse') press(1); };
  const mouseUp = (event: PointerEvent) => { if (event.pointerType === 'mouse') press(0); };
  const options = { capture: true, passive: true } as const;
  target.addEventListener('touchstart', touch, options);
  target.addEventListener('touchend', touch, options);
  target.addEventListener('touchcancel', touch, options);
  target.addEventListener('pointerdown', mouseDown, options);
  target.addEventListener('pointerup', mouseUp, options);
  return () => {
    target.cancelAnimationFrame(frame);
    target.removeEventListener('touchstart', touch, options);
    target.removeEventListener('touchend', touch, options);
    target.removeEventListener('touchcancel', touch, options);
    target.removeEventListener('pointerdown', mouseDown, options);
    target.removeEventListener('pointerup', mouseUp, options);
  };
}
