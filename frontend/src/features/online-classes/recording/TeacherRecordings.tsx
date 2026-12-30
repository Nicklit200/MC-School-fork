import { useEffect, useState } from 'react';
import { recordingApi, type RecordingLinks } from '../../../api/lessonRecording';
import type { Recording } from '../../../api/onlineClasses';
import { useI18n } from '../../../i18n/I18nContext';
import { clock, useSay } from './recordingText';

export type RoomRecording = Recording & { classId: string };

/**
 * The browser-made recordings of one lesson, oldest first. A teacher whose own Google Drive holds
 * a video opens, downloads and deletes it; a video in the school's Drive is the administrator's.
 */
export function TeacherRecordings({ recordings, onChanged }: { recordings: RoomRecording[]; onChanged: () => void }) {
  const t = useSay();
  const { language } = useI18n();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // Null: not this teacher's Drive.
  const [links, setLinks] = useState<Record<string, RecordingLinks | null>>({});
  const saved = recordings.filter(item => item.status === 'READY').map(item => item.classId + '/' + item.id).join(',');
  useEffect(() => {
    let alive = true;
    for (const item of recordings) {
      if (item.status !== 'READY') continue;
      recordingApi.links(item.classId, item.id).then(value => value, () => null)
        .then(value => { if (alive) setLinks(known => ({ ...known, [item.id]: value })); });
    }
    return () => { alive = false; };
    // The list of saved videos says when to ask again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved]);
  const remove = async (item: RoomRecording) => {
    setBusy(true); setFailed(false);
    try { await recordingApi.remove(item.classId, item.id); onChanged(); } catch { setFailed(true); } finally { setBusy(false); }
  };
  const locale = language === 'DE' ? 'de-DE' : language === 'UK' ? 'uk-UA' : 'ru-RU';
  return <div className="recording-list">
    {recordings.map((item, index) => {
      const own = links[item.id];
      return <article className="recording-item" key={item.id}>
        <div className="recording-item__row">
          {recordings.length > 1 && <strong>{t('Часть', 'Teil', 'Частина')} {index + 1}</strong>}
          <span>{new Date(item.startedAt ?? item.requestedAt).toLocaleString(locale, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}{item.durationSeconds ? ', ' + clock(item.durationSeconds) : ''}</span>
          {item.incomplete && <span>{t('Конец не сохранился', 'Das Ende fehlt', 'Кінець не зберігся')}</span>}
        </div>
        {item.status === 'READY' ? own ? <div className="recording-item__row">
          <a className="btn" href={own.viewUrl} target="_blank" rel="noopener noreferrer">{t('Смотреть в Google Drive', 'In Google Drive ansehen', 'Дивитися в Google Drive')}</a>
          <a className="btn btn--secondary" href={own.downloadUrl} target="_blank" rel="noopener noreferrer">{t('Скачать', 'Herunterladen', 'Завантажити')}</a>
        </div> : own === null ? <p role="status">{t('Запись сохранена в Google Drive школы. Её открывает администратор.', 'Die Aufnahme liegt im Google Drive der Schule. Die Verwaltung öffnet sie.', 'Запис збережено в Google Drive школи. Його відкриває адміністратор.')}</p> : null
          : <p role="status">{item.status === 'FAILED' ? t('Эта запись не сохранилась.', 'Diese Aufnahme wurde nicht gespeichert.', 'Цей запис не зберігся.')
            : item.status === 'ACTIVE' ? t('Урок сейчас записывается.', 'Der Unterricht wird gerade aufgenommen.', 'Урок зараз записується.')
              : t('Запись ещё загружается с устройства, на котором шёл урок.', 'Die Aufnahme wird noch vom Gerät der Stunde hochgeladen.', 'Запис ще завантажується з пристрою, на якому йшов урок.')}</p>}
        {/* A saved video in the school's Drive is deleted by the administrator. */}
        {item.status !== 'ACTIVE' && (item.status !== 'READY' || own) && <div className="recording-item__row">
          <button type="button" className="btn btn--secondary" disabled={busy} onClick={() => {
            if (window.confirm(t('Удалить эту запись навсегда, вместе с файлом в Google Drive?', 'Diese Aufnahme samt Datei in Google Drive endgültig löschen?', 'Видалити цей запис назавжди, разом із файлом у Google Drive?'))) void remove(item);
          }}>{t('Удалить', 'Löschen', 'Видалити')}</button>
        </div>}
      </article>;
    })}
    {failed && <p role="alert">{t('Не получилось. Попробуйте ещё раз.', 'Das hat nicht geklappt. Bitte erneut versuchen.', 'Не вийшло. Спробуйте ще раз.')}</p>}
  </div>;
}
