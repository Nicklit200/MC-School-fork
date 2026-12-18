import { ApiRequestError, getAccessToken } from './client';
import type { LessonPreparation } from './types';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1';

function isUkrainian(): boolean {
  try { return typeof localStorage !== 'undefined' && localStorage.getItem('language') === 'UK'; } catch { return false; }
}

export type PersonalWorkbook = {
  studentId: string;
  studentName: string;
  hasWorkbook: boolean;
  filename: string | null;
  version: number;
  hasAnswers?: boolean;
  answersFilename?: string | null;
  answersVersion?: number;
};

export type AnswersMetadata = { hasAnswers: boolean; answersFilename: string | null; version: number };
export type PersonalAnswers = AnswersMetadata & { studentId: string };

export type PersonalWorkbooks = { enabled: boolean; students: PersonalWorkbook[] };

export type HomeworkSeriesResult = {
  targetType: 'student' | 'group';
  targetId: string;
  targetName: string;
  startDate: string;
  days: number;
  studentCount: number;
  created: number;
  skippedExisting: number;
  assignments: Array<{
    date: string;
    studentId: string;
    studentName: string;
    filename: string;
    status: 'created' | 'skipped_existing';
    homeworkId?: string;
  }>;
};

function authHeaders(): Record<string, string> {
  const token = getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function parse<T>(response: Response): Promise<T> {
  const text = await response.text();
  let payload: any;
  try { payload = text ? JSON.parse(text) : undefined; } catch { payload = undefined; }
  if (!response.ok) throw new ApiRequestError(response.status, payload?.errorCode ?? 'UNKNOWN', payload?.message ?? response.statusText);
  return payload as T;
}

async function pdfBytes(eventId: string, kind: 'workbook' | 'answers' | 'transcript') {
  const response = await fetch(`${BASE_URL}/lesson-preparations/${encodeURIComponent(eventId)}/${kind}`, { headers: authHeaders(), cache: 'no-store', signal: AbortSignal.timeout?.(45000) });
  if (!response.ok) throw new ApiRequestError(response.status, kind.toUpperCase(), response.statusText);
  return response.arrayBuffer();
}

async function pdfUrl(eventId: string, kind: 'workbook' | 'answers' | 'transcript') {
  return URL.createObjectURL(new Blob([await pdfBytes(eventId, kind)], { type: 'application/pdf' }));
}

function uploadPdf(eventId: string, kind: 'workbook' | 'answers', file: File) {
  const form = new FormData();
  form.append('file', file);
  return fetch(`${BASE_URL}/lesson-preparations/${encodeURIComponent(eventId)}/${kind}`, {
    method: 'POST',
    headers: authHeaders(),
    body: form,
  }).then(parse<LessonPreparation>);
}

function uploadHomeworkSeries(eventId: string, startDate: string, days: number, files: File[]) {
  const form = new FormData();
  form.append('startDate', startDate);
  form.append('days', String(days));
  files.forEach((file) => form.append('files', file));
  return fetch(`${BASE_URL}/lesson-preparations/${encodeURIComponent(eventId)}/homework-series`, {
    method: 'POST',
    headers: authHeaders(),
    body: form,
  }).then(parse<HomeworkSeriesResult>);
}

export const lessonPreparationApi = {
  async preview(eventId: string, kind: 'workbook' | 'answers' | 'transcript' | 'personal-workbooks' | 'personal-answers' | 'completed-documents', signal: AbortSignal, id?: string) {
    const suffix = id ? '/' + encodeURIComponent(id) : '';
    const response = await fetch(`${BASE_URL}/lesson-preparations/${encodeURIComponent(eventId)}/${kind}${suffix}`, {
      headers: authHeaders(), cache: 'no-store', signal,
    });
    if (!response.ok) throw new ApiRequestError(response.status, kind.toUpperCase(), response.statusText);
    return response.blob();
  },
  answersMetadata(eventId: string) {
    return fetch(`${BASE_URL}/lesson-preparations/${encodeURIComponent(eventId)}/answers/metadata`, {
      headers: authHeaders(), cache: 'no-store', signal: AbortSignal.timeout?.(15000),
    }).then(parse<AnswersMetadata>);
  },
  personalAnswersMetadata(eventId: string, studentId: string) {
    return fetch(`${BASE_URL}/lesson-preparations/${encodeURIComponent(eventId)}/personal-answers/${encodeURIComponent(studentId)}/metadata`, {
      headers: authHeaders(), cache: 'no-store', signal: AbortSignal.timeout?.(15000),
    }).then(parse<PersonalAnswers>);
  },
  uploadPersonalAnswers(eventId: string, studentId: string, file: File) {
    const form = new FormData();
    form.append('file', file);
    return fetch(`${BASE_URL}/lesson-preparations/${encodeURIComponent(eventId)}/personal-answers/${encodeURIComponent(studentId)}`, {
      method: 'POST', headers: authHeaders(), body: form,
    }).then(parse<PersonalAnswers>);
  },
  async personalAnswersBytes(eventId: string, studentId: string) {
    const response = await fetch(`${BASE_URL}/lesson-preparations/${encodeURIComponent(eventId)}/personal-answers/${encodeURIComponent(studentId)}`, {
      headers: authHeaders(), cache: 'no-store', signal: AbortSignal.timeout?.(45000),
    });
    if (!response.ok) throw new ApiRequestError(response.status, 'PERSONAL_ANSWERS', response.statusText);
    return response.arrayBuffer();
  },
  async personalAnswersUrl(eventId: string, studentId: string) {
    const response = await fetch(`${BASE_URL}/lesson-preparations/${encodeURIComponent(eventId)}/personal-answers/${encodeURIComponent(studentId)}`, {
      headers: authHeaders(),
    });
    if (!response.ok) throw new ApiRequestError(response.status, 'PERSONAL_ANSWERS', response.statusText);
    return URL.createObjectURL(await response.blob());
  },
  personalWorkbooks(eventId: string) {
    return fetch(`${BASE_URL}/lesson-preparations/${encodeURIComponent(eventId)}/personal-workbooks`, {
      headers: authHeaders(),
    }).then(parse<PersonalWorkbooks>);
  },
  uploadPersonalWorkbook(eventId: string, studentId: string, file: File) {
    const form = new FormData();
    form.append('file', file);
    return fetch(`${BASE_URL}/lesson-preparations/${encodeURIComponent(eventId)}/personal-workbooks/${encodeURIComponent(studentId)}`, {
      method: 'POST', headers: authHeaders(), body: form,
    }).then(parse<PersonalWorkbook>);
  },
  async personalWorkbookUrl(eventId: string, studentId: string) {
    const response = await fetch(`${BASE_URL}/lesson-preparations/${encodeURIComponent(eventId)}/personal-workbooks/${encodeURIComponent(studentId)}`, {
      headers: authHeaders(),
    });
    if (!response.ok) throw new ApiRequestError(response.status, 'PERSONAL_WORKBOOK', response.statusText);
    return URL.createObjectURL(await response.blob());
  },
  get(eventId: string) {
    return fetch(`${BASE_URL}/lesson-preparations/${encodeURIComponent(eventId)}`, { headers: authHeaders() }).then(parse<LessonPreparation>);
  },
  update(eventId: string, payload: { coveredMaterial?: string; homeworkNotes: string; difficulties: string; lessonPlan: string; transcriptText: string }) {
    return fetch(`${BASE_URL}/lesson-preparations/${encodeURIComponent(eventId)}`, {
      method: 'PUT',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then(parse<LessonPreparation>);
  },
  uploadWorkbook(eventId: string, file: File) {
    return uploadPdf(eventId, 'workbook', file);
  },
  /** `afterPages`: the board's last used page, so the new pages land below it, never on top. */
  appendWorkbook(eventId: string, file: File, afterPages = 0) {
    const form = new FormData();
    form.append('file', file);
    if (afterPages > 0) form.append('afterPages', String(afterPages));
    return fetch(`${BASE_URL}/lesson-preparations/${encodeURIComponent(eventId)}/workbook/append`, {
      method: 'POST', headers: authHeaders(), body: form,
    }).then(parse<LessonPreparation>);
  },
  uploadAnswers(eventId: string, file: File) {
    return uploadPdf(eventId, 'answers', file);
  },
  uploadTranscript(eventId: string, file: File) {
    const form = new FormData();
    form.append('file', file);
    return fetch(`${BASE_URL}/lesson-preparations/${encodeURIComponent(eventId)}/transcript`, {
      method: 'POST',
      headers: authHeaders(),
      body: form,
    }).then(parse<LessonPreparation>);
  },
  workbookUrl(eventId: string) {
    return pdfUrl(eventId, 'workbook');
  },
  /** Raw bytes, for renderers that need them (no object URL to revoke). */
  answersBytes(eventId: string) {
    return pdfBytes(eventId, 'answers');
  },
  answersUrl(eventId: string) {
    return pdfUrl(eventId, 'answers');
  },
  transcriptUrl(eventId: string) {
    return pdfUrl(eventId, 'transcript');
  },
  archiveToDrive(eventId: string) {
    return fetch(`${BASE_URL}/lesson-preparations/${encodeURIComponent(eventId)}/drive-archive`, {
      method: 'POST',
      headers: authHeaders(),
    }).then(parse<LessonPreparation>);
  },
  assignHomeworkSeries(eventId: string, startDate: string, days: number, files: File[]) {
    return uploadHomeworkSeries(eventId, startDate, days, files);
  },
};

export type CompletedLessonDocument = { id: string; classId: string; boardId: string; filename: string; savedAt: string };

export const completedLessonApi = {
  list(eventId: string): Promise<CompletedLessonDocument[]> {
    return fetch(`${BASE_URL}/lesson-preparations/${encodeURIComponent(eventId)}/completed-documents`, { headers: authHeaders() }).then(parse<CompletedLessonDocument[]>);
  },
  save(eventId: string, classId: string, boardId: string, blob: Blob): Promise<CompletedLessonDocument> {
    const form = new FormData();
    form.append('classId', classId);
    form.append('boardId', boardId);
    form.append('file', blob, 'completed-board.pdf');
    return fetch(`${BASE_URL}/lesson-preparations/${encodeURIComponent(eventId)}/completed-documents`, {
      method: 'POST', headers: authHeaders(), body: form,
    }).then(parse<CompletedLessonDocument>);
  },
  uploadManual(eventId: string, file: File, studentId?: string): Promise<CompletedLessonDocument> {
    const form = new FormData();
    form.append('file', file);
    form.append('target', studentId ? 'student' : 'shared');
    if (studentId) form.append('studentId', studentId);
    return fetch(`${BASE_URL}/lesson-preparations/${encodeURIComponent(eventId)}/completed-documents/manual`, {
      method: 'POST', headers: authHeaders(), body: form,
    }).then(parse<CompletedLessonDocument>);
  },
  async open(eventId: string, id: string): Promise<void> {
    const tab = window.open('about:blank', '_blank');
    if (tab) tab.opener = null;
    try {
      const response = await fetch(`${BASE_URL}/lesson-preparations/${encodeURIComponent(eventId)}/completed-documents/${encodeURIComponent(id)}`, { headers: authHeaders() });
      if (!response.ok) throw new ApiRequestError(response.status, 'COMPLETED_DOCUMENT', response.statusText);
      const url = URL.createObjectURL(await response.blob());
      if (!tab) { URL.revokeObjectURL(url); throw new Error(isUkrainian() ? 'Дозвольте відкриття документа в новій вкладці.' : 'Разрешите открытие документа в новой вкладке.'); }
      tab.location.href = url;
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) { tab?.close(); throw error; }
  },
};
