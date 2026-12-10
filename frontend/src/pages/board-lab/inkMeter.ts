import type { InkProbeSink } from '../../features/online-classes/ink/inkProbe';

export type InkDevice = 'pen' | 'touch' | 'mouse';
export type InkFamily = 'pointer' | 'touch';
/** Where the input times of a line came from: the events' own stamps, the listener's clock, or both. */
export type InkClock = 'event' | 'listener' | 'mixed';

/** The part of a Konva layer the meter touches. Structural, so tests need no canvas. */
export interface DrawLayer {
  on(event: string, handler: () => void): unknown;
  off(event: string): unknown;
  /** How react-konva asks for a redraw after a commit. Wrapped while the meter runs. */
  batchDraw?: (...parameters: unknown[]) => unknown;
  getHitCanvas?: () => unknown;
}
export interface DrawStage {
  getLayers(): DrawLayer[];
  container?: () => Element | null;
  scaleX?: () => number;
}

export interface Capabilities {
  coalesced: boolean;
  predicted: boolean;
  rawUpdate: boolean;
  dpr: number;
  screen: [number, number];
  userAgent: string;
  maxTouchPoints: number;
}

/** What the sandbox page knows about how a line is being written. */
export interface PageConditions {
  /** Generated lines the board was opened with ("Исписать страницу"). */
  seeded: number;
  /** The instrument panel was open, which makes the board smaller. */
  panel: boolean;
  /** The "Новая доска" switch. */
  preview: boolean;
  /** The toolbar's stylus or finger mode; null when it could not be read. */
  inputMode: string | null;
  /** Window size in CSS pixels; unlike the screen size it follows rotation. */
  window: [number, number];
}

export interface StrokeConditions extends PageConditions {
  /** Counts the boards of the session: "Очистить", a fill or a new document starts the next one. */
  board: number;
  /** Lines written on that board before this one. */
  written: number;
  /** CSS width of the page under the pen; it grows with zoom. */
  pageWidth: number | null;
  /** Scale of the Konva stage under the pen. */
  stageScale: number | null;
}

export interface InkMeterEnv {
  /** The board area; only input inside it is measured. */
  root: () => Element | null;
  /** Every Konva stage on the page (`Konva.stages`). */
  stages: () => readonly DrawStage[];
  document?: Document;
  now?: () => number;
  requestFrame?: (callback: (time: number) => void) => number;
  cancelFrame?: (handle: number) => void;
  capabilities?: Capabilities;
  /** False for an event a script dispatched (the replay). Default: `event.isTrusted`. */
  trusted?: (event: Event) => boolean;
  /** Read once as each line starts. */
  conditions?: () => PageConditions | null;
  /** Page rasters the board holds outside the document; the sandbox page keeps track of them. */
  rasters?: () => ReadonlyArray<{ width: number; height: number }>;
  /** The drawing surface of one page. */
  surfaceSelector?: string;
}

export interface StrokeResult {
  tool: string;
  device: InkDevice | null;
  /** The event family that drove the board for this line. */
  family: InkFamily | null;
  /** The line came from script-made events (a replayed recording), not from a hand. */
  replay: boolean;
  /** The clock the accepted samples were timed on (the start of a line that has none). */
  clock: InkClock;
  ms: number;
  /** Move events of the driving family per second, first move to last; null when the line is too short for a rate. */
  raw: number | null;
  pointer: number | null;
  /** Pointer samples per second including coalesced ones; null without getCoalescedEvents. */
  coalesced: number | null;
  rawUpdate: number | null;
  touch: number | null;
  /** Samples that reached the board. The repeat of the last position at pen lift is not one. */
  offered: number;
  accepted: number;
  acceptedRate: number | null;
  /** Share of the offered samples the board dropped, 0..1. */
  dropped: number | null;
  fps: number | null;
  maxFrameGap: number | null;
  latencyMedian: number | null;
  latencyP95: number | null;
  /** Samples in the median and the 95 %, the late ones below included. */
  latencyCount: number;
  /** Of those, the samples no draw followed within a second: they count with the time they waited. */
  latencyLost: number;
  penUp: number | null;
  points: number;
  cancelled: boolean;
  /** All canvas megapixels as the line ended: on screen, page rasters and hidden ones. */
  canvasMegapixels: number | null;
  conditions: StrokeConditions | null;
}

