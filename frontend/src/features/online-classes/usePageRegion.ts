import { useEffect, useState, type RefObject } from 'react';
import { letterbox } from './annotations';
import type { PageView } from './boardView';
import type { PageRegion } from './pdfDocument';

type Box = { left: number; top: number; width: number; height: number };

/**
 * The part of a page that is on screen, as fractions of the page.
 *
 * `rect` is the page surface on screen (it may be CSS-scaled during a pinch),
 * `layout` its unscaled size, `clip` the area that can actually be seen. `view`
 * is the zoom and pan inside the surface (identity for a document page, whose
 * surface already has the zoomed size).
 */
export function visiblePageRegion({ rect, layout, clip, view, aspect }: {
  rect: Box; layout: { width: number; height: number }; clip: Box; view: PageView; aspect: number | null;
}): PageRegion | null {
  if (!(rect.width > 0 && rect.height > 0 && layout.width > 0 && layout.height > 0 && view.zoom > 0)) return null;
  const left = Math.max(rect.left, clip.left), top = Math.max(rect.top, clip.top);
  const right = Math.min(rect.left + rect.width, clip.left + clip.width);
  const bottom = Math.min(rect.top + rect.height, clip.top + clip.height);
  if (right <= left || bottom <= top) return null;
  const scaleX = rect.width / layout.width, scaleY = rect.height / layout.height;
  const page = letterbox(layout, aspect);
  if (!(page.width > 0 && page.height > 0)) return null;
  const x = (client: number) => (((client - rect.left) / scaleX - view.panX) / view.zoom - page.left) / page.width;
  const y = (client: number) => (((client - rect.top) / scaleY - view.panY) / view.zoom - page.top) / page.height;
  const unit = (value: number) => Math.min(1, Math.max(0, value));
  const region = { x0: unit(x(left)), y0: unit(y(top)), x1: unit(x(right)), y1: unit(y(bottom)) };
  return region.x1 > region.x0 && region.y1 > region.y0 ? region : null;
}

const same = (a: PageRegion | null, b: PageRegion | null) => a === b || Boolean(a && b
  && Math.abs(a.x0 - b.x0) < .01 && Math.abs(a.y0 - b.y0) < .01 && Math.abs(a.x1 - b.x1) < .01 && Math.abs(a.y1 - b.y1) < .01);

/** Follows the visible part of a page while `enabled`; settles shortly after movement stops. */
export function useVisiblePageRegion(
  surface: RefObject<HTMLElement | null>, enabled: boolean, view: PageView, aspect: number | null, revision: unknown,
): PageRegion | null {
  const [region, setRegion] = useState<PageRegion | null>(null);
  useEffect(() => {
    const element = surface.current;
    if (!enabled || !element) { setRegion(null); return; }
    const scroller = element.closest<HTMLElement>('.whiteboard__pages--continuous') ?? element.closest<HTMLElement>('.whiteboard');
    const measure = () => {
      const screen = { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
      const bounds = scroller?.getBoundingClientRect();
      const clip = bounds && bounds.width > 0 && bounds.height > 0 ? {
        left: Math.max(bounds.left, 0), top: Math.max(bounds.top, 0),
        width: Math.min(bounds.right, screen.width) - Math.max(bounds.left, 0),
        height: Math.min(bounds.bottom, screen.height) - Math.max(bounds.top, 0),
      } : screen;
      const next = visiblePageRegion({ rect: element.getBoundingClientRect(),
        layout: { width: element.offsetWidth, height: element.offsetHeight }, clip, view, aspect });
      setRegion(current => same(current, next) ? current : next);
    };
    let timer: number | undefined;
    // Tiles are for a view that has come to rest; rendering them for every
    // frame of a pan would only fall behind the fingers.
    const schedule = () => { window.clearTimeout(timer); timer = window.setTimeout(measure, 140); };
    measure();
    const passive = { capture: true, passive: true } as const;
    window.addEventListener('scroll', schedule, passive);
    window.addEventListener('resize', schedule);
    for (const type of ['pointerup', 'touchend', 'touchcancel'] as const) window.addEventListener(type, schedule, passive);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', schedule, passive);
      window.removeEventListener('resize', schedule);
      for (const type of ['pointerup', 'touchend', 'touchcancel'] as const) window.removeEventListener(type, schedule, passive);
    };
  }, [surface, enabled, view.zoom, view.panX, view.panY, aspect, revision]);
  return enabled ? region : null;
}
