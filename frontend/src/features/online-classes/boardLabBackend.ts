import type { AnnotationDocument, AnnotationOperation } from '../../api/onlineClasses';

/** Class id used only by the board sandbox. It never exists on the server. */
export const BOARD_LAB_CLASS_ID = 'board-lab';

type Fetch = typeof window.fetch;

/** Marks a page already holds when it is first opened: ADD payloads by page index. */
export type BoardLabSeed = Readonly<Record<number, readonly string[]>>;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json' },
});

/**
 * In-memory stand-in for the annotation endpoints of one sandbox class.
 * The real lesson board talks to it exactly as it talks to the server, so the
 * sandbox exercises the same drawing, zoom and sync code without a lesson,
 * pupils or anything being stored.
 */
export function createBoardLabBackend(actorId: string, classId = BOARD_LAB_CLASS_ID, seed?: BoardLabSeed) {
  const prefix = `/online-classes/${classId}/`;
  const documents = new Map<string, AnnotationDocument>();
  const operations = new Map<string, AnnotationOperation[]>();
  let sequence = 0;
  let nextId = 0;
  const newId = () => `${classId}-${++nextId}`;

  const handle = async (method: string, url: URL, body: string | null): Promise<Response> => {
    const path = url.pathname.slice(url.pathname.indexOf(prefix) + prefix.length);
    const parts = path.split('/').filter(Boolean);
    if (method === 'GET' && path === 'participants') return json([]);
    if (parts[0] !== 'annotations' || parts[1] !== 'documents') {
      return json({ errorCode: 'BOARD_LAB', message: `Not available in the board sandbox: ${method} ${path}` }, 404);
    }
    if (parts.length === 2 && method === 'GET') return json([...documents.values()]);
    if (parts.length === 2 && method === 'POST') {
      const q = url.searchParams;
      const key = [q.get('targetType'), q.get('targetId'), q.get('pageIndex')].join(':');
      let document = documents.get(key);
      if (!document) {
        const number = (value: string | null) => value ? Number(value) : null;
        document = {
          id: newId(), targetType: (q.get('targetType') ?? 'WHITEBOARD') as AnnotationDocument['targetType'],
          targetId: q.get('targetId') ?? 'board-1', pageIndex: Number(q.get('pageIndex') ?? 0),
          sourceWidth: number(q.get('sourceWidth')), sourceHeight: number(q.get('sourceHeight')),
          revision: 0, snapshotSavedAt: null,
        };
        documents.set(key, document);
        const page = document.pageIndex;
        operations.set(document.id, (seed?.[page] ?? []).map((payload, index) => ({
          id: newId(), operationId: `${classId}-seed-${page}-${index}`, sequence: ++sequence, actorId, layerOwnerId: actorId,
          operationType: 'ADD', payload, createdAt: new Date().toISOString(),
        })));
      }
      return json(document);
    }
    const documentId = parts[2];
    const list = operations.get(documentId);
    if (!list) return json({ errorCode: 'NOT_FOUND', message: 'Unknown sandbox page' }, 404);
    if (parts[3] === 'operations' && method === 'GET') {
      const after = Number(url.searchParams.get('afterSequence') ?? 0);
      return json(list.filter(operation => operation.sequence > after));
    }
    if (parts[3] === 'operations' && method === 'POST') {
      const { operationId, operationType, payload } = JSON.parse(body ?? '{}');
      const existing = list.find(operation => operation.operationId === operationId);
      if (existing) return json(existing);
      const saved: AnnotationOperation = {
        id: newId(), operationId, sequence: ++sequence, actorId, layerOwnerId: actorId,
        operationType, payload, createdAt: new Date().toISOString(),
      };
      list.push(saved);
      return json(saved);
    }
    if (parts[3] === 'snapshot' && method === 'POST') {
      const document = [...documents.values()].find(item => item.id === documentId)!;
      return json({ ...document, snapshotSavedAt: new Date().toISOString() });
    }
    return json({ errorCode: 'BOARD_LAB', message: `Not available in the board sandbox: ${method} ${path}` }, 404);
  };

  /** Wraps fetch so only this sandbox class is answered locally. */
  const wrap = (original: Fetch): Fetch => async (input, init) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(raw, window.location.origin);
    if (!url.pathname.includes(prefix)) return original(input, init);
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
    const body = typeof init?.body === 'string' ? init.body : null;
    return handle(method, url, body);
  };

  return { wrap, handle };
}

/** Installs the sandbox backend on window.fetch; returns the uninstaller. */
export function installBoardLabBackend(actorId: string, classId = BOARD_LAB_CLASS_ID, seed?: BoardLabSeed): () => void {
  const original = window.fetch;
  window.fetch = createBoardLabBackend(actorId, classId, seed).wrap(original.bind(window));
  return () => { window.fetch = original; };
}
