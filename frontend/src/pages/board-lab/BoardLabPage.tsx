import { RoomContext } from '@livekit/components-react';
import { Room } from 'livekit-client';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { BOARD_LAB_CLASS_ID, installBoardLabBackend } from '../../features/online-classes/boardLabBackend';
import {
  BoardPreviewContext, canPreviewBoard, lessonBoardPreview, setLessonBoardPreview,
} from '../../features/online-classes/boardPreview';
import { DocumentWhiteboardPanel } from '../../features/online-classes/DocumentWhiteboardPanel';
import { openPdf, type PdfDoc } from '../../features/online-classes/pdfDocument';
import './board-lab.css';
import { useI18n } from '../../i18n/I18nContext';

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

const A4_ASPECT = 1 / Math.SQRT2;

/** A generated worksheet, so the sandbox works without uploading anything. */
export function gridWorksheet(pageCount = 3, uk = false): PdfDoc {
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
        ctx.fillText(uk ? `Тест дошки · сторінка ${index + 1}` : `Тест доски · страница ${index + 1}`, cell * 2, cell * 2.5);
        ctx.font = `${cell * 0.9}px system-ui, sans-serif`;
        (uk ? ['1)  3/4 + 2/3 =', '2)  4,8 : 0,6 =', '3)  Порівняй: 0,09   1/2   0,63', '4)  Дрібний текст для перевірки наближення:'] : ['1)  3/4 + 2/3 =', '2)  4,8 : 0,6 =', '3)  Сравни: 0,09   1/2   0,63', '4)  Мелкий текст для проверки приближения:']).forEach(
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
  const uk = useIsUkrainian();
  const owner = canPreviewBoard(user?.id);
  const allowed = user?.role === 'ADMIN' || owner;
  const room = useMemo(() => new Room(), []);
  const [session, setSession] = useState(0);
  const [ready, setReady] = useState(false);
  const [document, setDocument] = useState<PdfDoc | null>(() => gridWorksheet(3, uk));
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(true);
  const [inLessons, setInLessons] = useState(() => lessonBoardPreview(user?.id));

  useEffect(() => {
    if (!user) return;
    // Installed before the board mounts, removed when leaving the sandbox.
    const uninstall = installBoardLabBackend(user.id);
    setReady(true);
    return () => { setReady(false); uninstall(); };
  }, [user, session]);

  useEffect(() => () => { void room.disconnect(); }, [room]);

  if (!user) return null;
  if (!allowed) return <div className="board-lab__denied">
    <p>{uk ? 'Тест дошки доступний лише власнику школи.' : 'Тест доски доступен только владельцу школы.'}</p><Link to="/">{uk ? 'На головну' : 'На главную'}</Link>
  </div>;

  const loadPdf = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    try {
      const next = await openPdf(await file.arrayBuffer());
      document?.destroy();
      setDocument(next); setFileName(file.name); setSession(value => value + 1);
    } catch {
      setError((uk ? 'Не вдалося відкрити цей PDF.' : 'Не удалось открыть этот PDF.'));
    }
  };

  return <div className="board-lab">
    <header className="board-lab__bar">
      <Link className="board-lab__back" to="/">← Назад</Link>
      <strong className="board-lab__title">{uk ? 'Тест дошки' : 'Тест доски'}</strong>
      <span className="board-lab__note">{uk ? 'Не урок: ніхто не підключається, нічого не зберігається.' : 'Не урок: никто не подключается, ничего не сохраняется.'}</span>
      <div className="board-lab__actions">
        <button type="button" className="btn btn--ghost" onClick={() => {
          document?.destroy(); setDocument(gridWorksheet(3, uk)); setFileName(null); setSession(value => value + 1);
        }}>{uk ? 'Аркуш у клітинку' : 'Лист в клетку'}</button>
        <label className="btn btn--ghost board-lab__file">
          {fileName ? `PDF: ${fileName}` : (uk ? 'Завантажити PDF' : 'Загрузить PDF')}
          <input type="file" accept="application/pdf" onChange={event => {
            void loadPdf(event.target.files?.[0]); event.target.value = '';
          }} />
        </label>
        <button type="button" className="btn btn--ghost" onClick={() => setSession(value => value + 1)}>{uk ? 'Очистити' : 'Очистить'}</button>
        <label className="board-lab__switch">
          <input type="checkbox" checked={preview} onChange={event => setPreview(event.target.checked)} />
          {uk ? 'Нова дошка' : 'Новая доска'}
        </label>
        {owner && <label className="board-lab__switch">
          <input type="checkbox" checked={inLessons} onChange={event => {
            setLessonBoardPreview(event.target.checked); setInLessons(event.target.checked);
          }} />
          {uk ? 'Нова дошка на моїх уроках' : 'Новая доска на моих уроках'}
        </label>}
      </div>
      {error && <span className="board-lab__error" role="alert">{error}</span>}
    </header>
    <main className="board-lab__board online-class-room__main">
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
