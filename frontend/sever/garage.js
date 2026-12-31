// The garage in the yard: how it looks. On the first level one bay with half a roof, a workbench and what lies about in
// such a place, on the second one another bay with a lift, a jib with a lamp, a wall full of tools, on the third one all that is
// needed for a car: a bolt of light on the roof, bottles for welding, a chest with drawers, wide wheels. Its front is open and the
// roof covers only the back, so that from above one sees what stands and who works in it. Measures and rules: bay.js.
import * as T from "three";
import { Kit, ball, box, cone, cyl, stones } from "./models.js";
import { apart, rand } from "./dice.js";

const P = Math.PI, any = (a) => a[Math.floor(rand() * a.length)];
const IRON = 0x47525a, DARK = 0x2b3338, SUN = 0xe9b83a, TILES = [0x98928c, 0x8b8580, 0xa39c94, 0x918a86];
// Small round things and tyres from few corners: a phone does not see more.
const bead = new T.SphereGeometry(0.5, 6, 4), ring = new T.TorusGeometry(0.5, 0.17, 5, 12), rod8 = new T.CylinderGeometry(0.5, 0.5, 1, 8);
const UP = new T.Vector3(0, 1, 0), way = new T.Quaternion(), lean = new T.Euler();
// A bar from one point to another.
export function bar(k, kind, hex, a, b, r, geo = rod8) {
  const from = new T.Vector3(...a), to = new T.Vector3(...b), l = from.distanceTo(to);
  lean.setFromQuaternion(way.setFromUnitVectors(UP, to.clone().sub(from).normalize()), "YXZ");
  return k.add(kind, geo, hex, from.add(to).multiplyScalar(0.5).toArray(), [r, l, r], [lean.x, lean.y, lean.z]);
}
// Corrugated iron: a sheet with its ribs. turn: around y, slope: how far its front end is lifted.
export function sheet(k, [x, y, z], w, long, hex, { turn = 0, flat = false, slope = 0 } = {}) {
  const c = Math.cos(turn), n = Math.sin(turn), at = (u, v, out) => (flat ? [x + u, y + out, z + v] : [x + u * c + out * n, y + v, z - u * n + out * c]);
  k.add("metal", box, hex, [x, y, z], flat ? [w, 0.03, long] : [w, long, 0.03], [flat ? -slope : 0, turn, 0], 0.5);
  for (let i = 0; i < 4; i++) k.add("metal", box, hex, at(-w * 0.375 + i * w * 0.25, 0, flat ? 0.022 : 0), flat ? [0.045, 0.035, long] : [0.045, long, 0.075], [flat ? -slope : 0, turn, 0], 0.3);
}

// ---------- the sign ----------
// Every letter from a few bars: [across, up, wide, high, how it leans], in a field one wide and one and a half high.
const LETTERS = {
  Г: [[-0.3, 0, 0.24, 1.4], [0.06, 0.58, 0.86, 0.24]],
  А: [[-0.2, 0, 0.23, 1.46, -0.27], [0.2, 0, 0.23, 1.46, 0.27], [0, -0.24, 0.52, 0.2]],
  Р: [[-0.3, 0, 0.24, 1.4], [0.02, 0.58, 0.7, 0.24], [0.02, -0.04, 0.7, 0.22], [0.32, 0.27, 0.24, 0.66]],
  Ж: [[0, 0, 0.21, 1.4], [0, 0, 0.21, 1.62, 0.62], [0, 0, 0.21, 1.62, -0.62]],
};
function board(k, X, Y, Z, back) {
  const c = Math.cos(back), n = Math.sin(back), at = (u, v, out) => [X + u, Y + v * c + out * n, Z - v * n + out * c], turn = (r = 0) => [-back, 0, r];
  k.add("wood", box, 0x9a7448, at(0, 0, -0.02), [2.02, 0.52, 0.05], turn()).add("shiny", box, 0xf0c23e, at(0, 0, 0.02), [1.92, 0.43, 0.03], turn());
  [..."ГАРАЖ"].forEach((q, i) => { for (const [u, v, w, h, r] of LETTERS[q]) k.add("plain", box, 0x241d18, at((i - 2) * 0.345 + u * 0.2, v * 0.2, 0.045), [w * 0.2, h * 0.2, 0.03], turn(r)); });
  for (const x of [-0.8, 0.8]) bar(k, "shiny", IRON, at(x, -0.1, -0.05), [X + x, Y - 0.32, Z - 0.42], 0.04);
}

