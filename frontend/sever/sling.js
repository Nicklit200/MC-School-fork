// What he has in his hand changes: the old thing goes back to its place on him, and the new one comes from there. His hand is on both of them all the way, nothing ever
// jumps from one place to another. The ways are in gunhold.js, this is the clock for it. Without time for it, in the middle of a fight, the old
// thing falls back into its place by itself while his hand already has the new one.
import * as T from "three";
import { carried, follows, inHand, laid } from "./gunhold.js";
import { HOLD } from "./gunmoves.js";

const { max, min, sin, exp } = Math, clamp = (v) => max(0, min(1, v)), ease = (u) => { const v = clamp(u); return v * v * (3 - 2 * v); };
// From here on his hand is on its way to a thing that still hangs: this part of the whole.
const REACH = -0.3, ALONG = new T.Vector3(0, 1, 0), MIDDLE = new T.Vector3();
// Where his fist is on it, in the numbers of its drawing, and what goes through it. Everything but a gun he holds in its middle.
const grip = new T.Vector3(), line = new T.Vector3();
function held(k) { const h = HOLD[k]; if (h) { grip.set(0, h.grip[0], h.grip[1]); line.set(0, sin(h.rake), -Math.cos(h.rake)); } else { grip.copy(MIDDLE); line.copy(ALONG); } return !!h; }

export function createSling() {
  // old: what goes back, fresh: what comes. Each of them: what it is, its mesh, the thing that hangs for it on him, and how far. from: where the old one was in his hand.
  let old = null, fresh = null;
  const from = new T.Vector3(), lay = new T.Quaternion(), p = new T.Vector3(), q = new T.Quaternion(), straps = [];
  const place = (o) => { const d = o.away?.userData || {}; return { node: d.thing || null, place: d.place || "belt", side: d.side || 1, away: o.away }; };
  const settle = (o) => { const s = o?.away?.userData.on?.userData.strap; if (s && !straps.some((v) => v.s === s)) straps.push({ s, t: 0 }); };
  function back() { if (!old) return; old.mesh.removeFromParent(); old.done?.(); old = null; }
  return {
    get busy() { return !!old || !!fresh; },
    // The new one as wield() wants to know it, or nothing. Less than one: it is not in his hands yet.
    get draw() { return fresh; },
    get putting() { return old; },
    // r: him, was, now: { k, mesh, away } of what he had and what he takes, each of them may be missing. away: the thing that hangs on him for it. sec: so much time there is for both, hands: his hand
    // brings the old one back. done: the old mesh is no longer needed.
    change(r, was, now, { sec = 0.8, hands = true, done } = {}) {
      back();
      const ghost = was?.mesh && was.away?.userData.thing && r.g;
      if (ghost) {
        inHand(r, was.mesh, from, lay);
        old = { ...place(was), k: was.k, mesh: was.mesh, v: 1, size: was.mesh.scale.x, hands, sec: hands ? sec * 0.42 : 0.2, done };
        r.g.add(was.mesh);
        was.mesh.position.copy(from); was.mesh.quaternion.copy(lay);
      } else done?.();
      fresh = now?.mesh && now.away?.userData.thing && sec > 0 ? { ...place(now), k: now.k, mesh: now.mesh, v: REACH, sec: ghost && hands ? sec * 0.58 : sec } : null;
      if (fresh) fresh.mesh.visible = false;
    },
    // At once: whatever was on its way is where it belongs.
    finish() { back(); if (fresh) { fresh.mesh.visible = true; fresh = null; } },
    step(dt) {
      if (old) { old.v -= (dt / old.sec) * (old.hands ? 1 - REACH : 1); if (old.v <= 0 && old.mesh.visible) { old.mesh.visible = false; settle(old); } if (old.v <= (old.hands ? REACH : 0)) back(); }
      else if (fresh) { const was = fresh.v; fresh.v += (dt / fresh.sec) * (1 - REACH); if (was <= 0 && fresh.v > 0) { settle(fresh); fresh.mesh.visible = true; } if (fresh.v >= 1) fresh = null; }
      // A strap that has just let something go, or got it, jumps and comes to rest.
      for (let i = straps.length; i--; ) { const o = straps[i], k = (o.t += dt) > 0.7 ? 0 : sin(o.t * 24) * exp(-o.t * 6); o.s.position.y = 0.028 * k; o.s.rotation.z = 0.07 * k; o.s.rotation.x = 0.05 * k; if (!k && o.t > 0.7) straps.splice(i, 1); }
    },
    // What hangs on him is there as long as it is not on its way or in his hand.
    hangs(o) { if (old?.away === o) return old.v <= 0; if (fresh?.away === o) return fresh.v <= 0; return null; },
    // After everything else has moved his arms. mine: wield() has already placed the new one.
    show(r, mine = false) {
      if (old && old.node) {
        const v = clamp(old.v), gun = held(old.k);
        p.copy(from); q.copy(lay);
        const s = carried(r, { ...old, v }, p, q, old.size, grip, gun);
        old.mesh.position.copy(p); old.mesh.quaternion.copy(q); old.mesh.scale.setScalar(s);
        if (old.hands) follows(r, p, q, s, grip, line, old.v < 0 ? 1 - old.v / REACH : (1 - old.v) * 6, old.v < 0.6 ? old.place : null);
      } else if (fresh && !mine && fresh.node) {
        const v = clamp(fresh.v), gun = held(fresh.k), full = fresh.size ??= fresh.mesh.scale.x;
        inHand(r, fresh.mesh, p, q);
        const s = carried(r, { ...fresh, v }, p, q, full, grip, gun);
        follows(r, p, q, s, grip, line, fresh.v < 0 ? 1 - fresh.v / REACH : 1 - (fresh.v - 0.5) * 2, fresh.v < 0 ? fresh.place : null);
        fresh.mesh.scale.setScalar(s);
        laid(r, fresh.mesh, p, q);
      }
    },
  };
}
