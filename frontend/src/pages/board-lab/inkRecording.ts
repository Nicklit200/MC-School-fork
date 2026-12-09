import { inputTime } from './inkMeter';

export const RECORDING_FORMAT = 'mc-ink-recording';
export const RECORDING_VERSION = 1;
/** Numbers per input sample: t, phase, id, device, x, y, pressure, coalesced. */
export const SAMPLE_STRIDE = 8;
/** Numbers per page frame: t, id, page, left, top, width, height. */
export const PAGE_STRIDE = 7;
export const MAX_SAMPLES = 120_000;
export const MAX_DURATION_MS = 5 * 60_000;
export const MAX_FILE_BYTES = 16 * 1024 * 1024;
/** Far above any real pointer id, so capturing it can never grab the user's mouse or pen. */
export const REPLAY_POINTER_ID = 987_654_321;
/** A long think between two lines is not replayed in full. */
export const REPLAY_MAX_IDLE_MS = 2000;

export const PHASE = { down: 0, move: 1, up: 2, cancel: 3 } as const;
export const DEVICE = { pen: 0, touch: 1, mouse: 2 } as const;
const POINTER_TYPE = ['pen', 'touch', 'mouse'] as const;

/**
 * Raw handwriting input inside the board area, as the browser delivered it.
 * Positions are CSS pixels from the board area's top-left corner; times are
 * milliseconds from the start of the recording.
 */
export interface InkRecording {
  format: typeof RECORDING_FORMAT;
  version: typeof RECORDING_VERSION;
  createdAt: string;
  userAgent: string;
  devicePixelRatio: number;
  board: { width: number; height: number };
  durationMs: number;
  /** Pointer Events, flat, SAMPLE_STRIDE numbers each. Coalesced samples precede their event. */
  pointer: number[];
  /** Touch Events, flat, same layout (coalesced is always 0). */
  touch: number[];
  /** The page under each contact as it went down, flat, PAGE_STRIDE numbers each. */
  pages: number[];
}

export type StopReason = 'manual' | 'samples' | 'time';

export class RecordingError extends Error {}

export interface RecorderEnv {
  root: () => Element | null;
  document?: Document;
  now?: () => number;
  setTimeout?: (callback: () => void, ms: number) => unknown;
  clearTimeout?: (handle: unknown) => void;
  userAgent?: string;
  devicePixelRatio?: () => number;
  /** The drawing surface of one page and the element that carries its index. */
  surfaceSelector?: string;
  pageSelector?: string;
}

const POINTER_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const;
const TOUCH_EVENTS = ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const;
const LISTEN = { capture: true, passive: true } as const;
const POINTER_PHASE: Record<string, number> = { pointerdown: PHASE.down, pointermove: PHASE.move, pointerup: PHASE.up, pointercancel: PHASE.cancel };
const TOUCH_PHASE: Record<string, number> = { touchstart: PHASE.down, touchmove: PHASE.move, touchend: PHASE.up, touchcancel: PHASE.cancel };

const round = (value: number, scale: number) => Math.round(value * scale) / scale;
const unit = (value: number) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;

/** Records the board area's raw pointer and touch streams. Holds the last recording for saving and replay. */
export class InkRecorder {
  /** The last finished or opened recording. */
  current: InkRecording | null = null;
  /** Why the last recording ended; 'samples' and 'time' are the automatic limits. */
  stopReason: StopReason | null = null;

  private readonly env: RecorderEnv;
  private readonly document: Document;
  private readonly now: () => number;
  private active = false;
  private startedAt = 0;
  private left = 0;
  private top = 0;
  private size = { width: 0, height: 0 };
  private pointer: number[] = [];
  private touch: number[] = [];
  private pages: number[] = [];
  private count = 0;
  private timer: unknown;

  constructor(env: RecorderEnv) {
    this.env = env;
    this.document = env.document ?? document;
    this.now = env.now ?? (() => performance.now());
  }

  get recording(): boolean { return this.active; }
  get samples(): number { return this.count; }
  get elapsedMs(): number { return this.active ? this.now() - this.startedAt : this.current?.durationMs ?? 0; }