// ---------- the pieces ----------
export const tyre = (k, x, y, z, r, tilt = [P / 2, 0, 0]) => k.add("plain", ring, 0x1f2124, [x, y, z], [r * 2, r * 2, r * 1.5], tilt);
function spanner(k, at, l, turn, hex = 0xc3ccd0) {
  const [x, y, z] = at, u = Math.sin(turn), v = Math.cos(turn);
  // On the left wall: it hangs along z and y.
  k.add("shiny", box, hex, [x, y, z], [0.02, l, 0.035], [turn, 0, 0]).add("shiny", rod8, hex, [x, y + (v * l) / 2, z + (u * l) / 2], [0.09, 0.025, 0.09], [0, 0, P / 2]).add("shiny", rod8, hex, [x, y - (v * l) / 2, z - (u * l) / 2], [0.075, 0.025, 0.075], [0, 0, P / 2]);
}
function bench(k, step) {
  const { x, z, hw, hd } = DESK;
  for (const i of [-1, 1]) for (const j of [-1, 1]) k.add("metal", box, 0x5d6b73, [x + i * (hw - 0.07), 0.44, z + j * (hd - 0.06)], [0.09, 0.82, 0.09]);
  k.add("wood", box, 0x8d7450, [x, 0.3, z], [hw * 2 - 0.12, 0.06, hd * 2 - 0.1]);
  step(x, 0.4, z);
  for (let i = 0; i < 3; i++) k.add("wood", box, any([0xd9b47e, 0xc9a36c, 0xe2c08c]), [x, 0.9, z - hd + ((i + 0.5) * hd * 2) / 3], [hw * 2 + 0.06, 0.08, (hd * 2) / 3 - 0.015]);
  // Under it boxes with screws and a can, on it a red tool box, a vice, tins and an open book of manuals.
  k.add("plain", box, 0xb5562c, [x - 0.5, 0.42, z], [0.42, 0.2, 0.4]).add("wood", box, 0xb99468, [x + 0.05, 0.43, z + 0.03], [0.44, 0.22, 0.38]).add("shiny", rod8, 0x3c6a86, [x + 0.55, 0.45, z], [0.24, 0.26, 0.24]);
  k.add("shiny", box, 0xc5382a, [x - 0.52, 1.04, z - 0.06], [0.44, 0.2, 0.24]).add("shiny", box, 0xe0564a, [x - 0.52, 1.15, z - 0.06], [0.46, 0.03, 0.26]).add("shiny", box, 0xcfd6d8, [x - 0.52, 1.2, z - 0.06], [0.2, 0.03, 0.03]);
  k.add("shiny", box, 0x2f6f9a, [x + 0.62, 1.02, z + 0.12], [0.2, 0.16, 0.3]).add("shiny", box, 0x2f6f9a, [x + 0.62, 1.12, z + 0.02], [0.22, 0.12, 0.06]).add("shiny", box, 0x3f86b2, [x + 0.62, 1.12, z + 0.2], [0.22, 0.12, 0.06]).add("shiny", rod8, 0xc3ccd0, [x + 0.62, 1.02, z + 0.36], [0.05, 0.24, 0.05], [P / 2, 0, 0]);
  k.add("plain", box, 0xeee6d2, [x + 0.12, 0.955, z + 0.12], [0.3, 0.02, 0.22], [0, 0.25, 0]).add("plain", box, 0x3d6fa8, [x + 0.1, 0.968, z + 0.12], [0.13, 0.008, 0.16], [0, 0.25, 0]);
  for (const [u, v, hex, h] of [[-0.12, -0.16, 0xe0a02c, 0.2], [0.02, -0.2, 0x4f7f4a, 0.16], [0.16, -0.17, 0xb9c4c8, 0.14], [0.32, -0.2, 0xb5562c, 0.18]]) k.add("shiny", rod8, hex, [x + u, 0.94 + h / 2, z + v], [0.12, h, 0.12]);
  k.add("shiny", box, 0xc3ccd0, [x - 0.18, 0.95, z + 0.2], [0.34, 0.02, 0.05], [0, 0.4, 0]).add("shiny", box, 0xaeb8bd, [x - 0.24, 0.95, z + 0.1], [0.24, 0.02, 0.04], [0, -0.3, 0]).add("canvas", box, 0xc86a4a, [x + 0.36, 0.95, z + 0.22], [0.22, 0.025, 0.16], [0, 0.6, 0]);
  step(x, 1, z);
}
function engine(k, x, y, z) {
  // A block with two finned cylinders in a V, the same kind as the one of the motorcycle.
  k.add("shiny", box, 0x6d777c, [x, y, z], [0.34, 0.24, 0.3]).add("shiny", rod8, 0x8d979c, [x + 0.18, y - 0.01, z], [0.24, 0.05, 0.24], [0, 0, P / 2]).add("shiny", rod8, 0xc9a24a, [x + 0.21, y - 0.01, z], [0.1, 0.03, 0.1], [0, 0, P / 2]);
  for (const i of [-1, 1]) for (let j = 0; j < 4; j++) k.add("shiny", box, j % 2 ? 0xa9b3b8 : 0x7d888e, [x, y + 0.14 + j * 0.06, z + i * (0.08 + j * 0.035)], [0.24 - j * 0.01, 0.035, 0.18], [i * 0.5, 0, 0]);
  bar(k, "shiny", 0x9a6a4a, [x - 0.14, y + 0.1, z + 0.14], [x - 0.2, y - 0.16, z + 0.34], 0.055);
}

