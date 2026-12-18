import { useEffect, useState } from 'react';
import { onlineClassesApi, type OnlineClass } from '../../api/onlineClasses';
import type { GroupLesson } from '../../api/types';
import { PostLessonHomeworkDialog } from '../../features/online-classes/PostLessonHomeworkDialog';
import { useI18n } from '../../i18n/I18nContext';

/** Ukrainian UI flag; false outside an I18nProvider (isolated component tests). */
function useIsUkrainian(): boolean {
  try { return useI18n().language === 'UK'; } catch { return false; }
}

function endedAt(room: OnlineClass): number {
  const actual = room.actualEndAt ? Date.parse(room.actualEndAt) : NaN;
  return Number.isFinite(actual) ? actual : Date.parse(room.scheduledEndAt) || 0;
}

/**
 * Opens the same "days and instructions" dialog as after a lesson, for the
 * pupil's most recent finished online lesson, every time it is pressed: homework
 * from one lesson can be given again, for other days and another start date.
 */
export function CreateHomeworkButton({ lessons, de, onDone }: { lessons: readonly GroupLesson[]; de: boolean; onDone: () => void }) {
  const uk = useIsUkrainian();
  const t = (ru: string, german: string, ukrainian: string) => de ? german : uk ? ukrainian : ru;
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [room, setRoom] = useState<{ id: string; title: string } | null>(null);

  // A note goes away by itself; it never blocks the button.
  useEffect(() => {
    if (!note) return;
    const timer = window.setTimeout(() => setNote(''), 6000);
    return () => window.clearTimeout(timer);
  }, [note]);

  const open = async () => {
    setBusy(true); setNote('');
    try {
      const past = lessons.filter(lesson => Date.parse(lesson.startsAt) < Date.now())
        .sort((a, b) => b.startsAt.localeCompare(a.startsAt)).slice(0, 5);
      let latest: OnlineClass | null = null;
      for (const lesson of past) {
        const rooms = await onlineClassesApi.findByEvent(lesson.eventId);
        latest = rooms.filter(item => item.status === 'ENDED' && item.viewerIsHost && Boolean(item.studentId || item.groupId))
          .sort((a, b) => endedAt(b) - endedAt(a))[0] ?? null;
        if (latest) break;
      }
      if (!latest) {
        setNote(t('Нет завершённого онлайн-урока, по которому можно создать домашку.', 'Es gibt keinen beendeten Online-Unterricht für neue Hausaufgaben.', 'Немає завершеного онлайн-уроку, за яким можна створити домашнє завдання.'));
        return;
      }
      // A lesson may get homework any number of times, for any start date.
      setRoom({ id: latest.id, title: latest.title });
    } catch {
      setNote(t('Не удалось проверить последний урок. Попробуйте ещё раз.', 'Der letzte Unterricht konnte nicht geprüft werden. Bitte erneut versuchen.', 'Не вдалося перевірити останній урок. Спробуйте ще раз.'));
    } finally { setBusy(false); }
  };

  return <>
    <button className="btn" type="button" disabled={busy} onClick={() => void open()}>
      {busy ? t('Проверяем урок…', 'Unterricht wird geprüft…', 'Перевіряємо урок…') : t('Создать домашку', 'Hausaufgaben erstellen', 'Створити домашнє завдання')}
    </button>
    {note && <div className="banner banner--success create-homework-note" role="status" onClick={() => setNote('')}>{note}</div>}
    {room && <PostLessonHomeworkDialog key={room.id} classId={room.id} title={room.title} language={de ? 'DE' : uk ? 'UK' : 'RU'}
      onDone={() => { setRoom(null); onDone(); }} />}
  </>;
}
