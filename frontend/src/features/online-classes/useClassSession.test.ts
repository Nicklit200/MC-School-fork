import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from '../../api/client';
import { onlineClassesApi, type OnlineClass, type OnlineClassConnection } from '../../api/onlineClasses';
import { useClassSession } from './useClassSession';

vi.mock('../../api/onlineClasses', async () => {
  const actual = await vi.importActual<typeof import('../../api/onlineClasses')>(
    '../../api/onlineClasses',
  );
  return {
    ...actual,
    onlineClassesApi: {
      get: vi.fn(),
      connect: vi.fn(),
      knock: vi.fn(),
      leave: vi.fn(),
    },
  };
});

const api = vi.mocked(onlineClassesApi);

const sampleClass: OnlineClass = {
  id: 'class-1',
  eventId: 'event-1',
  bindingKey: 'binding-1',
  title: 'Maths',
  scheduledStartAt: '2026-09-18T10:00:00Z',
  scheduledEndAt: '2026-09-18T11:00:00Z',
  studentId: 'student-1',
  groupId: null,
  status: 'LIVE',
  waitingRoomEnabled: true,
  studentScreenShareEnabled: false,
  recordingState: 'INACTIVE',
  transcriptionState: 'INACTIVE',
  actualStartAt: null,
  actualEndAt: null,
  viewerIsHost: false,
  recordingAvailable: false,
  transcriptionAvailable: false,
  joinWindowOpen: true,
};

const sampleConnection: OnlineClassConnection = {
  serverUrl: 'wss://test.invalid',
  token: 'issued-token',
  identity: 'student-1|tab-1',
  roomName: 'mcs-class-1',
  expiresAt: '2026-09-18T10:10:00Z',
  host: false,
  recordingActive: false,
  transcriptionActive: false,
};

