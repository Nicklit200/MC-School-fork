import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import type { GroupLesson, Homework, StudentLessonHistoryItem } from '../../api/types';
import { HomeworkHistoryCalendar } from '../../components/HomeworkHistoryCalendar';
import { homeworkHistoryText, resolveHomeworkHistoryStatus } from '../../lib/homeworkHistory';
import { buildStudentCalendarLessons } from '../../lib/studentCalendar';

const shortDate = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;

/**
 * One pupil's month of lessons and homework, opened over the lesson page. It is
 * the same calendar as on the pupil's own "homework and lessons" page.
 */
export function StudentHomeworkCalendarDialog({ studentId, studentName, de, onClose }: { studentId: string; studentName: string; de: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [homeworks, setHomeworks] = useState<Homework[] | null>(null);
  const [lessons, setLessons] = useState<GroupLesson[]>([]);
  const [history, setHistory] = useState<StudentLessonHistoryItem[]>([]);
  const [lessonsLoading, setLessonsLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal?.();
  }, []);

  useEffect(() => {
    let cancelled = false;
    api.homeworks.listForStudent(studentId)
      .then(list => { if (!cancelled) setHomeworks(Array.isArray(list) ? list : []); })
      .catch(() => { if (!cancelled) setFailed(true); });
    Promise.allSettled([api.lessons.savedGroupLessons(), api.students.lessonHistory(studentId)]).then(([schedule, past]) => {
      if (cancelled) return;
      if (schedule.status === 'fulfilled' && Array.isArray(schedule.value)) setLessons(schedule.value);
      if (past.status === 'fulfilled' && Array.isArray(past.value)) setHistory(past.value);
      setLessonsLoading(false);
    });
    return () => { cancelled = true; };
  }, [studentId]);

  const calendarLessons = useMemo(() => buildStudentCalendarLessons(lessons, history, studentId), [lessons, history, studentId]);
  const worksheets = useMemo(() => (homeworks ?? []).filter(homework => homework.hasWorksheet)
    .sort((a, b) => b.startDate.localeCompare(a.startDate)), [homeworks]);
  const language = de ? 'DE' : 'RU';

  return <dialog className="workspace-homework-dialog workspace-calendar-dialog" ref={dialog} onClose={onClose}
    onClick={event => { if (event.target === dialog.current) dialog.current?.close(); }}>
    <div className="workspace-dialog-heading">
      <h2>{de ? `Kalender: ${studentName}` : `Календарь: ${studentName}`}</h2>
      <button type="button" className="teacher-icon-button" aria-label={de ? 'Schließen' : 'Закрыть'} onClick={() => dialog.current?.close()}>×</button>
    </div>
    {failed && <p className="muted" role="alert">{de ? 'Hausaufgaben konnten nicht geladen werden.' : 'Не удалось загрузить домашку.'}</p>}
    {!failed && !homeworks && <p className="muted">{de ? 'Wird geladen…' : 'Загружаем…'}</p>}
    {!failed && homeworks && <HomeworkHistoryCalendar homeworks={worksheets} language={language}
      lessons={calendarLessons} lessonsLoading={lessonsLoading}
      renderHomework={homework => {
        const status = resolveHomeworkHistoryStatus(homework);
        return <div key={homework.id} className="history-row homework-history-row">
          <span className="homework-history-date">{shortDate(homework.startDate)}</span>
          <Link className="homework-history-file" to={`/teacher/students/${studentId}/homeworks/${homework.id}?section=preview`}>
            <strong className="homework-history-name">{homework.worksheetFilename ?? (de ? 'PDF-Hausaufgabe' : 'Домашка в PDF')}</strong>
          </Link>
          <span className={`pill homework-history-status homework-history-status--${status.toLowerCase()}`}>{homeworkHistoryText(status, language)}</span>
        </div>;
      }} />}
    <p className="workspace-calendar-dialog__more"><Link to={`/teacher/students/${studentId}/homeworks`}>{de ? 'Alle Hausaufgaben öffnen' : 'Открыть всю домашку ученика'}</Link></p>
  </dialog>;
}
