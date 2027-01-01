// The wall at which his bicycle leans, as far as the garage is by now: a few tools on nails at the raw boards of the shed, painted boards and a
// board with holes for his tools in the garage, white tiles, red drawers and a lamp under a shelf in the workshop. The same drawing hangs in
// the yard, see wings.js, and behind the bicycle in the large picture, see rigplace.js. Everything stands around the foot of the wall behind
// the middle of the bicycle: x runs along it to its nose, z comes out of it.
import { kit } from "./props.js";

const P = Math.PI, E = P / 2, { pick, wob } = kit;
const STEEL = 0xaab4b8, DARK = 0x59646a, IRON = 0x7d878b, GRIP = 0xc89a5c, RED = 0xb8342a;

// ---------- tools ----------
// Flat against what they hang on, their upper end at the origin. n: how round, for whoever looks from near by.
export const HANG = {
  spanner(b, x, y, z, l, n) { b.box("*metal", STEEL, x, y - l + 0.02, z - 0.005, 0.02 + l * 0.016, l - 0.04, 0.011); for (const [v, r] of [[0.02, 0.026 + l * 0.022], [l - 0.02, 0.022 + l * 0.018]]) b.cyl("*metal", STEEL, x, y - v, z, r, 0.014, n > 8 ? 6 : 5, r, E, 0, 0).cyl("plain", 0x2c2622, x, y - v - (v < 0.1 ? -0.006 : 0.006), z + 0.001, r * 0.42, 0.016, 6, r * 0.42, E, 0, 0); },
  hammer(b, x, y, z, l, n) { b.rod("grain", GRIP, x, y - 0.03, z, x + 0.01, y - l, z, 0.015, n, 0.017).box("*metal", IRON, x - 0.012, y - 0.06, z - 0.022, 0.15, 0.046, 0.044).cyl("*metal", STEEL, x - 0.09, y - 0.037, z, 0.027, 0.03, n, 0.027, 0, 0, E); },
  saw(b, x, y, z, l) { b.face("*metal", 0xc4ccce, [[x - l, y - 0.03, z], [x - l, y - 0.085, z], [x, y - 0.15, z], [x, y, z]], 0, 1).face("*metal", 0xc4ccce, [[x, y, z - 0.002], [x, y - 0.15, z - 0.002], [x - l, y - 0.085, z - 0.002], [x - l, y - 0.03, z - 0.002]], 0, 1).box("grain", 0xb87e44, x + 0.05, y - 0.165, z - 0.012, 0.11, 0.17, 0.026, 0, 0, -0.1).box("plain", 0x2c2018, x + 0.055, y - 0.12, z - 0.013, 0.036, 0.075, 0.029, 0, 0, -0.1); },
  driver(b, x, y, z, hex, n) { b.rod("*metal", STEEL, x, y - 0.11, z, x, y - 0.27, z, 0.0055, 5).rod("*plain", hex, x, y, z, x, y - 0.115, z, 0.0165, n, 0.013); },
  pliers(b, x, y, z, l, n) { for (const s of [-1, 1]) b.rod("*plain", RED, x + s * 0.012, y - 0.1, z, x + s * 0.036, y - l, z, 0.0095, n > 8 ? 8 : 5).rod("*metal", IRON, x + s * 0.016, y - 0.1, z, x + s * 0.004, y, z, 0.011, n > 8 ? 7 : 5, 0.006); b.cyl("*metal", STEEL, x, y - 0.095, z, 0.017, 0.022, n, 0.017, E, 0, 0); },
  coil(b, x, y, z, r, n) { for (let i = 0; i < (n > 8 ? 5 : 2); i++) b.ring("plain", i % 2 ? 0xc9a468 : 0xa88448, x + wob(0.012), y - r - 0.01 + wob(0.012), z + 0.012 + i * 0.012, r + wob(0.01), n > 8 ? 0.0105 : 0.022, E, 0, 0, n > 8 ? 26 : 14, n > 8 ? 6 : 4); b.rod("plain", 0x8a6a3c, x - 0.015, y - 0.035, z + 0.07, x + 0.012, y + 0.01, z + 0.01, 0.017, 6); },
  tube(b, x, y, z, r, n) { for (const [o, k] of [[0, 1], [0.014, 0.97]]) b.ring("plain", 0x1e1f21, x, y - r - 0.012, z + 0.02 + o, r * k, 0.0155, E, 0, o * 9, n > 8 ? 30 : 16, n > 8 ? 7 : 4); },
};
const nail = (b, x, y, z = 0) => b.rod("*metal", 0x6a5a50, x, y, z, x, y + 0.006, z + 0.075, 0.0042, 5).cyl("*metal", 0x8a7a70, x, y + 0.003, z + 0.072, 0.009, 0.005, 6, 0.009, E, 0, 0);