// step: one piece of the work is done, and where that was. Everything of the first level comes before anything of the second.
function first(k, step) {
  // Concrete in slabs, no two alike, with the traces of many years.
  for (let i = 0; i < 4; i++) { for (let j = 0; j < 3; j++) k.add("metal", box, TILES[(i * 2 + j) % 4], [-1.725 + i * 1.15, 0.022, -1.2 + j * 1.2], [1.13, 0.056, 1.18], [0, 0, 0], 1.7); step(-1.7 + i * 1.15, 0.1, 0); }
  for (const [x, z, w, d] of [[-0.75, 0.2, 0.75, 0.55], [-0.4, 0.5, 0.35, 0.3], [-1.2, -0.45, 0.4, 0.26], [0.7, 1, 0.3, 0.4]]) k.add("shiny", rod8, 0x24211f, [x, 0.052, z], [w, 0.006, d], [0, x, 0]);
  for (const x of [-1.27, -2.12]) k.add("plain", box, 0xd9b13c, [x, 0.053, 0.75], [0.05, 0.006, 1.9]);
  // Boards of old pallets where the second bay will be closed one day.
  for (let i = 0; i < 4; i++) k.add("wood", box, any([0x9a8460, 0x86714f, 0xa8926a]), [1.15, 0.2 + i * 0.24, -1.76], [2.2 - rand() * 0.1, 0.15, 0.05], [0, 0, (rand() - 0.5) * 0.03]);
  for (const x of [0.12, 1.15, 2.2]) k.add("wood", box, 0x7a6444, [x, 0.52, -1.78], [0.1, 1.02, 0.08]);
  step(1.1, 0.5, -1.7);
  // The back wall and the left one.
  const RUST = [0x7f98a0, 0xa9674a, 0x8fa6ac, 0x7f98a0, 0xb98a5a, 0x8fa6ac];
  for (let i = 0; i < 4; i++) { sheet(k, [-2.0 + i * 0.575, 1.08, -1.73], 0.58, 2.06, RUST[(i * 2 + 1) % 6]); step(-2 + i * 0.57, 1, -1.7); }
  for (let i = 0; i < 6; i++) { sheet(k, [-2.24, 1.05, -1.42 + i * 0.585], 0.59, 2 - (i > 3 ? (i - 3) * 0.1 : 0), RUST[i], { turn: P / 2 }); step(-2.2, 1, -1.4 + i * 0.58); }
  k.add("metal", box, IRON, [-2.24, 2.04, -0.6], [0.09, 0.08, 2.4]);
  for (const x of [-2.18, 0.02]) k.add("metal", box, IRON, [x, 1.2, -0.74], [0.09, 2.36, 0.09]);
  k.add("metal", box, IRON, [-1.08, 2.35, -0.74], [2.34, 0.1, 0.1]);
  for (let i = 0; i < 5; i++) k.add("plain", box, i % 2 ? DARK : SUN, [0.02, 0.2 + i * 0.16, -0.74], [0.1, 0.16, 0.1]);
  step(-1, 2.2, -0.7);
  // Half a roof: it slopes to the back.
  for (let i = 0; i < 4; i++) { sheet(k, [-2.05 + i * 0.63, 2.29 + (i % 2) * 0.03, -1.3], 0.66, 1.34, [0xa85a3c, 0x9aa9ae, 0xb0643f, 0x8d5038][i], { flat: true, slope: 0.22 }); step(-2 + i * 0.63, 2.3, -1.3); }
  tyre(k, -1.95, 2.36, -1.45, 0.26, [P / 2 - 0.22, 0, 0]);
  bar(k, "metal", 0x6a747a, [-0.32, 2.2, -1.5], [-0.32, 2.86, -1.5], 0.16);
  k.add("metal", cone, 0x59646b, [-0.32, 2.94, -1.5], [0.3, 0.14, 0.3]).add("rock", stones[1], 0xb8b0b4, [-1.35, 2.36, -1.55], [0.28, 0.18, 0.24]);
  board(k, -1.1, 2.66, -0.62, 0.42);
  step(-1.1, 2.6, -0.6);
  bench(k, step);
  // On the left wall hub caps, a hose and a plate from somewhere, a drum with cans, and a pile of tyres that he likes to kick.
  for (const [y, z, r] of [[1.62, 1.42, 0.17], [1.28, 1.12, 0.15], [1.68, 1.0, 0.13]]) k.add("shiny", rod8, 0xd3dadc, [-2.17, y, z], [r * 2, 0.04, r * 2], [0, 0, P / 2]).add("shiny", rod8, 0x7d8a90, [-2.145, y, z], [r * 0.9, 0.03, r * 0.9], [0, 0, P / 2]);
  k.add("plain", box, 0xf2efe6, [-2.165, 1.02, 1.42], [0.02, 0.13, 0.46]).add("plain", box, 0x2b3a5c, [-2.15, 1.02, 1.42], [0.015, 0.07, 0.34]);
  step(-2.1, 1.4, 1.2);
  k.add("metal", cyl, 0x3f6f86, [2.0, 0.47, -1.42], [0.52, 0.84, 0.52]).add("shiny", rod8, 0x2c4f60, [2.0, 0.895, -1.42], [0.46, 0.02, 0.46]);
  for (const y of [0.3, 0.62]) k.add("metal", cyl, 0x33596c, [2.0, y, -1.42], [0.545, 0.035, 0.545]);
  for (const [x, z, hex] of [[1.64, -1.3, 0xc5382a], [1.62, -1.54, 0x5f7a45]]) k.add("shiny", box, hex, [x, 0.24, z], [0.17, 0.38, 0.16]).add("shiny", box, hex, [x, 0.46, z], [0.1, 0.05, 0.05]).add("plain", box, 0x22262a, [x + 0.05, 0.47, z + 0.05], [0.05, 0.06, 0.05]);
  for (let i = 0; i < 3; i++) tyre(k, 1.98 + (i - 1) * 0.02, 0.13 + i * 0.17, 1.44 - (i % 2) * 0.03, 0.29);
  step(1.9, 0.4, 1.4);
  // A bulb under the roof over the bench.
  k.add("shiny", rod8, DARK, [-0.95, 2.16, -0.78], [0.02, 0.2, 0.02]).add("glow", bead, 0xffe2a0, [-0.95, 2.04, -0.78], [0.12, 0.15, 0.12]);
  step(-0.9, 2, -0.8);
}
function second(k, step) {
  const { moto } = SLOTS;
  // The wall gets its iron, the roof goes on to the right, in fresh blue.
  for (let i = 0; i < 4; i++) { sheet(k, [0.3 + i * 0.575, 1.08, -1.69], 0.58, 2.06, [0x6f9cad, 0x9ab0b4, 0x6f9cad, 0xb98a5a][i]); step(0.3 + i * 0.57, 1, -1.7); }
  k.add("metal", box, IRON, [2.24, 1.2, -0.74], [0.09, 2.36, 0.09]).add("metal", box, IRON, [1.15, 2.35, -0.74], [2.3, 0.1, 0.1]);
  for (let i = 0; i < 5; i++) k.add("plain", box, i % 2 ? DARK : SUN, [2.24, 0.2 + i * 0.16, -0.74], [0.1, 0.16, 0.1]);
  step(2.2, 1.2, -0.7);
  for (let i = 0; i < 4; i++) { sheet(k, [0.42 + i * 0.6, 2.29 + (i % 2) * 0.03, -1.3], 0.63, 1.34, [0x4f8fa8, 0x5fa0b8, 0x4f8fa8, 0xd8c88a][i], { flat: true, slope: 0.22 }); step(0.4 + i * 0.6, 2.3, -1.3); }
  // A jib that reaches out from under the roof: the chain with its hook, and at its end the lamp.
  k.add("shiny", box, 0xd8702a, [0.5, 2.42, -0.1], [0.1, 0.13, 2.5]).add("shiny", box, 0x8f4a1e, [0.5, 2.42, 1.16], [0.14, 0.17, 0.04]);
  bar(k, "shiny", 0xd8702a, [0.5, 1.75, -1.62], [0.5, 2.36, -0.5], 0.07, box);
  k.add("shiny", box, 0x3a4348, [0.5, 2.28, 0.35], [0.2, 0.18, 0.24]);
  for (let i = 0; i < 7; i++) k.add("shiny", box, 0xaeb8bd, [0.5, 2.15 - i * 0.075, 0.35], i % 2 ? [0.045, 0.075, 0.015] : [0.015, 0.075, 0.045]);
  k.add("shiny", ring, 0xc3ccd0, [0.5, 1.58, 0.35], [0.14, 0.16, 0.16]);
  step(0.5, 2.3, 0.3);
  // The lift: a base, crossed legs, a table with an edge in warning colours, a clamp for the front wheel and a ramp.
  k.add("shiny", box, 0x39434a, [moto.x, 0.08, moto.z], [0.72, 0.06, 1.9]);
  for (const x of [-0.3, 0.3]) for (const [a, b] of [[-0.6, 0.35], [0.35, -0.6]]) bar(k, "shiny", 0x8f979b, [moto.x + x, 0.1, moto.z + a], [moto.x + x, 0.35, moto.z + b], 0.05, box);
  step(moto.x, 0.2, moto.z);
  k.add("metal", box, 0xc44a2e, [moto.x, moto.y - 0.04, moto.z], [0.86, 0.07, 2.2], [0, 0, 0], 0.5);
  for (const x of [-0.43, 0.43]) for (let i = 0; i < 11; i++) k.add("plain", box, i % 2 ? DARK : SUN, [moto.x + x, moto.y - 0.04, moto.z - 1 + i * 0.2], [0.03, 0.085, 0.2]);
  k.add("metal", box, 0x9c3c26, [moto.x, 0.21, moto.z + 1.26], [0.6, 0.035, 0.5], [0.72, 0, 0], 0.5);
  for (const x of [-0.12, 0.12]) k.add("shiny", box, 0xaeb8bd, [moto.x + x, moto.y + 0.13, moto.z - 0.86], [0.035, 0.26, 0.2]);
  k.add("shiny", box, 0xaeb8bd, [moto.x, moto.y + 0.2, moto.z - 0.96], [0.26, 0.05, 0.04]);
  step(moto.x, 0.5, moto.z);
  // An engine on its stand.
  for (const i of [-1, 1]) bar(k, "shiny", 0x3f6f9a, [0.36 + i * 0.24, 0.05, -1.12], [0.36 + i * 0.16, 0.62, -1.34], 0.06, box), bar(k, "shiny", 0x3f6f9a, [0.36 + i * 0.24, 0.05, -1.54], [0.36 + i * 0.16, 0.62, -1.34], 0.06, box);
  k.add("shiny", box, 0x3f6f9a, [0.36, 0.63, -1.34], [0.42, 0.05, 0.3]);
  engine(k, 0.36, 0.78, -1.34);
  step(0.36, 0.8, -1.3);
  // The wall of tools: everything has its place, by size.
  k.add("plain", box, 0xe4c890, [-2.185, 1.6, -0.12], [0.03, 0.86, 1.86]).add("wood", box, 0x9a7448, [-2.18, 2.04, -0.12], [0.05, 0.05, 1.94]).add("wood", box, 0x9a7448, [-2.17, 1.16, -0.12], [0.07, 0.05, 1.94]);
  for (let i = 0; i < 7; i++) spanner(k, [-2.155, 1.8 - i * 0.012, -0.9 + i * 0.17], 0.4 - i * 0.032, 0.05);
  k.add("wood", rod8, 0xd8b88c, [-2.15, 1.7, 0.42], [0.035, 0.4, 0.035]).add("shiny", box, 0x59666e, [-2.14, 1.9, 0.42], [0.06, 0.07, 0.2]).add("wood", rod8, 0xd8b88c, [-2.15, 1.7, 0.66], [0.035, 0.36, 0.035]).add("shiny", box, 0xc5382a, [-2.14, 1.88, 0.66], [0.07, 0.1, 0.12]);
  for (let i = 0; i < 6; i++) k.add("shiny", box, i % 2 ? 0xe0a02c : 0xc5382a, [-2.15, 1.42, -0.92 + i * 0.13], [0.04, 0.12, 0.035]).add("shiny", box, 0xc3ccd0, [-2.15, 1.3, -0.92 + i * 0.13], [0.018, 0.14, 0.018]);
  k.add("shiny", ring, 0xb8432f, [-2.13, 1.4, 0.22], [0.3, 0.3, 0.35], [0, P / 2, 0]).add("shiny", box, 0xaeb8bd, [-2.15, 1.38, 0.56], [0.02, 0.1, 0.42], [0.15, 0, 0]);
  step(-2.1, 1.6, -0.1);
  // The lamp over the second bay, and a string of bulbs along the edge of the roof.
  bar(k, "shiny", DARK, [0.5, 2.36, 0.95], [0.5, 2.06, 0.95], 0.025);
  k.add("shiny", new T.CylinderGeometry(0.09, 0.24, 0.17, 10, 1, true), 0x3f7f6a, [0.5, 1.99, 0.95]).add("shiny", rod8, 0x3f7f6a, [0.5, 2.08, 0.95], [0.17, 0.03, 0.17]).add("glow", bead, 0xfff0c8, [0.5, 1.93, 0.95], [0.26, 0.12, 0.26]);
  for (let i = 0; i < 9; i++) k.add("glow", bead, 0xffd27a, [-2 + i * 0.53, 2.24 - (i % 2 ? 0.07 : 0), -0.66], [0.08, 0.1, 0.08]);
  step(0.5, 2, 0.9);
}

