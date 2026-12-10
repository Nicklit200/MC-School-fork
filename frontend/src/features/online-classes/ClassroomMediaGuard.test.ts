import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { ConnectionState, RoomEvent, Track } from 'livekit-client';
import { ClassroomMediaGuard, packetLossDelta } from './ClassroomMediaGuard';

const fixture = vi.hoisted(() => ({ room: null as any, report: vi.fn() }));
vi.mock('@livekit/components-react', () => ({ useRoomContext: () => fixture.room }));
vi.mock('../../api/onlineClasses', () => ({ onlineClassesApi: { reportDiagnostic: fixture.report } }));


describe('classroom packet-loss diagnostics', () => {
  it('reports the interval rather than lifetime counters', () => {
    expect(packetLossDelta({ lost: 10, received: 100 }, { lost: 15, received: 145 })).toEqual({ lost: 5, received: 45 });
  });
  it('ignores a new or reset counter and negligible loss', () => {
    expect(packetLossDelta(undefined, { lost: 99, received: 50 })).toBeNull();
    expect(packetLossDelta({ lost: 10, received: 100 }, { lost: 2, received: 10 })).toBeNull();
    expect(packetLossDelta({ lost: 10, received: 100 }, { lost: 11, received: 200 })).toBeNull();
  });
});

function createRoom() {
  const tracks = new Map<Track.Source, any>();
  const listeners = new Map<string, Set<(...args: any[]) => void>>();
  const makePublication = (source: Track.Source) => {
    const mediaStreamTrack = { readyState: 'live', getSettings: () => ({ deviceId: source + '-device' }) };
    return { source, isMuted: false, track: {
      mediaStreamTrack,
      restartTrack: vi.fn(async () => { mediaStreamTrack.readyState = 'live'; }),
      getRTCStatsReport: vi.fn(async () => undefined),
    }};
  };
  const participant = {
    trackPublications: tracks,
    getTrackPublication: (source: Track.Source) => tracks.get(source),
    setMicrophoneEnabled: vi.fn(async () => { const p = makePublication(Track.Source.Microphone); tracks.set(p.source, p); return p; }),
    setCameraEnabled: vi.fn(async () => { const p = makePublication(Track.Source.Camera); tracks.set(p.source, p); return p; }),
  };
  return {
    state: ConnectionState.Connected, localParticipant: participant, remoteParticipants: new Map(),
    canPlaybackAudio: true,
    on: (event: string, handler: (...args: any[]) => void) => {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event)!.add(handler);
    },
    off: (event: string, handler: (...args: any[]) => void) => { listeners.get(event)?.delete(handler); },
    emit: (event: string, ...args: any[]) => { for (const handler of listeners.get(event) ?? []) handler(...args); },
  };
}

const both = { microphoneEnabled: true, cameraEnabled: true, audioDeviceId: 'mic', videoDeviceId: 'camera' };
describe('independent media recovery', () => {
  beforeEach(() => {
    fixture.room = createRoom();
    fixture.report.mockReset().mockResolvedValue(undefined);
  });
  afterEach(() => vi.useRealTimers());
  it('keeps the working microphone when camera capture fails', async () => {
    const participant = fixture.room.localParticipant;
    participant.setCameraEnabled.mockRejectedValueOnce(new Error('camera blocked'));
    const snapshot = vi.fn();
    render(createElement(ClassroomMediaGuard, { classId: 'class', initialMedia: both, onMediaStateChanged: snapshot }));
    await waitFor(() => expect(snapshot).toHaveBeenLastCalledWith(expect.objectContaining({ microphoneEnabled: true, cameraEnabled: false })));
    expect(participant.setMicrophoneEnabled).toHaveBeenCalledTimes(1);
    expect(fixture.report).toHaveBeenCalledWith('class', 'MEDIA_CAMERA_CAPTURE_FAILED', undefined);
  });
  it('still enables the camera when microphone capture fails', async () => {
    const participant = fixture.room.localParticipant;
    participant.setMicrophoneEnabled.mockRejectedValueOnce(new Error('mic blocked'));
    const snapshot = vi.fn();
    render(createElement(ClassroomMediaGuard, { classId: 'class', initialMedia: both, onMediaStateChanged: snapshot }));
    await waitFor(() => expect(snapshot).toHaveBeenLastCalledWith(expect.objectContaining({ microphoneEnabled: false, cameraEnabled: true })));
  });
  it('restarts only an ended unmuted track and never turns a muted track back on', async () => {
    const participant = fixture.room.localParticipant;
    const snapshot = vi.fn();
    render(createElement(ClassroomMediaGuard, { classId: 'class', initialMedia: both, onMediaStateChanged: snapshot }));
    await waitFor(() => expect(snapshot).toHaveBeenCalled());
    const mic = participant.getTrackPublication(Track.Source.Microphone);
    const cam = participant.getTrackPublication(Track.Source.Camera);
    mic.track.mediaStreamTrack.readyState = 'ended';
    cam.track.mediaStreamTrack.readyState = 'ended';
    cam.isMuted = true;
    await act(async () => fixture.room.emit(RoomEvent.Reconnected));
    expect(mic.track.restartTrack).toHaveBeenCalledTimes(1);
    expect(cam.track.restartTrack).not.toHaveBeenCalled();
    expect(participant.setCameraEnabled).toHaveBeenCalledTimes(1);
    expect(fixture.report).toHaveBeenCalledWith('class', 'MEDIA_MIC_RECOVERED', undefined);
  });
  it('does not open devices the user disabled before joining', async () => {
    const snapshot = vi.fn();
    render(createElement(ClassroomMediaGuard, { classId: 'class', initialMedia: { ...both, cameraEnabled: false, microphoneEnabled: false }, onMediaStateChanged: snapshot }));
    await waitFor(() => expect(snapshot).toHaveBeenCalled());
    expect(fixture.room.localParticipant.setMicrophoneEnabled).not.toHaveBeenCalled();
    expect(fixture.room.localParticipant.setCameraEnabled).not.toHaveBeenCalled();
  });
});
