import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { api } from '../../api/client';
import { HomeworkSettingsCard } from './HomeworkSettingsCard';

vi.mock('../../api/client', () => ({
  api: { students: { getHomeworkSettings: vi.fn(), updateHomeworkSettings: vi.fn() } },
}));
afterEach(() => { cleanup(); vi.resetAllMocks(); });

it('saves only the open pupil’s prompt and loads the next pupil’s prompt on navigation', async () => {
  vi.mocked(api.students.getHomeworkSettings)
    .mockResolvedValueOnce({ prompt: '' })
    .mockResolvedValueOnce({ prompt: 'Существующий промпт второго ученика' });
  vi.mocked(api.students.updateHomeworkSettings).mockImplementation(async (_, value) => value);
  const card = (id: string) => <HomeworkSettingsCard key={id} studentId={id} language="RU" />;
  const view = render(card('one'));
  fireEvent.change(await screen.findByRole('textbox', { name: 'Промпт' }), { target: { value: 'Короткие примеры' } });
  expect(screen.queryByRole('switch')).toBeNull();
  fireEvent.click(screen.getByText('Сохранить'));
  await screen.findByText('Настройки домашки сохранены.');
  expect(api.students.updateHomeworkSettings).toHaveBeenCalledWith('one', { prompt: 'Короткие примеры' });
  view.rerender(card('two'));
  expect((await screen.findByRole('textbox') as HTMLTextAreaElement).value).toBe('Существующий промпт второго ученика');
});

it('preserves the draft when saving fails', async () => {
  vi.mocked(api.students.getHomeworkSettings).mockResolvedValue({ prompt: 'Alt' });
  vi.mocked(api.students.updateHomeworkSettings).mockRejectedValue(new Error('offline'));
  render(<HomeworkSettingsCard studentId="one" language="DE" />);
  fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'Neu' } });
  fireEvent.click(screen.getByText('Speichern'));
  await screen.findByRole('alert');
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('Neu');
});