// ---------- the walls ----------
// What a few nails hold: the boards behind it are those of the shed. Everything hangs so low that one sees it over the saddle.
function shed(b, n) {
  for (const [x, y, z, what, ...more] of [[-0.62, 1.5, 0.075, "coil", 0.1], [0.02, 1.5, 0.075, "spanner", 0.24], [0.11, 1.495, 0.075, "spanner", 0.31], [0.74, 1.49, 0.085, "hammer", 0.34], [1.34, 1.5, 0.075, "saw", 0.42], [-1.86, 1.6, 0.06, "tube", 0.19]]) { nail(b, x, y - 0.005, z - 0.05); HANG[what](b, x, y, z, ...more, n); }
  // The sign of a shop that is no more, rusty along its edge.
  b.box("*metal", 0x8c5a40, -1.3, 1.14, 0.014, 0.5, 0.3, 0.008, 0, 0, 0.03).box("*plain", 0x2f5f78, -1.3, 1.158, 0.018, 0.47, 0.264, 0.008, 0, 0, 0.03).box("*plain", 0xe8dcc0, -1.302, 1.27, 0.023, 0.4, 0.05, 0.006, 0, 0, 0.03).box("*plain", 0xe8dcc0, -1.3, 1.19, 0.023, 0.28, 0.035, 0.006, 0, 0, 0.03);
}
// Boards of green paint up to the rail, the board with its holes above them. from, to: how far the wall runs to both sides, up to sash there is
// a window in it: below that the boards end at its sill, and so does the rail.
function garage(b, n, [from, to, sash = from]) {
  const w = 0.2, all = Math.round((to - from) / w), wide = (to - from) / all, low = (x) => x < sash;
  for (let i = 0; i < all; i++) { const x = from + (i + 0.5) * wide; b.box("grain", pick([0x4f8070, 0x467464, 0x558876, 0x4a7a6a]), x, 0.1, 0.016, wide - 0.008, low(x - wide / 2) ? 0.68 : 0.9, 0.026 + wob(0.006)); }
  b.box("grain", 0x35564b, (from + to) / 2, 0, 0.03, to - from, 0.12, 0.034).box("grain", 0x35564b, (sash + to) / 2, 1, 0.0375, to - sash, 0.085, 0.075);
  if (sash > from) b.box("grain", 0x35564b, (from + sash) / 2, 0.775, 0.024, sash - from, 0.05, 0.045);
  pegs(b, n, 0xc8a070, 0.8);
  const y = 1.53, z = 0.055;
  for (let i = 0; i < 5; i++) HANG.spanner(b, -0.68 + i * 0.082, y, z, 0.16 + i * 0.03, n);
  HANG.hammer(b, -0.18, y + 0.01, z + 0.01, 0.3, n); HANG.pliers(b, -0.01, y, z, 0.21, n); HANG.pliers(b, 0.09, y - 0.01, z, 0.19, n);
  for (const [i, hex] of [0xd8a02c, 0xb8402c, 0x2f6f9a, 0x4a8a54].entries()) HANG.driver(b, 0.21 + i * 0.062, y - 0.01, z, hex, n);
  HANG.hammer(b, 0.62, y + 0.01, z + 0.01, 0.27, n);
  HANG.saw(b, -0.14, 1.92, z, 0.44); HANG.coil(b, 0.24, 1.98, z - 0.015, 0.11, n); HANG.tube(b, 0.56, 1.99, z - 0.02, 0.15, n);
}
// A board with holes in rows. From near by one sees the holes.
function pegs(b, n, hex, half, low = 1.2, high = 2.06) {
  b.box("wood", hex, 0, low, 0.02, half * 2, high - low, 0.022);
  for (const e of [-1, 1]) b.box("grain", 0x6a4a30, e * half, low - 0.02, 0.02, 0.035, high - low + 0.04, 0.034);
  b.box("grain", 0x6a4a30, 0, low - 0.03, 0.02, half * 2 + 0.035, 0.035, 0.034).box("grain", 0x6a4a30, 0, high, 0.02, half * 2 + 0.035, 0.035, 0.034);
  if (n > 8) for (let y = low + 0.05; y < high - 0.02; y += 0.062) for (let x = -half + 0.05; x < half - 0.02; x += 0.062) b.box("plain", 0x2a1c10, x, y, 0.0314, 0.011, 0.011, 0.0008);
}
// White tiles up to his breast, a rail of steel, his tools in order under a shelf, light that falls on all of it, red drawers.
function works(b, n, [from, to, sash = from]) {
  const long = to - from, z = 0.05, top = 1.17, rows = 8, t = top / rows, short = 5 * t;
  for (const [x0, x1, h] of [[from, sash, short], [sash, to, top]]) {
    const mid = (x0 + x1) / 2, w = x1 - x0;
    if (w < 0.01) continue;
    b.box("plain", n > 8 ? 0xb8b4a8 : 0xf4f4ee, mid, 0, n > 8 ? 0.003 : 0.011, w, h, n > 8 ? 0.006 : 0.022).box("*metal", 0xc4ccd0, mid, h, 0.014, w, 0.022, 0.032);
    if (n <= 8) { for (let y = 2 * t; y < h - 0.01; y += 2 * t) b.box("plain", 0xb0b0a8, mid, y, 0.0225, w, 0.018, 0.002); for (let x = x0 + 2 * t; x < x1; x += 2 * t) b.box("plain", 0xb0b0a8, x, 0, 0.0225, 0.018, h, 0.002); }
  }
  // Up close one tile beside the other, each of them a little different.
  if (n > 8) { const c = Math.floor(long / t); for (let i = 0; i < c; i++) { const x = from + (long - c * t) / 2 + (i + 0.5) * t; for (let j = 0; j < (x - t / 2 < sash ? 5 : rows); j++) { const k = ((i * 7 + j * 13) % 11) / 11; b.box("*plain", [0xf2f4f0, 0xe8ece8, 0xf6f6f2, 0xeef0ea][(i * 3 + j * 5) % 4], x, j * t + 0.003, 0.0105 + k * 0.0016, t - 0.007, t - 0.007, 0.012); } } }
  b.box("*metal", 0x9aa6ac, (sash + to) / 2, 1, 0.0375, to - sash, 0.085, 0.075).box("*plain", 0xf0b030, (sash + to) / 2, 1.03, 0.0385, to - sash, 0.026, 0.075);
  // The shelf with the lamp under it, and what stands on it.
  b.box("*metal", 0x3a4650, 0.05, 1.205, 0.012, 1.8, 0.27, 0.02).box("*metal", 0x59666e, 0.05, 1.5, 0.12, 1.9, 0.03, 0.24).box("*metal", 0x59666e, 0.05, 1.462, 0.205, 1.8, 0.04, 0.05).box("!plain", 0xfff6e4, 0.05, 1.45, 0.203, 1.74, 0.014, 0.036);
  for (const e of [-0.86, 0.96]) b.box("*metal", 0x3a4650, e, 1.36, 0.1, 0.02, 0.14, 0.18);
  for (let i = 0; i < 8; i++) HANG.spanner(b, -0.76 + i * 0.066, 1.435, z, 0.11 + i * 0.016, n);
  HANG.hammer(b, -0.12, 1.44, z + 0.01, 0.21, n); HANG.pliers(b, 0.06, 1.435, z, 0.17, n); HANG.pliers(b, 0.15, 1.43, z, 0.18, n);
  for (const [i, hex] of [0xd8a02c, 0xb8402c, 0x2f6f9a, 0x4a8a54, 0xe8e0d0].entries()) HANG.driver(b, 0.27 + i * 0.056, 1.5, z, hex, n);
  for (let i = 0; i < 4; i++) HANG.spanner(b, 0.64 + i * 0.07, 1.435, z, 0.2 - i * 0.018, n);
  for (const [i, [x, w, h, hex]] of [[-0.72, 0.26, 0.16, 0x2f6f9a], [-0.42, 0.26, 0.16, 0xd8a02c], [-0.1, 0.24, 0.15, 0xb8402c], [0.26, 0.16, 0.2, 0xe8e0d0], [0.46, 0.12, 0.17, 0x4a8a54], [0.7, 0.28, 0.14, 0x59666e]].entries()) b.box("*plain", hex, x, 1.53, 0.12 + (i % 2) * 0.02, w, h, 0.19).box("plain", 0xf0ece0, x, 1.57, 0.217 + (i % 2) * 0.02, w * 0.5, 0.05, 0.002);
  // Red drawers behind the rear wheel.
  const X = -1.5;
  b.box("*plain", 0xb02a20, X, 0.1, 0.25, 0.56, 0.72, 0.44).box("*metal", DARK, X, 0.82, 0.25, 0.6, 0.035, 0.48);
  for (let i = 0; i < 5; i++) b.box("*plain", 0xcc3a2a, X, 0.125 + i * 0.138, 0.474, 0.52, 0.122, 0.014).box("*metal", STEEL, X, 0.19 + i * 0.138, 0.486, 0.34, 0.018, 0.016);
  for (const x of [-0.22, 0.22]) b.cyl("plain", 0x26282a, X + x, 0, 0.4, 0.045, 0.1, n);
  b.box("*metal", 0x4f8f9a, X - 0.1, 0.855, 0.22, 0.2, 0.1, 0.14).cyl("*plain", 0xe0a02c, X + 0.14, 0.855, 0.2, 0.05, 0.14, n).cyl("*plain", 0xe8e0d0, X + 0.16, 0.855, 0.34, 0.042, 0.09, n);
}
// A lamp of green enamel over the bench, white inside. Only who looks from near by sees it: in the yard it hangs from the roof.
export function enamel(b, x, y, z) {
  b.rod("plain", 0x1a1714, x, y + 0.14, z, x, y + 1.6, z, 0.006, 6).lathe("*plain", 0x2f6a56, [[0.03, 0.15], [0.05, 0.14], [0.06, 0.09], [0.11, 0.055], [0.22, -0.02], [0.232, -0.035], [0.226, -0.037]], x, y, z, 30);
  b.lathe("!plain", 0xffe2a8, [[0, 0.06], [0.05, 0.058], [0.1, 0.034], [0.224, -0.034]], x, y, z, 26).ball("!plain", 0xffffff, x, y - 0.005, z, 0.036, 0.046, 0.036, 12, 8);
}
// level: how far the garage is, from 1 on. b: already at its place. fine: for whoever looks from near by. reach: how far the wall runs.
export function bikewall(b, level, { fine = false, reach = [-2.6, 4.5] } = {}) {
  const n = fine ? 14 : 7;
  if (level < 2) shed(b, n); else if (level < 3) garage(b, n, reach); else works(b, n, reach);
  return b;
}
// The same as a thing of the yard: it hangs on the wall of the garage and sinks together with it.
export const WALLS = { bikewall: [0, 0, 0, (b, o) => bikewall(b, o.level, o), "wall"] };
