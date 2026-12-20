import { SkeletonText } from '../../components/Skeleton';
import { createPortal } from 'react-dom';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, request } from '../../api/client';
import type { Homework } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';
import type { ServerLessonPoint } from './skillsOverview';
import {
  buildSections, dayKey, fromServerTimeline, homeworkOnTime, lessonPoints, masteryAtMonthEnd, monthKey, overallPercent,
  relevantSkills, schoolYearMonths, skillsTouchedInMonth, tone, MASTERED_FROM,
  type BoardData, type HistoryEntry, type Mastery,
} from './skillsOverview';
import { LearningPlanDialog, type PlanTopic } from './LearningPlanDialog';
import { HomeworkCalendar, loadHomeworkChecks, type HomeworkChecks } from './HomeworkCalendar';
import './skills-overview.css';

interface StudentOption { id: string; fullName: string; grade: number | null; schoolType: string | null }
interface BoardSummary { id: string; title: string; grade: number }
interface MonthPlan { month: string; skillIds: string[]; source: string | null; calendarStatus: string | null }
interface Loaded {
  board: BoardData; mastery: Mastery; history: HistoryEntry[]; homeworks: Homework[]; plans: MonthPlan[];
  /** The timeline parents see, straight from the server; null when it could not be loaded. */
  timeline: ServerLessonPoint[] | null;
  /** AI checks of handed-in homework (teacher pilot); enabled is false where the check is off. */
  checks: HomeworkChecks;
  /** Start moments of this pupil's lessons, past and planned. */
  lessonStarts: string[];
}

const STUDENT_KEY = 'mindcrafti.skillsOverview.student';
const MONTHS_RU = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
const MONTHS_DE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const FULL_RU = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const MONTHS_UK = ['Січ', 'Лют', 'Бер', 'Кві', 'Тра', 'Чер', 'Лип', 'Сер', 'Вер', 'Жов', 'Лис', 'Гру'];
const FULL_UK = ['січень', 'лютий', 'березень', 'квітень', 'травень', 'червень', 'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень'];
const FULL_DE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];



function level(mastery: number | null): 'done' | 'work' | 'none' {
  return mastery == null ? 'none' : mastery >= MASTERED_FROM ? 'done' : 'work';
}

/** The owner's one-screen overview of a pupil's skills map. */
/** A pupil of the lesson, with the homework they handed in since the previous lesson. */
export type LessonPupil = { id: string; name: string; assigned: number; submitted: number };

