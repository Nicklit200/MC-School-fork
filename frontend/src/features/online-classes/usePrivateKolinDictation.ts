import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ConnectionState, RoomEvent, Track, type Room, type Participant, type TrackPublication } from 'livekit-client';
import { kolinApi } from '../../api/kolin';
import { acquirePrivateDictation } from './privateDictationGate';

export type DictationPhase = 'idle' | 'isolating' | 'recording' | 'restoring' | 'transcribing';
export type DictationError = 'unsupported' | 'busy' | 'sharing' | 'privacy' | 'capture' | 'recognition' | 'restore';
type Session = {
  controller: AbortController;
  recorder?: MediaRecorder;
  stream?: MediaStream;
};

const MAX_RECORDING_MS = 60_000;
const MAX_AUDIO_BYTES = 5_000_000;
const stopTracks = (stream?: MediaStream) => stream?.getTracks().forEach(track => track.stop());
const abortError = () => new DOMException('Private dictation cancelled', 'AbortError');

/** Never use a published LiveKit track as the dictation source. If a browser
 * permission prompt resolves after cancellation, immediately dispose its stream. */
async function capturePrivateAudio(deviceId: string | undefined, signal: AbortSignal): Promise<MediaStream> {
  const capture = navigator.mediaDevices.getUserMedia({
    audio: { ...(deviceId ? { deviceId: { ideal: deviceId } } : {}), echoCancellation: true },
    video: false,
  });
  const result = await new Promise<MediaStream>((resolve, reject) => {
    const abort = () => reject(abortError());
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort();
    void capture.then(stream => {
      signal.removeEventListener('abort', abort);
      if (signal.aborted) { stopTracks(stream); reject(abortError()); }
      else resolve(stream);
    }, error => { signal.removeEventListener('abort', abort); reject(error); });
  });
  if (signal.aborted) { stopTracks(result); throw abortError(); }
  return result;
}

function record(session: Session): Promise<File> {
  const stream = session.stream!;
  const signal = session.controller.signal;
  const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg']
    .find(type => MediaRecorder.isTypeSupported(type));
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType, audioBitsPerSecond: 64_000 } : undefined);
  session.recorder = recorder;
  return new Promise((resolve, reject) => {
    const parts: Blob[] = [];
    let bytes = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let settled = false;
    const cleanup = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.onerror = null;
      stopTracks(stream);
    };
    const fail = (error: unknown) => {
      if (settled) return;
      settled = true;
      if (recorder.state !== 'inactive') { try { recorder.stop(); } catch { /* release below */ } }
      cleanup();
      reject(error);
    };
    const abort = () => fail(abortError());
    recorder.ondataavailable = event => {
      if (!event.data.size) return;
      bytes += event.data.size;
      if (bytes > MAX_AUDIO_BYTES) { fail(new Error('Voice note too large')); return; }
      parts.push(event.data);
    };
    recorder.onerror = () => fail(new Error('Voice recording failed'));
    recorder.onstop = () => {
      if (settled) return;
      settled = true;
      cleanup();
      const type = recorder.mimeType || parts[0]?.type || mimeType || '';
      const extension = type.includes('mp4') ? 'mp4' : type.includes('ogg') ? 'ogg' : 'webm';
      if (signal.aborted || bytes === 0) { reject(new Error('Empty or cancelled voice note')); return; }
      resolve(new File(parts, 'kolyn-instruction.' + extension, { type }));
    };
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) { abort(); return; }
    try {
      recorder.start(250);
      timer = setTimeout(() => {
        if (recorder.state === 'recording') {
          try { recorder.stop(); } catch (error) { fail(error); }
        }
        stopTracks(stream);
      }, MAX_RECORDING_MS);
    } catch (error) { fail(error); }
  });
}

/** Teacher-only, fail-closed private voice input. The classroom microphone
 * is muted AND unpublished before a separate capture can begin. During this
 * interval media recovery is suspended and room audio controls are hidden.
 * There is no publishTrack call, no room data message and no lesson transcript write.
 * Unexpected local audio publication, screen sharing, loss of connection, closing
 * the panel or backgrounding the page cancels capture rather than risking disclosure. */
