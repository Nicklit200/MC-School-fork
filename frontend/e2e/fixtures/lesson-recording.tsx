import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { RoomAudioRenderer, RoomContext } from '@livekit/components-react';
import { Room } from 'livekit-client';
import { I18nProvider } from '../../src/i18n/I18nContext';
import { LessonRecordingBar } from '../../src/features/online-classes/recording/LessonRecordingBar';
import { RecordingUploads } from '../../src/features/online-classes/recording/RecordingUploads';
import '../../src/index.css';
import '../../src/online-classes.css';

const config = (window as any).lessonConfig as { identity: string; token: string; camera: boolean };
localStorage.setItem('language', 'RU');
const room = new Room({ adaptiveStream: true, dynacast: true });
(window as any).room = room;
const isHost = config.identity === 'teacher';
const nothing = () => {};

/** A sheet whose colour the test changes, with a formula to read afterwards. */
function Board() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const paint = (color: string) => {
    const pen = canvas.current!.getContext('2d')!;
    pen.fillStyle = color; pen.fillRect(0, 0, 1000, 700);
    pen.fillStyle = '#000'; pen.font = '28px serif'; pen.fillText('f(x) = 2x³ − 4x² + ½x − 7,  x₁ = −3', 40, 60);
  };
  useEffect(() => { (window as any).paint = paint; paint('#ff0000'); }, []);
  return <div className="online-class-room__main" style={{ position: 'relative', width: 1000, height: 700 }}>
    <div className="whiteboard__stage" style={{ width: 1000, height: 700 }}><canvas ref={canvas} width={1000} height={700} /></div></div>;
}

function App() {
  const [ready, setReady] = useState(false);
  useEffect(() => { void (async () => {
    await room.connect('ws://127.0.0.1:7880', config.token);
    await room.localParticipant.setMicrophoneEnabled(true);
    if (config.camera) await room.localParticipant.setCameraEnabled(true);
    setReady(true);
  })(); }, []);
  return <div style={{ background: '#fff' }}>
    <span hidden data-testid="ready">{ready ? 'ready' : 'connecting'}</span>
    {ready && <LessonRecordingBar classId="lesson" ownerId={config.identity} isHost={isHost} recordingActive={false} onAvailable={nothing} />}
    {isHost && <RecordingUploads ownerId="teacher" />}
    <Board /><RoomAudioRenderer />
  </div>;
}
createRoot(document.getElementById('root')!).render(<RoomContext.Provider value={room}><I18nProvider><App /></I18nProvider></RoomContext.Provider>);
