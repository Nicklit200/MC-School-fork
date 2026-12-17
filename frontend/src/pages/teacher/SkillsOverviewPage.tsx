import { OverviewSkeleton } from '../../components/Skeleton';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, request, requestBlob } from '../../api/client';
import type { Homework } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';
import type { ServerLessonPoint } from './skillsOverview';
import {
  buildSections, dayKey, fromServerTimeline, homeworkMark, homeworkOnTime, lessonPoints, masteryAtMonthEnd, monthCalendar, monthKey, overallPercent,
  relevantSkills, schoolYearMonths, skillsTouchedInMonth, tone, MASTERED_FROM,
  type BoardData, type HistoryEntry, type Mastery,
} from './skillsOverview';
import { LearningPlanDialog, type PlanTopic } from './LearningPlanDialog';
import './skills-overview.css';

interface StudentOption { id: string; fullName: string; grade: number | null; schoolType: string | null }
interface BoardSummary { id: string; title: string; grade: number }
interface MonthPlan { month: string; skillIds: string[]; source: string | null; calendarStatus: string | null }
interface Loaded {
  board: BoardData; mastery: Mastery; history: HistoryEntry[]; homeworks: Homework[]; plans: MonthPlan[];
  /** The timeline parents see, straight from the server; null when it could not be loaded. */
  timeline: ServerLessonPoint[] | null;
  /** Start moments of this pupil's lessons, past and planned. */
  lessonStarts: string[];
}

const STUDENT_KEY = 'mindcrafti.skillsOverview.student';
const MONTHS_RU = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
const MONTHS_DE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const FULL_RU = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const FULL_DE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

const HOMEWORK_LABEL = {
  onTime: ['домашка сдана вовремя', 'Hausaufgabe pünktlich'],
  late: ['домашка сдана не вовремя', 'Hausaufgabe zu spät abgegeben'],
  missed: ['домашка не сдана', 'Hausaufgabe nicht abgegeben'],
  pending: ['домашка задана, срок ещё не вышел', 'Hausaufgabe offen, Frist läuft'],
} as const;

function level(mastery: number | null): 'done' | 'work' | 'none' {
  return mastery == null ? 'none' : mastery >= MASTERED_FROM ? 'done' : 'work';
}

