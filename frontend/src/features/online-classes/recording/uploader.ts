import { ApiRequestError } from '../../../api/client';
import { recordingApi } from '../../../api/lessonRecording';
import { feed, finish, join, newContainer, seconds } from './container';
import type { PieceStore, StoredUpload } from './store';

/** A little over the 5 MB that S3 asks for, about one part a minute. */
export const PART_BYTES = 6 * 1024 * 1024;
const FINAL_CODES = ['RECORDING_TEACHER_LIMIT', 'RECORDING_PLATFORM_LIMIT', 'RECORDING_UNAVAILABLE'];
export type UploadStop = 'limit' | 'gone';
export type UploadResult = 'saved' | 'partial' | 'gone';

type Api = Pick<typeof recordingApi, 'part' | 'complete' | 'remove'>;
export interface UploadOptions {
  api?: Api;
  send?: (url: string, data: Uint8Array) => Promise<void>;
  /** The upload cannot go on: the storage is full or the recording was deleted. */
  onStopped?: (why: UploadStop) => void;
  onProgress?: () => void;
  partBytes?: number;
  retryMs?: number;
}

async function put(url: string, data: Uint8Array) {
  const response = await fetch(url, { method: 'PUT', body: new Blob([data as BlobPart]), credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!response.ok) throw new Error('Storage answered ' + response.status);
}

/** Sends a growing video in parts, in the background, for as long as it takes. */
export class RecordingUpload {
  private queue: number[] = [];
  /** Runs ahead of the stored snapshot, which only knows finished parts. */
  private container;
  private buffer: Uint8Array[] = [];
  private buffered = 0;
  private chunkFrom = 0;
  private chunkTo = 0;
  private sending: Promise<void> | null = null;
  private stopped: UploadStop | null = null;
  private work: Promise<unknown> = Promise.resolve();
  private wake: (() => void) | null = null;
  offline = false;

  private constructor(private readonly record: StoredUpload, private readonly store: PieceStore, private readonly options: UploadOptions) {
    this.container = structuredClone(record.container);
  }

  static async begin(ids: { id: string; classId: string; ownerId: string; mimeType: string }, store: PieceStore, options: UploadOptions = {}) {
    const upload = new RecordingUpload({ ...ids, parts: 0, bytes: 0, sizes: {}, patched: 'no', container: newContainer(ids.mimeType), ended: false, touchedAt: Date.now() }, store, options);
    await store.save(upload.record);
    return upload;
  }

  /** Picks up what a closed or reloaded page left behind. */
  static async resume(record: StoredUpload, store: PieceStore, options: UploadOptions = {}) {
    const upload = new RecordingUpload(record, store, options);
    for (const { number, data } of await store.chunks(record.id)) {
      upload.buffer.push(data); upload.buffered += data.length;
      if (!upload.chunkTo) upload.chunkFrom = number;
      upload.chunkTo = number + 1;
      feed(upload.container, data);
    }
    for (let part = 1; part <= record.parts; part++) if (!record.sizes[part] || part === 1 && record.patched === 'copy') upload.queue.push(part);
    upload.pump();
    return upload;
  }

  get id() { return this.record.id; }
  get classId() { return this.record.classId; }
  get seconds() { return seconds(this.container); }
  /** Bytes made so far, and how many of them are safe. */
  get totalBytes() { return this.record.bytes + this.buffered; }
  get waitingParts() { return this.queue.length; }

  private serial<T>(work: () => Promise<T>): Promise<T> {
    const next = this.work.then(work);
    this.work = next.catch(() => undefined);
    return next;
  }

  /** Order matters: a video is only valid when its pieces follow each other. */
  add(piece: Uint8Array | Blob): Promise<void> {
    return this.serial(async () => {
      const data = piece instanceof Uint8Array ? piece : new Uint8Array(await piece.arrayBuffer());
      if (!data.length || this.stopped) return;
      this.buffer.push(data); this.buffered += data.length;
      feed(this.container, data);
      await this.store.put(this.id, 'chunk', this.chunkTo, data).catch(() => undefined);
      this.chunkTo++;
      if (this.buffered >= (this.options.partBytes ?? PART_BYTES)) await this.cut();
    });
  }

  private async cut(tail: Uint8Array = new Uint8Array(0)) {
    const part = join(...this.buffer, tail), number = this.record.parts + 1;
    await this.keep(number, part);
    this.record.parts = number;
    this.record.bytes += part.length;
    this.record.touchedAt = Date.now();
    this.record.container = structuredClone(this.container);
    await this.store.save(this.record).catch(() => undefined);
    const used = Array.from({ length: this.chunkTo - this.chunkFrom }, (_, index) => this.chunkFrom + index);
    await this.store.remove(this.id, 'chunk', used).catch(() => undefined);
    this.chunkFrom = this.chunkTo;
    this.buffer = []; this.buffered = 0;
    this.queue.push(number);
    this.pump();
  }

  /** When the disk is full the part waits in memory instead. */
  private readonly memory = new Map<number, Uint8Array>();
  private async keep(number: number, data: Uint8Array) {
    try { await this.store.put(this.id, 'part', number, data); this.memory.delete(number); } catch { this.memory.set(number, data); }
  }
  private async load(part: number) {
    // The improved first part lives beside the original, so an interrupted ending can simply be repeated.
    const number = part === 1 && this.record.patched === 'copy' ? 0 : part;
    return this.memory.get(number) ?? await this.store.get(this.id, 'part', number);
  }

  private pump() {
    this.sending ??= this.sendAll().finally(() => { this.sending = null; this.options.onProgress?.(); });
  }

  private async pause(attempt: number) {
    const base = this.options.retryMs ?? 2000;
    await new Promise<void>(resolve => {
      const timer = setTimeout(done, Math.min(base * 2 ** attempt, base * 15));
      const online = () => done();
      function done() { clearTimeout(timer); if (typeof window !== 'undefined') window.removeEventListener('online', online); resolve(); }
      if (typeof window !== 'undefined') window.addEventListener('online', online);
      this.wake = done;
    });
    this.wake = null;
  }

  private async sendAll() {
    const api = this.options.api ?? recordingApi, send = this.options.send ?? put;
    let attempt = 0;
    while (this.queue.length && !this.stopped) {
      const number = this.queue[0];
      try {
        const data = await this.load(number);
        // Nothing left to send for this number: only a deleted browser store can cause it.
        if (!data) { this.halt('gone'); return; }
        const { url } = await api.part(this.classId, this.id, number, data.length);
        await send(url, data);
        this.queue.shift();
        this.record.sizes[number] = data.length;
        await this.store.save(this.record).catch(() => undefined);
        // The first part is needed once more at the end, to add duration and index.
        if (number !== 1) { this.memory.delete(number); await this.store.remove(this.id, 'part', [number]).catch(() => undefined); }
        attempt = 0; this.offline = false;
        this.options.onProgress?.();
      } catch (error) {
        const final = finalReason(error);
        if (final) { this.halt(final); return; }
        this.offline = true;
        this.options.onProgress?.();
        await this.pause(attempt++);
      }
    }
  }

  private halt(why: UploadStop) {
    this.stopped = why;
    this.offline = false;
    this.options.onStopped?.(why);
  }

  /** Everything recorded: send the rest, add duration and index, and let the server confirm. */
  async end(): Promise<UploadResult> {
    const api = this.options.api ?? recordingApi;
    await this.serial(async () => {
      if (this.record.ended || this.stopped) return;
      const ending = finish(this.container);
      if (ending && this.record.patched === 'no') {
        const first = this.record.parts ? await this.load(1) : join(...this.buffer);
        // The original first part must have arrived before its number is used again.
        await this.sending;
        if (first && !this.stopped) {
          const better = join(ending.head, first.subarray(ending.replaces));
          if (this.record.parts) {
            await this.keep(0, better);
            this.record.patched = 'copy';
            this.record.bytes += better.length - first.length;
            this.queue.push(1);
          } else { this.buffer = [better]; this.buffered = better.length; this.record.patched = 'inside'; }
          if (this.buffered || ending.tail.length) await this.cut(ending.tail);
        }
      } else if (this.buffered) await this.cut();
      this.record.ended = true;
      await this.store.save(this.record).catch(() => undefined);
    });
    this.pump();
    await this.sending;
    const forget = () => this.store.forget(this.id).catch(() => undefined);
    // Storage full: what has arrived is still a watchable video.
    const sizes = Object.values(this.record.sizes);
    const partial = this.stopped === 'limit';
    // Only a header and no picture yet, for example a reload in the first seconds: nothing to keep.
    const empty = !sizes.length || !this.container.broken && !this.container.entries.length;
    if (this.stopped === 'gone' || empty) {
      await forget();
      if (empty) await api.remove(this.classId, this.id).catch(() => undefined);
      return 'gone';
    }
    for (let attempt = 0; ; attempt++) {
      try {
        await api.complete(this.classId, this.id, { partCount: sizes.length, totalBytes: sizes.reduce((sum, size) => sum + size, 0),
          durationSeconds: Math.round(this.seconds) });
        await forget();
        return partial ? 'partial' : 'saved';
      } catch (error) {
        if (finalReason(error)) { await forget(); return 'gone'; }
        // The server later finishes such an upload by itself with the parts it holds.
        if (error instanceof ApiRequestError && error.errorCode === 'RECORDING_PARTS_MISSING' && attempt >= 5) { await forget(); return 'partial'; }
        this.offline = true;
        this.options.onProgress?.();
        await this.pause(attempt);
      }
    }
  }

  /** The teacher threw the recording away. */
  async discard() {
    this.stopped = 'gone';
    this.wake?.();
    await this.store.forget(this.id).catch(() => undefined);
  }
}

function finalReason(error: unknown): UploadStop | null {
  if (!(error instanceof ApiRequestError)) return null;
  if (error.status === 404) return 'gone';
  return FINAL_CODES.includes(error.errorCode) ? 'limit' : null;
}
