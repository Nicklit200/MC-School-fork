import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, request, requestBlob } from '../../api/client';
import type { Homework } from '../../api/types';
import { dayKey, homeworkMark, monthCalendar } from './skillsOverview';
import { usePhoneLayout } from './usePhoneLayout';
import { useI18n } from '../../i18n/I18nContext';
import './skills-overview.css';
import '../../components/skeleton.css';

/** Ukrainian UI flag; false outside an I18nProvider (isolated component tests). */
function useIsUkrainian(): boolean {
  try { return useI18n().language === 'UK'; } catch { return false; }
}

const HOMEWORK_LABEL = {
  onTime: ['домашка сдана вовремя', 'Hausaufgabe pünktlich', 'домашку здано вчасно'],
  late: ['домашка сдана не вовремя', 'Hausaufgabe zu spät abgegeben', 'домашку здано невчасно'],
  missed: ['домашка не сдана', 'Hausaufgabe nicht abgegeben', 'домашку не здано'],
  pending: ['домашка задана, срок ещё не вышел', 'Hausaufgabe offen, Frist läuft', 'домашку задано, термін ще не минув'],
} as const;

/**
 * One pupil's homework month: lesson days are ringed, homework days coloured by how they were handed in.
 * Tapping a day shows that homework's pages under the calendar (the pupil's handed-in pages when there are any).
 */
/** One task of an AI-checked homework. */
export interface HomeworkTaskCheck { number: string; topic: string; status: 'correct' | 'wrong' | 'missing' | 'unreadable'; studentAnswer: string; correctAnswer: string; note: string }
export interface HomeworkCheck { homeworkId: string; state: 'RUNNING' | 'READY' | 'FAILED'; correct: number | null; total: number | null; tasks: HomeworkTaskCheck[] | null; checkedAt: string | null; source?: 'AI' | 'MANUAL' | null }
export interface HomeworkChecks { enabled: boolean; checks: HomeworkCheck[] }

/** The AI checks of one pupil's homework; switched off (and empty) when it cannot be loaded. */
export function loadHomeworkChecks(studentId: string): Promise<HomeworkChecks> {
  return request<HomeworkChecks>('GET', `/students/${studentId}/homework-checks`)
    .then(value => ({ enabled: Boolean(value?.enabled), checks: Array.isArray(value?.checks) ? value.checks : [] }))
    .catch(() => ({ enabled: false, checks: [] }));
}