/** The owner's one-screen overview of a pupil's skills map. */
export function SkillsOverviewPage({ onOpenTree, fixedStudentId, leading, trailing }: {
  onOpenTree: () => void; fixedStudentId?: string;
  /** Pupil-page buttons in the same top line: before the months and after the view switch. */
  leading?: ReactNode; trailing?: ReactNode;
}) {
  const { language } = useI18n();
  const de = language === 'DE';
  const t = (ru: string, german: string) => de ? german : ru;
  const [students, setStudents] = useState<StudentOption[] | null>(null);
  const [boards, setBoards] = useState<BoardSummary[]>([]);
  const [studentId, setStudentId] = useState<string>(() => fixedStudentId ?? sessionStorage.getItem(STUDENT_KEY) ?? '');
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState('');
  const [, setLoading] = useState(false);
  const year = useMemo(() => schoolYearMonths(new Date()), []);
  const [month, setMonth] = useState(year.current);
  const [lessonId, setLessonId] = useState<string | null>(null);
  // The standalone page fills exactly the space left under the cabinet's top bar.
  const navigate = useNavigate();
  const [homeworkId, setHomeworkId] = useState<string | null>(null);
  const [planOpen, setPlanOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const fit = () => {
      const element = root.current;
      if (element) element.style.setProperty('--skills-ov-offset', `${Math.round(element.getBoundingClientRect().top + window.scrollY) + 16}px`);
    };
    fit();
    window.addEventListener('resize', fit);
    // Banners and headings above may appear later and push this block down.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
    observer?.observe(document.body);
    return () => { window.removeEventListener('resize', fit); observer?.disconnect(); };
  }, [fixedStudentId]);

  useEffect(() => {
    let alive = true;
    Promise.all([
      request<StudentOption[]>('GET', '/skill-boards/students'),
      request<BoardSummary[]>('GET', '/skill-boards/catalog'),
    ]).then(([list, catalog]) => {
      if (!alive) return;
      setStudents(list); setBoards(catalog);
      setStudentId(current => fixedStudentId ?? (list.some(item => item.id === current) ? current : list[0]?.id ?? ''));
    }).catch(e => alive && setError(e instanceof Error ? e.message : String(e)));
    return () => { alive = false; };
  }, []);

  // Inside the pupil profile the page address decides the pupil.
  useEffect(() => { if (fixedStudentId) setStudentId(fixedStudentId); }, [fixedStudentId]);
  const student = students?.find(item => item.id === studentId) ?? null;
  const candidates = student?.grade == null ? [] : boards.filter(board => board.grade === student.grade);
  const boardId = candidates.length === 1 ? candidates[0].id : null;

  useEffect(() => {
    setData(null); setLessonId(null);
    if (!student || !boardId) return;
    if (!fixedStudentId) sessionStorage.setItem(STUDENT_KEY, student.id);
    let alive = true;
    setLoading(true); setError('');
    const base = `/skill-boards/${encodeURIComponent(boardId)}`;
    Promise.all([
      request<{ data: BoardData }>('GET', base),
      request<{ mastery: Mastery }>('GET', `${base}/students/${student.id}/mastery`),
      request<HistoryEntry[]>('GET', `${base}/students/${student.id}/mastery/history`),
      request<Homework[]>('GET', `/students/${student.id}/homeworks`).catch(() => [] as Homework[]),
      request<{ months: MonthPlan[] }>('GET',
        `${base}/students/${student.id}/monthly-curricula?schoolYearStart=${year.schoolYearStart}`)
        .catch(() => ({ months: [] as MonthPlan[] })),
      request<ServerLessonPoint[]>('GET', `/skill-boards/students/${student.id}/lesson-progress`).catch(() => null),
      api.lessons.savedGroupLessons().then(events => events
        .filter(event => event.studentId === student.id || (event.participantStudentIds ?? []).includes(student.id))
        .map(event => event.startsAt)).catch(() => [] as string[]),
    ]).then(([board, snapshot, history, homeworks, plan, timeline, lessonStarts]) => {
      if (!alive) return;
      setData({ board: board.data, mastery: snapshot.mastery ?? {}, history, homeworks, plans: plan.months ?? [], timeline, lessonStarts });
    }).catch(e => alive && setError(e instanceof Error ? e.message : String(e)))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [student?.id, boardId, year.schoolYearStart]); // eslint-disable-line react-hooks/exhaustive-deps

  const view = useMemo(() => {
    if (!data || !student) return null;
    const skills = relevantSkills(data.board, student.schoolType);
    const ids = skills.map(skill => skill.id);
    const sections = buildSections(data.board, skills, data.mastery);
    const allPoints = data.timeline ? fromServerTimeline(data.timeline) : lessonPoints(data.mastery, data.history, skills);
    const points = allPoints.filter(item => monthKey(item.at) === month);
    // The last known value before this month, so the line starts on the 1st instead of mid-month.
    const carry = [...allPoints].reverse().find(item => monthKey(item.at) < month) ?? null;
    const future = month > year.current;
    const at = (key: string) => key > year.current ? null
      : key === year.current ? data.mastery : masteryAtMonthEnd(data.mastery, data.history, key);
    const now = future ? null : at(month);
    const previousKey = year.keys[year.keys.indexOf(month) - 1];
    const before = previousKey ? at(previousKey) : null;
    const programme = now ? overallPercent(now, ids) : null;
    const programmeDelta = programme != null && before ? programme - overallPercent(before, ids) : null;
    const homework = homeworkOnTime(data.homeworks, month);
    const homeworkBefore = previousKey ? homeworkOnTime(data.homeworks, previousKey).percent : null;
    const titles = new Map(skills.map(skill => [skill.id, skill.title]));
    const chip = (id: string) => ({ id, title: titles.get(id) ?? id, level: level(id in data.mastery ? data.mastery[id] : null) });
    const plan = data.plans.find(item => item.month === month) ?? null;
    const planned = (plan?.skillIds ?? []).filter(id => titles.has(id));
    const plannedSet = new Set(planned);
    const touchedIds = [...skillsTouchedInMonth(data.history, month)].filter(id => titles.has(id));
    const touched = touchedIds.filter(id => !plannedSet.has(id));
    // Topics of the month with their percent at the end of the month (today for the current month).
    const shown = now ?? data.mastery;
    const topics = planned.map(id => ({ id, title: titles.get(id) ?? id, mastery: id in shown ? shown[id] : null }));
    // What improved during the month: start of month against the end of it.
    const [yy, mm] = month.split('-').map(Number);
    const startKey = mm === 1 ? `${yy - 1}-12` : `${yy}-${String(mm - 1).padStart(2, '0')}`;
    const start = future ? null : masteryAtMonthEnd(data.mastery, data.history, startKey);
    const improved = start && now ? touchedIds
      .map(id => ({ id, title: titles.get(id) ?? id, from: start[id] ?? 0, to: now[id] ?? 0 }))
      .filter(item => item.to > item.from)
      .sort((a, b) => (b.to - b.from) - (a.to - a.from)) : [];
    const weak = skills.filter(skill => skill.id in data.mastery && data.mastery[skill.id] < 50)
      .sort((a, b) => data.mastery[a.id] - data.mastery[b.id]).slice(0, 4)
      .map(skill => ({ id: skill.id, title: skill.title, mastery: data.mastery[skill.id] }));
    const notStarted = sections.map(section => ({ id: section.id, title: section.title,
      count: section.skills.filter(skill => skill.mastery == null).length })).filter(item => item.count > 0);
    return { skills, sections, points, carry, programme, programmeDelta, homework, homeworkBefore,
      plan, planned: planned.map(chip), touched: touched.map(chip), topics, improved, weak, notStarted,
      notStartedTotal: notStarted.reduce((sum, item) => sum + item.count, 0) };
  }, [data, student, month, year]);

  const names = de ? MONTHS_DE : MONTHS_RU, full = de ? FULL_DE : FULL_RU;
  const monthIndex = Number(month.slice(5)) - 1;
  const delta = (value: number | null) => value == null ? '' : `${value >= 0 ? '+' : ''}${value} ${t('к прошлому', 'zum Vormonat')}`;
  // The homework under the calendar: the tapped day, else the latest one of the month that has started.
  const monthHomeworks = (data?.homeworks ?? []).filter(hw => hw.startDate.slice(0, 7) === month)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const todayKey = dayKey(new Date());
  const shownHomework = monthHomeworks.find(hw => hw.id === homeworkId)
    ?? [...monthHomeworks].reverse().find(hw => hw.startDate.slice(0, 10) <= todayKey) ?? monthHomeworks[0] ?? null;
  const shownHomeworkId = shownHomework?.id ?? null;
  // The school programme of any month for the plan window, with the percent at that month's end.
  const topicsFor = (key: string): PlanTopic[] => {
    if (!data || !student) return [];
    const titles = new Map(relevantSkills(data.board, student.schoolType).map(skill => [skill.id, skill.title]));
    const shown = key < year.current ? masteryAtMonthEnd(data.mastery, data.history, key) ?? data.mastery : data.mastery;
    return (data.plans.find(item => item.month === key)?.skillIds ?? []).filter(id => titles.has(id))
      .map(id => ({ id, title: titles.get(id) ?? id, mastery: id in shown ? shown[id] : null }));
  };
  const point = view?.points.find(item => item.lessonId === lessonId) ?? view?.points[view.points.length - 1] ?? null;

  return <div ref={root} className={fixedStudentId ? 'skills-ov skills-ov--embedded' : 'skills-ov'}>
    <header className="skills-ov__bar">
      {!fixedStudentId && <h1>{t('Карта навыков', 'Kompetenzen')}</h1>}
      <select className="skills-ov__pupil" aria-label={t('Ученик', 'Schüler')} value={studentId}
        onChange={event => fixedStudentId ? navigate(`/students/${event.target.value}`) : setStudentId(event.target.value)}
        disabled={!students?.length}>
        {(students ?? []).map(item => <option key={item.id} value={item.id}>{item.fullName}</option>)}
      </select>
      {leading && <div className="skills-ov__actions">{leading}</div>}
      <div className="skills-ov__switch skills-ov__months" role="group" aria-label={t('Месяц', 'Monat')}>
        {year.keys.map(key => <button key={key} type="button" aria-pressed={key === month}
          className={key === month ? 'is-active' : ''} onClick={() => setMonth(key)}>
          {names[Number(key.slice(5)) - 1]}
        </button>)}
      </div>
      <div className="skills-ov__switch" role="group" aria-label={t('Вид', 'Ansicht')}>
        <button type="button" className="is-active" aria-pressed="true">{t('Обзор', 'Überblick')}</button>
        <button type="button" aria-pressed="false" onClick={onOpenTree}>{t('Дерево', 'Baum')}</button>
      </div>
      {trailing && <div className="skills-ov__actions">{trailing}</div>}
    </header>

    {error && <p className="skills-ov__note" role="alert">{error}</p>}
    {!error && students && students.length === 0 && <p className="skills-ov__note">{t('У вас пока нет учеников.', 'Noch keine Schüler.')}</p>}
    {!error && students && student && !boardId && <p className="skills-ov__note">
      {student.grade == null
        ? t('У ученика не указан класс. Укажите класс в профиле ученика.', 'Für den Schüler ist keine Klasse angegeben.')
        : t(`Для ${student.grade} класса нет карты навыков.`, `Für Klasse ${student.grade} gibt es keine Kompetenzkarte.`)}
    </p>}
    {!error && !view && !(students && (students.length === 0 || (student && !boardId))) && <OverviewSkeleton label={t('Загрузка…', 'Lädt…')} />}

    {view && <div className="skills-ov__grid">
      <div className="skills-ov__main">
        <div className="skills-ov__kpis">
          <Kpi label={t('Освоено программы', 'Stoff beherrscht')} value={view.programme}
            hint={view.programme == null ? t('месяц ещё не начался', 'Monat hat noch nicht begonnen') : delta(view.programmeDelta)} plain />
          <Kpi label={t('Правильные ответы', 'Richtige Antworten')} value={null}
            hint={t('пока не считается', 'wird noch nicht berechnet')} />
          <Kpi label={t('Домашка вовремя', 'Hausaufgaben pünktlich')} value={view.homework.percent}
            hint={view.homework.percent == null ? t('нет сданных или просроченных', 'keine fälligen Aufgaben')
              : [`${view.homework.onTime} ${t('из', 'von')} ${view.homework.total}`,
                view.homeworkBefore == null ? '' : delta(view.homework.percent - view.homeworkBefore)].filter(Boolean).join(' · ')} />
        </div>

        <section className="skills-ov__card skills-ov__chart">
          <div className="skills-ov__card-head">
            <h2>{t('Прогресс по урокам', 'Fortschritt nach Unterricht')}</h2>
            {view.points.length > 0 && <span>{t('Нажмите на точку, чтобы увидеть урок', 'Punkt antippen, um die Stunde zu sehen')}</span>}
          </div>
          {view.points.length === 0 && !view.carry
            ? <p className="skills-ov__empty">{t('В этом месяце нет уроков с оценёнными навыками.', 'In diesem Monat kein Unterricht mit bewerteten Kompetenzen.')}</p>
            : <>
              <LessonChart points={view.points} carry={view.carry} month={month} selected={point?.lessonId ?? null} onSelect={setLessonId} locale={de ? 'de-DE' : 'ru-RU'} />
              {point && <div className="skills-ov__lesson">
                <strong>{new Date(point.at).toLocaleDateString(de ? 'de-DE' : 'ru-RU', { day: 'numeric', month: 'short', timeZone: 'Europe/Berlin' })}
                  {point.changes.length ? t(', поднялись:', ', gestiegen:') : t(': без изменений', ': keine Änderung')}</strong>
                {point.changes.slice(0, 3).map(change => <span key={change.skillId} className="skills-ov__rise">
                  {change.title} <b>+{change.delta}%</b></span>)}
              </div>}
            </>}
        </section>

        <div className="skills-ov__pair">
          <section className="skills-ov__card">
            <div className="skills-ov__card-head">
              <h2>{t('Темы', 'Themen')}: {full[monthIndex]}</h2>
              {student && <button type="button" className="skills-ov__plan-btn"
                onClick={() => setPlanOpen(true)}>{t('План обучения', 'Lernplan')}</button>}
            </div>
            {view.topics.length === 0
              ? <p className="skills-ov__empty">{t('На этот месяц тем в плане нет.', 'Für diesen Monat sind keine Themen geplant.')}</p>
              : <ul className="skills-ov__rows skills-ov__topics">
                {view.topics.map(item => <li key={item.id}>
                  <i data-level={level(item.mastery)} /><span>{item.title}</span>
                  <b>{item.mastery == null ? '0%' : `${item.mastery}%`}</b>
                </li>)}
              </ul>}
          </section>

          <section className="skills-ov__card">
            <div className="skills-ov__card-head"><h2>{t('Что сделали', 'Was geschafft wurde')}</h2></div>
            {view.improved.length === 0
              ? <p className="skills-ov__empty">{month > year.current
                ? t('Месяц ещё не начался.', 'Der Monat hat noch nicht begonnen.')
                : t('В этом месяце темы пока не улучшились.', 'In diesem Monat hat sich noch kein Thema verbessert.')}</p>
              : <>
                <h3>{t('Улучшилось за месяц', 'Im Monat verbessert')}: {view.improved.length}</h3>
                <ul className="skills-ov__rows skills-ov__topics">
                  {view.improved.map(item => <li key={item.id}>
                    <i data-level={level(item.to)} /><span>{item.title}</span>
                    <small>{item.from}% → {item.to}%</small><b>+{item.to - item.from}%</b>
                  </li>)}
                </ul>
              </>}
          </section>
        </div>
      </div>

      <aside className="skills-ov__card skills-ov__calendar">
        <div className="skills-ov__cal" role="table" aria-label={t('Уроки и домашка по дням', 'Unterricht und Hausaufgaben nach Tagen')}>
          <div className="skills-ov__cal-week skills-ov__cal-week--head" role="row">
            {(de ? ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'] : ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']).map(name => <span key={name} role="columnheader">{name}</span>)}
          </div>
          {monthCalendar(month, data!.lessonStarts, data!.homeworks, new Date()).map((week, index) => <div key={index} className="skills-ov__cal-week" role="row">
            {week.map((cell, at) => {
              if (!cell) return <span key={at} role="cell" />;
              const label = [String(cell.day), cell.lesson ? t('урок', 'Unterricht') : '', cell.homework ? HOMEWORK_LABEL[cell.homework][de ? 1 : 0] : ''].filter(Boolean).join(', ');
              const inner = <b data-mark={cell.homework ?? undefined}>{cell.day}</b>;
              return cell.homeworkId && student
                ? <span key={at} role="cell"><button type="button" className="skills-ov__cal-day" data-lesson={cell.lesson || undefined} data-today={cell.today || undefined}
                    aria-label={`${label}. ${t('Показать домашку', 'Hausaufgabe zeigen')}`} title={label}
                    aria-pressed={cell.homeworkId === shownHomeworkId} onClick={() => setHomeworkId(cell.homeworkId)}>{inner}</button></span>
                : <span key={at} role="cell" className="skills-ov__cal-day" data-lesson={cell.lesson || undefined} data-today={cell.today || undefined} aria-label={label}>{inner}</span>;
            })}
          </div>)}
        </div>
        {shownHomework && student
          ? <HomeworkPeek key={shownHomework.id} homework={shownHomework} de={de}
              onOpen={() => navigate(`/teacher/students/${student.id}/homeworks/${shownHomework.id}?section=preview`)} />
          : <p className="skills-ov__peek-empty">{t('В этом месяце домашек нет.', 'In diesem Monat gibt es keine Hausaufgaben.')}</p>}
      </aside>
    </div>}
    {planOpen && student && data && <LearningPlanDialog studentId={student.id} de={de} months={year.keys}
      monthNames={key => names[Number(key.slice(5)) - 1]} initialMonth={month} topicsFor={topicsFor}
      lessonDays={data.lessonStarts} onClose={() => setPlanOpen(false)} />}
  </div>;
}

