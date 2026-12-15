const MARKER = 'mch.pupil-classroom-connected';

function marker(pupilId: string, classId: string) {
  return JSON.stringify([pupilId, classId]);
}

// Store no media choices, provider credentials or admission in the browser.
export function rememberPupilConnection(pupilId: string, classId: string) {
  try { sessionStorage.setItem(MARKER, marker(pupilId, classId)); }
  catch { /* Manual join is always available. */ }
}

export function forgetPupilConnection(pupilId: string, classId: string) {
  try {
    if (sessionStorage.getItem(MARKER) === marker(pupilId, classId)) {
      sessionStorage.removeItem(MARKER);
    }
  } catch { /* Storage can be disabled. */ }
}

export function consumePupilReload(pupilId: string, classId: string): boolean {
  try {
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (navigation?.type !== 'reload' || sessionStorage.getItem(MARKER) !== marker(pupilId, classId)) return false;
    sessionStorage.removeItem(MARKER);
    return true;
  } catch { return false; }
}
