import { useEffect, useRef, useState } from 'react';
import { inSchoolApp } from '../../lib/nativeSchool';
import { useI18n } from '../../i18n/I18nContext';
import { PostLessonHomeworkPdfCanvas } from './PostLessonHomeworkPdfCanvas';
import './post-lesson-homework-review.css';

type Load = (signal: AbortSignal) => Promise<Blob>;

export function useLessonPdf(eventId: string, de: boolean) {
  const [request, setRequest] = useState<{ eventId: string; load: Load } | null>(null);
  useEffect(() => { setRequest(null); }, [eventId]);
  return {
    open(load: Load) {
      if (!inSchoolApp()) return false;
      setRequest({ eventId, load });
      return true;
    },
    viewer: request && request.eventId === eventId &&
      <Preview load={request.load} de={de} close={() => setRequest(null)} />,
  };
}

function Preview({ load, de, close }: { load: Load; de: boolean; close: () => void }) {
  const uk = useI18n().language === 'UK';
  const dialog = useRef<HTMLDialogElement>(null);
  const [file, setFile] = useState<Blob>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      controller.abort();
      setFailed(true);
    }, 45000);
    void load(controller.signal).then(blob => {
      if (!controller.signal.aborted) setFile(blob);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    }).finally(() => clearTimeout(timer));
    return () => { controller.abort(); clearTimeout(timer); };
  }, [load, attempt]);

  return <dialog ref={dialog} onCancel={close} aria-label="PDF" className="lesson-pdf-dialog">
    <button type="button" className="btn btn--secondary" style={{ alignSelf: 'flex-end' }} onClick={close}>
      {de ? 'Schließen' : uk ? 'Закрити' : 'Закрыть'}
    </button>
    {failed ? <div role="alert">
      <p>{de ? 'PDF konnte nicht geöffnet werden.' : uk ? 'Не вдалося відкрити PDF.' : 'Не удалось открыть PDF.'}</p>
      <button type="button" className="btn" onClick={() => { setFailed(false); setFile(undefined); retry(n => n + 1); }}>
        {de ? 'Erneut versuchen' : uk ? 'Повторити' : 'Повторить'}
      </button>
    </div> : file ? <PostLessonHomeworkPdfCanvas blob={file} onFailure={() => setFailed(true)} />
      : <p role="status">{de ? 'PDF wird geladen…' : uk ? 'Завантажуємо PDF…' : 'Загружаем PDF…'}</p>}
  </dialog>;
}
