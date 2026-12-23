import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { RoomContext, VideoTrack } from '@livekit/components-react';
import { Room } from 'livekit-client';
import { I18nProvider } from '../../src/i18n/I18nContext';
import { ScreenShareRequest } from '../../src/features/online-classes/ScreenShareRequest';
import { useSharedScreens } from '../../src/features/online-classes/sharedScreens';
import '../../src/index.css';
import '../../src/online-classes.css';
import '../../src/styles/whiteboard-original-v3.css';

const config = (window as any).pagePhotosConfig as { identity: string; token: string };
// A tablet: the browser has no screen capture.
if (config.identity !== 'teacher') delete (MediaDevices.prototype as any).getDisplayMedia;
localStorage.setItem('language', 'RU');
const room = new Room({ adaptiveStream: true, dynacast: true });
(window as any).room = room;

/** A board to draw on, blue on white, under a red bar. */
function Board() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [bar, setBar] = useState('#ff0000');
  return <>
    <div style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: 200, background: bar }}>
      <button onClick={() => setBar('#00c000')}>Перекрасить</button></div>
    <canvas ref={canvas} width={800} height={400} style={{ position: 'absolute', left: 0, top: 200, background: '#fff', touchAction: 'none' }}
      onPointerMove={event => { if (!event.buttons) return; const context = canvas.current!.getContext('2d')!;
        context.fillStyle = '#0000ff'; context.fillRect(event.nativeEvent.offsetX - 60, event.nativeEvent.offsetY - 60, 120, 120); }} />
  </>;
}

function App() {
  const [ready, setReady] = useState(false);
  const isHost = config.identity === 'teacher';
  const screens = useSharedScreens(isHost);
  useEffect(() => { void room.connect('ws://127.0.0.1:7880', config.token).then(() => setReady(true)); }, []);
  return <div className="online-class-room online-class-room--original-v3 lk-room-container" style={{ background: '#fff' }}>
    <span hidden data-testid="ready">{ready ? 'ready' : 'connecting'}</span>
    <span hidden data-testid="screens">{screens.length}</span>
    {isHost ? screens.map(screen => <VideoTrack key={screen.publication.trackSid} trackRef={screen} style={{ width: 800, height: 600 }} />)
      : <><Board /><ScreenShareRequest classId="photos" currentUserId={config.identity} hostUserId="teacher" /></>}
  </div>;
}
createRoot(document.getElementById('root')!).render(<RoomContext.Provider value={room}><I18nProvider><App /></I18nProvider></RoomContext.Provider>);
