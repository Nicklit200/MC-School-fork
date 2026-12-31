// His two hands as he sees them himself, in work gloves, with the sleeves of whatever he wears. And the trick they are made
// with: many rigid things in one drawing, each with a place of its own, and only what moves is written anew. Boards, bricks and
// tiles are drawn the same way, see deeds.js.
import * as T from "three";
import { Batch, MAT } from "./batch.js";

const P = Math.PI, { sin, cos, max, min, abs, hypot, exp } = Math;
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const M = new T.Matrix4(), Q = new T.Quaternion(), S = new T.Vector3(), O = new T.Vector3(), ONE = V(1, 1, 1);

// ---------- many things in one drawing ----------
// draws: one function for each of them, drawn around the origin. put(i, where, turn, size) moves one of them, hide(i) takes it
// away. All of them together are one mesh.
const HIGH = 5;
export class Puppet {
  constructor(draws, { mat = MAT.solid, cast = true, take = true } = {}) {
    const b = new Batch(), from = (this.from = []);
    // Far above the ground nothing leaves out its lower side, see box() in batch.js.
    for (const d of draws) { b.on({ name: "puppet" }, () => { b.at(0, 0, 0, HIGH); from.push(b.squares.get("puppet")?.solid?.v || 0); d(b); }); }
    const q = b.squares.get("puppet").solid, g = q.geometry();
    from.push(q.v);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.array[i * 3 + 1] -= HIGH;
    this.rest = p.array.slice();
    this.lay = g.attributes.normal.array.slice();
    p.setUsage(T.DynamicDrawUsage);
    g.attributes.normal.setUsage(T.DynamicDrawUsage);
    this.n = draws.length;
    this.pose = Array.from({ length: this.n }, () => new T.Matrix4());
    this.off = new Uint8Array(this.n);
    this.mesh = new T.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = cast;
    this.mesh.receiveShadow = take;
  }
  // m: a matrix. The normals only need its turn.
  set(i, m) {
    const g = this.mesh.geometry, pos = g.attributes.position, nor = g.attributes.normal, e = m.elements, R = this.rest, N = this.lay;
    const k = 1 / (hypot(e[0], e[1], e[2]) || 1), l = 1 / (hypot(e[4], e[5], e[6]) || 1), o = 1 / (hypot(e[8], e[9], e[10]) || 1);
    for (let v = this.from[i]; v < this.from[i + 1]; v++) {
      const a = v * 3, x = R[a], y = R[a + 1], z = R[a + 2], c = v * 4, u = N[c], w = N[c + 1], t = N[c + 2];
      pos.array[a] = e[0] * x + e[4] * y + e[8] * z + e[12];
      pos.array[a + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      pos.array[a + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      nor.array[c] = (e[0] * u * k + e[4] * w * l + e[8] * t * o);
      nor.array[c + 1] = (e[1] * u * k + e[5] * w * l + e[9] * t * o);
      nor.array[c + 2] = (e[2] * u * k + e[6] * w * l + e[10] * t * o);
    }
    pos.needsUpdate = nor.needsUpdate = true;
    this.pose[i].copy(m);
    this.off[i] = 0;
  }
  put(i, p, q, s) { this.set(i, M.compose(p, q || Q.identity(), s === undefined ? ONE : typeof s === "number" ? S.setScalar(s) : s)); }
  hide(i) { if (this.off[i]) return; const { array } = this.mesh.geometry.attributes.position; array.fill(-60, this.from[i] * 3, this.from[i + 1] * 3); this.mesh.geometry.attributes.position.needsUpdate = true; this.off[i] = 1; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); }
}

// ---------- one hand ----------
// The right one: its fingers point to -z, its back up, its thumb to -x. The left one is its mirror.
// Every finger: where it begins, how long its three bones are and how thick.
const FINGER = [
  { at: [-0.0355, 0.003, -0.044], l: [0.043, 0.027, 0.02], r: 0.0132 }, { at: [-0.012, 0.0055, -0.048], l: [0.047, 0.03, 0.021], r: 0.0137 },
  { at: [0.0118, 0.004, -0.046], l: [0.044, 0.028, 0.02], r: 0.0132 }, { at: [0.0345, 0, -0.04], l: [0.034, 0.022, 0.018], r: 0.0118 },
];
const THUMB = { at: [-0.034, -0.008, 0.016], l: [0.044, 0.033, 0.024], r: 0.0158 };
// How the fingers stand: bend: how far each joint is closed, fan: how far they are spread, thumb: where its three bones point.
export const POSES = {
  rest: { bend: [[0.45, 0.5, 0.3], [0.5, 0.55, 0.3], [0.55, 0.6, 0.35], [0.6, 0.6, 0.35]], fan: 0.1, thumb: [[-0.62, -0.42, -0.66], [-0.28, -0.5, -0.82], [-0.05, -0.5, -0.86]] },
  // Around a handle.
  fist: { bend: [[1.18, 1.5, 0.72], [1.24, 1.52, 0.74], [1.28, 1.54, 0.76], [1.34, 1.52, 0.78]], fan: 0, thumb: [[-0.42, -0.66, -0.62], [0.3, -0.72, -0.62], [0.78, -0.5, -0.36]] },
  // Around something thin.
  tight: { bend: [[1.36, 1.72, 0.9], [1.4, 1.74, 0.92], [1.44, 1.76, 0.92], [1.5, 1.72, 0.92]], fan: 0, thumb: [[-0.4, -0.68, -0.6], [0.36, -0.74, -0.56], [0.86, -0.42, -0.26]] },
  // Flat against a board.
  flat: { bend: [[0.1, 0.12, 0.08], [0.06, 0.1, 0.06], [0.08, 0.12, 0.08], [0.14, 0.16, 0.1]], fan: 0.2, thumb: [[-0.86, -0.12, -0.5], [-0.72, -0.06, -0.69], [-0.6, -0.02, -0.8]] },
  // From below around an edge, the thumb in front.
  edge: { bend: [[0.85, 0.75, 0.4], [0.88, 0.78, 0.4], [0.9, 0.8, 0.42], [0.95, 0.8, 0.42]], fan: 0.08, thumb: [[-0.62, -0.62, -0.46], [-0.3, -0.94, -0.12], [-0.08, -0.99, 0.02]] },
  // The same around a board: the fingers lie flat behind it.
  board: { bend: [[1.02, 0.42, 0.12], [1.04, 0.42, 0.12], [1.04, 0.44, 0.14], [1.06, 0.44, 0.14]], fan: 0.06, thumb: [[-0.42, -0.7, -0.52], [-0.14, -0.97, -0.16], [-0.02, -0.99, 0.02]] },
  // From above around a brick or a box.
  claw: { bend: [[0.62, 0.95, 0.55], [0.66, 0.98, 0.55], [0.68, 1, 0.55], [0.72, 1, 0.55]], fan: 0.16, thumb: [[-0.6, -0.62, -0.5], [-0.2, -0.88, -0.42], [0.05, -0.95, -0.3]] },
  // Something small between the thumb and the first finger.
  pinch: { bend: [[0.92, 0.95, 0.42], [1.05, 1.1, 0.55], [1.18, 1.25, 0.65], [1.3, 1.3, 0.7]], fan: 0.05, thumb: [[-0.5, -0.62, -0.6], [-0.05, -0.62, -0.78], [0.06, -0.3, -0.95]] },
};
const LEATHER = [0xd09660, 0xb67c48, 0x7c5230], CLOTH = 0x6a7458;
const capsule = (b, m, hex, l, r1, r2, n = 9) => b.lathe(m, hex, [[0, -r1 * 0.92], [r1 * 0.62, -r1 * 0.74], [r1 * 0.94, -r1 * 0.3], [r1, 0], [r2, l], [r2 * 0.93, l + r2 * 0.34], [r2 * 0.62, l + r2 * 0.74], [0, l + r2 * 0.92]], 0, 0, 0, n, -P / 2);
const oval = (x, y, z, w, h, n = 14, e = 2.5) => Array.from({ length: n }, (_, i) => { const a = -(i / n) * 2 * P, c = cos(a), s = sin(a), q = (abs(c) ** e + abs(s) ** e) ** (-1 / e); return [x + c * q * w, y + s * q * h, z]; });
// sleeve: { hex, bare, tile }: what he wears, or his own arm.
function bones({ hex = CLOTH, bare = 0, trim = 0x565f48, tile = "fabric" } = {}) {
  const [skin, dark, seam] = LEATHER, list = [];
  // The palm, seen from the wrist to the knuckles.
  list.push((b) => {
    const rows = [[0.052, 0.029, 0.021, 0, 0], [0.034, 0.036, 0.022, -0.001, 0], [0.012, 0.0435, 0.022, -0.0015, -0.001], [-0.012, 0.0475, 0.0205, -0.001, 0], [-0.034, 0.0485, 0.0175, -0.0005, 0.002], [-0.05, 0.0465, 0.0135, 0, 0.003], [-0.056, 0.0425, 0.0085, 0, 0.003]];
    b.loft("concrete", skin, rows.map(([z, w, h, x, y]) => oval(x, y, z, w, h)), { crease: 0.2 });
    // The ball of the thumb, three seams on the back, the band at the wrist with its button.
    b.ball("concrete", skin, -0.024, -0.009, 0.014, 0.021, 0.017, 0.03, 10, 7);
    for (const x of [-0.024, 0, 0.0235]) b.box("plain", seam, x, 0.0195, -0.012, 0.0022, 0.003, 0.05, -0.05, x * 2, 0);
    b.loft("concrete", dark, [[0.05, 0.0325, 0.0245], [0.062, 0.036, 0.028], [0.08, 0.0395, 0.0315], [0.086, 0.0385, 0.0305]].map(([z, w, h]) => oval(0, 0, z, w, h, 14, 2.3)), { crease: 0.2 });
    b.box("plain", seam, 0, 0.0265, 0.066, 0.05, 0.004, 0.012, -0.16).ball("*metal", 0xc8b070, 0.014, 0.031, 0.066, 0.0045, 0.003, 0.0045, 8, 5);
  });
  for (const f of [...FINGER, THUMB]) for (let j = 0; j < 3; j++) {
    const r1 = f.r * [1, 0.97, 0.92][j], r2 = f.r * [0.97, 0.92, 0.8][j];
    list.push((b) => {
      capsule(b, "concrete", skin, f.l[j], r1, r2);
      // A patch of thicker leather on the tips, a seam across every joint.
      if (j === 2) b.lathe("concrete", dark, [[r1 * 1.05, f.l[2] * 0.35], [r2 * 1.1, f.l[2]], [r2 * 0.98, f.l[2] + r2 * 0.5], [r2 * 0.6, f.l[2] + r2 * 0.86], [0, f.l[2] + r2]], 0, 0, 0, 9, -P / 2);
      else b.box("plain", seam, 0, r1 * 0.94, -f.l[j] * 0.94, r1 * 0.9, 0.0022, 0.0022);
    });
  }
  // The arm: from the wrist at the origin towards +z. It is drawn one metre long and gets its length from where the elbow is.
  list.push((b) => {
    if (bare) {
      b.loft("plain", bare, [[-0.02, 0.025, 0.021], [0.1, 0.027, 0.023], [0.3, 0.037, 0.034], [0.55, 0.046, 0.043], [1, 0.05, 0.048]].map(([z, w, h]) => oval(0, 0, z, w, h, 14, 2.1)), { crease: 0.2 });
      return;
    }
    // Folds: the cloth is a little wider here and there.
    const n = 17, rows = [];
    for (let i = 0; i <= n; i++) { const u = i / n, w = 0.04 + 0.026 * u + 0.0034 * sin(i * 2.3 + 1) + 0.002 * sin(i * 5.1), z = -0.03 + 1.03 * u; rows.push(oval(0.0022 * sin(i * 1.7), 0.002 * cos(i * 2.9), z, w, w * 0.92, 16, 2.2)); }
    b.loft(tile, hex, rows, { crease: 0.1 });
    // Its hem, turned over once.
    b.loft(tile, trim, [[-0.034, 0.0405], [-0.03, 0.0438], [0.012, 0.0446], [0.018, 0.0425]].map(([z, w]) => oval(0, 0, z, w, w * 0.93, 16, 2.2)), { crease: 0.1 });
  });
  return list;
}
const ARM = 16;
const blend = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);

