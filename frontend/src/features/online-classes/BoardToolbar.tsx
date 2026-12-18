import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../../i18n/I18nContext';
import { COLORS, MAX_WIDTH_PERMILLE, MIN_WIDTH_PERMILLE, TOOL_DEFINITIONS, hasSettings, type ToolSettings } from './boardTools';
import type { InputMode } from './inputPolicy';
import type { EraserMode, Tool } from './WhiteboardCanvas';
import { TEXT_FONT_PRESETS, clampTextSize, type TextFont } from './textStyles';
import { BoardToolbarIcon } from './BoardToolbarIcon';
import '../../styles/board-touch.css';
export { BoardToolbarIcon } from './BoardToolbarIcon';

interface Props {
  tool: Tool;
  onToolChange: (tool: Tool) => void;
  settings: Record<Tool, ToolSettings>;
  onSettingsChange: (tool: Tool, patch: Partial<ToolSettings>) => void;
  eraserMode: EraserMode;
  onEraserModeChange: (mode: EraserMode) => void;
  inputMode: InputMode;
  onInputModeChange: (mode: InputMode) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onClearMine: () => void;
  /** The caller supplies authorized actions; this component never infers a role. */
  hostActions?: ReactNode;
  sharedActions?: ReactNode;
  /** Authorized document menu item, including its upload/disabled behavior. */
  fileAction?: ReactNode;
  onAddPage?: () => void;
  addPageDisabled?: boolean;
  /** Compact actions such as teacher answers and saving lesson documents. */
  primaryActions?: ReactNode;
  /** Keep the bar short: the primary actions go into the "more" menu, named by their labels. */
  primaryInMenu?: boolean;
  /** Limit the toolbar to capabilities implemented by its drawing surface. */
  availableTools?: readonly Tool[];
  eraserModes?: readonly EraserMode[];
  ariaLabel?: string;
  clearLabel?: string;
  colorPopoverClassName?: string;
  /** Keep the tool's settings open, e.g. while a label on the board is being rewritten. */
  settingsPinned?: boolean;
  /** The tool's settings stay open while the tool is used; only a second press on the tool (or Escape) closes them. */
  settingsStay?: boolean;
}

// Selecting and typing are in plain sight: a tablet has no letter keys to reach them.
const MAIN_TOOLS: Tool[] = ['pan', 'select', 'pen', 'erase', 'highlighter', 'text'];
const MORE_TOOLS: Tool[] = ['line', 'arrow', 'rect', 'ellipse', 'laser'];
const PALETTE = ['#202b37', '#df6835', '#287764', '#2459a6', '#a74556', '#8b5bb4', '#e7bb45', '#ffffff'];
const HOLD_MS = 400;
/** The four colours used most in lessons, one tap away while writing. */
const QUICK_COLORS = [
  { value: COLORS[0], ru: 'Чёрный', de: 'Schwarz', uk: 'Чорний' },
  { value: COLORS[2], ru: 'Синий', de: 'Blau', uk: 'Синій' },
  { value: COLORS[1], ru: 'Красный', de: 'Rot', uk: 'Червоний' },
  { value: COLORS[3], ru: 'Зелёный', de: 'Grün', uk: 'Зелений' },
] as const;
const COLOR_DOT_TOOLS: Tool[] = ['pen', 'highlighter'];

