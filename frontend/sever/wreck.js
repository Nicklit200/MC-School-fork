// Pictures of the bicycle's parts, and of what is left of an old bicycle or a cart in the grass. They are drawn with the
// Kit of models.js. k: its basic shapes. What has been taken off is gone from the picture.
import * as T from "three";
import { apart, rand } from "./dice.js";

// Thin bars need no more than six sides.
const P = Math.PI, ROD = new T.CylinderGeometry(0.5, 0.5, 1, 6), RUST = [0x9a5230, 0x7e4028, 0xb06a3c];
// A bar from one point to another, seen through a frame: every point is laid down or turned first.
const pen = (g, k, at = (v) => v) => (a, b, r, hex, kind = "shiny") => {
  const p = at(new T.Vector3(...a)), q = at(new T.Vector3(...b)), d = q.clone().sub(p), l = d.length(), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), "YXZ");
  g.add(kind, ROD, hex, p.add(q).multiplyScalar(0.5).toArray(), [r, l, r], [e.x, e.y, e.z]);
};
// A wheel with thin spokes in the plane of x and y. bent: how far it is out of true.
function wheel(bar, [x, y, z], r, { tyre = 0x2c2f32, rim = 0xc4ced2, spoke = 0xd6dee1, n = 12, thick = 0.035, bent = 0, flat = false } = {}) {
  const N = 22, on = (a, q) => [x + Math.cos(a) * q, y + Math.sin(a) * q, z + Math.sin(a * 2) * bent];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * 2 * P, b = ((i + 1.08) / N) * 2 * P;
    if (!(flat && i > 14 && i < 18)) bar(on(a, r), on(b, r), thick * 2, tyre, "plain");
    bar(on(a, r - thick * 1.25), on(b, r - thick * 1.25), thick * 0.95, rim);
  }
  for (let i = 0; i < n; i++) { const a = (i / n) * 2 * P + 0.13; bar([x, y, z + (i % 2 ? 0.03 : -0.03)], on(a, r - thick * 1.6), 0.013, spoke); }
  bar([x, y, z - 0.055], [x, y, z + 0.055], 0.085, rim);
}
// A chain in the plane of x and y: every link is a pair of plates with a round eye at both ends, wide ones and narrow ones in
// turn, and a bright pin in every joint.
function links(g, k, on, n, { size = 1, dark = 0x87959c, pale = 0xb9c5ca, pin = 0xf4f8f9 } = {}) {
  const flat = [P / 2, 0, 0];
  for (let i = 0; i < n; i++) {
    const [ax, ay, az] = on(i / n), [bx, by, bz] = on(((i + 1) % n) / n), wide = i % 2, out = (wide ? 0.05 : 0.026) * size, hex = wide ? dark : pale, l = Math.hypot(bx - ax, by - ay);
    for (const s of [-1, 1]) {
      g.add("shiny", k.box, hex, [(ax + bx) / 2, (ay + by) / 2, (az + bz) / 2 + s * out], [l, 0.066 * size, 0.02 * size], [0, 0, Math.atan2(by - ay, bx - ax)]);
      for (const [x, y, z] of [[ax, ay, az], [bx, by, bz]]) g.add("shiny", k.cyl, hex, [x, y, z + s * out], [0.118 * size, 0.021 * size, 0.118 * size], flat);
    }
    g.add("shiny", k.cyl, pin, [ax, ay, az], [0.05 * size, 0.17 * size, 0.05 * size], flat);
  }
}
export function part(g, what, k) {
  if (what === "wheel") return void wheel(pen(g, k), [0, 0.46, 0], 0.44, { n: 14, thick: 0.04 });
  // It hangs in a loose loop, the way it is taken off. The eyes stand at even distances, so the joints fit.
  const line = Array.from({ length: 721 }, (_, i) => { const a = (i / 720) * 2 * P; return [Math.cos(a) * 0.5 + Math.cos(2 * a) * 0.07, 0.42 + Math.sin(a) * 0.33 - Math.cos(3 * a) * 0.045, Math.sin(2 * a) * 0.05]; }), way = [0];
  for (let i = 1; i < line.length; i++) way.push(way[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  links(g, k, (t) => line[way.findIndex((v) => v >= t * way.at(-1))], 16, { size: 1.5 });
}
// The first thing he finds: a frame without its wheels, propped up on a stump, in paint one sees from far away. Beside it what is
// left of a wheel, and the grass around it is trodden down.
function bare(g, k, got) {
  g.add("bark", k.cyl, 0xa88a68, [0.1, 0.2, -0.55], [0.56, 0.44, 0.56], [0, 0.4, 0]).add("wood", k.cyl, 0xe8c898, [0.1, 0.425, -0.55], [0.52, 0.02, 0.52]);
  if (!got) {
    // It leans back against the stump, its nose a little higher, so that one sees it from the side.
    const at = (v) => v.multiplyScalar(1.12).applyAxisAngle(new T.Vector3(0, 0, 1), 0.13).applyAxisAngle(new T.Vector3(1, 0, 0), -0.72).add(new T.Vector3(0, -0.2, 0.2)), bar = pen(g, k, at), paint = 0x2fb496, low = [-0.05, 0.42, 0], seat = [-0.23, 0.88, 0], head = [0.46, 0.93, 0], neck = [0.5, 0.77, 0], back = [-0.62, 0.4, 0];
    for (const [a, b, r] of [[low, neck, 0.058], [low, seat, 0.052], [seat, head, 0.052], [neck, head, 0.074]]) bar(a, b, r, paint);
    for (const s of [-1, 1]) { bar([low[0], low[1], s * 0.03], [back[0], back[1], s * 0.065], 0.032, paint); bar([seat[0], seat[1] - 0.03, s * 0.025], [back[0], back[1], s * 0.065], 0.029, paint); bar([0.51, 0.77, s * 0.055], [0.645, 0.4, s * 0.062], 0.034, paint); }
    for (const [a, b, u, r] of [[low, neck, 0.25, 0.06], [seat, head, 0.55, 0.054], [low, seat, 0.7, 0.054]]) { const m = a.map((v, i) => v + (b[i] - v) * u), n = a.map((v, i) => v + (b[i] - v) * (u + 0.07)); bar(m, n, r * 1.05, RUST[0]); }
    bar([low[0], low[1], -0.05], [low[0], low[1], 0.05], 0.085, 0xc4ced2);
    for (const u of [0.2, 0.62]) { const m = low.map((v, i) => v + (neck[i] - v) * u), n = low.map((v, i) => v + (neck[i] - v) * (u + 0.05)); bar(m, n, 0.063, 0xf4e8c4); }
  }
  // An old rim in the grass, out of true, without its spokes.
  const flat = pen(g, k, (v) => new T.Vector3(v.x + 0.95, 0.06 + v.z, v.y + 0.3)), N = 20;
  for (let i = 0; i < N; i++) { const a = (i / N) * 2 * P, b = ((i + 1.1) / N) * 2 * P; if (i > 2) flat([Math.cos(a) * 0.34, Math.sin(a) * 0.3, Math.sin(a * 2) * 0.03], [Math.cos(b) * 0.34, Math.sin(b) * 0.3, Math.sin(b * 2) * 0.03], 0.034, RUST[i % 3]); }
  weeds(g, k, 26, 1.05, 0.34);
}
// Grass has grown through and around it: high tufts at the edge, thinner ones in between.
function weeds(g, k, n, far, high) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + rand() * 0.5, edge = i % 3 > 0, r = far * (edge ? 0.75 + rand() * 0.45 : 0.6 * Math.sqrt(rand())), x = Math.cos(a) * r, z = Math.sin(a) * r * 0.72;
    for (let j = 0; j < (edge ? 6 : 4); j++) g.add("plain", k.blade, [0xb3933f, 0x7c8a3a, 0xcfae57, 0x74702f, 0x8fa050][(i + j) % 5], [x + (rand() - 0.5) * 0.16, 0, z + (rand() - 0.5) * 0.16], [0.085, high * (edge ? 0.7 + rand() * 0.6 : 0.4 + rand() * 0.4), 0.7], [-0.08 - rand() * 0.45, rand() * 6.3, 0]);
  }
}
// ---------- old bicycles ----------
const mid = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
// One of them, seen from its side, the nose to the right. o: R how large its wheels are, half: half the way between the axles,
// high: the saddle, bars: the handlebar, paint, bent: how far its front wheel is out of true, bare: that one has lost its tyre.
function rusty(bar, g, k, put, { R = 0.36, half = 0.6, high = 0.94, bars = 1.06, paint = 0x5d6f58, rim = 0x9a7a62, bent = 0, bare = false, seat = 0x3a2a20, step = false } = {}) {
  const rear = [-half, R, 0], front = [half, R, 0], foot = [-0.08, R + 0.01, 0], top = [-0.24, high - 0.12, 0], head = [half - 0.2, bars - 0.18, 0], neck = [half - 0.16, bars - 0.32, 0];
  const tube = (a, b, r = 0.05, at = 0.55) => { bar(a, b, r, paint); bar(mid(a, b, at), mid(a, b, at + 0.22), r * 1.06, RUST[0]); };
  tube(foot, top); tube(foot, neck, 0.055, 0.3); if (!step) tube(top, head, 0.05, 0.6); else tube(mid(foot, top, 0.5), neck, 0.045, 0.2);
  tube(neck, head, 0.065, 0.2);
  for (const z of [-1, 1]) { bar([rear[0], rear[1], z * 0.05], foot, 0.032, paint); bar([rear[0], rear[1], z * 0.05], top, 0.03, paint); bar([front[0], front[1], z * 0.05], neck, 0.034, paint); }
  bar(top, [-0.28, high, 0], 0.034, RUST[2]);
  g.add("plain", k.ball, seat, put([-0.3, high + 0.03, 0]), [0.28, 0.12, 0.17]);
  bar(head, [half - 0.24, bars, 0], 0.036, RUST[2]);
  bar([half - 0.24, bars, -0.26], [half - 0.24, bars, 0.26], 0.034, RUST[1]); for (const z of [-0.26, 0.26]) bar([half - 0.24, bars, z], [half - 0.35, bars + 0.01, z * 0.95], 0.042, 0x3a2a22, "plain");
  wheel(bar, rear, R, { rim, spoke: 0x8f7a68, bent: 0.02, n: 10, flat: true });
  wheel(bar, front, R, { rim, spoke: 0x9a8878, bent, n: 9, ...(bare ? { tyre: RUST[2], thick: 0.026 } : {}) });
  bar([foot[0], foot[1], 0.03], [foot[0], foot[1], 0.075], 0.2, RUST[2]);
  bar([foot[0], foot[1], 0.085], [foot[0] + 0.12, foot[1] - 0.12, 0.09], 0.03, RUST[1]); g.add("plain", k.box, 0x2a2624, put([foot[0] + 0.13, foot[1] - 0.13, 0.13]), [0.1, 0.05, 0.08]);
  bar([foot[0], foot[1] + 0.09, 0.055], [rear[0], rear[1] + 0.05, 0.055], 0.02, 0x4a3a30); bar([foot[0], foot[1] - 0.09, 0.055], [rear[0], rear[1] - 0.05, 0.055], 0.02, 0x4a3a30);
}
const LOOK = [
  // On its side in the grass, as somebody has let it fall.
  { paint: 0x3f7378, lay: 1.38, up: 0.16, weeds: [44, 1.05, 0.55] },
  // A city bicycle that leans against what is left of a fence. Its front wheel has met something hard.
  {
    paint: 0x7a4a5c, lay: 0.5, up: 0, step: true, bent: 0.085, weeds: [36, 1.05, 0.5],
    more(g, k, bar) {
      for (const x of [-0.75, 0.1, 0.9]) g.add("wood", k.box, 0xb09468, [x, 0.55, -0.52], [0.1, 1.1, 0.1], [0, 0, x * 0.06]);
      for (const [y, a] of [[0.5, 0.02], [0.86, -0.05]]) g.add("wood", k.box, y > 0.6 ? 0x9a8058 : 0xa88c60, [0.05, y, -0.46], [1.95, 0.13, 0.04], [0, 0, a]);
      // A basket of wire before the handlebar.
      for (const y of [0.86, 1.02]) for (const [a, b] of [[[0.42, y, -0.13], [0.66, y, -0.13]], [[0.66, y, -0.13], [0.66, y, 0.13]], [[0.66, y, 0.13], [0.42, y, 0.13]], [[0.42, y, 0.13], [0.42, y, -0.13]]]) bar(a, b, 0.018, RUST[1]);
      for (const [x, z] of [[0.42, -0.13], [0.54, -0.13], [0.66, -0.13], [0.66, 0], [0.66, 0.13], [0.54, 0.13], [0.42, 0.13]]) bar([x, 0.86, z], [x, 1.02, z], 0.013, RUST[1]);
    },
  },
  // A child's one, small and once red, leaning on a stone.
  {
    paint: 0xb0483a, R: 0.24, half: 0.42, high: 0.68, bars: 0.86, seat: 0x7a3a5a, lay: 0.55, up: 0, bare: true, weeds: [32, 0.85, 0.5],
    more(g, k) { g.add("rock", new T.IcosahedronGeometry(0.5, 0), 0x9a968e, [-0.05, 0.16, -0.48], [0.95, 0.72, 0.62], [0.2, 0.7, 0.1]).add("rock", new T.IcosahedronGeometry(0.5, 0), 0x8a867e, [0.5, 0.06, -0.42], [0.42, 0.34, 0.4], [0.5, 0.2, 0.3]); },
  },
  // A tricycle for loads: a box of boards between two wheels in front, one of them has sunk into the ground.
  {
    paint: 0x4a6a4c, half: 0.62, lay: 0.1, up: -0.02, tilt: 0.09, bent: 0.02, weeds: [46, 1.3, 0.55],
    more(g, k, bar, put) {
      for (const z of [-0.42, 0.42]) wheel((a, b, r, hex, kind) => bar(a.map((v, i) => (i === 2 ? v + z : v)), b.map((v, i) => (i === 2 ? v + z : v)), r, hex, kind), [0.62, 0.34, 0], 0.34, { rim: 0x9a7a62, spoke: 0x8f7a68, n: 9 });
      bar([0.62, 0.34, -0.46], [0.62, 0.34, 0.46], 0.05, RUST[1]);
      const at = (p, w, hex) => g.add("wood", k.box, hex, put(p), w, [-0.1, 0, 0.09]);
      at([0.66, 0.47, 0], [0.7, 0.04, 0.66], 0x8d7656);
      for (const z of [-0.33, 0.33]) for (let i = 0; i < 2; i++) at([0.66, 0.56 + i * 0.14, z], [0.72, 0.125, 0.04], [0xa98f6c, 0x9b8160][i]);
      for (const x of [0.31, 1.01]) at([x, 0.62, 0], [0.04, 0.26, 0.66], 0x8d7656);
    },
  },
];
// fill: { look, frame, got, wait }. The side of each is turned to where one looks down from. What he takes off it nobody sees, only the
// frame, the first of all he finds, is gone from its place then.
export const wreck = (g, { look = 0, frame, got, wait } = {}, k, seed = 1) => apart(seed % 2147483646 + 1, () => {
  if (frame) return void bare(g, k, !!got && !wait);
  const q = LOOK[look] || LOOK[0], X = new T.Vector3(1, 0, 0), Z = new T.Vector3(0, 0, 1), at = (v) => v.applyAxisAngle(Z, q.tilt || 0).applyAxisAngle(X, -q.lay).add(new T.Vector3(0, q.up, q.lay > 1 ? 0.42 : q.lay * 0.5)), bar = pen(g, k, at), put = (p) => at(new T.Vector3(...p)).toArray();
  rusty(bar, g, k, put, q);
  // What stands beside it is not turned with it.
  q.more?.(g, k, look === 1 || look === 3 ? bar : pen(g, k), put);
  weeds(g, k, ...q.weeds);
});
