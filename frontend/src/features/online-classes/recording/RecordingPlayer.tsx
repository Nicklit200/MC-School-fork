import { useCallback, useEffect, useRef, useState } from 'react';
import { recordingApi } from '../../../api/lessonRecording';
import { useSay } from './recordingText';
import './recording.css';

/** Plays straight from the storage through a link that expires; an expired one is replaced in place. */
export function RecordingPlayer({ classId, recordingId, canSave }: { classId: string; recordingId: string; canSave: boolean }) {
  const t = useSay();
  const video = useRef<HTMLVideoElement>(null);
  const [links, setLinks] = useState<{ playUrl: string; saveUrl: string | null } | null>(null);
  const [failed, setFailed] = useState(false);
  const [speed, setSpeed] = useState(1);
  const renewed = useRef(0);
  const position = useRef(0);
  const load = useCallback(() => recordingApi.links(classId, recordingId).then(next => { setLinks(next); setFailed(false); }).catch(() => setFailed(true)), [classId, recordingId]);
  useEffect(() => { void load(); }, [load]);
  const broken = () => {
    if (Date.now() - renewed.current < 60_000) { setFailed(true); return; }
    renewed.current = Date.now();
    position.current = video.current?.currentTime ?? 0;
    void load();
  };
  return <>
    {links && <video ref={video} controls playsInline preload="metadata" src={links.playUrl} onError={broken}
      onLoadedMetadata={event => { event.currentTarget.playbackRate = speed; if (position.current) event.currentTarget.currentTime = position.current; }} />}
    {failed && <p role="alert">{t('Видео сейчас не открывается.', 'Das Video lässt sich gerade nicht öffnen.', 'Відео зараз не відкривається.')}{' '}
      <button type="button" className="btn btn--secondary" onClick={() => { renewed.current = 0; void load(); }}>{t('Повторить', 'Erneut versuchen', 'Повторити')}</button></p>}
    {links && <div className="recording-item__row">
      <label>{t('Скорость', 'Tempo', 'Швидкість')} <select value={speed} onChange={event => {
        const next = Number(event.target.value); setSpeed(next); if (video.current) video.current.playbackRate = next;
      }}>{[0.75, 1, 1.25, 1.5, 2].map(value => <option key={value} value={value}>{value}×</option>)}</select></label>
      {canSave && links.saveUrl && <a href={links.saveUrl} download>{t('Скачать', 'Herunterladen', 'Завантажити')}</a>}
    </div>}
  </>;
}
