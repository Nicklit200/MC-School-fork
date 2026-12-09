import { afterEach, describe, expect, it } from 'vitest';
import { inkProbe } from '../../features/online-classes/ink/inkProbe';
import { type Capabilities, type DrawLayer, HISTORY_LIMIT, InkMeter, inputTime, median, percentile } from './inkMeter';

const CAPABILITIES: Capabilities = {
  coalesced: true, predicted: true, rawUpdate: true, dpr: 2, screen: [820, 1180], userAgent: 'test', maxTouchPoints: 5,
};

class FakeLayer implements DrawLayer {
  handler: (() => void) | null = null;
  detached = 0;
  requests = 0;
  on(_event: string, handler: () => void) { this.handler = handler; }
  off() { this.handler = null; this.detached += 1; }
  /** What react-konva calls when it commits; Konva then draws on a later frame. */
  batchDraw() { this.requests += 1; return this; }
  draw() { this.handler?.(); }
}

const wrapped = (layer: FakeLayer) => Object.prototype.hasOwnProperty.call(layer, 'batchDraw');

function fire(target: Element, type: string, props: Record<string, unknown> = {}, stamp?: number) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  for (const [key, value] of Object.entries(props)) Object.defineProperty(event, key, { value });
  if (stamp !== undefined) Object.defineProperty(event, 'timeStamp', { value: stamp });
  target.dispatchEvent(event);
}

function setup(options: { capabilities?: Partial<Capabilities>; layers?: FakeLayer[] } = {}) {
  const clock = { time: 0 };
  const frames: Array<(time: number) => void> = [];
  const root = document.createElement('main');
  const surface = root.appendChild(document.createElement('div'));
  document.body.appendChild(root);
  const layers = options.layers ?? [new FakeLayer()];
  const meter = new InkMeter({
    root: () => root, stages: () => [{ getLayers: () => layers }], now: () => clock.time,
    requestFrame: callback => { frames.push(callback); return frames.length; }, cancelFrame: () => { frames.length = 0; },
    capabilities: { ...CAPABILITIES, ...options.capabilities },
  });
  meter.start();
  const at = (time: number) => { clock.time = time; };
  /** Runs one animation frame at `time`. */
  const frame = (time: number) => { at(time); frames.shift()?.(time); };
  const pointer = (type: string, time: number, props: Record<string, unknown> = {}) => {
    at(time);
    fire(surface, type, { pointerType: 'pen', pointerId: 7, getCoalescedEvents: () => [], ...props }, time);
  };
  const touch = (type: string, time: number, touchType = 'stylus') => {
    at(time);
    fire(surface, type, { changedTouches: [{ identifier: 3, touchType }] }, time);
  };
  return { meter, layers, layer: layers[0], root, surface, clock, at, frame, pointer, touch };
}

afterEach(() => { document.body.innerHTML = ''; inkProbe.sink = null; });

describe('ink meter statistics', () => {
  it('takes medians and nearest-rank percentiles', () => {
    expect(median([])).toBeNull();
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    const twenty = Array.from({ length: 20 }, (_, index) => 20 - index);
    expect(percentile(twenty, 0.95)).toBe(19);
    expect(percentile(twenty, 1)).toBe(20);
    expect(percentile([7], 0.95)).toBe(7);
    expect(percentile([], 0.95)).toBeNull();
  });

  it('uses the event time stamp only when it is on the page clock', () => {
    expect(inputTime(995, 1000)).toBe(995);
    expect(inputTime(1_700_000_000_000, 1000)).toBe(1000); // epoch based
    expect(inputTime(0, 1000)).toBe(1000);
    expect(inputTime(1, 9000)).toBe(9000); // far too old to be this event
  });
});

