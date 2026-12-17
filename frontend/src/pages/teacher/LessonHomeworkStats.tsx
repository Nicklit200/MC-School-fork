import { useEffect, useState, type ReactNode } from 'react';
import { api, type LessonHomeworkStats as Stats } from '../../api/client';
import type { Homework } from '../../api/types';
import { Skeleton } from '../../components/Skeleton';
import { HomeworkCalendar } from './HomeworkCalendar';
import { dayKey } from './skillsOverview';
import './morning-lesson-digest.css';
import './lesson-homework.css';


/**
 * The lesson's homework at a glance: one pill per pupil (like the month switcher of the overview)
 * with how much homework they handed in since the last lesson, and the chosen pupil's homework month under it. Days are coloured by how the homework was handed in;
 * tapping a day shows the handed-in pages. `actions` are the card's own buttons.
 */
/** Green when everything set since the last lesson is handed in, amber when part is, red when none is. */
const tone = (assigned: number, submitted: number) => assigned === 0 ? 'none' : submitted >= assigned ? 'good' : submitted > 0 ? 'part' : 'bad';

export function LessonHomeworkStats({ eventId, de, month, actions, children }: { eventId: string; de: boolean; month?: string; actions?: ReactNode; children?: ReactNode }) {
  const [state, setState] = useState<{ eventId: string; stats: Stats | null; failed: boolean }>({ eventId, stats: null, failed: false });
  const [pupilId, setPupilId] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    setState({ eventId, stats: null, failed: false });
    api.lessons.homeworkStats(eventId)
      .then(stats => { if (!cancelled) setState(Array.isArray(stats?.students) ? { eventId, stats, failed: false } : { eventId, stats: null, failed: true }); })
      .catch(() => { if (!cancelled) setState({ eventId, stats: null, failed: true }); });
    return () => { cancelled = true; };
  }, [eventId]);

  const stats = state.eventId === eventId ? state.stats : null;
  const pupils = stats?.students ?? [];
  const pupil = pupils.find(row => row.studentId === pupilId) ?? pupils[0] ?? null;
  const shownMonth = month ?? dayKey(new Date()).slice(0, 7);
  return <div className="skills-ov skills-ov--embedded lesson-hw">
    {state.failed && <p className="muted" role="alert">{de ? 'Hausaufgaben konnten nicht geladen werden.' : 'Не удалось загрузить домашку.'}</p>}
    {!state.failed && !stats && <Skeleton height={220} radius={14} />}
    {stats && !pupils.length && <p className="muted">{de ? 'Dieser Stunde sind noch keine Schüler zugeordnet.' : 'К этому уроку ещё не привязаны ученики.'}</p>}
    {pupils.length > 0 && <div className="skills-ov__switch lesson-hw__pupils" role="group" aria-label={de ? 'Schüler' : 'Ученик'}>
      {pupils.map(row => <button key={row.studentId} type="button" aria-pressed={row.studentId === pupil?.studentId}
        className={row.studentId === pupil?.studentId ? 'is-active' : ''} onClick={() => setPupilId(row.studentId)}>
        {row.studentName.trim().split(/\s+/)[0]}
        <small className="lesson-hw__score" data-tone={tone(row.assigned, row.submitted)}>{row.assigned ? `${row.submitted}/${row.assigned}` : '–'}</small>
      </button>)}
    </div>}
    {pupil && <PupilCalendar key={pupil.studentId} studentId={pupil.studentId} month={shownMonth} de={de} />}
    {children}
    <div className="workspace-homework-actions">{actions}</div>
  </div>;
}

/** One pupil's homework and lessons, loaded when the pill is chosen. */
function PupilCalendar({ studentId, month, de }: { studentId: string; month: string; de: boolean }) {
  const [data, setData] = useState<{ homeworks: Homework[]; lessonStarts: string[] } | null>(null);
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.homeworks.listForStudent(studentId).then(list => Array.isArray(list) ? list : []).catch(() => [] as Homework[]),
      api.lessons.savedGroupLessons().then(events => events
        .filter(event => event.studentId === studentId || (event.participantStudentIds ?? []).includes(studentId))
        .map(event => event.startsAt)).catch(() => [] as string[]),
    ]).then(([homeworks, lessonStarts]) => { if (!cancelled) setData({ homeworks, lessonStarts }); });
    return () => { cancelled = true; };
  }, [studentId]);
  if (!data) return <Skeleton height={220} radius={14} />;
  return <HomeworkCalendar month={month} lessonStarts={data.lessonStarts} homeworks={data.homeworks} studentId={studentId} de={de} />;
}

