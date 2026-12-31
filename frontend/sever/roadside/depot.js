// The road from the pine forest to the freight depot. It starts between the last pines and ends in a railway yard.
import * as T from "three";
import { U, shape } from "../batch.js";
import { rand } from "../models.js";
import { P, pick, wob } from "./kit.js";

// Everything stands against the light, so all paint is paler here than it looks on the road.
const RED = 0xc8705a, TEAL = 0x7ab0b0, OCHRE = 0xd8a860, GREY = 0xc8d0d4, GREEN = 0x9aa878, BLUE = 0x9cc4dc, SIGNAL = 0xe06a58, WHITE = 0xf0ece0;
const IRON = 0xa4a8a4, STEEL = 0xb8c4c4, RUST = 0xb8a090, CEMENT = 0xc8c4b8, GLASS = 0x8eaab2, BEAM = 0xc8ac8c;

// ---------- the horizon ----------
// Drawn in metres: x to the right, y up from the ground.
const line = (c, w, ...p) => { c.lineWidth = w; c.beginPath(); p.forEach(([x, y]) => c.lineTo(x, y)); c.stroke(); }, poly = (c, ...p) => { c.beginPath(); p.forEach(([x, y]) => c.lineTo(x, y)); c.fill(); };
const metres = (wide, high, draw) => (c, w, h) => { c.save(); c.setTransform(w / wide, 0, 0, -h / high, 0, h * 0.93); draw(c); c.restore(); };
const roof = (c, x, w, h, n = 0) => { poly(c, [x, 0], [x, h], [x + w, h], [x + w, 0]); for (let i = 0; i < n; i++) poly(c, [x + (i * w) / n, h], [x + (i * w) / n, h + w / n / 2.6], [x + ((i + 1) * w) / n, h]); };
const pole = (c, x, h) => { line(c, 0.32, [x, 0], [x, h]); poly(c, [x - 1.5, h], [x - 1.5, h + 0.9], [x + 1.5, h + 0.9], [x + 1.5, h]); };
const lattice = (c, x1, y1, x2, y2, r, n, w = 0.16) => { const l = Math.hypot(x2 - x1, y2 - y1), u = (-(y2 - y1) / l) * r, v = ((x2 - x1) / l) * r, at = (t, s) => [x1 + (x2 - x1) * t + u * s, y1 + (y2 - y1) * t + v * s]; line(c, w * 1.4, at(0, 1), at(1, 1)); line(c, w * 1.4, at(0, -1), at(1, -1)); line(c, w, ...Array.from({ length: n + 1 }, (_, i) => at(i / n, i % 2 ? 1 : -1))); };
// A crane on two legs, and one with a long arm.
const gantry = (c, x, w, h) => { for (const q of [x, x + w]) { line(c, 0.5, [q - 1.3, 0], [q, h]); line(c, 0.5, [q + 1.3, 0], [q, h]); } lattice(c, x - 5, h + 0.7, x + w + 5, h + 0.7, 0.75, 26); const q = x + w * 0.62; line(c, 0.12, [q - 1, h], [q - 1, h - 3]); line(c, 0.12, [q + 1, h], [q + 1, h - 3]); poly(c, [q - 3, h - 3], [q + 3, h - 3], [q + 3, h - 5.4], [q - 3, h - 5.4]); };
const jib = (c, x, h, l, s) => { for (const q of [-2.4, 2.4]) line(c, 0.6, [x + q, 0], [x + q * 0.5, h * 0.3]); poly(c, [x - 2.2, h * 0.3], [x + 2.2, h * 0.3], [x + 1.6, h * 0.46], [x - 1.6, h * 0.46]); lattice(c, x, h * 0.42, x - s * 1.5, h * 0.78, 0.7, 8); lattice(c, x + s * 1.4, h * 0.42, x + s * l, h, 0.55, 20); line(c, 0.12, [x - s * 1.5, h * 0.78], [x + s * l, h]); line(c, 0.12, [x + s * l, h], [x + s * l, h * 0.55]); };
const yard = ({ row }) => [
  row(5, metres(236, 30, (c) => {
    for (const [x, w, h, n] of [[-4, 30, 7, 0], [30, 26, 8.6, 5], [70, 30, 6.4, 0], [134, 24, 7.6, 4], [166, 34, 6.6, 0], [204, 36, 8.4, 6]]) roof(c, x, w, h, n);
    jib(c, 30, 24, 17, 1); jib(c, 84, 19, 12, -1); jib(c, 160, 25, 19, -1); jib(c, 205, 21, 14, 1);
    poly(c, [62, 0], [62.5, 23], [64, 23], [64.5, 0]); poly(c, [178, 0], [178.5, 20], [180, 20], [180.5, 0]);
  })),
  row(9, metres(180, 20, (c) => {
    for (const [x, w, h, n] of [[-3, 24, 5, 5], [34, 14, 4.4, 0], [56, 16, 5.4, 4], [106, 13, 5.2, 0], [122, 26, 5.6, 6], [160, 24, 4.8, 0]]) roof(c, x, w, h, n);
    gantry(c, 28, 17, 9.4); gantry(c, 143, 19, 10.4);
    for (const [x, h] of [[24, 11], [54, 12.6], [75, 10.4], [104, 11.4], [121, 13], [172, 12]]) pole(c, x, h);
  })),
];
// The way back ends in the forest: one row of pines, far away. It stands only where the road leads, the fields beside it stay open.
const wood = ({ pines, row }) => {
  const far = pines(5, 0.3), { width: w, height: h } = far.image, c = far.image.getContext("2d"), g = c.createLinearGradient(0, 0, w, 0);
  for (const [at, k] of [[0.28, 1], [0.4, 0], [0.6, 0], [0.72, 1]]) g.addColorStop(at, `rgba(0,0,0,${k})`);
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  return [far, row(9, () => {})];
};
// fog.js turns the road around for the way back, builds it, and paints the horizon after that.
let back = false;

// ---------- the ground ----------
// Plants, stains, shadows and wire are light, so 64 m of the road make one drawing.
const light = (b, draw, i = Math.floor(-b.Z / 64)) => b.on({ name: "light" + i }, draw), shade = (b, ...o) => light(b, () => b.shade(...o));
// Old concrete slabs in four rows, moved a little against each other. The first of every row has sunk into the mud, a few
// are gone: GONE counts the row and the slab.
const START = [2.4, 0, 1, 4.6], GONE = ["0:3", "3:8", "0:14", "2:27"];
function slabs(b, from, to) {
  const all = [];
  b.at(0, 0).on({ vary: 0.2 }, () => {
    for (let r = 0; r < 4; r++) for (let i = 0, m = from + START[r]; m < to; i++, m += 6.06) {
      const x = -3 + r * 2 + wob(0.05);
      if (GONE.includes(r + ":" + i)) { all.push([x, m + 3, true]); continue; }
      const t = wob(0.012), corner = (u, v) => [x + u * 0.97 + v * t * 2.99, 0.02 + wob(0.01) - (!i && v > 0 ? 0.03 + rand() * 0.06 : 0), v * 2.99 - u * t * 0.97 - m - 3];
      b.face("*concrete", pick([0x948e82, 0x8a847a, 0x9c9486]), [corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)], 0, 2);
      if (i) all.push([x, m + 3]);
    }
  });
  return all;
}
// Mud lies along the line where they come out of the ground, and in patches on the next ones.
function mud(b, from) {
  const tone = () => pick([0xa88868, 0x98785a, 0xb09070]);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) b.at(-3 + r * 2 + wob(2.2), -from - START[r] - 3.4 - rand() * 2).mark("sand", tone(), 0, 0, 0.8 + rand() * 1.2, undefined, rand() * 6, 0.92, 0.028);
  for (let i = 0; i < 20; i++) b.at(wob(8), -from - 6 - rand() ** 2 * 14).mark("sand", tone(), 0, 0, 0.8 + rand() * 1.7, undefined, rand() * 6, 0.86, 0.029);
}
// The rain is over: a slab dries from the middle, moss and grass follow the joints where the water stays.
function wear(b, all, pools) {
  for (const [x, m, gone] of all) {
    b.at(x, -m);
    // A shadow under the slabs around it makes a hole of the place where one is missing.
    if (gone) { for (const s of [-1, 1]) { b.mark("shade", 0x000000, 0, s * 2.84, 2.1, 0.4, 0, 0.6, 0.014); if (s * x < 2) b.mark("shade", 0x000000, s * 0.86, 0, 0.36, 6.4, 0, 0.6, 0.014); } continue; }
    for (const z of [-1.5, 1.5]) if (rand() < 0.72 && !pools.some(([px, pm, r]) => Math.hypot(px - x, (pm - m + z) * 0.6) < r + 0.5)) b.mark("sand", pick([0xbcd3ff, 0xb0c8f4, 0xc8dcff]), wob(0.3), z + wob(0.7), 1.7 + rand(), 2.4 + rand() * 2.6, (rand() < 0.5 ? P : 0) + wob(0.5), 0.94, 0.025);
    if (rand() < 0.45) b.mark(pick(["crackA", "crackB"]), 0x8a8074, 0, wob(3.4), 1.8, 1.9, rand() * 6, 0.7, 0.027);
    if (rand() < 0.45) b.mark("moss", pick([0xa8ac7c, 0x8c9468]), pick([-0.9, 0.9]), wob(5), 0.8 + rand() * 0.6, 1.4 + rand() * 1.4, wob(0.4), 0.6, 0.026);
    for (let i = 0; i < 2; i++) if (rand() < 0.75) b.at(x + pick([-0.98, 0.98]), -m + wob(6)).plant(pick(["grass", "hay", "grass"]), pick([0xa8a878, 0xb0a070, 0xc0b080]), 0, 0, 0.26 + rand() * 0.24, 0.1 + rand() * 0.14, rand() * 3, 2, 0.12);
  }
}
// Rain water that has not run off: the slab stays wet and dark there, and the sun lies on it.
const pool = (b, x, m, r) => b.at(x, -m, wob(0.4)).mark("oil", 0xa89c90, 0, 0, r * 2.5, r * 4.3, 0, 0.42, 0.027);
// Weeds grow in tufts. FULL is where none may come through a floor, a wall or the ballast: from x to x, from metre to metre.
const FULL = [[-10, -7.2, 51, 57], [5.5, 7.7, 57, 63], [-9.2, -5.6, 72.6, 77.2], [5, 7.8, 86.6, 89.4], [-7.6, -4.9, 88, 90], [-9.2, -5.3, 94, 100], [-7.4, -4.4, 103.5, 116.5], [4.6, 7.4, 105.7, 118.7], [6.1, 8.8, 120, 126.6], [12, 14.8, 132, 169], [5.5, 7.7, 164, 170], [-14, -9.4, 86, 240], [9, 30, 192.6, 210]];
function weeds(b, from, to) {
  b.on({ vary: 0.24 }, () => {
    for (let i = 0; i < (to - from) * 1.1; i++) {
      const X = (rand() < 0.5 ? -1 : 1) * (4.2 + rand() ** 1.6 * 9.5), M = from + rand() * (to - from), high = 0.6 + rand() * 0.6, name = pick(["hay", "grass", "hay", "meadow", "wheat"]), tone = pick([0xc8b48c, 0xb0a878, 0xa0a070, 0xd4c49c]);
      for (let j = 0; j < 4; j++) {
        const x = X + wob(1.4), m = M + wob(1.7), h = (0.3 + rand() * 0.42) * high;
        if (Math.abs(x) > 3.95 && !FULL.some(([a, c, e, g]) => x > a && x < c && m > e && m < g)) b.at(x, -m).plant(j ? name : "grass", tone, 0, 0, h * 1.35, h, rand() * 3, 2, 0.35);
      }
      // Gravel and bits of brick lie about in the yard, some of it has been washed over the slabs.
      if (M > 82) { b.at(X * 1.3, -M).mark("sand", pick([0xa8b8d8, 0x98a8c8]), 0, 0, 3 + rand() * 4, undefined, rand() * 6, 0.8, 0.028); if (rand() < 0.4) b.mark("rubble", 0xffffff, wob(2), 0, 1.8 + rand() * 1.6, undefined, rand() * 6, 0.95, 0.032); }
    }
  });
}

