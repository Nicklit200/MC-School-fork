// Current for the rooms under the ground. Before it is there everything that shines is dark. Then the lamps come on one after
// the other, the nearest ones first, and each of them stutters until it burns.
// A lamp of glass is part of the big drawing of its storey: a number of its own hides it there like the dark hides a room.
import { BRIGHT, setCut } from "./batch.js";

// How long a tube stutters, and how much later it starts for every metre from the switch.
const STUTTER = 0.9, WAY = 0.17;
const flick = (t) => (t > STUTTER ? 1 : t < 0 ? 0 : Math.sin(t * 47) + Math.sin(t * 31 + 1) > 0.5 - t ? 1 : 0.06);
export function createGrid() {
  const rooms = new Set();
  let clock = 0, on = false, soft = 0.36, told = null;
  const show = (R) => { if (R.wire) setCut(R.wire, R.open && R.lit && flick(clock - R.litAt) > 0.5 ? BRIGHT : 0); };
  return {
    // Takes a room into the circuit. With W it gets a number for what shines in it.
    wire(R, W) { if (!R) return 0; rooms.add(R); if (W && !R.wire) R.wire = W.part(); return R.wire; },
    // Current: from a switch at x, z on storey l, or everywhere at once when he comes back to it. Tells how long it takes.
    power(W, at, tell) {
      on = true;
      told = tell || null;
      let last = 0;
      for (const R of rooms) {
        const [a, b, c, d] = R.r, far = at && R.l === (at.l || 0) ? Math.hypot((a + c) / 2 - at.x, (b + d) / 2 - at.z) : -99;
        R.litAt = far < 0 ? clock - 99 : clock + 0.35 + far * WAY;
        if (far > 0) last = Math.max(last, R.litAt - clock);
      }
      return last + STUTTER;
    },
    get on() { return on; },
    // A room is opened: its lamps are burning already.
    look(R) { if (rooms.has(R)) show(R); },
    // So bright a lamp is now.
    stutter: (R) => (R?.lit ? flick(clock - R.litAt) : 0),
    // In a dark room he sees what his torch shows him, in a lit one everything.
    gloom: () => soft,
    step(t, R) {
      clock = t;
      if (on) for (const q of rooms) {
        if (q.steady) continue;
        if (clock < q.litAt) continue;
        if (!q.lit) { q.lit = true; if (clock - q.litAt < STUTTER) told?.(q); }
        show(q);
        if (clock - q.litAt > STUTTER) q.steady = true;
      }
    },
    // here: the room he is in.
    feel(R, dt) { const goal = !R || !rooms.has(R) ? 0.8 : R.lit ? 1.05 * flick(clock - R.litAt) + 0.02 : 0.36; soft += (goal - soft) * Math.min(1, dt * (goal > soft ? 14 : 5)); },
  };
}
