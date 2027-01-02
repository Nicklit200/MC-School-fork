// From one who moves him to the next: a blow (melee.js), a gun (gunhold.js), his work, a roll. Each of them says in every picture how he stands, and knows nothing of the one before. Whoever takes
// over finds him as he stood in the last picture and goes on from there: nobody turns around or throws up his arms within one picture. For everybody with the bones of people3d.js.
import * as T from "three";

const { atan2, cos, max, min, sin } = Math, ease = (u) => { const v = max(0, min(1, u)); return v * v * (3 - 2 * v); }, wrap = (a) => atan2(sin(a), cos(a));
// So many seconds it takes until nothing of the one before is left.
const LONG = 0.15;
// His trunk, his head and his legs first, both arms after them.
const ARMS = 7, bones = (r) => (r.bones ??= [r.hips, r.torso, r.head, ...r.legs.flatMap((l) => [l.up, l.low]), ...r.arms.flatMap((a) => [a.up, a.low, a.hand])]);
const q1 = new T.Quaternion(), q2 = new T.Quaternion(), p1 = new T.Vector3(), v1 = new T.Vector3();
// How he stands: all his bones, where his hips are, where he looks, and how the thing in his first hand lies in it.
const stance = () => ({ bones: Array.from({ length: 13 }, () => new T.Quaternion()), hips: new T.Vector3(), yaw: 0, thing: null, p: new T.Vector3(), q: new T.Quaternion() });
function copy(a, b) { for (let i = 0; i < 13; i++) a.bones[i].copy(b.bones[i]); a.hips.copy(b.hips); a.yaw = b.yaw; a.thing = b.thing; a.p.copy(b.p); a.q.copy(b.q); }
const inFist = (r, p, q) => { const m = r.hold.children.at(-1); if (m) { q.copy(r.hold.quaternion).multiply(m.quaternion); p.copy(m.position).applyQuaternion(r.hold.quaternion).add(r.hold.position); } return m || null; };
// From this bone to that one: so much of them is still as it was.
function soften(r, o, from, to) { const all = bones(r); for (let i = from; i < to; i++) all[i].quaternion.slerp(o.was.bones[i], o.k); }

// Before anybody moves him: who does it now, as a name. His arms wait where they were, for whoever reaches from there to something.
export function takeover(r, who, dt, long = LONG) {
  const o = (r.over ??= { who: null, t: 1, k: 0, long: LONG, now: stance(), was: stance() });
  if (o.who !== who) { if (o.who !== null) { copy(o.was, o.now); o.t = 0; o.long = long; } o.who = who; }
  o.t = min(1, o.t + dt / o.long); o.k = 1 - ease(o.t);
  if (o.k) soften(r, o, ARMS, 13);
}
// His trunk and his legs, as soon as they are told how to stand: his hands find their places only after that.
export function trunkSoft(r) { const o = r.over; if (!o?.k) return; soften(r, o, 0, ARMS); r.hips.position.lerp(o.was.hips, o.k); }
// His arms, and what is in his hand if that is still the same.
export function armsSoft(r) {
  const o = r.over;
  if (!o?.k) return;
  soften(r, o, ARMS, 13);
  const m = inFist(r, p1, q1);
  if (!m || m !== o.was.thing) return;
  r.hold.quaternion.copy(q1.slerp(o.was.q, o.k)).multiply(q2.copy(m.quaternion).invert());
  r.hold.position.copy(p1.lerp(o.was.p, o.k)).sub(v1.copy(m.position).applyQuaternion(r.hold.quaternion));
  r.turned = true;
}
// He turns to where he has to look, in the same time.
export function lookSoft(r) { const o = r.over; if (o?.k) r.g.rotation.y += wrap(o.was.yaw - r.g.rotation.y) * o.k; }
// So he stands in this picture.
export function keep(r) { const o = r.over, n = o?.now; if (!n) return; const all = bones(r); for (let i = 0; i < 13; i++) n.bones[i].copy(all[i].quaternion); n.hips.copy(r.hips.position); n.yaw = r.g.rotation.y; n.thing = inFist(r, n.p, n.q); }
