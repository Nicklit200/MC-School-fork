// How the figure holds its gun: what gunmoves.js says in numbers becomes shoulders, arms and feet here. First the gun gets its place, then both
// hands go to where they belong on it, so they are always on it, whatever it does. For everybody with the bones of people3d.js.
import * as T from "three";
import { HOLD as FIST, clasp } from "./people3d.js";
import { C, HOLD, KICK, LEVER, createMoves } from "./gunmoves.js";
import { trunkSoft } from "./takeover.js";

const { PI: P, abs, acos, atan2, cos, hypot, max, min, sin, sqrt } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ease = (u) => { const v = clamp(u); return v * v * (3 - 2 * v); }, mix = (a, b, k) => a + (b - a) * k;
const V = () => new T.Vector3(), Q = () => new T.Quaternion();
const X = new T.Vector3(1, 0, 0), THIGH = 0.43, SOLE = 0.46, REACH = 0.562;
// So much lower he goes behind something, standing and walking, so much farther he bends forward, and so much back he sits for it, or his head would be in the bags.
const DEEP = { stand: 0.2, walk: 0.12, lean: 0.6, back: 0.2 };

// ---------- his feet ----------
const way = V(), knee = V(), side = V(), shin = V(), third = V(), turn = Q(), basis = new T.Matrix4(), back = Q();
// One foot stands there, seen by him, and his knee looks ahead. k: how much of it.
export function plant(r, i, x, y, z, k = 1) {
  const { up, low } = r.legs[i];
  way.set(x, y, z).sub(r.hips.position).applyQuaternion(back.copy(r.hips.quaternion).invert()).sub(up.position);
  const d = clamp(way.length(), 0.25, THIGH + SOLE - 0.002), near = acos(clamp((THIGH * THIGH + d * d - SOLE * SOLE) / (2 * THIGH * d), -1, 1));
  way.normalize();
  knee.set((i ? 1 : -1) * 0.16, 0, 1); knee.addScaledVector(way, -knee.dot(way)).normalize();
  side.crossVectors(knee, way);
  shin.copy(way).multiplyScalar(cos(near)).addScaledVector(knee, sin(near)).negate();
  turn.setFromRotationMatrix(basis.makeBasis(side, shin, third.crossVectors(side, shin)));
  up.quaternion.slerp(turn, k);
  low.rotation.x = mix(low.rotation.x, P - acos(clamp((THIGH * THIGH + SOLE * SOLE - d * d) / (2 * THIGH * SOLE), -1, 1)), k);
}

