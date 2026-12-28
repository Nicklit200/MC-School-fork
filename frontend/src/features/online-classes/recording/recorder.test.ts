import { describe, expect, it } from 'vitest';
import type { RecordingRoomState } from '../../../api/lessonRecording';
import { contain, nextFps, overlap } from './composer';
import { startsByItself } from './LessonRecordingBar';
import { recordingFormat } from './recorder';
import { clock } from './recordingText';

describe('automatic recording', () => {
  const state = (autoRecord: boolean): RecordingRoomState => ({ available: true, autoRecord, videoKbps: 900, fps: 12, minPartBytes: 1 });
  it('starts with the first pupil unless it is switched off or was stopped', () => {
    expect(startsByItself(state(true), 1, 'idle', false)).toBe(true);
    expect(startsByItself(state(true), 0, 'idle', false)).toBe(false);
    expect(startsByItself(state(false), 1, 'idle', false)).toBe(false);
    expect(startsByItself(state(true), 1, 'idle', true)).toBe(false);
    expect(startsByItself(state(true), 1, 'recording', false)).toBe(false);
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
