import type { InkProbeSink } from '../../features/online-classes/ink/inkProbe';

export type InkDevice = 'pen' | 'touch' | 'mouse';
export type InkFamily = 'pointer' | 'touch';

/** The part of a Konva layer the meter touches. Structural, so tests need no canvas. */
export interface DrawLayer {
  on(event: string, handler: () => void): unknown;
  off(event: string): unknown;
  /** How react-konva asks for a redraw after a commit. Wrapped while the meter runs. */
  batchDraw?: (...parameters: unknown[]) => unknown;
  getHitCanvas?: () => unknown;
}
export interface DrawStage { getLayers(): DrawLayer[] }

export interface Capabilities {
  coalesced: boolean;
  predicted: boolean;
  rawUpdate: boolean;
  dpr: number;
  screen: [number, number];
  userAgent: string;
  maxTouchPoints: number;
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
}

export interface StrokeResult {
  tool: string;
  device: InkDevice | null;
  /** The event family that drove the board for this line. */
  family: InkFamily | null;
  ms: number;
  /** Move events of the driving family per second; null when the line is too short for a rate. */
  raw: number | null;
  pointer: number | null;
  /** Pointer samples per second including coalesced ones; null without getCoalescedEvents. */
  coalesced: number | null;
  rawUpdate: number | null;
  touch: number | null;
  offered: number;
  accepted: number;
  acceptedRate: number | null;
  /** Share of the offered samples the board dropped, 0..1. */
  dropped: number | null;
  fps: number | null;
  maxFrameGap: number | null;
  latencyMedian: number | null;
  latencyP95: number | null;
  latencyCount: number;
  /** Accepted samples that no draw followed within a second. */
  latencyLost: number;
  penUp: number | null;
  points: number;
  cancelled: boolean;
  /** Canvas megapixels in the document as the line ended; the panel being open makes the board smaller. */
  canvasMegapixels: number | null;
}

export interface SessionStats {
  /** Finished, not cancelled lines the medians are taken over. */
  strokes: number;
  raw: number | null;
  coalesced: number | null;
  acceptedRate: number | null;
  dropped: number | null;
  fps: number | null;
  maxFrameGap: number | null;
  maxFrameGapWorst: number | null;
  latencyMedian: number | null;
  latencyP95: number | null;
  penUp: number | null;
  penUpWorst: number | null;
  points: number | null;
  canvasMegapixels: number | null;
}

export interface CanvasStats {
  count: number;
  megapixels: number;
  megabytes: number;
  /** Konva hit canvases: allocated next to every layer, never in the document. */
  hidden: number;
  hiddenMegapixels: number;
}

export interface InkMeterSnapshot {
  /** Lines started since the last reset, including those past the kept history. */
  strokes: number;
  drawing: boolean;
  last: StrokeResult | null;
  session: SessionStats | null;
  refreshHz: number | null;
  penUpLast: number | null;
  penUpWorst: number | null;
  canvases: CanvasStats;
  capabilities: Capabilities;
  /** 'listener' when event time stamps were unusable and the listener's own clock stood in. */
  clock: 'event' | 'listener' | null;
  /** 'request': a sample is credited to the draw its layer was asked for after it. 'plain': to the next draw. */
  drawProbe: 'request' | 'plain';
  layers: number;
}

const DRAW_EVENT = 'draw.inkMeter';
const POINTER_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const;
const TOUCH_EVENTS = ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const;
const LISTEN = { capture: true, passive: true } as const;

export const HISTORY_LIMIT = 500;
export const PEN_UP_WINDOW_MS = 600;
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
  startedAt: number;
  endedAt: number;
  liftedAt: number;
  pointerMoves: number;
  coalesced: number;
  rawUpdates: number;
  touchMoves: number;
  offered: number;
  accepted: number;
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
 */
export class InkMeter implements InkProbeSink {
  private readonly root: () => Element | null;
  private readonly stages: () => readonly DrawStage[];
  private readonly document: Document;
  private readonly now: () => number;
  private readonly requestFrame: (callback: (time: number) => void) => number;
  private readonly cancelFrame: (handle: number) => void;
  private readonly capabilities: Capabilities;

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
  private stampsUsed = 0;
  private stampsRejected = 0;

