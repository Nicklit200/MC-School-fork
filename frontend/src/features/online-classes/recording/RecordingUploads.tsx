import { useEffect, useSyncExternalStore } from 'react';
import { dismissRecordingNote, onRecorder, recorderView, resumeUploads } from './recorder';
import { resultText, useSay } from './recordingText';
import './recording.css';

/** Upload status on every page: a teacher who already left the lesson must know when the page may be closed. */
export function RecordingUploads({ ownerId }: { ownerId: string }) {
  const t = useSay();
  const view = useSyncExternalStore(onRecorder, recorderView);
  useEffect(() => { void resumeUploads(ownerId).catch(() => undefined); }, [ownerId]);
  useEffect(() => {
    if (view.result !== 'saved') return;
    const timer = window.setTimeout(dismissRecordingNote, 8000);
    return () => window.clearTimeout(timer);
  }, [view.result]);
  if (!view.saving && !view.result) return null;
  return <div className="recording-note" role={view.result && view.result !== 'saved' && !view.saving ? 'alert' : 'status'}>
    <span>{view.saving
      ? view.offline ? t('Нет связи. Запись сохранится, когда интернет вернётся. Не закрывайте страницу.', 'Keine Verbindung. Die Aufnahme wird gespeichert, sobald das Internet zurück ist. Seite bitte offen lassen.', 'Немає зв\'язку. Запис збережеться, коли інтернет повернеться. Не закривайте сторінку.')
        : t('Сохраняем запись урока. Не закрывайте страницу.', 'Die Aufnahme wird gespeichert. Seite bitte offen lassen.', 'Зберігаємо запис уроку. Не закривайте сторінку.')
      : resultText(view.result!, t)}</span>
    {!view.saving && <button type="button" onClick={dismissRecordingNote} aria-label={t('Закрыть', 'Schließen', 'Закрити')}>×</button>}
  </div>;
}
