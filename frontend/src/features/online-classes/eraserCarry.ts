import type { RenderableShape, Shape } from './annotations';
import { distanceToShape } from './hitTest';
import { shapeBounds } from './shapeTransform';

/**
 * The partial eraser does not cut a stroke: it leaves a mark that hides what
 * is under it. So when a stroke is moved, the marks that cut it must travel
 * with it, or the erased parts would show again at the new place.
 *
 * A mark that cuts only moved strokes is moved (`move`). A mark that also cuts
 * something staying behind is left where it is and a copy travels (`copy`), so
 * nothing reappears at either place.
 */
export interface CarriedEraser {
  operationId: string;
  shape: Shape;
  mode: 'move' | 'copy';
}

/** Eraser marks are drawn three times as wide as their stored width. */
const ERASER_SCALE = 3;

function cuts(mark: Shape, target: Shape, aspect: number): boolean {
  const points = mark.points ?? [];
  if (points.length === 0) return false;
  // Widths are shares of the board width; distances are in shares of its height.
  const reach = (((mark.width ?? 0) * ERASER_SCALE + (target.width ?? 0)) / 2) * aspect + 0.002;
  const box = shapeBounds(target, aspect);
  const pad = reach / Math.max(0.01, aspect) + reach;
  const near = (x: number, y: number) => {
    if (box && (x < box.minX - pad || x > box.maxX + pad || y < box.minY - pad || y > box.maxY + pad)) return false;
    return distanceToShape({ x, y }, target, aspect) <= reach;
  };
  // Test along the mark, not only at its recorded points: a quick swipe has few.
  for (let index = 0; index < points.length; index += 1) {
    const [x, y] = points[index];
    if (near(x, y)) return true;
    if (index === 0) continue;
    const [px, py] = points[index - 1];
    const steps = Math.min(64, Math.ceil(Math.hypot((x - px) * aspect, y - py) / reach));
    for (let step = 1; step < steps; step += 1) {
      if (near(px + (x - px) * step / steps, py + (y - py) * step / steps)) return true;
    }
  }
  return false;
}

/**
 * The eraser marks to carry when the shapes `movedIds` are moved. `shapes` is
 * in drawing order; a mark only hides what was drawn before it. Only the
 * mover's own marks are carried: nobody else's work is rewritten.
 */
export function erasersToCarry(
  shapes: readonly RenderableShape[],
  movedIds: readonly string[],
  actorId: string | undefined,
  aspect = 1,
): CarriedEraser[] {
  const moving = new Set(movedIds);
  const carried: CarriedEraser[] = [];
  shapes.forEach((entry, index) => {
    if (entry.shape.kind !== 'erase' || moving.has(entry.operationId)) return;
    if (actorId && entry.layerOwnerId !== actorId) return;
    const below = shapes.slice(0, index).filter((other) => other.shape.kind !== 'erase');
    if (!below.some((other) => moving.has(other.operationId) && cuts(entry.shape, other.shape, aspect))) return;
    const alsoCutsStaying = below.some((other) => !moving.has(other.operationId) && cuts(entry.shape, other.shape, aspect));
    carried.push({ operationId: entry.operationId, shape: entry.shape, mode: alsoCutsStaying ? 'copy' : 'move' });
  });
  return carried;
}
