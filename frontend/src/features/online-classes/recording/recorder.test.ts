import { describe, expect, it } from 'vitest';
import type { RecordingRoomState } from '../../../api/lessonRecording';
import { contain, nextFps, overlap } from './composer';
import { recordingBlockers, startsByItself } from './LessonRecordingBar';
import { recordingFormat } from './recorder';
import { clock } from './recordingText';

describe('automatic recording', () => {
  const state = (autoRecord: boolean, pupils: [string, boolean][] = [['a', true]]): RecordingRoomState => ({ available: true, autoRecord,
    pupils: pupils.map(([studentId, allowed]) => ({ studentId, name: 'Pupil ' + studentId, allowed })), videoKbps: 900, fps: 12, chunkBytes: 1 });
  it('starts with the first pupil unless it is switched off or was stopped', () => {
    expect(startsByItself(state(true), ['a'], 'idle', false)).toBe(true);
    expect(startsByItself(state(true), [], 'idle', false)).toBe(false);
    expect(startsByItself(state(false), ['a'], 'idle', false)).toBe(false);
    expect(startsByItself(state(true), ['a'], 'idle', true)).toBe(false);
    expect(startsByItself(state(true), ['a'], 'recording', false)).toBe(false);
  });
  it('never with somebody in the room whose consent is not noted', () => {
    const lesson = state(true, [['a', true], ['b', false]]);
    expect(startsByItself(lesson, ['a'], 'idle', false)).toBe(true);
    expect(startsByItself(lesson, ['a', 'b'], 'idle', false)).toBe(false);
    expect(recordingBlockers(lesson, ['a', 'b', 'b'])).toEqual(['Pupil b']);
    // Somebody the lesson does not know, for example a guest.
    expect(recordingBlockers(lesson, ['a', 'guest'])).toEqual(['']);
    expect(recordingBlockers(lesson, ['a'])).toEqual([]);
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