describe('useClassSession', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockResolvedValue(sampleClass);
    api.connect.mockResolvedValue(sampleConnection);
    api.leave.mockResolvedValue(undefined);
    api.knock.mockResolvedValue({} as never);
  });

  it('lets a slow status response finish across several poll intervals', async () => {
    vi.useFakeTimers();
    try {
      let resolve!: (value: OnlineClass) => void;
      api.get.mockReturnValueOnce(new Promise(done => { resolve = done; }));
      const { result } = renderHook(() => useClassSession('class-1'));
      await act(async () => { await vi.advanceTimersByTimeAsync(6100); });
      expect(api.get).toHaveBeenCalledTimes(1);
      await act(async () => { resolve(sampleClass); });
      expect(result.current.phase).toBe('ready');
    } finally { vi.useRealTimers(); }
  });

  it('recovers the entry screen after an offline initial load', async () => {
    api.get.mockRejectedValueOnce(new TypeError('network'));
    const { result } = renderHook(() => useClassSession('class-1'));
    await waitFor(() => expect(result.current.phase).toBe('failed'));
    await act(async () => { await result.current.reload(); });
    expect(result.current.phase).toBe('ready');
    expect(result.current.errorMessage).toBeNull();
  });

  it('does not let a failed background poll cancel fresh-token recovery', async () => {
    const { result } = renderHook(() => useClassSession('class-1'));
    await waitFor(() => expect(result.current.phase).toBe('ready'));
    await act(async () => { await result.current.requestConnection(); });
    act(() => result.current.transportDisconnected());
    api.get.mockRejectedValueOnce(new TypeError('offline'));
    await act(async () => { await result.current.reload(); });
    expect(result.current.phase).toBe('disconnected');
  });

  it('loads the class and becomes ready', async () => {
    const { result } = renderHook(() => useClassSession('class-1'));

    await waitFor(() => expect(result.current.phase).toBe('ready'));
    expect(result.current.onlineClass?.title).toBe('Maths');
    expect(result.current.connection).toBeNull();
  });

  it('acquires a connection on request', async () => {
    const { result } = renderHook(() => useClassSession('class-1'));
    await waitFor(() => expect(result.current.phase).toBe('ready'));

    await act(async () => {
      await result.current.requestConnection();
    });

    expect(result.current.phase).toBe('connected');
    expect(result.current.connection?.token).toBe('issued-token');
  });

  it('uses the token response to reset stale active media features before re-entering the same lesson', async () => {
    api.get.mockResolvedValue({ ...sampleClass, mediaState: 'IDLE', viewerIsHost: true,
      transcriptionState: 'ACTIVE', recordingState: 'ACTIVE' });
    api.connect.mockResolvedValue({ ...sampleConnection, host: true });
    const { result } = renderHook(() => useClassSession('class-1'));
    await waitFor(() => expect(result.current.phase).toBe('ready'));
    expect(result.current.onlineClass?.transcriptionState).toBe('ACTIVE');
    await act(async () => { await result.current.requestConnection(); });
    expect(result.current.onlineClass).toMatchObject({ id: 'class-1', status: 'LIVE',
      transcriptionState: 'INACTIVE', recordingState: 'INACTIVE' });
    expect(result.current.phase).toBe('connected');
    expect(api.connect).toHaveBeenCalledExactlyOnceWith('class-1');
  });

  it('preserves active media features reported by the fresh connection response', async () => {
    api.connect.mockResolvedValue({ ...sampleConnection, recordingActive: true, transcriptionActive: true });
    const { result } = renderHook(() => useClassSession('class-1'));
    await waitFor(() => expect(result.current.phase).toBe('ready'));
    await act(async () => { await result.current.requestConnection(); });
    expect(result.current.onlineClass).toMatchObject({ recordingState: 'ACTIVE', transcriptionState: 'ACTIVE' });
  });

  it('ignores an older in-flight class refresh after receiving fresh connection feature flags', async () => {
    let resolve!: (room: OnlineClass) => void;
    const { result } = renderHook(() => useClassSession('class-1'));
    await waitFor(() => expect(result.current.phase).toBe('ready'));
    api.get.mockReturnValueOnce(new Promise(done => { resolve = done; }));
    let pending!: Promise<void>;
    act(() => { pending = result.current.reload(); });
    await act(async () => { await result.current.requestConnection(); });
    await act(async () => {
      resolve({ ...sampleClass, recordingState: 'ACTIVE', transcriptionState: 'ACTIVE' });
      await pending;
    });
    expect(result.current.onlineClass).toMatchObject({ recordingState: 'INACTIVE', transcriptionState: 'INACTIVE' });
    expect(result.current.phase).toBe('connected');
  });

  it('keeps the calendar lesson available after LiveKit drops the connection', async () => {
    const { result } = renderHook(() => useClassSession('class-1'));
    await waitFor(() => expect(result.current.phase).toBe('ready'));
    await act(async () => {
      await result.current.requestConnection();
    });
    expect(result.current.connection).not.toBeNull();

    act(() => result.current.transportDisconnected());

    expect(result.current.phase).toBe('disconnected');
    expect(result.current.connection).toBeNull();
    // An involuntary network drop is not a deliberate leave.
    expect(api.leave).not.toHaveBeenCalled();
    expect(result.current.onlineClass?.id).toBe('class-1');

    await act(async () => {
      await result.current.requestConnection();
    });
    expect(result.current.phase).toBe('connected');
    expect(api.connect).toHaveBeenCalledTimes(2);
  });

  it('drops only the removed pupil even when the media provider never disconnects', async () => {
    const { result } = renderHook(() => useClassSession('class-1'));
    await waitFor(() => expect(result.current.phase).toBe('ready'));
    await act(async () => { await result.current.requestConnection(); });
    expect(result.current.connection?.token).toBe('issued-token');
    api.get.mockResolvedValue({ ...sampleClass, status: 'LIVE', entryState: 'CLOSED',
      joinWindowOpen: false, viewerAdmissionState: 'REMOVED' });
    await act(async () => { await result.current.reload(); });
    expect(result.current.onlineClass?.status).toBe('LIVE');
    expect(result.current.phase).toBe('removed');
    expect(result.current.connection).toBeNull();
    // A late media event, a stale status response, or a reconnect action
    // must not recreate the removed pupil's connection.
    act(() => result.current.transportDisconnected());
    api.get.mockResolvedValue(sampleClass);
    await act(async () => { await result.current.reload(); await result.current.requestConnection(); });
    expect(result.current.phase).toBe('removed');
    expect(api.connect).toHaveBeenCalledTimes(1);
    expect(api.leave).not.toHaveBeenCalled();
  });

  it('rejects a fresh connection token already in flight when the pupil is removed', async () => {
    let resolve!: (connection: OnlineClassConnection) => void;
    api.connect.mockReturnValueOnce(new Promise(done => { resolve = done; }));
    const { result } = renderHook(() => useClassSession('class-1'));
    await waitFor(() => expect(result.current.phase).toBe('ready'));
    let pending!: Promise<void>;
    act(() => { pending = result.current.requestConnection(); });
    api.get.mockResolvedValue({ ...sampleClass, viewerAdmissionState: 'REMOVED' });
    await act(async () => { await result.current.reload(); });
    await act(async () => { resolve(sampleConnection); await pending; });
    expect(result.current.connection).toBeNull();
    expect(result.current.phase).toBe('removed');
  });

  it('treats a removed response to a connection request as terminal, not a network drop', async () => {
    api.connect.mockRejectedValueOnce(new ApiRequestError(409, 'CONFLICT', 'You have been removed from this class'));
    const { result } = renderHook(() => useClassSession('class-1'));
    await waitFor(() => expect(result.current.phase).toBe('ready'));
    await act(async () => { await result.current.requestConnection(); });
    expect(result.current.phase).toBe('removed');
    await act(async () => { await result.current.requestConnection(); });
    expect(api.connect).toHaveBeenCalledTimes(1);
  });

  it('keeps an admitted classmate connected while the same lesson is live', async () => {
    const { result } = renderHook(() => useClassSession('class-1'));
    await waitFor(() => expect(result.current.phase).toBe('ready'));
    await act(async () => { await result.current.requestConnection(); });
    api.get.mockResolvedValue({ ...sampleClass, viewerAdmissionState: 'ADMITTED', status: 'LIVE' });
    await act(async () => { await result.current.reload(); });
    expect(result.current.phase).toBe('connected');
    expect(result.current.connection?.token).toBe('issued-token');
  });

  it('drops an active connection when the server reports End for everyone', async () => {
    const { result } = renderHook(() => useClassSession('class-1'));
    await waitFor(() => expect(result.current.phase).toBe('ready'));
    await act(async () => { await result.current.requestConnection(); });
    api.get.mockResolvedValue({ ...sampleClass, status: 'ENDED', joinWindowOpen: false });
    await act(async () => { await result.current.reload(); });
    expect(result.current.connection).toBeNull();
    expect(result.current.phase).toBe('notOpen');
    await act(async () => { await result.current.requestConnection(); });
    expect(api.connect).toHaveBeenCalledTimes(1);
  });

  it.each([
    [403, 'FORBIDDEN', 'Forbidden'],
    [404, 'NOT_FOUND', 'Application not found'],
    [409, 'CONFLICT', 'Online classes are not configured'],
    [502, 'BAD_GATEWAY', 'Bad gateway'],
  ])('keeps the live media session when a status poll fails with %s', async (status, code, message) => {
    const { result } = renderHook(() => useClassSession('class-1'));
    await waitFor(() => expect(result.current.phase).toBe('ready'));
    await act(async () => { await result.current.requestConnection(); });
    api.get.mockRejectedValueOnce(new ApiRequestError(status, code, message));
    await act(async () => { await result.current.reload(); });
    // A transient status failure must never tear down LiveKit (the page renders the
    // denied/unavailable screen instead of the room for those phases).
    expect(result.current.phase).toBe('connected');
    expect(result.current.connection?.token).toBe('issued-token');
    api.get.mockResolvedValue(sampleClass);
    await act(async () => { await result.current.reload(); });
    expect(result.current.phase).toBe('connected');
  });

  it('does not disconnect an ongoing lesson just because the entry day closed', async () => {
    const { result } = renderHook(() => useClassSession('class-1'));
    await waitFor(() => expect(result.current.phase).toBe('ready'));
    await act(async () => { await result.current.requestConnection(); });
    api.get.mockResolvedValue({ ...sampleClass, joinWindowOpen: false, entryState: 'DAY_CLOSED' });
    await act(async () => { await result.current.reload(); });
    expect(result.current.connection?.token).toBe('issued-token');
    expect(result.current.phase).toBe('connected');
  });

  it('ignores a token response that arrives after the lesson was ended', async () => {
    let resolve!: (connection: OnlineClassConnection) => void;
    api.connect.mockReturnValue(new Promise(done => { resolve = done; }));
    const { result } = renderHook(() => useClassSession('class-1'));
    await waitFor(() => expect(result.current.phase).toBe('ready'));
    let pending!: Promise<void>;
    act(() => { pending = result.current.requestConnection(); });
    api.get.mockResolvedValue({ ...sampleClass, status: 'ENDED' });
    await act(async () => { await result.current.reload(); });
    await act(async () => { resolve(sampleConnection); await pending; });
    expect(result.current.connection).toBeNull();
    expect(result.current.phase).toBe('notOpen');
  });

  it('does not fire a duplicate connection request', async () => {
    const { result } = renderHook(() => useClassSession('class-1'));
    await waitFor(() => expect(result.current.phase).toBe('ready'));

    await act(async () => {
      // A double-clicked join button must still mint only one token.
      await Promise.all([result.current.requestConnection(), result.current.requestConnection()]);
    });

    expect(api.connect).toHaveBeenCalledTimes(1);
  });

  it('shows the waiting state when the teacher has not admitted yet', async () => {
    api.connect.mockRejectedValue(
      new ApiRequestError(409, 'CONFLICT', 'Waiting for the teacher to admit you'),
    );
    const { result } = renderHook(() => useClassSession('class-1'));
    await waitFor(() => expect(result.current.phase).toBe('ready'));

    await act(async () => {
      await result.current.requestConnection();
    });

    expect(result.current.phase).toBe('waiting');
  });

  describe('waiting room', () => {
    const waiting = () => new ApiRequestError(409, 'CONFLICT', 'Waiting for the teacher to admit you');

    afterEach(() => vi.useRealTimers());

    it('waits for teacher entry and reconnects to the same classroom without repeated knocks', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      api.get.mockResolvedValue({ ...sampleClass, mediaState: 'IDLE' });
      api.connect.mockRejectedValueOnce(new ApiRequestError(409, 'CONFLICT',
        'Waiting for the teacher to enter the classroom'));
      const { result } = renderHook(() => useClassSession('class-1'));
      await waitFor(() => expect(result.current.phase).toBe('ready'));
      await act(async () => { await result.current.requestConnection(); });
      expect(result.current.phase).toBe('waiting');
      expect(api.knock).toHaveBeenCalledExactlyOnceWith('class-1');
      await act(async () => { await vi.advanceTimersByTimeAsync(2100); });
      expect(result.current.phase).toBe('connected');
      expect(result.current.onlineClass?.id).toBe('class-1');
      expect(result.current.errorMessage).toBeNull();
      expect(api.connect).toHaveBeenNthCalledWith(2, 'class-1');
      expect(api.knock).toHaveBeenCalledOnce();
    });

    it('knocks once, so the teacher sees the student, and keeps asking until admitted', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      api.connect.mockRejectedValueOnce(waiting()).mockRejectedValueOnce(waiting());
      const { result } = renderHook(() => useClassSession('class-1'));
      await waitFor(() => expect(result.current.phase).toBe('ready'));

      await act(async () => {
        await result.current.requestConnection();
      });
      expect(result.current.phase).toBe('waiting');
      expect(api.knock).toHaveBeenCalledTimes(1);

      // Still not admitted: asks again, but does not knock again.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2100);
      });
      expect(api.connect).toHaveBeenCalledTimes(2);
      expect(result.current.phase).toBe('waiting');
      expect(api.knock).toHaveBeenCalledTimes(1);

      // The teacher admits: the next check gets the token and the room opens.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2100);
      });
      expect(result.current.phase).toBe('connected');
      expect(result.current.connection?.token).toBe('issued-token');
    });

    it('stops asking once the student leaves', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      api.connect.mockRejectedValue(waiting());
      const { result } = renderHook(() => useClassSession('class-1'));
      await waitFor(() => expect(result.current.phase).toBe('ready'));
      await act(async () => {
        await result.current.requestConnection();
      });
      act(() => result.current.release());
      const calls = api.connect.mock.calls.length;
      await act(async () => {
        await vi.advanceTimersByTimeAsync(6000);
      });
      expect(api.connect).toHaveBeenCalledTimes(calls);
    });

    it('stops asking when the page goes away', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      api.connect.mockRejectedValue(waiting());
      const { result, unmount } = renderHook(() => useClassSession('class-1'));
      await waitFor(() => expect(result.current.phase).toBe('ready'));
      await act(async () => {
        await result.current.requestConnection();
      });
      unmount();
      const calls = api.connect.mock.calls.length;
      await vi.advanceTimersByTimeAsync(6000);
      expect(api.connect).toHaveBeenCalledTimes(calls);
    });

    it('stops waiting when the teacher declines', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      api.connect
        .mockRejectedValueOnce(waiting())
        .mockRejectedValue(new ApiRequestError(409, 'CONFLICT', 'The teacher declined your request to join'));
      const { result } = renderHook(() => useClassSession('class-1'));
      await waitFor(() => expect(result.current.phase).toBe('ready'));
      await act(async () => {
        await result.current.requestConnection();
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2100);
      });
      expect(result.current.phase).toBe('denied');
      const calls = api.connect.mock.calls.length;
      await act(async () => {
        await vi.advanceTimersByTimeAsync(6000);
      });
      expect(api.connect).toHaveBeenCalledTimes(calls);
    });

    it('does not knock for a student who is simply refused for another reason', async () => {
      api.connect.mockRejectedValue(new ApiRequestError(409, 'CONFLICT', 'This class is not open'));
      const { result } = renderHook(() => useClassSession('class-1'));
      await waitFor(() => expect(result.current.phase).toBe('ready'));
      await act(async () => {
        await result.current.requestConnection();
      });
      expect(api.knock).not.toHaveBeenCalled();
    });
  });

  it('shows the unavailable state when the server is not configured', async () => {
    api.connect.mockRejectedValue(
      new ApiRequestError(409, 'CONFLICT', 'Online classes are not available on this server'),
    );
    const { result } = renderHook(() => useClassSession('class-1'));
    await waitFor(() => expect(result.current.phase).toBe('ready'));

    await act(async () => {
      await result.current.requestConnection();
    });

    expect(result.current.phase).toBe('unavailable');
  });

  it('shows notOpen when the class has not started', async () => {
    api.connect.mockRejectedValue(new ApiRequestError(409, 'CONFLICT', 'This class is not open'));
    const { result } = renderHook(() => useClassSession('class-1'));
    await waitFor(() => expect(result.current.phase).toBe('ready'));

    await act(async () => {
      await result.current.requestConnection();
    });

    expect(result.current.phase).toBe('notOpen');
  });

  it('treats a 404 as denied without revealing whether the class exists', async () => {
    api.get.mockRejectedValue(new ApiRequestError(404, 'NOT_FOUND', 'Online class not found'));
    const { result } = renderHook(() => useClassSession('class-1'));

    await waitFor(() => expect(result.current.phase).toBe('denied'));
    // The message is dropped so the UI cannot leak the server's wording.
    expect(result.current.errorMessage).toBeNull();
  });

  it('releases the token on leave and re-enters the same durable lesson', async () => {
    api.get.mockResolvedValue({ ...sampleClass, viewerIsHost: true });
    api.connect.mockResolvedValue({ ...sampleConnection, host: true });
    const { result } = renderHook(() => useClassSession('class-1'));
    await waitFor(() => expect(result.current.phase).toBe('ready'));
    await act(async () => {
      await result.current.requestConnection();
    });

    act(() => {
      result.current.release();
    });

    expect(result.current.connection).toBeNull();
    expect(result.current.phase).toBe('ready');
    expect(api.leave).toHaveBeenCalledWith('class-1');
    expect(result.current.onlineClass).toMatchObject({ id: 'class-1', eventId: 'event-1', status: 'LIVE', actualEndAt: null });
    await act(async () => { await result.current.requestConnection(); });
    expect(result.current.phase).toBe('connected');
    expect(api.connect).toHaveBeenNthCalledWith(2, 'class-1');
    expect(api.leave).toHaveBeenCalledOnce();
  });

  it('survives a failed leave call', async () => {
    api.leave.mockRejectedValue(new ApiRequestError(500, 'UNKNOWN', 'boom'));
    const { result } = renderHook(() => useClassSession('class-1'));
    await waitFor(() => expect(result.current.phase).toBe('ready'));
    await act(async () => {
      await result.current.requestConnection();
    });

    act(() => {
      result.current.release();
    });

    expect(result.current.connection).toBeNull();
  });
});