/** Medians over the lines written under the same conditions as the last one. */
export interface SessionStats {
  /** Finished, not cancelled lines the medians are taken over. */
  strokes: number;
  /** All finished, not cancelled lines kept, whatever their conditions. */
  total: number;
  device: InkDevice | null;
  tool: string;
  replay: boolean;
  conditions: StrokeConditions | null;
  raw: number | null;
  coalesced: number | null;
  acceptedRate: number | null;
  dropped: number | null;
  fps: number | null;
  maxFrameGap: number | null;
  maxFrameGapWorst: number | null;
  /** Lines whose input times all came from event stamps; only they enter the latency medians. */
  latencyLines: number;
  latencyMedian: number | null;
  latencyP95: number | null;
  penUp: number | null;
  penUpWorst: number | null;
  points: number | null;
  canvasMegapixels: number | null;
}

export interface CanvasStats {
  /** Canvases in the document. */
  count: number;
  megapixels: number;
  /** Everything below together, at four bytes a pixel. */
  megabytes: number;
  totalMegapixels: number;
  /** Konva hit canvases: allocated next to every layer, never in the document. */
  hidden: number;
  hiddenMegapixels: number;
  /** Rendered pages the board draws from; they are never in the document either. */
  rasters: number;
  rasterMegapixels: number;
}

export interface InkMeterSnapshot {
  /** Lines started since the last reset, including those past the kept history. */
  strokes: number;
  drawing: boolean;
  last: StrokeResult | null;
  session: SessionStats | null;
  /** Animation frames per second while nothing is drawn. Safari may cap it below the screen's rate. */
  refreshHz: number | null;
  penUpLast: number | null;
  penUpWorst: number | null;
  canvases: CanvasStats;
  capabilities: Capabilities;
  /** Over the kept lines: 'event' only when every one of them was timed by event stamps. */
  clock: InkClock | null;
  /** 'request': a sample is credited to the draw its layer was asked for after it. 'plain': to the next draw. */
  drawProbe: 'request' | 'plain';
  layers: number;
}

const DRAW_EVENT = 'draw.inkMeter';
const POINTER_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const;
const TOUCH_EVENTS = ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const;
const LIFT_EVENTS = new Set(['pointerup', 'pointercancel', 'touchend', 'touchcancel']);
const START_EVENTS = new Set(['pointerdown', 'touchstart']);
const LISTEN = { capture: true, passive: true } as const;

export const HISTORY_LIMIT = 500;
export const PEN_UP_WINDOW_MS = 600;
/** A longer gap between two frames is the page having been in the background, not a slow frame. */
export const FRAME_GAP_LIMIT_MS = 5000;
const RESCAN_MS = 1000;
/** The board handles an event within the dispatch the listeners saw; anything older is not that event. */
const FRESH_EVENT_MS = 100;
const LOST_SAMPLE_MS = 1000;
const MIN_RATE_MS = 100;
const MAX_LATENCIES = 4096;
const IDLE_FRAMES = 64;
const NO_LATENCIES: number[] = [];

/**
 * Event time stamps and performance.now() share a clock in current browsers.
 * Where they do not (epoch or uptime based stamps), the listener's reading stands in.
 */
export function inputTime(stamp: number, now: number): number {
  return stamp > 0 && stamp <= now + 4 && now - stamp < 2000 ? stamp : now;
}

export function median(values: readonly number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Nearest-rank percentile, `share` in 0..1. */
export function percentile(values: readonly number[], share: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(share * sorted.length) - 1))];
}

/** Events per second between the first and the last of `count` events. */
function spanRate(count: number, first: number, last: number): number | null {
  return count >= 2 && last - first >= MIN_RATE_MS ? (count - 1) / (last - first) * 1000 : null;
}

export function readCapabilities(view: Window = window): Capabilities {
  const prototype = (view as unknown as { PointerEvent?: { prototype: object } }).PointerEvent?.prototype;
  return {
    coalesced: Boolean(prototype && 'getCoalescedEvents' in prototype),
    predicted: Boolean(prototype && 'getPredictedEvents' in prototype),
    rawUpdate: 'onpointerrawupdate' in view,
    dpr: view.devicePixelRatio || 1,
    screen: [view.screen?.width ?? 0, view.screen?.height ?? 0],
    userAgent: view.navigator.userAgent,
    maxTouchPoints: view.navigator.maxTouchPoints ?? 0,
  };
}

interface Stroke {
  tool: string;
  device: InkDevice | null;
  family: InkFamily | null;
  replay: boolean;
  /** Accepted samples timed by an event stamp, and those the listener's clock stood in for. */
  stamped: number;
  unstamped: number;
  startStamped: boolean;
  startedAt: number;
  endedAt: number;
  liftedAt: number;
  pointerMoves: number;
  pointerFirst: number;
  pointerLast: number;
  coalesced: number;
  rawUpdates: number;
  touchMoves: number;
  touchFirst: number;
  touchLast: number;
  offered: number;
  accepted: number;
  acceptedFirst: number;
  acceptedLast: number;
  frames: number;
  firstFrame: number;
  lastFrame: number;
  maxGap: number;
  latencies: number[];
  latencyMedian: number | null;
  latencyP95: number | null;
  latencyCount: number;
  lost: number;
  points: number;
  cancelled: boolean;
  penUp: number | null;
  penUpUntil: number;
  megapixels: number | null;
  conditions: StrokeConditions | null;
  sealed: boolean;
}

