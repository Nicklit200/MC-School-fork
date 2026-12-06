import { describe, expect, it } from 'vitest';
import { compactPageReviewColumns, zoomRubberBand, overshootRailTransform, documentPageSize, documentRailWidth, documentScrollBounds, zoomDocumentScroll, documentPreviewTransform } from './documentBoardView';

describe('continuous document geometry', () => {
  it('anchors the pupil page on the left and allocates the remaining overview width to Kolyn', () => {
    const columns = compactPageReviewColumns(800, 450, 210 / 297);
    expect(columns.paperWidth).toBeCloseTo(450 * (210 / 297));
    expect(columns.reviewWidth).toBeCloseTo(800 - columns.paperWidth - columns.gap);
    expect(columns.reviewWidth).toBeGreaterThan(columns.paperWidth);
    expect(columns.paperWidth + columns.gap + columns.reviewWidth).toBeCloseTo(800);
  });

  it('keeps both overview columns inside small tiles without negative widths', () => {
    const columns = compactPageReviewColumns(200, 200, 210 / 297);
    expect(columns.paperWidth).toBeGreaterThan(0);
    expect(columns.reviewWidth).toBeGreaterThan(0);
    expect(columns.paperWidth + columns.gap + columns.reviewWidth).toBeCloseTo(200);
    const tiny = compactPageReviewColumns(80, 100, 210 / 297);
    expect(tiny.paperWidth).toBeGreaterThanOrEqual(0);
    expect(tiny.reviewWidth).toBeGreaterThanOrEqual(0);
    expect(tiny.paperWidth + tiny.gap + tiny.reviewWidth).toBeCloseTo(80);
  });

  it('scales portrait and landscape paper without changing their format', () => {
    expect(documentPageSize(800, 600, 4, 2)).toEqual({ width: 1600, height: 400 });
    const a4 = documentPageSize(800, 600, 210 / 297, 2);
    expect(a4.height).toBe(1200);
    expect(a4.width / a4.height).toBeCloseTo(210 / 297);
  });

  it('keeps a point on a later page anchored when zooming and moving two fingers', () => {
    const next = zoomDocumentScroll({ zoom: 1, nextZoom: 2, scroll: { left: 0, top: 500 },
      origin: { x: 20, y: 100 }, railWidth: 800, nextRailWidth: 1000,
      anchor: { x: 420, y: 400 }, pan: { x: 30, y: -20 } });
    expect(next).toEqual({ left: 70, top: 1320 });
    // 800 logical pixels below the rail's start remain at the new midpoint.
    expect(100 + 800 * 2 - next.top).toBe(380);
    expect(20 + 1000 / 2 - next.left).toBe(450);
  });

  it('reverses an anchored zoom and clamps the scroll at document edges', () => {
    const original = { left: 140, top: 1700 };
    const input = { origin: { x: 20, y: 100 }, anchor: { x: 450, y: 400 } };
    const larger = zoomDocumentScroll({ ...input, zoom: 2, nextZoom: 3, scroll: original, railWidth: 1000, nextRailWidth: 1500 });
    const restored = zoomDocumentScroll({ ...input, zoom: 3, nextZoom: 2, scroll: larger, railWidth: 1500, nextRailWidth: 1000 });
    expect(restored.left).toBeCloseTo(original.left);
    expect(restored.top).toBeCloseTo(original.top);
    expect(zoomDocumentScroll({ ...input, zoom: 2, nextZoom: 1, scroll: { left: 0, top: 0 }, railWidth: 1000, nextRailWidth: 800 }).top).toBe(0);
  });

  it('matches browser scroll limits for centered fit pages and a shorter document', () => {
    expect(documentScrollBounds({ width: 800, height: 460 }, { width: 800, height: 500 })).toEqual({ left: 0, top: 0 });
    expect(documentScrollBounds({ width: 1200, height: 1600 }, { width: 800, height: 500 })).toEqual({ left: 400, top: 1100 });
    expect(zoomDocumentScroll({ zoom: 1, nextZoom: 1.1, scroll: { left: 0, top: 0 },
      origin: { x: 20, y: 100 }, railWidth: 800, nextRailWidth: 800, anchor: { x: 700, y: 450 },
      maxScroll: { left: 0, top: 6 } })).toEqual({ left: 0, top: 6 });
  });

  it.each([-.5, -.2, .2, .5])('keeps an off-centre point on a fit portrait page under the pinch centroid (%s)', fraction => {
    const baseWidth = 320, viewportWidth = 800, zoom = 1.5;
    const beforeWidth = documentRailWidth(baseWidth, viewportWidth, 1);
    const nextWidth = documentRailWidth(baseWidth, viewportWidth, zoom);
    const point = baseWidth * fraction;
    const anchor = { x: 20 + beforeWidth / 2 + point, y: 300 };
    const scroll = zoomDocumentScroll({ zoom: 1, nextZoom: zoom, scroll: { left: 0, top: 0 },
      origin: { x: 20, y: 100 }, railWidth: beforeWidth, nextRailWidth: nextWidth, anchor,
      maxScroll: { left: nextWidth - viewportWidth, top: 1000 } });
    expect((scroll.left + anchor.x - 20 - nextWidth / 2) / zoom).toBeCloseTo(point);
    expect(nextWidth).toBe(960);
  });

  it('composes several uncommitted gestures using the same anchor and next-layout limits', () => {
    const origin = { x: 20, y: 100 }, anchor = { x: 450, y: 300 };
    const initial = { left: 130, top: 700 };
    let scroll = initial, zoom = 2;
    for (const scale of [1.05, 1.08, 1.03]) {
      const nextZoom = zoom * scale;
      scroll = zoomDocumentScroll({ zoom, nextZoom, scroll, origin, anchor,
        railWidth: 500 * zoom, nextRailWidth: 500 * nextZoom,
        maxScroll: documentScrollBounds({ width: 500 * nextZoom, height: 2000 * nextZoom }, { width: 800, height: 500 }) });
      zoom = nextZoom;
    }
    const one = zoomDocumentScroll({ zoom: 2, nextZoom: zoom, scroll: initial, origin, anchor,
      railWidth: 1000, nextRailWidth: 500 * zoom });
    expect(scroll.left).toBeCloseTo(one.left);
    expect(scroll.top).toBeCloseTo(one.top);
  });
});

