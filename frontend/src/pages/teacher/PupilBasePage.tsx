import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { api, request } from '../../api/client';
import type { GroupLesson, Homework, StudentListItem } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';
import { SkeletonText } from '../../components/Skeleton';
import { HomeworkCalendar } from './HomeworkCalendar';
import { dayKey, homeworkMark, homeworkOnTime, monthKey, schoolYearMonths, tone, type HomeworkMark } from './skillsOverview';
import './skills-overview.css';
import './pupil-base.css';
import { PupilHomeworkDialog } from './PupilHomeworkDialog';

const MONTHS: Record<'RU' | 'DE' | 'UK', string[]> = {
  RU: ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'],
  DE: ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'],
  UK: ['Січ', 'Лют', 'Бер', 'Кві', 'Тра', 'Чер', 'Лип', 'Сер', 'Вер', 'Жов', 'Лис', 'Гру'],
};

/** How much of the month's due homework was handed in at all, on time or late. */
export function homeworkHandedIn(homeworks: readonly Homework[], key?: string): { done: number; total: number; percent: number | null } {
  // Without a month: every homework the pupil ever had to hand in.
  const due = homeworks.filter(hw => (key == null || monthKey(hw.deadlineAt) === key) && (hw.submitted || hw.overdue));
  const done = due.filter(hw => hw.submitted).length;
  return { done, total: due.length, percent: due.length ? Math.round(done / due.length * 100) : null };
}

/**
 * One pupil in the base service, on one screen: homework numbers of the month, the month's
 * lessons and homework, and the small calendar with a preview of the chosen day's homework.
 * It needs neither the skill map nor any checking by AI.
 */
/** One action of the three-dots menu at the end of the pupil's top bar. */
export type PupilMenuItem = { label: string; onSelect: () => void; disabled?: boolean };
/**
 * On a lesson's page the same blocks show the lesson's pupils: a switch between them goes into
 * `slot` (the lesson's top line), the month is the lesson's, and `below` (the lesson's workbooks)
 * stands where the pupil's own page lists lessons and homework. `refreshKey` reloads the homework.
 */
export type PupilBaseLesson = { pupils: { id: string; name: string }[]; month: string; slot?: HTMLElement | null; below?: ReactNode; refreshKey?: number;
  /** Stands at the top beside the pupil's share of handed-in homework: the lesson's recording. */ media?: ReactNode };
