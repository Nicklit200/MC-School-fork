import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import type { GroupLesson, StudentGroup } from '../../api/types';
import { useI18n } from '../../i18n/I18nContext';

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

export function GroupLessonHistoryPage() {
  const { groupId = '' } = useParams();
  const uk = useIsUkrainian();
  const [group, setGroup] = useState<StudentGroup | null>(null);
  const [lessons, setLessons] = useState<GroupLesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.groups.get(groupId), api.lessons.savedGroupLessons()])
      .then(([groupPayload, allLessons]) => {
        if (cancelled) return;
        setGroup(groupPayload);
        setLessons(allLessons);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [groupId]);

  const groupLessons = useMemo(
    () => lessons
      .filter((lesson) => lesson.groupId === groupId)
      .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime()),
    [lessons, groupId],
  );

  if (loading) return <p className="muted">{uk ? 'Завантажуємо історію уроків…' : 'Загружаем историю уроков…'}</p>;

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto' }}>
      <Link to={`/groups/${groupId}`} className="muted">{uk ? '← Назад до групи' : '← Назад к группе'}</Link>
      <div style={{ margin: '12px 0 22px' }}>
        <h1 style={{ marginBottom: 6 }}>{group?.name ?? (uk ? 'Група' : 'Группа')} · уроки</h1>
        <p className="muted" style={{ margin: 0 }}>
          {uk ? 'Архів усіх занять групи. Усередині уроку зберігаються робочий аркуш, відповіді, домашні завдання, нотатки та транскрипція.' : 'Архив всех занятий группы. Внутри урока хранятся рабочий лист, ответы, домашние задания, заметки и транскрипция.'}
        </p>
      </div>

      {error && <div className="banner banner--error">{error}</div>}

      {groupLessons.length === 0 ? (
        <div className="teacher-empty-state">{uk ? 'Уроків групи поки немає.' : 'Уроков группы пока нет.'}</div>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          {groupLessons.map((lesson) => {
            const isFuture = new Date(lesson.startsAt).getTime() > Date.now();
            return (
              <Link
                key={lesson.eventId}
                to={`/teacher/lessons/${encodeURIComponent(lesson.eventId)}`}
                style={{
                  textDecoration: 'none',
                  color: 'inherit',
                  border: '1px solid var(--border)',
                  borderRadius: 16,
                  padding: '15px 17px',
                  background: 'var(--teacher-surface, #fff)',
                  display: 'grid',
                  gridTemplateColumns: 'minmax(170px, 220px) 1fr auto',
                  gap: 16,
                  alignItems: 'center',
                }}
              >
                <div>
                  <strong>{formatLessonDate(lesson.startsAt, uk)}</strong>
                  <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{formatLessonTime(lesson.startsAt, lesson.endsAt, uk)}</div>
                </div>
                <div>
                  <div style={{ fontWeight: 800 }}>{lesson.title}</div>
                  <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{group?.students.length ?? 0} {uk ? 'учнів у групі' : 'учеников в группе'}</div>
                </div>
                <span className={`pill ${isFuture ? 'pill--pending' : 'pill--learned'}`}>{isFuture ? (uk ? 'заплановано' : 'запланирован') : (uk ? 'проведено' : 'проведён')}</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function formatLessonDate(value: string, uk = false) {
  return new Intl.DateTimeFormat(uk ? 'uk-UA' : 'ru-RU', {
    weekday: 'short',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Berlin',
  }).format(new Date(value));
}

function formatLessonTime(start: string, end: string, uk = false) {
  const format = new Intl.DateTimeFormat(uk ? 'uk-UA' : 'ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });
  return `${format.format(new Date(start))}–${format.format(new Date(end))}`;
}
