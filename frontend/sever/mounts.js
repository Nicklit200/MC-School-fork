// The bicycle and the motorcycle as things somebody sits on: the same picture as when they stand in the yard, but taken apart, so
// that the wheels and the pedals turn and the front wheel goes with the handlebar. And how he sits on them: his feet follow the
// pedals, his hands the grips. The nose looks along +z, a wheel turns around x. How they are driven: drive.js, the game: saddle.js.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Batch } from "./batch.js";
import { Kit, ball, box, cyl, unpack } from "./models.js";
import { FORE, HEAD, HUB, REAR, motorcycle, wheel as tyred } from "./moto.js";
import { grip } from "./people3d.js";
import { lay, rest, steered } from "./lean.js";

const P = Math.PI, { sin, cos, hypot, atan2, acos } = Math, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ---------- the bicycle ----------
const PAINT = 0x3a8a76, DARK = 0x3a3e40, RIM = 0xb0b8ba, SKIN = 0x1a1b1d;
const R = 0.36, AXLE = { fore: [0, 0.4, 0.64], rear: [0, 0.4, -0.62], crank: [0, 0.42, -0.05], bar: [0, 0.86, 0.45] }, ARM = 0.165, LEGS = [0, 0.38, -0.14];
// So far the legs turn when they are folded up.
export const UP = 1.45;
const hoop = new T.TorusGeometry(R, 0.042, 7, 24), ring = new T.TorusGeometry(R - 0.045, 0.014, 4, 24);
// Part of a hoop over a wheel: from one angle to the other.
const guard = (from, to) => { const g = new T.CylinderGeometry(R + 0.075, R + 0.075, 0.1, 12, 1, true, from, to - from); g.rotateZ(P / 2); return g; };
const GUARDS = [guard(0.5, 2.75), guard(0.45, 2.3)];
const up = new T.Vector3(0, 1, 0);
function rod(k, kind, [x1, y1, z1], [x2, y2, z2], r, hex) {
  const a = new T.Vector3(x1, y1, z1), b = new T.Vector3(x2, y2, z2), d = b.clone().sub(a), l = d.length(), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(up, d.normalize()), "YXZ");
  k.add(kind, cyl, hex, a.add(b).multiplyScalar(0.5).toArray(), [r, l, r], [e.x, e.y, e.z]);
}
function spokes(k, [x, y, z]) {
  k.add("plain", hoop, SKIN, [x, y, z], [1, 1, 1], [0, P / 2, 0]).add("shiny", ring, 0xc8ced0, [x, y, z], [1, 1, 1], [0, P / 2, 0]).add("shiny", cyl, 0x8a9498, [x, y, z], [0.09, 0.12, 0.09], [0, 0, P / 2]);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 2 * P; rod(k, "shiny", [0, y, z], [0, y + sin(a) * (R - 0.03), z + cos(a) * (R - 0.03)], 0.013, RIM); }
}
// k: where each piece of it goes: { frame, bar, fore, rear, crank, stand }, all of them the same one when it only stands there.
// grade: 1 with the big box from the garage. While he still puts it together, see rigstand.js, more of its pieces go where they are
// told: fork, seat, rack, guard: [rear, front], hood: over the chain, lamp, and only then one sees chain and tape. wrap: the tape that is not on
// the handlebar. mirrors: how far out they stand: whoever rides turns them out, at the wall they are turned in.
export function bicycle(k, grade = 0) {
  const { frame: f, bar: b, fore, rear, crank: c, stand, fork = b, seat: saddle = f, rack = f, guard: [behind, ahead] = [f, b], hood = f, lamp = b, chain, tape, wrap = tape, mirrors = 0.17 } = k, back = AXLE.rear, low = AXLE.crank, neck = [0, 0.92, 0.42], seat = [0, 0.86, -0.22];
  spokes(rear, back);
  spokes(fore, AXLE.fore);
  // Two triangles, the way every one of them is built.
  for (const [p, q, r] of [[low, [0, 0.76, 0.46], 0.05], [low, seat, 0.045], [seat, neck, 0.045]]) rod(f, "shiny", p, q, r, PAINT);
  for (const s of [-1, 1]) { rod(f, "shiny", [s * 0.05, back[1], back[2]], [s * 0.03, low[1], low[2]], 0.026, PAINT); rod(f, "shiny", [s * 0.05, back[1], back[2]], [s * 0.03, seat[1] - 0.03, seat[2]], 0.026, PAINT); }
  rod(saddle, "shiny", seat, [0, 0.97, -0.25], 0.032, 0xaab2b4);
  saddle.add("plain", ball, 0x3a2418, [0, 0.99, -0.29], [0.21, 0.1, 0.26]).add("plain", ball, 0x3a2418, [0, 0.985, -0.17], [0.09, 0.075, 0.24]);
  behind.add("shiny", GUARDS[0], PAINT, back);
  // The chain runs in its case, only to the right.
  rod(hood, "plain", [-0.075, 0.45, -0.62], [-0.075, 0.47, -0.05], 0.03, 0x2a2d2e);
  if (chain) { chain.add("shiny", cyl, 0xc4ccce, [-0.06, ...low.slice(1)], [0.2, 0.012, 0.2], [0, 0, P / 2]).add("shiny", cyl, 0xb4bdc0, [-0.06, ...back.slice(1)], [0.1, 0.012, 0.1], [0, 0, P / 2]); for (const s of [-1, 1]) rod(chain, "shiny", [-0.062, back[1] + s * 0.045, back[2]], [-0.062, low[1] + s * 0.095, low[2]], 0.02, 0x8d979c); }
  if (tape) for (const s of [-1, 1]) rod(tape, "shiny", [s * 0.25, 1.123, 0.265], [s * 0.29, 1.12, 0.22], 0.056, 0x2f7cc4);
  if (wrap) rod(wrap, "shiny", [0, 0.68, -0.15], [0, 0.76, -0.18], 0.056, 0x2f7cc4);
  // The fork, the handlebar with its grips, a lamp and the bell.
  for (const s of [-1, 1]) rod(fork, "shiny", [s * 0.055, AXLE.fore[1], AXLE.fore[2]], [s * 0.045, 0.79, 0.5], 0.028, PAINT);
  if (fork === b) rod(b, "shiny", [0, 0.76, 0.51], [0, 1.1, 0.37], 0.045, PAINT);
  else { rod(fork, "shiny", [0, 0.76, 0.51], [0, 0.93, 0.44], 0.045, PAINT); rod(b, "shiny", [0, 0.92, 0.445], [0, 1.1, 0.37], 0.036, 0xaab2b4); }
  rod(b, "shiny", [0, 1.09, 0.37], [-0.17, 1.13, 0.35], 0.028, DARK); rod(b, "shiny", [0, 1.09, 0.37], [0.17, 1.13, 0.35], 0.028, DARK);
  for (const s of [-1, 1]) { rod(b, "shiny", [s * 0.17, 1.13, 0.35], [s * 0.29, 1.12, 0.22], 0.028, DARK); rod(b, "plain", [s * 0.25, 1.123, 0.265], [s * 0.305, 1.118, 0.2], 0.044, 0x5a3324); }
  ahead.add("shiny", GUARDS[1], PAINT, AXLE.fore);
  lamp.add("shiny", cyl, 0xc8ced0, [0, 1.0, 0.5], [0.12, 0.1, 0.12], [P / 2, 0, 0]).add("glow", ball, 0xffe7a8, [0, 1.0, 0.555], [0.1, 0.1, 0.03]);
  b.add("shiny", ball, 0xe8c04a, [0.11, 1.15, 0.36], [0.085, 0.07, 0.085]);
  // A small round mirror on each side, on a stalk as high as his shoulder.
  for (const s of [-1, 1]) { rod(b, "shiny", [s * 0.19, 1.13, 0.335], [s * (mirrors - 0.02), 1.35, 0.33], 0.016, DARK); b.add("plain", cyl, SKIN, [s * mirrors, 1.41, 0.332], [0.14, 0.022, 0.14], [P / 2 - 0.12, s * -0.12, 0]).add("glow", cyl, 0x7f97a0, [s * (mirrors - 0.001), 1.41, 0.318], [0.118, 0.012, 0.118], [P / 2 - 0.12, s * -0.12, 0]); }
  // Two cranks, one up, one down, each with its pedal.
  c.add("shiny", cyl, 0x9aa2a5, [-0.06, low[1], low[2]], [0.21, 0.018, 0.21], [0, 0, P / 2]);
  for (const s of [-1, 1]) { rod(c, "shiny", [s * 0.09, low[1], low[2]], [s * 0.1, low[1] - s * ARM, low[2]], 0.03, 0x9aa2a5); c.add("plain", box, 0x26282a, [s * 0.16, low[1] - s * ARM, low[2]], [0.11, 0.035, 0.09]); }
  // The rack with its box: as it was built, or the one from the garage: fresh boards, iron at the corners, two straps and a rolled
  // tarpaulin on top.
  for (const s of [-1, 1]) rod(rack, "shiny", [s * 0.055, back[1], back[2]], [s * 0.16, 0.8, -0.72], 0.022, DARK);
  if (!grade) rack.add("wood", box, 0xc9a878, [0, 0.98, -0.72], [0.56, 0.34, 0.5]).add("wood", box, 0xe0c294, [0, 1.17, -0.72], [0.6, 0.05, 0.54]).add("shiny", box, 0x4d565a, [0, 0.98, -0.72], [0.58, 0.06, 0.52]);
  else {
    for (let i = 0; i < 3; i++) f.add("wood", box, i % 2 ? 0xd2a062 : 0xe6ba7c, [0, 0.93 + i * 0.17, -0.84], [0.74, 0.16, 0.72]);
    f.add("wood", box, 0xf0cd90, [0, 1.41, -0.84], [0.8, 0.06, 0.78]);
    for (const x of [-1, 1]) for (const z of [-1, 1]) f.add("shiny", box, 0x4d565a, [x * 0.36, 1.12, -0.84 + z * 0.35], [0.07, 0.56, 0.07]);
    for (const x of [-0.2, 0.2]) f.add("plain", box, 0x5a3324, [x, 1.13, -0.84], [0.06, 0.62, 0.76]).add("shiny", box, 0xd8b45a, [x, 1.3, -0.45], [0.08, 0.07, 0.02]);
    f.add("canvas", cyl, 0x98a484, [0, 1.53, -0.86], [0.2, 0.7, 0.2], [0, 0, P / 2]);
  }
  for (const x of [-1, 1]) rack.add("canvas", box, 0xa8a878, [x * 0.24, 0.58, -0.66], [0.14, 0.36, 0.42]);
  // Two legs under the pedals: on them it stands by itself, and they fold up to the back.
  for (const s of [-1, 1]) rod(stand, "shiny", [s * 0.045, LEGS[1] - 0.01, LEGS[2]], [s * 0.14, 0.015, LEGS[2] - 0.02], 0.023, DARK);
}