interface Watched {
  layer: DrawLayer;
  handler: () => void;
  /** The wrapper standing in for the layer's batchDraw, with what it replaced; null when it could not be wrapped. */
  request: ((...parameters: unknown[]) => unknown) | null;
  shadowed: ((...parameters: unknown[]) => unknown) | null;
  /** Samples before this number were accepted before the layer was last asked to redraw. */
  asked: number;
}

interface Summary {
  session: SessionStats | null;
  clock: InkClock | null;
}

/**
 * Measures handwriting on the sandbox board from the outside: passive capture
 * listeners for the raw input, the board's probe calls for what it kept, a
 * frame loop, and Konva's layer `draw` events for when ink reached the canvas.
 *
 * <p>Latency needs care. React commits a pointer or touch move in a task after
 * the event, and the browser may run the frame callbacks in between, so the
 * draw right after a sample can be an older one that does not hold it yet.
 * What ties a draw to a sample is the redraw request in between: react-konva
 * calls the layer's `batchDraw` when it commits, so a sample is shown by the
 * first draw of a layer that was asked to redraw after the board accepted it.
 * The meter wraps `batchDraw` on each layer to see those requests, and puts
 * the layer back as it was when it stops.
 *
 * <p>The latency starts at the event's own time stamp, which includes the wait
 * in the browser's input queue. Two kinds of line do not have that: a replayed
 * recording (script-made events are stamped as they are dispatched) and a line
 * whose stamps were unusable, so that the listener's clock stood in. Both are
 * marked, and the session medians never mix them with hand-written lines.
 */
export class InkMeter implements InkProbeSink {
  private readonly root: () => Element | null;
  private readonly stages: () => readonly DrawStage[];
  private readonly document: Document;
  private readonly now: () => number;
  private readonly requestFrame: (callback: (time: number) => void) => number;
  private readonly cancelFrame: (handle: number) => void;
  private readonly capabilities: Capabilities;
  private readonly trusted: (event: Event) => boolean;
  private readonly pageConditions: (() => PageConditions | null) | null;
  private readonly rasters: (() => ReadonlyArray<{ width: number; height: number }>) | null;
  private readonly surfaceSelector: string;

  private running = false;
  private frameHandle = 0;
  private lastFrame = -1;
  private lastScan = Number.NEGATIVE_INFINITY;
  private readonly idle = new Float32Array(IDLE_FRAMES);
  private idleCount = 0;

  // The input event being dispatched, as the capture listeners last saw it.
  private eventTime = 0;
  private eventSeen = Number.NEGATIVE_INFINITY;
  private eventDevice: InkDevice | null = null;
  private eventFamily: InkFamily | null = null;
  private eventStamped = false;
  private eventLift = false;
  private eventTrusted = true;
  /** Where the last contact went down: the page under the pen is read from it. */
  private downTarget: EventTarget | null = null;

  private live: Stroke | null = null;
  private closing: Stroke[] = [];
  private history: Stroke[] = [];
  private total = 0;
  private board = 1;
  private written = 0;
  private penUpLast: number | null = null;
  private penUpWorst: number | null = null;
  private version = 0;
  private summaryVersion = -1;
  private summaryCache: Summary = { session: null, clock: null };

  private watched: Watched[] = [];
  // Accepted samples waiting for the draw that shows them, oldest first.
  private pendingTimes: number[] = [];
  private pendingOwners: Stroke[] = [];
  private pendingHead = 0;
  private headSeq = 0;
  private nextSeq = 0;

