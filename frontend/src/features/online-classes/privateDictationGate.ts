import type { Room } from 'livekit-client';

type Gate = { privateActive: boolean; mediaOperations: number };
const gates = new WeakMap<Room, Gate>();

function gate(room: Room): Gate {
  let state = gates.get(room);
  if (!state) { state = { privateActive: false, mediaOperations: 0 }; gates.set(room, state); }
  return state;
}

/** One owner of the classroom microphone at a time. Never begin a private
 * recording while recovery or initial device acquisition is in flight. */
export function acquirePrivateDictation(room: Room): (() => void) | null {
  const state = gate(room);
  if (state.privateActive || state.mediaOperations) return null;
  state.privateActive = true;
  let released = false;
  return () => { if (!released) { released = true; state.privateActive = false; } };
}

export function privateDictationActive(room: Room): boolean {
  return gate(room).privateActive;
}

/** Recovery and acquisition share the same gate, including operations that
 * complete asynchronously after a permission dialog. */
export function beginClassroomMicrophoneOperation(room: Room): (() => void) | null {
  const state = gate(room);
  if (state.privateActive) return null;
  state.mediaOperations++;
  let released = false;
  return () => { if (!released) { released = true; state.mediaOperations--; } };
}
