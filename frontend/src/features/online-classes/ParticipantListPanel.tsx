import { useCallback, useEffect, useState } from 'react';
import { onlineClassesApi, type ClassParticipant } from '../../api/onlineClasses';
import { useI18n } from '../../i18n/I18nContext';
import type { ShareReply } from './events';
import { canPreviewBoard } from './boardPreview';
import { useProductMode } from '../../product/productMode';

/** How far a request to show the screen has got, per pupil. */
export type ShareRequestStatus = 'requested' | ShareReply;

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
  currentUserId,
  raisedHands,
  shareStatus,
  onShareRequested,
  pollIntervalMs = 5000,
}: {
  classId: string;
  isHost: boolean;
  currentUserId?: string;
  raisedHands?: ReadonlySet<string>;
  shareStatus?: Readonly<Record<string, ShareRequestStatus>>;
  onShareRequested?: (userId: string) => void;
  pollIntervalMs?: number;
}) {
  const { t } = useI18n();
  // Every teacher of the service for independent teachers has the owner's lesson room.
  const service = useProductMode() === 'STUNDO';
  const fullVersion = service || canPreviewBoard(currentUserId);
  const ownerDisconnectOnly = isHost && fullVersion;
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

  const act = async (userId: string, action: () => Promise<unknown>, reportFailure = ownerDisconnectOnly) => {
    if (busyId) return;
    setBusyId(userId);
    setActionFailed(false);
    try {
      await action();
    } catch (error) {
      if (!reportFailure) throw error;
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
              {!participant.microphoneEnabled && (
                <span aria-label={t('onlineClass.mute')} title={t('onlineClass.mute')}>
                  🔇
                </span>
              )}
              {!participant.connected && <span className="participants__offline">•</span>}

              {isHost && participant.classRole !== 'HOST' && (
                <>
                  {!ownerDisconnectOnly && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          void act(participant.userId, () =>
                            onlineClassesApi.muteParticipant(classId, participant.userId),
                          )
                        }
                        disabled={busyId !== null}
                        aria-label={`${t('onlineClass.mute')} ${participant.displayName}`}
                      >
                        {t('onlineClass.mute')}
                      </button>
    
                      {/* A request, not a command: browsers need local consent. */}
                      <button
                        type="button"
                        onClick={() =>
                          void act(participant.userId, () =>
                            onlineClassesApi.requestUnmute(classId, participant.userId),
                          )
                        }
                        disabled={busyId !== null}
                        aria-label={`${t('onlineClass.askUnmute')} ${participant.displayName}`}
                      >
                        {t('onlineClass.askUnmute')}
                      </button>
                    </>
                  )}

                  {/* A request too: the pupil accepts it and picks the screen. */}
                  {fullVersion && <button
                    type="button"
                    onClick={() =>
                      void act(participant.userId, async () => {
                        await onlineClassesApi.requestScreenShare(classId, participant.userId);
                        onShareRequested?.(participant.userId);
                      }, true)
                    }
                    disabled={busyId !== null}
                    aria-label={`${t('onlineClass.askScreenShare')} ${participant.displayName}`}
                  >
                    {t('onlineClass.askScreenShare')}
                  </button>}

                  <button
                    type="button"
                    onClick={() =>
                      void act(participant.userId, () =>
                        onlineClassesApi.removeParticipant(classId, participant.userId),
                      )
                    }
                    disabled={busyId !== null}
                    aria-label={`${t(ownerDisconnectOnly ? 'onlineClass.disconnectParticipant' : 'onlineClass.removeParticipant')} ${participant.displayName}`}
                    title={ownerDisconnectOnly ? t('onlineClass.disconnectParticipantHint') : undefined}
                  >
                    {t(ownerDisconnectOnly ? 'onlineClass.disconnectParticipant' : 'onlineClass.removeParticipant')}
                  </button>
                  {shareStatus?.[participant.userId] && !['accepted', 'stopped'].includes(shareStatus[participant.userId]) && (
                    <span role="status" className="participants__share-status">
                      {t(`onlineClass.shareStatus.${shareStatus[participant.userId] as Exclude<ShareRequestStatus, 'accepted' | 'stopped'>}`)}
                    </span>
                  )}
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
