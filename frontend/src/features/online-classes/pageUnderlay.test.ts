import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { afterLayerDraws } from './pageUnderlay';

/** A layer that, like Konva's, fires `draw` whenever anything renders it. */
function layer() {
  const handlers = new Map<string, () => void>();
  return {
    on: vi.fn((event: string, handler: () => void) => { handlers.set(event, handler); }),
    off: vi.fn((event: string) => { handlers.delete(event); }),
    draw: () => handlers.forEach(handler => handler()),
  };
}

describe('afterLayerDraws', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('copies once after drawing settles and not again because of its own render', () => {
    const page = layer();
    // The copy renders the stage, which draws the layer again.
    const copy = vi.fn(() => page.draw());
    const stop = afterLayerDraws([page], copy, 400);

    vi.advanceTimersByTime(400);
    expect(copy).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10_000);
    expect(copy).toHaveBeenCalledTimes(1);

    page.draw();
    vi.advanceTimersByTime(399);
    page.draw();
    vi.advanceTimersByTime(399);
    expect(copy).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(copy).toHaveBeenCalledTimes(2);

    stop();
    expect(page.off).toHaveBeenCalledWith('draw.pageUnderlay');
    page.draw();
    vi.advanceTimersByTime(10_000);
    expect(copy).toHaveBeenCalledTimes(2);
  });

  it('keeps following draws after a copy fails', () => {
    const page = layer();
    const copy = vi.fn(() => { throw new Error('no canvas'); });
    afterLayerDraws([page], copy, 400);
    expect(() => vi.advanceTimersByTime(400)).toThrow('no canvas');
    page.draw();
    expect(() => vi.advanceTimersByTime(400)).toThrow('no canvas');
    expect(copy).toHaveBeenCalledTimes(2);
  });
});
