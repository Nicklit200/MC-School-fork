import { useRoomContext } from '@livekit/components-react';
import {
  ConnectionState, RoomEvent, Track, TrackEvent,
  type LocalTrack, type LocalTrackPublication, type Participant, type TrackPublication,
} from 'livekit-client';
import { useEffect, useRef } from 'react';
import { onlineClassesApi } from '../../api/onlineClasses';
import { boardMetrics } from './boardMetrics';
import { lessonPageReloaded } from './lessonReload';
import type { PrejoinChoice } from './PrejoinPanel';
import { beginClassroomMicrophoneOperation, privateDictationActive } from './privateDictationGate';

type Category = Parameters<typeof onlineClassesApi.reportDiagnostic>[1];
type Details = Parameters<typeof onlineClassesApi.reportDiagnostic>[2];
type Counts = { lost: number; received: number };
type Source = typeof Track.Source.Microphone | typeof Track.Source.Camera;
const MIC = Track.Source.Microphone;
const CAM = Track.Source.Camera;

/** How long a capture may stay ended/browser-muted before we re-acquire it ourselves.
 *  livekit-client restarts an ended track at once and pauses upstream after 5 s of
 *  MediaStreamTrack mute, so we act only after the SDK had its chance. */
export const STALL_MS = 6000;
/** Minimum spacing of automatic re-acquisitions of one source. */
export const RECOVERY_SPACING_MS = 30000;
/** A camera start must not wait forever behind a hanging microphone request. */
export const SERIAL_STEP_TIMEOUT_MS = 15000;
/** A local Ended event this close before a mute means the SDK muted a dead track, not the user. */
const SYSTEM_MUTE_WINDOW_MS = 10000;

/** Stats are cumulative; ignore a new SSRC/counter reset, and report only interval loss. */
export function packetLossDelta(previous: Counts | undefined, current: Counts): Counts | null {
  if (!previous || ![previous.lost, previous.received, current.lost, current.received].every(Number.isFinite)) return null;
  const lost = current.lost - previous.lost;
  const received = current.received - previous.received;
  if (lost < 3 || received < 0 || lost > 1000000 || received > 1000000 || lost / (lost + received) < 0.02) return null;
  return { lost: Math.floor(lost), received: Math.floor(received) };
}

/**
 * True when an RTP byte counter did not move between two samples of the same stream.
 * Opus with DTX still sends comfort-noise packets during silence, so a frozen
 * counter is a transport/capture stall and not a pupil who is simply quiet.
 */
export function bytesStalled(previous: number | undefined, current: number | undefined): boolean {
  return Number.isFinite(previous) && Number.isFinite(current) && (current as number) <= (previous as number);
}

/** NotAllowedError/SecurityError are a user or policy decision. Everything else may be transient. */
export function isPermissionRefusal(error: unknown): boolean {
  const name = (error as { name?: unknown } | null)?.name;
  return name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError';
}

type Intent = { enabled: boolean; deviceId: string | null };

/**
 * The single owner of automatic camera/microphone behaviour in the classroom.
 *
 * It separates four things that used to be mixed up:
 *  - intent: what the user wants (from prejoin, ControlBar toggles, permission refusals),
 *  - capture: the MediaStreamTrack (ended / browser-muted / live),
 *  - publication: the LiveKit publication (missing / muted / published),
 *  - transport: whether RTP bytes actually leave or arrive.
 *
 * Rules: never enable a device the user disabled; never re-prompt after a
 * permission refusal; only re-acquire while the page is visible; report fixed
 * categories and counters only, never capture, device IDs or raw RTCStats.
 */
