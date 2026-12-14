/**
 * Thin PDF loader around pdf.js.
 *
 * pdf.js is large, so it is imported lazily: classes that never open a PDF
 * never download it. Everything here returns plain canvases so the board and
 * the answers panel render pages the same way.
 */

import PdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?worker';

export interface RenderedPage {
  canvas: HTMLCanvasElement;
  /** Width / height of the page, used to letterbox marks onto it. */
  aspect: number;
}

/** A piece of the sharpest level, placed by fractions of the page. */
export interface RenderedTile {
  key: string;
  canvas: HTMLCanvasElement;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Lets a caller drop tiles it no longer needs before they are rendered. */
export interface TileRequest { cancelled: boolean }

export interface PdfDoc {
  pageCount: number;
  /** Renders a zero-based page to roughly `width` CSS pixels (device-pixel-ratio aware). */
  renderPage: (index: number, width: number) => Promise<RenderedPage>;
  /** Whole page at one fixed level: `level` device pixels wide. */
  renderLevel?: (index: number, level: number) => Promise<RenderedPage>;
  /** One tile of the sharpest level. Rejects when `request` was cancelled first. */
  renderTile?: (index: number, col: number, row: number, request: TileRequest) => Promise<RenderedTile>;
  /** Levels that arrive as ready pictures, before the PDF itself is usable. */
  readyLevels?: readonly number[];
  destroy: () => void;
}

/**
 * Fixed resolutions of a page, by width in device pixels. Each is twice the
 * previous one, so a level is never stretched beyond about two times. The
 * first three are kept as whole pages; the sharpest is far too large for an
 * iPad as one picture, so it is only ever rendered as tiles of the visible part.
 */
export const PAGE_LEVELS = [600, 1200, 2400] as const;
export const TILE_LEVEL = 4000;
export const TILE_SIZE = 800;
const LEVEL_SLACK = 1.1;
/** Unusually tall pages keep their width level only while this area allows. */
const MAX_LEVEL_PIXELS = 9_000_000;
const LEVEL_CACHE_PIXELS = 18_000_000;
const TILE_CACHE_ENTRIES = 24;
const MAX_VISIBLE_TILES = 12;
/** Hands must be off the board this long before a tile is rendered. */
const TILE_QUIET_MS = 320;
/** Breathing room between tiles, so frames and input are served first. */
const TILE_PAUSE_MS = 40;

/** Smallest level that shows `devicePixels` of page width without visible blur. */
export function pageLevel(devicePixels: number): number {
  for (const level of PAGE_LEVELS) if (devicePixels <= level * LEVEL_SLACK) return level;
  return TILE_LEVEL;
}

// Rendering a tile takes the main thread for a moment. While fingers or the
// pen are on the screen that moment is a visible freeze of the pinch or the
// stroke, so tiles wait until the board has been left alone.
const hands = { touches: 0, last: Number.NEGATIVE_INFINITY, watching: false };
function watchHands(): void {
  if (hands.watching || typeof window === 'undefined') return;
  hands.watching = true;
  const options = { capture: true, passive: true } as const;
  const touch = (event: Event) => { hands.touches = (event as TouchEvent).touches?.length ?? 0; hands.last = performance.now(); };
  for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) window.addEventListener(type, touch, options);
  const active = () => { hands.last = performance.now(); };
  for (const type of ['pointerdown', 'pointerup', 'wheel']) window.addEventListener(type, active, options);
  window.addEventListener('pointermove', event => { if (event.buttons) hands.last = performance.now(); }, options);
}
const pause = (ms: number) => new Promise<void>(resolve => { window.setTimeout(resolve, ms); });
/** Resolves once nothing has touched the screen for a moment, or `stop` says to give up. */
async function boardAtRest(stop: () => boolean): Promise<void> {
  watchHands();
  await pause(TILE_PAUSE_MS);
  while (!stop() && (hands.touches > 0 || performance.now() - hands.last < TILE_QUIET_MS)) await pause(80);
}

