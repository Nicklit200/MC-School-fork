import { useRoomContext } from '@livekit/components-react';
import { RoomEvent, type RemoteParticipant } from 'livekit-client';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n/I18nContext';
import { CONTROL_TOPIC, parseControlEvent, SHARE_REPLY_TOPIC, shareReplyEvent, type ShareReply } from './events';
import { supportsScreenSharing } from './LessonControlBar';
import { PHOTO_IGNORE_ATTRIBUTE, startPagePhotos, supportsPagePhotos } from './pagePhotos';
import { HELP_SCREEN_NAME } from './sharedScreens';
import { useClassEvents } from './useClassEvents';

const ignore = () => {};

/**
 * The pupil's side of "ask to show the screen". Nothing is shared until the
 * pupil presses the button here and then picks a screen in the browser's own
 * dialog. A tablet or phone has no such dialog: there the lesson page sends
 * photos of itself until the pupil stops. The teacher is told how it ended.
 */
export function ScreenShareRequest({ classId, currentUserId, hostUserId }: {
  classId: string;
  currentUserId: string;
  hostUserId: string | null;
}) {
  const { t } = useI18n();
  const room = useRoomContext();
  const { publish } = useClassEvents(classId, SHARE_REPLY_TOPIC, ignore, false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [photosActive, setPhotosActive] = useState(false);
  const stopPhotos = useRef<(() => void) | null>(null);
  const mounted = useRef(true);
  const nativeCapture = supportsScreenSharing();
  const supported = nativeCapture || supportsPagePhotos();

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; stopPhotos.current?.(); };
  }, []);

  const reply = (status: ShareReply) =>
    void publish(shareReplyEvent(classId, status), true, hostUserId ? [hostUserId] : undefined);
  const replyRef = useRef(reply);
  replyRef.current = reply;

  useEffect(() => {
    const listener = (payload: Uint8Array, participant?: RemoteParticipant, _kind?: unknown, topic?: string) => {
      // The server sends this; a packet from another participant is not a request.
      if (topic !== CONTROL_TOPIC || participant) return;
      const event = parseControlEvent(payload, classId);
      if (event?.type !== 'screen-share-request' || event.userId !== currentUserId) return;
      if (stopPhotos.current) { replyRef.current('photos'); return; }
      if (room.localParticipant.isScreenShareEnabled) { replyRef.current('accepted'); return; }
      if (!supportsScreenSharing() && !supportsPagePhotos()) replyRef.current('unsupported');
      setOpen(true);
    };
    room.on(RoomEvent.DataReceived, listener);
    return () => { room.off(RoomEvent.DataReceived, listener); };
  }, [room, classId, currentUserId]);

  if (photosActive) {
    return (
      <div className="screen-share-request screen-share-request--active" role="status" {...{ [PHOTO_IGNORE_ATTRIBUTE]: '' }}>
        <span>{t('onlineClass.shareRequest.photosActive')}</span>
        <button type="button" onClick={() => stopPhotos.current?.()}>{t('onlineClass.shareRequest.stop')}</button>
      </div>
    );
  }
  if (!open) return null;

  const share = async () => {
    setBusy(true);
    try {
      if (nativeCapture) {
        await room.localParticipant.setScreenShareEnabled(true, { audio: false, selfBrowserSurface: 'include' },
          { name: HELP_SCREEN_NAME });
        reply('accepted');
      } else {
        const page = document.querySelector<HTMLElement>('.online-class-room');
        if (!page) throw new Error('No lesson page');
        const stop = await startPagePhotos(room, page, () => {
          stopPhotos.current = null;
          setPhotosActive(false);
          replyRef.current('stopped');
        });
        // The lesson was left while the first photo was being taken.
        if (!mounted.current) { stop(); return; }
        stopPhotos.current = stop;
        setPhotosActive(true);
        reply('photos');
      }
    } catch (error) {
      // Closing the browser's picker is the pupil's "no", not a fault.
      reply((error as Error)?.name === 'NotAllowedError' ? 'declined' : 'failed');
    } finally {
      setBusy(false);
      setOpen(false);
    }
  };

  return (
    <div className="screen-share-request" {...{ [PHOTO_IGNORE_ATTRIBUTE]: '' }} role="alertdialog" aria-labelledby="screen-share-request-title"
      aria-describedby="screen-share-request-text">
      <strong id="screen-share-request-title">{t('onlineClass.shareRequest.title')}</strong>
      <p id="screen-share-request-text">
        {t(nativeCapture ? 'onlineClass.shareRequest.text'
          : supported ? 'onlineClass.shareRequest.photosText' : 'onlineClass.shareRequest.unsupportedText')}
      </p>
      <div className="screen-share-request__actions">
        {supported ? <>
          <button type="button" disabled={busy} onClick={() => { reply('declined'); setOpen(false); }}>
            {t('onlineClass.shareRequest.decline')}
          </button>
          <button type="button" className="screen-share-request__accept" disabled={busy} onClick={() => void share()}>
            {t('onlineClass.shareRequest.accept')}
          </button>
        </> : <button type="button" onClick={() => setOpen(false)}>{t('onlineClass.shareRequest.close')}</button>}
      </div>
    </div>
  );
}
