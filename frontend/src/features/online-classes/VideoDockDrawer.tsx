import { type CSSProperties, type ReactNode, useRef, useState } from 'react';
import { useI18n } from '../../i18n/I18nContext';
import { type VideoDock, clampVideoWidth, nearestDock, nextDock, rememberVideoDock, rememberVideoWidth, storedVideoDock, storedVideoWidth } from './videoDock';

/**
 * The floating camera column. Its handle drags it to any corner of the lesson,
 * so cameras never have to cover the chat or the waiting room; a plain press
 * steps through the corners. The corner is remembered in this browser.
 */
export function VideoDockDrawer({ open, children }: { open: boolean; children: ReactNode }) {
  const { language } = useI18n();
  const [dock, setDock] = useState<VideoDock>(storedVideoDock);
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const place = (next: VideoDock) => { setDock(next); rememberVideoDock(next); };
  // The corner handle makes the cameras larger or smaller; the size is remembered like the corner.
  const [width, setWidth] = useState<number | null>(storedVideoWidth);
  const resize = useRef<{ x: number; width: number } | null>(null);
  const left = dock.endsWith('left');
  const stageWidth = () => drawerRef.current?.parentElement?.getBoundingClientRect().width ?? window.innerWidth;
  const resizeTo = (next: number, remember: boolean) => {
    const clamped = clampVideoWidth(next, stageWidth());
    setWidth(clamped);
    if (remember) rememberVideoWidth(clamped);
  };
  const settle = () => {
    const drawer = drawerRef.current;
    if (drawer) { drawer.style.transform = ''; drawer.style.transition = ''; }
  };

  return (
    <div id="online-class-videos" data-dock={dock} className={`online-class-room__videos-drawer${open ? ' is-open' : ''}`}
      style={width ? { '--video-width': `${width}px` } as CSSProperties : undefined}
      aria-hidden={!open} ref={(element) => { drawerRef.current = element; element?.toggleAttribute('inert', !open); }}>
      <button type="button" className="online-class-room__videos-grip"
        aria-label={language === 'DE' ? 'Kameras verschieben' : language === 'UK' ? 'Перемістити камери' : 'Переместить камеры'}
        title={language === 'DE' ? 'Kameras in eine andere Ecke ziehen' : language === 'UK' ? 'Перетягніть камери в інший кут' : 'Перетащите камеры в другой угол'}
        onPointerDown={(event) => {
          drag.current = { x: event.clientX, y: event.clientY, moved: false };
          event.currentTarget.setPointerCapture?.(event.pointerId);
        }}
        onPointerMove={(event) => {
          const current = drag.current, drawer = drawerRef.current;
          if (!current || !drawer) return;
          const dx = event.clientX - current.x, dy = event.clientY - current.y;
          if (!current.moved && Math.hypot(dx, dy) < 6) return;
          current.moved = true;
          drawer.style.transition = 'none';
          drawer.style.transform = `translate(${dx}px, ${dy}px)`;
        }}
        onPointerUp={(event) => {
          const current = drag.current;
          drag.current = null;
          if (!current) return;
          settle();
          const stage = drawerRef.current?.parentElement?.getBoundingClientRect();
          if (!current.moved) place(nextDock(dock));
          else if (stage) place(nearestDock({ x: event.clientX, y: event.clientY }, stage));
        }}
        onPointerCancel={() => { drag.current = null; settle(); }}
        // Keyboard activation has no pointer: step to the next corner.
        onClick={(event) => { if (event.detail === 0) place(nextDock(dock)); }}>
        <span aria-hidden="true">⠿</span>
      </button>
      {children}
      <button type="button" className="online-class-room__videos-resize"
        aria-label={language === 'DE' ? 'Kameragröße ändern' : language === 'UK' ? 'Змінити розмір камер' : 'Изменить размер камер'}
        title={language === 'DE' ? 'Ziehen, um die Kameras zu vergrößern oder zu verkleinern' : language === 'UK' ? 'Потягніть, щоб збільшити або зменшити камери' : 'Потяните, чтобы увеличить или уменьшить камеры'}
        onPointerDown={(event) => {
          const current = drawerRef.current?.getBoundingClientRect().width;
          if (!current) return;
          resize.current = { x: event.clientX, width: current };
          event.currentTarget.setPointerCapture?.(event.pointerId);
          event.preventDefault();
        }}
        onPointerMove={(event) => {
          const current = resize.current;
          if (!current) return;
          const dx = event.clientX - current.x;
          resizeTo(current.width + (left ? dx : -dx), false);
        }}
        onPointerUp={(event) => {
          const current = resize.current;
          resize.current = null;
          if (!current) return;
          const dx = event.clientX - current.x;
          resizeTo(current.width + (left ? dx : -dx), true);
        }}
        onPointerCancel={() => { resize.current = null; }}
        onKeyDown={(event) => {
          const step = event.key === 'ArrowLeft' ? (left ? -16 : 16) : event.key === 'ArrowRight' ? (left ? 16 : -16) : 0;
          if (!step) return;
          event.preventDefault();
          resizeTo((drawerRef.current?.getBoundingClientRect().width ?? 160) + step, true);
        }}>
        <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M3 13L13 3M3 8.5V13h4.5M8.5 3H13v4.5" /></svg>
      </button>
    </div>
  );
}
