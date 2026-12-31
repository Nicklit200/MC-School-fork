import type {
  HomeworkCheckResult,
  AnswerResult,
  AuthResponse,
  Card,
  CardSummary,
  DailyReviewHistoryItem,
  GoogleCalendarConnection,
  GoogleMeetEventStatus,
  GroupLesson,
  CreateLessonRequest,
  CreateLessonSeriesRequest,
  Homework,
  HomeworkPageOverlay,
  ImportPreview,
  Language,
  MonthlyPlanResponse,
  PilotDueCardResult,
  ParsedCard,
  Question,
  Session,
  SessionResult,
  SessionType,
  StudentGroup,
  StudentListItem,
  StudentLearningProfileUpdate,
  StudentInvitation,
  StudentLesson,
  TestReviewReminderResult,
  Today,
  User,
} from './types';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1';

export type StudentHomeworkSettings = {
  prompt: string;
};

export class ApiRequestError extends Error {
  constructor(public readonly status: number, public readonly errorCode: string, message: string) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

const ACCESS_TOKEN_KEY = 'accessToken';
const SESSION_ACCESS_TOKEN_KEY = 'mindcrafti.impersonation.accessToken';
const LEGACY_ADMIN_TOKEN_KEY = 'mindcrafti.impersonation.adminToken';

// Migration from the old impersonation flow:
// previously the impersonated token replaced accessToken in localStorage while
// the real admin token lived only in sessionStorage. Repair that state once so
// the admin token becomes persistent and the impersonated token becomes tab-local.
const legacyAdminToken = sessionStorage.getItem(LEGACY_ADMIN_TOKEN_KEY);
const legacyCurrentToken = localStorage.getItem(ACCESS_TOKEN_KEY);
if (!sessionStorage.getItem(SESSION_ACCESS_TOKEN_KEY)
    && legacyAdminToken
    && legacyCurrentToken
    && legacyAdminToken !== legacyCurrentToken) {
  localStorage.setItem(ACCESS_TOKEN_KEY, legacyAdminToken);
  sessionStorage.setItem(SESSION_ACCESS_TOKEN_KEY, legacyCurrentToken);
  localStorage.removeItem('authUser');
}

let accessToken: string | null =
  sessionStorage.getItem(SESSION_ACCESS_TOKEN_KEY) ?? localStorage.getItem(ACCESS_TOKEN_KEY);

/** Set the real account token. This is the only token persisted across tabs. */
export function setAccessToken(token: string | null): void {
  sessionStorage.removeItem(SESSION_ACCESS_TOKEN_KEY);
  accessToken = token;
  sessionLost = false;
  if (token) localStorage.setItem(ACCESS_TOKEN_KEY, token);
  else localStorage.removeItem(ACCESS_TOKEN_KEY);
}

/** Set a temporary impersonation token for this browser tab only. */
export function setSessionAccessToken(token: string | null): void {
  if (token) sessionStorage.setItem(SESSION_ACCESS_TOKEN_KEY, token);
  else sessionStorage.removeItem(SESSION_ACCESS_TOKEN_KEY);
  accessToken = token ?? localStorage.getItem(ACCESS_TOKEN_KEY);
  sessionLost = false;
}

export function getAccessToken(): string | null { return accessToken; }
export function getPersistentAccessToken(): string | null { return localStorage.getItem(ACCESS_TOKEN_KEY); }
export function hasSessionAccessToken(): boolean { return Boolean(sessionStorage.getItem(SESSION_ACCESS_TOKEN_KEY)); }

/** Reads the times a token carries. Null for anything that is not one of ours. */
export function tokenTimes(token: string): { issuedAt: number; expiresAt: number; trialGuest: boolean } | null {
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const text = atob(part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '='));
    const claims = JSON.parse(text) as { iat?: unknown; exp?: unknown; trialClassId?: unknown };
    if (typeof claims.exp !== 'number') return null;
    const issuedAt = typeof claims.iat === 'number' ? claims.iat : claims.exp - 24 * 60 * 60;
    return { issuedAt: issuedAt * 1000, expiresAt: claims.exp * 1000, trialGuest: claims.trialClassId != null };
  } catch { return null; }
}