  constructor(env: InkMeterEnv) {
    this.root = env.root;
    this.stages = env.stages;
    this.document = env.document ?? document;
    this.now = env.now ?? (() => performance.now());
    this.requestFrame = env.requestFrame ?? (callback => window.requestAnimationFrame(callback));
    this.cancelFrame = env.cancelFrame ?? (handle => window.cancelAnimationFrame(handle));
    this.capabilities = env.capabilities ?? readCapabilities();
    this.trusted = env.trusted ?? (event => event.isTrusted);
    this.pageConditions = env.conditions ?? null;
    this.rasters = env.rasters ?? null;
    this.surfaceSelector = env.surfaceSelector ?? '.whiteboard__surface';
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    for (const type of POINTER_EVENTS) this.document.addEventListener(type, this.onPointer, LISTEN);
    if (this.capabilities.rawUpdate) this.document.addEventListener('pointerrawupdate', this.onPointer, LISTEN);
    for (const type of TOUCH_EVENTS) this.document.addEventListener(type, this.onTouch, LISTEN);
    this.document.addEventListener('visibilitychange', this.onVisibility);
    this.lastFrame = -1;
    this.scan(this.now());
    this.frameHandle = this.requestFrame(this.onFrame);
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    this.cancelFrame(this.frameHandle);
    for (const type of POINTER_EVENTS) this.document.removeEventListener(type, this.onPointer, LISTEN);
    this.document.removeEventListener('pointerrawupdate', this.onPointer, LISTEN);
    for (const type of TOUCH_EVENTS) this.document.removeEventListener(type, this.onTouch, LISTEN);
    this.document.removeEventListener('visibilitychange', this.onVisibility);
    for (const watched of this.watched) this.unwatch(watched);
    this.watched = [];
    this.clearPending();
    this.sealClosing();
    this.downTarget = null;
  }

  /** Forgets the session's lines. The line being drawn, if any, is dropped too. */
  reset(): void {
    this.live = null;
    this.closing = [];
    this.history = [];
    this.total = 0;
    this.written = 0;
    this.penUpLast = this.penUpWorst = null;
    this.clearPending();
    this.version += 1;
  }

  /**
   * The page replaced the board (cleared, filled, another document). The lines
   * measured so far stay, but lines on the new board are another condition,
   * and a line that was being drawn went away with the old board.
   */
  boardChanged(): void {
    this.live = null;
    this.clearPending();
    this.sealClosing();
    this.board += 1;
    this.written = 0;
    this.version += 1;
  }

  strokeStart(tool: string): void {
    try {
      const now = this.now();
      // A start with no end in between: the board lost that line.
      if (this.live) this.finish(this.live, 0, now, now);
      const fresh = now - this.eventSeen < FRESH_EVENT_MS;
      const stroke: Stroke = {
        tool, device: fresh ? this.eventDevice : null, family: fresh ? this.eventFamily : null,
        replay: fresh && !this.eventTrusted, stamped: 0, unstamped: 0, startStamped: fresh && this.eventStamped,
        startedAt: fresh ? this.eventTime : now, endedAt: 0, liftedAt: 0,
        pointerMoves: 0, pointerFirst: 0, pointerLast: 0, coalesced: 0, rawUpdates: 0,
        touchMoves: 0, touchFirst: 0, touchLast: 0,
        offered: 0, accepted: 0, acceptedFirst: 0, acceptedLast: 0,
        frames: 0, firstFrame: 0, lastFrame: 0, maxGap: 0,
        latencies: [], latencyMedian: null, latencyP95: null, latencyCount: 0, lost: 0,
        points: 0, cancelled: false, penUp: null, penUpUntil: 0, megapixels: null,
        conditions: null, sealed: false,
      };
      this.live = stroke;
      this.total += 1;
      // The page under the pen may have mounted since the last scan.
      this.scan(now);
      stroke.conditions = this.readConditions(fresh ? this.downTarget : null);
    } catch { /* A broken measurement must never reach the board. */ }
  }

  sample(accepted: boolean): void {
    try {
      const stroke = this.live;
      if (!stroke) return;
      const now = this.now();
      const fresh = now - this.eventSeen < FRESH_EVENT_MS;
      // As the pen lifts the board samples its last position once more. That is
      // no input of its own, so its rejection is not a dropped sample.
      if (!accepted && fresh && this.eventLift) return;
      stroke.offered += 1;
      if (!accepted) return;
      const time = fresh ? this.eventTime : now;
      if (stroke.accepted === 0) stroke.acceptedFirst = time;
      stroke.acceptedLast = time;
      stroke.accepted += 1;
      if (fresh && this.eventStamped) stroke.stamped += 1; else stroke.unstamped += 1;
      this.nextSeq += 1;
      this.pendingTimes.push(time);
      this.pendingOwners.push(stroke);
    } catch { /* see strokeStart */ }
  }

  strokeEnd(points: number): void {
    try {
      const stroke = this.live;
      if (!stroke) return;
      const now = this.now();
      this.finish(stroke, points, now - this.eventSeen < FRESH_EVENT_MS ? this.eventTime : now, now);
    } catch { /* see strokeStart */ }
  }

  snapshot(): InkMeterSnapshot {
    const last = this.history[this.history.length - 1];
    const summary = this.summary();
    return {
      strokes: this.total,
      drawing: this.live !== null,
      last: last ? this.resultOf(last) : null,
      session: summary.session,
      refreshHz: this.refreshRate(),
      penUpLast: this.penUpLast,
      penUpWorst: this.penUpWorst,
      canvases: this.canvases(),
      capabilities: this.capabilities,
      clock: summary.clock,
      drawProbe: this.watched.every(watched => watched.request !== null) ? 'request' : 'plain',
      layers: this.watched.length,
    };
  }