// ---------- where things are ----------
// All of it as he sees it who stands in his place and looks ahead. o, g: where the gun is and how it lies, s: how large it is.
const trunk = Q(), into = Q(), neck = V(), o = V(), g = Q(), fist1 = V(), line1 = V(), fist2 = V(), line2 = V(), a = V(), b = V(), la = V(), lb = V(), off = V(), arm = V(), hand = Q(), hang = V(), lay = Q(), size1 = V(), local = new T.Matrix4(), chain = new T.Matrix4(), pole = V(), e = new T.Euler(0, 0, 0, "YXZ"), base = new T.Quaternion().setFromAxisAngle(X, P / 2), flip = Q(), over = V(), lie = Q();
let size = 1;
// Where his things are on him: [aside, up, ahead] from his hips, and the way his fist looks there.
const ON = { belt: [-0.205, 0.05, 0.1], chest: [-0.115, 0.2, 0.18], quiver: [-0.2, 0.06, -0.1] };
// A place on the gun in the numbers of its drawing, and everything on it that moves takes his hand along.
function seat(m, name) {
  const h = HOLD[m.k], { parts } = m;
  if (name === "lever") { const [y, z] = h.grip, t = parts.lever * LEVER, c = cos(t), n = sin(t); return off.set(0, y * c + (z - 0.05) * n, 0.05 - y * n + (z - 0.05) * c); }
  if (name === "under") { const q = h.mag || h.fore; return off.set(q[2], q[0] - (m.k === "pistol" ? 0.035 : 0), q[1] + 0.13 / size); }
  if (name === "off") { const q = h.gate || h.side; return off.set(q[2] - 0.11 / size, q[0], q[1]); }
  const q = h[name] || h.fore;
  off.set(q[2], q[0], q[1]);
  if (name === "bolt") { off.y -= parts.bolt * h.back; if (m.k === "rifle") { const t = parts.lift * 1.05, x = off.x + 0.03, z = off.z + 0.012; off.x = x * cos(t) - z * sin(t) - 0.03; off.z = x * sin(t) + z * cos(t) - 0.012; } }
  else if (name === "string") off.y -= parts.draw * 0.2;
  else if (h.hinge && (name === "fore" || name === "breech") && parts.hinge) { const t = parts.hinge * h.hinge[2], y = off.y - h.hinge[0], z = off.z - h.hinge[1]; off.y = y * cos(t) - z * sin(t) + h.hinge[0]; off.z = y * sin(t) + z * cos(t) + h.hinge[1]; }
  return off;
}
// The same place in the world around him, and the line that goes through his fist there.
function placeOf(r, m, name, to, line) {
  const on = ON[name];
  if (on) { to.fromArray(on).applyQuaternion(r.hips.quaternion).add(r.hips.position); line.set(0.3, 0.35, 0.9).normalize(); return to; }
  to.copy(seat(m, name)).multiplyScalar(size).applyQuaternion(g).add(o);
  const h = HOLD[m.k], how = (h[name] || (name === "lever" ? h.grip : name === "under" ? h.mag || h.fore : h.side))[3] || "on";
  if (how === "up") line.set(0, sin(h.rake), -cos(h.rake)); else if (how === "in") line.set(0, 0.35, -0.94); else line.set(0, 1, 0);
  line.applyQuaternion(g);
  return to;
}
function between(r, m, p, to, line) {
  placeOf(r, m, p.from, to, line);
  if (p.u > 0 && p.to !== p.from) { placeOf(r, m, p.to, b, lb); to.lerp(b, p.u); line.lerp(lb, p.u).normalize(); if (ON[p.from] || ON[p.to]) to.x -= sin(p.u * P) * 0.05; }
  return to;
}
// From the world around him to how his trunk sees it.
const inward = (v, r) => v.sub(r.hips.position).applyQuaternion(into);
// How a thing lies that hangs somewhere on him: into hang, lay and size1.
function hanging(r, node) { placed(r, node, hang, lay); }
// Where something of him is and how it lies, in the world around him. Returns how large it is.
export function placed(r, node, p, q) {
  chain.identity();
  for (let n = node; n && n !== r.g; n = n.parent) { n.updateMatrix(); chain.premultiply(n.matrix); }
  chain.decompose(p, q, size1);
  return size1.x;
}

