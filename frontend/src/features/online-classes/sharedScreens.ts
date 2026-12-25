import { useTracks, type TrackReference } from '@livekit/components-react';
import { Track } from 'livekit-client';

/** Track name of a screen a pupil shows because the teacher asked, to get help. */
export const HELP_SCREEN_NAME = 'mc-help-screen';

/**
 * Screens to show in this browser. A pupil's help screen is for the teacher:
 * it must not take over the board of classmates, nor of the pupil, who would
 * see their own page inside itself.
 */
export function useSharedScreens(isHost: boolean): TrackReference[] {
  const tracks = useTracks([{ source: Track.Source.ScreenShare, withPlaceholder: false }], { onlySubscribed: false });
  return tracks.filter((track): track is TrackReference => !!track.publication && (
     isHost || track.publication.trackName !== HELP_SCREEN_NAME));
}
