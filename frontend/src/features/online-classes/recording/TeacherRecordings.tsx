import { useState } from 'react';
import { recordingApi } from '../../../api/lessonRecording';
import type { Recording } from '../../../api/onlineClasses';
import { useI18n } from '../../../i18n/I18nContext';
import { RecordingPlayer } from './RecordingPlayer';
import { clock, useSay } from './recordingText';

export type RoomRecording = Recording & { classId: string };

/** The browser-made recordings of one lesson, oldest first: watch, download, open for pupils, delete. */
export function TeacherRecordings({ recordings, onChanged }: { recordings: RoomRecording[]; onChanged: () => void }) {
  const t = useSay();
  const { language } = useI18n();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const act = async (work: () => Promise<void>) => {
    setBusy(true); setFailed(false);
    try { await work(); onChanged(); } catch { setFailed(true); } finally { setBusy(false); }
  };
  const locale = language === 'DE' ? 'de-DE' : language === 'UK' ? 'uk-UA' : 'ru-RU';
  return <div className="recording-list">
    {recordings.map((item, index) => <article className="recording-item" key={item.id}>
      <div className="recording-item__row">
        {recordings.length > 1 && <strong>{t('Часть', 'Teil', 'Частина')} {index + 1}</strong>}
        <span>{new Date(item.startedAt ?? item.requestedAt).toLocaleString(locale, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}{item.durationSeconds ? ', ' + clock(item.durationSeconds) : ''}</span>
        {item.incomplete && <span>{t('Конец не сохранился', 'Das Ende fehlt', 'Кінець не зберігся')}</span>}
      </div>
      {item.status === 'READY' ? <RecordingPlayer classId={item.classId} recordingId={item.id} canSave />
        : <p role="status">{item.status === 'FAILED' ? t('Эта запись не сохранилась.', 'Diese Aufnahme wurde nicht gespeichert.', 'Цей запис не зберігся.')
          : item.status === 'ACTIVE' ? t('Урок сейчас записывается.', 'Der Unterricht wird gerade aufgenommen.', 'Урок зараз записується.')
            : t('Запись ещё загружается с устройства, на котором шёл урок.', 'Die Aufnahme wird noch vom Gerät der Stunde hochgeladen.', 'Запис ще завантажується з пристрою, на якому йшов урок.')}</p>}
      <div className="recording-item__row">
        {item.status === 'READY' && <label><input type="checkbox" checked={Boolean(item.sharedWithPupils)} disabled={busy} onChange={event => {
          const shared = event.target.checked;
          if (shared && !window.confirm(t('Все ученики этого урока увидят всю запись, включая разговоры с другими учениками. Открыть?', 'Alle Schüler dieser Stunde sehen die ganze Aufnahme, auch Gespräche mit anderen Schülern. Freigeben?', 'Усі учні цього уроку побачать увесь запис, зокрема розмови з іншими учнями. Відкрити?'))) return;
          void act(() => recordingApi.share(item.classId, item.id, shared));
        }} />{t('Видна ученикам урока', 'Für Schüler sichtbar', 'Видно учням уроку')}</label>}
        {item.deleteAfter && <span>{t('Удалится', 'Wird gelöscht am', 'Видалиться')} {new Date(item.deleteAfter).toLocaleDateString(locale)}</span>}
        {item.status !== 'ACTIVE' && <button type="button" className="btn btn--secondary" disabled={busy} onClick={() => {
          if (window.confirm(t('Удалить эту запись навсегда?', 'Diese Aufnahme endgültig löschen?', 'Видалити цей запис назавжди?'))) void act(() => recordingApi.remove(item.classId, item.id));
        }}>{t('Удалить', 'Löschen', 'Видалити')}</button>}
      </div>
    </article>)}
    {failed && <p role="alert">{t('Не получилось. Попробуйте ещё раз.', 'Das hat nicht geklappt. Bitte erneut versuchen.', 'Не вийшло. Спробуйте ще раз.')}</p>}
  </div>;
}