// ---------- how he gets it out ----------
// Three ways to come from its place into his hands, each with one point on the way: where his fist is there, from between his shoulders, and where the muzzle looks. From his back over the
// shoulder: the stock stands above it, his hand goes up to the grip, the barrel swings round outside of his arm and into the other hand. Out of the holster: up, and a turn of the wrist. From before his chest.
// by: beside his shoulder his hand passes on its way up, or it would go through his back.
const PATH = {
  side: { by: [0.4, 0.1, 0.2], at: [0.3, 0.16, 0.04], to: [0.3, -0.5, 0], lift: 0.09, go: [0.0, 0.5], come: [0.32, 0.92], catch: [0.45, 0.82], bow: [0.55, 0.75, 0.3] },
  // The barrel lies across his back: first it comes out behind his shoulder, or it would go through him.
  back: { by: [0.4, 0.1, 0.2], out: [0.3, 0.2, -0.2], at: [0.31, 0.16, 0.03], to: [0.35, -0.55, 0], lift: 0.05, go: [0.22, 0.6], come: [0.44, 0.95], catch: [0.55, 0.88], bow: [0.55, 0.75, 0.3] },
  thigh: { at: [0.27, -0.3, 0.06], to: [0.12, -1.15, 0], lift: 0.15, go: [0.0, 0.5], come: [0.4, 0.95], catch: [0.5, 0.9], bow: [0.6, -0.5, -0.8] },
  chest: { at: [0.17, -0.2, 0.26], to: [-0.5, -0.45, 0], lift: 0.05, go: [0, 0.5], come: [0.3, 1], catch: [-0.3, 0], bow: null },
  // Straight down to it, and nothing behind his shoulder.
  belt: { at: [0.27, -0.3, 0.06], to: [0.12, -1.15, 0], lift: 0.1, go: [0.0, 0.5], come: [0.4, 0.95], catch: [0.5, 0.9], bow: null },
};
export const ways = (place) => PATH[place] || PATH.back;
// Everything else than a gun goes around him and not through him: so far from the middle of him, and past his front if it has the choice. u: how far from a to p, which becomes where it is.
function around(r, a, p, u) {
  const { x, z } = r.hips.position, from = atan2(a.x - x, a.z - z), full = atan2(p.x - x, p.z - z) - from;
  let way = atan2(sin(full), cos(full));
  if (abs(way) > 2.2 && cos(from + way / 2) < 0) way -= Math.sign(way) * 2 * P;
  const w = from + way * u, far = max(mix(hypot(a.x - x, a.z - z), hypot(p.x - x, p.z - z), u), 0.36 * sin(u * P));
  p.set(x + sin(w) * far, mix(a.y, p.y, u) + sin(u * P) * 0.06, z + cos(w) * far);
}
// On its way from where it hangs to where it belongs. v: 1 he has it, 0 it hangs. side: where it hangs, 1 is the side of his first hand. p, q: where the thing is in the end and how it
// lies, they become where it is now. s1: how large it is then, hold: the place of his fist on it, in its own numbers. Returns how large it is now. Everything else than a gun goes straight.
export function carried(r, { v, node, place, side: s }, p, q, s1, hold, gun = true) {
  const w = ways(place), u1 = gun ? ease((v - w.go[0]) / (w.go[1] - w.go[0])) : 0, u2 = gun ? ease((v - w.come[0]) / (w.come[1] - w.come[0])) : ease(v);
  if (u2 >= 1) return s1;
  hanging(r, node);
  const grown = mix(size1.x, s1, ease(v * 2));
  if (gun) {
    // The fist at the point on the way, and from there back to where the middle of the gun is.
    over.set(w.at[0] * (s < 0 ? -0.72 : 1), w.at[1] + (s < 0 ? 0.06 : 0), w.at[2] + (s < 0 ? 0.1 : 0)).add(neck);
    e.set(-w.to[1], w.to[0] * s, w.to[2] * s); lie.setFromEuler(e).multiply(base);
    over.sub(off.copy(hold).multiplyScalar(grown).applyQuaternion(lie));
    a.copy(hang); a.y += sin(u1 * P) * w.lift; turn.copy(lay);
    if (w.out) { const u0 = ease(v / 0.36); e.set(P / 2, 0, 0); b.fromArray(w.out); b.x *= s < 0 ? -0.9 : 1; b.add(neck).sub(off.copy(hold).multiplyScalar(grown).applyQuaternion(back.setFromEuler(e).multiply(base))); a.lerp(b, u0); turn.slerp(back, u0); }
    a.lerp(over, u1); turn.slerp(lie, u1);
    p.copy(a.lerp(p, u2));
  } else { around(r, hang, p, u2); turn.copy(lay); }
  q.copy(turn.slerp(q, u2));
  return mix(grown, s1, u2);
}
// How his trunk is turned right now, for whoever moves his arms after that.
function twisted(r) {
  trunk.copy(r.hips.quaternion).multiply(r.torso.quaternion); into.copy(trunk).invert();
  neck.set(0, r.arms[1].up.position.y, 0).applyQuaternion(trunk).add(r.hips.position);
}
// Where the thing in his hand is as he stands there, in the world around him: into p and q.
const mesh1 = Q();
export function inHand(r, mesh, p, q) {
  const { up, low: fore, hand: wrist } = r.arms[1];
  twisted(r);
  q.copy(wrist.quaternion).multiply(r.hold.quaternion).multiply(mesh1.copy(mesh.quaternion));
  p.copy(mesh.position).applyQuaternion(r.hold.quaternion).add(r.hold.position).applyQuaternion(wrist.quaternion).add(wrist.position).applyQuaternion(fore.quaternion).add(fore.position).applyQuaternion(up.quaternion).add(up.position).applyQuaternion(trunk).add(r.hips.position);
  q.premultiply(fore.quaternion).premultiply(up.quaternion).premultiply(trunk);
}
// His first hand on its way to a thing that hangs, or back from there: u: how far. fist1 is where the thing is, and becomes where his hand is. Returns how much of him it takes.
function reaches(w, u) { if (u >= 1 || !w.by) return ease(u); over.fromArray(w.by).add(neck); fist1.lerpVectors(over, fist1, ease(u * 1.7 - 0.7)); return ease(u * 2.2); }
// His first hand goes with a thing that is there, k: how much of him. to: the place of his fist on it, in its numbers, line: what goes through it. place: when it goes up over his shoulder.
export function follows(r, p, q, s1, to, line, k, place = null) {
  twisted(r);
  fist1.copy(to).multiplyScalar(s1).applyQuaternion(q).add(p);
  const w = place && ways(place), how = w ? reaches(w, k) : ease(k);
  clasp(r, 1, inward(fist1, r), line1.copy(line).applyQuaternion(q).applyQuaternion(into), how, w?.bow ? pole.fromArray(w.bow) : null);
}
// What is in his hand lies there and nowhere else, however his hand is turned.
export function laid(r, mesh, p, q) {
  const { up, low: fore, hand: wrist } = r.arms[1];
  twisted(r);
  hand.copy(up.quaternion).multiply(fore.quaternion);
  arm.copy(wrist.position).applyQuaternion(fore.quaternion).add(fore.position).applyQuaternion(up.quaternion).add(up.position);
  hand.multiply(wrist.quaternion).invert();
  turn.copy(into).multiply(q).premultiply(hand).multiply(flip.copy(mesh.quaternion).invert());
  a.copy(p); inward(a, r).sub(arm).applyQuaternion(hand).sub(b.copy(mesh.position).applyQuaternion(turn));
  r.hold.position.copy(a); r.hold.quaternion.copy(turn); r.turned = true;
}
const grip = V();

