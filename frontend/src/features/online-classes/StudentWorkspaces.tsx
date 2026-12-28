import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { ManualPageCheckSummary } from './useAutomaticPageAnalysis';
import type { NotebookCamera } from '../../api/notebookCameras';
import { NotebookCameraViewer, type NotebookCameraVideoSource } from '../notebook-camera/NotebookCameraViewer';
import { personalBoardId } from './boards';
import type { RosterStudent } from './useStudentRoster';
import { OverviewDrawingProvider, OverviewToolbar } from './overviewDrawing';
import { useI18n } from '../../i18n/I18nContext';

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

interface StudentSurfaceProps {
  student: RosterStudent;
  camera?: NotebookCamera;
  visible: boolean;
  compact: boolean;
  onOpen: () => void;
  onOverview: () => void;
  showOverview: boolean;
  onCheck?: () => Promise<ManualPageCheckSummary>;
  checkDisabled?: boolean;
  canAddPage?: boolean;
  renderBoard: (studentId: string, active: boolean, compact: boolean, following: boolean, addPageRequest: number) => ReactNode;
  renderCameraBoard: (studentId: string, active: boolean, compact: boolean, source: NotebookCameraVideoSource | null, following: boolean) => ReactNode;
}

function StudentSurface({ student, camera, visible, compact, onOpen, onOverview, showOverview, onCheck, checkDisabled = false, canAddPage = false, renderBoard, renderCameraBoard }: StudentSurfaceProps) {
  const uk = useIsUkrainian();
  const [pageRequest, setPageRequest] = useState(0);
  const [media, setMedia] = useState<{ cameraId: string; available: boolean } | null>(null);
  const [video, setVideo] = useState<{ cameraId: string; source: NotebookCameraVideoSource } | null>(null);
  const [boardVisited, setBoardVisited] = useState(false);
  const [cameraBoardVisited, setCameraBoardVisited] = useState(false);
  // Follow belongs to the pupil, so opening their tile or switching between
  // paper and camera keeps the choice without changing another pupil's view.
  const [following, setFollowing] = useState(false);
  const checkFlight = useRef(false);
  const [checking, setChecking] = useState(false);
  const [checkStatus, setCheckStatus] = useState('');
  async function runCheck() {
    if (!onCheck || checkDisabled || checkFlight.current) return;
    checkFlight.current = true;
    setChecking(true);
    setCheckStatus('');
    try {
      const result = await onCheck();
      if (!result.checked && !result.skipped && !result.failed) {
        setCheckStatus(uk ? 'Нових аркушів немає' : 'Новых листов нет');
      } else {
        const parts = [(uk ? 'Перевірено: ' : 'Проверено: ') + result.checked];
        if (result.skipped) parts.push('пропущено: ' + result.skipped);
        if (result.failed) parts.push((uk ? 'помилок: ' : 'ошибок: ') + result.failed);
        setCheckStatus(parts.join(', '));
      }
    } catch {
      setCheckStatus(uk ? 'Не вдалося перевірити зошит' : 'Не удалось проверить тетрадь');
    } finally {
      checkFlight.current = false;
      setChecking(false);
    }
  }
  const source = camera && video?.cameraId === camera.cameraId ? video.source : null;
  const hasVideo = Boolean(source && camera && media?.cameraId === camera.cameraId && media.available);
  // A hidden viewer continues listening for the phone to start again. Switching
  // between the overview and one pupil only changes this same surface's layout.
  const boardNeeded = visible && !hasVideo;
  if (boardNeeded && !boardVisited) setBoardVisited(true);
  if (visible && hasVideo && !cameraBoardVisited) setCameraBoardVisited(true);

  return <section className="student-workspace" hidden={!visible} aria-label={uk ? `Робота учня: ${student.displayName}` : `Работа ученика: ${student.displayName}`}>
    <div className="online-class-room__student-tile-header">
      <span className="student-workspace__avatar" aria-hidden="true">{student.displayName.trim().charAt(0).toUpperCase()}</span>
      <strong>{student.displayName}</strong>
      {canAddPage && !hasVideo && <button type="button" className="student-workspace__add-page"
        aria-label={(uk ? 'Додати порожню сторінку: ' : 'Добавить пустую страницу: ') + student.displayName}
        title={uk ? 'Додати порожню сторінку лише цьому учневі' : 'Добавить пустую страницу только этому ученику'}
        disabled={following}
        onClick={() => setPageRequest(count => count + 1)}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H5v20h14V7zM14 2v6h5M12 11v7M8.5 14.5h7" />
        </svg>
      </button>}
      {onCheck && <button type="button" className="student-workspace__check"
        aria-label={(uk ? 'Перевірити зошит: ' : 'Проверить тетрадь: ') + student.displayName} aria-busy={checking}
        disabled={checking || checkDisabled}
        title={checkStatus || (uk ? 'Перевірити лише нові записи учня' : 'Проверить только новые записи ученика')}
        onClick={() => { void runCheck(); }}>
        {checking ? (uk ? 'Перевіряється…' : 'Проверяется…') : (uk ? 'Перевірити' : 'Проверить')}
      </button>}
      <button type="button" className="student-workspace__follow"
        aria-label={uk ? `Стежити за учнем: ${student.displayName}` : `Следовать за учеником: ${student.displayName}`} aria-pressed={following}
        title={following ? (uk ? 'Повернутися до свого перегляду' : 'Вернуться к своему просмотру') : uk ? `Стежити за учнем: ${student.displayName}` : `Следовать за учеником: ${student.displayName}`}
        onClick={() => setFollowing(current => !current)}>
        {following ? (uk ? 'Стеження увімкнено' : 'Слежение включено') : (uk ? 'Стежити' : 'Следовать')}
      </button>
      {compact ? <button type="button" onClick={onOpen}>{uk ? 'Відкрити' : 'Открыть'}</button>
        : showOverview && <button type="button" onClick={onOverview}>{uk ? 'Усі учні' : 'Все ученики'}</button>}
      {checkStatus && <span role="status" className="student-workspace__check-status">{checkStatus}</span>}
    </div>
    <div className="student-workspace__content">
      {boardVisited && <div className="student-workspace__board" hidden={hasVideo}>
        {renderBoard(student.userId, boardNeeded, compact, following, pageRequest)}
      </div>}
      {cameraBoardVisited && <div className="student-workspace__camera-board" hidden={!hasVideo}>
        {renderCameraBoard(student.userId, visible && hasVideo, compact, hasVideo ? source : null, following)}
      </div>}
      {camera && <div className={`student-workspace__camera${hasVideo ? '' : ' student-workspace__camera--waiting'}`}>
        <NotebookCameraViewer
          key={camera.cameraId}
          cameraId={camera.cameraId}
          ownerId={camera.ownerId}
          // The board projects video and ink together. This viewer only paints
          // a frame when geometry changes, avoiding a second live render loop.
          active={false}
          presentation="board"
          compact={compact}
          title={uk ? `Зошит учня: ${student.displayName}` : `Тетрадь ученика: ${student.displayName}`}
          onVideoAvailableChange={available => setMedia(previous =>
            previous?.cameraId === camera.cameraId && previous.available === available
              ? previous : { cameraId: camera.cameraId, available })}
          onBoardVideoChange={next => setVideo(previous => {
            if (!next) return previous?.cameraId === camera.cameraId ? null : previous;
            return previous?.cameraId === camera.cameraId && previous.source.video === next.video
              && previous.source.width === next.width && previous.source.height === next.height
              && previous.source.view === next.view && previous.source.rawVideo === next.rawVideo
              ? previous : { cameraId: camera.cameraId, source: next };
          })}
        />
      </div>}
    </div>
  </section>;
}