export class Hand {
  // side: 1 for the right, -1 for the left.
  constructor(side, wear) {
    this.side = side;
    this.doll = new Puppet(bones(wear), { cast: true, take: true });
    this.mesh = this.doll.mesh;
    if (side < 0) { const g = this.mesh.geometry.index; for (let i = 0; i < g.count; i += 3) { const a = g.array[i]; g.array[i] = g.array[i + 1]; g.array[i + 1] = a; } }
    // Where it is and where it wants to be. elbow: a point of the world its arm comes from.
    this.p = V(); this.q = new T.Quaternion();
    this.to = { p: V(), q: new T.Quaternion(), pose: POSES.rest };
    this.elbow = V(0.3 * side, 1, 0.4);
    this.now = { bend: POSES.rest.bend.map((v) => [...v]), fan: 0.1, thumb: POSES.rest.thumb.map((v) => [...v]) };
    this.tool = null;
    this.shown = true;
    this.stiff = 14;
  }
  // From a basis: where the fingers point, and where its back looks.
  static turn(fingers, back) {
    const z = V().copy(fingers).negate().normalize(), x = V().crossVectors(back, z).normalize(), y = V().crossVectors(z, x);
    return new T.Quaternion().setFromRotationMatrix(M.makeBasis(x, y, z));
  }
  aim(p, q, pose = "rest") { this.to.p.copy(p); this.to.q.copy(q); this.to.pose = POSES[pose] || pose; return this; }
  // At once, without a way.
  snap() { this.p.copy(this.to.p); this.q.copy(this.to.q); this.mix(1); return this; }
  mix(u) {
    const n = this.now, t = this.to.pose;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) n.bend[i][j] += (t.bend[i][j] - n.bend[i][j]) * u;
    n.fan += (t.fan - n.fan) * u;
    for (let j = 0; j < 3; j++) n.thumb[j] = blend(n.thumb[j], t.thumb[j], u);
  }
  step(dt) {
    const u = 1 - exp(-dt * this.stiff);
    this.p.lerp(this.to.p, u);
    this.q.slerp(this.to.q, u);
    this.mix(1 - exp(-dt * 16));
    this.draw();
  }
  draw() {
    const { doll, side } = this;
    if (!this.shown) { this.mesh.visible = false; return; }
    this.mesh.visible = true;
    // The hand as a frame of the world; the left one is mirrored in x.
    const base = Hand.A.compose(this.p, this.q, S.set(side, 1, 1)), m = Hand.B, f = Hand.C, e = Hand.D;
    doll.set(0, base);
    const n = this.now;
    FINGER.forEach((g, i) => {
      f.makeRotationY((1.5 - i) * n.fan * 0.34).setPosition(g.at[0], g.at[1], g.at[2]);
      m.multiplyMatrices(base, f);
      for (let j = 0; j < 3; j++) {
        m.multiply(e.makeRotationX(-n.bend[i][j]));
        doll.set(1 + i * 3 + j, m);
        m.multiply(e.makeTranslation(0, 0, -g.l[j]));
      }
    });
    // The thumb: its bones point where the pose says.
    const at = V(...THUMB.at);
    for (let j = 0; j < 3; j++) {
      const d = V(...n.thumb[j]).normalize(), z = V().copy(d).negate(), x = V().crossVectors(V(0.3, 1, 0.1), z).normalize(), y = V().crossVectors(z, x);
      f.makeBasis(x, y, z).setPosition(at);
      doll.set(13 + j, m.multiplyMatrices(base, f));
      at.addScaledVector(d, THUMB.l[j]);
    }
    // The arm goes from the wrist to the elbow.
    const w = O.set(0, 0, 0.066).applyMatrix4(base), way = V().copy(this.elbow).sub(w), l = max(0.34, way.length()), z = way.normalize(), y0 = V(0, 1, 0).applyQuaternion(this.q), x = V().crossVectors(y0, z).normalize(), y = V().crossVectors(z, x);
    m.makeBasis(x.multiplyScalar(side), y, z.clone().multiplyScalar(l)).setPosition(w);
    doll.set(ARM, m);
    if (this.tool) { this.tool.position.copy(this.p); this.tool.quaternion.copy(this.q); }
  }
  dispose() { this.doll.dispose(); }
}
Hand.A = new T.Matrix4(); Hand.B = new T.Matrix4(); Hand.C = new T.Matrix4(); Hand.D = new T.Matrix4();

// How a hand lies on something. All of them give [where its middle is, how it is turned]; side: 1 the right hand, -1 the left.
// around: it holds a handle that points along axis (the side of the thumb), its arm comes from the elbow. deep: how far the
// handle lies from the middle of the palm.
export function around(at, axis, elbow, side, deep = 0.034, ahead = 0.03) {
  const a = V().copy(axis).normalize(), z = V().copy(elbow).sub(at);
  z.addScaledVector(a, -z.dot(a)).normalize();
  // The thumb of the right hand is at -x, of the left at +x: then the back of both looks to the outside.
  const x = V().copy(a).multiplyScalar(-side), y = V().crossVectors(z, x).normalize(), q = new T.Quaternion().setFromRotationMatrix(M.makeBasis(x, y, z));
  return [V().copy(at).addScaledVector(y, deep).addScaledVector(z, ahead), q];
}
// against: flat on a surface whose normal is n, fingers towards up.
export const against = (at, n, up, thick = 0.02) => [V().copy(at).addScaledVector(n, thick), Hand.turn(up, n)];
export { ONE };
void min;