export interface PageRegion { x0: number; y0: number; x1: number; y1: number }

function tileGrid(aspect: number) {
  const height = TILE_LEVEL / aspect;
  return { width: TILE_LEVEL, height, cols: Math.ceil(TILE_LEVEL / TILE_SIZE), rows: Math.max(1, Math.ceil(height / TILE_SIZE)) };
}

/** Tiles covering `region` (fractions of the page), nearest to its centre first. */
export function tilesFor(aspect: number, region: PageRegion): { col: number; row: number }[] {
  if (!Number.isFinite(aspect) || aspect <= 0 || region.x1 <= region.x0 || region.y1 <= region.y0) return [];
  const grid = tileGrid(aspect), margin = TILE_SIZE / 8;
  const clamp = (value: number, max: number) => Math.min(max, Math.max(0, value));
  const firstCol = clamp(Math.floor((region.x0 * grid.width - margin) / TILE_SIZE), grid.cols - 1);
  const lastCol = clamp(Math.floor((region.x1 * grid.width + margin) / TILE_SIZE), grid.cols - 1);
  const firstRow = clamp(Math.floor((region.y0 * grid.height - margin) / TILE_SIZE), grid.rows - 1);
  const lastRow = clamp(Math.floor((region.y1 * grid.height + margin) / TILE_SIZE), grid.rows - 1);
  const centreX = (region.x0 + region.x1) / 2 * grid.width / TILE_SIZE - .5;
  const centreY = (region.y0 + region.y1) / 2 * grid.height / TILE_SIZE - .5;
  const tiles: { col: number; row: number }[] = [];
  for (let row = firstRow; row <= lastRow; row++) for (let col = firstCol; col <= lastCol; col++) tiles.push({ col, row });
  const far = (tile: { col: number; row: number }) => (tile.col - centreX) ** 2 + (tile.row - centreY) ** 2;
  return tiles.sort((a, b) => far(a) - far(b)).slice(0, MAX_VISIBLE_TILES);
}

/** Sharper on retina, but capped so a 4K board does not make 100 MB canvases. */
const MAX_PIXEL_RATIO = 2;
/** Widths are bucketed so a small resize does not re-render every page. */
const WIDTH_BUCKET = 200;
/** Keep recent zoom levels without retaining a raster for every visited width. */
const MAX_RENDER_CACHE_ENTRIES = 4;

export function widthBucket(width: number): number {
  return Math.max(WIDTH_BUCKET, Math.ceil(width / WIDTH_BUCKET) * WIDTH_BUCKET);
}

// Passing the worker explicitly keeps pdf.js from destroying the shared
// worker when a single preview closes while another board is still opening.
function startWorker(pdfjs: typeof import('pdfjs-dist')) {
  const port = new PdfWorker();
  const worker: import('pdfjs-dist').PDFWorker = pdfjs.PDFWorker.fromPort({ port });
  return { port, worker, users: 0 };
}
let shared: ReturnType<typeof startWorker> | undefined;

