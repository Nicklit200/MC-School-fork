// Bounded startup and WebView recovery. No credentials or page content in diagnostics.
export const WEB_READY_TIMEOUT_MS = 25000;
export const MAX_WEB_RETRIES = 2;
export const REQUEST_TIMEOUT_MS = 8000;
export const DIAGNOSTIC_CODES = [
  'SESSION_UNAVAILABLE', 'WEB_PROCESS_TERMINATED', 'WEB_NETWORK_ERROR',
  'WEB_HTTP_ERROR', 'WEB_READY_TIMEOUT', 'WEB_RENDER_ERROR', 'AUTH_REDIRECT',
] as const;
export type DiagnosticCode = typeof DIAGNOSTIC_CODES[number];

export class RequestTimeout extends Error {
  constructor() { super('Request timed out'); this.name = 'RequestTimeout'; }
}

export async function withDeadline<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  ms = REQUEST_TIMEOUT_MS,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve().then(() => operation(controller.signal)),
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => {
          reject(new RequestTimeout());
          controller.abort();
        }, ms);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export async function retryRead<T>(
  operation: () => Promise<T>,
  delays: readonly number[] = [500, 1200],
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try { return await operation(); }
    catch (error) {
      if (attempt >= delays.length) throw error;
      await new Promise<void>(resolve => setTimeout(resolve, delays[attempt]));
    }
  }
}

export function isInvalidSession(status: number) {
  return status === 401 || status === 403;
}

export function isTrustedOrigin(url: string, origin: string) {
  return url === origin || url.startsWith(origin + '/');
}

export type WebHealth = 'ready' | 'loading' | 'error';

export function webHealthProbe(origin: string, generation: number): string {
  return '(function(){' +
    'if(window.location.origin!==' + JSON.stringify(origin) + '||!window.ReactNativeWebView||window.top!==window)return;' +
    'var r=document.getElementById("root"),s="loading";' +
    'if(r&&r.querySelector("[data-mindcrafti-state=error]"))s="error";' +
    'else if(r&&r.firstElementChild&&!r.querySelector("[data-mindcrafti-state=loading]")&&r.getBoundingClientRect().height>0&&getComputedStyle(r).visibility!=="hidden"&&getComputedStyle(r).display!=="none")s="ready";' +
    'window.ReactNativeWebView.postMessage(JSON.stringify({type:"mindcrafti:health",generation:' + generation + ',state:s}));' +
    '})();true;';
}

export function parseHealthMessage(url: string, data: string, origin: string, generation: number): WebHealth | null {
  if (!isTrustedOrigin(url, origin) || data.length > 256) return null;
  try {
    const value = JSON.parse(data);
    return value?.type === 'mindcrafti:health' && value.generation === generation
      && ['ready', 'loading', 'error'].includes(value.state) ? value.state as WebHealth : null;
  } catch { return null; }
}

export function isExplicitLogout(url: string, data: string, origin: string) {
  if (!isTrustedOrigin(url, origin) || data.length > 128) return false;
  try { return JSON.parse(data)?.type === 'mindcrafti:logout'; } catch { return false; }
}


// Keep only the allowlisted classroom path, never a URL, query, token or lesson content.
const LESSON_PATH = /^\/online-classes\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// undefined = invalid/stale message; null = confirmed navigation away from the lesson.
export function parseLessonRouteMessage(url: string, data: string, origin: string, generation: number): string | null | undefined {
  if (!isTrustedOrigin(url, origin) || data.length > 200) return undefined;
  try {
    const value = JSON.parse(data);
    if (value?.type !== 'mindcrafti:lesson-route' || value.generation !== generation) return undefined;
    if (value.path === null) return null;
    return typeof value.path === 'string' && LESSON_PATH.test(value.path) ? value.path : undefined;
  } catch { return undefined; }
}

export function lessonRouteBridge(origin: string, generation: number): string {
  return String.raw`(function(){
    if(window.location.origin!==${JSON.stringify(origin)}||window.top!==window||!window.ReactNativeWebView||window.__mindcraftiLessonRouteInstalled)return;
    window.__mindcraftiLessonRouteInstalled=true;
    var last;
    function report(){
      var path=window.location.pathname;
      // A transient auth redirect must not forget the active lesson.
      if(path==='/login'||path==='/login/')return;
      var next=/^\/online-classes\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(path)?path:null;
      if(next===last)return;
      last=next;
      window.ReactNativeWebView.postMessage(JSON.stringify({type:'mindcrafti:lesson-route',generation:${generation},path:next}));
    }
    ['pushState','replaceState'].forEach(function(name){
      var original=window.history[name];
      window.history[name]=function(){var result=original.apply(this,arguments);report();return result;};
    });
    window.addEventListener('popstate',report);
    window.addEventListener('pageshow',report);
    report();
  })();true;`;
}
