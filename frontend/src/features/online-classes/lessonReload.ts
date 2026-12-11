const KEY = 'mc.lesson.joined:';
const WINDOW_MS = 3 * 60 * 60 * 1000;
const seenThisLoad = new Set<string>();

/**
 * True once per page load when this tab had already been in the same lesson:
 * the page was refreshed, or the browser discarded the tab (on a tablet,
 * usually for memory) and loaded it again. Session storage survives both and
 * is not shared with other tabs.
 */
export function lessonPageReloaded(classId: string, now = Date.now(), storage: Pick<Storage, 'getItem' | 'setItem'> | null = safeStorage()): boolean {
  if (seenThisLoad.has(classId) || !storage) return false;
  seenThisLoad.add(classId);
  try {
    const before = Number(storage.getItem(KEY + classId));
    storage.setItem(KEY + classId, String(now));
    return Number.isFinite(before) && before > 0 && now - before < WINDOW_MS;
  } catch { return false; }
}

function safeStorage(): Storage | null {
  try { return window.sessionStorage; } catch { return null; }
}

/** Tests only. */
export function forgetLessonLoads(): void { seenThisLoad.clear(); }
