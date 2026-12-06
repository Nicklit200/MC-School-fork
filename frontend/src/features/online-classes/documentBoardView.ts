import { clampZoom } from './boardView';

export interface DocumentPoint { x: number; y: number }
export interface DocumentScroll { left: number; top: number }

export interface CompactPageReviewColumns {
  paperWidth: number;
  reviewWidth: number;
  gap: number;
}

/** In the all-pupils overview, reserve an A4-sized left column and give every
 * remaining horizontal pixel to the readable Kolyn feedback panel. */
export function compactPageReviewColumns(
  viewportWidth: number,
  viewportHeight: number,
  aspect: number,
  gap = 8,
  pageShare = 0.42,
  minimumReviewWidth = 120,
): CompactPageReviewColumns {
  const width = Number.isFinite(viewportWidth) ? Math.max(0, viewportWidth) : 0;
  const height = Number.isFinite(viewportHeight) ? Math.max(0, viewportHeight) : 0;
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 210 / 297;
  const safeGap = Math.min(width, Math.max(0, gap));
  const minimumPaperWidth = Math.min(96, Math.max(0, width - safeGap));
  const reviewFloor = Math.min(Math.max(0, minimumReviewWidth), Math.max(0, width - safeGap - minimumPaperWidth));
  const maximumPaperWidth = Math.max(0, width - safeGap - reviewFloor);
  const share = Math.min(1, Math.max(0, pageShare));
  const paperWidth = Math.min(maximumPaperWidth, width * share, height * safeAspect);
  return { paperWidth, reviewWidth: Math.max(0, width - paperWidth - safeGap), gap: safeGap };
}

/** Real page dimensions, so the canvas and its input coordinates resize together. */
export function documentPageSize(width: number, height: number, aspect: number, zoom = 1) {
  const baseWidth = Math.min(width, height * aspect);
  return { width: baseWidth * zoom, height: baseWidth / aspect * zoom };
}

/** Give a zooming page room to move in both directions before it becomes
 * wider than the viewport. No gutter at fit; blank margins stay bounded. */
export function documentRailWidth(baseWidth: number, viewportWidth: number, zoom: number): number {
  const gutter = Math.min(viewportWidth / 2, Math.max(0, zoom - 1) * baseWidth / 2);
  return Math.max(viewportWidth, baseWidth * zoom) + 2 * gutter;
}

/** Keep the same document point under the cursor while the entire rail grows. */
export function zoomDocumentScroll({ zoom, nextZoom, scroll, origin, railWidth, nextRailWidth, anchor, pan = { x: 0, y: 0 }, maxScroll, page }: {
  zoom: number; nextZoom: number; scroll: DocumentScroll; origin: DocumentPoint;
  railWidth: number; nextRailWidth: number; anchor: DocumentPoint; pan?: DocumentPoint;
  /** Bounds of the next layout, including the clear viewport and scaled gaps. */
  maxScroll?: DocumentScroll;
  /** The page column at the next zoom. Like a notebook app, a page wider than
   * the screen keeps its edges at the screen's edges, and a narrower one stays
   * wholly on screen, so zooming never uncovers more empty rail beside it. */
  page?: { width: number; viewportWidth: number };
}): DocumentScroll {
  const next = clampZoom(nextZoom);
  const x = (scroll.left + anchor.x - origin.x - railWidth / 2) / zoom;
  const y = (scroll.top + anchor.y - origin.y) / zoom;
  let left = origin.x + nextRailWidth / 2 + x * next - anchor.x - pan.x;
  if (page && page.width > 0 && page.viewportWidth > 0) {
    // Empty rail already on screen before this step may stay (it was panned
    // there on purpose); zooming only must not uncover more of it.
    const width = page.width * zoom / next, before = (railWidth - width) / 2;
    const leftGap = Math.max(0, before - scroll.left);
    const rightGap = Math.max(0, scroll.left + page.viewportWidth - before - width);
    const pageLeft = (nextRailWidth - page.width) / 2;
    const pageRightAtEdge = pageLeft + page.width - page.viewportWidth;
    left = Math.min(Math.max(pageLeft, pageRightAtEdge) + rightGap,
      Math.max(Math.min(pageLeft, pageRightAtEdge) - leftGap, left));
  }
  return {
    left: Math.min(Math.max(0, maxScroll?.left ?? Infinity), Math.max(0, left)),
    top: Math.min(Math.max(0, maxScroll?.top ?? Infinity), Math.max(0, origin.y + y * next - anchor.y - pan.y)),
  };
}

/** The browser clamps scrolling to these limits after resizing the rail. Use
 * the same limits before composing another gesture, even before React commits. */
export function documentScrollBounds(rail: { width: number; height: number }, viewport: { width: number; height: number }): DocumentScroll {
  return { left: Math.max(0, rail.width - viewport.width), top: Math.max(0, rail.height - viewport.height) };
}

/** A pinch is laid out for real when the fingers lift. Laying out under
 * moving fingers stutters, so only a long, still hold sharpens it earlier. */
export const DOCUMENT_COMMIT_IDLE_MS = 1500;

/** How long a rubber-banded page takes to spring back to the zoom limit. */
export const ZOOM_SPRING_MS = 260;

/**
 * Extra visual scale for a pinch past the zoom limits, like a notebook app's
 * rubber band: the page yields less and less, then springs back on release.
 * `ratio` is the unclamped zoom divided by the clamped zoom.
 */
export function zoomRubberBand(ratio: number): number {
  if (!Number.isFinite(ratio) || ratio <= 0 || Math.abs(ratio - 1) < 1e-6) return 1;
  return Math.min(1.2, Math.max(0.8, ratio ** 0.35));
}

/** Scales an already transformed rail about a client point, as one transform. */
export function overshootRailTransform(base: { x: number; y: number; scale: number }, scale: number,
  anchor: { x: number; y: number }, railLayout: { x: number; y: number }) {
  return { x: scale * base.x + (1 - scale) * (anchor.x - railLayout.x),
    y: scale * base.y + (1 - scale) * (anchor.y - railLayout.y), scale: scale * base.scale };
}

/**
 * The CSS transform (origin at the rail's top left) that makes the rail, laid
 * out at `base`, look exactly like it will at `next`. Pages are centred in the
 * rail, so horizontal positions grow from the rail's centre; vertical ones
 * from its top, gaps included.
 */
export function documentPreviewTransform(
  base: { zoom: number; scroll: DocumentScroll; railWidth: number },
  next: { zoom: number; scroll: DocumentScroll; railWidth: number },
): { x: number; y: number; scale: number } {
  const scale = next.zoom / base.zoom;
  return {
    x: base.scroll.left - next.scroll.left + next.railWidth / 2 - scale * base.railWidth / 2,
    y: base.scroll.top - next.scroll.top,
    scale,
  };
}
