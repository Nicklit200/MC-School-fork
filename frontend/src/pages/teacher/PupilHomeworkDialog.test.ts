import { describe, expect, it } from 'vitest';
import { plannedHomeworkDates } from './PupilHomeworkDialog';

describe('plannedHomeworkDates', () => {
  it('gives one day whatever the count', () => {
    expect(plannedHomeworkDates('2026-12-20', 'once', 7)).toEqual(['2026-12-20']);
  });
  it('gives consecutive days across a month end', () => {
    expect(plannedHomeworkDates('2026-12-30', 'daily', 4)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  });
  it('skips a day in between', () => {
    expect(plannedHomeworkDates('2026-12-20', 'everyOther', 3)).toEqual(['2026-12-20', '2026-12-22', '2026-12-24']);
  });
  it('keeps the count between 1 and 31 and survives a broken date', () => {
    expect(plannedHomeworkDates('2026-12-20', 'daily', 0)).toHaveLength(1);
    expect(plannedHomeworkDates('2026-12-20', 'daily', 99)).toHaveLength(31);
    expect(plannedHomeworkDates('', 'daily', 3)).toEqual([]);
  });
});
