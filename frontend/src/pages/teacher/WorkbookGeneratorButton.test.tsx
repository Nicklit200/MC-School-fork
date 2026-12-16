import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { aiPilotApi } from '../../api/aiPilot';
import { api } from '../../api/client';
import { WorkbookGeneratorButton, generatorStatusText } from './WorkbookGeneratorButton';

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) { this.setAttribute('open', ''); });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) { this.removeAttribute('open'); });
  vi.restoreAllMocks();
});

describe('WorkbookGeneratorButton', () => {
  it('sends the prompt and at least 18 tasks', async () => {
    vi.spyOn(aiPilotApi, 'workbookStatus').mockResolvedValue({ enabled: true, eventId: 'e1', state: 'NOT_STARTED' });
    vi.spyOn(api.lessons, 'participants').mockResolvedValue([{ studentId: 'a', studentName: 'Марк' }, { studentId: 'b', studentName: 'Лея' }]);
    const generate = vi.spyOn(aiPilotApi, 'generateWorkbook').mockResolvedValue({ enabled: true, eventId: 'e1', state: 'QUEUED' });
    render(<WorkbookGeneratorButton eventId="e1" de={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Сгенерировать' }));
    fireEvent.click(await screen.findByLabelText('Лея'));
    fireEvent.change(screen.getByPlaceholderText(/Например/), { target: { value: 'Только дроби' } });
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Создать' }));
    await waitFor(() => expect(generate).toHaveBeenCalledWith('e1', { prompt: 'Только дроби', tasks: 18, studentIds: ['a'] }));
    expect(await screen.findByText('В очереди')).toBeTruthy();
  });

  it('explains why nothing was created', () => {
    expect(generatorStatusText({ enabled: true, eventId: 'e', state: 'ALREADY_ATTACHED' }, false)).toMatch(/уже есть тетрадь/);
    expect(generatorStatusText({ enabled: true, eventId: 'e', state: 'NOT_ELIGIBLE' }, false)).toMatch(/нет учеников/);
  });
});
