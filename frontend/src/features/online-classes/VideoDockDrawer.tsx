import { type ReactNode, useRef, useState } from 'react';
import { useI18n } from '../../i18n/I18nContext';
import { type VideoDock, nearestDock, nextDock, rememberVideoDock, storedVideoDock } from './videoDock';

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
  const settle = () => {
    const drawer = drawerRef.current;
    if (drawer) { drawer.style.transform = ''; drawer.style.transition = ''; }
  };

  return (
    <div id="online-class-videos" data-dock={dock} className={`online-class-room__videos-drawer${open ? ' is-open' : ''}`}
      aria-hidden={!open} ref={(element) => { drawerRef.current = element; element?.toggleAttribute('inert', !open); }}>
      <button type="button" className="online-class-room__videos-grip"
        aria-label={language === 'DE' ? 'Kameras verschieben' : 'Переместить камеры'}
        title={language === 'DE' ? 'Kameras in eine andere Ecke ziehen' : 'Перетащите камеры в другой угол'}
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
    </div>
  );
}
