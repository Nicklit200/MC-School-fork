import type { ContainerState } from './container';

/** What a reloaded page needs to finish an upload. Video pieces are kept only until they have arrived. */
export interface StoredUpload {
  id: string;
  classId: string;
  /** Another account on this computer must not touch it. */
  ownerId: string;
  mimeType: string;
  parts: number;
  bytes: number;
  /** Size of every part the storage has confirmed. */
  sizes: Record<number, number>;
  /** Where the first part with duration and index is: nowhere yet, beside the original as part 0, or part 1 itself. */
  patched: 'no' | 'copy' | 'inside';
  /** State of the stream at the last finished part. */
  container: ContainerState;
  /** The recording has ended; only the upload is left. */
  ended: boolean;
  touchedAt: number;
}
export interface PieceStore {
  save(upload: StoredUpload): Promise<void>;
  put(id: string, kind: 'part' | 'chunk', number: number, data: Uint8Array): Promise<void>;
  get(id: string, kind: 'part' | 'chunk', number: number): Promise<Uint8Array | undefined>;
  remove(id: string, kind: 'part' | 'chunk', numbers: number[]): Promise<void>;
  chunks(id: string): Promise<{ number: number; data: Uint8Array }[]>;
  list(): Promise<StoredUpload[]>;
  forget(id: string): Promise<void>;
}

const wait = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
const settled = (transaction: IDBTransaction) => new Promise<void>((resolve, reject) => {
  transaction.oncomplete = () => resolve();
  transaction.onabort = transaction.onerror = () => reject(transaction.error);
});

function browserStore(db: IDBDatabase): PieceStore {
  const write = (work: (uploads: IDBObjectStore, pieces: IDBObjectStore) => void) => {
    const transaction = db.transaction(['uploads', 'pieces'], 'readwrite');
    work(transaction.objectStore('uploads'), transaction.objectStore('pieces'));
    return settled(transaction);
  };
  const pieces = () => db.transaction('pieces').objectStore('pieces');
  const range = (id: string, kind: string) => IDBKeyRange.bound([id, kind, 0], [id, kind, Number.MAX_SAFE_INTEGER]);
  return {
    save: upload => write(uploads => uploads.put(upload)),
    put: (id, kind, number, data) => write((_, all) => all.put(data, [id, kind, number])),
    get: (id, kind, number) => wait(pieces().get([id, kind, number])),
    remove: (id, kind, numbers) => write((_, all) => numbers.forEach(number => all.delete([id, kind, number]))),
    chunks: async id => {
      const store = pieces();
      const [keys, data] = await Promise.all([wait(store.getAllKeys(range(id, 'chunk'))), wait(store.getAll(range(id, 'chunk')))]);
      return keys.map((key, index) => ({ number: (key as [string, string, number])[2], data: data[index] as Uint8Array }));
    },
    list: () => wait(db.transaction('uploads').objectStore('uploads').getAll()),
    forget: id => write((uploads, all) => { uploads.delete(id); all.delete(range(id, 'part')); all.delete(range(id, 'chunk')); }),
  };
}

/** Private windows may offer no database: then a reload loses what was not sent yet, nothing else. */
export function memoryStore(): PieceStore {
  const uploads = new Map<string, StoredUpload>(), pieces = new Map<string, Uint8Array>();
  const key = (id: string, kind: string, number: number) => `${id}/${kind}/${number}`;
  return {
    async save(upload) { uploads.set(upload.id, structuredClone(upload)); },
    async put(id, kind, number, data) { pieces.set(key(id, kind, number), data); },
    async get(id, kind, number) { return pieces.get(key(id, kind, number)); },
    async remove(id, kind, numbers) { numbers.forEach(number => pieces.delete(key(id, kind, number))); },
    async chunks(id) {
      return [...pieces].filter(([name]) => name.startsWith(`${id}/chunk/`))
        .map(([name, data]) => ({ number: Number(name.split('/')[2]), data })).sort((a, b) => a.number - b.number);
    },
    async list() { return [...uploads.values()].map(upload => structuredClone(upload)); },
    async forget(id) { uploads.delete(id); [...pieces.keys()].filter(name => name.startsWith(id + '/')).forEach(name => pieces.delete(name)); },
  };
}

let shared: Promise<PieceStore> | undefined;
export function pieceStore(): Promise<PieceStore> {
  return shared ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('mc-lesson-recordings', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('uploads', { keyPath: 'id' });
      request.result.createObjectStore('pieces');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('blocked'));
  }).then(browserStore).catch(() => memoryStore());
}