// ---------- all of it ----------
// r: him, m: see createMoves(), mesh: the gun in his hand, as live() has made it, or any other drawing of it. draw: how it comes into his hands, see sling(). standing: how much he stands, from 0 to 1, crouch: how low. calm: how much he is at
// ease, then his trunk and his feet are his own. busy: his other hand has something else in it. aside: where he goes, seen from where he looks.
// kneel: when he is low and stands still he goes down on one knee, deep: behind bags he makes himself so small that nothing of him looks over them, see sentry.js.
export function wield(r, m, mesh, { draw = null, standing = 1, crouch = 0, calm = 0, busy = false, kneel = 0, deep = 0 } = {}) {
  const { q } = m, h = HOLD[m.k];
  if (!h || !r.fists) return;
  size = m.size;
  const w = m.body * (1 - calm), low = crouch * standing * kneel, small = crouch * deep;
  // ---------- his hips and his trunk ----------
  r.held = true;
  // veer: his legs go beside or behind him, and his chest looks at somebody, see sidle() in models.js.
  const veer = r.veer || 0, yaw = q[C.hips] * w * standing + veer, twist = (q[C.twist] + q[C.hips]) * w + (r.torso.rotation.y + veer) * (1 - w), lean = mix(r.torso.rotation.x, q[C.lean] + crouch * (0.34 - 0.2 * low) + small * DEEP.lean, w);
  r.hips.rotation.y = yaw;
  r.hips.position.y -= q[C.sink] * w * (1 - crouch) + low * 0.12 + small * (DEEP.stand * standing + DEEP.walk * (1 - standing));
  r.hips.position.z = -q[C.lean] * 0.1 * w * standing - small * DEEP.back;
  r.torso.rotation.set(lean, twist - yaw, mix(r.torso.rotation.z, q[C.tilt], w));
  r.head.rotation.set(mix(r.head.rotation.x, q[C.nod] - lean * (0.62 - 0.3 * small), w), mix(r.head.rotation.y, q[C.look] - twist * 0.97, w), mix(r.head.rotation.z, q[C.cant] * m.up + q[C.tilt] * -0.6, w));
  if (standing > 0.01 && w > 0.01) {
    const k = standing * w;
    for (const i of [1, 0]) {
      const at = i ? C.tx : C.ox, x = mix(q[at], i ? 0.13 : -0.12, low), z = mix(q[at + 1], i ? -0.3 : 0.26, low);
      // One after the other, and each of them is lifted on its way.
      plant(r, i, x, (i ? 0.045 * low : 0) + sin(clamp(k) * P) * 0.05, z, k);
    }
  }
  trunkSoft(r);
  // ---------- where the gun is ----------
  twisted(r);
  e.set(-q[C.pitch], q[C.yaw], q[C.roll]); g.setFromEuler(e).multiply(base);
  grip.set(h.grip[2], h.grip[0], h.grip[1]);
  if (q[C.mid] > 0 && h.mid) grip.lerp(off.set(h.mid[2], h.mid[0], h.mid[1]), q[C.mid]);
  o.set(q[C.x], q[C.y] + low * 0.03, q[C.z]).add(neck).sub(off.copy(grip).multiplyScalar(size).applyQuaternion(g));
  const v = draw ? draw.v : 1;
  if (v < 1) size = carried(r, draw, o, g, size, grip);
  // ---------- his first hand ----------
  const loose = q[C.loose] * (1 - m.dead) * (v < 1 ? ease(v * 3 - 2) : 1), there = v < 0 ? 1 + v / 0.3 : 1;
  between(r, m, m.one, fist1, line1);
  if (q[C.mid] > 0 && h.mid) { a.copy(grip).multiplyScalar(size).applyQuaternion(g).add(o); fist1.lerp(a, q[C.mid]); line1.lerp(la.set(0, 1, 0).applyQuaternion(g), q[C.mid]).normalize(); }
  // His arm is only so long: then the whole thing comes nearer.
  arm.copy(r.arms[1].up.position).applyQuaternion(trunk).add(r.hips.position);
  const far = a.copy(fist1).sub(arm).length();
  if (far > REACH && v >= 0) { a.multiplyScalar(1 - REACH / far); fist1.sub(a); o.sub(a); }
  const bow = draw && v < 0.8 && ways(draw.place).bow, lifts = bow ? 1 - ease((v - 0.35) / 0.4) : 0;
  if (lifts > 0) pole.set(0.75, -1, -0.3).lerp(off.fromArray(bow), lifts);
  const here = v < 0 ? reaches(ways(draw.place), there) : 1;
  clasp(r, 1, inward(fist1, r), line1.applyQuaternion(into), (1 - loose) * here, lifts > 0 ? pole : null);
  // ---------- the gun in it ----------
  if (mesh) {
    mesh.position.set(0, 0, 0);
    laid(r, mesh, o, g);
    mesh.scale.setScalar(v > 0 ? size : m.size);
    // Only in his fist: then it goes with his arm.
    if (loose > 0) { b.copy(grip).multiplyScalar(-size).applyQuaternion(mesh.quaternion); b.x += FIST[0]; b.y += FIST[1]; b.z += FIST[2]; r.hold.position.lerp(b, loose); r.hold.quaternion.slerp(flip.identity(), loose); }
  }
  // ---------- his other hand ----------
  const catches = draw && v < 1 ? ease((v - ways(draw.place).catch[0]) / (ways(draw.place).catch[1] - ways(draw.place).catch[0])) : 1, on = (1 - q[C.free]) * (busy ? 0 : 1) * catches;
  let held = false;
  if (on > 0.01) {
    between(r, m, m.two, fist2, line2);
    // It slides back along the barrel to where his arm ends.
    arm.copy(r.arms[0].up.position).applyQuaternion(trunk).add(r.hips.position);
    a.copy(fist2).sub(arm);
    const d = a.length();
    if (d > REACH && m.two.from === "fore" && m.two.to === "fore" && h.fore[3] === "on") { la.set(0, 1, 0).applyQuaternion(g); const s = a.dot(la), c = d * d - REACH * REACH, root = s * s - c; fist2.addScaledVector(la, -(root > 0 ? s - sqrt(root) : s)); }
    la.copy(fist2);
    clasp(r, 0, inward(fist2, r), line2.applyQuaternion(into), on);
    held = on > 0.5;
    fist2.copy(la);
  }
  r.fists(here > 0.5 || loose > 0, held && !m.flat);
  // ---------- what moves on the gun ----------
  const live = mesh?.userData.live;
  if (!live) return;
  live.set(m.parts);
  const t = live.held;
  if (!t) return;
  t.position.set(0, 0, 0);
  if (!m.carries) return;
  // The new one is in his other hand, until it sits.
  t.visible = true;
  a.copy(fist2).sub(o).applyQuaternion(lie.copy(g).invert()).multiplyScalar(1 / size);
  if (m.k === "crossbow") off.set(0, 0.34, -0.047); else if (m.k === "shotgun") off.set(0, 0.27, -0.014); else if (h.mag) off.set(h.mag[2], h.mag[0], h.mag[1]); else off.set(0, 0, 0);
  if (t.parent !== mesh && t.parent?.parent) { const j = t.parent.parent, x = -j.rotation.x, y = a.y - j.position.y, z = a.z - j.position.z; a.y = y * cos(x) - z * sin(x) + j.position.y; a.z = y * sin(x) + z * cos(x) + j.position.z; }
  t.position.copy(a.sub(off));
}

// For whoever has no clock of his own: he only stands there with it, or aims. gun: how much he aims, more than 1 when it has just gone off, 0: he carries it.
const clocks = new WeakMap();
export function bears(r, k, mesh, gun = 0) {
  if (!HOLD[k]) return;
  let m = clocks.get(r);
  if (!m) clocks.set(r, (m = createMoves()));
  m.take(k, mesh?.scale.x || 1);
  const o = KICK[k], kick = max(0, gun - 1);
  m.up = gun > 0 ? 1 : 0; m.near = 1;
  m.back.x = o.back * kick; m.rise.x = o.up * kick; m.twist.x = o.twist * kick; m.lean.x = -o.lean * kick;
  m.step(0, { aim: gun > 0, near: true });
  wield(r, m, mesh);
}
