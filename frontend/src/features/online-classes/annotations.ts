/**
 * Annotation geometry and operation folding.
 *
 * Deliberately free of React and Konva so it can be tested without a canvas.
 * Coordinates here are always **normalized to the target surface** (0..1), never
 * CSS pixels — that is what lets two viewers on different screen sizes see the
 * same drawing.
 */

import { parseInteractiveSpec, type InteractiveSpec } from './interactiveTemplates';
import { translateShape, shapeTranslationDelta } from './shapeTransform';

export type ShapeKind =
  | 'interactive'
  | 'app'
  | 'pen'
  | 'highlighter'
  | 'line'
  | 'arrow'
  | 'rect'
  | 'ellipse'
  | 'text'
  | 'erase';

export type OperationType =
  | 'ADD'
  | 'UPDATE'
  | 'ERASE'
  | 'CLEAR_LAYER'
  | 'CLEAR_ALL'
  | 'UNDO'
  | 'REDO';

export interface NormalizedPoint {
  x: number;
  y: number;
}

export interface Shape {
  kind: ShapeKind;
  interactive?: InteractiveSpec;
  /** A generated app: an immutable source version plus its synchronised state. */
  app?: { versionId: string; state: Record<string, unknown> };
  color?: string;
  width?: number;
  points?: [number, number][];
  /** Stylus pressure samples, stored apart from [x,y] for server compatibility. */
  pressures?: number[];
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  text?: string;
  size?: number;
  /** Stable font preset, supported by older clients as an optional field. */
  font?: string;
  bold?: boolean;
}

export interface Operation {
  operationId: string;
  sequence: number;
  actorId: string;
  layerOwnerId: string;
  operationType: OperationType;
  payload: string;
}

/** A shape ready to draw, with the operation it came from. */
export interface RenderableShape {
  operationId: string;
  layerOwnerId: string;
  sequence: number;
  shape: Shape;
  interactionRevision?: string;
  // Derived during replay only. Never sent as part of a shape.
  motion?: { sequence: number; dx: number; dy: number }[];
}

export function reposition(entry: RenderableShape, shape: Shape, sequence: number): RenderableShape {
  const delta = shapeTranslationDelta(entry.shape, shape);
  if (!delta || (!delta.dx && !delta.dy)) return { ...entry, shape };
  return { ...entry, shape, motion: [...(entry.motion ?? []), { sequence, ...delta }] };
}

export interface Viewport {
  width: number;
  height: number;
}

/**
 * The drawable box inside a viewport for a given source aspect ratio.
 *
 * Without this, annotating a 16:9 screen share inside a 4:3 panel would place
 * strokes in the letterbox bars — visible to the drawer in one place and to
 * everyone else in another.
 */
