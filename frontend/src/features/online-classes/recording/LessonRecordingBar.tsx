import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useRoomContext } from '@livekit/components-react';
import { RoomEvent } from 'livekit-client';
import { recordingApi, type RecordingRoomState } from '../../../api/lessonRecording';
import { cancelRecording, dismissRecordingNote, onRecorder, pauseRecording, recorderView, startRecording, stopRecording } from './recorder';
import { RecordingSettings } from './RecordingSettings';
import { clock, problemText, useSay } from './recordingText';
import './recording.css';

/** What the recording has to do, given who is in the lesson and what they answered. */
export function recordingStep(state: RecordingRoomState, inRoom: string[], phase: string, stoppedByTeacher: boolean): 'start' | 'pause' | 'resume' | 'stop' | null {
  const present = state.pupils.filter(pupil => pupil.connected || inRoom.includes(pupil.studentId));
  const strangers = inRoom.some(id => !state.pupils.some(pupil => pupil.studentId === id));
  const agreed = !strangers && present.every(pupil => pupil.consent === 'GRANTED');
  if (phase === 'recording' || phase === 'paused') {
    if (present.some(pupil => pupil.consent === 'DENIED')) return 'stop';
    return agreed ? phase === 'paused' ? 'resume' : null : phase === 'recording' ? 'pause' : null;
  }
  return phase === 'idle' && state.enabled && state.autoRecord && !stoppedByTeacher && agreed && present.length > 0 ? 'start' : null;
}

/**
 * Lesson recording in the room of the service for independent teachers. The teacher's browser
 * records; pupils answer once and always see when a recording runs.
 */
