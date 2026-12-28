import { useEffect, useState } from 'react';
import { recordingApi, type SharedRecording } from '../../../api/lessonRecording';
import { useI18n } from '../../../i18n/I18nContext';
import { RecordingPlayer } from './RecordingPlayer';
import { clock, useSay } from './recordingText';

/** Lesson videos a teacher opened for this pupil. Nothing is shown while there are none. */
export function SharedRecordings() {
  const t = useSay();
  const { language } = useI18n();
  const [items, setItems] = useState<SharedRecording[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    recordingApi.shared().then(list => { if (alive) setItems(list); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);
  if (!items.length) return null;
  return <section className="panel stack"><h2>{t('Записи уроков', 'Aufzeichnungen', 'Записи уроків')}</h2>
    {items.map(item => <article className="recording-item" key={item.id}>
      <div className="recording-item__row"><strong>{item.title}</strong>
        <span>{new Date(item.startedAt).toLocaleDateString(language === 'DE' ? 'de-DE' : language === 'UK' ? 'uk-UA' : 'ru-RU', { day: 'numeric', month: 'long' })}{item.durationSeconds ? ', ' + clock(item.durationSeconds) : ''}</span>
        {open !== item.id && <button type="button" className="btn btn--secondary" onClick={() => setOpen(item.id)}>{t('Смотреть', 'Ansehen', 'Дивитися')}</button>}</div>
      {open === item.id && <RecordingPlayer classId={item.classId} recordingId={item.id} canSave={false} />}
    </article>)}
  </section>;
}