  private live: Stroke | null = null;
  private closing: Stroke[] = [];
  private history: Stroke[] = [];
  private total = 0;
  private penUpLast: number | null = null;
  private penUpWorst: number | null = null;
  private version = 0;
  private sessionVersion = -1;
  private sessionCache: SessionStats | null = null;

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
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    for (const type of POINTER_EVENTS) this.document.addEventListener(type, this.onPointer, LISTEN);
    if (this.capabilities.rawUpdate) this.document.addEventListener('pointerrawupdate', this.onPointer, LISTEN);
    for (const type of TOUCH_EVENTS) this.document.addEventListener(type, this.onTouch, LISTEN);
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
    for (const watched of this.watched) this.unwatch(watched);
    this.watched = [];
    this.clearPending();
    for (const stroke of this.closing) this.seal(stroke);
    this.closing = [];
  }

  /** Forgets the session's lines. The line being drawn, if any, is dropped too. */
  reset(): void {
    this.live = null;
    this.closing = [];
    this.history = [];
    this.total = 0;
    this.penUpLast = this.penUpWorst = null;
    this.stampsUsed = this.stampsRejected = 0;
    this.clearPending();
    this.version += 1;
  }

  strokeStart(tool: string): void {
    try {
      const now = this.now();
      // A start with no end in between: the board lost that line.
      if (this.live) this.finish(this.live, 0, now, now);
      const fresh = now - this.eventSeen < FRESH_EVENT_MS;
      this.live = {
        tool, device: fresh ? this.eventDevice : null, family: fresh ? this.eventFamily : null,
        startedAt: fresh ? this.eventTime : now, endedAt: 0, liftedAt: 0,
        pointerMoves: 0, coalesced: 0, rawUpdates: 0, touchMoves: 0, offered: 0, accepted: 0,
        frames: 0, firstFrame: 0, lastFrame: 0, maxGap: 0,
        latencies: [], latencyMedian: null, latencyP95: null, latencyCount: 0, lost: 0,
        points: 0, cancelled: false, penUp: null, penUpUntil: 0, megapixels: null, sealed: false,
      };
      this.total += 1;
      // The page under the pen may have mounted since the last scan.
      this.scan(now);
    } catch { /* A broken measurement must never reach the board. */ }
  }

  sample(accepted: boolean): void {
    try {
      const stroke = this.live;
      if (!stroke) return;
      stroke.offered += 1;
      if (!accepted) return;
      stroke.accepted += 1;
      const now = this.now();
      this.nextSeq += 1;
      this.pendingTimes.push(now - this.eventSeen < FRESH_EVENT_MS ? this.eventTime : now);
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
    return {
      strokes: this.total,
      drawing: this.live !== null,
      last: last ? this.resultOf(last) : null,
      session: this.session(),
      refreshHz: this.refreshRate(),
      penUpLast: this.penUpLast,
      penUpWorst: this.penUpWorst,
      canvases: this.canvases(),
      capabilities: this.capabilities,
      clock: this.stampsUsed + this.stampsRejected === 0 ? null : this.stampsRejected > this.stampsUsed ? 'listener' : 'event',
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
      this.noteEvent(pointer.timeStamp, device, 'pointer');
      if (pointer.type !== 'pointermove' || !live || live.device !== device) return;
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
      this.noteEvent(touch.timeStamp, device, 'touch');
      const live = this.live;
      if (touch.type === 'touchmove' && live && live.device === device) live.touchMoves += 1;
    } catch { /* see strokeStart */ }
  };

  private readonly onFrame = (time: number): void => {
    if (!this.running) return;
    this.frameHandle = this.requestFrame(this.onFrame);
    try { this.frame(time); } catch { /* see strokeStart */ }
  };

  private inside(target: EventTarget | null): boolean {
    const root = this.root();
    return root !== null && target instanceof Node && root.contains(target);
  }

  private noteEvent(stamp: number, device: InkDevice, family: InkFamily): void {
    const now = this.now();
    const time = inputTime(stamp, now);
    if (time === stamp) this.stampsUsed += 1; else this.stampsRejected += 1;
    this.eventTime = time;
    this.eventSeen = now;
    this.eventDevice = device;
    this.eventFamily = family;
  }

  private finish(stroke: Stroke, points: number, endedAt: number, now: number): void {
    this.live = null;
    stroke.endedAt = Math.max(stroke.startedAt, endedAt);
    stroke.liftedAt = now;
    stroke.points = points;
    stroke.cancelled = points === 0;
    this.history.push(stroke);
    if (this.history.length > HISTORY_LIMIT) this.history.shift();
    this.version += 1;
    if (stroke.cancelled) { this.seal(stroke); return; }
    stroke.penUpUntil = now + PEN_UP_WINDOW_MS;
    this.closing.push(stroke);
  }

  private seal(stroke: Stroke): void {
    if (stroke.sealed) return;
    stroke.latencyMedian = median(stroke.latencies);
    stroke.latencyP95 = percentile(stroke.latencies, 0.95);
    stroke.latencyCount = stroke.latencies.length;
    stroke.latencies = NO_LATENCIES;
    // Whatever still waits for a draw this long after the line will not get one.
    for (let index = this.pendingHead; index < this.pendingOwners.length; index += 1) {
      if (this.pendingOwners[index] === stroke) stroke.lost += 1;
    }
    stroke.megapixels = this.pixels() / 1e6;
    stroke.sealed = true;
    if (stroke.penUp !== null) {
      this.penUpLast = stroke.penUp;
      this.penUpWorst = this.penUpWorst === null ? stroke.penUp : Math.max(this.penUpWorst, stroke.penUp);
    }
    this.version += 1;
  }

  private frame(time: number): void {
    const previous = this.lastFrame;
    this.lastFrame = time;
    if (time - this.lastScan >= RESCAN_MS) this.scan(time);
    if (previous < 0) return;
    const gap = time - previous;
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
    while (this.pendingHead < this.pendingTimes.length && time - this.pendingTimes[this.pendingHead] > LOST_SAMPLE_MS) {
      const owner = this.pendingOwners[this.pendingHead];
      if (!owner.sealed) owner.lost += 1;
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
        if (latency <= LOST_SAMPLE_MS && owner.latencies.length < MAX_LATENCIES) owner.latencies.push(latency);
        else owner.lost += 1;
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

  private resultOf(stroke: Stroke): StrokeResult {
    const ms = stroke.endedAt - stroke.startedAt;
    const rate = (count: number) => ms >= MIN_RATE_MS ? count / ms * 1000 : null;
    const pointer = stroke.family === 'pointer' || stroke.pointerMoves > 0 ? rate(stroke.pointerMoves) : null;
    const touch = stroke.family === 'touch' || stroke.touchMoves > 0 ? rate(stroke.touchMoves) : null;
    return {
      tool: stroke.tool, device: stroke.device, family: stroke.family, ms,
      raw: stroke.family === 'pointer' ? pointer : stroke.family === 'touch' ? touch : null,
      pointer,
      coalesced: this.capabilities.coalesced && stroke.pointerMoves > 0 ? rate(stroke.coalesced) : null,
      rawUpdate: this.capabilities.rawUpdate ? rate(stroke.rawUpdates) : null,
      touch,
      offered: stroke.offered, accepted: stroke.accepted,
      acceptedRate: rate(stroke.accepted),
      dropped: stroke.offered > 0 ? (stroke.offered - stroke.accepted) / stroke.offered : null,
      fps: stroke.frames >= 3 && stroke.lastFrame > stroke.firstFrame
        ? (stroke.frames - 1) / (stroke.lastFrame - stroke.firstFrame) * 1000 : null,
      maxFrameGap: stroke.frames >= 2 ? stroke.maxGap : null,
      latencyMedian: stroke.sealed ? stroke.latencyMedian : median(stroke.latencies),
      latencyP95: stroke.sealed ? stroke.latencyP95 : percentile(stroke.latencies, 0.95),
      latencyCount: stroke.sealed ? stroke.latencyCount : stroke.latencies.length,
      latencyLost: stroke.lost,
      penUp: stroke.penUp, points: stroke.points, cancelled: stroke.cancelled, canvasMegapixels: stroke.megapixels,
    };
  }

  private session(): SessionStats | null {
    if (this.sessionVersion === this.version) return this.sessionCache;
    this.sessionVersion = this.version;
    const results = this.history.filter(stroke => !stroke.cancelled).map(stroke => this.resultOf(stroke));
    if (!results.length) return this.sessionCache = null;
    const values = (pick: (result: StrokeResult) => number | null) =>
      results.map(pick).filter((value): value is number => value !== null);
    const worst = (list: number[]) => list.length ? Math.max(...list) : null;
    const gaps = values(result => result.maxFrameGap);
    const pauses = values(result => result.penUp);
    return this.sessionCache = {
      strokes: results.length,
      raw: median(values(result => result.raw)),
      coalesced: median(values(result => result.coalesced)),
      acceptedRate: median(values(result => result.acceptedRate)),
      dropped: median(values(result => result.dropped)),
      fps: median(values(result => result.fps)),
      maxFrameGap: median(gaps),
      maxFrameGapWorst: worst(gaps),
      latencyMedian: median(values(result => result.latencyMedian)),
      latencyP95: median(values(result => result.latencyP95)),
      penUp: median(pauses),
      penUpWorst: worst(pauses),
      points: median(values(result => result.points)),
      canvasMegapixels: median(values(result => result.canvasMegapixels)),
    };
  }

  private refreshRate(): number | null {
    const filled = Math.min(this.idleCount, IDLE_FRAMES);
    if (filled < 8) return null;
    const gap = median(Array.from(this.idle.subarray(0, filled)));
    return gap && gap > 0 ? 1000 / gap : null;
  }

  private pixels(): number {
    const list = this.document.getElementsByTagName('canvas');
    let pixels = 0;
    for (let index = 0; index < list.length; index += 1) pixels += list[index].width * list[index].height;
    return pixels;
  }

  private canvases(): CanvasStats {
    const pixels = this.pixels();
    let hidden = 0, hiddenPixels = 0;
    for (const watched of this.watched) {
      let canvas: { width: number; height: number } | undefined;
      try { canvas = (watched.layer.getHitCanvas?.() as { _canvas?: { width: number; height: number } } | undefined)?._canvas; }
      catch { /* a destroyed layer has none */ }
      if (!canvas) continue;
      hidden += 1;
      hiddenPixels += canvas.width * canvas.height;
    }
    return {
      count: this.document.getElementsByTagName('canvas').length, megapixels: pixels / 1e6, megabytes: pixels / 1e6 * 4,
      hidden, hiddenMegapixels: hiddenPixels / 1e6,
    };
  }
}
