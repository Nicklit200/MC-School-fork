import { ApiRequestError, getAccessToken, request, requestBlob, requestForm } from './client';

/**
 * Online-class API. Kept in its own module rather than added to the `api`
 * object in client.ts so that file does not keep growing.
 */

export type OnlineClassStatus = 'SCHEDULED' | 'LOBBY_OPEN' | 'LIVE' | 'ENDED' | 'CANCELLED';

export type ClassFeatureState = 'INACTIVE' | 'STARTING' | 'ACTIVE' | 'STOPPING' | 'FAILED';

export interface ClassAudioFocus {
  version: 1;
  classId: string;
  teacherId: string;
  studentId: string | null;
  announceAll: boolean;
}

export interface OnlineClass {
  id: string;
  eventId: string;
  bindingKey: string;
  title: string;
  scheduledStartAt: string;
  scheduledEndAt: string;
  studentId: string | null;
  groupId: string | null;
  status: OnlineClassStatus;
  /** Physical media room; an idle lesson remains available for teacher re-entry. */
  mediaState?: 'IDLE' | 'ACTIVE' | 'ENDED';
  waitingRoomEnabled: boolean;
  studentScreenShareEnabled: boolean;
  recordingState: ClassFeatureState;
  transcriptionState: ClassFeatureState;
  actualStartAt: string | null;
  actualEndAt: string | null;
  viewerIsHost: boolean;
  joinWindowOpen: boolean;
  /** Whether this server can record / transcribe at all; hides the buttons when not. */
  recordingAvailable: boolean;
  transcriptionAvailable: boolean;
  /** Authoritative server admission state, separate from room transport status. */
  entryState?: 'WAITING_FOR_TEACHER' | 'OPEN' | 'RECONNECT' | 'DAY_CLOSED' | 'CLOSED' | 'ENDED';
  entryDate?: string;
  entryOpensAt?: string;
  entryClosesAt?: string;
  viewerHasJoined?: boolean;
  /** Admission for the current viewer, not the overall lesson. */
  viewerAdmissionState?: AdmissionState | null;
  /** Actual owning-teacher presence verified by the server; omitted by older servers. */
  teacherPresent?: boolean;
  serverNow?: string;
}

/**
 * Connection details. The token is short-lived and scoped to one room and one
 * identity; it is never persisted to storage.
 */
export interface OnlineClassConnection {
  serverUrl: string;
  token: string;
  identity: string;
  roomName: string;
  expiresAt: string;
  host: boolean;
  recordingActive: boolean;
  transcriptionActive: boolean;
}


export type JoinRequestState = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'EXPIRED';
export type ClassRole = 'HOST' | 'STUDENT';
export type AdmissionState = 'PENDING' | 'ADMITTED' | 'REJECTED' | 'REMOVED';

export interface JoinRequest {
  id: string;
  userId: string;
  displayName: string;
  state: JoinRequestState;
  requestedAt: string;
  decidedAt: string | null;
}

/** Roster entry. Carries no e-mail: students can see this list. */
export interface ClassParticipant {
  userId: string;
  displayName: string;
  classRole: ClassRole;
  admissionState: AdmissionState;
  cameraEnabled: boolean;
  microphoneEnabled: boolean;
  screenShareEnabled: boolean;
  connected: boolean;
  firstJoinedAt: string | null;
  lastLeftAt: string | null;
  totalConnectedSeconds: number;
}


export type ClassMessageType = 'USER' | 'SYSTEM';

export interface ChatMessage {
  id: string;
  clientMessageId: string;
  senderId: string;
  senderName: string;
  body: string;
  messageType: ClassMessageType;
  createdAt: string;
  editedAt: string | null;
  deleted: boolean;
  /** A photo or document sent with the message. Pictures are shown; other files are downloads. */
  attachment?: { fileName: string; contentType: string; sizeBytes: number; image: boolean } | null;
}

export interface ChatPage {
  messages: ChatMessage[];
  nextCursor: string | null;
  hasMore: boolean;
}


export type RecordingStatus =
  | 'REQUESTED' | 'STARTING' | 'ACTIVE' | 'PROCESSING' | 'READY' | 'FAILED' | 'DELETED';

