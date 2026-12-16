import { describe, expect, it } from 'vitest';
import {
  buildSections, fromServerTimeline, homeworkOnTime, lessonPoints, masteryAtMonthEnd, monthCalendar, monthKey, overallPercent,
  relevantSkills, schoolYearMonths, tone, type BoardData, type HistoryEntry,
} from './skillsOverview';

const board: BoardData = {
  title: 'Math 6', grade: 6,
  nodes: [
    { id: 't1', kind: 'topic', title: 'Fractions' },
    { id: 'a', kind: 'skill', title: 'A', core: true },
    { id: 'b', kind: 'skill', title: 'B', schoolTypes: ['REALSCHULE'] },
    { id: 'c', kind: 'skill', title: 'C', schoolTypes: ['GYMNASIUM'] },
    { id: 'old', kind: 'skill', title: 'Old', core: true, archived: true },
  ],
  edges: [{ source: 't1', target: 'a', kind: 'contains' }, { source: 't1', target: 'b', kind: 'contains' },
    { source: 'a', target: 'b', kind: 'prerequisite' }],
};
const entry = (id: number, skillId: string, previousMastery: number, mastery: number, updatedAt: string,
               lessonId: string | null = null): HistoryEntry =>
  ({ id, skillId, previousMastery, mastery, updatedAt, lessonAt: lessonId ? updatedAt : null, lessonTitle: lessonId, lessonId });

describe('skills overview calculations', () => {
  it('colours percentages by the agreed thresholds', () => {
    expect([tone(75), tone(74), tone(50), tone(49)]).toEqual(['good', 'mid', 'mid', 'low']);
  });

  it('keeps core skills and the pupil\'s school type, never archived ones', () => {
    expect(relevantSkills(board, 'REALSCHULE').map(skill => skill.id)).toEqual(['a', 'b']);
    expect(relevantSkills(board, null).map(skill => skill.id)).toEqual(['a']);
  });

  it('counts skills without an assessment as zero in the programme share', () => {
    expect(overallPercent({ a: 80 }, ['a', 'b'])).toBe(40);
    const sections = buildSections(board, relevantSkills(board, 'REALSCHULE'), { a: 80 });
    expect(sections).toEqual([{ id: 't1', title: 'Fractions', percent: 40, skills: [
      { id: 'a', title: 'A', de: '', mastery: 80 }, { id: 'b', title: 'B', de: '', mastery: null }] }]);
  });

  it('uses the Berlin calendar month and the running school year', () => {
    expect(monthKey('2026-11-30T23:30:00Z')).toBe('2026-12');
    const year = schoolYearMonths(new Date('2026-12-16T10:00:00Z'));
    expect(year).toEqual({ keys: ['2026-09', '2026-10', '2026-11', '2026-12', '2027-01'], current: '2026-12', schoolYearStart: 2026 });
    expect(schoolYearMonths(new Date('2027-03-02T10:00:00Z')).schoolYearStart).toBe(2026);
  });

  it('rebuilds the map at the end of an earlier month by undoing later changes', () => {
    const history = [entry(1, 'a', 0, 40, '2026-10-10T10:00:00Z'), entry(2, 'a', 40, 80, '2026-12-05T10:00:00Z'),
      entry(3, 'b', 0, 60, '2026-12-06T10:00:00Z')];
    expect(masteryAtMonthEnd({ a: 80, b: 60 }, history, '2026-11')).toEqual({ a: 40 });
    expect(masteryAtMonthEnd({ a: 80, b: 60 }, history, '2026-09')).toEqual({});
  });

  it('counts only homework that fell due in the month and was handed in or missed', () => {
    const hw = (deadlineAt: string, submitted: boolean, submittedLate: boolean, overdue: boolean) =>
      ({ deadlineAt, submitted, submittedLate, overdue });
    const list = [hw('2026-12-03T22:59:00Z', true, false, false), hw('2026-12-10T22:59:00Z', true, true, false),
      hw('2026-12-12T22:59:00Z', false, false, true), hw('2026-12-28T22:59:00Z', false, false, false),
      hw('2026-11-10T22:59:00Z', true, false, false)];
    expect(homeworkOnTime(list, '2026-12')).toEqual({ onTime: 1, total: 3, percent: 33 });
    expect(homeworkOnTime(list, '2026-10')).toEqual({ onTime: 0, total: 0, percent: null });
  });

  it('gives one point per lesson with the skills that rose in it', () => {
    const skills = relevantSkills(board, 'REALSCHULE');
    const history = [entry(1, 'a', 0, 40, '2026-10-10T10:00:00Z', 'L1'), entry(2, 'a', 40, 80, '2026-12-05T10:00:00Z', 'L2'),
      entry(3, 'b', 0, 60, '2026-12-05T10:05:00Z', 'L2'), entry(4, 'b', 60, 70, '2026-12-07T10:00:00Z')];
    const points = lessonPoints({ a: 80, b: 70 }, history, skills);
    expect(points.map(point => [point.lessonId, point.percent])).toEqual([['L1', 20], ['L2', 70]]);
    expect(points[1].changes).toEqual([{ skillId: 'b', title: 'B', delta: 60 }, { skillId: 'a', title: 'A', delta: 40 }]);
  });

  it('draws the server timeline as is and keeps only skills that rose', () => {
    const points = fromServerTimeline([
      { lessonId: 'b', lessonTitle: 'B', endedAt: '2026-12-04T15:00:00Z', confirmedPercent: 18.4,
        changes: [{ skillId: 's1', skillTitle: 'One', previous: null, current: 30 },
          { skillId: 's2', skillTitle: 'Two', previous: 60, current: 40 }] },
      { lessonId: 'a', lessonTitle: null, endedAt: '2026-11-27T15:00:00Z', confirmedPercent: 12, changes: [] },
      { lessonId: 'z', lessonTitle: 'Z', endedAt: '2026-11-20T15:00:00Z', confirmedPercent: null, changes: [] },
    ]);
    expect(points.map(point => [point.lessonId, point.percent])).toEqual([['a', 12], ['b', 18]]);
    expect(points[1].changes).toEqual([{ skillId: 's1', title: 'One', delta: 30 }]);
  });

  it('lays a month out from Monday with lesson days and the worst homework state per day', () => {
    const hw = (startDate: string, submitted: boolean, submittedLate: boolean, overdue: boolean) =>
      ({ id: `${startDate}-${overdue}`, startDate, deadlineAt: `${startDate}T22:00:00Z`, submitted, submittedLate, overdue });
    const weeks = monthCalendar('2026-12', ['2026-12-04T15:00:00Z'], [
      hw('2026-12-01', true, false, false), hw('2026-12-02', true, true, false),
      hw('2026-12-03', false, false, true), hw('2026-12-20', false, false, false),
      hw('2026-12-01', false, false, true),
    ], new Date('2026-12-16T10:00:00Z'));
    expect(weeks).toHaveLength(5);
    expect(weeks[0][0]).toBeNull();
    const days = weeks.flat().filter(Boolean) as NonNullable<typeof weeks[0][0]>[];
    expect(days).toHaveLength(31);
    expect(days[0]).toMatchObject({ homework: 'missed', homeworkId: '2026-12-01-true' });
    expect(days[3].homeworkId).toBeNull();
    expect(days[1].homework).toBe('late');
    expect(days[2].homework).toBe('missed');
    expect(days[3]).toMatchObject({ lesson: true, homework: null });
    expect(days[19].homework).toBe('pending');
    expect(days[15].today).toBe(true);
  });
});
