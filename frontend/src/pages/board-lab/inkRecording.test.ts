import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEVICE, FAMILY, InkRecorder, type InkRecording, MAX_DURATION_MS, MAX_FILE_BYTES, MAX_SAMPLES, PHASE, RECORDING_FORMAT,
  REPLAY_MAX_IDLE_MS, REPLAY_POINTER_ID, REPLAY_REVEAL_FRAMES, REPLAY_SETTLE_FRAMES, RecordingError, type RecorderEnv, SAMPLE_STRIDE, SAVE_BLOCKED,
  canSaveRecording, parseRecording, readRecordingFile, recordingFileName, replayPlan, replayRecording, replaySteps, saveRecording, serializeRecording,
} from './inkRecording';

function place(element: Element, left: number, top: number, width: number, height: number) {
  element.getBoundingClientRect = () => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) });
  Object.defineProperty(element, 'clientWidth', { value: width, configurable: true });
  Object.defineProperty(element, 'clientHeight', { value: height, configurable: true });
}

/** A board area at (0, 100), 800 by 600, with one page surface at (200, 150), 400 by 500. */
function board() {
  const root = document.body.appendChild(document.createElement('main'));
  const page = root.appendChild(document.createElement('article'));
  page.setAttribute('data-page-index', '0');
  const surface = page.appendChild(document.createElement('div'));
  surface.className = 'whiteboard__surface';
  const canvas = surface.appendChild(document.createElement('canvas'));
  const outside = document.body.appendChild(document.createElement('button'));
  place(root, 0, 100, 800, 600);
  place(surface, 200, 150, 400, 500);
  return { root, page, surface, canvas, outside };
}

function fire(target: Element, type: string, props: Record<string, unknown>, stamp: number) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  for (const [key, value] of Object.entries({ ...props, timeStamp: stamp })) Object.defineProperty(event, key, { value });
  target.dispatchEvent(event);
}

const pen = (x: number, y: number, pressure: number, extra: Record<string, unknown> = {}) =>
  ({ pointerType: 'pen', pointerId: 5, clientX: x, clientY: y, pressure, ...extra });
const stylus = (x: number, y: number, force: number) =>
  ({ changedTouches: [{ identifier: 2, touchType: 'stylus', clientX: x, clientY: y, force }] });

function record(env: Partial<RecorderEnv> = {}) {
  const { root, canvas, outside } = board();
  const clock = { time: 1000 };
  const recorder = new InkRecorder({ root: () => root, now: () => clock.time, userAgent: 'test agent', devicePixelRatio: () => 2, ...env });
  const at = (time: number, run: () => void) => { clock.time = time; run(); };
  return { root, canvas, outside, clock, recorder, at };
}

/** One short line: down, one move, up. */
function line(time: number, id: number, device: number, x: number) {
  return [
    time, PHASE.down, id, device, x, 100, 0.4, 0,
    time + 10, PHASE.move, id, device, x + 10, 110, 0.5, 0,
    time + 20, PHASE.up, id, device, x + 10, 110, 0, 0,
  ];
}
/** The page frame the recorder stores for a contact that went down on the page. */
const frame = (time: number, id: number) => [time, id, 0, 200, 50, 400, 500];

function recording(overrides: Partial<InkRecording> = {}): InkRecording {
  return {
    format: RECORDING_FORMAT, version: 1, createdAt: '2026-12-09T10:11:12.000Z', userAgent: 'test agent', devicePixelRatio: 2,
    board: { width: 800, height: 600 }, durationMs: 500,
    pointer: [
      100, PHASE.down, 5, DEVICE.pen, 300, 100, 0.4, 0,
      110, PHASE.move, 5, DEVICE.pen, 310, 110, 0.5, 0,
      120, PHASE.move, 5, DEVICE.pen, 320, 120, 0.6, 0,
      130, PHASE.move, 5, DEVICE.pen, 330, 130, 0.7, 0,
      140, PHASE.up, 5, DEVICE.pen, 330, 130, 0, 0,
    ],
    touch: [], pages: [100, 5, 0, 200, 50, 400, 500],
    ...overrides,
  };
}

afterEach(() => { document.body.innerHTML = ''; vi.useRealTimers(); });

