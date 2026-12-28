import { request } from './client';

export interface RecordingRoomState {
  available: boolean;
  /** On unless the teacher switched it off. */
  autoRecord: boolean;
  videoKbps: number;
  fps: number;
  minPartBytes: number;
}
export interface RecordingSettings {
  available: boolean;
  autoRecord: boolean;
  retentionDays: number;
  usedBytes: number;
  limitBytes: number;
}
export interface SharedRecording { id: string; classId: string; title: string; startedAt: string; durationSeconds: number | null }

const room = (classId: string, recordingId?: string) => `/online-classes/${classId}/browser-recording${recordingId ? '/' + recordingId : ''}`;

/** Lesson recording made in the teacher's browser. The video itself never goes through the server. */
export const recordingApi = {
  settings: () => request<RecordingSettings>('GET', '/online-classes/recording-settings'),
  saveSettings: (autoRecord: boolean) =>
    request<RecordingSettings>('PUT', '/online-classes/recording-settings', { autoRecord }),
  shared: () => request<SharedRecording[]>('GET', '/online-classes/shared-recordings'),
  state: (classId: string) => request<RecordingRoomState>('GET', room(classId)),
  start: (classId: string, mimeType: string) => request<{ recordingId: string; startedAt: string }>('POST', room(classId), { mimeType }),
  part: (classId: string, recordingId: string, partNumber: number, size: number) =>
    request<{ url: string }>('POST', room(classId, recordingId) + '/parts', { partNumber, size }, 20000),
  heartbeat: (classId: string, recordingId: string) =>
    request<{ running: boolean }>('POST', room(classId, recordingId) + '/heartbeat', undefined, 10000),
  stop: (classId: string, recordingId: string) => request<void>('POST', room(classId, recordingId) + '/stop'),
  complete: (classId: string, recordingId: string, body: { partCount: number; totalBytes: number; durationSeconds: number }) =>
    request<void>('POST', room(classId, recordingId) + '/complete', body, 60000),
  remove: (classId: string, recordingId: string) => request<void>('DELETE', room(classId, recordingId)),
  share: (classId: string, recordingId: string, sharedWithPupils: boolean) =>
    request<void>('PUT', room(classId, recordingId) + '/access', { sharedWithPupils }),
  links: (classId: string, recordingId: string) => request<{ playUrl: string; saveUrl: string | null }>('GET', room(classId, recordingId) + '/links'),
};
