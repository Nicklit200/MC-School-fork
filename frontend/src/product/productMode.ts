import { useEffect, useState } from 'react';
import { request } from '../api/client';

/** SCHOOL is the Mindcrafti school site; STUNDO the paid core service for independent teachers. */
export type ProductMode = 'SCHOOL' | 'STUNDO';

let cached: ProductMode | null = null;
let pending: Promise<ProductMode> | null = null;
const listeners = new Set<(mode: ProductMode) => void>();

const REMEMBERED = 'mindcrafti.productMode';
function remembered(): ProductMode | null {
  try { const value = localStorage.getItem(REMEMBERED); return value === 'STUNDO' || value === 'SCHOOL' ? value : null; } catch { return null; }
}
function publish(mode: ProductMode) {
  cached = mode;
  listeners.forEach((listener) => listener(mode));
}

/**
 * Asks the server which product this deployment is. The answer is remembered in the browser:
 * when the request fails once, the site keeps the product it had, instead of turning into the
 * school for the whole visit, and asks again a little later.
 */
export function loadProductMode(): Promise<ProductMode> {
  if (cached) return Promise.resolve(cached);
  pending ??= request<{ mode?: string }>('GET', '/public/product')
    .then((body) => {
      const mode: ProductMode = body?.mode === 'STUNDO' ? 'STUNDO' : 'SCHOOL';
      try { localStorage.setItem(REMEMBERED, mode); } catch { /* Private mode: nothing to remember. */ }
      publish(mode);
      return mode;
    })
    .catch(() => {
      const mode = remembered() ?? 'SCHOOL';
      listeners.forEach((listener) => listener(mode));
      pending = null;
      if (typeof window !== 'undefined') window.setTimeout(() => { if (!cached) void loadProductMode(); }, 4000);
      return mode;
    });
  return pending;
}

/** The product this deployment runs. Until the server answers it is the one this browser saw last here, and the school on a first visit. */
export function useProductMode(): ProductMode {
  const [mode, setMode] = useState<ProductMode>(cached ?? remembered() ?? 'SCHOOL');
  useEffect(() => {
    listeners.add(setMode);
    void loadProductMode();
    return () => { listeners.delete(setMode); };
  }, []);
  return mode;
}

/**
 * Screens Stundo shows: pupils and groups, the schedule and online lessons with the board,
 * homework, the lesson and workbook history, settings. Everything else is a school feature.
 */
const STUNDO_ROUTES: RegExp[] = [
  /^\/$/,
  /^\/login\/?$/,
  /^\/register\/?$/,
  /^\/activate\/?$/,
  /^\/for-teachers\/?$/,
  /^\/students\/?$/,
  /^\/students\/[^/]+\/?$/,
  /^\/students\/[^/]+\/(homeworks|lessons)(\/.*)?$/,
  /^\/teacher\/students\/[^/]+\/homeworks\/[^/]+\/?$/,
  /^\/teacher\/students\/[^/]+\/lesson-history\/.+$/,
  /^\/groups\/?$/,
  /^\/groups\/[^/]+\/?$/,
  /^\/groups\/[^/]+\/(lessons|homeworks)(\/.*)?$/,
  /^\/teacher\/lessons(\/.*)?$/,
  /^\/teacher\/online-classes\/?$/,
  /^\/teacher\/settings\/?$/,
  /^\/lesson-board\/.+$/,
  /^\/online-classes(\/.*)?$/,
  /^\/student\/lessons\/?$/,
  /^\/student\/homeworks(\/.*)?$/,
  /^\/settings\/?$/,
];

export function stundoRouteAllowed(pathname: string): boolean {
  return STUNDO_ROUTES.some((route) => route.test(pathname));
}

/** Where Stundo sends a user who opens a school-only screen. */
export function stundoHome(role: string | undefined): string {
  if (role === 'STUDENT') return '/student/homeworks';
  if (role === 'TEACHER' || role === 'ADMIN') return '/students';
  return '/login';
}
