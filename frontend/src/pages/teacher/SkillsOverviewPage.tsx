import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { request } from '../../api/client';
import type { Homework } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';
import type { ServerLessonPoint } from './skillsOverview';
import {
  buildSections, fromServerTimeline, homeworkOnTime, lessonPoints, masteryAtMonthEnd, overallPercent,
  relevantSkills, schoolYearMonths, skillsTouchedInMonth, tone, MASTERED_FROM,
  type BoardData, type HistoryEntry, type Mastery, type Section,
} from './skillsOverview';
import './skills-overview.css';

interface StudentOption { id: string; fullName: string; grade: number | null; schoolType: string | null }
interface BoardSummary { id: string; title: string; grade: number }
interface MonthPlan { month: string; skillIds: string[]; source: string | null; calendarStatus: string | null }
interface Loaded {
  board: BoardData; mastery: Mastery; history: HistoryEntry[]; homeworks: Homework[]; plans: MonthPlan[];
  /** The timeline parents see, straight from the server; null when it could not be loaded. */
  timeline: ServerLessonPoint[] | null;
}

const STUDENT_KEY = 'mindcrafti.skillsOverview.student';
const MONTHS_RU = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
const MONTHS_DE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const FULL_RU = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const FULL_DE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

function level(mastery: number | null): 'done' | 'work' | 'none' {
  return mastery == null ? 'none' : mastery >= MASTERED_FROM ? 'done' : 'work';
}

