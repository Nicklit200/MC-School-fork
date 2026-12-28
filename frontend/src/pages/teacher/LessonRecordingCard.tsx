import { useCallback, useEffect, useState } from 'react';
import { onlineClassesApi, type Recording } from '../../api/onlineClasses';
import { useI18n } from '../../i18n/I18nContext';
import { TeacherRecordings, type RoomRecording } from '../../features/online-classes/recording/TeacherRecordings';
import './pupil-base.css';

export type RecordingView = { state: 'none' | 'processing' | 'ready' | 'failed'; url: string | null };

/** What the recording card shows for a lesson's recordings: the newest finished video wins, then one still being made. */
export function recordingView(recordings: readonly Recording[]): RecordingView {
  const newestFirst = [...recordings].sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  const ready = newestFirst.find(recording => recording.status === 'READY' && recording.downloadUrl);
  if (ready) return { state: 'ready', url: ready.downloadUrl };
  if (newestFirst.some(recording => ['REQUESTED', 'STARTING', 'ACTIVE', 'PROCESSING'].includes(recording.status))) return { state: 'processing', url: null };
  if (newestFirst.some(recording => recording.status === 'FAILED')) return { state: 'failed', url: null };
  return { state: 'none', url: null };
}

/**
 * The lesson's recording as a rectangle on the lesson page. Before there is one it says that the
 * recording appears after the lesson; afterwards the video plays right here.
 * It only reads: opening the page never creates an online lesson.
 */
export function LessonRecordingCard({ eventId }: { eventId: string }) {
  const { language } = useI18n();
  const t = (ru: string, de: string, uk: string) => language === 'DE' ? de : language === 'UK' ? uk : ru;
  const [view, setView] = useState<RecordingView>({ state: 'none', url: null });
  const [own, setOwn] = useState<RoomRecording[]>([]);
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision(value => value + 1), []);
  useEffect(() => { setView({ state: 'none', url: null }); setOwn([]); }, [eventId]);
  useEffect(() => {
    let alive = true;
    onlineClassesApi.findByEvent(eventId)
      .then(rooms => Promise.all(rooms.map(room => onlineClassesApi.listRecordings(room.id).catch(() => [] as Recording[])
        .then(items => items.map(item => ({ ...item, classId: room.id }))))))
      .then(lists => {
        if (!alive) return;
        const all = lists.flat();
        setView(recordingView(all.filter(item => item.source !== 'BROWSER')));
        setOwn(all.filter(item => item.source === 'BROWSER' && item.status !== 'DELETED').sort((a, b) => a.requestedAt.localeCompare(b.requestedAt)));
      })
      .catch(() => { /* Online lessons are off or nothing was held: the card keeps its first text. */ });
    return () => { alive = false; };
  }, [eventId, revision]);

  if (own.length) return <section className="skills-ov__card lesson-recording lesson-recording--list" aria-label={t('Запись урока', 'Aufzeichnung', 'Запис уроку')}>
    <h2>{t('Запись урока', 'Aufzeichnung', 'Запис уроку')}</h2>
    <TeacherRecordings recordings={own} onChanged={reload} />
  </section>;

  return <section className="skills-ov__card lesson-recording" aria-label={t('Запись урока', 'Aufzeichnung', 'Запис уроку')}>
    <h2>{t('Запись урока', 'Aufzeichnung', 'Запис уроку')}</h2>
    <div className="lesson-recording__screen">
      {view.state === 'ready' && view.url
        ? <video controls preload="metadata" playsInline src={view.url} />
        : <p>{view.state === 'processing' ? t('Запись обрабатывается и скоро появится здесь.', 'Die Aufzeichnung wird verarbeitet und erscheint gleich hier.', 'Запис обробляється і скоро з\'явиться тут.')
          : view.state === 'failed' ? t('Запись этого урока не получилась.', 'Die Aufzeichnung dieser Stunde ist fehlgeschlagen.', 'Запис цього уроку не вдався.')
          : t('Запись урока появится после урока.', 'Die Aufzeichnung erscheint nach dem Unterricht.', 'Запис уроку з\'явиться після уроку.')}</p>}
    </div>
  </section>;
}
