import { inputTime } from './inkMeter';

export const RECORDING_FORMAT = 'mc-ink-recording';
export const RECORDING_VERSION = 1;
/** Numbers per input sample: t, phase, id, device, x, y, pressure, coalesced. */
export const SAMPLE_STRIDE = 8;
/** Numbers per page frame: t, id, page, left, top, width, height. */
export const PAGE_STRIDE = 7;
/** Numbers per contact start: t, id, family (0 pointer, 1 touch), width, height. */
export const CONTACT_STRIDE = 5;
export const MAX_SAMPLES = 120_000;
export const MAX_DURATION_MS = 5 * 60_000;
export const MAX_FILE_BYTES = 16 * 1024 * 1024;
/** Far above any real pointer id, so capturing it can never grab the user's mouse or pen. */
export const REPLAY_POINTER_ID = 987_654_321;
/** A long think between two lines is not replayed in full. */
export const REPLAY_MAX_IDLE_MS = 2000;
/** Frames the replay waits for a page to scroll into view and mount before it gives the contact up. */
export const REPLAY_REVEAL_FRAMES = 90;
/** Frames a page that had to be scrolled to is left alone before the pen goes down on it. */
export const REPLAY_SETTLE_FRAMES = 12;

export const PHASE = { down: 0, move: 1, up: 2, cancel: 3 } as const;
export const DEVICE = { pen: 0, touch: 1, mouse: 2 } as const;
export const FAMILY = { pointer: 0, touch: 1 } as const;
const POINTER_TYPE = ['pen', 'touch', 'mouse'] as const;
const MAX_CONTEXT_KEYS = 24;
const MAX_TEXT = 120;

/** Facts about how the recording was made: the board's input backend, switches, window size. */
export type RecordingContext = Record<string, string | number | boolean | null>;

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
  /** Pointer Events of contacts that were down, flat, SAMPLE_STRIDE numbers each. Coalesced samples precede their event. */
  pointer: number[];
  /** Touch Events, flat, same layout (coalesced is always 0). */
  touch: number[];
  /** The page under each contact that went down on a page, flat, PAGE_STRIDE numbers each. */
  pages: number[];
  /** Size of each contact as it went down, flat, CONTACT_STRIDE numbers each; 0 where the browser gave none. */
  contacts?: number[];
  /** The lines the board started, in order: time and tool. Colour and width are not known here. */
  lines?: Array<[number, string]>;
  /** Events timed by their own stamp, and events the listener's clock stood in for. */
  stamps?: [number, number];
  context?: RecordingContext;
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
  /** Read once as a recording starts. */
  context?: () => RecordingContext;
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
const extent = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.min(value, 10_000) : 0;

/** Records the board area's raw pointer and touch streams. Holds the last recording for saving and replay. */
export class InkRecorder {
  /** The last finished or opened recording. */
  current: InkRecording | null = null;
  /** Why the last recording ended; 'samples' and 'time' are the automatic limits. */
  stopReason: StopReason | null = null;
  /** False while `current` exists nowhere but in this page. */
  saved = true;
  /** The last recording ended without any input, so the one before it was kept. */
  empty = false;

  private readonly env: RecorderEnv;
  private readonly document: Document;
  private readonly now: () => number;
  private readonly listeners = new Set<() => void>();
  private active = false;
  private startedAt = 0;
  private left = 0;
  private top = 0;
  private size = { width: 0, height: 0 };
  private pointer: number[] = [];
  private touch: number[] = [];
  private pages: number[] = [];
  private contacts: number[] = [];
  private lines: Array<[number, string]> = [];
  private context: RecordingContext | undefined;
  private stampsUsed = 0;
  private stampsRejected = 0;
  private readonly down = new Set<number>();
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

