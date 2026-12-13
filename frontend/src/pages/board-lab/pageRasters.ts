import type { PdfDoc } from '../../features/online-classes/pdfDocument';

interface CanvasRef { deref(): HTMLCanvasElement | undefined }

/**
 * The board draws its pages from canvases that are never put into the
 * document, so counting the document's canvases misses them, and they are as
 * large as the layers on top. This remembers every page image a document
 * hands out, weakly: an image the board has let go of is not kept alive, and
 * stops being counted once the browser has freed it.
 */
export function pageRasters() {
  const WeakRefClass = (globalThis as { WeakRef?: new (target: HTMLCanvasElement) => CanvasRef }).WeakRef;
  const seen = new WeakSet<HTMLCanvasElement>();
  let refs: CanvasRef[] = [];
  const note = (canvas: HTMLCanvasElement | null | undefined) => {
    if (!WeakRefClass || !canvas || seen.has(canvas)) return;
    seen.add(canvas);
    refs.push(new WeakRefClass(canvas));
  };
  return {
    /** False in a browser too old to follow the images; the count is then zero and means nothing. */
    supported: Boolean(WeakRefClass),
    /** The same document, with every page it renders remembered. */
    track(source: PdfDoc): PdfDoc {
      return {
        pageCount: source.pageCount,
        destroy: () => source.destroy(),
        renderPage: async (index, width) => {
          const page = await source.renderPage(index, width);
          try { note(page.canvas); } catch { /* counting must never cost a page */ }
          return page;
        },
      };
    },
    /** Page images that still exist and hold pixels. One shown in the document is counted there instead. */
    alive(): HTMLCanvasElement[] {
      const kept: CanvasRef[] = [], list: HTMLCanvasElement[] = [];
      for (const ref of refs) {
        const canvas = ref.deref();
        if (!canvas) continue;
        kept.push(ref);
        if (!canvas.isConnected && canvas.width > 0 && canvas.height > 0) list.push(canvas);
      }
      refs = kept;
      return list;
    },
  };
}