/** The owner's one-screen overview of a pupil's skills map. */
export function SkillsOverviewPage({ onOpenTree, fixedStudentId }: { onOpenTree: () => void; fixedStudentId?: string }) {
  const { language } = useI18n();
  const de = language === 'DE';
  const t = (ru: string, german: string) => de ? german : ru;
  const [students, setStudents] = useState<StudentOption[] | null>(null);
  const [boards, setBoards] = useState<BoardSummary[]>([]);
  const [studentId, setStudentId] = useState<string>(() => fixedStudentId ?? sessionStorage.getItem(STUDENT_KEY) ?? '');
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const year = useMemo(() => schoolYearMonths(new Date()), []);
  const [month, setMonth] = useState(year.current);
  const [lessonId, setLessonId] = useState<string | null>(null);
  const [sectionId, setSectionId] = useState<string | null>(null);
  // The standalone page fills exactly the space left under the cabinet's top bar.
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (fixedStudentId) return;
    const fit = () => {
      const element = root.current;
      if (element) element.style.setProperty('--skills-ov-offset', `${Math.round(element.getBoundingClientRect().top + window.scrollY) + 16}px`);
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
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

  const student = students?.find(item => item.id === studentId) ?? null;
  const candidates = student?.grade == null ? [] : boards.filter(board => board.grade === student.grade);
  const boardId = candidates.length === 1 ? candidates[0].id : null;

  useEffect(() => {
    setData(null); setLessonId(null); setSectionId(null);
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
    ]).then(([board, snapshot, history, homeworks, plan, timeline]) => {
      if (!alive) return;
      setData({ board: board.data, mastery: snapshot.mastery ?? {}, history, homeworks, plans: plan.months ?? [], timeline });
    }).catch(e => alive && setError(e instanceof Error ? e.message : String(e)))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [student?.id, boardId, year.schoolYearStart]); // eslint-disable-line react-hooks/exhaustive-deps

  const view = useMemo(() => {
    if (!data || !student) return null;
    const skills = relevantSkills(data.board, student.schoolType);
    const ids = skills.map(skill => skill.id);
    const sections = buildSections(data.board, skills, data.mastery);
    const points = (data.timeline ? fromServerTimeline(data.timeline)
      : lessonPoints(data.mastery, data.history, skills)).slice(-12);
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
    const touched = [...skillsTouchedInMonth(data.history, month)].filter(id => titles.has(id) && !plannedSet.has(id));
    const weak = skills.filter(skill => skill.id in data.mastery && data.mastery[skill.id] < 50)
      .sort((a, b) => data.mastery[a.id] - data.mastery[b.id]).slice(0, 4)
      .map(skill => ({ id: skill.id, title: skill.title, mastery: data.mastery[skill.id] }));
    const notStarted = sections.map(section => ({ id: section.id, title: section.title,
      count: section.skills.filter(skill => skill.mastery == null).length })).filter(item => item.count > 0);
    return { skills, sections, points, programme, programmeDelta, homework, homeworkBefore,
      plan, planned: planned.map(chip), touched: touched.map(chip), weak, notStarted,
      notStartedTotal: notStarted.reduce((sum, item) => sum + item.count, 0) };
  }, [data, student, month, year]);

  const names = de ? MONTHS_DE : MONTHS_RU, full = de ? FULL_DE : FULL_RU;
  const monthIndex = Number(month.slice(5)) - 1;
  const delta = (value: number | null) => value == null ? '' : `${value >= 0 ? '+' : ''}${value} ${t('к прошлому', 'zum Vormonat')}`;
  const point = view?.points.find(item => item.lessonId === lessonId) ?? view?.points[view.points.length - 1] ?? null;
  const section = view?.sections.find(item => item.id === sectionId) ?? null;

  return <div ref={root} className={fixedStudentId ? 'skills-ov skills-ov--embedded' : 'skills-ov'}>
    <header className="skills-ov__bar">
      <h1>{t('Карта навыков', 'Kompetenzen')}</h1>
      {!fixedStudentId && <select className="skills-ov__pupil" aria-label={t('Ученик', 'Schüler')} value={studentId}
        onChange={event => setStudentId(event.target.value)} disabled={!students?.length}>
        {(students ?? []).map(item => <option key={item.id} value={item.id}>
          {item.fullName}{item.grade != null ? ` · ${item.grade} ${t('кл.', 'Kl.')}` : ''}
        </option>)}
      </select>}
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
    </header>

    {error && <p className="skills-ov__note" role="alert">{error}</p>}
    {!error && students && students.length === 0 && <p className="skills-ov__note">{t('У вас пока нет учеников.', 'Noch keine Schüler.')}</p>}
    {!error && students && student && !boardId && <p className="skills-ov__note">
      {student.grade == null
        ? t('У ученика не указан класс. Укажите класс в профиле ученика.', 'Für den Schüler ist keine Klasse angegeben.')
        : t(`Для ${student.grade} класса нет карты навыков.`, `Für Klasse ${student.grade} gibt es keine Kompetenzkarte.`)}
    </p>}
    {loading && !view && <p className="skills-ov__note">{t('Загрузка…', 'Lädt…')}</p>}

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
          {view.points.length === 0
            ? <p className="skills-ov__empty">{t('Пока нет уроков с оценёнными навыками.', 'Noch kein Unterricht mit bewerteten Kompetenzen.')}</p>
            : <>
              <LessonChart points={view.points} selected={point?.lessonId ?? null} onSelect={setLessonId} locale={de ? 'de-DE' : 'ru-RU'} />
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
            <h2>{t('Темы', 'Themen')}: {full[monthIndex]}</h2>
            {view.planned.length > 0 && <div className="skills-ov__block">
              <h3>{t('По плану на месяц', 'Monatsplan')}</h3>
              <Chips items={view.planned} max={6} />
              {view.plan?.source && <p className="skills-ov__source">{t('Источник', 'Quelle')}: {view.plan.source}
                {view.plan.calendarStatus && view.plan.calendarStatus !== 'SCHOOL_CONFIRMED' ? t(' · не подтверждено школой', ' · nicht von der Schule bestätigt') : ''}</p>}
            </div>}
            {view.touched.length > 0 && <div className="skills-ov__block">
              <h3>{view.planned.length > 0 ? t('Проходили вне плана', 'Außerhalb des Plans') : t('Проходили в этом месяце', 'In diesem Monat behandelt')}</h3>
              <Chips items={view.touched} max={4} />
            </div>}
            {view.planned.length === 0 && view.touched.length === 0 &&
              <p className="skills-ov__empty">{t('В этом месяце нет плана и оценённых тем.', 'Kein Plan und keine bewerteten Themen in diesem Monat.')}</p>}
          </section>

          <section className="skills-ov__card">
            <h2>{t('Что осталось', 'Was bleibt')}</h2>
            <div className="skills-ov__block">
              <h3>{t('Подтянуть: освоение ниже 50%', 'Nachholen: unter 50%')}</h3>
              {view.weak.length === 0 ? <p className="skills-ov__empty">{t('Слабых тем нет.', 'Keine schwachen Themen.')}</p>
                : <div className="skills-ov__chips">{view.weak.map(item => <span key={item.id} className="skills-ov__chip">
                  <i data-level="work" />{item.title}<b data-tone={tone(item.mastery)}>{item.mastery}%</b></span>)}</div>}
            </div>
            <div className="skills-ov__block">
              <h3>{t('Ещё не проходили', 'Noch nicht behandelt')}: {view.notStartedTotal} {t('из', 'von')} {view.skills.length}</h3>
              <ul className="skills-ov__rows">
                {view.notStarted.slice(0, 7).map(item => <li key={item.id}><i data-level="none" /><span>{item.title}</span><b>{item.count}</b></li>)}
              </ul>
            </div>
          </section>
        </div>
      </div>

      <aside className="skills-ov__card skills-ov__sections">
        {section ? <SectionDetail section={section} onBack={() => setSectionId(null)} back={t('Все разделы', 'Alle Bereiche')} de={de} />
          : <>
            <div className="skills-ov__card-head">
              <h2>{t('Разделы программы', 'Bereiche')}</h2>
              <span className="skills-ov__legend"><i data-level="done" />{t('освоен', 'beherrscht')}<i data-level="work" />{t('в работе', 'in Arbeit')}</span>
            </div>
            <div className="skills-ov__section-list">
              {view.sections.map(item => <button key={item.id} type="button" onClick={() => setSectionId(item.id)}>
                <span>{item.title}</span>
                <b data-tone={item.percent === 0 ? 'none' : tone(item.percent)}>{item.percent}%</b>
                <span className="skills-ov__dots" aria-hidden="true">{item.skills.slice(0, 24).map(skill => <i key={skill.id} data-level={level(skill.mastery)} />)}</span>
              </button>)}
            </div>
          </>}
      </aside>
    </div>}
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

function Chips({ items, max }: { items: { id: string; title: string; level: string }[]; max: number }) {
  return <div className="skills-ov__chips">
    {items.slice(0, max).map(item => <span key={item.id} className="skills-ov__chip"><i data-level={item.level} />{item.title}</span>)}
    {items.length > max && <span className="skills-ov__chip">+{items.length - max}</span>}
  </div>;
}

function SectionDetail({ section, onBack, back, de }: { section: Section; onBack: () => void; back: string; de: boolean }) {
  return <>
    <button type="button" className="skills-ov__back" onClick={onBack}>‹ {back}</button>
    <div className="skills-ov__card-head"><h2>{section.title}</h2><b data-tone={section.percent === 0 ? 'none' : tone(section.percent)}>{section.percent}%</b></div>
    <ul className="skills-ov__skills">
      {section.skills.map(skill => <li key={skill.id}>
        <i data-level={level(skill.mastery)} />
        <span>{skill.title}{de && skill.de ? <small>{skill.de}</small> : null}</span>
        <b data-tone={skill.mastery == null ? 'none' : tone(skill.mastery)}>{skill.mastery == null ? '—' : `${skill.mastery}%`}</b>
      </li>)}
    </ul>
  </>;
}

function LessonChart({ points, selected, onSelect, locale }: {
  points: { lessonId: string; title: string; at: string; percent: number }[];
  selected: string | null; onSelect: (id: string) => void; locale: string;
}) {
  const width = 900, left = 44, right = 880, top = 14, bottom = 150;
  const max = Math.max(50, Math.ceil(Math.max(...points.map(point => point.percent)) / 25) * 25);
  const x = (index: number) => points.length === 1 ? (left + right) / 2 : left + index * (right - left) / (points.length - 1);
  const y = (value: number) => bottom - value / max * (bottom - top);
  const day = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'Europe/Berlin' });
  const labelEvery = Math.ceil(points.length / 6);
  return <svg className="skills-ov__svg" viewBox={`0 0 ${width} 180`} preserveAspectRatio="none" role="group"
    aria-label={locale.startsWith('de') ? 'Fortschritt nach Unterricht' : 'Прогресс по урокам'}>
    {[0, max / 2, max].map(tick => <g key={tick}>
      <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} className="skills-ov__gridline" />
      <text x={left - 8} y={y(tick) + 4} textAnchor="end">{tick}%</text>
    </g>)}
    <path d={points.map((point, index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)},${y(point.percent).toFixed(1)}`).join(' ')} className="skills-ov__line" />
    {points.map((point, index) => {
      const active = point.lessonId === selected;
      return <g key={point.lessonId} role="button" tabIndex={0} aria-pressed={active}
        aria-label={`${point.title}, ${day(point.at)}, ${point.percent}%`} className="skills-ov__point"
        onClick={() => onSelect(point.lessonId)}
        onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(point.lessonId); } }}>
        {active && <line x1={x(index)} x2={x(index)} y1={top} y2={bottom} className="skills-ov__guide" />}
        <circle cx={x(index)} cy={y(point.percent)} r="16" className="skills-ov__hit" />
        <circle cx={x(index)} cy={y(point.percent)} r={active ? 6 : 4} className="skills-ov__dot" />
        {(index % labelEvery === 0 || index === points.length - 1) && <text x={x(index)} y="172" textAnchor="middle">{day(point.at)}</text>}
      </g>;
    })}
  </svg>;
}