// ---------- containers ----------
// A wall of ribbed steel along z that is seen from the side s. The folds are painted darker, because the evening light does not reach them.
function ribs(b, hex, x, z0, z1, y0, y1, s, d = 0.05, step = 0.29) {
  const n = Math.max(2, Math.round((z1 - z0) / step)), q = (z1 - z0) / n;
  for (let i = 0; i < n; i++) {
    const z = z0 + i * q, at = [[x, z], [x, z + q * 0.38], [x - d * s, z + q * 0.52], [x - d * s, z + q * 0.86], [x, z + q]];
    for (let j = 0; j < 4; j++) { const [[xa, za], [xb, zb]] = [at[j], at[j + 1]], pts = [[xa, y0, za], [xb, y0, zb], [xb, y1, zb], [xa, y1, za]]; b.face("metal", hex, s > 0 ? pts.reverse() : pts, 2, 1, [1, 0.72, 0.86, 0.8][j]); }
  }
}
const W = 1.22, H = 2.59;
// A container along z, its doors to +z. see: the sides that can be seen, open: how far the two doors stand open,
// up: somebody walks under it, band: the stripe of its owner, step: wider folds for one that is never seen from nearby.
function container(b, hex, l = 6.06, { see = [1], open, up, band, step } = {}) {
  const e = l / 2, t = rand() * 9, u = rand() * 9, rows = band ? [[hex, 0.14, 0.9], [band, 0.9, 1.7], [hex, 1.7, H - 0.1]] : [[hex, 0.14, H - 0.1]];
  // Every container has its rust somewhere else.
  b.frame(0, -u, -t, 0, 0, 0, () => { for (const s of see) for (const [c, lo, hi] of rows) ribs(b, c, s * (W - 0.03), t - e + 0.1, t + e - 0.1, u + lo, u + hi, s, 0.05, step); });
  // The wall at the end lies a little deeper than its frame, or daylight shows at the corners.
  b.frame(0, -u, -e, 0, P / 2, 0, () => b.frame(0, 0, -t, 0, 0, 0, () => ribs(b, hex, -0.03, t - W + 0.12, t + W - 0.12, u + 0.14, u + H - 0.1, 1, 0.05, step)));
  b.on({ dark: b.dark * 0.86 }, () => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.box("metal", hex, x * (W - 0.07), 0, z * (e - 0.08), 0.15, H, 0.16);
    for (const s of see) b.box("plain", hex, s * (W - 0.045), 0, 0, 0.09, 0.16, l - 0.3).box("plain", hex, s * (W - 0.045), H - 0.12, 0, 0.09, 0.12, l - 0.3);
    for (const z of [-1, 1]) b.box("metal", hex, 0, 0, z * (e - 0.07), W * 2 - 0.3, 0.16, 0.12).box("metal", hex, 0, H - 0.12, z * (e - 0.07), W * 2 - 0.3, 0.12, 0.12);
  });
  // An open door may lie flat against the side wall.
  for (const s of [-1, 1]) b.frame(s * (open?.[(s + 1) / 2] > 3 ? W + 0.12 : W - 0.1), 0.16, e - 0.02, 0, s * (open ? open[(s + 1) / 2] : 0), 0, () => {
    b.box("metal", hex, -s * 0.56, 0, 0, 1.12, H - 0.29, 0.05);
    for (const x of [0.3, 0.8]) b.box("*metal", 0xc8ccc8, -s * x, -0.06, 0.06, 0.04, H - 0.18, 0.04).box("*metal", 0xb0b4b0, -s * x + 0.09, 0.86 + x * 0.2, 0.07, 0.26, 0.05, 0.03);
    if (open) for (const y of [0.3, 1.1, 1.9]) b.box("metal", hex, -s * 0.02, y, 0.03, 0.12, 0.12, 0.05);
  });
  // The floor from below. It has no light but that of the wet ground, so it is painted paler.
  b.face("metal", hex, [[-W, 0.1, -e], [W, 0.1, -e], [W, 0.1, e], [-W, 0.1, e]], 0, 2, 1.7);
  if (up) for (let i = 1; i < l / 0.6; i++) b.box("metal", hex, 0, 0.02, i * 0.6 - e, W * 2 - 0.1, 0.1, 0.09);
  if (open) den(b, e);
}
// Somebody has lived in the open one. A lantern still burns near the door, so the walls are warm.
function den(b, e) {
  const z = e - 4.4, x = W - 0.08, warm = 0xffbc78, wall = (k, ...p) => b.face("sheet", warm, p, 2, 1, k), lid = (y) => b.cyl("*metal", 0xc0a888, -0.66, y, e - 0.95, 0.09, 0.05, 8);
  b.face("wood", 0xffcc98, [[-W, 0.17, e - 0.1], [W, 0.17, e - 0.1], [W, 0.17, z], [-W, 0.17, z]], 0, 2).face("sheet", warm, [[-W, 0.16, z], [W, 0.16, z], [W, H, z], [-W, H, z]], 0, 1, 0.7).face("metal", warm, [[-W, H - 0.08, z], [W, H - 0.08, z], [W, H - 0.08, e], [-W, H - 0.08, e]], 0, 2, 0.5);
  wall(1, [-x, H, z], [-x, H, e - 0.1], [-x, 0.16, e - 0.1], [-x, 0.16, z]); wall(0.8, [x, 0.16, z], [x, 0.16, e - 0.1], [x, H, e - 0.1], [x, H, z]);
  b.box("plank", 0xf0c898, -0.66, 0.17, e - 0.95, 0.66, 0.6, 0.66).box("plank", 0xe0b888, 0.1, 0.17, e - 1.6, 0.5, 0.42, 0.5, 0, 0.4); lid(0.77); lid(0.99); b.cyl("!plain", 0xffb050, -0.66, 0.82, e - 0.95, 0.07, 0.17, 8);
  b.soft("fabric", 0xe8dcc8, -0.6, 0.17, e - 2.6, 0.9, 0.2, 1.9, 0.07).soft("plaid", 0xf0d8c0, -0.58, 0.34, e - 2.3, 0.86, 0.1, 1.2, 0.04).soft("fabric", 0xf4f0e4, -0.6, 0.36, e - 3.3, 0.56, 0.13, 0.32, 0.05);
}

