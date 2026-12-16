/**
 * Pure calculations behind the owner's one-screen skills overview.
 * Everything is derived from data the teacher endpoints already return:
 * the curriculum board, the pupil's current mastery, its change history
 * and the homework list. Nothing here invents a value: where the data does
 * not cover a month, the result is null and the page shows "no data".
 */
export interface BoardNode {
  id: string; kind: string; title: string; de?: string | null; archived?: boolean;
  core?: boolean | null; schoolTypes?: string[] | null;
}
export interface BoardEdge { source: string; target: string; kind: string }
export interface BoardData { title: string; grade: number; nodes: BoardNode[]; edges: BoardEdge[] }
export interface HistoryEntry {
  id: number; skillId: string; previousMastery: number; mastery: number; updatedAt: string;
  lessonAt: string | null; lessonTitle: string | null; lessonId: string | null;
}
export interface HomeworkTiming { deadlineAt: string; submitted: boolean; overdue: boolean; submittedLate: boolean }
export type Mastery = Record<string, number>;
export type Tone = 'good' | 'mid' | 'low';
export interface SectionSkill { id: string; title: string; de: string; mastery: number | null }
export interface Section { id: string; title: string; skills: SectionSkill[]; percent: number }
export interface LessonPoint {
  lessonId: string; title: string; at: string; percent: number;
  changes: { skillId: string; title: string; delta: number }[];
}

export const HISTORY_LIMIT = 500;
export const MASTERED_FROM = 75;

/** 75 and above is good, 50 to 74 needs attention, below 50 is weak. */
export function tone(percent: number): Tone {
  return percent >= MASTERED_FROM ? 'good' : percent >= 50 ? 'mid' : 'low';
}

/** Same track filter as the parent dashboard: core skills plus the pupil's school type. */
export function relevantSkills(board: BoardData, schoolType: string | null): BoardNode[] {
  const skills = board.nodes.filter(node => node.kind === 'skill' && !node.archived);
  const tracks = skills.some(node => node.core === true || (node.schoolTypes?.length ?? 0) > 0);
  if (!tracks) return skills;
  return skills.filter(node => node.core === true
    || (schoolType != null && (node.schoolTypes ?? []).includes(schoolType)));
}

/** Share of the whole programme: skills not assessed yet count as zero. */
export function overallPercent(mastery: Mastery, skillIds: readonly string[]): number {
  if (!skillIds.length) return 0;
  const sum = skillIds.reduce((total, id) => total + (mastery[id] ?? 0), 0);
  return Math.round(sum / skillIds.length);
}

export function buildSections(board: BoardData, skills: BoardNode[], mastery: Mastery): Section[] {
  const topics = board.nodes.filter(node => node.kind === 'topic' && !node.archived);
  const topicIds = new Set(topics.map(topic => topic.id));
  const topicBySkill = new Map<string, string>();
  for (const edge of board.edges)
    if (edge.kind === 'contains' && topicIds.has(edge.source)) topicBySkill.set(edge.target, edge.source);
  return topics.map(topic => {
    const items = skills.filter(skill => topicBySkill.get(skill.id) === topic.id).map(skill => ({
      id: skill.id, title: skill.title, de: skill.de ?? '',
      mastery: skill.id in mastery ? mastery[skill.id] : null,
    }));
    return { id: topic.id, title: topic.title, skills: items,
      percent: overallPercent(mastery, items.map(item => item.id)) };
  }).filter(section => section.skills.length > 0);
}

const berlinMonth = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit' });
/** Calendar month of a moment in the school's time zone, as YYYY-MM. */
export function monthKey(iso: string | Date): string {
  const parts = berlinMonth.formatToParts(typeof iso === 'string' ? new Date(iso) : iso);
  return `${parts.find(part => part.type === 'year')!.value}-${parts.find(part => part.type === 'month')!.value}`;
}

/** September of the running school year up to the month after the current one. */
export function schoolYearMonths(now: Date): { keys: string[]; current: string; schoolYearStart: number } {
  const current = monthKey(now);
  const year = Number(current.slice(0, 4)), month = Number(current.slice(5));
  const schoolYearStart = month >= 8 ? year : year - 1;
  const keys: string[] = [];
  let y = schoolYearStart, m = 9;
  for (let i = 0; i < 12; i++) {
    const key = `${y}-${String(m).padStart(2, '0')}`;
    keys.push(key);
    if (key > current) break;
    m += 1; if (m > 12) { m = 1; y += 1; }
  }
  return { keys, current, schoolYearStart };
}

/**
 * The mastery map as it stood at the end of a month: the current map with
 * every later change undone. Returns null when the month lies before the
 * part of the history the server returned, because that cannot be rebuilt.
 */
