import { RoomContext } from '@livekit/components-react';
import Konva from 'konva';
import { Room } from 'livekit-client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { BOARD_LAB_CLASS_ID, installBoardLabBackend } from '../../features/online-classes/boardLabBackend';
import {
  BoardPreviewContext, canPreviewBoard, lessonBoardPreview, setLessonBoardPreview,
} from '../../features/online-classes/boardPreview';
import { DocumentWhiteboardPanel } from '../../features/online-classes/DocumentWhiteboardPanel';
import { inkProbe } from '../../features/online-classes/ink/inkProbe';
import { openPdf, type PdfDoc } from '../../features/online-classes/pdfDocument';
import { InkHud } from './InkHud';
import { type DrawStage, InkMeter } from './inkMeter';
import { InkRecorder } from './inkRecording';
import { seedPayloads } from './inkSeed';
import './board-lab.css';

const A4_ASPECT = 1 / Math.SQRT2;
const HUD_KEY = 'mc.board.labInstruments';

function hudPreference(): boolean {
  try { return localStorage.getItem(HUD_KEY) === '1'; } catch { return false; }
}

/** A generated worksheet, so the sandbox works without uploading anything. */
export function gridWorksheet(pageCount = 3): PdfDoc {
  return {
    pageCount,
    destroy: () => {},
    renderPage: async (index, width) => {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(width / A4_ASPECT * ratio);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const w = canvas.width, h = canvas.height, cell = w / 32;
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#d6e4f0'; ctx.lineWidth = Math.max(1, ratio * 0.6);
        for (let x = cell; x < w; x += cell) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
        for (let y = cell; y < h; y += cell) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
        ctx.fillStyle = '#1f2933';
        ctx.font = `600 ${cell * 1.1}px system-ui, sans-serif`;
        ctx.fillText(`Тест доски · страница ${index + 1}`, cell * 2, cell * 2.5);
        ctx.font = `${cell * 0.9}px system-ui, sans-serif`;
        ['1)  3/4 + 2/3 =', '2)  4,8 : 0,6 =', '3)  Сравни: 0,09   1/2   0,63', '4)  Мелкий текст для проверки приближения:'].forEach(
          (line, row) => ctx.fillText(line, cell * 2, cell * (5 + row * 3)));
        ctx.font = `${cell * 0.35}px system-ui, sans-serif`;
        ctx.fillText('Kleine Schrift: 1,35 = 135/100 = 27/20 = 1 7/20', cell * 2, cell * 16.5);
      }
      return { canvas, aspect: A4_ASPECT };
    },
  };
}

/**
 * The real lesson board without a lesson: same toolbar, pen, eraser and pinch
 * zoom, answered by an in-memory backend. Nothing is saved and nobody joins.
 */
export function BoardLabPage() {
  const { user } = useAuth();
  const owner = canPreviewBoard(user?.id);
  const allowed = user?.role === 'ADMIN' || owner;
  const room = useMemo(() => new Room(), []);
  const [session, setSession] = useState(0);
  const [ready, setReady] = useState(false);
  const [document, setDocument] = useState<PdfDoc | null>(() => gridWorksheet());
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(true);
  const [inLessons, setInLessons] = useState(() => lessonBoardPreview(user?.id));
  const [hud, setHud] = useState(hudPreference);
  const boardArea = useRef<HTMLElement | null>(null);
  const uninstallBackend = useRef<(() => void) | null>(null);
  const lab = useMemo(() => {
    const root = () => boardArea.current;
    return {
      root,
      meter: new InkMeter({ root, stages: () => Konva.stages as unknown as DrawStage[] }),
      recorder: new InkRecorder({ root }),
    };
  }, []);

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    // Installed before the board mounts, removed when leaving the sandbox.
    uninstallBackend.current = installBoardLabBackend(userId);
    setReady(true);
    return () => { setReady(false); uninstallBackend.current?.(); uninstallBackend.current = null; };
  }, [userId]);

  useEffect(() => () => { void room.disconnect(); }, [room]);

  useEffect(() => {
    if (!allowed) return;
    lab.meter.start();
    inkProbe.sink = lab.meter;
    return () => { inkProbe.sink = null; lab.meter.stop(); lab.recorder.stop(); };
  }, [allowed, lab]);

  if (!user) return null;
  if (!allowed) return <div className="board-lab__denied">
    <p>Тест доски доступен только владельцу школы.</p><Link to="/">На главную</Link>
  </div>;

  /** A fresh board on a fresh backend; `lines` fills its first page with generated handwriting. */
  const restart = (lines = 0) => {
    // Swapped here and not in an effect: the new board's effects run before
    // this page's, so its first requests would go out to the real server.
    uninstallBackend.current?.();
    uninstallBackend.current = installBoardLabBackend(user.id, BOARD_LAB_CLASS_ID, lines ? { 0: seedPayloads(lines) } : undefined);
    setSession(value => value + 1);
  };
  const toggleHud = () => {
    try { if (hud) localStorage.removeItem(HUD_KEY); else localStorage.setItem(HUD_KEY, '1'); } catch { /* private mode: not remembered */ }
    setHud(!hud);
  };

  const loadPdf = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    try {
      const next = await openPdf(await file.arrayBuffer());
      document?.destroy();
      setDocument(next); setFileName(file.name); restart();
    } catch {
      setError('Не удалось открыть этот PDF.');
    }
  };

  return <div className="board-lab">
    <header className="board-lab__bar">
      <Link className="board-lab__back" to="/">← Назад</Link>
      <strong className="board-lab__title">Тест доски</strong>
      <span className="board-lab__note">Не урок: никто не подключается, ничего не сохраняется.</span>
      <div className="board-lab__actions">
        <button type="button" className="btn btn--ghost" onClick={() => {
          document?.destroy(); setDocument(gridWorksheet()); setFileName(null); restart();
        }}>Лист в клетку</button>
        <label className="btn btn--ghost board-lab__file">
          {fileName ? `PDF: ${fileName}` : 'Загрузить PDF'}
          <input type="file" accept="application/pdf" onChange={event => {
            void loadPdf(event.target.files?.[0]); event.target.value = '';
          }} />
        </label>
        <button type="button" className="btn btn--ghost" onClick={() => restart()}>Очистить</button>
        <button type="button" className={`btn btn--ghost${hud ? ' board-lab__toggle--on' : ''}`} aria-pressed={hud} onClick={toggleHud}>Приборы</button>
        <label className="board-lab__switch">
          <input type="checkbox" checked={preview} onChange={event => setPreview(event.target.checked)} />
          Новая доска
        </label>
        {owner && <label className="board-lab__switch">
          <input type="checkbox" checked={inLessons} onChange={event => {
            setLessonBoardPreview(event.target.checked); setInLessons(event.target.checked);
          }} />
          Новая доска на моих уроках
        </label>}
      </div>
      {error && <span className="board-lab__error" role="alert">{error}</span>}
    </header>
    {hud && <InkHud meter={lab.meter} recorder={lab.recorder} board={lab.root} onFill={restart} />}
    <main ref={boardArea} className="board-lab__board online-class-room__main">
      {ready && <BoardPreviewContext.Provider value={preview}>
        <RoomContext.Provider value={room}>
          <div className="online-class-room__board">
            <DocumentWhiteboardPanel key={session} sharedDocument={document}
              classId={BOARD_LAB_CLASS_ID} actorId={user.id} isHost targetId="board-1"
              canAnnotate active />
          </div>
        </RoomContext.Provider>
      </BoardPreviewContext.Provider>}
    </main>
  </div>;
}
