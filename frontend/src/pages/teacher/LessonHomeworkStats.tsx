import { useEffect, useState, type ReactNode } from 'react';
import { api, type LessonHomeworkStats as Stats } from '../../api/client';
import { OverviewSkeleton } from '../../components/Skeleton';
import { SkillsOverviewPage } from './SkillsOverviewPage';
import { useI18n } from '../../i18n/I18nContext';
import './morning-lesson-digest.css';
import './lesson-homework.css';

/** Ukrainian UI flag; false outside an I18nProvider (isolated component tests). */
function useIsUkrainian(): boolean {
  try { return useI18n().language === 'UK'; } catch { return false; }
}

/**
 * The pupil statistics on the lesson page: the same overview as on a pupil's page (progress,
 * lessons chart, homework calendar), for the lesson's month. Instead of the pupil list and the
 * months there is one pill per pupil of the lesson, with the homework they handed in since the
 * previous lesson. `actions` sit at the end of that line; `below` fills the space under the chart
 * (where the pupil page has its topics); `children` come under the overview.
 */
export function LessonHomeworkStats({ eventId, de, month, actions, below, pupilSlot, children }: { eventId: string; de: boolean; month?: string; actions?: ReactNode; below?: ReactNode | ((pupilName: string | null) => ReactNode);
  /** Where the pupil switch goes: the lesson's top line. */ pupilSlot?: HTMLElement | null; children?: ReactNode }) {
  const uk = useIsUkrainian();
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
  const pupils = (stats?.students ?? []).map(row => ({ id: row.studentId, name: row.studentName, assigned: row.assigned, submitted: row.submitted }));
  const shownMonth = month ?? new Date().toISOString().slice(0, 7);
  return <div className="lesson-stats">
    {state.failed && <p className="muted" role="alert">{de ? 'Statistik konnte nicht geladen werden.' : uk ? 'Не вдалося завантажити статистику.' : 'Не удалось загрузить статистику.'}</p>}
    {!state.failed && !stats && <OverviewSkeleton label={de ? 'Wird geladen…' : uk ? 'Завантаження…' : 'Загрузка…'} />}
    {stats && !pupils.length && <p className="muted">{de ? 'Dieser Stunde sind noch keine Schüler zugeordnet.' : uk ? 'До цього уроку ще не прив\'язано учнів.' : 'К этому уроку ещё не привязаны ученики.'}</p>}
    {pupils.length > 0 && <SkillsOverviewPage key={eventId} lesson={{ pupils, month: shownMonth, slot: pupilSlot ?? null }} trailing={actions} below={below} />}
    {!pupils.length && (typeof below === 'function' ? below(null) : below)}
    {children}
  </div>;
}
