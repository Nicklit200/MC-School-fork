import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MorningWorkbookSwitch } from './MorningWorkbookSwitch';
import { morningWorkbookApi } from '../../api/morningWorkbook';

vi.mock('../../api/morningWorkbook', () => ({
  morningWorkbookApi: { get: vi.fn(), update: vi.fn(), list: vi.fn() },
}));

const get = vi.mocked(morningWorkbookApi.get);
const update = vi.mocked(morningWorkbookApi.update);

afterEach(() => vi.clearAllMocks());

describe('MorningWorkbookSwitch', () => {
  it('stops and restarts automatic generation for this pupil', async () => {
    get.mockResolvedValue({ studentId: 's1', studentName: 'Anna', autoGenerate: true });
    update.mockResolvedValueOnce({ studentId: 's1', studentName: 'Anna', autoGenerate: false })
      .mockResolvedValueOnce({ studentId: 's1', studentName: 'Anna', autoGenerate: true });
    render(<MorningWorkbookSwitch studentId="s1" language="RU" />);

    const stop = await screen.findByRole('button', { name: 'Остановить автогенерацию' });
    fireEvent.click(stop);
    expect(update).toHaveBeenCalledWith('s1', false);
    const start = await screen.findByRole('button', { name: 'Включить автогенерацию' });
    expect(start).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('Остановлена');

    fireEvent.click(start);
    expect(update).toHaveBeenLastCalledWith('s1', true);
    await screen.findByRole('button', { name: 'Остановить автогенерацию' });
  });

  it('keeps the previous value and shows an error when saving fails', async () => {
    get.mockResolvedValue({ studentId: 's1', studentName: 'Anna', autoGenerate: true });
    update.mockRejectedValue(new Error('offline'));
    render(<MorningWorkbookSwitch studentId="s1" language="RU" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Остановить автогенерацию' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось сохранить');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Остановить автогенерацию' })).toBeEnabled());
  });

  it('does not offer the button until the current value is known', async () => {
    get.mockRejectedValue(new Error('offline'));
    render(<MorningWorkbookSwitch studentId="s1" language="RU" />);
    expect(await screen.findByRole('status')).toHaveTextContent('Не удалось загрузить');
    expect(screen.getByRole('button')).toBeDisabled();
    expect(update).not.toHaveBeenCalled();
  });
});
