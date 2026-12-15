import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useSyncExternalStore } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../i18n/I18nContext';
import { rememberPupilConnection } from '../../features/online-classes/pupilReload';
import { OnlineClassPage } from './OnlineClassPage';

type RoomProps = { onConnectionLost: (reason?: string, everConnected?: boolean) => void };
const room: { props: RoomProps | null } = { props: null };

const store = (() => {
  let state: { status: string; viewerIsHost: boolean; connected: boolean; ready?: boolean; viewerAdmissionState?: 'ADMITTED' | 'REMOVED' } = { status: 'LIVE', viewerIsHost: false, connected: true };
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set: (patch: Partial<typeof state>) => { state = { ...state, ...patch }; listeners.forEach(listener => listener()); },
    subscribe: (listener: () => void) => { listeners.add(listener); return () => listeners.delete(listener); },
  };
})();
const requestConnection = vi.fn();
const reload = vi.fn(async () => store.set({ status: 'ENDED' }));

vi.mock('../../features/online-classes/useClassSession', () => ({
  useClassSession: () => {
    const state = useSyncExternalStore(store.subscribe, store.get);
    return {
      phase: state.connected ? 'connected' : state.ready ? 'ready' : 'disconnected',
      onlineClass: {
        id: 'c1', eventId: 'e1', title: 'Математика', status: state.status, viewerIsHost: state.viewerIsHost, viewerAdmissionState: state.viewerAdmissionState,
        scheduledStartAt: '2026-12-06T10:00:00Z', scheduledEndAt: '2026-12-06T11:00:00Z', serverNow: '2026-12-06T10:30:00Z',
        studentId: 's1', groupId: null, joinWindowOpen: true, recordingState: 'INACTIVE', transcriptionState: 'INACTIVE',
      },
      connection: state.connected ? { host: state.viewerIsHost } : null,
      reload,
      release: vi.fn(),
      transportDisconnected: vi.fn(() => store.set({ connected: false })),
      requestConnection,
    };
  },
}));
vi.mock('../../features/online-classes/OnlineClassRoom', () => ({
  OnlineClassRoom: (props: RoomProps) => { room.props = props; return <div>classroom</div>; },
}));
vi.mock('../../features/online-classes/LessonEntryAction', () => ({ LessonEntryAction: () => null }));
vi.mock('../../features/online-classes/useLessonEntryClock', () => ({ useLessonEntryClock: () => new Date('2026-12-06T10:30:00Z') }));
vi.mock('../../auth/AuthContext', () => ({ useAuth: () => ({ user: { id: 's1', role: 'STUDENT' } }) }));

function mount() {
  return render(<I18nProvider><MemoryRouter initialEntries={['/online-classes/c1']}>
    <Routes>
      <Route path="/online-classes/:classId" element={<OnlineClassPage />} />
      <Route path="/" element={<p>home</p>} />
    </Routes>
  </MemoryRouter></I18nProvider>);
}

describe('OnlineClassPage when the teacher ends the lesson', () => {
  beforeEach(() => {
    localStorage.setItem('language', 'RU');
    sessionStorage.clear();
    store.set({ status: 'LIVE', viewerIsHost: false, connected: true, ready: false, viewerAdmissionState: 'ADMITTED' });
    reload.mockClear();
    requestConnection.mockClear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it('resumes a previously connected pupil once after browser reload', () => {
    vi.stubGlobal('performance', { now: () => 0, getEntriesByType: () => [{ type: 'reload' }] });
    rememberPupilConnection('s1', 'c1');
    store.set({ connected: false, ready: true });
    const first = mount();
    expect(requestConnection).toHaveBeenCalledOnce();
    first.unmount();
    mount();
    expect(requestConnection).toHaveBeenCalledOnce();
  });

  it('does not resume another pupil or a pupil removed by the teacher', () => {
    vi.stubGlobal('performance', { now: () => 0, getEntriesByType: () => [{ type: 'reload' }] });
    rememberPupilConnection('another-pupil', 'c1');
    store.set({ connected: false, ready: true });
    const first = mount();
    expect(requestConnection).not.toHaveBeenCalled();
    first.unmount();

    rememberPupilConnection('s1', 'c1');
    store.set({ viewerAdmissionState: 'REMOVED' });
    mount();
    expect(requestConnection).not.toHaveBeenCalled();
  });

  it('does not join on an ordinary navigation even when a prior marker exists', () => {
    vi.stubGlobal('performance', { now: () => 0, getEntriesByType: () => [{ type: 'navigate' }] });
    rememberPupilConnection('s1', 'c1');
    store.set({ connected: false, ready: true });
    mount();
    expect(requestConnection).not.toHaveBeenCalled();
  });

  it('waits for network recovery without spending retries offline or joining twice', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    reload.mockImplementationOnce(async () => {});
    mount();
    await act(async () => room.props!.onConnectionLost('0', true));
    await act(async () => { vi.advanceTimersByTime(15000); });
    expect(requestConnection).not.toHaveBeenCalled();
    online.mockReturnValue(true);
    await act(async () => {
      window.dispatchEvent(new Event('online'));
      window.dispatchEvent(new Event('online'));
      vi.advanceTimersByTime(3000);
    });
    expect(requestConnection).toHaveBeenCalledOnce();
  });

  it('closes the pupil screen on the server removal status even without a media event', async () => {
    mount();
    expect(screen.getByText('classroom')).toBeInTheDocument();
    await act(async () => store.set({ viewerAdmissionState: 'REMOVED' }));
    expect(screen.queryByText('classroom')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Учитель отключил тебя от урока.');
    await act(async () => { vi.advanceTimersByTime(2000); });
    expect(screen.getByText('home')).toBeInTheDocument();
    expect(requestConnection).not.toHaveBeenCalled();
  });

  it('does not rejoin after participant removal', async () => {
    reload.mockImplementationOnce(async () => {});
    mount();
    await act(async () => room.props!.onConnectionLost('4', true));
    expect(screen.getByRole('status')).toHaveTextContent('Учитель отключил тебя от урока.');
    await act(async () => { window.dispatchEvent(new Event('online')); vi.advanceTimersByTime(12000); });
    expect(requestConnection).not.toHaveBeenCalled();
    expect(screen.getByText('home')).toBeInTheDocument();
  });

  it('shows a pupil "lesson ended" instead of "connection lost", then returns home', async () => {
    mount();
    expect(screen.getByText('classroom')).toBeInTheDocument();
    // LiveKit reports ROOM_DELETED when the server closes the room for everyone.
    await act(async () => room.props!.onConnectionLost('5', true));
    expect(reload).toHaveBeenCalledOnce();
    expect(screen.getByRole('status')).toHaveTextContent('Урок завершён.');
    expect(screen.queryByText('home')).not.toBeInTheDocument();
    await act(async () => { vi.advanceTimersByTime(4000); });
    expect(screen.getByText('home')).toBeInTheDocument();
  });
});
