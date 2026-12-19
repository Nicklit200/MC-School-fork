import { useProductMode } from '../../product/productMode';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import '../../styles/floating-islands.css';
import '../../styles/whiteboard-original-v3.css';
import '../../styles/board-light.css';
import { ApiRequestError } from '../../api/client';
import { onlineClassesApi, type AnnotationTargetType } from '../../api/onlineClasses';
import { useI18n } from '../../i18n/I18nContext';
import { BoardToolbar, BoardToolbarIcon } from './BoardToolbar';
import { downloadBlob, exportBoardPdf } from './boardExport';
import { A4_PORTRAIT_ASPECT } from './boardPaper';
import {
  DEFAULT_TOOL_SETTINGS,
  type ToolSettings,
} from './boardTools';
import type { Shape } from './annotations';
import { clampTextSize, resolveTextFont, shapeTextSizePx } from './textStyles';
import {
  addPage,
  clampZoom,
  DEFAULT_VIEW,
  ensurePageCount,
  initialPages,
  nextPage,
  previousPage,
  viewOf,
  withView,
  goToPage,
  zoomAbout,
  type BoardPages,
  type PageView,
  type Point,
} from './boardView';
import { isPersonalBoard, personalBoardOwner, isPersonalWorkbookBoard } from './boards';
import { VIEW_TOPIC, viewEvent, type DocumentViewport, type StudentViewSnapshot } from './events';
import { compactPageReviewColumns, DOCUMENT_COMMIT_IDLE_MS, documentPageSize, documentPreviewTransform, documentRailWidth, documentScrollBounds, overshootRailTransform, ZOOM_SPRING_MS, zoomDocumentScroll, zoomRubberBand, type DocumentScroll } from './documentBoardView';
import { wheelZoomScale } from './wheelGesture';
import { TwoFingerNavigation, setAdaptivePinch, type DocumentGesture } from './documentGesture';
import { canPreviewBoard, lightBoardTheme, useBoardPreview } from './boardPreview';
import { isPalmContact } from './inputPolicy';
import { navigationLocked } from './followTeacher';
import { PageNavigator } from './PageNavigator';
import { describeView } from './followTeacher';
import type { PdfDoc } from './pdfDocument';
import { buildPdf, dataUrlToBytes } from './pdfWriter';
import { useClassEvents } from './useClassEvents';
import { useFollowTeacher } from './useFollowTeacher';
import { useStudentView } from './useStudentView';
import { captureContinuousRegion, capturePagedRegion, documentZoomForStudentRegion,
  fitStudentViewport, viewForStudentRegion } from './studentViewGeometry';
import { useHostUserId } from './useHostUserId';
import { DOCUMENT_MEASURE_EVENT } from './useDocumentCanvasViewport';
import { useLaserPointers } from './useLaserPointers';
import {
  type EraserMode,
  type Tool,
} from './WhiteboardCanvas';

import { WhiteboardPageSurface, type PageSurfaceHandle, type PageSurfaceStatus } from './WhiteboardPageSurface';
import { PageAnalysisFeedback, useSavedPageAnalyses, useWorkbookSolutions } from './SavedPageAnalysis';
import { checkStudentPage } from './useAutomaticPageAnalysis';
import { useBoardPageLayout } from './useBoardPageLayout';
import { useCoarsePointer } from './useCoarsePointer';
import { usePhoneScreen } from './usePhoneScreen';
import { useAutoInputMode } from './useAutoInputMode';
import { useOverviewDrawing } from './overviewDrawing';
import { ScrollVelocityTracker, glide, isFlick, shouldSnapToFit } from './documentMomentum';
import { useAnnotationPageSync } from './useAnnotationPageSync';
import type { NotebookCameraGeometry } from './notebookCameraGeometry';

// Keep the teacher's pen settings while individual student boards mount/unmount.
const boardToolPreferences = new Map<string, Record<Tool, ToolSettings>>();
const ZOOM_BUTTON_FACTOR = 1.25;
interface DocumentTransform { zoom: number; revision: number; scroll: DocumentScroll | null }

/** The part of the page list left visible between floating control islands. */
function readScrollViewport(element: HTMLElement) {
  const style = getComputedStyle(element);
  const top = parseFloat(style.paddingTop) || 0;
  const bottom = parseFloat(style.paddingBottom) || 0;
  return {
    top,
    height: Math.max(0, element.clientHeight - top - bottom),
    width: Math.max(0, element.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0)),
  };
}

// The continuous rail is ordered, even for mixed PDF sizes. Include one
// neighbour on either side for a viewport that falls entirely inside a gap.
function* pagesNearViewport(elements: Map<number, HTMLElement>, count: number, top: number, bottom: number) {
  let first = 0, end = count;
  while (first < end) {
    const mid = Math.floor((first + end) / 2);
    const page = elements.get(mid);
    if (!page || page.offsetTop + page.offsetHeight >= top) end = mid;
    else first = mid + 1;
  }
  for (let index = Math.max(0, first - 1); index < count; index++) {
    const page = elements.get(index);
    if (!page) continue;
    yield [index, page] as const;
    if (page.offsetTop > bottom) break;
  }
}

/** iPhone and iPad, including iPadOS that reports itself as a Mac. */
const appleTouchDevice = typeof navigator !== 'undefined'
  && (/iP(hone|ad|od)/.test(navigator.platform) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

/**
 * Sets the scroll that belongs to a layout committed in the same frame.
 * iOS Safari scrolls an overflow element on its own thread, so a scroll set
 * from script reached the screen a few frames after the new, larger layout:
 * every pinch ended by flashing the wrong part of the page. With overflow
 * hidden the position changes together with the layout; native scrolling
 * returns two frames later, at the same position.
 */
function setScrollWithLayout(root: HTMLElement, scroll: DocumentScroll) {
  if (!appleTouchDevice) {
    root.scrollLeft = scroll.left;
    root.scrollTop = scroll.top;
    return;
  }
  const overflow = root.style.overflow;
  root.style.overflow = 'hidden';
  root.scrollLeft = scroll.left;
  root.scrollTop = scroll.top;
  window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
    if (root.style.overflow !== 'hidden') return;
    const left = root.scrollLeft, top = root.scrollTop;
    root.style.overflow = overflow;
    root.scrollLeft = left;
    root.scrollTop = top;
  }));
}

/** Keyboard keys that pick a tool, by physical key. */
const TOOL_KEYS: Readonly<Record<string, Tool>> = {
  KeyV: 'select', KeyT: 'text', KeyP: 'pen', KeyB: 'pen', KeyE: 'erase', KeyM: 'highlighter',
  KeyH: 'pan', KeyL: 'line', KeyA: 'arrow', KeyR: 'rect', KeyO: 'ellipse',
};

export interface LiveBoardBackground {
  source: CanvasImageSource;
  width: number;
  height: number;
  notebookView?: NotebookCameraGeometry | null;
}


/**
 * The lesson board: toolbar, canvas, page switcher, zoom, and (for the host)
 * follow-the-teacher.
 *
 * <p>Serves the shared board by default; only the target differs for a screen
 * share overlay. The answers panel is passed in as `overlay` so it floats over
 * the board without resizing it.
 */
