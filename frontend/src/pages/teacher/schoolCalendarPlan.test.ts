import { beforeEach, describe, expect, it, vi } from 'vitest';

const request = vi.fn();
vi.mock('../../api/client', () => ({ request: (...args: unknown[]) => request(...args) }));

import { loadSchoolCalendarMonths } from './schoolCalendarPlan';

const months = ['2026-09', '2026-10', '2026-11'];

describe('loadSchoolCalendarMonths', () => {
  beforeEach(() => { request.mockReset(); });

  it('fills the months from the calendar of the pupil\'s class and school type', async () => {
    request.mockImplementation(async (_method: string, path: string) => {
      if (path === '/students/s1') return { grade: 8, schoolType: 'REALSCHULE' };
      if (path === '/skill-boards/catalog') return [{ id: 'grade-6', grade: 6 }, { id: 'grade-8-m8', grade: 8 }];
      if (path === '/school-curriculum-calendars/grade-8-m8?schoolType=REALSCHULE') return {
        available: true, status: 'EXAMPLE_NOT_SCHOOL_CONFIRMED',
        calendar: { sourceLabel: 'LehrplanPLUS', months: [
          { month: 9, topics: [{ name: 'Terme' }], skillIds: ['a', 'b'] },
          { month: 11, topics: [{ name: 'Gleichungen' }], skillIds: ['c'] },
        ] },
      };
      throw new Error(`unexpected ${path}`);
    });
    const result = await loadSchoolCalendarMonths('s1', months);
    expect(Object.keys(result)).toEqual(['2026-09', '2026-11']);
    expect(result['2026-09']).toMatchObject({
      boardId: 'grade-8-m8', grade: 8, schoolType: 'REALSCHULE', skillIds: ['a', 'b'],
      topics: ['Terme'], fromSchoolCalendar: true, source: 'LehrplanPLUS',
    });
  });

  it('returns nothing for a pupil without a class or school type', async () => {
    request.mockResolvedValue({ grade: 8, schoolType: null });
    expect(await loadSchoolCalendarMonths('s1', months)).toEqual({});
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('returns nothing when no calendar is saved for the school type', async () => {
    request.mockImplementation(async (_method: string, path: string) => {
      if (path === '/students/s1') return { grade: 7, schoolType: 'GYMNASIUM' };
      if (path === '/skill-boards/catalog') return [{ id: 'grade-7', grade: 7 }];
      return { available: false };
    });
    expect(await loadSchoolCalendarMonths('s1', months)).toEqual({});
  });
});