export async function openPdf(data: ArrayBuffer): Promise<PdfDoc> {
  const pdfjs = await import('pdfjs-dist');
  const pool = shared ??= startWorker(pdfjs);
  pool.users++;
  let released = false;
  let task: ReturnType<typeof pdfjs.getDocument> | undefined;
  const release = () => {
    if (released) return;
    released = true;
    void task?.destroy().catch(() => undefined);
    if (--pool.users === 0) {
      if (shared === pool) shared = undefined;
      pool.worker.destroy();
      pool.port.terminate();
    }
  };
  let timer: number | undefined;
  let document: import('pdfjs-dist').PDFDocumentProxy;
  try {
    task = pdfjs.getDocument({ data: new Uint8Array(data), isEvalSupported: false, worker: pool.worker });
    document = await Promise.race([
      task.promise,
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => {
          // Other open files retain their worker. A retry gets a fresh one.
          if (shared === pool) shared = undefined;
          reject(new Error('PDF loading timed out'));
        }, 25000);
      }),
    ]);
  } catch (error) {
    release();
    throw error;
  } finally { clearTimeout(timer); }
  const cache = new Map<string, Promise<RenderedPage>>();

  const renderPage = (index: number, width: number): Promise<RenderedPage> => {
    const bucket = widthBucket(width);
    const key = `${index}:${bucket}`;
    const cached = cache.get(key);
    if (cached) {
      cache.delete(key);
      cache.set(key, cached);
      return cached;
    }

    const rendering = (async () => {
      const page = await document.getPage(index + 1);
      const base = page.getViewport({ scale: 1 });
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
      // A document can be zoomed far beyond the viewport. Bound both sides
      // and area after learning its actual aspect, including unusually tall
      // pages, before pdf.js allocates any raster backing storage.
      const scale = Math.min((bucket * ratio) / base.width,
        3072 / base.width, 3072 / base.height, Math.sqrt(6_000_000 / base.width / base.height));
      const viewport = page.getViewport({ scale });
      const canvas = window.document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas is not available');
      await page.render({ canvasContext: context, viewport }).promise;
      return { canvas, aspect: base.width / base.height };
    })();
    // A failed render must not poison the cache: the next attempt retries.
    rendering.catch(() => {
      // An evicted request may reject after a replacement for this key began.
      if (cache.get(key) === rendering) cache.delete(key);
    });
    cache.set(key, rendering);
    while (cache.size > MAX_RENDER_CACHE_ENTRIES) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
    return rendering;
  };

  const newCanvas = (width: number, height: number) => {
    const canvas = window.document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is not available');
    return { canvas, context };
  };

  // Whole-page levels: bounded by pixels, not by count, so many small
  // overview pages fit beside the one or two sharp pages being worked on.
  const levels = new Map<string, { page: Promise<RenderedPage>; pixels: number }>();
  const trimLevels = (keep: string) => {
    let total = 0;
    for (const entry of levels.values()) total += entry.pixels;
    for (const [key, entry] of levels) {
      if (total <= LEVEL_CACHE_PIXELS) break;
      if (key === keep) continue;
      levels.delete(key); total -= entry.pixels;
    }
  };
  const renderLevel = (index: number, level: number): Promise<RenderedPage> => {
    const key = `${index}:${level}`;
    const cached = levels.get(key);
    if (cached) { levels.delete(key); levels.set(key, cached); return cached.page; }
    const entry = { pixels: 0, page: (async () => {
      const page = await document.getPage(index + 1);
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(level / base.width, 4096 / base.height, Math.sqrt(MAX_LEVEL_PIXELS / base.width / base.height));
      const viewport = page.getViewport({ scale });
      const { canvas, context } = newCanvas(Math.floor(viewport.width), Math.floor(viewport.height));
      await page.render({ canvasContext: context, viewport }).promise;
      return { canvas, aspect: base.width / base.height };
    })() };
    levels.set(key, entry);
    entry.page.then(rendered => {
      entry.pixels = rendered.canvas.width * rendered.canvas.height;
      if (levels.get(key) === entry) trimLevels(key);
    }, () => { if (levels.get(key) === entry) levels.delete(key); });
    return entry.page;
  };

  // Tiles render one at a time, nearest first, so a fast pan does not queue
  // up work for parts of the page that have already left the screen.
  const tiles = new Map<string, { tile: Promise<RenderedTile>; request: TileRequest; started: boolean }>();
  let tileQueue: Promise<unknown> = Promise.resolve();
  const renderTile = (index: number, col: number, row: number, request: TileRequest): Promise<RenderedTile> => {
    const key = `${index}:${col}:${row}`;
    const cached = tiles.get(key);
    if (cached) {
      // Still waiting in the queue: it now belongs to the newest request.
      if (!cached.started) cached.request = request;
      tiles.delete(key); tiles.set(key, cached);
      return cached.tile;
    }
    const entry: { tile: Promise<RenderedTile>; request: TileRequest; started: boolean } = { request, started: false, tile: null as never };
    entry.tile = tileQueue.then(async () => {
      if (!entry.request.cancelled) await boardAtRest(() => entry.request.cancelled);
      if (entry.request.cancelled) throw new Error('Tile is no longer needed');
      entry.started = true;
      const page = await document.getPage(index + 1);
      const base = page.getViewport({ scale: 1 });
      const scale = TILE_LEVEL / base.width, pageHeight = base.height * scale;
      const left = col * TILE_SIZE, top = row * TILE_SIZE;
      // One pixel of overlap hides seams when the board scales the tiles.
      const width = Math.min(TILE_SIZE + 1, TILE_LEVEL - left), height = Math.min(TILE_SIZE + 1, Math.ceil(pageHeight) - top);
      if (width <= 0 || height <= 0) throw new Error('Tile is outside the page');
      const viewport = page.getViewport({ scale, offsetX: -left, offsetY: -top });
      const { canvas, context } = newCanvas(width, height);
      await page.render({ canvasContext: context, viewport }).promise;
      return { key, canvas, x: left / TILE_LEVEL, y: top / pageHeight, width: width / TILE_LEVEL, height: height / pageHeight };
    });
    tileQueue = entry.tile.catch(() => undefined);
    entry.tile.catch(() => { if (tiles.get(key) === entry) tiles.delete(key); });
    tiles.set(key, entry);
    for (const [oldest, old] of tiles) {
      if (tiles.size <= TILE_CACHE_ENTRIES) break;
      if (old !== entry) tiles.delete(oldest);
    }
    return entry.tile;
  };

  return {
    pageCount: document.numPages,
    renderPage,
    renderLevel,
    renderTile,
    destroy: () => {
      cache.clear();
      levels.clear();
      tiles.clear();
      release();
    },
  };
}

