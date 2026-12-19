import { useEffect, useState } from 'react';
import { request } from '../api/client';

/** SCHOOL is the Mindcrafti school site; STUNDO the paid core service for independent teachers. */
export type ProductMode = 'SCHOOL' | 'STUNDO';

let cached: ProductMode | null = null;
let pending: Promise<ProductMode> | null = null;
const listeners = new Set<(mode: ProductMode) => void>();

export function loadProductMode(): Promise<ProductMode> {
  if (cached) return Promise.resolve(cached);
  pending ??= request<{ mode?: string }>('GET', '/public/product')
    .then((body) => (body?.mode === 'STUNDO' ? 'STUNDO' : 'SCHOOL') as ProductMode)
    .catch(() => 'SCHOOL' as ProductMode)
    .then((mode) => {
      cached = mode;
      listeners.forEach((listener) => listener(mode));
      return mode;
    });
  return pending;
}

/** The product this deployment runs. SCHOOL until the server answers, so the school never loses a screen. */
export function useProductMode(): ProductMode {
  const [mode, setMode] = useState<ProductMode>(cached ?? 'SCHOOL');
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
