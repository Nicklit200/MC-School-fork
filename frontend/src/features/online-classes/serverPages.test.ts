import { afterEach, describe, expect, it, vi } from 'vitest';
import { openServerPages, type PdfDoc, type RenderedPage } from './pdfDocument';
import { boardMetrics, summariseFrames } from './boardMetrics';
import { forgetLessonLoads, lessonPageReloaded } from './lessonReload';

const page = (name: string): RenderedPage => ({ canvas: { name } as unknown as HTMLCanvasElement, aspect: 0.7 });
function device(): PdfDoc & { levels: number[] } {
  const levels: number[] = [];
  return {
    levels, pageCount: 2,
    renderPage: vi.fn(async () => page('page')),
    renderLevel: vi.fn(async (_index: number, level: number) => { levels.push(level); return page(`device-${level}`); }),
    renderTile: vi.fn(async () => ({ key: 't', canvas: {} as HTMLCanvasElement, x: 0, y: 0, width: 1, height: 1 })),
    destroy: vi.fn(),
  };
}
const pages = [{ width: 595, height: 842 }, { width: 842, height: 595 }];

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('openServerPages', () => {
  it('shows a ready picture without waiting for the PDF', async () => {
    const close = vi.fn();
    vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 600, height: 849, close })));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as never);
    const image = vi.fn(async () => new Blob(['png']));
    const doc = openServerPages({ pages, image, pdf: () => new Promise<PdfDoc>(() => undefined) });
    expect(doc.pageCount).toBe(2);
    const shown = await doc.renderLevel!(1, 600);
    expect(image).toHaveBeenCalledWith(1, 600);
    expect(shown.canvas.width).toBe(600);
    expect(shown.aspect).toBeCloseTo(842 / 595);
    expect(close).toHaveBeenCalled();
    // The same picture is not fetched twice.
    await doc.renderLevel!(1, 600);
    expect(image).toHaveBeenCalledTimes(1);
  });

  it('falls back to the device when a picture cannot be fetched, and renders sharper levels there', async () => {
    const local = device();
    const pdf = vi.fn(async () => local);
    const doc = openServerPages({ pages, image: async () => { throw new Error('offline'); }, pdf });
    expect((await doc.renderLevel!(0, 600)).canvas).toMatchObject({ name: 'device-600' });
    expect((await doc.renderLevel!(0, 2400)).canvas).toMatchObject({ name: 'device-2400' });
    await doc.renderTile!(0, 1, 1, { cancelled: false });
    expect(local.renderTile).toHaveBeenCalled();
    expect(pdf).toHaveBeenCalledTimes(1);
  });

  it('releases a PDF that finishes opening after the board has moved on', async () => {
    const local = device();
    let finish!: (doc: PdfDoc) => void;
    const doc = openServerPages({ pages, image: async () => new Blob(), pdf: () => new Promise<PdfDoc>(resolve => { finish = resolve; }) });
    doc.destroy();
    finish(local);
    await Promise.resolve(); await Promise.resolve();
    expect(local.destroy).toHaveBeenCalled();
  });
});

describe('board measurements', () => {
  it('summarises the frames of a gesture', () => {
    expect(summariseFrames([16, 17])).toBeNull();
    expect(summariseFrames([16, 16, 16, 52])).toEqual({ fps: 40, worst: 52 });
  });

  it('times the first and the sharp page from the start of loading', () => {
    vi.spyOn(performance, 'now').mockReturnValue(1000);
    boardMetrics.documentStarted(1000);
    vi.spyOn(performance, 'now').mockReturnValue(1300);
    boardMetrics.pageShown(false);
    vi.spyOn(performance, 'now').mockReturnValue(2100);
    boardMetrics.pageShown(true);
    boardMetrics.pageShown(true);
    expect(boardMetrics.get()).toMatchObject({ firstPageMs: 300, sharpPageMs: 1100 });
  });

  it('recognises a lesson page that was loaded again in the same tab, once per load', () => {
    const store = new Map<string, string>();
    const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); } };
    forgetLessonLoads();
    expect(lessonPageReloaded('class-1', 1_000_000, storage)).toBe(false);
    expect(lessonPageReloaded('class-1', 1_000_500, storage)).toBe(false);
    forgetLessonLoads();
    expect(lessonPageReloaded('class-1', 1_060_000, storage)).toBe(true);
    forgetLessonLoads();
    expect(lessonPageReloaded('class-1', 1_060_000 + 4 * 3600_000, storage)).toBe(false);
    forgetLessonLoads();
    expect(lessonPageReloaded('class-2', 1_070_000, storage)).toBe(false);
  });
});
