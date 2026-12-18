import { useRef, useState, useLayoutEffect } from 'react';
import { lessonPreparationApi } from '../../api/lessonPreparation';
import { usePdf, usePdfPage } from './usePdf';
import type { PdfDoc } from './pdfDocument';
import { usePinchZoom } from './usePinchZoom';
import { useI18n } from '../../i18n/I18nContext';

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

/** Render each solution sheet separately to keep React hooks stable. */
function SolutionPage({ doc, index, zoom }: {
  doc: PdfDoc;
  index: number;
  zoom: number;
}) {
  const uk = useIsUkrainian();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const page = usePdfPage(doc, index, 800);
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !page) return;
    canvas.width = page.canvas.width;
    canvas.height = page.canvas.height;
    canvas.getContext('2d')?.drawImage(page.canvas, 0, 0);
  }, [page]);
  return <section className="classroom-solutions__sheet" aria-label={uk ? `Сторінка ${index + 1}` : `Страница ${index + 1}`}>
    <small>{uk ? 'Сторінка' : 'Страница'} {index + 1}</small>
    {page ? <canvas ref={canvasRef} className="classroom-homework__page"
      style={{ width: `${zoom * 100}%`, maxWidth: 'none', height: 'auto', display: 'block' }} /> : <p>{uk ? 'Завантаження сторінки…' : 'Загрузка страницы…'}</p>}
  </section>;
}

/** Teacher-only answer key. Pages scroll vertically with independent zoom. */
export function SolutionsDrawer({ eventId, onClose }: { eventId?: string; onClose: () => void }) {
  const uk = useIsUkrainian();
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  usePinchZoom(scrollRef, zoom, setZoom, .6, 3);
  const pdf = usePdf(eventId ? `solutions:${eventId}:${revision}` : null, async () => {
    if (!eventId) throw new Error(uk ? 'Немає календарної події уроку' : 'Нет календарного события урока');
    return lessonPreparationApi.answersBytes(eventId);
  });
  const doc = pdf.status === 'ready' ? pdf.doc : null;

  async function upload(file: File) {
    if (!eventId) { setError(uk ? 'Урок не пов’язаний з календарем' : 'Урок не связан с календарём'); return; }
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setError(uk ? 'Для розв’язків потрібен PDF' : 'Для решений нужен PDF'); return;
    }
    setBusy(true);
    setError(null);
    try {
      await lessonPreparationApi.uploadAnswers(eventId, file);
      const bytes = await lessonPreparationApi.answersBytes(eventId);
      if (!bytes.byteLength) throw new Error(uk ? 'Сервер повернув порожній PDF' : 'Сервер вернул пустой PDF');
      setRevision(v => v + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : (uk ? 'Не вдалося завантажити розв’язки' : 'Не удалось загрузить решения'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside id="classroom-homework-panel" className="classroom-homework classroom-solutions" aria-label={uk ? 'Розв’язки' : 'Решения'}>
      <header className="classroom-homework__header">
        <strong>{uk ? 'Розв’язки' : 'Решения'} {doc ? (uk ? `· ${doc.pageCount} стор.` : `· ${doc.pageCount} стр.`) : ''}</strong>
        <button type="button" className="classroom-homework__close" onClick={onClose} aria-label={uk ? 'Закрити розв’язки' : 'Закрыть решения'}>×</button>
      </header>
      <div className="classroom-solutions__toolbar">
        <button type="button" disabled={busy || !eventId} onClick={() => inputRef.current?.click()}>
          {busy ? (uk ? 'Завантаження…' : 'Загрузка…') : (uk ? '＋ Завантажити PDF розв’язків' : '＋ Загрузить PDF решений')}
        </button>
        {doc && <div className="classroom-solutions__zoom" role="group" aria-label={uk ? 'Масштаб розв’язків' : 'Масштаб решений'}>
          <button type="button" onClick={() => setZoom(z => Math.max(.6, +(z - .2).toFixed(2)))} disabled={zoom <= .6}>−</button>
          <span>{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom(z => Math.min(3, +(z + .2).toFixed(2)))} disabled={zoom >= 3}>+</button>
        </div>}
      </div>
      <input ref={inputRef} type="file" accept=".pdf,application/pdf" style={{ display: 'none' }}
        onChange={e => { const file = e.target.files?.[0]; if (file) void upload(file); e.target.value = ''; }} />
      {error && <p role="alert">{error}</p>}
      {pdf.status === 'loading' && <p role="status">{uk ? 'Завантаження розв’язків…' : 'Загрузка решений…'}</p>}
      {pdf.status === 'error' && <p role="alert">{uk ? 'Не вдалося відкрити PDF:' : 'Не удалось открыть PDF:'} {pdf.message}</p>}
      <div ref={scrollRef} className="classroom-solutions__scroller">
        {doc && Array.from({ length: doc.pageCount }, (_, index) =>
          <SolutionPage key={index} doc={doc} index={index} zoom={zoom} />)}
      </div>
    </aside>
  );
}
