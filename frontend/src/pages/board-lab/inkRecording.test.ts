import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEVICE, InkRecorder, type InkRecording, MAX_DURATION_MS, MAX_FILE_BYTES, MAX_SAMPLES, PHASE, RECORDING_FORMAT,
  REPLAY_MAX_IDLE_MS, REPLAY_POINTER_ID, RecordingError, SAMPLE_STRIDE,
  parseRecording, readRecordingFile, recordingFileName, replayRecording, replaySteps, saveRecording, serializeRecording,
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

function record() {
  const { root, canvas, outside } = board();
  const clock = { time: 1000 };
  const recorder = new InkRecorder({ root: () => root, now: () => clock.time, userAgent: 'test agent', devicePixelRatio: () => 2 });
  const at = (time: number, run: () => void) => { clock.time = time; run(); };
  return { root, canvas, outside, clock, recorder, at };
}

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
    expect(recorder).toMatchObject({ recording: false, current: saved, stopReason: 'manual', elapsedMs: 500 });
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

  it('loads an opened recording in place of the recorded one', () => {
    const { recorder } = record();
    recorder.start(); recorder.stop('time');
    const opened = recording();
    recorder.load(opened);
    expect(recorder).toMatchObject({ current: opened, stopReason: null });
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
    const steps = replaySteps(recording({ pointer: [...recording().pointer, ...second] }));
    expect(steps.map(step => [step.t, step.phase])).toEqual([
      [0, PHASE.down], [10, PHASE.move], [20, PHASE.move], [30, PHASE.move], [40, PHASE.up],
      [40 + REPLAY_MAX_IDLE_MS, PHASE.down], [50 + REPLAY_MAX_IDLE_MS, PHASE.up],
    ]);
    expect(steps[0]).toMatchObject({ x: 300, y: 100, pressure: 0.4, device: DEVICE.pen, page: [0, 200, 50, 400, 500] });
    expect(steps[5].page).toBeNull();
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
  function stage(file = recording(), options: { hit?: (x: number, y: number) => Element | null } = {}) {
    const parts = board();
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
      elementFromPoint: options.hit ?? (() => parts.canvas),
      createEvent: (type, init) => {
        inits.push({ type, init });
        const event = new MouseEvent(type, { ...init, view: null });
        for (const key of ['pointerId', 'pointerType', 'isPrimary', 'pressure'] as const) Object.defineProperty(event, key, { value: init[key] });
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
    await expect(handle.done).resolves.toEqual({ completed: true, lines: 1, skipped: 0 });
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
    await expect(handle.done).resolves.toEqual({ completed: true, lines: 1, skipped: 0 });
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
    await expect(handle.done).resolves.toEqual({ completed: false, lines: 1, skipped: 0 });
  });

  it('skips a contact whose start does not land on the board', async () => {
    const parts: { outside?: Element } = {};
    const { handle, seen, run, outside } = stage(recording(), { hit: () => parts.outside ?? null });
    parts.outside = outside;
    run(1000);
    expect(seen).toEqual([]);
    await expect(handle.done).resolves.toEqual({ completed: true, lines: 0, skipped: 1 });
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
    await expect(handle.done).resolves.toEqual({ completed: true, lines: 1, skipped: 0 });
  });
});