describe('handwriting recorder', () => {
  it('records pointer and touch input as separate streams, relative to the board area', () => {
    const { recorder, canvas, outside, at } = record();
    expect(recorder.start()).toBe(true);
    at(1010, () => fire(canvas, 'pointerdown', pen(250, 300, 0.4), 1010));
    at(1011, () => fire(canvas, 'touchstart', stylus(250, 300, 0.4), 1011));
    at(1027, () => fire(canvas, 'pointermove', pen(260, 310, 0.5, { getCoalescedEvents: () => [
      { timeStamp: 1022, clientX: 255, clientY: 305, pressure: 0.45 }, { timeStamp: 1026, clientX: 260, clientY: 310, pressure: 0.5 },
    ] }), 1026));
    // A single coalesced entry is the event itself and is not stored twice.
    at(1030, () => fire(canvas, 'pointermove', pen(262.123, 311.987, 2, { getCoalescedEvents: () => [{ timeStamp: 1030, clientX: 262, clientY: 312, pressure: 0.5 }] }), 1030));
    at(1031, () => fire(canvas, 'touchmove', stylus(262, 312, 0.5), 1031));
    at(1035, () => fire(outside, 'pointermove', pen(900, 900, 0.5), 1035));
    at(1040, () => fire(canvas, 'pointerup', pen(262, 312, 0), 1040));
    at(1041, () => fire(canvas, 'touchend', stylus(262, 312, 0), 1041));
    expect(recorder).toMatchObject({ recording: true, samples: 9, elapsedMs: 41 });
    const saved = at(1500, () => {}) ?? recorder.stop();
    expect(saved).toMatchObject({
      format: 'mc-ink-recording', version: 1, userAgent: 'test agent', devicePixelRatio: 2, board: { width: 800, height: 600 }, durationMs: 500,
    });
    expect(saved?.pointer).toEqual([
      10, PHASE.down, 5, DEVICE.pen, 250, 200, 0.4, 0,
      22, PHASE.move, 5, DEVICE.pen, 255, 205, 0.45, 1,
      26, PHASE.move, 5, DEVICE.pen, 260, 210, 0.5, 1,
      26, PHASE.move, 5, DEVICE.pen, 260, 210, 0.5, 0,
      30, PHASE.move, 5, DEVICE.pen, 262.12, 211.99, 1, 0,
      40, PHASE.up, 5, DEVICE.pen, 262, 212, 0, 0,
    ]);
    expect(saved?.touch).toEqual([
      11, PHASE.down, 2, DEVICE.pen, 250, 200, 0.4, 0,
      31, PHASE.move, 2, DEVICE.pen, 262, 212, 0.5, 0,
      41, PHASE.up, 2, DEVICE.pen, 262, 212, 0, 0,
    ]);
    // The page under each contact start: time, contact, page index and its frame in the board area.
    expect(saved?.pages).toEqual([10, 5, 0, 200, 50, 400, 500, 11, 2, 0, 200, 50, 400, 500]);
    // Every contact start with its event family; these events carried no contact size.
    expect(saved?.contacts).toEqual([10, 5, FAMILY.pointer, 0, 0, 11, 2, FAMILY.touch, 0, 0]);
    // All seven events were timed by their own stamps.
    expect(saved?.stamps).toEqual([7, 0]);
    expect(recorder).toMatchObject({ recording: false, current: saved, stopReason: 'manual', elapsedMs: 500, saved: false, empty: false });
    expect(parseRecording(serializeRecording(saved!))).toEqual(saved);
    expect(recordingFileName({ ...saved!, createdAt: '2026-12-09T10:11:12.345Z' })).toBe('mc-board-recording-20261209101112.json');

    // Stopped: nothing more is recorded and the listeners are gone.
    fire(canvas, 'pointerdown', pen(250, 300, 0.4), 2000);
    expect(recorder.samples).toBe(9);
    expect(recorder.stop()).toBeNull();
  });

  it('does not start without a board', () => {
    expect(new InkRecorder({ root: () => null }).start()).toBe(false);
  });

  it('stops by itself at the sample limit', () => {
    const { recorder, canvas, at } = record();
    recorder.start();
    at(1001, () => fire(canvas, 'pointerdown', pen(10, 200, 0.5), 1001));
    const burst = Array.from({ length: 1000 }, (_, index) => ({ timeStamp: 1001, clientX: index, clientY: 200, pressure: 0.5 }));
    for (let index = 0; index < 200 && recorder.recording; index += 1) {
      at(1001 + index, () => fire(canvas, 'pointermove', pen(10, 200, 0.5, { getCoalescedEvents: () => burst }), 1001 + index));
    }
    expect(recorder).toMatchObject({ recording: false, stopReason: 'samples', samples: MAX_SAMPLES });
    expect(recorder.current!.pointer).toHaveLength(MAX_SAMPLES * SAMPLE_STRIDE);
    expect(() => parseRecording(serializeRecording(recorder.current!))).not.toThrow();
  });

  it('stops by itself after five minutes', () => {
    vi.useFakeTimers();
    const { recorder, canvas, clock } = record();
    recorder.start();
    fire(canvas, 'pointerdown', pen(250, 300, 0.4), 1000);
    vi.advanceTimersByTime(MAX_DURATION_MS - 1);
    expect(recorder.recording).toBe(true);
    clock.time = 1000 + MAX_DURATION_MS;
    vi.advanceTimersByTime(1);
    expect(recorder).toMatchObject({ recording: false, stopReason: 'time' });
    expect(recorder.current).toMatchObject({ durationMs: MAX_DURATION_MS });
  });

  it('never keeps a sample from after the five minutes, even when its own timer is late', () => {
    // A busy page can run the timer a second or more late; the file must still open.
    const { recorder, canvas, at } = record({ setTimeout: () => 0, clearTimeout: () => {} });
    recorder.start();
    at(1010, () => fire(canvas, 'pointerdown', pen(250, 300, 0.4), 1010));
    const late = 1000 + MAX_DURATION_MS + 1500;
    at(late, () => fire(canvas, 'pointermove', pen(260, 300, 0.4), late));
    expect(recorder).toMatchObject({ recording: false, stopReason: 'time', samples: 1 });
    expect(recorder.current).toMatchObject({ durationMs: MAX_DURATION_MS, pointer: [10, PHASE.down, 5, DEVICE.pen, 250, 200, 0.4, 0] });
    expect(() => parseRecording(serializeRecording(recorder.current!))).not.toThrow();
  });

  it('loads an opened recording in place of the recorded one', () => {
    const { recorder } = record();
    recorder.start(); recorder.stop('time');
    const opened = recording();
    recorder.load(opened);
    expect(recorder).toMatchObject({ current: opened, stopReason: null, saved: true, empty: false });
  });

  it('leaves a mouse or a hovering pen that is not drawing out of the recording', () => {
    const { recorder, canvas, at } = record();
    recorder.start();
    for (let index = 0; index < 50; index += 1) at(1001 + index, () => fire(canvas, 'pointermove', pen(100 + index, 200, 0), 1001 + index));
    expect(recorder.samples).toBe(0);
    at(1100, () => fire(canvas, 'pointerdown', pen(250, 300, 0.4), 1100));
    at(1110, () => fire(canvas, 'pointermove', pen(260, 300, 0.4), 1110));
    // Another pointer hovering meanwhile is still nobody's line.
    at(1112, () => fire(canvas, 'pointermove', { ...pen(400, 300, 0), pointerId: 6, pointerType: 'mouse' }, 1112));
    at(1120, () => fire(canvas, 'pointerup', pen(260, 300, 0), 1120));
    at(1130, () => fire(canvas, 'pointermove', pen(270, 300, 0), 1130));
    expect(recorder.samples).toBe(3);
    expect(recorder.stop()?.pointer.filter((_, index) => index % SAMPLE_STRIDE === 1)).toEqual([PHASE.down, PHASE.move, PHASE.up]);
  });

  it('keeps the recording it had when a new one ends without any input', () => {
    const { recorder, canvas, at } = record();
    recorder.start();
    at(1010, () => fire(canvas, 'pointerdown', pen(250, 300, 0.4), 1010));
    const first = recorder.stop();
    expect(first).not.toBeNull();
    // A stray press on the record button and then on stop.
    recorder.start();
    expect(recorder.stop()).toBeNull();
    expect(recorder).toMatchObject({ current: first, empty: true, saved: false, stopReason: 'manual' });
    recorder.markSaved();
    expect(recorder.saved).toBe(true);
    recorder.start();
    expect(recorder.empty).toBe(false);
    at(1020, () => fire(canvas, 'pointerdown', pen(250, 300, 0.4), 1020));
    const second = recorder.stop();
    expect(recorder).toMatchObject({ current: second, empty: false, saved: false });
    expect(second).not.toBe(first);
  });

  it('tells its listeners at once when a recording starts, stops by itself, is opened or saved', () => {
    vi.useFakeTimers();
    const { recorder, canvas } = record();
    const seen: string[] = [];
    const unsubscribe = recorder.subscribe(() => seen.push(recorder.recording ? 'recording' : recorder.stopReason ?? 'idle'));
    recorder.subscribe(() => { throw new Error('a broken panel'); });
    recorder.start();
    fire(canvas, 'pointerdown', pen(250, 300, 0.4), 1000);
    vi.advanceTimersByTime(MAX_DURATION_MS);
    expect(seen).toEqual(['recording', 'time']);
    recorder.markSaved();
    recorder.load(recording());
    expect(seen).toEqual(['recording', 'time', 'time', 'idle']);
    unsubscribe();
    recorder.start();
    expect(seen).toHaveLength(4);
  });

  it('writes down how the recording was made: the board, the lines and their tools, the size of each contact', () => {
    const context = vi.fn(() => ({ backend: 'ios-touch', preview: true, inputMode: 'stylus', windowWidth: 820 }));
    const { recorder, canvas, at } = record({ context });
    recorder.noteLine('pen');
    recorder.start();
    at(1010, () => fire(canvas, 'pointerdown', pen(250, 300, 0.4, { width: 0.5, height: 0.5 }), 1010));
    at(1011, () => fire(canvas, 'touchstart', { changedTouches: [{ identifier: 2, touchType: 'direct', clientX: 250, clientY: 300, force: 0, radiusX: 24.123, radiusY: 30 }] }, 1011));
    at(1012, () => recorder.noteLine('erase'));
    // A stamp from another clock: the listener's own clock stands in, and the file says so.
    at(1020, () => fire(canvas, 'pointerup', pen(250, 300, 0), 1_700_000_000_000));
    const saved = recorder.stop()!;
    expect(context).toHaveBeenCalledTimes(1);
    expect(saved.context).toEqual({ backend: 'ios-touch', preview: true, inputMode: 'stylus', windowWidth: 820 });
    expect(saved.lines).toEqual([[12, 'erase']]);
    expect(saved.contacts).toEqual([10, 5, FAMILY.pointer, 0.5, 0.5, 11, 2, FAMILY.touch, 48.25, 60]);
    expect(saved.stamps).toEqual([2, 1]);
    expect(parseRecording(serializeRecording(saved))).toEqual(saved);
    recorder.noteLine('pen');
    expect(recorder.current!.lines).toEqual([[12, 'erase']]);
  });

  it('records all the same when the page cannot say how', () => {
    const { recorder, canvas, at } = record({ context: () => { throw new Error('no toolbar yet'); } });
    expect(recorder.start()).toBe(true);
    at(1010, () => fire(canvas, 'pointerdown', pen(250, 300, 0.4), 1010));
    expect(recorder.stop()).toMatchObject({ pointer: [10, PHASE.down, 5, DEVICE.pen, 250, 200, 0.4, 0] });
    expect(recorder.current).not.toHaveProperty('context');
  });
});