export function HomeworkCalendar({ month, lessonStarts, homeworks, studentId, de, checks, withoutScore }: {
  month: string; lessonStarts: string[]; homeworks: Homework[]; studentId: string | null; de: boolean; checks?: HomeworkChecks;
  /** The base service does not check answers, so the preview has no score line. */
  withoutScore?: boolean;
}) {
  const uk = useIsUkrainian();
  const t = (ru: string, german: string, ukrainian: string) => de ? german : uk ? ukrainian : ru;
  const labelIndex = de ? 1 : uk ? 2 : 0;
  const navigate = useNavigate();
  const [homeworkId, setHomeworkId] = useState<string | null>(null);
  // The homework under the calendar: the tapped day, else the latest one of the month that has started.
  const monthHomeworks = homeworks.filter(hw => hw.startDate.slice(0, 7) === month)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const todayKey = dayKey(new Date());
  const shownHomework = monthHomeworks.find(hw => hw.id === homeworkId)
    ?? [...monthHomeworks].reverse().find(hw => hw.startDate.slice(0, 10) <= todayKey) ?? monthHomeworks[0] ?? null;
  const shownHomeworkId = shownHomework?.id ?? null;
  const phone = usePhoneLayout();
  // On a phone: only the last seven days, for a quick look, without the homework pages.
  if (phone) return <aside className="skills-ov__card skills-ov__calendar skills-ov__calendar--week">
    <h2 className="skills-ov__week-title">{t('Домашка за 7 дней', 'Hausaufgaben, letzte 7 Tage', 'Домашка за 7 днів')}</h2>
    <div className="skills-ov__cal" role="table" aria-label={t('Уроки и домашка за последние 7 дней', 'Unterricht und Hausaufgaben der letzten 7 Tage', 'Уроки та домашка за останні 7 днів')}>
      <div className="skills-ov__cal-week skills-ov__cal-week--head" role="row">
        {lastWeek(lessonStarts, homeworks).map(cell => <span key={cell.date} role="columnheader">{weekdayName(cell.date, de, uk)}</span>)}
      </div>
      <div className="skills-ov__cal-week" role="row">
        {lastWeek(lessonStarts, homeworks).map(cell => <span key={cell.date} role="cell" className="skills-ov__cal-day" data-lesson={cell.lesson || undefined}
          data-today={cell.today || undefined}
          aria-label={[String(cell.day), cell.lesson ? t('урок', 'Unterricht', 'урок') : '', cell.homework ? HOMEWORK_LABEL[cell.homework][labelIndex] : ''].filter(Boolean).join(', ')}>
          <b data-mark={cell.homework ?? undefined}>{cell.day}</b></span>)}
      </div>
    </div>
  </aside>;
  return <aside className="skills-ov__card skills-ov__calendar">
    <div className="skills-ov__cal" role="table" aria-label={t('Уроки и домашка по дням', 'Unterricht und Hausaufgaben nach Tagen', 'Уроки та домашка за днями')}>
      <div className="skills-ov__cal-week skills-ov__cal-week--head" role="row">
        {(de ? ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'] : uk ? ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'] : ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']).map(name => <span key={name} role="columnheader">{name}</span>)}
      </div>
      {monthCalendar(month, lessonStarts, homeworks, new Date()).map((week, index) => <div key={index} className="skills-ov__cal-week" role="row">
        {week.map((cell, at) => {
          if (!cell) return <span key={at} role="cell" />;
          const label = [String(cell.day), cell.lesson ? t('урок', 'Unterricht', 'урок') : '', cell.homework ? HOMEWORK_LABEL[cell.homework][labelIndex] : ''].filter(Boolean).join(', ');
          const inner = <b data-mark={cell.homework ?? undefined}>{cell.day}</b>;
          return cell.homeworkId && studentId
            ? <span key={at} role="cell"><button type="button" className="skills-ov__cal-day" data-lesson={cell.lesson || undefined} data-today={cell.today || undefined}
                aria-label={`${label}. ${t('Показать домашку', 'Hausaufgabe zeigen', 'Показати домашку')}`} title={label}
                aria-pressed={cell.homeworkId === shownHomeworkId} onClick={() => setHomeworkId(cell.homeworkId)}>{inner}</button></span>
            : <span key={at} role="cell" className="skills-ov__cal-day" data-lesson={cell.lesson || undefined} data-today={cell.today || undefined} aria-label={label}>{inner}</span>;
        })}
      </div>)}
    </div>
    {shownHomework && studentId
      ? <HomeworkPeek key={shownHomework.id} homework={shownHomework} de={de} uk={uk} studentId={studentId} withoutScore={withoutScore}
          checksEnabled={Boolean(checks?.enabled)} check={checks?.checks.find(item => item.homeworkId === shownHomework.id) ?? null}
          onOpen={() => navigate(`/teacher/students/${studentId}/homeworks/${shownHomework.id}?section=preview`)} />
      : <p className="skills-ov__peek-empty">{t('В этом месяце домашек нет.', 'In diesem Monat gibt es keine Hausaufgaben.', 'Цього місяця домашок немає.')}</p>}
  </aside>;
}

/** Today and the six days before it, each with its lesson ring and homework colour. */
function lastWeek(lessonStarts: string[], homeworks: Homework[]) {
  const now = new Date();
  const days = Array.from({ length: 7 }, (_, index) => { const day = new Date(now); day.setDate(now.getDate() - 6 + index); return dayKey(day); });
  type Day = NonNullable<ReturnType<typeof monthCalendar>[number][number]>;
  const byDate = new Map<string, Day>();
  for (const key of new Set(days.map(day => day.slice(0, 7))))
    for (const cell of monthCalendar(key, lessonStarts, homeworks, now).flat()) if (cell) byDate.set(`${key}-${String(cell.day).padStart(2, '0')}`, cell);
  return days.map(date => ({ ...(byDate.get(date) ?? { day: Number(date.slice(8)), lesson: false, homework: null, today: false, homeworkId: null }), date }));
}

function weekdayName(date: string, de: boolean, uk = false) {
  const names = de ? ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'] : uk ? ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'] : ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  return names[new Date(`${date}T12:00:00`).getDay()];
}

/**
 * Page images of one homework, one page at a time with arrows to leaf through:
 * the pupil's handed-in pages when there are any, else the worksheet. Each page loads when it is shown.
 */