/** Levels the server renders. Sharper ones stay on the device. */
export const SERVER_LEVELS = [600, 1200] as const;

export interface ServerPagesSource {
  pages: readonly { width: number; height: number }[];
  /** A ready picture of a page, `width` pixels wide. */
  image: (index: number, width: number) => Promise<Blob>;
  /** The PDF itself, for the sharp level, tiles and export. Called once. */
  pdf: () => Promise<PdfDoc>;
}

/**
 * A document whose pages appear from ready server pictures at once, while the
 * PDF downloads and opens in the background for everything sharper. A picture
 * that cannot be fetched or decoded falls back to the device's own rendering,
 * so the board is never worse off than without the server.
 */
export function openServerPages(source: ServerPagesSource): PdfDoc {
  let destroyed = false;
  let local: Promise<PdfDoc> | null = null;
  const pdf = () => {
    if (destroyed) return Promise.reject(new Error('PDF is no longer open'));
    if (local) return local;
    const pending = source.pdf().then(doc => {
      if (destroyed) { doc.destroy(); throw new Error('PDF is no longer open'); }
      return doc;
    });
    local = pending;
    // Every failed load, not only the first eager load, must allow a retry.
    void pending.catch(() => { if (local === pending) local = null; });
    return pending;
  };
  // Start now: the sharp level is wanted a moment after the first picture.
  void pdf().catch(() => undefined);
  const ready = new Map<string, Promise<RenderedPage>>();
  const fromServer = async (index: number, level: number): Promise<RenderedPage> => {
    const size = source.pages[index];
    const blob = await source.image(index, level);
    const paint = (image: CanvasImageSource, width: number, height: number): RenderedPage => {
      if (!width || !height || destroyed) throw new Error('Page image unavailable');
      const canvas = window.document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas is not available');
      context.drawImage(image, 0, 0);
      // A server page is an opaque RGB PNG. Some mobile browsers return a
      // transparent backing store when decoding or allocating a bitmap fails.
      if (typeof context.getImageData === 'function' && context.getImageData(0, 0, 1, 1).data[3] === 0)
        throw new Error('Empty page bitmap');
      return { canvas, aspect: size.width / size.height };
    };
    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(blob);
        try { return paint(bitmap, bitmap.width, bitmap.height); }
        finally { bitmap.close(); }
      } catch { /* Older WebKit or a failed bitmap: decode as an ordinary image. */ }
    }
    const url = URL.createObjectURL(blob);
    try {
      const image = new window.Image();
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error('Page image could not be decoded'));
        image.src = url;
      });
      return paint(image, image.naturalWidth, image.naturalHeight);
    } finally { URL.revokeObjectURL(url); }
  };
  const serverPage = (index: number, level: number): Promise<RenderedPage> => {
    const key = `${index}:${level}`;
    const cached = ready.get(key);
    if (cached) { ready.delete(key); ready.set(key, cached); return cached; }
    const page = fromServer(index, level);
    ready.set(key, page);
    void page.catch(() => { if (ready.get(key) === page) ready.delete(key); });
    // Do not retain both raster sizes of every visited sheet forever.
    while (ready.size > 8) ready.delete(ready.keys().next().value!);
    return page;
  };
  const serverLevel = (width: number) => width <= 660 ? SERVER_LEVELS[0] : SERVER_LEVELS[1];
  // A GPU/canvas allocation can fail silently and resolve with a white raster.
  // Never replace a visible server worksheet with a blank high-resolution
  // device raster. A truly blank PDF remains valid when both sources agree.
  const hasContent = (canvas: HTMLCanvasElement): boolean | undefined => {
    const sample = window.document.createElement('canvas');
    sample.width = sample.height = 128;
    try {
      const context = sample.getContext('2d', { willReadFrequently: true });
      if (!context) return undefined;
      context.fillStyle = '#fff';
      context.fillRect(0, 0, 128, 128);
      context.drawImage(canvas, 0, 0, 128, 128);
      const data = context.getImageData(0, 0, 128, 128).data;
      for (let offset = 0; offset < data.length; offset += 4) {
        if (Math.min(data[offset], data[offset + 1], data[offset + 2]) < 225) return true;
      }
      return false;
    } catch { return undefined; }
    finally { sample.width = sample.height = 0; }
  };
  const preserveVisiblePage = async (index: number, page: RenderedPage): Promise<RenderedPage> => {
    if (hasContent(page.canvas) !== false) return page;
    const fallback = await serverPage(index, SERVER_LEVELS[1]).catch(() => null);
    return fallback && hasContent(fallback.canvas) === true ? fallback : page;
  };
  return {
    pageCount: source.pages.length,
    readyLevels: SERVER_LEVELS,
    // Both the ordinary student board and the level-based board can show a
    // ready page even if the device's PDF worker is temporarily unavailable.
    renderPage: (index, width) => serverPage(index, serverLevel(width * Math.min(window.devicePixelRatio || 1, 2)))
      .catch(() => pdf().then(doc => doc.renderPage(index, width))),
    renderLevel: (index, level) => {
      if (!(SERVER_LEVELS as readonly number[]).includes(level) || !source.pages[index]) {
        return pdf().then(doc => doc.renderLevel!(index, level))
          .then(page => preserveVisiblePage(index, page))
          .catch(() => serverPage(index, serverLevel(level)));
      }
      return serverPage(index, level).catch(() => pdf().then(doc => doc.renderLevel!(index, level)));
    },
    renderTile: (index, col, row, request) => pdf().then(doc => doc.renderTile!(index, col, row, request)),
    destroy: () => {
      destroyed = true;
      ready.clear();
      void local?.then(doc => doc.destroy(), () => undefined);
    },
  };
}
