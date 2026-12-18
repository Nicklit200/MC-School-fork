import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import type { GroupLesson, Homework, StudentLessonHistoryItem } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';
import { getSchoolDateString } from '../../lib/homeworkHistory';
import { buildStudentCalendarLessons, resolveCalendarLessonStatus } from '../../lib/studentCalendar';

const percent = (done: number, all: number) => all <= 0 ? 0 : Math.round((done / all) * 100);

/**
 * The three figures at the top of a pupil's page: lessons held this month,
 * lessons held in total, and PDF homework handed in. Lessons are counted the
 * same way as in the pupil's calendar, so the numbers match what it shows.
 */
export function StudentTopStats({ studentId, homeworks, loading, de }: { studentId: string; homeworks: Homework[]; loading: boolean; de: boolean }) {
  const { language } = useI18n();
  const uk = !de && language === 'UK';
  const navigate = useNavigate();
  const [lessons, setLessons] = useState<{ schedule: GroupLesson[]; history: StudentLessonHistoryItem[] } | null>(null);
  useEffect(() => {
    let cancelled = false;
    setLessons(null);
    Promise.allSettled([api.lessons.savedGroupLessons(), api.students.lessonHistory(studentId)]).then(([schedule, history]) => {
      if (cancelled) return;
      setLessons({
        schedule: schedule.status === 'fulfilled' && Array.isArray(schedule.value) ? schedule.value : [],
        history: history.status === 'fulfilled' && Array.isArray(history.value) ? history.value : [],
      });
    });
    return () => { cancelled = true; };
  }, [studentId]);

  const figures = useMemo(() => {
    const now = new Date();
    const today = getSchoolDateString(now);
    const month = today.slice(0, 7);
    const all = lessons ? buildStudentCalendarLessons(lessons.schedule, lessons.history, studentId) : [];
    const inMonth = all.filter(lesson => getSchoolDateString(new Date(lesson.startsAt)).slice(0, 7) === month);
    const held = (list: typeof all) => list.filter(lesson => resolveCalendarLessonStatus(lesson, now) === 'COMPLETED').length;
    const due = homeworks.filter(homework => homework.hasWorksheet && homework.startDate <= today);
    const dueInMonth = due.filter(homework => homework.startDate.slice(0, 7) === month);
    const handedIn = (list: Homework[]) => list.filter(homework => homework.submitted).length;
    return {
      monthHeld: held(inMonth), monthPlanned: inMonth.filter(lesson => resolveCalendarLessonStatus(lesson, now) === 'UPCOMING').length, totalHeld: held(all),
      monthDue: dueInMonth.length, monthDone: handedIn(dueInMonth), totalDue: due.length, totalDone: handedIn(due),
    };
  }, [lessons, homeworks, studentId]);

  const open = () => navigate(`/students/${studentId}/homeworks`);
  const lessonsReady = lessons !== null;
  return <div className="group-summary-grid">
    <button className="group-summary-card" onClick={open}>
      <div className="group-summary-card__icon group-summary-card__icon--green">▣</div>
      <div><strong>{lessonsReady ? figures.monthHeld : '—'}</strong><span>{de ? 'Stunden in diesem Monat' : uk ? 'уроків цього місяця' : 'уроков в этом месяце'}</span></div>
      <small>{lessonsReady ? (de ? `Noch geplant: ${figures.monthPlanned}` : uk ? `Ще заплановано: ${figures.monthPlanned}` : `Ещё запланировано: ${figures.monthPlanned}`) : (de ? 'Laden…' : uk ? 'Завантаження…' : 'Загрузка…')}</small>
    </button>
    <button className="group-summary-card" onClick={open}>
      <div className="group-summary-card__icon group-summary-card__icon--orange">▣</div>
      <div><strong>{lessonsReady ? figures.totalHeld : '—'}</strong><span>{de ? 'Stunden insgesamt' : uk ? 'уроків проведено загалом' : 'уроков проведено всего'}</span></div>
      <small>{de ? 'Kalender öffnen' : uk ? 'Відкрити календар' : 'Открыть календарь'} →</small>
    </button>
    <button className="group-summary-card" onClick={open}>
      <div className="group-summary-card__icon group-summary-card__icon--yellow">▤</div>
      <div><strong>{loading ? '—' : `${figures.monthDone}/${figures.monthDue}`}</strong><span>{de ? 'Hausaufgaben im Monat' : uk ? 'домашок здано за місяць' : 'домашек сдано за месяц'}{!loading && figures.monthDue > 0 ? ` · ${percent(figures.monthDone, figures.monthDue)}%` : ''}</span></div>
      <small>{loading ? (de ? 'Laden…' : uk ? 'Завантаження…' : 'Загрузка…') : (de ? `Insgesamt: ${figures.totalDone}/${figures.totalDue}` : uk ? `За весь час: ${figures.totalDone}/${figures.totalDue}` : `За всё время: ${figures.totalDone}/${figures.totalDue}`) + (figures.totalDue > 0 ? ` · ${percent(figures.totalDone, figures.totalDue)}%` : '')}</small>
    </button>
  </div>;
}