export function LessonRecordingBar({ classId, ownerId, isHost, recordingActive, onAvailable }: {
  classId: string; ownerId: string; isHost: boolean; recordingActive: boolean; onAvailable: (available: boolean) => void;
}) {
  const t = useSay();
  const room = useRoomContext();
  const view = useSyncExternalStore(onRecorder, recorderView);
  const [state, setState] = useState<RecordingRoomState | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [answerFailed, setAnswerFailed] = useState(false);
  // After "stop" the lesson is not recorded again until the teacher says so.
  const stopped = useRef(false);
  const alive = useRef(true);
  const reminded = useRef(false);

  const start = useCallback((from: RecordingRoomState) => {
    stopped.current = false;
    setOpen(false);
    return startRecording({ classId, ownerId, room, fps: from.fps, videoKbps: from.videoKbps, minPartBytes: from.minPartBytes, stage: () => document.querySelector('.online-class-room__main') });
  }, [classId, ownerId, room]);

  const refresh = useCallback(async () => {
    const next = await recordingApi.state(classId).catch(() => null);
    if (!next || !alive.current) return;
    setState(next);
    onAvailable(next.available);
    // Automatic recording still needs one confirmation from the teacher: show it once per lesson instead of silently not recording.
    if (isHost && next.available && next.autoRecord && !next.enabled && !reminded.current) { reminded.current = true; setOpen(true); }
    if (!isHost || !next.available || room.state !== 'connected') return;
    const now = recorderView();
    if (now.phase !== 'idle' && now.classId !== classId) return;
    const people = [...room.remoteParticipants.values()].map(person => person.identity.split('|')[0]);
    const step = recordingStep(next, people, now.phase, stopped.current || now.problem !== null);
    if (step === 'start') void start(next);
    else if (step === 'stop') { stopped.current = true; void stopRecording(); }
    else if (step) pauseRecording(step === 'pause');
  }, [classId, isHost, onAvailable, room, start]);

  useEffect(() => {
    alive.current = true;
    void refresh();
    const timer = window.setInterval(() => void refresh(), isHost ? 5000 : 15000);
    // Nobody is recorded before their answer is known, not even for a few seconds.
    const joined = () => { if (isHost) pauseRecording(true); void refresh(); };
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
    const answer = async (granted: boolean) => {
      setBusy(true); setAnswerFailed(false);
      try { await recordingApi.consent(classId, granted); await refresh(); } catch { setAnswerFailed(true); } finally { setBusy(false); }
    };
    if (!state.enabled) return null;
    return <div className="lesson-rec">
      {recordingActive && <span className="lesson-rec__live" role="status">{t('Урок записывается', 'Der Unterricht wird aufgenommen', 'Урок записується')}</span>}
      {state.viewerConsent === 'GRANTED' && <button type="button" disabled={busy} onClick={() => void answer(false)}>{t('Не записывать меня', 'Nicht aufnehmen', 'Не записувати мене')}</button>}
      {state.viewerConsent === 'DENIED' && <button type="button" disabled={busy} onClick={() => void answer(true)}>{t('Разрешить запись', 'Aufnahme erlauben', 'Дозволити запис')}</button>}
      {state.viewerConsent === 'UNKNOWN' && <div className="lesson-rec__panel lesson-rec__panel--ask" role="alertdialog" aria-labelledby="lesson-rec-ask">
        <strong id="lesson-rec-ask">{t('Можно записывать уроки?', 'Dürfen wir den Unterricht aufnehmen?', 'Можна записувати уроки?')}</strong>
        <p>{t('В записи будут доска, камеры и голоса. Её видит учитель и сам решает, показать ли её ученикам этого урока. Передумать можно в любой момент.', 'Aufgenommen werden Tafel, Kameras und Stimmen. Die Lehrkraft sieht die Aufnahme und entscheidet, ob die Schüler dieser Stunde sie sehen. Sie können es jederzeit ändern.', 'У записі будуть дошка, камери й голоси. Його бачить учитель і сам вирішує, чи показати його учням цього уроку. Передумати можна будь-коли.')}</p>
        <div><button type="button" className="lesson-rec__main" disabled={busy} onClick={() => void answer(true)}>{t('Да, можно', 'Ja', 'Так, можна')}</button>
          <button type="button" disabled={busy} onClick={() => void answer(false)}>{t('Нет', 'Nein', 'Ні')}</button></div>
        {answerFailed && <p role="alert">{t('Ответ не отправился. Попробуйте ещё раз.', 'Die Antwort wurde nicht gesendet. Bitte erneut versuchen.', 'Відповідь не надіслано. Спробуйте ще раз.')}</p>}
      </div>}
    </div>;
  }

  const mine = view.classId === classId && view.phase !== 'idle';
  const waiting = state.pupils.filter(pupil => pupil.connected && pupil.consent !== 'GRANTED');
  const names = waiting.map(pupil => pupil.name + (pupil.consent === 'DENIED' ? t(' (отказ)', ' (abgelehnt)', ' (відмова)') : '')).join(', ');
  return <div className="lesson-rec">
    {mine ? <>
      <span className={'lesson-rec__live' + (view.phase === 'recording' ? '' : ' lesson-rec__live--paused')} role="timer">
        {view.phase === 'paused' ? t('Пауза', 'Pause', 'Пауза') + ' ' : ''}{clock(view.seconds)}</span>
      <button type="button" disabled={view.phase === 'starting'} onClick={() => { stopped.current = true; void stopRecording(); }}>{t('Остановить', 'Stoppen', 'Зупинити')}</button>
      <button type="button" disabled={view.phase === 'starting'} onClick={() => {
        if (!window.confirm(t('Остановить запись и удалить её?', 'Aufnahme beenden und löschen?', 'Зупинити запис і видалити його?'))) return;
        stopped.current = true; void cancelRecording();
      }}>{t('Удалить', 'Verwerfen', 'Видалити')}</button>
      {view.offline && <span role="status">{t('Нет связи, запись продолжается', 'Keine Verbindung, Aufnahme läuft weiter', 'Немає зв\'язку, запис триває')}</span>}
      {view.phase === 'paused' && <span role="status">{t('Ждём согласия', 'Warten auf Zustimmung', 'Чекаємо на згоду')}{names && ': ' + names}</span>}
    </> : <button type="button" className="lesson-rec__open" aria-expanded={open} onClick={() => setOpen(value => !value)}>{t('Запись', 'Aufnahme', 'Запис')}</button>}
    {view.problem && <span role="alert" className="lesson-rec__problem">{problemText(view.problem, t)}
      <button type="button" onClick={dismissRecordingNote} aria-label={t('Закрыть', 'Schließen', 'Закрити')}>×</button></span>}
    {open && !mine && <div className="lesson-rec__panel" role="dialog" aria-label={t('Запись урока', 'Unterricht aufnehmen', 'Запис уроку')}>
      <RecordingSettings onChange={() => void refresh()} />
      {state.enabled && names && <p role="status">{t('Ждём согласия', 'Warten auf Zustimmung', 'Чекаємо на згоду')}: {names}</p>}
      <button type="button" className="lesson-rec__main" disabled={!state.enabled || waiting.length > 0}
        onClick={() => void start(state)}>{t('Начать запись', 'Aufnahme starten', 'Почати запис')}</button>
    </div>}
  </div>;
}