// ---------- the timber truck ----------
const tyre = (b, x, y, z, r, w, hex) => b.lathe("plain", 0x44474a, [[r * 0.5, -w / 2], [r * 0.92, -w / 2], [r, -w * 0.3], [r, w * 0.3], [r * 0.92, w / 2], [r * 0.5, w / 2]], x, y, z, 12, 0, 0, P / 2).lathe("*metal", hex, [[0, -w * 0.3], [r * 0.54, -w * 0.42], [r * 0.54, w * 0.42], [0, w * 0.3]], x, y, z, 9, 0, 0, P / 2);
const disc = (b, m, hex, x, y, z, r, s = 1, n = 8) => b.face(m, hex, Array.from({ length: n }, (_, i) => { const a = (s * i * 6.283) / n; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; }));
// A log along z with fresh wood at both cuts. Some have lost their bark.
function log(b, x, y, z, l, r) {
  const [m, c] = pick([["bark", 0xffdcc0], ["bark", 0xf0c8a4], ["wood", 0xe0b48c]]);
  b.lathe(m, c, [[r, -l / 2], [r * 0.92, l / 2]], x, y, z, 8, P / 2);
  for (const s of [-1, 1]) { const q = s > 0 ? r * 0.92 : r, e = z + (s * l) / 2; disc(b, "bark", 0xc8a080, x, y, e, q, s); disc(b, "grain", pick([0xf4dcb0, 0xe8cc9c, 0xfae4bc]), x, y, e + s * 0.006, q * 0.88, s); disc(b, "grain", 0xd09c68, x, y, e + s * 0.012, q * 0.4, s, 6); }
}
// Bonnet, grille, wings, lamps and the cab. Its door on the side of the road stands open.
function cab(b) {
  const paint = 0xf0a468, pale = 0xe8e4dc, ring = (z, w, y) => [[w, 1, z], [w, y - 0.14, z], [w - 0.13, y, z], [0.13 - w, y, z], [-w, y - 0.14, z], [-w, 1, z]], arc = [[-6.9, 0.86], [-6.6, 1.24], [-6.3, 1.36], [-5.38, 1.36], [-5.16, 1.04], [-4.98, 0.64]];
  b.soft("*metal", pale, 0, 0.62, -7.08, 2.3, 0.3, 0.2, 0.05).box("*metal", IRON, 0, 0.7, -6.96, 1.9, 0.16, 0.2);
  b.loft("metal", paint, [ring(-6.98, 0.52, 1.72), ring(-6.86, 0.56, 1.78), ring(-5.3, 0.66, 1.9)], { crease: 0.8 }).box("*metal", 0xc8ccc8, 0, 1.04, -7, 0.9, 0.62, 0.04);
  for (let i = 0; i < 6; i++) b.box("plain", 0x5a5c58, -0.35 + i * 0.14, 1.08, -7.02, 0.07, 0.54, 0.03);
  for (const s of [-1, 1]) {
    // The wing runs down to the step under the door.
    for (let i = 0; i < 5; i++) { const [[z1, y1], [z2, y2]] = [arc[i], arc[i + 1]]; b.bar("metal", paint, s * 0.93, y1, z1, s * 0.93, y2, z2, 0.72, 0.05); }
    b.cyl("*metal", pale, s * 0.86, 1.2, -6.86, 0.15, 0.16, 10, 0.15, P / 2).cyl("!plain", 0xb8b4a0, s * 0.86, 1.2, -6.95, 0.12, 0.02, 10, 0.12, P / 2);
    b.box("*metal", IRON, s * 0.98, 0.61, -4.5, 0.62, 0.05, 0.98).bar("*metal", IRON, s * 1.1, 0.62, -4.08, s * 0.42, 0.88, -4.08, 0.06).rod("*metal", IRON, s * 1.1, 2.1, -5.2, s * 1.42, 2.2, -5.4, 0.018, 4).box("*metal", IRON, s * 1.42, 2.02, -5.42, 0.18, 0.36, 0.04);
    tyre(b, s * 1, 0.58, -5.75, 0.58, 0.36, paint);
  }
  const low = [[1.05, -3.76], [1.05, -5.26], [-1.05, -5.26], [-1.05, -3.76]], top = [[0.98, -3.84], [0.98, -5.06], [-0.98, -5.06], [-0.98, -3.84]];
  b.box("metal", paint, 0, 0.98, -4.52, 2.2, 0.92, 1.6).loft("*plain", GLASS, [low.map(([x, z]) => [x, 1.9, z]), top.map(([x, z]) => [x, 2.62, z])], { caps: false, crease: 0.99 });
  low.forEach(([x, z], i) => b.bar("metal", paint, x, 1.88, z, top[i][0], 2.64, top[i][1], 0.12, 0.12));
  b.bar("metal", paint, 0, 1.88, -5.28, 0, 2.64, -5.07, 0.07, 0.07).box("metal", paint, 0, 1.86, -3.78, 2.14, 0.8, 0.05).box("*plain", GLASS, 0, 2.06, -3.74, 1, 0.42, 0.03).soft("metal", paint, 0, 2.6, -4.46, 2.14, 0.16, 1.46, 0.07).box("metal", paint, 0, 2.6, -5.26, 1.9, 0.05, 0.26, 0.2);
  b.box("plain", 0x5c5046, -1.102, 1.06, -4.6, 0.01, 1.5, 0.94).soft("fabric", 0x9a7a5c, -1, 1.34, -4.3, 0.3, 0.2, 0.44, 0.05).soft("fabric", 0x9a7a5c, -1, 1.5, -4.12, 0.3, 0.6, 0.14, 0.05);
  b.frame(-1.12, 1, -5.12, 0, -0.95, 0, () => { b.box("metal", paint, 0, 0, 0.48, 0.06, 0.86, 0.96).box("*plain", GLASS, 0, 0.92, 0.5, 0.03, 0.58, 0.78).box("metal", paint, 0, 0.86, 0.93, 0.06, 0.66, 0.07).box("*metal", pale, -0.04, 0.6, 0.8, 0.03, 0.05, 0.16); for (const y of [0.86, 1.48]) b.box("metal", paint, 0, y, 0.48, 0.06, 0.07, 0.96); });
  b.cyl("*metal", pale, -0.98, 0.42, -3.3, 0.28, 0.9, 12, 0.28, P / 2).rod("*metal", IRON, 0.95, 1, -3.56, 0.95, 3.05, -3.56, 0.06, 7);
}
// It was on its way to the depot: the cab looks to the far end, the cut logs to whoever comes from the forest.
function timber(b) {
  shade(b, 2.6, 14, 0.5);
  b.frame(0, 0, 0, 0, 0, 0.02, () => {
    cab(b);
    b.box("*metal", IRON, 0, 0.84, 1.5, 0.18, 0.18, 3.8); for (const s of [-1, 1]) b.box("*metal", IRON, s * 0.42, 0.82, -3.6, 0.12, 0.24, 6.8);
    // A guard keeps the logs away from the cab.
    for (let i = 0; i < 7; i++) b.box("*metal", IRON, -1.08 + i * 0.36, 1.06, -3.2, 0.07, 2, 0.07); for (const y of [1.06, 2, 3]) b.box("*metal", IRON, 0, y, -3.2, 2.26, 0.09, 0.09);
    // Two beams with stakes carry the load, the hind one runs on wheels of its own.
    for (const z of [-1.7, 4.65]) {
      b.box("*metal", 0xb0704c, 0, 1.24, z, 2.6, 0.26, 0.32).box("*metal", IRON, 0, 0.98, z, 1, 0.3, 1.1);
      for (const s of [-1, 1]) b.bar("*metal", 0xb0704c, s * 1.24, 1.4, z, s * 1.28, 3.2, z, 0.12);
      for (const d of [-0.66, 0.66]) { tyre(b, -0.98, 0.56, z + d, 0.56, 0.5, 0xf0a468); b.cyl("plain", 0x585e62, 0.98, 0.31, z + d, 0.56, 0.5, 12, 0.56, 0, 0, P / 2).rod("*metal", IRON, -0.8, 0.56, z + d, 0.8, 0.56, z + d, 0.08, 6); }
    }
    [6, 5, 6, 5, 3].forEach((n, j) => { for (let i = 0; i < n; i++) log(b, (i - (n - 1) / 2) * 0.385 + wob(0.03), 1.7 + j * 0.325 + wob(0.03), j === 2 && i === 1 ? 2.3 : 1.85 + wob(0.6), 9.2, 0.17 + rand() * 0.025); });
    // A red rag at the end of the longest log, as the law wants it.
    b.face("!canvas", 0x9a2c1c, [[-0.76, 2.38, 6.92], [-0.74, 1.98, 6.95], [-0.56, 2.05, 6.93], [-0.42, 1.94, 6.96], [-0.4, 2.4, 6.92]]);
    const strap = [[-1.24, 1.6], [-1.2, 2.5], [-0.84, 3.1], [0, 3.24], [0.84, 3.1], [1.2, 2.5]]; for (const z of [0.6, 3]) for (let i = 0; i < 5; i++) b.rod("*metal", IRON, ...strap[i], z, ...strap[i + 1], z, 0.025, 4);
  });
}
// A few logs on the ground, u and y count in radii.
const heap = (b, l, r, list) => { shade(b, 1.6, l, 0.5); for (const [u, y] of list) log(b, u * r, y * r, wob(0.5), l, r * (0.94 + rand() * 0.12)); };
// Somebody has cut the forest here: a stump and pale sawdust around it.
function stump(b, r = 0.3) {
  const h = 0.3 + rand() * 0.2;
  light(b, () => b.mark("sand", 0xffe8b8, 0, 0, r * 5, r * 5, rand() * 6, 0.8, 0.016).shade(r * 2, r * 2, 0.5));
  b.lathe("bark", 0xf0ccb0, [[r * 1.35, 0], [r * 1.02, 0.14], [r, h]], 0, 0, 0, 10).cyl("grain", 0xf4dcb0, 0, h - 0.02, 0, r * 0.92, 0.03, 10).cyl("grain", 0xd8a870, 0, h - 0.01, 0, r * 0.42, 0.03, 7);
}
// The hut of the men who cut the trees, on wheels.
function hut(b) {
  const wall = 0xd0e8d8, w = 2.3, l = 5.4, y0 = 0.62, y1 = 2.6, arch = [[w / 2 + 0.12, y1 - 0.04], [0.8, y1 + 0.26], [0, y1 + 0.36], [-0.8, y1 + 0.26], [-w / 2 - 0.12, y1 - 0.04]];
  shade(b, 2.5, 5.4, 0.55);
  b.box("plank", wall, 0, y0, 0, w, y1 - y0, l).box("*metal", RUST, 0, y0 - 0.16, 0, 1.5, 0.16, l + 0.6).bar("*metal", RUST, 0, y0 - 0.1, l / 2, 0, 0.05, l / 2 + 1.5, 0.1).loft("metal", 0xc8b8a8, [-l / 2 - 0.12, l / 2 + 0.12].map((z) => arch.map(([x, y]) => [x, y, z])), { closed: false, caps: false });
  for (const s of [-1, 1]) { b.face("plank", wall, (s > 0 ? [...arch] : [...arch].reverse()).map(([x, y]) => [x, y, (s * l) / 2])); tyre(b, w / 2 - 0.16, 0.38, s * 1.7, 0.38, 0.2, RUST); }
  for (const [x, z, t] of [[w / 2, 1.3, P / 2], [w / 2, -0.4, P / 2], [0, l / 2, 0]]) b.frame(x, 0, z, 0, t, 0, () => { b.box("*plain", GLASS, 0, 1.4, 0.01, 0.8, 0.7, 0.02).box("grain", WHITE, 0, 1.36, 0.03, 0.06, 0.76, 0.04); for (const y of [1.32, 2.1]) b.box("grain", WHITE, 0, y, 0.03, 0.96, 0.08, 0.07); });
  b.box("grain", 0xc8a078, w / 2 + 0.02, y0 + 0.02, -1.9, 0.05, 1.8, 0.8); for (let i = 0; i < 3; i++) b.box("wood", BEAM, w / 2 + 0.2 + i * 0.26, 0.44 - i * 0.18, -1.9, 0.28, 0.05, 0.8);
  for (const s of [-0.38, 0.38]) b.bar("wood", BEAM, w / 2 + 0.02, 0.52, s - 1.9, w / 2 + 0.84, 0, s - 1.9, 0.05, 0.14);
  b.rod("*metal", IRON, -0.5, y1, -1.2, -0.5, 3.7, -1.2, 0.07, 6).cyl("*metal", IRON, -0.5, 3.67, -1.2, 0.14, 0.1, 8, 0.02);
}
// Poles with two wires lead the eye along the road, the last wire goes to the guardhouse.
const cable = (b, p, q, sag, n = 6) => { const at = (t) => [0, 1, 2].map((i) => p[i] + (q[i] - p[i]) * t - (i === 1 ? Math.sin(t * P) * sag : 0)); for (let i = 0; i < n; i++) b.rod("plain", 0x8a9498, ...at(i / n), ...at((i + 1) / n), 0.018, 3); };
function wires(b, x, list) {
  list.forEach((m, i) => {
    b.at(x, -m); shade(b, 0.5, 0.5, 0.5);
    b.rod("concrete", 0xe0dcd0, 0, 0, 0, 0, 7.1, 0, 0.17, 7, 0.11).box("*metal", IRON, 0, 6.6, 0, 1.5, 0.09, 0.09);
    for (const s of [-0.64, 0.64]) { b.lathe("*plain", 0xe8f0e8, [[0.05, 0], [0.07, 0.07], [0.03, 0.16], [0, 0.17]], s, 6.69, 0, 7); if (i) cable(b, [s, 6.8, m - list[i - 1]], [s, 6.8, 0], 0.7); }
  });
}

