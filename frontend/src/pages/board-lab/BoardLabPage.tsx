import { RoomContext } from '@livekit/components-react';
import Konva from 'konva';
import { Room } from 'livekit-client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { BOARD_LAB_CLASS_ID, installBoardLabBackend } from '../../features/online-classes/boardLabBackend';
import {
  BoardPreviewContext, canPreviewBoard, inkProbe, lessonBoardPreview, setLessonBoardPreview,
} from '../../features/online-classes/boardPreview';
import { DocumentWhiteboardPanel } from '../../features/online-classes/DocumentWhiteboardPanel';
import type { InkProbeSink } from '../../features/online-classes/ink/inkProbe';
import { openPdf, type PdfDoc } from '../../features/online-classes/pdfDocument';
import { detectTabletInkBackend, getTabletInkPlatform } from '../../lib/tabletInkInput';
import { InkHud, InkRecordingStrip } from './InkHud';
import { type DrawStage, InkMeter } from './inkMeter';
import { InkRecorder, type ReplayHandle } from './inkRecording';
import { seedPayloads } from './inkSeed';
import { pageRasters } from './pageRasters';
import './board-lab.css';

const A4_ASPECT = 1 / Math.SQRT2;
const HUD_KEY = 'mc.board.labInstruments';

function hudPreference(): boolean {
  return stored(HUD_KEY) === '1';
}

// The board's own keys (features/online-classes/useAutoInputMode.ts). They are repeated here, not imported: the page
// would become a third dependant of that module and the build would move it into a chunk of its own, which every
// lesson would then have to fetch. A test checks that both places agree.
const INPUT_MODE_KEY = 'mc.board.inputMode';
const PEN_SEEN_KEY = 'mc.board.penSeen';

