import { PupilHomeworkDialog } from '../teacher/PupilHomeworkDialog';
import { useProductMode } from '../../product/productMode';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { hasSessionAccessToken } from '../../api/client';
import { classroomAccount, clearRecentClassroom, inSchoolApp, rememberClassroom } from '../../lib/nativeSchool';
import { useI18n } from '../../i18n/I18nContext';
import { onlineClassesApi } from '../../api/onlineClasses';
import { OnlineClassRoom } from '../../features/online-classes/OnlineClassRoom';
import { PostLessonHomeworkDialog } from '../../features/online-classes/PostLessonHomeworkDialog';
import { PostLessonHomeworkStatus } from '../../components/PostLessonHomeworkStatus';
import { PrejoinPanel, type PrejoinChoice } from '../../features/online-classes/PrejoinPanel';
import { useClassSession } from '../../features/online-classes/useClassSession';
import { LessonEntryAction } from '../../features/online-classes/LessonEntryAction';
import { rememberPupilConnection, forgetPupilConnection, consumePupilReload } from '../../features/online-classes/pupilReload';
import { lessonEntry } from '../../features/online-classes/lessonEntry';
import { useLessonEntryClock } from '../../features/online-classes/useLessonEntryClock';
import type { LiveKitErrorCategory } from '../../features/online-classes/livekitDiagnostics';

/**
 * Prejoin, then the room. Server-side authorization still governs everything;
 * this only decides what to show.
 */

/** A server-side API probe is not a browser WebSocket/ICE connection test. */
type MediaApiStatus = 'idle' | 'checking' | 'reachable' | 'authRejected' | 'unreachable' | 'requestFailed';

/** Pupils read "lesson ended" briefly before returning to their home page. */
const PUPIL_HOME_AFTER_END_MS = 4000;
const PUPIL_HOME_AFTER_REMOVAL_MS = 2000;

