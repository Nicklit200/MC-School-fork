import { MediaDeviceMenu, TrackToggle, useLocalParticipantPermissions, usePersistentUserChoices } from '@livekit/components-react';
import { Track } from 'livekit-client';
import { useCallback, useEffect, useState } from 'react';

export interface LessonControlLabels {
  microphone: string;
  camera: string;
  shareScreen: string;
  stopScreenShare: string;
}

export const LESSON_CONTROL_LABELS: Record<'RU' | 'DE' | 'UK', LessonControlLabels> = {
  RU: { microphone: 'Микрофон', camera: 'Камера', shareScreen: 'Показать экран', stopScreenShare: 'Остановить показ' },
  DE: { microphone: 'Mikrofon', camera: 'Kamera', shareScreen: 'Bildschirm teilen', stopScreenShare: 'Teilen beenden' },
  UK: { microphone: 'Мікрофон', camera: 'Камера', shareScreen: 'Показати екран', stopScreenShare: 'Зупинити показ' },
};

export const supportsScreenSharing = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia;

// LiveKit numbers the sources a participant may publish like this.
const SOURCE_NUMBER: Partial<Record<Track.Source, number>> = {
  [Track.Source.Camera]: 1,
  [Track.Source.Microphone]: 2,
  [Track.Source.ScreenShare]: 3,
};

// On a tablet the bottom row also holds chat, transcription and the sound
// note, so the three media buttons keep their icons and drop the words.
const NARROW = '(max-width: 760px)';
const NARROW_OR_TABLET = '(max-width: 760px), (pointer: coarse) and (max-width: 1599px)';

function useNarrowScreen(query: string): boolean {
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches);
  useEffect(() => {
    const media = window.matchMedia?.(query);
    if (!media) return;
    const update = () => setNarrow(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);
  return narrow;
}

/**
 * The lesson's microphone, camera and screen buttons. It is LiveKit's own
 * control bar (same parts, same class names, same saved choices) with the
 * labels in the lesson's language: LiveKit's prefab has them fixed in English.
 */
export function LessonControlBar({ labels, iconsOnTablet = false }: { labels: LessonControlLabels; iconsOnTablet?: boolean }) {
  const permissions = useLocalParticipantPermissions();
  const narrow = useNarrowScreen(iconsOnTablet ? NARROW_OR_TABLET : NARROW);
  const [sharing, setSharing] = useState(false);
  const { saveAudioInputEnabled, saveVideoInputEnabled, saveAudioInputDeviceId, saveVideoInputDeviceId } =
    usePersistentUserChoices({ preventSave: false });
  const microphoneChanged = useCallback(
    (enabled: boolean, byUser: boolean) => { if (byUser) saveAudioInputEnabled(enabled); },
    [saveAudioInputEnabled],
  );
  const cameraChanged = useCallback(
    (enabled: boolean, byUser: boolean) => { if (byUser) saveVideoInputEnabled(enabled); },
    [saveVideoInputEnabled],
  );
  const allowed = (source: Track.Source) => !!permissions && permissions.canPublish
    && (permissions.canPublishSources.length === 0 || permissions.canPublishSources.includes(SOURCE_NUMBER[source] ?? 0));
  const text = (label: string) => (narrow ? null : label);
  return (
    <div className={narrow ? 'lk-control-bar lk-control-bar--icons' : 'lk-control-bar'}>
      {allowed(Track.Source.Microphone) && (
        <div className="lk-button-group">
          <TrackToggle source={Track.Source.Microphone} showIcon onChange={microphoneChanged} aria-label={labels.microphone}>
            {text(labels.microphone)}
          </TrackToggle>
          <div className="lk-button-group-menu">
            <MediaDeviceMenu kind="audioinput" onActiveDeviceChange={(_kind, deviceId) => saveAudioInputDeviceId(deviceId ?? 'default')} />
          </div>
        </div>
      )}
      {allowed(Track.Source.Camera) && (
        <div className="lk-button-group">
          <TrackToggle source={Track.Source.Camera} showIcon onChange={cameraChanged} aria-label={labels.camera}>
            {text(labels.camera)}
          </TrackToggle>
          <div className="lk-button-group-menu">
            <MediaDeviceMenu kind="videoinput" onActiveDeviceChange={(_kind, deviceId) => saveVideoInputDeviceId(deviceId ?? 'default')} />
          </div>
        </div>
      )}
      {allowed(Track.Source.ScreenShare) && supportsScreenSharing() && (
        <TrackToggle
          source={Track.Source.ScreenShare}
          captureOptions={{ audio: true, selfBrowserSurface: 'include' }}
          showIcon
          onChange={setSharing}
          aria-label={sharing ? labels.stopScreenShare : labels.shareScreen}
        >
          {text(sharing ? labels.stopScreenShare : labels.shareScreen)}
        </TrackToggle>
      )}
    </div>
  );
}