function stored(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

/**
 * The board's stylus or finger mode. Its two buttons are in the page only while a tool menu is open, so most of the
 * time the answer comes from where the board keeps the choice.
 */
export function toolbarInputMode(root: Element | null): 'stylus' | 'finger' {
  const buttons = root?.querySelectorAll('.board-toolbar__input-mode button');
  if (buttons?.length === 2) {
    if (buttons[0].getAttribute('aria-pressed') === 'true') return 'stylus';
    if (buttons[1].getAttribute('aria-pressed') === 'true') return 'finger';
  }
  const manual = stored(INPUT_MODE_KEY);
  return manual === 'stylus' || manual === 'finger' ? manual : stored(PEN_SEEN_KEY) === '1' ? 'stylus' : 'finger';
}

/** A generated worksheet, so the sandbox works without uploading anything. */
export function gridWorksheet(pageCount = 3): PdfDoc {
  return {
    pageCount,
    destroy: () => {},
    renderPage: async (index, width) => {
      // The limits of a lesson PDF (pdfDocument.ts): at most 3072 px a side and 6 megapixels. Without them a
      // zoomed-in sandbox sheet is heavier than any real worksheet, and zoom measurements here mean nothing.
      const height = width / A4_ASPECT;
      const ratio = Math.min(2, window.devicePixelRatio || 1, 3072 / width, 3072 / height, Math.sqrt(6_000_000 / (width * height)));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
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
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(true);
  const [inLessons, setInLessons] = useState(() => lessonBoardPreview(user?.id));
  const [hud, setHud] = useState(hudPreference);
  /** The panel was closed over a recording: a one-line strip stands in for it. */
  const [strip, setStrip] = useState(false);
  const boardArea = useRef<HTMLElement | null>(null);
  const uninstallBackend = useRef<(() => void) | null>(null);
  // What the instruments write next to every line; read by them, never rendered.
  const page = useRef({ mounted: false, seeded: 0, panel: hud, preview });
  page.current.panel = hud;
  page.current.preview = preview;
  const lab = useMemo(() => {
    const root = () => boardArea.current;
    const rasters = pageRasters();
    const meter = new InkMeter({
      root,
      stages: () => Konva.stages as unknown as DrawStage[],
      conditions: () => ({
        seeded: page.current.seeded, panel: page.current.panel, preview: page.current.preview,
        inputMode: toolbarInputMode(root()), window: [window.innerWidth, window.innerHeight],
      }),
      rasters: rasters.alive,
    });
    const recorder = new InkRecorder({
      root,
      context: () => ({
        backend: detectTabletInkBackend(getTabletInkPlatform()), preview: page.current.preview, panel: page.current.panel,
        inputMode: toolbarInputMode(root()), seeded: page.current.seeded,
        windowWidth: window.innerWidth, windowHeight: window.innerHeight,
      }),
    });
    // Both are called inline from the board's input handlers; neither can throw.
    const sink: InkProbeSink = {
      strokeStart: tool => { meter.strokeStart(tool); recorder.noteLine(tool); },
      sample: accepted => meter.sample(accepted),
      strokeEnd: points => meter.strokeEnd(points),
    };
    return { root, rasters, meter, recorder, sink, replay: { current: null as ReplayHandle | null } };
  }, []);
  const [document, setDocument] = useState<PdfDoc | null>(() => lab.rasters.track(gridWorksheet()));
  const shown = useRef(document);
  shown.current = document;

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    // Installed before the board mounts, removed when leaving the sandbox.
    uninstallBackend.current = installBoardLabBackend(userId);
    page.current.mounted = true;
    setReady(true);
    return () => { page.current.mounted = false; setReady(false); uninstallBackend.current?.(); uninstallBackend.current = null; };
  }, [userId]);

  useEffect(() => () => { void room.disconnect(); }, [room]);
  // An opened PDF holds a worker and its page images until it is told to let go.
  useEffect(() => () => { shown.current?.destroy(); }, []);

  useEffect(() => {
    if (!allowed) return;
    lab.meter.start();
    inkProbe.sink = lab.sink;
    return () => { inkProbe.sink = null; lab.replay.current?.stop(); lab.meter.stop(); lab.recorder.stop(); };
  }, [allowed, lab]);

  if (!user) return null;
  if (!allowed) return <div className="board-lab__denied">
    <p>Тест доски доступен только владельцу школы.</p><Link to="/">На главную</Link>
  </div>;

  /** A fresh board on a fresh backend; `lines` fills its first page with generated handwriting. */
  const restart = (lines = 0) => {
    // After the page was left there is nobody to take the sandbox backend off window.fetch again.
    if (!page.current.mounted) return;
    // A replay belongs to the board it was started on; its lines must not land on the next one.
    lab.replay.current?.stop();
    // Swapped here and not in an effect: the new board's effects run before
    // this page's, so its first requests would go out to the real server.
    uninstallBackend.current?.();
    uninstallBackend.current = installBoardLabBackend(user.id, BOARD_LAB_CLASS_ID, lines ? { 0: seedPayloads(lines) } : undefined);
    page.current.seeded = lines;
    lab.meter.boardChanged();
    setSession(value => value + 1);
  };
  const toggleHud = () => {
    try { if (hud) localStorage.removeItem(HUD_KEY); else localStorage.setItem(HUD_KEY, '1'); } catch { /* private mode: not remembered */ }
    setStrip(hud && lab.recorder.recording);
    setHud(!hud);
  };
  const show = (next: PdfDoc, name: string | null) => {
    shown.current?.destroy();
    setDocument(lab.rasters.track(next)); setFileName(name); restart();
  };

  const loadPdf = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    try {
      const next = await openPdf(await file.arrayBuffer());
      // A large file takes its time; the page may have been left meanwhile.
      if (!page.current.mounted) { next.destroy(); return; }
      show(next, file.name);
    } catch {
      if (page.current.mounted) setError('Не удалось открыть этот PDF.');
    }
  };

  return <div className="board-lab">
    <header className="board-lab__bar">
      <Link className="board-lab__back" to="/">← Назад</Link>
      <strong className="board-lab__title">Тест доски</strong>
      <span className="board-lab__note">Не урок: никто не подключается, ничего не сохраняется.</span>
      <div className="board-lab__actions">
        <button type="button" className="btn btn--ghost" onClick={() => show(gridWorksheet(), null)}>Лист в клетку</button>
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
    {hud ? <InkHud meter={lab.meter} recorder={lab.recorder} board={lab.root} replay={lab.replay} onFill={restart} />
      : strip && <InkRecordingStrip recorder={lab.recorder} />}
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