  /** Calls `listener` whenever a recording starts, stops (also by itself) or is replaced. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  start(): boolean {
    if (this.active) return true;
    const root = this.env.root();
    if (!root) return false;
    this.measure(root);
    this.size = { width: root.clientWidth || root.getBoundingClientRect().width, height: root.clientHeight || root.getBoundingClientRect().height };
    this.pointer = []; this.touch = []; this.pages = []; this.contacts = []; this.lines = [];
    this.stampsUsed = this.stampsRejected = 0;
    this.down.clear();
    this.count = 0;
    this.stopReason = null;
    this.empty = false;
    try { this.context = this.env.context?.(); } catch { this.context = undefined; }
    this.startedAt = this.now();
    this.active = true;
    for (const type of POINTER_EVENTS) this.document.addEventListener(type, this.onPointer, LISTEN);
    for (const type of TOUCH_EVENTS) this.document.addEventListener(type, this.onTouch, LISTEN);
    this.timer = (this.env.setTimeout ?? setTimeout)(() => this.stop('time'), MAX_DURATION_MS);
    this.changed();
    return true;
  }

  /** Ends the recording. One without any input is dropped, and the recording before it stays. */
  stop(reason: StopReason = 'manual'): InkRecording | null {
    if (!this.active) return null;
    this.active = false;
    (this.env.clearTimeout ?? (handle => clearTimeout(handle as number)))(this.timer);
    for (const type of POINTER_EVENTS) this.document.removeEventListener(type, this.onPointer, LISTEN);
    for (const type of TOUCH_EVENTS) this.document.removeEventListener(type, this.onTouch, LISTEN);
    this.stopReason = reason;
    this.empty = this.count === 0;
    let finished: InkRecording | null = null;
    if (!this.empty) {
      const tidy = (stream: number[]) => stream.map((value, index) => {
        const field = index % SAMPLE_STRIDE;
        return field === 0 ? round(value, 10) : field === 4 || field === 5 ? round(value, 100) : field === 6 ? round(value, 1000) : value;
      });
      finished = this.current = {
        format: RECORDING_FORMAT, version: RECORDING_VERSION, createdAt: new Date().toISOString(),
        userAgent: (this.env.userAgent ?? navigator.userAgent).slice(0, 512),
        devicePixelRatio: this.env.devicePixelRatio?.() ?? (window.devicePixelRatio || 1),
        board: this.size,
        durationMs: round(Math.min(MAX_DURATION_MS, this.now() - this.startedAt), 10),
        pointer: tidy(this.pointer), touch: tidy(this.touch),
        pages: this.pages.map((value, index) => index % PAGE_STRIDE === 0 ? round(value, 10) : round(value, 100)),
        contacts: this.contacts.map((value, index) => index % CONTACT_STRIDE === 0 ? round(value, 10) : round(value, 100)),
        lines: this.lines.map(([time, tool]) => [round(time, 10), tool]),
        stamps: [this.stampsUsed, this.stampsRejected],
        ...(this.context ? { context: this.context } : {}),
      };
      this.saved = false;
    }
    this.pointer = []; this.touch = []; this.pages = []; this.contacts = []; this.lines = [];
    this.down.clear();
    this.changed();
    return finished;
  }

  /** Makes an opened file the recording to save or replay. */
  load(recording: InkRecording): void {
    this.current = recording;
    this.stopReason = null;
    this.saved = true;
    this.empty = false;
    this.changed();
  }

  /** The recording left the page as a file. */
  markSaved(): void {
    this.saved = true;
    this.changed();
  }

  /** The board started a line; called from the probe, so it must never throw. */
  noteLine(tool: string): void {
    try {
      if (this.active && this.lines.length < MAX_SAMPLES) this.lines.push([this.since(this.now()), String(tool).slice(0, 24)]);
    } catch { /* Recording must never disturb the board. */ }
  }

  private changed(): void {
    for (const listener of [...this.listeners]) {
      try { listener(); } catch { /* a broken listener is its own problem */ }
    }
  }

  private since(time: number): number {
    return Math.max(0, time - this.startedAt);
  }

  private stamp(stamp: number, now: number): number {
    const time = inputTime(stamp, now);
    if (time === stamp) this.stampsUsed += 1; else this.stampsRejected += 1;
    return this.since(time);
  }

  private measure(root: Element): void {
    const rect = root.getBoundingClientRect();
    this.left = rect.left;
    this.top = rect.top;
  }

