import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../../../i18n/I18nContext';

/** Ukrainian UI flag; false outside an I18nProvider (isolated component tests). */
function useIsUkrainian(): boolean {
  try { return useI18n().language === 'UK'; } catch { return false; }
}

/** Large view of an app. Rendered by the host page; the app itself never gets the Fullscreen API. */
export function GeneratedAppDialog({ title, hint, de, onClose, actions, children }: {
  title: string; hint?: string; de: boolean; onClose(): void; actions?: ReactNode; children: ReactNode;
}) {
  const uk = useIsUkrainian();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement;
    panel.current?.querySelector<HTMLButtonElement>('header button:last-of-type')?.focus();
    return () => { if (previous instanceof HTMLElement && previous.isConnected) previous.focus(); };
  }, []);
  return createPortal(<div className="generated-app-dialog" data-tablet-no-ink="true" data-testid="generated-app-dialog"
    onPointerDown={event => event.stopPropagation()} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={panel} role="dialog" aria-modal="true" aria-label={title} className="generated-app-dialog__panel"
      onKeyDown={event => { event.stopPropagation(); if (event.key === 'Escape') { event.preventDefault(); onClose(); } }}>
      <header><strong>{title}</strong>{actions}
        <button type="button" onClick={onClose} aria-label={de ? 'Schließen' : uk ? 'Закрити' : 'Закрыть'}>×</button></header>
      <div className="generated-app-dialog__body">{children}</div>
      {hint && <p className="generated-app-dialog__hint">{hint}</p>}
    </div>
  </div>, document.body);
}
