/**
 * Keyboard-constrained drawing, in the board's normalised page coordinates
 * (x in page widths, y in page heights). `aspect` is page width / height, so
 * a square on screen has `h = w * aspect`.
 */
export interface NormalPoint { x: number; y: number }
export type Axis = 'x' | 'y';

/** Movement shorter than this (in page widths) does not choose a direction yet. */
const AXIS_THRESHOLD = 0.004;

/** The direction a constrained pen line runs in, once the pen has moved enough. */
export function dominantAxis(start: NormalPoint, point: NormalPoint, aspect: number): Axis | null {
  const dx = Math.abs(point.x - start.x), dy = Math.abs(point.y - start.y) / (aspect || 1);
  if (Math.max(dx, dy) < AXIS_THRESHOLD) return null;
  return dx >= dy ? 'x' : 'y';
}

/** The end of a line snapped to horizontal or vertical around its start. */
export function snapLineEnd(start: NormalPoint, point: NormalPoint, aspect: number, axis?: Axis | null): NormalPoint {
  const along = axis ?? dominantAxis(start, point, aspect) ?? 'x';
  return along === 'x' ? { x: point.x, y: start.y } : { x: start.x, y: point.y };
}

/** A rectangle or ellipse box: optionally square on screen, optionally grown from its centre. */
export function constrainBox(start: NormalPoint, point: NormalPoint, aspect: number,
                             options: { square?: boolean; centred?: boolean }): { x: number; y: number; w: number; h: number } {
  let w = point.x - start.x, h = point.y - start.y;
  if (options.square) {
    const ratio = aspect || 1;
    // The longer side on screen decides the size; each side keeps its direction.
    const side = Math.max(Math.abs(w), Math.abs(h) / ratio);
    w = (w < 0 ? -1 : 1) * side;
    h = (h < 0 ? -1 : 1) * side * ratio;
  }
  return options.centred ? { x: start.x - w, y: start.y - h, w: 2 * w, h: 2 * h } : { x: start.x, y: start.y, w, h };
}