// A crow that waits on a wire or on a wall. It is grey, black ones look like holes in the fog.
const crow = (b, x, y, m, turn) => b.at(x, -m, turn, y).frame(0, 0.11, 0, -0.75, 0, 0, () => b.ball("plain", 0x50565c, 0, 0, 0, 0.065, 0.07, 0.13, 6, 4).box("plain", 0x444a50, 0, -0.03, -0.18, 0.06, 0.02, 0.16)).ball("plain", 0x444a50, 0, 0.24, 0.1, 0.045, 0.045, 0.055, 5, 3).box("plain", 0x6a6458, 0, 0.225, 0.17, 0.02, 0.02, 0.07);

// ---------- the checkpoint ----------
// A concrete panel with the pyramids that every fence of this kind has. The light on them is painted. Far away it may be plain.
function panel(b, x, { lean = 0, plain } = {}) {
  b.frame(x, lean > 1 ? 0.14 : 0, 0, lean, 0, 0, () => {
    b.box("concrete", 0xe0dcd0, 0, 0.04, 0, 3.94, 2.46, 0.12);
    if (!plain) for (const s of [-1, 1]) for (let j = 0; j < 5; j++) for (let i = 0; i < 5 - (j % 2); i++) {
      const x = (i - (4 - (j % 2)) / 2) * 0.74, y = 0.53 + j * 0.37, z = s * 0.062, top = [x, y, s * 0.16], ring = [[x + 0.35, y, z], [x, y + 0.35, z], [x - 0.35, y, z], [x, y - 0.35, z]];
      for (let q = 0; q < 4; q++) { const p = [ring[q], ring[(q + 1) % 4], top]; b.face("concrete", 0xe0dcd0, s > 0 ? p : [p[1], p[0], p[2]], 0, 1, [1.04, 1.12, 0.84, 0.74][q]); }
    }
    light(b, () => { for (const u of [-1, 1]) b.card("wire", 0xffffff, u, 2.46, 0, 2, 0.4, 0, { up: 1 }); });
  });
  b.box("concrete", CEMENT, x + 1.98, 0, 0, 0.5, 0.36, 0.8);
}
// A steel sign on a post. The back is steel all over, so nobody reads it from behind.
function notice(b, art, w) {
  const h = w / shape(art);
  shade(b, 0.2, 0.2, 0.5);
  b.rod("*metal", IRON, 0, 0, 0, 0, 2.3, 0, 0.035, 7).box("*metal", STEEL, 0, 1.73, 0.045, w + 0.04, h + 0.04, 0.02); light(b, () => b.sign(art, 0, 1.75, 0.062, w));
}
// The guardhouse. Its door to the road stands ajar, a lamp still burns inside.
function guardhouse(b) {
  shade(b, 3, 3.4, 0.6);
  b.box("concrete", CEMENT, 0, 0, 0, 3.1, 0.2, 3.7).box("plaster", 0xf8ecd0, 0, 0.2, 0, 2.8, 2.5, 3.4).box("*plain", SIGNAL, 0, 0.2, 0, 2.83, 0.5, 3.43).box("concrete", CEMENT, 0, 2.7, 0, 3.5, 0.18, 4.1).box("*metal", SIGNAL, 0, 2.78, 0, 3.54, 0.16, 4.14);
  for (const [x, z, t, w, lit] of [[0, 1.7, 0, 1.7, 1], [1.4, 0.75, P / 2, 1.3, 1], [0, -1.7, P, 1.5, 0]]) b.frame(x, 0, z, 0, t, 0, () => {
    b.box(lit ? "!plain" : "*plain", lit ? 0xb07430 : GLASS, 0, 1.16, 0.01, w, 0.96, 0.02).box("grain", WHITE, 0, 1.08, 0.03, w + 0.16, 0.08, 0.16).box("grain", WHITE, 0, 2.1, 0.02, w + 0.12, 0.08, 0.06);
    for (const q of [-0.5, -0.12, 0.5]) b.box("grain", WHITE, q * w, 1.12, 0.02, 0.07, 1, 0.05);
    // A curtain, and the things on the window sill against the light.
    if (lit) b.box("!drape", 0xb06838, -0.33 * w, 1.16, 0.022, 0.3 * w, 0.94, 0.01).box("plain", 0x6a4c34, 0.2 * w, 1.16, 0.024, 0.16, 0.2, 0.01).box("plain", 0x6a4c34, 0.36 * w, 1.16, 0.024, 0.09, 0.34, 0.01);
  });
  b.box("!plain", 0x6a3c18, 1.402, 0.2, -1, 0.01, 2.04, 0.86).box("plain", 0x6a4c34, 1.404, 0.2, -1.1, 0.01, 0.86, 0.5).box("plain", 0x6a4c34, 1.404, 1.06, -1.28, 0.01, 0.5, 0.12).frame(1.42, 0.2, -1.42, 0, 0.5, 0, () => b.box("plank", 0x9ab0a8, 0, 0, 0.42, 0.05, 2, 0.84).box("*metal", 0xc8ccc8, 0.04, 0.95, 0.72, 0.04, 0.05, 0.14)).box("concrete", 0xb8b4a8, 1.85, 0, -1, 0.8, 0.12, 1.1);
  b.rod("*metal", IRON, -0.8, 2.8, -0.9, -0.8, 4, -0.9, 0.09, 7).cyl("*metal", IRON, -0.8, 3.97, -0.9, 0.17, 0.12, 8, 0.02);
  b.rod("*metal", IRON, 1.5, 2.9, 1.8, 1.5, 3.3, 1.8, 0.03, 5).cyl("!plain", 0xc03a1c, 1.5, 3.28, 1.8, 0.1, 0.2, 8, 0.08);
}
// The bar points to the sky, over the road it is higher than any truck.
function gatebar(b) {
  const disk = (hex, r, z) => b.cyl("*plain", hex, 3.3, -0.04, z, r, 0.05, 14, r, P / 2);
  shade(b, 0.8, 0.8, 0.5);
  b.box("concrete", CEMENT, 0, 0, 0, 0.7, 0.24, 0.8).box("*metal", 0xf0c468, 0, 0.24, 0, 0.3, 0.98, 0.36).frame(0, 1.12, 0.24, 0, 0, 1.16, () => {
    for (let i = 0; i < 15; i++) b.box("*plain", i % 2 ? WHITE : SIGNAL, 0.44 + i * 0.48, -0.07, 0, 0.48, 0.14 - i * 0.003, 0.09);
    b.box("*metal", IRON, -0.5, -0.06, 0, 1.4, 0.12, 0.06).box("concrete", 0xb0aca0, -0.95, -0.24, 0, 0.5, 0.46, 0.34); disk(WHITE, 0.36, 0); disk(SIGNAL, 0.29, 0.02); disk(SIGNAL, 0.29, -0.02);
  });
  // The fork on the other side where the bar used to lie.
  b.box("concrete", CEMENT, 10.05, 0, -0.2, 0.5, 0.2, 0.5).box("*metal", 0xf0c468, 10.05, 0.2, -0.2, 0.14, 0.76, 0.14).box("*metal", 0xf0c468, 10.05, 0.96, -0.2, 0.2, 0.05, 0.36); for (const s of [-1, 1]) b.box("*metal", 0xf0c468, 10.05, 1, s * 0.16 - 0.2, 0.2, 0.17, 0.04);
}