function HomeworkPeek({ homework, de, uk, onOpen, studentId, check: initialCheck, checksEnabled, withoutScore }: {
  homework: Homework; de: boolean; uk: boolean; onOpen: () => void; studentId: string; check: HomeworkCheck | null; checksEnabled: boolean;
  withoutScore?: boolean;
}) {
  const t = (ru: string, german: string, ukrainian: string) => de ? german : uk ? ukrainian : ru;
  const [check, setCheck] = useState<HomeworkCheck | null>(initialCheck);
  const [checkError, setCheckError] = useState(false);
  // While the AI is checking, look again every few seconds.
  useEffect(() => {
    if (check?.state !== 'RUNNING') return;
    const timer = window.setInterval(() => {
      void loadHomeworkChecks(studentId).then(result => {
        const found = result.checks.find(item => item.homeworkId === homework.id);
        if (found && found.state !== 'RUNNING') setCheck(found);
      });
    }, 8000);
    return () => window.clearInterval(timer);
  }, [check?.state, studentId, homework.id]);
  const runCheck = () => {
    setCheckError(false);
    request<HomeworkCheck>('POST', `/homeworks/${homework.id}/check`)
      .then(result => setCheck({ ...result, tasks: null }))
      .catch(() => setCheckError(true));
  };
  // Fallback to the AI: the teacher writes how many tasks were right by hand.
  const [manual, setManual] = useState<{ correct: string; total: string } | null>(null);
  const [manualError, setManualError] = useState(false);
  const saveManual = () => {
    if (!manual) return;
    const correct = Number(manual.correct), total = Number(manual.total);
    if (!Number.isInteger(correct) || !Number.isInteger(total) || total < 1 || correct < 0 || correct > total) { setManualError(true); return; }
    setManualError(false);
    request<HomeworkCheck>('PUT', `/homeworks/${homework.id}/check`, { correct, total })
      .then(result => { setCheck(result); setManual(null); })
      .catch(() => setManualError(true));
  };
  const percent = check?.state === 'READY' && check.total ? Math.round((check.correct ?? 0) / check.total * 100) : null;
  const [source, setSource] = useState<{ submission: boolean; first: number; count: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [at, setAt] = useState(0);
  const [urls, setUrls] = useState<Record<number, string>>({});
  useEffect(() => {
    let alive = true;
    const sheet = homework.worksheetPageCount ?? 0;
    const find = async () => {
      if (!homework.hasWorksheet || !sheet) return { submission: false, first: 0, count: 0 };
      if (homework.submitted) {
        const { pageCount } = await request<{ pageCount: number }>('GET', `/homeworks/${homework.id}/submission/page-count`);
        const first = pageCount > sheet ? sheet : 0;
        return { submission: true, first, count: Math.max(0, pageCount - first) };
      }
      return { submission: false, first: 0, count: sheet };
    };
    find().then(found => alive && setSource(found)).catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, [homework.id, homework.hasWorksheet, homework.submitted, homework.worksheetPageCount]);

  useEffect(() => {
    if (!source || at >= source.count || urls[at]) return;
    let alive = true;
    const index = source.first + at;
    (source.submission ? requestBlob(`/homeworks/${homework.id}/submission/pages/${index}`) : api.homeworks.worksheetPage(homework.id, index))
      .then(blob => { if (alive) setUrls(old => ({ ...old, [at]: URL.createObjectURL(blob) })); })
      .catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, [source, at, urls, homework.id]);
  useEffect(() => () => { Object.values(urls).forEach(url => URL.revokeObjectURL(url)); }, [homework.id]);

  const count = source?.count ?? 0;
  const mark = homeworkMark(homework);
  const state = homework.submitted
    ? (homework.submittedLate ? t('сдана не вовремя', 'zu spät abgegeben', 'здана невчасно') : t('сдана вовремя', 'pünktlich abgegeben', 'здана вчасно'))
    : homework.overdue ? t('не сдана', 'nicht abgegeben', 'не здана') : t('задана, срок ещё не вышел', 'offen, Frist läuft', 'задана, термін ще не минув');
  const date = new Date(`${homework.startDate.slice(0, 10)}T12:00:00`).toLocaleDateString(de ? 'de-DE' : uk ? 'uk-UA' : 'ru-RU', { day: 'numeric', month: 'long' });
  return <section className="skills-ov__peek" aria-label={t('Домашка выбранного дня', 'Hausaufgabe des gewählten Tages', 'Домашка вибраного дня')}>
    <div className="skills-ov__peek-head">
      <p><strong>{date}</strong><span data-mark={mark}>{state}</span></p>
      <button type="button" onClick={onOpen}>{t('Открыть', 'Öffnen', 'Відкрити')}</button>
    </div>
    {!withoutScore && <div className="skills-ov__peek-score" data-tone={percent == null ? undefined : percent >= 80 ? 'good' : percent >= 50 ? 'mid' : 'low'}>
      <span>{t('Правильные ответы', 'Richtige Antworten', 'Правильні відповіді')}</span>
      <strong>{percent == null ? '—' : `${percent}%`}</strong>
      <small>{!homework.submitted ? t('ещё не сдана', 'noch nicht abgegeben', 'ще не здана')
        : !checksEnabled ? t('скоро', 'bald', 'незабаром')
        : check?.state === 'READY' ? (check.total ? `${check.correct} ${t('из', 'von', 'з')} ${check.total}` : t('заданий не найдено', 'keine Aufgaben gefunden', 'завдань не знайдено'))
        : check?.state === 'RUNNING' ? t('ИИ проверяет…', 'KI prüft…', 'ШІ перевіряє…')
        : <button type="button" className="skills-ov__check-btn" onClick={runCheck}>
            {checkError ? t('Ошибка, ещё раз', 'Fehler, erneut', 'Помилка, ще раз') : check?.state === 'FAILED' ? t('Не вышло, проверить ещё раз', 'Erneut prüfen', 'Не вийшло, перевірити ще раз') : t('Проверить ИИ', 'Mit KI prüfen', 'Перевірити ШІ')}</button>}</small>
      <div className="skills-ov__bar-track"><div style={{ width: `${percent ?? 0}%` }} /></div>
      {checksEnabled && homework.submitted && check?.state !== 'RUNNING' && (manual
        ? <form className="skills-ov__manual" onSubmit={event => { event.preventDefault(); saveManual(); }}>
            <input aria-label={t('Верно', 'Richtig', 'Правильно')} inputMode="numeric" value={manual.correct} onChange={event => setManual({ ...manual, correct: event.target.value })} />
            <span>{t('из', 'von', 'з')}</span>
            <input aria-label={t('Всего заданий', 'Aufgaben gesamt', 'Усього завдань')} inputMode="numeric" value={manual.total} onChange={event => setManual({ ...manual, total: event.target.value })} />
            <button type="submit">{t('Сохранить', 'Speichern', 'Зберегти')}</button>
            <button type="button" onClick={() => { setManual(null); setManualError(false); }}>{t('Отмена', 'Abbrechen', 'Скасувати')}</button>
            {manualError && <em>{t('Проверьте числа', 'Zahlen prüfen', 'Перевірте числа')}</em>}
          </form>
        : <button type="button" className="skills-ov__manual-open"
            onClick={() => setManual({ correct: check?.correct != null ? String(check.correct) : '', total: check?.total ? String(check.total) : '' })}>
            {check?.source === 'MANUAL' ? t('Вписано вручную · изменить', 'Von Hand · ändern', 'Вписано вручну · змінити') : t('Вписать вручную', 'Von Hand eintragen', 'Вписати вручну')}</button>)}
    </div>}
    {count > 1 && <div className="skills-ov__pager">
      <button type="button" aria-label={t('Предыдущая страница', 'Vorherige Seite', 'Попередня сторінка')} disabled={at === 0} onClick={() => setAt(at - 1)}>‹</button>
      <span>{t(`Страница ${at + 1} из ${count}`, `Seite ${at + 1} von ${count}`, `Сторінка ${at + 1} з ${count}`)}</span>
      <button type="button" aria-label={t('Следующая страница', 'Nächste Seite', 'Наступна сторінка')} disabled={at >= count - 1} onClick={() => setAt(at + 1)}>›</button>
    </div>}
    <div className="skills-ov__peek-pages">
      {failed ? <p>{t('Не удалось загрузить страницы.', 'Seiten konnten nicht geladen werden.', 'Не вдалося завантажити сторінки.')}</p>
        : source == null ? <span className="mc-skeleton skills-ov__peek-loading" role="status" aria-label={t('Загружаем…', 'Laden…', 'Завантажуємо…')} />
        : count === 0 ? <p>{homework.totalCards > 0
            ? t(`В этой домашке только карточки: ${homework.totalCards}.`, `Diese Hausaufgabe besteht nur aus Karten: ${homework.totalCards}.`, `У цій домашці лише картки: ${homework.totalCards}.`)
            : t('У этой домашки нет страниц для просмотра.', 'Diese Hausaufgabe hat keine Seiten zur Ansicht.', 'У цієї домашки немає сторінок для перегляду.')}</p>
        : urls[at] ? <img src={urls[at]} alt={t(`Страница ${at + 1}`, `Seite ${at + 1}`, `Сторінка ${at + 1}`)} />
        : <span className="mc-skeleton skills-ov__peek-loading" role="status" aria-label={t('Загружаем…', 'Laden…', 'Завантажуємо…')} />}
    </div>
  </section>;
}
