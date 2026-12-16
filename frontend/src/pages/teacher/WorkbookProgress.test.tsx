import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { progressText, WorkbookProgressLine } from './WorkbookProgress';

describe('WorkbookProgress', () => {
  it('names each generator step', () => {
    expect(progressText({ studentId: 'a', state: 'RUNNING', phase: 'WRITING' }, false)).toBe('ИИ пишет задания');
    expect(progressText({ studentId: 'a', state: 'QUEUED' }, false)).toBe('В очереди');
    expect(progressText({ studentId: 'a', state: 'SKIPPED', errorCode: 'NO_PUPIL_CONTEXT' }, false)).toMatch(/нет плана/);
    expect(progressText({ studentId: 'a', state: 'FAILED' }, false)).toBe('Ошибка генерации');
  });

  it('shows how many tasks the AI wrote', () => {
    render(<WorkbookProgressLine de={false} row={{ studentId: 'a', state: 'RUNNING', phase: 'RENDERING', tasksWritten: 21, tasksWanted: 18,
      since: new Date().toISOString() }} />);
    expect(screen.getByRole('status').textContent).toMatch(/21\/18 заданий/);
  });
});