/** True once more than half of the token's life has passed and it still works. */
export function tokenNeedsRenewal(token: string, now: number): boolean {
  const times = tokenTimes(token);
  if (!times || times.trialGuest) return false;
  const left = times.expiresAt - now;
  return left > 0 && left < (times.expiresAt - times.issuedAt) / 2;
}

async function renewOne(token: string): Promise<string | null> {
  try {
    const response = await fetch(`${BASE_URL}/auth/renew`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) return null;
    const payload = (await response.json()) as { accessToken?: unknown };
    return typeof payload.accessToken === 'string' && payload.accessToken ? payload.accessToken : null;
  } catch { return null; }
}

let renewing: Promise<void> | null = null;

/**
 * Keeps a session that is in use alive. A token lasts a day and nothing used to
 * replace it, so a teacher who signed in yesterday afternoon lost the lesson's
 * requests at the same time today. Both stored tokens are looked after: the
 * account's own and, for an administrator working as a teacher, the tab's.
 */
export function renewAccessTokens(now: number = Date.now()): Promise<void> {
  if (renewing) return renewing;
  renewing = (async () => {
    // Another tab may already hold a newer account token.
    const stored = localStorage.getItem(ACCESS_TOKEN_KEY);
    if (stored && !sessionStorage.getItem(SESSION_ACCESS_TOKEN_KEY)) accessToken = stored;
    if (stored && tokenNeedsRenewal(stored, now)) {
      const next = await renewOne(stored);
      if (next && localStorage.getItem(ACCESS_TOKEN_KEY) === stored) {
        localStorage.setItem(ACCESS_TOKEN_KEY, next);
        if (!sessionStorage.getItem(SESSION_ACCESS_TOKEN_KEY)) accessToken = next;
      }
    }
    const tab = sessionStorage.getItem(SESSION_ACCESS_TOKEN_KEY);
    if (tab && tokenNeedsRenewal(tab, now)) {
      const next = await renewOne(tab);
      if (next && sessionStorage.getItem(SESSION_ACCESS_TOKEN_KEY) === tab) {
        sessionStorage.setItem(SESSION_ACCESS_TOKEN_KEY, next);
        accessToken = next;
      }
    }
  })().finally(() => { renewing = null; });
  return renewing;
}

/** Checks now, every ten minutes and whenever the tab is shown again. */
export function startAccessTokenRenewal(): () => void {
  const check = () => { void renewAccessTokens(); };
  const shown = () => { if (document.visibilityState === 'visible') check(); };
  check();
  const timer = window.setInterval(check, 10 * 60 * 1000);
  document.addEventListener('visibilitychange', shown);
  return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', shown); };
}


/** Sent on window once the server no longer accepts this tab's sign-in. */
export const SESSION_EXPIRED_EVENT = 'mc-session-expired';
let sessionLost = false;
let checkingSession: Promise<void> | null = null;

export function isSessionLost(): boolean { return sessionLost; }

/**
 * Called for a 401 on a signed-in request. One request refused is not proof:
 * a guest is refused outside its lesson, and another tab may hold a newer
 * token. Only when the server refuses this token for the account itself is
 * the sign-in reported as over, once.
 */
function noteUnauthorized(path: string, sent: string | null): void {
  if (!sent || sessionLost || checkingSession || path.startsWith('/auth/')) return;
  if (sent !== accessToken) return; // a newer token is already in use
  const stored = localStorage.getItem(ACCESS_TOKEN_KEY);
  if (!sessionStorage.getItem(SESSION_ACCESS_TOKEN_KEY) && stored && stored !== sent) { accessToken = stored; return; }
  checkingSession = (async () => {
    try {
      const response = await fetch(`${BASE_URL}/auth/me`, { headers: { Authorization: `Bearer ${sent}` } });
      if (response.status !== 401 || sent !== accessToken) return;
      sessionLost = true;
      window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
    } catch { /* offline is not an expired sign-in */ }
  })().finally(() => { checkingSession = null; });
}

function authHeaders(): Record<string, string> { return accessToken ? { Authorization: `Bearer ${accessToken}` } : {}; }