export function StudentWorkspaces({ students, camerasByOwner, activeBoard, overview, visible, onSelect, onOverview, onCheck, checkDisabled = false, canAddPage = false, drawInOverview = false, reserveSecondTile = false, centreTools = false, renderBoard, renderCameraBoard }: {
  students: RosterStudent[];
  camerasByOwner: Map<string, NotebookCamera>;
  activeBoard: string;
  overview: boolean;
  visible: boolean;
  onSelect: (boardId: string) => void;
  onOverview: () => void;
  onCheck?: (studentId: string) => Promise<ManualPageCheckSummary>;
  checkDisabled?: boolean;
  canAddPage?: boolean;
  /** One tool island above the tiles; the teacher writes on any pupil's board without opening it. */
  drawInOverview?: boolean;
  /** A lone pupil keeps half of the overview; the other half says the second one has not joined. */
  reserveSecondTile?: boolean;
  /** The tool island of the overview stands in the middle of the screen. */
  centreTools?: boolean;
  renderBoard: StudentSurfaceProps['renderBoard'];
  renderCameraBoard: StudentSurfaceProps['renderCameraBoard'];
}) {
  const uk = useIsUkrainian();
  const [visited, setVisited] = useState<Set<string>>(() => new Set());
  const shown = new Set(visible ? overview ? students.slice(0, 4).map(student => student.userId)
    : students.filter(student => personalBoardId(student.userId) === activeBoard).map(student => student.userId) : []);
  const newVisits = [...shown].filter(id => !visited.has(id));
  if (newVisits.length) setVisited(previous => new Set([...previous, ...newVisits]));

  const waitingTile = reserveSecondTile && overview && students.length === 1;
  // Leaving "All" resizes a board from a tile to the whole stage, which takes
  // several frames on a tablet. The stage is marked for that moment so the
  // board that opens starts to appear only after the resize (see board-light.css).
  const rootRef = useRef<HTMLDivElement>(null);
  const wasOverview = useRef(false);
  useLayoutEffect(() => {
    const now = overview && visible;
    const left = wasOverview.current && !now;
    wasOverview.current = now;
    const stage = rootRef.current?.closest<HTMLElement>('.online-class-room__stage');
    if (!left || !stage) return undefined;
    stage.dataset.leftOverview = '';
    const timer = setTimeout(() => { delete stage.dataset.leftOverview; }, 700);
    return () => { clearTimeout(timer); delete stage.dataset.leftOverview; };
  }, [overview, visible]);
  const drawing = drawInOverview && overview && visible && !checkDisabled;
  return <OverviewDrawingProvider enabled={drawing}><div ref={rootRef} className={`student-workspaces${overview ? ' student-workspaces--overview' : ''}${drawing ? ' student-workspaces--drawing' : ''}`}
    data-overview-count={overview ? waitingTile ? 2 : Math.min(students.length, 4) : undefined}
    hidden={!visible} aria-label={overview ? (uk ? 'Дошки та зошити всіх учнів' : 'Доски и тетради всех учеников') : (uk ? 'Робота вибраного учня' : 'Работа выбранного ученика')}>
    {drawing && <OverviewToolbar centred={centreTools} />}
    {students.filter(student => visited.has(student.userId) || shown.has(student.userId) || camerasByOwner.has(student.userId)).map(student =>
      <StudentSurface key={student.userId}
        student={student} camera={camerasByOwner.get(student.userId)}
        visible={shown.has(student.userId)} compact={overview}
        onOpen={() => onSelect(personalBoardId(student.userId))}
        onOverview={onOverview} showOverview={students.length > 1}
        onCheck={onCheck ? () => onCheck(student.userId) : undefined} checkDisabled={checkDisabled}
        canAddPage={canAddPage}
        renderBoard={renderBoard} renderCameraBoard={renderCameraBoard}
      />)}
    {waitingTile && visible && <section className="student-workspace student-workspace--waiting" aria-label={uk ? 'Місце другого учня' : 'Место второго ученика'}>
      <strong>{uk ? 'Другий учень не підключений' : 'Второй ученик не подключён'}</strong>
      <span>{uk ? 'Його дошка з’явиться тут, коли він увійде в урок.' : 'Его доска появится здесь, когда он войдёт в урок.'}</span>
    </section>}
    {overview && students.length === 0 && <p className="online-class-room__student-grid-empty">{uk ? 'Поки немає учнів' : 'Пока нет учеников'}</p>}
  </div></OverviewDrawingProvider>;
}