export interface Recording {
  id: string;
  status: RecordingStatus;
  requestedAt: string;
  startedAt: string | null;
  endedAt: string | null;
  byteSize: number | null;
  durationSeconds: number | null;
  failureReason: string | null;
  deleteAfter: string | null;
  /** Short-lived signed URL; present only when ready. Never persist it. */
  downloadUrl: string | null;
  /** BROWSER recordings are made on the teacher's device; the server says so since V159. */
  source?: 'EGRESS' | 'BROWSER';
  sharedWithPupils?: boolean;
  incomplete?: boolean;
}


export interface TranscriptSegment {
  id: string;
  speakerLabel: string | null;
  userId: string | null;
  language: string | null;
  startMs: number;
  endMs: number;
  text: string;
  confidence: number | null;
}


export type AnnotationTargetType = 'WHITEBOARD' | 'SCREEN_SHARE' | 'NOTEBOOK_CAMERA';

export interface AnnotationDocument {
  id: string;
  targetType: AnnotationTargetType;
  targetId: string;
  pageIndex: number;
  sourceWidth: number | null;
  sourceHeight: number | null;
  revision: number;
  snapshotSavedAt: string | null;
}

export interface AnnotationOperation {
  id: string;
  operationId: string;
  sequence: number;
  actorId: string;
  layerOwnerId: string;
  operationType: string;
  payload: string;
  createdAt: string;
}

/**
 * Stable per-tab identifier so two tabs of the same account do not evict one
 * another. Session-scoped on purpose: a new tab is a new device.
 */
const DEVICE_ID_KEY = 'mc.onlineClass.deviceId';

export function deviceId(): string {
  try {
    const existing = sessionStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const created = Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem(DEVICE_ID_KEY, created);
    return created;
  } catch {
    // Private mode or blocked storage: fall back to an in-memory value.
    return Math.random().toString(36).slice(2, 10);
  }
}

export interface PostLessonHomeworkJob {
  jobId?: string;
  classId?: string;
  state: 'NONE' | 'QUEUED' | 'RUNNING' | 'PUBLISHED' | 'FAILED';
  days?: number;
  startDate?: string;
  generatedFiles?: number;
  expectedFiles?: number;
  failureCode?: string | null;
  stage?: 'RECIPIENT_SELECTION' | 'LESSON_EVIDENCE' | 'AI_CONTENT' | 'CONTENT_VALIDATION' |
    'PDF_RENDER' | 'PDF_STORAGE' | 'PUBLICATION' | null;
  dayNumber?: number | null;
}

export interface PostLessonSkillReviewJob {
  state: 'NONE' | 'QUEUED' | 'RUNNING' | 'DONE' | 'PARTIAL' | 'FAILED';
  totalStudents?: number;
  processedStudents?: number;
  attempts?: number;
  failureCode?: string;
  finishedAt?: string;
  students?: Array<{
    studentId: string;
    state: 'RECORDED' | 'NO_EVIDENCE' | 'NO_BOARD' | 'ERROR';
    observations: number;
    masteryUpdates: number;
    detail: string;
    boardId: string;
  }>;
}

export interface CompletedLessonReport {
  studentId: string;
  studentName: string;
  state: 'READY' | 'NO_EVIDENCE' | 'NO_BOARD';
  detail: string;
  archivedPdfs: number;
  verifiedInkPages: number;
  verifiedSpeech: boolean;
  observations: Array<{
    skillId: string;
    skillTitle: string;
    autonomy: string;
    correctness: string;
    origin: string;
    correctExamples: number;
    confidence: number;
    explanation: string;
    excerpt: string;
    sourceBoardId: string;
    pageNumber: number;
  }>;
}

export interface CompletedLessonReportJob {
  id: string;
  state: 'QUEUED' | 'RUNNING' | 'DONE' | 'FAILED';
  createdAt: string;
  finishedAt?: string | null;
  failureCode?: string | null;
  report?: CompletedLessonReport | null;
}

export interface PostLessonHomeworkReviewTask {
  title: string;
  description: string;
  expression: string;
}

