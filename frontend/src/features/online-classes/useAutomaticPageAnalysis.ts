import { useEffect, useState } from 'react';
import { kolinApi, type KolinPageAnalysisCandidate, type KolinBoardSnapshot } from '../../api/kolin';

export interface ManualPageCheckSummary {
  checked: number;
  skipped: number;
  failed: number;
}

export function matchesAnalysisCandidate(candidate: KolinPageAnalysisCandidate, snapshot: KolinBoardSnapshot): boolean {
  return snapshot.studentId === candidate.studentId && snapshot.boardId === candidate.boardId
    && snapshot.pageNumber === candidate.pageNumber && snapshot.documentVersion === candidate.documentVersion
    && (snapshot.sharedDocumentVersion ?? 0) === candidate.sharedDocumentVersion
    && snapshot.revision === candidate.revision && snapshot.scope === 'task_page';
}

/** Keep the teacher feature gate, but never poll for paid page checks. */
export function useAutomaticPageAnalysis(classId: string, teacherId: string, enabled: boolean) {
  const scope = JSON.stringify([classId, teacherId]);
  const [permission, setPermission] = useState<{ scope: string; enabled: boolean }>();
  const pageAnalysisEnabled = enabled && permission?.scope === scope && permission.enabled;
  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    void kolinApi.pageAnalysisEnabled(classId).then(result => {
      if (!stopped) setPermission({ scope, enabled: result.enabled === true });
    }).catch(() => {
      if (!stopped) setPermission({ scope, enabled: false });
    });
    return () => { stopped = true; };
  }, [classId, scope, enabled]);
  return Boolean(pageAnalysisEnabled);
}

export interface PageCheckTarget {
  boardId: string;
  pageNumber: number;
}

const MAX_PARALLEL = 3;
let active = 0;
const waiting: Array<() => void> = [];
const inFlight = new Set<string>();
// Serialize PDF capture to protect the shared PDF worker; overlap model calls.
let captureTail: Promise<unknown> = Promise.resolve();
async function captureSerial<T>(work: () => Promise<T>): Promise<T> {
  const next = captureTail.then(work);
  captureTail = next.catch(() => {});
  return next;
}
async function withSlot(work: () => Promise<void>): Promise<void> {
  if (active < MAX_PARALLEL) active++;
  else await new Promise<void>(resolve => waiting.push(resolve));
  try { await work(); }
  finally {
    const next = waiting.shift();
    if (next) next();
    else active--;
  }
}

/** Only server-authorized new pupil ink. Filter an individual sheet before
 * capture, retaining the server's paid-request deduplication. */
export async function checkStudentPages(
  classId: string,
  studentId: string,
  isCurrent: () => boolean = () => true,
  target?: PageCheckTarget,
): Promise<ManualPageCheckSummary> {
  const summary: ManualPageCheckSummary = { checked: 0, skipped: 0, failed: 0 };
  if (!isCurrent()) return summary;
  if (target && (!target.boardId || !Number.isSafeInteger(target.pageNumber)
    || target.pageNumber < 1 || target.pageNumber > 1000)) return summary;
  const candidates = await kolinApi.manualPageAnalysisCandidates(classId, studentId);
  if (!isCurrent()) return summary;
  const seen = new Set<string>();
  const selected: Array<{ candidate: KolinPageAnalysisCandidate; key: string }> = [];
  for (const candidate of candidates) {
    if (candidate.studentId !== studentId) {
      if (!target) summary.skipped++;
      continue;
    }
    if (target && (candidate.boardId !== target.boardId || candidate.pageNumber !== target.pageNumber)) continue;
    const key = JSON.stringify([classId, studentId, candidate.boardId, candidate.pageNumber,
      candidate.documentVersion, candidate.sharedDocumentVersion, candidate.revision]);
    if (seen.has(key)) continue;
    seen.add(key);
    selected.push({ candidate, key });
  }
  let cursor = 0;
  async function worker() {
    while (isCurrent() && cursor < selected.length) {
      const { candidate, key } = selected[cursor++];
      if (inFlight.has(key)) { summary.skipped++; continue; }
      inFlight.add(key);
      try {
        await withSlot(async () => {
          if (!isCurrent()) return;
          try {
            const snapshot = await captureSerial(async () => {
              if (!isCurrent()) return null;
              const { captureBoardPage } = await import('./boardExport');
              if (!isCurrent()) return null;
              return captureBoardPage(classId, studentId, candidate.boardId,
                candidate.pageNumber - 1, null, 'task_page', true);
            });
            if (!snapshot || !isCurrent()) return;
            if (!matchesAnalysisCandidate(candidate, snapshot)) {
              summary.skipped++;
              return;
            }
            const receipt = await kolinApi.analyzePage(classId, snapshot);
            if (receipt.state === 'READY') summary.checked++;
            else if (receipt.state === 'RUNNING') summary.skipped++;
            else summary.failed++;
          } catch (error) {
            if (error instanceof Error && error.message === 'NO_PUPIL_INK') summary.skipped++;
            else summary.failed++;
          }
        });
      } finally { inFlight.delete(key); }
    }
  }
  await Promise.all(Array.from({ length: Math.min(MAX_PARALLEL, selected.length) }, worker));
  return summary;
}

export function checkStudentPage(classId: string, studentId: string, boardId: string,
  pageNumber: number, isCurrent: () => boolean = () => true): Promise<ManualPageCheckSummary> {
  return checkStudentPages(classId, studentId, isCurrent, { boardId, pageNumber });
}