  /** The kept lines of the session, oldest first (at most HISTORY_LIMIT). */
  results(): StrokeResult[] {
    return this.history.map(stroke => this.resultOf(stroke));
  }

  private readonly onPointer = (event: Event): void => {
    try {
      const pointer = event as PointerEvent;
      if (!this.inside(pointer.target)) return;
      const device: InkDevice = pointer.pointerType === 'pen' ? 'pen' : pointer.pointerType === 'touch' ? 'touch' : 'mouse';
      const live = this.live;
      if (pointer.type === 'pointerrawupdate') {
        if (live && live.device === device) live.rawUpdates += 1;
        return;
      }
      this.noteEvent(pointer, device, 'pointer');
      if (pointer.type !== 'pointermove' || !live || live.device !== device) return;
      if (live.pointerMoves === 0) live.pointerFirst = this.eventTime;
      live.pointerLast = this.eventTime;
      live.pointerMoves += 1;
      if (this.capabilities.coalesced) {
        const count = pointer.getCoalescedEvents().length;
        // Browsers may hand back an empty list; the event itself is still one sample.
        live.coalesced += count > 0 ? count : 1;
      }
    } catch { /* see strokeStart */ }
  };

  private readonly onTouch = (event: Event): void => {
    try {
      const touch = event as TouchEvent;
      if (!this.inside(touch.target)) return;
      const changed = touch.changedTouches;
      let device: InkDevice = 'touch';
      for (let index = 0; index < changed.length; index += 1) {
        if ((changed[index] as Touch & { touchType?: string }).touchType === 'stylus') { device = 'pen'; break; }
      }
      this.noteEvent(touch, device, 'touch');
      const live = this.live;
      if (touch.type !== 'touchmove' || !live || live.device !== device) return;
      if (live.touchMoves === 0) live.touchFirst = this.eventTime;
      live.touchLast = this.eventTime;
      live.touchMoves += 1;
    } catch { /* see strokeStart */ }
  };

  private readonly onFrame = (time: number): void => {
    if (!this.running) return;
    this.frameHandle = this.requestFrame(this.onFrame);
    try { this.frame(time); } catch { /* see strokeStart */ }
  };

  /** A page in the background gets no frames: what follows is no pause of the board. */
  private readonly onVisibility = (): void => {
    try {
      if (this.document.visibilityState !== 'hidden') return;
      this.sealClosing();
      this.lastFrame = -1;
    } catch { /* see strokeStart */ }
  };

  private inside(target: EventTarget | null): boolean {
    const root = this.root();
    return root !== null && target instanceof Node && root.contains(target);
  }

  private noteEvent(event: Event, device: InkDevice, family: InkFamily): void {
    const now = this.now();
    const time = inputTime(event.timeStamp, now);
    this.eventStamped = time === event.timeStamp;
    this.eventTime = time;
    this.eventSeen = now;
    this.eventDevice = device;
    this.eventFamily = family;
    this.eventLift = LIFT_EVENTS.has(event.type);
    this.eventTrusted = this.trusted(event);
    if (START_EVENTS.has(event.type)) this.downTarget = event.target;
  }

  /** One layout read as a line starts, none while it is drawn. */
  private readConditions(target: EventTarget | null): StrokeConditions | null {
    let page: PageConditions | null = null;
    try { page = this.pageConditions?.() ?? null; } catch { /* the line is measured without them */ }
    if (!page) return null;
    let pageWidth: number | null = null, stageScale: number | null = null;
    try {
      const surface = target instanceof Element ? target.closest(this.surfaceSelector) : null;
      if (surface) {
        const width = surface.getBoundingClientRect().width;
        if (width > 0) pageWidth = width;
        for (const stage of this.stages()) {
          const container = stage.container?.();
          if (!container || !surface.contains(container)) continue;
          const scale = stage.scaleX?.();
          if (typeof scale === 'number' && Number.isFinite(scale)) stageScale = scale;
          break;
        }
      }
    } catch { /* same */ }
    return { ...page, board: this.board, written: this.written, pageWidth, stageScale };
  }