export function usePrivateKolinDictation(
  room: Room | undefined, classId: string, enabled: boolean, onText: (text: string) => void,
) {
  const [phase, setPhase] = useState<DictationPhase>('idle');
  const [error, setError] = useState<DictationError | null>(null);
  const active = useRef<Session | null>(null);
  const latestText = useRef(onText);
  latestText.current = onText;
  const alive = useRef(true);
  const scope = useRef({ room, classId, enabled });
  scope.current = { room, classId, enabled };
  const cancel = useCallback(() => {
    const session = active.current;
    if (!session) return;
    session.controller.abort();
    stopTracks(session.stream);
  }, []);
  useEffect(() => { alive.current = true; return () => { alive.current = false; cancel(); }; }, [cancel]);
  useEffect(() => {
    if (!enabled) cancel();
    return cancel;
  }, [room, classId, enabled, cancel]);

  const start = useCallback(async () => {
    if (!room || !enabled || active.current) return;
    if (room.state !== ConnectionState.Connected) { setError('privacy'); return; }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('unsupported'); return;
    }
    const participant = room.localParticipant;
    const published = () => [...participant.trackPublications.values()];
    const hasShare = () => published().some(pub => pub.source === Track.Source.ScreenShare
      || pub.source === Track.Source.ScreenShareAudio);
    const audioPublished = () => published().some(pub => pub.kind === Track.Kind.Audio);
    if (hasShare() || published().some(pub => pub.kind === Track.Kind.Audio && pub.source !== Track.Source.Microphone)) {
      setError('sharing'); return;
    }
    const release = acquirePrivateDictation(room);
    if (!release) { setError('busy'); return; }
    const session: Session = { controller: new AbortController() };
    active.current = session;
    const signal = session.controller.signal;
    const original = participant.getTrackPublication(Track.Source.Microphone);
    const restoreEnabled = Boolean(original && !original.isMuted && original.track);
    const deviceId = original?.track?.mediaStreamTrack.getSettings?.().deviceId;
    const currentScope = () => alive.current && active.current === session
      && scope.current.room === room && scope.current.classId === classId;
    const update = (value: DictationPhase) => { if (currentScope()) setPhase(value); };
    const report = (value: DictationError) => { if (currentScope()) setError(value); };
    let privacyViolation = false;
    let isolated = false;
    let recording: File | undefined;
    let failure: DictationError = 'privacy';

    // Synchronously remove the ordinary microphone/device and share controls
    // before waiting for any SDK or browser operation.
    flushSync(() => { setError(null); setPhase('isolating'); });
    const abortPrivate = () => {
      privacyViolation = true;
      session.controller.abort();
      stopTracks(session.stream);
    };
    const unexpected = (pub: TrackPublication, owner: Participant) => {
      if (owner !== participant) return;
      if (pub.kind !== Track.Kind.Audio && pub.source !== Track.Source.ScreenShare) return;
      // If an outside action manages to publish while locked, disable capture
      // immediately and discard the private recording. Never keep recording.
      if (pub.kind === Track.Kind.Audio && pub.track) pub.track.mediaStreamTrack.enabled = false;
      abortPrivate();
    };
    const lost = () => abortPrivate();
    const hidden = () => { if (document.visibilityState === 'hidden') abortPrivate(); };
    room.on(RoomEvent.LocalTrackPublished, unexpected);
    room.on(RoomEvent.TrackUnmuted, unexpected);
    room.on(RoomEvent.Reconnecting, lost);
    room.on(RoomEvent.SignalReconnecting, lost);
    room.on(RoomEvent.Disconnected, lost);
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', lost);
    const detach = () => {
      room.off(RoomEvent.LocalTrackPublished, unexpected);
      room.off(RoomEvent.TrackUnmuted, unexpected);
      room.off(RoomEvent.Reconnecting, lost);
      room.off(RoomEvent.SignalReconnecting, lost);
      room.off(RoomEvent.Disconnected, lost);
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', lost);
    };
    const assertIsolated = () => {
      if (signal.aborted) throw abortError();
      if (room.state !== ConnectionState.Connected || audioPublished() || hasShare())
        throw new Error('Classroom audio is not isolated');
    };
    try {
      // Mute first to stop sending audio. Unpublish so there is no classroom
      // audio sender that a browser device restart could accidentally reactivate.
      await participant.setMicrophoneEnabled(false);
      for (const pub of published()) {
        if (pub.kind !== Track.Kind.Audio) continue;
        if (pub.source !== Track.Source.Microphone || !pub.track || !pub.isMuted)
          throw new Error('Unexpected published audio');
        await participant.unpublishTrack(pub.track, true);
      }
      assertIsolated();
      isolated = true;
      failure = 'capture';
      session.stream = await capturePrivateAudio(deviceId, signal);
      assertIsolated();
      if (!session.stream.getAudioTracks().some(track => track.readyState === 'live'))
        throw new Error('No live private microphone');
      // Record only after the actual publication has disappeared, not just
      // after pressing the button or updating a local UI flag.
      const result = record(session);
      update('recording');
      recording = await result;
      assertIsolated();
    } catch {
      if (privacyViolation || (!isolated && !signal.aborted)) report('privacy');
      else if (!signal.aborted) report(failure);
      recording = undefined;
    } finally {
      // All private tracks must stop before the classroom mic can be restored.
      stopTracks(session.stream);
      detach();
      update('restoring');
      try {
        if (restoreEnabled && !privacyViolation && currentScope() && room.state === ConnectionState.Connected) {
          const restored = await participant.setMicrophoneEnabled(true, { deviceId });
          if (!restored?.track || restored.isMuted) throw new Error('Microphone was not restored');
        } else if (restoreEnabled && currentScope() && (privacyViolation || room.state !== ConnectionState.Connected)) report('restore');
      } catch {
        // Leave the user muted on a failed restore and explain how to recover.
        try { await participant.setMicrophoneEnabled(false); } catch { /* no private capture remains */ }
        report('restore');
      } finally { release(); }
    }

    try {
      if (recording && !signal.aborted && currentScope() && scope.current.enabled) {
        update('transcribing');
        const text = await kolinApi.transcribe(classId, recording);
        if (!signal.aborted && currentScope() && scope.current.enabled) latestText.current(text);
      }
    } catch { if (!signal.aborted) report('recognition'); }
    finally {
      if (active.current === session) {
        if (alive.current) setPhase('idle');
        active.current = null;
      }
    }
  }, [room, enabled, classId]);

  const stop = useCallback(() => {
    const session = active.current;
    if (!session?.recorder || session.recorder.state !== 'recording') return;
    try { session.recorder.stop(); }
    catch { session.controller.abort(); }
    finally { stopTracks(session.stream); }
  }, []);

  return { phase, error, start, stop, cancel, busy: phase !== 'idle',
    locked: phase === 'isolating' || phase === 'recording' || phase === 'restoring' };
}

export type PrivateKolinDictation = ReturnType<typeof usePrivateKolinDictation>;