// ---------- the crane ----------
const YELLOW = 0xf4cc78;
// It spans the whole road on two legs. A container still hangs on its ropes.
function crane(b) {
  const L = -7.6, R = 8.8, top = 8.7, bar = (w, ...p) => b.bar("metal", YELLOW, ...p, w);
  for (const [x, s] of [[L, 1], [R, -1]]) {
    shade(b, 1.2, 7.4, 0.5, x);
    for (const z of [-1, 1]) {
      b.box("metal", YELLOW, x, 0.42, z * 3, 0.5, 0.5, 1.5); for (const q of [-0.45, 0.45]) b.cyl("metal", 0xb0a094, x, 0.28, z * 3 + q, 0.24, 0.2, 10, 0.24, 0, 0, P / 2);
      bar(0.34, x, 0.9, z * 2.9, x, top + 0.1, z * 0.8); bar(0.16, x, 5.6, z * 1.66, x + s * 2.2, top, z * 0.8);
      bar(0.12, x, 1.1, z * 2.85, x, 4.4, -z * 2); bar(0.12, x, 4.4, z * 2, x, 7.1, -z * 1.24);
    }
    bar(0.3, x, 1, -2.9, x, 1, 2.9); bar(0.2, x, 4.4, -2, x, 4.4, 2); bar(0.2, x, 7.1, -1.24, x, 7.1, 1.24);
  }
  // A lattice beam with three edges.
  const x0 = -13, x1 = 14.4, n = 19, q = (x1 - x0) / n, hi = 10.5;
  bar(0.2, x0 + q / 2 - 0.1, hi, 0, x1 - q / 2 + 0.1, hi, 0);
  for (const z of [-0.8, 0.8]) {
    bar(0.22, x0, top + 0.1, z, x1, top + 0.1, z);
    for (let i = 0; i < n; i++) { const x = x0 + i * q; if (i) bar(0.09, x, top + 0.1, z, x + q / 2, hi, 0); if (i < n - 1) bar(0.09, x + q, top + 0.1, z, x + q / 2, hi, 0); if (z > 0) bar(0.08, x, top + 0.1, i % 2 ? z : -z, x + q, top + 0.1, i % 2 ? -z : z); }
  }
  // The cabin under the beam, with its light on.
  b.box("metal", YELLOW, -5, 6.1, 0, 1.5, 0.85, 1.7).box("metal", YELLOW, -5, 7.85, 0, 1.7, 0.12, 1.9).box("!plain", 0xc08a40, -5, 6.95, 0, 1.3, 0.9, 1.5).box("metal", YELLOW, -5, 7.9, 0, 0.5, 0.9, 0.5);
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box("metal", YELLOW, -5 + x * 0.7, 6.9, z * 0.8, 0.1, 1, 0.1);
  // The trolley, its ropes and the load.
  b.box("metal", 0xe0a888, 1.8, top - 0.42, 0, 2, 0.42, 1.8).cyl("*metal", IRON, 1.8, top - 0.72, 0, 0.26, 1.5, 10, 0.26, 0, 0, P / 2);
  b.frame(1.8, 3.9, 0, 0.05, 0.42, 0.06, () => {
    container(b, BLUE, 6.06, { see: [-1, 1], up: true, band: WHITE });
    for (const z of [-2.6, 2.6]) b.box("*metal", 0xf0a468, 0, 2.6, z, 2.4, 0.16, 0.2); b.box("*metal", 0xf0a468, 0, 2.62, 0, 0.3, 0.2, 5.3);
  });
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.rod("*metal", IRON, 1.8 + x * 0.8, top - 0.4, z * 0.7, 1.8 + x * 0.3 + z * 0.62, 6.66, z * 1.5 - x * 0.1, 0.035, 4);
}
// The rail of the crane, l metres to both sides. A stop at each end keeps the wheels on it.
const guide = (b, x, l) => { b.box("concrete", 0xd0ccc0, x, 0, 0, 0.6, 0.14, l * 2).box("*metal", RUST, x, 0.14, 0, 0.1, 0.13, l * 2); for (const s of [-1, 1]) b.box("metal", 0xe0a888, x, 0.14, s * (l - 0.3), 0.16, 0.72, 0.16).bar("metal", 0xe0a888, x, 0.76, s * (l - 0.3), x, 0.16, s * (l + 0.36), 0.12).box("plain", SIGNAL, x, 0.52, s * (l - 0.44), 0.44, 0.26, 0.14); };

// ---------- the railway ----------
// A track along the road, l metres long. It begins with a buffer stop, the other end is lost in the fog.
function track(b, l) {
  b.face("gravel", 0xd8d0c8, [[-1.4, 0.14, 0], [1.4, 0.14, 0], [1.4, 0.14, -l], [-1.4, 0.14, -l]], 0, 2).face("gravel", 0xc8c0b8, [[1.4, 0.14, 0], [2.1, 0, 0], [2.1, 0, -l], [1.4, 0.14, -l]], 0, 2).face("gravel", 0xc8c0b8, [[-1.4, 0, 0.6], [2.1, 0, 0.6], [1.4, 0.14, 0], [-1.4, 0.14, 0]], 0, 2);
  b.on({ vary: 0.25 }, () => { for (let z = -0.4; z > -l; z -= 0.85) b.box("wood", 0xd8c4b0, wob(0.08), 0.12, z, 2.6, 0.1, 0.26); });
  for (const s of [-1, 1]) b.box("*metal", RUST, s * 0.76, 0.22, -l / 2, 0.08, 0.15, l).bar("*metal", RUST, s * 0.76, 0.2, -2.4, s * 0.76, 1.3, -0.5, 0.12).box("*metal", RUST, s * 0.76, 0.2, -0.5, 0.14, 1.2, 0.14);
  for (let i = 0; i < 5; i++) b.box("wood", i % 2 ? WHITE : SIGNAL, -1.04 + i * 0.52, 1, -0.38, 0.52, 0.4, 0.14);
}
// Wheels and frame of a wagon. Only the side to the road is ever seen.
function bogies(b, l, hex) {
  const iron = 0x9c8474, bar = (y1, z1, y2, z2) => b.bar("metal", iron, 1.02, y1, z1, 1.02, y2, z2, 0.18);
  shade(b, 3, l, 0.6);
  b.box("metal", hex, 0, 0.94, 0, 2.7, 0.34, l - 0.3).box("metal", iron, 0, 0.5, 0, 0.9, 0.5, l - 7).box("metal", iron, 0.9, 0.56, 0.6, 0.5, 0.4, 1.3);
  for (const s of [-1, 1]) {
    const c = s * (l / 2 - 2.1);
    b.box("metal", iron, 0, 0.3, c, 1.4, 0.66, 1.3).box("metal", iron, 1.02, 0.6, c, 0.2, 0.22, 2.4).box("metal", iron, 0, 0.9, s * (l / 2 + 0.15), 0.34, 0.34, 0.7);
    for (const q of [-0.92, 0.92]) b.cyl("metal", 0xb09888, 0.82, 0.4, c + q, 0.47, 0.14, 12, 0.47, 0, 0, P / 2).box("metal", 0xc0a898, 1.04, 0.32, c + q, 0.24, 0.3, 0.34);
    bar(0.68, c - 0.7, 0.28, c - 0.3); bar(0.28, c - 0.34, 0.28, c + 0.34); bar(0.28, c + 0.3, 0.68, c + 0.7);
  }
}
function boxcar(b, hex = 0xd89880) {
  const l = 12.6, e = l / 2 - 0.2, w = 1.48, y0 = 1.24, y1 = 3.9, frame = 0xc8a898, arch = [[w + 0.06, y1], [1.1, y1 + 0.36], [0, y1 + 0.5], [-1.1, y1 + 0.36], [-w - 0.06, y1]];
  bogies(b, l, 0xb8a498);
  b.box("plank", hex, 0, y0, 0, w * 2, y1 - y0, e * 2).loft("metal", 0xb8b4ac, [-e - 0.12, e + 0.12].map((z) => arch.map(([x, y]) => [x, y, z])), { closed: false, caps: false });
  for (const s of [-1, 1]) {
    b.face("plank", hex, (s > 0 ? [...arch] : [...arch].reverse()).map(([x, y]) => [x, y, s * e])).box("metal", frame, w + 0.05, 3.1, s * 5.2, 0.06, 0.46, 0.8);
    for (const x of [-1.42, -0.5, 0.5, 1.42]) b.box("metal", frame, x, y0, s * (e + 0.03), 0.13, y1 - y0, 0.08);
    for (let i = 0; i < 4; i++) { const z = s * (1.5 + i * 1.5); b.box("metal", frame, w + 0.03, y0, z, 0.08, y1 - y0, 0.12); if (i < 3) b.bar("metal", frame, w + 0.03, i % 2 ? y0 : y1, z, w + 0.03, i % 2 ? y1 : y0, z + s * 1.5, 0.06, 0.1); }
    for (let i = 0; i < 6; i++) b.box("*metal", 0xc8c4bc, 1.05, 1.5 + i * 0.4, s * (e + 0.12), 0.44, 0.04, 0.04);
  }
  b.box("plank", 0xe8a084, w + 0.09, y0 + 0.04, 0.5, 0.07, 2.5, 2.4).bar("metal", frame, w + 0.14, y0 + 0.1, -0.6, w + 0.14, y1 - 0.2, 1.6, 0.05, 0.1); for (const y of [y0 - 0.02, y1 - 0.14]) b.box("*metal", 0xc8c4bc, w + 0.12, y, 1.4, 0.08, 0.09, 5.4);
}
function tanker(b, hex = 0xe8e4d8) {
  const r = 1.4, y = 2.7, rail = 0xd8d4c8, hoop = (m, c, z, d, w) => b.lathe(m, c, [[r + d, z - w], [r + d, z + w]], 0, y, 0, 18, P / 2);
  bogies(b, 12, 0xb8b0a4);
  // The ends are nearly flat, a rounder one crumples the picture of the rust.
  b.lathe("metal", hex, [[0, -5.26], [0.62, -5.2], [1.12, -5.11], [1.33, -4.94], [r, -4.68], [r, 4.68], [1.33, 4.94], [1.12, 5.11], [0.62, 5.2], [0, 5.26]], 0, y, 0, 18, P / 2).cyl("metal", hex, 0, 4.02, 0, 0.5, 0.36, 12).cyl("*metal", RUST, 0, 4.38, 0, 0.36, 0.08, 10); hoop("metal", 0xe89878, 0, 0.012, 0.8);
  for (const s of [-1, 1]) {
    hoop("*metal", RUST, s * 3.3, 0.03, 0.08); b.box("metal", RUST, 0, 1.2, s * 3.3, 2.4, 0.5, 0.5).rod("*metal", rail, 0.5, 4.06, s * 1.5, 0.5, 4.9, s * 1.5, 0.025, 4);
    b.rod("*metal", rail, 1.5, 1.2, s * 0.24, 1.44, 3, s * 0.24, 0.03, 4).rod("*metal", rail, 1.44, 3, s * 0.24, 0.66, 4.3, s * 0.24, 0.03, 4);
  }
  for (let i = 0; i < 8; i++) b.box("*metal", rail, i < 5 ? 1.48 : 1.36 - (i - 5) * 0.22, 1.5 + i * 0.36, 0, 0.04, 0.04, 0.5); b.rod("*metal", rail, 0.5, 4.9, -1.5, 0.5, 4.9, 1.5, 0.025, 4);
}
// An open one with two heaps of ballast, and a flat one that carries containers.
function gondola(b, hex = 0xa8b8bc) {
  bogies(b, 12, hex);
  b.box("metal", hex, 0, 1.24, 0, 2.8, 2, 11.7).box("metal", hex, 0, 3.2, 0, 3, 0.14, 11.9); for (let i = 0; i < 9; i++) b.box("metal", hex, 1.44, 1.24, -5.6 + i * 1.4, 0.12, 2, 0.16);
  for (const s of [-1, 1]) { for (const x of [-1.1, 0, 1.1]) b.box("metal", hex, x, 1.24, s * 5.88, 0.14, 2, 0.1); b.lathe("gravel", 0xf0e8dc, [[1.38, 0], [0.86, 0.46], [0.34, 0.72 + s * 0.08], [0, 0.78 + s * 0.08]], 0, 3.26, s * 2.8, 11, 0, 0, 0, 1, 2); }
}
function carrier(b) {
  bogies(b, 13, 0xb8a498);
  b.box("wood", 0xd8c0a0, 0, 1.24, 0, 2.8, 0.1, 12.8).frame(0, 1.34, 3.2, 0, 0, 0, () => container(b, GREEN, 6.06, { step: 0.4 })).frame(0, 1.34, -3.2, 0, 0, 0, () => container(b, RED, 6.06, { band: WHITE, step: 0.4 }));
}

