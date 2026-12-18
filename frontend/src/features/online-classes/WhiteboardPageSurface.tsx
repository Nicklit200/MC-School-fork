import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { AnnotationDocument, AnnotationTargetType } from '../../api/onlineClasses';
import { A4_PORTRAIT_ASPECT } from './boardPaper';
import type { ToolSettings } from './boardTools';
import type { PageView } from './boardView';
import { isPersonalBoard, personalBoardOwner } from './boards';
import { ANNOTATION_TOPIC, annotationEvent } from './events';
import type { InputMode } from './inputPolicy';
import type { DocumentGesture } from './documentGesture';
import type { PdfDoc } from './pdfDocument';
import { useAnnotationBoard } from './useAnnotationBoard';
import { LocalizedBoardApp } from './generatedApp/BoardApp';
import { useClassEvents } from './useClassEvents';
import { useI18n } from '../../i18n/I18nContext';
import { useHostUserId } from './useHostUserId';
import { toLiveShape, useLiveStrokes } from './useLiveStrokes';
import type { Shape } from './annotations';
import { canPreviewBoard, useBoardPreview } from './boardPreview';
import { TILE_LEVEL, pageLevel } from './pdfDocument';
import { usePdfPage } from './usePdf';
import { devicePixels, usePdfTiles } from './usePdfTiles';
import { useVisiblePageRegion } from './usePageRegion';
import type { LiveBoardBackground } from './WhiteboardPanel';
import {
  WhiteboardCanvas,
  type EraserMode,
  type RemoteLaser,
  type Tool,
  type WhiteboardCanvasHandle,
} from './WhiteboardCanvas';

const REFRESH_COOLDOWN_MS = 150;
const PERSONAL_POLL_MS = 2000;
const UNZOOMED: PageView = { zoom: 1, panX: 0, panY: 0 };

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

export interface PageSurfaceHandle {
  board: ReturnType<typeof useAnnotationBoard>;
  canvas: () => WhiteboardCanvasHandle | null;
}

export interface PageSurfaceStatus {
  canUndo: boolean;
  canRedo: boolean;
  loadingPdfPage: boolean;
}

export interface WhiteboardPageSurfaceProps {
  classId: string;
  actorId: string;
  isHost: boolean;
  targetType: AnnotationTargetType;
  targetId: string;
  /** Fixed for this mounted surface; the parent keys it by target and page. */
  pageIndex: number;
  pdfDocument: PdfDoc | null;
  sourceAspect: number | null;
  liveBackground: LiveBoardBackground | null;
  tool: Tool;
  settings: ToolSettings;
  textSettings: ToolSettings;
  /** A saved label is being rewritten: the toolbar shows and edits its style. */
  onTextEditStart?: (shape: Shape) => void;
  onTextEditEnd?: () => void;
  eraserMode: EraserMode;
  inputMode: InputMode;
  view: PageView;
  onViewChange: (view: PageView) => void;
  canAnnotate: boolean;
  navigationLocked: boolean;
  /** Poll only while this page is visible in an active classroom. */
  active: boolean;
  selected: boolean;
  lasers: RemoteLaser[];
  onLaser?: (point: { x: number; y: number }) => void;
  continuous: boolean;
  onScrollGesture?: (dx: number, dy: number) => void;
  onDocumentGesture?: (gesture: DocumentGesture) => void;
  onDocumentPenContact?: (active: boolean) => void;
  wheelAction?: 'pan' | 'zoom';
  nativeDocumentWheel?: boolean;
  onActivate?: (pageIndex: number) => void;
  onStatusChange?: (pageIndex: number, status: PageSurfaceStatus) => void;
  onAspectChange?: (pageIndex: number, aspect: number | null) => void;
  onCanvasGeometry?: (pageIndex: number, viewport: { width: number; height: number }, aspect: number | null) => void;
  /** Called only after this page has a durable annotation document. */
  onDocumentReady?: (document: AnnotationDocument) => void;
  viewScope?: string;
}

/**
 * A stable annotation document and canvas for one page. Layout, toolbar and
 * follow state belong to the panel, so changing layout cannot discard its ink.
 */
