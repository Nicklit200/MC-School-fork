import { useEffect, useState, type ReactNode } from 'react';
import { api, type LessonHomeworkStats as Stats } from '../../api/client';
import { StudentHomeworkCalendarDialog } from './StudentHomeworkCalendarDialog';
import './morning-lesson-digest.css';

const percent = (assigned: number, submitted: number) =>
  assigned <= 0 ? 0 : Math.max(0, Math.min(100, Math.round((submitted / assigned) * 100)));
const shortDate = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;

/**
 * How much PDF homework each pupil of the lesson handed in since the previous
 * lesson. The server counts it on every visit; no morning preparation and no
 * model is involved, so every teacher sees current numbers.
 *
 * A pupil's name, and the short button with it in the bottom row, open that
 * pupil's month calendar over the page. `actions` are the card's own buttons;
 * they lead the bottom row, which stays on one line so the card keeps its size.
 */
export function LessonHomeworkStats({ eventId, de, actions, children }: { eventId: string; de: boolean; actions?: ReactNode; children?: ReactNode }) {
  const [calendar, setCalendar] = useState<{ id: string; name: string } | null>(null);
  const [state, setState] = useState<{ eventId: string; stats: Stats | null; failed: boolean }>({ eventId, stats: null, failed: false });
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
  return <>
    <StatsBody state={state} stats={stats} de={de} onOpen={(id, name) => setCalendar({ id, name })} />
    {children}
    <div className="workspace-homework-actions">
      {actions}
      {pupils.map(row => <button type="button" key={row.studentId} className="btn btn--secondary workspace-homework-actions__calendar"
        title={(de ? 'Kalender: ' : 'Календарь: ') + row.studentName}
        aria-label={(de ? 'Kalender: ' : 'Календарь: ') + row.studentName}
        onClick={() => setCalendar({ id: row.studentId, name: row.studentName })}>
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
        <span>{row.studentName.trim().split(/\s+/)[0]}</span>
      </button>)}
    </div>
    {calendar && <StudentHomeworkCalendarDialog key={calendar.id} studentId={calendar.id} studentName={calendar.name} de={de} onClose={() => setCalendar(null)} />}
  </>;
}

function StatsBody({ state, stats, de, onOpen }: { state: { failed: boolean }; stats: Stats | null; de: boolean; onOpen: (id: string, name: string) => void }) {
  if (state.failed) return <p className="muted" role="alert">{de ? 'Statistik konnte nicht geladen werden.' : 'Не удалось загрузить статистику домашки.'}</p>;
  if (!stats) return <div className="morning-homework-pending">
    <div className="morning-homework-track morning-homework-track--pending" aria-hidden="true" />
    <p className="muted">{de ? 'Statistik wird geladen…' : 'Считаем домашку…'}</p>
  </div>;
  if (!stats.students.length) return <p className="muted">{de ? 'Dieser Stunde sind noch keine Schüler zugeordnet.' : 'К этому уроку ещё не привязаны ученики.'}</p>;

  const assigned = stats.students.reduce((sum, row) => sum + row.assigned, 0);
  const submitted = stats.students.reduce((sum, row) => sum + row.submitted, 0);
  const period = `${shortDate(stats.from)}–${shortDate(stats.to)}`;
  return <div className="morning-homework morning-homework--compact">
    <div className="morning-homework-overview">
      <span>{de ? 'Hausaufgaben abgegeben' : 'Домашка сдана'}</span>
      <strong>{submitted}/{assigned} · {percent(assigned, submitted)}%</strong>
      <span className="morning-homework-remaining">{stats.sincePreviousLesson
        ? (de ? `Seit der letzten Stunde (${period})` : `С прошлого урока (${period})`)
        : (de ? `Letzte 7 Tage (${period})` : `За последние 7 дней (${period})`)}</span>
    </div>
    <div className="morning-homework-track" role="progressbar" aria-label={de ? 'Abgegebene Hausaufgaben insgesamt' : 'Сданная домашняя работа, всего'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent(assigned, submitted)}>
      <span style={{ width: percent(assigned, submitted) + '%' }} />
    </div>
    {/* With one pupil the total above already is that pupil's line. */}
    {stats.students.length > 1 && stats.students.map(row => <div className="morning-homework-row" key={row.studentId}>
      <div className="morning-homework-row-heading">
        <button type="button" className="morning-homework-name" title={de ? 'Kalender öffnen' : 'Открыть календарь'} onClick={() => onOpen(row.studentId, row.studentName)}>{row.studentName}</button>
        <span>{row.assigned === 0
          ? (de ? 'nichts aufgegeben' : 'не задано')
          : `${row.submitted}/${row.assigned} · ${percent(row.assigned, row.submitted)}% · ${de ? 'offen' : 'не сдано'} ${row.pending}`}</span>
      </div>
      <div className="morning-homework-track morning-homework-track--student" role="progressbar" aria-label={(de ? 'Hausaufgaben: ' : 'Домашка: ') + row.studentName} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent(row.assigned, row.submitted)}>
        <span style={{ width: percent(row.assigned, row.submitted) + '%' }} />
      </div>
    </div>)}
  </div>;
}
