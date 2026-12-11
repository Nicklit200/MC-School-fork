import { byWriteOrder, letterbox, type RenderableShape, type Shape, type Viewport } from './annotations';
import { shapeBounds, type Bounds } from './shapeTransform';

export type InkEntry = RenderableShape & { masks?: Shape[] };

function movementSince(entry: RenderableShape, mark: RenderableShape) {
  let dx = 0, dy = 0;
  for (const move of entry.motion ?? []) {
    if (byWriteOrder(move, mark) > 0) {
      dx += move.dx;
      dy += move.dy;
    }
  }
  return { dx, dy };
}

function overlaps(a: Bounds | null, b: Bounds, pad: number, aspect: number, dx = 0, dy = 0) {
  return !a || (a.maxX >= b.minX + dx - pad && a.minX <= b.maxX + dx + pad
    && a.maxY >= b.minY + dy - pad * aspect && a.minY <= b.maxY + dy + pad * aspect);
}

// Keep the fast, single destination-out pass unless a stroke crossed a mask.
// In that case replay the mask inside each affected stroke, at the relative
// position it had when erased. Nothing is copied into the operation stream.
export function planInk(shapes: RenderableShape[], aspect: number): InkEntry[] {
  const moving = shapes.filter(e => e.motion && e.shape.kind !== 'erase');
  if (!moving.length) return shapes;
  const bounds = new Map<RenderableShape, Bounds | null>();
  function box(e: RenderableShape) {
    if (!bounds.has(e)) bounds.set(e, shapeBounds(e.shape, aspect));
    return bounds.get(e)!;
  }
  const plan: InkEntry[] = [];
  for (const mark of shapes) {
    const area = mark.shape.kind === 'erase' && box(mark);
    if (!area) { plan.push(mark); continue; }
    // Older board clients also moved the eraser itself.
    const legacy = movementSince(mark, mark);
    function offset(e: RenderableShape) {
      const move = movementSince(e, mark);
      return { dx: move.dx - legacy.dx, dy: move.dy - legacy.dy };
    }
    const pad = (e: RenderableShape) => (mark.shape.width ?? 0.004) * 2 + (e.shape.width ?? 0.004) + 0.005;
    const isolate = moving.some(e => {
      if (byWriteOrder(e, mark) >= 0) return false;
      const { dx, dy } = offset(e);
      return Math.hypot(dx, dy) > 1e-9 && (overlaps(box(e), area, pad(e), aspect)
        || overlaps(box(e), area, pad(e), aspect, dx, dy));
    });
    if (!isolate) { plan.push(mark); continue; }
    for (let i = 0; i < plan.length; i++) {
      const e = plan[i];
      if (e.shape.kind === 'erase') continue;
      const { dx, dy } = offset(e);
      if (!overlaps(box(e), area, pad(e), aspect, dx, dy)) continue;
      // Do not clamp a mask at the page edge independently of its stroke.
      const mask: Shape = dx || dy ? { ...mark.shape,
        points: mark.shape.points?.map(([x, y]) => [x + dx, y + dy]) } : mark.shape;
      plan[i] = { ...e, masks: [...(e.masks ?? []), mask] };
    }
  }
  return plan;
}

// Custom pressure ink has no Konva client rect. Bound its isolated bitmap
// to the stroke rather than allocating a full page for every erased digit.
export function inkCache(shape: Shape, viewport: Viewport, aspect: number | null) {
  const page = letterbox(viewport, aspect);
  const bounds = shape.kind === 'pen' && shapeBounds(shape);
  if (!bounds) return { offset: 2 };
  const pad = Math.ceil((shape.width ?? 0.004) * page.width + 3);
  return {
    x: Math.floor(page.left + bounds.minX * page.width) - pad,
    y: Math.floor(page.top + bounds.minY * page.height) - pad,
    width: Math.ceil((bounds.maxX - bounds.minX) * page.width) + 2 * pad + 2,
    height: Math.ceil((bounds.maxY - bounds.minY) * page.height) + 2 * pad + 2,
  };
}
