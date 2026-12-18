import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { LOGICAL_WIDTH, sameState, type AppResult, type AppSource, type AppState } from './protocol';
import { SandboxSession, type SandboxFailure, type SandboxStatus } from './sandbox';
import { useI18n } from '../../../i18n/I18nContext';
import './generated-app.css';

export interface GeneratedAppHandle { snapshot(width: number): Promise<HTMLCanvasElement>; restart(): void }

/**
 * A generated app scaled to its container. The app always lays out at a logical width of 800 px,
 * and the host scales the frame, so teacher and pupil see the same picture on any screen.
 */
export const GeneratedAppFrame = forwardRef<GeneratedAppHandle, {
  source: AppSource; state: AppState; readOnly?: boolean; de?: boolean; stateReason?: 'remote' | 'reset';
  /** Fills its container at natural size instead of scaling an 800 px layout. For responsive content in a narrow host (a chat message), so controls stay finger-sized. */
  fluid?: boolean;
  onState?(state: AppState): void; onResult?(result: AppResult): void; onStatus?(status: SandboxStatus, failure?: SandboxFailure): void;
}>(function GeneratedAppFrame({ source, state, readOnly = false, de = false, stateReason = 'remote', fluid = false, onState, onResult, onStatus }, ref) {
  const { language } = useI18n();
  const uk = !de && language === 'UK';
  const box = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null);
  const session = useRef<SandboxSession | null>(null);
  const handlers = useRef({ onState, onResult, onStatus });
  handlers.current = { onState, onResult, onStatus };
  const latest = useRef({ state, readOnly });
  latest.current = { state, readOnly };
  const [status, setStatus] = useState<SandboxStatus>('loading');
  const [failure, setFailure] = useState<SandboxFailure>();
  const [generation, setGeneration] = useState(0);
  const logicalHeight = Math.round(LOGICAL_WIDTH / source.aspectRatio);

  useEffect(() => {
    if (!stage.current) return;
    setStatus('loading'); setFailure(undefined);
    const created = new SandboxSession(stage.current, source, latest.current.state, latest.current.readOnly, {
      onStatus: (next, problem) => { setStatus(next); setFailure(problem); handlers.current.onStatus?.(next, problem); },
      onState: next => handlers.current.onState?.(next),
      onResult: result => handlers.current.onResult?.(result),
    });
    session.current = created;
    return () => { created.destroy(); if (session.current === created) session.current = null; };
  }, [source, generation]);
  useEffect(() => { const current = session.current; if (current && !sameState(current.currentState, state)) current.setState(state, stateReason); }, [state, stateReason]);
  useEffect(() => { session.current?.setReadOnly(readOnly); }, [readOnly]);
  useLayoutEffect(() => {
    const element = box.current, target = stage.current;
    if (!element || !target) return;
    if (fluid) { target.style.transform = 'none'; return; }
    const fit = () => {
      const scale = Math.min(element.clientWidth / LOGICAL_WIDTH, element.clientHeight / logicalHeight) || 1;
      target.style.transform = `translate(-50%, -50%) scale(${scale})`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  }, [logicalHeight, fluid]);
  useImperativeHandle(ref, () => ({
    snapshot: width => session.current ? session.current.snapshot(width) : Promise.reject(new Error('not running')),
    restart: () => setGeneration(value => value + 1),
  }), []);

  return <div ref={box} className="generated-app" data-status={status} data-testid="generated-app">
    <div ref={stage} className="generated-app__stage" style={fluid ? { width: '100%', height: '100%', left: 0, top: 0 } : { width: LOGICAL_WIDTH, height: logicalHeight }} />
    {status === 'loading' && <p className="generated-app__note" role="status">{de ? 'App wird gestartet…' : uk ? 'Запускаємо застосунок…' : 'Запускаем приложение…'}</p>}
    {(status === 'failed' || status === 'frozen') && <div className="generated-app__note generated-app__note--error" role="alert">
      <p>{status === 'frozen' ? de ? 'Die App reagiert nicht.' : uk ? 'Застосунок не відповідає.' : 'Приложение не отвечает.'
        : failure?.code === 'NAVIGATION' ? de ? 'Die App wurde gestoppt: unerlaubte Aktion.' : uk ? 'Застосунок зупинено: недопустима дія.' : 'Приложение остановлено: недопустимое действие.'
        : de ? 'Die App konnte nicht gestartet werden.' : uk ? 'Не вдалося запустити застосунок.' : 'Не удалось запустить приложение.'}</p>
      <button type="button" onClick={() => setGeneration(value => value + 1)}>{de ? 'Neu starten' : uk ? 'Перезапустити' : 'Перезапустить'}</button>
    </div>}
  </div>;
});