// ---------- loose goods ----------
function reel(b, r = 0.8, w = 0.8) {
  shade(b, r * 1.6, w, 0.5);
  for (const s of [-1, 1]) b.cyl("wood", 0xf0d8b4, 0, r - 0.05, (s * w) / 2, r, 0.1, 14, r, P / 2).cyl("*metal", RUST, 0, r - 0.06, (s * w) / 2, 0.16, 0.12, 8, 0.16, P / 2);
  b.cyl("plain", 0x8a9498, 0, r - w / 2, 0, r * 0.66, w - 0.1, 12, r * 0.66, P / 2);
}
// Old sleepers, crossed layer by layer.
function sleepers(b, n = 5) {
  shade(b, 2.6, 2.6, 0.55);
  b.on({ vary: 0.24 }, () => { for (let j = 0; j < n; j++) for (let i = 0; i < 5; i++) { const q = -1.05 + i * 0.52 + wob(0.08), o = wob(0.12); j % 2 ? b.box("wood", 0xd0b8a0, q, j * 0.18, o, 0.26, 0.17, 2.6) : b.box("wood", 0xd0b8a0, o, j * 0.18, q, 2.6, 0.17, 0.26); } });
}
// Slabs that were left over.
function spare(b, n = 5) { shade(b, 2.1, 6, 0.55); for (let i = 0; i < n; i++) { b.box("concrete", pick([0xd8d4c8, 0xc8c4b8, 0xe0dcd0]), wob(0.12), i * 0.26, wob(0.2), 1.95, 0.17, 5.9, 0, wob(0.03)); if (i < n - 1) for (const z of [-2.2, 2.2]) b.box("wood", BEAM, 0, i * 0.26 + 0.17, z, 1.9, 0.09, 0.12); } }
function pipes(b, l = 5.6, r = 0.52) {
  shade(b, 6.5 * r, l, 0.55);
  for (const [x, y, z] of [[-2.06 * r, r, 0], [0, r, 0.3], [2.06 * r, r, -0.1], [-1.03 * r, r * 2.72, 0.2], [1.03 * r, r * 2.72, -0.3]]) { b.lathe("metal", 0xd4ccbc, [[r - 0.05, -l / 2], [r, -l / 2], [r, l / 2], [r - 0.05, l / 2]], x, y, z, 12, P / 2); for (const s of [-1, 1]) { const e = [[r - 0.05, (s * l) / 2], [r - 0.05, (s * l) / 2 - s * 1.2]]; b.lathe("metal", 0xb08870, s > 0 ? e : e.reverse(), x, y, z, 12, P / 2); } }
  for (const s of [-1, 1]) for (const z of [-1.8, 1.8]) b.box("wood", BEAM, s * r * 3.24, 0, z, r * 0.58, r * 0.6, 0.2);
}
function pallets(b, n = 5) { shade(b, 1.2, 0.9, 0.5); for (let i = 0; i < n; i++) b.frame(wob(0.08), i * 0.15, wob(0.08), 0, wob(0.12), 0, () => { b.box("plank", pick([0xe8cca4, 0xd8b890, 0xf0d8b0]), 0, 0.11, 0, 1.2, 0.03, 0.84); for (const z of [-0.36, 0, 0.36]) b.box("wood", BEAM, 0, 0, z, 1.2, 0.11, 0.1); }); }
const blocks = (b, ...list) => { for (const [x, y, z, t] of list) b.frame(x, y, z, 0, t, 0, () => b.box("concrete", pick([0xdcd8cc, 0xccc8bc]), 0, 0, 0, 2.38, 0.58, 0.58)); };
// A forklift that looks along +z.
function forklift(b, hex = 0xf0b060) {
  shade(b, 1.3, 2.4, 0.6);
  b.soft("metal", hex, 0, 0.36, -0.5, 1.1, 0.7, 1.3, 0.1).soft("metal", hex, 0, 0.4, -1.12, 1.14, 0.9, 0.34, 0.1).box("metal", hex, 0, 0.32, 0.4, 1.02, 0.34, 0.7).soft("fabric", 0x8a7260, 0, 1.04, -0.5, 0.5, 0.12, 0.5, 0.04).soft("fabric", 0x8a7260, 0, 1.14, -0.74, 0.5, 0.5, 0.12, 0.04);
  for (const s of [-1, 1]) {
    tyre(b, s * 0.52, 0.34, 0.5, 0.34, 0.24, hex); tyre(b, s * 0.48, 0.28, -0.9, 0.28, 0.2, hex);
    b.bar("*metal", IRON, s * 0.5, 0.6, 0.66, s * 0.48, 2.1, 0.3, 0.06).bar("*metal", IRON, s * 0.5, 1, -0.98, s * 0.48, 2.1, -0.8, 0.06).box("*metal", IRON, s * 0.26, 0.12, 0.92, 0.1, 2.5, 0.12).box("*metal", IRON, s * 0.22, 0.42, 1.5, 0.1, 0.05, 1.1).cyl("!plain", 0xb8a878, s * 0.42, 1.9, 0.4, 0.08, 0.06, 8, 0.08, P / 2);
  }
  for (let i = 0; i < 4; i++) b.box("*metal", IRON, 0, 2.08, 0.28 - i * 0.36, 1.02, 0.05, 0.08); for (const y of [0.3, 1.5, 2.56]) b.box("*metal", IRON, 0, y, 0.92, 0.64, 0.08, 0.1);
  b.rod("*metal", IRON, 0, 0.9, 0.42, 0, 1.24, 0.12, 0.025, 5).ring("plain", 0x5c6060, 0, 1.24, 0.1, 0.17, 0.02, 0.9, 0, 0, 10, 4);
}