function Kpi({ label, value, hint, plain }: { label: string; value: number | null; hint: string; plain?: boolean }) {
  const shade = value == null ? 'none' : plain ? 'plain' : tone(value);
  return <div className="skills-ov__card skills-ov__kpi" data-tone={shade}>
    <span>{label}</span>
    <p><strong>{value == null ? '—' : `${value}%`}</strong><small>{hint}</small></p>
    <div className="skills-ov__bar-track"><div style={{ width: `${value ?? 0}%` }} /></div>
  </div>;
}

const PEEK_PAGES = 6;

/** Page images of one homework: the pupil's handed-in pages when there are any, else the worksheet. */
function HomeworkPeek({ homework, de, onOpen }: { homework: Homework; de: boolean; onOpen: () => void }) {
  const t = (ru: string, german: string) => de ? german : ru;
  const [pages, setPages] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    const made: string[] = [];
    const sheet = homework.worksheetPageCount ?? 0;
    const load = async () => {
      if (!homework.hasWorksheet || !sheet) return [] as Blob[];
      if (homework.submitted) {
        const { pageCount } = await request<{ pageCount: number }>('GET', `/homeworks/${homework.id}/submission/page-count`);
        const first = pageCount > sheet ? sheet : 0;
        const indexes = Array.from({ length: Math.min(PEEK_PAGES, Math.max(0, pageCount - first)) }, (_, at) => first + at);
        return Promise.all(indexes.map(at => requestBlob(`/homeworks/${homework.id}/submission/pages/${at}`)));
      }
      return Promise.all(Array.from({ length: Math.min(PEEK_PAGES, sheet) }, (_, at) => api.homeworks.worksheetPage(homework.id, at)));
    };
    load().then(blobs => {
      if (!alive) return;
      blobs.forEach(blob => made.push(URL.createObjectURL(blob)));
      setPages([...made]);
    }).catch(() => alive && setFailed(true));
    return () => { alive = false; made.forEach(url => URL.revokeObjectURL(url)); };
  }, [homework.id, homework.hasWorksheet, homework.submitted, homework.worksheetPageCount]);

  const mark = homeworkMark(homework);
  const state = homework.submitted
    ? (homework.submittedLate ? t('сдана не вовремя', 'zu spät abgegeben') : t('сдана вовремя', 'pünktlich abgegeben'))
    : homework.overdue ? t('не сдана', 'nicht abgegeben') : t('задана, срок ещё не вышел', 'offen, Frist läuft');
  const date = new Date(`${homework.startDate.slice(0, 10)}T12:00:00`).toLocaleDateString(de ? 'de-DE' : 'ru-RU', { day: 'numeric', month: 'long' });
  return <section className="skills-ov__peek" aria-label={t('Домашка выбранного дня', 'Hausaufgabe des gewählten Tages')}>
    <div className="skills-ov__peek-head">
      <p><strong>{date}</strong><span data-mark={mark}>{state}</span></p>
      <button type="button" onClick={onOpen}>{t('Открыть', 'Öffnen')}</button>
    </div>
    <div className="skills-ov__peek-score" title={t('Проверка ответов появится позже', 'Die Prüfung der Antworten kommt später')}>
      <span>{t('Правильные ответы', 'Richtige Antworten')}</span>
      <strong>—</strong>
      <small>{homework.submitted ? t('скоро', 'bald') : t('ещё не сдана', 'noch nicht abgegeben')}</small>
      <div className="skills-ov__bar-track"><div style={{ width: 0 }} /></div>
    </div>
    <div className="skills-ov__peek-pages">
      {failed ? <p>{t('Не удалось загрузить страницы.', 'Seiten konnten nicht geladen werden.')}</p>
        : pages == null ? <p>{t('Загружаем…', 'Laden…')}</p>
        : pages.length === 0 ? <p>{homework.totalCards > 0
            ? t(`В этой домашке только карточки: ${homework.totalCards}.`, `Diese Hausaufgabe besteht nur aus Karten: ${homework.totalCards}.`)
            : t('У этой домашки нет страниц для просмотра.', 'Diese Hausaufgabe hat keine Seiten zur Ansicht.')}</p>
        : pages.map((url, at) => <img key={url} src={url} alt={t(`Страница ${at + 1}`, `Seite ${at + 1}`)} />)}
    </div>
  </section>;
}

