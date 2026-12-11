import { describe, expect, it } from 'vitest';
import { TILE_LEVEL, TILE_SIZE, pageLevel, tilesFor } from './pdfDocument';
import { visiblePageRegion } from './usePageRegion';

const A4 = 210 / 297;

describe('page levels', () => {
  it('picks the smallest level that is not stretched', () => {
    expect(pageLevel(512)).toBe(600);
    expect(pageLevel(640)).toBe(600);
    expect(pageLevel(700)).toBe(1200);
    expect(pageLevel(1600)).toBe(2400);
    expect(pageLevel(2640)).toBe(2400);
    expect(pageLevel(2700)).toBe(TILE_LEVEL);
    expect(pageLevel(9000)).toBe(TILE_LEVEL);
  });

  it('asks only for tiles of the visible part, nearest to its centre first', () => {
    // The middle of an A4 page: a window of a quarter of its width.
    const tiles = tilesFor(A4, { x0: .4, y0: .45, x1: .6, y1: .55 });
    expect(tiles[0]).toEqual({ col: 2, row: 3 });
    expect(tiles.length).toBeLessThanOrEqual(9);
    const rows = Math.ceil(TILE_LEVEL / A4 / TILE_SIZE);
    for (const tile of tiles) {
      expect(tile.col).toBeGreaterThanOrEqual(1); expect(tile.col).toBeLessThanOrEqual(3);
      expect(tile.row).toBeLessThan(rows);
    }
  });

  it('never asks for more than a screenful, and for nothing without a region', () => {
    expect(tilesFor(A4, { x0: 0, y0: 0, x1: 1, y1: 1 }).length).toBe(20);
    expect(tilesFor(A4, { x0: .5, y0: .5, x1: .5, y1: .5 })).toEqual([]);
    expect(tilesFor(0, { x0: 0, y0: 0, x1: 1, y1: 1 })).toEqual([]);
  });
});

describe('visible page region', () => {
  const view = { zoom: 1, panX: 0, panY: 0 };

  it('is the on-screen part of a zoomed document page', () => {
    // A page 3000 px wide scrolled so that the screen shows its middle.
    const region = visiblePageRegion({ rect: { left: -1000, top: -2000, width: 3000, height: 3000 / A4 },
      layout: { width: 3000, height: 3000 / A4 }, clip: { left: 0, top: 0, width: 1000, height: 800 }, view, aspect: A4 });
    expect(region!.x0).toBeCloseTo(1 / 3, 5); expect(region!.x1).toBeCloseTo(2 / 3, 5);
    expect(region!.y0).toBeCloseTo(2000 / (3000 / A4), 5); expect(region!.y1).toBeCloseTo(2800 / (3000 / A4), 5);
  });

  it('stays correct while a pinch scales the page with CSS', () => {
    const region = visiblePageRegion({ rect: { left: -500, top: 0, width: 2000, height: 2000 / A4 },
      layout: { width: 1000, height: 1000 / A4 }, clip: { left: 0, top: 0, width: 1000, height: 800 }, view, aspect: A4 });
    expect(region!.x0).toBeCloseTo(.25, 5); expect(region!.x1).toBeCloseTo(.75, 5);
  });

  it('follows zoom and pan inside a single page frame', () => {
    // Frame 800x600 with a letterboxed A4 page, zoomed 4x about its top-left corner.
    const region = visiblePageRegion({ rect: { left: 0, top: 0, width: 800, height: 600 },
      layout: { width: 800, height: 600 }, clip: { left: 0, top: 0, width: 800, height: 600 },
      view: { zoom: 4, panX: -800, panY: 0 }, aspect: A4 });
    const pageWidth = 600 * A4, pageLeft = (800 - pageWidth) / 2;
    expect(region!.x0).toBeCloseTo(Math.max(0, (200 - pageLeft) / pageWidth), 5);
    expect(region!.x1).toBeCloseTo((400 - pageLeft) / pageWidth, 5);
    expect(region!.y1).toBeCloseTo(.25, 5);
  });

  it('is empty for a page that is off screen', () => {
    expect(visiblePageRegion({ rect: { left: 0, top: 900, width: 800, height: 1100 }, layout: { width: 800, height: 1100 },
      clip: { left: 0, top: 0, width: 1000, height: 800 }, view, aspect: A4 })).toBeNull();
  });
});