// ---------- against its wall ----------
// As it leans there, in one piece: the front wheel turned with its handlebar, the legs folded up. kits: as above, with front for everything
// that turns. on: what it has, see rest() in lean.js, far: how far the wall is from where it is put, grade: 1 with the big box.
export function leaned(draw, on, far) {
  const q = rest(on), all = new Kit(), front = new Kit(), legs = new Kit(), turn = steered(q.turn), fold = new T.Matrix4().makeTranslation(...LEGS).multiply(new T.Matrix4().makeRotationX(UP)).multiply(new T.Matrix4().makeTranslation(...LEGS.map((v) => -v)));
  draw(all, front, legs);
  for (const [k, m] of [[front, turn], [legs, fold]]) for (const [kind, list] of Object.entries(k.parts)) { for (const o of list) o.applyMatrix4(m); (all.parts[kind] ??= []).push(...list); }
  const g = new T.Group(), body = new T.Group();
  if (Object.keys(all.parts).length) body.add(all.mesh());
  g.add(lay(body, q, far));
  return g;
}
export const resting = (grade, far) => leaned((g, front, legs) => bicycle({ frame: g, rear: g, crank: g, bar: front, fore: front, guard: [g, front], stand: legs }, grade), { wheel: 2, bar: 1, seat: 1, carrier: 1, trunk: grade > 0 }, far);