  start(): boolean {
    if (this.active) return true;
    const root = this.env.root();
    if (!root) return false;
    this.measure(root);
    this.size = { width: root.clientWidth || root.getBoundingClientRect().width, height: root.clientHeight || root.getBoundingClientRect().height };
    this.pointer = []; this.touch = []; this.pages = [];
    this.count = 0;
    this.stopReason = null;
    this.startedAt = this.now();
    this.active = true;
    for (const type of POINTER_EVENTS) this.document.addEventListener(type, this.onPointer, LISTEN);
    for (const type of TOUCH_EVENTS) this.document.addEventListener(type, this.onTouch, LISTEN);
    this.timer = (this.env.setTimeout ?? setTimeout)(() => this.stop('time'), MAX_DURATION_MS);
    return true;
  }

  stop(reason: StopReason = 'manual'): InkRecording | null {
    if (!this.active) return null;
    this.active = false;
    (this.env.clearTimeout ?? (handle => clearTimeout(handle as number)))(this.timer);
    for (const type of POINTER_EVENTS) this.document.removeEventListener(type, this.onPointer, LISTEN);
    for (const type of TOUCH_EVENTS) this.document.removeEventListener(type, this.onTouch, LISTEN);
    this.stopReason = reason;
    const tidy = (stream: number[]) => stream.map((value, index) => {
      const field = index % SAMPLE_STRIDE;
      return field === 0 ? round(value, 10) : field === 4 || field === 5 ? round(value, 100) : field === 6 ? round(value, 1000) : value;
    });
    this.current = {
      format: RECORDING_FORMAT, version: RECORDING_VERSION, createdAt: new Date().toISOString(),
      userAgent: (this.env.userAgent ?? navigator.userAgent).slice(0, 512),
      devicePixelRatio: this.env.devicePixelRatio?.() ?? (window.devicePixelRatio || 1),
      board: this.size,
      durationMs: round(Math.min(MAX_DURATION_MS, this.now() - this.startedAt), 10),
      pointer: tidy(this.pointer), touch: tidy(this.touch),
      pages: this.pages.map((value, index) => index % PAGE_STRIDE === 0 ? round(value, 10) : round(value, 100)),
    };
    this.pointer = []; this.touch = []; this.pages = [];
    return this.current;
  }

  /** Makes an opened file the recording to save or replay. */
  load(recording: InkRecording): void {
    this.current = recording;
    this.stopReason = null;
  }

  private since(time: number): number {
    return Math.max(0, time - this.startedAt);
  }

  private measure(root: Element): void {
    const rect = root.getBoundingClientRect();
    this.left = rect.left;
    this.top = rect.top;
  }

  /** Called on each contact start only: one layout read per line, none per move. */
  private contact(root: Element, target: Element, time: number, id: number): void {
    this.measure(root);
    const surface = target.closest(this.env.surfaceSelector ?? '.whiteboard__surface');
    const page = Number(target.closest(this.env.pageSelector ?? '[data-page-index]')?.getAttribute('data-page-index'));
    if (!surface || !Number.isInteger(page)) return;
    const rect = surface.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) this.pages.push(time, id, page, rect.left - this.left, rect.top - this.top, rect.width, rect.height);
  }

  private push(stream: number[], time: number, phase: number, id: number, device: number,
    clientX: number, clientY: number, pressure: number, coalesced: number): void {
    stream.push(time, phase, id, device, clientX - this.left, clientY - this.top, unit(pressure), coalesced);
    this.count += 1;
    if (this.count >= MAX_SAMPLES) this.stop('samples');
  }

  private readonly onPointer = (event: Event): void => {
    try {
      const pointer = event as PointerEvent;
      const root = this.env.root(), target = pointer.target;
      if (!root || !(target instanceof Element) || !root.contains(target)) return;
      const now = this.now();
      const time = this.since(inputTime(pointer.timeStamp, now));
      const phase = POINTER_PHASE[pointer.type];
      const device = pointer.pointerType === 'pen' ? DEVICE.pen : pointer.pointerType === 'touch' ? DEVICE.touch : DEVICE.mouse;
      if (phase === PHASE.down) this.contact(root, target, time, pointer.pointerId);
      if (phase === PHASE.move && typeof pointer.getCoalescedEvents === 'function') {
        const list = pointer.getCoalescedEvents();
        // One coalesced entry is the event itself; only real extra samples are kept.
        if (list.length > 1) {
          for (const sample of list) {
            if (!this.active) return;
            this.push(this.pointer, this.since(inputTime(sample.timeStamp, now)), phase, pointer.pointerId, device,
              sample.clientX, sample.clientY, sample.pressure, 1);
          }
        }
      }
      if (this.active) this.push(this.pointer, time, phase, pointer.pointerId, device, pointer.clientX, pointer.clientY, pointer.pressure, 0);
    } catch { /* Recording must never disturb the board. */ }
  };

  private readonly onTouch = (event: Event): void => {
    try {
      const touches = event as TouchEvent;
      const root = this.env.root(), target = touches.target;
      if (!root || !(target instanceof Element) || !root.contains(target)) return;
      const time = this.since(inputTime(touches.timeStamp, this.now()));
      const phase = TOUCH_PHASE[touches.type];
      for (let index = 0; index < touches.changedTouches.length && this.active; index += 1) {
        const touch = touches.changedTouches[index] as Touch & { touchType?: string };
        if (phase === PHASE.down) this.contact(root, target, time, touch.identifier);
        this.push(this.touch, time, phase, touch.identifier, touch.touchType === 'stylus' ? DEVICE.pen : DEVICE.touch,
          touch.clientX, touch.clientY, touch.force, 0);
      }
    } catch { /* see onPointer */ }
  };
}

