import { useEffect, useState } from 'react';
import { type PageRegion, type PdfDoc, type RenderedTile, type TileRequest, tilesFor } from './pdfDocument';

/** Same cap as the legacy renderer: sharper on retina, bounded on 3x phones. */
export function devicePixels(): number {
  return Math.min(typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1, 2);
}

const NO_TILES: RenderedTile[] = [];

/**
 * Sharpest-level tiles for the visible `region` of a page (fractions of the
 * page), or none while `region` is null. Tiles that scroll away are dropped
 * from the board; the document keeps a small cache of them.
 */
export function usePdfTiles(doc: PdfDoc | null, index: number, aspect: number | null, region: PageRegion | null): RenderedTile[] {
  const [tiles, setTiles] = useState<{ doc: PdfDoc; index: number; list: RenderedTile[] } | null>(null);
  const wanted = doc?.renderTile && aspect && region ? tilesFor(aspect, region) : NO_TILES as never[];
  const wantedKey = wanted.map(tile => `${tile.col}:${tile.row}`).join(',');

  useEffect(() => {
    if (!doc?.renderTile || !wantedKey) { setTiles(null); return; }
    const request: TileRequest = { cancelled: false };
    const keys = new Set(wantedKey.split(',').map(key => `${index}:${key}`));
    setTiles(current => current && current.doc === doc && current.index === index
      ? { ...current, list: current.list.filter(tile => keys.has(tile.key)) } : { doc, index, list: [] });
    for (const key of wantedKey.split(',')) {
      const [col, row] = key.split(':').map(Number);
      doc.renderTile(index, col, row, request).then(tile => {
        if (request.cancelled) return;
        setTiles(current => current && current.doc === doc && current.index === index && !current.list.some(item => item.key === tile.key)
          ? { ...current, list: [...current.list, tile] } : current);
      }).catch(() => undefined);
    }
    return () => { request.cancelled = true; };
  }, [doc, index, wantedKey]);

  return tiles && tiles.doc === doc && tiles.index === index && wantedKey ? tiles.list : NO_TILES;
}
