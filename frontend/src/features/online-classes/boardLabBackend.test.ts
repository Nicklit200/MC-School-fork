import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBoardLabBackend, installBoardLabBackend } from './boardLabBackend';
import { BOARD_PREVIEW_OWNER_IDS, canPreviewBoard, lessonBoardPreview, setLessonBoardPreview } from './boardPreview';

const base = 'http://localhost/api/v1/online-classes/board-lab/annotations/documents';

describe('board sandbox backend', () => {
  afterEach(() => vi.restoreAllMocks());

  it('opens one document per page and replays only newer operations', async () => {
    const original = vi.fn(async () => new Response('real'));
    const fetch = createBoardLabBackend('me').wrap(original);
    const open = async () => (await fetch(`${base}?targetType=WHITEBOARD&targetId=board-1&pageIndex=0`, { method: 'POST' })).json();
    const document = await open();
    expect((await open()).id).toBe(document.id);
    const append = (operationId: string) => fetch(`${base}/${document.id}/operations`, {
      method: 'POST', body: JSON.stringify({ operationId, operationType: 'ADD', payload: '{}' }),
    }).then(response => response.json());
    const first = await append('a');
    expect(first).toMatchObject({ operationId: 'a', actorId: 'me', layerOwnerId: 'me', sequence: 1 });
    expect((await append('a')).sequence).toBe(1);
    await append('b');
    const replay = await (await fetch(`${base}/${document.id}/operations?afterSequence=1`)).json();
    expect(replay.map((operation: { operationId: string }) => operation.operationId)).toEqual(['b']);
    expect(original).not.toHaveBeenCalled();
  });

  it('hands a seeded page its marks on first open, before anything drawn later', async () => {
    const fetch = createBoardLabBackend('me', 'board-lab', { 0: ['{"kind":"pen"}', '{"kind":"rect"}'] }).wrap(vi.fn());
    const open = async (page: number) => (await fetch(`${base}?targetType=WHITEBOARD&targetId=board-1&pageIndex=${page}`, { method: 'POST' })).json();
    const replay = async (id: string) => (await fetch(`${base}/${id}/operations?afterSequence=0`)).json();
    const first = await open(0);
    const seeded = await replay(first.id);
    expect(seeded).toMatchObject([
      { operationType: 'ADD', payload: '{"kind":"pen"}', actorId: 'me', layerOwnerId: 'me', sequence: 1 },
      { operationType: 'ADD', payload: '{"kind":"rect"}', sequence: 2 },
    ]);
    expect(new Set(seeded.map((operation: { operationId: string }) => operation.operationId)).size).toBe(2);
    const drawn = await (await fetch(`${base}/${first.id}/operations`, {
      method: 'POST', body: JSON.stringify({ operationId: 'a', operationType: 'ADD', payload: '{}' }),
    })).json();
    expect(drawn.sequence).toBe(3);
    // Opening the page again must not seed it twice, and other pages stay empty.
    expect(await replay((await open(0)).id)).toHaveLength(3);
    expect(await replay((await open(1)).id)).toEqual([]);
  });

  it('passes every other request to the real network and restores fetch', async () => {
    const real = vi.fn(async () => new Response('real'));
    window.fetch = real as unknown as typeof window.fetch;
    const uninstall = installBoardLabBackend('me');
    await window.fetch('http://localhost/api/v1/online-classes/real-class/participants');
    expect(real).toHaveBeenCalledTimes(1);
    const sandbox = await window.fetch('http://localhost/api/v1/online-classes/board-lab/participants');
    expect(await sandbox.json()).toEqual([]);
    expect(real).toHaveBeenCalledTimes(1);
    uninstall();
    expect(window.fetch).toBe(real);
  });
});

describe('new board switch', () => {
  afterEach(() => localStorage.clear());

  it('is only for the owner and only after enabling it in the sandbox', () => {
    const owner = BOARD_PREVIEW_OWNER_IDS[0];
    expect(canPreviewBoard('someone-else')).toBe(false);
    expect(lessonBoardPreview(owner)).toBe(false);
    setLessonBoardPreview(true);
    expect(lessonBoardPreview(owner)).toBe(true);
    expect(lessonBoardPreview('someone-else')).toBe(false);
    setLessonBoardPreview(false);
    expect(lessonBoardPreview(owner)).toBe(false);
  });
});