// ---------- taken apart ----------
const joint = (parent, [x, y, z]) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
// A piece that was drawn where it is on the whole thing hangs on its joint.
const hang = (at, mesh, [x, y, z]) => { mesh.position.set(-x, -y, -z); at.add(mesh); };
const metal = (draw) => { const b = new Batch(); b.at(0, 0); draw(b); return unpack(b, [Infinity]); };
// What he sits on, with its handles. seat: where he sits, grips: half as wide as his hands lie, how high, how far in front, pegs:
// the same for his feet while nothing turns under them. bend: how far he leans forward. lamp: where its light comes from.
// kit: what hangs on the motorcycle, see outfit.js.
export function mount(k, grade = 0, kit = {}) {
  const g = new T.Group(), body = joint(g, [0, 0, 0]), at = k === "moto" ? { bar: HEAD, fore: [0, HUB, FORE], rear: [0, HUB, REAR] } : AXLE, bar = joint(body, at.bar), fore = joint(bar, at.fore.map((v, i) => v - at.bar[i])), rear = joint(body, at.rear);
  if (k === "moto") {
    body.add(metal((b) => motorcycle(b, { front: false, rear: false, only: "body", kit })));
    hang(bar, metal((b) => motorcycle(b, { front: false, rear: false, only: "bar", kit })), at.bar);
    for (const w of [fore, rear]) w.add(metal((b) => tyred(b, { studs: !!kit.spikes })));
    return { k, g, body, bar, fore, rear, crank: null, stand: null, wide: 0.33, seat: [0, 0.89, -0.36], grips: [0.36, 1.07, 0.21], pegs: [0.24, 0.26, -0.12], bend: 0.3, lamp: kit.lamp ? [0, 0.9, 0.78] : [0, 0.88, 0.7] };
  }
  const kits = Object.fromEntries(["frame", "bar", "fore", "rear", "crank", "stand"].map((n) => [n, new Kit()])), crank = joint(body, AXLE.crank), stand = joint(body, LEGS);
  bicycle({ ...kits, mirrors: 0.36 }, grade);
  body.add(kits.frame.mesh());
  hang(bar, kits.bar.mesh(), at.bar);
  hang(fore, kits.fore.mesh(), at.fore);
  hang(rear, kits.rear.mesh(), at.rear);
  hang(crank, kits.crank.mesh(), AXLE.crank);
  hang(stand, kits.stand.mesh(), LEGS);
  return { k, g, body, bar, fore, rear, crank, stand, wide: R + 0.04, seat: [0, 1.0, -0.27], grips: [0.27, 1.13, 0.26], pegs: [0.16, 0.3, -0.05], bend: 0.42, lamp: [0, 1.0, 0.6] };
}
// far: metres it has rolled, turn: how far the front wheel stands to the side, pedal: how far he has turned the cranks.
export function moves(m, far, turn, pedal) {
  m.fore.rotation.x = m.rear.rotation.x = far / m.wide;
  m.bar.rotation.y = turn;
  if (m.crank) m.crank.rotation.x = pedal;
  if (m.stand) m.stand.rotation.x = far > 0.05 ? UP : 0;
}

