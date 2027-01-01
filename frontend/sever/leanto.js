// The first garage he has: a lean-to somebody has knocked together at the corner of the house. Crooked posts, a few boards, rusty sheets of
// which one has a hole, a piece of tarpaulin and an old tyre on top so that the wind does not take all of it away. It costs nothing and is
// there from the first day, until the real one stands. The same drawing stands in the yard and, with fine on, in the large picture in
// which he puts his bicycle together, see rigplace.js. Where it stands: plot.js, which wall that is: wallOf() in bay.js.
import { kit } from "./props.js";

const P = Math.PI, { sin, cos } = Math, { pick, wob } = kit;
const OLD = [0xc8b49a, 0xa89478, 0xb8a288, 0x98866c], ROUND = [0xd8bca0, 0xc4a68a], RUST = [0xd8c0ae, 0xc8a890, 0xe0ccbc];
// How high it is at the wall, and how much lower in front.
export const HIGH = 2.06, FRONT = 1.66;
// The roof at this distance from the wall. All of it is drawn from the line of the wall outwards: x away from it, z along it, to the south.
const over = (x) => HIGH - ((x - 0.2) * (HIGH - FRONT)) / 1.2;

// b: where it is drawn, already at its place. half: how far it reaches to both sides. skin: how far the wall stands before its line. fine: for
// whoever looks from near by.
// A stick that is not quite straight, as it has grown.
const stick = (b, m, hex, pts, r, n = 7) => { for (let i = 1; i < pts.length; i++) b.rod(m, hex, ...pts[i - 1], ...pts[i], r[i - 1] ?? r[0], n, r[i] ?? r[0]); };
// Drawn one by one: in the large picture each of them gives way when it stands between his eye and the bicycle.
// To the south a young birch with its fork left on, and a brace that somebody has added later, of fresh wood.
export function birch(b, { half = 1.14, fine = false } = {}) {
  const n = fine ? 12 : 6, z = half - 0.1;
  stick(b, "bark", 0xe8c8ac, [[1.2, -0.05, z], [1.262, 0.42, z - 0.035], [1.285, 0.84, z - 0.06], [1.24, 1.26, z - 0.02], [1.2, over(1.2) - 0.1, z]], [0.064, 0.055, 0.05, 0.046, 0.042], n);
  b.rod("bark", 0xe0bea2, 1.265, 0.98, z - 0.05, 1.36, over(1.2) + 0.02, z - 0.2, 0.032, n, 0.02).bar("wood", 0xf0d2a4, 1.2, 1.08, z - 0.05, 1.2, over(1.2) - 0.14, z - 0.5, 0.03, 0.07);
  if (!fine) return;
  // Stumps of its branches, and the rope that holds the beam in its fork.
  for (const [y, a, l] of [[0.36, 0.5, 0.05], [0.7, 2.6, 0.07], [1.12, 4.2, 0.05], [1.36, 1.2, 0.04]]) b.rod("bark", 0xd8b494, 1.265, y, z - 0.04, 1.265 + sin(a) * (0.05 + l), y + 0.05, z - 0.04 + cos(a) * (0.05 + l), 0.014, 7, 0.009);
  for (let i = 0; i < 6; i++) b.ring("plain", i % 2 ? 0xc8a878 : 0xa88858, 1.205, over(1.2) - 0.16 + i * 0.019, z, 0.049, 0.009, 0.1 * (i % 2), 0, 0.12 * (i % 3) - 0.1, 16, 5);
}
// To the north a beam from the ruin that is a little too short and stands on a stone.
export function beam(b, { half = 1.14, fine = false } = {}) {
  b.box("rock", 0xb8b0a4, 1.22, -0.03, -half + 0.12, 0.3, 0.13, 0.26, 0, 0.4).bar("wood", OLD[1], 1.25, 0.09, -half + 0.14, 1.185, over(1.2) - 0.1, -half + 0.05, 0.095, 0.105);
  if (fine) for (const [y, o] of [[0.34, 1], [0.9, -1], [1.38, 1]]) b.rod("*metal", 0x7a5a48, 1.27 - y * 0.03, y, -half + 0.14 - y * 0.05 + o * 0.02, 1.325 - y * 0.03, y + 0.012, -half + 0.14 - y * 0.05 + o * 0.03, 0.004, 5);
}
// The beam over them, the one at the wall, and rafters as they came to hand.
export function rafters(b, { half = 1.14, skin = 0.12, fine = false } = {}) {
  const n = fine ? 11 : 6;
  stick(b, "bark", 0xd8b698, [[1.2, over(1.2) - 0.065, -half - 0.1], [1.215, over(1.2) - 0.1, 0], [1.2, over(1.2) - 0.085, half + 0.1]], [0.046, 0.05, 0.04], n);
  b.bar("wood", OLD[0], skin + 0.05, over(0.2) - 0.07, -half - 0.04, skin + 0.05, over(0.2) - 0.045, half, 0.09, 0.1);
  for (const [z, o, m, w] of [[-half + 0.08, 0.05, "bark", 0.036], [-0.38, -0.05, "wood", 0.05], [0.3, 0.07, "bark", 0.034], [half - 0.1, -0.04, "wood", 0.045]]) {
    const a = [skin + 0.02, over(0.14) - 0.02, z], e = [1.56, over(1.56) - 0.03, z + o];
    if (m === "bark") b.rod(m, pick(ROUND), ...a, ...e, w, n, w * 0.8); else b.bar(m, pick(OLD), ...a, ...e, w, w * 1.3);
  }
}
// A sheet of iron with its waves running down the slope, seen from both sides. cut: a hole in it, [x, z, how wide] in the middle of the sheet.
const WAVE = 0.076;
function sheet(b, x0, z0, x1, z1, y, turn, hex, { cut = null, fine = false } = {}) {
  const up = (x, z) => over(x) + y + (z - (z0 + z1) / 2) * turn, both = (pts, k = 1) => { b.face("sheet", hex, pts, 2, 0, k).face("sheet", 0xa88c7a, [...pts].reverse(), 2, 0, 0.62 * k); };
  const quad = (xa, za, xb, zb) => {
    if (!fine) return both([[xa, up(xa, za), zb], [xb, up(xb, za), zb], [xb, up(xb, zb), za], [xa, up(xa, zb), za]]);
    // From near by one sees the waves.
    const n = Math.max(1, Math.round((zb - za) / (WAVE / 2)));
    for (let i = 0; i < n; i++) { const a = za + ((zb - za) * i) / n, e = za + ((zb - za) * (i + 1)) / n, h = (z) => sin((z / WAVE) * 2 * P) * 0.011; both([[xa, up(xa, e) + h(e), e], [xb, up(xb, e) + h(e), e], [xb, up(xb, a) + h(a), a], [xa, up(xa, a) + h(a), a]], 0.9 + 0.1 * cos(((a + e) / 2 / WAVE) * 2 * P)); }
  };
  if (!cut) return quad(x0, z0, x1, z1);
  const [cx, cz, r] = cut, a = cz - r * 0.62, e = cz + r * 0.7;
  quad(x0, z0, x1, a); quad(x0, e, x1, z1); quad(x0, a, cx - r * 0.8, e); quad(cx + r * 0.75, a, x1, e);
  // Its edge is torn and bent down.
  const ring = Array.from({ length: 11 }, (_, i) => { const t = (i / 11) * 2 * P, k = r * (i % 2 ? 0.52 : 0.84); return [cx + cos(t) * k * 0.9, cz + sin(t) * k * 0.72]; }), rim = (t) => { const c = cos(t), s = sin(t), k = Math.min(c > 0 ? (r * 0.75) / c : c < 0 ? (-r * 0.8) / c : 9, s > 0 ? (r * 0.7) / s : s < 0 ? (-r * 0.62) / s : 9); return [cx + c * k, cz + s * k]; };
  ring.forEach((p, i) => { const q = ring[(i + 1) % 11], s = rim((i / 11) * 2 * P), t = rim(((i + 1) / 11) * 2 * P), at = ([x, z], low) => [x, up(x, z) - low, z]; both([at(s, 0), at(t, 0), at(q, 0.03 + (i % 3) * 0.02), at(p, 0.02 + ((i + 1) % 3) * 0.025)].reverse(), 0.8); });
}
// What keeps the rain off, more or less.
export function cover(b, { half = 1.14, fine = false } = {}) {
  sheet(b, 0.13, -half - 0.16, 1.6, -0.3, 0.03, 0.03, RUST[0], { fine });
  sheet(b, 0.16, -0.38, 1.68, 0.44, 0.055, -0.045, RUST[1], { cut: [0.92, 0.04, 0.27], fine });
  // The rest was too little: boards side by side, and where one is missing one sees the sky.
  for (const [i, x] of [0.2, 0.37, 0.54, 0.88, 1.06, 1.25, 1.43].entries()) b.frame(x, over(x) + 0.045 + (i % 2) * 0.012, 0.8 + wob(0.05), 0, wob(0.05), -Math.atan((HIGH - FRONT) / 1.2), () => b.box("wood", OLD[(i * 3) % 4], 0, 0, 0, 0.155, 0.028, 0.92 + (i % 3) * 0.09));
  // An old tyre, two bricks and a stone, so that the wind leaves all of it where it is.
  b.frame(0.62, over(0.62) + 0.13, -0.72, 0, 0, -0.33, () => b.ring("plain", 0x26272a, 0, 0, 0, 0.25, 0.075, 0, 0, 0, fine ? 30 : 16, fine ? 10 : 6));
  b.frame(1.3, over(1.3) + 0.06, -0.52, 0, 0.5, -0.33, () => b.box("brick", 0xd8a890, 0, 0, 0, 0.12, 0.07, 0.25)).frame(1.36, over(1.36) + 0.085, 0.36, 0, -0.3, -0.33, () => b.box("brick", 0xc8937c, 0, 0, 0, 0.12, 0.07, 0.25));
  tarp(b, half, fine);
}
// The tarpaulin lies over the north end and hangs down there beside the wall.
function tarp(b, half, fine) {
  const n = fine ? 9 : 4, m = fine ? 8 : 4, grid = [];
  for (let i = 0; i <= n; i++) { const x = 0.12 + (i / n) * 0.98, row = []; for (let j = 0; j <= m; j++) { const v = j / m, hang = Math.max(0, v - 0.42) / 0.58, long = 0.62 - (i / n) * 0.3; row.push([x + wob(0.012) + hang * 0.03, over(x) + 0.075 + sin(i * 1.9 + j) * 0.008 - hang * long - Math.max(0, sin(v * 3)) * 0.01, -half + 0.34 - Math.min(1, v / 0.42) * 0.56 - sin(i * 2.1 + 0.6) * 0.035 * hang]); } grid.push(row); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]], k = 0.88 + 0.12 * sin(i * 2.3); b.face("canvas", 0xdfe6c0, q, 0, j < m * 0.42 ? 2 : 1, k).face("canvas", 0xa8b08a, [...q].reverse(), 0, j < m * 0.42 ? 2 : 1, k * 0.7); }
}
// A lantern on a nail in the birch. He has found it in the house.
export function lantern(b, half = 1.14, fine = false) {
  const x = 1.3, y = 1.16, z = half - 0.24, n = fine ? 16 : 8;
  b.rod("*metal", 0x4a4038, 1.27, 1.5, half - 0.16, x, 1.49, z, 0.007, 5).ring("*metal", 0x5a4a38, x, y + 0.3, z, 0.062, 0.006, P / 2, 0.5, 0, n, 4);
  b.cyl("*metal", 0x6a4434, x, y, z, 0.082, 0.045, n).cyl("!plain", 0xffc468, x, y + 0.045, z, 0.05, 0.13, n).cyl("*metal", 0x6a4434, x, y + 0.172, z, 0.074, 0.055, n, 0.03).cyl("*metal", 0x4a3a30, x, y + 0.225, z, 0.026, 0.035, n);
  for (let i = 0; i < 4; i++) { const a = (i * P) / 2 + 0.5; b.rod("*metal", 0x6a4434, x + sin(a) * 0.072, y + 0.04, z + cos(a) * 0.072, x + sin(a) * 0.064, y + 0.18, z + cos(a) * 0.064, 0.005, 4); }
  return [x, y + 0.12, z];
}
// What lies about under it: nothing of it is good for anything any more.
export function litter(b, half = 1.14, fine = false) {
  const n = fine ? 18 : 9;
  // At the north end two boards against the wall, a can, a jar; at the post a bucket with a hole.
  b.bar("wood", OLD[2], 0.42, 0.0, -half - 0.06, 0.2, 1.36, -half - 0.12, 0.03, 0.15).bar("wood", OLD[1], 0.5, 0.0, -half - 0.2, 0.23, 1.08, -half - 0.24, 0.028, 0.13);
  b.frame(0.66, 0, -half - 0.16, 0, 0.5, 0, () => b.box("*metal", 0xa8503a, 0, 0, 0, 0.17, 0.4, 0.33).box("*metal", 0x8c4230, 0, 0.4, 0.02, 0.05, 0.05, 0.2).cyl("*metal", 0x6a6258, 0, 0.4, -0.12, 0.03, 0.05, n));
  b.frame(1.36, 0, half + 0.1, 0.05, 0, 0.1, () => b.lathe("*metal", 0xa49a8c, [[0.11, 0], [0.15, 0.25], [0.16, 0.26], [0.138, 0.24], [0.1, 0.05], [0, 0.05]], 0, 0, 0, n).ring("*metal", 0x6a5a4a, 0, 0.16, 0.05, 0.15, 0.005, 0.5, 0, 0, n, 4));
}