export async function request<T>(method: string, path: string, body?: unknown, timeoutMs?: number): Promise<T> {
  const headers: Record<string, string> = authHeaders();
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  // Only short requests opt in. Never replay a write or interrupt generation.
  const startup = method === 'GET' && (path === '/auth/me' || path === '/parent/children');
  const deadline = timeoutMs ?? (startup ? 15000 : undefined);
  const controller = deadline !== undefined ? new AbortController() : undefined;
  const timer = controller ? setTimeout(() => controller.abort(), deadline) : undefined;
  try {
    const response = await fetch(`${BASE_URL}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body),
      ...(controller ? { signal: controller.signal } : {}) });
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    let payload: any;
    try { payload = text ? JSON.parse(text) : undefined; }
    catch (error) { if (response.ok) throw error; }
    if (response.status === 401) noteUnauthorized(path, headers.Authorization?.slice(7) ?? null);
    if (!response.ok) throw new ApiRequestError(response.status, payload?.errorCode ?? 'UNKNOWN', payload?.message ?? response.statusText);
    return payload as T;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

async function uploadFile(path: string, file: File): Promise<void> { const form = new FormData(); form.append('file', file); const response = await fetch(`${BASE_URL}${path}`, { method: 'POST', headers: authHeaders(), body: form }); if (!response.ok) { const text = await response.text(); let payload: any; try { payload = text ? JSON.parse(text) : undefined; } catch { payload = undefined; } throw new ApiRequestError(response.status, payload?.errorCode ?? 'UNKNOWN', payload?.message ?? response.statusText); } }
async function uploadFiles(path: string, files: File[]): Promise<void> { const form = new FormData(); files.forEach((file) => form.append('files', file)); const response = await fetch(`${BASE_URL}${path}`, { method: 'POST', headers: authHeaders(), body: form }); if (!response.ok) { const text = await response.text(); let payload: any; try { payload = text ? JSON.parse(text) : undefined; } catch { payload = undefined; } throw new ApiRequestError(response.status, payload?.errorCode ?? 'UNKNOWN', payload?.message ?? response.statusText); } }
async function uploadDatedFile<T>(path: string, startDate: string, file: File): Promise<T> { const form = new FormData(); form.append('startDate', startDate); form.append('file', file); const response = await fetch(`${BASE_URL}${path}`, { method: 'POST', headers: authHeaders(), body: form }); const text = await response.text(); let payload: any; try { payload = text ? JSON.parse(text) : undefined; } catch { payload = undefined; } if (!response.ok) throw new ApiRequestError(response.status, payload?.errorCode ?? 'UNKNOWN', payload?.message ?? response.statusText); return payload as T; }
async function createPdfHomework(studentId: string, startDate: string, file: File): Promise<Homework> { return uploadDatedFile<Homework>(`/students/${studentId}/homeworks/pdf`, startDate, file); }
/** A multipart POST that answers with JSON, e.g. a file sent with a few fields. */
export async function requestForm<T>(path: string, form: FormData): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, { method: 'POST', headers: authHeaders(), body: form });
  const text = await response.text();
  let payload: any;
  try { payload = text ? JSON.parse(text) : undefined; } catch { payload = undefined; }
  if (!response.ok) throw new ApiRequestError(response.status, payload?.errorCode ?? 'UNKNOWN', payload?.message ?? response.statusText);
  return payload as T;
}
export async function requestBlob(path: string, timeoutMs?: number): Promise<Blob> {
  const controller = timeoutMs ? new AbortController() : undefined;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : undefined;
  try {
    const response = await fetch(`${BASE_URL}${path}`, { headers: authHeaders(), ...(controller && { signal: controller.signal }) });
    if (!response.ok) {
      const text = await response.text();
      let payload: any;
      try { payload = text ? JSON.parse(text) : undefined; } catch { payload = undefined; }
      throw new ApiRequestError(response.status, payload?.errorCode ?? 'UNKNOWN', payload?.message ?? response.statusText);
    }
    return await response.blob();
  } finally { clearTimeout(timer); }
}
async function requestText(path: string): Promise<string> { const response = await fetch(`${BASE_URL}${path}`, { headers: authHeaders() }); const text = await response.text(); if (!response.ok) { let payload: any; try { payload = text ? JSON.parse(text) : undefined; } catch { payload = undefined; } throw new ApiRequestError(response.status, payload?.errorCode ?? 'UNKNOWN', payload?.message ?? response.statusText); } return text; }

export const api = {
  learningTime: {
    record: (event: {eventId:string;kind:'CARDS'|'HOMEWORK';referenceId:string;seconds:number}) => request<void>('POST','/learning-time/events',event),
    school: (days=30) => request<import('./types').StudentTimeSummary[]>('GET', '/learning-time/admin?days='+days),
    student: (studentId:string,days=30) => request<import('./types').StudentTimeReport>('GET','/learning-time/students/'+encodeURIComponent(studentId)+'?days='+days),
  },
  auth: {
    login: (email: string, password: string) => request<AuthResponse>('POST', '/auth/login', { email, password }),
    activate: (invitationToken: string, email: string, password: string) => request<AuthResponse>('POST', '/auth/activate', { invitationToken, email: email.trim() || null, password }),
    register: (fullName: string, email: string, password: string, language: string) => request<AuthResponse>('POST', '/auth/register', { fullName, email, password, language }),
    me: () => request<User>('GET', '/auth/me'),
    impersonateTeacher: (teacherId: string) => request<AuthResponse>('POST', `/auth/impersonate/teacher/${teacherId}`),
    impersonateStudent: (studentId: string) => request<AuthResponse>('POST', `/auth/impersonate/student/${studentId}`),
    impersonateParent: (parentId: string) => request<AuthResponse>('POST', `/auth/impersonate/parent/${parentId}`),
  },
  users: { updateLanguage: (preferredLanguage: Language) => request<User>('PUT', '/users/me/settings', { preferredLanguage }), changePassword: (password: string) => request<AuthResponse | undefined>('PUT', '/users/me/password', { password }).then(answer => {
    // All earlier sign-ins ended with the old password: go on with the new token.
    if (!answer?.accessToken) return;
    if (hasSessionAccessToken()) setSessionAccessToken(answer.accessToken); else setAccessToken(answer.accessToken);
  }) },
  mobilePush: {
    status: () => request<{registeredDevices:number;ready:boolean}>('GET','/mobile-push/status'),
    test: () => request<{accepted:number}>('POST','/mobile-push/test'),
  },
  push: { config: () => request<{ enabled: boolean; publicKey: string }>('GET', '/push/config'), status: () => request<{enabled:boolean; registeredDevices:number; ready:boolean; emailAvailable:boolean}>('GET','/push/status'),
    parentReadiness: () => request<{parentId:string; registeredDevices:number; emailAvailable:boolean; linkedChildren:number; childrenNames?:string[]}[]>('GET','/push/admin/parents'), subscribe: (subscription: { endpoint: string; p256dh: string; auth: string }) => request<void>('POST', '/push/subscriptions', subscription), unsubscribe: (subscription: { endpoint: string; p256dh: string; auth: string }) => request<void>('DELETE', '/push/subscriptions', subscription), test: () => request<void>('POST', '/push/test') },
  teachers: {
    list: () => request<User[]>('GET', '/teachers'),
    create: (fullName: string, email: string, username: string, password: string) =>
      request<User>('POST', '/teachers', { fullName, email, username, password }),
    remove: (teacherId: string) => request<void>('DELETE', '/teachers/' + teacherId),
  },
  substitutionPreparation: {
    cardQuestions: (eventId:string,date:string) => request<string[]>('GET', `/teacher/substitution-preparations/${encodeURIComponent(eventId)}/cards?date=${encodeURIComponent(date)}`),
    assignCards: (eventId:string,startDate:string,cards:ParsedCard[]) => request<number>('POST', `/teacher/substitution-preparations/${encodeURIComponent(eventId)}/cards`, {startDate,cards}),
    list: () => request<import('./types').SubstitutionPreparation[]>('GET', '/teacher/substitution-preparations'),
    outgoing: () => request<import('./types').SubstitutionPreparation[]>('GET', '/teacher/substitution-preparations/outgoing'),
    get: (owner: string, eventId: string) => request<import('./types').SubstitutionPreparation | null>('GET', `/admin/teachers/${encodeURIComponent(owner)}/lessons/${encodeURIComponent(eventId)}/substitution-preparation`),
    grant: (owner: string, eventId: string, substituteTeacherId: string) => request<import('./types').SubstitutionPreparation>('PUT', `/admin/teachers/${encodeURIComponent(owner)}/lessons/${encodeURIComponent(eventId)}/substitution-preparation`, { substituteTeacherId }),
    revoke: (owner: string, eventId: string) => request<void>('DELETE', `/admin/teachers/${encodeURIComponent(owner)}/lessons/${encodeURIComponent(eventId)}/substitution-preparation`),
  },
  adminAccounts: {
    renameStudentUsername: (studentId: string, username: string) => request<import('./types').AdminAccount>('PUT', `/admin/accounts/${encodeURIComponent(studentId)}/username`, { username }),
    list: (role: 'STUDENT' | 'PARENT') => request<import('./types').AdminAccount[]>('GET', `/admin/accounts?role=${role}`),
    teacherOptions: () => request<import('./types').TeacherAssignmentOption[]>('GET', '/admin/accounts/teacher-options'),
    assignTeacher: (studentId: string, teacherId: string) => request<import('./types').StudentTransferResponse>('PUT', `/admin/accounts/${encodeURIComponent(studentId)}/teacher`, { teacherId }),
    transferStudents: (fromTeacherId: string, toTeacherId: string) => request<import('./types').TransferStudentsResponse>('POST', '/admin/accounts/transfer-students', { fromTeacherId, toTeacherId }),
  },
  students: {
    renameUsername: (studentId: string, username: string) => request<StudentListItem>('PUT', `/students/${encodeURIComponent(studentId)}/username`, { username }),
    getHomeworkSettings: (studentId: string) =>
      request<StudentHomeworkSettings>('GET', `/students/${encodeURIComponent(studentId)}/homework-settings`),
    updateHomeworkSettings: (studentId: string, { prompt }: StudentHomeworkSettings) =>
      request<StudentHomeworkSettings>('PUT', `/students/${encodeURIComponent(studentId)}/homework-settings`, { prompt }),
    list: () => request<StudentListItem[]>('GET', '/students'), get: (studentId: string) => request<StudentListItem>('GET', `/students/${studentId}`), create: (fullName: string, email: string) => request<StudentInvitation>('POST', '/students', { fullName, email: email.trim() || null }), rename: (studentId: string, fullName: string) => request<StudentListItem>('PUT', `/students/${studentId}/name`, { fullName }), updateLearningProfile: (studentId: string, profile: StudentLearningProfileUpdate) => request<StudentListItem>('PUT', `/students/${studentId}/learning-profile`, profile), resetPassword: (studentId: string, password: string) => request<void>('PUT', `/students/${studentId}/password`, { password }), updateDriveFolder: (studentId: string, googleDriveFolderUrl: string) => request<StudentListItem>('PUT', `/students/${studentId}/drive-folder`, { googleDriveFolderUrl }), updateHomeworkDriveFolder: (studentId: string, googleDriveHomeworkFolderId: string) => request<StudentListItem>('PUT', `/students/${studentId}/homework-drive-folder`, { googleDriveHomeworkFolderId }), updateTranscriptDriveFolder: (studentId: string, googleDriveTranscriptFolderId: string) => request<StudentListItem>('PUT', `/students/${studentId}/transcript-drive-folder`, { googleDriveTranscriptFolderId }), updateChatGptProjectUrl: (studentId: string, chatGptProjectUrl: string) => request<StudentListItem>('PUT', `/students/${studentId}/chatgpt-project`, { chatGptProjectUrl }), testDriveFolder: (studentId: string) => request<{ status: string; fileName?: string; fileUrl?: string; message?: string }>('POST', `/students/${studentId}/drive-folder/test`), testHomeworkDriveFolder: (studentId: string) => request<{ status: string; fileName?: string; fileUrl?: string; message?: string }>('POST', `/students/${studentId}/homework-drive-folder/test`), testTranscriptDriveFolder: (studentId: string) => request<{ status: string; fileName?: string; fileUrl?: string; message?: string }>('POST', `/students/${studentId}/transcript-drive-folder/test`), testAutomaticExport: (studentId: string) => request<{ status: string; fileName?: string; fileUrl?: string; message?: string }>('POST', `/students/${studentId}/drive-folder/test-export`), reviewHistory: (studentId: string) => request<DailyReviewHistoryItem[]>('GET', `/students/${studentId}/review-history`),
    lessonHistory: (studentId: string) => request<import('./types').StudentLessonHistoryItem[]>('GET', `/teacher/students/${encodeURIComponent(studentId)}/lesson-history`),
    lessonHistoryDetail: (studentId: string, sourceTeacherId: string, eventId: string) => request<import('./types').StudentLessonHistoryDetail>('GET', `/teacher/students/${encodeURIComponent(studentId)}/lesson-history/${encodeURIComponent(sourceTeacherId)}/${encodeURIComponent(eventId)}`),
    lessonHistoryFile: (studentId: string, sourceTeacherId: string, eventId: string, kind: 'workbook' | 'answers' | 'transcript') => requestBlob(`/teacher/students/${encodeURIComponent(studentId)}/lesson-history/${encodeURIComponent(sourceTeacherId)}/${encodeURIComponent(eventId)}/${kind}`),
    lessonHistoryCompletedDocuments: (studentId: string, sourceTeacherId: string, eventId: string) => request<import('./types').StudentLessonHistoryDocument[]>('GET', `/teacher/students/${encodeURIComponent(studentId)}/lesson-history/${encodeURIComponent(sourceTeacherId)}/${encodeURIComponent(eventId)}/completed-documents/list`),
    lessonHistoryCompletedDocument: (studentId: string, sourceTeacherId: string, eventId: string, documentId: string) => requestBlob(`/teacher/students/${encodeURIComponent(studentId)}/lesson-history/${encodeURIComponent(sourceTeacherId)}/${encodeURIComponent(eventId)}/completed-documents/${encodeURIComponent(documentId)}`), testReviewReminder: (studentId: string) => request<TestReviewReminderResult>('POST', `/students/${studentId}/test-review-reminder`), makeOneCardDueToday: (studentId: string) => request<PilotDueCardResult>('POST', `/students/${studentId}/make-one-card-due-today`), deactivate: (studentId: string) => request<StudentListItem>('PUT', `/students/${studentId}/deactivate`), reactivate: (studentId: string) => request<StudentListItem>('PUT', `/students/${studentId}/reactivate`), remove: (studentId: string) => request<void>('DELETE', `/students/${studentId}`),
  },
  groups: { memberCandidates: (groupId: string) => request<import('./types').GroupMemberCandidate[]>('GET', `/groups/${encodeURIComponent(groupId)}/member-candidates`), moveMembers: (groupId: string, students: Array<{ studentId: string; sourceGroupIds: string[] }>) => request<StudentGroup>('POST', `/groups/${encodeURIComponent(groupId)}/members/move`, { students }), remove: (groupId: string) => request<void>('DELETE', `/groups/${encodeURIComponent(groupId)}`), list: () => request<StudentGroup[]>('GET', '/groups'), get: (groupId: string) => request<StudentGroup>('GET', `/groups/${groupId}`), create: (name: string, emails: string[]) => request<StudentGroup>('POST', '/groups', { name, emails }), addMembers: (groupId: string, emails: string[]) => request<StudentGroup>('POST', `/groups/${groupId}/members`, { emails }), updateTranscriptFolder: (groupId: string, folderId: string) => request<StudentGroup>('PUT', `/groups/${groupId}/transcript-drive-folder`, { folderId }), createCard: (groupId: string, startDate: string, question: string, correctAnswer: string) => request<number>('POST', `/groups/${groupId}/cards`, { startDate, question, correctAnswer }), importCards: (groupId: string, startDate: string, cards: ParsedCard[]) => request<number>('POST', `/groups/${groupId}/cards/import`, { startDate, cards }), createPdfHomework: (groupId: string, startDate: string, file: File) => uploadDatedFile<number>(`/groups/${groupId}/homeworks/pdf`, startDate, file) },
  monthlyPlans: {
    get: (targetType: 'STUDENT' | 'GROUP', targetId: string, month: string) =>
      request<MonthlyPlanResponse>('GET', `/monthly-plans/${targetType.toLowerCase()}/${targetId}?month=${encodeURIComponent(month)}`),
    save: (targetType: 'STUDENT' | 'GROUP', targetId: string, month: string, planJson: string) =>
      request<MonthlyPlanResponse>('PUT', `/monthly-plans/${targetType.toLowerCase()}/${targetId}?month=${encodeURIComponent(month)}`, { planJson }),
    uploadDocument: (targetType: 'STUDENT' | 'GROUP', targetId: string, month: string, file: File) =>
      uploadFile(`/monthly-plans/${targetType.toLowerCase()}/${targetId}/document?month=${encodeURIComponent(month)}`, file),
    document: (targetType: 'STUDENT' | 'GROUP', targetId: string, month: string) =>
      requestBlob(`/monthly-plans/${targetType.toLowerCase()}/${targetId}/document?month=${encodeURIComponent(month)}`),
  },
  lessons: { homeworkStats: (eventId: string) => request<LessonHomeworkStats>('GET', '/lessons/' + encodeURIComponent(eventId) + '/homework-stats'), participants: (eventId: string) => request<Array<{studentId: string; studentName: string}>>('GET', '/lessons/' + encodeURIComponent(eventId) + '/participants'), addParticipant: (eventId: string, studentId: string) => request<Array<{studentId: string; studentName: string}>>('POST', '/lessons/' + encodeURIComponent(eventId) + '/participants', {studentId}), removeParticipant: (eventId: string, studentId: string) => request<Array<{studentId: string; studentName: string}>>('DELETE', '/lessons/' + encodeURIComponent(eventId) + '/participants/' + encodeURIComponent(studentId)), transferParticipant: (sourceEventId: string, targetEventId: string, studentId: string) => request<void>('POST', '/lessons/transfer-participant', {sourceEventId,targetEventId,studentId}), deleteLesson: (eventId: string) => request<void>('DELETE', `/lessons/${encodeURIComponent(eventId)}`), updateSchedule: (eventId: string, startsAt: string, endsAt: string) => request<GroupLesson>('PUT', `/lessons/${encodeURIComponent(eventId)}/schedule`, { startsAt, endsAt }), createSeries: (series: CreateLessonSeriesRequest) => request<GroupLesson[]>('POST', '/lessons/series', series), create: (lesson: CreateLessonRequest) => request<GroupLesson>('POST', '/lessons', lesson), groupLessons: () => request<GroupLesson[]>('GET', '/lessons/groups'), savedGroupLessons: () => request<GroupLesson[]>('GET', '/lessons/groups?refresh=false'), bindStudent: (eventId: string, studentId: string) => request<void>('PUT', `/lessons/${encodeURIComponent(eventId)}/student`, { studentId }), bindGroup: (eventId: string, groupId: string) => request<void>('PUT', `/lessons/${encodeURIComponent(eventId)}/group`, { groupId }), googleCalendarConnection: () => request<GoogleCalendarConnection>('GET', '/google-calendar/connection'), disconnectGoogleCalendar: () => request<void>('DELETE', '/google-calendar/connection'), ensureGoogleMeetEvents: () => request<GoogleMeetEventStatus>('POST', '/google-meet/subscription'), googleMeetEventStatus: () => request<GoogleMeetEventStatus>('GET', '/google-meet/status') },
  studentLessons: { list: () => request<StudentLesson[]>('GET', '/student/lessons'), sharedDocument: (eventId: string) => requestBlob(`/student/lessons/${encodeURIComponent(eventId)}/shared-document`) },
  cards: { listForStudent: (studentId: string) => request<Card[]>('GET', `/students/${studentId}/cards`), summaryForStudent: (studentId: string) => request<CardSummary>('GET', `/students/${studentId}/cards/summary`), update: (cardId: string, question: string, correctAnswer: string, timeLimitSeconds: number | null) => request<Card>('PUT', `/cards/${cardId}`, { question, correctAnswer, timeLimitSeconds }), remove: (cardId: string) => request<void>('DELETE', `/cards/${cardId}`), importPreview: (rawText: string, questionAnswerSeparator: string, cardSeparator: string) => request<ImportPreview>('POST', '/cards/import/preview', { rawText, questionAnswerSeparator, cardSeparator }), listForHomework: (homeworkId: string) => request<Card[]>('GET', `/homeworks/${homeworkId}/cards`), createInHomework: (homeworkId: string, question: string, correctAnswer: string, timeLimitSeconds: number | null) => request<Card>('POST', `/homeworks/${homeworkId}/cards`, { question, correctAnswer, timeLimitSeconds }), importConfirmInHomework: (homeworkId: string, cards: ParsedCard[]) => request<Card[]>('POST', `/homeworks/${homeworkId}/cards/import`, { cards }) },
  homeworks: { listForStudent: (studentId: string) => request<Homework[]>('GET', `/students/${studentId}/homeworks`), create: (studentId: string, startDate: string) => request<Homework>('POST', `/students/${studentId}/homeworks`, { startDate }), createPdf: (studentId: string, startDate: string, file: File) => createPdfHomework(studentId, startDate, file), remove: (homeworkId: string) => request<void>('DELETE', `/homeworks/${homeworkId}`), uploadWorksheet: (homeworkId: string, file: File) => uploadFile(`/homeworks/${homeworkId}/worksheet`, file), worksheet: (homeworkId: string) => requestBlob(`/homeworks/${homeworkId}/worksheet`), worksheetPage: (homeworkId: string, pageIndex: number) => requestBlob(`/homeworks/${homeworkId}/worksheet/pages/${pageIndex}`), submission: (homeworkId: string) => requestBlob(`/homeworks/${homeworkId}/submission`) },
  study: { homeworkResults: () => request<Record<string, HomeworkCheckResult>>('GET', '/study/homework-results'), today: () => request<Today>('GET', '/study/today'), homeworks: () => request<Homework[]>('GET', '/study/homeworks'), homeworkCards: (homeworkId: string) => request<Card[]>('GET', `/study/homeworks/${homeworkId}/cards`), worksheet: (homeworkId: string) => requestBlob(`/study/homeworks/${homeworkId}/worksheet`), worksheetPage: (homeworkId: string, pageIndex: number) => requestBlob(`/study/homeworks/${homeworkId}/worksheet/pages/${pageIndex}`), worksheetPageDataUrl: (homeworkId: string, pageIndex: number) => requestText(`/study/homeworks/${homeworkId}/worksheet/pages/${pageIndex}/data-url`), submitPdfHomework: (homeworkId: string, overlays: HomeworkPageOverlay[]) => request<void>('POST', `/study/homeworks/${homeworkId}/submit-pdf`, { overlays }), submitHomeworkFile: (homeworkId: string, file: File) => uploadFile(`/study/homeworks/${homeworkId}/submit-file`, file), submitHomeworkFiles: (homeworkId: string, files: File[]) => uploadFiles(`/study/homeworks/${homeworkId}/submit-files`, files), myCards: () => request<Card[]>('GET', '/study/cards'), startSession: (type: SessionType, homeworkId?: string) => request<Session>('POST', '/study/sessions', homeworkId ? { type, homeworkId } : { type }), getSession: (sessionId: string) => request<Session>('GET', `/study/sessions/${sessionId}`), currentQuestion: (sessionId: string) => request<Question>('GET', `/study/sessions/${sessionId}/current-question`), answer: (sessionId: string, cardId: string, selectedAnswer: string, timedOut = false) => request<AnswerResult>('POST', `/study/sessions/${sessionId}/answer`, { cardId, selectedAnswer, timedOut }), result: (sessionId: string) => request<SessionResult>('GET', `/study/sessions/${sessionId}/result`) },
};

/** Live PDF homework counts for the pupils of one lesson, counted by the server. */
export interface LessonHomeworkStats {
  from: string;
  to: string;
  sincePreviousLesson: boolean;
  students: Array<{ studentId: string; studentName: string; assigned: number; submitted: number; pending: number }>;
}
