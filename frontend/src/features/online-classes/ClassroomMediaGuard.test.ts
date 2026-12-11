import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { acquirePrivateDictation } from './privateDictationGate';
import { act, fireEvent, render } from '@testing-library/react';
import { createElement } from 'react';
import { ConnectionState, RoomEvent, Track, TrackEvent } from 'livekit-client';
import {
  ClassroomMediaGuard, RECOVERY_SPACING_MS, SERIAL_STEP_TIMEOUT_MS, STALL_MS,
  bytesStalled, isPermissionRefusal, packetLossDelta,
} from './ClassroomMediaGuard';

const fixture = vi.hoisted(() => ({ room: null as any, report: vi.fn() }));
vi.mock('@livekit/components-react', () => ({ useRoomContext: () => fixture.room }));
vi.mock('../../api/onlineClasses', () => ({ onlineClassesApi: { reportDiagnostic: fixture.report } }));

describe('classroom transport diagnostics', () => {
  it('reports the interval rather than lifetime counters', () => {
    expect(packetLossDelta({ lost: 10, received: 100 }, { lost: 15, received: 145 })).toEqual({ lost: 5, received: 45 });
  });
  it('ignores a new or reset counter and negligible loss', () => {
    expect(packetLossDelta(undefined, { lost: 99, received: 50 })).toBeNull();
    expect(packetLossDelta({ lost: 10, received: 100 }, { lost: 2, received: 10 })).toBeNull();
    expect(packetLossDelta({ lost: 10, received: 100 }, { lost: 11, received: 200 })).toBeNull();
  });
  it('treats only a frozen byte counter as a stall, never a first sample', () => {
    expect(bytesStalled(undefined, 100)).toBe(false);
    expect(bytesStalled(100, 180)).toBe(false);
    expect(bytesStalled(180, 180)).toBe(true);
  });
  it('distinguishes a permission refusal from a busy or missing device', () => {
    expect(isPermissionRefusal(Object.assign(new Error('x'), { name: 'NotAllowedError' }))).toBe(true);
    expect(isPermissionRefusal(Object.assign(new Error('x'), { name: 'NotReadableError' }))).toBe(false);
    expect(isPermissionRefusal(new Error('camera blocked'))).toBe(false);
  });
});

type Listener = (...args: any[]) => void;
function emitter() {
  const listeners = new Map<string, Set<Listener>>();
  return {
    on(event: string, handler: Listener) { if (!listeners.has(event)) listeners.set(event, new Set()); listeners.get(event)!.add(handler); return this; },
    off(event: string, handler: Listener) { listeners.get(event)?.delete(handler); return this; },
    emit(event: string, ...args: any[]) { for (const handler of [...(listeners.get(event) ?? [])]) handler(...args); },
  };
}

function createRoom() {
  const tracks = new Map<Track.Source, any>();
  const room: any = { ...emitter(), state: ConnectionState.Connected, remoteParticipants: new Map(), canPlaybackAudio: true };
  const makePublication = (source: Track.Source) => {
    const mediaStreamTrack = { readyState: 'live', muted: false, getSettings: () => ({ deviceId: source + '-device' }) };
    const track: any = { ...emitter(), source, isMuted: false, isUpstreamPaused: false, sid: source + '-sid', mediaStreamTrack,
      stop: vi.fn(() => { mediaStreamTrack.readyState = 'ended'; }),
      restartTrack: vi.fn(async () => { mediaStreamTrack.readyState = 'live'; mediaStreamTrack.muted = false; track.isUpstreamPaused = false; }),
      getRTCStatsReport: vi.fn(async () => undefined) };
    return { source, kind: source === Track.Source.Microphone ? Track.Kind.Audio : Track.Kind.Video, isMuted: false, track };
  };
  const publish = (source: Track.Source) => {
    const publication = makePublication(source);
    tracks.set(source, publication);
    room.emit(RoomEvent.LocalTrackPublished, publication, participant);
    return publication;
  };
  const participant: any = {
    trackPublications: tracks,
    getTrackPublication: (source: Track.Source) => tracks.get(source),
    setMicrophoneEnabled: vi.fn(async () => publish(Track.Source.Microphone)),
    setCameraEnabled: vi.fn(async () => publish(Track.Source.Camera)),
  };
  room.localParticipant = participant;
  /** The SDK muting a publication: user toggle, or its own reaction to an ended capture. */
  room.mute = (source: Track.Source) => {
    const publication = tracks.get(source);
    publication.isMuted = true; publication.track.isMuted = true;
    room.emit(RoomEvent.TrackMuted, publication, participant);
  };
  return room;
}

