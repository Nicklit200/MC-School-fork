// What he has in his hand changes: the old thing goes back to its place on him, and the new one comes from there. His hand is on both of them all the way, nothing ever
// jumps from one place to another. The ways are in gunhold.js, this is the clock for it. Without time for it, in the middle of a fight, the old
// thing falls back into its place by itself while his hand already has the new one.
import * as T from "three";
import { carried, follows, inHand, laid, placed } from "./gunhold.js";
import { HOLD } from "./gunmoves.js";

const { max, min, sin, exp } = Math, clamp = (v) => max(0, min(1, v));
// From here on his hand is on its way to a thing that still hangs, and so much of the time it takes: in a hurry he reaches for it first of all.
const REACH = -0.3, CALM = 0.23, FAST = 0.4, ALONG = new T.Vector3(0, 1, 0);
// So long a thing takes from his other hand to its place on him and back.
const ASIDE = 0.2;
// Where his fist is on it, in the numbers of its drawing, and what goes through it. A shaft he takes where he can reach it: below the head of an axe at his belt, over his shoulder for what is
// on his back. From there his fist goes to where he holds it in the end, see AT.slide in strokes.js. v: how far it is on its way.
const grip = new T.Vector3(), line = new T.Vector3(), HEIGHT = { belt: 0.98, back: 1.52 }, p2 = new T.Vector3(), q2 = new T.Quaternion();
// How far up along a shaft his fist is, in the same numbers.
const upTo = (m) => p2.copy(m.position).applyQuaternion(q2.copy(m.quaternion).invert()).y / -m.scale.x;
function held(r, { k, node, place, away, mesh, slid = null }, v) {
  const h = HOLD[k];
  if (h) { grip.set(0, h.grip[0], h.grip[1]); line.set(0, sin(h.rake), -Math.cos(h.rake)); return true; }
  const u = placed(r, node, p2, q2), up = grip.copy(ALONG).applyQuaternion(q2).y * u, { low = 0, top = 0 } = away.userData, from = Math.abs(up) > 0.01 ? max(low + 0.04, min(top - 0.2, ((HEIGHT[place] || 1) - p2.y) / up)) : 0;
  const w = clamp(v * 1.2);
  grip.set(0, from + ((slid ?? upTo(mesh)) - from) * w * w * (3 - 2 * w), 0); line.copy(ALONG);
  return false;
}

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
      // What was just going back comes again from where it is, and what has not come yet has never left its place.
      const again = old && now?.away && old.away === now.away && old.k === now.k ? max(REACH, old.v) : REACH, came = fresh?.mesh !== was?.mesh || fresh?.v > 0;
      back();
      const ghost = came && was?.mesh && was.away?.userData.thing && r.g;
      if (ghost) {
        inHand(r, was.mesh, from, lay);
        old = { ...place(was), k: was.k, mesh: was.mesh, v: 1, slid: upTo(was.mesh), size: was.mesh.scale.x, hands, sec: hands ? sec * 0.42 : 0.2, done };
        r.g.add(was.mesh);
        was.mesh.position.copy(from); was.mesh.quaternion.copy(lay);
      } else done?.();
      fresh = now?.mesh && now.away?.userData.thing && sec > 0 ? { ...place(now), k: now.k, mesh: now.mesh, v: again, lead: hands ? CALM : FAST, sec: ghost && hands ? sec * 0.58 : sec } : null;
      if (fresh) fresh.mesh.visible = fresh.v > 0;
    },
    // Somebody is waiting for what is on its way: from here on in this time.
    hurry(sec) { if (old) old.hands = false; if (fresh) { fresh.lead = FAST; fresh.sec = sec; } },
    // At once: whatever was on its way is where it belongs.
    finish() { back(); if (fresh) { fresh.mesh.visible = true; fresh = null; } },
    step(dt) {
      // From where he has put the old one his hand goes straight on to the new one. With nothing to take it comes back to him.
      if (old) { const end = old.hands && !fresh ? REACH : 0; old.v -= (dt / old.sec) * (1 - end); if (old.v <= 0 && old.mesh.visible) { old.mesh.visible = false; settle(old); } if (old.v <= end) back(); }
      // Without time for it his hand is already on its way to the new one while the old one still falls.
      if (fresh && !old?.hands) { const was = fresh.v; fresh.v += (dt / fresh.sec) * (was < 0 ? -REACH / fresh.lead : 1 / (1 - fresh.lead)); if (was <= 0 && fresh.v > 0) { settle(fresh); fresh.mesh.visible = true; } if (fresh.v >= 1) fresh = null; }
      // A strap that has just let something go, or got it, jumps and comes to rest.
      for (let i = straps.length; i--; ) { const o = straps[i], k = (o.t += dt) > 0.7 ? 0 : sin(o.t * 24) * exp(-o.t * 6); o.s.position.y = 0.028 * k; o.s.rotation.z = 0.07 * k; o.s.rotation.x = 0.05 * k; if (!k && o.t > 0.7) straps.splice(i, 1); }
    },
    // What hangs on him is there as long as it is not on its way or in his hand.
    hangs(o) { if (old?.away === o) return old.v <= 0; if (fresh?.away === o) return fresh.v <= 0; return null; },
    // After everything else has moved his arms. mine: wield() has already placed the new one.
    show(r, mine = false) {
      if (old && old.node) {
        const v = clamp(old.v), gun = held(r, old, v);
        p.copy(from); q.copy(lay);
        const s = carried(r, { ...old, v }, p, q, old.size, grip, gun);
        old.mesh.position.copy(p); old.mesh.quaternion.copy(q); old.mesh.scale.setScalar(s);
        if (old.hands) follows(r, p, q, s, grip, line, old.v < 0 ? 1 - old.v / REACH : (1 - old.v) * 6, old.v < 0.6 ? old.place : null);
      }
      if (fresh && !mine && fresh.node && !old?.hands) {
        const full = (fresh.size ??= fresh.mesh.scale.x), v = clamp(fresh.v), gun = held(r, fresh, v);
        inHand(r, fresh.mesh, p, q);
        const s = carried(r, { ...fresh, v }, p, q, full, grip, gun);
        follows(r, p, q, s, grip, line, fresh.v < 0 ? 1 - fresh.v / REACH : 1 - (fresh.v - 0.5) * 2, fresh.v < 0 ? fresh.place : null);
        fresh.mesh.scale.setScalar(s);
        laid(r, fresh.mesh, p, q);
      }
    },
  };
}

