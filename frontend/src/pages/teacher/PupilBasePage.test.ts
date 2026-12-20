import { describe, expect, it } from 'vitest';
import type { Homework } from '../../api/types';
import { rememberCount, rememberedCount } from '../../components/Skeleton';
import { homeworkHandedIn } from './PupilBasePage';

const hw = (deadlineAt: string, submitted: boolean, overdue: boolean): Homework =>
  ({ deadlineAt, submitted, overdue, submittedLate: false } as Homework);

describe('homeworkHandedIn', () => {
  it('counts handed-in homework among the homework that fell due in the month', () => {
    const list = [hw('2026-12-05T20:00:00Z', true, false), hw('2026-12-09T20:00:00Z', false, true),
      hw('2026-12-28T20:00:00Z', false, false), hw('2026-11-09T20:00:00Z', true, false)];
    expect(homeworkHandedIn(list, '2026-12')).toEqual({ done: 1, total: 2, percent: 50 });
  });
  it('has no percentage when nothing fell due', () => {
    expect(homeworkHandedIn([], '2026-12')).toEqual({ done: 0, total: 0, percent: null });
  });
});

describe('remembered list size for loading placeholders', () => {
  it('is zero until a list was seen, so no tiles are shown for pupils that do not exist', () => {
    localStorage.clear();
    expect(rememberedCount('pupils', 'teacher-1')).toBe(0);
  });
  it('is kept per list and per person', () => {
    rememberCount('pupils', 'teacher-1', 7);
    rememberCount('groups', 'teacher-1', 0);
    expect(rememberedCount('pupils', 'teacher-1')).toBe(7);
    expect(rememberedCount('groups', 'teacher-1')).toBe(0);
    expect(rememberedCount('pupils', 'teacher-2')).toBe(0);
  });
});
