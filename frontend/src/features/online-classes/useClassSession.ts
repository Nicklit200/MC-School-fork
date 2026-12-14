import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiRequestError } from '../../api/client';
import { onlineClassesApi, type OnlineClass, type OnlineClassConnection } from '../../api/onlineClasses';

/**
 * Phase of acquiring a connection, distinct from the LiveKit room's own
 * connection state. Kept separate so this is testable without a media stack.
 */
export type SessionPhase =
  | 'loading'
  | 'ready'
  | 'requesting'
  | 'connected'
  | 'disconnected'
  | 'waiting'
  | 'unavailable'
  | 'notOpen'
  | 'denied'
  | 'removed'
  | 'failed';

export interface ClassSession {
  phase: SessionPhase;
  onlineClass: OnlineClass | null;
  connection: OnlineClassConnection | null;
  errorMessage: string | null;
  requestConnection: () => Promise<void>;
  /** Keep the lesson on screen when LiveKit loses transport unexpectedly. */
  transportDisconnected: () => void;
  release: () => void;
  reload: () => Promise<void>;
}

/** How often a waiting student re-checks whether the teacher let them in. */
const WAIT_POLL_MS = 2000;

/**
 * Maps a backend failure onto a phase the UI can explain.
 *
 * <p>A 404 is deliberately shown as "denied" rather than "not found": the server
 * reports forbidden and missing classes identically, and the UI must not invent
 * a distinction that would leak whether a class exists.
 */
function phaseForError(error: unknown): { phase: SessionPhase; message: string | null } {
  if (!(error instanceof ApiRequestError)) {
    return { phase: 'failed', message: null };
  }
  if (error.status === 404) {
    return { phase: 'denied', message: null };
  }
  if (error.status === 403) {
    return { phase: 'denied', message: null };
  }
  if (error.status === 409) {
    const message = error.message ?? '';
    // A declined student must not wait forever for an answer that has been given.
    if (/removed/i.test(message)) return { phase: 'removed', message };
    if (/declined/i.test(message)) return { phase: 'denied', message };
    if (/admit|waiting for the teacher to enter/i.test(message)) return { phase: 'waiting', message };
    if (/not available|not configured/i.test(message)) return { phase: 'unavailable', message };
    return { phase: 'notOpen', message };
  }
  return { phase: 'failed', message: error.message ?? null };
}

/**
 * Loads a class and, on demand, acquires a short-lived connection token.
 *
 * <p>The token is held in memory only — never in localStorage — and is dropped
 * on release so it cannot outlive the session.
 */
