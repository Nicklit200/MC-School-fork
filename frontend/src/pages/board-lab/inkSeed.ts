import type { Shape } from '../../features/online-classes/annotations';

const COLUMNS = 25;
const ROWS = 40;
const MARGIN = 0.05;

/** Small seeded generator (mulberry32): the same page every time. */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Handwriting-like pen lines filling a page row by row: letter-sized loops of
 * 20 to 40 points with pressure, like a page a pupil has written full.
 */
export function seededStrokes(count: number, seed = 1): Shape[] {
  const next = random(seed);
  const cellWidth = (1 - 2 * MARGIN) / COLUMNS, cellHeight = (1 - 2 * MARGIN) / ROWS;
  return Array.from({ length: Math.max(0, Math.floor(count)) }, (_, index) => {
    // Past a full page the rows start over, slightly shifted, and overlap.
    const cell = index % (COLUMNS * ROWS), pass = Math.floor(index / (COLUMNS * ROWS));
    const left = MARGIN + (cell % COLUMNS) * cellWidth + pass * cellWidth * 0.37;
    const top = MARGIN + Math.floor(cell / COLUMNS) * cellHeight + pass * cellHeight * 0.41;
    const length = 20 + Math.floor(next() * 21);
    const loops = 1 + next() * 2, lean = (next() - 0.5) * 0.6, phase = next() * Math.PI * 2;
    const width = cellWidth * (0.55 + next() * 0.35), height = cellHeight * (0.45 + next() * 0.4);
    const points: [number, number][] = [], pressures: number[] = [];
    for (let step = 0; step < length; step += 1) {
      const t = step / (length - 1), angle = phase + t * loops * Math.PI * 2;
      const x = left + width * (t * 0.8 + 0.1 + 0.1 * Math.cos(angle) + lean * 0.1 * Math.sin(angle));
      const y = top + cellHeight * 0.5 + height * 0.5 * Math.sin(angle);
      points.push([Math.round(Math.min(1, Math.max(0, x)) * 10000) / 10000, Math.round(Math.min(1, Math.max(0, y)) * 10000) / 10000]);
      pressures.push(Math.round(Math.min(1, Math.max(0.05, 0.25 + 0.5 * Math.sin(Math.PI * t) + (next() - 0.5) * 0.1)) * 100) / 100);
    }
    return { kind: 'pen', color: '#111111', width: 0.004, points, pressures };
  });
}

/** The lines as ADD operation payloads for the sandbox backend. */
export function seedPayloads(count: number, seed = 1): string[] {
  return seededStrokes(count, seed).map(shape => JSON.stringify(shape));
}
