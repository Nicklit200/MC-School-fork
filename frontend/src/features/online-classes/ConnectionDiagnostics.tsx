import { useRoomContext } from '@livekit/components-react';
import { RoomEvent, Track, type ConnectionQuality, type Participant, type LocalTrackPublication, type TrackPublication } from 'livekit-client';
import { useEffect } from 'react';
import { recordConnectionDiagnostic } from './connectionDiagnostics';

/** Track only the local participant's network quality and camera state. */
export function ConnectionDiagnostics({ classId, userId, token }: { classId: string; userId: string; token: string | null }) {
  const room = useRoomContext();
  useEffect(() => {
    if (!room || !token || !userId) return;
    const report = (category: string) => recordConnectionDiagnostic(classId, userId, token, category);
    let degraded = false;
    const quality = (value: ConnectionQuality, participant: Participant) => {
      if (participant !== room.localParticipant) return;
      const state = String(value).toLowerCase();
      if (state === 'poor' || state === 'lost') {
        degraded = true;
        report(state === 'lost' ? 'QUALITY_LOST' : 'QUALITY_POOR');
      } else if (degraded && (state === 'good' || state === 'excellent')) {
        degraded = false;
        report('QUALITY_RECOVERED');
      }
    };
    const reconnecting = () => report('RECONNECTING');
    const signal = () => report('SIGNAL_RECONNECTING');
    const reconnected = () => report('RECONNECTED');
    const published = (track: LocalTrackPublication) => { if (track.source === Track.Source.Camera) report('CAMERA_PUBLISHED'); };
    const unpublished = (track: LocalTrackPublication) => { if (track.source === Track.Source.Camera) report('CAMERA_UNPUBLISHED'); };
    const muted = (track: TrackPublication, participant: Participant) => {
      if (participant === room.localParticipant && track.source === Track.Source.Camera) report('CAMERA_MUTED');
    };
    const unmuted = (track: TrackPublication, participant: Participant) => {
      if (participant === room.localParticipant && track.source === Track.Source.Camera) report('CAMERA_UNMUTED');
    };
    room.on(RoomEvent.ConnectionQualityChanged, quality);
    room.on(RoomEvent.Reconnecting, reconnecting);
    room.on(RoomEvent.SignalReconnecting, signal);
    room.on(RoomEvent.Reconnected, reconnected);
    room.on(RoomEvent.LocalTrackPublished, published);
    room.on(RoomEvent.LocalTrackUnpublished, unpublished);
    room.on(RoomEvent.TrackMuted, muted);
    room.on(RoomEvent.TrackUnmuted, unmuted);
    return () => {
      room.off(RoomEvent.ConnectionQualityChanged, quality);
      room.off(RoomEvent.Reconnecting, reconnecting);
      room.off(RoomEvent.SignalReconnecting, signal);
      room.off(RoomEvent.Reconnected, reconnected);
      room.off(RoomEvent.LocalTrackPublished, published);
      room.off(RoomEvent.LocalTrackUnpublished, unpublished);
      room.off(RoomEvent.TrackMuted, muted);
      room.off(RoomEvent.TrackUnmuted, unmuted);
    };
  }, [room, classId, userId, token]);
  return null;
}