export function serializeRecording(recording: InkRecording): string {
  return JSON.stringify(recording);
}

export function recordingFileName(recording: InkRecording): string {
  const stamp = recording.createdAt.replace(/\D/g, '').slice(0, 14);
  return `mc-board-recording-${stamp || 'new'}.json`;
}

function checkStream(value: unknown, name: string): number[] {
  if (!Array.isArray(value) || value.length % SAMPLE_STRIDE !== 0) throw new RecordingError(`Файл записи повреждён: поток ${name}.`);
  for (let index = 0; index < value.length; index += SAMPLE_STRIDE) {
    for (let field = 0; field < SAMPLE_STRIDE; field += 1) {
      if (typeof value[index + field] !== 'number' || !Number.isFinite(value[index + field])) {
        throw new RecordingError(`Файл записи повреждён: в потоке ${name} есть не число.`);
      }
    }
    const [time, phase, id, device, x, y, pressure, coalesced] = value.slice(index, index + SAMPLE_STRIDE) as number[];
    const valid = time >= 0 && time <= MAX_DURATION_MS + 1000 && Number.isInteger(phase) && phase >= 0 && phase <= 3
      && Number.isInteger(id) && Number.isInteger(device) && device >= 0 && device <= 2
      && Math.abs(x) <= 100_000 && Math.abs(y) <= 100_000 && pressure >= 0 && pressure <= 1 && (coalesced === 0 || coalesced === 1);
    if (!valid) throw new RecordingError(`Файл записи повреждён: недопустимое значение в потоке ${name}.`);
  }
  return value as number[];
}

/** Strict: a file from anywhere else is rejected with a message for the owner. */
export function parseRecording(text: string): InkRecording {
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw new RecordingError('Это не файл записи почерка: его не удалось прочитать.'); }
  const file = data as Partial<Record<keyof InkRecording, unknown>> | null;
  if (!file || typeof file !== 'object' || file.format !== RECORDING_FORMAT) throw new RecordingError('Это не файл записи почерка.');
  if (file.version !== RECORDING_VERSION) {
    throw new RecordingError(`Запись сделана в другой версии (${typeof file.version === 'number' ? file.version : 'неизвестной'}), открыть её здесь нельзя.`);
  }
  const board = file.board as { width?: unknown; height?: unknown } | null | undefined;
  const size = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 100_000;
  if (!board || typeof board !== 'object' || !size(board.width) || !size(board.height)) throw new RecordingError('Файл записи повреждён: нет размера доски.');
  if (!size(file.devicePixelRatio) || typeof file.userAgent !== 'string' || file.userAgent.length > 512
      || typeof file.createdAt !== 'string' || file.createdAt.length > 40
      || typeof file.durationMs !== 'number' || !Number.isFinite(file.durationMs) || file.durationMs < 0 || file.durationMs > MAX_DURATION_MS + 1000) {
    throw new RecordingError('Файл записи повреждён: неверный заголовок.');
  }
  const pointer = checkStream(file.pointer, 'pointer'), touch = checkStream(file.touch, 'touch');
  if ((pointer.length + touch.length) / SAMPLE_STRIDE > MAX_SAMPLES) throw new RecordingError('В записи слишком много точек.');
  if (!pointer.length && !touch.length) throw new RecordingError('В записи нет ни одной точки.');
  const pages = file.pages ?? [];
  if (!Array.isArray(pages) || pages.length % PAGE_STRIDE !== 0 || pages.length / PAGE_STRIDE > MAX_SAMPLES
      || pages.some(value => typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > 1e7)) {
    throw new RecordingError('Файл записи повреждён: поток страниц.');
  }
  return {
    format: RECORDING_FORMAT, version: RECORDING_VERSION, createdAt: file.createdAt, userAgent: file.userAgent,
    devicePixelRatio: file.devicePixelRatio, board: { width: board.width, height: board.height }, durationMs: file.durationMs,
    pointer, touch, pages: pages as number[],
  };
}