  private finish(stroke: Stroke, points: number, endedAt: number, now: number): void {
    this.live = null;
    stroke.endedAt = Math.max(stroke.startedAt, endedAt);
    // The lift is when the pen left, not when a busy page got round to the event.
    stroke.liftedAt = Math.min(now, stroke.endedAt);
    stroke.points = points;
    stroke.cancelled = points === 0;
    stroke.megapixels = this.pixels().total / 1e6;
    this.history.push(stroke);
    if (this.history.length > HISTORY_LIMIT) this.history.shift();
    this.version += 1;
    if (stroke.cancelled) { this.seal(stroke); return; }
    this.written += 1;
    stroke.penUpUntil = now + PEN_UP_WINDOW_MS;
    this.closing.push(stroke);
  }

  private seal(stroke: Stroke): void {
    if (stroke.sealed) return;
    // Whatever still waits for a draw this long after the line will not get one.
    const now = this.now();
    for (let index = this.pendingHead; index < this.pendingOwners.length; index += 1) {
      if (this.pendingOwners[index] === stroke) this.late(stroke, now - this.pendingTimes[index]);
    }
    stroke.latencyMedian = median(stroke.latencies);
    stroke.latencyP95 = percentile(stroke.latencies, 0.95);
    stroke.latencyCount = stroke.latencies.length;
    stroke.latencies = NO_LATENCIES;
    stroke.sealed = true;
    if (stroke.penUp !== null) {
      this.penUpLast = stroke.penUp;
      this.penUpWorst = this.penUpWorst === null ? stroke.penUp : Math.max(this.penUpWorst, stroke.penUp);
    }
    this.version += 1;
  }

  private sealClosing(): void {
    for (const stroke of this.closing) this.seal(stroke);
    this.closing = [];
  }

  /** A sample no draw followed in time stays in the statistics with the time it waited, so a stall can only raise them. */
  private late(stroke: Stroke, waited: number): void {
    stroke.lost += 1;
    if (stroke.latencies.length < MAX_LATENCIES) stroke.latencies.push(Math.max(0, waited));
  }

  private frame(time: number): void {
    const previous = this.lastFrame;
    this.lastFrame = time;
    if (time - this.lastScan >= RESCAN_MS) this.scan(time);
    if (previous < 0) return;
    const gap = time - previous;
    if (gap > FRAME_GAP_LIMIT_MS) {
      // The page was not shown (another app, a locked screen): nothing to measure.
      this.sealClosing();
      this.expire(time);
      return;
    }
    const live = this.live;
    if (live) {
      if (live.frames === 0) live.firstFrame = time;
      else if (gap > live.maxGap) live.maxGap = gap;
      live.frames += 1;
      live.lastFrame = time;
    }
    if (this.closing.length) {
      for (let index = this.closing.length - 1; index >= 0; index -= 1) {
        const stroke = this.closing[index];
        // Only the part of a frame that lies after the pen left the board counts.
        const pause = time - Math.max(previous, stroke.liftedAt);
        if (stroke.penUp === null || pause > stroke.penUp) stroke.penUp = pause;
        if (time >= stroke.penUpUntil) { this.closing.splice(index, 1); this.seal(stroke); }
      }
    } else if (!live && gap < 1000) {
      this.idle[this.idleCount % IDLE_FRAMES] = gap;
      this.idleCount += 1;
    }
    this.expire(time);
  }

  /** Gives up on samples that have waited too long for a draw. */
  private expire(time: number): void {
    while (this.pendingHead < this.pendingTimes.length && time - this.pendingTimes[this.pendingHead] > LOST_SAMPLE_MS) {
      const owner = this.pendingOwners[this.pendingHead];
      if (!owner.sealed) this.late(owner, time - this.pendingTimes[this.pendingHead]);
      this.advance();
    }
  }

  private scan(time: number): void {
    this.lastScan = time;
    let stages: readonly DrawStage[];
    try { stages = this.stages(); } catch { stages = []; }
    const present = new Set<DrawLayer>();
    for (const stage of stages) {
      for (const layer of stage.getLayers()) present.add(layer);
    }
    const kept: Watched[] = [];
    for (const watched of this.watched) {
      if (present.delete(watched.layer)) kept.push(watched);
      else this.unwatch(watched);
    }
    for (const layer of present) {
      const watched: Watched = { layer, handler: () => {}, request: null, shadowed: null, asked: 0 };
      watched.handler = () => this.onDraw(watched);
      layer.on(DRAW_EVENT, watched.handler);
      this.wrap(watched);
      kept.push(watched);
    }
    this.watched = kept;
  }

  private wrap(watched: Watched): void {
    const layer = watched.layer;
    const original = layer.batchDraw;
    if (typeof original !== 'function') return;
    const request = (...parameters: unknown[]): unknown => {
      watched.asked = this.nextSeq;
      return original.apply(layer, parameters);
    };
    try {
      // An own batchDraw is somebody else's wrapper and has to come back; Konva's lives on the prototype.
      watched.shadowed = Object.prototype.hasOwnProperty.call(layer, 'batchDraw') ? original : null;
      layer.batchDraw = request;
      watched.request = request;
    } catch { /* a layer that cannot be wrapped is measured the plain way */ }
  }