function LessonChart({ points, carry, month, selected, onSelect, locale }: {
  points: { lessonId: string; title: string; at: string; percent: number }[];
  /** The latest lesson before the month: drawn as the line's start on the 1st. */
  carry: { at: string; percent: number } | null;
  /** The month on the axis, YYYY-MM: the line stops at the last lesson, the rest of the month stays empty. */
  month: string; selected: string | null; onSelect: (id: string) => void; locale: string;
}) {
  const frame = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(900);
  useLayoutEffect(() => {
    const node = frame.current;
    if (!node) return;
    const measure = () => setWidth(Math.max(280, Math.round(node.getBoundingClientRect().width)));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const left = 62, right = width - 28, top = 22, bottom = 118;
  const max = Math.max(50, Math.ceil(Math.max(carry?.percent ?? 0, ...points.map(point => point.percent)) / 25) * 25);
  const lastDay = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();
  const dayOf = (iso: string) => Number(dayKey(iso).slice(8));
  const xDay = (value: number) => left + (value - 1) * (right - left) / (lastDay - 1);
  const x = (index: number) => xDay(dayOf(points[index].at));
  const ticks = [1, 8, 15, 22, lastDay];
  const short = new Date(Date.UTC(2020, Number(month.slice(5)) - 1, 1)).toLocaleDateString(locale, { month: 'short', timeZone: 'UTC' });
  const y = (value: number) => bottom - value / max * (bottom - top);
  const day = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'Europe/Berlin' });
  return <svg ref={frame} className="skills-ov__svg" viewBox={`0 0 ${width} 146`} preserveAspectRatio="xMidYMid meet" role="group"
    aria-label={locale.startsWith('de') ? 'Fortschritt nach Unterricht' : 'Прогресс по урокам'}>
    {[0, max / 2, max].map(tick => <g key={tick}>
      <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} className="skills-ov__gridline" />
      <text x={left - 24} y={y(tick) + 4} textAnchor="end">{tick}%</text>
    </g>)}
    {ticks.map(tick => <text key={tick} x={xDay(tick)} y="140" textAnchor="middle">{tick} {short}</text>)}
    <path d={[...(carry ? [`M${xDay(1).toFixed(1)},${y(carry.percent).toFixed(1)}`] : []),
      ...points.map((point, index) => `${index || carry ? 'L' : 'M'}${x(index).toFixed(1)},${y(point.percent).toFixed(1)}`)].join(' ')} className="skills-ov__line" />
    {carry && <g aria-label={`${day(carry.at)}, ${carry.percent}%`}>
      <circle cx={xDay(1)} cy={y(carry.percent)} r="3" className="skills-ov__carry" />
      {(points.length === 0 || xDay(dayOf(points[0].at)) - xDay(1) > 40) &&
        <text x={xDay(1)} y={Math.max(11, y(carry.percent) - 10)} textAnchor="middle" className="skills-ov__value skills-ov__value--carry">{carry.percent}%</text>}
    </g>}
    {points.map((point, index) => {
      const active = point.lessonId === selected;
      return <g key={point.lessonId} role="button" tabIndex={0} aria-pressed={active}
        aria-label={`${point.title}, ${day(point.at)}, ${point.percent}%`} className="skills-ov__point"
        onClick={() => onSelect(point.lessonId)}
        onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(point.lessonId); } }}>
        {active && <line x1={x(index)} x2={x(index)} y1={top} y2={bottom} className="skills-ov__guide" />}
        <circle cx={x(index)} cy={y(point.percent)} r="16" className="skills-ov__hit" />
        <circle cx={x(index)} cy={y(point.percent)} r={active ? 6 : 4} className="skills-ov__dot" />
        <text x={x(index)} y={Math.max(11, y(point.percent) - 10)} textAnchor="middle" className="skills-ov__value">{point.percent}%</text>
      </g>;
    })}
  </svg>;
}