/** One compact island with contextual tool settings below it. */
export function BoardToolbar({ tool, onToolChange, settings, onSettingsChange, eraserMode, onEraserModeChange,
  inputMode, onInputModeChange, canUndo, canRedo, onUndo, onRedo, onClearMine, hostActions, sharedActions, fileAction, onAddPage, addPageDisabled, primaryActions, primaryInMenu,
  availableTools, eraserModes = ['partial', 'stroke'], ariaLabel, clearLabel, colorPopoverClassName, settingsPinned = false, settingsStay = false }: Props) {
  const { t, language } = useI18n();
  const [menuOpenState, setMenuOpen] = useState(false);
  const menuOpen = menuOpenState || settingsPinned;
  const [moreOpen, setMoreOpen] = useState(false);
  const [fileOpen, setFileOpen] = useState(false);
  const [fileMenuRight, setFileMenuRight] = useState(0);
  const [colorsOpen, setColorsOpen] = useState(false);
  const [colorMenuPosition, setColorMenuPosition] = useState({ top: 64, left: 12 });
  const rootRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLButtonElement>(null);
  const fileMenuRef = useRef<HTMLDivElement>(null);
  const paletteRef = useRef<HTMLDivElement>(null);
  const colorTrigger = useRef<HTMLButtonElement>(null);
  const toolButtons = useRef<Partial<Record<Tool, HTMLButtonElement | null>>>({});
  const focusPalette = useRef(false);
  const focusMore = useRef(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const holdStart = useRef<{ x: number; y: number } | null>(null);
  const holdOpened = useRef(false);
  const moreId = useId(), settingsId = useId(), paletteId = useId(), fileId = useId();
  const activeSettings = settings[tool];
  const mainTools = MAIN_TOOLS.filter(value => !availableTools || availableTools.includes(value));
  const moreTools = MORE_TOOLS.filter(value => !availableTools || availableTools.includes(value));
  const definition = TOOL_DEFINITIONS.find(entry => entry.tool === tool);
  const moreLabel = language === 'DE' ? 'Weitere Werkzeuge' : language === 'UK' ? 'Інші інструменти' : 'Другие инструменты';
  const addLabel = language === 'DE' ? 'Hinzufügen' : language === 'UK' ? 'Додати' : 'Добавить';
  const toolLabel = (value: Tool) => value === 'pan' ? (language === 'DE' ? 'Verschieben' : language === 'UK' ? 'Переміщення' : 'Перемещение')
    : t(TOOL_DEFINITIONS.find(entry => entry.tool === value)!.labelKey);
  const cancelHold = () => { clearTimeout(holdTimer.current); holdTimer.current = undefined; holdStart.current = null; };
  const closeMenus = () => { setMenuOpen(false); setMoreOpen(false); setFileOpen(false); setColorsOpen(false); cancelHold(); };
  const openFileMenu = () => {
    const rect = fileRef.current?.getBoundingClientRect();
    if (rect) {
      const width = Math.min(230, window.innerWidth - 24);
      const left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12));
      setFileMenuRight(rect.right - left - width);
    }
    closeMenus(); setFileOpen(true);
  };

  useEffect(() => () => clearTimeout(holdTimer.current), []);
  useEffect(() => {
    if (colorsOpen && focusPalette.current) {
      paletteRef.current?.querySelector<HTMLButtonElement>('button')?.focus(); focusPalette.current = false;
    }
  }, [colorsOpen]);
  useEffect(() => {
    if (moreOpen && focusMore.current) { moreMenuRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus(); focusMore.current = false; }
  }, [moreOpen]);
  useEffect(() => {
    if (fileOpen) fileMenuRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
    if (!fileOpen) return;
    const close = () => setFileOpen(false);
    window.addEventListener('resize', close);
    return () => window.removeEventListener('resize', close);
  }, [fileOpen]);
  useEffect(() => {
    if (!menuOpen && !colorsOpen && !moreOpen && !fileOpen) return;
    const outside = (event: PointerEvent) => {
      if (rootRef.current?.contains(event.target as Node) || paletteRef.current?.contains(event.target as Node)) return;
      if (settingsStay) { setMoreOpen(false); setFileOpen(false); setColorsOpen(false); cancelHold(); }
      else closeMenus();
    };
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault(); closeMenus();
      if (fileOpen) fileRef.current?.focus();
      else if (moreOpen || !MAIN_TOOLS.includes(tool)) moreRef.current?.focus();
      else toolButtons.current[tool]?.focus();
    };
    document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', escape); };
  }, [menuOpen, colorsOpen, moreOpen, fileOpen, tool, settingsStay]);

  const chooseTool = (value: Tool) => {
    if (value !== tool) onToolChange(value);
    setMenuOpen(hasSettings(value) && !(value === tool && menuOpen));
    setMoreOpen(false); setFileOpen(false); setColorsOpen(false); cancelHold();
    if (MORE_TOOLS.includes(value)) moreRef.current?.focus();
  };
  const renderTool = (value: Tool) => <button key={value} ref={button => { toolButtons.current[value] = button; }} type="button"
    className={`board-toolbar__tool${value === tool ? ' is-active' : ''}`} aria-pressed={value === tool}
    aria-label={toolLabel(value)} title={toolLabel(value)} aria-controls={hasSettings(value) ? settingsId : undefined}
    aria-expanded={hasSettings(value) ? value === tool && menuOpen : undefined} onClick={() => chooseTool(value)}>
    <BoardToolbarIcon name={value} />
    {COLOR_DOT_TOOLS.includes(value) && <span className="board-toolbar__tool-color" aria-hidden="true"
      style={{ backgroundColor: settings[value].color }} />}
  </button>;
  const openPalette = (keyboard = false) => {
    const rect = colorTrigger.current?.getBoundingClientRect();
    if (rect) setColorMenuPosition({ top: rect.bottom + 8, left: Math.max(8, Math.min(rect.left, window.innerWidth - 250)) });
    focusPalette.current = keyboard; setColorsOpen(true);
  };
  const navigateMenu = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
    if (!buttons.length) return;
    event.preventDefault();
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
      : (index + (event.key === 'ArrowUp' ? -1 : 1) + buttons.length) % buttons.length]?.focus();
  };
  const hasColor = definition && !['none', 'eraser'].includes(definition.settings);
  const showQuickColors = Boolean(hasColor) && tool !== 'highlighter';
  const quickColors = showQuickColors && <div className="board-toolbar__quick-colors"
    role="radiogroup" aria-label={language === 'DE' ? 'Schnellfarben' : language === 'UK' ? 'Швидкі кольори' : 'Быстрые цвета'}>
    {QUICK_COLORS.map(color => {
      const label = language === 'DE' ? color.de : language === 'UK' ? color.uk : color.ru;
      return <button key={color.value} type="button" role="radio" className="board-toolbar__quick-color"
        aria-checked={activeSettings.color.toLowerCase() === color.value} aria-label={label} title={label}
        onClick={() => { onSettingsChange(tool, { color: color.value }); setColorsOpen(false); }}>
        <span style={{ backgroundColor: color.value }} aria-hidden="true" />
      </button>;
    })}
  </div>;
  const hasWidth = definition?.settings === 'ink' || tool === 'erase';

  return <div ref={rootRef} className="board-toolbar board-toolbar--original" role="toolbar" aria-label={ariaLabel ?? t('onlineClass.whiteboard')}>
    <div className="board-toolbar__island">
      <button className="board-toolbar__tool" type="button" aria-label={t('onlineClass.whiteboard.undo')} title={t('onlineClass.whiteboard.undo')}
        disabled={!canUndo} onClick={() => { closeMenus(); onUndo(); }}><BoardToolbarIcon name="undo" /></button>
      <button className="board-toolbar__tool" type="button" aria-label={t('onlineClass.whiteboard.redo')} title={t('onlineClass.whiteboard.redo')}
        disabled={!canRedo} onClick={() => { closeMenus(); onRedo(); }}><BoardToolbarIcon name="redo" /></button>
      <span className="board-toolbar__divider" aria-hidden="true" />
      {mainTools.map(renderTool)}
      {quickColors}
      {(fileAction || onAddPage) && <div className="board-toolbar__file-action"
        onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setFileOpen(false); }}>
        <button ref={fileRef} className={`board-toolbar__tool${fileOpen ? ' is-active' : ''}`} type="button"
          aria-label={addLabel} title={addLabel} aria-haspopup="menu" aria-expanded={fileOpen} aria-controls={fileId}
          onClick={() => { if (fileOpen) closeMenus(); else openFileMenu(); }}
          onKeyDown={event => { if (event.key === 'ArrowDown') {
            event.preventDefault(); openFileMenu();
            fileMenuRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
          } }}><BoardToolbarIcon name="file" /></button>
        {fileOpen && <div ref={fileMenuRef} id={fileId} className="board-toolbar__add-menu" style={{ right: fileMenuRight }} role="menu" aria-label={addLabel}
          onKeyDown={navigateMenu} onClick={event => {
            if ((event.target as Element).closest('button:not(:disabled)')) { setFileOpen(false); fileRef.current?.focus(); }
          }}>
          {fileAction}
          {onAddPage && <button type="button" role="menuitem" tabIndex={-1} disabled={addPageDisabled} onClick={onAddPage}>
            <BoardToolbarIcon name="blankPage" />{language === 'DE' ? 'Leere Seite hinzufügen' : language === 'UK' ? 'Додати порожню сторінку' : 'Добавить пустую страницу'}
          </button>}
        </div>}
      </div>}
      {primaryActions && !primaryInMenu && <span className="board-toolbar__primary-actions">{primaryActions}</span>}
      <div className="board-toolbar__more">
        <button ref={moreRef} className={`board-toolbar__tool${MORE_TOOLS.includes(tool) ? ' is-active' : ''}`} type="button"
          aria-label={moreLabel} title={moreLabel} aria-expanded={moreOpen} aria-controls={moreId}
          onClick={() => { setMoreOpen(!moreOpen); setFileOpen(false); setMenuOpen(false); setColorsOpen(false); cancelHold(); }}
          onKeyDown={event => { if (event.key === 'ArrowDown') {
            event.preventDefault();
            if (moreOpen) moreMenuRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
            else { focusMore.current = true; setMoreOpen(true); }
            setMenuOpen(false); setFileOpen(false); setColorsOpen(false);
          } }}>
          <BoardToolbarIcon name="more" />
        </button>
        {moreOpen && <div ref={moreMenuRef} id={moreId} className="board-toolbar__more-menu" role="group" aria-label={moreLabel} onKeyDown={navigateMenu}>
          {moreTools.length > 0 && <div className="board-toolbar__extra-tools">{moreTools.map(renderTool)}</div>}
          <div className="board-toolbar__more-actions" onClick={event => { if ((event.target as Element).closest('button')) { setMoreOpen(false); moreRef.current?.focus(); } }}>
            <button type="button" onClick={onClearMine}><BoardToolbarIcon name="clear" />{clearLabel ?? t('onlineClass.whiteboard.clearMine')}</button>
            {primaryInMenu && primaryActions && <span className="board-toolbar__menu-primary">{primaryActions}</span>}
            {hostActions}{sharedActions}
          </div>
        </div>}
      </div>
    </div>

    {menuOpen && definition && hasSettings(tool) && <div id={settingsId} className="board-toolbar__settings board-toolbar__menu"
      data-tool={tool} role="group" aria-label={t('onlineClass.board.settings')}>
      <span className="board-toolbar__settings-name">{toolLabel(tool)}</span>
      {hasColor && <div className="board-toolbar__color-picker">
        <button ref={colorTrigger} type="button" className="board-toolbar__color-trigger" aria-label={language === 'UK' ? 'Вибрати колір' : 'Выбрать цвет / Farbe wählen'}
          aria-haspopup="dialog" aria-expanded={colorsOpen} aria-controls={paletteId} title={language === 'UK' ? 'Утримуйте, щоб вибрати колір' : 'Удерживайте, чтобы выбрать цвет / Für Farbauswahl gedrückt halten'}
          onClick={() => { if (holdOpened.current) { holdOpened.current = false; return; } if (colorsOpen) setColorsOpen(false); else openPalette(); }}
          onPointerDown={event => {
            if (event.button !== 0) return;
            cancelHold(); holdOpened.current = false; holdStart.current = { x: event.clientX, y: event.clientY };
            holdTimer.current = setTimeout(() => { holdOpened.current = true; holdTimer.current = undefined; holdStart.current = null; openPalette(); }, HOLD_MS);
          }}
          onPointerMove={event => { if (holdStart.current && Math.hypot(event.clientX - holdStart.current.x, event.clientY - holdStart.current.y) > 12) cancelHold(); }}
          onPointerUp={cancelHold} onPointerCancel={cancelHold} onPointerLeave={cancelHold}
          onContextMenu={event => { event.preventDefault(); cancelHold(); openPalette(); }}
          onKeyDown={event => { if (['Enter', ' ', 'ArrowDown'].includes(event.key)) { event.preventDefault(); openPalette(true); } }}>
          <span className="board-toolbar__color-preview" style={{ backgroundColor: activeSettings.color }} />
        </button>
      </div>}
      {hasWidth && <label className="board-toolbar__size">
        <span>{tool === 'erase' ? (language === 'DE' ? 'Radierergröße' : language === 'UK' ? 'Розмір гумки' : 'Размер ластика') : t('onlineClass.board.size')}</span>
        <output>{Math.round(activeSettings.width * 1000)}</output>
        <input type="range" aria-label={tool === 'erase' ? (language === 'UK' ? 'Розмір гумки' : 'Размер ластика') : (language === 'UK' ? 'Товщина інструмента' : 'Толщина инструмента')} min={MIN_WIDTH_PERMILLE} max={MAX_WIDTH_PERMILLE}
          value={Math.round(activeSettings.width * 1000)} onChange={event => onSettingsChange(tool, { width: Number(event.target.value) / 1000 })} />
      </label>}
      {tool === 'erase' && eraserModes.length > 1 && <div className="board-toolbar__eraser-modes" role="radiogroup" aria-label={t('onlineClass.board.eraserMode')}>
        {eraserModes.map(mode => <button key={mode} type="button" role="radio" aria-checked={eraserMode === mode}
          className={eraserMode === mode ? 'is-active' : undefined} onClick={() => onEraserModeChange(mode)}>
          {t(mode === 'partial' ? 'onlineClass.board.eraser.partial' : 'onlineClass.board.eraser.stroke')}
        </button>)}
      </div>}
      {tool === 'text' && <div className="board-toolbar__text-style" role="group" aria-label={t('onlineClass.whiteboard.text')}>
        <label className="board-toolbar__text-control"><span>{language === 'UK' ? 'Шрифт' : 'Шрифт / Schrift'}</span>
          <select aria-label={language === 'UK' ? 'Шрифт' : 'Шрифт / Schriftart'} value={activeSettings.font ?? 'clean'} onChange={event => onSettingsChange('text', { font: event.target.value as TextFont })}>
            {TEXT_FONT_PRESETS.map(preset => <option key={preset.value} value={preset.value} style={{ fontFamily: preset.fontFamily }}>{language === 'UK' ? preset.labelUk : `${preset.labelRu} / ${preset.labelDe}`}</option>)}
          </select>
        </label>
        <label className="board-toolbar__text-control"><span>{language === 'UK' ? 'Розмір' : 'Размер / Größe'}</span>
          <input type="number" aria-label={language === 'UK' ? 'Розмір тексту' : 'Размер текста / Schriftgröße'} min={10} max={64} step={1} value={activeSettings.fontSize ?? 24}
            onChange={event => onSettingsChange('text', { fontSize: clampTextSize(Number(event.target.value)) })} />
        </label>
        <button type="button" className={`board-toolbar__text-bold${activeSettings.bold ? ' is-active' : ''}`} aria-label={language === 'UK' ? 'Напівжирний' : 'Полужирный / Fett'}
          aria-pressed={Boolean(activeSettings.bold)} onClick={() => onSettingsChange('text', { bold: !activeSettings.bold })}>B</button>
      </div>}
      <div className="board-toolbar__input-mode" role="group" aria-label={t('onlineClass.board.inputMode')}>
        {(['stylus', 'finger'] as const).map(mode => <button key={mode} type="button" aria-pressed={inputMode === mode}
          className={inputMode === mode ? 'is-active' : undefined} onClick={() => onInputModeChange(mode)}>
          {t(mode === 'stylus' ? 'onlineClass.board.input.stylus' : 'onlineClass.board.input.finger')}
        </button>)}
      </div>
    </div>}

    {colorsOpen && menuOpen && hasColor && createPortal(<div ref={paletteRef} id={paletteId} className={`board-toolbar__color-popover board-toolbar__color-popover--original${colorPopoverClassName ? ` ${colorPopoverClassName}` : ''}`}
      style={{ top: colorMenuPosition.top, left: colorMenuPosition.left }} role="dialog" aria-label={language === 'UK' ? 'Вибір кольору' : 'Выбор цвета / Farbauswahl'}>
      <div className="board-toolbar__swatches" role="radiogroup" aria-label={t('onlineClass.whiteboard.color')}>
        {PALETTE.map(value => <button key={value} type="button" role="radio" aria-checked={activeSettings.color === value} aria-label={value}
          className={activeSettings.color === value ? 'is-active' : undefined} style={{ backgroundColor: value }}
          onClick={() => { onSettingsChange(tool, { color: value }); setColorsOpen(false); colorTrigger.current?.focus(); }} />)}
      </div>
      <label className="board-toolbar__custom-color">{language === 'UK' ? 'Свій колір' : 'Свой цвет / Eigene Farbe'}
        <input type="color" aria-label={language === 'UK' ? 'Свій колір' : 'Свой цвет / Eigene Farbe'} value={activeSettings.color}
          onChange={event => onSettingsChange(tool, { color: event.target.value })} />
      </label>
    </div>, document.body)}
  </div>;
}