export function WhiteboardPanel({
  classId,
  actorId,
  isHost,
  targetType = 'WHITEBOARD',
  targetId = 'board-1',
  sourceAspect = null,
  canAnnotate = true,
  document: providedPdfDocument = null,
  liveBackground = null,
  fileAction,
  hostActions,
  overlay,
  active = true,
  compactPreview = false,
  automaticPageAnalysisEnabled = false,
  followStudent = false,
  addPageRequest = 0,
  observedPage,
  onPageChange,
  onSaveLessonDocuments,
  savingLessonDocuments = false,
  lessonDocumentsStatus = null,
  lessonDocumentsError = false,
}: {
  classId: string;
  actorId: string;
  isHost: boolean;
  targetType?: AnnotationTargetType;
  targetId?: string;
  sourceAspect?: number | null;
  canAnnotate?: boolean;
  /** A loaded PDF whose pages sit under the marks. */
  document?: PdfDoc | null;
  /** Live camera frame rendered in the same coordinate system as the marks. */
  liveBackground?: LiveBoardBackground | null;
  /** The classroom's real workbook upload action. */
  fileAction?: ReactNode;
  /** Extra teacher-only buttons next to "clear all" (e.g. Answers). */
  hostActions?: ReactNode;
  /** Floats over the board area, below the toolbar. */
  overlay?: ReactNode;
  /** False while another board is on screen: pauses polling, keeps state. */
  active?: boolean;
  /** Read-only overview with an independent local pan/zoom for each pupil. */
  compactPreview?: boolean;
  automaticPageAnalysisEnabled?: boolean;
  /** Teacher opt-in: reproduce the owner's visible document region. */
  followStudent?: boolean;
  /** Each increase adds one blank page to this board (the button on a pupil's card). */
  addPageRequest?: number;
  /** Page currently being viewed by the student who owns this board. */
  observedPage?: number;
  /** Teacher's actual local page, independent of the pupil's reported page. */
  onPageChange?: (index: number) => void;
  onSaveLessonDocuments?: () => void;
  savingLessonDocuments?: boolean;
  lessonDocumentsStatus?: string | null;
  lessonDocumentsError?: boolean;
}) {
  const { t, language } = useI18n();
  // isHost is the local participant's role. PDF controls remain account-specific.
  const ownerPdfControls = canPreviewBoard(actorId);
  const nativeScroll = isHost || ownerPdfControls;
  const camera = targetType === 'NOTEBOOK_CAMERA';
  const pdfDocument = camera ? null : providedPdfDocument;
  const cameraBackground = camera && liveBackground && Number.isFinite(liveBackground.width) && liveBackground.width > 0
    && Number.isFinite(liveBackground.height) && liveBackground.height > 0 ? liveBackground : null;
  // Personal ink previews go only to the owner and host; durable marks are
  // authorized by the server. Personal boards never follow the shared view.
  const personal = isPersonalBoard(targetId);
  const ownerId = personalBoardOwner(targetId);
  const studentFollowRequested = isHost && personal && followStudent;
  // Show the saved Kolyn feedback beside every visible personal page, including
  // each pupil tile in the four-student overview. Only pupil-viewport mirroring
  // suppresses it, because that view must reproduce the pupil's exact viewport.
  const showPageAnalysis = isHost && Boolean(ownerId) && targetType === 'WHITEBOARD'
    && automaticPageAnalysisEnabled && !studentFollowRequested;
  const pageAnalyses = useSavedPageAnalyses(classId, ownerId ?? undefined, targetId, showPageAnalysis && active, nativeScroll);
  // Owner's light room: the shared board shows the common workbook's
  // solutions beside each page, like a pupil's board does. Nothing is checked
  // there, so the column appears only once there are solutions to show.
  const sharedSolutionsWanted = isHost && lightBoardTheme(actorId) && !personal && !compactPreview
    && targetType === 'WHITEBOARD' && !camera;
  const commonSolutions = useWorkbookSolutions(classId, undefined, sharedSolutionsWanted && active, true, true);
  const sharedSolutionSheets = sharedSolutionsWanted && commonSolutions.length > 0;
  const pageSolutions = useWorkbookSolutions(classId, ownerId ?? undefined, showPageAnalysis && active, nativeScroll);
  // A phone has no room for a sheet beside the page: the page takes the
  // whole width there and the checks stay in Kolyn and in the tiles of "All".
  const phoneScreen = usePhoneScreen();
  const showSheets = (showPageAnalysis || sharedSolutionSheets) && !(phoneScreen && !compactPreview);
  const checkScope = JSON.stringify([classId, actorId, targetId]);
  const currentCheckScope = useRef<string | null>(null);
  useLayoutEffect(() => {
    currentCheckScope.current = showPageAnalysis && active && !savingLessonDocuments ? checkScope : null;
    return () => { currentCheckScope.current = null; };
  }, [checkScope, showPageAnalysis, active, savingLessonDocuments]);
  // In "All students" one tool island serves every pupil's board, so the
  // tools come from there for as long as this board is one of the tiles.
  const overviewDrawing = useOverviewDrawing();
  const sharedTools = compactPreview ? overviewDrawing : null;
  const [ownTool, setOwnTool] = useState<Tool>('pen');
  const [ownToolSettings, setOwnToolSettings] = useState<Record<Tool, ToolSettings>>(
    () => boardToolPreferences.get(`${classId}:${actorId}`) ?? DEFAULT_TOOL_SETTINGS,
  );
  const [ownEraserMode, setOwnEraserMode] = useState<EraserMode>('partial');
  const [ownInputMode, changeOwnInputMode] = useAutoInputMode();
  const tool = sharedTools ? sharedTools.tool : ownTool;
  const setTool = sharedTools ? sharedTools.setTool : setOwnTool;
  const toolSettings = sharedTools ? sharedTools.toolSettings : ownToolSettings;
  const setToolSettings = sharedTools ? sharedTools.setToolSettings : setOwnToolSettings;
  const eraserMode = sharedTools ? sharedTools.eraserMode : ownEraserMode;
  const setEraserMode = sharedTools ? sharedTools.setEraserMode : setOwnEraserMode;
  const inputMode = sharedTools ? sharedTools.inputMode : ownInputMode;
  const changeInputMode = sharedTools ? sharedTools.changeInputMode : changeOwnInputMode;
  const [pages, setPages] = useState<BoardPages>(() => initialPages(1));
  useEffect(() => { if (active && isHost && onPageChange) onPageChange(pages.current); }, [active, isHost, onPageChange, pages.current]);
  const [previewViews, setPreviewViews] = useState<Record<number, PageView>>({});
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<'unavailable' | 'failed' | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportFailed, setExportFailed] = useState(false);
  const [layout, setLayout] = useBoardPageLayout(actorId);
  const pageHandles = useRef(new Map<number, PageSurfaceHandle>());
  const pageElements = useRef(new Map<number, HTMLElement>());
  const pagesRef = useRef(pages);
  pagesRef.current = pages;
  const currentPage = useCallback(() => pageHandles.current.get(pagesRef.current.current), []);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);
  const [documentTransform, setDocumentTransform] = useState<DocumentTransform>({ zoom: 1, revision: 0, scroll: null });
  const documentZoom = documentTransform.zoom;
  const setDocumentZoom = useCallback((zoom: number) => setDocumentTransform({ zoom, revision: 0, scroll: null }), []);
  const documentZoomRef = useRef(1);
  const committedDocumentZoom = useRef(1);
  useLayoutEffect(() => { committedDocumentZoom.current = documentZoom; }, [documentZoom]);
  const [documentView, setDocumentView] = useState<DocumentViewport>({ zoom: 1, x: .5, y: .5 });
  const documentViewRef = useRef(documentView);
  if (!nativeScroll) documentViewRef.current = documentView;
  const ownerViewTimer = useRef<number | null>(null);
  const localScrollRevision = useRef(0);
  const lastLocalScrollAt = useRef(Number.NEGATIVE_INFINITY);
  const markLocalScroll = useCallback(() => {
    localScrollRevision.current++;
    lastLocalScrollAt.current = performance.now();
  }, []);
  const localScrollInProgress = useCallback(() => performance.now() - lastLocalScrollAt.current < 240, []);
  // Keep the latest live view immediately, but do not rebuild all mounted
  // pages and KaTeX cards for each trackpad packet. Explicit navigation
  // remains synchronous; view broadcasts during scrolling are coalesced.
  const publishOwnerView = useCallback((value: DocumentViewport, defer = false) => {
    documentViewRef.current = value;
    const flush = () => {
      ownerViewTimer.current = null;
      const next = documentViewRef.current;
      setDocumentView(previous => previous.zoom === next.zoom
        && Math.abs(previous.x - next.x) < .0001 && Math.abs(previous.y - next.y) < .0001 ? previous : next);
    };
    if (defer) {
      if (ownerViewTimer.current === null) ownerViewTimer.current = window.setTimeout(flush, 80);
    } else {
      if (ownerViewTimer.current !== null) window.clearTimeout(ownerViewTimer.current);
      flush();
    }
  }, []);
  useEffect(() => () => {
    if (ownerViewTimer.current !== null) window.clearTimeout(ownerViewTimer.current);
    ownerViewTimer.current = null;
  }, [classId, targetType, targetId, active]);
  const pendingDocumentScroll = useRef<DocumentScroll | null>(null);
  const documentFrameRequest = useRef<number | null>(null);
  // Finger scrolling and its inertia move the DOM scroll directly, without a
  // React render per frame. Only zoom changes go through React.
  const scrollVelocity = useRef(new ScrollVelocityTracker());
  const momentumFrame = useRef<number | null>(null);
  const gestureZoomed = useRef(false);
  const documentGestureRevision = useRef(0);
  const appliedDocumentRevision = useRef(0);
  // While fingers pinch, the rail is only scaled on the GPU (like GoodNotes):
  // re-laying out every page and canvas per frame made zooming lag far behind
  // the fingers. The real zoom is committed once the fingers lift.
  const livePreview = useRef<{ zoom: number; scroll: DocumentScroll; railWidth: number } | null>(null);
  const documentCommitTimer = useRef<number | null>(null);
  /** Touches on the screen anywhere; only a live finger gesture uses the preview. */
  const fingersDown = useRef(0);
  /** The unclamped zoom of the fingers, and the rubber-band scale past the limits. */
  const gestureRawZoom = useRef<number | null>(null);
  const overshoot = useRef({ scale: 1, anchor: { x: 0, y: 0 } });
  const springFrame = useRef<number | null>(null);
  const railTransform = useRef({ x: 0, y: 0, scale: 1 });
  const baseRailWidthRef = useRef(0);
  /**
   * Paints the rail as the live preview (if any) composed with the rubber band
   * about the fingers. Recomputed from the current layout on every call, so a
   * commit in the middle of a spring-back does not make the page jump.
   */
  const fixedReviews = useRef(false);
  const paintRail = useCallback(() => {
    const rail = railRef.current, root = scrollRef.current;
    if (!rail || !root) return;
    let value = { x: 0, y: 0, scale: 1 };
    const base = livePreview.current, target = pendingDocumentScroll.current;
    if (base && target) {
      const viewportWidth = readScrollViewport(root).width;
      value = documentPreviewTransform(base, { zoom: documentZoomRef.current, scroll: target,
        railWidth: documentRailWidth(baseRailWidthRef.current, viewportWidth, documentZoomRef.current) });
    }
    const band = overshoot.current;
    if (band.scale !== 1) {
      // Where the rail would sit without any transform, in client pixels.
      const rect = rail.getBoundingClientRect(), applied = railTransform.current;
      value = overshootRailTransform(value, band.scale, band.anchor, { x: rect.left - applied.x, y: rect.top - applied.y });
    }
    railTransform.current = value;
    if (fixedReviews.current) {
      // The review column is interface: undo the rail's preview transform for
      // each card, so it keeps its place and size while the paper zooms.
      const origin = (element: HTMLElement | null) => {
        let x = 0, y = 0;
        for (let node = element; node; node = node.offsetParent as HTMLElement | null) { x += node.offsetLeft; y += node.offsetTop; }
        return { x, y };
      };
      const still = value.scale === 1 && value.x === 0 && value.y === 0, start = still ? null : origin(rail);
      for (const card of rail.querySelectorAll<HTMLElement>('.kolin-saved-page--inline')) {
        if (!start) { card.style.transform = ''; card.style.transformOrigin = ''; continue; }
        const place = origin(card), x = place.x - start.x, y = place.y - start.y, inverse = 1 / value.scale;
        card.style.transformOrigin = '0 0';
        card.style.transform = `translate(${x * (inverse - 1) - value.x * inverse}px, ${y * (inverse - 1) - value.y * inverse}px) scale(${inverse})`;
      }
    }
    if (value.scale === 1 && value.x === 0 && value.y === 0) {
      const transformed = rail.style.transform !== '';
      rail.style.transform = ''; rail.style.transformOrigin = ''; rail.style.willChange = '';
      // Pages kept their canvases through the gesture; let them redraw for this layout now.
      if (transformed) root.dispatchEvent(new Event(DOCUMENT_MEASURE_EVENT));
    } else {
      rail.style.transformOrigin = '0 0';
      rail.style.transform = `translate(${value.x}px, ${value.y}px) scale(${value.scale})`;
    }
  }, []);
  const stopSpring = useCallback(() => {
    if (springFrame.current !== null) window.cancelAnimationFrame(springFrame.current);
    springFrame.current = null;
  }, []);
  /** Springs a rubber-banded page back to the zoom limit, easing out. */
  const springBack = useCallback(() => {
    stopSpring();
    const from = overshoot.current.scale, anchor = overshoot.current.anchor, started = performance.now();
    if (from === 1) return;
    const step = (now: number) => {
      const progress = Math.min(1, (now - started) / ZOOM_SPRING_MS), eased = 1 - (1 - progress) ** 3;
      overshoot.current = { scale: progress >= 1 ? 1 : from + (1 - from) * eased, anchor };
      paintRail();
      springFrame.current = progress >= 1 ? null : window.requestAnimationFrame(step);
    };
    springFrame.current = window.requestAnimationFrame(step);
  }, [paintRail, stopSpring]);
  const clearLivePreview = useCallback(() => {
    livePreview.current = null;
    paintRail();
  }, [paintRail]);
  const cancelDocumentFrame = useCallback(() => {
    if (documentFrameRequest.current !== null) window.cancelAnimationFrame(documentFrameRequest.current);
    documentFrameRequest.current = null;
    if (documentCommitTimer.current !== null) window.clearTimeout(documentCommitTimer.current);
    documentCommitTimer.current = null;
    pendingDocumentScroll.current = null;
    documentZoomRef.current = committedDocumentZoom.current;
    clearLivePreview();
  }, [clearLivePreview]);
  const stopMomentum = useCallback(() => {
    if (momentumFrame.current !== null) window.cancelAnimationFrame(momentumFrame.current);
    momentumFrame.current = null;
  }, []);
  const remoteDocumentView = useRef<{ value: DocumentViewport; page: number; localScrollRevision?: number } | null>(null);
  const lastRemoteDocumentView = useRef<{ value: DocumentViewport; page: number } | null>(null);
  const fitViewport = useRef({ width: 0, height: 0 });
  const [remoteViewRevision, setRemoteViewRevision] = useState(0);
  const [stageViewport, setStageViewport] = useState({ width: 0, height: 0 });
  const [canvasGeometry, setCanvasGeometry] = useState<Record<number, {
    viewport: { width: number; height: number }; aspect: number | null;
  }>>({});
  const reportCanvasGeometry = useCallback((index: number, viewport: { width: number; height: number }, aspect: number | null) => {
    setCanvasGeometry(current => {
      const previous = current[index];
      return previous?.aspect === aspect && previous.viewport.width === viewport.width && previous.viewport.height === viewport.height
        ? current : { ...current, [index]: { viewport, aspect } };
    });
  }, []);
  const [pupilSnapshot, setPupilSnapshot] = useState<StudentViewSnapshot | null>(null);
  const receiveDocumentView = useCallback((value: DocumentViewport, page: number) => {
    cancelDocumentFrame();
    remoteDocumentView.current = { value, page };
    lastRemoteDocumentView.current = { value, page };
    documentZoomRef.current = value.zoom;
    setDocumentZoom(value.zoom);
    setRemoteViewRevision(current => current + 1);
  }, [cancelDocumentFrame, setDocumentZoom]);

  const hostUserId = useHostUserId(classId);
  // Pilot boards (the owner's lessons and the sandbox) use the forgiving pinch.
  const stundoLook = useProductMode() === 'STUNDO';
  const lightTheme = stundoLook || lightBoardTheme(actorId, isHost ? null : hostUserId);
  const boardPilot = useBoardPreview() || canPreviewBoard(actorId) || canPreviewBoard(hostUserId);
  useEffect(() => { setAdaptivePinch(boardPilot); }, [boardPilot]);
  const pupilView = useStudentView({
    classId, boardId: targetId, targetType: camera ? 'NOTEBOOK_CAMERA' : 'WHITEBOARD', actorId, isHost, hostUserId,
    active: active && personal && (targetType === 'WHITEBOARD' || camera),
    followEnabled: studentFollowRequested, snapshot: pupilSnapshot,
  });
  // A hidden tile or a short connection interruption retains its last viewport.
  const rememberedStudentView = useRef<{ key: string; value: StudentViewSnapshot | null }>({ key: '', value: null });
  const studentViewKey = `${classId}:${targetType}:${targetId}:${actorId}:${isHost}:${hostUserId}`;
  if (rememberedStudentView.current.key !== studentViewKey) rememberedStudentView.current = { key: studentViewKey, value: null };
  if (pupilView.remoteView) rememberedStudentView.current.value = pupilView.remoteView;
  const studentView = studentFollowRequested ? pupilView.remoteView ?? rememberedStudentView.current.value : null;
  const manualView = useRef<{ pages: BoardPages; zoom: number; document: DocumentViewport } | null>(null);
  useLayoutEffect(() => {
    if (studentFollowRequested) {
      manualView.current ??= { pages: pagesRef.current, zoom: documentZoomRef.current, document: documentViewRef.current };
    } else if (manualView.current) {
      const previous = manualView.current;
      manualView.current = null;
      setPages(current => ({ ...previous.pages, count: Math.max(current.count, previous.pages.count) }));
      documentZoomRef.current = previous.zoom;
      setDocumentZoom(previous.zoom);
      if (nativeScroll) publishOwnerView(previous.document);
      else setDocumentView(previous.document);
      remoteDocumentView.current = { value: { ...previous.document, zoom: previous.zoom }, page: previous.pages.current };
      lastRemoteDocumentView.current = null;
      pendingDocumentScroll.current = null;
    }
  }, [studentFollowRequested, nativeScroll, publishOwnerView]);
  const getBoardSize = useCallback((index = pagesRef.current.current) => {
    const size = pageHandles.current.get(index)?.canvas()?.getSize();
    if (size && size.width > 0 && size.height > 0) return size;
    const element = pageElements.current.get(index);
    return { width: element?.clientWidth ?? 0, height: element?.clientHeight ?? 0 };
  }, []);

  // Open on the pupil's page once. Later page changes only move the teacher
  // when they explicitly enabled following, never during manual inspection.
  const openedObservedPage = useRef(false);
  // Several native scroll events can select different pages before React
  // commits. Only explicit navigation should align the owner's rail.
  const ownerAlignTarget = useRef<number | null>(null);
  const beginOwnerNavigation = useCallback(() => {
    openedObservedPage.current = true;
    ownerAlignTarget.current = null;
    markLocalScroll();
    stopMomentum();
  }, [markLocalScroll, stopMomentum]);
  useEffect(() => {
    if (camera || !isHost || !personal || observedPage === undefined || openedObservedPage.current || studentFollowRequested) return;
    openedObservedPage.current = true;
    if (nativeScroll) ownerAlignTarget.current = observedPage;
    setPages((current) => goToPage(ensurePageCount(current, observedPage + 1), observedPage));
  }, [camera, isHost, personal, observedPage, studentFollowRequested, nativeScroll]);

  const { publish: publishPersonalView } = useClassEvents(classId, VIEW_TOPIC, () => undefined);
  useEffect(() => {
    if (camera || isHost || !personal || ownerId !== actorId || !active) return;
    let reported = describeView(pages, viewOf(pages), getBoardSize(), targetId, false);
    const send = () => {
      reported = describeView(pages, viewOf(pages), getBoardSize(), targetId, false);
      void publishPersonalView(viewEvent(classId, { ...reported, active: document.visibilityState !== 'hidden' }), true, hostUserId ? [hostUserId] : []);
    };
    send();
    document.addEventListener('visibilitychange', send);
    const timer = window.setInterval(send, 2000);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', send);
      void publishPersonalView(viewEvent(classId, { ...reported, active: false }), true, hostUserId ? [hostUserId] : []);
    };
  }, [camera, isHost, personal, ownerId, actorId, active, classId, pages, targetId, getBoardSize, publishPersonalView, hostUserId]);

  const view = compactPreview ? previewViews[pages.current] ?? DEFAULT_VIEW : viewOf(pages);
  const follow = useFollowTeacher({
    classId,
    boardId: targetId,
    isHost,
    hostUserId,
    pages,
    setPages,
    getBoardSize,
    active,
    enabled: !personal && !camera,
    documentView: layout === 'continuous' && targetType === 'WHITEBOARD' ? { ...documentView, zoom: documentZoom } : undefined,
    onDocumentView: receiveDocumentView,
  });
  const locked = navigationLocked(isHost, follow.following) || studentFollowRequested;
  const annotationAllowed = canAnnotate && !studentFollowRequested;
  // A teacher browsing all pupils must be able to scroll each PDF with a
  // finger inside that pupil's tile. This uses the existing continuous-document
  // gesture pipeline, but never changes the pupil's page or the teacher's
  // focused-board layout preference.
  // Where the teacher writes on the tiles (shared tools), a board without a
  // workbook scrolls through its pages too: its page buttons are hidden there,
  // so a page added to a pupil would otherwise be the only one in reach.
  const overviewWorkbookScroll = compactPreview && (Boolean(pdfDocument) || Boolean(sharedTools)) && !studentFollowRequested;
  const continuous = targetType === 'WHITEBOARD' && (studentFollowRequested
    ? studentView?.layout === 'continuous'
    : overviewWorkbookScroll || (!compactPreview && (canAnnotate || follow.followLayout === 'continuous')
      && (follow.followLayout ?? layout) === 'continuous'));

  useLayoutEffect(() => {
    if (!studentView) return;
    openedObservedPage.current = true;
    setPages(current => goToPage(ensurePageCount(current, studentView.pageCount), studentView.page));
    pendingDocumentScroll.current = null;
    remoteDocumentView.current = null;
  }, [studentView]);

  useEffect(() => {
    const element = stageRef.current;
    if (!element) return;
    const measure = () => {
      const next = { width: element.clientWidth, height: element.clientHeight };
      if (next.width > 0 && next.height > 0) setStageViewport(previous =>
        previous.width === next.width && previous.height === next.height ? previous : next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const studentFrame = studentView ? fitStudentViewport(studentView.viewport, stageViewport) : null;
  const studentFrameStyle: CSSProperties | undefined = studentView ? {
    inset: 'auto', left: studentFrame?.left ?? 0, top: studentFrame?.top ?? 0,
    width: studentView.viewport.width, height: studentView.viewport.height,
    transform: `scale(${studentFrame ? studentFrame.width / studentView.viewport.width : 1})`,
    transformOrigin: 'top left', visibility: studentFrame ? 'visible' : 'hidden',
  } : undefined;

  const [pageStatuses, setPageStatuses] = useState<Record<number, PageSurfaceStatus>>({});
  const reportPageStatus = useCallback((index: number, status: PageSurfaceStatus) => {
    setPageStatuses(current => {
      const previous = current[index];
      return previous?.canUndo === status.canUndo && previous.canRedo === status.canRedo
        && previous.loadingPdfPage === status.loadingPdfPage ? current : { ...current, [index]: status };
    });
  }, []);
  const status = pageStatuses[pages.current];
  const loadingPdfPage = status?.loadingPdfPage ?? false;
  const board = {
    canUndo: status?.canUndo ?? false, canRedo: status?.canRedo ?? false,
    undo: () => currentPage()?.board.undo(), redo: () => currentPage()?.board.redo(),
    clearMine: () => currentPage()?.board.clearMine(), clearAll: () => currentPage()?.board.clearAll(),
  };
  const reportOverviewHistory = sharedTools?.report;
  const boardRef = useRef(board);
  boardRef.current = board;
  useEffect(() => {
    if (!reportOverviewHistory || !active) return undefined;
    reportOverviewHistory(`${targetType}:${targetId}`, { canUndo: board.canUndo, canRedo: board.canRedo,
      undo: () => void boardRef.current.undo(), redo: () => void boardRef.current.redo(),
      clearMine: () => void boardRef.current.clearMine() });
    return () => reportOverviewHistory(`${targetType}:${targetId}`, null);
  }, [reportOverviewHistory, active, targetType, targetId, board.canUndo, board.canRedo]);
  const { lasers, sendLaser: broadcastLaser } = useLaserPointers(classId, targetId);
  const sendLaser = personal || camera ? undefined : broadcastLaser;

  // --- Pages ----------------------------------------------------------------
  const receivePageCount = useCallback((count: number, reset = false) => setPages(current =>
    reset ? goToPage({ ...current, count: Math.max(1, count) }, current.current) : ensurePageCount(current, count)), []);
  const pageSync = useAnnotationPageSync({ classId, targetType, targetId, actorId, isHost, hostUserId, active,
    documentPageCount: isPersonalWorkbookBoard(targetId) ? pdfDocument?.pageCount : undefined,
    onPageCount: receivePageCount });

  // A PDF sets the floor for the page count; blank pages can still be added after it.
  useEffect(() => {
    if (pdfDocument) setPages((current) => ensurePageCount(current, pdfDocument.pageCount));
  }, [pdfDocument]);

  const [pageHeight, setPageHeight] = useState(500);
  const [pageWidth, setPageWidth] = useState(800);
  const coarsePointer = useCoarsePointer();
  const [pageAspects, setPageAspects] = useState<Record<number, number>>({});
  const aspectCache = useRef<Record<number, number>>({});
  const geometryAnchor = useRef<{ index: number; ratio: number; localScrollRevision: number } | null>(null);
  const [visitedPages, setVisitedPages] = useState(() => new Set([0]));
  const [visiblePages, setVisiblePages] = useState(() => new Set([0]));
  const scrollSelected = useRef<number | null>(null);
  const drawingPage = useRef<number | null>(null);
  const pointerScrollStart = useRef(0);
  const gapContacts = useRef(new Map<number, { x: number; y: number }>());
  const documentContacts = useRef(new Map<number, { x: number; y: number }>());
  const twoFingerNavigation = useRef(new TwoFingerNavigation());
  const documentNavigationActive = useRef(false);
  const surfacePointers = useRef(new Set<number>());
  const penPointers = useRef(new Set<number>());
  const nativePenPages = useRef(new Set<number>());
  const lastPenContact = useRef(Number.NEGATIVE_INFINITY);
  const noteDocumentPenContact = (index: number, pressed: boolean) => {
    lastPenContact.current = Date.now();
    if (!pressed) { nativePenPages.current.delete(index); return; }
    nativePenPages.current.add(index);
    stopMomentum();
    cancelDocumentFrame();
    gapContacts.current.clear(); documentContacts.current.clear();
    twoFingerNavigation.current.reset();
    documentNavigationActive.current = false;
    for (const handle of pageHandles.current.values()) handle.canvas()?.setDocumentNavigation?.(false);
  };
  useLayoutEffect(() => {
    const release = () => {
      stopMomentum();
      cancelDocumentFrame();
      gapContacts.current.clear(); documentContacts.current.clear(); surfacePointers.current.clear(); penPointers.current.clear(); nativePenPages.current.clear();
      twoFingerNavigation.current.reset();
      documentNavigationActive.current = false;
      for (const handle of pageHandles.current.values()) handle.canvas()?.setDocumentNavigation?.(false);
    };
    if (!continuous || locked || !active) release();
    window.addEventListener('blur', release);
    return () => { window.removeEventListener('blur', release); release(); };
  }, [continuous, locked, active, classId, targetType, targetId, cancelDocumentFrame]);
  const layoutWidth = studentView?.layout === 'continuous' ? studentView.viewport.width : pageWidth;
  const layoutHeight = studentView?.layout === 'continuous' ? Math.max(1, Math.round(studentView.viewport.height * .92)) : pageHeight;
  // In the owner's light room the tiles of "All" keep their sheet fixed too:
  // a pinch enlarges the paper, the sheet beside it stays as it is.
  const fixedReviewColumn = boardPilot && continuous && showSheets && (!compactPreview || lightTheme);
  fixedReviews.current = fixedReviewColumn;
  const reviewGap = showSheets ? compactPreview ? 8 : 12 : 0;
  const compactColumns = compactPreview && showSheets
    ? compactPageReviewColumns(layoutWidth, layoutHeight, A4_PORTRAIT_ASPECT, reviewGap)
    : null;
  const reviewWidth = !showSheets ? 0 : compactColumns?.reviewWidth
    ?? Math.max(165, Math.min(340, Math.round(layoutWidth * .32)));
  const reviewExtra = reviewWidth + reviewGap;
  const paperLayoutWidth = compactColumns?.paperWidth ?? (showSheets
    ? Math.max(140, layoutWidth - reviewExtra)
    : layoutWidth);
  // On iPad the scrolling document fits the page width, like a notebook app:
  // the page fills the screen and the pupil scrolls down instead of writing
  // on a small letterboxed sheet. Answer checks keep their column on the
  // right, and the page takes the rest. Followed views keep their own fit.
  // The owner's light room shows the whole page instead, except on a phone,
  // where a whole page in landscape would be the size of a stamp.
  const fitPageWidth = coarsePointer && continuous && !studentView && !compactPreview && (!lightTheme || phoneScreen);
  const fitHeight = fitPageWidth ? Number.POSITIVE_INFINITY : layoutHeight;
  const basePageSizes = useMemo(() => Array.from({ length: pages.count }, (_, index) => documentPageSize(paperLayoutWidth, fitHeight,
    pageAspects[index] ?? (sourceAspect && Number.isFinite(sourceAspect) && sourceAspect > 0 ? sourceAspect : A4_PORTRAIT_ASPECT))),
  [pages.count, paperLayoutWidth, fitHeight, pageAspects, sourceAspect]);
  const baseRailWidth = Math.max(...basePageSizes.map(size => size.width), compactColumns?.paperWidth ?? 0) + reviewExtra;
  baseRailWidthRef.current = baseRailWidth;
  const baseRailHeight = useMemo(() => basePageSizes.reduce((sum, size) => sum + size.height, 0)
    + 24 * Math.max(0, basePageSizes.length - 1), [basePageSizes]);
  const displayedDocumentZoom = studentView?.layout === 'continuous'
    ? documentZoomForStudentRegion(studentView.region, studentView.viewport, basePageSizes[studentView.page] ?? basePageSizes[0]) ?? documentZoom
    : documentZoom;
  const railWidth = documentRailWidth(baseRailWidth, layoutWidth, displayedDocumentZoom);
  const pageGap = studentView?.layout === 'continuous' && studentView.pageGap !== undefined
    ? studentView.pageGap * (basePageSizes[studentView.page] ?? basePageSizes[0]).width * displayedDocumentZoom
    : 24 * displayedDocumentZoom;
  const rememberDocumentView = useCallback((zoom = documentZoomRef.current) => {
    const root = scrollRef.current, element = pageElements.current.get(pagesRef.current.current);
    if (!root || !element || element.offsetWidth <= 0 || element.offsetHeight <= 0) return;
    const viewport = readScrollViewport(root), style = getComputedStyle(root);
    const left = parseFloat(style.paddingLeft) || 0;
    const value = {
      zoom,
      x: Math.max(-10, Math.min(10, (root.scrollLeft + left + viewport.width / 2 - element.offsetLeft) / element.offsetWidth)),
      y: Math.max(-10, Math.min(10, (root.scrollTop + viewport.top + viewport.height / 2 - element.offsetTop) / element.offsetHeight)),
    };
    if (nativeScroll) publishOwnerView(value, localScrollInProgress());
    else setDocumentView(previous => Object.keys(value).every(key => Math.abs(value[key as keyof DocumentViewport] - previous[key as keyof DocumentViewport]) < .0001) ? previous : value);
  }, [nativeScroll, publishOwnerView, localScrollInProgress]);
  /** Lays the document out once at the pending zoom; the preview transform is dropped in the same paint. */
  const commitDocumentFrame = useCallback(() => {
    if (documentCommitTimer.current !== null) window.clearTimeout(documentCommitTimer.current);
    documentCommitTimer.current = null;
    if (!pendingDocumentScroll.current) return;
    if (penPointers.current.size > 0 || nativePenPages.current.size > 0) { cancelDocumentFrame(); return; }
    // A commit carries its own zoom and scroll. A later input packet must not
    // apply its newer scroll to an older React layout that is still committing.
    setDocumentTransform({ zoom: documentZoomRef.current, revision: documentGestureRevision.current,
      scroll: { ...pendingDocumentScroll.current } });
  }, [cancelDocumentFrame]);
  /** Shows the pending zoom and scroll as one transform of the already laid-out rail. */
  const scheduleDocumentPreview = useCallback(() => {
    const frame = () => {
      documentFrameRequest.current = null;
      const root = scrollRef.current, rail = railRef.current, target = pendingDocumentScroll.current;
      if (!root || !rail) return;
      if (penPointers.current.size > 0 || nativePenPages.current.size > 0) { cancelDocumentFrame(); return; }
      // Mouse wheel, buttons and remote views have no fingers to keep up with: lay out right away.
      if (fingersDown.current === 0) { if (target) commitDocumentFrame(); return; }
      if (target) livePreview.current ??= { zoom: committedDocumentZoom.current,
        scroll: { left: root.scrollLeft, top: root.scrollTop },
        railWidth: documentRailWidth(baseRailWidth, readScrollViewport(root).width, committedDocumentZoom.current) };
      paintRail();
    };
    // Fingers: paint with this touch, not on the next frame. Touches arrive
    // once per frame, so waiting for a frame skipped one, then moved twice.
    if (fingersDown.current > 0) {
      if (documentFrameRequest.current !== null) window.cancelAnimationFrame(documentFrameRequest.current);
      frame();
      return;
    }
    if (documentFrameRequest.current !== null) return;
    documentFrameRequest.current = window.requestAnimationFrame(frame);
  }, [baseRailWidth, cancelDocumentFrame, commitDocumentFrame, paintRail]);
  useEffect(() => {
    const track = (event: TouchEvent) => {
      fingersDown.current = event.touches.length;
      if (fingersDown.current >= 2 || event.type === 'touchstart') return;
      // The pinch is over: forget the fingers' unclamped zoom and spring back.
      gestureRawZoom.current = null;
      if (overshoot.current.scale !== 1 && springFrame.current === null) springBack();
      if (fingersDown.current === 0 && livePreview.current) commitDocumentFrame();
    };
    const options = { capture: true, passive: true };
    for (const type of ['touchstart', 'touchend', 'touchcancel'] as const) window.addEventListener(type, track, options);
    return () => { for (const type of ['touchstart', 'touchend', 'touchcancel'] as const) window.removeEventListener(type, track, options); };
  }, [commitDocumentFrame, springBack]);
  const applyDocumentGesture = useCallback(({ scale, anchor, pan }: DocumentGesture) => {
    const root = scrollRef.current;
    if (!continuous || locked || !active || !root || penPointers.current.size > 0 || nativePenPages.current.size > 0 || !Number.isFinite(scale) || scale <= 0) return;
    if (nativeScroll) beginOwnerNavigation();
    const zoom = documentZoomRef.current, fingers = fingersDown.current >= 2;
    const raw = (fingers ? gestureRawZoom.current ?? zoom : zoom) * scale, nextZoom = clampZoom(raw);
    gestureRawZoom.current = fingers ? raw : null;
    if (fingers) {
      stopSpring();
      const band = zoomRubberBand(raw / nextZoom), bandChanged = band !== overshoot.current.scale;
      overshoot.current = { scale: band, anchor: { x: anchor.x, y: anchor.y } };
      if (bandChanged || band !== 1) scheduleDocumentPreview();
    }
    const rect = root.getBoundingClientRect(), style = getComputedStyle(root);
    const origin = { x: parseFloat(style.paddingLeft) || 0, y: parseFloat(style.paddingTop) || 0 };
    const viewport = readScrollViewport(root);
    const nextRailWidth = documentRailWidth(baseRailWidth, viewport.width, nextZoom);
    const nextRailHeight = baseRailHeight * nextZoom;
    const previousScroll = pendingDocumentScroll.current ?? { left: root.scrollLeft, top: root.scrollTop };
    const scroll = zoomDocumentScroll({ zoom, nextZoom,
      scroll: previousScroll, origin,
      railWidth: documentRailWidth(baseRailWidth, viewport.width, zoom), nextRailWidth,
      anchor: { x: anchor.x - rect.left, y: anchor.y - rect.top }, pan,
      maxScroll: documentScrollBounds({ width: nextRailWidth, height: nextRailHeight }, viewport),
      page: { width: baseRailWidth * nextZoom, viewportWidth: viewport.width } });
    if (nextZoom === zoom && scroll.left === previousScroll.left && scroll.top === previousScroll.top) return;
    if (nextZoom === zoom && !pendingDocumentScroll.current && documentFrameRequest.current === null) {
      root.scrollLeft = scroll.left;
      root.scrollTop = scroll.top;
      scrollVelocity.current.add({ time: performance.now(), left: root.scrollLeft, top: root.scrollTop });
      return;
    }
    gestureZoomed.current = true;
    scrollVelocity.current.reset();
    pendingDocumentScroll.current = scroll;
    documentZoomRef.current = nextZoom;
    documentGestureRevision.current++;
    if (documentCommitTimer.current !== null) window.clearTimeout(documentCommitTimer.current);
    documentCommitTimer.current = fingersDown.current > 0 ? window.setTimeout(commitDocumentFrame, DOCUMENT_COMMIT_IDLE_MS) : null;
    scheduleDocumentPreview();
  }, [continuous, locked, active, baseRailWidth, baseRailHeight, commitDocumentFrame, scheduleDocumentPreview, stopSpring, nativeScroll, beginOwnerNavigation]);
  useEffect(() => {
    const root = scrollRef.current;
    if (targetType !== 'WHITEBOARD' || !root) return;
    const wheel = (event: WheelEvent) => {
      // A review is an independent scrollport, including its heading and
      // expanded solution. Never route its wheel to the document gesture code.
      if ((event.target as Element).closest('.kolin-saved-page')) return;
      if (nativeScroll && continuous && !event.ctrlKey && !event.metaKey) {
        if ((event.target as Element).closest('input, textarea, select, [contenteditable="true"]')) return;
        if (locked || !active || drawingPage.current !== null) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        beginOwnerNavigation();
        return;
      }
      // Page surfaces handle their own wheel. This also covers blank margins
      // around a page without applying the same event twice.
      if ((event.target as Element).closest('.whiteboard__surface')) return;
      if ((event.target as Element).closest('input, textarea, select, [contenteditable="true"]')) return;
      if (!event.ctrlKey && !event.metaKey) {
        if (drawingPage.current !== null || locked || !active) {
          event.preventDefault(); event.stopPropagation();
        }
        return;
      }
      event.preventDefault(); event.stopPropagation();
      if (drawingPage.current !== null || locked || !active) return;
      const scale = wheelZoomScale(event, readScrollViewport(root).height), anchor = { x: event.clientX, y: event.clientY };
      if (continuous) applyDocumentGesture({ scale, anchor, pan: { x: 0, y: 0 } });
      else currentPage()?.canvas()?.zoomAt?.(scale, anchor);
    };
    root.addEventListener('wheel', wheel, { passive: false });
    return () => root.removeEventListener('wheel', wheel);
  }, [continuous, locked, active, targetType, applyDocumentGesture, currentPage, nativeScroll, beginOwnerNavigation]);
  useEffect(() => {
    setVisitedPages(current => current.has(pages.current) ? current : new Set([...current, pages.current]));
  }, [pages.current]);
  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const resize = () => {
      const viewport = readScrollViewport(element);
      const previous = fitViewport.current;
      if (continuous && !studentFollowRequested && previous.width > 0 && previous.height > 0 &&
          (Math.abs(previous.width - viewport.width) > .5 || Math.abs(previous.height - viewport.height) > .5) &&
          !pendingDocumentScroll.current && !remoteDocumentView.current
          && (!nativeScroll || !localScrollInProgress())) {
        remoteDocumentView.current = { value: { ...documentViewRef.current, zoom: documentZoomRef.current }, page: pagesRef.current.current,
          ...(nativeScroll ? { localScrollRevision: localScrollRevision.current } : {}) };
      }
      fitViewport.current = viewport;
      // The fixed review column is as tall as the visible area at most.
      element.style.setProperty('--kolyn-view-height', `${viewport.height}px`);
      element.style.setProperty('--kolyn-view-pad', getComputedStyle(element).paddingRight || '0px');
      if (element.clientHeight > 0) setPageHeight(Math.max(1, Math.round(viewport.height * .92)));
      if (element.clientWidth > 0) setPageWidth(Math.max(1, viewport.width));
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    return () => observer.disconnect();
  }, [continuous, studentFollowRequested, nativeScroll, localScrollInProgress]);
  const reportPageAspect = useCallback((index: number, aspect: number | null) => {
    if (!aspect || !Number.isFinite(aspect) || aspect <= 0 || aspectCache.current[index] === aspect) return;
    const root = scrollRef.current, selected = pageElements.current.get(pagesRef.current.current);
    if (nativeScroll && localScrollInProgress()) geometryAnchor.current = null;
    else if (continuous && !studentFollowRequested && root && selected && selected.offsetHeight > 0) geometryAnchor.current = {
      index: pagesRef.current.current, ratio: (root.scrollTop - selected.offsetTop) / selected.offsetHeight,
      localScrollRevision: localScrollRevision.current,
    };
    aspectCache.current = { ...aspectCache.current, [index]: aspect };
    setPageAspects(aspectCache.current);
  }, [continuous, studentFollowRequested, nativeScroll, localScrollInProgress]);
  useLayoutEffect(() => {
    const anchor = geometryAnchor.current, root = scrollRef.current;
    if (!continuous || studentFollowRequested) { geometryAnchor.current = null; return; }
    if (!anchor || !root) return;
    if (nativeScroll && (localScrollInProgress() || anchor.localScrollRevision !== localScrollRevision.current)) {
      geometryAnchor.current = null;
      return;
    }
    const element = pageElements.current.get(anchor.index);
    if (element) {
      const top = Math.max(0, element.offsetTop + anchor.ratio * element.offsetHeight);
      if (!nativeScroll || Math.abs(root.scrollTop - top) > .5) root.scrollTop = top;
    }
    geometryAnchor.current = null;
  }, [continuous, pageAspects, studentFollowRequested, nativeScroll, localScrollInProgress]);
  useEffect(() => {
    const root = scrollRef.current;
    if (!continuous || !root || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => {
      setVisiblePages(current => {
        const next = new Set(current);
        for (const entry of entries) {
          const index = Number((entry.target as HTMLElement).dataset.pageIndex);
          if (entry.isIntersecting) next.add(index); else next.delete(index);
        }
        return next;
      });
      const incoming = entries.filter(entry => entry.isIntersecting).map(entry => Number((entry.target as HTMLElement).dataset.pageIndex));
      if (incoming.length) setVisitedPages(current => new Set([...current, ...incoming]));
    }, { root, rootMargin: '50% 0px', threshold: 0 });
    for (const element of pageElements.current.values()) observer.observe(element);
    return () => observer.disconnect();
  }, [continuous, pages.count, active]);
  const alignCurrentPage = useCallback(() => {
    const root = scrollRef.current, element = pageElements.current.get(pagesRef.current.current);
    if (root && element) {
      const viewport = readScrollViewport(root);
      root.scrollTop = Math.max(0, element.offsetTop - viewport.top - viewport.height * .02);
    }
  }, []);
  useLayoutEffect(() => {
    if (!nativeScroll) {
      if (!continuous || !active || studentFollowRequested) return;
      if (pendingDocumentScroll.current || remoteDocumentView.current || (locked && lastRemoteDocumentView.current)) return;
      if (scrollSelected.current === pages.current && !locked) { scrollSelected.current = null; return; }
      scrollSelected.current = null;
      alignCurrentPage();
      return;
    }
    if (!continuous || !active || studentFollowRequested || locked) {
      ownerAlignTarget.current = null;
      return;
    }
    if (ownerAlignTarget.current !== pages.current) return;
    ownerAlignTarget.current = null;
    if (!pendingDocumentScroll.current && !remoteDocumentView.current) alignCurrentPage();
  }, [continuous, active, pages.current, pageHeight, pageWidth, alignCurrentPage, studentFollowRequested, nativeScroll]);
  useLayoutEffect(() => {
    const root = scrollRef.current;
    if (!continuous || !root) return;
    if (studentView?.layout === 'continuous') {
      const element = pageElements.current.get(studentView.page);
      if (element && element.offsetWidth > 0 && element.offsetHeight > 0) {
        // These are logical CSS coordinates inside the source-sized frame.
        // Its outer CSS scale changes only presentation, never this scroll.
        root.scrollLeft = element.offsetLeft + studentView.region.x * element.offsetWidth;
        root.scrollTop = element.offsetTop + studentView.region.y * element.offsetHeight;
      }
      return;
    }
    // A resize may have captured the view before the next trackpad packet.
    // Never replay that stale local snapshot over a more recent user gesture.
    const queued = remoteDocumentView.current;
    if (nativeScroll && queued?.localScrollRevision !== undefined
        && (queued.localScrollRevision !== localScrollRevision.current || localScrollInProgress())) {
      remoteDocumentView.current = null;
    }
    const remote = locked && follow.followLayout === 'continuous' ? lastRemoteDocumentView.current : remoteDocumentView.current;
    if (remote) {
      const element = pageElements.current.get(remote.page);
      if (element && element.offsetWidth > 0 && element.offsetHeight > 0) {
        const viewport = readScrollViewport(root), style = getComputedStyle(root);
        root.scrollLeft = Math.max(0, element.offsetLeft + remote.value.x * element.offsetWidth - (parseFloat(style.paddingLeft) || 0) - viewport.width / 2);
        root.scrollTop = Math.max(0, element.offsetTop + remote.value.y * element.offsetHeight - viewport.top - viewport.height / 2);
        remoteDocumentView.current = null;
      }
    } else if (documentTransform.scroll && documentTransform.revision > appliedDocumentRevision.current) {
      // Scroll first: dropping the preview repaints any spring from this layout.
      setScrollWithLayout(root, documentTransform.scroll);
      clearLivePreview();
      appliedDocumentRevision.current = documentTransform.revision;
      if (documentGestureRevision.current === documentTransform.revision) pendingDocumentScroll.current = null;
      // Fingers kept moving while this layout committed: preview the rest from the new layout.
      else scheduleDocumentPreview();
    }
    if (remote) pendingDocumentScroll.current = null;
    rememberDocumentView(documentZoom);
  }, [continuous, locked, follow.followLayout, documentZoom, remoteViewRevision, pages.current, pageAspects, pageHeight, pageWidth,
    rememberDocumentView, studentView, displayedDocumentZoom, documentTransform, clearLivePreview, scheduleDocumentPreview, nativeScroll, localScrollInProgress]);
  const activatePage = useCallback((index: number) => {
    if (locked || (nativeScroll && pagesRef.current.current === index)) return;
    if (!nativeScroll) scrollSelected.current = index;
    setPages(current => goToPage(current, index));
  }, [locked, nativeScroll]);
  const scrollPages = (dx: number, dy: number) => {
    const root = scrollRef.current;
    if (!locked && root) {
      if (nativeScroll && continuous) beginOwnerNavigation();
      root.scrollLeft += dx;
      root.scrollTop += dy;
    }
  };
  const handleScroll = () => {
    const root = scrollRef.current;
    if (!continuous || !root || drawingPage.current !== null) return;
    if (locked) return;
    const viewport = readScrollViewport(root);
    const visibleTop = root.scrollTop + viewport.top;
    const visibleBottom = visibleTop + viewport.height;
    const focus = (visibleTop + visibleBottom) / 2;
    let nearest = pagesRef.current.current, distance = Infinity, mostVisible = -1;
    const candidates = nativeScroll
      ? pagesNearViewport(pageElements.current, pagesRef.current.count, visibleTop, visibleBottom)
      : pageElements.current;
    for (const [index, element] of candidates) {
      const top = element.offsetTop, height = element.offsetHeight;
      const visible = Math.max(0, Math.min(top + height, visibleBottom) - Math.max(top, visibleTop));
      const next = Math.abs(top + height / 2 - focus);
      if (visible > mostVisible || (visible === mostVisible && next < distance)) { nearest = index; distance = next; mostVisible = visible; }
    }
    activatePage(nearest);
    // The selected page changes in React after this event. Measure that page now.
    const element = pageElements.current.get(nearest);
    if (element && element.offsetWidth > 0 && element.offsetHeight > 0) {
      const style = getComputedStyle(root);
      const value = { zoom: documentZoomRef.current,
        x: Math.max(-10, Math.min(10, (root.scrollLeft + (parseFloat(style.paddingLeft) || 0) + viewport.width / 2 - element.offsetLeft) / element.offsetWidth)),
        y: Math.max(-10, Math.min(10, (root.scrollTop + viewport.top + viewport.height / 2 - element.offsetTop) / element.offsetHeight)),
      };
      if (nativeScroll) publishOwnerView(value, true);
      else setDocumentView(previous => previous.zoom === value.zoom && Math.abs(previous.x - value.x) < .0001 && Math.abs(previous.y - value.y) < .0001 ? previous : value);
    }
  };
  // Publish the owner's actual clear viewport, including continuous scrolling.
  // Measuring in document coordinates avoids both browser pixel density and
  // the teacher tile's dimensions changing the stored ink or visible crop.
  useLayoutEffect(() => {
    if (isHost || !personal || ownerId !== actorId || !active || (targetType !== 'WHITEBOARD' && !camera)) return;
    const geometry = canvasGeometry[pages.current];
    const canvasSize = geometry?.viewport ?? getBoardSize();
    const aspect = geometry?.aspect ?? pageAspects[pages.current] ?? sourceAspect ?? A4_PORTRAIT_ASPECT;
    let viewport = canvasSize;
    let region = capturePagedRegion(viewOf(pages), viewport, aspect);
    let gap: number | undefined;
    if (continuous) {
      const root = scrollRef.current, element = pageElements.current.get(pages.current);
      if (!root || !element) return;
      const clear = readScrollViewport(root), style = getComputedStyle(root);
      viewport = { width: clear.width, height: clear.height };
      region = captureContinuousRegion({
        left: root.scrollLeft + (parseFloat(style.paddingLeft) || 0), top: root.scrollTop + clear.top,
        ...viewport,
      }, { left: element.offsetLeft, top: element.offsetTop, width: element.offsetWidth, height: element.offsetHeight });
      if (element.offsetWidth > 0) gap = pageGap / element.offsetWidth;
    }
    if (!region) return;
    const snapshot: StudentViewSnapshot = {
      page: pages.current, pageCount: pages.count, layout: continuous ? 'continuous' : 'paged', viewport, region,
      ...(gap === undefined ? {} : { pageGap: gap }),
    };
    setPupilSnapshot(previous => JSON.stringify(previous) === JSON.stringify(snapshot) ? previous : snapshot);
  }, [isHost, personal, ownerId, actorId, active, targetType, camera, pages, continuous, documentZoom,
    documentView, canvasGeometry, pageAspects, sourceAspect, pageWidth, pageHeight, pageGap, getBoardSize]);

  const displayedPageView = (index: number) => {
    if (continuous) return DEFAULT_VIEW;
    if (studentView?.layout === 'paged') {
      const aspect = canvasGeometry[index]?.aspect ?? pageAspects[index] ?? sourceAspect ?? A4_PORTRAIT_ASPECT;
      return viewForStudentRegion(studentView.region, studentView.viewport, aspect) ?? DEFAULT_VIEW;
    }
    return compactPreview ? previewViews[index] ?? DEFAULT_VIEW : viewOf(pages, index);
  };
  const changePageView = (next: PageView, index = pagesRef.current.current) => {
    if (locked) return;
    if (compactPreview) setPreviewViews(current => ({ ...current, [index]: next }));
    else setPages(current => withView(current, next, index));
  };
  const finishPointerNavigation = () => {
    drawingPage.current = null;
    if (Math.abs((scrollRef.current?.scrollTop ?? 0) - pointerScrollStart.current) > .5) handleScroll();
  };
  /** Keep gliding after a flick, slowing down like a notebook app. */
  const startMomentum = () => {
    const root = scrollRef.current;
    let velocity = scrollVelocity.current.velocity(performance.now());
    scrollVelocity.current.reset();
    if (!root || !continuous || locked || !isFlick(velocity)) return;
    stopMomentum();
    let last = performance.now();
    const step = (now: number) => {
      const element = scrollRef.current;
      if (!element) { momentumFrame.current = null; return; }
      const next = glide(velocity, now - last);
      last = now; velocity = next.velocity;
      const left = element.scrollLeft, top = element.scrollTop;
      element.scrollLeft = left + next.dx;
      element.scrollTop = top + next.dy;
      const blocked = Math.abs(element.scrollLeft - left) < .01 && Math.abs(element.scrollTop - top) < .01;
      if (next.done || blocked) {
        momentumFrame.current = null;
        handleScroll();
        rememberDocumentView();
        return;
      }
      momentumFrame.current = window.requestAnimationFrame(step);
    };
    momentumFrame.current = window.requestAnimationFrame(step);
  };
  const beginDocumentPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!continuous) return;
    stopMomentum();
    if (gapContacts.current.size === 0) { scrollVelocity.current.reset(); gestureZoomed.current = false; }
    if (event.pointerType === 'pen') {
      cancelDocumentFrame();
      penPointers.current.add(event.pointerId);
      lastPenContact.current = Date.now(); gapContacts.current.clear(); documentContacts.current.clear();
      twoFingerNavigation.current.reset();
      documentNavigationActive.current = false;
      for (const handle of pageHandles.current.values()) handle.canvas()?.setDocumentNavigation?.(false);
    }
    const navigationPointer = event.pointerType === 'touch' || (event.pointerType === 'mouse' && (tool === 'pan' || event.button === 1));
    const fromPage = Boolean((event.target as Element).closest('.whiteboard__page'))
      && !(event.target as Element).closest('.kolin-saved-page--inline');
    const ignoredTouch = event.pointerType === 'touch' && (isPalmContact('touch', event.width, event.height) || penPointers.current.size > 0 || nativePenPages.current.size > 0 || Date.now() - lastPenContact.current < 350);
    if (event.pointerType === 'touch' && !ignoredTouch && !locked) {
      documentContacts.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (documentContacts.current.size >= 2) {
        if (!documentNavigationActive.current) {
          documentNavigationActive.current = true;
          for (const handle of pageHandles.current.values()) handle.canvas()?.setDocumentNavigation?.(true);
        }
        const previousPair = JSON.stringify([...gapContacts.current.keys()].slice(0, 2));
        gapContacts.current = new Map(documentContacts.current);
        if (previousPair !== JSON.stringify([...gapContacts.current.keys()].slice(0, 2))) {
          twoFingerNavigation.current.begin([...gapContacts.current.values()].slice(0, 2) as [Point, Point]);
        }
        for (const id of gapContacts.current.keys()) {
          try { event.currentTarget.setPointerCapture(id); } catch { /* An ended contact needs no capture. */ }
        }
      }
    }
    // In stylus mode (and with the hand tool) one finger scrolls the notebook,
    // like GoodNotes. The pen keeps writing; palms and touches right after
    // the pen were rejected above.
    const fingerScroll = event.pointerType === 'touch' && !ignoredTouch && !locked
      && (inputMode === 'stylus' || tool === 'pan') && surfacePointers.current.size === 0;
    const owned = documentNavigationActive.current || gapContacts.current.size > 0 || fingerScroll
      || (!fromPage && surfacePointers.current.size === 0);
    if (!navigationPointer || !owned || locked || ignoredTouch) {
      surfacePointers.current.add(event.pointerId);
      return;
    }
    event.preventDefault(); event.stopPropagation();
    gapContacts.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Capture may be unavailable. */ }
  };
  const moveDocumentPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    if (documentContacts.current.has(event.pointerId)) documentContacts.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const previous = gapContacts.current.get(event.pointerId);
    if (!previous) return;
    event.preventDefault(); event.stopPropagation();
    const before = [...gapContacts.current.values()].slice(0, 2);
    gapContacts.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const after = [...gapContacts.current.values()].slice(0, 2);
    if (before.length === 2 && after.length === 2) {
      applyDocumentGesture(twoFingerNavigation.current.update(after as [Point, Point]));
      return;
    }
    const center = (points: typeof before) => points.length === 1 ? points[0]
      : { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
    const start = center(before), end = center(after);
    applyDocumentGesture({ scale: 1, anchor: start, pan: { x: end.x - start.x, y: end.y - start.y } });
  };
  const endDocumentPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    // Review pointers never entered the notebook's gesture state. In particular,
    // a pen release in a review must not reset an active drawing on the paper.
    if ((event.target as Element).closest('.kolin-saved-page')
        && !documentContacts.current.has(event.pointerId) && !gapContacts.current.has(event.pointerId)
        && !surfacePointers.current.has(event.pointerId) && !penPointers.current.has(event.pointerId)) return;
    if (event.pointerType === 'pen') { lastPenContact.current = Date.now(); penPointers.current.delete(event.pointerId); }
    documentContacts.current.delete(event.pointerId);
    surfacePointers.current.delete(event.pointerId);
    const pairChanged = [...gapContacts.current.keys()].slice(0, 2).includes(event.pointerId);
    const navigated = gapContacts.current.delete(event.pointerId);
    if (navigated) { event.preventDefault(); event.stopPropagation(); }
    if (navigated && gapContacts.current.size === 0 && event.type !== 'pointercancel') {
      if (gestureZoomed.current) {
        if (shouldSnapToFit(documentZoomRef.current)) zoomBy(1 / documentZoomRef.current);
        commitDocumentFrame();
      } else startMomentum();
      gestureZoomed.current = false;
    }
    if (pairChanged) {
      twoFingerNavigation.current.reset();
      if (gapContacts.current.size >= 2) twoFingerNavigation.current.begin([...gapContacts.current.values()].slice(0, 2) as [Point, Point]);
    }
    if (documentNavigationActive.current && documentContacts.current.size === 0) {
      documentNavigationActive.current = false;
      for (const handle of pageHandles.current.values()) handle.canvas()?.setDocumentNavigation?.(false);
    }
    finishPointerNavigation();
    if (navigated && gapContacts.current.size === 0) rememberDocumentView();
  };

  const zoomBy = (factor: number) => {
    const root = scrollRef.current;
    if (continuous && root) {
      const rect = root.getBoundingClientRect(), viewport = readScrollViewport(root), style = getComputedStyle(root);
      applyDocumentGesture({ scale: factor, anchor: { x: rect.left + (parseFloat(style.paddingLeft) || 0) + viewport.width / 2,
        y: rect.top + viewport.top + viewport.height / 2 }, pan: { x: 0, y: 0 } });
      return;
    }
    const size = getBoardSize();
    changePageView(zoomAbout(view, view.zoom * factor, { x: size.width / 2, y: size.height / 2 }, size));
  };


  const saveSnapshot = async () => {
    setSaved(false);
    setSaveError(null);
    const image = currentPage()?.canvas()?.toDataURL();
    const document = currentPage()?.board.document;
    if (!image || !document) {
      setSaveError('failed');
      return;
    }
    try {
      await onlineClassesApi.saveAnnotationSnapshot(classId, document.id, image);
      setSaved(true);
    } catch (error) {
      // 409 means the server has nowhere to put files; say so rather than
      // leaving the teacher to wonder whether the click registered.
      setSaveError(error instanceof ApiRequestError && error.status === 409 ? 'unavailable' : 'failed');
    }
  };

  // Every page of this board as one PDF, built in the browser from what the
  // server holds, so it is complete whichever page happens to be on screen.
  const exportPdf = async () => {
    if (exporting) return;
    setExporting(true);
    setExportFailed(false);
    try {
      if (camera) {
        const image = currentPage()?.canvas()?.toDataURL('image/jpeg');
        const size = getBoardSize();
        if (!cameraBackground || !image || size.width <= 0 || size.height <= 0) throw new Error('No camera frame to export');
        const blob = new Blob([buildPdf([{ jpeg: dataUrlToBytes(image), width: Math.max(1, Math.floor(size.width)), height: Math.max(1, Math.floor(size.height)) }]) as BlobPart], { type: 'application/pdf' });
        downloadBlob(blob, `notebook-frame-${new Date().toISOString().slice(0, 10)}.pdf`);
        return;
      }
      const blob = await exportBoardPdf({
        classId,
        targetType,
        targetId,
        pageCount: pages.count,
        pdfDocument,
      });
      const day = new Date().toISOString().slice(0, 10);
      downloadBlob(blob, `${isPersonalWorkbookBoard(targetId) ? 'personal-worksheet' : personal ? 'my-board' : 'class-board'}-${day}.pdf`);
    } catch {
      setExportFailed(true);
    } finally {
      setExporting(false);
    }
  };

  const settingsOf = toolSettings[tool];
  const updateSettings = (target: Tool, patch: Partial<ToolSettings>) =>
    setToolSettings((current) => {
      const next = { ...current, [target]: { ...current[target], ...patch } };
      if (!sharedTools) boardToolPreferences.set(`${classId}:${actorId}`, next);
      return next;
    });

  // A saved label opened for rewriting borrows the text tool: its own style is
  // shown in the settings and can be changed there, then everything is put back.
  const textEditReturn = useRef<{ tool: Tool; text: ToolSettings } | null>(null);
  const [rewritingText, setRewritingText] = useState(false);
  const startTextEdit = (shape: Shape) => {
    textEditReturn.current ??= { tool, text: toolSettings.text };
    setToolSettings((current) => ({ ...current, text: { ...current.text,
      color: shape.color ?? current.text.color,
      font: resolveTextFont(shape.font).value,
      fontSize: clampTextSize(shapeTextSizePx(shape.size)),
      bold: Boolean(shape.bold) } }));
    setTool('text');
    setRewritingText(true);
  };
  const endTextEdit = () => {
    const back = textEditReturn.current;
    textEditReturn.current = null;
    setRewritingText(false);
    if (!back) return;
    setToolSettings((current) => ({ ...current, text: back.text }));
    setTool(back.tool);
  };

  const hostButtons = isHost ? (
    <>
      <button
        type="button"
        onClick={() => {
          if (window.confirm(t('onlineClass.whiteboard.clearAllConfirm'))) {
            void board.clearAll();
          }
        }}
      >
        {t('onlineClass.whiteboard.clearAll')}
      </button>
      {!personal && !camera && (
        <button
          type="button"
          aria-pressed={follow.followEnabled}
          className={follow.followEnabled ? 'is-active' : undefined}
          onClick={() => follow.setFollowEnabled((enabled) => !enabled)}
        >
          {t('onlineClass.board.follow')}
        </button>
      )}
    </>
  ) : null;

  const onKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (nativeScroll && continuous && active && !locked && !event.defaultPrevented
        && ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(event.key)
        && event.target instanceof Element && scrollRef.current?.contains(event.target)
        && !event.target.closest('.kolin-saved-page, input, textarea, select, [contenteditable="true"]')) {
      beginOwnerNavigation(); // Keep the browser's native key repeat and scroll distance.
    }
    if (!annotationAllowed || (event.target instanceof Element && event.target.closest('.kolin-saved-page'))) return;
    if (event.ctrlKey || event.metaKey) {
      if (event.code !== 'KeyZ' && event.key.toLowerCase() !== 'z') return;
      event.preventDefault();
      void (event.shiftKey ? board.redo() : board.undo());
      return;
    }
    // One-letter tool keys, by key position so they work in any keyboard
    // layout. Never while typing, and never with a modifier.
    if (event.altKey || event.shiftKey || event.repeat) return;
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const picked = TOOL_KEYS[event.code];
    if (!picked) return;
    event.preventDefault();
    setTool(picked);
  };

  const zoomControls = (
        <div className="whiteboard__zoom" role="group">
          <button
            type="button"
            onClick={() => zoomBy(1 / ZOOM_BUTTON_FACTOR)}
            disabled={locked || (continuous ? documentZoom : view.zoom) <= 1}
            aria-label={t('onlineClass.board.zoomOut')}
          >
            −
          </button>
          <span className="whiteboard__zoom-label">{(continuous ? documentZoom : view.zoom) === 1 ? (language === 'DE' ? 'Einpassen' : language === 'UK' ? 'За розміром' : 'По размеру') : `${Math.round((continuous ? documentZoom : view.zoom) * 100)}%`}</span>
          <button
            type="button"
            onClick={() => zoomBy(ZOOM_BUTTON_FACTOR)}
            disabled={locked}
            aria-label={t('onlineClass.board.zoomIn')}
          >
            +
          </button>
        </div>
  );
  // Which sheet is in view, between the page and its sheet card. The card's
  // place depends on the page width and zoom, so the dots follow it.
  const pageDotsRef = useRef<HTMLDivElement>(null);
  // The tiles of "All" show them too, so the number of sheets of every pupil is seen at a glance.
  const tileDots = compactPreview && continuous && showSheets;
  const showPageDots = lightTheme && (fixedReviewColumn || tileDots) && pages.count > 1 && pages.count <= 24;
  useLayoutEffect(() => {
    const dots = pageDotsRef.current;
    const stage = dots?.parentElement;
    if (!showPageDots || !dots || !stage) return undefined;
    const place = () => {
      const card = stage.querySelector('.whiteboard__page:not([hidden]) > .kolin-saved-page--inline');
      if (!card) { dots.style.visibility = 'hidden'; return; }
      dots.style.visibility = '';
      const cardBox = card.getBoundingClientRect();
      const stageBox = (dots.offsetParent ?? stage).getBoundingClientRect();
      // The card keeps its height while pages scroll under it, so its middle
      // is taken from where it rests: the top of the page area.
      const area = stage.querySelector('.whiteboard__pages');
      const areaTop = area ? area.getBoundingClientRect().top + (Number.parseFloat(getComputedStyle(area).paddingTop) || 0) : stageBox.top;
      const middle = areaTop - stageBox.top + cardBox.height / 2;
      dots.style.transform = `translate(${Math.round(cardBox.left - stageBox.left - (tileDots ? -5 : 19))}px, calc(${Math.round(middle)}px - 50%))`;
    };
    place();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    observer?.observe(stage);
    const scroller = stage.querySelector('.whiteboard__pages');
    scroller?.addEventListener('scroll', place, { passive: true });
    return () => { observer?.disconnect(); scroller?.removeEventListener('scroll', place); };
  }, [showPageDots, tileDots, reviewWidth, displayedDocumentZoom, pages.count, layoutWidth]);
  const pageDots = showPageDots
    ? <div ref={pageDotsRef} className="whiteboard__page-dots" aria-hidden="true">
      {Array.from({ length: pages.count }, (_, index) => <span key={index} data-current={index === pages.current || undefined} />)}
    </div> : null;
  const canAddBlankPage = targetType === 'WHITEBOARD' && (isHost || personal);
  const addBlankPage = () => {
    if (nativeScroll && continuous) {
      beginOwnerNavigation();
      ownerAlignTarget.current = pagesRef.current.count;
    }
    setPages(addPage);
  };
  const addBlankPageRef = useRef(addBlankPage);
  addBlankPageRef.current = addBlankPage;
  const seenPageRequest = useRef(addPageRequest);
  useEffect(() => {
    if (addPageRequest === seenPageRequest.current) return;
    seenPageRequest.current = addPageRequest;
    if (canAddBlankPage && !locked) addBlankPageRef.current();
  }, [addPageRequest, canAddBlankPage, locked]);

  return (
    <section onPointerDownCapture={sharedTools ? () => sharedTools.touch(`${targetType}:${targetId}`) : undefined}
      className={`whiteboard school-islands-board whiteboard--original-v3${lightTheme ? ' whiteboard--light' : ''}${camera ? ' whiteboard--camera' : ''}${continuous ? ' whiteboard--continuous' : ''}${compactPreview ? ' whiteboard--compact-preview' : ''}${studentFollowRequested ? ' whiteboard--following-student' : ''}${showSheets ? ' whiteboard--page-reviews' : ''}${fitPageWidth ? ' whiteboard--fit-width' : ''}${fixedReviewColumn ? ' whiteboard--fixed-reviews' : ''}${nativeScroll ? ' whiteboard--owner-scroll' : ''}`} aria-label={t('onlineClass.board.viewLabel')} onKeyDown={onKeyDown}
      style={compactColumns ? { '--tile-paper': `${compactColumns.paperWidth + 8}px` } as CSSProperties : undefined}>
      <div className="whiteboard__topline">
      {annotationAllowed && !sharedTools && (
        <BoardToolbar
          tool={tool}
          onToolChange={setTool}
          settings={toolSettings}
          onSettingsChange={updateSettings}
          settingsPinned={rewritingText}
          eraserMode={eraserMode}
          onEraserModeChange={setEraserMode}
          inputMode={inputMode}
          onInputModeChange={changeInputMode}
          canUndo={board.canUndo}
          canRedo={board.canRedo}
          onUndo={() => void board.undo()}
          onRedo={() => void board.redo()}
          onClearMine={() => void board.clearMine()}
          hostActions={hostButtons}
          fileAction={fileAction}
          onAddPage={canAddBlankPage ? addBlankPage : undefined}
          addPageDisabled={locked}
          primaryInMenu={lightTheme}
          settingsStay={lightTheme}
          colorPopoverClassName={lightTheme ? 'board-toolbar__color-popover--light' : undefined}
          primaryActions={isHost ? <>
            {hostActions}
            {!ownerPdfControls && <button type="button" className="board-toolbar__action" disabled={savingLessonDocuments}
              aria-label={onSaveLessonDocuments ? (savingLessonDocuments ? (language === 'UK' ? 'Зберігаємо документи…' : 'Сохраняем документы…') : (language === 'UK' ? 'Зберегти документи уроку' : 'Сохранить документы урока')) : t('onlineClass.whiteboard.saveSnapshot')}
              title={onSaveLessonDocuments ? (language === 'UK' ? 'Зберегти документи уроку' : 'Сохранить документы урока') : t('onlineClass.whiteboard.saveSnapshot')}
              onClick={() => onSaveLessonDocuments ? onSaveLessonDocuments() : void saveSnapshot()}>
              <BoardToolbarIcon name="save" />
            </button>}
          </> : undefined}
          sharedActions={<>
            {targetType === 'WHITEBOARD' && <button type="button" role="switch" aria-checked={layout === 'continuous'}
              onClick={() => setLayout(layout === 'continuous' ? 'paged' : 'continuous')}>
              <span aria-hidden="true">{layout === 'continuous' ? '✓' : '○'}</span>
              {language === 'DE' ? 'Fortlaufendes Scrollen' : language === 'UK' ? 'Безперервна прокрутка' : 'Непрерывная прокрутка'}
            </button>}
            {(!ownerPdfControls || camera) && <button type="button" onClick={() => void exportPdf()} disabled={exporting}>
              {exporting ? t('onlineClass.whiteboard.exporting') : camera ? (language === 'UK' ? 'Завантажити кадр PDF' : 'Скачать кадр PDF') : t('onlineClass.whiteboard.exportPdf')}
            </button>}
          </>}
        />
      )}

      </div>
      <div role="status" aria-live="polite" className="whiteboard__notice">
        {loadingPdfPage && <span>{t('common.loading')}</span>}
        {lessonDocumentsStatus && <span role={lessonDocumentsError ? 'alert' : 'status'} style={lessonDocumentsError ? {color:'#dc2626'} : undefined}>{lessonDocumentsStatus}</span>}
        {saved && <span>{t('onlineClass.whiteboard.saved')}</span>}
        {saveError === 'unavailable' && (
          <span className="whiteboard__error">{t('onlineClass.whiteboard.saveUnavailable')}</span>
        )}
        {saveError === 'failed' && (
          <span className="whiteboard__error">{t('onlineClass.whiteboard.saveFailed')}</span>
        )}
        {exportFailed && <span className="whiteboard__error">{t('onlineClass.whiteboard.exportFailed')}</span>}
        {isHost && follow.followEnabled && <span>{t('onlineClass.board.follow.hostOn')}</span>}
        {!isHost && follow.following && <span>{t('onlineClass.board.follow.student')}</span>}
      </div>

      <div ref={stageRef} className="whiteboard__stage">
      {studentFollowRequested && !pupilView.isFresh && <div className="whiteboard__follow-status" role="status">
        {studentView ? (language === 'UK' ? 'Чекаємо на оновлення вигляду учня…' : 'Ждём обновление вида ученика…') : (language === 'UK' ? 'Очікуємо вигляд учня…' : 'Ожидаем вид ученика…')}
      </div>}
      {!continuous && <div className="whiteboard__topline-pages">
        <PageNavigator current={pages.current} count={pages.count} disabled={locked}
          onPrevious={() => setPages(previousPage)} onNext={() => setPages(nextPage)}
          onAdd={(isHost || personal) && canAnnotate ? () => setPages(addPage) : undefined} />
      </div>}

        <div className="whiteboard__view-frame" style={studentFrameStyle} data-following-student={Boolean(studentView)}>
        <div ref={scrollRef} className={`whiteboard__pages${continuous ? ' whiteboard__pages--continuous' : ' whiteboard__pages--paged'}${locked ? ' whiteboard__pages--locked' : ''}`}
          role={continuous ? 'region' : undefined} aria-label={continuous ? (language === 'DE' ? 'Unterrichtsseiten' : language === 'UK' ? 'Сторінки дошки' : 'Страницы доски') : undefined}
          tabIndex={continuous ? 0 : undefined} onScroll={event => {
            if (nativeScroll) {
              if (event.target !== event.currentTarget) return;
              markLocalScroll();
            }
            handleScroll();
          }}
          style={fixedReviewColumn ? { '--kolyn-review-fixed': `${reviewWidth}px` } as CSSProperties : undefined}
          onPointerDownCapture={event => {
            // The review is read-only. Its internal text scroll/selection must
            // never start a drawing gesture on the worksheet.
            if ((event.target as Element).closest('.kolin-saved-page')) return;
            beginDocumentPointer(event);
            drawingPage.current = Number((event.target as Element).closest('[data-page-index]')?.getAttribute('data-page-index') ?? pages.current);
            pointerScrollStart.current = scrollRef.current?.scrollTop ?? 0;
          }}
          onPointerMoveCapture={moveDocumentPointer}
          onPointerUpCapture={endDocumentPointer} onPointerCancelCapture={endDocumentPointer}>
          <div ref={railRef} className="whiteboard__document" style={continuous ? { width: railWidth, gap: pageGap } : undefined}>
          {Array.from({ length: pages.count }, (_, index) => <article key={`${targetType}:${targetId}:${index}`}
            ref={element => { if (element) pageElements.current.set(index, element); else pageElements.current.delete(index); }}
            className="whiteboard__page" data-page-index={index} hidden={!continuous && index !== pages.current}
            aria-current={index === pages.current ? 'page' : undefined}
            aria-label={t('onlineClass.board.page.current', { current: index + 1, total: pages.count })}
            style={continuous || showSheets ? {
              ...(continuous ? { width: (Math.max(basePageSizes[index].width, compactColumns?.paperWidth ?? 0) + reviewExtra) * displayedDocumentZoom, height: basePageSizes[index].height * displayedDocumentZoom } : {}),
              ...(showSheets ? { '--kolyn-review-width': `${reviewWidth * (continuous ? displayedDocumentZoom : 1)}px`,
                '--kolyn-review-fixed': `${reviewWidth}px`,
                '--kolyn-review-gap': `${reviewGap * (continuous ? displayedDocumentZoom : 1)}px` } : {}),
            } as CSSProperties : undefined}>
            {(visitedPages.has(index) || index === pages.current) && <WhiteboardPageSurface
              ref={handle => { if (handle) { pageHandles.current.set(index, handle); if (documentNavigationActive.current) handle.canvas()?.setDocumentNavigation?.(true); } else pageHandles.current.delete(index); }}
              classId={classId} actorId={actorId} isHost={isHost} targetType={targetType} targetId={targetId} pageIndex={index}
              pdfDocument={pdfDocument} sourceAspect={sourceAspect} liveBackground={cameraBackground}
              tool={compactPreview && !sharedTools ? 'pan' : tool} settings={settingsOf} textSettings={toolSettings.text} eraserMode={eraserMode} inputMode={inputMode}
              onTextEditStart={startTextEdit} onTextEditEnd={endTextEdit}
              view={displayedPageView(index)} onViewChange={next => changePageView(next, index)}
              viewScope={studentFollowRequested ? 'pupil' : compactPreview ? 'overview' : 'focused'}
              onDocumentGesture={continuous ? applyDocumentGesture : undefined}
              onDocumentPenContact={continuous ? pressed => noteDocumentPenContact(index, pressed) : undefined}
              canAnnotate={annotationAllowed} navigationLocked={locked} continuous={continuous}
              wheelAction="pan" nativeDocumentWheel={nativeScroll}
              active={active && (index === pages.current || (continuous && visiblePages.has(index)))} selected={index === pages.current}
              lasers={index === pages.current && !camera ? lasers : []} onLaser={sendLaser}
              onActivate={activatePage} onStatusChange={reportPageStatus} onAspectChange={reportPageAspect}
              onDocumentReady={pageSync.documentReady}
              onCanvasGeometry={reportCanvasGeometry} onScrollGesture={scrollPages}
            />}
            {showSheets && sharedSolutionSheets && !showPageAnalysis && <PageAnalysisFeedback pageNumber={index + 1} solutionOnly
              solution={commonSolutions.find(page => page.pageNumber === index + 1)?.text} ownerScrollPilot
              de={language === 'DE'} inline />}
            {showSheets && showPageAnalysis && <PageAnalysisFeedback current={pageAnalyses} pageNumber={index + 1}
              solution={pageSolutions.find(page => page.pageNumber === index + 1)?.text} ownerScrollPilot={nativeScroll}
              de={language === 'DE'} inline checkDisabled={!active || savingLessonDocuments}
              onCheck={ownerId ? () => checkStudentPage(classId, ownerId, targetId, index + 1,
                () => currentCheckScope.current === checkScope) : undefined} />}
          </article>)}
          </div>
        </div>
        </div>

        {zoomControls}
        {pageDots}

        {overlay}
      </div>
    </section>
  );
}
