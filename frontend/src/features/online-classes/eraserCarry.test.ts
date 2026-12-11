import { describe, expect, it } from 'vitest';
import type { RenderableShape, Shape } from './annotations';
import { erasersToCarry } from './eraserCarry';

const entry = (operationId: string, shape: Shape, layerOwnerId = 'me'): RenderableShape =>
  ({ operationId, layerOwnerId, sequence: 0, shape });
const pen = (y: number): Shape => ({ kind: 'pen', width: 0.004, points: [[0.1, y], [0.5, y]] });
const erase = (x: number, y1: number, y2: number): Shape => ({ kind: 'erase', width: 0.006, points: [[x, y1], [x, y2]] });

describe('erasersToCarry', () => {
  it('moves the mark that cut the moved stroke', () => {
    const shapes = [entry('a', pen(0.2)), entry('e', erase(0.3, 0.18, 0.22))];
    expect(erasersToCarry(shapes, ['a'], 'me')).toEqual([{ operationId: 'e', shape: shapes[1].shape, mode: 'move' }]);
  });

  it('leaves alone a mark that does not touch the moved stroke, or was made before it', () => {
    expect(erasersToCarry([entry('a', pen(0.2)), entry('e', erase(0.3, 0.6, 0.7))], ['a'], 'me')).toEqual([]);
    // Drawn over an older eraser trail: that trail never hid this stroke.
    expect(erasersToCarry([entry('e', erase(0.3, 0.18, 0.22)), entry('a', pen(0.2))], ['a'], 'me')).toEqual([]);
  });

  it('copies a mark that also cut a stroke staying behind, so neither reappears', () => {
    const shapes = [entry('a', pen(0.2)), entry('b', pen(0.24)), entry('e', erase(0.3, 0.18, 0.26))];
    expect(erasersToCarry(shapes, ['a'], 'me').map((item) => item.mode)).toEqual(['copy']);
    // Both moved together: the mark simply goes with them.
    expect(erasersToCarry(shapes, ['a', 'b'], 'me').map((item) => item.mode)).toEqual(['move']);
  });

  it("never carries someone else's mark", () => {
    const shapes = [entry('a', pen(0.2)), entry('e', erase(0.3, 0.18, 0.22), 'pupil')];
    expect(erasersToCarry(shapes, ['a'], 'me')).toEqual([]);
  });
});
