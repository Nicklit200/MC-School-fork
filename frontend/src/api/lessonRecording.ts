import { request } from './client';

/** A pupil and whether the teacher holds their consent to being recorded. */
export interface RecordingPupil { studentId: string; name: string; allowed: boolean }
export interface RecordingRoomState {
  available: boolean;
  /** On unless the teacher switched it off. */
  autoRecord: boolean;
  /** For the teacher: everyone let into this lesson. Somebody in the room who is not allowed keeps the recording from running. */
  pupils: RecordingPupil[];
  videoKbps: number;
  fps: number;
  chunkBytes: number;
}
/** `account`, `usedBytes` and `limitBytes` are told to the owner of the Drive only; `limitBytes` null means no limit. */
export interface RecordingDrive { configured: boolean; connected: boolean; account: string | null; usedBytes: number | null; limitBytes: number | null; full: boolean }
export interface RecordingSettings {
  /** The server's gate; without it nothing is shown. */
  serverEnabled: boolean;
  /** The teacher connects a Drive of their own and decides alone. */
  ownDrive: boolean;
  /** The school's general switch. */
  switchedOn: boolean;
  /** This teacher may record. */
  allowed: boolean;
  available: boolean;
  autoRecord: boolean;
  drive: RecordingDrive;
  pupils: RecordingPupil[];
}
export interface RecordingLinks { viewUrl: string; downloadUrl: string }
export interface AdminRecording { id: string; classId: string; lessonTitle: string; teacherId: string; teacherName: string; status: string; startedAt: string | null; durationSeconds: number | null; byteSize: number | null; incomplete: boolean; links: RecordingLinks | null }
export interface AdminRecordings { serverEnabled: boolean; enabled: boolean; drive: RecordingDrive; teachers: { teacherId: string; name: string; allowed: boolean }[]; recordings: AdminRecording[] }

const room = (classId: string, recordingId?: string) => `/online-classes/${classId}/browser-recording${recordingId ? '/' + recordingId : ''}`;

/** Lesson recording made in the teacher's browser and kept in Google Drive. The video itself never goes through the server. */
export const recordingApi = {
  settings: () => request<RecordingSettings>('GET', '/online-classes/recording-settings'),
  saveSettings: (change: { autoRecord?: boolean; allowed?: boolean }) =>
    request<RecordingSettings>('PUT', '/online-classes/recording-settings', change),
  setPupil: (studentId: string, allowed: boolean) => request<void>('PUT', `/online-classes/recording-settings/pupils/${studentId}`, { allowed }),
  connectDrive: () => request<{ url: string }>('POST', '/online-classes/recording-settings/drive'),
  disconnectDrive: () => request<void>('DELETE', '/online-classes/recording-settings/drive'),
  state: (classId: string) => request<RecordingRoomState>('GET', room(classId)),
  start: (classId: string, mimeType: string) => request<{ recordingId: string; startedAt: string }>('POST', room(classId), { mimeType }, 30000),
  /** Where to send the video and how much of it Google holds; below zero when Google has the finished file. */
  target: (classId: string, recordingId: string) => request<{ url: string; uploadedBytes: number }>('GET', room(classId, recordingId) + '/target', undefined, 20000),
  heartbeat: (classId: string, recordingId: string) =>
    request<{ running: boolean }>('POST', room(classId, recordingId) + '/heartbeat', undefined, 10000),
  stop: (classId: string, recordingId: string) => request<void>('POST', room(classId, recordingId) + '/stop'),
  complete: (classId: string, recordingId: string, body: { totalBytes: number; durationSeconds: number }) =>
    request<void>('POST', room(classId, recordingId) + '/complete', body, 60000),
  remove: (classId: string, recordingId: string) => request<void>('DELETE', room(classId, recordingId)),
  links: (classId: string, recordingId: string) => request<RecordingLinks>('GET', room(classId, recordingId) + '/links'),
};

/** The administrator's page of the school site. */
export const recordingAdminApi = {
  overview: () => request<AdminRecordings>('GET', '/admin/lesson-recordings'),
  setEnabled: (allowed: boolean) => request<void>('PUT', '/admin/lesson-recordings/enabled', { allowed }),
  setTeacher: (teacherId: string, allowed: boolean) => request<void>('PUT', `/admin/lesson-recordings/teachers/${teacherId}`, { allowed }),
  connectDrive: () => request<{ url: string }>('POST', '/admin/lesson-recordings/drive'),
  disconnectDrive: () => request<void>('DELETE', '/admin/lesson-recordings/drive'),
  remove: (recordingId: string) => request<void>('DELETE', `/admin/lesson-recordings/${recordingId}`),
};
