import { ApiRequestError } from '../../../api/client';
import { recordingApi } from '../../../api/lessonRecording';
import { feed, join, newContainer, seconds } from './container';
import type { PieceStore, StoredUpload } from './store';

/** Google takes every piece but the last in multiples of this. */
export const STEP = 256 * 1024;
/** About one piece a minute. */
export const PART_BYTES = 32 * STEP;
const FINAL_CODES = ['RECORDING_DRIVE_FULL', 'RECORDING_DRIVE_MISSING', 'RECORDING_UNAVAILABLE'];
export type UploadStop = 'limit' | 'gone';
export type UploadResult = 'saved' | 'partial' | 'gone';

/** Google Drive has no room left. */
export class DriveFullError extends Error {}
/** The upload session no longer exists. */
export class SessionGoneError extends Error {}

type Api = Pick<typeof recordingApi, 'target' | 'complete' | 'remove'>;
/** Sends bytes `from` onwards; `total` is given with the last ones. Tells whether Google wants more or holds the finished file. */
export type Send = (url: string, data: Uint8Array, from: number, total: number | null) => Promise<'more' | 'done'>;
export interface UploadOptions {
  api?: Api;
  send?: Send;
  /** The upload cannot go on: the Drive is full or the recording was deleted. */
  onStopped?: (why: UploadStop) => void;
  onProgress?: () => void;
  partBytes?: number;
  /** Tests use small pieces. */
  stepBytes?: number;
  retryMs?: number;
}

/**
 * One request of Google's resumable upload. The address is the whole permission: no token is sent,
 * and it can write this one file only.
 */
