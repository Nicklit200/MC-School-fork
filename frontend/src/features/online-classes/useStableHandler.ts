import { useCallback, useLayoutEffect, useRef } from 'react';

/**
 * A callback with a permanent identity that always calls the latest handler.
 *
 * LiveKitRoom re-runs its connect effect whenever onError and friends change
 * identity, and livekit-client then starts a second join while the first one
 * is still reconnecting. Every callback handed to LiveKitRoom must be stable.
 */
export function useStableHandler<A extends unknown[], R>(handler: (...args: A) => R): (...args: A) => R {
  const latest = useRef(handler);
  useLayoutEffect(() => { latest.current = handler; });
  return useCallback((...args: A) => latest.current(...args), []);
}
