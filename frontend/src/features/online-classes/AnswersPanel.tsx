import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n/I18nContext';
import { initialPages, nextPage, previousPage } from './boardView';
import { PageNavigator } from './PageNavigator';
import { MAX_ANSWERS_ZOOM, MIN_ANSWERS_ZOOM, type AnswersView } from './useAnswersPanel';
import type { PdfState } from './usePdf';
import { usePdfPage } from './usePdf';
import { usePinchZoom } from './usePinchZoom';

const ZOOM_STEP = 0.25;

/**
 * Teacher answers are a separate side column beside the lesson board.
 *
 * Page, zoom and scroll stay independent of the board and survive reopening.
 * Teacher can pinch-zoom on iPad without zooming the classroom canvas.
 */
export function AnswersPanel({
  pdf,
  view,
  getView,
  onViewChange,
  onScroll,
  onClose,
  onUpload,
  uploading = false,
  uploadError = null,
  personal = false,
  studentName,
}: {
  pdf: PdfState;
  view: AnswersView;
  getView: () => AnswersView;
  onViewChange: (patch: Partial<AnswersView>) => void;
  onScroll: (top: number, left: number) => void;
  onClose: () => void;
  onUpload?: (file: File) => void | Promise<void>;
  uploading?: boolean;
  uploadError?: string | null;
  personal?: boolean;
  studentName?: string;
}) {
  const { t, language } = useI18n();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const uploadRef = useRef<HTMLInputElement | null>(null);
  const [width, setWidth] = useState(0);
  const doc = pdf.status === 'ready' ? pdf.doc : null;
  const restored = useRef(false);
  const gestureScope = useMemo(() => ({ doc, page: view.page }), [doc, view.page]);
  usePinchZoom(scrollRef, view.zoom, (zoom, anchor) => {
    const canvas = canvasRef.current, container = scrollRef.current;
    if (!anchor || !canvas || !container || !page) { onViewChange({ zoom }); return; }
    const before = canvas.getBoundingClientRect();
    if (!before.width || !before.height) return;
    const x = (anchor.from.clientX - before.left) / before.width;
    const y = (anchor.from.clientY - before.top) / before.height;
    // Resize the existing raster now, before adjusting scroll. Waiting for the
    // sharper async PDF would clamp against the old page size and lose the anchor.
    canvas.style.width = `${zoom * 100}%`;
    const after = canvas.getBoundingClientRect();
    container.scrollLeft += after.left + x * after.width - anchor.to.clientX;
    container.scrollTop += after.top + y * after.height - anchor.to.clientY;
    restored.current = true;
    onViewChange({ zoom, scrollTop: container.scrollTop, scrollLeft: container.scrollLeft });
    onScroll(container.scrollTop, container.scrollLeft);
  }, MIN_ANSWERS_ZOOM, MAX_ANSWERS_ZOOM, gestureScope);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (box) setWidth(box.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const page = usePdfPage(doc, view.page, Math.max(1, width * view.zoom));

  // Draw the rendered page into the visible canvas, then put the scroll back
  // where the teacher left it (first paint after a reopen).
  const shownDocument = useRef(doc);
  useLayoutEffect(() => {
    if (!doc || shownDocument.current === doc) return;
    shownDocument.current = doc; restored.current = false;
    const saved = getView();
    if (scrollRef.current) { scrollRef.current.scrollTop = saved.scrollTop; scrollRef.current.scrollLeft = saved.scrollLeft; }
  }, [doc, getView]);
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !page) return;
    canvas.width = page.canvas.width;
    canvas.height = page.canvas.height;
    canvas.getContext('2d')?.drawImage(page.canvas, 0, 0);
    const container = scrollRef.current;
    if (!restored.current && container) {
      const saved = getView();
      container.scrollTop = saved.scrollTop;
      container.scrollLeft = saved.scrollLeft;
      // The browser clamps the offset while the page is still shorter than it
      // will be (a sharper render is on its way): keep trying until it sticks.
      restored.current =
        Math.abs(container.scrollTop - saved.scrollTop) < 2 &&
        Math.abs(container.scrollLeft - saved.scrollLeft) < 2;
    }
  }, [page, getView]);

  // A new page starts at its top; the very first paint keeps the restored scroll.
  const shownPage = useRef(view.page);
  useLayoutEffect(() => {
    if (shownPage.current === view.page) return;
    shownPage.current = view.page;
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [view.page]);

  const pages = { ...initialPages(doc?.pageCount ?? 1), current: view.page };

  return (
    <aside id="answers-panel" className="answers-panel" aria-label={t('onlineClass.answers.title')}>
      <header className="answers-panel__heading">
        <strong>{personal
          ? studentName ? `${language === 'DE' ? 'Lösungen' : language === 'UK' ? 'Розв\'язки' : 'Решения'}: ${studentName}` : (language === 'DE' ? 'Persönliche Lösungen' : language === 'UK' ? 'Персональні розв\'язки' : 'Персональные решения')
          : language === 'DE' ? 'Lösungen für Lehrkräfte' : language === 'UK' ? 'Розв\'язки для вчителя' : 'Решения для учителя'}</strong>
      <button
        type="button"
        className="answers-panel__close"
        onClick={onClose}
        aria-label={t('onlineClass.answers.close')}
      >
        <span aria-hidden="true">×</span>
      </button>
      </header>
      <p className="answers-panel__private">{language === 'DE' ? 'Nur für die Lehrkraft sichtbar' : language === 'UK' ? 'Бачить лише вчитель' : 'Видны только преподавателю'}</p>
      {onUpload && <div className="answers-panel__upload">
        <button type="button" disabled={uploading} onClick={() => uploadRef.current?.click()}>
          {uploading ? (language === 'DE' ? 'Wird hochgeladen…' : language === 'UK' ? 'Завантаження…' : 'Загрузка…')
            : doc ? (language === 'DE' ? 'Lösungs-PDF ersetzen' : language === 'UK' ? 'Замінити PDF розв\'язків' : 'Заменить PDF решений')
              : (language === 'DE' ? 'Lösungs-PDF hochladen' : language === 'UK' ? 'Завантажити PDF розв\'язків' : 'Загрузить PDF решений')}
        </button>
        <input ref={uploadRef} type="file" accept=".pdf,application/pdf" hidden disabled={uploading}
          aria-label={language === 'DE' ? 'Lösungs-PDF' : language === 'UK' ? 'PDF розв\'язків' : 'PDF решений'}
          onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; if (file) void onUpload(file); }} />
      </div>}
      {uploadError && <p className="answers-panel__upload-error" role="alert">{uploadError}</p>}

      <div
        ref={scrollRef}
        className="answers-panel__scroll"
        style={{ overflowAnchor: 'none', scrollBehavior: 'auto' }}
        onScroll={(event) => onScroll(event.currentTarget.scrollTop, event.currentTarget.scrollLeft)}
      >
        {pdf.status === 'loading' && <p role="status">{t('onlineClass.answers.loading')}</p>}
        {pdf.status === 'error' && <p role="alert">{t('onlineClass.answers.error')}</p>}
        {pdf.status === 'idle' && <p>{personal
          ? (language === 'DE' ? 'Für diesen Schüler sind noch keine Lösungen hochgeladen. Fügen Sie sein Lösungs-PDF hinzu.' : language === 'UK' ? 'Для цього учня розв\'язки ще не завантажено. Додайте його PDF розв\'язків.' : 'Для этого ученика решения ещё не загружены. Добавьте его PDF решений.')
          : language === 'DE' ? 'Fügen Sie ein PDF mit Lösungen hinzu' : language === 'UK' ? 'Додайте PDF із розв\'язками' : 'Добавьте PDF с решениями'}</p>}
        {doc && (
          <canvas
            ref={canvasRef}
            className="answers-panel__page"
            style={{ width: `${view.zoom * 100}%`, aspectRatio: page?.aspect }}
            aria-label={t('onlineClass.board.page.current', {
              current: view.page + 1,
              total: doc.pageCount,
            })}
          />
        )}
      </div>

      {doc && (
        <div className="answers-panel__controls">
          <PageNavigator
            current={view.page}
            count={doc.pageCount}
            onPrevious={() => onViewChange({ page: previousPage(pages).current, scrollTop: 0 })}
            onNext={() => onViewChange({ page: nextPage(pages).current, scrollTop: 0 })}
          />
          <span className="answers-panel__zoom">
            <button
              type="button"
              onClick={() => onViewChange({ zoom: Math.max(MIN_ANSWERS_ZOOM, view.zoom - ZOOM_STEP) })}
              disabled={view.zoom <= MIN_ANSWERS_ZOOM}
              aria-label={t('onlineClass.board.zoomOut')}
            >
              −
            </button>
            <span>{Math.round(view.zoom * 100)}%</span>
            <button
              type="button"
              onClick={() => onViewChange({ zoom: Math.min(MAX_ANSWERS_ZOOM, view.zoom + ZOOM_STEP) })}
              disabled={view.zoom >= MAX_ANSWERS_ZOOM}
              aria-label={t('onlineClass.board.zoomIn')}
            >
              +
            </button>
          </span>
        </div>
      )}
    </aside>
  );
}