// ---------- the freight yard ----------
// A mast with eight lamps. Two of them are dead, on an old one all of them.
function mast(b, h, lit) {
  const iron = 0xc8d0d0;
  shade(b, 0.9, 0.9, 0.5);
  b.box("concrete", CEMENT, 0, 0, 0, 0.9, 0.36, 0.9).rod("*metal", iron, 0, 0.3, 0, 0, h, 0, 0.17, 8, 0.1).box("*metal", iron, 0, h - 0.5, 0.3, 2, 0.06, 0.9);
  for (const x of [-0.17, 0.17]) b.box("*metal", iron, x, 1.4, 0.24, 0.03, h - 1.8, 0.03); for (let y = 1.6; y < h - 0.5; y += 0.45) for (const s of [-1, 1]) b.face("*metal", iron, [[-0.17 * s, y, 0.24], [0.17 * s, y, 0.24], [0.17 * s, y + 0.035, 0.24], [-0.17 * s, y + 0.035, 0.24]]);
  for (const [j, y] of [0, 0.62].entries()) { b.box("*metal", iron, 0, h + y, 0, 2.8, 0.08, 0.08); for (let i = 0; i < 4; i++) b.frame(i * 0.73 - 1.1, h + y + 0.06, 0.1, 0.4, 0.13 - i * 0.09, 0, () => { const on = lit && i + j * 3 !== 1 && i + j !== 4; b.box("*metal", iron, 0, 0, 0, 0.56, 0.44, 0.24).box(on ? "!plain" : "*plain", on ? 0xf0a048 : GLASS, 0, 0.03, 0.125, 0.48, 0.38, 0.02); }); }
}
// A fence of steel bars, l metres along +x.
function bars(b, l, wire) {
  const n = Math.round(l / 1.9), q = l / n;
  for (let i = 0; i <= n; i++) b.box("metal", STEEL, i * q, 0, 0, 0.09, 2.3, 0.09); for (const y of [0.3, 1.86]) b.box("metal", STEEL, l / 2, y, 0, l, 0.07, 0.05);
  for (let x = 0.14; x < l; x += 0.16) for (const s of [-1, 1]) b.face("metal", STEEL, [[x - s * 0.022, 0.08, s * 0.03], [x + s * 0.022, 0.08, s * 0.03], [x + s * 0.022, 2.14, s * 0.03], [x - s * 0.022, 2.14, s * 0.03]]);
  if (wire) light(b, () => { for (let i = 0; i < n; i++) b.card("wire", 0xffffff, (i + 0.5) * q, 2.26, 0, q + 0.04, 0.38, 0, { up: 1 }); });
}
// The gate of the depot: steel posts, a small lattice beam and the name of the place. Its wings stand open.
function portal(b) {
  for (const s of [-1, 1]) {
    b.frame(s * 4.55, 0.06, -0.2, 0, s > 0 ? 1.1 : P - 1.1, 0, () => bars(b, 3.8)).frame(s > 0 ? 4.7 : -10.4, 0, 0, 0, 0, 0, () => bars(b, 5.7, true));
    b.box("concrete", CEMENT, s * 4.55, 0, 0, 0.6, 0.3, 0.6).box("metal", STEEL, s * 4.55, 0.3, 0, 0.26, 4.7, 0.26).bar("metal", STEEL, s * 4.5, 3.3, 0, s * 3.5, 4.3, 0, 0.1).rod("*metal", STEEL, s * 1.2, 4.3, 0, s * 1.2, 3.8, 0, 0.02, 4).box("metal", STEEL, 0, s > 0 ? 4.9 : 4.3, 0, 9.3, 0.12, 0.14);
  }
  for (let i = 0; i < 12; i++) b.bar("metal", STEEL, -4.5 + i * 0.75, i % 2 ? 4.95 : 4.4, 0, -3.75 + i * 0.75, i % 2 ? 4.4 : 4.95, 0, 0.05);
  b.box("metal", 0xb0bcbc, 0, 3.1, 0, 3.3, 0.74, 0.08).sign("depot", 0, 3.16, 0.05, 3.1, 0.6).sign("depot", 0, 3.16, -0.05, 3.1, 0.6, P);
}
// Dirty panes in a pale frame, on a wall that looks along +z.
function panes(b, x, y, w, h, n) {
  b.box("*plain", GLASS, x, y, 0.02, w, h, 0.05).box("concrete", 0xe0dcd0, x, y - 0.14, 0.09, w + 0.3, 0.14, 0.22).box("grain", WHITE, x, y + h * 0.55, 0.06, w, 0.07, 0.04);
  for (let i = 0; i <= n; i++) b.box("grain", WHITE, x - w / 2 + (i * w) / n, y, 0.06, 0.08, h, 0.04);
}
// A long warehouse with a flat roof and a ramp along the track.
function store(b) {
  const pale = 0xe4e0d4, w = 12, d = 22, h = 5.4;
  b.box("plaster", 0xf4e8c8, 0, 0, -d / 2, w, h, d).box("concrete", pale, 0, h, -d / 2, w + 0.7, 0.36, d + 0.7).box("concrete", 0xc8c8c0, 0, 0, -d / 2, w + 0.16, 0.9, d + 0.16);
  for (const x of [-5.8, -1.95, 1.95, 5.8]) b.box("concrete", pale, x, 0, 0.1, 0.4, h, 0.3); for (const x of [-3.9, 0, 3.9]) panes(b, x, 2.8, 2.7, 1.5, 3);
  b.box("concrete", 0xd0ccc0, w / 2 + 0.9, 0, -d / 2, 1.8, 1.2, d).box("metal", 0xe8b478, w / 2 + 1.78, 0.96, -d / 2, 0.06, 0.24, d).box("sheet", 0xd8d8d0, w / 2 + 1.3, 4.6, -d / 2, 2.7, 0.08, d, 0, 0, -0.1).cyl("!plain", 0xffb860, w / 2 + 1.2, 4.3, -3, 0.14, 0.12, 8);
  for (let i = 0; i < 4; i++) { const z = -3 - i * 5.3; b.box("sheet", i % 2 ? 0xb8d0c8 : 0xe8c498, w / 2 + 0.03, 1.2, z, 0.08, 2.7, 3).bar("*metal", STEEL, w / 2, 4.9, z, w / 2 + 2.4, 4.6, z, 0.08); }
}
// A workshop with a sawtooth roof. Warm light falls through the open gate.
function shed(b) {
  const wall = 0xffd8c4, pale = 0xe8e4d8, w = 18, d = 14, h = 4.8, n = 4, q = w / n, gx = -4.6, gw = 3.6, gh = 3.5;
  for (const [x0, x1, y0] of [[-w / 2, gx - gw / 2, 0], [gx + gw / 2, w / 2, 0], [gx - gw / 2, gx + gw / 2, gh]]) b.box("brick", wall, (x0 + x1) / 2, y0, -0.2, x1 - x0, h - y0, 0.4);
  b.box("brick", wall, -w / 2 + 0.2, 0, -d / 2, 0.4, h, d - 0.8).box("concrete", pale, 0, h - 0.1, -0.16, w + 0.3, 0.26, 0.7).box("concrete", pale, gx, gh - 0.02, 0.04, gw + 0.6, 0.3, 0.2);
  b.box("!brick", 0x9a5828, gx + 3, 0, -5, 12, 4.8, 0.1).face("concrete", 0xf0b070, [[gx - 3, 0.02, 0], [gx + 9, 0.02, 0], [gx + 9, 0.02, -5], [gx - 3, 0.02, -5]], 0, 2);
  for (const [x, y, z, s] of [[-4.6, 0, -3.4, 1.3], [-4.5, 1.3, -3.5, 0.9], [-2.4, 0, -4, 1], [-3, 0, -2.4, 0.7]]) b.box("plank", 0xb88c64, x, y, z, s, s, s, 0, s);
  for (let i = 0; i < n; i++) {
    const x0 = -w / 2 + i * q, x1 = x0 + q, y = h + 0.14, t = y + 2;
    b.face("brick", wall, [[x0, y, 0], [x1, y, 0], [x0, t, 0]]).face("sheet", 0xd8dcd8, [[x0, t, 0.24], [x1, y, 0.24], [x1, y, -d], [x0, t, -d]], 2, 0).face("*plain", GLASS, [[x0, h, -d], [x0, h, 0], [x0, t, 0], [x0, t, -d]], 2, 1).bar("concrete", pale, x0, t, 0.06, x1, y, 0.06, 0.3, 0.12);
  }
  // Only the first row of panes is ever seen from the road.
  for (let i = 0; i <= 8; i++) b.box("grain", WHITE, -w / 2, h, (-i * d) / 8, 0.1, 2.16, 0.1);
  for (const [y, q] of [[h - 0.06, 0.24], [h + 1, 0.07], [h + 2.06, 0.16]]) b.box("concrete", pale, -w / 2, y, -d / 2, q, 0.1, d);
  for (const s of [-1, 1]) b.box("sheet", 0xa8c4c0, gx + s * (gw / 2 + 0.95), 0.05, 0.12, 1.9, gh, 0.08); b.box("*metal", STEEL, gx, gh + 0.02, 0.18, 7.8, 0.14, 0.08);
  for (const x of [0.9, 3.9, 6.9]) panes(b, x, 1.7, 2.2, 2, 3);
}
// The outline of a block, as it is seen 40 m before the end of the road. The spot of the item is at x and z.
const block = (x, z) => (x0, x1, y0, y1, z0, z1) => {
  const at = (px, py, pz) => { const k = (40 + z) / (40 + pz); return [px * k - x, 1.65 + (py - 1.65) * k]; }, [a, c] = [z0, z1].map((pz) => [at(x0, y0, pz), at(x1, y0, pz), at(x1, y1, pz), at(x0, y1, pz)]);
  return [a, c, ...a.map((p, i) => [p, a[(i + 1) % 4], c[(i + 1) % 4], c[i]])];
};
// The same as own() in ends.js. That file reads this one first, so it cannot be used here.
const spot = (x, z, outline, draw) => ({ t: "own", x, z, outline: outline(block(x, z)), draw });
const pile = (b) => { for (const [x, y, z, t, hex] of [[-2, 0, -1.2, -P / 2, TEAL], [2.8, 0, -2, 0, OCHRE], [-0.4, H, -1.2, 0.03 - P / 2, RED]]) b.frame(x, y, z, 0, t, 0, () => container(b, hex, 6.06, { step: 0.5 })); };

// What stands at this place, for everybody who comes out of the fog there. See ends.js.
export const end = {
  wide: 62, at: 0,
  list: [
    spot(-21.5, 8, (f) => [...f(-27.5, -15.5, 0, 5.7, 8, 30), ...f(-15.5, -12.8, 4.5, 4.8, 8, 30)], store),
    spot(-11.6, 12, (f) => [...f(-13.1, -10.1, 1, 4.6, 6, 18), [[-1.2, 4.6], [0, 5.1], [1.2, 4.6]]], (b) => b.frame(0, 0.37, 0, 0, 0, 0, () => boxcar(b))),
    // The mast is so thin that it would be seen twice for a while, once painted and once real.
    spot(-6.4, 7, () => [], (b) => mast(b, 10.5, true)),
    spot(16.6, 13, (f) => [...f(7.6, 25.6, 0, 4.9, 13, 27), ...[0, 1, 2, 3].map((i) => [[-9 + i * 4.5, 4.9], [-4.5 + i * 4.5, 4.9], [-9 + i * 4.5, 6.9]])], shed),
    spot(1, 22, (f) => [...f(-4, 2.1, 0, 2.6, 22, 24.4), ...f(2.4, 5, 0, 2.6, 21, 27), ...f(-2.4, 3.6, 2.6, 5.2, 22, 24.4)], pile),
  ],
};

// The fog around a burning lamp: a round sheet across the road that adds light, most of it in the middle. It hangs a little
// in front of the lamp for whoever comes along, and spill lays a second one on the ground that many metres before it.
// Far away the fog swallows the light, and who stands next to the lamp sees the lamp and no sheet.
function glow(root, x, y, m, r, hex, k, front, spill) {
  const c = new T.Color(hex), lamp = new T.Vector3(), way = back ? -1 : 1, look = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, blending: T.AdditiveBlending });
  const sheet = (n, k) => {
    const g = new T.RingGeometry(0.01, n, 20, 6), at = g.attributes.position, tint = [];
    for (let i = 0; i < at.count; i++) { const v = k * Math.max(0, 1 - Math.hypot(at.getX(i), at.getY(i)) / n) ** 2.8; tint.push(c.r * v, c.g * v, c.b * v); }
    return g.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  };
  const o = new T.Mesh(sheet(r, k), look);
  o.position.set(x, y, way * front - m);
  o.renderOrder = 3;
  o.onBeforeRender = (_, __, cam) => { const d = lamp.setFromMatrixPosition(o.matrixWorld).distanceTo(cam.position); look.opacity = Math.max(0, Math.min(1, (62 - d) / 34, (d - 1) / 8)) * (0.94 + Math.sin(U.wind.value * 11 + m) * Math.sin(U.wind.value * 4.3) * 0.06); };
  root.add(o);
  if (spill) { const p = new T.Mesh(sheet(2.1, 0.5).rotateX(-P / 2).scale(1, 1, 0.8), look); p.position.set(0, 0.05 - y, way * spill); p.renderOrder = 3; o.add(p); }
}

