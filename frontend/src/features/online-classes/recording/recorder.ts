import type { Room } from 'livekit-client';
import { ApiRequestError } from '../../../api/client';
import { recordingApi } from '../../../api/lessonRecording';
import { LessonComposer } from './composer';
import { pieceStore } from './store';
import { RecordingUpload, type UploadResult } from './uploader';

/**
 * The one recording this page can make, and the uploads that go on after it. It lives outside
 * React on purpose: leaving the lesson room must not lose the last minutes of a lesson.
 */
export type RecordingProblem = 'unsupported' | 'consent' | 'guardian' | 'teacherLimit' | 'platformLimit' | 'storage' | 'browser';
export interface RecorderView {
  phase: 'idle' | 'starting' | 'recording' | 'paused';
  classId: string | null;
  seconds: number;
  /** Uploads of finished recordings that still run. */
  saving: number;
  /** The storage cannot be reached at the moment; nothing is lost. */
  offline: boolean;
  /** Newest result of a finished recording, until it is dismissed. */
  result: UploadResult | null;
  problem: RecordingProblem | null;
}

const CANDIDATES = {
  mp4: ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.4D401F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,opus'],
  vp9: ['video/webm;codecs=vp9,opus'],
  vp8: ['video/webm;codecs=vp8,opus', 'video/webm'],
};
/** MP4 plays everywhere; the lighter VP8 is for devices with few processor cores. */
export function recordingFormat(supported: (type: string) => boolean = type => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type),
  cores = navigator.hardwareConcurrency ?? 4): string | null {
  const webm = cores > 4 ? [...CANDIDATES.vp9, ...CANDIDATES.vp8] : [...CANDIDATES.vp8, ...CANDIDATES.vp9];
  return [...CANDIDATES.mp4, ...webm, 'video/mp4'].find(supported) ?? null;
}

let view: RecorderView = { phase: 'idle', classId: null, seconds: 0, saving: 0, offline: false, result: null, problem: null };
const listeners = new Set<() => void>();
const set = (change: Partial<RecorderView>) => { view = { ...view, ...change }; listeners.forEach(listener => listener()); };
export const recorderView = () => view;
export const onRecorder = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const dismissRecordingNote = () => set({ result: null, problem: null });

interface Running {
  classId: string; id: string; recorder: MediaRecorder; composer: LessonComposer; upload: RecordingUpload;
  release: () => void; timer: number; beat: number; before: number; since: number | null; closing?: Promise<void>;
}
let running: Running | null = null;

/** Another tab must not take an upload that is still alive here. */
const lockName = (id: string) => 'mc-lesson-recording-' + id;
function hold(id: string): () => void {
  let release = () => {};
  const held = new Promise<void>(resolve => { release = resolve; });
  void navigator.locks?.request(lockName(id), () => held).catch(() => undefined);
  return () => release();
}

const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
onRecorder(() => {
  if (typeof window === 'undefined') return;
  window.removeEventListener('beforeunload', warn);
  if (view.phase !== 'idle' || view.saving) window.addEventListener('beforeunload', warn);
});

const problemOf = (error: unknown): RecordingProblem => {
  const code = error instanceof ApiRequestError ? error.errorCode : '';
  return code === 'RECORDING_CONSENT_MISSING' ? 'consent' : code === 'GUARDIAN_CONSENT_REQUIRED' ? 'guardian' : code === 'RECORDING_TEACHER_LIMIT' ? 'teacherLimit'
    : code === 'RECORDING_PLATFORM_LIMIT' ? 'platformLimit' : error instanceof ApiRequestError ? 'storage' : 'browser';
};