export function masteryAtMonthEnd(current: Mastery, history: readonly HistoryEntry[], key: string): Mastery | null {
  const ordered = [...history].sort((a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.id - b.id);
  if (ordered.length >= HISTORY_LIMIT && monthKey(ordered[0].updatedAt) > key) return null;
  const state: Mastery = { ...current };
  const undone = new Set<string>();
  for (const entry of ordered) {
    if (monthKey(entry.updatedAt) <= key || undone.has(entry.skillId)) continue;
    undone.add(entry.skillId);
    if (entry.previousMastery > 0) state[entry.skillId] = entry.previousMastery;
    else delete state[entry.skillId];
  }
  return state;
}

/** Homework that fell due in the month: how much of it came in on time. */
export function homeworkOnTime(homeworks: readonly HomeworkTiming[], key: string):
    { onTime: number; total: number; percent: number | null } {
  const due = homeworks.filter(hw => monthKey(hw.deadlineAt) === key && (hw.submitted || hw.overdue));
  const onTime = due.filter(hw => hw.submitted && !hw.submittedLate).length;
  return { onTime, total: due.length, percent: due.length ? Math.round(onTime / due.length * 100) : null };
}

/** One point per lesson: programme share after it and the skills it raised. */
export function lessonPoints(current: Mastery, history: readonly HistoryEntry[],
                             skills: readonly BoardNode[]): LessonPoint[] {
  const ids = skills.map(skill => skill.id), allowed = new Set(ids);
  const titles = new Map(skills.map(skill => [skill.id, skill.title]));
  const ordered = history.filter(entry => allowed.has(entry.skillId))
    .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.id - b.id);
  // Start from the map before the oldest returned change.
  const state: Mastery = { ...current };
  const seen = new Set<string>();
  for (const entry of ordered) {
    if (seen.has(entry.skillId)) continue;
    seen.add(entry.skillId);
    if (entry.previousMastery > 0) state[entry.skillId] = entry.previousMastery;
    else delete state[entry.skillId];
  }
  const points = new Map<string, LessonPoint & { first: Map<string, number>; last: Map<string, number> }>();
  for (const entry of ordered) {
    state[entry.skillId] = entry.mastery;
    if (!entry.lessonId) continue;
    let point = points.get(entry.lessonId);
    if (!point) {
      point = { lessonId: entry.lessonId, title: entry.lessonTitle ?? '', at: entry.lessonAt ?? entry.updatedAt,
        percent: 0, changes: [], first: new Map(), last: new Map() };
      points.set(entry.lessonId, point);
    }
    if (!point.first.has(entry.skillId)) point.first.set(entry.skillId, entry.previousMastery);
    point.last.set(entry.skillId, entry.mastery);
    point.percent = overallPercent(state, ids);
  }
  return [...points.values()].map(({ first, last, ...point }) => ({
    ...point,
    changes: [...last.entries()].map(([skillId, value]) => ({
      skillId, title: titles.get(skillId) ?? skillId, delta: value - (first.get(skillId) ?? 0),
    })).filter(change => change.delta > 0).sort((a, b) => b.delta - a.delta),
  })).sort((a, b) => a.at.localeCompare(b.at));
}

/** Skills that changed during the month, newest state first by title order of the board. */
export function skillsTouchedInMonth(history: readonly HistoryEntry[], key: string): Set<string> {
  return new Set(history.filter(entry => monthKey(entry.updatedAt) === key).map(entry => entry.skillId));
}

/** One point of the server's lesson timeline, the same one the parent page draws. */
export interface ServerLessonPoint {
  lessonId: string; lessonTitle: string | null; endedAt: string; confirmedPercent: number | null;
  changes: { skillId: string; skillTitle: string; previous: number | null; current: number }[];
}

/** The parents' timeline in the shape of the chart. Lessons before the first assessment are left out. */
export function fromServerTimeline(points: readonly ServerLessonPoint[]): LessonPoint[] {
  return points.filter(point => point.confirmedPercent != null).map(point => ({
    lessonId: point.lessonId, title: point.lessonTitle ?? '', at: point.endedAt,
    percent: Math.round(point.confirmedPercent ?? 0),
    changes: point.changes.map(change => ({ skillId: change.skillId, title: change.skillTitle,
      delta: change.current - (change.previous ?? 0) }))
      .filter(change => change.delta > 0).sort((a, b) => b.delta - a.delta),
  })).sort((a, b) => a.at.localeCompare(b.at));
}

/** onTime: handed in on time; late: handed in after the deadline; missed: deadline passed, nothing handed in; pending: still open. */
export type HomeworkMark = 'onTime' | 'late' | 'missed' | 'pending';

export function homeworkMark(hw: HomeworkTiming): HomeworkMark {
  return hw.submitted ? (hw.submittedLate ? 'late' : 'onTime') : hw.overdue ? 'missed' : 'pending';
}
export interface CalendarDay {
  day: number; lesson: boolean; homework: HomeworkMark | null; today: boolean;
  /** The homework behind the mark, to open it. */
  homeworkId: string | null;
}

const berlinDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' });
/** Calendar day of a moment in the school's time zone, as YYYY-MM-DD. */
export function dayKey(iso: string | Date): string {
  return berlinDay.format(typeof iso === 'string' ? new Date(iso) : iso);
}

/**
 * One month as weeks from Monday; null pads the first and last week. A day
 * with several homeworks shows the worst state: late, then still open, then on time.
 */
export function monthCalendar(key: string, lessonStarts: readonly string[],
    homeworks: readonly (HomeworkTiming & { id: string; startDate: string })[], now: Date): (CalendarDay | null)[][] {
  const year = Number(key.slice(0, 4)), month = Number(key.slice(5));
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const offset = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const lessons = new Set(lessonStarts.map(dayKey));
  const rank: Record<HomeworkMark, number> = { onTime: 1, pending: 2, late: 3, missed: 4 };
  const marks = new Map<string, HomeworkMark>(), opened = new Map<string, string>();
  for (const hw of homeworks) {
    const mark = homeworkMark(hw);
    const day = hw.startDate.slice(0, 10), before = marks.get(day);
    if (!before || rank[mark] > rank[before]) { marks.set(day, mark); opened.set(day, hw.id); }
  }
  const today = dayKey(now);
  const cells: (CalendarDay | null)[] = Array.from({ length: offset }, () => null);
  for (let day = 1; day <= days; day++) {
    const date = `${key}-${String(day).padStart(2, '0')}`;
    cells.push({ day, lesson: lessons.has(date), homework: marks.get(date) ?? null, today: date === today,
      homeworkId: opened.get(date) ?? null });
  }
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
}