describe('zoomDocumentScroll page edges', () => {
  const base = { zoom: 2, scroll: { left: 0, top: 0 }, origin: { x: 0, y: 0 }, anchor: { x: 1100, y: 300 } };
  it('keeps a page wider than the screen against both screen edges while zooming out', () => {
    const viewportWidth = 1194, railWidth = 3000, nextRailWidth = 2600, pageWidth = 1500;
    const scroll = zoomDocumentScroll({ ...base, anchor: { x: 100, y: 300 }, nextZoom: 1.5, scroll: { left: 1200, top: 0 },
      railWidth, nextRailWidth, page: { width: pageWidth, viewportWidth } });
    const pageLeft = (nextRailWidth - pageWidth) / 2;
    expect(scroll.left).toBeGreaterThanOrEqual(pageLeft);
    expect(scroll.left + viewportWidth).toBeLessThanOrEqual(pageLeft + pageWidth);
  });
  it('keeps the point under the fingers when zooming in from a view panned past the page edge', () => {
    const viewportWidth = 1000, railWidth = 3000, nextRailWidth = 3600, pageWidth = 3000;
    const scroll = { left: 650, top: 0 }, anchor = { x: 300, y: 300 };
    const next = zoomDocumentScroll({ ...base, anchor, nextZoom: 2.4, scroll, railWidth, nextRailWidth,
      page: { width: pageWidth, viewportWidth } });
    const free = zoomDocumentScroll({ ...base, anchor, nextZoom: 2.4, scroll, railWidth, nextRailWidth });
    expect(next.left).toBeCloseTo(free.left);
  });
  it('keeps a page narrower than the screen wholly on screen', () => {
    const viewportWidth = 1194, nextRailWidth = 2000, pageWidth = 1000;
    const scroll = zoomDocumentScroll({ ...base, nextZoom: 1.2, scroll: { left: 500, top: 0 }, railWidth: 2400,
      nextRailWidth, page: { width: pageWidth, viewportWidth } });
    const pageLeft = (nextRailWidth - pageWidth) / 2;
    expect(scroll.left).toBeLessThanOrEqual(pageLeft);
    expect(scroll.left + viewportWidth).toBeGreaterThanOrEqual(pageLeft + pageWidth);
  });
});

describe('documentPreviewTransform', () => {
  it('shows every document point where the committed zoom will put it', () => {
    const base = { zoom: 1.2, scroll: { left: 40, top: 900 }, railWidth: 1000 };
    const next = { zoom: 2.7, scroll: { left: 610, top: 2480 }, railWidth: 2300 };
    const t = documentPreviewTransform(base, next);
    for (const [x, y] of [[0, 0], [-300, 120], [250, 1800], [410, 37]]) {
      // Document point (x from the page centre line, y from the top), on screen relative to the scroll origin.
      const previewX = -base.scroll.left + t.x + t.scale * (base.railWidth / 2 + x * base.zoom);
      const previewY = -base.scroll.top + t.y + t.scale * (y * base.zoom);
      expect(previewX).toBeCloseTo(-next.scroll.left + next.railWidth / 2 + x * next.zoom, 6);
      expect(previewY).toBeCloseTo(-next.scroll.top + y * next.zoom, 6);
    }
  });

  it('is the identity when nothing changed', () => {
    const view = { zoom: 2, scroll: { left: 10, top: 20 }, railWidth: 900 };
    expect(documentPreviewTransform(view, view)).toEqual({ x: 0, y: 0, scale: 1 });
  });
});

describe('zoom rubber band', () => {
  it('yields less and less past the limits and never more than a fifth', () => {
    expect(zoomRubberBand(1)).toBe(1);
    expect(zoomRubberBand(0.9)).toBeGreaterThan(0.9);
    expect(zoomRubberBand(0.9)).toBeLessThan(1);
    expect(zoomRubberBand(0.2)).toBe(0.8);
    expect(zoomRubberBand(1.1)).toBeLessThan(1.1);
    expect(zoomRubberBand(9)).toBe(1.2);
  });
  it('keeps the client point under the fingers fixed while overshooting', () => {
    const base = { x: 30, y: -40, scale: 1.5 }, layout = { x: 100, y: 50 }, anchor = { x: 400, y: 300 };
    const t = overshootRailTransform(base, 0.85, anchor, layout);
    const point = { x: (anchor.x - layout.x - base.x) / base.scale, y: (anchor.y - layout.y - base.y) / base.scale };
    expect(layout.x + t.x + t.scale * point.x).toBeCloseTo(anchor.x);
    expect(layout.y + t.y + t.scale * point.y).toBeCloseTo(anchor.y);
  });
});
