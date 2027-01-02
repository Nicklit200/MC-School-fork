// What is in a gun, and how he puts new shots in. In the yard, out there, on foot on the road and out of the window of the car it is the same rule: so many shots
// (mag), then it is empty, and it takes him so many seconds to load it (fill, both see ITEMS). He does that by himself: when nothing is left in it, and when nobody has been
// shot at for a while and something is missing. Rules without a picture: what his hands do meanwhile is in gunmoves.js.
import { specOf } from "./gunmods.js";
import { rank } from "./inventory.js";
import { hasty } from "./skills.js";

// QUIET: after so many seconds without a shot he fills up what is missing. SETTLE: a moment after the last shot until his hands begin. AGAIN: the same after something else has
// taken his hands away from it. What he has done until then is lost, but no shot is: an empty gun stays empty, one with something in it keeps that.
export const QUIET = 2, SETTLE = 0.2, AGAIN = 0.4;
// How many go into this gun with everything that is on it, none for one that never has to be loaded.
export const magOf = (o) => specOf(o)?.mag || 0;
// So many seconds he needs for it: quick hands save as much here as when he changes his weapon. Where every shot is loaded by itself this is the time between two shots, and a
// trained shooter needs less of it, see rateOf() in guns.js.
export const fillOf = (s, o) => { const it = specOf(o); return it?.mag ? (it.fill || 0) * (1 - hasty(s)) * (it.mag === 1 && rank(s, "shoot") >= 5 ? 0.8 : 1) : 0; };
// How many are in this very gun. It belongs to the thing itself, whoever holds it, and nobody writes it down: after a new start of the page it is full.
const inside = new WeakMap(), thing = (o) => !!o && typeof o === "object";
export const shotsIn = (o) => { const all = magOf(o); return Math.min(all, (thing(o) ? inside.get(o) : null) ?? all); };
export const filled = (o) => { if (thing(o)) inside.delete(o); };
export const spendOne = (o) => { if (thing(o) && magOf(o)) inside.set(o, Math.max(0, shotsIn(o) - 1)); return shotsIn(o); };

// The hands of the hero in the yard and out there are `his`: whoever wants to know how he is doing asks them. his.share: how far he is with loading, or null, his.left: how many are in it,
// his.empty, his.rest: so many seconds until it can go off again. On the road the run has hands of its own, see run.loads in roads.js.
// A pair of hands that loads what is in front. o: which gun, t: how long he has been at it, or nothing.
export function createLoader() {
  const l = {
    o: null, long: 0, t: null, still: 99, wait: 0,
    // The gun in front is this one now, and so long it takes to load it. What he had begun with another one is over.
    take(o, long = 0) { if (l.o !== o) { l.o = o || null; l.t = null; l.still = 0; l.wait = 0; } l.long = long; },
    get size() { return magOf(l.o); }, get left() { return shotsIn(l.o); }, get empty() { return l.size > 0 && l.left < 1; },
    // Can it go off? One that is only being filled up can: then he leaves that.
    get able() { return !l.empty; },
    // It has gone off. Returns whether that was the last one in it.
    fired() { l.t = null; l.still = 0; if (!l.size) return false; if (spendOne(l.o) > 0) return false; l.wait = SETTLE; return true; },
    // Something else takes his hands.
    breaks() { const was = l.t !== null; l.t = null; l.still = 0; l.wait = Math.max(l.wait, AGAIN); return was; },
    // free: nothing else is asked of his hands, here: the gun is in them. Returns what happens: "wants" it in his hands, "begins", "off", "done", or nothing.
    step(dt, free = true, here = true) {
      if (!l.size || !l.long) return "";
      if (!free) return l.breaks() ? "off" : "";
      l.still += dt; l.wait -= dt;
      if (l.t === null) {
        if (l.left >= l.size || (l.empty ? l.wait > 1e-9 : l.still < QUIET)) return "";
        if (!here) return "wants";
        l.t = 0;
        return "begins";
      }
      if ((l.t += dt) < l.long - 1e-9) return "";
      l.t = null;
      filled(l.o);
      return "done";
    },
    // So many seconds until it can go off again, as far as it depends on this.
    get rest() { return l.able ? 0 : l.t === null ? Math.max(0, l.wait) + l.long : l.long - l.t; },
    // How far he is, from 0 to 1, or nothing.
    get share() { return l.t === null ? null : Math.min(1, l.t / l.long); },
  };
  return l;
}
export const his = createLoader();
