import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n/I18nContext';
import './answers-panel-resize.css';

const DEFAULT_WIDTH = 204;
const STORAGE_PREFIX = 'mindcrafti:answers-panel-width:v1:';

/** Changes only the teacher's layout. Board coordinates and PDF view state are independent. */
export function AnswersPanelResizer({ storageKey, videosOpen = false, side = 'left', panelId = 'answers-panel', label,
  defaultWidth = DEFAULT_WIDTH }: {
  storageKey: string; videosOpen?: boolean; side?: 'left' | 'right'; panelId?: string; label?: string; defaultWidth?: number;
}) {
  const { language } = useI18n();
  const separator = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLElement | null>(null);
  const preferred = useRef(defaultWidth);
  const current = useRef(defaultWidth);
  const drag = useRef<{ pointerId: number; x: number; width: number; preferred: number } | null>(null);
  const [size, setSize] = useState({ width: defaultWidth, min: 180, max: 740 });
  const key = STORAGE_PREFIX + storageKey;

  const apply = useCallback((requested: number) => {
    const parent = stage.current;
    if (!parent) return;
    const stageWidth = parent.getBoundingClientRect().width || parent.clientWidth || window.innerWidth;
    const cameras = parent.querySelector<HTMLElement>(':scope > .online-class-room__videos-drawer.is-open');
    const cameraStyle = cameras && getComputedStyle(cameras);
    // Desktop cameras occupy a flex column; the retractable tablet overlay does not.
    const cameraWidth = cameras && cameraStyle?.display !== 'none'
      && cameraStyle?.position !== 'absolute' && cameraStyle?.position !== 'fixed'
      ? cameras.getBoundingClientRect().width : 0;
    const available = stageWidth - cameraWidth;
    const dividerWidth = separator.current?.getBoundingClientRect().width || 12;
    const max = Math.max(180, Math.min(available * 0.8, available - 260 - dividerWidth));
    const min = Math.min(180, max);
    const width = Math.round(Math.max(min, Math.min(max, requested)));
    current.current = width;
    parent.style.setProperty('--answers-panel-width', `${width}px`);
    setSize(previous => previous.width === width && previous.min === min && previous.max === max
      ? previous : { width, min, max });
  }, []);

  const persist = useCallback(() => {
    try { localStorage.setItem(key, String(preferred.current)); } catch { /* Optional device preference. */ }
  }, [key]);

  const finish = useCallback((cancelled: boolean) => {
    const active = drag.current;
    if (!active) return;
    drag.current = null;
    stage.current?.classList.remove('answers-panel-resizing');
    if (cancelled) {
      preferred.current = active.preferred;
      apply(active.width);
    } else {
      preferred.current = current.current;
      persist();
    }
    const element = separator.current;
    if (element?.hasPointerCapture?.(active.pointerId)) element.releasePointerCapture(active.pointerId);
  }, [apply, persist]);

  useEffect(() => {
    const parent = separator.current?.parentElement;
    if (!parent) return;
    stage.current = parent;
    const previousWidth = parent.style.getPropertyValue('--answers-panel-width');
    preferred.current = defaultWidth;
    try {
      const saved = Number(localStorage.getItem(key));
      if (Number.isFinite(saved) && saved >= 100 && saved <= 5000) preferred.current = saved;
    } catch { /* Private browsing can disable storage. */ }
    const measure = () => apply(preferred.current);
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(parent);
    const cancel = () => finish(true);
    window.addEventListener('resize', measure);
    window.addEventListener('blur', cancel);
    return () => {
      drag.current = null;
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('blur', cancel);
      parent.classList.remove('answers-panel-resizing');
      if (previousWidth) parent.style.setProperty('--answers-panel-width', previousWidth);
      else parent.style.removeProperty('--answers-panel-width');
      stage.current = null;
    };
  }, [apply, finish, key, defaultWidth]);

  useEffect(() => { apply(preferred.current); }, [apply, videosOpen]);

  return <div ref={separator} className={`answers-panel-resizer${side === 'right' ? ' answers-panel-resizer--right' : ''}`} role="separator" tabIndex={0}
    aria-orientation="vertical" aria-controls={panelId}
    aria-label={label ?? (language === 'DE' ? 'Breite der Lösungen ändern' : language === 'UK' ? 'Змінити ширину розв\'язків' : 'Изменить ширину решений')}
    title={label ?? (language === 'DE' ? 'Nach links oder rechts ziehen, um die Lösungen zu vergrößern oder zu verkleinern' : language === 'UK' ? 'Потягніть ліворуч або праворуч, щоб змінити ширину розв\'язків' : 'Потяните влево или вправо, чтобы изменить ширину решений')}
    aria-valuemin={Math.round(size.min)} aria-valuemax={Math.round(size.max)} aria-valuenow={size.width}
    aria-valuetext={`${size.width} px`}
    onPointerDown={event => {
      if (event.button !== 0 || event.isPrimary === false || !stage.current
          || getComputedStyle(stage.current).flexDirection === 'column') return;
      event.preventDefault(); event.stopPropagation();
      drag.current = { pointerId: event.pointerId, x: event.clientX, width: current.current, preferred: preferred.current };
      event.currentTarget.focus({ preventScroll: true });
      event.currentTarget.setPointerCapture?.(event.pointerId);
      stage.current.classList.add('answers-panel-resizing');
    }}
    onPointerMove={event => {
      const active = drag.current;
      if (!active || event.pointerId !== active.pointerId) return;
      event.preventDefault(); event.stopPropagation();
      apply(active.width + (event.clientX - active.x) * (side === 'right' ? -1 : 1));
    }}
    onPointerUp={event => { if (drag.current?.pointerId === event.pointerId) finish(false); }}
    onPointerCancel={event => { if (drag.current?.pointerId === event.pointerId) finish(true); }}
    onLostPointerCapture={() => finish(true)}
    onDoubleClick={() => { preferred.current = defaultWidth; apply(defaultWidth); persist(); }}
    onKeyDown={event => {
      if (event.key === 'Escape') { finish(true); return; }
      const step = event.shiftKey ? 64 : 24;
      const direction = side === 'right' ? -1 : 1;
      const requested = event.key === 'ArrowLeft' ? current.current - step * direction
        : event.key === 'ArrowRight' ? current.current + step * direction
          : event.key === 'Home' ? size.min : event.key === 'End' ? size.max : null;
      if (requested === null) return;
      event.preventDefault(); event.stopPropagation();
      apply(requested); preferred.current = current.current; persist();
    }}><span className="answers-panel-resizer__grip" aria-hidden="true">↔</span></div>;
}