export function SkillsOverviewPage({ onOpenTree, fixedStudentId, leading, trailing, lesson, below }: {
  onOpenTree?: () => void; fixedStudentId?: string;
  /** On the lesson page: the lesson's pupils replace the pupil list and the months, and the month is the lesson's. */
  lesson?: { pupils: LessonPupil[]; month: string; /** The pupil switch is put here when given. */ slot?: HTMLElement | null };
  /** On the lesson page: the lesson's own cards, in place of topics and "what was done". */
  below?: ReactNode | ((pupilName: string | null) => ReactNode);
  /** Pupil-page buttons in the same top line: before the months and after the view switch. */
  leading?: ReactNode; trailing?: ReactNode;
}) {
  const { language } = useI18n();
  const de = language === 'DE';
  const uk = language === 'UK';
  const t = (ru: string, german: string, ukrainian: string) => de ? german : uk ? ukrainian : ru;
  const [students, setStudents] = useState<StudentOption[] | null>(null);
  const [boards, setBoards] = useState<BoardSummary[]>([]);
  const [studentId, setStudentId] = useState<string>(() => fixedStudentId ?? lesson?.pupils[0]?.id ?? sessionStorage.getItem(STUDENT_KEY) ?? '');
  const [data, setData] = useState<Loaded | null>(null);
  // On the lesson page the cards under the chart follow the chosen pupil (e.g. only their mistakes).
  const chosenPupilName = lesson?.pupils.find(pupil => pupil.id === studentId)?.name ?? null;
  const belowNode = typeof below === 'function' ? below(chosenPupilName) : below;
  const [error, setError] = useState('');
  const [, setLoading] = useState(false);
  const year = useMemo(() => schoolYearMonths(new Date()), []);
  const [month, setMonth] = useState(lesson?.month ?? year.current);
  const [lessonId, setLessonId] = useState<string | null>(null);
  // The standalone page fills exactly the space left under the cabinet's top bar.
  const navigate = useNavigate();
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
      setStudentId(current => fixedStudentId ?? (lesson ? current : null) ?? (list.some(item => item.id === current) ? current : list[0]?.id ?? ''));
    }).catch(e => alive && setError(e instanceof Error ? e.message : String(e)));
    return () => { alive = false; };
  }, []);

  // Inside the pupil profile the page address decides the pupil.
  useEffect(() => { if (fixedStudentId) setStudentId(fixedStudentId); }, [fixedStudentId]);
  const lessonPupil = lesson?.pupils.find(pupil => pupil.id === studentId);
  // On the lesson page a pupil missing from the skill list is still shown, with zeros.
  const student = students?.find(item => item.id === studentId)
    ?? (students && lessonPupil ? { id: lessonPupil.id, fullName: lessonPupil.name, grade: null, schoolType: null } : null);
  const candidates = student?.grade == null ? [] : boards.filter(board => board.grade === student.grade);
  const boardId = candidates.length === 1 ? candidates[0].id : null;

  useEffect(() => {
    setData(null); setLessonId(null);
    if (!student) return;
    let alive = true;
    const lessonStartsOf = (id: string) => api.lessons.savedGroupLessons().then(events => events
      .filter(event => event.studentId === id || (event.participantStudentIds ?? []).includes(id))
      .map(event => event.startsAt)).catch(() => [] as string[]);
    if (!boardId) {
      // Lesson page without a skill map for this pupil: zeros, but the homework calendar still works.
      if (!lesson) return;
      Promise.all([
        request<Homework[]>('GET', `/students/${student.id}/homeworks`).catch(() => [] as Homework[]),
        lessonStartsOf(student.id),
        loadHomeworkChecks(student.id),
      ]).then(([homeworks, lessonStarts, checks]) => alive && setData({ board: { title: '', grade: 0, nodes: [], edges: [] },
        mastery: {}, history: [], homeworks, plans: [], timeline: null, lessonStarts, checks }));
      return () => { alive = false; };
    }
    if (!fixedStudentId && !lesson) sessionStorage.setItem(STUDENT_KEY, student.id);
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
      lessonStartsOf(student.id),
      loadHomeworkChecks(student.id),
    ]).then(([board, snapshot, history, homeworks, plan, timeline, lessonStarts, checks]) => {
      if (!alive) return;
      setData({ board: board.data, mastery: snapshot.mastery ?? {}, history, homeworks, plans: plan.months ?? [], timeline, lessonStarts, checks });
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
    // Right answers this month: over every checked homework that started in the month.
    const monthIds = new Set(data.homeworks.filter(hw => hw.startDate.slice(0, 7) === month).map(hw => hw.id));
    const ready = data.checks.checks.filter(check => check.state === 'READY' && monthIds.has(check.homeworkId) && (check.total ?? 0) > 0);
    const answerCorrect = ready.reduce((sum, check) => sum + (check.correct ?? 0), 0);
    const answerTotal = ready.reduce((sum, check) => sum + (check.total ?? 0), 0);
    const answers = { correct: answerCorrect, total: answerTotal, homeworks: ready.length,
      percent: answerTotal ? Math.round(answerCorrect / answerTotal * 100) : null };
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
    return { skills, sections, points, carry, programme, programmeDelta, homework, homeworkBefore, answers,
      plan, planned: planned.map(chip), touched: touched.map(chip), topics, improved, weak, notStarted,
      notStartedTotal: notStarted.reduce((sum, item) => sum + item.count, 0) };
  }, [data, student, month, year]);

  const names = de ? MONTHS_DE : uk ? MONTHS_UK : MONTHS_RU, full = de ? FULL_DE : uk ? FULL_UK : FULL_RU;
  const monthIndex = Number(month.slice(5)) - 1;
  const delta = (value: number | null) => value == null ? '' : `${value >= 0 ? '+' : ''}${value} ${t('к прошлому', 'zum Vormonat', 'до попереднього')}`;
  // The school programme of any month for the plan window, with the percent at that month's end.
  const topicsFor = (key: string): PlanTopic[] => {
    if (!data || !student) return [];
    const titles = new Map(relevantSkills(data.board, student.schoolType).map(skill => [skill.id, skill.title]));
    const shown = key < year.current ? masteryAtMonthEnd(data.mastery, data.history, key) ?? data.mastery : data.mastery;
    return (data.plans.find(item => item.month === key)?.skillIds ?? []).filter(id => titles.has(id))
      .map(id => ({ id, title: titles.get(id) ?? id, mastery: id in shown ? shown[id] : null }));
  };
  const point = view?.points.find(item => item.lessonId === lessonId) ?? view?.points[view.points.length - 1] ?? null;

  const pupilSwitch = lesson && <div className="skills-ov__switch skills-ov__pupils" role="group" aria-label={t('Ученик', 'Schüler', 'Учень')}>
        {lesson.pupils.map(pupil => <button key={pupil.id} type="button" aria-pressed={pupil.id === studentId}
          className={pupil.id === studentId ? 'is-active' : ''} onClick={() => setStudentId(pupil.id)}>
          {pupil.name.trim().split(/\s+/)[0]}
        </button>)}
      </div>;
  return <div ref={root} className={lesson ? 'skills-ov skills-ov--embedded skills-ov--lesson' : fixedStudentId ? 'skills-ov skills-ov--embedded' : 'skills-ov'}>
    {lesson ? lesson.slot ? createPortal(pupilSwitch, lesson.slot) : <header className="skills-ov__bar">
      {pupilSwitch}
      {trailing && <div className="skills-ov__actions">{trailing}</div>}
    </header> : <header className="skills-ov__bar">
      {!fixedStudentId && <h1>{t('Карта навыков', 'Kompetenzen', 'Карта навичок')}</h1>}
      <select className="skills-ov__pupil" aria-label={t('Ученик', 'Schüler', 'Учень')} value={studentId}
        onChange={event => fixedStudentId ? navigate(`/students/${event.target.value}`) : setStudentId(event.target.value)}
        disabled={!students?.length}>
        {(students ?? []).map(item => <option key={item.id} value={item.id}>{item.fullName}</option>)}
      </select>
      {leading && <div className="skills-ov__actions">{leading}</div>}
      <div className="skills-ov__switch skills-ov__months" role="group" aria-label={t('Месяц', 'Monat', 'Місяць')}>
        {year.keys.map(key => <button key={key} type="button" aria-pressed={key === month}
          className={key === month ? 'is-active' : ''} onClick={() => setMonth(key)}>
          {names[Number(key.slice(5)) - 1]}
        </button>)}
      </div>
      <div className="skills-ov__switch" role="group" aria-label={t('Вид', 'Ansicht', 'Вигляд')}>
        <button type="button" className="is-active" aria-pressed="true">{t('Обзор', 'Überblick', 'Огляд')}</button>
        <button type="button" aria-pressed="false" onClick={onOpenTree}>{t('Дерево', 'Baum', 'Дерево')}</button>
      </div>
      {trailing && <div className="skills-ov__actions">{trailing}</div>}
    </header>}

    {error && <p className="skills-ov__note" role="alert">{error}</p>}
    {!error && !lesson && students && students.length === 0 && <p className="skills-ov__note">{t('У вас пока нет учеников.', 'Noch keine Schüler.', 'У вас поки немає учнів.')}</p>}
    {!error && !lesson && students && student && !boardId && <p className="skills-ov__note">
      {student.grade == null
        ? t('У ученика не указан класс. Укажите класс в профиле ученика.', 'Für den Schüler ist keine Klasse angegeben.', 'В учня не вказано клас. Вкажіть клас у профілі учня.')
        : t(`Для ${student.grade} класса нет карты навыков.`, `Für Klasse ${student.grade} gibt es keine Kompetenzkarte.`, `Для ${student.grade} класу немає карти навичок.`)}
    </p>}
    {!error && !view && !(students && !lesson && (students.length === 0 || (student && !boardId))) && <SkillsOverviewGridSkeleton label={t('Загрузка…', 'Lädt…', 'Завантаження…')} lesson={Boolean(lesson)} />}

    {/* The lesson's own cards stay even when this pupil has no statistics. */}
    {lesson && !view && belowNode}
    {view && <div className="skills-ov__grid">
      <div className="skills-ov__main">
        <div className="skills-ov__kpis">
          <Kpi label={t('Освоено программы', 'Stoff beherrscht', 'Засвоєно програми')} value={view.programme}
            hint={view.programme == null ? t('месяц ещё не начался', 'Monat hat noch nicht begonnen', 'місяць ще не почався') : delta(view.programmeDelta)} plain />
          <Kpi label={t('Правильные ответы', 'Richtige Antworten', 'Правильні відповіді')} value={view.answers.percent}
            hint={!data!.checks.enabled ? t('пока не считается', 'wird noch nicht berechnet', 'поки не рахується')
              : view.answers.percent == null ? t('нет проверенных домашек', 'keine geprüften Hausaufgaben', 'немає перевірених домашок')
              : `${view.answers.correct} ${t('из', 'von', 'з')} ${view.answers.total} · ${view.answers.homeworks} ${t('дом.', 'HA', 'дом.')}`} />
          <Kpi label={t('Домашка вовремя', 'Hausaufgaben pünktlich', 'Домашка вчасно')} value={view.homework.percent}
            hint={view.homework.percent == null ? t('нет сданных или просроченных', 'keine fälligen Aufgaben', 'немає зданих або прострочених')
              : [`${view.homework.onTime} ${t('из', 'von', 'з')} ${view.homework.total}`,
                view.homeworkBefore == null ? '' : delta(view.homework.percent - view.homeworkBefore)].filter(Boolean).join(' · ')} />
        </div>

        <section className="skills-ov__card skills-ov__chart">
          <div className="skills-ov__card-head">
            <h2>{t('Прогресс по урокам', 'Fortschritt nach Unterricht', 'Прогрес за уроками')}</h2>
            {view.points.length > 0 && <span>{t('Нажмите на точку, чтобы увидеть урок', 'Punkt antippen, um die Stunde zu sehen', 'Натисніть на точку, щоб побачити урок')}</span>}
          </div>
          {view.points.length === 0 && !view.carry
            ? <p className="skills-ov__empty">{t('В этом месяце нет уроков с оценёнными навыками.', 'In diesem Monat kein Unterricht mit bewerteten Kompetenzen.', 'Цього місяця немає уроків з оціненими навичками.')}</p>
            : <>
              <LessonChart points={view.points} carry={view.carry} month={month} selected={point?.lessonId ?? null} onSelect={setLessonId} locale={de ? 'de-DE' : uk ? 'uk-UA' : 'ru-RU'} />
              {point && <div className="skills-ov__lesson">
                <strong>{new Date(point.at).toLocaleDateString(de ? 'de-DE' : uk ? 'uk-UA' : 'ru-RU', { day: 'numeric', month: 'short', timeZone: 'Europe/Berlin' })}
                  {point.changes.length ? t(', поднялись:', ', gestiegen:', ', покращилися:') : t(': без изменений', ': keine Änderung', ': без змін')}</strong>
                {point.changes.slice(0, 3).map(change => <span key={change.skillId} className="skills-ov__rise">
                  {change.title} <b>+{change.delta}%</b></span>)}
              </div>}
            </>}
        </section>

        {lesson && belowNode}
        {!lesson && <div className="skills-ov__pair">
          <section className="skills-ov__card">
            <div className="skills-ov__card-head">
              <h2>{t('Темы', 'Themen', 'Теми')}: {full[monthIndex]}</h2>
              {student && <button type="button" className="skills-ov__plan-btn"
                onClick={() => setPlanOpen(true)}>{t('План обучения', 'Lernplan', 'План навчання')}</button>}
            </div>
            {view.topics.length === 0
              ? <p className="skills-ov__empty">{t('На этот месяц тем в плане нет.', 'Für diesen Monat sind keine Themen geplant.', 'На цей місяць тем у плані немає.')}</p>
              : <ul className="skills-ov__rows skills-ov__topics">
                {view.topics.map(item => <li key={item.id}>
                  <i data-level={level(item.mastery)} /><span>{item.title}</span>
                  <b>{item.mastery == null ? '0%' : `${item.mastery}%`}</b>
                </li>)}
              </ul>}
          </section>

          <section className="skills-ov__card">
            <div className="skills-ov__card-head"><h2>{t('Что сделали', 'Was geschafft wurde', 'Що зробили')}</h2></div>
            {view.improved.length === 0
              ? <p className="skills-ov__empty">{month > year.current
                ? t('Месяц ещё не начался.', 'Der Monat hat noch nicht begonnen.', 'Місяць ще не почався.')
                : t('В этом месяце темы пока не улучшились.', 'In diesem Monat hat sich noch kein Thema verbessert.', 'Цього місяця теми поки не покращилися.')}</p>
              : <>
                <h3>{t('Улучшилось за месяц', 'Im Monat verbessert', 'Покращилося за місяць')}: {view.improved.length}</h3>
                <ul className="skills-ov__rows skills-ov__topics">
                  {view.improved.map(item => <li key={item.id}>
                    <i data-level={level(item.to)} /><span>{item.title}</span>
                    <small>{item.from}% → {item.to}%</small><b>+{item.to - item.from}%</b>
                  </li>)}
                </ul>
              </>}
          </section>
        </div>}
      </div>

      <HomeworkCalendar month={month} lessonStarts={data!.lessonStarts} homeworks={data!.homeworks} checks={data!.checks}
        studentId={student?.id ?? null} de={de} />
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
    aria-label={locale.startsWith('de') ? 'Fortschritt nach Unterricht' : locale.startsWith('uk') ? 'Прогрес за уроками' : 'Прогресс по урокам'}>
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

/**
 * The overview before its data: the same three figures, chart card, two lists and calendar card
 * on the same places, only empty and shimmering.
 */
export function SkillsOverviewGridSkeleton({ label, lesson }: { label: string; lesson?: boolean }) {
  return <div className="skills-ov__grid mc-skeleton-real" role="status" aria-label={label}>
    <div className="skills-ov__main">
      <div className="skills-ov__kpis">
        {[0, 1, 2].map(i => <div key={i} className="skills-ov__card skills-ov__kpi" data-tone="none">
          <span><SkeletonText width="60%" /></span>
          <p><strong><SkeletonText width={58} /></strong><small><SkeletonText width={96} /></small></p>
          <div className="skills-ov__bar-track"><div style={{ width: 0 }} /></div>
        </div>)}
      </div>
      <section className="skills-ov__card skills-ov__chart">
        <div className="skills-ov__card-head"><h2><SkeletonText width={170} /></h2></div>
        <span className="mc-skeleton mc-skeleton-block" style={{ height: 146 }} />
      </section>
      {!lesson && <div className="skills-ov__pair">
        {[0, 1].map(i => <section key={i} className="skills-ov__card">
          <h2><SkeletonText width={150} /></h2>
          {[0, 1, 2].map(row => <p key={row}><SkeletonText width={`${80 - row * 14}%`} /></p>)}
        </section>)}
      </div>}
    </div>
    <aside className="skills-ov__card skills-ov__calendar"><span className="mc-skeleton mc-skeleton-block" style={{ height: 230 }} /></aside>
  </div>;
}

/** The whole overview block before its data, for places that do not have the page itself yet. */
export function SkillsOverviewSkeleton({ label, lesson }: { label: string; lesson?: boolean }) {
  return <div className={lesson ? 'skills-ov skills-ov--embedded skills-ov--lesson' : 'skills-ov skills-ov--embedded'}>
    {!lesson && <header className="skills-ov__bar"><span className="mc-skeleton" style={{ width: 200, height: 44, borderRadius: 999 }} /></header>}
    <SkillsOverviewGridSkeleton label={label} lesson={lesson} />
  </div>;
}
