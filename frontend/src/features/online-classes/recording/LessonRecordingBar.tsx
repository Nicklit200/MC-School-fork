import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useRoomContext } from '@livekit/components-react';
import { RoomEvent } from 'livekit-client';
import { recordingApi, type RecordingRoomState } from '../../../api/lessonRecording';
import { cancelRecording, dismissRecordingNote, onRecorder, recorderView, startRecording, stopRecording } from './recorder';
import { clock, problemText, useSay } from './recordingText';
import './recording.css';

/** Automatic recording begins with the first pupil and not again in a lesson where the teacher stopped it. */
export function startsByItself(state: RecordingRoomState, pupilsInRoom: number, phase: string, stoppedByTeacher: boolean): boolean {
  return state.autoRecord && phase === 'idle' && pupilsInRoom > 0 && !stoppedByTeacher;
}

/**
 * Lesson recording in the room of the service for independent teachers. The teacher's browser
 * records; everybody in the lesson always sees when a recording runs.
 */
export function LessonRecordingBar({ classId, ownerId, isHost, recordingActive, onAvailable }: {
  classId: string; ownerId: string; isHost: boolean; recordingActive: boolean; onAvailable: (available: boolean) => void;
}) {
  const t = useSay();
  const room = useRoomContext();
  const view = useSyncExternalStore(onRecorder, recorderView);
  const [state, setState] = useState<RecordingRoomState | null>(null);
  // After "stop" the lesson is not recorded again until the teacher says so.
  const stopped = useRef(false);
  const alive = useRef(true);

  const start = useCallback((from: RecordingRoomState) => {
    stopped.current = false;
    return startRecording({ classId, ownerId, room, fps: from.fps, videoKbps: from.videoKbps, minPartBytes: from.minPartBytes, stage: () => document.querySelector('.online-class-room__main') });
  }, [classId, ownerId, room]);

  const refresh = useCallback(async () => {
    const next = await recordingApi.state(classId).catch(() => null);
    if (!next || !alive.current) return;
    setState(next);
    onAvailable(next.available);
    if (!isHost || !next.available || room.state !== 'connected') return;
    const now = recorderView();
    const pupils = [...room.remoteParticipants.values()].filter(person => person.identity.split('|')[0] !== ownerId).length;
    if (startsByItself(next, pupils, now.phase, stopped.current || now.problem !== null)) void start(next);
  }, [classId, isHost, onAvailable, ownerId, room, start]);

  useEffect(() => {
    alive.current = true;
    void refresh();
    const timer = window.setInterval(() => void refresh(), isHost ? 5000 : 15000);
    const joined = () => void refresh();
    room.on(RoomEvent.ParticipantConnected, joined);
    return () => {
      alive.current = false;
      window.clearInterval(timer);
      room.off(RoomEvent.ParticipantConnected, joined);
    };
  }, [isHost, refresh, room]);

  // Leaving or ending the lesson ends the recording; its upload goes on in the background.
  useEffect(() => () => { if (recorderView().classId === classId) void stopRecording(); }, [classId]);

  if (!state?.available) return null;

  if (!isHost) {
    return recordingActive ? <div className="lesson-rec">
      <span className="lesson-rec__live" role="status">{t('Урок записывается', 'Der Unterricht wird aufgenommen', 'Урок записується')}</span>
    </div> : null;
  }

  const mine = view.classId === classId && view.phase !== 'idle';
  return <div className="lesson-rec">
    {mine ? <>
      <span className="lesson-rec__live" role="timer">{clock(view.seconds)}</span>
      <button type="button" disabled={view.phase === 'starting'} onClick={() => { stopped.current = true; void stopRecording(); }}>{t('Остановить', 'Stoppen', 'Зупинити')}</button>
      <button type="button" disabled={view.phase === 'starting'} onClick={() => {
        if (!window.confirm(t('Остановить запись и удалить её?', 'Aufnahme beenden und löschen?', 'Зупинити запис і видалити його?'))) return;
        stopped.current = true; void cancelRecording();
      }}>{t('Удалить', 'Verwerfen', 'Видалити')}</button>
      {view.offline && <span role="status">{t('Нет связи, запись продолжается', 'Keine Verbindung, Aufnahme läuft weiter', 'Немає зв\'язку, запис триває')}</span>}
    </> : <button type="button" onClick={() => void start(state)}>{t('Начать запись', 'Aufnahme starten', 'Почати запис')}</button>}
    {view.problem && <span role="alert" className="lesson-rec__problem">{problemText(view.problem, t)}
      <button type="button" onClick={dismissRecordingNote} aria-label={t('Закрыть', 'Schließen', 'Закрити')}>×</button></span>}
  </div>;
}
