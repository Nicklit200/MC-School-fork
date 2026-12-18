import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { RenderableShape, Shape } from '../annotations';
import { parseState, rebaseState, sameState, type AppResult, type AppSource, type AppState } from './protocol';
import { loadAppSource } from './sourceCache';
import { GeneratedAppFrame } from './GeneratedAppFrame';
import { GeneratedAppDialog } from './GeneratedAppDialog';
import { useI18n } from '../../../i18n/I18nContext';

/** Ukrainian UI flag; false outside an I18nProvider (isolated component tests). */
function useIsUkrainian(): boolean {
  try { return useI18n().language === 'UK'; } catch { return false; }
}

export interface AppRect { left: number; top: number; width: number; height: number; /** CSS pixels per normalized page unit. */ unitX: number; unitY: number }
export interface BoardAppProps {
  classId: string; entry: RenderableShape; rect: AppRect; readOnly: boolean; isHost: boolean; de: boolean;
  /** A writing tool is active on the board: strokes go over the app and the app does not take the pointer. */
  inkOver?: boolean;
  /** Saves a new state or frame on top of `base`. Resolves to the new revision, or undefined when refused. */
  commit(operationId: string, shape: Shape, base: string): Promise<string | undefined>;
  remove?(operationId: string): void;
}
type Frame = { x: number; y: number; w: number; h: number };

const DEBOUNCE_MS = 120, MIN_INTERVAL_MS = 400, SLOW_INTERVAL_MS = 2000, BURST_PER_MINUTE = 60, MAX_FAILURES = 4;
const frameOf = (shape: Shape): Frame => ({ x: shape.x ?? 0, y: shape.y ?? 0, w: shape.w ?? 0.5, h: shape.h ?? 0.4 });
const round = (value: number) => Math.round(value * 10000) / 10000;

/**
 * A generated app as a board object. The host page owns the chrome (title, move, resize, reset,
 * full view, delete); the app only owns the inside of its sandboxed frame.
 *
 * Sync: the app's declared state is the only thing that travels. Edits are sent as revisions on top of
 * the last one this client saw; a refused edit is rebased onto the newer state and sent again.
 */