// ---------- in the yard ----------
// q: the wall, see wallOf() in bay.js, [x0, z0, x1, z1]: its ground. Only its two posts are in the way.
export function leanto(W, q, [x0, z0, x1, z1]) {
  const b = W.batch, mid = (z0 + z1) / 2, half = (z1 - z0) / 2, here = () => b.at(x0, mid), skin = 0.12;
  // At the old wall nothing stands out for it to lean on: a board is nailed there.
  if (q.skin === "old") here().bar("wood", OLD[3], skin + 0.02, 1.05, -half + 0.05, skin + 0.02, 1.04, half - 0.06, 0.075, 0.13);
  here().shade(1.25, half * 2 - 0.2, 0.34, 0.72, 0).mark("rubble", 0xc8b8a4, 0.95, 0.1, 1.5, 1.7, 1.2, 0.5).mark("leavesB", 0xd8c8a8, 0.55, -half + 0.35, 0.9, 0.9, 0.6, 0.8);
  b.on({ tall: true }, () => { here(); birch(b, { half }); beam(b, { half }); rafters(b, { half, skin }); });
  here();
  litter(b, half);
  const [lx, ly, lz] = lantern(b, half);
  for (const z of [-half + 0.12, half - 0.12]) W.solids.push({ x: x0 + 1.22, z: mid + z, hw: 0.08, hd: 0.08, turn: 0 });
  // It vanishes as soon as he is near: he wants to see what stands under it.
  W.cover("nook", [x0, z0, x1 + 0.25, z1], HIGH + 0.1, (g) => { g.at(x0, mid); cover(g, { half }); }, [x0, z0 - 2, x1 + 2.6, z1 + 2.2]);
  W.lamp(x0 + lx - 0.25, ly + 0.25, mid + lz - 0.35, 0xffb35c, 9, 4.6, 0.12);
}
