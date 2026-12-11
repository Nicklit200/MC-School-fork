import { describe, expect, it } from 'vitest';
import { constrainBox, dominantAxis, snapLineEnd } from './shapeConstraints';

const start = { x: 0.5, y: 0.5 };
// A portrait page: one page height is longer on screen than one page width.
const aspect = 0.7;

describe('constrained drawing', () => {
  it('waits for real movement before choosing a direction, then compares it as seen on screen', () => {
    expect(dominantAxis(start, { x: 0.501, y: 0.501 }, aspect)).toBeNull();
    expect(dominantAxis(start, { x: 0.56, y: 0.52 }, aspect)).toBe('x');
    // 0.05 of the height is more on screen than 0.06 of the width.
    expect(dominantAxis(start, { x: 0.56, y: 0.55 }, aspect)).toBe('y');
  });

  it('snaps a line to horizontal or vertical around its start, and keeps a chosen axis when moving back', () => {
    expect(snapLineEnd(start, { x: 0.8, y: 0.53 }, aspect)).toEqual({ x: 0.8, y: 0.5 });
    expect(snapLineEnd(start, { x: 0.52, y: 0.9 }, aspect)).toEqual({ x: 0.5, y: 0.9 });
    expect(snapLineEnd(start, { x: 0.45, y: 0.9 }, aspect, 'x')).toEqual({ x: 0.45, y: 0.5 });
  });

  it('makes a square on screen in the direction of the drag', () => {
    const box = constrainBox(start, { x: 0.7, y: 0.45 }, aspect, { square: true });
    expect(box.x).toBe(0.5); expect(box.y).toBe(0.5);
    expect(box.w).toBeCloseTo(0.2);
    expect(box.h).toBeCloseTo(-0.2 * aspect);
  });

  it('grows from the centre, alone or together with the square', () => {
    const centred = constrainBox(start, { x: 0.6, y: 0.7 }, aspect, { centred: true });
    expect(centred.x).toBeCloseTo(0.4); expect(centred.y).toBeCloseTo(0.3);
    expect(centred.w).toBeCloseTo(0.2); expect(centred.h).toBeCloseTo(0.4);
    const both = constrainBox(start, { x: 0.6, y: 0.51 }, aspect, { centred: true, square: true });
    expect(both.x + both.w / 2).toBeCloseTo(0.5); expect(both.y + both.h / 2).toBeCloseTo(0.5);
    expect(Math.abs(both.h)).toBeCloseTo(Math.abs(both.w) * aspect);
  });

  it('leaves an unconstrained box as dragged', () => {
    expect(constrainBox(start, { x: 0.3, y: 0.9 }, aspect, {})).toEqual({ x: 0.5, y: 0.5, w: 0.3 - 0.5, h: 0.9 - 0.5 });
  });
});