export function PupilBasePage({ studentId: ownStudentId = '', menu = [], lesson: lessonView }: { studentId?: string; menu?: PupilMenuItem[]; lesson?: PupilBaseLesson }) {
  const [picked, setPicked] = useState('');
  const studentId = lessonView ? (lessonView.pupils.find(pupil => pupil.id === picked) ?? lessonView.pupils[0])?.id ?? '' : ownStudentId;
  const { language } = useI18n();
  const de = language === 'DE';
  const t = (ru: string, german: string, ukrainian: string) => de ? german : language === 'UK' ? ukrainian : ru;
  const locale = de ? 'de-DE' : language === 'UK' ? 'uk-UA' : 'ru-RU';
  const navigate = useNavigate();
  const year = useMemo(() => schoolYearMonths(new Date()), []);
  const [ownMonth, setMonth] = useState(year.current);
  const month = lessonView?.month ?? ownMonth;
  const [pupils, setPupils] = useState<StudentListItem[]>([]);
  const [homeworks, setHomeworks] = useState<Homework[] | null>(null);
  const [lessons, setLessons] = useState<GroupLesson[]>([]);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  const loadedFor = useRef('');
  const root = useRef<HTMLDivElement>(null);
  // The page fills exactly the height left under whatever stands above it, so nothing scrolls.
  useLayoutEffect(() => {
    const fit = () => {
      const element = root.current;
      if (!element) return;
      // Leave exactly the page's own bottom padding under the block, so the page itself never scrolls.
      const main = element.closest('main');
      const below = main ? parseFloat(getComputedStyle(main).paddingBottom) || 0 : 16;
      element.style.setProperty('--skills-ov-offset', `${Math.ceil(element.getBoundingClientRect().top + window.scrollY + below)}px`);
    };
    fit();
    window.addEventListener('resize', fit);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
    observer?.observe(document.body);
    return () => { window.removeEventListener('resize', fit); observer?.disconnect(); };
  }, []);

  useEffect(() => {
    if (lessonView) return;
    let alive = true;
    api.students.list().then(list => { if (alive) setPupils(list); }).catch(() => { /* The switch simply stays with this pupil. */ });
    return () => { alive = false; };
  }, [Boolean(lessonView)]);

  useEffect(() => {
    let alive = true;
    if (!studentId) { setHomeworks([]); setLessons([]); return; }
    // Another pupil starts empty; after creating homework the lists refresh in place.
    if (loadedFor.current !== studentId) { setHomeworks(null); setLessons([]); }
    setError('');
    Promise.all([
      request<Homework[]>('GET', `/students/${studentId}/homeworks`),
      api.lessons.savedGroupLessons().catch(() => [] as GroupLesson[]),
    ]).then(([list, events]) => {
      if (!alive) return;
      loadedFor.current = studentId;
      setHomeworks(list);
      setLessons(events.filter(event => event.studentId === studentId || (event.participantStudentIds ?? []).includes(studentId)));
    }).catch(e => { if (alive) { setHomeworks([]); setError(e instanceof Error ? e.message : String(e)); } });
    return () => { alive = false; };
  }, [studentId, revision, lessonView?.refreshKey]);

  const loading = homeworks === null;
  const list = homeworks ?? [];
  // While loading: the same rows on the same place, only empty and shimmering.
  const rows = <ul className="pupil-base__list" aria-hidden="true">{[0, 1, 2].map(i => <li key={i}><a>
    <time><SkeletonText width={44} /></time><span><strong><SkeletonText width={`${70 - i * 12}%`} /></strong></span><em className="mc-skeleton">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</em>
  </a></li>)}</ul>;
  const onTime = homeworkOnTime(list, month);
  const handedIn = homeworkHandedIn(list, month);
  const allHandedIn = homeworkHandedIn(list);
  const monthLessons = lessons.filter(lesson => monthKey(lesson.startsAt) === month).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const monthHomeworks = list.filter(hw => hw.startDate.slice(0, 7) === month).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const now = Date.now();
  const held = monthLessons.filter(lesson => new Date(lesson.endsAt).getTime() <= now).length;
  const today = dayKey(new Date());
  const day = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'Europe/Berlin' });
  const time = (iso: string) => new Date(iso).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });
  const markText: Record<HomeworkMark, string> = {
    onTime: t('сдана вовремя', 'pünktlich', 'здана вчасно'), late: t('сдана с опозданием', 'zu spät', 'здана із запізненням'),
    missed: t('не сдана', 'nicht abgegeben', 'не здана'), pending: t('задана', 'offen', 'задана'),
  };

  const pupilSwitch = lessonView && lessonView.pupils.length > 1 && <div className="skills-ov__switch skills-ov__pupils" role="group" aria-label={t('Ученик', 'Schüler', 'Учень')}>
    {lessonView.pupils.map(pupil => <button key={pupil.id} type="button" aria-pressed={pupil.id === studentId}
      className={pupil.id === studentId ? 'is-active' : ''} onClick={() => setPicked(pupil.id)}>{pupil.name.trim().split(/\s+/)[0]}</button>)}
  </div>;
  return <div ref={root} className={lessonView ? 'skills-ov skills-ov--embedded skills-ov--lesson pupil-base' : 'skills-ov skills-ov--embedded pupil-base'}>
    {lessonView ? pupilSwitch && (lessonView.slot ? createPortal(pupilSwitch, lessonView.slot) : <header className="skills-ov__bar">{pupilSwitch}</header>) : <header className="skills-ov__bar">
      <select className="skills-ov__pupil" aria-label={t('Ученик', 'Schüler', 'Учень')} value={studentId}
        onChange={event => navigate(`/students/${event.target.value}`)}>
        {!pupils.some(pupil => pupil.id === studentId) && <option value={studentId}>…</option>}
        {pupils.map(pupil => <option key={pupil.id} value={pupil.id}>{pupil.fullName}</option>)}
      </select>
      <div className="skills-ov__switch skills-ov__months" role="group" aria-label={t('Месяц', 'Monat', 'Місяць')}>
        {year.keys.map(key => <button key={key} type="button" aria-pressed={key === month}
          className={key === month ? 'is-active' : ''} onClick={() => setMonth(key)}>{MONTHS[language][Number(key.slice(5)) - 1]}</button>)}
      </div>
      <div className="skills-ov__actions">
        <button type="button" className="btn" onClick={() => setCreating(true)}>{t('Создать домашку', 'Hausaufgabe erstellen', 'Створити домашку')}</button>
        {menu.length > 0 && <div className="pupil-base__more" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false); }}>
          <button type="button" className="teacher-more-btn" aria-label={t('Дополнительные действия', 'Weitere Aktionen', 'Додаткові дії')} aria-expanded={menuOpen} onClick={() => setMenuOpen(value => !value)}>⋮</button>
          {menuOpen && <div className="teacher-student-menu">
            {menu.map(item => <button key={item.label} type="button" disabled={item.disabled} onClick={() => { setMenuOpen(false); item.onSelect(); }}>{item.label}</button>)}
          </div>}
        </div>}
      </div>
      <PupilHomeworkDialog studentId={studentId} open={creating} onClose={() => setCreating(false)} onCreated={() => setRevision(value => value + 1)} />
    </header>}
    {error && <p className="skills-ov__note" role="alert">{error}</p>}
    <div className="skills-ov__grid">
      <div className="skills-ov__main">
        {lessonView ? <div className="pupil-base__lesson-top">
          {lessonView.media}
          <section className="skills-ov__card skills-ov__kpi pupil-base__share" data-tone={loading || allHandedIn.percent == null ? 'none' : tone(allHandedIn.percent)}>
            <span>{t('Домашка сдана', 'Hausaufgaben abgegeben', 'Домашку здано')}</span>
            <p>{loading ? <strong><SkeletonText width={70} /></strong> : <strong>{allHandedIn.percent == null ? '—' : `${allHandedIn.percent}%`}</strong>}</p>
            <small>{loading ? <SkeletonText width={110} /> : allHandedIn.percent == null ? t('пока нечего сдавать', 'noch nichts fällig', 'поки нічого здавати')
              : `${allHandedIn.done} ${t('из', 'von', 'з')} ${allHandedIn.total} ${t('за всё время', 'insgesamt', 'за весь час')}`}</small>
            <div className="skills-ov__bar-track"><div style={{ width: `${loading ? 0 : allHandedIn.percent ?? 0}%` }} /></div>
          </section>
        </div> : <div className="skills-ov__kpis">
          <Stat loading={loading} label={t('Домашка вовремя', 'Hausaufgaben pünktlich', 'Домашка вчасно')} percent={onTime.percent}
            hint={onTime.percent == null ? t('нет сданных или просроченных', 'keine fälligen Aufgaben', 'немає зданих або прострочених') : `${onTime.onTime} ${t('из', 'von', 'з')} ${onTime.total}`} />
          <Stat loading={loading} label={t('Домашка сдана', 'Hausaufgaben abgegeben', 'Домашку здано')} percent={handedIn.percent}
            hint={handedIn.percent == null ? t('нет сданных или просроченных', 'keine fälligen Aufgaben', 'немає зданих або прострочених') : `${handedIn.done} ${t('из', 'von', 'з')} ${handedIn.total}`} />
          {<Stat loading={loading} label={t('Уроки в этом месяце', 'Unterricht in diesem Monat', 'Уроки цього місяця')} count={monthLessons.length}
            hint={monthLessons.length ? `${t('прошло', 'gehalten', 'проведено')} ${held}` : t('пока не запланированы', 'noch nicht geplant', 'ще не заплановано')} />}
        </div>}
        {lessonView ? lessonView.below : <div className="skills-ov__pair">
          <section className="skills-ov__card">
            <h2>{t('Уроки', 'Unterricht', 'Уроки')}</h2>
            {loading ? rows : monthLessons.length === 0
              ? <p className="skills-ov__empty">{t('В этом месяце уроков нет.', 'In diesem Monat gibt es keinen Unterricht.', 'Цього місяця уроків немає.')}</p>
              : <ul className="pupil-base__list">
                {monthLessons.map(lesson => <li key={lesson.eventId}>
                  <Link to={`/teacher/lessons/${encodeURIComponent(lesson.eventId)}`}>
                    <time>{day(lesson.startsAt)}<small>{time(lesson.startsAt)}</small></time>
                    <span><strong>{lesson.title}</strong>{lesson.groupName && <small>{lesson.groupName}</small>}</span>
                    <em data-mark={new Date(lesson.endsAt).getTime() <= now ? 'done' : dayKey(lesson.startsAt) === today ? 'today' : 'pending'}>
                      {new Date(lesson.endsAt).getTime() <= now ? t('прошёл', 'gehalten', 'проведено') : dayKey(lesson.startsAt) === today ? t('сегодня', 'heute', 'сьогодні') : t('запланирован', 'geplant', 'заплановано')}
                    </em>
                  </Link>
                </li>)}
              </ul>}
          </section>
          <section className="skills-ov__card">
            <h2>{t('Домашка', 'Hausaufgaben', 'Домашка')}</h2>
            {loading ? rows
              : monthHomeworks.length === 0
                ? <p className="skills-ov__empty">{t('В этом месяце домашек нет.', 'In diesem Monat gibt es keine Hausaufgaben.', 'Цього місяця домашок немає.')}</p>
                : <ul className="pupil-base__list">
                  {monthHomeworks.map(hw => { const mark = homeworkMark(hw); return <li key={hw.id}>
                    <Link to={`/teacher/students/${studentId}/homeworks/${hw.id}`}>
                      <time>{day(`${hw.startDate.slice(0, 10)}T12:00:00`)}</time>
                      <span><strong>{hw.worksheetFilename ?? t('Домашнее задание', 'Hausaufgabe', 'Домашнє завдання')}</strong></span>
                      <em data-mark={mark}>{markText[mark]}</em>
                    </Link>
                  </li>; })}
                </ul>}
          </section>
        </div>}
      </div>
      <HomeworkCalendar month={month} lessonStarts={lessons.map(lesson => lesson.startsAt)} homeworks={list} studentId={studentId} de={de} withoutScore />
    </div>
  </div>;
}

function Stat({ label, percent, count, hint, loading }: { label: string; percent?: number | null; count?: number; hint: string; loading?: boolean }) {
  const shade = loading ? 'none' : count != null ? 'plain' : percent == null ? 'none' : tone(percent);
  return <div className="skills-ov__card skills-ov__kpi" data-tone={shade}>
    <span>{label}</span>
    <p>{loading ? <><strong><SkeletonText width={58} /></strong><small><SkeletonText width={96} /></small></>
      : <><strong>{count != null ? count : percent == null ? '—' : `${percent}%`}</strong><small>{hint}</small></>}</p>
    {count == null && <div className="skills-ov__bar-track"><div style={{ width: `${percent ?? 0}%` }} /></div>}
  </div>;
}