function readText(file: Blob): Promise<string> {
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

export async function readRecordingFile(file: Blob): Promise<InkRecording> {
  if (file.size > MAX_FILE_BYTES) throw new RecordingError('Файл слишком большой для записи почерка (больше 16 МБ).');
  let text: string;
  try { text = await readText(file); } catch { throw new RecordingError('Не удалось прочитать файл.'); }
  return parseRecording(text);
}

/** Share sheet where the browser offers one for files (iPad), a download otherwise. */
export async function saveRecording(recording: InkRecording, nav: Navigator = navigator, doc: Document = document): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const text = serializeRecording(recording), name = recordingFileName(recording);
  let file: File | null = null;
  try { file = new File([text], name, { type: 'application/json' }); } catch { /* an old WebView without the File constructor */ }
  if (file && typeof nav.share === 'function' && typeof nav.canShare === 'function') {
    let allowed = false;
    try { allowed = nav.canShare({ files: [file] }); } catch { /* treated as not allowed */ }
    if (allowed) {
      try { await nav.share({ files: [file], title: name }); return 'shared'; }
      catch (error) { if ((error as { name?: string } | null)?.name === 'AbortError') return 'cancelled'; }
    }
  }
  try {
    const url = URL.createObjectURL(file ?? new Blob([text], { type: 'application/json' }));
    const link = doc.createElement('a');
    link.href = url; link.download = name; link.rel = 'noopener'; link.style.display = 'none';
    doc.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return 'downloaded';
  } catch {
    throw new RecordingError('Не удалось сохранить запись на этом устройстве.');
  }
}

export interface ReplayStep {
  /** Milliseconds from the start of the replay. */
  t: number;
  phase: number;
  device: number;
  /** Board-area position as recorded. */
  x: number;
  y: number;
  pressure: number;
  /** The recorded page frame of this contact (index, left, top, width, height), if any. */
  page: readonly number[] | null;
  /** Recorded coalesced samples of a move, flat: x, y, pressure. */
  coalesced: number[] | null;
}

/**
 * One contact at a time of the main writing device (pen before mouse before
 * finger), from the pointer stream when there is one. A resting palm in the
 * recording is left out: it would need a second pointer.
 */
export function replaySteps(recording: InkRecording): ReplayStep[] {
  const hasPointer = recording.pointer.some((value, index) => index % SAMPLE_STRIDE === 7 && value === 0);
  const stream = hasPointer ? recording.pointer : recording.touch;
  const downs = new Set<number>();
  for (let index = 0; index < stream.length; index += SAMPLE_STRIDE) if (stream[index + 1] === PHASE.down) downs.add(stream[index + 3]);
  const device = downs.has(DEVICE.pen) ? DEVICE.pen : downs.has(DEVICE.mouse) ? DEVICE.mouse : DEVICE.touch;
  const steps: ReplayStep[] = [];
  let active: number | null = null, page: readonly number[] | null = null, coalesced: number[] | null = null;
  let lastTime = -1, shift = 0;
  for (let index = 0; index < stream.length; index += SAMPLE_STRIDE) {
    const time = stream[index], phase = stream[index + 1], id = stream[index + 2];
    if (stream[index + 3] !== device) continue;
    if (stream[index + 7] === 1) {
      if (id === active) (coalesced ??= []).push(stream[index + 4], stream[index + 5], stream[index + 6]);
      continue;
    }
    if (phase === PHASE.down) {
      if (active !== null) continue;
      active = id;
      page = null;
      for (let frame = 0; frame < recording.pages.length; frame += PAGE_STRIDE) {
        if (recording.pages[frame + 1] === id && Math.abs(recording.pages[frame] - time) < 1) { page = recording.pages.slice(frame + 2, frame + PAGE_STRIDE); break; }
      }
      // Start with the first line, and cut long waits between lines.
      if (lastTime < 0) shift = time;
      else if (time - shift - lastTime > REPLAY_MAX_IDLE_MS) shift = time - lastTime - REPLAY_MAX_IDLE_MS;
    } else if (id !== active) continue;
    lastTime = Math.max(lastTime, 0, time - shift);
    steps.push({ t: lastTime, phase, device, x: stream[index + 4], y: stream[index + 5], pressure: stream[index + 6],
      page, coalesced: phase === PHASE.move ? coalesced : null });
    coalesced = null;
    if (phase === PHASE.up || phase === PHASE.cancel) active = null;
  }
  // The recording was stopped with the pen still down.
  if (active !== null) steps.push({ ...steps[steps.length - 1], phase: PHASE.up, coalesced: null });
  return steps;
}

