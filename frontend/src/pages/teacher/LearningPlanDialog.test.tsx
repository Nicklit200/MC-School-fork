import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const get = vi.fn();
const save = vi.fn();
vi.mock('../../i18n/I18nContext', () => ({ useI18n: () => ({ language: 'RU' }) }));
vi.mock('../../api/client', () => ({ api: { monthlyPlans: { get: (...a: unknown[]) => get(...a), save: (...a: unknown[]) => save(...a) } }, request: vi.fn() }));

import { LearningPlanDialog } from './LearningPlanDialog';

describe('learning plan window', () => {
  it('shows the month programme and lesson cards, and saves a new lesson on close', async () => {
    get.mockResolvedValue({ planJson: JSON.stringify({ mainGoal: 'x', lessons: [{ id: 'a', title: 'Brüche', goal: '', topics: '', homeworkFocus: '', notes: '', status: 'PLANNED' }] }) });
    save.mockResolvedValue({ version: 2, updatedAt: '' });
    const onClose = vi.fn();
    render(<LearningPlanDialog studentId="s1" de={false} months={['2026-11', '2026-12']} monthNames={key => key.slice(5)}
      initialMonth="2026-12" topicsFor={() => [{ id: 't1', title: 'Дроби', mastery: 30 }]}
      lessonDays={['2026-12-03T15:00:00Z', '2026-11-20T15:00:00Z']} onClose={onClose} />);
    expect(await screen.findByDisplayValue('Brüche')).toBeInTheDocument();
    expect(screen.getByText('30%')).toBeInTheDocument();
    expect(screen.getByText(/3 дек/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+ урок' }));
    expect(screen.getByText('Урок 2')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Закрыть' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const saved = JSON.parse(save.mock.calls[0][3]);
    expect(save.mock.calls[0].slice(0, 3)).toEqual(['STUDENT', 's1', '2026-12']);
    expect(saved.lessons).toHaveLength(2);
    expect(saved.mainGoal).toBe('x');
  });
});