// What lies in his other hand, see reveal() in gearup.js: it lets go of it when that hand is needed, and then it goes back to its place by itself, and comes from there again. After everything
// else has moved him. v: 1 it is in his hand, 0 it hangs.
const p0 = new T.Vector3(), q0 = new T.Quaternion(), p1 = new T.Vector3(), q1 = new T.Quaternion();
export function aside(r, dt) {
  for (const o of r.kit?.list || []) {
    const node = o.away?.userData.thing, m = o.hand, to = m?.visible ? 1 : 0;
    if (!node || !m) continue;
    // In his first hand, or he has only just got it.
    if (o.v === undefined || (!to && !o.away.visible)) o.v = to;
    if (to && o.v === 1) { m.position.set(0, 0, 0); m.scale.setScalar(1); placed(r, m, (o.p ??= new T.Vector3()), (o.q ??= new T.Quaternion())); continue; }
    if (o.v === to) continue;
    o.v = clamp(o.v + (to ? dt : -dt) / ASIDE);
    if (o.v === to) { m.position.set(0, 0, 0); m.scale.setScalar(1); continue; }
    // On its way: from where it hangs to where his hand is now, or back from where it was when he let go of it.
    m.scale.setScalar(1);
    if (to) { m.position.set(0, 0, 0); placed(r, m, p1, q1); } else { p1.copy(o.p); q1.copy(o.q); }
    const full = m.children[0]?.scale.x || 1, size = carried(r, { v: o.v, node, place: "belt", side: 1 }, p1, q1, full, p0, false) / full;
    placed(r, m.parent, p0, q0); q0.invert();
    m.position.copy(p1).sub(p0).applyQuaternion(q0); m.quaternion.copy(q0).multiply(q1); m.scale.setScalar(size);
    m.visible = true; o.away.visible = false;
  }
}