describe('ink meter', () => {
  it('reports nothing before the first line', () => {
    const { meter } = setup();
    const snapshot = meter.snapshot();
    expect(snapshot).toMatchObject({ strokes: 0, drawing: false, last: null, session: null, penUpLast: null, penUpWorst: null, clock: null });
    expect(meter.results()).toEqual([]);
  });

  it('measures input, accepted and frame rates of a line', () => {
    const { meter, pointer, frame } = setup();
    meter.strokeStart('ignored'); meter.strokeEnd(0); // a line with no input at all must not break anything
    meter.reset();
    frame(990);
    pointer('pointerdown', 1000);
    meter.strokeStart('pen');
    // One second at 120 moves per second, four coalesced samples each, every second one kept.
    for (let index = 1; index <= 120; index += 1) {
      const time = 1000 + index * (1000 / 120);
      pointer('pointerrawupdate', time - 2);
      pointer('pointerrawupdate', time - 1);
      pointer('pointermove', time, { getCoalescedEvents: () => [1, 2, 3, 4] });
      meter.sample(index % 2 === 0);
      if (index % 2 === 0) frame(time + 0.5);
    }
    pointer('pointerup', 2000);
    meter.strokeEnd(61);
    const [line] = meter.results();
    expect(line).toMatchObject({ tool: 'pen', device: 'pen', family: 'pointer', ms: 1000, offered: 120, accepted: 60, points: 61, cancelled: false, dropped: 0.5 });
    expect(line.raw).toBeCloseTo(120, 5);
    expect(line.pointer).toBeCloseTo(120, 5);
    expect(line.coalesced).toBeCloseTo(480, 5);
    expect(line.rawUpdate).toBeCloseTo(240, 5);
    expect(line.touch).toBeNull();
    expect(line.acceptedRate).toBeCloseTo(60, 5);
    expect(line.fps).toBeCloseTo(60, 1);
    expect(line.maxFrameGap).toBeCloseTo(1000 / 60, 3);
    expect(meter.snapshot()).toMatchObject({ strokes: 1, drawing: false, clock: 'event', drawProbe: 'request', layers: 1 });
  });

  it('counts an empty coalesced list as the event itself and skips the call without the API', () => {
    const empty = setup();
    empty.pointer('pointerdown', 0); empty.meter.strokeStart('pen');
    for (let index = 1; index <= 10; index += 1) empty.pointer('pointermove', index * 20);
    empty.pointer('pointerup', 200); empty.meter.strokeEnd(5);
    expect(empty.meter.results()[0].coalesced).toBeCloseTo(50, 5);

    const without = setup({ capabilities: { coalesced: false, rawUpdate: false } });
    without.pointer('pointerdown', 0); without.meter.strokeStart('pen');
    without.pointer('pointermove', 100, { getCoalescedEvents: () => { throw new Error('must not be called'); } });
    without.pointer('pointerup', 200); without.meter.strokeEnd(2);
    expect(without.meter.results()[0]).toMatchObject({ coalesced: null, rawUpdate: null });
    expect(without.meter.results()[0].raw).toBeCloseTo(5, 5);
  });

  it('knows the Pencil over touch events and counts the pointer events beside it', () => {
    const { meter, pointer, touch } = setup();
    pointer('pointerdown', 0);
    touch('touchstart', 1);
    meter.strokeStart('highlighter');
    for (let index = 1; index <= 30; index += 1) {
      pointer('pointermove', index * 10, { getCoalescedEvents: () => [1, 2] });
      touch('touchmove', index * 10 + 1);
      meter.sample(true);
      // A palm resting next to the pen is not the pen.
      touch('touchmove', index * 10 + 2, 'direct');
    }
    touch('touchend', 301);
    meter.strokeEnd(31);
    const [line] = meter.results();
    expect(line).toMatchObject({ tool: 'highlighter', device: 'pen', family: 'touch', ms: 300 });
    expect(line.raw).toBeCloseTo(100, 5);
    expect(line.touch).toBeCloseTo(100, 5);
    expect(line.pointer).toBeCloseTo(100, 5);
    expect(line.coalesced).toBeCloseTo(200, 5);
  });

  it('ignores input outside the board area and gives no rate for a tap', () => {
    const { meter, pointer, root } = setup();
    const outside = document.body.appendChild(document.createElement('button'));
    pointer('pointerdown', 0, { pointerType: 'mouse' });
    meter.strokeStart('pen');
    for (let index = 1; index <= 5; index += 1) fire(outside, 'pointermove', { pointerType: 'mouse', getCoalescedEvents: () => [] }, index);
    pointer('pointerup', 40, { pointerType: 'mouse' });
    meter.strokeEnd(1);
    expect(root.contains(outside)).toBe(false);
    expect(meter.results()[0]).toMatchObject({ device: 'mouse', ms: 40, raw: null, acceptedRate: null, fps: null, maxFrameGap: null, latencyMedian: null, latencyCount: 0 });
  });

  it('falls back to its own clock when event stamps are on another one', () => {
    const { meter, surface, at } = setup();
    at(500);
    fire(surface, 'pointerdown', { pointerType: 'pen', getCoalescedEvents: () => [] }, 1_700_000_000_000);
    meter.strokeStart('pen');
    at(800);
    fire(surface, 'pointerup', { pointerType: 'pen', getCoalescedEvents: () => [] }, 1_700_000_000_300);
    meter.strokeEnd(2);
    expect(meter.results()[0].ms).toBe(300);
    expect(meter.snapshot().clock).toBe('listener');
  });

  describe('latency from input to canvas', () => {
    it('is the time from the input event to the draw the layer was asked for after it', () => {
      const { meter, layer, pointer, at } = setup();
      pointer('pointerdown', 0); meter.strokeStart('pen');
      for (let index = 1; index <= 20; index += 1) {
        const time = index * 100;
        pointer('pointermove', time);
        at(time + 2); meter.sample(true); // the board got to it 2 ms after the event
        layer.batchDraw();
        at(time + index); layer.draw(); // latencies 1..20 ms from the event stamp
      }
      pointer('pointerup', 2100); meter.strokeEnd(21);
      expect(meter.results()[0]).toMatchObject({ latencyMedian: 10.5, latencyP95: 19, latencyCount: 20, latencyLost: 0 });
      expect(layer.requests).toBe(20);
    });

    it('does not credit a sample to a draw that was asked for before it', () => {
      const { meter, layer, pointer, frame, at } = setup();
      frame(0);
      pointer('pointerdown', 1); meter.strokeStart('pen');
      // Steady state of a browser that dispatches input right before the frame
      // callbacks: the draw of the previous sample runs before React commits this one.
      layer.batchDraw();
      for (let index = 1; index <= 10; index += 1) {
        const start = index * 16;
        pointer('pointermove', start); meter.sample(true);
        frame(start + 1); at(start + 2); layer.draw(); // shows the previous sample only
        at(start + 5); layer.batchDraw(); // React commits this sample
      }
      pointer('pointerup', 176); meter.strokeEnd(11);
      frame(177); at(178); layer.draw();
      const [line] = meter.results();
      // Sample at 16 is drawn at 34, and so on: 18 ms, not the 2 ms a naive reading gives.
      expect(line.latencyCount).toBe(10);
      expect(line.latencyMedian).toBe(18);
      expect(line.latencyP95).toBe(18);
    });

    it('credits a draw that was already scheduled when React commits before it runs', () => {
      const { meter, layer, pointer, frame, at } = setup();
      frame(0);
      pointer('pointerdown', 1); meter.strokeStart('pen');
      layer.batchDraw();
      pointer('pointermove', 10); meter.sample(true);
      at(12); layer.batchDraw(); // the commit; Konva keeps the draw it had already planned
      frame(16); at(17); layer.draw();
      pointer('pointerup', 60); meter.strokeEnd(2);
      expect(meter.results()[0]).toMatchObject({ latencyCount: 1, latencyMedian: 7 });
    });

    it('waits for the commit when samples pile up before React gets to run', () => {
      const { meter, layer, pointer, at } = setup();
      pointer('pointerdown', 1); meter.strokeStart('pen');
      layer.batchDraw();
      pointer('pointermove', 10); meter.sample(true);
      at(12); layer.draw(); // an older draw: neither sample is committed yet
      pointer('pointermove', 20); meter.sample(true);
      at(22); layer.draw(); // nor does a draw nobody asked for count
      at(25); layer.batchDraw(); // one commit for both
      at(30); layer.draw();
      pointer('pointerup', 40); meter.strokeEnd(3);
      expect(meter.results()[0]).toMatchObject({ latencyCount: 2, latencyMedian: 15, latencyP95: 20 });
    });

    it('takes the first layer that shows the sample', () => {
      const saved = new FakeLayer(), preview = new FakeLayer();
      const { meter, pointer, at } = setup({ layers: [saved, preview] });
      pointer('pointerdown', 1); meter.strokeStart('pen');
      pointer('pointermove', 10); meter.sample(true);
      at(12); preview.batchDraw();
      at(14); saved.draw(); // was not asked to redraw
      at(18); preview.draw();
      at(40); saved.batchDraw(); saved.draw();
      pointer('pointerup', 50); meter.strokeEnd(2);
      expect(meter.results()[0]).toMatchObject({ latencyCount: 1, latencyMedian: 8 });
    });

    it('takes the next draw as it comes when the requests cannot be seen', () => {
      const layer = new FakeLayer();
      (layer as DrawLayer).batchDraw = undefined;
      const { meter, pointer, at } = setup({ layers: [layer] });
      pointer('pointerdown', 1); meter.strokeStart('pen');
      pointer('pointermove', 10); meter.sample(true);
      at(13); layer.draw();
      pointer('pointerup', 40); meter.strokeEnd(2);
      expect(meter.snapshot().drawProbe).toBe('plain');
      expect(meter.results()[0]).toMatchObject({ latencyCount: 1, latencyMedian: 3 });
    });

    it('gives up on samples no draw followed', () => {
      const { meter, pointer, frame } = setup();
      frame(0);
      pointer('pointerdown', 1); meter.strokeStart('erase');
      pointer('pointermove', 10); meter.sample(true);
      pointer('pointerup', 20); meter.strokeEnd(2);
      for (let time = 100; time <= 1200; time += 100) frame(time);
      expect(meter.results()[0]).toMatchObject({ latencyMedian: null, latencyCount: 0, latencyLost: 1 });
    });

    it('picks up layers of pages mounted later and lets go of removed ones', () => {
      const first = new FakeLayer(), second = new FakeLayer();
      const layers = [first];
      const { meter, pointer, frame, at } = setup({ layers });
      frame(0);
      expect(first.handler).not.toBeNull();
      expect(wrapped(first)).toBe(true);
      layers.splice(0, 1, second);
      frame(1500);
      expect(first.detached).toBe(1);
      expect(wrapped(first)).toBe(false);
      expect(second.handler).not.toBeNull();
      pointer('pointerdown', 1600); meter.strokeStart('pen');
      pointer('pointermove', 1700); meter.sample(true);
      second.batchDraw();
      at(1709); second.draw();
      pointer('pointerup', 1800); meter.strokeEnd(2);
      expect(meter.results()[0].latencyMedian).toBe(9);
    });

    it('passes redraw requests through untouched and puts the layers back when it stops', () => {
      const plain = new FakeLayer(), patched = new FakeLayer();
      const theirs = function (this: FakeLayer, ...parameters: unknown[]) { this.requests += 10; return parameters.length; };
      (patched as DrawLayer).batchDraw = theirs as DrawLayer['batchDraw'];
      const { meter } = setup({ layers: [plain, patched] });
      expect(plain.batchDraw()).toBe(plain);
      expect((patched as DrawLayer).batchDraw?.(1, 2)).toBe(2);
      expect([plain.requests, patched.requests]).toEqual([1, 10]);
      meter.stop();
      expect(wrapped(plain)).toBe(false);
      expect(plain.batchDraw).toBe(FakeLayer.prototype.batchDraw);
      expect((patched as DrawLayer).batchDraw).toBe(theirs);
      // Somebody wrapped the layer after the meter did: their wrapper stays.
      meter.start();
      const later = () => 'later';
      (plain as DrawLayer).batchDraw = later;
      meter.stop();
      expect((plain as DrawLayer).batchDraw).toBe(later);
    });
  });

  it('measures the pause after the pen leaves, last and worst', () => {
    const { meter, pointer, frame, at } = setup();
    const line = (start: number, slowFrame: number) => {
      frame(start - 5);
      pointer('pointerdown', start); meter.strokeStart('pen');
      frame(start + 95);
      pointer('pointerup', start + 100); meter.strokeEnd(4);
      // Only the part of the first frame after the lift counts: 10 ms, not 15.
      frame(start + 110);
      frame(start + 110 + slowFrame);
      for (let time = start + 110 + slowFrame + 16; time <= start + 720; time += 16) frame(time);
    };
    line(1000, 120);
    expect(meter.results()[0].penUp).toBe(120);
    expect(meter.snapshot()).toMatchObject({ penUpLast: 120, penUpWorst: 120 });
    line(3000, 16);
    expect(meter.results()[1].penUp).toBe(16);
    expect(meter.snapshot()).toMatchObject({ penUpLast: 16, penUpWorst: 120 });
    // A stall after the 600 ms window belongs to nobody.
    at(9000); frame(9000);
    expect(meter.snapshot()).toMatchObject({ penUpLast: 16, penUpWorst: 120 });
  });

  it('estimates the display refresh rate from idle frames only', () => {
    const { meter, pointer, frame } = setup();
    expect(meter.snapshot().refreshHz).toBeNull();
    for (let index = 0; index < 30; index += 1) frame(index * (1000 / 120));
    expect(meter.snapshot().refreshHz).toBeCloseTo(120, 0);
    pointer('pointerdown', 300); meter.strokeStart('pen');
    for (let index = 0; index < 100; index += 1) frame(300 + index * 50); // slow frames while drawing
    expect(meter.snapshot().refreshHz).toBeCloseTo(120, 0);
  });

  it('keeps a bounded history and session medians without cancelled lines', () => {
    const { meter, pointer, layer, at } = setup();
    for (let index = 0; index < HISTORY_LIMIT + 20; index += 1) {
      const start = index * 1000;
      pointer('pointerdown', start); meter.strokeStart('pen');
      for (let move = 1; move <= 20; move += 1) { pointer('pointermove', start + move * 10); meter.sample(move % 4 !== 0); }
      at(start + 200 + (index % 3)); layer.draw();
      pointer('pointerup', start + 200);
      meter.strokeEnd(index % 10 === 0 ? 0 : 10 + (index % 3));
    }
    const results = meter.results();
    expect(results).toHaveLength(HISTORY_LIMIT);
    const snapshot = meter.snapshot();
    expect(snapshot.strokes).toBe(HISTORY_LIMIT + 20);
    expect(snapshot.session).toMatchObject({ strokes: HISTORY_LIMIT * 0.9, dropped: 0.25, points: 11 });
    expect(snapshot.session?.raw).toBeCloseTo(100, 5);
    expect(snapshot.session?.acceptedRate).toBeCloseTo(75, 5);
    expect(results.filter(result => result.cancelled)).toHaveLength(HISTORY_LIMIT / 10);
    meter.reset();
    expect(meter.snapshot()).toMatchObject({ strokes: 0, last: null, session: null });
  });

  it('closes a line the board never ended when the next one starts', () => {
    const { meter, pointer } = setup();
    pointer('pointerdown', 0); meter.strokeStart('pen');
    pointer('pointerdown', 500); meter.strokeStart('pen');
    pointer('pointerup', 700); meter.strokeEnd(3);
    expect(meter.results().map(result => [result.cancelled, result.points])).toEqual([[true, 0], [false, 3]]);
  });

  it('counts the canvases in the document and their memory', () => {
    const { meter, root } = setup();
    for (const [width, height] of [[1000, 2000], [500, 1000]]) {
      const canvas = root.appendChild(document.createElement('canvas'));
      canvas.width = width; canvas.height = height;
    }
    expect(meter.snapshot().canvases).toMatchObject({ count: 2, megapixels: 2.5, megabytes: 10, hidden: 0 });
  });

  it('keeps the canvas size each line was drawn on, since the open panel shrinks the board', () => {
    const { meter, root, pointer, frame } = setup();
    const canvas = root.appendChild(document.createElement('canvas'));
    const line = (start: number) => {
      frame(start - 5);
      pointer('pointerdown', start); meter.strokeStart('pen');
      pointer('pointerup', start + 200); meter.strokeEnd(4);
      for (let time = start + 216; time <= start + 900; time += 16) frame(time);
    };
    canvas.width = 2000; canvas.height = 1000;
    line(1000);
    canvas.width = 1000;
    line(3000);
    expect(meter.results().map(result => result.canvasMegapixels)).toEqual([2, 1]);
    expect(meter.snapshot().session?.canvasMegapixels).toBe(1.5);
    expect(meter.snapshot().canvases.megapixels).toBe(1);
  });

  it('never throws into the board and stops listening when stopped', () => {
    const layer = new FakeLayer();
    let broken = false;
    const root = document.body.appendChild(document.createElement('main'));
    const frames: Array<(time: number) => void> = [];
    const meter = new InkMeter({
      root: () => root, stages: () => { if (broken) throw new Error('stages gone'); return [{ getLayers: () => [layer] }]; },
      now: () => 0, requestFrame: callback => { frames.push(callback); return 1; }, cancelFrame: () => { frames.length = 0; },
      capabilities: CAPABILITIES,
    });
    meter.start(); meter.start();
    inkProbe.sink = meter;
    broken = true;
    expect(() => { inkProbe.sink?.strokeStart('pen'); inkProbe.sink?.sample(true); inkProbe.sink?.strokeEnd(2); }).not.toThrow();
    expect(() => fire(root, 'pointermove', { pointerType: 'pen' })).not.toThrow(); // no getCoalescedEvents at all
    meter.stop();
    expect(frames).toHaveLength(0);
    const before = meter.snapshot().strokes;
    fire(root, 'pointerdown', { pointerType: 'pen' }, 0);
    expect(meter.snapshot().strokes).toBe(before);
    // Restartable: React runs mount effects twice in development.
    broken = false;
    meter.start();
    expect(layer.handler).not.toBeNull();
    meter.stop();
    expect(layer.handler).toBeNull();
  });
});
