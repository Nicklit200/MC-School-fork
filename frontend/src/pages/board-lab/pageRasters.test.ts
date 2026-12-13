import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PdfDoc } from '../../features/online-classes/pdfDocument';
import { pageRasters } from './pageRasters';

function canvas(width: number, height: number): HTMLCanvasElement {
  return Object.assign(document.createElement('canvas'), { width, height });
}
function source(pages: HTMLCanvasElement[]): PdfDoc & { destroy: ReturnType<typeof vi.fn> } {
  return { pageCount: pages.length, destroy: vi.fn(), renderPage: async index => ({ canvas: pages[index], aspect: 0.7 }) };
}

afterEach(() => { vi.unstubAllGlobals(); document.body.innerHTML = ''; });

describe('page images of the board', () => {
  it('remembers every page a document renders, once, and hands the page on unchanged', async () => {
    const rasters = pageRasters();
    const pages = [canvas(1600, 2263), canvas(1200, 1697)];
    const original = source(pages);
    const tracked = rasters.track(original);
    expect(rasters.supported).toBe(true);
    expect(rasters.alive()).toEqual([]);
    expect(await tracked.renderPage(0, 800)).toEqual({ canvas: pages[0], aspect: 0.7 });
    await tracked.renderPage(1, 600);
    // The same image out of the document's cache is not a second image.
    await tracked.renderPage(0, 800);
    expect(rasters.alive()).toEqual(pages);
    expect(tracked.pageCount).toBe(2);
    tracked.destroy();
    expect(original.destroy).toHaveBeenCalledTimes(1);
  });

  it('leaves out an image that holds no pixels and one that is shown in the document', async () => {
    const rasters = pageRasters();
    const pages = [canvas(1600, 2263), canvas(0, 0), canvas(800, 600)];
    const tracked = rasters.track(source(pages));
    for (let index = 0; index < 3; index += 1) await tracked.renderPage(index, 800);
    // Counted with the canvases on screen instead.
    document.body.appendChild(pages[2]);
    expect(rasters.alive()).toEqual([pages[0]]);
    // Freed by the board the way it frees its copies.
    pages[0].width = 0;
    expect(rasters.alive()).toEqual([]);
  });

  it('forgets an image the browser has collected, and never keeps one alive itself', async () => {
    const held = new Set<object>();
    // A stand-in for WeakRef whose targets the test can "collect".
    vi.stubGlobal('WeakRef', class { constructor(private readonly target: object) { held.add(target); } deref() { return held.has(this.target) ? this.target : undefined; } });
    const rasters = pageRasters();
    const pages = [canvas(100, 100), canvas(200, 200)];
    const tracked = rasters.track(source(pages));
    await tracked.renderPage(0, 100);
    await tracked.renderPage(1, 100);
    held.delete(pages[0]);
    expect(rasters.alive()).toEqual([pages[1]]);
    held.clear();
    expect(rasters.alive()).toEqual([]);
  });

  it('counts nothing, and breaks nothing, in a browser without weak references', async () => {
    vi.stubGlobal('WeakRef', undefined);
    const rasters = pageRasters();
    const page = canvas(100, 100);
    expect(rasters.supported).toBe(false);
    expect(await rasters.track(source([page])).renderPage(0, 100)).toEqual({ canvas: page, aspect: 0.7 });
    expect(rasters.alive()).toEqual([]);
  });
});