export function letterbox(viewport: Viewport, sourceAspect: number | null) {
  if (!sourceAspect || !Number.isFinite(sourceAspect) || sourceAspect <= 0) {
    return { left: 0, top: 0, width: viewport.width, height: viewport.height };
  }
  const viewportAspect = viewport.width / viewport.height;
  if (viewportAspect > sourceAspect) {
    const width = viewport.height * sourceAspect;
    return { left: (viewport.width - width) / 2, top: 0, width, height: viewport.height };
  }
  const height = viewport.width / sourceAspect;
  return { left: 0, top: (viewport.height - height) / 2, width: viewport.width, height };
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/** Pixel position within the viewport → normalized surface coordinate. */
export function toNormalized(
  pixel: { x: number; y: number },
  viewport: Viewport,
  sourceAspect: number | null,
): NormalizedPoint {
  const box = letterbox(viewport, sourceAspect);
  if (box.width === 0 || box.height === 0) return { x: 0, y: 0 };
  return {
    x: clamp01((pixel.x - box.left) / box.width),
    y: clamp01((pixel.y - box.top) / box.height),
  };
}

/** Normalized surface coordinate → pixel position within the viewport. */
export function toPixels(
  point: NormalizedPoint,
  viewport: Viewport,
  sourceAspect: number | null,
): { x: number; y: number } {
  const box = letterbox(viewport, sourceAspect);
  return { x: box.left + point.x * box.width, y: box.top + point.y * box.height };
}

/**
 * Drops points closer together than `minDistance`.
 *
 * Freehand input fires far faster than anyone can draw meaningfully; thinning
 * keeps a stroke under the server's point cap and keeps payloads small without
 * visibly changing the line.
 */
/** Keep pen pressure aligned when dropping redundant position samples. */
export function thinStroke(
  points: [number, number][],
  pressures?: number[],
  minDistance = 0.004,
): { points: [number, number][]; pressures?: number[] } {
  const validPressure =
    pressures?.length === points.length &&
    pressures.every((value) => Number.isFinite(value) && value >= 0 && value <= 1);
  if (points.length <= 2) {
    return { points, pressures: validPressure ? pressures : undefined };
  }
  const kept: [number, number][] = [points[0]];
  const samples = validPressure ? [pressures![0]] : undefined;
  for (let index = 1; index < points.length - 1; index += 1) {
    const [lastX, lastY] = kept[kept.length - 1];
    const [x, y] = points[index];
    if (Math.hypot(x - lastX, y - lastY) >= minDistance) {
      kept.push(points[index]);
      samples?.push(pressures![index]);
    }
  }
  kept.push(points[points.length - 1]);
  samples?.push(pressures![points.length - 1]);
  return { points: kept, pressures: samples };
}

export function thinPoints(
  points: [number, number][],
  minDistance = 0.004,
): [number, number][] {
  return thinStroke(points, undefined, minDistance).points;
}

function parseShape(payload: string): Shape | null {
  try {
    const parsed = JSON.parse(payload);
    return parsed && typeof parsed === 'object' && typeof parsed.kind === 'string' ? (parsed as Shape) : null;
  } catch {
    return null;
  }
}

/** Structural check of an app shape. Version, schema and rights are the server's job. */
function appShape(shape: Shape): Shape | null {
  const app = shape.app as unknown;
  const number = (value: unknown, min: number, max: number) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
  if (shape.kind !== 'app' || !app || typeof app !== 'object') return null;
  const { versionId, state } = app as { versionId?: unknown; state?: unknown };
  if (typeof versionId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(versionId)
    || !state || typeof state !== 'object' || Array.isArray(state)
    || !number(shape.x, 0, 1) || !number(shape.y, 0, 1) || !number(shape.w, 0.15, 1) || !number(shape.h, 0.08, 1)) return null;
  return { kind: 'app', x: shape.x, y: shape.y, w: shape.w, h: shape.h, app: { versionId, state: state as Record<string, unknown> } };
}

function targetOf(payload: string): string | null {
  try {
    const parsed = JSON.parse(payload);
    return typeof parsed?.targetOperationId === 'string' ? parsed.targetOperationId : null;
  } catch {
    return null;
  }
}

/** Only server-authorized UPDATEs may carry a teacher translation. This is
 * geometry-only, not a replacement of the pupil's shape or layer identity. */
function teacherTranslation(payload: string): { dx: number; dy: number } | null {
  try {
    const value = JSON.parse(payload);
    const delta = value?.teacherTranslation;
    if (typeof value?.targetOperationId !== 'string' || Object.keys(value).length !== 2
      || !delta || typeof delta !== 'object' || Object.keys(delta).length !== 2
      || typeof delta.dx !== 'number' || typeof delta.dy !== 'number'
      || !Number.isFinite(delta.dx) || !Number.isFinite(delta.dy)
      || Math.abs(delta.dx) > 1 || Math.abs(delta.dy) > 1) return null;
    return { dx: delta.dx, dy: delta.dy };
  } catch { return null; }
}

/**
 * Folds an ordered operation stream into the shapes currently visible.
 *
 * The stream is append-only, so this is a pure function of the operations seen
 * so far — which is exactly what makes a late joiner's replay agree with
 * everyone else's live view.
 */
export function foldOperations(operations: Operation[]): RenderableShape[] {
  return foldDetailed(operations).shapes;
}

interface MoveRecord {
  target: string;
  layerOwnerId: string;
  previous: Shape;
  next: Shape;
  translation?: { dx: number; dy: number };
}

/**
 * Order of writing. Saved operations carry the server's rising sequence. An
 * operation still being saved has a local negative one (-1, -2, ...): it is
 * newer than everything saved, and a later one is more negative. Sorting by the
 * bare number would put unsaved work first and in reverse, so an undo pressed
 * right after a stroke would pick an older stroke instead of that one.
 */
export function byWriteOrder(a: { sequence: number }, b: { sequence: number }): number {
  const pendingA = a.sequence < 0, pendingB = b.sequence < 0;
  if (pendingA !== pendingB) return pendingA ? 1 : -1;
  return pendingA ? b.sequence - a.sequence : a.sequence - b.sequence;
}

/**
 * Like {@link foldOperations}, and also reports which targeted UPDATEs (moves)
 * are currently in effect, so a move can be undone on its own.
 */
function foldDetailed(operations: Operation[]): { shapes: RenderableShape[]; appliedMoves: Set<string> } {
  const ordered = [...operations].sort(byWriteOrder);
  const shapes = new Map<string, RenderableShape>();
  const undone = new Map<string, RenderableShape>();
  const moves = new Map<string, MoveRecord>();
  const appliedMoves = new Set<string>();
  const interactiveStates = new Map<string, RenderableShape>();

  for (const operation of ordered) {
    switch (operation.operationType) {
      case 'UPDATE': {
        // An update that names a target replaces that shape in place (same
        // z-order), but only for its own author: a move can never rewrite
        // someone else's work. Without a target it behaves as it always did.
        const target = targetOf(operation.payload);
        const delta = teacherTranslation(operation.payload);
        if (delta && target) {
          const entry = shapes.get(target);
          if (!entry || entry.shape.kind === 'interactive' || operation.actorId !== operation.layerOwnerId) break;
          const next = translateShape(entry.shape, delta.dx, delta.dy);
          const effective = shapeTranslationDelta(entry.shape, next);
          if (!effective) break;
          moves.set(operation.operationId, { target, layerOwnerId: operation.layerOwnerId,
            previous: entry.shape, next, translation: effective });
          appliedMoves.add(operation.operationId);
          shapes.set(target, reposition(entry, next, operation.sequence));
          break;
        }
        const shape = parseShape(operation.payload);
        if (!shape) break;
        if (!target) {
          if (shape.kind === 'app') break; // An app only ever enters a page through ADD.
          shapes.set(operation.operationId, {
            operationId: operation.operationId,
            layerOwnerId: operation.layerOwnerId,
            sequence: operation.sequence,
            shape,
          });
          break;
        }
        const existing = shapes.get(target);
        if (existing?.shape.kind==='app') {
          // Same rule as the server: an app update keeps the source version and must build on the
          // revision it names. Anything else (stale, forged, another kind) is ignored.
          const payload=JSON.parse(operation.payload);
          const next=appShape(shape);
          if(next && next.app!.versionId===existing.shape.app!.versionId
              && payload.baseOperationId===(existing.interactionRevision??existing.operationId)) {
            const updated={...existing,shape:next,interactionRevision:operation.operationId};
            shapes.set(target,updated); interactiveStates.set(target,updated);
          }
          break;
        }
        if (existing?.shape.kind==='interactive') {
          const payload=JSON.parse(operation.payload);
          const spec=parseInteractiveSpec(shape.interactive);
          if(shape.kind==='interactive' && spec && payload.baseOperationId===(existing.interactionRevision??existing.operationId)) {
            const next={...existing,shape:{...existing.shape,interactive:spec},interactionRevision:operation.operationId};
            shapes.set(target,next); interactiveStates.set(target,next);
          }
          break;
        }
        if (existing && existing.layerOwnerId === operation.layerOwnerId) {
          moves.set(operation.operationId, {
            target,
            layerOwnerId: operation.layerOwnerId,
            previous: existing.shape,
            next: shape,
          });
          appliedMoves.add(operation.operationId);
          shapes.set(target, reposition(existing, shape, operation.sequence));
        }
        break;
      }
      case 'ADD':
      case 'ERASE': {
        const parsed = parseShape(operation.payload);
        const shape = parsed?.kind === 'app' ? (operation.operationType === 'ADD' ? appShape(parsed) : null) : parsed;
        if (shape) {
          shapes.set(operation.operationId, {
            operationId: operation.operationId,
            layerOwnerId: operation.layerOwnerId,
            sequence: operation.sequence,
            shape,
          });
          if(shape.kind==='interactive' || shape.kind==='app') interactiveStates.set(operation.operationId,shapes.get(operation.operationId)!);
        }
        break;
      }
      case 'CLEAR_LAYER': {
        // Clears only the actor's own layer — never anyone else's.
        for (const [id, entry] of shapes) {
          if (entry.layerOwnerId === operation.layerOwnerId) shapes.delete(id);
        }
        for (const [id, entry] of undone) {
          if (entry.layerOwnerId === operation.layerOwnerId) undone.delete(id);
        }
        break;
      }
      case 'CLEAR_ALL':
        shapes.clear();
        undone.clear();
        moves.clear();
        appliedMoves.clear();
        break;
      case 'UNDO': {
        const target = targetOf(operation.payload);
        const move = target ? moves.get(target) : undefined;
        if (target && move) {
          // Undoing a move puts the shape back where it was; the shape itself stays.
          const store = shapes.has(move.target) ? shapes : undone;
          const entry = store.get(move.target);
          if (entry && appliedMoves.has(target) && move.layerOwnerId === operation.layerOwnerId) {
            const shape = move.translation
              ? translateShape(entry.shape, -move.translation.dx, -move.translation.dy) : move.previous;
            store.set(move.target, reposition(entry, shape, operation.sequence));
            appliedMoves.delete(target);
          }
          break;
        }
        const entry = target ? shapes.get(target) : undefined;
        // An undo may only hide the actor's own work, even if the payload
        // names someone else's operation.
        if (target && entry && entry.layerOwnerId === operation.layerOwnerId) {
          shapes.delete(target);
          undone.set(target, entry);
        }
        break;
      }
      case 'REDO': {
        const target = targetOf(operation.payload);
        const move = target ? moves.get(target) : undefined;
        if (target && move) {
          const store = shapes.has(move.target) ? shapes : undone;
          const entry = store.get(move.target);
          if (entry && !appliedMoves.has(target) && move.layerOwnerId === operation.layerOwnerId) {
            const shape = move.translation
              ? translateShape(entry.shape, move.translation.dx, move.translation.dy) : move.next;
            if (move.translation) move.translation = shapeTranslationDelta(entry.shape, shape) ?? move.translation;
            store.set(move.target, reposition(entry, shape, operation.sequence));
            appliedMoves.add(target);
          }
          break;
        }
        if (!target) break;
        const original = undone.get(target);
        if (original && original.layerOwnerId === operation.layerOwnerId) {
          shapes.set(target, interactiveStates.get(target) ?? original);
          undone.delete(target);
        }
        break;
      }
      default:
        break;
    }
  }

  return {
    shapes: [...shapes.values()].sort(byWriteOrder),
    appliedMoves,
  };
}

/**
 * The actor's own operations that can still be undone, newest last: shapes
 * they drew that are still visible, and moves that are still in effect.
 */
export function undoableOperations(operations: Operation[], actorId: string): Operation[] {
  const { shapes, appliedMoves } = foldDetailed(operations);
  const visible = new Set(shapes.map((entry) => entry.operationId));
  return operations
    .filter(
      (operation) =>
        operation.layerOwnerId === actorId &&
        ['ADD', 'UPDATE', 'ERASE'].includes(operation.operationType) &&
        !(operation.operationType==='UPDATE' && parseShape(operation.payload)?.kind==='interactive') &&
        // An app is removed with its own button, never by a stray press of Undo.
        parseShape(operation.payload)?.kind!=='app' &&
        (visible.has(operation.operationId) || appliedMoves.has(operation.operationId)),
    )
    .sort(byWriteOrder);
}