export interface ReplayOutcome {
  /** False when the replay was stopped before its end. */
  completed: boolean;
  /** Contacts that started and were dispatched. */
  lines: number;
  /** Contacts whose start did not land on the board. */
  skipped: number;
}

export interface ReplayEnv {
  /** The current board area. */
  root: Element;
  now?: () => number;
  requestFrame?: (callback: () => void) => number;
  cancelFrame?: (handle: number) => void;
  elementFromPoint?: (x: number, y: number) => Element | null;
  createEvent?: (type: string, init: PointerEventInit) => Event;
  surfaceSelector?: string;
  pageSelector?: string;
}

export interface ReplayHandle {
  stop(): void;
  done: Promise<ReplayOutcome>;
  /** Milliseconds played and the total. */
  progress(): { ms: number; total: number };
}

function pointerEvent(type: string, init: PointerEventInit): Event {
  if (typeof PointerEvent === 'function') return new PointerEvent(type, init);
  // Only test environments lack PointerEvent; give a mouse event the same fields.
  const event = new MouseEvent(type, { ...init, view: null });
  for (const key of ['pointerId', 'pointerType', 'isPrimary', 'pressure', 'width', 'height'] as const) {
    Object.defineProperty(event, key, { value: init[key] });
  }
  return event;
}

/**
 * Plays a recording into the board as synthetic Pointer Events, in real time.
 *
 * <p>The board cannot capture a synthetic pointer (setPointerCapture throws for
 * an id the browser does not know, and the board ignores that), so every event
 * of a contact goes to the element its start landed on, as capture would do.
 *
 * <p>Input is delivered on animation frames, the way desktop browsers deliver
 * real pointer moves: one recorded move a frame. Two moves falling due within
 * the same frame is only the phase between the recording's clock and this
 * screen's, so the later one waits for the next frame; merging them would cost
 * the board a point the real pen got. Moves that are a whole frame behind (a
 * slower screen, a long frame) do become one event carrying the others as
 * coalesced samples. Timers would add a few milliseconds of jitter of their
 * own, enough to push samples under the board's sampling interval that the
 * real pen never lost.
 */
