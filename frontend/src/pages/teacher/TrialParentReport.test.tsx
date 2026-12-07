import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { trialInvitationsApi, type TrialLessonReport } from '../../api/trialInvitations';
import { TrialParentReport } from './TrialParentReport';

vi.mock('../../api/trialInvitations', () => ({
  trialInvitationsApi: { report: vi.fn(), setGrade: vi.fn(), parentShare: vi.fn() },
}));

const done: TrialLessonReport = {
  guestJoined: true, guestName: 'Anna', grade: 6, boardId: 'grade-6', review: 'RECORDED', observations: 3,
};

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('trial parent report', () => {
  it('copies the parent link for the reviewed trial', async () => {
    vi.mocked(trialInvitationsApi.report).mockResolvedValue(done);
    vi.mocked(trialInvitationsApi.parentShare).mockResolvedValue({ token: 'share-token' });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    render(<TrialParentReport eventId="trial-1" de={false} />);

    expect(await screen.findByText('Готово: навыков с наблюдениями: 3.')).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Скопировать ссылку для родителя' })); });

    expect(trialInvitationsApi.parentShare).toHaveBeenCalledWith('trial-1');
    const link = window.location.origin + '/#skillProgress=share-token';
    expect(writeText).toHaveBeenCalledWith(link);
    expect((screen.getByLabelText('Ссылка для родителя') as HTMLInputElement).value).toBe(link);
  });

  it('asks for the grade when the guest gave none and reviews again after saving', async () => {
    vi.mocked(trialInvitationsApi.report).mockResolvedValue({ ...done, grade: null, boardId: null, review: 'NO_BOARD', observations: 0 });
    vi.mocked(trialInvitationsApi.setGrade).mockResolvedValue({ ...done, review: 'QUEUED', observations: 0 });
    render(<TrialParentReport eventId="trial-1" de={false} />);

    expect(await screen.findByText(/Укажите класс ученика/)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Скопировать ссылку для родителя' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Класс'), { target: { value: '6' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Сохранить класс' })); });

    expect(trialInvitationsApi.setGrade).toHaveBeenCalledWith('trial-1', 6);
    await waitFor(() => expect(screen.getByText(/Урок анализируется/)).toBeTruthy());
    expect((screen.getByRole('button', { name: 'Скопировать ссылку для родителя' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('waits for the guest before offering anything', async () => {
    vi.mocked(trialInvitationsApi.report).mockResolvedValue({
      guestJoined: false, guestName: null, grade: null, boardId: null, review: 'NOT_ENDED', observations: 0,
    });
    render(<TrialParentReport eventId="trial-1" de={false} />);
    expect(await screen.findByText('Появится, когда ученик войдёт по ссылке.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Скопировать ссылку для родителя' })).toBeNull();
  });
});
