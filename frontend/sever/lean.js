// How his bicycle leans: no stand, it rests against a wall like any bicycle does. With whatever it has by now it finds its own rest: two
// points of it touch the wall, one before and one behind its weight, and what has wheels stands on them. So a saddle, a handlebar or the box
// of boards each change a little how it stands there. The yard and the large picture ask here, so that it is the same bicycle in both of them.
// In the measures of the bicycle: its nose looks along +z, up is y, the wall is on its left side, +x. Where it leans: bay.js.
import * as T from "three";

const P = Math.PI, { sin, cos, max, atan } = Math, DEG = P / 180;
// The handlebar, the fork and the front wheel turn around this line.
export const NECK = [0, 0.765, 0.505], HEAD = [0, 0.93, 0.438];
const REAR = [0, 0.4, -0.62], FORE = [0, 0.4, 0.64], AXIS = new T.Vector3(...HEAD).sub(new T.Vector3(...NECK)).normalize(), ROUND = 0.362, TYRE = 0.0405;
// How far it is tilted, and how far the front wheel looks to the wall: the handlebar comes round with it, until grip and saddle touch the wall
// together. The box behind the saddle is wider than that: with it the wheel stands nearly straight.
export const TILT = 7.5 * DEG, TURN = { plain: 34 * DEG, box: 8 * DEG, bare: 17 * DEG };
// Where its weight is, along the bicycle.
const HEART = -0.07;
// Every wall has a rail at the height of his hips, and that is what it leans on: below it there is a little more room. [from which height on, how
// far it stands out].
export const RAIL = { low: 0.9, high: 1.12, out: 0.055 };

// Turns whatever belongs to the front wheel. In the measures of the bicycle as well.
export const steered = (turn, to = new T.Matrix4()) => to.makeTranslation(...NECK).multiply(new T.Matrix4().makeRotationAxis(AXIS, turn)).multiply(new T.Matrix4().makeTranslation(...NECK.map((v) => -v)));
// The same for a group: everything in it is drawn where it is when the wheel looks straight ahead.
export function steer(g, turn) { g.matrixAutoUpdate = false; steered(turn, g.matrix); g.matrixWorldNeedsUpdate = true; return g; }

// ---------- what can touch the wall ----------
// Along the left side of a tyre, out to its tread.
const tyre = (name, [, y, z]) => Array.from({ length: 96 }, (_, i) => { const a = (Math.floor(i / 4) / 24) * 2 * P, b = ((i % 4) / 3) * (P / 2), r = ROUND + TYRE * cos(b); return [name, TYRE * sin(b), y + sin(a) * r, z + cos(a) * r]; });
const WHEELS = { rear: tyre("rear", REAR), fore: tyre("fore", FORE) };
// on: { wheel: 0 to 2, bar, seat, carrier, trunk }. true: it turns with the front wheel.
const FEEL = (on) => [
  ["frame", 0.022, 0.88, -0.226], ["frame", 0.032, 0.93, 0.438], ["frame", 0.07, 0.4, -0.645], ["frame", 0.072, 0.415, -0.6],
  ...(on.wheel > 0 ? WHEELS.rear : []),
  ...(on.seat ? [[0.099, 1.015, -0.318], [0.096, 1.02, -0.334], [0.093, 1.012, -0.3], [0.078, 1.008, -0.27]].map((q) => ["seat", ...q]) : []),
  ...(on.trunk ? [[0.37, 1.42, -0.46], [0.4, 1.44, -0.46], [0.4, 1.44, -1.22], [0.37, 0.86, -0.49]].map((q) => ["box", ...q]) : on.carrier ? [[0.3, 1.206, -0.46], [0.3, 1.206, -0.98], [0.285, 0.84, -0.47], [0.318, 0.63, -0.62]].map((q) => ["box", ...q]) : []),
];
const FRONT = (on) => [
  ["fork", 0.072, 0.4, 0.655], ["fork", 0.066, 0.75, 0.51],
  ...(on.wheel > 1 ? WHEELS.fore : []),
  ...(on.bar ? [[0.335, 1.118, 0.165], [0.337, 1.118, 0.158], [0.333, 1.116, 0.15], [0.322, 1.09, 0.226]].map((q) => ["grip", ...q]) : []),
];

