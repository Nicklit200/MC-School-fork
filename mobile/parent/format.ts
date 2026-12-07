// Pure helpers shared by the native parent screens. They mirror the website's
// rules (frontend/src/lib/homeworkHistory.ts) so both show the same status.
export type Language = 'RU' | 'DE';

export const say = (language: Language, ru: string, de: string) => (language === 'DE' ? de : ru);

export const percent = (value: number | null | undefined) =>
  value == null || !Number.isFinite(value) ? '—' : `${Math.round(value)}%`;

function locale(language: Language) { return language === 'DE' ? 'de-DE' : 'ru-RU'; }

function format(value: Date, language: Language, options: Intl.DateTimeFormatOptions) {
  try {
    return new Intl.DateTimeFormat(locale(language), { ...options, timeZone: 'Europe/Berlin' }).format(value);
  } catch {
    return new Intl.DateTimeFormat(locale(language), options).format(value);
  }
}

export const shortDate = (iso: string, language: Language) =>
  format(new Date(iso), language, { day: 'numeric', month: 'short' });

export const dateTime = (iso: string, language: Language) =>
  format(new Date(iso), language, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** A school calendar date (yyyy-mm-dd) such as a homework start date. */
export const calendarDate = (date: string, language: Language) =>
  new Intl.DateTimeFormat(locale(language), { weekday: 'short', day: 'numeric', month: 'long' })
    .format(new Date(`${date}T12:00:00`));

export function schoolDate(now = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(now);
    const part = (type: string) => parts.find(p => p.type === type)?.value ?? '';
    return `${part('year')}-${part('month')}-${part('day')}`;
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

export type HomeworkState = 'DONE' | 'LATE' | 'MISSED' | 'TODAY' | 'UPCOMING' | 'CARDS_DONE' | 'CARDS_OPEN';

type HomeworkLike = {
  startDate: string; hasWorksheet: boolean; submitted: boolean; submittedAt: string | null;
  deadlineAt: string; overdue: boolean; submittedLate: boolean; totalCards: number; learnedCards: number;
};

export function homeworkState(homework: HomeworkLike, now = new Date()): HomeworkState {
  const today = schoolDate(now);
  if (!homework.hasWorksheet) {
    if (homework.totalCards > 0 && homework.learnedCards >= homework.totalCards) return 'CARDS_DONE';
    return homework.startDate > today ? 'UPCOMING' : 'CARDS_OPEN';
  }
  const deadline = Date.parse(homework.deadlineAt);
  if (homework.submitted) {
    const submitted = homework.submittedAt ? Date.parse(homework.submittedAt) : NaN;
    return homework.submittedLate || (Number.isFinite(submitted) && submitted >= deadline) ? 'LATE' : 'DONE';
  }
  const deadlinePassed = Number.isFinite(deadline) ? now.getTime() >= deadline : homework.startDate < today;
  if (homework.overdue || deadlinePassed) return 'MISSED';
  return homework.startDate <= today ? 'TODAY' : 'UPCOMING';
}

export function homeworkLabel(state: HomeworkState, language: Language): string {
  const labels: Record<HomeworkState, [string, string]> = {
    DONE: ['Сдано вовремя', 'Rechtzeitig abgegeben'],
    LATE: ['Сдано с опозданием', 'Verspätet abgegeben'],
    MISSED: ['Не сдано', 'Nicht abgegeben'],
    TODAY: ['Нужно сделать сегодня', 'Heute fällig'],
    UPCOMING: ['Запланировано', 'Geplant'],
    CARDS_DONE: ['Карточки изучены', 'Lernkarten gelernt'],
    CARDS_OPEN: ['Нужно повторить карточки', 'Lernkarten wiederholen'],
  };
  const [ru, de] = labels[state];
  return say(language, ru, de);
}

export type Tone = 'good' | 'warn' | 'bad' | 'info' | 'neutral';

export const homeworkTone = (state: HomeworkState): Tone => ({
  DONE: 'good', CARDS_DONE: 'good', LATE: 'warn', MISSED: 'bad',
  TODAY: 'info', CARDS_OPEN: 'info', UPCOMING: 'neutral',
} as const)[state];

export const firstName = (fullName: string | undefined | null) =>
  (fullName ?? '').trim().split(/\s+/)[0] ?? '';

/** Newest homework first. */
export function sortHomeworks<T extends { startDate: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => b.startDate.localeCompare(a.startDate));
}
