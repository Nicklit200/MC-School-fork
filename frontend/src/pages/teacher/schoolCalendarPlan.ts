import { request } from '../../api/client';
import type { CurriculumMonth } from './monthReadiness';

type CalendarMonth = { month: number; topics?: Array<{ name: string }>; skillIds?: string[] };
type CalendarAnswer = {
  available?: boolean;
  boardId?: string;
  status?: string;
  calendar?: { sourceLabel?: string; months?: CalendarMonth[] };
};

/**
 * The school programme of a pupil's class and school type, month by month,
 * read from the calendars kept on the skills board. Empty when the pupil has
 * no class or school type, or no calendar is saved for them.
 */
export async function loadSchoolCalendarMonths(
  studentId: string,
  months: string[],
): Promise<Record<string, CurriculumMonth>> {
  const student = await request<{ grade?: number | null; schoolType?: string | null }>(
    'GET', `/students/${encodeURIComponent(studentId)}`);
  if (student.grade == null || !student.schoolType) return {};
  const boards = await request<Array<{ id: string; grade: number }>>('GET', '/skill-boards/catalog');
  const schoolYear = `${months[0]?.slice(0, 4)}/${months[months.length - 1]?.slice(2, 4)}`;
  for (const board of boards.filter((item) => Number(item.grade) === Number(student.grade))) {
    const answer = await request<CalendarAnswer>('GET',
      `/school-curriculum-calendars/${encodeURIComponent(board.id)}?schoolType=${encodeURIComponent(student.schoolType)}`);
    if (!answer.available || !answer.calendar?.months) continue;
    const result: Record<string, CurriculumMonth> = {};
    for (const month of months) {
      const entry = answer.calendar.months.find((item) => item.month === Number(month.slice(5)));
      if (!entry || !entry.skillIds?.length) continue;
      result[month] = {
        schemaVersion: 1,
        schoolYear,
        month,
        grade: Number(student.grade),
        schoolType: student.schoolType,
        boardId: board.id,
        skillIds: entry.skillIds,
        topics: (entry.topics ?? []).map((topic) => topic.name),
        source: answer.calendar.sourceLabel ?? '',
        calendarStatus: answer.status,
        fromSchoolCalendar: true,
      };
    }
    return result;
  }
  return {};
}
