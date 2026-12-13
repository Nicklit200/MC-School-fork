import { ApiRequestError, request, requestBlob, requestForm } from './client';
import { parseInteractiveSpec, type InteractiveSpec } from '../features/online-classes/interactiveTemplates';

export interface KolinContext {
  targetType?: 'student' | 'group';
  studentId?: string;
  currentWorkbookPage?: number;
  format?: 'pdf' | 'interactive';
}

export interface KolinHistoryMessage {
  role: 'user' | 'assistant';
  text: string;
}

export interface KolinTranscriptContext {
  state: 'included' | 'empty' | 'unavailable';
  segmentCount: number;
  truncated: boolean;
  latestSegmentAt: string | null;
  fromMs: number | null;
  toMs: number | null;
  transcriptionActive: boolean;
}

export interface KolinWorksheet {
  id: string;
  studentId: string | null;
  targetType?: 'student' | 'group';
  studentName: string;
  taskCount: number;
  pageCount: number;
  state: 'READY' | 'ADDED';
  fromPage?: number;
  toPage?: number;
  interactive?: InteractiveSpec[];
}

export interface KolinResponse {
  type: 'text' | 'worksheet' | 'interactive' | 'materials' | 'app';
  text: string;
  transcriptContext?: KolinTranscriptContext;
  /** A generated app draft. Only the id: status and source are read separately. */
  app?: { versionId: string };
  worksheet?: KolinWorksheet;
  materials?: KolinWorksheet[];
  boardContext?: KolinBoardContext;
}

export type KolinAppStatus = 'GENERATING' | 'PENDING_VALIDATION' | 'VALID' | 'INVALID' | 'FAILED';
export interface KolinAppTarget { targetType: 'student' | 'group'; studentId?: string; studentName?: string }
export interface KolinAppPlacement { targetType: 'student' | 'group'; studentId: string | null; pageNumber: number; operationId: string }
export interface KolinAppInfo {
  versionId: string; latestVersionId: string; appId: string; versionNo: number; status: KolinAppStatus;
  requestKind: 'CREATE' | 'EDIT' | 'REPAIR'; repairAttempt: number; maxRepairs: number; failureCode: string | null; confirmed: boolean;
  title?: string; goal?: string; description?: string; instructions?: string; teacherNote?: string; language?: string;
  /** scene: a declarative Kolyn Quick scene drawn by the trusted engine. code: a model-written app. */
  engine?: 'scene' | 'code'; tier?: string; review?: string | null; reviewEnabled?: boolean;
  usage?: { requests: number; inputTokens: number; cachedInputTokens: number; outputTokens: number; reasoningTokens: number; durationMs: number; costUsd: number | null };
  targets: KolinAppTarget[]; placements: KolinAppPlacement[];
}
export interface KolinAppValidationReport { passed: boolean; problems: { code: string; detail: string }[]; durationMs: number }

export interface KolinBoardSnapshot {
  studentId: string | null;
  boardId: string;
  pageNumber: number;
  documentVersion: number;
  revision: number;
  observedAt: string | null;
  capturedAt: string;
  imageDataUrl: string;
  scope: 'current_page' | 'first_page' | 'workbook' | 'task_page';
  sharedDocumentVersion?: number | null;
  totalPageCount: number;
  additionalPages: { pageNumber: number; revision: number; imageDataUrl: string }[];
}
export interface KolinPageAnalysisCandidate {
  studentId: string;
  boardId: string;
  pageNumber: number;
  documentVersion: number;
  sharedDocumentVersion: number;
  revision: number;
}

export interface KolinPageUsageRow {
  studentId: string;
  studentName: string;
  boardId: string;
  pageNumber: number;
  checks: number;
  uniqueRevisions: number;
  aiRequests: number; aiResponses: number;
  cacheHits: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number | null;
  costComplete: boolean;
}
export interface KolinPageUsageResponse {
  totals: {
    checks: number; uniqueRevisions: number; aiRequests: number; aiResponses: number; cacheHits: number;
    inProgressReuses: number; failedReuses: number; inputTokens: number;
    cachedInputTokens: number; outputTokens: number; reasoningTokens: number;
    costUsd: number | null; costComplete: boolean;
  };
  pages: KolinPageUsageRow[];
}

export interface KolinPageSolution {
  pageNumber: number;
  text: string;
}

export interface KolinPageAnalysisResult extends KolinPageAnalysisCandidate {
  id: string;
  state: 'RUNNING' | 'READY' | 'FAILED';
  text: string | null;
  failureCode: string | null;
  capturedAt: string;
  finishedAt: string | null;
  /** False when a newer pupil ink revision exists; retained as historical feedback. */
  isCurrent?: boolean;
}

