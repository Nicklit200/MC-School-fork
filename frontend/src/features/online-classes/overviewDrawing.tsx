import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BoardToolbar } from './BoardToolbar';
import { DEFAULT_TOOL_SETTINGS, type ToolSettings } from './boardTools';
import type { InputMode } from './inputPolicy';
import { useAutoInputMode } from './useAutoInputMode';
import '../../styles/board-light.css';
import { useI18n } from '../../i18n/I18nContext';
import type { EraserMode, Tool } from './WhiteboardCanvas';

/** What one pupil's board in "All students" offers the shared tool island. */
export interface OverviewBoardHistory {
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  clearMine: () => void;
}

interface OverviewDrawing {
  tool: Tool;
  setTool: (tool: Tool) => void;
  toolSettings: Record<Tool, ToolSettings>;
  setToolSettings: (update: (current: Record<Tool, ToolSettings>) => Record<Tool, ToolSettings>) => void;
  eraserMode: EraserMode;
  setEraserMode: (mode: EraserMode) => void;
  inputMode: InputMode;
  changeInputMode: (mode: InputMode) => void;
  /** A board reports its undo state; null when it leaves the overview. */
  report: (boardId: string, history: OverviewBoardHistory | null) => void;
  /** The board the teacher touched last is the one undo and redo act on. */
  touch: (boardId: string) => void;
  current: OverviewBoardHistory | null;
}

const OverviewDrawingContext = createContext<OverviewDrawing | null>(null);

/** Null outside "All students" or when drawing there is not switched on. */
export function useOverviewDrawing(): OverviewDrawing | null {
  return useContext(OverviewDrawingContext);
}

/** One set of tools for every pupil's board shown side by side. */
export function OverviewDrawingProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [tool, setTool] = useState<Tool>('pen');
  const [toolSettings, setSettings] = useState<Record<Tool, ToolSettings>>(DEFAULT_TOOL_SETTINGS);
  const [eraserMode, setEraserMode] = useState<EraserMode>('partial');
  const [inputMode, changeInputMode] = useAutoInputMode();
  const boards = useRef(new Map<string, OverviewBoardHistory>());
  const [touched, setTouched] = useState<string | null>(null);
  const [, setRevision] = useState(0);
  const report = useCallback((boardId: string, history: OverviewBoardHistory | null) => {
    if (history) boards.current.set(boardId, history); else boards.current.delete(boardId);
    setRevision(revision => revision + 1);
  }, []);
  const touch = useCallback((boardId: string) => setTouched(boardId), []);
  const setToolSettings = useCallback((update: (current: Record<Tool, ToolSettings>) => Record<Tool, ToolSettings>) => setSettings(update), []);
  const current = touched ? boards.current.get(touched) ?? null : null;
  const value = useMemo<OverviewDrawing>(() => ({ tool, setTool, toolSettings, setToolSettings, eraserMode, setEraserMode,
    inputMode, changeInputMode, report, touch, current }),
  [tool, toolSettings, setToolSettings, eraserMode, inputMode, changeInputMode, report, touch, current]);
  return <OverviewDrawingContext.Provider value={enabled ? value : null}>{children}</OverviewDrawingContext.Provider>;
}

/** The tool island above the pupils' boards. */
function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

/**
 * Keeps the island in the middle of the screen: in the top row while it clears the board
 * tabs, otherwise in the row below them (long names, several pupils, a narrower window).
 */
function useCentredTools(enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const tools = ref.current, root = tools?.parentElement;
    const island = tools?.querySelector<HTMLElement>('.board-toolbar__island');
    const tabs = tools?.closest('.online-class-room')?.querySelector<HTMLElement>('.online-class-room__board-controls');
    if (!enabled || !tools || !root || !island) return undefined;
    const place = () => {
      const row = tools.getBoundingClientRect();
      const right = row.left + (row.width + island.getBoundingClientRect().width) / 2;
      root.dataset.toolsCentre = tabs && right + 12 > tabs.getBoundingClientRect().left ? 'below' : 'top';
    };
    place();
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(place);
    [tools, island, tabs].forEach(element => { if (element) observer?.observe(element); });
    return () => { observer?.disconnect(); delete root.dataset.toolsCentre; };
  }, [enabled]);
  return ref;
}

export function OverviewToolbar({ centred = false }: { centred?: boolean }) {
  const uk = useIsUkrainian();
  const drawing = useOverviewDrawing();
  const ref = useCentredTools(centred && Boolean(drawing));
  if (!drawing) return null;
  const history = drawing.current;
  return <div ref={ref} className="student-workspaces__tools whiteboard school-islands-board whiteboard--original-v3 whiteboard--light">
    <BoardToolbar
      settingsStay
      tool={drawing.tool}
      onToolChange={drawing.setTool}
      settings={drawing.toolSettings}
      onSettingsChange={(target, patch) => drawing.setToolSettings(current => ({ ...current, [target]: { ...current[target], ...patch } }))}
      eraserMode={drawing.eraserMode}
      onEraserModeChange={drawing.setEraserMode}
      inputMode={drawing.inputMode}
      onInputModeChange={drawing.changeInputMode}
      canUndo={history?.canUndo ?? false}
      canRedo={history?.canRedo ?? false}
      onUndo={() => history?.undo()}
      onRedo={() => history?.redo()}
      onClearMine={() => history?.clearMine()}
      colorPopoverClassName="board-toolbar__color-popover--light"
      ariaLabel={uk ? 'Інструменти для дошок усіх учнів' : 'Инструменты для досок всех учеников'}
    />
  </div>;
}
