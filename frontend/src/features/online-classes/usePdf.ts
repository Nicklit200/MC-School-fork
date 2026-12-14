import { useEffect, useRef, useState } from 'react';
import { type PdfDoc, type RenderedPage, PAGE_LEVELS, openPdf, pageLevel, widthBucket } from './pdfDocument';
import { devicePixels } from './usePdfTiles';
import { boardMetrics } from './boardMetrics';

export type PdfState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; doc: PdfDoc }
  | { status: 'error'; message: string };

/**
 * Loads a PDF from a function that fetches its bytes.
 *
 * `fetchBytes` is passed in (rather than a URL) so each caller can use its own
 * authorization — the answers file needs the teacher's token. `key` identifies
 * the source: a new key loads a new document and releases the old one.
 */
export function usePdf(
  key: string | null,
  fetchBytes: () => Promise<ArrayBuffer>,
  open: (data: ArrayBuffer) => Promise<PdfDoc> = openPdf,
): PdfState {
  const [loaded, setLoaded] = useState<{ key: string | null; state: PdfState }>({ key: null, state: { status: 'idle' } });
  const fetchRef = useRef(fetchBytes);
  fetchRef.current = fetchBytes;
  // Callers pass inline functions; keying the effect on them would reload forever.
  const openRef = useRef(open);
  openRef.current = open;

  useEffect(() => {
    if (!key) {
      setLoaded({ key, state: { status: 'idle' } });
      return;
    }
    let active = true;
    let loaded: PdfDoc | null = null;
    const fetchSource = fetchRef.current;
    const openSource = openRef.current;
    setLoaded({ key, state: { status: 'loading' } });
    fetchSource()
      .then((bytes) => openSource(bytes))
      .then((doc) => {
        if (!active) {
          doc.destroy();
          return;
        }
        loaded = doc;
        setLoaded({ key, state: { status: 'ready', doc } });
      })
      .catch((error: unknown) => {
        if (active) setLoaded({ key, state: { status: 'error', message: error instanceof Error ? error.message : String(error) } });
      });
    return () => {
      active = false;
      loaded?.destroy();
    };
  }, [key]);

  // Effects run after rendering. Never expose the previous private document
  // during that first render of another lesson or pupil's source.
  return loaded.key === key ? loaded.state : key ? { status: 'loading' } : { status: 'idle' };
}

/** Renders one page of a loaded PDF whenever the page or width changes. */
export function usePdfPage(doc: PdfDoc | null, index: number, width: number, levels = false,
  retryKey = 0, onRenderFailure?: () => void): RenderedPage | null {
  const failure = useRef(onRenderFailure);
  failure.current = onRenderFailure;
  const [rendered, setRendered] = useState<{ doc: PdfDoc; index: number; page: RenderedPage } | null>(null);
  const shown = useRef(rendered);
  shown.current = rendered;
  const byLevel = levels && Boolean(doc?.renderLevel);
  const top = PAGE_LEVELS[PAGE_LEVELS.length - 1];
  // A pinch updates page width every frame. Render one PDF texture per
  // resolution bucket, instead of re-running this effect on every CSS pixel.
  const renderWidth = width <= 0 ? 0 : byLevel
    ? Math.min(pageLevel(width * devicePixels()), top)
    : Math.min(widthBucket(width), 4096);

  useEffect(() => {
    if (!doc || index < 0 || index >= doc.pageCount || renderWidth <= 0) return;
    let active = true;
    let timer: number | undefined;
    let retries = 0;
    const hasPage = () => shown.current?.doc === doc && shown.current.index === index;
    const retry = () => {
      if (!active || hasPage()) return;
      if (retries < 2) {
        timer = window.setTimeout(render, 500 * 2 ** retries++);
      } else failure.current?.();
    };
    function render() {
      if (!active) return;
      if (byLevel) {
        let sharp = false, middle = false;
        const show = (page: RenderedPage, isSharp = false) => {
          if (active) { setRendered({ doc: doc!, index, page }); boardMetrics.pageShown(isSharp); }
        };
        const first = PAGE_LEVELS[0];
        const tasks: Promise<unknown>[] = [];
        if (!hasPage() && renderWidth > first) {
          tasks.push(doc!.renderLevel!(index, first).then(page => { if (!sharp && !middle) show(page); }));
          const bridge = doc!.readyLevels?.filter(level => level > first && level < renderWidth).pop();
          if (bridge) tasks.push(doc!.renderLevel!(index, bridge).then(page => { if (!sharp) { middle = true; show(page); } }));
        }
        tasks.push(doc!.renderLevel!(index, renderWidth).then(page => { sharp = true; show(page, true); }));
        void Promise.allSettled(tasks).then(results => {
          if (results.every(result => result.status === 'rejected')) retry();
        });
      } else {
        doc!.renderPage(index, renderWidth)
          .then(page => { if (active) setRendered({ doc: doc!, index, page }); })
          .catch(retry);
      }
    }
    render();
    return () => { active = false; window.clearTimeout(timer); };
  }, [doc, index, renderWidth, byLevel, retryKey]);

  // Never show the previous page's pixels as the new page's content.
  return rendered && rendered.doc === doc && rendered.index === index ? rendered.page : null;
}
