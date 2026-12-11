import { render } from '@testing-library/react';
import { LiveKitRoom } from '@livekit/components-react';
import type { Room } from 'livekit-client';
import { describe, expect, it, vi } from 'vitest';
import { useStableHandler } from './useStableHandler';

/**
 * Evidence for the room lifecycle audit, run against the real
 * @livekit/components-react 2.9.24 LiveKitRoom (not a mock).
 *
 * LiveKitRoom lists onError in the dependency array of the effect that calls
 * room.connect(). livekit-client 2.22.3 Room.connect() only short-circuits in
 * ConnectionState.Connected, so a call during Reconnecting starts a second join.
 */
function fakeRoom() {
  const room = {
    state: 'connected',
    connect: vi.fn(() => Promise.resolve()),
    disconnect: vi.fn(() => Promise.resolve()),
    on: vi.fn(() => room),
    off: vi.fn(() => room),
    localParticipant: { identity: 'me' },
  };
  return room;
}

describe('LiveKitRoom connect lifecycle', () => {
  it('re-invokes room.connect on every render when onError is an inline function (production pattern)', () => {
    const room = fakeRoom();
    const view = render(<LiveKitRoom room={room as unknown as Room} serverUrl="wss://sfu" token="t" connect
      onError={() => undefined} />);
    view.rerender(<LiveKitRoom room={room as unknown as Room} serverUrl="wss://sfu" token="t" connect
      onError={() => undefined} />);
    view.rerender(<LiveKitRoom room={room as unknown as Room} serverUrl="wss://sfu" token="t" connect
      onError={() => undefined} />);
    expect(room.connect).toHaveBeenCalledTimes(3);
  });

  it('connects once across re-renders when callbacks are stable', () => {
    const room = fakeRoom();
    function Host({ tick }: { tick: number }) {
      const onError = useStableHandler(() => void tick);
      const onDisconnected = useStableHandler(() => void tick);
      return <LiveKitRoom room={room as unknown as Room} serverUrl="wss://sfu" token="t" connect
        onError={onError} onDisconnected={onDisconnected} />;
    }
    const view = render(<Host tick={1} />);
    for (let tick = 2; tick < 30; tick++) view.rerender(<Host tick={tick} />);
    expect(room.connect).toHaveBeenCalledTimes(1);
  });
});
