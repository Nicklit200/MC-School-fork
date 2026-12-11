import { describe, expect, it } from 'vitest';
import { foldOperations, reposition, type Operation } from './annotations';
import { planInk } from './eraserCarry';
import { shapeAt } from './hitTest';

function op(sequence: number, operationType: Operation['operationType'], payload: object, actorId = 'student'): Operation {
  return { sequence, operationId: 'op-' + sequence, actorId, layerOwnerId: actorId, operationType, payload: JSON.stringify(payload) };
}
const pen = (y: number) => ({ kind: 'pen', width: 0.004, points: [[0.1, y], [0.5, y]] });
const erase = { kind: 'erase', width: 0.01, points: [[0.3, 0.1], [0.3, 0.3]] };
const start = [op(1, 'ADD', pen(0.6)), op(2, 'ADD', pen(0.2)), op(3, 'ERASE', erase)];
const move = op(4, 'UPDATE', { ...pen(0.2), targetOperationId: 'op-1' });
const point = { x: 0.3, y: 0.2 };

describe('partial eraser after moving ink', () => {
  it('keeps the replacement visible during preview, optimistic save and replay', () => {
    const original = foldOperations(start);
    expect(shapeAt(original, point)).toBeNull();
    const preview = [reposition(original[0], { ...original[0].shape, points: [[0.1, 0.2], [0.5, 0.2]] }, -2), ...original.slice(1)];
    for (const shapes of [preview, foldOperations([...start, { ...move, sequence: -1 }]), foldOperations([move, ...start])]) {
      expect(planInk(shapes, 1).map(e => e.masks?.length)).toEqual([undefined, 1]);
      expect(shapeAt(shapes, point)?.operationId).toBe('op-1');
    }
  });

  it('respects undo, redo and a subsequent erasure', () => {
    const undo = [...start, move, op(5, 'UNDO', { targetOperationId: 'op-4' })];
    const redo = [...undo, op(6, 'REDO', { targetOperationId: 'op-4' })];
    expect(shapeAt(foldOperations(undo), point)).toBeNull();
    expect(shapeAt(foldOperations(redo), point)?.operationId).toBe('op-1');
    expect(shapeAt(foldOperations([...redo, op(7, 'ADD', erase)]), point)).toBeNull();
  });

  it('keeps a shared cut on both strokes without erasing the ink underneath at the destination', () => {
    const shapes = foldOperations([start[0], start[1], op(2.5, 'ADD', pen(0.25)), start[2],
      op(4, 'UPDATE', { targetOperationId: 'op-2', teacherTranslation: { dx: 0, dy: 0.4 } }, 'teacher')]);
    expect(shapeAt(shapes, { x: 0.3, y: 0.6 })?.operationId).toBe('op-1');
    expect(shapeAt(shapes, { x: 0.2, y: 0.6 })?.operationId).toBe('op-2');
    expect(shapeAt(shapes, { x: 0.3, y: 0.25 })).toBeNull();
  });

  it('does not mask ink added after the eraser', () => {
    expect(shapeAt(foldOperations([...start, op(4, 'ADD', pen(0.2))]), point)?.operationId).toBe('op-4');
  });
});
