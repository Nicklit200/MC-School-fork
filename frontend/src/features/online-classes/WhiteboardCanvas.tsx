import Konva from 'konva';
import { flushSync } from 'react-dom';
import { drawInteractive, type InteractiveSpec } from './interactiveTemplates';
import { InteractiveTemplate } from './InteractiveTemplate';
import {
  type ReactNode,
  Fragment,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { useI18n } from '../../i18n/I18nContext';
import { Group, Arrow, Circle, Ellipse, Image as KonvaImage, Layer, Line, Rect, Shape as KonvaShape, Stage, Text } from 'react-konva';
import {
  reposition,
  type RenderableShape,
  type Shape,
  letterbox,
  toNormalized,
  toPixels,
} from './annotations';
import {
  DEFAULT_VIEW,
  type PageView,
  type Point,
  panBy,
  resizeView,
  screenToBoard,
  zoomAbout,
} from './boardView';
import { GestureController, type Intent } from './gestureController';
import { shapeAt } from './hitTest';
import { type InputMode, isPalmContact, normalizePointerKind } from './inputPolicy';
import { shapeBounds, translateShape } from './shapeTransform';
import { inkCache, planInk } from './eraserCarry';
import { penOutline, strokeWidthPixels, tracePenOutline } from './freehand';
import { attachTabletInkInput, detectTabletInkBackend, getTabletInkPlatform } from '../../lib/tabletInkInput';
import { normalizedTextSize, shapeTextSizePx, textStyleFor } from './textStyles';
import { type Axis, constrainBox, dominantAxis, snapLineEnd } from './shapeConstraints';
import { TabletBoardNavigation } from './tabletBoardNavigation';
import type { DocumentGesture } from './documentGesture';
import { canvasBackingRatio } from './canvasBacking';
import { wheelDeltaPixels, wheelZoomScale } from './wheelGesture';
import { DOCUMENT_MEASURE_EVENT, useDocumentCanvasViewport } from './useDocumentCanvasViewport';
import type { DocumentRenderer } from '../notebook-camera/cameraModules';
import {
  createNotebookProjection,
  notebookCanvasSource,
  notebookRawToScreen,
  notebookScreenToRaw,
  paintNotebookProjection,
  type NotebookCameraGeometry,
} from './notebookCameraGeometry';
import { notebookStagePresentation } from './notebookStagePresentation';
import { afterLayerDraws } from './pageUnderlay';

/** Backing width of the soft whole-page copy kept under the sharp window. */
const PAGE_UNDERLAY_MAX_WIDTH = 1024;
/** Refresh the copy once drawing settles, not on every stroke sample. */
const PAGE_UNDERLAY_DELAY_MS = 400;

/** Shared by the typing box and the drawn text, so one sits exactly on the other. */
const TEXT_LINE_HEIGHT = 1.22;
/** Half the width of a typical first letter, in font sizes. */
const TEXT_FIRST_LETTER_X = 0.3;
const TEXT_BOX_BORDER = 1;
const TEXT_BOX_INSET_X = 12;
const TEXT_BOX_INSET_Y = 10;

export type Tool =
  | 'pen'
  | 'highlighter'
  | 'line'
  | 'arrow'
  | 'rect'
  | 'ellipse'
  | 'text'
  | 'erase'
  | 'select'
  | 'laser'
  | 'pan';

/** Eraser behaviour: wipe the part under the eraser, or delete the whole stroke. */
export type EraserMode = 'partial' | 'stroke';

/** Freehand input fires far faster than the wire needs; sampling caps it. */
const SAMPLE_INTERVAL_MS = 16;

/** Hit tolerance for the eraser and selection, in normalized units. */
const HIT_TOLERANCE = 0.015;

const sameView = (a: PageView, b: PageView) => a.zoom === b.zoom && a.panX === b.panX && a.panY === b.panY;

export interface WhiteboardCanvasHandle {
  /** PNG of the board as currently drawn, or null before it has a size. */
  toDataURL: (mimeType?: 'image/png' | 'image/jpeg') => string | null;
  /** Current size of the drawing surface in CSS pixels. */
  getSize: () => { width: number; height: number };
  /** Parent owns a multi-touch document gesture, including contacts on other pages. */
  setDocumentNavigation?: (active: boolean) => void;
  /** Zoom from the page's surrounding margin using the same local RAF queue. */
  zoomAt?: (scale: number, clientPoint: Point) => void;
}

export interface RemoteLaser {
  id: string;
  x: number;
  y: number;
}

interface Props {
  shapes: RenderableShape[];
  onInteractiveCommit?: (operationId:string,spec:InteractiveSpec,revision:string)=>Promise<string|undefined>;
  /** Renders a generated app over the page. The canvas only supplies its on-screen rectangle. */
  renderApp?: (entry: RenderableShape, rect: { left:number; top:number; width:number; height:number; unitX:number; unitY:number }, readOnly: boolean) => ReactNode;
  tool: Tool;
  color: string;
  strokeWidth: number;
  textFont?: string;
  textFontSize?: number;
  textBold?: boolean;
  sourceAspect: number | null;
  /** Report the actual drawing viewport, including a notebook's projected aspect. */
  onViewportChange?: (viewport: { width: number; height: number }, aspect: number | null) => void;
  /** Independent local/remote views reuse the canvas without sharing resize offsets. */
  viewScope?: string;
  readOnly?: boolean;
  eraserMode?: EraserMode;
  inputMode?: InputMode;
  /** Zoom and pan for the visible page. Controlled by the parent. */
  view?: PageView;
  onViewChange?: (view: PageView) => void;
  /** Continuous document navigation; positive deltas scroll right/down. */
  onScrollGesture?: (dx: number, dy: number) => void;
  onDocumentGesture?: (gesture: DocumentGesture) => void;
  /** Native iPad Pencil may have no Pointer Events for the document parent. */
  onDocumentPenContact?: (active: boolean) => void;
  /** Lesson boards opt in; worksheets keep their ordinary wheel scrolling. */
  wheelAction?: 'pan' | 'zoom';
  /** Owner pilot: let WebKit own ordinary continuous trackpad scrolling. */
  nativeDocumentWheel?: boolean;
  /** Student under follow mode: the canvas may not be moved by the viewer. */
  navigationLocked?: boolean;
  /** Rendered page content (PDF page) under the marks. */
  background?: CanvasImageSource | null;
  /** Sharper pieces drawn over `background`, placed by fractions of the page. */
  backgroundTiles?: readonly { key: string; canvas: CanvasImageSource; x: number; y: number; width: number; height: number }[];
  /** Project the raw camera plus every annotation together, without changing stored coordinates. */
  notebookView?: NotebookCameraGeometry | null;
  /** Page fill shares the background geometry and cannot be removed by erasers. */
  paperColor?: string | null;
  /** Redraw only the background layer while a live video/canvas is visible. */
  backgroundLive?: boolean;
  active?: boolean;
  lasers?: RemoteLaser[];
  /** Other people's strokes that are still being drawn (preview only). */
  remoteDrafts?: { id: string; shape: Shape }[];
  /** Whose marks this viewer may delete or edit. */
  actorId?: string;
  /** The lesson host may also reposition, but not rewrite, pupil ink. */
  canMoveOthers?: boolean;
  /** False means persistence failed; the local ink remains visible for retry. */
  onCommit: (shape: Shape, strokeId?: string) => void | boolean | Promise<boolean | void>;
  /** Board plus page key, so pending ink never leaks to another page. */
  pageKey?: string;
  onEraseShape?: (operationId: string) => void;
  onMoveShape?: (operationId: string, shape: Shape) => void;
  /** A saved label was opened for editing; the parent shows its style in the text settings. */
  onTextEditStart?: (shape: Shape) => void;
  onTextEditEnd?: () => void;
  onLaserMove?: (point: { x: number; y: number }) => void;
  /** The stroke being drawn changed; `null` once the pen is up or it was cancelled. */
  onDraftChange?: (shape: Shape | null, strokeId?: string, finished?: boolean) => void;
}

/**
 * Konva rendering surface.
 *
 * <p>Deliberately thin: geometry, folding, permissions and the pointer state
 * machine live in `annotations.ts`, `useAnnotationBoard` and
 * `gestureController.ts`, which are unit-tested without a canvas. This
 * component converts pointer events to normalized coordinates and draws what it
 * is given.
 */
function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

export const WhiteboardCanvas = forwardRef<WhiteboardCanvasHandle, Props>(function WhiteboardCanvas(
  {
    shapes,
    onInteractiveCommit,
    renderApp,
    tool,
    color,
    strokeWidth,
    textFont = 'clean',
    textFontSize = 24,
    textBold = false,
    sourceAspect,
    onViewportChange,
    viewScope = 'local',
    readOnly = false,
    eraserMode = 'partial',
    inputMode = 'finger',
    view = DEFAULT_VIEW,
    onViewChange,
    onScrollGesture,
    onDocumentGesture,
    onDocumentPenContact,
    wheelAction = 'pan',
    nativeDocumentWheel = false,
    navigationLocked = false,
    background = null,
    backgroundTiles,
    notebookView = null,
    paperColor = null,
    backgroundLive = false,
    active = true,
    lasers = [],
    remoteDrafts = [],
    actorId,
    canMoveOthers = false,
    onCommit,
    pageKey = 'default',
    onEraseShape,
    onMoveShape,
    onTextEditStart,
    onTextEditEnd,
    onLaserMove,
    onDraftChange,
  },
  ref,
) {
  const uk = useIsUkrainian();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const nativeAppleInkRef = useRef(false);
  const externalNavigation = useRef(false);
  const tabletNavigation = useMemo(() => new TabletBoardNavigation(), []);
  const onViewChangeRef = useRef(onViewChange);
  onViewChangeRef.current = onViewChange;
  // Wheel input can arrive several times before React commits its first view.
  // Accumulate against the latest requested transform and publish once per frame.
  const wheelView = useRef(view);
  const controlledView = useRef(view);
  const pendingWheelView = useRef<PageView | null>(null);
  const publishedWheelViews = useRef<PageView[]>([]);
  const wheelFrame = useRef<number | null>(null);
  if (!sameView(controlledView.current, view)) {
    controlledView.current = view;
    const acknowledged = publishedWheelViews.current.findIndex(previous => sameView(previous, view));
    if (acknowledged >= 0) {
      publishedWheelViews.current.splice(0, acknowledged + 1);
      if (!pendingWheelView.current && !publishedWheelViews.current.length) wheelView.current = view;
    } else {
      // Toolbar/follow updates supersede local wheel input.
      wheelView.current = view;
      pendingWheelView.current = null;
      publishedWheelViews.current = [];
    }
  }
  useLayoutEffect(() => {
    if (wheelFrame.current !== null) window.cancelAnimationFrame(wheelFrame.current);
    wheelFrame.current = null;
    pendingWheelView.current = null;
    publishedWheelViews.current = [];
    wheelView.current = controlledView.current = view;
    return () => {
      if (wheelFrame.current !== null) window.cancelAnimationFrame(wheelFrame.current);
      wheelFrame.current = null;
      pendingWheelView.current = null;
    };
  }, [pageKey, viewScope, navigationLocked, active]);
  const cancelWheelView = () => {
    if (wheelFrame.current !== null) window.cancelAnimationFrame(wheelFrame.current);
    wheelFrame.current = null;
    pendingWheelView.current = null;
    publishedWheelViews.current = [];
    wheelView.current = controlledView.current;
  };
  const queueWheelView = (next: PageView) => {
    if (sameView(wheelView.current, next)) return;
    wheelView.current = next;
    pendingWheelView.current = next;
    if (wheelFrame.current !== null) return;
    wheelFrame.current = window.requestAnimationFrame(() => {
      wheelFrame.current = null;
      const pending = pendingWheelView.current;
      pendingWheelView.current = null;
      if (!pending) return;
      publishedWheelViews.current = [...publishedWheelViews.current.slice(-7), pending];
      onViewChangeRef.current?.(pending);
    });
  };
  const onScrollGestureRef = useRef(onScrollGesture);
  onScrollGestureRef.current = onScrollGesture;
  const onDocumentGestureRef = useRef(onDocumentGesture);
  onDocumentGestureRef.current = onDocumentGesture;
  const activeRef = useRef(active);
  activeRef.current = active;
  const wheelActionRef = useRef(wheelAction);
  wheelActionRef.current = wheelAction;
  const nativeDocumentWheelRef = useRef(nativeDocumentWheel);
  nativeDocumentWheelRef.current = nativeDocumentWheel;
  const documentPenCallback = useRef(onDocumentPenContact);
  documentPenCallback.current = onDocumentPenContact;
  const nativePenContact = useRef(false);
  const reportNativePenContact = (value: boolean) => {
    if (nativePenContact.current === value) return;
    nativePenContact.current = value;
    documentPenCallback.current?.(value);
  };
  const gestureOrigin = useRef<{ left: number; top: number } | null>(null);
  const stageRef = useRef<Konva.Stage | null>(null);
  const backgroundLayerRef = useRef<Konva.Layer | null>(null);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const projectionKey = notebookView ? JSON.stringify(notebookView.view) : '';
  const projection = useMemo(() => createNotebookProjection(notebookView),
    [notebookView?.renderer, notebookView?.rawWidth, notebookView?.rawHeight, projectionKey]);
  const projectionRef = useRef(projection);
  projectionRef.current = projection;
  // Preserve the vector scene's coordinates during a document pinch. The
  // visible raster window below redraws this geometry at the current scale;
  // stretching a fixed backing canvas with CSS would blur the ink at 500%.
  const documentCanvas = Boolean(onDocumentGesture) && !projection;
  const fixedDocumentViewport = useRef<{ width: number; height: number } | null>(null);
  if (!documentCanvas) {
    fixedDocumentViewport.current = null;
  } else if (viewport.width > 0 && viewport.height > 0) {
    const before = fixedDocumentViewport.current;
    // A different document aspect means a genuinely new sheet, not a pinch.
    if (!before || Math.abs(viewport.width / viewport.height - before.width / before.height) > .015) {
      fixedDocumentViewport.current = viewport;
    }
  }
  const sceneViewport = projection?.rawSize ?? (documentCanvas ? fixedDocumentViewport.current ?? viewport : viewport);
  const sceneAspect = projection ? notebookView!.rawWidth / notebookView!.rawHeight : sourceAspect;
  const viewportCallback = useRef(onViewportChange);
  viewportCallback.current = onViewportChange;
  useLayoutEffect(() => {
    if (viewport.width > 0 && viewport.height > 0) {
      viewportCallback.current?.(viewport, projection?.aspect ?? sourceAspect);
    }
  }, [viewport.width, viewport.height, projection?.aspect, sourceAspect]);
  const notebookPresentation = useMemo(() => notebookStagePresentation(projection, viewport, view, sceneAspect ?? 1),
    [projection, sceneAspect, viewport.width, viewport.height, view.zoom, view.panX, view.panY]);
  const boundLayerBacking = (size: { width: number; height: number }, onlyReduce = false, density = window.devicePixelRatio) => {
    // Set lower ratios before React resizes the stage, so zooming the document
    // never temporarily allocates a full-resolution, multi-megapixel layer.
    const ratio = projectionRef.current ? 1 : canvasBackingRatio(size.width, size.height, density,
      Boolean(onDocumentGestureRef.current && !activeRef.current));
    let resized = false;
    for (const layer of stageRef.current?.getLayers() ?? []) {
      let changed = false;
      for (const [canvas, requested] of [[layer.getCanvas(), ratio], [layer.getHitCanvas?.(), Math.min(1, ratio)]] as const) {
        if (!canvas) continue;
        const current = canvas.getPixelRatio();
        const next = onlyReduce ? Math.min(current, requested) : requested;
        if (Math.abs(current - next) > 0.000001) { canvas.setPixelRatio(next); changed = true; }
      }
      // Updating a backing ratio clears it even when no Konva props changed
      // (e.g. a retained page re-enters the viewport). Repaint its existing ink.
      if (changed) { resized = true; layer.batchDraw?.(); }
    }
    return resized;
  };
  const measuredWindow = useRef<ReturnType<typeof useDocumentCanvasViewport>>(null);
  const documentWindow = useDocumentCanvasViewport(containerRef, documentCanvas, viewport, active,
    next => {
      const stage = stageRef.current;
      // Konva sets width and height separately. Bound the intermediate size
      // as well when rotating between a wide and a tall viewport.
      const envelope = { width: Math.max(stage?.width?.() ?? 0, next.width),
        height: Math.max(stage?.height?.() ?? 0, next.height) };
      if (boundLayerBacking(envelope, true, next.pixelRatio)) stage?.draw();
    }, measuredWindow);
  const stageViewport = documentCanvas ? documentWindow ?? { width: 1, height: 1 } : sceneViewport;
  const documentScaleX = documentCanvas && sceneViewport.width > 0 ? viewport.width / sceneViewport.width : 1;
  const documentScaleY = documentCanvas && sceneViewport.height > 0 ? viewport.height / sceneViewport.height : 1;
  const documentStageStyle: CSSProperties | undefined = documentCanvas ? {
    position: 'absolute', left: documentWindow?.x ?? 0, top: documentWindow?.y ?? 0,
    width: stageViewport.width, height: stageViewport.height,
    visibility: documentWindow?.visible ? 'visible' : 'hidden', pointerEvents: 'none',
  } : undefined;
  // Like a notebook app's low-resolution tiles: a copy of the whole page under
  // the sharp window. A pinch preview scales only the window's pixels, so
  // zooming out uncovers page outside it; and every resize redraws it. The
  // copy keeps the page and its ink on screen, slightly soft, until then.
  const underlayRef = useRef<HTMLCanvasElement | null>(null);
  const documentWindowRef = useRef(documentWindow);
  documentWindowRef.current = documentWindow;
  useEffect(() => {
    const target = underlayRef.current;
    if (!documentCanvas || !active || !target) {
      if (target && target.width > 0) { target.width = 0; target.height = 0; }
      return;
    }
    const paint = () => {
      const stage = stageRef.current, size = live.current.viewport, area = documentWindowRef.current;
      if (!stage || typeof stage.toCanvas !== 'function' || !area?.visible || !(size.width > 0 && size.height > 0)) return;
      const width = Math.max(1, Math.round(Math.min(PAGE_UNDERLAY_MAX_WIDTH, size.width * Math.min(window.devicePixelRatio || 1, 2))));
      try {
        const copy = stage.toCanvas({ x: -area.x, y: -area.y, width: size.width, height: size.height, pixelRatio: width / size.width });
        if (target.width !== copy.width || target.height !== copy.height) { target.width = copy.width; target.height = copy.height; }
        const context = target.getContext('2d');
        context?.clearRect(0, 0, target.width, target.height);
        context?.drawImage(copy, 0, 0);
        copy.width = 0; copy.height = 0;
      } catch { /* A failed copy only leaves the plain paper underneath. */ }
    };
    return afterLayerDraws(stageRef.current?.getLayers?.() ?? [], paint, PAGE_UNDERLAY_DELAY_MS);
  }, [documentCanvas, active]);
  const projectedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const projectorRef = useRef<{ renderer: DocumentRenderer; renderFrame: () => void } | null>(null);
  const projectionPainted = useRef(false);
  const [projectionError, setProjectionError] = useState(false);
  const [projectionAttempt, setProjectionAttempt] = useState(0);
  const [draft, setDraft] = useState<Shape | null>(null);
  type PendingInk = { id: string; page: string; shape: Shape; status: 'saving' | 'saved' | 'failed' };
  const [pendingInk, setPendingInk] = useState<PendingInk[]>([]);
  const onCommitRef = useRef(onCommit);
  onCommitRef.current = onCommit;
  const pendingOnPage = useMemo(() => pendingInk.filter((entry) => entry.page === pageKey), [pendingInk, pageKey]);
  const [selectedIds, setSelectedIdsState] = useState<string[]>([]);
  const selectedIdsRef = useRef<string[]>([]);
  const setSelectedIds = (ids: string[]) => { selectedIdsRef.current = ids; setSelectedIdsState(ids); };
  const [dragDelta, setDragDelta] = useState<{ dx: number; dy: number } | null>(null);
  // The select tool dragged over empty paper: a rubber band, in page coordinates.
  type Marquee = { from: { x: number; y: number }; to: { x: number; y: number } };
  const [marquee, setMarqueeState] = useState<Marquee | null>(null);
  const marqueeRef = useRef<Marquee | null>(null);
  const setMarquee = (next: Marquee | null) => { marqueeRef.current = next; setMarqueeState(next); };
  const lastSelectTap = useRef<{ id: string; at: number } | null>(null);
  /** `id` is set while an existing label is being rewritten instead of a new one typed. */
  const [textEdit, setTextEdit] = useState<{ px: Point; nx: number; ny: number; id?: string; initial?: string } | null>(null);
  const textAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const textPixelsRef = useRef(24);
  // A ring the size of the pen or eraser under a mouse or hovering stylus, so
  // its width and place are visible before it touches. Moved directly in the
  // DOM: pointer movement must not render React.
  const brushRef = useRef<HTMLDivElement | null>(null);
  const brushSize = useRef(0);
  useEffect(() => {
    const surface = containerRef.current, ring = brushRef.current;
    if (!surface || !ring) return;
    const hide = () => { ring.hidden = true; };
    const move = (event: PointerEvent) => {
      const size = brushSize.current;
      if (event.pointerType === 'touch' || size <= 0) { hide(); return; }
      const box = surface.getBoundingClientRect();
      ring.hidden = false;
      ring.style.width = ring.style.height = `${size}px`;
      ring.style.transform = `translate(${event.clientX - box.left - size / 2}px, ${event.clientY - box.top - size / 2}px)`;
    };
    surface.addEventListener('pointermove', move);
    surface.addEventListener('pointerdown', move);
    surface.addEventListener('pointerleave', hide);
    surface.addEventListener('pointercancel', hide);
    return () => {
      surface.removeEventListener('pointermove', move);
      surface.removeEventListener('pointerdown', move);
      surface.removeEventListener('pointerleave', hide);
      surface.removeEventListener('pointercancel', hide);
    };
  }, []);
  // Modifier keys held right now, read while a shape is being drawn.
  const keys = useRef({ shift: false, ctrl: false });
  const straightPen = useRef<{ axis: Axis | null } | null>(null);
  const boxOrigin = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const read = (event: KeyboardEvent) => { keys.current = { shift: event.shiftKey, ctrl: event.ctrlKey || event.metaKey }; };
    const reset = () => { keys.current = { shift: false, ctrl: false }; };
    window.addEventListener('keydown', read);
    window.addEventListener('keyup', read);
    window.addEventListener('blur', reset);
    return () => {
      window.removeEventListener('keydown', read);
      window.removeEventListener('keyup', read);
      window.removeEventListener('blur', reset);
    };
  }, []);
  const draftRef = useRef<Shape | null>(null);
  const inkStrokeIdRef = useRef<string | null>(null);
  const [ownLaser, setOwnLaser] = useState<{ x: number; y: number } | null>(null);
  const ownLaserTimer = useRef<number | undefined>(undefined);
  const lastSample = useRef(0);
  const dragStart = useRef<{ point: { x: number; y: number }; ids: string[] } | null>(null);
  const dragDeltaRef = useRef<{ dx: number; dy: number } | null>(null);

  // Latest values for the long-lived gesture controller and its callbacks.
  // Snapshot/export failure must not disable the shared pen controller.
  const effectiveReadOnly = readOnly || Boolean(notebookView && !notebookPresentation);
  const live = useRef({ tool, color, strokeWidth, eraserMode, readOnly: effectiveReadOnly, view, viewport, sourceAspect, shapes, actorId, canMoveOthers, projection });
  live.current = { tool, color, strokeWidth, eraserMode, readOnly: effectiveReadOnly, view, viewport, sourceAspect, shapes, actorId, canMoveOthers, projection };

  useImperativeHandle(ref, () => ({
    toDataURL: (mimeType = 'image/png') => {
      if (projectionRef.current) {
        projectorRef.current?.renderFrame();
        return projectionPainted.current ? projectedCanvasRef.current?.toDataURL(mimeType, 0.9) ?? null : null;
      }
      const size = live.current.viewport;
      return stageRef.current?.toDataURL({
        // Konva exports directly from the complete vector scene, including
        // marks outside the small live raster. Undo only the window's origin.
        ...(documentCanvas ? { x: -(documentWindow?.x ?? 0), y: -(documentWindow?.y ?? 0), width: size.width, height: size.height } : {}),
        pixelRatio: canvasBackingRatio(size.width, size.height, 1), mimeType, quality: 0.9,
      }) ?? null;
    },
    getSize: () => live.current.viewport,
    zoomAt: (scale, clientPoint) => zoomAtClient(scale, clientPoint),
    setDocumentNavigation: active => {
      if (externalNavigation.current === active) return;
      // This flag must change before cancelling the draft: the parent calls us
      // in pointer capture, before React can render or native Touch Events run.
      externalNavigation.current = active;
      controller.reset();
      tabletNavigation.reset();
      gestureOrigin.current = null;
      if (active) cancelStroke();
    },
  }));

  useEffect(() => {
    const layer = backgroundLayerRef.current;
    // A camera is just the normal board's animated background. Never redraw
    // the marks layer from a video tick, even when the paper is rectified.
    if (!active || !backgroundLive || !background || !layer) return;
    const animation = new Konva.Animation(() => {}, layer);
    animation.start();
    return () => { animation.stop(); };
  }, [active, backgroundLive, background, Boolean(projection)]);

  useLayoutEffect(() => {
    // A newer window may already be measured and waiting for its render. This
    // render's density is then stale: raising to it now and resizing the stage
    // next allocates every layer at the large size and the high density at
    // once, hundreds of megapixels and a visible freeze when a pinch ends.
    const superseded = documentCanvas && measuredWindow.current !== null && measuredWindow.current !== documentWindow;
    boundLayerBacking(stageViewport, superseded, documentCanvas ? documentWindow?.pixelRatio ?? 1 : window.devicePixelRatio);
    // Canvas resize/ratio changes clear its pixels. Repaint in the same layout
    // phase so a pinch or page activation cannot expose an empty frame.
    if (documentCanvas) stageRef.current?.draw();
  }, [stageViewport.width, stageViewport.height, Boolean(projection), active, documentCanvas,
    documentWindow?.x, documentWindow?.y, documentWindow?.pixelRatio, documentScaleX, documentScaleY]);

  // Keep the existing raster projection ONLY for snapshots/exports. The live
  // board displays its ordinary layers directly via notebookPresentation;
  // Pencil input and ink painting never pass through this image processor.
  useLayoutEffect(() => {
    const currentProjection = projectionRef.current;
    const output = projectedCanvasRef.current;
    const stage = stageRef.current;
    projectionPainted.current = false;
    setProjectionError(false);
    if (!currentProjection || !notebookView || !output || !stage) return;
    let disposed = false;
    const raw = document.createElement('canvas');
    raw.width = currentProjection.rawSize.width; raw.height = currentProjection.rawSize.height;
    const context = raw.getContext('2d');
    const fail = () => {
      if (disposed) return;
      projectionPainted.current = false; setProjectionError(true);
      output.getContext('2d')?.clearRect(0, 0, output.width, output.height);
    };
    if (!context) { fail(); return; }
    let renderer: DocumentRenderer;
    let configured = '';
    const ratios = stage.getLayers().map(layer => ({ layer, ratio: layer.getCanvas().getPixelRatio() }));
    // The raw stage already renders at source resolution; extra device pixels
    // would consume memory without adding detail to the final projection.
    for (const { layer } of ratios) layer.getCanvas().setPixelRatio(1);
    try {
      renderer = new notebookView.renderer.LiveDocumentRenderer(notebookCanvasSource(raw), document.createElement('canvas'), {
        maxDimension: 1920,
        onFrame: canvas => {
          const mapping = projectionRef.current;
          if (disposed || !mapping) return;
          try {
            if (paintNotebookProjection(output, canvas, live.current.viewport, live.current.view, mapping.aspect)) {
              projectionPainted.current = true; setProjectionError(false);
            }
          } catch { fail(); }
        },
        onError: fail,
      });
    } catch {
      fail();
      return () => { disposed = true; for (const { layer, ratio } of ratios) layer.getCanvas().setPixelRatio(ratio); };
    }
    const renderFrame = () => {
      const mapping = projectionRef.current;
      if (disposed || !mapping) return;
      try {
        stage.draw();
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.globalCompositeOperation = 'source-over';
        context.clearRect(0, 0, raw.width, raw.height);
        // Erasing has already affected only the marks layer; compositing that
        // transparent layer over the camera cannot erase the source frame.
        for (const layer of stage.getLayers()) context.drawImage(layer.getCanvas()._canvas, 0, 0, raw.width, raw.height);
        const key = JSON.stringify(mapping.view);
        if (configured !== key) { configured = key; renderer.setView(mapping.view); }
        else renderer.render();
      } catch { fail(); }
    };
    projectorRef.current = { renderer, renderFrame };
    renderFrame();
    return () => {
      disposed = true; renderer.stop();
      if (projectorRef.current?.renderer === renderer) projectorRef.current = null;
      projectionPainted.current = false;
      for (const { layer, ratio } of ratios) layer.getCanvas().setPixelRatio(ratio);
    };
  }, [Boolean(projection), notebookView?.renderer, projection?.rawSize.width, projection?.rawSize.height, projectionAttempt]);

  useLayoutEffect(() => {
    projectorRef.current?.renderFrame();
  // Prepare export geometry when the view changes, not on every pen sample.
  // toDataURL explicitly refreshes the complete scene before saving.
  }, [projection, viewport.width, viewport.height, view.zoom, view.panX, view.panY, background, paperColor]);

  // ResizeObserver updates the canvas dimensions whenever a teacher opens the
  // answers column. Annotations remain normalized; only pixel pan is rescaled
  // so no old zoom offset pushes the displayed page outside the new viewport.
  const previousViewport = useRef<{ width: number; height: number } | null>(null);
  useLayoutEffect(() => {
    previousViewport.current = null;
  }, [viewScope]);
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const resized = (box: { width: number; height: number } | undefined) => {
      if (!box || !(box.width > 0) || !(box.height > 0)) return;
      const next = { width: box.width, height: box.height };
      const before = previousViewport.current;
      if (before && (Math.abs(before.width - next.width) >= 2 || Math.abs(before.height - next.height) >= 2)) {
        // Avoid unnecessary view updates at normal zoom; page already fits.
        if (live.current.view.zoom > 1) {
          onViewChangeRef.current?.(resizeView(live.current.view, before, next));
        }
      }
      previousViewport.current = next;
      // Document windows prepare their bounded backing before changing the
      // window size. Their full logical sheet must never become a raster.
      if (!onDocumentGestureRef.current || projectionRef.current) {
        boundLayerBacking(projectionRef.current?.rawSize ?? next, true);
      }
      setViewport(current =>
        current.width === next.width && current.height === next.height ? current : next,
      );
    };
    const observer = new ResizeObserver(entries => resized(entries[0]?.contentRect));
    observer.observe(element);
    // A committed document zoom resizes this page and asks for a re-measure in
    // the same layout phase. ResizeObserver only reports after the paint, and
    // for that frame the stage would still draw at the previous zoom inside
    // the new page: the picture jumps and comes back when the fingers lift.
    const scroller = element.closest<HTMLElement>('.whiteboard__pages--continuous');
    const sync = () => {
      const style = getComputedStyle(element);
      resized({ width: parseFloat(style.width), height: parseFloat(style.height) });
    };
    scroller?.addEventListener(DOCUMENT_MEASURE_EVENT, sync);
    return () => { observer.disconnect(); scroller?.removeEventListener(DOCUMENT_MEASURE_EVENT, sync); };
  }, []);

  const eraseHits = useRef(new Set<string>());
  const spaceHeld = useRef(false);

  /** Local pixel → normalized page coordinate, through the current zoom/pan. */
  const toPage = useCallback((local: Point) => {
    const { view: currentView, viewport: size, sourceAspect: aspect, projection: mapping } = live.current;
    const point = mapping ? notebookScreenToRaw(local, mapping, size, currentView)
      : toNormalized(screenToBoard(local, currentView), size, aspect);
    // Exactly the same stable positions are used for instant display, LiveKit
    // updates, persistence and PDF export. Avoid 16-digit float packets.
    return { x: Math.round(point.x * 10000) / 10000, y: Math.round(point.y * 10000) / 10000 };
  }, []);

  const aspectOfBoard = () => {
    if (live.current.projection) {
      const { width, height } = live.current.projection.rawSize;
      return width / height;
    }
    const { viewport: size, sourceAspect: aspect } = live.current;
    const box = letterbox(size, aspect);
    return box.height > 0 ? box.width / box.height : 1;
  };

  /** Points the laser: others see it via the callback, and so do you. */
  const pointLaser = (point: { x: number; y: number }) => {
    onLaserMove?.(point);
    setOwnLaser(point);
    window.clearTimeout(ownLaserTimer.current);
    ownLaserTimer.current = window.setTimeout(() => setOwnLaser(null), 1200);
  };
  useEffect(() => () => window.clearTimeout(ownLaserTimer.current), []);

  /** Opens the text box. On the tablet it is mounted inside the touch, so the keyboard may open. */
  const openText = (next: NonNullable<typeof textEdit>) => {
    openTextRef.current = true;
    if (nativeAppleInkRef.current) flushSync(() => setTextEdit(next));
    else setTextEdit(next);
  };

  const startStroke = (local: Point, pressure?: number) => {
    const { tool: active, color: ink, strokeWidth: width, eraserMode: eraser } = live.current;
    const point = toPage(local);

    if (active === 'pan') return;
    if (active === 'laser') {
      pointLaser(point);
      return;
    }
    if (active === 'text') {
      // A box that is still open is kept, not thrown away by the next click.
      if (textEditRef.current && textAreaRef.current) {
        const rewriting = Boolean(textEditRef.current.id);
        commitText(textAreaRef.current.value);
        // Leaving a rewritten label is the end of it, not the start of a new one.
        if (rewriting) return;
      }
      // The click marks the middle of the first letter, not the corner of a box.
      // (A turned notebook camera keeps the plain corner: its text is not upright.)
      const size = live.current.projection ? 0 : textPixelsRef.current;
      const start = { x: local.x - size * TEXT_FIRST_LETTER_X, y: local.y - size * TEXT_LINE_HEIGHT / 2 };
      const origin = toPage(start);
      openText({ px: start, nx: origin.x, ny: origin.y });
      return;
    }
    if (active === 'select') {
      const hit = shapeAt(live.current.shapes.filter(entry => entry.shape.kind === 'erase' || live.current.canMoveOthers || !live.current.actorId || entry.layerOwnerId === live.current.actorId), point, HIT_TOLERANCE, aspectOfBoard());
      const now = performance.now(), last = lastSelectTap.current;
      lastSelectTap.current = hit ? { id: hit.operationId, at: now } : null;
      // Second press on the same label: rewrite it in place.
      if (hit && hit.shape.kind === 'text' && last?.id === hit.operationId && now - last.at < 450
        && !live.current.readOnly && !live.current.projection && (!actorId || hit.layerOwnerId === actorId)) {
        lastSelectTap.current = null;
        const { viewport: size, sourceAspect: aspect, view: currentView } = live.current;
        const board = toPixels({ x: hit.shape.x ?? 0, y: hit.shape.y ?? 0 }, size, aspect);
        setSelectedIds([]);
        onTextEditStart?.(hit.shape);
        openText({ px: { x: board.x * currentView.zoom + currentView.panX, y: board.y * currentView.zoom + currentView.panY },
          nx: hit.shape.x ?? 0, ny: hit.shape.y ?? 0, id: hit.operationId, initial: hit.shape.text ?? '' });
        return;
      }
      if (hit) {
        // Pressing one of several selected marks moves them all together.
        const ids = selectedIdsRef.current.includes(hit.operationId) ? selectedIdsRef.current : [hit.operationId];
        setSelectedIds(ids);
        dragStart.current = { point, ids };
        dragDeltaRef.current = { dx: 0, dy: 0 };
        setDragDelta({ dx: 0, dy: 0 });
      } else {
        setSelectedIds([]);
        setMarquee({ from: point, to: point });
      }
      return;
    }
    if (active === 'erase' && eraser === 'stroke') {
      eraseHits.current = new Set();
      eraseAt(point);
      return;
    }

    const next: Shape =
      active === 'pen' || active === 'highlighter' || active === 'erase'
        ? { kind: active, color: ink, width, points: [[point.x, point.y]],
            ...(active === 'pen' && pressure !== undefined && Number.isFinite(pressure)
              ? { pressures: [Math.round(Math.max(0, Math.min(1, pressure)) * 100) / 100] } : {}) }
        : active === 'line' || active === 'arrow'
          ? { kind: active, color: ink, width, x1: point.x, y1: point.y, x2: point.x, y2: point.y }
          : { kind: active, color: ink, width, x: point.x, y: point.y, w: 0, h: 0 };
    straightPen.current = null;
    boxOrigin.current = { x: point.x, y: point.y };
    draftRef.current = next;
    inkStrokeIdRef.current = crypto.randomUUID();
    setDraft(next);
    onDraftChange?.(next, inkStrokeIdRef.current);
  };

  const submitInk = (shape: Shape, id: string) => {
    let outcome: void | boolean | Promise<boolean | void>;
    try { outcome = onCommitRef.current(shape, id); }
    catch { outcome = false; }
    void Promise.resolve(outcome).then(
      (saved) => setPendingInk((current) =>
        current.map((entry) => entry.id === id
          ? { ...entry, status: saved === false ? 'failed' : 'saved' } : entry)),
      () => setPendingInk((current) =>
        current.map((entry) => entry.id === id ? { ...entry, status: 'failed' } : entry)),
    );
  };

  const commitInk = (shape: Shape, operationId?: string) => {
    const id = operationId ?? crypto.randomUUID();
    setPendingInk((current) => [
      ...current.filter((entry) => entry.id !== id),
      { id, page: pageKey, shape, status: 'saving' },
    ]);
    submitInk(shape, id);
  };

  const retryInk = (entry: PendingInk) => {
    setPendingInk((current) => current.map((item) =>
      item.id === entry.id ? { ...item, status: 'saving' } : item));
    // The same operation ID makes network retries idempotent on the server.
    submitInk(entry.shape, entry.id);
  };

  // Never remove a just-written shape until the acknowledged server copy has
  // rendered. While it is pending, hide its optimistic twin to avoid a flash.
  const renderedIds = shapes.map((entry) => entry.operationId).join(',');
  const confirmedIds = pendingInk.filter((entry) => entry.status === 'saved').map((entry) => entry.id).join(',');
  useEffect(() => {
    const visible = new Set(renderedIds ? renderedIds.split(',') : []);
    setPendingInk((current) => {
      const next = current.filter((entry) =>
        !(entry.status === 'saved' && entry.page === pageKey && visible.has(entry.id)));
      return next.length === current.length ? current : next;
    });
  }, [pageKey, renderedIds, confirmedIds]);

  const eraseAt = (point: { x: number; y: number }) => {
    const hit = shapeAt(live.current.shapes, point, HIT_TOLERANCE, aspectOfBoard());
    if (!hit || eraseHits.current.has(hit.operationId)) return;
    // Only your own marks can be deleted; the board enforces it too.
    if (live.current.actorId && hit.layerOwnerId !== live.current.actorId) return;
    eraseHits.current.add(hit.operationId);
    onEraseShape?.(hit.operationId);
  };

  const moveStroke = (local: Point, pressure?: number, force = false) => {
    const { tool: active, eraserMode: eraser } = live.current;
    const now = performance.now();
    if (!force && now - lastSample.current < SAMPLE_INTERVAL_MS) return;
    lastSample.current = now;
    const point = toPage(local);

    if (active === 'laser') {
      pointLaser(point);
      return;
    }
    if (active === 'select' && dragStart.current) {
      const delta = { dx: point.x - dragStart.current.point.x, dy: point.y - dragStart.current.point.y };
      dragDeltaRef.current = delta;
      setDragDelta(delta);
      return;
    }
    if (active === 'select' && marqueeRef.current) {
      setMarquee({ from: marqueeRef.current.from, to: point });
      return;
    }
    if (active === 'erase' && eraser === 'stroke') {
      eraseAt(point);
      return;
    }

    const current = draftRef.current;
    if (!current) return;
    if (current.points) {
      const end = current.points[current.points.length - 1];
      if (end && Math.hypot(point.x - end[0], point.y - end[1]) < 0.0001) return;
    }
    let next: Shape;
    if (current.kind === 'pen' && current.points && (keys.current.shift || straightPen.current)) {
      // Shift: a straight horizontal or vertical line from where the pen went
      // down. Its direction is chosen by the first real movement; moving back
      // along it shortens the line instead of drawing over it.
      const [x, y] = current.points[0], from = { x, y };
      straightPen.current ??= { axis: null };
      straightPen.current.axis ??= dominantAxis(from, point, aspectOfBoard());
      const end = straightPen.current.axis ? snapLineEnd(from, point, aspectOfBoard(), straightPen.current.axis) : from;
      next = { ...current, points: [[x, y], [end.x, end.y]],
        ...(current.pressures ? { pressures: [current.pressures[0], current.pressures[0]] } : {}) };
    } else if (current.points) {
      // Bounded append-only ink prevents a single very long contact from
      // exceeding the server's 16 KB payload cap. No pen-up resampling.
      const atLimit = current.points.length >= 480;
      const points = atLimit
        ? [...current.points.slice(0, -1), [point.x, point.y] as [number, number]]
        : [...current.points, [point.x, point.y] as [number, number]];
      const pressures = current.pressures
        ? (atLimit ? current.pressures.slice(0, -1) : current.pressures).concat(
          pressure !== undefined && Number.isFinite(pressure)
            ? Math.round(Math.max(0, Math.min(1, pressure)) * 100) / 100
            : current.pressures[current.pressures.length - 1],
        )
        : undefined;
      next = { ...current, points, ...(pressures ? { pressures } : {}) };
    } else if (current.x1 !== undefined) {
      // Shift: horizontal or vertical around the point the line started from.
      const end = keys.current.shift
        ? snapLineEnd({ x: current.x1, y: current.y1 ?? 0 }, point, aspectOfBoard()) : point;
      next = { ...current, x2: end.x, y2: end.y };
    } else {
      // Shift: square or circle. Ctrl: grown from the point first pressed.
      const origin = boxOrigin.current ?? { x: current.x ?? 0, y: current.y ?? 0 };
      next = { ...current, ...constrainBox(origin, point, aspectOfBoard(),
        { square: keys.current.shift, centred: keys.current.ctrl }) };
    }
    draftRef.current = next;
    setDraft(next);
    onDraftChange?.(next, inkStrokeIdRef.current ?? undefined);
  };

  const endStroke = () => {
    if (dragStart.current) {
      const { ids } = dragStart.current;
      const delta = dragDeltaRef.current;
      dragStart.current = null;
      dragDeltaRef.current = null;
      setDragDelta(null);
      if (delta && Math.hypot(delta.dx, delta.dy) > 0.002) {
        for (const id of ids) {
          const original = live.current.shapes.find((entry) => entry.operationId === id);
          if (original) onMoveShape?.(id, translateShape(original.shape, delta.dx, delta.dy));
        }
      }
      return;
    }
    if (marqueeRef.current) {
      // Everything the band touches is selected, as on a desktop.
      const { from, to } = marqueeRef.current;
      setMarquee(null);
      const band = { minX: Math.min(from.x, to.x), maxX: Math.max(from.x, to.x), minY: Math.min(from.y, to.y), maxY: Math.max(from.y, to.y) };
      if (band.maxX - band.minX < 0.004 && band.maxY - band.minY < 0.004) return;
      const aspect = aspectOfBoard();
      setSelectedIds(live.current.shapes.filter((entry) => {
        if (entry.shape.kind === 'erase' || (!live.current.canMoveOthers && live.current.actorId && entry.layerOwnerId !== live.current.actorId)) return false;
        const box = shapeBounds(entry.shape, aspect);
        return box !== null && box.minX <= band.maxX && box.maxX >= band.minX && box.minY <= band.maxY && box.maxY >= band.minY;
      }).map((entry) => entry.operationId));
      return;
    }
    const finished = draftRef.current;
    const strokeId = inkStrokeIdRef.current ?? undefined;
    draftRef.current = null;
    inkStrokeIdRef.current = null;
    setDraft(null);
    // Keep final geometry visible remotely until its exact saved operation
    // appears. Merely sending "null" causes a visible gap on slow networks.
    onDraftChange?.(finished, strokeId, true);
    if (!finished) return;
    // Keep precisely the geometry already displayed under the Pencil.
    // Previously thinning at pen-up made the written glyph morph visibly.
    commitInk(finished, strokeId);
  };

  const cancelStroke = () => {
    onDraftChange?.(null, inkStrokeIdRef.current ?? undefined);
    inkStrokeIdRef.current = null;
    draftRef.current = null;
    setDraft(null);
    onDraftChange?.(null);
    dragStart.current = null;
    dragDeltaRef.current = null;
    setDragDelta(null);
    setMarquee(null);
  };

  const applyIntents = (intents: Intent[]) => {
    for (const intent of intents) {
      switch (intent.type) {
        case 'stroke-start':
          // Both Pointer Events and native Pencil input enter here. Keep the
          // transform fixed once ink begins, even if wheel input preceded it
          // in the same animation frame.
          cancelWheelView();
          if (!live.current.readOnly || live.current.tool === 'laser') startStroke(intent.point, intent.pointerKind === 'pen' ? intent.pressure : undefined);
          break;
        case 'stroke-move':
          if (!live.current.readOnly || live.current.tool === 'laser') moveStroke(intent.point, intent.pressure);
          break;
        case 'stroke-end':
          endStroke();
          break;
        case 'stroke-cancel':
          cancelStroke();
          break;
        case 'view':
          onViewChange?.(intent.view);
          break;
        case 'scroll':
          if (!lockedRef.current) onScrollGestureRef.current?.(intent.dx, intent.dy);
          break;
        case 'document-gesture': {
          if (lockedRef.current) break;
          const origin = gestureOrigin.current ?? containerRef.current?.getBoundingClientRect() ?? { left: 0, top: 0 };
          onDocumentGestureRef.current?.({ ...intent.gesture,
            anchor: { x: intent.gesture.anchor.x + origin.left, y: intent.gesture.anchor.y + origin.top } });
          break;
        }
      }
    }
  };

  const controller = useMemo(
    () =>
      new GestureController({
        mode: () => inputModeRef.current,
        view: () => live.current.view,
        board: () => live.current.viewport,
        locked: () => lockedRef.current,
        continuous: () => Boolean(onScrollGestureRef.current),
        documentZoom: () => Boolean(onDocumentGestureRef.current),
      }),
    [],
  );
  const inputModeRef = useRef(inputMode);
  // A viewer who cannot draw has nothing for one finger to do but move the page.
  inputModeRef.current = readOnly ? 'stylus' : inputMode;
  const lockedRef = useRef(navigationLocked);
  lockedRef.current = navigationLocked;

  useEffect(() => () => controller.reset(), [controller]);

  const localPoint = (event: React.MouseEvent): Point => {
    const rect = containerRef.current?.getBoundingClientRect();
    return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) };
  };
  const gesturePoint = (event: React.MouseEvent): Point => {
    const origin = (onScrollGestureRef.current || onDocumentGestureRef.current) && !controller.isDrawing ? gestureOrigin.current : null;
    return origin ? { x: event.clientX - origin.left, y: event.clientY - origin.top } : localPoint(event);
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    // On iPadOS native Touch Events own Pencil strokes; pointer events would
    // otherwise duplicate or drop fast short strokes when Scribble is enabled.
    if (nativeAppleInkRef.current && event.pointerType !== 'mouse') return;
    if (externalNavigation.current && event.pointerType === 'touch') return;
    if (textEdit) return;
    const kind = normalizePointerKind(event.pointerType);
    if ((onScrollGestureRef.current || onDocumentGestureRef.current) && ((!controller.isDrawing && !controller.isNavigating) || kind === 'pen')) {
      const rect = containerRef.current?.getBoundingClientRect();
      gestureOrigin.current = rect ? { left: rect.left, top: rect.top } : null;
    }
    // A resting hand must not change the zoom in stylus mode either.
    const palm = isPalmContact(kind, event.width, event.height);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Capture is a nicety (keeps a drag alive off-surface); not required.
    }
    // Middle button, or space held, moves the page instead of drawing.
    const navigate = (live.current.tool === 'pan' && !lockedRef.current) || (kind === 'mouse' && (event.button === 1 || spaceHeld.current));
    if (navigate) event.preventDefault();
    applyIntents(controller.down(event.pointerId, kind, gesturePoint(event), palm, navigate, kind === 'pen' ? event.pressure : undefined));
  };
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (nativeAppleInkRef.current && event.pointerType !== 'mouse') return;
    if (externalNavigation.current && event.pointerType === 'touch') return;
    // A laser follows the pointer even with no button down, like a real one.
    if (live.current.tool === 'laser' && event.buttons === 0) {
      const now = performance.now();
      if (now - lastSample.current >= SAMPLE_INTERVAL_MS) {
        lastSample.current = now;
        pointLaser(toPage(localPoint(event)));
      }
      return;
    }
    applyIntents(controller.move(event.pointerId, gesturePoint(event), event.pointerType === 'pen' ? event.pressure : undefined));
  };
  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (nativeAppleInkRef.current && event.pointerType !== 'mouse') return;
    if (externalNavigation.current && event.pointerType === 'touch') return;
    // Preserve the final position even when the entire short stroke fits in
    // one 16ms sample window; do not turn quick crossbars into dots.
    if (controller.isDrawing) moveStroke(localPoint(event), event.pressure, true);
    applyIntents(controller.up(event.pointerId));
  };
  const onPointerCancel = (event: React.PointerEvent<HTMLDivElement>) => {
    if (nativeAppleInkRef.current && event.pointerType !== 'mouse') return;
    if (externalNavigation.current && event.pointerType === 'touch') return;
    applyIntents(controller.up(event.pointerId, true));
  };

  const onLostPointerCapture = (event: React.PointerEvent<HTMLDivElement>) => {
    if (nativeAppleInkRef.current && event.pointerType !== 'mouse') return;
    // Releasing browser pointer capture without pointerup used to leave the
    // canvas thinking the pen was held down forever. End exactly once; a
    // normal pointerup already moved the controller back to idle.
    applyIntents(controller.up(event.pointerId));
  };

  // Keep callbacks current across React renders without ever detaching the
  // Pencil input listeners during a stroke.
  const closeOpenTextRef = useRef<() => void>(() => {});
  // iPad: Safari opens the keyboard only for a focus made while a touch is
  // ending, never while it begins. A box opened by a touch is therefore
  // focused when that touch lifts.
  const nativeTouchRef = useRef(false);
  const pendingTextFocusRef = useRef(false);
  const focusPendingText = () => {
    nativeTouchRef.current = false;
    if (!pendingTextFocusRef.current) return;
    pendingTextFocusRef.current = false;
    const element = textAreaRef.current;
    if (!element) return;
    element.focus({ preventScroll: true });
    if (textEditRef.current?.id) element.select();
  };
  const focusPendingTextRef = useRef(focusPendingText);
  focusPendingTextRef.current = focusPendingText;
  const startStrokeRef = useRef(startStroke);
  startStrokeRef.current = startStroke;
  const openTextRef = useRef(false);
  openTextRef.current = textEdit !== null;
  const applyInkIntentsRef = useRef(applyIntents);
  applyInkIntentsRef.current = applyIntents;
  useEffect(() => {
    const surface = containerRef.current;
    if (!surface || detectTabletInkBackend(getTabletInkPlatform()) !== 'ios-touch') return;
    const local = (x: number, y: number): Point => {
      const rect = surface.getBoundingClientRect();
      return { x: x - rect.left, y: y - rect.top };
    };
    const driver = attachTabletInkInput(surface, {
      onStart(point, meta) {
        // React owns real mouse events; the native driver owns Pencil/touch.
        if (meta.device === 'mouse') return;
        if (externalNavigation.current && meta.device === 'finger') return;
        // A touch beside an open text box finishes it. Touches are not
        // followed by a blur here, so without this the box would stay open
        // and the page could not be written on any more.
        if (openTextRef.current) { closeOpenTextRef.current(); return; }
        nativeTouchRef.current = true;
        if (meta.device === 'pen') {
          tabletNavigation.reset();
          // Notify before starting ink: the parent releases any cross-page
          // navigation synchronously, without cancelling this new Pencil stroke.
          reportNativePenContact(true);
        }
        applyInkIntentsRef.current(controller.down(meta.inputId, meta.device === 'finger' ? 'touch' : meta.device,
          local(point.clientX, point.clientY), false, live.current.tool === 'pan' && !lockedRef.current,
          meta.device === 'pen' ? point.pressure : undefined));
      },
      onMove(point, meta) {
        if (meta.device === 'mouse') return;
        if (externalNavigation.current && meta.device === 'finger') return;
        applyInkIntentsRef.current(controller.move(meta.inputId,
          local(point.clientX, point.clientY), meta.device === 'pen' ? point.pressure : undefined));
      },
      onEnd(point, meta, cancelled) {
        if (meta.device === 'mouse') return;
        if (externalNavigation.current && meta.device === 'finger') return;
        // Recovery supplies the last delivered sample, not a new lift position.
        // The sheet may have moved or resized since that client coordinate.
        if (!cancelled && !meta.recovered && controller.isDrawing) {
          moveStroke(local(point.clientX, point.clientY), point.pressure, true);
        }
        applyInkIntentsRef.current(controller.up(meta.inputId, cancelled));
        if (meta.device === 'pen') reportNativePenContact(false);
        focusPendingTextRef.current();
      },
      onTap(point) {
        // Pencil mode: fingers move the sheet and never reach the tools, so a
        // finger could neither place a text box nor leave one.
        if (externalNavigation.current) return;
        if (openTextRef.current) { closeOpenTextRef.current(); return; }
        if (live.current.tool !== 'text' || live.current.readOnly || lockedRef.current) return;
        nativeTouchRef.current = true;
        startStrokeRef.current(local(point.clientX, point.clientY));
        focusPendingTextRef.current();
      },
      onGesture(contacts) {
        // Track actual native fingers, not the duplicate Safari Pointer Events.
        // Never navigate while a Pencil stroke is active, nor while the
        // participant is locked into following the teacher's view.
        if (externalNavigation.current || controller.isDrawing) {
          tabletNavigation.reset();
          return;
        }
        const rect = surface.getBoundingClientRect();
        const next = tabletNavigation.update(
          contacts,
          { left: rect.left, top: rect.top },
          live.current.view,
          live.current.viewport,
          {
            locked: lockedRef.current,
            // Stylus mode: one finger pans; finger-draw mode: only two fingers
            // navigate, preventing unintended marks from the pinch.
            allowOneFingerPan: inputModeRef.current === 'stylus' || live.current.tool === 'pan',
            onScrollGesture: onScrollGestureRef.current,
            onDocumentGesture: onDocumentGestureRef.current,
          },
        );
        if (next) onViewChangeRef.current?.(next);
      },
    }, {
      allowFinger: () => inputModeRef.current === 'finger' && !live.current.readOnly && live.current.tool !== 'pan',
      // Do NOT hand fingers to Safari's native pinch zoom. The board itself
      // interprets touch contacts and transforms only its Konva stage.
      nativeFingerNavigation: false,
      pointerCapture: false,
    });
    nativeAppleInkRef.current = true;
    return () => {
      nativeAppleInkRef.current = false;
      tabletNavigation.reset();
      driver.destroy();
      reportNativePenContact(false);
    };
  }, [controller, tabletNavigation]);

  const zoomAtClient = (scale: number, clientPoint: Point) => {
    if (!activeRef.current || lockedRef.current || controller.isDrawing || !Number.isFinite(scale) || scale <= 0) return;
    if (onDocumentGestureRef.current) {
      onDocumentGestureRef.current({ scale, anchor: clientPoint, pan: { x: 0, y: 0 } });
    } else if (onViewChangeRef.current) {
      const rect = containerRef.current?.getBoundingClientRect();
      const local = { x: clientPoint.x - (rect?.left ?? 0), y: clientPoint.y - (rect?.top ?? 0) };
      queueWheelView(zoomAbout(wheelView.current, wheelView.current.zoom * scale, local, live.current.viewport));
    }
  };
  const onWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (!active || navigationLocked || controller.isDrawing) { if (onScrollGesture || onDocumentGesture) event.stopPropagation(); return; }
    // Ordinary trackpad movement scrolls. Zoom requires an explicit modifier
    // or a consumer that separately opts into wheel zoom.
    if (event.ctrlKey || event.metaKey || (wheelAction === 'zoom' && event.deltaY !== 0)) {
      event.stopPropagation();
      zoomAtClient(wheelZoomScale(event, live.current.viewport.height), { x: event.clientX, y: event.clientY });
    } else if (onScrollGesture) {
      // Do not mix a script scrollTop write with WebKit's momentum scroll.
      if (nativeDocumentWheel) return;
      event.stopPropagation();
      const delta = wheelDeltaPixels(event, live.current.viewport.height);
      onScrollGesture(delta.x, delta.y);
    } else if (wheelView.current.zoom > 1 && onViewChangeRef.current) {
      event.stopPropagation();
      const delta = wheelDeltaPixels(event, live.current.viewport.height);
      queueWheelView(panBy(wheelView.current, -delta.x, -delta.y, live.current.viewport));
    }
  };
  useEffect(() => {
    const surface = containerRef.current;
    if (!surface) return;
    // React's wheel listener is passive in browsers. Prevent native scrolling
    // separately, so one wheel event cannot move the document twice.
    const preventNativeWheel = (event: WheelEvent) => {
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      const zoom = event.ctrlKey || event.metaKey || (wheelActionRef.current === 'zoom' && event.deltaY !== 0);
      if (nativeDocumentWheelRef.current && onScrollGestureRef.current && !zoom) {
        // Visibility can lag native scrolling by a frame. The parent checks
        // document activity, while activeRef only describes this page.
        if (lockedRef.current || controller.isDrawing) event.preventDefault();
        return;
      }
      if (onScrollGestureRef.current || (zoom && (onViewChangeRef.current || onDocumentGestureRef.current))
          || (wheelView.current.zoom > 1 && onViewChangeRef.current)) event.preventDefault();
    };
    surface.addEventListener('wheel', preventNativeWheel, { passive: false });
    return () => surface.removeEventListener('wheel', preventNativeWheel);
  }, []);

  const onKeyUp = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === ' ') spaceHeld.current = false;
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === ' ') {
      spaceHeld.current = true;
      event.preventDefault();
    }
    if ((event.key === 'Delete' || event.key === 'Backspace') && selectedIds.length > 0 && !live.current.readOnly) {
      for (const id of selectedIds) onEraseShape?.(id);
      setSelectedIds([]);
    }
    if (event.key === 'Escape') setSelectedIds([]);
  };

  // A tool switch ends any selection: the box only makes sense for 'select'.
  useEffect(() => {
    if (tool !== 'select') { setSelectedIds([]); setMarquee(null); }
  }, [tool]);
  // A page flip or a delete can leave the selection pointing at nothing.
  useEffect(() => {
    if (selectedIds.some((id) => !shapes.some((entry) => entry.operationId === id))) {
      setSelectedIds(selectedIds.filter((id) => shapes.some((entry) => entry.operationId === id)));
    }
  }, [shapes, selectedIds]);

  // Enter commits and unmounts the box, and some browsers then fire blur on the
  // removed input; the ref makes the second call see "nothing being edited".
  const textEditRef = useRef(textEdit);
  textEditRef.current = textEdit;
  const commitText = (value: string) => {
    const edit = textEditRef.current;
    textEditRef.current = null;
    setTextEdit(null);
    // Back to the board, so tool keys and Ctrl+Z work right after typing.
    if (edit && document.activeElement === textAreaRef.current) containerRef.current?.focus({ preventScroll: true });
    const text = value.trim();
    if (edit?.id) {
      // Rewriting a saved label: same place, the text and style chosen now.
      onTextEditEnd?.();
      const original = live.current.shapes.find((entry) => entry.operationId === edit.id);
      if (!original || live.current.readOnly) return;
      if (!text) { onEraseShape?.(edit.id); return; }
      const next: Shape = { ...original.shape, text: text.slice(0, 500),
        size: normalizedTextSize(textFontSize), font: textFont, bold: textBold, color };
      if (JSON.stringify(next) !== JSON.stringify(original.shape)) onMoveShape?.(edit.id, next);
      return;
    }
    if (!edit || !text || live.current.readOnly) return;
    commitInk({ kind: 'text', x: edit.nx, y: edit.ny, text: text.slice(0, 500),
      size: normalizedTextSize(textFontSize), font: textFont, bold: textBold, color });
  };

  closeOpenTextRef.current = () => {
    if (textEditRef.current) commitText(textAreaRef.current?.value ?? '');
  };

  // The board takes focus back right after the pointer goes down, which would
  // blur a box focused on mount and close it empty. Focusing a frame later wins.
  const focusTextInput = useCallback((element: HTMLTextAreaElement | null) => {
    textAreaRef.current = element;
    // On an iPad a box opened by a touch is focused when the touch lifts:
    // only then does Safari open the keyboard (see focusPendingText).
    if (element && nativeAppleInkRef.current && nativeTouchRef.current) {
      pendingTextFocusRef.current = true;
      return;
    }
    if (element) window.requestAnimationFrame(() => {
      element.focus();
      // A label opened for rewriting starts fully selected, ready to be replaced.
      if (textEditRef.current?.id) element.select();
    });
  }, []);
  // Choosing a font, size or colour in the toolbar takes focus from the box.
  // That is not "done typing": the press is remembered so blur can tell.
  const toolbarPress = useRef(0);
  useEffect(() => {
    if (!textEdit) return;
    const press = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest('.board-toolbar, .board-toolbar__color-popover')) {
        toolbarPress.current = performance.now();
      }
    };
    document.addEventListener('pointerdown', press, true);
    return () => document.removeEventListener('pointerdown', press, true);
  }, [textEdit]);

  const flatten = (points: [number, number][]) =>
    points.flatMap(([x, y]) => {
      const pixel = toPixels({ x, y }, sceneViewport, sceneAspect);
      return [pixel.x, pixel.y];
    });

  const renderShape = (key: string, shape: Shape, dim = false) => {
    const stroke = shape.color ?? '#111111';
    // Stroke width is normalized to the surface, so it scales with the view.
    const width = strokeWidthPixels(shape.width, sceneViewport, sceneAspect);
    const opacity = (shape.kind === 'highlighter' ? 0.35 : 1) * (dim ? 0.7 : 1);

    switch (shape.kind) {
      case 'interactive': {
        if(!shape.interactive)return null;
        const origin=toPixels({x:shape.x??0,y:shape.y??0},sceneViewport,sceneAspect),box=letterbox(sceneViewport,sceneAspect);
        return <KonvaShape key={key} sceneFunc={context=>drawInteractive(context._context,shape.interactive!,origin.x,origin.y,(shape.w??0)*box.width,(shape.h??0)*box.height)}/>;
      }
      case 'pen': {
        const outline = penOutline(shape, sceneViewport, sceneAspect);
        return <KonvaShape key={key} fill={stroke} opacity={opacity}
          sceneFunc={(context, node) => { if (tracePenOutline(context, outline)) context.fillStrokeShape(node); }} />;
      }
      case 'highlighter':
      case 'erase':
        return (
          <Line
            key={key}
            points={flatten(shape.points ?? [])}
            stroke={shape.kind === 'erase' ? '#ffffff' : stroke}
            strokeWidth={shape.kind === 'erase' ? width * 3 : width}
            opacity={opacity}
            lineCap="round"
            lineJoin="round"
            tension={0.3}
            globalCompositeOperation={shape.kind === 'erase' ? 'destination-out' : 'source-over'}
          />
        );
      case 'line':
      case 'arrow': {
        const from = toPixels({ x: shape.x1 ?? 0, y: shape.y1 ?? 0 }, sceneViewport, sceneAspect);
        const to = toPixels({ x: shape.x2 ?? 0, y: shape.y2 ?? 0 }, sceneViewport, sceneAspect);
        const points = [from.x, from.y, to.x, to.y];
        return shape.kind === 'arrow' ? (
          <Arrow key={key} points={points} stroke={stroke} fill={stroke} strokeWidth={width} opacity={opacity} />
        ) : (
          <Line key={key} points={points} stroke={stroke} strokeWidth={width} opacity={opacity} />
        );
      }
      case 'rect': {
        const origin = toPixels({ x: shape.x ?? 0, y: shape.y ?? 0 }, sceneViewport, sceneAspect);
        const box = letterbox(sceneViewport, sceneAspect);
        return (
          <Rect
            key={key}
            x={origin.x}
            y={origin.y}
            width={(shape.w ?? 0) * box.width}
            height={(shape.h ?? 0) * box.height}
            stroke={stroke}
            strokeWidth={width}
            opacity={opacity}
          />
        );
      }
      case 'ellipse': {
        const origin = toPixels({ x: shape.x ?? 0, y: shape.y ?? 0 }, sceneViewport, sceneAspect);
        const box = letterbox(sceneViewport, sceneAspect);
        return (
          <Ellipse
            key={key}
            x={origin.x + ((shape.w ?? 0) * box.width) / 2}
            y={origin.y + ((shape.h ?? 0) * box.height) / 2}
            radiusX={Math.abs(((shape.w ?? 0) * box.width) / 2)}
            radiusY={Math.abs(((shape.h ?? 0) * box.height) / 2)}
            stroke={stroke}
            strokeWidth={width}
            opacity={opacity}
          />
        );
      }
      case 'text': {
        const origin = toPixels({ x: shape.x ?? 0, y: shape.y ?? 0 }, sceneViewport, sceneAspect);
        const box = letterbox(sceneViewport, sceneAspect);
        return (
          <Text
            key={key}
            x={origin.x}
            y={origin.y}
            // Konva draws text as canvas glyphs, never as DOM, so markup in a
            // label cannot become an element.
            text={shape.text ?? ''}
            fontSize={shapeTextSizePx(shape.size, box.height)}
            fontFamily={textStyleFor(shape.font, shape.bold).fontFamily}
            fontStyle={textStyleFor(shape.font, shape.bold).fontStyle}
            lineHeight={TEXT_LINE_HEIGHT}
            wrap="word"
            width={Math.max(10, box.width - (origin.x - box.left))}
            fill={stroke}
            opacity={opacity}
          />
        );
      }
      default:
        return null;
    }
  };

  const savedStrokeIds = useMemo(() => new Set(shapes.map((saved) => saved.operationId)), [shapes]);
  const visibleRemoteDrafts = remoteDrafts.filter((entry) => {
    // Avoid double-thick ink while the old preview and saved line overlap.
    const id = entry.id.slice(entry.id.lastIndexOf(':') + 1);
    return !savedStrokeIds.has(id);
  });
  const selectedKey = selectedIds.join(',');
  const selectionBox = letterbox(sceneViewport, sceneAspect);
  const boardAspect = selectionBox.height > 0 ? selectionBox.width / selectionBox.height : 1;
  const shownSelected = useMemo(() => {
    const picked = new Map<string, Shape>();
    for (const entry of shapes) {
      if (!selectedIds.includes(entry.operationId)) continue;
      picked.set(entry.operationId, dragDelta ? translateShape(entry.shape, dragDelta.dx, dragDelta.dy) : entry.shape);
    }
    return picked;
  }, [shapes, selectedKey, dragDelta]);
  const selectionBounds = useMemo(() => {
    let all: ReturnType<typeof shapeBounds> = null;
    for (const shape of shownSelected.values()) {
      const box = shapeBounds(shape, boardAspect);
      if (!box) continue;
      all = all ? { minX: Math.min(all.minX, box.minX), minY: Math.min(all.minY, box.minY),
        maxX: Math.max(all.maxX, box.maxX), maxY: Math.max(all.maxY, box.maxY) } : box;
    }
    return all;
  }, [shownSelected, boardAspect]);
  const editedTextId = textEdit?.id;

  // The saved sheet does not need a complete Perfect Freehand repaint for
  // every 16-ms local Pencil sample or incoming live preview. Reuse the
  // stable Konva nodes until the durable operations or page geometry change.
  const savedInkNodes = useMemo(() => {
    const preview = dragDelta ? shapes.map(entry => {
      const moved = shownSelected.get(entry.operationId);
      return moved ? reposition(entry, moved, -Number.MAX_SAFE_INTEGER) : entry;
    }) : shapes;
    return planInk(preview, boardAspect).map(({ operationId, shape, masks }) => {
      if (operationId === editedTextId) return null;
      const ink = renderShape(operationId, shape, !!dragDelta && shownSelected.has(operationId));
      if (!masks) return ink;
      return <Group key={operationId} listening={false} ref={node => {
        if (node) node.clearCache().cache(inkCache(shape, sceneViewport, sceneAspect));
      }}>
        {ink}
        {masks.map((mask, i) => renderShape('cut-' + i, mask))}
      </Group>;
    });
  }, [shapes, boardAspect, shownSelected, dragDelta, editedTextId, sceneViewport.width, sceneViewport.height, sceneAspect]);
  // A stroke that is still being saved is drawn from this local copy. Once the
  // board has listed it and then no longer does, it was undone or erased: it
  // must disappear now, not when the server answers.
  const listedPending = useRef(new Set<string>());
  for (const entry of pendingOnPage) if (savedStrokeIds.has(entry.id)) listedPending.current.add(entry.id);
  const withdrawnKey = pendingOnPage.filter((entry) => listedPending.current.has(entry.id) && !savedStrokeIds.has(entry.id))
    .map((entry) => entry.id).join(',');
  const pendingInkNodes = useMemo(() => {
    const withdrawn = new Set(withdrawnKey ? withdrawnKey.split(',') : []);
    return pendingOnPage.filter((entry) => !savedStrokeIds.has(entry.id) && !withdrawn.has(entry.id)).map((entry) =>
      renderShape(`pending-${entry.id}`, entry.shape));
  }, [pendingOnPage, savedStrokeIds, withdrawnKey, sceneViewport.width, sceneViewport.height, sceneAspect]);
  // Only the ordinary shared/document board uses a separate transient layer.
  // Camera projection keeps its original three-layer compositing pipeline.
  const separateInkPreviews = !backgroundLive && !projection;

  const backgroundBox = letterbox(sceneViewport, sceneAspect);
  const textPosition = textEdit && projection ? notebookRawToScreen({ x: textEdit.nx, y: textEdit.ny }, projection, viewport, view) : textEdit?.px;
  // The size the committed text will have on this screen, so the box being
  // typed into shows it exactly as it will stay: same size, same place.
  const textPixels = shapeTextSizePx(normalizedTextSize(textFontSize),
    projection ? letterbox(viewport, projection.aspect).height : backgroundBox.height)
    * view.zoom * (projection ? 1 : documentScaleY);
  textPixelsRef.current = textPixels;
  // Same width the ink is drawn with (the eraser removes three widths).
  const inkOverApps = !projection && !!renderApp && shapes.some(entry => entry.shape.kind === 'app' && entry.shape.app);
  useLayoutEffect(() => {
    // Ink is drawn over generated apps: every layer above the page is lifted above the app frames and lets
    // pointers through, so a frame under them still receives the hand when it is being operated.
    const stage = stageRef.current, layers = typeof stage?.getLayers === 'function' ? stage.getLayers().slice(1) : [];
    for (const layer of layers) {
      const canvas = typeof layer.getNativeCanvasElement === 'function' ? layer.getNativeCanvasElement() : null;
      if (!canvas) continue;
      canvas.style.zIndex = inkOverApps ? '2' : '';
      canvas.style.pointerEvents = inkOverApps ? 'none' : '';
    }
  });
  const brushTool = tool === 'pen' || tool === 'highlighter' || tool === 'erase';
  brushSize.current = !brushTool || effectiveReadOnly || projection ? 0
    : strokeWidthPixels(strokeWidth, sceneViewport, sceneAspect) * (tool === 'erase' ? 3 : 1) * view.zoom * documentScaleX;
  if (brushSize.current <= 0 && brushRef.current) brushRef.current.hidden = true;

  return (
    <div
      ref={containerRef}
      className="whiteboard__surface"
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onLostPointerCapture={onLostPointerCapture}
      onWheel={onWheel}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
      onBlur={() => {
        spaceHeld.current = false;
      }}
      onContextMenu={(event) => event.preventDefault()}
      style={{ touchAction: 'none', overflow: projection || documentCanvas ? 'hidden' : undefined }}
    >
      {/* Export-only canvas: never cover the ordinary live ink layers. */}
      {projection && <canvas ref={projectedCanvasRef} aria-hidden="true" data-notebook-projection=""
        hidden style={{ display: 'none' }} />}
      {documentCanvas && <canvas ref={underlayRef} aria-hidden="true" className="whiteboard__page-underlay"
        style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', pointerEvents: 'none' }} />}
      <Stage
        ref={stageRef}
        width={stageViewport.width}
        height={stageViewport.height}
        x={projection ? 0 : view.panX * documentScaleX - (documentWindow?.x ?? 0)}
        y={projection ? 0 : view.panY * documentScaleY - (documentWindow?.y ?? 0)}
        scaleX={projection ? 1 : view.zoom * documentScaleX}
        scaleY={projection ? 1 : view.zoom * documentScaleY}
        style={projection ? notebookPresentation ?? { position: 'absolute', visibility: 'hidden', pointerEvents: 'none' } : documentStageStyle}
        listening={false}
      >
        {/* The page sits on its own layer: partial-erase marks cut through the
            marks layer only and must never punch holes in the PDF. */}
        <Layer ref={backgroundLayerRef} listening={false}>
          {paperColor && <Rect x={backgroundBox.left} y={backgroundBox.top} width={backgroundBox.width} height={backgroundBox.height} fill={paperColor} listening={false} />}
          {background && (
            <KonvaImage
              image={background as CanvasImageSource & HTMLImageElement}
              x={backgroundBox.left}
              y={backgroundBox.top}
              width={backgroundBox.width}
              height={backgroundBox.height}
            />
          )}
          {background && backgroundTiles?.map(tile => <KonvaImage key={tile.key}
            image={tile.canvas as CanvasImageSource & HTMLImageElement}
            x={backgroundBox.left + tile.x * backgroundBox.width} y={backgroundBox.top + tile.y * backgroundBox.height}
            width={tile.width * backgroundBox.width} height={tile.height * backgroundBox.height} listening={false} />)}
        </Layer>
        <Layer listening={false}>
          {savedInkNodes}
          {pendingInkNodes}
          {/* Destination-out has to touch the saved marks layer to erase ink. */}
          {draft && (!separateInkPreviews || draft.kind === 'erase') && renderShape('draft', draft)}
          {!separateInkPreviews && visibleRemoteDrafts.map((entry) => renderShape(`live-${entry.id}`, entry.shape))}
        </Layer>
        {separateInkPreviews && (
          <Layer listening={false}>
            {draft && draft.kind !== 'erase' && renderShape('draft', draft)}
            {visibleRemoteDrafts.map((entry) => renderShape(`live-${entry.id}`, entry.shape))}
          </Layer>
        )}
        <Layer listening={false}>
          {selectionBounds && (
            <Rect
              x={toPixels({ x: selectionBounds.minX, y: selectionBounds.minY }, sceneViewport, sceneAspect).x - 6}
              y={toPixels({ x: selectionBounds.minX, y: selectionBounds.minY }, sceneViewport, sceneAspect).y - 6}
              width={(selectionBounds.maxX - selectionBounds.minX) * backgroundBox.width + 12}
              height={(selectionBounds.maxY - selectionBounds.minY) * backgroundBox.height + 12}
              stroke="#0353a4"
              strokeWidth={1.5 / view.zoom}
              dash={[6 / view.zoom, 4 / view.zoom]}
            />
          )}
          {marquee && (
            <Rect
              x={toPixels({ x: Math.min(marquee.from.x, marquee.to.x), y: Math.min(marquee.from.y, marquee.to.y) }, sceneViewport, sceneAspect).x}
              y={toPixels({ x: Math.min(marquee.from.x, marquee.to.x), y: Math.min(marquee.from.y, marquee.to.y) }, sceneViewport, sceneAspect).y}
              width={Math.abs(marquee.to.x - marquee.from.x) * backgroundBox.width}
              height={Math.abs(marquee.to.y - marquee.from.y) * backgroundBox.height}
              fill="rgba(3, 83, 164, 0.12)"
              stroke="#0353a4"
              strokeWidth={1 / view.zoom}
            />
          )}
          {ownLaser && (
            <Circle
              x={toPixels(ownLaser, sceneViewport, sceneAspect).x}
              y={toPixels(ownLaser, sceneViewport, sceneAspect).y}
              radius={7 / view.zoom}
              fill="#d62828"
              opacity={0.85}
            />
          )}
          {lasers.map((laser) => {
            const at = toPixels({ x: laser.x, y: laser.y }, sceneViewport, sceneAspect);
            return <Circle key={laser.id} x={at.x} y={at.y} radius={7 / view.zoom} fill="#d62828" opacity={0.85} />;
          })}
        </Layer>
      </Stage>
      {!projection && onInteractiveCommit && shapes.filter(entry=>entry.shape.kind==='interactive' && entry.shape.interactive).map(entry=>{
        const shape=entry.shape,origin=toPixels({x:shape.x??0,y:shape.y??0},sceneViewport,sceneAspect);
        const width=(shape.w??0)*backgroundBox.width,height=(shape.h??0)*backgroundBox.height;
        const fit=Math.min(width/500,height/440);
        const x=(origin.x+(width-500*fit)/2)*view.zoom*documentScaleX+view.panX*documentScaleX;
        const y=(origin.y+(height-440*fit)/2)*view.zoom*documentScaleY+view.panY*documentScaleY;
        return <div key={entry.operationId} className="interactive-board-inline" data-tablet-no-ink=""
          style={{left:x,top:y,transform:`scale(${fit*view.zoom*documentScaleX},${fit*view.zoom*documentScaleY})`}}
          onPointerDown={event=>event.stopPropagation()} onPointerMove={event=>event.stopPropagation()}
          onPointerUp={event=>event.stopPropagation()} onPointerCancel={event=>event.stopPropagation()}
          onKeyDown={event=>event.stopPropagation()} onKeyUp={event=>event.stopPropagation()}>
          <InteractiveTemplate spec={shape.interactive!} revision={entry.interactionRevision??entry.operationId} disabled={effectiveReadOnly}
            onCommit={(spec,revision)=>onInteractiveCommit(entry.operationId,spec,revision)}/>
        </div>;
      })}

      {!projection && renderApp && shapes.filter(entry=>entry.shape.kind==='app' && entry.shape.app).map(entry=>{
        const shape=entry.shape,origin=toPixels({x:shape.x??0,y:shape.y??0},sceneViewport,sceneAspect);
        const unitX=backgroundBox.width*view.zoom*documentScaleX,unitY=backgroundBox.height*view.zoom*documentScaleY;
        return <Fragment key={entry.operationId}>{renderApp(entry,{left:origin.x*view.zoom*documentScaleX+view.panX*documentScaleX,
          top:origin.y*view.zoom*documentScaleY+view.panY*documentScaleY,width:(shape.w??0)*unitX,height:(shape.h??0)*unitY,unitX,unitY},effectiveReadOnly)}</Fragment>;
      })}

      {projectionError && <div className="whiteboard__ink-save-alert" role="alert" data-tablet-no-ink=""
        onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}>
        <span>{uk ? 'Не вдалося підготувати знімок зошита. Малювання доступне.' : 'Не удалось подготовить снимок тетради. Рисование доступно.'}</span>
        <button type="button" onClick={event => { event.stopPropagation(); setProjectionAttempt(current => current + 1); }}>{uk ? 'Повторити' : 'Повторить'}</button>
      </div>}

      {pendingOnPage.some((entry) => entry.status === 'failed') && (
        <div className="whiteboard__ink-save-alert" role="alert" data-tablet-no-ink=""
          onPointerDown={(event) => event.stopPropagation()}
          onPointerUp={(event) => event.stopPropagation()}
          onPointerMove={(event) => event.stopPropagation()}>
          <span>{uk ? 'Не збережено / Nicht gespeichert' : 'Не сохранено / Nicht gespeichert'}</span>
          <button type="button" onClick={(event) => {
            event.stopPropagation();
            for (const entry of pendingOnPage.filter((item) => item.status === 'failed')) retryInk(entry);
          }}>{uk ? 'Повторити / Erneut' : 'Повторить / Erneut'}</button>
        </div>
      )}

      <div ref={brushRef} className="whiteboard__brush" aria-hidden="true" hidden />
      {textEdit && (
        <textarea
          key={textEdit.id ?? 'new'}
          defaultValue={textEdit.initial}
          ref={focusTextInput}
          className="whiteboard__text-input"
          // The tablet ink driver must leave touches on the box alone, or it
          // could never be tapped to type in.
          data-tablet-no-ink=""
          style={{ left: (textPosition?.x ?? 0) - TEXT_BOX_INSET_X, top: (textPosition?.y ?? 0) - TEXT_BOX_INSET_Y, color,
            padding: `${TEXT_BOX_INSET_Y - TEXT_BOX_BORDER}px ${TEXT_BOX_INSET_X - TEXT_BOX_BORDER}px`,
            borderWidth: TEXT_BOX_BORDER, lineHeight: TEXT_LINE_HEIGHT,
            fontFamily: textStyleFor(textFont, textBold).fontFamily,
            fontWeight: textBold ? 700 : 400,
            fontSize: textPixels, minHeight: textPixels * TEXT_LINE_HEIGHT + 2 * TEXT_BOX_INSET_Y,
            minWidth: Math.max(125, textPixels * 6) }}
          aria-label="Text"
          placeholder="Текст / Text..."
          rows={2}
          maxLength={500}
          onKeyDown={(event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') commitText(event.currentTarget.value);
            if (event.key === 'Escape') {
              if (textEdit.id) onTextEditEnd?.();
              textEditRef.current = null;
              setTextEdit(null);
              containerRef.current?.focus({ preventScroll: true });
            }
            event.stopPropagation();
          }}
          onBlur={(event) => {
            const next = event.relatedTarget;
            if (performance.now() - toolbarPress.current < 500
              || (next instanceof Element && next.closest('.board-toolbar, .board-toolbar__color-popover'))) return;
            commitText(event.currentTarget.value);
          }}
        />
      )}
    </div>
  );
});