export function useClassSession(classId: string | undefined): ClassSession {
  const [phase, setPhase] = useState<SessionPhase>('loading');
  const [onlineClass, setOnlineClass] = useState<OnlineClass | null>(null);
  const [connection, setConnection] = useState<OnlineClassConnection | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Guards against a duplicate in-flight connection request (double-clicked
  // join button) and against setting state after unmount.
  const requestInFlight = useRef(false);
  const attemptVersion = useRef(0);
  const terminal = useRef(false);
  const removed = useRef(false);
  const loadSequence = useRef(0);
  const pendingLoad = useRef<number | null>(null);
  const awaitingInitialStatus = useRef(true);
  const mounted = useRef(true);
  const waitTimer = useRef<number | undefined>(undefined);
  // The media session is independent of the 2 s status poll: while a token is
  // held, only confirmed ENDED/CANCELLED or explicit removal may drop it.
  const connectionHeld = useRef(false);
  connectionHeld.current = connection !== null;

  const stopWaiting = useCallback(() => {
    window.clearTimeout(waitTimer.current);
    waitTimer.current = undefined;
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      attemptVersion.current += 1;
      window.clearTimeout(waitTimer.current);
    };
  }, []);

  const markRemoved = useCallback(() => {
    removed.current = true;
    terminal.current = true;
    attemptVersion.current += 1;
    stopWaiting();
    setConnection(null);
    setPhase('removed');
    setErrorMessage(null);
  }, [stopWaiting]);

  const reload = useCallback(async () => {
    if (!classId) return;
    const sequence = ++loadSequence.current;
    pendingLoad.current = sequence;
    try {
      const loaded = await onlineClassesApi.get(classId);
      if (!mounted.current || sequence !== loadSequence.current || removed.current) return;
      if (terminal.current && loaded.status !== 'ENDED' && loaded.status !== 'CANCELLED') return;
      setOnlineClass(loaded);
      if (!loaded.viewerIsHost && loaded.viewerAdmissionState === 'REMOVED') {
        markRemoved();
        return;
      }
      if (loaded.status === 'ENDED' || loaded.status === 'CANCELLED') {
        terminal.current = true;
        attemptVersion.current += 1;
        stopWaiting();
        setConnection(null);
        setPhase('notOpen');
        setErrorMessage(null);
      } else {
        const recovered = awaitingInitialStatus.current;
        awaitingInitialStatus.current = false;
        if (recovered) setErrorMessage(null);
        setPhase(current => current === 'loading' || current === 'notOpen'
          || (recovered && current === 'failed') ? 'ready' : current);
      }
    } catch (error) {
      if (!mounted.current || sequence !== loadSequence.current || terminal.current) return;
      // A transient 403/404/409/5xx (deploy, proxy, auth refresh) must not switch
      // the page to an error screen and unmount the live LiveKit room.
      const mapped = phaseForError(error);
      if (mapped.phase === 'removed') {
        markRemoved();
        return;
      }
      if (connectionHeld.current) return;
      // A transport failure in a background read must not replace the
      // admission, token request or reconnect state. Keep explicit denials.
      if (mapped.phase === 'failed') {
        setPhase(current => current === 'loading' ? 'failed' : current);
        return;
      }
      setPhase(mapped.phase);
      setErrorMessage(mapped.message);
    } finally {
      if (pendingLoad.current === sequence) pendingLoad.current = null;
    }
  }, [classId, stopWaiting, markRemoved]);

  useEffect(() => {
    terminal.current = false;
    removed.current = false;
    awaitingInitialStatus.current = true;
    pendingLoad.current = null;
    attemptVersion.current += 1;
    requestInFlight.current = false;
    setConnection(null);
    setOnlineClass(null);
    setPhase('loading');
    stopWaiting();
    void reload();
    // A slow response must still be usable after the next two-second tick.
    // User-triggered reloads may still supersede an older status request.
    const poll = () => {
      if (pendingLoad.current === null && !terminal.current) void reload();
    };
    const timer = window.setInterval(poll, WAIT_POLL_MS);
    window.addEventListener('online', poll);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', poll);
      loadSequence.current += 1;
      attemptVersion.current += 1;
      stopWaiting();
    };
  }, [reload, stopWaiting]);

  /**
   * One attempt to get a token. A student who is not admitted yet knocks once,
   * so the teacher's waiting room lists them, then keeps asking until the
   * teacher lets them in (or the page goes away).
   */
  const attempt = useCallback(
    async (firstTry: boolean): Promise<void> => {
      if (!classId || terminal.current) return;
      const version = attemptVersion.current;
      try {
        const issued = await onlineClassesApi.connect(classId);
        if (!mounted.current || version !== attemptVersion.current || terminal.current) return;
        stopWaiting();
        // Token issuance can reset an idle room's features. Apply that fresh
        // snapshot before mounting LiveKit instead of displaying pre-entry
        // status from an older class refresh.
        loadSequence.current += 1;
        setOnlineClass(current => current ? {
          ...current,
          recordingState: issued.recordingActive ? 'ACTIVE' : 'INACTIVE',
          transcriptionState: issued.transcriptionActive ? 'ACTIVE' : 'INACTIVE',
        } : current);
        setConnection(issued);
        setErrorMessage(null);
        setPhase('connected');
      } catch (error) {
        if (!mounted.current || version !== attemptVersion.current || terminal.current) return;
        const mapped = phaseForError(error);
        if (mapped.phase === 'removed') {
          markRemoved();
          return;
        }
        setPhase(mapped.phase);
        setErrorMessage(mapped.message);
        if (mapped.phase === 'waiting') {
          // Idempotent on the server; a failed knock is retried by the next
          // attempt's connect, which answers "waiting" again.
          if (firstTry) void onlineClassesApi.knock(classId).catch(() => undefined);
          stopWaiting();
          waitTimer.current = window.setTimeout(() => void attempt(false), WAIT_POLL_MS);
        } else {
          stopWaiting();
        }
      }
    },
    [classId, stopWaiting, markRemoved],
  );

  const requestConnection = useCallback(async () => {
    if (!classId || requestInFlight.current || terminal.current) return;
    requestInFlight.current = true;
    awaitingInitialStatus.current = false;
    stopWaiting();
    setPhase('requesting');
    setErrorMessage(null);
    try {
      await attempt(true);
    } finally {
      requestInFlight.current = false;
    }
  }, [attempt, classId, stopWaiting]);

  // LiveKit may exhaust its own automatic retries during a brief outage.
  // That is not an intentional "Leave" click: keep the calendar class alive,
  // discard the stale token and offer a fresh connection on the same page.
  // Do not call the server's /leave endpoint for a transport failure.
  const transportDisconnected = useCallback(() => {
    if (removed.current) return;
    attemptVersion.current += 1;
    stopWaiting();
    setConnection(null);
    setPhase(terminal.current ? 'notOpen' : 'disconnected');
    setErrorMessage(null);
  }, [stopWaiting]);

  const release = useCallback(() => {
    if (removed.current) return;
    attemptVersion.current += 1;
    stopWaiting();
    setConnection(null);
    setPhase('ready');
    if (classId) {
      // Best effort: attendance is also reconciled server-side from provider
      // events, so a failed leave call is not fatal.
      void onlineClassesApi.leave(classId).catch(() => undefined);
    }
  }, [classId, stopWaiting]);

  return { phase, onlineClass, connection, errorMessage, requestConnection, transportDisconnected, release, reload };
}
