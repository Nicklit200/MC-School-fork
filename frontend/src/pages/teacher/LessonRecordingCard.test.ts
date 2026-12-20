import { describe, expect, it } from 'vitest';
import type { Recording } from '../../api/onlineClasses';
import { recordingView } from './LessonRecordingCard';

const rec = (status: Recording['status'], requestedAt: string, downloadUrl: string | null = null): Recording =>
  ({ id: requestedAt, status, requestedAt, startedAt: null, endedAt: null, byteSize: null, durationSeconds: null, failureReason: null, deleteAfter: null, downloadUrl });

describe('recordingView', () => {
  it('says there is no recording yet', () => {
    expect(recordingView([])).toEqual({ state: 'none', url: null });
    expect(recordingView([rec('DELETED', '2026-12-01')])).toEqual({ state: 'none', url: null });
  });
  it('plays the newest finished recording', () => {
    expect(recordingView([rec('READY', '2026-12-01', 'old'), rec('READY', '2026-12-02', 'new'), rec('FAILED', '2026-12-03')])).toEqual({ state: 'ready', url: 'new' });
  });
  it('waits while a recording is made, and a ready one without a link does not play', () => {
    expect(recordingView([rec('PROCESSING', '2026-12-02'), rec('FAILED', '2026-12-01')]).state).toBe('processing');
    expect(recordingView([rec('READY', '2026-12-02', null)]).state).toBe('none');
  });
  it('reports a failed recording when nothing else is there', () => {
    expect(recordingView([rec('FAILED', '2026-12-01')]).state).toBe('failed');
  });
});