const both = { microphoneEnabled: true, cameraEnabled: true, audioDeviceId: 'mic', videoDeviceId: 'camera' };
const flush = () => act(async () => { await vi.advanceTimersByTimeAsync(0); });
const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
function mount(initialMedia = both) {
  const snapshot = vi.fn();
  const view = render(createElement(ClassroomMediaGuard, { classId: 'class', initialMedia, onMediaStateChanged: snapshot }));
  return { snapshot, view, participant: fixture.room.localParticipant };
}
function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('classroom media controller', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    fixture.room = createRoom();
    fixture.report.mockReset().mockResolvedValue(undefined);
    setVisibility('visible');
  });
  afterEach(() => { vi.useRealTimers(); setVisibility('visible'); });

  it('resumes blocked incoming media on a lesson gesture, without toggling local devices', async () => {
    const room = fixture.room;
    room.canPlaybackAudio = false;
    room.canPlaybackVideo = false;
    room.startAudio = vi.fn().mockRejectedValueOnce(new Error('blocked')).mockResolvedValue(undefined);
    room.startVideo = vi.fn().mockResolvedValue(undefined);
    const { view, participant } = mount({ ...both, microphoneEnabled: false, cameraEnabled: false });
    await flush();
    expect(room.startAudio).not.toHaveBeenCalled();
    fireEvent.click(document.body);
    await flush();
    expect(room.startAudio).toHaveBeenCalledOnce();
    expect(room.startVideo).toHaveBeenCalledOnce();
    room.canPlaybackVideo = true;
    fireEvent.click(document.body);
    await flush();
    expect(room.startAudio).toHaveBeenCalledTimes(2);
    expect(room.startVideo).toHaveBeenCalledOnce();
    expect(participant.setMicrophoneEnabled).not.toHaveBeenCalled();
    expect(participant.setCameraEnabled).not.toHaveBeenCalled();
    view.unmount();
    fireEvent.click(document.body);
    expect(room.startAudio).toHaveBeenCalledTimes(2);
  });

  it('retries a transient capture failure without requiring a reconnect or page reload', async () => {
    const { participant } = mount();
    participant.setMicrophoneEnabled.mockRejectedValueOnce(new DOMException('busy', 'NotReadableError'));
    participant.setCameraEnabled.mockRejectedValueOnce(new DOMException('interrupted', 'AbortError'));
    await advance(10000);
    expect(participant.setMicrophoneEnabled).toHaveBeenCalledTimes(2);
    expect(participant.setCameraEnabled).toHaveBeenCalledTimes(2);
  });

  it('does not keep reopening a busy camera or a denied microphone', async () => {
    const { participant } = mount();
    participant.setMicrophoneEnabled.mockRejectedValue(new DOMException('denied', 'NotAllowedError'));
    participant.setCameraEnabled.mockRejectedValue(new DOMException('busy', 'NotReadableError'));
    await advance(120000);
    expect(participant.setMicrophoneEnabled).toHaveBeenCalledOnce();
    expect(participant.setCameraEnabled).toHaveBeenCalledTimes(3);
  });

  it('resumes a paused sender without replacing a working microphone', async () => {
    const { participant } = mount();
    await flush();
    const mic = participant.getTrackPublication(Track.Source.Microphone).track;
    mic.isUpstreamPaused = true;
    mic.resumeUpstream = vi.fn(async () => { mic.isUpstreamPaused = false; });
    await advance(STALL_MS + 2000);
    expect(mic.resumeUpstream).toHaveBeenCalledOnce();
    expect(mic.restartTrack).not.toHaveBeenCalled();
  });

  it('never reports a paused sender as recovered after a restart', async () => {
    const { participant } = mount();
    await flush();
    const mic = participant.getTrackPublication(Track.Source.Microphone).track;
    mic.isUpstreamPaused = true;
    mic.mediaStreamTrack.muted = true;
    mic.restartTrack.mockImplementation(async () => { mic.mediaStreamTrack.muted = false; });
    await advance(STALL_MS + 2000);
    expect(fixture.report).not.toHaveBeenCalledWith('class', 'MEDIA_MIC_RECOVERED', undefined);
  });

  it('stops automatic recovery after a permission refusal', async () => {
    const { participant } = mount();
    await flush();
    const cam = participant.getTrackPublication(Track.Source.Camera).track;
    cam.mediaStreamTrack.muted = true;
    cam.restartTrack.mockRejectedValue(new DOMException('denied', 'NotAllowedError'));
    await advance(90000);
    expect(cam.restartTrack).toHaveBeenCalledOnce();
  });

  it('cancels a delayed device retry when private dictation starts', async () => {
    const { participant } = mount();
    participant.setMicrophoneEnabled.mockRejectedValueOnce(new DOMException('busy', 'NotReadableError'));
    await flush();
    const release = acquirePrivateDictation(fixture.room);
    expect(release).not.toBeNull();
    await advance(10000);
    release?.();
    await advance(12000);
    expect(participant.setMicrophoneEnabled).toHaveBeenCalledOnce();
  });

  it('keeps the microphone and the camera intent when the camera is only busy', async () => {
    const { snapshot, participant } = mount();
    participant.setCameraEnabled.mockRejectedValueOnce(Object.assign(new Error('busy'), { name: 'NotReadableError' }));
    await flush();
    expect(participant.setMicrophoneEnabled).toHaveBeenCalledTimes(1);
    expect(fixture.report).toHaveBeenCalledWith('class', 'MEDIA_CAMERA_CAPTURE_FAILED', undefined);
    // A busy camera stays wanted, so a reconnect tries it again.
    expect(snapshot).toHaveBeenLastCalledWith(expect.objectContaining({ microphoneEnabled: true, cameraEnabled: true }));
    await act(async () => fixture.room.emit(RoomEvent.Reconnected));
    await flush();
    expect(participant.setCameraEnabled).toHaveBeenCalledTimes(2);
  });

  it('turns the intent off and never re-prompts after a permission refusal', async () => {
    const { snapshot, participant } = mount();
    participant.setCameraEnabled.mockRejectedValueOnce(Object.assign(new Error('denied'), { name: 'NotAllowedError' }));
    await flush();
    expect(snapshot).toHaveBeenLastCalledWith(expect.objectContaining({ microphoneEnabled: true, cameraEnabled: false }));
    await act(async () => fixture.room.emit(RoomEvent.Reconnected));
    await flush();
    expect(participant.setCameraEnabled).toHaveBeenCalledTimes(1);
  });

  it('still enables the camera when microphone capture fails', async () => {
    const { participant } = mount();
    participant.setMicrophoneEnabled.mockRejectedValueOnce(new Error('mic blocked'));
    await flush();
    expect(participant.setCameraEnabled).toHaveBeenCalledTimes(1);
  });

  it('does not let a hanging microphone request block the camera forever', async () => {
    const { participant } = mount();
    participant.setMicrophoneEnabled.mockImplementationOnce(() => new Promise(() => undefined));
    await flush();
    expect(participant.setCameraEnabled).not.toHaveBeenCalled();
    await advance(SERIAL_STEP_TIMEOUT_MS);
    expect(participant.setCameraEnabled).toHaveBeenCalledTimes(1);
  });

  it('finishes starting devices that an interrupted initialization left out', async () => {
    fixture.room.state = ConnectionState.Connecting;
    const { participant } = mount();
    fixture.room.state = ConnectionState.Connected;
    participant.setMicrophoneEnabled.mockImplementationOnce(async () => {
      fixture.room.state = ConnectionState.Reconnecting; // the network drops during capture
      return undefined;
    });
    await act(async () => fixture.room.emit(RoomEvent.Connected));
    await flush();
    expect(participant.setCameraEnabled).not.toHaveBeenCalled();
    fixture.room.state = ConnectionState.Connected;
    await act(async () => fixture.room.emit(RoomEvent.Reconnected));
    await flush();
    expect(participant.setMicrophoneEnabled).toHaveBeenCalledTimes(2);
    expect(participant.setCameraEnabled).toHaveBeenCalledTimes(1);
  });

  it('does not open devices the user disabled before joining', async () => {
    const { participant } = mount({ ...both, cameraEnabled: false, microphoneEnabled: false });
    await flush();
    await act(async () => fixture.room.emit(RoomEvent.Reconnected));
    await advance(STALL_MS * 3);
    expect(participant.setMicrophoneEnabled).not.toHaveBeenCalled();
    expect(participant.setCameraEnabled).not.toHaveBeenCalled();
  });

  it('records a user mute as intent and never undoes it', async () => {
    const { snapshot, participant } = mount();
    await flush();
    const mic = participant.getTrackPublication(Track.Source.Microphone);
    act(() => fixture.room.mute(Track.Source.Microphone));
    mic.track.mediaStreamTrack.muted = true;
    expect(snapshot).toHaveBeenLastCalledWith(expect.objectContaining({ microphoneEnabled: false }));
    await advance(STALL_MS * 3);
    expect(mic.track.restartTrack).not.toHaveBeenCalled();
  });

  it('keeps the intent when the SDK mutes a capture that ended by itself', async () => {
    const { snapshot, participant } = mount();
    await flush();
    const cam = participant.getTrackPublication(Track.Source.Camera);
    cam.track.mediaStreamTrack.readyState = 'ended';
    act(() => { cam.track.emit(TrackEvent.Ended, cam.track); fixture.room.mute(Track.Source.Camera); });
    expect(snapshot).toHaveBeenLastCalledWith(expect.objectContaining({ cameraEnabled: true }));
  });

  it('re-acquires a microphone the browser silenced (WhatsApp/phone interruption) once visible', async () => {
    const { participant } = mount();
    await flush();
    const mic = participant.getTrackPublication(Track.Source.Microphone);
    setVisibility('hidden');
    mic.track.mediaStreamTrack.muted = true;
    mic.track.isUpstreamPaused = true;
    await advance(STALL_MS * 3);
    // No capture attempts in the background: iOS refuses them and ends the track again.
    expect(mic.track.restartTrack).not.toHaveBeenCalled();
    setVisibility('visible');
    await advance(STALL_MS + 2000);
    expect(mic.track.restartTrack).toHaveBeenCalledTimes(1);
    expect(fixture.report).toHaveBeenCalledWith('class', 'MEDIA_MIC_SILENCED', undefined);
    expect(fixture.report).toHaveBeenCalledWith('class', 'MEDIA_MIC_RECOVERED', undefined);
  });

  it('gives the SDK its own chance first and spaces repeated re-acquisitions', async () => {
    const { participant } = mount();
    await flush();
    const mic = participant.getTrackPublication(Track.Source.Microphone);
    mic.track.restartTrack.mockImplementation(async () => { /* the device stays dead */ });
    mic.track.mediaStreamTrack.readyState = 'ended';
    await advance(STALL_MS - 2500);
    expect(mic.track.restartTrack).not.toHaveBeenCalled();
    await advance(5000);
    expect(mic.track.restartTrack).toHaveBeenCalledTimes(1);
    await advance(RECOVERY_SPACING_MS - 5000);
    expect(mic.track.restartTrack).toHaveBeenCalledTimes(1);
    await advance(10000);
    expect(mic.track.restartTrack).toHaveBeenCalledTimes(2);
  });

  it('releases a device that finished opening after the room unmounted', async () => {
    let finish!: () => void;
    const participant = fixture.room.localParticipant;
    const pending = new Promise<void>(resolve => { finish = resolve; });
    let published: any;
    participant.setMicrophoneEnabled.mockImplementation(async () => {
      await pending;
      published = { source: Track.Source.Microphone, track: { stop: vi.fn(), on: vi.fn() } };
      return published;
    });
    const { view } = mount({ ...both, cameraEnabled: false });
    await flush();
    expect(participant.setMicrophoneEnabled).toHaveBeenCalledTimes(1);
    view.unmount();
    finish();
    await flush();
    expect(published.track.stop).toHaveBeenCalled();
  });
});
