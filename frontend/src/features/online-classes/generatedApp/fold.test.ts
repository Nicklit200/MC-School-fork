import { describe, expect, it } from 'vitest';
import { foldOperations, undoableOperations, type Operation } from '../annotations';

const V1 = '00000000-0000-4000-8000-000000000001', V2 = '00000000-0000-4000-8000-000000000002';
const shape = (state: unknown, extra: Record<string, unknown> = {}, versionId = V1) => JSON.stringify({ kind: 'app', x: 0.06, y: 0.05, w: 0.88, h: 0.5, app: { versionId, state }, ...extra });
const op = (sequence: number, operationId: string, operationType: Operation['operationType'], payload: string, actorId = 'teacher'): Operation =>
  ({ operationId, sequence, actorId, layerOwnerId: actorId, operationType, payload });
const add = op(1, 'add', 'ADD', shape({ n: 8 }));
const app = (operations: Operation[]) => foldOperations(operations).find(entry => entry.shape.kind === 'app');

describe('generated app on a board page', () => {
  it('applies state revisions from either participant in order', () => {
    const result = app([add, op(2, 'u1', 'UPDATE', shape({ n: 16 }, { targetOperationId: 'add', baseOperationId: 'add' }), 'pupil'),
      op(3, 'u2', 'UPDATE', shape({ n: 24 }, { targetOperationId: 'add', baseOperationId: 'u1' }))])!;
    expect(result.shape.app).toEqual({ versionId: V1, state: { n: 24 } });
    expect(result.interactionRevision).toBe('u2');
    expect(result.layerOwnerId).toBe('teacher');
  });
  it('ignores stale, duplicate-base and version-swapping updates', () => {
    const result = app([add, op(2, 'u1', 'UPDATE', shape({ n: 16 }, { targetOperationId: 'add', baseOperationId: 'add' })),
      op(3, 'stale', 'UPDATE', shape({ n: 99 }, { targetOperationId: 'add', baseOperationId: 'add' }), 'pupil'),
      op(4, 'swap', 'UPDATE', shape({ n: 1 }, { targetOperationId: 'add', baseOperationId: 'u1' }, V2), 'pupil'),
      op(5, 'text', 'UPDATE', JSON.stringify({ kind: 'text', x: 0.1, y: 0.1, text: 'x', targetOperationId: 'add' }))])!;
    expect(result.shape.app).toEqual({ versionId: V1, state: { n: 16 } });
    expect(result.interactionRevision).toBe('u1');
  });
  it('never lets an update or a malformed payload create an app', () => {
    expect(app([op(1, 'u', 'UPDATE', shape({ n: 1 }))])).toBeUndefined();
    expect(app([op(1, 'a', 'ADD', JSON.stringify({ kind: 'app', x: 0, y: 0, w: 0.5, h: 0.5, app: { versionId: 'not-a-uuid', state: {} } }))])).toBeUndefined();
    expect(app([op(1, 'a', 'ADD', JSON.stringify({ kind: 'app', x: 0, y: 0, w: 0.5, h: 0.5 }))])).toBeUndefined();
  });
  it('keeps only the reference and state from a payload, dropping anything smuggled beside them', () => {
    const result = app([op(1, 'a', 'ADD', JSON.stringify({ kind: 'app', x: 0, y: 0, w: 0.5, h: 0.5, js: 'alert(1)', app: { versionId: V1, state: { n: 1 }, html: '<b>' } }))])!;
    expect(Object.keys(result.shape).sort()).toEqual(['app', 'h', 'kind', 'w', 'x', 'y']);
    expect(Object.keys(result.shape.app!).sort()).toEqual(['state', 'versionId']);
  });
  it('is removed only by its owner and restored with its latest state', () => {
    const operations = [add, op(2, 'u1', 'UPDATE', shape({ n: 16 }, { targetOperationId: 'add', baseOperationId: 'add' }), 'pupil')];
    expect(app([...operations, op(3, 'x', 'UNDO', JSON.stringify({ targetOperationId: 'add' }), 'pupil')])).toBeDefined();
    const removed = [...operations, op(3, 'x', 'UNDO', JSON.stringify({ targetOperationId: 'add' }))];
    expect(app(removed)).toBeUndefined();
    expect(app([...removed, op(4, 'r', 'REDO', JSON.stringify({ targetOperationId: 'add' }))])!.shape.app!.state).toEqual({ n: 16 });
  });
  it('stays out of the ordinary undo history and does not disturb ink or older interactive objects', () => {
    const pen = op(2, 'pen', 'ADD', JSON.stringify({ kind: 'pen', width: 0.004, points: [[0.1, 0.9], [0.2, 0.9]] }));
    const operations = [add, pen, op(3, 'u1', 'UPDATE', shape({ n: 16 }, { targetOperationId: 'add', baseOperationId: 'add' }))];
    expect(undoableOperations(operations, 'teacher').map(item => item.operationId)).toEqual(['pen']);
    expect(foldOperations(operations).map(entry => entry.shape.kind).sort()).toEqual(['app', 'pen']);
  });
});