export interface KolinBoardContext extends Omit<KolinBoardSnapshot, 'observedAt' | 'imageDataUrl' | 'additionalPages'> {
  studentName: string;
  imageSha256: string;
  pages: { pageNumber: number; revision: number; imageSha256: string }[];
}
export interface KolinReviewTarget {
  state: 'not_requested' | 'ready' | 'clarify';
  studentId?: string;
  studentName?: string;
  message?: string;
  scope?: 'current_page' | 'first_page' | 'workbook' | 'task_page';
  pageNumber?: number;
}

export function parseKolinMaterials(value: unknown): KolinWorksheet[] | undefined {
  if (!Array.isArray(value) || value.length !== 2) return;
  const parts = value.map(parseKolinWorksheet);
  if (parts.some(part => !part) || parts[0]!.id === parts[1]!.id
      || Boolean(parts[0]!.interactive) === Boolean(parts[1]!.interactive)) return;
  return parts as KolinWorksheet[];
}

/** Copy only server-owned artifact metadata, never a current board destination. */
export function parseKolinWorksheet(value: unknown): KolinWorksheet | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  const source = value as Record<string, unknown>;
  const group=source.targetType==='group';
  if (source.targetType!=null && source.targetType!=='student' && !group) return;
  if (typeof source.id !== 'string' || !source.id || (group?source.studentId!==null:typeof source.studentId !== 'string' || !source.studentId)
      || typeof source.studentName !== 'string' || !source.studentName.trim()
      || source.state !== 'READY' && source.state !== 'ADDED') return;
  const positive = (item: unknown): item is number => typeof item === 'number' && Number.isSafeInteger(item) && item > 0;
  if (!positive(source.taskCount) || !positive(source.pageCount)) return;
  const from = source.fromPage, to = source.toPage;
  if (from != null && !positive(from) || to != null && !positive(to)
      || typeof from === 'number' && typeof to === 'number' && from > to) return;
  const interactive = source.interactive == null ? undefined : Array.isArray(source.interactive) ? source.interactive.map(parseInteractiveSpec) : [];
  if (interactive && (interactive.length<1 || interactive.length>5 || interactive.some(spec=>!spec) || interactive.length!==source.taskCount)) return;
  return { ...(source.targetType?{targetType:group?'group' as const:'student' as const}:{}), ...(interactive ? {interactive:interactive as InteractiveSpec[]} : {}), id: source.id, studentId: source.studentId as string|null, studentName: source.studentName,
    taskCount: source.taskCount, pageCount: source.pageCount, state: source.state,
    ...(typeof from === 'number' ? { fromPage: from } : {}), ...(typeof to === 'number' ? { toPage: to } : {}) };
}

/** Optional server metadata never prevents an otherwise valid text answer. */
export function parseKolinTranscriptContext(value: unknown): KolinTranscriptContext | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  const source = value as Record<string, unknown>;
  if (source.state !== 'included' && source.state !== 'empty' && source.state !== 'unavailable') return;
  if (typeof source.segmentCount !== 'number' || !Number.isSafeInteger(source.segmentCount) || source.segmentCount < 0
      || typeof source.truncated !== 'boolean' || typeof source.transcriptionActive !== 'boolean') return;
  const offset = (item: unknown): item is number | null => item === null
    || typeof item === 'number' && Number.isSafeInteger(item) && item >= 0;
  if (!offset(source.fromMs) || !offset(source.toMs)
      || source.fromMs !== null && source.toMs !== null && source.fromMs > source.toMs) return;
  if (source.latestSegmentAt !== null && (typeof source.latestSegmentAt !== 'string'
      || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/.test(source.latestSegmentAt)
      || !Number.isFinite(Date.parse(source.latestSegmentAt)))) return;
  return { state: source.state, segmentCount: source.segmentCount, truncated: source.truncated,
    latestSegmentAt: source.latestSegmentAt, fromMs: source.fromMs, toMs: source.toMs,
    transcriptionActive: source.transcriptionActive };
}

const base = (classId: string) => `/online-classes/${encodeURIComponent(classId)}/kolin`;
const worksheetPath = (classId: string, id: string) => `${base(classId)}/worksheets/${encodeURIComponent(id)}`;

