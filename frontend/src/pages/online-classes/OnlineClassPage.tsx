import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { onlineClassesApi } from '../../api/onlineClasses';
import { OnlineClassRoom } from '../../features/online-classes/OnlineClassRoom';
import { PostLessonHomeworkDialog } from '../../features/online-classes/PostLessonHomeworkDialog';
import { PrejoinPanel, type PrejoinChoice } from '../../features/online-classes/PrejoinPanel';
import { useClassSession } from '../../features/online-classes/useClassSession';
import { LessonEntryAction } from '../../features/online-classes/LessonEntryAction';
import { lessonEntry } from '../../features/online-classes/lessonEntry';
import { useLessonEntryClock } from '../../features/online-classes/useLessonEntryClock';
import type { LiveKitErrorCategory } from '../../features/online-classes/livekitDiagnostics';

/**
 * Prejoin, then the room. Server-side authorization still governs everything;
 * this only decides what to show.
 */

/** A server-side API probe is not a browser WebSocket/ICE connection test. */
type MediaApiStatus = 'idle' | 'checking' | 'reachable' | 'authRejected' | 'unreachable' | 'requestFailed';

export function OnlineClassPage() {
  const { classId } = useParams<{ classId: string }>();
  const { t, language } = useI18n();
  const { user } = useAuth();
  const canCreateHomework = user?.role === 'TEACHER';
  const navigate = useNavigate();
  const location = useLocation();
  const guestState = location.state as { trialMedia?: PrejoinChoice; trialClassId?: string } | null;
  const guestMedia = guestState?.trialClassId === classId ? guestState?.trialMedia : undefined;
  const guestAutoJoin = useRef(Boolean(guestMedia));
  const session = useClassSession(classId);
  const now = useLessonEntryClock(session.onlineClass?.serverNow);
  const [postLessonHomework, setPostLessonHomework] = useState<{ id: string; title: string } | null>(null);
  const [closedLesson, setClosedLesson] = useState<{ id: string; title: string } | null>(null);
  const [archiveStatus, setArchiveStatus] = useState<'saving' | 'saved' | 'failed'>('saving');
  const currentClassId = useRef(classId);
  currentClassId.current = classId;
  const [hasDisconnected, setHasDisconnected] = useState(false);
  const [disconnectReason, setDisconnectReason] = useState<string | null>(null);
  const [mediaApiStatus, setMediaApiStatus] = useState<MediaApiStatus>('idle');
  const [liveKitErrorCategory, setLiveKitErrorCategory] = useState<LiveKitErrorCategory | null>(null);
  const [connectedBeforeDrop, setConnectedBeforeDrop] = useState<boolean | null>(null);
  const [initialMedia, setInitialMedia] = useState<PrejoinChoice>(guestMedia ?? {
    videoDeviceId: null,
    audioDeviceId: null,
    cameraEnabled: false,
    microphoneEnabled: false,
  });

  const guestEntry = session.onlineClass ? lessonEntry(session.onlineClass, session.onlineClass.scheduledStartAt, now) : null;
  useEffect(() => {
    if (!guestAutoJoin.current || !guestEntry?.canJoin || session.phase !== 'ready') return;
    guestAutoJoin.current = false;
    void session.requestConnection();
  }, [guestEntry?.canJoin, session.phase, session.requestConnection]);

  if (postLessonHomework) {
    return <PostLessonHomeworkDialog classId={postLessonHomework.id} title={postLessonHomework.title}
      archiveStatus={archiveStatus} language={language} onDone={() => {
        setPostLessonHomework(null);
        navigate(-1);
      }} />;
  }

  if (closedLesson && closedLesson.id === classId) {
    return <section className="panel">
      <h1>{closedLesson.title}</h1>
      <p role="status">{language === 'DE' ? 'Unterricht beendet.' : 'Урок завершён.'}</p>
      {archiveStatus !== 'saved' && <p role={archiveStatus === 'failed' ? 'alert' : 'status'}>
        {archiveStatus === 'saving'
          ? (language === 'DE' ? 'PDF-Export läuft noch. Bitte diese Seite geöffnet lassen.' : 'Сохранение досок ещё выполняется. Оставьте страницу открытой.')
          : (language === 'DE' ? 'Der Export wurde nicht bestätigt. Bereits gespeicherte Daten bleiben erhalten; bitte die Unterrichtsdokumente prüfen.' : 'Экспорт не подтверждён. Уже сохранённые данные остались на сервере. Проверьте документы урока.')}
      </p>}
      <button type="button" className="btn" onClick={() => navigate(-1)}>{language === 'DE' ? 'Zurück' : 'Назад'}</button>
    </section>;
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
      <LessonEntryAction room={session.onlineClass} startsAt={session.onlineClass.scheduledStartAt} language={language} now={now} />
      {session.onlineClass.viewerIsHost && <Link className="btn" to={`/teacher/lessons/${encodeURIComponent(session.onlineClass.eventId)}`}>
        {language === 'DE' ? 'Zum Unterricht' : 'Открыть карточку урока'}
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
        onMediaError={(category) => {
          setLiveKitErrorCategory(category);
        }}
        onConnectionLost={(reason, everConnected) => {
          setDisconnectReason(reason ?? null);
          setConnectedBeforeDrop(everConnected ?? null);
          setHasDisconnected(true);
          session.transportDisconnected();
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
          session.release();
          navigate(-1);
        }}
        onEndForAll={
          session.onlineClass?.viewerIsHost && classId
            ? (archive: Promise<boolean>) => {
                return onlineClassesApi.end(classId).then(() => {
                  if (currentClassId.current !== classId) return;
                  setArchiveStatus('saving');
                  void archive.then(saved => {
                    if (currentClassId.current === classId) setArchiveStatus(saved ? 'saved' : 'failed');
                  }, () => {
                    if (currentClassId.current === classId) setArchiveStatus('failed');
                  });
                  // Trial/teacher-only classrooms have no registered pupil or group.
                  // Closing them must never open the automatic homework workflow.
                  const isRegularLesson = Boolean(session.onlineClass?.studentId || session.onlineClass?.groupId) && canCreateHomework;
                  const title = session.onlineClass?.title || (language === 'DE' ? 'Unterricht' : 'Урок');
                  session.release();
                  if (isRegularLesson) setPostLessonHomework({ id: classId, title });
                  else setClosedLesson({ id: classId, title });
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
        setInitialMedia({
          videoDeviceId: null,
          audioDeviceId: null,
          cameraEnabled: false,
          microphoneEnabled: false,
        });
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
          <p role="status">{language === 'DE' ? 'Geräte geprüft. Wir warten auf die Lehrkraft.' : 'Устройства проверены. Ожидаем преподавателя.'}</p>
          <button type="button" className="prejoin__retry" onClick={() => { guestAutoJoin.current = false; setInitialMedia(previous => ({ ...previous })); }}>
            {language === 'DE' ? 'Geräte erneut prüfen' : 'Проверить устройства снова'}
          </button>
        </section>
      ) : session.phase === 'requesting' || session.phase === 'waiting' ? null : <PrejoinPanel
        joinDisabled={Boolean(entry && !entry.canJoin)}
        onJoin={(choice) => {
          guestAutoJoin.current = false;
          setInitialMedia(choice);
          void session.requestConnection();
        }}
      />}
    </div>
  );
}