  /** Called on each contact start only: one layout read per line, none per move. */
  private contact(root: Element, target: Element, time: number, id: number, family: number, width: unknown, height: unknown): void {
    this.measure(root);
    this.contacts.push(time, id, family, extent(width), extent(height));
    const surface = target.closest(this.env.surfaceSelector ?? '.whiteboard__surface');
    const page = Number(target.closest(this.env.pageSelector ?? '[data-page-index]')?.getAttribute('data-page-index'));
    if (!surface || !Number.isInteger(page) || page < 0) return;
    const rect = surface.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) this.pages.push(time, id, page, rect.left - this.left, rect.top - this.top, rect.width, rect.height);
  }

  private push(stream: number[], time: number, phase: number, id: number, device: number,
    clientX: number, clientY: number, pressure: number, coalesced: number): void {
    // The timer that ends a recording can be late on a busy page; the file must still open.
    if (time >= MAX_DURATION_MS) { this.stop('time'); return; }
    stream.push(time, phase, id, device, clientX - this.left, clientY - this.top, unit(pressure), coalesced);
    this.count += 1;
    if (this.count >= MAX_SAMPLES) this.stop('samples');
  }

  private readonly onPointer = (event: Event): void => {
    try {
      const pointer = event as PointerEvent;
      const root = this.env.root(), target = pointer.target;
      if (!root || !(target instanceof Element) || !root.contains(target)) return;
      const phase = POINTER_PHASE[pointer.type], id = pointer.pointerId;
      // A mouse or a hovering pen moving over the board is not handwriting.
      if (phase === PHASE.down) this.down.add(id);
      else if (!this.down.has(id)) return;
      if (phase === PHASE.up || phase === PHASE.cancel) this.down.delete(id);
      const now = this.now();
      const time = this.stamp(pointer.timeStamp, now);
      const device = pointer.pointerType === 'pen' ? DEVICE.pen : pointer.pointerType === 'touch' ? DEVICE.touch : DEVICE.mouse;
      if (phase === PHASE.down) this.contact(root, target, time, id, FAMILY.pointer, pointer.width, pointer.height);
      if (phase === PHASE.move && typeof pointer.getCoalescedEvents === 'function') {
        const list = pointer.getCoalescedEvents();
        // One coalesced entry is the event itself; only real extra samples are kept.
        if (list.length > 1) {
          for (const sample of list) {
            if (!this.active) return;
            this.push(this.pointer, this.since(inputTime(sample.timeStamp, now)), phase, id, device,
              sample.clientX, sample.clientY, sample.pressure, 1);
          }
        }
      }
      if (this.active) this.push(this.pointer, time, phase, id, device, pointer.clientX, pointer.clientY, pointer.pressure, 0);
    } catch { /* Recording must never disturb the board. */ }
  };

  private readonly onTouch = (event: Event): void => {
    try {
      const touches = event as TouchEvent;
      const root = this.env.root(), target = touches.target;
      if (!root || !(target instanceof Element) || !root.contains(target)) return;
      const time = this.stamp(touches.timeStamp, this.now());
      const phase = TOUCH_PHASE[touches.type];
      for (let index = 0; index < touches.changedTouches.length && this.active; index += 1) {
        const touch = touches.changedTouches[index] as Touch & { touchType?: string };
        if (phase === PHASE.down) {
          // Safari gives no contact radius; the pointer stream has the size there.
          this.contact(root, target, time, touch.identifier, FAMILY.touch, touch.radiusX * 2, touch.radiusY * 2);
        }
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

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

function checkStream(value: unknown, name: string): number[] {
  if (!Array.isArray(value) || value.length % SAMPLE_STRIDE !== 0) throw new RecordingError(`Файл записи повреждён: поток ${name}.`);
  for (let index = 0; index < value.length; index += SAMPLE_STRIDE) {
    for (let field = 0; field < SAMPLE_STRIDE; field += 1) {
      if (!finite(value[index + field])) throw new RecordingError(`Файл записи повреждён: в потоке ${name} есть не число.`);
    }
    const [time, phase, id, device, x, y, pressure, coalesced] = value.slice(index, index + SAMPLE_STRIDE) as number[];
    const valid = time >= 0 && time <= MAX_DURATION_MS + 1000 && Number.isInteger(phase) && phase >= 0 && phase <= 3
      && Number.isInteger(id) && Number.isInteger(device) && device >= 0 && device <= 2
      && Math.abs(x) <= 100_000 && Math.abs(y) <= 100_000 && pressure >= 0 && pressure <= 1 && (coalesced === 0 || coalesced === 1);
    if (!valid) throw new RecordingError(`Файл записи повреждён: недопустимое значение в потоке ${name}.`);
  }
  return value as number[];
}

function contactStarts(stream: readonly number[]): number {
  let starts = 0;
  for (let index = 0; index < stream.length; index += SAMPLE_STRIDE) {
    if (stream[index + 1] === PHASE.down && stream[index + 7] === 0) starts += 1;
  }
  return starts;
}

function checkPages(value: unknown, starts: number): number[] {
  const failure = new RecordingError('Файл записи повреждён: поток страниц.');
  // A frame belongs to a contact start, so there cannot be more of them.
  if (!Array.isArray(value) || value.length % PAGE_STRIDE !== 0 || value.length / PAGE_STRIDE > starts) throw failure;
  for (let index = 0; index < value.length; index += PAGE_STRIDE) {
    for (let field = 0; field < PAGE_STRIDE; field += 1) {
      if (!finite(value[index + field]) || Math.abs(value[index + field]) > 1e7) throw failure;
    }
    const page = value[index + 2], width = value[index + 5], height = value[index + 6];
    if (value[index] < 0 || !Number.isInteger(value[index + 1]) || !Number.isInteger(page) || page < 0 || !(width > 0) || !(height > 0)) throw failure;
  }
  return value as number[];
}

function checkContacts(value: unknown, starts: number): number[] {
  const failure = new RecordingError('Файл записи повреждён: поток касаний.');
  if (!Array.isArray(value) || value.length % CONTACT_STRIDE !== 0 || value.length / CONTACT_STRIDE > starts) throw failure;
  for (let index = 0; index < value.length; index += CONTACT_STRIDE) {
    for (let field = 0; field < CONTACT_STRIDE; field += 1) {
      if (!finite(value[index + field]) || value[index + field] < (field === 1 ? -1e9 : 0) || Math.abs(value[index + field]) > 1e9) throw failure;
    }
    const family = value[index + 2];
    if (!Number.isInteger(value[index + 1]) || (family !== FAMILY.pointer && family !== FAMILY.touch)) throw failure;
  }
  return value as number[];
}

function checkLines(value: unknown): Array<[number, string]> {
  const failure = new RecordingError('Файл записи повреждён: список линий.');
  if (!Array.isArray(value) || value.length > MAX_SAMPLES) throw failure;
  return value.map(entry => {
    if (!Array.isArray(entry) || entry.length !== 2 || !finite(entry[0]) || entry[0] < 0 || typeof entry[1] !== 'string' || entry[1].length > 24) throw failure;
    return [entry[0], entry[1]] as [number, string];
  });
}

function checkContext(value: unknown): RecordingContext {
  const failure = new RecordingError('Файл записи повреждён: условия записи.');
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw failure;
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > MAX_CONTEXT_KEYS) throw failure;
  // A plain object without a prototype: a key such as __proto__ stays a key.
  const context: RecordingContext = Object.create(null);
  for (const [key, entry] of entries) {
    const allowed = entry === null || typeof entry === 'boolean' || finite(entry) || (typeof entry === 'string' && entry.length <= MAX_TEXT);
    if (key.length > 40 || !allowed) throw failure;
    context[key] = entry as RecordingContext[string];
  }
  return context;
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
  const size = (value: unknown): value is number => finite(value) && value > 0 && value <= 100_000;
  if (!board || typeof board !== 'object' || !size(board.width) || !size(board.height)) throw new RecordingError('Файл записи повреждён: нет размера доски.');
  if (!size(file.devicePixelRatio) || typeof file.userAgent !== 'string' || file.userAgent.length > 512
      || typeof file.createdAt !== 'string' || file.createdAt.length > 40
      || !finite(file.durationMs) || file.durationMs < 0 || file.durationMs > MAX_DURATION_MS + 1000) {
    throw new RecordingError('Файл записи повреждён: неверный заголовок.');
  }
  const pointer = checkStream(file.pointer, 'pointer'), touch = checkStream(file.touch, 'touch');
  if ((pointer.length + touch.length) / SAMPLE_STRIDE > MAX_SAMPLES) throw new RecordingError('В записи слишком много точек.');
  if (!pointer.length && !touch.length) throw new RecordingError('В записи нет ни одной точки.');
  const starts = contactStarts(pointer) + contactStarts(touch);
  const stamps = file.stamps;
  if (stamps !== undefined && !(Array.isArray(stamps) && stamps.length === 2 && stamps.every(value => finite(value) && value >= 0))) {
    throw new RecordingError('Файл записи повреждён: неверный заголовок.');
  }
  return {
    format: RECORDING_FORMAT, version: RECORDING_VERSION, createdAt: file.createdAt, userAgent: file.userAgent,
    devicePixelRatio: file.devicePixelRatio, board: { width: board.width, height: board.height }, durationMs: file.durationMs,
    pointer, touch, pages: checkPages(file.pages ?? [], starts),
    ...(file.contacts === undefined ? {} : { contacts: checkContacts(file.contacts, starts) }),
    ...(file.lines === undefined ? {} : { lines: checkLines(file.lines) }),
    ...(stamps === undefined ? {} : { stamps: [stamps[0], stamps[1]] as [number, number] }),
    ...(file.context === undefined ? {} : { context: checkContext(file.context) }),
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

/**
 * An app that shows the site in its own web view (the school's iPad app does)
 * decides itself what a link may open, and a download link leads nowhere there.
 */
function appleWebView(nav: Navigator): boolean {
  const agent = nav.userAgent ?? '';
  const appleMobile = /iPad|iPhone|iPod/.test(agent) || (/Macintosh/.test(agent) && (nav.maxTouchPoints ?? 0) > 1);
  return appleMobile && !/Version\/[\d.]+.*Safari|CriOS|FxiOS|EdgiOS/.test(agent);
}

export const SAVE_BLOCKED = 'В приложении файл записи сохранить не получается. Откройте «Тест доски» в Safari и запишите почерк там.';

function shareable(nav: Navigator, file: File | null): file is File {
  if (!file || typeof nav.share !== 'function' || typeof nav.canShare !== 'function') return false;
  try { return nav.canShare({ files: [file] }); } catch { return false; }
}

function recordingFile(text: string, name: string): File | null {
  try { return new File([text], name, { type: 'application/json' }); } catch { return null; /* an old WebView without the File constructor */ }
}

/** False where a recording could be made but not taken out of the page: better to say so before the owner writes. */
export function canSaveRecording(nav: Navigator = navigator): boolean {
  return !appleWebView(nav) || shareable(nav, recordingFile('{}', 'mc-board-recording.json'));
}

/**
 * Share sheet where the browser offers one for files (iPad), a download otherwise.
 * 'downloaded' means the download was handed to the browser: whether a file
 * appeared is not something a page can see.
 */
export async function saveRecording(recording: InkRecording, nav: Navigator = navigator, doc: Document = document): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const text = serializeRecording(recording), name = recordingFileName(recording);
  const file = recordingFile(text, name);
  if (shareable(nav, file)) {
    try { await nav.share({ files: [file], title: name }); return 'shared'; }
    catch (error) { if ((error as { name?: string } | null)?.name === 'AbortError') return 'cancelled'; }
  }
  if (appleWebView(nav)) throw new RecordingError(SAVE_BLOCKED);
  try {
    const url = URL.createObjectURL(file ?? new Blob([text], { type: 'application/json' }));
    const link = doc.createElement('a');
    link.href = url; link.download = name; link.rel = 'noopener'; link.style.display = 'none';
    doc.body.appendChild(link);
    link.click();
    link.remove();
    // Safari asks before it downloads; the link has to outlive the question.
    setTimeout(() => URL.revokeObjectURL(url), 10 * 60_000);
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
  /** Recorded contact size in CSS pixels, when the browser gave one. */
  size: readonly [number, number] | null;
}

export interface ReplayPlan {
  steps: ReplayStep[];
  /** The stream the steps were taken from. */
  stream: 'pointer' | 'touch';
  /** Contact starts of the writing device in each stream; they differ when one stream lost a line. */
  starts: { pointer: number; touch: number };
  /** Contacts that started beside the pages (taps on the toolbar): they are not replayed. */
  controls: number;
  /** Board lines by tool as recorded, for example { pen: 3, erase: 1 }; empty when the file does not say. */
  tools: Record<string, number>;
}

/** Page frames by contact and millisecond, so that a long file is planned in one pass. */
function frameIndex(pages: readonly number[]): (id: number, time: number) => readonly number[] | null {
  const index = new Map<string, number[]>();
  for (let frame = 0; frame < pages.length; frame += PAGE_STRIDE) {
    const key = `${pages[frame + 1]}:${Math.floor(pages[frame])}`;
    const list = index.get(key);
    if (list) list.push(frame); else index.set(key, [frame]);
  }
  return (id, time) => {
    for (const bucket of [Math.floor(time), Math.floor(time) - 1, Math.floor(time) + 1]) {
      for (const frame of index.get(`${id}:${bucket}`) ?? []) {
        if (Math.abs(pages[frame] - time) < 1) return pages.slice(frame + 2, frame + PAGE_STRIDE);
      }
    }
    return null;
  };
}

/**
 * One contact at a time of the main writing device (pen before mouse before
 * finger). A resting palm in the recording is left out: it would need a second
 * pointer. Taps beside the pages are left out too: a script-made tap does not
 * press a toolbar button, so the replay draws with the tool selected now.
 *
 * <p>An iPad delivers every contact twice, as Pointer Events and as Touch
 * Events, and the board there draws from the touch ones because the pointer
 * ones can miss the start of a line. So the plan takes the stream that drove
 * the board, unless the other one holds more line starts.
 */
export function replayPlan(recording: InkRecording): ReplayPlan {
  const frameOf = frameIndex(recording.pages);
  // Without any page frame the file does not say where the pages were; every contact is taken.
  const paged = recording.pages.length > 0;
  const streams = { pointer: recording.pointer, touch: recording.touch };
  const starts = { pointer: [0, 0, 0], touch: [0, 0, 0] };
  for (const name of ['pointer', 'touch'] as const) {
    const stream = streams[name];
    for (let index = 0; index < stream.length; index += SAMPLE_STRIDE) {
      if (stream[index + 1] !== PHASE.down || stream[index + 7] === 1) continue;
      if (!paged || frameOf(stream[index + 2], stream[index])) starts[name][stream[index + 3]] += 1;
    }
  }
  const device = starts.pointer[DEVICE.pen] + starts.touch[DEVICE.pen] > 0 ? DEVICE.pen
    : starts.pointer[DEVICE.mouse] > 0 ? DEVICE.mouse : DEVICE.touch;
  const backend = recording.context?.backend;
  const driver = backend === 'ios-touch' || backend === 'legacy-touch' || !recording.pointer.length ? 'touch' : 'pointer';
  const other = driver === 'touch' ? 'pointer' : 'touch';
  const name = starts[other][device] > starts[driver][device] ? other : driver;
  const stream = streams[name], family = name === 'pointer' ? FAMILY.pointer : FAMILY.touch;

  const sizes = new Map<string, readonly [number, number]>();
  const contacts = recording.contacts ?? [];
  for (let index = 0; index < contacts.length; index += CONTACT_STRIDE) {
    if (contacts[index + 2] === family && contacts[index + 3] > 0 && contacts[index + 4] > 0) {
      sizes.set(`${contacts[index + 1]}:${Math.round(contacts[index] * 10)}`, [contacts[index + 3], contacts[index + 4]]);
    }
  }

  const steps: ReplayStep[] = [];
  let active: number | null = null, page: readonly number[] | null = null, coalesced: number[] | null = null;
  let size: readonly [number, number] | null = null;
  let lastTime = -1, shift = 0, controls = 0;
  for (let index = 0; index < stream.length; index += SAMPLE_STRIDE) {
    const time = stream[index], phase = stream[index + 1], id = stream[index + 2];
    if (stream[index + 7] === 1) {
      if (id === active && stream[index + 3] === device) (coalesced ??= []).push(stream[index + 4], stream[index + 5], stream[index + 6]);
      continue;
    }
    if (phase === PHASE.down) {
      const frame = frameOf(id, time);
      if (paged && !frame) { controls += 1; continue; }
      if (stream[index + 3] !== device || active !== null) continue;
      active = id;
      page = frame;
      size = sizes.get(`${id}:${Math.round(time * 10)}`) ?? null;
      // Start with the first line, and cut long waits between lines.
      if (lastTime < 0) shift = time;
      else if (time - shift - lastTime > REPLAY_MAX_IDLE_MS) shift = time - lastTime - REPLAY_MAX_IDLE_MS;
    } else if (id !== active || stream[index + 3] !== device) continue;
    lastTime = Math.max(lastTime, 0, time - shift);
    steps.push({ t: lastTime, phase, device, x: stream[index + 4], y: stream[index + 5], pressure: stream[index + 6],
      page, coalesced: phase === PHASE.move ? coalesced : null, size });
    coalesced = null;
    if (phase === PHASE.up || phase === PHASE.cancel) active = null;
  }
  // The recording was stopped with the pen still down.
  if (active !== null) steps.push({ ...steps[steps.length - 1], phase: PHASE.up, coalesced: null });
  const tools: Record<string, number> = Object.create(null);
  for (const [, tool] of recording.lines ?? []) tools[tool] = (tools[tool] ?? 0) + 1;
  return { steps, stream: name, starts: { pointer: starts.pointer[device], touch: starts.touch[device] }, controls, tools };
}

export function replaySteps(recording: InkRecording): ReplayStep[] {
  return replayPlan(recording).steps;
}

export interface ReplayOutcome {
  /** False when the replay did not reach its end. */
  completed: boolean;
  /** It was stopped from outside (a button, a new board), as opposed to having failed. */
  stopped: boolean;
  /** Contacts that started and were dispatched. */
  lines: number;
  /** Contacts whose start did not land on a page of the board. */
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
  plan: ReplayPlan;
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

/** The nearest ancestor inside the board area that can scroll, if any. */
function scrollerOf(element: Element, root: Element): Element | null {
  for (let node = element.parentElement; node && root.contains(node); node = node.parentElement) {
    const style = getComputedStyle(node);
    const scrolls = (overflow: string, content: number, box: number) => (overflow === 'auto' || overflow === 'scroll') && content > box + 1;
    if (scrolls(style.overflowY, node.scrollHeight, node.clientHeight) || scrolls(style.overflowX, node.scrollWidth, node.clientWidth)) return node;
  }
  return null;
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
 *
 * <p>A line recorded on a page that is not on screen now (an iPad page is
 * taller than its window, later pages are further down) is scrolled to first,
 * and the replay clock stands still until that page is there.
 */
export function replayRecording(recording: InkRecording, env: ReplayEnv): ReplayHandle {
  const plan = replayPlan(recording);
  const steps = plan.steps;
  const now = env.now ?? (() => performance.now());
  const requestFrame = env.requestFrame ?? (callback => window.requestAnimationFrame(callback));
  const cancelFrame = env.cancelFrame ?? (handle => window.cancelAnimationFrame(handle));
  const hit = env.elementFromPoint ?? ((x, y) => document.elementFromPoint(x, y));
  const create = env.createEvent ?? pointerEvent;
  const pageSelector = env.pageSelector ?? '[data-page-index]', surfaceSelector = env.surfaceSelector ?? '.whiteboard__surface';
  const total = steps.length ? steps[steps.length - 1].t : 0;
  const outcome: ReplayOutcome = { completed: false, stopped: false, lines: 0, skipped: 0 };
  let startedAt = now();
  let index = 0, handle = 0, finished = false;
  let target: Element | null = null, fallback: Element | null = null, skipping = false;
  let lastX = 0, lastY = 0;
  let frame = { left: 0, top: 0, scaleX: 1, scaleY: 1, originX: 0, originY: 0, mounted: true };
  // Frames spent bringing the next contact's page on screen, and frames it has been there.
  let revealing = 0, settled = 0, revealed = false;
  let resolve: (value: ReplayOutcome) => void = () => {};
  const done = new Promise<ReplayOutcome>(settle => { resolve = settle; });

  /** Where a recorded position is now: on the same page if it was recorded, else scaled with the board area. */
  const place = (step: ReplayStep) => {
    const root = env.root.getBoundingClientRect();
    if (step.page) {
      const selector = `${pageSelector}[data-page-index="${step.page[0]}"]`;
      const surface = env.root.querySelector(`${selector} ${surfaceSelector}`);
      // A page that was never scrolled to has no surface yet; its own box says where it will be.
      const rect = (surface ?? env.root.querySelector(selector))?.getBoundingClientRect();
      if (rect && rect.width > 0 && rect.height > 0) {
        return { left: rect.left, top: rect.top, scaleX: rect.width / step.page[3], scaleY: rect.height / step.page[4],
          originX: step.page[1], originY: step.page[2], mounted: surface !== null };
      }
    }
    const width = env.root.clientWidth || root.width, height = env.root.clientHeight || root.height;
    return { left: root.left, top: root.top, scaleX: width / recording.board.width || 1, scaleY: height / recording.board.height || 1,
      originX: 0, originY: 0, mounted: !step.page };
  };
  const clientX = (x: number) => frame.left + (x - frame.originX) * frame.scaleX;
  const clientY = (y: number) => frame.top + (y - frame.originY) * frame.scaleY;

  /** Scrolls the board so that the start of this contact is in the middle of what can be seen. */
  const reveal = (step: ReplayStep) => {
    const page = env.root.querySelector(`${pageSelector}[data-page-index="${step.page![0]}"]`);
    const scroller = page && scrollerOf(page, env.root);
    if (!scroller) return;
    const view = scroller.getBoundingClientRect();
    scroller.scrollTop += clientY(step.y) - (view.top + view.height / 2);
    scroller.scrollLeft += clientX(step.x) - (view.left + view.width / 2);
  };

  /** True once the pen may go down: at once for a page that is on screen. */
  const arrived = (step: ReplayStep): boolean => {
    if (!step.page) return true;
    frame = place(step);
    const under = frame.mounted ? hit(clientX(step.x), clientY(step.y)) : null;
    const onBoard = under !== null && env.root.contains(under);
    if (onBoard && !revealed) return true;
    // Given up: the contact is then counted as one that missed the page.
    if (revealing >= REPLAY_REVEAL_FRAMES) return true;
    revealing += 1;
    if (!onBoard) {
      settled = 0;
      // Again every few frames: the page list grows as pages mount.
      if (!revealed || revealing % 10 === 0) reveal(step);
      revealed = true;
      return false;
    }
    settled += 1;
    return settled > REPLAY_SETTLE_FRAMES;
  };

  const dispatch = (type: string, step: ReplayStep, x: number, y: number, coalesced: number[] | null) => {
    // The element under the start may have been replaced by a render since.
    const element = target?.isConnected ? target : fallback?.isConnected ? fallback : null;
    if (!element) return;
    const down = type === 'pointerdown' || type === 'pointermove';
    const base: PointerEventInit = {
      bubbles: true, cancelable: true, composed: true, view: window, isPrimary: true,
      pointerId: REPLAY_POINTER_ID, pointerType: POINTER_TYPE[step.device], width: step.size?.[0] ?? 1, height: step.size?.[1] ?? 1,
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
      const under = Number.isFinite(x) && Number.isFinite(y) ? hit(x, y) : null;
      skipping = !under || !env.root.contains(under);
      if (skipping) { outcome.skipped += 1; return; }
      target = under;
      fallback = under!.closest(surfaceSelector) ?? under!.parentElement;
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

  const finish = (completed: boolean, stopped = false) => {
    if (finished) return;
    finished = true;
    outcome.stopped = stopped;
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
      let elapsed = now() - startedAt;
      while (index < steps.length && steps[index].t <= elapsed) {
        const step = steps[index];
        if (step.phase === PHASE.down) {
          const waited = revealing > 0, here = arrived(step);
          // The replay clock stands still while the page comes into view, and goes on as the pen goes down.
          if (waited || !here) {
            startedAt = now() - step.t;
            elapsed = step.t;
          }
          if (!here) break;
          revealing = settled = 0;
          revealed = false;
        }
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
      previous = now() - startedAt;
    } catch { finish(false); return; }
    if (index >= steps.length) finish(true);
    else handle = requestFrame(tick);
  };
  handle = requestFrame(tick);

  return {
    stop: () => finish(false, true),
    done,
    progress: () => ({ ms: finished && outcome.completed ? total : Math.min(total, Math.max(0, now() - startedAt)), total }),
    plan,
  };
}