// For the car: nothing here stands where anybody could walk, it hangs, stands behind the lift and the bench, or is on the roof.
function third(k, step) {
  // Over the second bay a black disc with the bolt that is on the flanks of the car, in bulbs.
  const at = (u, v, out) => [1.14 + u, 2.78 + v * Math.cos(0.42) + out * Math.sin(0.42), -0.66 - v * Math.sin(0.42) + out * Math.cos(0.42)], turn = (r = 0) => [-0.42, 0, r];
  k.add("wood", box, 0x2a2523, at(0, 0, 0), [1.5, 0.66, 0.05], turn()).add("shiny", box, 0xe0641c, at(0, 0.34, 0.01), [1.56, 0.05, 0.07], turn()).add("shiny", box, 0xe0641c, at(0, -0.34, 0.01), [1.56, 0.05, 0.07], turn());
  for (const x of [-0.6, 0.6]) bar(k, "shiny", IRON, at(x, -0.1, -0.04), [1.14 + x, 2.42, -1.1], 0.045);
  step(1.1, 2.7, -0.6);
  for (const [u, v, w, h, r] of [[-0.3, 0.1, 0.62, 0.11, 0.18], [0, 0, 0.3, 0.11, -0.95], [0.3, -0.1, 0.62, 0.11, 0.18]]) k.add("glow", box, 0xffd23c, at(u, v, 0.045), [w, h, 0.03], turn(r));
  for (let i = 0; i < 12; i++) { const x = -0.66 + (i % 6) * 0.264, y = i < 6 ? 0.26 : -0.26; k.add("glow", bead, 0xffb04a, at(x, y, 0.05), [0.055, 0.055, 0.055]); }
  step(1.1, 2.8, -0.5);
  // A line of small flags along the front of the roof, as at a race.
  const flag = (t) => [-2.2 + t * 4.42, 2.36 - Math.sin((t * P * 2) % P) * 0.2, 0.02 + Math.sin(t * P) * 0.05];
  for (let i = 0; i < 12; i++) bar(k, "plain", 0xe8e2d2, flag(i / 12), flag((i + 1) / 12), 0.014);
  for (let i = 0; i < 12; i++) { const [x, y, z] = flag((i + 0.5) / 12); k.add("canvas", box, i % 2 ? 0xf2ead8 : 0x201d1c, [x, y - 0.1, z], [0.2, 0.17, 0.012], [0.1, 0, (rand() - 0.5) * 0.2]); }
  for (const x of [-2.2, 2.22]) bar(k, "metal", IRON, [x, 2.3, -0.74], [x, 2.38, 0.03], 0.045);
  step(0, 2.3, 0);
  // Two lamps that look at the ground before it.
  for (const x of [-2.12, 2.14]) k.add("shiny", box, 0x24282b, [x, 2.5, -0.52], [0.26, 0.2, 0.14], [0.5, x > 0 ? -0.3 : 0.3, 0]).add("glow", box, 0xfff0c8, [x + (x > 0 ? -0.022 : 0.022), 2.465, -0.445], [0.21, 0.15, 0.02], [0.5, x > 0 ? -0.3 : 0.3, 0]);
  step(2.1, 2.5, -0.5);
  // Black and yellow along the edge of its floor.
  for (let i = 0; i < 15; i++) k.add("plain", box, i % 2 ? DARK : SUN, [-2.17 + i * 0.31, 0.054, 1.7], [0.31, 0.008, 0.13]);
  step(0, 0.1, 1.7);
  // Behind the lift a red chest with drawers, and on it what the car can be painted with.
  k.add("shiny", box, 0xb02a1e, [1.12, 0.45, -1.43], [0.86, 0.8, 0.42]).add("shiny", box, 0x2a2e30, [1.12, 0.87, -1.43], [0.9, 0.05, 0.46]);
  for (let i = 0; i < 4; i++) k.add("shiny", box, 0xc83a2c, [1.12, 0.16 + i * 0.195, -1.215], [0.8, 0.17, 0.02]).add("shiny", box, 0xd3dadc, [1.12, 0.2 + i * 0.195, -1.2], [0.5, 0.025, 0.03]);
  [0xd8501a, 0xa01a20, 0x2a62b8, 0x2c3034, 0x64842c].forEach((hex, i) => k.add("shiny", rod8, 0xc3ccd0, [0.82 + i * 0.15, 0.98, -1.46 + (i % 2) * 0.1], [0.12, 0.16, 0.12]).add("shiny", rod8, hex, [0.82 + i * 0.15, 1.065, -1.46 + (i % 2) * 0.1], [0.125, 0.02, 0.125]));
  step(1.1, 0.8, -1.4);
  // Wide wheels on the wall over it.
  for (const x of [0.82, 1.46]) { tyre(k, x, 1.56, -1.58, 0.27, [0, 0, 0]); k.add("shiny", rod8, 0xaab2b6, [x, 1.56, -1.58], [0.32, 0.12, 0.32], [P / 2, 0, 0]).add("shiny", rod8, 0x33383b, [x, 1.56, -1.52], [0.13, 0.03, 0.13], [P / 2, 0, 0]); }
  step(1.1, 1.5, -1.5);
  // In the corner at the bench two bottles, one for the flame and one for what feeds it.
  for (const [z, hex, cap] of [[-1.5, 0x2f6fa8, 0xe8e2d2], [-1.2, 0xb8342a, 0xf0c23e]]) k.add("shiny", rod8, hex, [-2.02, 0.62, z], [0.22, 1.1, 0.22]).add("shiny", ball, hex, [-2.02, 1.17, z], [0.22, 0.2, 0.22]).add("shiny", rod8, cap, [-2.02, 1.3, z], [0.09, 0.12, 0.09]);
  bar(k, "plain", 0x1f2124, [-2.02, 1.3, -1.5], [-1.86, 1.02, -1.3], 0.03);
  step(-2, 1, -1.3);
}