export const WhiteboardPageSurface = forwardRef<PageSurfaceHandle, WhiteboardPageSurfaceProps>(function WhiteboardPageSurface({
  classId,
  actorId,
  isHost,
  targetType,
  targetId,
  pageIndex,
  pdfDocument: providedPdfDocument,
  sourceAspect,
  liveBackground,
  tool,
  settings,
  textSettings,
  onTextEditStart,
  onTextEditEnd,
  eraserMode,
  inputMode,
  view,
  onViewChange,
  canAnnotate,
  navigationLocked,
  active,
  selected,
  lasers,
  onLaser,
  continuous,
  onScrollGesture,
  onDocumentGesture,
  onDocumentPenContact,
  wheelAction = 'pan',
  nativeDocumentWheel = false,
  onActivate,
  onStatusChange,
  onAspectChange,
  onCanvasGeometry,
  onDocumentReady,
  viewScope,
}, ref) {
  const uk = useIsUkrainian();
  const camera = targetType === 'NOTEBOOK_CAMERA';
  const personal = isPersonalBoard(targetId);
  const ownerId = personalBoardOwner(targetId);
  const pdfDocument = camera ? null : providedPdfDocument;
  const cameraBackground = camera && liveBackground && Number.isFinite(liveBackground.width) && liveBackground.width > 0
    && Number.isFinite(liveBackground.height) && liveBackground.height > 0 ? liveBackground : null;
  const canvasRef = useRef<WhiteboardCanvasHandle | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageWidth, setStageWidth] = useState(0);
  const boardRef = useRef<ReturnType<typeof useAnnotationBoard> | null>(null);
  const refresh = useRef({ cooling: false, pending: false });
  const refreshTimer = useRef<number | undefined>(undefined);
  const requestRefresh = useRef<() => void>(() => undefined);
  requestRefresh.current = () => {
    const state = refresh.current;
    if (state.cooling) {
      state.pending = true;
      return;
    }
    state.cooling = true;
    void boardRef.current?.refresh();
    refreshTimer.current = window.setTimeout(() => {
      state.cooling = false;
      if (state.pending) {
        state.pending = false;
        requestRefresh.current();
      }
    }, REFRESH_COOLDOWN_MS);
  };
  useEffect(() => () => {
    window.clearTimeout(refreshTimer.current);
    refresh.current = { cooling: false, pending: false };
  }, []);

  const hostUserId = useHostUserId(classId);
  const live = useLiveStrokes({
    classId,
    targetType,
    targetId,
    page: pageIndex,
    // Only visible shared PDF pages need previews. A notebook-camera page may
    // still relay private pencil packets while its parent panel is hidden.
    enabled: camera ? Boolean(ownerId) : active,
    personalOwnerId: ownerId,
    hostUserId,
    currentUserId: actorId,
  });

  // A packet is only a replay hint. Never apply its operation or let a save on
  // another page refresh every surface in the continuous document.
  const { publish: publishAnnotation } = useClassEvents(classId, ANNOTATION_TOPIC, ({ event, senderIdentity }) => {
    if (event.type !== 'annotation' || event.documentId !== boardRef.current?.document?.id) return;
    if (camera || targetId.startsWith('personal-workbook-')) {
      const sender = senderIdentity?.split('|')[0];
      if (!ownerId || (actorId !== ownerId && actorId !== hostUserId) ||
          !sender || (sender !== ownerId && sender !== hostUserId)) return;
    } else if (personal) return;
    requestRefresh.current();
  });
  const board = useAnnotationBoard({
    classId,
    targetType,
    targetId,
    pageIndex,
    actorId,
    isHost,
    sourceWidth: cameraBackground?.width,
    sourceHeight: cameraBackground?.height,
    onSaved: (operation, documentId) => {
      const hint = annotationEvent(classId, {
        documentId,
        operationId: operation.operationId,
        sequence: operation.sequence,
        op: operation.operationType,
        layerOwnerId: operation.layerOwnerId,
      });
      if (camera || targetId.startsWith('personal-workbook-')) {
        if (!ownerId || (actorId !== ownerId && actorId !== hostUserId)) return;
        // Target only the owner and the roster's host. REST still verifies the
        // saved operation; the hint accelerates erasing/undo as well as pen-up.
        void publishAnnotation(hint, true, [ownerId, hostUserId].filter((id): id is string => Boolean(id)));
      } else if (!personal) void publishAnnotation(hint);
    },
  });
  boardRef.current = board;
  const documentReadyCallback = useRef(onDocumentReady);
  documentReadyCallback.current = onDocumentReady;
  useEffect(() => {
    if (board.document) documentReadyCallback.current?.(board.document);
  }, [board.document?.id]);
  useImperativeHandle(ref, () => ({ board, canvas: () => canvasRef.current }));

  // Reconcile only with confirmed server operations. An ADD may already have
  // been undone/cleared in the same replay, so visible shapes alone are not
  // enough: keeping that preview would temporarily resurrect erased ink.
  const savedOperationIds = board.confirmedStrokeIds.join(',');
  useEffect(() => {
    live.acknowledgeRendered(savedOperationIds ? savedOperationIds.split(',') : []);
  }, [savedOperationIds, live.acknowledgeRendered]);

  useEffect(() => {
    if ((!personal && !camera) || !active) return;
    const timer = window.setInterval(() => void boardRef.current?.refresh(), PERSONAL_POLL_MS);
    return () => window.clearInterval(timer);
  }, [personal, camera, active]);

  useEffect(() => {
    const element = stageRef.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      // Hidden pages can report zero; retain their last rendered resolution.
      if (box && box.width > 0) setStageWidth(box.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Keep the previous PDF texture visible throughout a pinch. The browser
  // transforms the already composited PDF and ink together; a sharper PDF
  // raster is requested only after the sheet stops changing size. Without
  // this, every 200px raster bucket can interrupt a tablet zoom gesture.
  const [textureWidth, setTextureWidth] = useState(0);
  useEffect(() => {
    if (!continuous || !active || textureWidth <= 0) {
      setTextureWidth(current => current === stageWidth ? current : stageWidth);
      return;
    }
    const timer = window.setTimeout(() => setTextureWidth(stageWidth), 180);
    return () => window.clearTimeout(timer);
  }, [stageWidth, continuous, active]);
  const requestedWidth = continuous && !active ? 512 : continuous && textureWidth > 0 ? textureWidth : stageWidth;
  // Pilot (the owner's lessons and the board sandbox): fixed page levels with
  // tiles of the sharpest one, instead of a raster per 200 px of width.
  const pageLevels = useBoardPreview() || canPreviewBoard(actorId) || canPreviewBoard(hostUserId);
  const documentPage = continuous && targetType === 'WHITEBOARD';
  // A document page already has its zoomed size; a single page zooms inside its frame.
  const shownWidth = requestedWidth * (pageLevels && active && !documentPage ? Math.max(1, view.zoom) : 1);
  const [pdfRetry, setPdfRetry] = useState(0);
  const [pdfFailure, setPdfFailure] = useState<PdfDoc | null>(null);
  const renderedPage = usePdfPage(pdfDocument, pageIndex, pageLevels ? shownWidth : Math.min(requestedWidth, 4096),
    pageLevels, pdfRetry, () => { if (pdfDocument) setPdfFailure(pdfDocument); });
  const failedPdf = Boolean(pdfDocument && pdfFailure === pdfDocument && !renderedPage);
  const tiled = pageLevels && active && Boolean(renderedPage) && pageLevel(shownWidth * devicePixels()) === TILE_LEVEL;
  const region = useVisiblePageRegion(stageRef, tiled, documentPage ? UNZOOMED : view, renderedPage?.aspect ?? null, stageWidth);
  const tiles = usePdfTiles(pdfDocument, pageIndex, renderedPage?.aspect ?? null, tiled ? region : null);
  const hasPdfPage = Boolean(pdfDocument && pageIndex < pdfDocument.pageCount);
  const loadingPdfPage = hasPdfPage && !renderedPage;
  const validSourceAspect = sourceAspect !== null && Number.isFinite(sourceAspect) && sourceAspect > 0 ? sourceAspect : null;
  const pageAspect = camera ? (cameraBackground ? cameraBackground.width / cameraBackground.height : null)
    : renderedPage?.aspect ?? validSourceAspect ?? (targetType === 'WHITEBOARD' && !hasPdfPage ? A4_PORTRAIT_ASPECT : null);
  const aspectCallback = useRef(onAspectChange);
  aspectCallback.current = onAspectChange;
  useEffect(() => {
    aspectCallback.current?.(pageIndex, pageAspect !== null && Number.isFinite(pageAspect) && pageAspect > 0 ? pageAspect : null);
  }, [pageIndex, pageAspect]);
  const statusCallback = useRef(onStatusChange);
  statusCallback.current = onStatusChange;
  useEffect(() => {
    statusCallback.current?.(pageIndex, { canUndo: board.canUndo, canRedo: board.canRedo, loadingPdfPage });
  }, [pageIndex, board.canUndo, board.canRedo, loadingPdfPage]);

  return (
    <div
      ref={stageRef}
      className={`whiteboard__stage whiteboard__page-surface${continuous ? ' whiteboard__page-surface--continuous' : ''}`}
      data-page-index={pageIndex}
      onPointerDownCapture={() => onActivate?.(pageIndex)}
      onFocusCapture={() => onActivate?.(pageIndex)}
    >
      {failedPdf && <div role="alert" style={{ position: 'absolute', top: 16, left: '50%', transform: 'translateX(-50%)',
        zIndex: 5, padding: 10, borderRadius: 8, background: '#fff', color: '#222', boxShadow: '0 1px 8px #0003' }}>
        <span>{document.documentElement.lang === 'de' ? 'Seite konnte nicht geladen werden.' : uk ? 'Не вдалося показати сторінку PDF.' : 'Не удалось отобразить страницу PDF.'}</span>{' '}
        <button type="button" onPointerDown={event => event.stopPropagation()} onClick={() => {
          setPdfFailure(null); setPdfRetry(value => value + 1);
        }}>{document.documentElement.lang === 'de' ? 'Erneut laden' : uk ? 'Завантажити знову' : 'Загрузить снова'}</button>
      </div>}
      <WhiteboardCanvas
        ref={canvasRef}
        shapes={board.shapes}
        onInteractiveCommit={board.interact}
        renderApp={(entry, rect, readOnly) => <LocalizedBoardApp classId={classId} entry={entry} rect={rect} readOnly={readOnly} isHost={isHost}
          inkOver={tool !== 'pan' && tool !== 'select'} commit={board.interactApp} remove={id => void board.eraseShape(id)} />}
        pageKey={`${targetType}:${targetId}:${pageIndex}`}
        tool={tool}
        color={settings.color}
        strokeWidth={settings.width}
        textFont={textSettings.font ?? 'clean'}
        textFontSize={textSettings.fontSize ?? 24}
        textBold={Boolean(textSettings.bold)}
        sourceAspect={pageAspect}
        onViewportChange={(viewport, aspect) => onCanvasGeometry?.(pageIndex, viewport, aspect)}
        viewScope={viewScope}
        readOnly={!canAnnotate || loadingPdfPage}
        eraserMode={eraserMode}
        inputMode={inputMode}
        view={view}
        onViewChange={onViewChange}
        navigationLocked={navigationLocked}
        wheelAction={wheelAction}
        nativeDocumentWheel={continuous && nativeDocumentWheel}
        onScrollGesture={continuous ? onScrollGesture : undefined}
        onDocumentGesture={continuous && targetType === 'WHITEBOARD' ? onDocumentGesture : undefined}
        onDocumentPenContact={continuous && targetType === 'WHITEBOARD' ? onDocumentPenContact : undefined}
        background={camera ? cameraBackground?.source ?? null : renderedPage?.canvas ?? null}
        backgroundTiles={camera ? undefined : tiles}
        paperColor={camera ? null : targetType === 'WHITEBOARD' ? '#ffffff' : '#fffefa'}
        backgroundLive={camera && Boolean(cameraBackground)}
        notebookView={cameraBackground?.notebookView}
        active={active}
        lasers={selected && !personal && !camera ? lasers : []}
        remoteDrafts={live.drafts}
        onDraftChange={(shape, strokeId, finished) => live.sendDraft(shape ? toLiveShape(shape) : null, strokeId, finished)}
        actorId={actorId}
        canMoveOthers={isHost}
        onCommit={(shape, strokeId) => board.addShape(shape, strokeId)}
        onEraseShape={(id) => void board.eraseShape(id)}
        onMoveShape={(id, shape) => void board.moveShape(id, shape)}
        onTextEditStart={onTextEditStart}
        onTextEditEnd={onTextEditEnd}
        onLaserMove={selected && !personal && !camera ? onLaser : undefined}
      />
    </div>
  );
});
