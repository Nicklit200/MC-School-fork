import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConnectionState, RoomEvent, Track, type Room } from 'livekit-client';
import { kolinApi } from '../../api/kolin';
import { acquirePrivateDictation, beginClassroomMicrophoneOperation, privateDictationActive } from './privateDictationGate';
import { usePrivateKolinDictation } from './usePrivateKolinDictation';

vi.mock('../../api/kolin', () => ({ kolinApi: { transcribe: vi.fn() } }));

class FakeRecorder {
  static isTypeSupported = () => true;
  static latest: FakeRecorder;
  mimeType = 'audio/webm';
  state = 'inactive';
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor() { FakeRecorder.latest = this; }
  start() { this.state = 'recording'; }
  stop() {
    this.state = 'inactive';
    queueMicrotask(() => {
      this.ondataavailable?.({ data: new Blob(['voice'], { type: this.mimeType }) });
      this.onstop?.();
    });
  }
}

function fixture(micOn = true) {
  const events = new Map<string, Set<(...args: any[]) => void>>();
  const privateTrack = { readyState: 'live', stop: vi.fn() };
  const stream = { getTracks: () => [privateTrack], getAudioTracks: () => [privateTrack] } as unknown as MediaStream;
  const publications = new Map<string, any>();
  const microphone = () => ({ kind: Track.Kind.Audio, source: Track.Source.Microphone,
    isMuted: false, track: { mediaStreamTrack: { enabled: true, getSettings: () => ({ deviceId: 'mic' }) } } });
  if (micOn) publications.set('mic', microphone());
  const participant = {
    trackPublications: publications,
    getTrackPublication: () => publications.get('mic'),
    setMicrophoneEnabled: vi.fn(async (enabled: boolean) => {
      if (enabled) publications.set('mic', microphone());
      else if (publications.has('mic')) publications.get('mic').isMuted = true;
      return publications.get('mic');
    }),
    unpublishTrack: vi.fn(async () => { publications.delete('mic'); }),
  };
  const raw = {
    state: ConnectionState.Connected,
    localParticipant: participant,
    on: (event: string, handler: (...args: any[]) => void) => {
      if (!events.has(event)) events.set(event, new Set());
      events.get(event)!.add(handler);
    },
    off: (event: string, handler: (...args: any[]) => void) => events.get(event)?.delete(handler),
  };
  const room = raw as unknown as Room;
  const emit = (event: string, ...args: any[]) => events.get(event)?.forEach(fn => fn(...args));
  const capture = vi.fn(async () => {
    expect(publications.size).toBe(0);
    expect(privateDictationActive(room)).toBe(true);
    return stream;
  });
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: capture } });
  return { room, participant, publications, capture, privateTrack, emit, stream, raw };
}

const originalDevices = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices');
beforeEach(() => {
  vi.stubGlobal('MediaRecorder', FakeRecorder);
  vi.mocked(kolinApi.transcribe).mockReset().mockResolvedValue('Создай пять задач');
});
afterEach(() => {
  vi.unstubAllGlobals();
  if (originalDevices) Object.defineProperty(navigator, 'mediaDevices', originalDevices);
  else Reflect.deleteProperty(navigator, 'mediaDevices');
});

