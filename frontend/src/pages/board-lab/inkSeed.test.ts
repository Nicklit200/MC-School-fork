import { describe, expect, it } from 'vitest';
import { seedPayloads, seededStrokes } from './inkSeed';

describe('generated handwriting', () => {
  it('is the same page for the same seed and another page for another', () => {
    expect(seededStrokes(300)).toEqual(seededStrokes(300));
    expect(seedPayloads(100, 7)).toEqual(seedPayloads(100, 7));
    expect(seedPayloads(100, 7)).not.toEqual(seedPayloads(100, 8));
    // A longer page starts with the shorter one, so 100 and 1000 lines compare fairly.
    expect(seededStrokes(1000).slice(0, 100)).toEqual(seededStrokes(100));
  });

  it.each([100, 300, 1000, 2500])('makes %i pen lines of 20 to 40 points with pressure, inside the page', count => {
    const strokes = seededStrokes(count);
    expect(strokes).toHaveLength(count);
    for (const stroke of strokes) {
      expect(stroke.kind).toBe('pen');
      const points = stroke.points!, pressures = stroke.pressures!;
      expect(points.length).toBeGreaterThanOrEqual(20);
      expect(points.length).toBeLessThanOrEqual(40);
      expect(pressures).toHaveLength(points.length);
      expect(points.every(([x, y]) => x >= 0 && x <= 1 && y >= 0 && y <= 1)).toBe(true);
      expect(pressures.every(value => value >= 0.05 && value <= 1)).toBe(true);
    }
    expect(new Set(strokes.map(stroke => stroke.points!.length)).size).toBeGreaterThan(10);
  });

  it('keeps each payload far below the server limit of 16 KB', () => {
    const payloads = seedPayloads(1000);
    expect(Math.max(...payloads.map(payload => payload.length))).toBeLessThan(2000);
    expect(JSON.parse(payloads[0])).toMatchObject({ kind: 'pen', color: '#111111', width: 0.004 });
  });

  it('makes nothing for a count of zero or less', () => {
    expect(seededStrokes(0)).toEqual([]);
    expect(seededStrokes(-5)).toEqual([]);
  });
});