// All the meshes in these parts become as few as there are materials, and every corner goes with its joint: for whoever is in the picture all the time. parts:
// what is taken to pieces, joints: what still moves. at: where the new meshes hang.
export function weld(parts, joints, at) {
  const lots = new Map(), M = new T.Matrix4();
  for (const p of parts) {
    p.updateWorldMatrix(true, true);
    const all = [];
    p.traverse((o) => o.isMesh && !o.isSkinnedMesh && all.push(o));
    for (const o of all) {
      let on = o.parent;
      while (on && !joints.includes(on)) on = on.parent;
      if (!on) continue;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), n = g.attributes.position.count, i = joints.indexOf(on), who = new Uint8Array(n * 4), share = new Float32Array(n * 4);
      g.applyMatrix4(M.copy(on.matrixWorld).invert().multiply(o.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv", "color"].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute("uv", new T.BufferAttribute(new Float32Array(n * 2), 2));
      for (let k = 0; k < n; k++) { who[k * 4] = i; share[k * 4] = 1; }
      g.setAttribute("skinIndex", new T.BufferAttribute(who, 4)); g.setAttribute("skinWeight", new T.BufferAttribute(share, 4));
      (lots.get(o.material) || lots.set(o.material, []).get(o.material)).push(g);
      o.removeFromParent(); if (!o.userData.shared) o.geometry.dispose();
    }
  }
  const bones = new T.Skeleton(joints, joints.map(() => new T.Matrix4()));
  for (const [m, l] of lots) { const q = new T.SkinnedMesh(mergeGeometries(l), m); q.bind(bones, new T.Matrix4()); q.frustumCulled = false; at.add(q); for (const g of l) g.dispose(); }
}

// ---------- how he sits ----------
// Two bones to a point in front of a joint: how far the first one is turned, and the bend between them. way: 1 a knee, -1 an elbow.
function reach(y, z, a, b, way) {
  const D = clamp(hypot(y, z), 0.12, a + b - 0.004), t = atan2(-z, -y), k = acos(clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1)), bend = P - acos(clamp((a * a + b * b - D * D) / (2 * a * b), -1, 1));
  return [t - way * k, way * bend];
}
const THIGH = 0.43, SHIN = 0.46, UPPER = 0.27, LOWER = 0.31;
// r: his bones, m: what he sits on, k: how far he is on it already, from 0 to 1, pedal: as above, o.lean: how far he lies forward
// over the handlebar because he is in a hurry, o.look: where his head turns to, o.over: one leg swings over it. o.stand: how far he stands on the pedals,
// o.tip: how far his trunk leans to the side, o.twist: how far it turns, o.free: the arm that has something else to do, 0 or 1.
export function sit(r, m, k, pedal, { hurry = 0, look = 0, over = 0, sway = 0, stand = 0, tip = 0, twist = 0, free = -1 } = {}) {
  const [, sy, sz] = m.seat, hy = sy + 0.06 + stand * 0.12, fore = stand * 0.12, bend = m.bend + hurry * 0.22 + stand * 0.12, mix = (o, axis, v) => { o[axis] += (v - o[axis]) * k; };
  mix(r.hips.position, "y", hy);
  if (fore || r.hips.position.z) mix(r.hips.position, "z", fore);
  r.legs.forEach((leg, i) => {
    const s = i ? 1 : -1, a = pedal, low = AXLE.crank, foot = m.crank ? [low[1] - s * ARM * cos(a) + 0.045, low[2] - s * ARM * sin(a)] : [m.pegs[1], m.pegs[2]];
    const [u, v] = reach(foot[0] - (hy - 0.03), foot[1] - sz - fore, THIGH, SHIN, 1);
    mix(leg.up.rotation, "x", u);
    mix(leg.low.rotation, "x", v);
    mix(leg.up.rotation, "z", s * (m.crank ? 0.05 : 0.17));
  });
  if (over > 0) { const leg = r.legs[0]; leg.up.rotation.x += (0.5 - leg.up.rotation.x) * over; leg.up.rotation.z -= over * 1.15; leg.low.rotation.x += (0.7 - leg.low.rotation.x) * over; }
  mix(r.torso.rotation, "x", bend);
  mix(r.torso.rotation, "y", sway * 0.12 + twist);
  mix(r.torso.rotation, "z", tip);
  mix(r.head.rotation, "x", -bend * 0.75);
  mix(r.head.rotation, "y", look);
  const [w, gy, gz] = m.grips, t = m.bar.rotation.y;
  // Real arms do not get longer in a bend: he goes with the handlebar.
  if (r.fine) { const far = Math.abs(t) * 0.4; mix(r.torso.rotation, "x", bend + far); mix(r.torso.rotation, "y", sway * 0.12 + twist + t * 0.75); mix(r.head.rotation, "x", -(bend + far) * 0.75); mix(r.head.rotation, "y", look - t * 0.75); }
  r.arms.forEach((arm, i) => {
    if (i === free) return;
    const s = i ? 1 : -1, x = s * w * cos(t) + (gz - m.bar.position.z) * sin(t), z = m.bar.position.z + (gz - m.bar.position.z) * cos(t) - s * w * sin(t), y = gy - (hy + 0.435 * cos(bend)), far = z - (sz + 0.435 * sin(bend)), [u, v] = reach(y, far, UPPER, LOWER, -1);
    mix(arm.up.rotation, "x", u - bend);
    mix(arm.low.rotation, "x", v);
    mix(arm.up.rotation, "z", s * 0.08 + (x - s * 0.212) * 0.9);
    // A real hand closes around the grip, his thumbs point to the middle, see people3d.js.
    if (r.fine) grip(r, i, [x, gy, z - sz], [-s * cos(t), 0, s * sin(t)], k);
  });
  return hy;
}