export function replayRecording(recording: InkRecording, env: ReplayEnv): ReplayHandle {
  const steps = replaySteps(recording);
  const now = env.now ?? (() => performance.now());
  const requestFrame = env.requestFrame ?? (callback => window.requestAnimationFrame(callback));
  const cancelFrame = env.cancelFrame ?? (handle => window.cancelAnimationFrame(handle));
  const hit = env.elementFromPoint ?? ((x, y) => document.elementFromPoint(x, y));
  const create = env.createEvent ?? pointerEvent;
  const total = steps.length ? steps[steps.length - 1].t : 0;
  const outcome: ReplayOutcome = { completed: false, lines: 0, skipped: 0 };
  const startedAt = now();
  let index = 0, handle = 0, finished = false;
  let target: Element | null = null, fallback: Element | null = null, skipping = false;
  let lastX = 0, lastY = 0;
  let frame = { left: 0, top: 0, scaleX: 1, scaleY: 1, originX: 0, originY: 0 };
  let resolve: (value: ReplayOutcome) => void = () => {};
  const done = new Promise<ReplayOutcome>(settle => { resolve = settle; });

  /** Where a recorded position is now: on the same page if it was recorded, else scaled with the board area. */
  const place = (step: ReplayStep) => {
    const root = env.root.getBoundingClientRect();
    if (step.page) {
      const surface = env.root.querySelector(`${env.pageSelector ?? '[data-page-index]'}[data-page-index="${step.page[0]}"] ${env.surfaceSelector ?? '.whiteboard__surface'}`);
      const rect = surface?.getBoundingClientRect();
      if (rect && rect.width > 0 && rect.height > 0) {
        return { left: rect.left, top: rect.top, scaleX: rect.width / step.page[3], scaleY: rect.height / step.page[4], originX: step.page[1], originY: step.page[2] };
      }
    }
    const width = env.root.clientWidth || root.width, height = env.root.clientHeight || root.height;
    return { left: root.left, top: root.top, scaleX: width / recording.board.width || 1, scaleY: height / recording.board.height || 1, originX: 0, originY: 0 };
  };
  const clientX = (x: number) => frame.left + (x - frame.originX) * frame.scaleX;
  const clientY = (y: number) => frame.top + (y - frame.originY) * frame.scaleY;

  const dispatch = (type: string, step: ReplayStep, x: number, y: number, coalesced: number[] | null) => {
    // The element under the start may have been replaced by a render since.
    const element = target?.isConnected ? target : fallback?.isConnected ? fallback : null;
    if (!element) return;
    const down = type === 'pointerdown' || type === 'pointermove';
    const base: PointerEventInit = {
      bubbles: true, cancelable: true, composed: true, view: window, isPrimary: true,
      pointerId: REPLAY_POINTER_ID, pointerType: POINTER_TYPE[step.device], width: 1, height: 1,
      button: type === 'pointermove' ? -1 : 0, buttons: down ? 1 : 0,
    };
    const init: PointerEventInit = { ...base, clientX: x, clientY: y, screenX: x, screenY: y, pressure: down ? step.pressure : 0 };
    if (coalesced && coalesced.length > 3) {
      try {
        const list: Event[] = [];
        for (let offset = 0; offset < coalesced.length; offset += 3) {
          list.push(create('pointermove', { ...base, clientX: clientX(coalesced[offset]), clientY: clientY(coalesced[offset + 1]), pressure: coalesced[offset + 2] }));
        }
        (init as { coalescedEvents?: unknown }).coalescedEvents = list;
      } catch { /* coalesced samples are an extra; the event still goes out */ }
    }
    element.dispatchEvent(create(type, init));
  };

  const play = (step: ReplayStep, merged: number[] | null) => {
    if (step.phase === PHASE.down) {
      frame = place(step);
      const x = clientX(step.x), y = clientY(step.y);
      const under = hit(x, y);
      skipping = !under || !env.root.contains(under);
      if (skipping) { outcome.skipped += 1; return; }
      target = under;
      fallback = under!.closest(env.surfaceSelector ?? '.whiteboard__surface') ?? under!.parentElement;
      outcome.lines += 1;
      lastX = x; lastY = y;
      dispatch('pointerdown', step, x, y, null);
      return;
    }
    if (skipping || !target) return;
    lastX = clientX(step.x); lastY = clientY(step.y);
    if (step.phase === PHASE.move) { dispatch('pointermove', step, lastX, lastY, merged ?? step.coalesced); return; }
    dispatch(step.phase === PHASE.up ? 'pointerup' : 'pointercancel', step, lastX, lastY, null);
    target = fallback = null;
  };

  const finish = (completed: boolean) => {
    if (finished) return;
    finished = true;
    cancelFrame(handle);
    // Never leave the board believing a pen is still down.
    try { if (target && index > 0) dispatch('pointercancel', steps[index - 1], lastX, lastY, null); }
    catch { /* the replay ends either way */ }
    target = fallback = null;
    outcome.completed = completed;
    resolve(outcome);
  };

  // The replay time of the frame before this one: moves due by then are behind.
  let previous = Number.NEGATIVE_INFINITY;
  const tick = () => {
    if (finished) return;
    try {
      const elapsed = now() - startedAt;
      while (index < steps.length && steps[index].t <= elapsed) {
        const step = steps[index];
        index += 1;
        if (step.phase !== PHASE.move) { play(step, null); continue; }
        let latest = step, merged: number[] | null = null;
        while (index < steps.length && steps[index].phase === PHASE.move && steps[index].t <= previous) {
          merged ??= [...(latest.coalesced ?? [latest.x, latest.y, latest.pressure])];
          latest = steps[index];
          index += 1;
          merged.push(...(latest.coalesced ?? [latest.x, latest.y, latest.pressure]));
        }
        play(latest, merged);
        // A move that fell due during this frame is the next frame's event.
        if (index < steps.length && steps[index].phase === PHASE.move) break;
      }
      previous = elapsed;
    } catch { finish(false); return; }
    if (index >= steps.length) finish(true);
    else handle = requestFrame(tick);
  };
  handle = requestFrame(tick);

  return {
    stop: () => finish(false),
    done,
    progress: () => ({ ms: finished ? (outcome.completed ? total : Math.min(total, now() - startedAt)) : Math.min(total, now() - startedAt), total }),
  };
}
