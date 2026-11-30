import { beforeEach, expect, it, vi } from 'vitest';
import { matchesAnalysisCandidate, checkStudentPage, checkStudentPages } from './useAutomaticPageAnalysis';
import { kolinApi } from '../../api/kolin';
import { captureBoardPage } from './boardExport';
vi.mock('../../api/kolin', () => ({ kolinApi: { manualPageAnalysisCandidates: vi.fn(), analyzePage: vi.fn() } }));
vi.mock('./boardExport', () => ({ captureBoardPage: vi.fn() }));
import type { KolinBoardSnapshot, KolinPageAnalysisCandidate } from '../../api/kolin';

const candidate: KolinPageAnalysisCandidate = {
  studentId: 'pupil', boardId: 'personal-pupil', pageNumber: 2,
  documentVersion: 0, sharedDocumentVersion: 3, revision: 7,
};
const snapshot: KolinBoardSnapshot = {
  ...candidate, scope: 'task_page', imageDataUrl: 'data:image/jpeg;base64,example',
  capturedAt: new Date().toISOString(), observedAt: null, totalPageCount: 5, additionalPages: [],
};

it('accepts only the exact candidate version', () => {
  expect(matchesAnalysisCandidate(candidate, snapshot)).toBe(true);
  for (const changed of [
    { revision: 8 }, { pageNumber: 3 }, { studentId: 'other' },
    { boardId: 'board-1' }, { documentVersion: 1 }, { sharedDocumentVersion: 4 },
    { scope: 'workbook' as const },
  ]) expect(matchesAnalysisCandidate(candidate, { ...snapshot, ...changed })).toBe(false);
});


const rows = [1, 2, 3, 4, 5].map(pageNumber => ({ ...candidate, pageNumber }));
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(kolinApi.manualPageAnalysisCandidates).mockResolvedValue(rows);
  vi.mocked(captureBoardPage).mockImplementation(async (_classId, studentId, boardId, index) => ({
    ...snapshot, studentId, boardId, pageNumber: index + 1,
  }));
  vi.mocked(kolinApi.analyzePage).mockImplementation(async (_classId, snap) => ({
    ...candidate, pageNumber: snap.pageNumber, id: 'check-' + snap.pageNumber, state: 'READY',
    text: 'ok', failureCode: null, capturedAt: snap.capturedAt, finishedAt: snap.capturedAt,
  }));
});

it('captures only the selected pupil, board and page', async () => {
  vi.mocked(kolinApi.manualPageAnalysisCandidates).mockResolvedValue([
    ...rows, { ...candidate, studentId: 'other' }, { ...candidate, boardId: 'other' }, candidate,
  ]);
  expect(await checkStudentPage('lesson', 'pupil', 'personal-pupil', 2))
    .toEqual({ checked: 1, skipped: 0, failed: 0 });
  expect(captureBoardPage).toHaveBeenCalledExactlyOnceWith('lesson', 'pupil', 'personal-pupil', 1, null, 'task_page', true);
  expect(kolinApi.analyzePage).toHaveBeenCalledExactlyOnceWith('lesson', expect.objectContaining({ pageNumber: 2, studentId: 'pupil' }));
});

it('does not capture unchanged or replaced pages', async () => {
  await checkStudentPage('lesson', 'pupil', 'personal-pupil', 8);
  await checkStudentPage('lesson', 'pupil', 'old-board', 2);
  expect(captureBoardPage).not.toHaveBeenCalled();
  expect(kolinApi.analyzePage).not.toHaveBeenCalled();
});

it('does not send a stale snapshot to the model', async () => {
  vi.mocked(captureBoardPage).mockResolvedValue({ ...snapshot, revision: 8 });
  expect(await checkStudentPage('lesson', 'pupil', 'personal-pupil', 2))
    .toEqual({ checked: 0, skipped: 1, failed: 0 });
  expect(kolinApi.analyzePage).not.toHaveBeenCalled();
});

it('overlaps up to three model calls and prevents duplicate checks', async () => {
  let active = 0, peak = 0;
  const releases: Array<() => void> = [];
  vi.mocked(kolinApi.analyzePage).mockImplementation(async (_classId, snap) => {
    active++; peak = Math.max(peak, active);
    await new Promise<void>(resolve => releases.push(resolve));
    active--;
    return { ...candidate, pageNumber: snap.pageNumber, id: 'check-' + snap.pageNumber,
      state: 'READY', text: 'ok', failureCode: null, capturedAt: snap.capturedAt, finishedAt: snap.capturedAt };
  });
  const first = checkStudentPages('lesson', 'pupil');
  await vi.waitFor(() => expect(releases.length).toBe(3));
  expect(peak).toBe(3);
  expect(await checkStudentPage('lesson', 'pupil', 'personal-pupil', 2))
    .toEqual({ checked: 0, skipped: 1, failed: 0 });
  releases.splice(0).forEach(resolve => resolve());
  await vi.waitFor(() => expect(releases.length).toBe(2));
  releases.splice(0).forEach(resolve => resolve());
  expect(await first).toEqual({ checked: 5, skipped: 0, failed: 0 });
  expect(peak).toBe(3);
  expect(kolinApi.analyzePage).toHaveBeenCalledTimes(5);
});