// ---------- the light ----------
// Soft spots of warm light on the floor and around the bulbs, all of them in one mesh. [hex, x, y, z, wide, high, flat]
const LIGHT = [
  [[0xff9a3c, -0.95, 0.075, -0.35, 2.5, 2, true], [0xffb45a, -0.95, 2.02, -0.72, 0.8, 0.8]],
  [[0xff9a3c, 0.95, 0.075, 0.35, 3.5, 3.3, true], [0xffc070, 0.75, 0.077, 0.5, 1.9, 1.8, true], [0xffc878, 0.5, 1.92, 1, 1.25, 1.25], ...Array.from({ length: 9 }, (_, i) => [0xffa040, -2 + i * 0.53, 2.2, -0.62, 0.36, 0.36])],
  [[0xffb02c, 1.14, 2.82, -0.5, 2.4, 1.3], [0xffc070, -1.5, 0.076, 2.1, 2.6, 2.2, true], [0xffc070, 1.5, 0.076, 2.1, 2.6, 2.2, true], [0xffe0a0, -2.1, 2.46, -0.36, 0.7, 0.6], [0xffe0a0, 2.12, 2.46, -0.36, 0.7, 0.6]],
];
let halo = null;
export function shine(list) {
  if (!halo) {
    const c = document.createElement("canvas"), x = c.getContext("2d");
    c.width = c.height = 64;
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [p, v] of [[0, "#ffffffd0"], [0.3, "#ffffff84"], [0.65, "#ffffff28"], [1, "#ffffff00"]]) g.addColorStop(p, v);
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    halo = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.6, side: T.DoubleSide });
  }
  const pos = [], uv = [], col = [], idx = [], hue = new T.Color();
  for (const [hex, x, y, z, w, h, flat] of list) {
    const n = pos.length / 3;
    hue.setHex(hex);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(x + (a * w) / 2, flat ? y : y + (b * h) / 2, flat ? z - (b * h) / 2 : z);
      uv.push((a + 1) / 2, (b + 1) / 2);
      col.push(hue.r, hue.g, hue.b);
    }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const m = new T.Mesh(new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(pos, 3)).setAttribute("uv", new T.Float32BufferAttribute(uv, 2)).setAttribute("color", new T.Float32BufferAttribute(col, 3)).setIndex(idx), halo);
  m.renderOrder = 1;
  m.userData.light = true;
  return m;
}