// ---------- the light of a lamp ----------
// It lies on the ground before whatever it hangs on, with a star at every lamp. wide: how wide it begins and ends, long: how far.
export function beam(wide = [0.9, 3.4], long = 9.5, stars = 3) {
  const q = document.createElement("canvas"), x = q.getContext("2d");
  q.width = q.height = 128;
  for (const [cx, w] of stars > 1 ? [[44, 40], [84, 40], [64, 60]] : [[64, 56], [64, 34]]) { const h = x.createRadialGradient(cx, 118, 4, cx, 60, 74); h.addColorStop(0, "rgba(255,240,200,.5)"); h.addColorStop(0.5, "rgba(255,224,160,.24)"); h.addColorStop(1, "rgba(255,210,140,0)"); x.fillStyle = h; x.fillRect(cx - w, 0, w * 2, 128); }
  const [a, b] = wide, geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute([-a, 0, 0, a, 0, 0, b, 0, long, -b, 0, long], 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setIndex([0, 2, 1, 0, 3, 2]);
  const cone = new T.Mesh(geo, new T.MeshBasicMaterial({ map: new T.CanvasTexture(q), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide }));
  cone.renderOrder = 2;
  cone.userData.shared = true;
  const dot = document.createElement("canvas"), y = dot.getContext("2d");
  dot.width = dot.height = 32;
  const h = y.createRadialGradient(16, 16, 0, 16, 16, 16);
  for (const [p, v] of [[0, "#fff"], [0.3, "#fff0c8b0"], [1, "#ffd08000"]]) h.addColorStop(p, v);
  y.fillStyle = h;
  y.fillRect(0, 0, 32, 32);
  const map = new T.CanvasTexture(dot);
  cone.userData.stars = Array.from({ length: stars }, () => { const m = new T.Sprite(new T.SpriteMaterial({ map, blending: T.AdditiveBlending, depthWrite: false, fog: false })); m.scale.setScalar(0.5); cone.add(m); return m; });
  return cone;
}