export const kolinApi = {
  /** A private voice note, never a room message or a published media track. */
  transcribe: async (classId: string, audio: File): Promise<string> => {
    const form = new FormData();
    form.append('audio', audio);
    const result = await requestForm<{ text: string }>(`${base(classId)}/transcribe`, form);
    const text = typeof result?.text === 'string' ? result.text.trim() : '';
    if (!text) throw new ApiRequestError(422, 'EMPTY_TRANSCRIPTION', 'No recognizable speech');
    return text;
  },
  pageAnalysisEnabled: (classId: string) =>
    request<{ enabled: boolean }>('GET', `${base(classId)}/page-analyses/enabled`),
  pageAnalysisCandidates: (classId: string) =>
    request<KolinPageAnalysisCandidate[]>('GET', `${base(classId)}/page-analyses/candidates`),
  manualPageAnalysisCandidates: (classId: string, studentId: string) =>
    request<KolinPageAnalysisCandidate[]>('GET', `${base(classId)}/page-analyses/manual-candidates?studentId=${encodeURIComponent(studentId)}`),
  analyzePage: (classId: string, snapshot: KolinBoardSnapshot) =>
    request<KolinPageAnalysisResult>('POST', `${base(classId)}/page-analyses`, snapshot),
  /** Prepared "how to solve" notes per workbook page (owner pilot, written by ChatGPT via MCP). */
  pageSolutions: (classId: string, studentId: string) =>
    request<KolinPageSolution[]>('GET', `${base(classId)}/page-analyses/solutions?studentId=${encodeURIComponent(studentId)}`),
  /** The common workbook's notes, shown to the host beside the shared board. */
  commonPageSolutions: (classId: string) =>
    request<KolinPageSolution[]>('GET', `${base(classId)}/page-analyses/solutions`),
  savedPageAnalyses: (classId: string, studentId: string) =>
    request<KolinPageAnalysisResult[]>('GET', `${base(classId)}/page-analyses?studentId=${encodeURIComponent(studentId)}`),
  status: (classId: string) => request<{ configured: boolean; generatedApps?: boolean }>('GET', `${base(classId)}/status`),
  appInfo: (classId: string, versionId: string) =>
    request<KolinAppInfo>('GET', `${base(classId)}/apps/versions/${encodeURIComponent(versionId)}`),
  appValidation: (classId: string, versionId: string, report: KolinAppValidationReport) =>
    request<KolinAppInfo>('POST', `${base(classId)}/apps/versions/${encodeURIComponent(versionId)}/validation`, report),
  /** Visual self-check: one picture of the ready draft. The answer may point at a corrected version. */
  appReview: (classId: string, versionId: string, picture: string) =>
    request<KolinAppInfo>('POST', `${base(classId)}/apps/versions/${encodeURIComponent(versionId)}/review`, { picture }),
  appPlace: (classId: string, versionId: string, target: { targetType: 'student' | 'group'; studentId?: string }) =>
    request<KolinAppPlacement>('POST', `${base(classId)}/apps/versions/${encodeURIComponent(versionId)}/placements`, target),
  /** Source for the sandbox. Also readable by pupils, but only for apps placed on a board they may open. */
  appSource: (classId: string, versionId: string) =>
    request<unknown>('GET', `/online-classes/${encodeURIComponent(classId)}/generated-apps/versions/${encodeURIComponent(versionId)}/source`),
  reviewTarget: (classId: string, text: string, context: KolinContext) =>
    request<KolinReviewTarget>('POST', `${base(classId)}/review-target`, { text, context }),
  send: (classId: string, text: string, history: KolinHistoryMessage[], context: KolinContext, clientMessageId?: string, boardReview?: KolinBoardSnapshot) =>
    request<KolinResponse>('POST', `${base(classId)}/messages`, {
      text,
      ...(boardReview ? { boardReview } : {}),
      ...(clientMessageId ? { clientMessageId } : {}),
      history: history.slice(-8).map(message => ({ role: message.role, text: message.text })),
      context: {
        ...(context.format ? { format: context.format } : {}),
        ...(context.targetType ? { targetType: context.targetType } : {}),
        ...(context.studentId ? { studentId: context.studentId } : {}),
        ...(context.currentWorkbookPage !== undefined ? { currentWorkbookPage: context.currentWorkbookPage } : {}),
      },
    }),
  worksheetPreview: (classId: string, id: string) => requestBlob(`${worksheetPath(classId, id)}/preview`),
  worksheetPdf: (classId: string, id: string) => requestBlob(`${worksheetPath(classId, id)}/pdf`),
  appendWorksheet: (classId: string, id: string) => request<KolinWorksheet>('POST', `${worksheetPath(classId, id)}/append`),
};

/** Internal school accounting. The server requires an ADMIN session. */
export interface AdminKolinUsageLesson {
  classId: string;
  teacherId: string;
  teacherName: string;
  title: string;
  scheduledStartAt: string;
  checks: number;
  uniqueRevisions: number;
  aiRequests: number;
  aiResponses: number;
  cacheHits: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number | null;
  costComplete: boolean;
}
export const adminKolinUsageApi = {
  lessons: (days: number) => request<AdminKolinUsageLesson[]>('GET', '/admin/kolyn-usage?days=' + days),
  detail: (classId: string, teacherId: string) => request<KolinPageUsageResponse>('GET',
    '/admin/kolyn-usage/' + encodeURIComponent(classId) + '?teacherId=' + encodeURIComponent(teacherId)),
};