export function ClassroomMediaGuard({ classId, initialMedia, onMediaStateChanged }: {
  classId: string;
  initialMedia?: PrejoinChoice;
  onMediaStateChanged?: (choice: PrejoinChoice) => void;
}) {
  const room = useRoomContext();
  const callback = useRef(onMediaStateChanged);
  callback.current = onMediaStateChanged;
  const initial = useRef(initialMedia);

  useEffect(() => {
    let alive = true;
    const participant = room.localParticipant;
    const choice = initial.current;
    const intent = new Map<Source, Intent>([
      [MIC, { enabled: Boolean(choice?.microphoneEnabled), deviceId: choice?.audioDeviceId ?? null }],
      [CAM, { enabled: Boolean(choice?.cameraEnabled), deviceId: choice?.videoDeviceId ?? null }],
    ]);
    const acquiring = new Set<Source>();
    const refused = new Set<Source>();
    const retryCapture = new Map<Source, { count: number; at: number }>();
    const recovering = new Set<Source>();
    const lastRecovery = new Map<Source, number>();
    const stalledSince = new Map<Source, number>();
    const endedAt = new WeakMap<LocalTrack, number>();
    const watched = new WeakSet<LocalTrack>();
    const lastReports = new Map<Category, number>();
    const packetSamples = new WeakMap<Track, Map<string, Counts>>();
    const byteSamples = new Map<string, number>();
    let queue: Promise<unknown> = Promise.resolve();
    let sampling = false;

    const visible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';
    const connected = () => room.state === ConnectionState.Connected;
    const report = (category: Category, details?: Details) => {
      if (!alive || typeof onlineClassesApi.reportDiagnostic !== 'function') return;
      const now = Date.now();
      if (now - (lastReports.get(category) ?? -Infinity) < 20000) return;
      lastReports.set(category, now);
      boardMetrics.incident(category);
      void onlineClassesApi.reportDiagnostic(classId, category, details).catch(() => undefined);
    };
    const emitIntent = () => {
      if (!alive) return;
      const mic = intent.get(MIC)!;
      const cam = intent.get(CAM)!;
      callback.current?.({
        microphoneEnabled: mic.enabled, cameraEnabled: cam.enabled,
        audioDeviceId: mic.deviceId, videoDeviceId: cam.deviceId,
      });
    };
    const setIntent = (source: Source, enabled: boolean) => {
      const current = intent.get(source)!;
      if (current.enabled === enabled) return;
      intent.set(source, { ...current, enabled });
      retryCapture.delete(source);
      if (enabled) refused.delete(source);
      emitIntent();
    };
    const watch = (track: LocalTrack | undefined) => {
      if (!track || watched.has(track)) return;
      watched.add(track);
      track.on(TrackEvent.Ended, () => { endedAt.set(track, Date.now()); });
      track.on(TrackEvent.UpstreamPaused, () => {
        if (track.source === MIC && !track.isMuted) report('MEDIA_MIC_SILENCED');
      });
    };

    /** Serial, independent capture. One source failing or hanging never blocks the other for long. */
    const ensure = (source: Source) => {
      const wanted = intent.get(source)!;
      if (!alive || !wanted.enabled || refused.has(source) || acquiring.has(source) || !connected() || !visible()
          || (source === MIC && privateDictationActive(room))) return;
      const existing = participant.getTrackPublication(source);
      if (existing?.track || existing?.isMuted) return;
      acquiring.add(source);
      const run = async () => {
        const release = source === MIC ? beginClassroomMicrophoneOperation(room) : undefined;
        if (source === MIC && !release) { acquiring.delete(source); return; }
        try {
          if (!alive || !connected() || !visible() || !intent.get(source)!.enabled || refused.has(source)) return;
          if (participant.getTrackPublication(source)?.track) return;
          const options = { deviceId: intent.get(source)!.deviceId ?? undefined };
          const publication = source === MIC
            ? await participant.setMicrophoneEnabled(true, options)
            : await participant.setCameraEnabled(true, options);
          // The room unmounted while the browser was still opening the device:
          // release it so the camera light / mic indicator does not stay on.
          if (!alive) publication?.track?.stop();
          else if (publication?.track) {
            retryCapture.delete(source);
            watch(publication.track);
          }
        } catch (error) {
          if (!alive) return;
          report(source === MIC ? 'MEDIA_MIC_CAPTURE_FAILED' : 'MEDIA_CAMERA_CAPTURE_FAILED');
          if (isPermissionRefusal(error)) {
            refused.add(source);
            setIntent(source, false);
          } else if (intent.get(source)!.enabled && ['NotReadableError', 'AbortError', 'TrackStartError']
              .includes((error as { name?: string })?.name ?? '')) {
            // Retry only transient device failures, using the chosen device.
            // Never reopen an intentionally unpublished or denied source.
            const count = retryCapture.get(source)?.count ?? 0;
            retryCapture.set(source, { count, at: Date.now() + (count === 0 ? 3000 : 8000) });
          }
        } finally {
          acquiring.delete(source);
          release?.();
        }
      };
      const step = queue.then(() => {
        const operation = run();
        return Promise.race([operation, new Promise(resolve => window.setTimeout(resolve, SERIAL_STEP_TIMEOUT_MS))]);
      });
      queue = step.catch(() => undefined);
    };
    const ensureAll = () => { ensure(MIC); ensure(CAM); };

    /** Re-acquire a capture that died or that the browser silenced, while the user still wants it on. */
    const recover = async (source: Source, now: number) => {
      if (source === MIC && privateDictationActive(room)) { stalledSince.delete(source); return; }
      const publication = participant.getTrackPublication(source) as LocalTrackPublication | undefined;
      const track = publication?.track;
      const capture = track?.mediaStreamTrack;
      if (!publication || !track || !capture || publication.isMuted || !intent.get(source)!.enabled) {
        stalledSince.delete(source); return;
      }
      watch(track);
      const stalled = capture.readyState === 'ended' || capture.muted === true || track.isUpstreamPaused;
      if (!stalled) { stalledSince.delete(source); return; }
      const since = stalledSince.get(source) ?? now;
      stalledSince.set(source, since);
      if (!visible() || !connected() || refused.has(source) || recovering.has(source) || now - since < STALL_MS) return;
      if (now - (lastRecovery.get(source) ?? -Infinity) < RECOVERY_SPACING_MS) return;
      const release = source === MIC ? beginClassroomMicrophoneOperation(room) : undefined;
      if (source === MIC && !release) return;
      lastRecovery.set(source, now);
      recovering.add(source);
      report(capture.readyState === 'ended'
        ? (source === MIC ? 'MEDIA_MIC_ENDED' : 'MEDIA_CAMERA_ENDED')
        : (source === MIC ? 'MEDIA_MIC_SILENCED' : 'MEDIA_CAMERA_SILENCED'));
      try {
        if (participant.getTrackPublication(source) !== publication || publication.isMuted) return;
        const current = () => alive && connected() && visible() && intent.get(source)!.enabled
          && participant.getTrackPublication(source) === publication && publication.track === track
          && !publication.isMuted && !track.isMuted && !(source === MIC && privateDictationActive(room));
        const live = () => track.mediaStreamTrack.readyState === 'live' && !track.mediaStreamTrack.muted
          && track.mediaStreamTrack.enabled !== false;
        if (!current()) return;
        if (live() && track.isUpstreamPaused) {
          await track.resumeUpstream();
        } else {
          await track.restartTrack();
        }
        if (current() && live() && !track.isUpstreamPaused) {
          stalledSince.delete(source);
          report(source === MIC ? 'MEDIA_MIC_RECOVERED' : 'MEDIA_CAMERA_RECOVERED');
        }
      } catch (error) {
        if (alive && isPermissionRefusal(error) && participant.getTrackPublication(source) === publication) {
          refused.add(source);
          setIntent(source, false);
        }
        report(source === MIC ? 'MEDIA_MIC_CAPTURE_FAILED' : 'MEDIA_CAMERA_CAPTURE_FAILED');
      } finally { recovering.delete(source); release?.(); }
    };
    const check = () => {
      if (!alive) return;
      const now = Date.now();
      if (connected() && visible()) {
        for (const [source, retry] of retryCapture) {
          if (retry.count >= 2 || now < retry.at || acquiring.has(source)) continue;
          if (source === MIC && privateDictationActive(room)) { retryCapture.delete(source); continue; }
          retry.count++;
          retry.at = Infinity;
          ensure(source);
        }
      }
      void recover(MIC, now);
      void recover(CAM, now);
    };

    const isLocal = (owner: Participant) => owner === participant;
    const sourceOf = (publication: TrackPublication): Source | null =>
      publication.source === MIC ? MIC : publication.source === CAM ? CAM : null;
    const published = (publication: TrackPublication, owner: Participant) => {
      const source = sourceOf(publication);
      if (!source || !isLocal(owner)) return;
      retryCapture.delete(source);
      watch(publication.track as LocalTrack | undefined);
      if (source === MIC && privateDictationActive(room)) return;
      report(source === MIC ? 'MEDIA_MIC_PUBLISHED' : 'MEDIA_CAMERA_PUBLISHED');
      const deviceId = publication.track?.mediaStreamTrack.getSettings?.().deviceId;
      if (deviceId) intent.set(source, { ...intent.get(source)!, deviceId });
      if (!publication.isMuted) setIntent(source, true); else emitIntent();
    };
    // Unpublish is never a user action in this UI (toggles mute). Keep the intent.
    const unpublished = (publication: TrackPublication, owner: Participant) => {
      const source = sourceOf(publication);
      if (!source || !isLocal(owner)) return;
      retryCapture.delete(source);
      report(source === MIC ? 'MEDIA_MIC_UNPUBLISHED' : 'MEDIA_CAMERA_UNPUBLISHED');
    };
    const muted = (publication: TrackPublication, owner: Participant) => {
      const source = sourceOf(publication);
      if (!source || !isLocal(owner) || (source === MIC && privateDictationActive(room))) return;
      report(source === MIC ? 'MEDIA_MIC_MUTED' : 'MEDIA_CAMERA_MUTED');
      // MediaStreamTrack.stop() (user camera-off) never fires 'ended'. A recent
      // Ended means livekit-client muted a dead capture: that is not user intent.
      const track = publication.track as LocalTrack | undefined;
      const ended = track ? endedAt.get(track) : undefined;
      if (ended !== undefined && Date.now() - ended < SYSTEM_MUTE_WINDOW_MS) return;
      setIntent(source, false);
    };
    const unmuted = (publication: TrackPublication, owner: Participant) => {
      const source = sourceOf(publication);
      if (!source || !isLocal(owner) || (source === MIC && privateDictationActive(room))) return;
      report(source === MIC ? 'MEDIA_MIC_UNMUTED' : 'MEDIA_CAMERA_UNMUTED');
      setIntent(source, true);
    };
    const deviceChanged = (kind: MediaDeviceKind, deviceId: string) => {
      const source = kind === 'audioinput' ? MIC : kind === 'videoinput' ? CAM : null;
      if (!source) return;
      intent.set(source, { ...intent.get(source)!, deviceId });
      emitIntent();
    };
    const onConnected = () => { ensureAll(); check(); };
    const reconnecting = () => report('MEDIA_RECONNECTING');
    const reconnected = () => { report('MEDIA_RECONNECTED'); ensureAll(); check(); };
    const deviceError = (_error: Error, kind?: MediaDeviceKind) => {
      report('MEDIA_DEVICES');
      if (kind === 'audioinput') report('MEDIA_MIC_CAPTURE_FAILED');
      if (kind === 'videoinput') report('MEDIA_CAMERA_CAPTURE_FAILED');
    };
    const subscriptionFailed = (sid: string, remote: Participant) => {
      const publication = remote.trackPublications.get(sid);
      report(publication?.kind === Track.Kind.Audio ? 'MEDIA_AUDIO_SUB_FAILED' : 'MEDIA_NETWORK');
    };
    const quality = (value: unknown) => { if (/^(poor|lost)$/i.test(String(value))) report('MEDIA_QUALITY_POOR'); };
    // WebKit requires play() inside a user gesture. Keep LiveKit's dedicated
    // audio button as a fallback and avoid handling its click twice.
    const resumePlayback = (event: Event) => {
      if (!alive || !visible() || !connected() || privateDictationActive(room)) return;
      if (room.canPlaybackAudio === false
          && !(event.target instanceof Element && event.target.closest('.classroom-start-audio'))) {
        void room.startAudio().catch(() => report('MEDIA_AUDIO_PLAYBACK_BLOCKED'));
      }
      if (room.canPlaybackVideo === false) void room.startVideo().catch(() => undefined);
    };
    const playback = () => { if (!room.canPlaybackAudio) report('MEDIA_AUDIO_PLAYBACK_BLOCKED'); };
    // iPadOS and macOS Safari identify as desktop, so livekit-client does not
    // re-acquire their tracks after the app returns from the background.
    const visibility = () => { if (visible()) { ensureAll(); window.setTimeout(check, 1000); } };

    const sample = async () => {
      if (sampling || !connected() || !visible()) return;
      sampling = true;
      try {
        const local = [...participant.trackPublications.values()];
        const remote = Array.from(room.remoteParticipants.values()).flatMap(p => [...p.trackPublications.values()]);
        for (const publication of [...local, ...remote]) {
          if (!alive || !connected()) break;
          const track = publication.track;
          if (!track || publication.isMuted || (publication.source !== MIC && publication.source !== CAM)) continue;
          const isLocalTrack = (local as TrackPublication[]).includes(publication);
          try {
            const stats = await track.getRTCStatsReport();
            const previous = packetSamples.get(track) ?? new Map<string, Counts>();
            const next = new Map<string, Counts>();
            stats?.forEach(item => {
              const audio = publication.kind === Track.Kind.Audio;
              if (audio && (item.type === 'outbound-rtp' || item.type === 'inbound-rtp')) {
                const key = track.sid + ':' + item.id;
                const bytes = item.type === 'outbound-rtp' ? item.bytesSent : item.bytesReceived;
                const paused = isLocalTrack && (track as LocalTrack).isUpstreamPaused;
                if (!paused && bytesStalled(byteSamples.get(key), bytes)) {
                  report(item.type === 'outbound-rtp' ? 'MEDIA_MIC_NOT_SENDING' : 'MEDIA_AUDIO_NOT_RECEIVING');
                }
                if (Number.isFinite(bytes)) byteSamples.set(key, bytes as number);
              }
              if (item.type !== 'inbound-rtp' && item.type !== 'remote-inbound-rtp') return;
              // Some browsers omit packetsReceived for remote-inbound reports. Do not invent it.
              if (!Number.isFinite(item.packetsLost) || !Number.isFinite(item.packetsReceived)) return;
              const current = { lost: item.packetsLost as number, received: item.packetsReceived as number };
              next.set(item.id, current);
              const delta = packetLossDelta(previous.get(item.id), current);
              if (delta) report(audio ? 'MEDIA_AUDIO_PACKET_LOSS' : 'MEDIA_VIDEO_PACKET_LOSS',
                { packetsLost: delta.lost, packetsReceived: delta.received });
            });
            packetSamples.set(track, next);
          } catch { /* An unsupported stats API must not interrupt the lesson. */ }
        }
      } finally { sampling = false; }
    };

    for (const publication of participant.trackPublications.values()) watch(publication.track as LocalTrack | undefined);
    room.on(RoomEvent.Connected, onConnected);
    room.on(RoomEvent.Reconnecting, reconnecting);
    room.on(RoomEvent.SignalReconnecting, reconnecting);
    room.on(RoomEvent.Reconnected, reconnected);
    room.on(RoomEvent.LocalTrackPublished, published);
    room.on(RoomEvent.LocalTrackUnpublished, unpublished);
    room.on(RoomEvent.TrackMuted, muted);
    room.on(RoomEvent.TrackUnmuted, unmuted);
    room.on(RoomEvent.ActiveDeviceChanged, deviceChanged);
    room.on(RoomEvent.MediaDevicesError, deviceError);
    room.on(RoomEvent.TrackSubscriptionFailed, subscriptionFailed);
    room.on(RoomEvent.ConnectionQualityChanged, quality);
    room.on(RoomEvent.AudioPlaybackStatusChanged, playback);
    document.addEventListener('visibilitychange', visibility);
    document.addEventListener('click', resumePlayback, true);
    window.addEventListener('pageshow', visibility);
    if (lessonPageReloaded(classId)) report('PAGE_RELOADED');
    emitIntent();
    onConnected();
    const recoveryTimer = window.setInterval(check, 2000);
    const statsTimer = window.setInterval(() => { void sample(); }, 15000);
    return () => {
      alive = false;
      window.clearInterval(recoveryTimer);
      window.clearInterval(statsTimer);
      document.removeEventListener('visibilitychange', visibility);
      document.removeEventListener('click', resumePlayback, true);
      window.removeEventListener('pageshow', visibility);
      room.off(RoomEvent.Connected, onConnected);
      room.off(RoomEvent.Reconnecting, reconnecting);
      room.off(RoomEvent.SignalReconnecting, reconnecting);
      room.off(RoomEvent.Reconnected, reconnected);
      room.off(RoomEvent.LocalTrackPublished, published);
      room.off(RoomEvent.LocalTrackUnpublished, unpublished);
      room.off(RoomEvent.TrackMuted, muted);
      room.off(RoomEvent.TrackUnmuted, unmuted);
      room.off(RoomEvent.ActiveDeviceChanged, deviceChanged);
      room.off(RoomEvent.MediaDevicesError, deviceError);
      room.off(RoomEvent.TrackSubscriptionFailed, subscriptionFailed);
      room.off(RoomEvent.ConnectionQualityChanged, quality);
      room.off(RoomEvent.AudioPlaybackStatusChanged, playback);
    };
  }, [room, classId]);
  return null;
}
