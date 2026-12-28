import { describe, expect, it } from 'vitest';
import type { RecordingConsent, RecordingRoomState } from '../../../api/lessonRecording';
import { contain, nextFps, overlap } from './composer';
import { recordingStep } from './LessonRecordingBar';
import { recordingFormat } from './recorder';
import { clock } from './recordingText';

const state = (pupils: [string, RecordingConsent, boolean?][], autoRecord = true): RecordingRoomState => ({ available: true, enabled: true, autoRecord, viewerConsent: 'GRANTED',
  pupils: pupils.map(([studentId, consent, connected = true]) => ({ studentId, name: studentId, consent, connected })), videoKbps: 900, fps: 12, minPartBytes: 1 });

describe('when a lesson is recorded', () => {
  it('starts by itself only with pupils who all agreed', () => {
    expect(recordingStep(state([]), [], 'idle', false)).toBeNull();
    expect(recordingStep(state([['a', 'GRANTED'], ['b', 'UNKNOWN']]), ['a', 'b'], 'idle', false)).toBeNull();
    expect(recordingStep(state([['a', 'GRANTED'], ['b', 'DENIED', false]]), ['a'], 'idle', false)).toBe('start');
    expect(recordingStep(state([['a', 'GRANTED']], false), ['a'], 'idle', false)).toBeNull();
    expect(recordingStep(state([['a', 'GRANTED']]), ['a'], 'idle', true)).toBeNull();
    // The parents' consent is not confirmed yet.
    expect(recordingStep({ ...state([['a', 'GRANTED']]), enabled: false }, ['a'], 'idle', false)).toBeNull();
  });
  it('waits for a newcomer and ends after a no', () => {
    expect(recordingStep(state([['a', 'GRANTED']]), ['a', 'new'], 'recording', false)).toBe('pause');
    expect(recordingStep(state([['a', 'GRANTED'], ['b', 'UNKNOWN']]), ['a', 'b'], 'recording', false)).toBe('pause');
    expect(recordingStep(state([['a', 'GRANTED'], ['b', 'GRANTED']]), ['a', 'b'], 'paused', false)).toBe('resume');
    expect(recordingStep(state([['a', 'DENIED']]), ['a'], 'recording', false)).toBe('stop');
  });
});

describe('the picture', () => {
  it('keeps shapes and cuts what is scrolled away', () => {
    expect(contain({ x: 0, y: 0, width: 200, height: 100 }, { x: 10, y: 10, width: 100, height: 100 })).toMatchObject({ x: 10, y: 35, width: 100, height: 50 });
    expect(overlap({ x: 0, y: 0, width: 10, height: 10 }, { x: 20, y: 0, width: 10, height: 10 })).toBeNull();
  });
  it('draws less often on a slow device and recovers', () => {
    expect(nextFps(12, 12, 0.6)).toBe(8);
    expect(nextFps(8, 12, 0.6)).toBe(5);
    expect(nextFps(5, 12, 0.6)).toBe(5);
    expect(nextFps(5, 12, 0.05)).toBe(8);
    expect(nextFps(12, 12, 0.2)).toBe(12);
  });
  it('takes MP4 where it exists and the lighter codec on weak devices', () => {
    expect(recordingFormat(() => true, 8)).toContain('mp4');
    expect(recordingFormat(type => type.includes('webm'), 8)).toContain('vp9');
    expect(recordingFormat(type => type.includes('webm'), 4)).toContain('vp8');
    expect(recordingFormat(() => false)).toBeNull();
  });
  it('shows hours only when needed', () => { expect([clock(65), clock(5400)]).toEqual(['1:05', '1:30:00']); });
});
