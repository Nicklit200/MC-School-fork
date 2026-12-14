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

const classroomKey = 'mindcrafti.recentClassroom';
const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const accountPattern = new RegExp('^' + uuid + '$', 'i');
const classroomPattern = new RegExp('^/online-classes/' + uuid + '$', 'i');

export interface ClassroomResume {
  account: string;
  teacher: string;
  path: string;
}

export function isClassroomPath(path: string): boolean {
  return classroomPattern.test(path);
}

// Store only a navigation hint. The real account is distinct from the tab's
// impersonated teacher. No auth, LiveKit token, or media choice is persisted.
export function classroomAccount(teacher: string, impersonated: boolean): string | null {
  if (!accountPattern.test(teacher)) return null;
  if (!impersonated) return teacher;
  try {
    const real = JSON.parse(localStorage.getItem('authUser') || 'null');
    return real?.role === 'ADMIN' && typeof real.id === 'string' && accountPattern.test(real.id)
      ? real.id : null;
  } catch { return null; }
}

export function rememberClassroom(account: string, teacher: string, path: string): void {
  if (!accountPattern.test(account) || !accountPattern.test(teacher) || !isClassroomPath(path)) return;
  try {
    localStorage.setItem(classroomKey, JSON.stringify({ account, teacher, path, time: Date.now() }));
  } catch { /* Storage is optional. */ }
}

export function recentClassroom(account: string): ClassroomResume | null {
  try {
    const saved = JSON.parse(localStorage.getItem(classroomKey) || 'null');
    const age = Date.now() - saved?.time;
    if (accountPattern.test(account) && saved?.account === account && age >= 0 && age < lifetime
        && typeof saved.teacher === 'string' && accountPattern.test(saved.teacher)
        && typeof saved.path === 'string' && isClassroomPath(saved.path)) {
      return { account, teacher: saved.teacher, path: saved.path };
    }
  } catch { /* Ignore damaged state. */ }
  return null;
}

export function clearRecentClassroom(): void {
  try { localStorage.removeItem(classroomKey); } catch { /* Storage is optional. */ }
}