export function OnlineClassPage() {
  const { classId } = useParams<{ classId: string }>();
  const { t, language } = useI18n();
  const { user } = useAuth();
  const canCreateHomework = user?.role === 'TEACHER';
  const service = useProductMode() === 'STUNDO';
  const navigate = useNavigate();
  const location = useLocation();
  const guestState = location.state as { trialMedia?: PrejoinChoice; trialClassId?: string } | null;
  const guestMedia = guestState?.trialClassId === classId ? guestState?.trialMedia : undefined;
  const guestAutoJoin = useRef(Boolean(guestMedia));
  const session = useClassSession(classId);
  const now = useLessonEntryClock(session.onlineClass?.serverNow);
  const activeTeacherRoom = user?.role === 'TEACHER' && session.onlineClass?.viewerIsHost
    && Boolean(session.connection) && session.onlineClass.status !== 'ENDED' && session.onlineClass.status !== 'CANCELLED';
  const terminalRoom = session.onlineClass?.status === 'ENDED' || session.onlineClass?.status === 'CANCELLED' || session.phase === 'denied' || session.phase === 'removed';
  const teacherId = user?.role === 'TEACHER' ? user.id : null;
  useEffect(() => {
    if (!inSchoolApp() || !teacherId || !classId) return;
    if (terminalRoom) { clearRecentClassroom(); return; }
    if (!activeTeacherRoom) return;
    const save = () => {
      const account = classroomAccount(teacherId, hasSessionAccessToken());
      if (account) rememberClassroom(account, teacherId, '/online-classes/' + classId);
    };
    save();
    const timer = window.setInterval(save, 5 * 60_000);
    document.addEventListener('visibilitychange', save);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', save);
    };
  }, [teacherId, classId, activeTeacherRoom, terminalRoom]);
  const [postLessonHomework, setPostLessonHomework] = useState<{ id: string; title: string; studentId?: string | null; groupId?: string | null } | null>(null);
  const [hasDisconnected, setHasDisconnected] = useState(false);
  const [disconnectReason, setDisconnectReason] = useState<string | null>(null);
  const [mediaApiStatus, setMediaApiStatus] = useState<MediaApiStatus>('idle');
  const [liveKitErrorCategory, setLiveKitErrorCategory] = useState<LiveKitErrorCategory | null>(null);
  const [connectedBeforeDrop, setConnectedBeforeDrop] = useState<boolean | null>(null);
  // A direct provider removal is terminal for this pupil, as is the durable
  // per-viewer server status even if LiveKit never emits a disconnect event.
  const removedForPupil = session.phase === 'removed' || Boolean(!session.onlineClass?.viewerIsHost
    && (session.onlineClass?.viewerAdmissionState === 'REMOVED'
      || (hasDisconnected && disconnectReason === '4' && user?.role !== 'TEACHER')));
  const [initialMedia, setInitialMedia] = useState<PrejoinChoice>(guestMedia ?? {
    videoDeviceId: null,
    audioDeviceId: null,
    cameraEnabled: false,
    microphoneEnabled: false,
  });

  const lastMediaChoice = useRef(initialMedia);
  // Limit fresh-token recovery. LiveKit handles short interruptions itself;
  // only try a fresh token after an already connected room has exhausted retries.
  const automaticRetries = useRef(0);
  useEffect(() => {
    automaticRetries.current = 0;
  }, [classId]);
  // The retry budget protects against a loop, not against a long lesson: after
  // a minute of stable connection the next outage gets fresh attempts again.
  useEffect(() => {
    if (session.phase !== 'connected') return;
    const timer = window.setTimeout(() => { automaticRetries.current = 0; }, 60000);
    return () => window.clearTimeout(timer);
  }, [session.phase]);
  useEffect(() => {
    if (removedForPupil || !hasDisconnected || !(session.phase === 'disconnected' || (session.phase === 'failed' && automaticRetries.current > 0)) || !connectedBeforeDrop
        || session.onlineClass?.status !== 'LIVE' || automaticRetries.current >= 2
        || ![null, '0', '3', '9', '14', '15'].includes(disconnectReason)) return;
    let attempted = false;
    let timer: number | undefined;
    const pause = () => window.clearTimeout(timer);
    const schedule = () => {
      pause();
      if (attempted || navigator.onLine === false) return;
      timer = window.setTimeout(() => {
        if (attempted || navigator.onLine === false) return;
        attempted = true;
        automaticRetries.current++;
        void session.requestConnection();
      }, 2500 * (automaticRetries.current + 1));
    };
    window.addEventListener('offline', pause);
    window.addEventListener('online', schedule);
    schedule();
    return () => {
      pause();
      window.removeEventListener('offline', pause);
      window.removeEventListener('online', schedule);
    };
  }, [removedForPupil, hasDisconnected, session.phase, session.onlineClass?.status, connectedBeforeDrop, disconnectReason, session.requestConnection]);

  const guestEntry = session.onlineClass ? lessonEntry(session.onlineClass, session.onlineClass.scheduledStartAt, now) : null;
  useEffect(() => {
    if (removedForPupil || !guestAutoJoin.current || !guestEntry?.canJoin || session.phase !== 'ready') return;
    guestAutoJoin.current = false;
    void session.requestConnection();
  }, [removedForPupil, guestEntry?.canJoin, session.phase, session.requestConnection]);

  const resumedOnReload = useRef(false);
  const pupilId = user?.role === 'STUDENT' && !inSchoolApp() ? user.id : null;
  const canResumePupil = session.phase === 'ready' && !removedForPupil
    && session.onlineClass?.status === 'LIVE' && session.onlineClass.viewerAdmissionState === 'ADMITTED'
    && !session.onlineClass.viewerIsHost && Boolean(guestEntry?.canJoin);
  useEffect(() => {
    if (!pupilId || !classId) return;
    if (removedForPupil || terminalRoom || session.onlineClass?.viewerAdmissionState === 'REJECTED') {
      forgetPupilConnection(pupilId, classId);
      return;
    }
    if (!canResumePupil || guestAutoJoin.current || resumedOnReload.current) return;
    if (!consumePupilReload(pupilId, classId)) return;
    resumedOnReload.current = true;
    // The usual connect endpoint must authorize a fresh token. On reload,
    // microphone and camera stay off until the pupil explicitly enables them.
    const muted = { videoDeviceId: null, audioDeviceId: null, cameraEnabled: false, microphoneEnabled: false };
    setInitialMedia(muted);
    lastMediaChoice.current = muted;
    void session.requestConnection();
  }, [pupilId, classId, removedForPupil, terminalRoom, canResumePupil,
    session.onlineClass?.viewerAdmissionState, session.requestConnection]);

  // When the teacher ends the lesson the server closes the room for everyone.
  // A pupil then sees "lesson ended" (not "connection lost") and is taken home.
  const endedForPupil = !removedForPupil && Boolean(hasDisconnected && session.onlineClass?.status === 'ENDED' && !session.onlineClass.viewerIsHost);
  useEffect(() => {
    if (!endedForPupil || !user) return;
    const timer = window.setTimeout(() => navigate('/', { replace: true }), PUPIL_HOME_AFTER_END_MS);
    return () => window.clearTimeout(timer);
  }, [endedForPupil, user, navigate]);

  useEffect(() => {
    if (!removedForPupil) return;
    guestAutoJoin.current = false;
    const timer = window.setTimeout(() => navigate('/', { replace: true }), PUPIL_HOME_AFTER_REMOVAL_MS);
    return () => window.clearTimeout(timer);
  }, [removedForPupil, navigate]);

  if (removedForPupil) {
    return <section className="panel" style={{ maxWidth: 520, margin: '32px auto', padding: 24 }}>
      <h1>{session.onlineClass?.title ?? t('onlineClass.title')}</h1>
      <p role="status">{language === 'DE'
        ? 'Die Lehrkraft hat dich vom Unterricht getrennt. Du kommst gleich zur Startseite.'
        : language === 'UK'
        ? 'Учитель відключив тебе від уроку. Зараз повернемо на головну.'
        : 'Учитель отключил тебя от урока. Сейчас вернём на главную.'}</p>
      <button className="btn" type="button" onClick={() => navigate('/', { replace: true })}>
        {language === 'DE' ? 'Zur Startseite' : language === 'UK' ? 'На головну' : 'На главную'}
      </button>
    </section>;
  }

  // In the base service there is no generated homework: the teacher adds PDFs by hand or skips.
  if (postLessonHomework && service) {
    const done = () => { setPostLessonHomework(null); navigate(-1); };
    const lessonTitle = postLessonHomework.title;
    return <div className="pupil-hw-after-lesson">
      <PupilHomeworkDialog open studentId={postLessonHomework.studentId} groupId={postLessonHomework.groupId}
        heading={language === 'DE' ? 'Hausaufgabe nach dem Unterricht' : language === 'UK' ? 'Домашка після уроку' : 'Домашка после урока'}
        note={language === 'DE' ? `Unterricht „${lessonTitle}“ ist beendet. Füge PDFs hinzu oder überspringe diesen Schritt.` : language === 'UK' ? `Урок «${lessonTitle}» завершено. Додайте PDF або пропустіть цей крок.` : `Урок «${lessonTitle}» завершён. Добавьте PDF или пропустите этот шаг.`}
        cancelLabel={language === 'DE' ? 'Überspringen' : language === 'UK' ? 'Пропустити' : 'Пропустить'}
        onCreated={() => undefined} onClose={done} />
    </div>;
  }

  if (postLessonHomework) {
    return <PostLessonHomeworkDialog classId={postLessonHomework.id} title={postLessonHomework.title}
      language={language} onDone={() => {
        setPostLessonHomework(null);
        navigate(-1);
      }} />;
  }

  if (session.phase === 'loading') {
    return <p>{t('common.loading')}</p>;
  }

  // A forbidden class and a missing one look identical by design.
  if (session.phase === 'denied') {
    return <p role="alert">{t('error.generic')}</p>;
  }

  if (session.phase === 'unavailable') {
    return <p role="alert">{t('onlineClass.unavailable')}</p>;
  }

  const entry = session.onlineClass ? lessonEntry(session.onlineClass, session.onlineClass.scheduledStartAt, now) : null;
  if (session.onlineClass && (session.onlineClass.status === 'ENDED' || session.onlineClass.status === 'CANCELLED'
      || (!session.connection && entry && !entry.canJoin && session.onlineClass.viewerIsHost))) {
    return <section className="panel">
      <h1>{session.onlineClass.title}</h1>
      {endedForPupil && <p role="status">{language === 'DE'
        ? 'Der Unterricht ist beendet.' + (user ? ' Du kommst gleich zur Startseite.' : '')
        : language === 'UK'
        ? 'Урок завершено.' + (user ? ' Зараз повернемо на головну.' : '')
        : 'Урок завершён.' + (user ? ' Сейчас вернём на главную.' : '')}</p>}
      <LessonEntryAction room={session.onlineClass} startsAt={session.onlineClass.scheduledStartAt} language={language} now={now} />
      {session.onlineClass.status === 'ENDED' && session.onlineClass.viewerIsHost && canCreateHomework && !service
        && Boolean(session.onlineClass.studentId || session.onlineClass.groupId) &&
        <PostLessonHomeworkStatus eventId={session.onlineClass.eventId} de={language === 'DE'} room={session.onlineClass} />}
      {session.onlineClass.viewerIsHost && <Link className="btn" to={`/teacher/lessons/${encodeURIComponent(session.onlineClass.eventId)}`}>
        {language === 'DE' ? 'Zum Unterricht' : language === 'UK' ? 'Відкрити картку уроку' : 'Открыть карточку урока'}
      </Link>}
    </section>;
  }

  if (session.connection) {
    return (
      <OnlineClassRoom
        classId={classId!}
        lessonTitle={session.onlineClass?.title}
        currentUserId={user?.id ?? ''}
        eventId={session.onlineClass?.eventId}
        connection={session.connection}
        initialMedia={initialMedia}
        recordingState={session.onlineClass?.recordingState ?? 'INACTIVE'}
        transcriptionState={session.onlineClass?.transcriptionState ?? 'INACTIVE'}
        studentScreenShareEnabled={session.onlineClass?.studentScreenShareEnabled ?? false}
        recordingAvailable={session.onlineClass?.recordingAvailable ?? false}
        transcriptionAvailable={session.onlineClass?.transcriptionAvailable ?? false}
        onStateChanged={() => void session.reload()}
        onConnected={() => {
          if (pupilId && classId) rememberPupilConnection(pupilId, classId);
        }}
        onMediaStateChanged={(choice) => { lastMediaChoice.current = choice; }}
        onMediaError={(category) => {
          setLiveKitErrorCategory(category);
        }}
        onConnectionLost={(reason, everConnected) => {
          setInitialMedia(lastMediaChoice.current);
          setDisconnectReason(reason ?? null);
          setConnectedBeforeDrop(everConnected ?? null);
          setHasDisconnected(true);
          session.transportDisconnected();
          // The room may have closed because the lesson ended: read its status again.
          void session.reload();
          if (session.onlineClass?.viewerIsHost && classId) {
            setMediaApiStatus('checking');
            // Only the teacher may run the server-side probe. No credentials,
            // room URL or access token are returned in this response.
            void onlineClassesApi.mediaDiagnostics(classId)
              .then(({ mediaApiReachable, diagnosticStatus }) =>
                setMediaApiStatus(
                  mediaApiReachable ? 'reachable'
                    : diagnosticStatus === 'AUTH_REJECTED' ? 'authRejected'
                      : 'unreachable'))
              .catch(() => setMediaApiStatus('requestFailed'));
          }
        }}
        onLeave={() => {
          if (pupilId && classId) forgetPupilConnection(pupilId, classId);
          if (inSchoolApp()) clearRecentClassroom();
          session.release();
          navigate(-1);
        }}
        onEndForAll={
          session.onlineClass?.viewerIsHost && classId
            ? () => {
                return onlineClassesApi.end(classId).then(() => {
                  // Trial/teacher-only classrooms have no registered pupil or group.
                  // Closing them must never open the automatic homework workflow.
                  const isRegularLesson = Boolean(session.onlineClass?.studentId || session.onlineClass?.groupId) && canCreateHomework;
                  const title = session.onlineClass?.title || (language === 'DE' ? 'Unterricht' : language === 'UK' ? 'Урок' : 'Урок');
                  if (inSchoolApp()) clearRecentClassroom();
                  session.release();
                  if (isRegularLesson) setPostLessonHomework({ id: classId, title, studentId: session.onlineClass?.studentId, groupId: session.onlineClass?.groupId });
                  else navigate(-1);
                });
              }
            : undefined
        }
      />
    );
  }

  // Unexpected LiveKit transport loss is NOT a click on the Leave button.
  // Keep the same lesson URL and allow requesting a fresh signed room token.
  // A failed retry stays on this screen instead of navigating back.
  if (hasDisconnected || session.phase === 'disconnected') {
    const retry = (withoutDevices: boolean) => {
      if (withoutDevices) {
        const disabled = { videoDeviceId: null, audioDeviceId: null, cameraEnabled: false, microphoneEnabled: false };
        lastMediaChoice.current = disabled;
        setInitialMedia(disabled);
      }
      void session.requestConnection();
    };
    return (
      <div className="online-class-page">
        <h1>{session.onlineClass?.title ?? t('onlineClass.title')}</h1>
        <section className="prejoin online-class-reconnect" aria-labelledby="reconnect-title">
          <div className="prejoin__eyebrow">Mindcrafti Online</div>
          <h2 id="reconnect-title">{t('onlineClass.disconnect.title')}</h2>
          <p>{t('onlineClass.disconnect.hint')}</p>
          {disconnectReason && (
            <p className="online-class-reconnect__code">{t('onlineClass.disconnect.code')}: {disconnectReason}</p>
          )}
          <div className="online-class-reconnect__diagnostics" role="status" aria-live="polite">
            {disconnectReason === '0' && (
              <p>{t('onlineClass.disconnect.unknownReason')}</p>
            )}
            {connectedBeforeDrop !== null && (
              <p>{t('onlineClass.disconnect.initialConnection')}: {
                connectedBeforeDrop
                  ? t('onlineClass.disconnect.initialConnectionYes')
                  : t('onlineClass.disconnect.initialConnectionNo')
              }</p>
            )}
            {liveKitErrorCategory && (
              <p>{t('onlineClass.disconnect.browserError')}: {
                t(`onlineClass.disconnect.error.${liveKitErrorCategory}` as
                  | 'onlineClass.disconnect.error.authorization'
                  | 'onlineClass.disconnect.error.signaling'
                  | 'onlineClass.disconnect.error.network'
                  | 'onlineClass.disconnect.error.devices'
                  | 'onlineClass.disconnect.error.unknown')
              }</p>
            )}
            {session.onlineClass?.viewerIsHost && mediaApiStatus !== 'idle' && (
              <p>{t('onlineClass.disconnect.apiStatus')}: {
                t(`onlineClass.disconnect.api.${mediaApiStatus}` as
                  | 'onlineClass.disconnect.api.checking'
                  | 'onlineClass.disconnect.api.reachable'
                  | 'onlineClass.disconnect.api.authRejected'
                  | 'onlineClass.disconnect.api.unreachable'
                  | 'onlineClass.disconnect.api.requestFailed')
              }</p>
            )}
          </div>
          {session.phase === 'failed' && (
            <p role="alert" className="prejoin__error">
              {session.errorMessage ?? t('onlineClass.status.failed')}
            </p>
          )}
          <div className="online-class-reconnect__actions">
            <button className="prejoin__join" type="button"
              disabled={session.phase === 'requesting'}
              onClick={() => retry(false)}>
              {t('onlineClass.disconnect.retry')}
            </button>
            <button className="prejoin__retry" type="button"
              disabled={session.phase === 'requesting'}
              onClick={() => retry(true)}>
              {t('onlineClass.disconnect.retryWithoutMedia')}
            </button>
            <button className="prejoin__retry" type="button" onClick={() => {
              session.release();
              navigate(-1);
            }}>
              {t('onlineClass.disconnect.back')}
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="online-class-page">
      <h1>{session.onlineClass?.title ?? t('onlineClass.title')}</h1>

      <div role="status" aria-live="polite">
        {(session.phase === 'waiting' || (entry && !entry.canJoin)) && <p>{t('onlineClass.waitingForTeacher')}</p>}
        {session.phase === 'notOpen' && <p>{t('onlineClass.notOpen')}</p>}
        {session.phase === 'failed' && <p>{t('error.generic')}</p>}
      </div>

      {guestAutoJoin.current ? (
        <section className="prejoin">
          <p role="status">{language === 'DE' ? 'Geräte geprüft. Wir warten auf die Lehrkraft.' : language === 'UK' ? 'Пристрої перевірено. Чекаємо на вчителя.' : 'Устройства проверены. Ожидаем преподавателя.'}</p>
          <button type="button" className="prejoin__retry" onClick={() => { guestAutoJoin.current = false; setInitialMedia(previous => ({ ...previous })); }}>
            {language === 'DE' ? 'Geräte erneut prüfen' : language === 'UK' ? 'Перевірити пристрої знову' : 'Проверить устройства снова'}
          </button>
        </section>
      ) : session.phase === 'requesting' || session.phase === 'waiting' ? null : <PrejoinPanel
        joinDisabled={Boolean(entry && !entry.canJoin)}
        onJoin={(choice) => {
          guestAutoJoin.current = false;
          lastMediaChoice.current = choice;
          setInitialMedia(choice);
          void session.requestConnection();
        }}
      />}
    </div>
  );
}
