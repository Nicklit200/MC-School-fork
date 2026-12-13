export function inSchoolApp(): boolean {
  return typeof window !== 'undefined' && window.top === window &&
    typeof (window as Window & { ReactNativeWebView?: { postMessage?: unknown } }).ReactNativeWebView?.postMessage === 'function';
}

const key = 'mindcrafti.recentGroup';
const groupRoute = /^\/groups\/[a-zA-Z0-9_-]{1,100}$/;
const lifetime = 30 * 60_000;

// A new WebView loses sessionStorage. Store only a short-lived navigation
// hint. Never recreate an impersonation session or restore query parameters.
export function rememberGroup(teacher: string | null, path: string) {
  try {
    if (teacher && groupRoute.test(path)) {
      localStorage.setItem(key, JSON.stringify({ teacher, path, time: Date.now() }));
    } else localStorage.removeItem(key);
  } catch { /* Storage is optional. */ }
}

export function recentGroup(teacher: string): string | null {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    const age = Date.now() - saved?.time;
    if (saved?.teacher === teacher && age >= 0 && age < lifetime &&
        typeof saved.path === 'string' && groupRoute.test(saved.path)) return saved.path;
  } catch { /* Ignore damaged state. */ }
  return null;
}