  private unwatch(watched: Watched): void {
    const layer = watched.layer;
    try { layer.off(DRAW_EVENT); } catch { /* the layer is already destroyed */ }
    try {
      if (watched.request && layer.batchDraw === watched.request) {
        if (watched.shadowed) layer.batchDraw = watched.shadowed; else delete layer.batchDraw;
      }
    } catch { /* same */ }
    watched.request = null;
  }

  private onDraw(watched: Watched): void {
    try {
      if (this.pendingHead === this.pendingTimes.length) return;
      // Samples accepted after the last request are not in this draw: React has yet to commit them.
      // A layer whose requests cannot be seen credits its next draw, which can be a frame early.
      this.resolveBefore(watched.request ? watched.asked : this.nextSeq, this.now());
    } catch { /* see strokeStart */ }
  }

  private resolveBefore(seqEnd: number, time: number): void {
    while (this.pendingHead < this.pendingTimes.length && this.headSeq < seqEnd) {
      const owner = this.pendingOwners[this.pendingHead];
      const latency = Math.max(0, time - this.pendingTimes[this.pendingHead]);
      if (!owner.sealed) {
        if (latency > LOST_SAMPLE_MS) this.late(owner, latency);
        else if (owner.latencies.length < MAX_LATENCIES) owner.latencies.push(latency);
      }
      this.advance();
    }
  }

  private advance(): void {
    this.pendingHead += 1;
    this.headSeq += 1;
    if (this.pendingHead === this.pendingTimes.length) {
      this.pendingTimes.length = 0;
      this.pendingOwners.length = 0;
      this.pendingHead = 0;
    }
  }

  private clearPending(): void {
    this.pendingTimes.length = 0;
    this.pendingOwners.length = 0;
    this.pendingHead = 0;
    this.headSeq = this.nextSeq;
  }

  private clockOf(stroke: Stroke): InkClock {
    if (stroke.stamped + stroke.unstamped === 0) return stroke.startStamped ? 'event' : 'listener';
    return stroke.unstamped === 0 ? 'event' : stroke.stamped === 0 ? 'listener' : 'mixed';
  }

  private resultOf(stroke: Stroke): StrokeResult {
    const ms = stroke.endedAt - stroke.startedAt;
    const pointer = spanRate(stroke.pointerMoves, stroke.pointerFirst, stroke.pointerLast);
    const touch = spanRate(stroke.touchMoves, stroke.touchFirst, stroke.touchLast);
    return {
      tool: stroke.tool, device: stroke.device, family: stroke.family, replay: stroke.replay, clock: this.clockOf(stroke), ms,
      raw: stroke.family === 'pointer' ? pointer : stroke.family === 'touch' ? touch : null,
      pointer,
      // Coalesced samples arrive in bursts, so their rate is the event rate times the samples per event.
      coalesced: this.capabilities.coalesced && pointer !== null ? pointer * stroke.coalesced / stroke.pointerMoves : null,
      rawUpdate: this.capabilities.rawUpdate && ms >= MIN_RATE_MS ? stroke.rawUpdates / ms * 1000 : null,
      touch,
      offered: stroke.offered, accepted: stroke.accepted,
      acceptedRate: spanRate(stroke.accepted, stroke.acceptedFirst, stroke.acceptedLast),
      dropped: stroke.offered > 0 ? (stroke.offered - stroke.accepted) / stroke.offered : null,
      fps: stroke.frames >= 3 && stroke.lastFrame > stroke.firstFrame
        ? (stroke.frames - 1) / (stroke.lastFrame - stroke.firstFrame) * 1000 : null,
      maxFrameGap: stroke.frames >= 2 ? stroke.maxGap : null,
      latencyMedian: stroke.sealed ? stroke.latencyMedian : median(stroke.latencies),
      latencyP95: stroke.sealed ? stroke.latencyP95 : percentile(stroke.latencies, 0.95),
      latencyCount: stroke.sealed ? stroke.latencyCount : stroke.latencies.length,
      latencyLost: stroke.lost,
      penUp: stroke.penUp, points: stroke.points, cancelled: stroke.cancelled, canvasMegapixels: stroke.megapixels,
      conditions: stroke.conditions,
    };
  }

