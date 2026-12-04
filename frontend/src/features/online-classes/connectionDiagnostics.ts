import { getAccessToken } from '../../api/client';

const reasons: Record<number, string> = {
  0: 'DISCONNECT_UNKNOWN', 1: 'DISCONNECT_CLIENT', 2: 'DISCONNECT_DUPLICATE',
  3: 'DISCONNECT_SERVER_SHUTDOWN', 4: 'DISCONNECT_REMOVED', 5: 'DISCONNECT_ROOM_DELETED',
  6: 'DISCONNECT_STATE_MISMATCH', 7: 'DISCONNECT_JOIN_FAILURE', 8: 'DISCONNECT_MIGRATION',
  9: 'DISCONNECT_SIGNAL', 10: 'DISCONNECT_ROOM_CLOSED', 14: 'DISCONNECT_TIMEOUT',
  15: 'DISCONNECT_MEDIA',
};
export function disconnectCategory(reason?: number): string {
  return reason == null ? 'DISCONNECT_UNKNOWN' : reasons[reason] ?? 'DISCONNECT_OTHER';
}
type Incident = { eventId: string; category: string; observedAt: string };
const PREFIX = 'mindcrafti.connection-diagnostics.';
const TTL = 24 * 60 * 60 * 1000;
const MAX_PENDING = 80;
const inFlight = new Set<string>();
const memory = new Map<string, Incident[]>();
const keyFor = (classId: string, userId: string) => PREFIX + classId + '.' + userId;
const fresh = (event: Incident) => Date.parse(event.observedAt) >= Date.now() - TTL;
function read(key: string): Incident[] {
  try {
    const raw = sessionStorage.getItem(key);
    if (raw != null) return (JSON.parse(raw) as Incident[]).filter(fresh);
  } catch { /* Storage is optional. */ }
  return (memory.get(key) ?? []).filter(fresh);
}
function write(key: string, events: Incident[]) {
  const safe = events.filter(fresh).slice(-MAX_PENDING);
  if (safe.length) memory.set(key, safe); else memory.delete(key);
  try {
    if (safe.length) sessionStorage.setItem(key, JSON.stringify(safe));
    else sessionStorage.removeItem(key);
  } catch { /* An in-memory queue is enough while the page is open. */ }
}
function pruneStorage() {
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const key = sessionStorage.key(i);
      if (key?.startsWith(PREFIX)) write(key, read(key));
    }
  } catch { /* Storage restrictions must not affect a lesson. */ }
}

/** Only sends the caller's own queued reports while the same account is active.
 * Session storage keeps original timestamps across reloads in the same tab. */
export async function flushConnectionDiagnostics(classId: string, userId: string, token: string | null): Promise<void> {
  const key = keyFor(classId, userId);
  if (!token || token !== getAccessToken() || !userId || inFlight.has(key) || !navigator.onLine) return;
  inFlight.add(key);
  try {
    for (let count = 0; count < MAX_PENDING; count++) {
      if (token !== getAccessToken() || !navigator.onLine) break;
      const event = read(key)[0];
      if (!event) break;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const base = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1';
        const response = await fetch(`${base}/online-classes/${encodeURIComponent(classId)}/connection-diagnostics`, {
          method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(event), keepalive: true, signal: controller.signal,
        });
        if (!response.ok && ![400, 403, 404, 422].includes(response.status)) break;
        write(key, read(key).filter(item => item.eventId !== event.eventId));
      } catch {
        break; // Offline/timeout: keep the original event for the next recovery.
      } finally { clearTimeout(timeout); }
    }
  } finally { inFlight.delete(key); }
}

export function recordConnectionDiagnostic(classId: string, userId: string, token: string | null, category: string) {
  if (!userId || !token || getAccessToken() !== token) return;
  try {
    const key = keyFor(classId, userId);
    const event = { eventId: crypto.randomUUID(), category, observedAt: new Date().toISOString() };
    write(key, [...read(key), event]);
    void flushConnectionDiagnostics(classId, userId, token);
  } catch { /* Never block or disconnect a classroom for telemetry. */ }
}

export function attachBrowserConnectionDiagnostics(classId: string, userId: string, token: string | null) {
  if (!token || !userId) return () => {};
  pruneStorage();
  const report = (category: string) => recordConnectionDiagnostic(classId, userId, token, category);
  const online = () => report('BROWSER_ONLINE');
  const offline = () => report('BROWSER_OFFLINE');
  const visibility = () => report(document.hidden ? 'PAGE_HIDDEN' : 'PAGE_VISIBLE');
  const flush = () => { void flushConnectionDiagnostics(classId, userId, token); };
  window.addEventListener('online', online);
  window.addEventListener('offline', offline);
  document.addEventListener('visibilitychange', visibility);
  const timer = window.setInterval(flush, 15000);
  flush();
  return () => {
    window.removeEventListener('online', online);
    window.removeEventListener('offline', offline);
    document.removeEventListener('visibilitychange', visibility);
    window.clearInterval(timer);
  };
}