export interface PostLessonHomeworkReview {
  jobId: string;
  state: PostLessonHomeworkJob['state'];
  lessonTitle: string;
  days: number;
  startDate: string;
  generatedFiles: number;
  expectedFiles: number;
  documents: Array<{
    studentId: string;
    studentName: string;
    day: number;
    date: string;
    summary: {
      topic: string;
      subtitle: string;
      why: string;
      reasonSource: string;
      tasks: PostLessonHomeworkReviewTask[];
    } | null;
  }>;
}

export interface OnlineClassHomework {
  notes: string | null;
  hasDocument: boolean;
}

const ENTRY_TIMEOUT_MS = 15000;

export const onlineClassesApi = {
  materializeFromCalendar: (eventId: string) =>
    request<OnlineClass>('POST', `/online-classes/calendar/${encodeURIComponent(eventId)}`),

  listUpcoming: () => request<OnlineClass[]>('GET', '/online-classes/upcoming'),

  get: (classId: string) => request<OnlineClass>('GET', `/online-classes/${classId}`, undefined, ENTRY_TIMEOUT_MS),

  homework: (classId: string) =>
    request<OnlineClassHomework>('GET', `/online-classes/${classId}/homework`, undefined, ENTRY_TIMEOUT_MS),

  openLobby: (classId: string) => request<OnlineClass>('POST', `/online-classes/${classId}/open-lobby`),

  start: (classId: string) => request<OnlineClass>('POST', `/online-classes/${classId}/start`),

  end: (classId: string) => request<OnlineClass>('POST', `/online-classes/${classId}/end`),

  postLessonSkillReviewStatus: (classId: string) =>
    request<PostLessonSkillReviewJob>('GET', `/online-classes/${classId}/skill-review`),

  completedLessonReportRecipients: (classId: string) =>
    request<Array<{ id: string; name: string }>>('GET', `/online-classes/${encodeURIComponent(classId)}/completed-lesson-report/recipients`),

  completedLessonReports: (classId: string, studentId: string) =>
    request<CompletedLessonReportJob[]>('GET', `/online-classes/${encodeURIComponent(classId)}/completed-lesson-report?studentId=${encodeURIComponent(studentId)}`),

  createCompletedLessonReport: (classId: string, studentId: string, requestId: string, teacherInstructions: string) =>
    request<CompletedLessonReportJob>('POST', `/online-classes/${encodeURIComponent(classId)}/completed-lesson-report`, { studentId, requestId, teacherInstructions }),

  completedLessonReportPdf: (classId: string, studentId: string, reportId: string, de: boolean, uk = false) =>
    requestBlob(`/online-classes/${encodeURIComponent(classId)}/completed-lesson-report/${encodeURIComponent(reportId)}/pdf?studentId=${encodeURIComponent(studentId)}&language=${de ? 'DE' : uk ? 'UK' : 'RU'}`),

  postLessonHomeworkRecipients: (classId: string) =>
    request<Array<{id: string; name: string}>>('GET', '/online-classes/' + classId + '/post-lesson-homework/recipients'),

  postLessonHomework: (classId: string, days: number, teacherInstructions: string, recipientStudentIds?: string[], startDate?: string, dates?: string[]) =>
    request<PostLessonHomeworkJob>('POST', `/online-classes/${classId}/post-lesson-homework`,
      { days, teacherInstructions, recipientStudentIds, ...(startDate ? { startDate } : {}), ...(dates?.length ? { dates } : {}) }),

  postLessonHomeworkStatus: (classId: string) =>
    request<PostLessonHomeworkJob>('GET', `/online-classes/${classId}/post-lesson-homework`),

  postLessonHomeworkReview: (classId: string) =>
    request<PostLessonHomeworkReview>('GET', `/online-classes/${classId}/post-lesson-homework/review`),

  postLessonHomeworkReviewPdf: (classId: string, studentId: string, day: number, kind: 'student' | 'teacher') =>
    requestBlob(`/online-classes/${classId}/post-lesson-homework/review/pdf?studentId=${encodeURIComponent(studentId)}&day=${day}&kind=${kind}`),

  retryPostLessonHomework: (classId: string) =>
    request<PostLessonHomeworkJob>('POST', `/online-classes/${classId}/post-lesson-homework/retry`),

  transcribePostLessonHomework: async (classId: string, file: File): Promise<string> => {
    const form = new FormData();
    form.append('audio', file);
    const base = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1';
    const token = getAccessToken();
    const response = await fetch(`${base}/online-classes/${classId}/post-lesson-homework/transcribe`, {
      method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: form,
    });
    const responseText = await response.text();
    let payload: { text?: string; errorCode?: string; message?: string } = {};
    try { payload = responseText ? JSON.parse(responseText) : {}; } catch { /* proxy may return non-JSON errors */ }
    if (!response.ok) throw new ApiRequestError(response.status, payload.errorCode ?? 'UNKNOWN',
      payload.message ?? (response.status === 502 ? 'Voice recognition provider unavailable' : response.statusText));
    const text = payload.text?.trim() ?? '';
    if (!text) throw new ApiRequestError(422, 'EMPTY_TRANSCRIPTION', 'No recognizable speech in recording');
    return text;
  },

  cancel: (classId: string) => request<OnlineClass>('POST', `/online-classes/${classId}/cancel`),

  connect: (classId: string) =>
    request<OnlineClassConnection>('POST', `/online-classes/${classId}/connection`, {
      deviceId: deviceId(),
    }, ENTRY_TIMEOUT_MS),

  /** Authenticated, fixed-category browser diagnostics. Never send raw error messages. */
  reportDiagnostic: (classId: string, category:
    'MEDIA_AUTHORIZATION' | 'MEDIA_SIGNALING' | 'MEDIA_NETWORK' |
    'MEDIA_DEVICES' | 'MEDIA_UNKNOWN' | 'CONNECTION_LOST' |
    'PDF_RENDER' | 'TRANSCRIPTION_START' | 'AUDIO_FOCUS' |
    'MEDIA_RECONNECTING' |
    'MEDIA_RECONNECTED' |
    'MEDIA_MIC_ENDED' |
    'MEDIA_CAMERA_ENDED' |
    'MEDIA_MIC_RECOVERED' |
    'MEDIA_CAMERA_RECOVERED' |
    'MEDIA_MIC_CAPTURE_FAILED' |
    'MEDIA_CAMERA_CAPTURE_FAILED' |
    'MEDIA_MIC_UNPUBLISHED' |
    'MEDIA_CAMERA_UNPUBLISHED' |
    'MEDIA_MIC_PUBLISHED' |
    'MEDIA_CAMERA_PUBLISHED' |
    'MEDIA_MIC_MUTED' |
    'MEDIA_CAMERA_MUTED' |
    'MEDIA_MIC_UNMUTED' |
    'MEDIA_CAMERA_UNMUTED' |
    'MEDIA_AUDIO_SUB_FAILED' |
    'MEDIA_AUDIO_PACKET_LOSS' |
    'MEDIA_VIDEO_PACKET_LOSS' |
    'MEDIA_AUDIO_PLAYBACK_BLOCKED' |
    'MEDIA_QUALITY_POOR' |
    'MEDIA_MIC_SILENCED' |
    'MEDIA_CAMERA_SILENCED' |
    'MEDIA_MIC_NOT_SENDING' |
    'MEDIA_AUDIO_NOT_RECEIVING' |
    'PAGE_RELOADED',
    details?: { reasonCode?: number; packetsLost?: number; packetsReceived?: number }) =>
    request<void>('POST', `/online-classes/${classId}/kolyn/diagnostics`, { category, ...details }),

  /** Host-only probe. It checks LiveKit's server API, not the user's WebRTC path. */
  mediaDiagnostics: (classId: string) =>
    request<{ mediaApiReachable: boolean; diagnosticStatus: 'OK' | 'NOT_CONFIGURED' | 'AUTH_REJECTED' | 'UNREACHABLE' }>('POST', `/online-classes/${classId}/media-diagnostics`),

  leave: (classId: string) => request<void>('POST', `/online-classes/${classId}/leave`),

  // --- Waiting room ---------------------------------------------------------

  knock: (classId: string) => request<JoinRequest>('POST', `/online-classes/${classId}/join-requests`),

  listJoinRequests: (classId: string) =>
    request<JoinRequest[]>('GET', `/online-classes/${classId}/join-requests`),

  approveJoinRequest: (classId: string, requestId: string) =>
    request<JoinRequest>('POST', `/online-classes/${classId}/join-requests/${requestId}/approve`),

  rejectJoinRequest: (classId: string, requestId: string) =>
    request<JoinRequest>('POST', `/online-classes/${classId}/join-requests/${requestId}/reject`),

  approveAllJoinRequests: (classId: string) =>
    request<JoinRequest[]>('POST', `/online-classes/${classId}/join-requests/approve-all`),

  // --- Participants and host controls ---------------------------------------

  listParticipants: (classId: string) =>
    request<ClassParticipant[]>('GET', `/online-classes/${classId}/participants`),

  attendance: (classId: string) =>
    request<ClassParticipant[]>('GET', `/online-classes/${classId}/attendance`),

  muteParticipant: (classId: string, userId: string) =>
    request<ClassParticipant>('POST', `/online-classes/${classId}/participants/${userId}/mute`),

  requestUnmute: (classId: string, userId: string) =>
    request<void>('POST', `/online-classes/${classId}/participants/${userId}/unmute-request`),

  requestScreenShare: (classId: string, userId: string) =>
    request<void>('POST', `/online-classes/${classId}/participants/${userId}/screen-share-request`),

  removeParticipant: (classId: string, userId: string) =>
    request<ClassParticipant>('POST', `/online-classes/${classId}/participants/${userId}/remove`),

  muteAllStudents: (classId: string) =>
    request<ClassParticipant[]>('POST', `/online-classes/${classId}/mute-all-students`),

  setAudioFocus: (classId: string, studentId: string | null, announceAll = false) =>
    request<ClassAudioFocus>('PUT', `/online-classes/${classId}/audio-focus`, { studentId, announceAll }),

  setStudentScreenShare: (classId: string, enabled: boolean) =>
    request<void>('POST', `/online-classes/${classId}/settings/student-screen-share?enabled=${enabled}`),

  setWaitingRoom: (classId: string, enabled: boolean) =>
    request<void>('POST', `/online-classes/${classId}/settings/waiting-room?enabled=${enabled}`),

  // --- Chat -----------------------------------------------------------------

  sendMessage: (classId: string, clientMessageId: string, body: string) =>
    request<ChatMessage>('POST', `/online-classes/${classId}/messages`, { clientMessageId, body }),

  /** Sends a photo or document, with an optional caption. Idempotent on `clientMessageId`. */
  sendMessageFile: (classId: string, clientMessageId: string, file: File, caption?: string) => {
    const form = new FormData();
    form.append('clientMessageId', clientMessageId);
    if (caption) form.append('caption', caption);
    form.append('file', file, file.name);
    return requestForm<ChatMessage>(`/online-classes/${classId}/messages/files`, form);
  },

  messageAttachment: (classId: string, messageId: string) =>
    requestBlob(`/online-classes/${classId}/messages/${messageId}/attachment`),

  messageHistory: (classId: string, before?: string | null, size?: number) => {
    const params = new URLSearchParams();
    if (before) params.set('before', before);
    if (size) params.set('size', String(size));
    const query = params.toString();
    return request<ChatPage>('GET', `/online-classes/${classId}/messages${query ? `?${query}` : ''}`);
  },

  editMessage: (classId: string, messageId: string, body: string) =>
    request<ChatMessage>('PUT', `/online-classes/${classId}/messages/${messageId}`, {
      clientMessageId: messageId,
      body,
    }),

  deleteMessage: (classId: string, messageId: string) =>
    request<ChatMessage>('DELETE', `/online-classes/${classId}/messages/${messageId}`),

  // --- Recording ------------------------------------------------------------

  startRecording: (classId: string) =>
    request<Recording>('POST', `/online-classes/${classId}/recordings/start`),

  stopRecording: (classId: string) =>
    request<Recording>('POST', `/online-classes/${classId}/recordings/stop`),

  listRecordings: (classId: string) =>
    request<Recording[]>('GET', `/online-classes/${classId}/recordings`),

  acknowledgeRecording: (classId: string) =>
    request<void>('POST', `/online-classes/${classId}/recordings/acknowledge`),

  // --- Transcription --------------------------------------------------------

  startTranscription: (classId: string, languages?: string[]) => {
    const query = languages?.length ? `?languages=${languages.join(',')}` : '';
    return request<void>('POST', `/online-classes/${classId}/transcription/start${query}`);
  },

  stopTranscription: (classId: string) =>
    request<void>('POST', `/online-classes/${classId}/transcription/stop`),

  transcript: (classId: string) =>
    request<TranscriptSegment[]>('GET', `/online-classes/${classId}/transcript`),

  // --- Annotations ----------------------------------------------------------

  openAnnotationDocument: (
    classId: string,
    targetType: AnnotationTargetType,
    targetId: string,
    pageIndex = 0,
    sourceWidth?: number,
    sourceHeight?: number,
  ) => {
    const params = new URLSearchParams({ targetType, targetId, pageIndex: String(pageIndex) });
    if (sourceWidth) params.set('sourceWidth', String(sourceWidth));
    if (sourceHeight) params.set('sourceHeight', String(sourceHeight));
    return request<AnnotationDocument>(
      'POST',
      `/online-classes/${classId}/annotations/documents?${params}`,
    );
  },

  listAnnotationDocuments: (classId: string) =>
    request<AnnotationDocument[]>('GET', `/online-classes/${classId}/annotations/documents`),

  appendAnnotation: (
    classId: string,
    documentId: string,
    operationId: string,
    operationType: string,
    payload: string,
  ) =>
    request<AnnotationOperation>(
      'POST',
      `/online-classes/${classId}/annotations/documents/${documentId}/operations`,
      { operationId, operationType, payload },
    ),

  replayAnnotations: (classId: string, documentId: string, afterSequence = 0) =>
    request<AnnotationOperation[]>(
      'GET',
      `/online-classes/${classId}/annotations/documents/${documentId}/operations?afterSequence=${afterSequence}`,
    ),

  saveAnnotationSnapshot: (classId: string, documentId: string, pngBase64: string) =>
    request<AnnotationDocument>(
      'POST',
      `/online-classes/${classId}/annotations/documents/${documentId}/snapshot`,
      { pngBase64 },
    ),

  /**
   * The lesson's workbook PDF for the shared board, or null when the lesson has
   * none (404). Never the answers file: the server only serves the workbook.
   */
  documentVersion: (classId: string, boardId?: string) =>
    request<{ version: number; pageImages?: boolean }>('GET', `/online-classes/${classId}/document/version${boardId ? `?boardId=${encodeURIComponent(boardId)}` : ''}`, undefined, ENTRY_TIMEOUT_MS),

  /** Page count and sizes of the board's document; null when there is none. */
  documentPages: async (classId: string, boardId?: string): Promise<{ version: number; pages: { width: number; height: number }[] } | null> => {
    try {
      return await request('GET', `/online-classes/${classId}/document/pages${boardId ? `?boardId=${encodeURIComponent(boardId)}` : ''}`, undefined, ENTRY_TIMEOUT_MS);
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 404) return null;
      throw error;
    }
  },

  /** One page of that document as a ready picture. */
  documentPageImage: (classId: string, version: number, page: number, width: number, boardId?: string) =>
    requestBlob(`/online-classes/${classId}/document/pages/${page}?width=${width}&version=${version}${boardId ? `&boardId=${encodeURIComponent(boardId)}` : ''}`, 45000),

  /** Host-only: connection incidents of this lesson, per person. */
  connectionSummary: (classId: string) =>
    request<{ userId: string; name: string; counts: Record<string, number> }[]>('GET', `/online-classes/${classId}/kolyn/diagnostics/connections`),

  documentBytes: async (classId: string, boardId?: string, version?: number): Promise<ArrayBuffer | null> => {
    try {
      const query = new URLSearchParams();
      if (boardId) query.set('boardId', boardId);
      if (version !== undefined) query.set('version', String(version));
      const suffix = query.toString();
      return await (await requestBlob(`/online-classes/${classId}/document${suffix ? `?${suffix}` : ''}`, 45000)).arrayBuffer();
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 404) return null;
      throw error;
    }
  },

  findByEvent: (eventId: string) =>
    request<OnlineClass[]>('GET', `/online-classes/by-event/${encodeURIComponent(eventId)}`),
};