// grade: 0 for the first level. grow(n): shows only its first pieces, steps: how many there are and where each of them is,
// base: so many of them stood there before the newest level.
// The garage as a picture in the windows: a small one of its own, with the measures of a toy.
const DESK = { x: -0.95, z: -1.28, hw: 0.84, hd: 0.34 }, SLOTS = { moto: { x: 1.3, z: 0.1, rot: 0, y: 0.4 } };
export function garage(grade = 0) {
  return apart(8800, () => {
    const k = new Kit(), steps = [], count = () => Object.fromEntries(Object.entries(k.parts).map(([m, list]) => [m, list.reduce((a, o) => a + o.attributes.position.count, 0)]));
    const step = (x, y, z) => steps.push({ x, y, z, at: count() });
    first(k, step);
    let base = steps.length;
    if (grade) second(k, step);
    if (grade > 1) { base = steps.length; third(k, step); }
    const kinds = Object.keys(k.parts), root = k.mesh(), frame = [...root.children], light = shine(LIGHT.slice(0, grade + 1).flat());
    root.name = "garage";
    root.add(light);
    Object.assign(root.userData, { steps, base, grow(n) {
      const all = n >= steps.length, at = all ? null : steps[Math.max(0, n) - 1]?.at || {};
      frame.forEach((m, i) => { const many = all ? Infinity : at[kinds[i]] || 0; m.geometry.setDrawRange(0, many); m.visible = many > 0; });
      light.visible = all;
    } });
    return root;
  });
}

