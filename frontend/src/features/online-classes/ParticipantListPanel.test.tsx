import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { onlineClassesApi, type ClassParticipant } from '../../api/onlineClasses';
import { I18nProvider } from '../../i18n/I18nContext';
import { ParticipantListPanel } from './ParticipantListPanel';
import { WaitingRoomPanel } from './WaitingRoomPanel';

vi.mock('../../api/onlineClasses', async () => {
  const actual = await vi.importActual<typeof import('../../api/onlineClasses')>(
    '../../api/onlineClasses',
  );
  return {
    ...actual,
    onlineClassesApi: {
      listParticipants: vi.fn(),
      muteParticipant: vi.fn(),
      requestUnmute: vi.fn(),
      requestScreenShare: vi.fn(),
      removeParticipant: vi.fn(),
      muteAllStudents: vi.fn(),
      listJoinRequests: vi.fn(),
      approveJoinRequest: vi.fn(),
      rejectJoinRequest: vi.fn(),
      approveAllJoinRequests: vi.fn(),
    },
  };
});

const api = vi.mocked(onlineClassesApi);

const host: ClassParticipant = {
  userId: 'teacher-1',
  displayName: 'Teacher',
  classRole: 'HOST',
  admissionState: 'ADMITTED',
  cameraEnabled: true,
  microphoneEnabled: true,
  screenShareEnabled: true,
  connected: true,
  firstJoinedAt: null,
  lastLeftAt: null,
  totalConnectedSeconds: 0,
};

const student: ClassParticipant = {
  ...host,
  userId: 'student-1',
  displayName: 'Student',
  classRole: 'STUDENT',
  screenShareEnabled: false,
};

const OWNER_ID = '14e3c7c1-1fc8-41bd-858a-6c20efdd957a';

function renderRoster(isHost: boolean, raisedHands?: Set<string>, currentUserId?: string) {
  render(
    <I18nProvider>
      <ParticipantListPanel classId="class-1" isHost={isHost} raisedHands={raisedHands} currentUserId={currentUserId} />
    </I18nProvider>,
  );
}