describe('recording files', () => {
  const broken = (change: (file: Record<string, unknown>) => void) => {
    const file = JSON.parse(serializeRecording(recording()));
    change(file);
    return JSON.stringify(file);
  };

  it.each([
    ['not JSON', 'pen pen pen', 'не удалось прочитать'],
    ['another JSON file', '{"name":"homework"}', 'Это не файл записи почерка.'],
    ['null', 'null', 'Это не файл записи почерка.'],
    ['a newer version', broken(file => { file.version = 2; }), 'в другой версии (2)'],
    ['no version', broken(file => { delete file.version; }), 'в другой версии (неизвестной)'],
    ['no board size', broken(file => { file.board = { width: 800 }; }), 'нет размера доски'],
    ['a zero board', broken(file => { file.board = { width: 0, height: 600 }; }), 'нет размера доски'],
    ['a bad pixel ratio', broken(file => { file.devicePixelRatio = '2'; }), 'неверный заголовок'],
    ['an endless user agent', broken(file => { file.userAgent = 'x'.repeat(600); }), 'неверный заголовок'],
    ['a negative duration', broken(file => { file.durationMs = -1; }), 'неверный заголовок'],
    ['a stream that is no list', broken(file => { file.pointer = { 0: 1 }; }), 'поток pointer'],
    ['a torn sample', broken(file => { (file.pointer as number[]).pop(); }), 'поток pointer'],
    ['a text among the numbers', broken(file => { (file.pointer as unknown[])[4] = '300'; }), 'не число'],
    ['an infinite number', broken(file => { (file.pointer as unknown[])[4] = null; }), 'не число'],
    ['an unknown phase', broken(file => { (file.pointer as number[])[1] = 7; }), 'недопустимое значение'],
    ['an unknown device', broken(file => { (file.touch as number[]).push(1, 0, 1, 3, 0, 0, 0, 0); }), 'потоке touch'],
    ['pressure out of range', broken(file => { (file.pointer as number[])[6] = 1.5; }), 'недопустимое значение'],
    ['a time before the start', broken(file => { (file.pointer as number[])[0] = -5; }), 'недопустимое значение'],
    ['a position far off', broken(file => { (file.pointer as number[])[5] = 1e9; }), 'недопустимое значение'],
    ['no samples at all', broken(file => { file.pointer = []; }), 'нет ни одной точки'],
    ['bad page frames', broken(file => { file.pages = [1, 2, 3]; }), 'поток страниц'],
    ['a page frame without a width', broken(file => { file.pages = [100, 5, 0, 200, 50, 0, 500]; }), 'поток страниц'],
    ['a page frame turned inside out', broken(file => { file.pages = [100, 5, 0, 200, 50, 400, -500]; }), 'поток страниц'],
    ['half a page index', broken(file => { file.pages = [100, 5, 0.5, 200, 50, 400, 500]; }), 'поток страниц'],
    ['a negative page index', broken(file => { file.pages = [100, 5, -1, 200, 50, 400, 500]; }), 'поток страниц'],
    ['more page frames than lines', broken(file => { file.pages = [...frame(100, 5), ...frame(100, 5)]; }), 'поток страниц'],
    ['torn contact sizes', broken(file => { file.contacts = [100, 5, 0, 1]; }), 'поток касаний'],
    ['a contact of an unknown family', broken(file => { file.contacts = [100, 5, 2, 1, 1]; }), 'поток касаний'],
    ['a negative contact size', broken(file => { file.contacts = [100, 5, 0, -1, 1]; }), 'поток касаний'],
    ['more contact sizes than lines', broken(file => { file.contacts = [100, 5, 0, 1, 1, 100, 5, 0, 1, 1]; }), 'поток касаний'],
    ['lines that are no list', broken(file => { file.lines = 'pen'; }), 'список линий'],
    ['a line without a tool', broken(file => { file.lines = [[100]]; }), 'список линий'],
    ['a line with an endless tool name', broken(file => { file.lines = [[100, 'x'.repeat(25)]]; }), 'список линий'],
    ['conditions that are a list', broken(file => { file.context = [1]; }), 'условия записи'],
    ['a nested condition', broken(file => { file.context = { backend: { name: 'pointer' } }; }), 'условия записи'],
    ['an endless condition', broken(file => { file.context = { backend: 'x'.repeat(121) }; }), 'условия записи'],
    ['bad stamp counts', broken(file => { file.stamps = [1, -1]; }), 'неверный заголовок'],
  ])('rejects %s', (_name, text, message) => {
    expect(() => parseRecording(text)).toThrow(RecordingError);
    expect(() => parseRecording(text)).toThrow(message);
  });

  it('rejects more samples than a recording can hold', () => {
    const sample = [1, PHASE.move, 1, DEVICE.pen, 1, 1, 0.5, 0];
    const pointer = Array.from({ length: MAX_SAMPLES + 1 }).flatMap(() => sample);
    expect(() => parseRecording(JSON.stringify({ ...recording(), pointer }))).toThrow('слишком много точек');
  });

  it('accepts a recording without page frames', () => {
    expect(parseRecording(broken(file => { delete file.pages; })).pages).toEqual([]);
  });

  it('accepts a recording made before the extra facts were written, and one that has them', () => {
    const old = parseRecording(serializeRecording(recording()));
    for (const key of ['contacts', 'lines', 'stamps', 'context']) expect(old).not.toHaveProperty(key);
    const facts = { contacts: [100, 5, FAMILY.pointer, 2, 3], lines: [[100, 'pen']] as Array<[number, string]>, stamps: [5, 0] as [number, number],
      context: { backend: 'pointer', preview: false, seeded: 300, inputMode: null } };
    expect(parseRecording(serializeRecording(recording(facts)))).toEqual(recording(facts));
  });

  it('keeps a hostile key in the conditions a plain key', () => {
    const parsed = parseRecording(`${serializeRecording(recording()).slice(0, -1)},"context":{"__proto__":"x","constructor":"y"}}`);
    expect(Object.getPrototypeOf(parsed.context)).toBeNull();
    expect(Object.keys(parsed.context!).sort()).toEqual(['__proto__', 'constructor']);
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });

  it('plans a long recording in one pass over its page frames', () => {
    // 20 000 lines, each with its page frame: the plan must not look through all frames for every line.
    const pointer: number[] = [], pages: number[] = [];
    for (let index = 0; index < 20_000; index += 1) {
      pointer.push(index * 10, PHASE.down, 5, DEVICE.pen, 300, 100, 0.4, 0, index * 10 + 5, PHASE.up, 5, DEVICE.pen, 300, 100, 0, 0);
      pages.push(...frame(index * 10, 5));
    }
    const parsed = parseRecording(serializeRecording(recording({ pointer, pages })));
    const started = performance.now();
    const plan = replayPlan(parsed);
    expect(plan.steps).toHaveLength(40_000);
    expect(plan.steps.every(step => step.page !== null)).toBe(true);
    expect(plan.controls).toBe(0);
    // The old plan took seconds for this; the bound is loose so that a slow machine does not trip it.
    expect(performance.now() - started).toBeLessThan(1500);
  });

  it('reads a file and refuses one that is too large before reading it', async () => {
    const text = serializeRecording(recording());
    await expect(readRecordingFile(new File([text], 'recording.json'))).resolves.toEqual(recording());
    const read = vi.fn(async () => text);
    await expect(readRecordingFile({ size: MAX_FILE_BYTES + 1, text: read } as unknown as Blob)).rejects.toThrow('слишком большой');
    expect(read).not.toHaveBeenCalled();
    await expect(readRecordingFile({ size: 10, text: async () => { throw new Error('gone'); } } as unknown as Blob)).rejects.toThrow('Не удалось прочитать файл.');
    await expect(readRecordingFile(new File(['{}'], 'other.json'))).rejects.toThrow('Это не файл записи почерка.');
  });

  describe('saving', () => {
    const urls = () => {
      const create = vi.fn(() => 'blob:recording'), revoke = vi.fn();
      Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
      return { create, revoke };
    };

    it('shares the file where the browser can share files', async () => {
      const share = vi.fn(async (_data: ShareData) => {});
      const result = await saveRecording(recording(), { canShare: () => true, share } as unknown as Navigator);
      expect(result).toBe('shared');
      const file = share.mock.calls[0][0].files![0];
      expect(file.name).toBe('mc-board-recording-20261209101112.json');
      expect(file.type).toBe('application/json');
    });

    it('treats a dismissed share sheet as a cancel, not an error', async () => {
      const share = vi.fn(async () => { throw Object.assign(new Error('dismissed'), { name: 'AbortError' }); });
      await expect(saveRecording(recording(), { canShare: () => true, share } as unknown as Navigator)).resolves.toBe('cancelled');
    });

    const WEBVIEW = 'Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
    const SAFARI = 'Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
    const DESKTOP_SITE = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)';

    it.each([
      ['has no share sheet', {}],
      ['cannot share files', { canShare: () => false, share: vi.fn() }],
      ['refuses the share', { canShare: () => true, share: async () => { throw Object.assign(new Error('no'), { name: 'NotAllowedError' }); } }],
    ])('says plainly that nothing was saved in the iPad app when it %s, and does not pretend to download', async (_name, share) => {
      const { create } = urls();
      const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
      for (const nav of [{ userAgent: WEBVIEW }, { userAgent: DESKTOP_SITE, maxTouchPoints: 5 }]) {
        const failure = saveRecording(recording(), { ...nav, ...share } as unknown as Navigator);
        await expect(failure).rejects.toThrow(RecordingError);
        await expect(failure).rejects.toThrow(SAVE_BLOCKED);
      }
      // The app opens only links to the school's own site: a download link would go nowhere.
      expect(click).not.toHaveBeenCalled();
      expect(create).not.toHaveBeenCalled();
      click.mockRestore();
    });

    it('still downloads in Safari on the iPad and in other browsers there', async () => {
      urls();
      const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
      for (const userAgent of [SAFARI, `${DESKTOP_SITE} Version/17.4 Safari/605.1.15`, WEBVIEW.replace('Mobile/', 'CriOS/126.0 Mobile/')]) {
        await expect(saveRecording(recording(), { userAgent, maxTouchPoints: 5 } as unknown as Navigator)).resolves.toBe('downloaded');
      }
      expect(click).toHaveBeenCalledTimes(3);
      click.mockRestore();
    });

    it('knows before a recording is made whether it could be saved here', () => {
      expect(canSaveRecording({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126' } as Navigator)).toBe(true);
      expect(canSaveRecording({ userAgent: SAFARI } as Navigator)).toBe(true);
      expect(canSaveRecording({ userAgent: WEBVIEW } as Navigator)).toBe(false);
      expect(canSaveRecording({ userAgent: WEBVIEW, canShare: () => true, share: vi.fn() } as unknown as Navigator)).toBe(true);
      expect(canSaveRecording({ userAgent: WEBVIEW, canShare: () => { throw new Error('no'); }, share: vi.fn() } as unknown as Navigator)).toBe(false);
    });

    it('keeps the download link alive long enough for Safari to ask its question', async () => {
      vi.useFakeTimers();
      const { revoke } = urls();
      const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
      await saveRecording(recording(), {} as Navigator);
      vi.advanceTimersByTime(5 * 60_000);
      expect(revoke).not.toHaveBeenCalled();
      vi.advanceTimersByTime(5 * 60_000);
      expect(revoke).toHaveBeenCalledWith('blob:recording');
      click.mockRestore();
    });

    it('downloads the file when sharing is not offered or fails', async () => {
      const { create } = urls();
      const clicked: string[] = [];
      const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { clicked.push(this.download); });
      await expect(saveRecording(recording(), { canShare: () => false, share: vi.fn() } as unknown as Navigator)).resolves.toBe('downloaded');
      await expect(saveRecording(recording(), {} as Navigator)).resolves.toBe('downloaded');
      const failing = vi.fn(async () => { throw new Error('not allowed'); });
      await expect(saveRecording(recording(), { canShare: () => true, share: failing } as unknown as Navigator)).resolves.toBe('downloaded');
      expect(clicked).toEqual(Array(3).fill('mc-board-recording-20261209101112.json'));
      expect(create).toHaveBeenCalledTimes(3);
      expect(document.querySelector('a')).toBeNull();
      click.mockRestore();
    });

    it('says so in Russian when neither way works', async () => {
      Object.assign(URL, { createObjectURL: () => { throw new Error('no blobs here'); } });
      await expect(saveRecording(recording(), {} as Navigator)).rejects.toThrow('Не удалось сохранить запись на этом устройстве.');
    });
  });
});

describe('replay plan', () => {
  it('starts at the first line, keeps the timing inside it and cuts long waits between lines', () => {
    const second = [
      9000, PHASE.down, 5, DEVICE.pen, 400, 200, 0.4, 0,
      9010, PHASE.up, 5, DEVICE.pen, 400, 200, 0, 0,
    ];
    const steps = replaySteps(recording({ pointer: [...recording().pointer, ...second], pages: [...recording().pages, 9000, 5, 1, 210, 600, 400, 500] }));
    expect(steps.map(step => [step.t, step.phase])).toEqual([
      [0, PHASE.down], [10, PHASE.move], [20, PHASE.move], [30, PHASE.move], [40, PHASE.up],
      [40 + REPLAY_MAX_IDLE_MS, PHASE.down], [50 + REPLAY_MAX_IDLE_MS, PHASE.up],
    ]);
    expect(steps[0]).toMatchObject({ x: 300, y: 100, pressure: 0.4, device: DEVICE.pen, page: [0, 200, 50, 400, 500], size: null });
    expect(steps[5].page).toEqual([1, 210, 600, 400, 500]);
  });

  it('leaves out the taps beside the pages and counts them, with the tools the lines were drawn with', () => {
    // Two lines on the page and, between them, a tap on the eraser button: that tap has no page frame.
    const tap = [200, PHASE.down, 5, DEVICE.pen, 40, 20, 0.3, 0, 230, PHASE.up, 5, DEVICE.pen, 40, 20, 0, 0];
    const plan = replayPlan(recording({
      pointer: [...line(100, 5, DEVICE.pen, 300), ...tap, ...line(400, 5, DEVICE.pen, 340)],
      pages: [...frame(100, 5), ...frame(400, 5)],
      lines: [[100, 'pen'], [400, 'erase']],
    }));
    expect(plan.steps.filter(step => step.phase === PHASE.down).map(step => step.x)).toEqual([300, 340]);
    expect(plan.steps).toHaveLength(6);
    expect(plan.controls).toBe(1);
    expect({ ...plan.tools }).toEqual({ pen: 1, erase: 1 });
    expect(plan).toMatchObject({ stream: 'pointer', starts: { pointer: 2, touch: 0 } });
  });

  it('takes every contact of a file that does not say where its pages were', () => {
    const plan = replayPlan(recording({ pointer: [...line(100, 5, DEVICE.pen, 300), ...line(400, 5, DEVICE.pen, 340)], pages: [] }));
    expect(plan.steps.filter(step => step.phase === PHASE.down)).toHaveLength(2);
    expect(plan.controls).toBe(0);
    expect({ ...plan.tools }).toEqual({});
  });

  describe('choosing between the two streams of an iPad', () => {
    const touch = [...line(100, 0, DEVICE.pen, 300), ...line(400, 0, DEVICE.pen, 340), ...line(700, 0, DEVICE.pen, 380)];
    const touchFrames = [...frame(100, 0), ...frame(400, 0), ...frame(700, 0)];
    const downs = (file: InkRecording) => replayPlan(file).steps.filter(step => step.phase === PHASE.down).map(step => step.x);

    it('takes the touch stream when the pointer stream lost the start of a line', () => {
      // The middle line has its moves and its end among the pointer events, but no start.
      const pointer = [...line(101, 5, DEVICE.pen, 300), ...line(401, 5, DEVICE.pen, 340).slice(SAMPLE_STRIDE), ...line(701, 5, DEVICE.pen, 380)];
      const file = recording({ pointer, touch, pages: [...frame(101, 5), ...frame(701, 5), ...touchFrames] });
      expect(replayPlan(file)).toMatchObject({ stream: 'touch', starts: { pointer: 2, touch: 3 } });
      expect(downs(file)).toEqual([300, 340, 380]);
    });

    it('takes the touch stream when the pointer stream has no line at all', () => {
      const file = recording({ pointer: [50, PHASE.move, 5, DEVICE.pen, 10, 10, 0, 0], touch, pages: touchFrames });
      expect(replayPlan(file)).toMatchObject({ stream: 'touch', starts: { pointer: 0, touch: 3 } });
      expect(downs(file)).toEqual([300, 340, 380]);
    });

    it('follows the pen even when the only pointer contact is a finger', () => {
      const file = recording({ pointer: line(50, 7, DEVICE.touch, 600), touch, pages: [...frame(50, 7), ...touchFrames] });
      const plan = replayPlan(file);
      expect(plan.stream).toBe('touch');
      expect(plan.steps.every(step => step.device === DEVICE.pen)).toBe(true);
      expect(downs(file)).toEqual([300, 340, 380]);
    });

    it('takes the stream that drove the board when both are complete', () => {
      const pointer = [...line(101, 5, DEVICE.pen, 300), ...line(401, 5, DEVICE.pen, 340), ...line(701, 5, DEVICE.pen, 380)];
      const pages = [...frame(101, 5), ...frame(401, 5), ...frame(701, 5), ...touchFrames];
      expect(replayPlan(recording({ pointer, touch, pages })).stream).toBe('pointer');
      expect(replayPlan(recording({ pointer, touch, pages, context: { backend: 'ios-touch' } })).stream).toBe('touch');
      expect(replayPlan(recording({ pointer, touch, pages, context: { backend: 'pointer' } })).stream).toBe('pointer');
      // And the other one when that stream is the one with a line missing.
      const torn = recording({ pointer, touch: touch.slice(0, 2 * 3 * SAMPLE_STRIDE), pages: pages.slice(0, 5 * 7), context: { backend: 'ios-touch' } });
      expect(replayPlan(torn)).toMatchObject({ stream: 'pointer', starts: { pointer: 3, touch: 2 } });
    });
  });

  it('gives a contact the size it was recorded with', () => {
    const plan = replayPlan(recording({ contacts: [100, 5, FAMILY.pointer, 22, 30, 100, 5, FAMILY.touch, 9, 9] }));
    expect(plan.steps.map(step => step.size)).toEqual(Array(5).fill([22, 30]));
  });

  it('follows the pen and leaves a resting palm out', () => {
    const palm = [
      105, PHASE.down, 9, DEVICE.touch, 500, 400, 0.1, 0,
      115, PHASE.move, 9, DEVICE.touch, 501, 401, 0.1, 0,
      150, PHASE.up, 9, DEVICE.touch, 501, 401, 0, 0,
    ];
    const pointer = [...recording().pointer.slice(0, 16), ...palm.slice(0, 16), ...recording().pointer.slice(16), ...palm.slice(16)];
    expect(replaySteps(recording({ pointer })).map(step => [step.t, step.phase, step.device, step.x])).toEqual(
      replaySteps(recording()).map(step => [step.t, step.phase, step.device, step.x]));
  });

  it('hands coalesced samples to the move they belong to', () => {
    const pointer = [
      100, PHASE.down, 5, DEVICE.pen, 300, 100, 0.4, 0,
      104, PHASE.move, 5, DEVICE.pen, 302, 102, 0.45, 1,
      108, PHASE.move, 5, DEVICE.pen, 304, 104, 0.5, 1,
      108, PHASE.move, 5, DEVICE.pen, 304, 104, 0.5, 0,
      116, PHASE.move, 5, DEVICE.pen, 308, 108, 0.6, 0,
    ];
    const steps = replaySteps(recording({ pointer }));
    expect(steps.map(step => step.coalesced)).toEqual([null, [302, 102, 0.45, 304, 104, 0.5], null, null]);
    // Stopped with the pen still down: the plan lifts it.
    expect(steps[3]).toMatchObject({ phase: PHASE.up, t: 16, x: 308, y: 108 });
  });

  it('converts a recording that has only touch events', () => {
    const touch = [
      50, PHASE.down, 0, DEVICE.touch, 300, 100, 0, 0,
      60, PHASE.move, 0, DEVICE.touch, 310, 110, 0, 0,
      70, PHASE.up, 0, DEVICE.touch, 310, 110, 0, 0,
    ];
    expect(replaySteps(recording({ pointer: [], touch, pages: [] })).map(step => [step.t, step.phase, step.device])).toEqual([
      [0, PHASE.down, DEVICE.touch], [10, PHASE.move, DEVICE.touch], [20, PHASE.up, DEVICE.touch],
    ]);
  });
});

describe('replay', () => {
  /** A hand-driven clock and frame queue, so slow frames can be played out. */
  type Parts = ReturnType<typeof board> & { scroller: HTMLElement };
  function stage(file = recording(), options: { hit?: (x: number, y: number, parts: Parts) => Element | null; prepare?: (parts: Parts) => void } = {}) {
    const built = board();
    // The pages sit in a scroller, as on the real board.
    const scroller = built.root.appendChild(document.createElement('div'));
    scroller.appendChild(built.page);
    place(scroller, 0, 100, 800, 600);
    const parts: Parts = { ...built, scroller };
    options.prepare?.(parts);
    const clock = { time: 0 };
    const frames: Array<() => void> = [];
    const seen: Array<Record<string, unknown>> = [];
    const inits: Array<{ type: string; init: PointerEventInit & { coalescedEvents?: unknown[] } }> = [];
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
      parts.root.addEventListener(type, event => {
        const pointer = event as PointerEvent;
        seen.push({
          type, at: clock.time, x: pointer.clientX, y: pointer.clientY, id: pointer.pointerId, kind: pointer.pointerType, pressure: pointer.pressure,
          buttons: pointer.buttons, button: pointer.button, primary: pointer.isPrimary, bubbles: pointer.bubbles, composed: pointer.composed, target: pointer.target,
        });
      });
    }
    const handle = replayRecording(file, {
      root: parts.root, now: () => clock.time,
      requestFrame: run => { frames.push(run); return frames.length; }, cancelFrame: () => { frames.length = 0; },
      elementFromPoint: options.hit ? (x, y) => options.hit!(x, y, parts) : () => parts.canvas,
      createEvent: (type, init) => {
        inits.push({ type, init });
        const event = new MouseEvent(type, { ...init, view: null });
        for (const key of ['pointerId', 'pointerType', 'isPrimary', 'pressure', 'width', 'height'] as const) Object.defineProperty(event, key, { value: init[key] });
        return event;
      },
    });
    /** One animation frame at `time`. */
    const frame = (time: number) => { clock.time = time; frames.shift()?.(); };
    /** Frames every `step` ms up to `until`. */
    const run = (until: number, step = 5) => { for (let time = clock.time; time <= until; time += step) frame(time); };
    return { ...parts, clock, seen, inits, handle, frame, run, frames };
  }

  it('dispatches the contact in order, at the recorded times and positions', async () => {
    const { seen, handle, run, canvas } = stage();
    expect(seen).toEqual([]);
    run(1000);
    expect(seen.map(event => [event.type, event.at, event.x, event.y])).toEqual([
      ['pointerdown', 0, 300, 200], ['pointermove', 10, 310, 210], ['pointermove', 20, 320, 220], ['pointermove', 30, 330, 230], ['pointerup', 40, 330, 230],
    ]);
    expect(seen.map(event => [event.buttons, event.button, event.pressure])).toEqual([[1, 0, 0.4], [1, -1, 0.5], [1, -1, 0.6], [1, -1, 0.7], [0, 0, 0]]);
    for (const event of seen) {
      expect(event).toMatchObject({ id: REPLAY_POINTER_ID, kind: 'pen', primary: true, bubbles: true, composed: true, target: canvas });
    }
    await expect(handle.done).resolves.toEqual({ completed: true, stopped: false, lines: 1, skipped: 0 });
    expect(handle.progress()).toEqual({ ms: 40, total: 40 });
  });

  it('follows the page when it has moved or changed size since the recording', () => {
    const { surface, seen, run } = stage();
    place(surface, 100, 120, 800, 1000);
    run(1000);
    expect(seen.map(event => [event.x, event.y])).toEqual([[300, 220], [320, 240], [340, 260], [360, 280], [360, 280]]);
  });

  it('scales with the board area when the recording has no page frames', () => {
    const { root, seen, run } = stage(recording({ pages: [] }));
    place(root, 10, 50, 1600, 300);
    run(1000);
    expect(seen.map(event => [event.x, event.y])).toEqual([[610, 100], [630, 105], [650, 110], [670, 115], [670, 115]]);
  });

  it('keeps two moves apart that share a frame only because the clocks are out of phase', async () => {
    // Recorded and replayed at about 60 Hz: the move at 17 just misses the frame at 16 and falls due with the move at 31.
    const pointer = [
      100, PHASE.down, 5, DEVICE.pen, 300, 100, 0.4, 0,
      117, PHASE.move, 5, DEVICE.pen, 310, 110, 0.5, 0,
      131, PHASE.move, 5, DEVICE.pen, 320, 120, 0.6, 0,
      149, PHASE.move, 5, DEVICE.pen, 330, 130, 0.7, 0,
      165, PHASE.up, 5, DEVICE.pen, 330, 130, 0, 0,
    ];
    const { seen, inits, handle, run } = stage(recording({ pointer }));
    run(80, 16);
    // Merged, the board would get two points where the pen gave it three.
    expect(seen.map(event => [event.type, event.at, event.x])).toEqual([
      ['pointerdown', 0, 300], ['pointermove', 32, 310], ['pointermove', 48, 320], ['pointermove', 64, 330], ['pointerup', 80, 330],
    ]);
    expect(inits.filter(entry => entry.init.coalescedEvents)).toEqual([]);
    await expect(handle.done).resolves.toEqual({ completed: true, stopped: false, lines: 1, skipped: 0 });
  });

  it('delivers the moves that are a frame behind as one event with coalesced samples', () => {
    const { seen, inits, frame } = stage();
    frame(0);
    // All three moves fell due during this long frame: the first goes out, the others are behind from now on.
    frame(35);
    expect(seen.map(event => [event.type, event.at, event.x])).toEqual([['pointerdown', 0, 300], ['pointermove', 35, 310]]);
    expect(inits.filter(entry => entry.init.coalescedEvents)).toEqual([]);
    frame(52);
    expect(seen.slice(2).map(event => [event.type, event.at, event.x])).toEqual([['pointermove', 52, 330], ['pointerup', 52, 330]]);
    const coalesced = inits.filter(entry => entry.init.coalescedEvents)[0].init.coalescedEvents!;
    expect((coalesced as MouseEvent[]).map(event => event.clientX)).toEqual([320, 330]);
  });

  it('merges every frame once the screen is slower than the recording', () => {
    // Eight moves 8 ms apart on frames 16 ms apart: once a frame behind, each event carries two samples.
    const moves = Array.from({ length: 8 }, (_, index) => [108 + index * 8, PHASE.move, 5, DEVICE.pen, 301 + index, 100, 0.5, 0]).flat();
    const pointer = [100, PHASE.down, 5, DEVICE.pen, 300, 100, 0.4, 0, ...moves, 172, PHASE.up, 5, DEVICE.pen, 308, 100, 0, 0];
    const { seen, inits, run } = stage(recording({ pointer }));
    run(96, 16);
    expect(seen.map(event => [event.type, event.at, event.x])).toEqual([
      ['pointerdown', 0, 300], ['pointermove', 16, 301], ['pointermove', 32, 302], ['pointermove', 48, 304],
      ['pointermove', 64, 306], ['pointermove', 80, 308], ['pointerup', 80, 308],
    ]);
    expect(inits.filter(entry => entry.init.coalescedEvents).map(entry => (entry.init.coalescedEvents as MouseEvent[]).map(event => event.clientX)))
      .toEqual([[303, 304], [305, 306], [307, 308]]);
  });

  it('keeps a tap that fell due in one long frame in order', () => {
    const { seen, frame } = stage();
    frame(100);
    frame(116);
    expect(seen.map(event => [event.type, event.at, event.x])).toEqual([
      ['pointerdown', 100, 300], ['pointermove', 100, 310], ['pointermove', 116, 330], ['pointerup', 116, 330],
    ]);
  });

  it('can be stopped, and then lifts the pen it had down', async () => {
    const { seen, handle, run, frames } = stage();
    run(15);
    handle.stop();
    expect(seen.map(event => event.type)).toEqual(['pointerdown', 'pointermove', 'pointercancel']);
    expect(seen[2]).toMatchObject({ x: 310, y: 210, buttons: 0 });
    expect(frames).toHaveLength(0);
    run(1000);
    expect(seen).toHaveLength(3);
    await expect(handle.done).resolves.toEqual({ completed: false, stopped: true, lines: 1, skipped: 0 });
  });

  it('skips a contact whose start does not land on the board', async () => {
    const { handle, seen, run } = stage(recording(), { hit: (_x, _y, parts) => parts.outside });
    run(1000);
    expect(seen).toEqual([]);
    await expect(handle.done).resolves.toEqual({ completed: true, stopped: false, lines: 0, skipped: 1 });
  });

  it('scrolls to a line recorded further down the page, and holds the clock until the page is there', async () => {
    // The page is 1000 px below where it was recorded and moves with the scroll position.
    const { handle, seen, run, scroller } = stage(recording(), {
      hit: (_x, y, parts) => y >= 100 && y <= 700 ? parts.canvas : null,
      prepare: parts => {
        parts.scroller.style.overflowY = 'auto';
        Object.defineProperty(parts.scroller, 'scrollHeight', { value: 3000 });
        const rect = (top: number) => ({ left: 200, top, width: 400, height: 500, right: 600, bottom: top + 500, x: 200, y: top, toJSON: () => ({}) });
        parts.surface.getBoundingClientRect = () => rect(1150 - parts.scroller.scrollTop);
      },
    });
    run(1000);
    // The start of the line, 1200 px down, is brought to the middle of the 600 px tall board at 100.
    expect(scroller.scrollTop).toBe(800);
    const start = (REPLAY_SETTLE_FRAMES + 1) * 5;
    // Not before the page had a few frames to draw itself, and then with the recorded rhythm.
    expect(seen.map(event => [event.type, event.at, event.x, event.y])).toEqual([
      ['pointerdown', start, 300, 400], ['pointermove', start + 10, 310, 410], ['pointermove', start + 20, 320, 420],
      ['pointermove', start + 30, 330, 430], ['pointerup', start + 40, 330, 430],
    ]);
    await expect(handle.done).resolves.toEqual({ completed: true, stopped: false, lines: 1, skipped: 0 });
  });

  it('gives a page that never comes into view up after a while and says the line missed it', async () => {
    const { handle, seen, frame, scroller } = stage(recording(), {
      hit: () => null,
      prepare: parts => { parts.scroller.style.overflowY = 'auto'; Object.defineProperty(parts.scroller, 'scrollHeight', { value: 3000 }); },
    });
    for (let index = 0; index < REPLAY_REVEAL_FRAMES; index += 1) frame(index * 16);
    expect(handle.progress().ms).toBe(0);
    for (let index = REPLAY_REVEAL_FRAMES; index < REPLAY_REVEAL_FRAMES + 10; index += 1) frame(index * 16);
    expect(seen).toEqual([]);
    expect(scroller.scrollTop).not.toBe(0);
    await expect(handle.done).resolves.toEqual({ completed: true, stopped: false, lines: 0, skipped: 1 });
  });

  it('gives a failed replay away as failed, not as stopped', async () => {
    const { handle, run } = stage(recording(), { hit: () => { throw new Error('the board is gone'); } });
    run(100);
    await expect(handle.done).resolves.toEqual({ completed: false, stopped: false, lines: 0, skipped: 0 });
  });

  it('presents a contact to the board with its recorded size', () => {
    const { inits, run } = stage(recording({ contacts: [100, 5, FAMILY.pointer, 22, 30] }));
    run(1000);
    expect(inits.map(entry => [entry.init.width, entry.init.height])).toEqual(Array(5).fill([22, 30]));
    const plain = stage();
    plain.run(1000);
    expect(plain.inits.map(entry => [entry.init.width, entry.init.height])).toEqual(Array(5).fill([1, 1]));
  });

  it('keeps the contact going when a render replaces the element under the pen', () => {
    const { canvas, surface, seen, run } = stage();
    run(10);
    canvas.remove();
    run(1000);
    expect(seen.map(event => [event.type, event.target === surface])).toEqual([
      ['pointerdown', false], ['pointermove', false], ['pointermove', true], ['pointermove', true], ['pointerup', true],
    ]);
  });

  it('runs on the page clock and animation frames by default', async () => {
    vi.useFakeTimers();
    const { root, canvas } = board();
    const seen: string[] = [];
    for (const type of ['pointerdown', 'pointermove', 'pointerup']) root.addEventListener(type, () => seen.push(type));
    const handle = replayRecording(recording(), { root, elementFromPoint: () => canvas });
    await vi.advanceTimersByTimeAsync(20);
    expect(seen[0]).toBe('pointerdown');
    expect(seen).not.toContain('pointerup');
    await vi.advanceTimersByTimeAsync(200);
    expect(seen[seen.length - 1]).toBe('pointerup');
    await expect(handle.done).resolves.toEqual({ completed: true, stopped: false, lines: 1, skipped: 0 });
  });
});