// ---------- how it rests ----------
const v = new T.Vector3(), m = new T.Matrix4(), n = new T.Vector3();
// The lowest point of a wheel, m: how it stands now.
const lowest = (m, [x, y, z]) => { v.set(x, y, z).applyMatrix4(m); n.set(1, 0, 0).transformDirection(m); return v.y - ROUND * Math.sqrt(max(0, 1 - n.y * n.y)) - TYRE; };
// Returns { tilt, turn, yaw: so far its nose looks away from the wall, pitch: so far down, lift, gap: from the wall to the line on which it
// stands, touch: what touches the wall: [behind, before] }.
const known = new Map();
export function rest(on = { wheel: 2, bar: 1, seat: 1, carrier: 1 }) {
  const key = [on.wheel || 0, !!on.bar, !!on.seat, !!on.carrier, !!on.trunk].join();
  if (known.has(key)) return known.get(key);
  const turn = on.carrier || on.trunk ? TURN.box : on.bar ? TURN.plain : TURN.bare, tilt = TILT, S = steered(turn), at = new T.Matrix4(), e = new T.Euler();
  let pitch = 0, lift = 0;
  // Turned to the side and tilted the front wheel does not reach quite as far down: the nose follows it.
  if (on.wheel > 0) for (let i = 0; i < 4; i++) {
    at.makeRotationFromEuler(e.set(pitch, 0, -tilt, "YXZ"));
    const a = lowest(at, REAR), b = on.wheel > 1 ? lowest(m.multiplyMatrices(at, S), FORE) : a;
    pitch += (b - a) / (FORE[2] - REAR[2]);
    lift = -a;
  }
  at.makeRotationFromEuler(e.set(pitch, 0, -tilt, "YXZ"));
  const all = [...FEEL(on).map((q) => [q[0], v.set(q[1], q[2], q[3]).applyMatrix4(at).clone()]), ...FRONT(on).map((q) => [q[0], v.set(q[1], q[2], q[3]).applyMatrix4(S).applyMatrix4(at).clone()])];
  for (const [, p] of all) if (p.y + lift < RAIL.low - 0.06) p.x -= RAIL.out;
  // Seen from above the wall is a line that lies against all of it: turned until it touches on both sides of the weight.
  const far = (k) => all.reduce((a, q) => (q[1].x - k * q[1].z > a[1].x - k * a[1].z ? q : a));
  let lo = -0.9, hi = 0.9;
  for (let i = 0; i < 40; i++) { const k = (lo + hi) / 2; if (far(k)[1].z > HEART) lo = k; else hi = k; }
  const before = far(lo), behind = far(hi), k = (before[1].x - behind[1].x) / (before[1].z - behind[1].z), yaw = atan(k), out = { tilt, turn, yaw, pitch, lift, gap: (behind[1].x - k * behind[1].z) * cos(yaw), touch: [behind[0], before[0]] };
  known.set(key, out);
  return out;
}
// Stands a group there. g: everything of the bicycle is in it. The wall is the plane x = far of its parent, and its foot runs along z.
// give: so far it is away from the wall just now, as an angle.
export function lay(g, q, far = 0, give = 0) {
  g.rotation.set(q.pitch, -q.yaw, give - q.tilt, "YXZ");
  g.position.set(far - q.gap, q.lift, 0);
  return g;
}
// For the tests: every one of those points as it stands there, and how far from the wall it is, from its rail or from what lies below it.
export function feelers(on) {
  const q = rest(on), g = lay(new T.Object3D(), q), S = steered(q.turn);
  g.updateMatrix();
  return [...FEEL(on).map((p) => [p[0], new T.Vector3(p[1], p[2], p[3]).applyMatrix4(g.matrix)]), ...FRONT(on).map((p) => [p[0], new T.Vector3(p[1], p[2], p[3]).applyMatrix4(S).applyMatrix4(g.matrix)])].map(([name, p]) => ({ name, far: -p.x + (p.y < RAIL.low - 0.06 ? RAIL.out : 0), y: p.y, z: p.z }));
}

// ---------- what it stands on ----------
// Without its wheels the frame stands on a low crate with two bricks on it, just under the pedals. As soon as both wheels are on they are in
// the way: then the crate stands beside it at the wall. [along the bicycle, out from the wall, turned].
export const CRATE = { high: 0.235, brick: 0.0715, under: [-0.05, 0], aside: [1.42, 0.2, 0.34] };
export const propped = (wheels) => wheels < 2;