  /** Lines are comparable when they were written the same way on the same board. */
  private signature(stroke: Stroke): string {
    const conditions = stroke.conditions;
    return [
      stroke.device, stroke.family, stroke.tool, stroke.replay,
      conditions && [
        conditions.board, conditions.seeded, conditions.panel, conditions.preview, conditions.inputMode,
        conditions.window[0], conditions.window[1],
        conditions.pageWidth === null ? null : Math.round(conditions.pageWidth),
        conditions.stageScale === null ? null : Math.round(conditions.stageScale * 100),
      ].join(':'),
    ].join('|');
  }

  private summary(): Summary {
    if (this.summaryVersion === this.version) return this.summaryCache;
    this.summaryVersion = this.version;
    const kept = this.history.filter(stroke => !stroke.cancelled);
    if (!kept.length) return this.summaryCache = { session: null, clock: null };
    const clocks = new Set(kept.map(stroke => this.clockOf(stroke)));
    const clock: InkClock | null = clocks.size > 1 ? 'mixed' : clocks.values().next().value ?? null;
    const reference = kept[kept.length - 1], key = this.signature(reference);
    const results = kept.filter(stroke => this.signature(stroke) === key).map(stroke => this.resultOf(stroke));
    const values = (pick: (result: StrokeResult) => number | null, list = results) =>
      list.map(pick).filter((value): value is number => value !== null);
    const worst = (list: number[]) => list.length ? Math.max(...list) : null;
    const gaps = values(result => result.maxFrameGap);
    const pauses = values(result => result.penUp);
    // A latency taken on the listener's clock misses the wait in the input queue.
    const stamped = results.filter(result => result.clock === 'event');
    const session: SessionStats = {
      strokes: results.length,
      total: kept.length,
      device: reference.device, tool: reference.tool, replay: reference.replay, conditions: reference.conditions,
      raw: median(values(result => result.raw)),
      coalesced: median(values(result => result.coalesced)),
      acceptedRate: median(values(result => result.acceptedRate)),
      dropped: median(values(result => result.dropped)),
      fps: median(values(result => result.fps)),
      maxFrameGap: median(gaps),
      maxFrameGapWorst: worst(gaps),
      latencyLines: stamped.length,
      latencyMedian: median(values(result => result.latencyMedian, stamped)),
      latencyP95: median(values(result => result.latencyP95, stamped)),
      penUp: median(pauses),
      penUpWorst: worst(pauses),
      points: median(values(result => result.points)),
      canvasMegapixels: median(values(result => result.canvasMegapixels)),
    };
    return this.summaryCache = { session, clock };
  }

  /**
   * Frames per second of the idle page. The mean of the usual gaps, not their
   * median: Safari reports frame times in whole milliseconds, and the median of
   * 16, 17, 17 would read 59.
   */
  private refreshRate(): number | null {
    const filled = Math.min(this.idleCount, IDLE_FRAMES);
    if (filled < 8) return null;
    const gaps = Array.from(this.idle.subarray(0, filled));
    const usual = median(gaps);
    if (!usual || usual <= 0) return null;
    let sum = 0, count = 0;
    for (const gap of gaps) {
      if (gap > usual * 0.5 && gap < usual * 1.5) { sum += gap; count += 1; }
    }
    return count && sum > 0 ? 1000 * count / sum : null;
  }

  private pixels(): { count: number; attached: number; hidden: number; hiddenPixels: number; rasters: number; rasterPixels: number; total: number } {
    const list = this.document.getElementsByTagName('canvas');
    let attached = 0;
    for (let index = 0; index < list.length; index += 1) attached += list[index].width * list[index].height;
    let hidden = 0, hiddenPixels = 0;
    for (const watched of this.watched) {
      let canvas: { width: number; height: number } | undefined;
      try { canvas = (watched.layer.getHitCanvas?.() as { _canvas?: { width: number; height: number } } | undefined)?._canvas; }
      catch { /* a destroyed layer has none */ }
      if (!canvas) continue;
      hidden += 1;
      hiddenPixels += canvas.width * canvas.height;
    }
    let rasters = 0, rasterPixels = 0;
    try {
      for (const raster of this.rasters?.() ?? []) {
        const size = raster.width * raster.height;
        if (!(size > 0)) continue;
        rasters += 1;
        rasterPixels += size;
      }
    } catch { /* counted without them */ }
    return { count: list.length, attached, hidden, hiddenPixels, rasters, rasterPixels, total: attached + hiddenPixels + rasterPixels };
  }

  private canvases(): CanvasStats {
    const pixels = this.pixels();
    return {
      count: pixels.count, megapixels: pixels.attached / 1e6,
      megabytes: pixels.total / 1e6 * 4, totalMegapixels: pixels.total / 1e6,
      hidden: pixels.hidden, hiddenMegapixels: pixels.hiddenPixels / 1e6,
      rasters: pixels.rasters, rasterMegapixels: pixels.rasterPixels / 1e6,
    };
  }
}
