import { useCallback, useEffect, useState } from 'react';
import { onlineClassesApi, type ClassParticipant } from '../../api/onlineClasses';
import { useI18n } from '../../i18n/I18nContext';

/**
 * Roster with host-only moderation.
 *
 * <p>Students see the list — names, roles, mic/camera and connection state — but
 * never the moderation controls. The server enforces this independently; hiding
 * the buttons is presentation, not security.
 */
export function ParticipantListPanel({
  classId,
  isHost,
  raisedHands,
  pollIntervalMs = 5000,
}: {
  classId: string;
  isHost: boolean;
  raisedHands?: ReadonlySet<string>;
  pollIntervalMs?: number;
}) {
  const { t } = useI18n();
  const [participants, setParticipants] = useState<ClassParticipant[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionFailed, setActionFailed] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setParticipants(await onlineClassesApi.listParticipants(classId));
    } catch {
      // Keep the last good roster rather than blanking it.
    }
  }, [classId]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), pollIntervalMs);
    return () => window.clearInterval(timer);
  }, [refresh, pollIntervalMs]);

  const act = async (userId: string, action: () => Promise<unknown>) => {
    if (busyId) return;
    setBusyId(userId);
    setActionFailed(false);
    try {
      await action();
    } catch {
      setActionFailed(true);
    } finally {
      setBusyId(null);
      await refresh();
    }
  };

  return (
    <section className="participants" aria-labelledby="participants-title">
      <h3 id="participants-title">{t('onlineClass.participants')}</h3>

      {actionFailed && <p role="alert">{t('onlineClass.participantActionFailed')}</p>}
      <ul>
        {participants
          .filter((participant) => participant.admissionState !== 'REMOVED')
          .map((participant) => (
            <li key={participant.userId}>
              <span className="participants__name">{participant.displayName}</span>
              <span className="participants__role">
                {participant.classRole === 'HOST'
                  ? t('onlineClass.role.host')
                  : t('onlineClass.role.student')}
              </span>

              {raisedHands?.has(participant.userId) && (
                <span role="img" aria-label={t('onlineClass.handRaised')}>
                  ✋
                </span>
              )}
              {!participant.microphoneEnabled && (!isHost || participant.classRole === 'HOST') && (
                <span aria-label={t('onlineClass.mute')} title={t('onlineClass.mute')}>
                  🔇
                </span>
              )}
              {!participant.connected && <span className="participants__offline">•</span>}

              {isHost && participant.classRole !== 'HOST' && (
                <>
                  {/* One control per pupil; restoring permission never force-enables a device. */}
                  <button
                    type="button"
                    onClick={() =>
                      void act(participant.userId, async () => {
                        if (participant.microphoneEnabled) {
                          await onlineClassesApi.muteParticipant(classId, participant.userId);
                        } else {
                          await onlineClassesApi.setParticipantMicrophonePermission(classId, participant.userId, true);
                          await onlineClassesApi.requestUnmute(classId, participant.userId);
                        }
                      })
                    }
                    disabled={busyId !== null}
                    aria-label={`${t(participant.microphoneEnabled ? 'onlineClass.mute' : 'onlineClass.allowMicrophone')} ${participant.displayName}`}
                    title={t(participant.microphoneEnabled ? 'onlineClass.mute' : 'onlineClass.allowMicrophone')}
                  >
                    <span aria-hidden="true">{participant.microphoneEnabled ? '🎙' : '🔇'}</span>{' '}
                    {t(participant.microphoneEnabled ? 'onlineClass.mute' : 'onlineClass.allowMicrophone')}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void act(participant.userId, () =>
                        onlineClassesApi.removeParticipant(classId, participant.userId),
                      )
                    }
                    disabled={busyId !== null}
                    aria-label={`${t('onlineClass.removeParticipant')} ${participant.displayName}`}
                  >
                    {t('onlineClass.removeParticipant')}
                  </button>
                </>
              )}
            </li>
          ))}
      </ul>

      {/* Rarely needed: kept at the end, out of the way of the list. */}
      {isHost && (
        <button
          type="button"
          className="participants__mute-all"
          onClick={() => void act('all', () => onlineClassesApi.muteAllStudents(classId))}
          disabled={busyId !== null}
        >
          {t('onlineClass.muteAll')}
        </button>
      )}
    </section>
  );
}