describe('private Kolyn microphone', () => {
  it('unpublishes classroom audio before private capture, restores it after stop and returns only text', async () => {
    const f = fixture();
    const text = vi.fn();
    const { result } = renderHook(() => usePrivateKolinDictation(f.room, 'lesson', true, text));
    let flight!: Promise<void>;
    act(() => { flight = result.current.start(); });
    await waitFor(() => expect(result.current.phase).toBe('recording'));
    expect(f.participant.setMicrophoneEnabled).toHaveBeenNthCalledWith(1, false);
    expect(f.participant.unpublishTrack).toHaveBeenCalledOnce();
    expect(kolinApi.transcribe).not.toHaveBeenCalled();
    expect(beginClassroomMicrophoneOperation(f.room)).toBeNull();
    await act(async () => { result.current.stop(); await flight; });
    expect(f.privateTrack.stop).toHaveBeenCalled();
    expect(f.participant.setMicrophoneEnabled).toHaveBeenNthCalledWith(2, true, { deviceId: 'mic' });
    expect(f.privateTrack.stop.mock.invocationCallOrder[0]).toBeLessThan(f.participant.setMicrophoneEnabled.mock.invocationCallOrder[1]);
    expect(kolinApi.transcribe).toHaveBeenCalledWith('lesson', expect.any(File));
    expect(text).toHaveBeenCalledWith('Создай пять задач');
    expect(result.current.phase).toBe('idle');
    expect(privateDictationActive(f.room)).toBe(false);
  });

  it('leaves a previously muted microphone muted after cancellation', async () => {
    const f = fixture();
    f.publications.get('mic').isMuted = true;
    const { result } = renderHook(() => usePrivateKolinDictation(f.room, 'lesson', true, vi.fn()));
    let flight!: Promise<void>;
    act(() => { flight = result.current.start(); });
    await waitFor(() => expect(result.current.phase).toBe('recording'));
    await act(async () => { result.current.cancel(); await flight; });
    expect(f.participant.setMicrophoneEnabled).toHaveBeenCalledExactlyOnceWith(false);
    expect(kolinApi.transcribe).not.toHaveBeenCalled();
    expect(f.privateTrack.stop).toHaveBeenCalled();
  });

  it('does not capture anything if the microphone cannot be unpublished', async () => {
    const f = fixture();
    f.participant.unpublishTrack.mockRejectedValueOnce(new Error('failed'));
    const { result } = renderHook(() => usePrivateKolinDictation(f.room, 'lesson', true, vi.fn()));
    await act(async () => { await result.current.start(); });
    expect(f.capture).not.toHaveBeenCalled();
    expect(kolinApi.transcribe).not.toHaveBeenCalled();
    expect(result.current.error).toBe('privacy');
    expect(privateDictationActive(f.room)).toBe(false);
  });

  it('rejects screen sharing and active classroom recovery', async () => {
    const f = fixture();
    const { result } = renderHook(() => usePrivateKolinDictation(f.room, 'lesson', true, vi.fn()));
    f.publications.set('share', { source: Track.Source.ScreenShare, kind: Track.Kind.Video });
    await act(async () => { await result.current.start(); });
    expect(result.current.error).toBe('sharing');
    f.publications.delete('share');
    const release = beginClassroomMicrophoneOperation(f.room)!;
    await act(async () => { await result.current.start(); });
    expect(result.current.error).toBe('busy');
    expect(f.capture).not.toHaveBeenCalled();
    release();
  });

  it('discards the recording on an unexpected audio publication', async () => {
    const f = fixture();
    const text = vi.fn();
    const { result } = renderHook(() => usePrivateKolinDictation(f.room, 'lesson', true, text));
    let flight!: Promise<void>;
    act(() => { flight = result.current.start(); });
    await waitFor(() => expect(result.current.phase).toBe('recording'));
    const unexpected = { kind: Track.Kind.Audio, source: Track.Source.Microphone,
      track: { mediaStreamTrack: { enabled: true } } };
    await act(async () => { f.emit(RoomEvent.LocalTrackPublished, unexpected, f.participant); await flight; });
    expect(unexpected.track.mediaStreamTrack.enabled).toBe(false);
    expect(f.privateTrack.stop).toHaveBeenCalled();
    expect(kolinApi.transcribe).not.toHaveBeenCalled();
    expect(text).not.toHaveBeenCalled();
    expect(f.participant.setMicrophoneEnabled).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('stops a late microphone stream if the panel is closed during a permission prompt', async () => {
    const f = fixture();
    let grant!: (stream: MediaStream) => void;
    f.capture.mockImplementationOnce(() => new Promise<MediaStream>(resolve => { grant = resolve; }));
    const text = vi.fn();
    const { result, rerender } = renderHook(({ enabled }) =>
      usePrivateKolinDictation(f.room, 'lesson', enabled, text), { initialProps: { enabled: true } });
    let flight!: Promise<void>;
    act(() => { flight = result.current.start(); });
    await waitFor(() => expect(f.capture).toHaveBeenCalledOnce());
    rerender({ enabled: false });
    await act(async () => { await flight; });
    await act(async () => { grant(f.stream); await Promise.resolve(); });
    expect(f.privateTrack.stop).toHaveBeenCalled();
    expect(kolinApi.transcribe).not.toHaveBeenCalled();
    expect(text).not.toHaveBeenCalled();
    expect(privateDictationActive(f.room)).toBe(false);
  });

  it('restores classroom microphone if private capture permission is refused', async () => {
    const f = fixture();
    f.capture.mockRejectedValueOnce(new DOMException('Denied', 'NotAllowedError'));
    const { result } = renderHook(() => usePrivateKolinDictation(f.room, 'lesson', true, vi.fn()));
    await act(async () => { await result.current.start(); });
    expect(result.current.error).toBe('capture');
    expect(f.participant.setMicrophoneEnabled).toHaveBeenNthCalledWith(2, true, { deviceId: 'mic' });
    expect(kolinApi.transcribe).not.toHaveBeenCalled();
    expect(privateDictationActive(f.room)).toBe(false);
  });

  it('cancels private capture on reconnect without sending its recording', async () => {
    const f = fixture();
    const { result } = renderHook(() => usePrivateKolinDictation(f.room, 'lesson', true, vi.fn()));
    let flight!: Promise<void>;
    act(() => { flight = result.current.start(); });
    await waitFor(() => expect(result.current.phase).toBe('recording'));
    await act(async () => { f.emit(RoomEvent.Reconnecting); await flight; });
    expect(f.privateTrack.stop).toHaveBeenCalled();
    expect(kolinApi.transcribe).not.toHaveBeenCalled();
    expect(f.participant.setMicrophoneEnabled).toHaveBeenCalledExactlyOnceWith(false);
    expect(privateDictationActive(f.room)).toBe(false);
  });

  it('locks acquisition and releases idempotently', () => {
    const f = fixture(false);
    const release = acquirePrivateDictation(f.room)!;
    expect(acquirePrivateDictation(f.room)).toBeNull();
    expect(beginClassroomMicrophoneOperation(f.room)).toBeNull();
    release(); release();
    const releaseMedia = beginClassroomMicrophoneOperation(f.room)!;
    expect(acquirePrivateDictation(f.room)).toBeNull();
    releaseMedia();
    acquirePrivateDictation(f.room)!();
  });
});