export async function startRecording(options: { classId: string; ownerId: string; room: Room; stage: () => Element | null; fps: number; videoKbps: number; minPartBytes: number }) {
  if (running || view.phase !== 'idle') return;
  const mimeType = recordingFormat();
  if (!mimeType) { set({ problem: 'unsupported' }); return; }
  set({ phase: 'starting', classId: options.classId, seconds: 0, problem: null, result: null });
  let composer: LessonComposer | null = null, id: string | null = null;
  try {
    composer = new LessonComposer(options.room, options.stage, options.fps);
    const recorder = new MediaRecorder(composer.stream, { mimeType, videoBitsPerSecond: options.videoKbps * 1000, audioBitsPerSecond: 64_000,
      // A picture to start from every few seconds: finer seeking, and MP4 hands out its data only then.
      videoKeyFrameIntervalDuration: 4000 } as MediaRecorderOptions);
    id = (await recordingApi.start(options.classId, mimeType.replace(/"/g, ''))).recordingId;
    const upload = await RecordingUpload.begin({ id, classId: options.classId, ownerId: options.ownerId, mimeType }, await pieceStore(), {
      // A little over what the storage accepts: about one part a minute.
      partBytes: Math.round(options.minPartBytes * 1.2),
      onProgress: () => set({ offline: upload.offline }),
      onStopped: why => { if (running?.id === upload.id) { set({ problem: why === 'limit' ? 'teacherLimit' : 'storage' }); void stopRecording(); } },
    });
    const now: Running = { classId: options.classId, id, recorder, composer, upload, release: hold(id), before: 0, since: null, timer: 0, beat: 0 };
    recorder.ondataavailable = event => { if (event.data.size) void upload.add(event.data); };
    recorder.onerror = () => { set({ problem: 'browser' }); void stopRecording(); };
    recorder.start(2000);
    // A screen that is switched off or a closed codec can end the recorder without a word.
    recorder.addEventListener('stop', () => { if (running === now && !now.closing) { set({ problem: 'browser' }); void stopRecording(); } });
    now.since = performance.now();
    now.timer = window.setInterval(() => set({ seconds: elapsed(now) }), 1000);
    now.beat = window.setInterval(() => beat(now), 15_000);
    running = now;
    set({ phase: 'recording' });
  } catch (error) {
    composer?.close();
    if (id) void recordingApi.remove(options.classId, id).catch(() => undefined);
    set({ phase: 'idle', classId: null, problem: problemOf(error) });
  }
}

const elapsed = (now: Running) => Math.floor((now.before + (now.since === null ? 0 : performance.now() - now.since)) / 1000);

function beat(now: Running) {
  recordingApi.heartbeat(now.classId, now.id, now.since === null).then(answer => {
    // Deleted or replaced elsewhere, for example by the same teacher on another device.
    if (!answer.running && running === now) void stopRecording();
  }).catch(() => undefined);
}

export function pauseRecording(pause: boolean) {
  const now = running;
  if (!now || now.closing || pause === (now.since === null)) return;
  try { if (pause) now.recorder.pause(); else now.recorder.resume(); } catch { return; }
  if (now.since !== null) now.before += performance.now() - now.since;
  now.since = pause ? null : performance.now();
  set({ phase: pause ? 'paused' : 'recording', seconds: elapsed(now) });
  beat(now);
}

/** Ends the recorder and waits for its last piece. */
async function close(now: Running) {
  window.clearInterval(now.timer); window.clearInterval(now.beat);
  if (now.recorder.state !== 'inactive') {
    await new Promise<void>(resolve => {
      now.recorder.addEventListener('stop', () => resolve(), { once: true });
      window.setTimeout(resolve, 5000);
      try { now.recorder.stop(); } catch { resolve(); }
    });
  }
  now.composer.close();
}

async function save(upload: RecordingUpload, release: () => void) {
  set({ saving: view.saving + 1 });
  const result = await upload.end().catch(() => 'partial' as const);
  release();
  set({ saving: view.saving - 1, offline: false, result });
}

/** Stops and saves. The lesson and the call go on. */
export async function stopRecording() {
  const now = running;
  if (!now || now.closing) return now?.closing;
  now.closing = close(now);
  await now.closing;
  running = null;
  // Counted as saving before the recording ends, so there is no moment without a warning on closing the page.
  const saved = save(now.upload, now.release);
  set({ phase: 'idle', classId: null });
  void recordingApi.stop(now.classId, now.id).catch(() => undefined);
  await saved;
}

/** Stops and throws everything away. */
export async function cancelRecording() {
  const now = running;
  if (!now || now.closing) return;
  now.closing = close(now);
  await now.closing;
  running = null;
  await now.upload.discard();
  now.release();
  set({ phase: 'idle', classId: null });
  try { await recordingApi.remove(now.classId, now.id); } catch { set({ problem: 'storage' }); }
}

/** After a reload or crash: finish what an earlier page of this teacher left on this device. */
export async function resumeUploads(ownerId: string) {
  const store = await pieceStore();
  for (const record of await store.list().catch(() => [])) {
    if (record.ownerId !== ownerId || record.id === running?.id) continue;
    const take = async () => {
      if (!(await store.list()).some(item => item.id === record.id)) return;
      const upload = await RecordingUpload.resume(record, store, { onProgress: () => set({ offline: upload.offline }) });
      void recordingApi.stop(record.classId, record.id).catch(() => undefined);
      await save(upload, () => {});
    };
    if (navigator.locks) void navigator.locks.request(lockName(record.id), { ifAvailable: true }, lock => lock ? take() : undefined).catch(() => undefined);
    else if (Date.now() - record.touchedAt > 180_000) void take().catch(() => undefined);
  }
}