export const depot = {
  air: 0xa6b8c2,
  drift: [0xd8d2c0, 0xc8842e, 0xb8602e, 0xe0dccc],
  sky: (tools) => (back ? wood : yard)(tools),
  ground: { lane: ["dirt", [0.52, 0.48, 0.44]], stones: ["gravel", [0.62, 0.6, 0.56]], field: ["gravel", [0.62, 0.6, 0.52]], turf: [1.02, 1, 0.66], edge: 3.4, mix: 0.5 },
  build(k) {
    back = k.root.rotation.y > 1;
    const { b, put, length } = k, at = (x, m, turn, draw, ...o) => { b.at(x, -m, turn); draw(b, ...o); }, box = (x, y, m, turn, hex, l, o) => { b.at(x, -m, turn, y); container(b, hex, l, o); };
    // Its shadow goes to the other light things, or every barrel would make a drawing more.
    const drum = (x, m, hex) => { put("barrel", x, m, 0, { hex, shade: 0 }); shade(b, 0.6, 0.6); };
    // The ground of fog.js ends 55 m beside the road. Nothing hides that edge in an open yard, so the field goes on under it.
    const field = new T.Mesh(new T.PlaneGeometry(420, k.road.length + 420).rotateX(-P / 2), new T.MeshBasicMaterial({ color: 0x8a8a78 }));
    field.position.set(0, -0.12, -k.road.length / 2);
    // A lamp moves with the thing it burns on.
    const lit = ([x, y, m, ...o]) => { const [X, M] = k.moved(x, m); glow(k.root, X, y, M, ...o); };
    k.root.add(field);
    // The last pines. Most of the forest has been cut here.
    for (const [x, m, h] of [[8.8, 10, 1.5], [-9.4, 20.5, 1.5], [12.2, 18, 1.6], [9.4, 27, 1.3]]) k.pine(x, m, h, Math.abs(x) > 10);
    for (const [x, m, r] of [[5.4, 13.6], [-5.5, 12.6], [6.9, 18.4, 0.36], [-6.2, 25.6], [5.8, 24.4], [-9.4, 33, 0.34], [-7.7, 37.6], [-10.6, 40.6], [-7.4, 45, 0.34], [-12.4, 14, 0.36]]) at(x, m, 0, stump, r);
    at(4.9, 4.4, -0.2, notice, "noentry", 0.7);
    at(-6.8, 17, 1.35, heap, 3.4, 0.17, [[-3.1, 1], [-1, 1], [1.1, 1], [3.2, 1], [-2, 2.75], [0.1, 2.75], [2.1, 2.75], [-1, 4.5], [1, 4.5]]); at(-6.6, 31.6, 0.05, heap, 5.4, 0.2, [[-2.1, 1], [0, 1], [2.1, 1], [-1, 2.75], [1.1, 2.75]]);
    // 40 m: the timber truck. Two logs have slipped off.
    at(6.7, 40, 0.02, timber); at(5.1, 30.6, -0.1, heap, 5, 0.18, [[0, 1]]); at(5.7, 29.4, 0.16, heap, 4.4, 0.17, [[0, 1]]);
    at(-8.6, 54, 0.12, hut); at(6.6, 60, 0.06, spare); wires(b, -5.6, [10, 38, 66]); cable(b, [-0.64, 6.8, 0], [-0.3, 3.2, -7], 0.4);
    // 77 m: the checkpoint and the fence. One panel has fallen.
    at(-7.4, 74.8, 0, guardhouse); at(-5.1, 79, 0, gatebar); at(-5.2, 69.6, 0, notice, "stopsign", 0.8); k.fence(4.8, 68, 5.1, 74, "jersey"); put("cone", 4.7, 76, 0);
    b.at(0, -80.6); for (let i = 0; i < 7; i++) { panel(b, -8.2 - i * 4, { plain: i > 3, lean: i === 1 ? 1.44 : 0 }); panel(b, 7.8 + i * 4, { plain: i > 3, lean: i === 1 ? -0.1 : 0 }); }
    for (const o of [[-6.24, 6.24, 46.6, 1.8], [-6.24, 6.12, 49.2, 1.3], [-4.96, 6.2, 57.6, -1.2], [7.2, 2.74, 80.6, 0.9], [-9, 2.74, 80.6, -1.1]]) crow(b, ...o);
    // Goods beside the track, wagons on it.
    at(-11.6, 87, 0, track, 123); for (const [m, draw] of [[97, gondola], [130, tanker], [144.6, carrier]]) { b.at(-11.6, -m, 0, 0.37); draw(b); }
    at(6.4, 88, 0.1, sleepers); at(9.4, 91.6, 0, mast, 9.5); at(5.6, 95.6, 0.9, reel); at(7.4, 96.6, 0.3, reel); at(6.5, 98.4, 1.3, reel, 0.6, 0.6);
    at(-6.2, 89, 0, blocks, [0, 0, 0, 0.1], [0.1, 0, -0.72, 0.02], [0, 0.58, -0.4, 0.2]); at(-7.2, 97, 0.05, pipes);
    // 115 m: containers on both sides, one of them open and one across the road.
    const left = { see: [-1] }, far = { see: [-1], step: 0.43 };
    box(-5.95, 0, 110, 0, RED, 12.19, { open: [1.75, 4.6] }); light(b, () => b.sign("tagAlive", 1.24, 0.7, 3.2, 3.1, 1.26, P / 2, { part: [0.02, 0.02, 0.98, 0.98] })); box(-5.9, H, 107, 0.02, TEAL); box(-6, H, 113.7, -0.02, OCHRE, 6.06, { up: true });
    box(6, 0, 109, 0, GREEN, 6.06, left); box(6.05, 0, 115.4, 0.01, GREY, 6.06, left); box(5.85, H, 112, -0.02, RED, 12.19, left); box(6, H * 2, 109.3, 0.04, TEAL, 6.06, left);
    box(16.4, 0, 98, 0.03, GREY, 12.19, far); box(16.2, H, 100.6, -0.02, BLUE, 6.06, far); box(-0.2, H * 2, 113.4, P / 2 + 0.05, 0xe8c8a8, 12.19, { see: [-1, 1], up: true, band: SIGNAL });
    // 152 m: the crane, with goods under it.
    at(7.4, 123.4, -0.05, pipes, 6.2, 0.36); at(6.3, 129.4, -0.5, forklift); at(5.4, 133.6, 0.3, pallets, 6); at(6.8, 134.4, 0.1, pallets, 3); drum(-5.2, 127.4, 0xb8d0d0); drum(-5.9, 128, 0xe8a888);
    box(13.4, 0, 139, 0.02, OCHRE, 12.19, far); box(13.5, H, 141, -0.03, TEAL, 6.06, far); box(13.3, 0, 162, -0.02, RED, 12.19, far);
    at(0, 152, 0, crane); b.at(0, -154); guide(b, -7.6, 20); guide(b, 8.8, 20);
    put("car", 6.6, 167, 0.25, { kind: "van", hex: 0xd8dcd0, flat: true, open: true, leaves: 0 }); b.box("*plain", TEAL, 0, 0.62, -0.8, 1.88, 0.26, 3.4); at(-5.6, 161, 1.15, reel); at(-5.4, 168, 0.1, pallets, 4);
    at(0, length, 0, portal); at(8.6, length + 8.6, 0.3, pallets, 6); at(10, length + 9.3, 0.1, pallets, 3); drum(7.2, length + 12, 0xb8d0d0);
    // Lamps that burn: the beacon of the guardhouse and the crane shine to both sides, the others only to whoever comes from the forest.
    for (const o of [[-5.9, 3.38, 73, 1.1, 0xff5020, 0.4, 0.2], [-5, 7.4, 152, 3, 0xffa850, 0.3, 0.9]]) lit(o);
    if (!back) for (const o of [[-7.4, 1.65, 73.1, 2.4, 0xffa040, 0.24, 0.3, 1.2], [-6.6, 0.95, 105, 1.7, 0xff9a40, 0.5, 0.3, 1.2], [-6.4, 11, length + 7, 6.4, 0xff9a44, 0.26, 0.5], [12, 2.6, length + 13, 3.6, 0xffa048, 0.2, 0.3, 0.8]]) lit(o);
    // Everything flat: slabs, water, paint, weeds.
    b.still = true;
    const all = slabs(b, 30, length + 26); b.still = false;
    const pools = [[-1.6, 52, 1.2], [1.9, 66, 0.9], [-0.6, 86, 1.4], [2.4, 101, 1.1], [1.2, 121.6, 1.2], [0.8, 131, 1.6], [-1.2, 146, 1], [1.7, 163, 1.4], [-2, 172, 0.9]];
    for (let i = 0; i < 4; i++) light(b, () => {
      const from = i * 64, to = Math.min(from + 64, length + 20), here = ([, m]) => m >= from && m < to;
      wear(b, all.filter(here), pools); for (const [x, m, r] of pools.filter(here)) pool(b, x, m, r); weeds(b, Math.max(34, from), to);
      if (from) return;
      mud(b, 30);
      // The truck has left its tracks.
      for (let m = 32; m < 60; m += 3.8) b.at(0.9 + m * 0.02 + wob(0.1), -m).mark("tyres", 0xffffff, 0, 0, 2.2, 3.9, 0.02, 0.55 - m * 0.006, 0.03);
      k.grass({ to: 34, step: 0.1, near: ["grass", "fern", "meadow"], far: ["fern", "hay", "grass", "fern", "hay"], tones: [0xa8b070, 0x8a9a58, 0xc0a868, 0x7f9458, 0xc09a58], tall: 0.8, middle: 16, dry: [0x98a068, 0x88905a] });
      k.leaves(46, 0, 30); for (let i = 0; i < 16; i++) b.at(wob(8), -31 - rand() * 18).mark("maples", pick([0xe09038, 0xc86a30, 0xe0b050]), 0, 0, 0.5 + rand() * 0.4, undefined, rand() * 6, 0.95, 0.032);
    }, i);
    // Worn paint: where to stop at the bar, and how wide the lane in the yard is.
    light(b, () => {
      for (const [x, m, gone] of all) {
        if (gone) continue;
        if (Math.abs(m - 73.4) < 2.9) b.at(x, -73.4).mark("stripe", 0xc8c4b8, 0, 0, 0.36, 1.9, P / 2, 0.75, 0.031);
        if (m > 120 && m < 178 && Math.abs(x) > 2 && rand() < 0.86) b.at(x * 1.24, -m).mark("yellow", 0xd8c8a0, 0, 0, 0.16, 5.7, wob(0.01), 0.7, 0.031);
        if (Math.abs(x) < 2 && [92, 141, 171].some((q) => Math.abs(m - q) < 1.5)) b.at(x, -m).mark("manhole", 0xd8d4cc, 0, wob(2), 0.8, undefined, 0, 1, 0.031);
      }
    }, 2);
  },
};
// One of them also stands in the field.
export { container, log, reel, sleepers, stump as cutstump, timber, tyre as lorrytyre };
