import { useState } from 'react';
import { onlineClassesApi, type OnlineClass } from '../../api/onlineClasses';
import type { GroupLesson } from '../../api/types';
import { PostLessonHomeworkDialog } from '../../features/online-classes/PostLessonHomeworkDialog';

function endedAt(room: OnlineClass): number {
  const actual = room.actualEndAt ? Date.parse(room.actualEndAt) : NaN;
  return Number.isFinite(actual) ? actual : Date.parse(room.scheduledEndAt) || 0;
}

/**
 * Opens the same "days and instructions" dialog as after a lesson, for the
 * pupil's most recent finished online lesson. The server builds homework
 * from a lesson, so without a finished lesson there is nothing to start.
 */
export function CreateHomeworkButton({ lessons, de, onDone }: { lessons: readonly GroupLesson[]; de: boolean; onDone: () => void }) {
  const t = (ru: string, german: string) => de ? german : ru;
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [room, setRoom] = useState<{ id: string; title: string } | null>(null);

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
        setNote(t('Нет завершённого онлайн-урока, по которому можно создать домашку.', 'Es gibt keinen beendeten Online-Unterricht für neue Hausaufgaben.'));
        return;
      }
      const day = new Date(endedAt(latest)).toLocaleDateString(de ? 'de-DE' : 'ru-RU', { day: 'numeric', month: 'long', timeZone: 'Europe/Berlin' });
      const job = await onlineClassesApi.postLessonHomeworkStatus(latest.id);
      if (job.state === 'NONE') { setRoom({ id: latest.id, title: latest.title }); return; }
      setNote(job.state === 'PUBLISHED'
        ? t(`По последнему уроку (${day}) домашка уже назначена.`, `Für den letzten Unterricht (${day}) sind die Hausaufgaben schon verteilt.`)
        : job.state === 'FAILED'
          ? t(`По последнему уроку (${day}) создание домашки завершилось ошибкой. Повторить можно на странице урока.`, `Für den letzten Unterricht (${day}) ist die Erstellung fehlgeschlagen. Wiederholen können Sie auf der Unterrichtsseite.`)
          : t(`По последнему уроку (${day}) домашка уже создаётся.`, `Für den letzten Unterricht (${day}) werden die Hausaufgaben gerade erstellt.`));
    } catch {
      setNote(t('Не удалось проверить последний урок. Попробуйте ещё раз.', 'Der letzte Unterricht konnte nicht geprüft werden. Bitte erneut versuchen.'));
    } finally { setBusy(false); }
  };

  return <>
    <button className="btn" type="button" disabled={busy} onClick={() => void open()}>
      {busy ? t('Проверяем урок…', 'Unterricht wird geprüft…') : t('Создать домашку', 'Hausaufgaben erstellen')}
    </button>
    {note && <div className="banner banner--success create-homework-note" role="status">{note}</div>}
    {room && <PostLessonHomeworkDialog key={room.id} classId={room.id} title={room.title} language={de ? 'DE' : 'RU'}
      onDone={() => { setRoom(null); onDone(); }} />}
  </>;
}