export function BoardApp({ classId, entry, rect, readOnly, isHost, de, inkOver = false, commit, remove }: BoardAppProps) {
  const uk = useIsUkrainian();
  const versionId = entry.shape.app?.versionId ?? '';
  const [source, setSource] = useState<AppSource>();
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let cancelled = false, timer = 0;
    setSource(undefined); setMissing(false);
    const load = (attempt: number) => loadAppSource(classId, versionId).then(next => { if (!cancelled) setSource(next); },
      () => { if (cancelled) return; if (attempt < 3) timer = window.setTimeout(() => void load(attempt + 1), 1500 * (attempt + 1)); else setMissing(true); });
    if (versionId) void load(0); else setMissing(true);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [classId, versionId]);

  const revision = entry.interactionRevision ?? entry.operationId;
  const serverState = (entry.shape.app?.state ?? {}) as AppState;
  const [local, setLocal] = useState<AppState>(serverState);
  const [reason, setReason] = useState<'remote' | 'reset'>('remote');
  const [dragFrame, setDragFrame] = useState<Frame | null>(null);
  const [unsaved, setUnsaved] = useState(false);
  const [expanded, setExpanded] = useState(false);
  // With a pen in hand the app is paper: it is written on. The hand button (or the hand tool) gives it the pointer back.
  const [operate, setOperate] = useState(false);
  useEffect(() => { setOperate(false); }, [inkOver]);
  const written = inkOver && !readOnly && !operate;
  const [result, setResult] = useState<AppResult>();
  const sync = useRef({ revision, state: serverState, local: serverState, dirty: false, inflight: false, frame: null as Frame | null,
    timer: 0, lastSent: 0, sent: [] as number[], failures: 0, alive: true });
  const latest = useRef({ entry, revision, serverState, source, readOnly, commit });
  latest.current = { entry, revision, serverState, source, readOnly, commit };

  const show = useCallback((state: AppState, why: 'remote' | 'reset' = 'remote') => { sync.current.local = state; setReason(why); setLocal(state); }, []);

  const flush = useCallback(async () => {
    const s = sync.current, now = latest.current;
    s.timer = 0;
    if (!s.alive || s.inflight || !s.dirty || now.readOnly || !now.source) return;
    s.inflight = true; s.dirty = false;
    const sending = s.local, frame = s.frame ?? frameOf(now.entry.shape), sentFrame = s.frame;
    s.lastSent = performance.now(); s.sent = [...s.sent.filter(time => s.lastSent - time < 60_000), s.lastSent];
    let saved: string | undefined;
    try {
      saved = await now.commit(now.entry.operationId, { kind: 'app', ...frame, app: { versionId: now.source.versionId, state: sending } }, s.revision);
    } catch { saved = undefined; }
    if (!s.alive) return;
    s.inflight = false;
    if (saved) { s.failures = 0; if (s.frame === sentFrame) s.frame = null; setUnsaved(false); }
    else { s.failures++; s.dirty = true; }
    // Let React deliver the operations that the commit or its refresh merged, then reconcile.
    window.setTimeout(() => { if (s.alive) reconcile(); }, 0);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const schedule = useCallback(() => {
    const s = sync.current;
    if (s.timer || s.inflight || !s.dirty) return;
    const interval = s.sent.length >= BURST_PER_MINUTE ? SLOW_INTERVAL_MS : MIN_INTERVAL_MS;
    const backoff = s.failures ? Math.min(4000, 500 * 2 ** (s.failures - 1)) : 0;
    s.timer = window.setTimeout(() => void flush(), Math.max(DEBOUNCE_MS, backoff, interval - (performance.now() - s.lastSent)));
  }, [flush]);

  /** Brings this client in line with the newest server revision without losing its own unsent edits. */
  const reconcile = useCallback(() => {
    const s = sync.current, now = latest.current;
    if (s.inflight || !now.source) return;
    if (s.failures >= MAX_FAILURES) {
      // Give up on the local edit: what the server has is the truth everyone else sees.
      s.failures = 0; s.dirty = false; s.frame = null; setDragFrame(null); setUnsaved(true);
    }
    if (now.revision !== s.revision) {
      const remote = parseState(now.source.stateSchema, now.serverState);
      if (remote) {
        const merged = s.dirty ? rebaseState(now.source.stateSchema, s.state, s.local, remote) ?? remote : remote;
        s.state = remote; s.revision = now.revision;
        s.dirty = !sameState(merged, remote) || s.frame !== null;
        if (!sameState(merged, s.local)) show(merged);
      } else { s.revision = now.revision; }
    } else if (!s.dirty && !sameState(s.local, s.state)) show(s.state);
    if (!s.frame) setDragFrame(null);
    if (s.dirty) schedule();
  }, [schedule, show]);

  useEffect(() => { reconcile(); }, [revision, source, reconcile]);
  useEffect(() => { const s = sync.current; s.alive = true; return () => { s.alive = false; window.clearTimeout(s.timer); }; }, []);

  const onState = useCallback((next: AppState) => {
    const s = sync.current;
    if (latest.current.readOnly) return;
    s.local = next; s.dirty = true; setReason('remote'); setLocal(next);
    schedule();
  }, [schedule]);
  const reset = () => {
    if (!source || readOnly) return;
    const s = sync.current;
    if (sameState(s.local, source.initialState)) return;
    show({ ...source.initialState }, 'reset'); s.dirty = true; setResult(undefined); schedule();
  };

  // Move and resize: host only, in page units, saved once when the gesture ends.
  const gesture = useRef<{ kind: 'move' | 'resize'; x: number; y: number; frame: Frame } | null>(null);
  const begin = (kind: 'move' | 'resize') => (event: ReactPointerEvent<HTMLElement>) => {
    event.stopPropagation();
    if (!isHost || readOnly || (event.target as Element).closest('button')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = { kind, x: event.clientX, y: event.clientY, frame: dragFrame ?? frameOf(entry.shape) };
  };
  const drag = (event: ReactPointerEvent<HTMLElement>) => {
    event.stopPropagation();
    const active = gesture.current;
    if (!active || rect.unitX <= 0 || rect.unitY <= 0) return;
    const dx = (event.clientX - active.x) / rect.unitX, dy = (event.clientY - active.y) / rect.unitY, from = active.frame;
    if (active.kind === 'move') setDragFrame({ ...from, x: round(Math.min(1 - from.w, Math.max(0, from.x + dx))), y: round(Math.min(1 - from.h, Math.max(0, from.y + dy))) });
    else {
      const ratio = from.h / from.w;
      const w = Math.min(1 - from.x, (1 - from.y) / ratio, Math.max(0.15, 0.08 / ratio, from.w + Math.max(dx, dy / ratio)));
      setDragFrame({ ...from, w: round(w), h: round(w * ratio) });
    }
  };
  const end = (event: ReactPointerEvent<HTMLElement>) => {
    event.stopPropagation();
    if (!gesture.current) return;
    gesture.current = null;
    const before = frameOf(entry.shape);
    setDragFrame(current => {
      if (current && (current.x !== before.x || current.y !== before.y || current.w !== before.w || current.h !== before.h)) {
        sync.current.frame = current; sync.current.dirty = true; schedule();
        return current;
      }
      return null;
    });
  };

  const stop = (event: { stopPropagation(): void }) => event.stopPropagation();
  const shown = dragFrame ?? frameOf(entry.shape), saved = frameOf(entry.shape);
  const style = { left: rect.left + (shown.x - saved.x) * rect.unitX, top: rect.top + (shown.y - saved.y) * rect.unitY,
    width: shown.w * rect.unitX, height: shown.h * rect.unitY };
  const title = source?.title || 'Kolyn';
  const responsive = expanded && source?.libraries.some(name => name === 'scene' || name === 'kit');
  const frame = source && <GeneratedAppFrame fluid={responsive} source={source} state={local} stateReason={reason} readOnly={readOnly} de={de} onState={onState} onResult={setResult} />;
  return <div className={'board-app' + (written ? ' board-app--ink' : '')} data-tablet-no-ink="" data-ink={written ? 'over' : 'off'} data-testid="board-app" data-operation-id={entry.operationId} data-revision={revision} style={style}
    onPointerDown={stop} onPointerMove={stop} onPointerUp={stop} onPointerCancel={stop} onKeyDown={stop} onKeyUp={stop} onWheel={stop} onContextMenu={stop}>
    <div className={'board-app__bar' + (isHost && !readOnly ? ' board-app__bar--movable' : '')} onPointerDown={begin('move')} onPointerMove={drag} onPointerUp={end} onPointerCancel={end}>
      <span className="board-app__title">{title}</span>
      {result && <span aria-label={de ? 'Ergebnis' : 'Результат'}>{result.maxScore ? `${result.score ?? 0}/${result.maxScore}` : result.correct ? '✓' : '…'}</span>}
      {inkOver && !readOnly && <button type="button" aria-pressed={operate} data-testid="board-app-operate" onClick={() => setOperate(value => !value)}
        title={operate ? (de ? 'Wieder darauf schreiben' : uk ? 'Знову писати поверх' : 'Снова писать поверх') : (de ? 'App bedienen statt schreiben' : uk ? 'Керувати застосунком замість письма' : 'Управлять приложением вместо письма')}
        aria-label={operate ? (de ? 'Wieder auf die App schreiben' : uk ? 'Знову писати поверх застосунку' : 'Снова писать поверх приложения') : (de ? 'App bedienen' : uk ? 'Керувати застосунком' : 'Управлять приложением')}>{operate ? '✎' : '✋'}</button>}
      {!readOnly && <button type="button" onClick={reset} disabled={!source} title={de ? 'Zurücksetzen' : uk ? 'Скинути' : 'Сбросить'} aria-label={de ? 'App zurücksetzen' : uk ? 'Скинути застосунок' : 'Сбросить приложение'}>↺</button>}
      <button type="button" onClick={() => setExpanded(true)} disabled={!source} title={de ? 'Groß anzeigen' : uk ? 'На весь екран' : 'На весь экран'} aria-label={de ? 'Groß anzeigen' : uk ? 'Відкрити на весь екран' : 'Открыть на весь экран'}>⤢</button>
      {isHost && !readOnly && remove && <button type="button" title={de ? 'Entfernen' : uk ? 'Видалити' : 'Удалить'} aria-label={de ? 'App entfernen' : uk ? 'Видалити застосунок' : 'Удалить приложение'}
        onClick={() => { if (window.confirm(de ? 'Die App von dieser Seite entfernen?' : uk ? 'Видалити застосунок із цієї сторінки?' : 'Удалить приложение с этой страницы?')) remove(entry.operationId); }}>×</button>}
    </div>
    <div className="board-app__body">
      {missing ? <p className="generated-app__note generated-app__note--error" role="alert">{de ? 'Die App konnte nicht geladen werden.' : uk ? 'Не вдалося завантажити застосунок.' : 'Не удалось загрузить приложение.'}</p>
        : !source ? <p className="generated-app__note" role="status">{de ? 'Wird geladen…' : uk ? 'Завантажуємо…' : 'Загружаем…'}</p>
        : expanded ? <p className="generated-app__note">{de ? 'In der großen Ansicht geöffnet.' : uk ? 'Відкрито у великому вікні.' : 'Открыто в большом окне.'}</p> : frame}
      {/* While the host moves or resizes, pointer events must not fall into the frame. */}
      {dragFrame && <div className="board-app__shield" />}
      {unsaved && <p className="board-app__status" role="status">{de ? 'Letzte Änderung nicht gespeichert.' : uk ? 'Останню зміну не збережено.' : 'Последнее изменение не сохранено.'}</p>}
    </div>
    {isHost && !readOnly && <div className="board-app__resize" role="presentation" onPointerDown={begin('resize')} onPointerMove={drag} onPointerUp={end} onPointerCancel={end} />}
    {expanded && source && <GeneratedAppDialog title={title} de={de} onClose={() => setExpanded(false)}
      actions={!readOnly ? <button type="button" onClick={reset}>{de ? 'Zurücksetzen' : uk ? 'Скинути' : 'Сбросить'}</button> : undefined}>{frame}</GeneratedAppDialog>}
  </div>;
}

/** The board object inside the school app, in the interface language of the participant. */
export function LocalizedBoardApp(props: Omit<BoardAppProps, 'de'>) {
  const { language } = useI18n();
  return <BoardApp {...props} de={language === 'DE'} />;
}