export const put: Send = async (url, data, from, total) => {
  const range = data.length ? `bytes ${from}-${from + data.length - 1}/${total ?? '*'}` : `bytes */${total}`;
  const response = await fetch(url, { method: 'PUT', body: new Blob([data as BlobPart]), headers: { 'Content-Range': range },
    credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (response.status === 200 || response.status === 201) return 'done';
  if (response.status === 308) {
    // Google may keep less than it was sent; the next question about the session tells from where to go on.
    const held = /^bytes=0-(\d+)$/.exec(response.headers.get('Range') ?? '');
    if (held && Number(held[1]) + 1 !== from + data.length) throw new Error('Google kept a part of the piece');
    return 'more';
  }
  if (response.status === 404 || response.status === 410) throw new SessionGoneError();
  const reason = response.status === 403 || response.status === 507 ? await response.text().catch(() => '') : '';
  if (response.status === 507 || reason.includes('storageQuotaExceeded')) throw new DriveFullError();
  throw new Error('Google Drive answered ' + response.status);
};

/** Sends a growing video piece by piece, in order, in the background, for as long as it takes. */
export class RecordingUpload {
  /** Everything recorded so far. */
  private container;
  /** The stream as far as the parts go, which is what a reloaded page starts from. */
  private partContainer;
  private buffer: Uint8Array[] = [];
  private buffered = 0;
  private chunkFrom = 0;
  private chunkTo = 0;
  private sending: Promise<void> | null = null;
  private stopped: UploadStop | null = null;
  private work: Promise<unknown> = Promise.resolve();
  private wake: (() => void) | null = null;
  /** Known only after asking the server; forgotten after every failure, because Google decides where to go on. */
  private url: string | null = null;
  /** Bytes of the next part that Google already holds. */
  private skip = 0;
  offline = false;

  private constructor(private readonly record: StoredUpload, private readonly store: PieceStore, private readonly options: UploadOptions) {
    this.container = structuredClone(record.container);
    this.partContainer = structuredClone(record.container);
  }

  static async begin(ids: { id: string; classId: string; ownerId: string; mimeType: string }, store: PieceStore, options: UploadOptions = {}) {
    const upload = new RecordingUpload({ ...ids, lengths: [], sent: 0, closed: false, container: newContainer(ids.mimeType), ended: false, touchedAt: Date.now() }, store, options);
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
    upload.pump();
    return upload;
  }

  get id() { return this.record.id; }
  get classId() { return this.record.classId; }
  get seconds() { return seconds(this.container); }
  private get cutBytes() { return this.record.lengths.reduce((sum, length) => sum + length, 0); }
  private get sentBytes() { return this.record.lengths.slice(0, this.record.sent).reduce((sum, length) => sum + length, 0); }
  get waitingParts() { return this.record.lengths.length - this.record.sent; }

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
      if (this.buffered >= (this.options.partBytes ?? PART_BYTES)) await this.cut(false);
    });
  }

  /** Makes a part of what has gathered. Only the last part may have any length; the rest waits for more. */
  private async cut(last: boolean) {
    const all = join(...this.buffer), step = this.options.stepBytes ?? STEP;
    const length = last ? all.length : all.length - all.length % step;
    if (!length) return;
    const number = this.record.lengths.length + 1, rest = all.slice(length);
    await this.keep(number, all.subarray(0, length));
    this.record.lengths.push(length);
    this.record.touchedAt = Date.now();
    // What is left over stays a piece of its own and is read again after a reload.
    feed(this.partContainer, all.subarray(0, length));
    this.record.container = structuredClone(this.partContainer);
    const used = Array.from({ length: this.chunkTo - this.chunkFrom }, (_, index) => this.chunkFrom + index);
    if (rest.length) await this.store.put(this.id, 'chunk', this.chunkTo, rest).catch(() => undefined);
    await this.store.save(this.record).catch(() => undefined);
    await this.store.remove(this.id, 'chunk', used).catch(() => undefined);
    this.chunkFrom = this.chunkTo;
    this.buffer = rest.length ? [rest] : []; this.buffered = rest.length;
    if (rest.length) this.chunkTo++;
    this.pump();
  }

  /** When the disk is full the part waits in memory instead. */
  private readonly memory = new Map<number, Uint8Array>();
  private async keep(number: number, data: Uint8Array) {
    const copy = data.slice();
    try { await this.store.put(this.id, 'part', number, copy); this.memory.delete(number); } catch { this.memory.set(number, copy); }
  }
  private async load(part: number) {
    return this.memory.get(part) ?? await this.store.get(this.id, 'part', part);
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

  /** Asks where Google stands and brings the own count in line with it. */
  private async locate(api: Api) {
    const target = await api.target(this.classId, this.id);
    this.url = target.url;
    this.skip = 0;
    if (target.uploadedBytes < 0) {
      // Google holds the finished file: an earlier answer got lost on the way.
      this.record.sent = this.record.lengths.length;
      this.record.closed = true;
      return;
    }
    let ahead = target.uploadedBytes - this.sentBytes;
    if (ahead < 0) throw new SessionGoneError();
    while (this.record.sent < this.record.lengths.length && ahead >= this.record.lengths[this.record.sent]) {
      ahead -= this.record.lengths[this.record.sent];
      await this.sentOne();
    }
    this.skip = this.record.sent < this.record.lengths.length ? ahead : 0;
  }

  private async sentOne() {
    const number = ++this.record.sent;
    await this.store.save(this.record).catch(() => undefined);
    this.memory.delete(number);
    await this.store.remove(this.id, 'part', [number]).catch(() => undefined);
  }

  private async sendAll() {
    const api = this.options.api ?? recordingApi, send = this.options.send ?? put;
    let attempt = 0;
    while (!this.stopped && !this.record.closed) {
      const waiting = this.record.sent < this.record.lengths.length;
      if (!waiting && (!this.record.ended || !this.record.lengths.length)) return;
      try {
        if (!this.url) await this.locate(api);
        if (this.record.closed) break;
        if (this.record.sent < this.record.lengths.length) {
          const number = this.record.sent + 1, data = await this.load(number);
          // Nothing left to send for this number: only a deleted browser store can cause it.
          if (!data) { this.halt('gone'); return; }
          const last = this.record.ended && number === this.record.lengths.length;
          const result = await send(this.url!, data.subarray(this.skip), this.sentBytes + this.skip, last ? this.cutBytes : null);
          this.skip = 0;
          await this.sentOne();
          if (result === 'done') this.record.closed = true;
        } else {
          // Everything had arrived before the recording ended: only the total is still to be told.
          await send(this.url!, new Uint8Array(0), this.cutBytes, this.cutBytes);
          this.record.closed = true;
        }
        await this.store.save(this.record).catch(() => undefined);
        attempt = 0; this.offline = false;
        this.options.onProgress?.();
      } catch (error) {
        this.url = null;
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

  /** Everything recorded: send the rest and let the server confirm with Google. */
  async end(): Promise<UploadResult> {
    const api = this.options.api ?? recordingApi;
    await this.serial(async () => {
      if (this.record.ended || this.stopped) return;
      await this.cut(true);
      this.record.ended = true;
      await this.store.save(this.record).catch(() => undefined);
    });
    this.pump();
    await this.sending;
    const forget = () => this.store.forget(this.id).catch(() => undefined);
    // The Drive is full: what has arrived is still a watchable video.
    const partial = this.stopped === 'limit';
    // Only a header and no picture yet, for example a reload in the first seconds: nothing to keep.
    const empty = !this.record.sent || !this.container.broken && !this.container.entries.length;
    if (this.stopped === 'gone' || empty) {
      await forget();
      if (empty) await api.remove(this.classId, this.id).catch(() => undefined);
      return 'gone';
    }
    for (let attempt = 0; ; attempt++) {
      try {
        // Google's own count is the one that closes a video which stopped half way.
        const totalBytes = partial ? Math.max(0, (await api.target(this.classId, this.id)).uploadedBytes) || this.sentBytes : this.sentBytes;
        await api.complete(this.classId, this.id, { totalBytes, durationSeconds: Math.round(this.seconds) });
        await forget();
        return partial ? 'partial' : 'saved';
      } catch (error) {
        if (finalReason(error) === 'gone') { await forget(); return 'gone'; }
        // The server later closes such an upload by itself with what Google holds.
        if (attempt >= 5 && (partial || error instanceof ApiRequestError && error.errorCode === 'RECORDING_PARTS_MISSING')) { await forget(); return 'partial'; }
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
  if (error instanceof DriveFullError) return 'limit';
  if (error instanceof SessionGoneError) return 'gone';
  if (!(error instanceof ApiRequestError)) return null;
  if (error.status === 404) return 'gone';
  return FINAL_CODES.includes(error.errorCode) ? 'limit' : null;
}
