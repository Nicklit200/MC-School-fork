import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useRoomContext } from '@livekit/components-react';
import { RoomEvent } from 'livekit-client';
import { recordingApi, type RecordingRoomState } from '../../../api/lessonRecording';
import { cancelRecording, dismissRecordingNote, onRecorder, recorderView, startRecording, stopRecording } from './recorder';
import { clock, problemText, useSay } from './recordingText';
import './recording.css';

/** Who in the room keeps the lesson from being recorded: people without a noted consent, by name where known. */
export function recordingBlockers(state: RecordingRoomState, inRoom: string[]): string[] {
  return [...new Set(inRoom)].flatMap(id => {
    const known = state.pupils.find(pupil => pupil.studentId === id);
    return known?.allowed ? [] : [known?.name ?? ''];
  });
}

/** Automatic recording begins with the first pupil, only with everyone's consent, and not again in a lesson where the teacher stopped it. */
export function startsByItself(state: RecordingRoomState, inRoom: string[], phase: string, stoppedByTeacher: boolean): boolean {
  return state.autoRecord && phase === 'idle' && inRoom.length > 0 && !stoppedByTeacher && !recordingBlockers(state, inRoom).length;
}

/**
 * Lesson recording in the lesson room. The teacher's browser records and sends the video to
 * Google Drive; everybody in the lesson always sees when a recording runs.
 */
export function LessonRecordingBar({ classId, ownerId, isHost, recordingActive, onAvailable }: {
  classId: string; ownerId: string; isHost: boolean; recordingActive: boolean; onAvailable: (available: boolean) => void;
}) {
  const t = useSay();
  const room = useRoomContext();
  const view = useSyncExternalStore(onRecorder, recorderView);
  const [state, setState] = useState<RecordingRoomState | null>(null);
  const [blockers, setBlockers] = useState<string[]>([]);
  // Somebody without consent came in while the lesson was being recorded.
  const [interrupted, setInterrupted] = useState(false);
  // After "stop" the lesson is not recorded again until the teacher says so.
  const stopped = useRef(false);
  const alive = useRef(true);

  const start = useCallback((from: RecordingRoomState) => {
    stopped.current = false;
    setInterrupted(false);
    return startRecording({ classId, ownerId, room, fps: from.fps, videoKbps: from.videoKbps, chunkBytes: from.chunkBytes, stage: () => document.querySelector('.online-class-room__main') });
  }, [classId, ownerId, room]);

  const refresh = useCallback(async () => {
    const next = await recordingApi.state(classId).catch(() => null);
    if (!next || !alive.current) return;
    setState(next);
    onAvailable(next.available);
    if (!isHost || !next.available || room.state !== 'connected') return;
    const now = recorderView();
    const inRoom = [...room.remoteParticipants.values()].map(person => person.identity.split('|')[0]).filter(id => id !== ownerId);
    const blocked = recordingBlockers(next, inRoom);
    setBlockers(blocked);
    if (blocked.length && now.classId === classId && now.phase !== 'idle') {
      // What was recorded until now is saved; nothing more is recorded of this person.
      stopped.current = true;
      setInterrupted(true);
      void stopRecording();
    } else if (startsByItself(next, inRoom, now.phase, stopped.current || now.problem !== null)) void start(next);
  }, [classId, isHost, onAvailable, ownerId, room, start]);

  // Where recording is not available the server is asked rarely, and by pupils only when a recording begins.
  const available = Boolean(state?.available);
  useEffect(() => {
    alive.current = true;
    void refresh();
    const timer = isHost ? window.setInterval(() => void refresh(), available ? 5000 : 60000) : 0;
    const joined = () => { if (isHost && available) void refresh(); };
    room.on(RoomEvent.ParticipantConnected, joined);
    room.on(RoomEvent.ParticipantDisconnected, joined);
    return () => {
      alive.current = false;
      if (timer) window.clearInterval(timer);
      room.off(RoomEvent.ParticipantConnected, joined);
      room.off(RoomEvent.ParticipantDisconnected, joined);
    };
  }, [available, isHost, recordingActive, refresh, room]);

  // Leaving or ending the lesson ends the recording; its upload goes on in the background.
  useEffect(() => () => { if (recorderView().classId === classId) void stopRecording(); }, [classId]);

  if (!state?.available) return null;

  if (!isHost) {
    return recordingActive ? <div className="lesson-rec">
      <span className="lesson-rec__live" role="status">{t('Урок записывается', 'Der Unterricht wird aufgenommen', 'Урок записується')}</span>
    </div> : null;
  }

  const mine = view.classId === classId && view.phase !== 'idle';
  const names = blockers.filter(Boolean).join(', ');
  return <div className="lesson-rec">
    {mine ? <>
      <span className="lesson-rec__live" role="timer">{clock(view.seconds)}</span>
      <button type="button" disabled={view.phase === 'starting'} onClick={() => { stopped.current = true; void stopRecording(); }}>{t('Остановить', 'Stoppen', 'Зупинити')}</button>
      <button type="button" disabled={view.phase === 'starting'} onClick={() => {
        if (!window.confirm(t('Остановить запись и удалить её?', 'Aufnahme beenden und löschen?', 'Зупинити запис і видалити його?'))) return;
        stopped.current = true; void cancelRecording();
      }}>{t('Удалить', 'Verwerfen', 'Видалити')}</button>
      {view.offline && <span role="status">{t('Нет связи, запись продолжается', 'Keine Verbindung, Aufnahme läuft weiter', 'Немає зв\'язку, запис триває')}</span>}
    </> : <button type="button" disabled={blockers.length > 0} onClick={() => void start(state)}>{t('Начать запись', 'Aufnahme starten', 'Почати запис')}</button>}
    {!mine && blockers.length > 0 && <span role="status" className="lesson-rec__problem">
      {interrupted ? t('Запись остановлена и сохранена.', 'Aufnahme beendet und gespeichert.', 'Запис зупинено і збережено.') + ' ' : ''}
      {t('Нет согласия на запись', 'Keine Einwilligung zur Aufnahme', 'Немає згоди на запис')}{names ? ': ' + names : ''}</span>}
    {view.problem && <span role="alert" className="lesson-rec__problem">{problemText(view.problem, t)}
      <button type="button" onClick={dismissRecordingNote} aria-label={t('Закрыть', 'Schließen', 'Закрити')}>×</button></span>}
  </div>;
}
