import { useRoomContext } from '@livekit/components-react';
import { ConnectionState, RoomEvent, Track, type TrackPublication, type Participant } from 'livekit-client';
import { useEffect, useRef } from 'react';
import { onlineClassesApi } from '../../api/onlineClasses';
import type { PrejoinChoice } from './PrejoinPanel';

type Category = Parameters<typeof onlineClassesApi.reportDiagnostic>[1];
type Details = Parameters<typeof onlineClassesApi.reportDiagnostic>[2];
type Counts = { lost: number; received: number };
const MIC = Track.Source.Microphone;
const CAM = Track.Source.Camera;

/** Stats are cumulative; ignore a new SSRC/counter reset, and report only interval loss. */
export function packetLossDelta(previous: Counts | undefined, current: Counts): Counts | null {
  if (!previous || ![previous.lost, previous.received, current.lost, current.received].every(Number.isFinite)) return null;
  const lost = current.lost - previous.lost;
  const received = current.received - previous.received;
  if (lost < 3 || received < 0 || lost > 1000000 || received > 1000000 || lost / (lost + received) < 0.02) return null;
  return { lost: Math.floor(lost), received: Math.floor(received) };
}

/** No capture or raw RTCStats are uploaded. Only fixed event categories and interval counters. */
export function ClassroomMediaGuard({ classId, initialMedia, onMediaStateChanged }: {
  classId: string;
  initialMedia?: PrejoinChoice;
  onMediaStateChanged?: (choice: PrejoinChoice) => void;
}) {
  const room = useRoomContext();
  const callback = useRef(onMediaStateChanged);
  callback.current = onMediaStateChanged;
  const initial = useRef(initialMedia);
  const started = useRef(false);
  const initialized = useRef(false);
  const alive = useRef(false);

  useEffect(() => {
    alive.current = true;
    const participant = room.localParticipant;
    const lastReports = new Map<Category, number>();
    const recovering = new Set<Track.Source>();
    const lastRecovery = new Map<Track.Source, number>();
    const samples = new WeakMap<Track, Map<string, Counts>>();
    let sampling = false;
    const report = (category: Category, details?: Details) => {
      if (!alive.current || typeof onlineClassesApi.reportDiagnostic !== 'function') return;
      const now = Date.now();
      if (now - (lastReports.get(category) ?? -Infinity) < 20000) return;
      lastReports.set(category, now);
      void onlineClassesApi.reportDiagnostic(classId, category, details).catch(() => undefined);
    };
    const snapshot = () => {
      if (!initialized.current || room.state !== ConnectionState.Connected) return;
      const audio = participant.getTrackPublication(MIC);
      const video = participant.getTrackPublication(CAM);
      callback.current?.({
        microphoneEnabled: Boolean(audio?.track && !audio.isMuted),
        cameraEnabled: Boolean(video?.track && !video.isMuted),
        audioDeviceId: audio?.track?.mediaStreamTrack.getSettings().deviceId ?? null,
        videoDeviceId: video?.track?.mediaStreamTrack.getSettings().deviceId ?? null,
      });
    };
    const initialize = async () => {
      if (started.current || room.state !== ConnectionState.Connected) return;
      started.current = true;
      // Serial, independent capture calls. A failure on one source does not touch the other.
      const choice = initial.current;
      if (choice?.microphoneEnabled) {
        try {
          await participant.setMicrophoneEnabled(true, { deviceId: choice.audioDeviceId ?? undefined });
        } catch { report('MEDIA_MIC_CAPTURE_FAILED'); }
      }
      if (alive.current && room.state === ConnectionState.Connected && choice?.cameraEnabled) {
        try {
          await participant.setCameraEnabled(true, { deviceId: choice.videoDeviceId ?? undefined });
        } catch { report('MEDIA_CAMERA_CAPTURE_FAILED'); }
      }
      initialized.current = true;
      if (alive.current) snapshot();
    };
    const recover = async (source: typeof MIC | typeof CAM) => {
      if (!initialized.current || room.state !== ConnectionState.Connected || recovering.has(source)) return;
      const publication = participant.getTrackPublication(source);
      const track = publication?.track;
      // Only restart a previously published, still-unmuted, ended track.
      // Never publish missing tracks or unmute a user/teacher-muted microphone automatically.
      if (!publication || !track || publication.isMuted || track.mediaStreamTrack.readyState !== 'ended') return;
      const now = Date.now();
      if (now - (lastRecovery.get(source) ?? -Infinity) < 30000) return;
      lastRecovery.set(source, now);
      recovering.add(source);
      report(source === MIC ? 'MEDIA_MIC_ENDED' : 'MEDIA_CAMERA_ENDED');
      try {
        if (participant.getTrackPublication(source) !== publication || publication.isMuted) return;
        await track.restartTrack();
        if (String(track.mediaStreamTrack.readyState) === 'live' && !publication.isMuted) {
          report(source === MIC ? 'MEDIA_MIC_RECOVERED' : 'MEDIA_CAMERA_RECOVERED');
        }
      } catch {
        report(source === MIC ? 'MEDIA_MIC_CAPTURE_FAILED' : 'MEDIA_CAMERA_CAPTURE_FAILED');
      } finally { recovering.delete(source); }
    };
    const check = () => { void recover(MIC); void recover(CAM); };
    const trackChange = (publication: TrackPublication, owner: Participant, event: 'published' | 'unpublished' | 'muted' | 'unmuted') => {
      if (owner !== participant || room.state !== ConnectionState.Connected) return;
      if (publication.source === MIC) {
        report(({ published: 'MEDIA_MIC_PUBLISHED', unpublished: 'MEDIA_MIC_UNPUBLISHED', muted: 'MEDIA_MIC_MUTED', unmuted: 'MEDIA_MIC_UNMUTED' } as const)[event]);
      } else if (publication.source === CAM) {
        report(({ published: 'MEDIA_CAMERA_PUBLISHED', unpublished: 'MEDIA_CAMERA_UNPUBLISHED', muted: 'MEDIA_CAMERA_MUTED', unmuted: 'MEDIA_CAMERA_UNMUTED' } as const)[event]);
      } else return;
      snapshot();
      check();
    };
    const published = (p: TrackPublication, owner: Participant) => trackChange(p, owner, 'published');
    const unpublished = (p: TrackPublication, owner: Participant) => trackChange(p, owner, 'unpublished');
    const muted = (p: TrackPublication, owner: Participant) => trackChange(p, owner, 'muted');
    const unmuted = (p: TrackPublication, owner: Participant) => trackChange(p, owner, 'unmuted');
    const connected = () => { void initialize(); check(); };
    const reconnecting = () => report('MEDIA_RECONNECTING');
    const reconnected = () => { report('MEDIA_RECONNECTED'); void initialize(); snapshot(); check(); };
    const deviceError = (_error: Error, kind?: MediaDeviceKind) => {
      report('MEDIA_DEVICES');
      if (kind === 'audioinput') report('MEDIA_MIC_CAPTURE_FAILED');
      if (kind === 'videoinput') report('MEDIA_CAMERA_CAPTURE_FAILED');
      check();
    };
    const subscriptionFailed = (sid: string, remote: Participant) => {
      const publication = remote.trackPublications.get(sid);
      if (publication?.kind === Track.Kind.Audio) report('MEDIA_AUDIO_SUB_FAILED');
      else report('MEDIA_NETWORK');
    };
    const quality = (value: unknown) => { if (/^(poor|lost)$/i.test(String(value))) report('MEDIA_QUALITY_POOR'); };
    const playback = () => { if (!room.canPlaybackAudio) report('MEDIA_AUDIO_PLAYBACK_BLOCKED'); };
    const sample = async () => {
      if (sampling || room.state !== ConnectionState.Connected) return;
      sampling = true;
      try {
        const publications = [...participant.trackPublications.values(),
          ...Array.from(room.remoteParticipants.values()).flatMap(p => [...p.trackPublications.values()])];
        for (const publication of publications) {
          if (!alive.current || room.state !== ConnectionState.Connected) break;
          const track = publication.track;
          if (!track || publication.isMuted || (publication.source !== MIC && publication.source !== CAM)) continue;
          try {
            const stats = await track.getRTCStatsReport();
            const previous = samples.get(track) ?? new Map<string, Counts>();
            const next = new Map<string, Counts>();
            stats?.forEach(item => {
              if (item.type !== 'inbound-rtp' && item.type !== 'remote-inbound-rtp') return;
              // Some browsers omit packetsReceived for remote-inbound reports. Do not invent it.
              if (!Number.isFinite(item.packetsLost) || !Number.isFinite(item.packetsReceived)) return;
              const current = { lost: item.packetsLost as number, received: item.packetsReceived as number };
              next.set(item.id, current);
              const delta = packetLossDelta(previous.get(item.id), current);
              if (delta) report(publication.kind === Track.Kind.Audio ? 'MEDIA_AUDIO_PACKET_LOSS' : 'MEDIA_VIDEO_PACKET_LOSS',
                { packetsLost: delta.lost, packetsReceived: delta.received });
            });
            samples.set(track, next);
          } catch { /* An unsupported stats API must not interrupt the lesson. */ }
        }
      } finally { sampling = false; }
    };
    room.on(RoomEvent.Connected, connected);
    room.on(RoomEvent.Reconnecting, reconnecting);
    room.on(RoomEvent.SignalReconnecting, reconnecting);
    room.on(RoomEvent.Reconnected, reconnected);
    room.on(RoomEvent.LocalTrackPublished, published);
    room.on(RoomEvent.LocalTrackUnpublished, unpublished);
    room.on(RoomEvent.TrackMuted, muted);
    room.on(RoomEvent.TrackUnmuted, unmuted);
    room.on(RoomEvent.MediaDevicesError, deviceError);
    room.on(RoomEvent.TrackSubscriptionFailed, subscriptionFailed);
    room.on(RoomEvent.ConnectionQualityChanged, quality);
    room.on(RoomEvent.AudioPlaybackStatusChanged, playback);
    connected();
    const recoveryTimer = window.setInterval(check, 3000);
    const statsTimer = window.setInterval(() => { void sample(); }, 15000);
    return () => {
      alive.current = false;
      window.clearInterval(recoveryTimer);
      window.clearInterval(statsTimer);
      room.off(RoomEvent.Connected, connected);
      room.off(RoomEvent.Reconnecting, reconnecting);
      room.off(RoomEvent.SignalReconnecting, reconnecting);
      room.off(RoomEvent.Reconnected, reconnected);
      room.off(RoomEvent.LocalTrackPublished, published);
      room.off(RoomEvent.LocalTrackUnpublished, unpublished);
      room.off(RoomEvent.TrackMuted, muted);
      room.off(RoomEvent.TrackUnmuted, unmuted);
      room.off(RoomEvent.MediaDevicesError, deviceError);
      room.off(RoomEvent.TrackSubscriptionFailed, subscriptionFailed);
      room.off(RoomEvent.ConnectionQualityChanged, quality);
      room.off(RoomEvent.AudioPlaybackStatusChanged, playback);
    };
  }, [room, classId]);
  return null;
}