// What makes a mechanic of somebody: the bib and the straps of his overall over a striped shirt, brass buttons, a spanner in
// the pocket, oil that no soap takes away, and a moustache that covers half of his mouth.
export function overall(k, part, w = 1) {
  const DENIM = 0x32507a, SEAM = 0x24405f, OIL = 0x1b2027;
  if (part === "torso") {
    k.add("plain", box, DENIM, [0, 0.25, 0.128], [0.25 * w, 0.26, 0.03], [0.05, 0, 0]).add("plain", box, SEAM, [0, 0.19, 0.147], [0.15, 0.12, 0.012], [0.05, 0, 0]);
    for (const i of [-1, 1]) k.add("plain", box, DENIM, [i * 0.1 * w, 0.44, 0.1], [0.045, 0.2, 0.03], [-0.42, 0, i * -0.1]).add("plain", box, DENIM, [i * 0.1 * w, 0.44, -0.11], [0.045, 0.24, 0.03], [0.4, 0, 0]).add("shiny", box, 0xe0b048, [i * 0.1 * w, 0.36, 0.146], [0.034, 0.034, 0.012]);
    k.add("shiny", box, 0xc3ccd0, [0.035, 0.28, 0.158], [0.022, 0.13, 0.012], [0, 0, -0.15]).add("shiny", box, 0xc3ccd0, [0.046, 0.35, 0.158], [0.05, 0.03, 0.012], [0, 0, -0.15]).add("canvas", box, 0xd8705a, [-0.15 * w, 0, -0.12], [0.09, 0.2, 0.03], [0.1, 0, 0.1]);
    for (const [x, y, s] of [[-0.09, 0.1, 0.09], [0.12, 0.13, 0.07], [0.02, 0.05, 0.06]]) k.add("plain", ball, OIL, [x * w, y, 0.118], [s, s * 0.8, 0.02]);
  }
  if (part === "sleeve") for (const y of [-0.06, -0.13, -0.2]) k.add("plain", cyl, 0xe6e0d0, [0, y, 0], [0.142 * w, 0.03, 0.142 * w]);
  if (part === "head") for (const i of [-1, 1]) k.add("plain", ball, 0xb4b0a6, [i * 0.036, 0.086, 0.122], [0.075, 0.034, 0.04], [0, i * 0.4, i * -0.4]).add("plain", ball, 0xa8a49a, [i * 0.047, 0.192, 0.113], [0.06, 0.022, 0.03], [0, 0, i * -0.12]);
}