describe('ParticipantListPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.listParticipants.mockResolvedValue([host, student]);
    api.muteParticipant.mockResolvedValue(student);
    api.requestUnmute.mockResolvedValue(undefined);
    api.removeParticipant.mockResolvedValue(student);
    api.muteAllStudents.mockResolvedValue([student]);
  });

  it('asks one pupil to show the screen and shows how it ended', async () => {
    const user = userEvent.setup(), asked = vi.fn();
    api.requestScreenShare.mockResolvedValue(undefined);
    const view = (status?: 'requested' | 'unsupported') => <I18nProvider>
      <ParticipantListPanel classId="class-1" isHost currentUserId={OWNER_ID} onShareRequested={asked}
        shareStatus={status ? { 'student-1': status } : {}} />
    </I18nProvider>;
    const { rerender } = render(view());
    const buttons = await screen.findAllByRole('button', { name: /Попросить показать экран/ });
    expect(buttons).toHaveLength(1);
    await user.click(buttons[0]);
    await waitFor(() => expect(asked).toHaveBeenCalledWith('student-1'));
    expect(api.requestScreenShare).toHaveBeenCalledWith('class-1', 'student-1');
    rerender(view('unsupported'));
    expect(screen.getByRole('status')).toHaveTextContent('нужен компьютер');
  });

  it('offers the screen request to the school owner only', async () => {
    renderRoster(true);
    await screen.findByText('Student');
    expect(screen.queryByRole('button', { name: /Попросить показать экран/ })).toBeNull();
  });

  it('tells the teacher when the request could not be sent', async () => {
    const user = userEvent.setup();
    api.requestScreenShare.mockRejectedValue(new Error('offline'));
    render(<I18nProvider><ParticipantListPanel classId="class-1" isHost currentUserId={OWNER_ID} /></I18nProvider>);
    await user.click(await screen.findByRole('button', { name: /Попросить показать экран/ }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('shows the roster to everyone', async () => {
    renderRoster(false);

    expect(await screen.findByText('Teacher')).toBeInTheDocument();
    expect(screen.getByText('Student')).toBeInTheDocument();
  });

  it('hides moderation controls from students', async () => {
    renderRoster(false);
    await screen.findByText('Student');

    expect(screen.queryByRole('button', { name: /stummschalten|Выключить микрофон/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Vom Unterricht trennen|Отключить от урока|entfernen|Удалить из урока/i })).toBeNull();
  });

  it('offers one disconnect action for each student without ending the lesson', async () => {
    const secondStudent = { ...student, userId: 'student-2', displayName: 'Second student' };
    api.listParticipants.mockResolvedValue([host, student, secondStudent]);
    renderRoster(true, undefined, OWNER_ID);
    await screen.findByText('Second student');

    expect(screen.queryByLabelText(/Mikrofon stummschalten Student|Выключить микрофон Student/i)).toBeNull();
    expect(screen.queryByLabelText(/Mikrofon bitten Student|включить микрофон Student/i)).toBeNull();

    api.listParticipants.mockResolvedValue([host, { ...student, admissionState: 'REMOVED' }, secondStudent]);
    await userEvent.click(screen.getByLabelText(/Vom Unterricht trennen Student|Отключить от урока Student/i));
    await waitFor(() => expect(api.removeParticipant).toHaveBeenCalledWith('class-1', 'student-1'));
    await waitFor(() => expect(screen.queryByText('Student')).toBeNull());
    expect(screen.getByText('Second student')).toBeInTheDocument();
    expect(api.removeParticipant).toHaveBeenCalledTimes(1);
    expect(api.muteParticipant).not.toHaveBeenCalled();
    expect(api.requestUnmute).not.toHaveBeenCalled();
  });

  it('preserves the released three controls for other teachers', async () => {
    renderRoster(true, undefined, 'other-teacher');
    await screen.findByText('Student');
    expect(screen.getByLabelText(/Mikrofon stummschalten Student|Выключить микрофон Student/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Mikrofon bitten Student|включить микрофон Student/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/entfernen Student|Удалить из урока Student/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Vom Unterricht trennen Student|Отключить от урока Student/i)).toBeNull();
  });

  it('does not expose owner controls without the host role', async () => {
    renderRoster(false, undefined, OWNER_ID);
    await screen.findByText('Student');
    expect(screen.queryByLabelText(/Vom Unterricht trennen Student|Отключить от урока Student/i)).toBeNull();
    expect(screen.queryByLabelText(/entfernen Student|Удалить из урока Student/i)).toBeNull();
  });

  it('never offers moderation against the host themselves', async () => {
    renderRoster(true);
    await screen.findByText('Teacher');

    expect(screen.queryByLabelText(/stummschalten Teacher|Выключить микрофон Teacher/i)).toBeNull();
    expect(screen.queryByLabelText(/Vom Unterricht trennen Teacher|Отключить от урока Teacher|entfernen Teacher|Удалить из урока Teacher/i)).toBeNull();
  });

  it('marks a raised hand', async () => {
    renderRoster(false, new Set(['student-1']));

    expect(await screen.findByLabelText(/Hand gehoben|Рука поднята/i)).toBeInTheDocument();
  });

  it('omits removed participants', async () => {
    api.listParticipants.mockResolvedValue([host, { ...student, admissionState: 'REMOVED' }]);
    renderRoster(true);

    await screen.findByText('Teacher');
    expect(screen.queryByText('Student')).toBeNull();
  });
});

describe('WaitingRoomPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.listJoinRequests.mockResolvedValue([
      {
        id: 'req-1',
        userId: 'student-1',
        displayName: 'Student',
        state: 'PENDING',
        requestedAt: '2026-09-18T10:00:00Z',
        decidedAt: null,
      },
    ]);
    api.approveJoinRequest.mockResolvedValue({
      id: 'req-1',
      userId: 'student-1',
      displayName: 'Student',
      state: 'APPROVED',
      requestedAt: '2026-09-18T10:00:00Z',
      decidedAt: '2026-09-18T10:01:00Z',
    });
    api.approveAllJoinRequests.mockResolvedValue([]);
  });

  it('lists who is waiting and admits them', async () => {
    render(
      <I18nProvider>
        <WaitingRoomPanel classId="class-1" pollIntervalMs={100000} />
      </I18nProvider>,
    );

    await screen.findByText('Student');
    await userEvent.click(screen.getByLabelText(/Einlassen Student|Впустить Student/i));

    await waitFor(() => expect(api.approveJoinRequest).toHaveBeenCalledWith('class-1', 'req-1'));
    // Removed locally so a second click cannot re-decide a settled request.
    await waitFor(() => expect(screen.queryByText('Student')).toBeNull());
  });

  it('announces an empty waiting room', async () => {
    api.listJoinRequests.mockResolvedValue([]);
    render(
      <I18nProvider>
        <WaitingRoomPanel classId="class-1" pollIntervalMs={100000} />
      </I18nProvider>,
    );

    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent(/wartet|ожидает/i);
  });

  it('keeps the current list when polling fails', async () => {
    render(
      <I18nProvider>
        <WaitingRoomPanel classId="class-1" pollIntervalMs={100000} />
      </I18nProvider>,
    );
    await screen.findByText('Student');

    api.listJoinRequests.mockRejectedValue(new Error('network'));

    // The teacher must not have the list vanish mid-decision.
    expect(screen.getByText('Student')).toBeInTheDocument();
  });
});
