// What stands in the workshops of the great house: saws, furnaces, benches for weapons, the forge, the pit and the lift, and the
// four big machines whose parts move while somebody works at them. Everything is drawn around the origin with its front to the
// south, like the furniture in props.js. Where it stands: plot.js, what is made there: data.js.
import * as T from "three";
import { Batch } from "./batch.js";
import { apart, rand } from "./dice.js";
import { kit } from "./props.js";
import { shine } from "./garage.js";

const P = Math.PI, E = P / 2, { pick, wob, wheel } = kit;
const IRON = 0x3d474d, STEEL = 0xc2cbd0, DARK = 0x23282b, OAK = 0x6a4a30, HONEY = 0xd2a066, RED = 0xb8342a, GOLD = 0xe0ac3c, GREEN = 0x3f7a64, WHITE = 0xf0e6d2, EMBER = 0xff7a1e, HOT = 0xffc050;
const FRESH = [0xf0d2a0, 0xe2bc84, 0xf6dfb4, 0xdcb078];
const log = (b, x, y, z, r, l, turn = 0, hex = pick([0xe8b48c, 0xd8a07a, 0xf0c09a])) => b.frame(x, y, z, 0, turn, 0, () => { b.rod("bark", hex, -l / 2, 0, 0, l / 2, 0, 0, r, 9); for (const s of [-1, 1]) b.cyl("plain", 0xf2d29c, s * (l / 2 + 0.004), -0.006, 0, r * 0.88, 0.012, 9, r * 0.88, 0, 0, E).cyl("plain", 0xc8965a, s * (l / 2 + 0.01), -0.006, 0, r * 0.4, 0.012, 8, r * 0.4, 0, 0, E); });
const heap = (b, name, hexes, x, y, z, w, d, n, s = 0.12) => { for (let i = 0; i < n; i++) b.ball(name, pick(hexes), x + wob(w), y + rand() * 0.09, z + wob(d), s * (0.7 + rand() * 0.5), s * 0.6, s * (0.7 + rand() * 0.4), 5, 3); };
const bars = (b, hex, x, y, z, nx, rows, turn = 0) => b.frame(x, y, z, 0, turn, 0, () => { for (let r = 0; r < rows; r++) for (let i = 0; i < nx - (r % 2); i++) b.loft("*metal", hex, [[-0.17, 0.07, 0.05], [0.17, 0.07, 0.05]].map(([q, w, t]) => [[(i - (nx - 1 - (r % 2)) / 2) * 0.17 - w, r * 0.09, q], [(i - (nx - 1 - (r % 2)) / 2) * 0.17 - t, r * 0.09 + 0.085, q], [(i - (nx - 1 - (r % 2)) / 2) * 0.17 + t, r * 0.09 + 0.085, q], [(i - (nx - 1 - (r % 2)) / 2) * 0.17 + w, r * 0.09, q]]), { crease: 0.99 }); });
const saw = (b, x, y, z, r, rx = 0, ry = 0, rz = 0) => { b.frame(x, y, z, rx, ry, rz, () => { b.cyl("*metal", 0xd8e0e4, 0, -0.012, 0, r, 0.024, 26, r, 0, 0, 0).cyl("*metal", RED, 0, -0.022, 0, r * 0.38, 0.044, 14).cyl("*metal", DARK, 0, -0.03, 0, r * 0.12, 0.06, 8); for (let i = 0; i < 18; i++) { const a = (i / 18) * 2 * P; b.box("*metal", 0xd8e0e4, Math.cos(a) * r * 1.02, -0.012, Math.sin(a) * r * 1.02, r * 0.16, 0.024, r * 0.14, 0, -a + 0.5, 0); } }); };
// Tools on a wall, their heads up: a hammer, pliers, a file, a saw. Weapons hang only where he has put some himself: the storehouse.
const toolOn = (b, x, y, z, kind = 0) => b.frame(x, y, z, 0, 0, 0, () => {
  if (kind === 0) return b.box("grain", 0xb98a58, 0, 0, 0, 0.035, 0.34, 0.03).box("*metal", 0x59666e, 0, 0.32, 0, 0.19, 0.065, 0.06);
  if (kind === 1) { for (const s of [-1, 1]) b.rod("*plain", RED, s * 0.05, 0, 0, 0, 0.24, 0, 0.014, 6).rod("*metal", STEEL, 0, 0.24, 0, s * 0.022, 0.36, 0, 0.014, 6); return b.cyl("*metal", DARK, 0, 0.235, -0.015, 0.028, 0.03, 10, 0.028, E); }
  if (kind === 2) return b.box("grain", 0xe0a050, 0, 0, 0, 0.04, 0.12, 0.035).box("*metal", 0x8d9aa1, 0, 0.12, 0, 0.032, 0.28, 0.01);
  return b.box("grain", 0x8a5a38, 0, 0, 0, 0.12, 0.1, 0.03).box("*metal", 0xc8d2d8, 0.01, 0.1, 0, 0.085, 0.36, 0.008);
});
const lampOn = (b, x, y, z, reach = 0.4) => b.rod("*metal", DARK, x, y, z, x, y + 0.42, z, 0.016, 5).rod("*metal", DARK, x, y + 0.42, z, x - 0.12, y + 0.56, z + reach, 0.014, 5).lathe("*metal", GREEN, [[0.12, 0], [0.05, 0.1], [0, 0.11]], x - 0.12, y + 0.48, z + reach, 9).ball("!plain", 0xffe6b0, x - 0.12, y + 0.48, z + reach, 0.05, 0.04, 0.05, 6, 4);

// [width, depth, height, how it is drawn], as in props.js.
export const FIT = {
  // ---------- the carpentry ----------
  // A table with a round blade that comes up through it: at first of planks, then of iron with a hood that takes the dust away.
  sawtable: [2, 1, 0.95, (b, o) => {
    const l = o.level || 1;
    if (l < 2) { for (const x of [-0.85, 0.85]) for (const z of [-0.36, 0.36]) b.box("wood", 0xc8a478, x, 0, z, 0.12, 0.8, 0.12); b.box("wood", 0xb8946c, 0, 0.3, 0, 1.7, 0.1, 0.66); for (let i = 0; i < 3; i++) b.box("wood", FRESH[i], 0, 0.8, (i - 1) * 0.31, 2, 0.08, 0.29); }
    else { b.box("*plain", GREEN, 0, 0, 0, 1.3, 0.78, 0.72).box("*plain", 0x2f5a4a, 0, 0.1, 0.365, 1.0, 0.5, 0.01).box("*metal", 0x9aa6ac, 0, 0.78, 0, 2, 0.07, 0.96).box("*metal", GOLD, 0.45, 0.42, 0.375, 0.2, 0.14, 0.02).cyl("*metal", IRON, -0.8, 0.2, -0.1, 0.16, 0.3, 10, 0.16, 0, 0, E); }
    b.box("plain", DARK, 0, 0.885, 0, 0.6, 0.003, 0.05); saw(b, 0, 0.84, 0, 0.32, E);
    b.box("*metal", STEEL, 0, 0.88, -0.3, 1.9, 0.07, 0.05).box("wood", FRESH[1], 0.55, 0.89, 0.12, 0.95, 0.05, 0.2).box("wood", FRESH[0], -0.58, 0.89, 0.16, 0.8, 0.05, 0.2, 0, 0.06);
    if (l > 1) { b.rod("*metal", 0x8c979c, -0.95, 0.84, -0.42, -0.95, 1.5, -0.42, 0.03, 6).rod("*metal", 0x8c979c, -0.95, 1.5, -0.42, 0, 1.5, -0.1, 0.03, 6).lathe("*metal", RED, [[0.2, 0], [0.08, 0.16], [0, 0.17]], 0, 1.34, -0.1, 10); lampOn(b, 0.92, 0.85, -0.4); }
    for (let i = 0; i < 12; i++) b.ball("plain", pick([0xecca8c, 0xe0b878]), wob(1.7), 0.02, 0.6 + wob(0.5), 0.14 + rand() * 0.1, 0.05, 0.12, 6, 3);
  }],
  logs: [1.9, 0.9, 0.9, (b, o) => { const n = o.n || 4; for (let r = 0, k = n; k > 0 && r < 3; r++, k--) for (let i = 0; i < k; i++) log(b, wob(0.08), 0.17 + r * 0.29, (i - (k - 1) / 2) * 0.35, 0.17, o.l || 1.8); }],
  // d: how deep the stack is, l: how long.
  boards: [1.9, 0.9, 0.7, (b, o) => { const d = o.d || 0.9, k = Math.round(d / 0.225), l = (o.w || 1.9) - 0.05; for (let r = 0; r < (o.n || 6); r++) { for (let i = 0; i < k; i++) b.box("wood", pick(FRESH), wob(0.06), 0.09 + r * 0.115, (i - (k - 1) / 2) * 0.22, l, 0.05, 0.2); for (const x of [-0.37 * l, 0, 0.37 * l]) b.box("wood", 0xb08a5c, x, 0.05 + r * 0.115, 0, 0.06, 0.04, d - 0.02); } }],
  sawdust: [0, 0, 0, (b) => { b.lathe("straw", 0xf8e0b0, [[0.62, 0], [0.34, 0.2], [0, 0.32]], 0, 0, 0, 10).lathe("straw", 0xf0d498, [[0.4, 0], [0.2, 0.12], [0, 0.18]], 0.5, 0, 0.3, 8); b.rod("grain", 0xc8a070, 0.2, 0.1, 0, 0.5, 0.95, -0.2, 0.02, 5); }],
  shavings: [0, 0, 0, (b, o) => { for (let i = 0; i < (o.n || 26); i++) b.box("wood", pick(FRESH), wob(o.w || 2.6), 0.005, wob(o.d || 1.6), 0.05 + rand() * 0.14, 0.012, 0.03, 0, rand() * 3); }],
  chairs: [1.1, 0.6, 1, (b) => { for (const [x, y, t] of [[-0.3, 0, 0.1], [0.3, 0, -0.2]]) b.frame(x, y, 0, 0, t, 0, () => { for (const u of [-0.17, 0.17]) for (const v of [-0.17, 0.17]) b.box("wood", FRESH[0], u, 0, v, 0.045, v < 0 ? 0.9 : 0.42, 0.045); b.box("wood", FRESH[2], 0, 0.42, 0, 0.42, 0.05, 0.42).box("wood", FRESH[1], 0, 0.72, -0.17, 0.34, 0.12, 0.03); }); }],
  // ---------- the smeltery ----------
  // Bricks around a fire, a door of iron, a hood. The second one is as high as a man and has a crucible in it.
  furnace: [1.5, 1.4, 1.7, (b, o) => {
    const l = o.level || 1, w = l > 1 ? 1.7 : 1.35, h = l > 1 ? 1.75 : 1.2, d = l > 1 ? 1.35 : 1.15;
    b.box("brick", 0xe4ccc0, 0, 0, -0.1, w, h, d).box("rock", 0xb0a8a0, 0, 0, 0.1, w + 0.2, 0.16, d + 0.25).box("concrete", 0xb8aca0, 0, h, -0.1, w + 0.12, 0.09, d + 0.12);
    const z = d / 2 - 0.1, m = 0.5;
    b.box("*metal", IRON, 0, 0.3, z + 0.01, w * 0.62, 0.78, 0.06).box("!plain", 0xc83c08, 0, 0.36, z + 0.05, w * 0.44, 0.58, 0.02).box("!plain", EMBER, 0, 0.36, z + 0.06, w * 0.36, 0.4, 0.02).box("!plain", HOT, 0, 0.36, z + 0.07, w * 0.24, 0.22, 0.02).cyl("!plain", 0xc83c08, 0, m + 0.42, z + 0.05, w * 0.22, 0.02, 14, w * 0.22, E);
    b.frame(w * 0.33, 0.34, z + 0.08, 0, -1.9, 0, () => b.box("*metal", 0x59646b, -0.28, 0, 0, 0.56, 0.66, 0.05).box("*metal", GOLD, -0.5, 0.32, 0.04, 0.04, 0.12, 0.05));
    for (const y of l > 1 ? [0.2, 1.2] : [1.05]) b.box("*metal", IRON, 0, y, -0.1, w + 0.05, 0.08, d + 0.05);
    b.lathe("*metal", 0xb8703c, [[w * 0.52, 0], [w * 0.2, 0.5], [w * 0.16, 0.52], [0, 0.52]], 0, h + 0.09, -0.12, 4, 0, P / 4).cyl("*metal", 0x59646b, 0, h + 0.55, -0.12, 0.17, 2.9 - h, 10);
    // What stands around it: bellows, tongs, moulds with metal in them.
    b.box("wood", 0xc8a478, -w / 2 - 0.36, 0.4, 0, 0.44, 0.07, 0.6).box("fabric", 0x7a4632, -w / 2 - 0.36, 0.47, 0, 0.38, 0.2, 0.5).box("wood", 0xc8a478, -w / 2 - 0.36, 0.67, 0, 0.44, 0.05, 0.6); for (const x of [-0.16, 0.16]) b.box("wood", OAK, -w / 2 - 0.36 + x, 0, 0, 0.07, 0.4, 0.5);
    b.rod("*metal", STEEL, w / 2 + 0.16, 0.02, 0.2, w / 2 + 0.12, 1.15, -0.1, 0.02, 5).rod("*metal", IRON, w / 2 + 0.26, 0.02, 0.24, w / 2 + 0.16, 1.05, -0.12, 0.02, 5);
    for (let i = 0; i < 5; i++) b.ball("!plain", pick([EMBER, 0xe0480c, HOT]), wob(w * 0.3), 0.18, z + 0.16 + rand() * 0.1, 0.05, 0.03, 0.05, 5, 3);
    if (l > 1) b.cyl("*plain", 0xf0ece0, w * 0.3, 1.32, z + 0.03, 0.13, 0.04, 14, 0.13, E).box("*plain", RED, w * 0.3, 1.38, z + 0.07, 0.012, 0.09, 0.01, 0, 0, 0.6);
  }],
  // Boxes of boards full of ore: coal, iron, copper, by what he digs.
  orebins: [2.4, 0.8, 0.8, (b, o) => {
    const n = o.n || 3;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.8, [name, c] = [["*plain", [0x1c1e22, 0x33363c, 0x101214]], ["rock", [0xe08040, 0xb06a48, 0xf09a58]], ["rock", [0x58c0a0, 0x8a7a6c, 0x6fd0b0]]][i % 3];
      for (const s of [-1, 1]) b.box("wood", 0xa88860, x + s * 0.38, 0, 0, 0.05, 0.7, 0.76); b.box("wood", 0xb8966c, x, 0, 0.36, 0.76, 0.42, 0.05).box("wood", 0xa88860, x, 0, -0.36, 0.76, 0.7, 0.05).box("dirt", [0x1a1b1e, 0x74452f, 0x4a7a6c][i % 3], x, 0.02, 0, 0.7, 0.36, 0.66);
      heap(b, name, c, x, 0.4, 0, 0.5, 0.5, 11, 0.14);
    }
  }],
  ingots: [0.9, 0.7, 0.4, (b, o) => { b.box("wood", 0xb08a5c, 0, 0, 0, 0.9, 0.08, 0.66); bars(b, 0xaab6bd, -0.2, 0.08, 0, 3, 3); bars(b, o.rich ? 0x9fc6dc : 0xd0744a, 0.28, 0.08, 0, 2, 2); }],
  mould: [1.2, 0.7, 0.4, (b) => { b.box("wood", 0xb08a5c, 0, 0, 0, 1.2, 0.2, 0.7).box("dirt", 0xb09880, 0, 0.2, 0, 1.12, 0.03, 0.62); for (let i = 0; i < 4; i++) b.box("plain", 0x2a221c, -0.4 + i * 0.27, 0.225, 0, 0.2, 0.012, 0.5).box(i < 2 ? "!plain" : "*metal", [HOT, EMBER, 0x8a959b, 0xaab6bd][i], -0.4 + i * 0.27, 0.232, 0, 0.14, 0.014, 0.44); }],
  // ---------- the workshop ----------
  // The bench of the gunsmith: a green cloth, a vice, what he is at just now; with every level more stands and hangs there.
  // The anvil on its stump and a barrel to quench in: what is of iron is forged beside the furnace.
  anvil: [0.66, 0.5, 0.8, (b) => {
    b.lathe("bark", 0xe0b490, [[0.27, 0], [0.25, 0.46], [0, 0.46]], 0, 0, 0, 12).ring("*metal", IRON, 0, 0.37, 0, 0.262, 0.018, 0, 0, 0, 14, 5).box("*metal", 0x4d585f, 0, 0.46, 0, 0.34, 0.08, 0.24).box("*metal", 0x4d585f, 0, 0.54, 0, 0.19, 0.1, 0.15).box("*metal", 0x8d9aa1, -0.03, 0.64, 0, 0.5, 0.12, 0.2).lathe("*metal", 0x8d9aa1, [[0.075, 0], [0, 0.26]], 0.22, 0.7, 0, 10, 0, 0, -E);
    // A hammer on it, and a bar that still glows a little.
    b.box("grain", 0x9a6a42, 0.02, 0.765, 0.03, 0.34, 0.03, 0.035, 0, 0.5).box("*metal", 0x59666e, -0.12, 0.76, -0.05, 0.08, 0.07, 0.15, 0, 0.5).box("!plain", 0xe0480c, 0.09, 0.765, -0.05, 0.16, 0.025, 0.035, 0, -0.3);
  }],
  gunbench: [2, 1, 0.95, (b, o) => {
    const l = o.level || 1, w = 2;
    for (const x of [-0.86, 0.86]) b.box("grain", OAK, x, 0, 0, 0.2, 0.82, 0.8); b.box("grain", OAK, 0, 0.16, -0.1, 1.6, 0.06, 0.6).box("grain", HONEY, 0, 0.82, 0, w, 0.09, 0.94).box("fabric", 0x4f7a5a, -0.1, 0.912, 0.1, 1.15, 0.012, 0.56);
    for (let i = 0; i < 3; i++) b.box("grain", 0x8a6040, 0.56, 0.22 + i * 0.19, 0.4, 0.42, 0.17, 0.04).ball("*metal", GOLD, 0.56, 0.3 + i * 0.19, 0.44, 0.024, 0.024, 0.024, 6, 4);
    // On the cloth: a barrel, a lock, a spring.
    b.rod("*metal", 0x59666e, -0.5, 0.95, 0.18, 0.18, 0.95, 0.05, 0.022, 7).box("*metal", IRON, 0.22, 0.925, 0.16, 0.24, 0.06, 0.09, 0, 0.4).box("grain", 0x9a6a42, -0.36, 0.925, -0.06, 0.32, 0.05, 0.1, 0, -0.3); for (let i = 0; i < 5; i++) b.ring("*metal", STEEL, 0.1 + i * 0.03, 0.95, 0.3, 0.03, 0.007, 0, 0, E, 9, 4);
    b.box("*metal", 0x2f6f9a, 0.8, 0.91, 0.26, 0.18, 0.16, 0.26).box("*metal", 0x3f86b2, 0.8, 1.05, 0.2, 0.2, 0.1, 0.05).box("*metal", 0x3f86b2, 0.8, 1.05, 0.33, 0.2, 0.1, 0.05).rod("*metal", STEEL, 0.8, 1, 0.38, 0.8, 1, 0.56, 0.02, 6);
    lampOn(b, -0.88, 0.91, -0.34, 0.42); b.cyl("*metal", GOLD, 0.5, 0.91, -0.3, 0.06, 0.14, 9).cyl("*plain", RED, 0.34, 0.91, -0.32, 0.055, 0.12, 9).box("plain", 0xf0e8d4, 0.05, 0.93, -0.28, 0.24, 0.01, 0.18, 0, 0.2);
    // On the wall over it: his tools, more of them with every level.
    b.box("grain", 0x8a6040, 0, 1.25, -0.44, w - 0.1, 0.05, 0.05).box("grain", 0x8a6040, 0, 1.75, -0.44, w - 0.1, 0.05, 0.05);
    for (let i = 0; i < [3, 5, 7][l - 1]; i++) toolOn(b, -0.78 + i * (l > 2 ? 0.27 : 0.38), 1.34, -0.4, [0, 2, 1, 3, 2, 0, 1][i]);
    if (l > 1) { b.box("*plain", GREEN, -0.55, 0.91, -0.3, 0.26, 0.1, 0.3).rod("*metal", STEEL, -0.55, 1, -0.38, -0.55, 1.42, -0.38, 0.03, 8).box("*plain", GREEN, -0.55, 1.28, -0.28, 0.17, 0.2, 0.34).rod("*metal", STEEL, -0.55, 1.28, -0.16, -0.55, 1.1, -0.16, 0.018, 6); }
    if (l > 2) b.box("*metal", 0x6b767b, 0, 1.95, -0.2, 1.7, 0.16, 0.5).box("!plain", 0xffe2a8, 0, 1.94, -0.18, 1.4, 0.012, 0.2);
  }],
  // A case with little drawers for locks, springs and screws. Somebody has left two of them open.
  partscase: [1.5, 0.4, 1.5, (b) => {
    b.box("*plain", GREEN, 0, 0, -0.02, 1.5, 1.42, 0.34).box("grain", HONEY, 0, 1.42, -0.01, 1.54, 0.05, 0.4);
    for (let r = 0; r < 6; r++) for (let i = 0; i < 6; i++) { const out = (r === 4 && i === 1) || (r === 2 && i === 4) ? 0.12 : 0, x = -0.6 + i * 0.24, y = 0.09 + r * 0.215; b.box("*plain", [0x3f6f62, 0x467868, 0x38655a][(r * 5 + i) % 3], x, y, 0.155 + out, 0.215, 0.185, 0.03).box("*metal", GOLD, x, y + 0.075, 0.177 + out, 0.07, 0.02, 0.02).box("plain", 0xf0e8d4, x, y + 0.125, 0.172 + out, 0.1, 0.035, 0.004); if (out) b.box("plain", DARK, x, y + 0.02, 0.1, 0.19, 0.15, 0.12).ball("*metal", STEEL, x - 0.03, y + 0.16, 0.13, 0.03, 0.03, 0.03, 7, 5); }
    b.box("*metal", RED, -0.42, 1.47, 0, 0.42, 0.16, 0.24).rod("*metal", DARK, -0.56, 1.68, 0, -0.28, 1.68, 0, 0.014, 6).cyl("*metal", 0x8d9aa1, 0.35, 1.47, 0, 0.09, 0.2, 12).cyl("*plain", GOLD, 0.58, 1.47, 0.02, 0.06, 0.13, 10);
  }],
  dummy: [0.5, 0.5, 1.7, (b) => { b.cyl("grain", OAK, 0, 0, 0, 0.26, 0.05, 12).rod("grain", OAK, 0, 0, 0, 0, 1, 0, 0.04, 6).lathe("*plain", 0x5b7488, [[0.17, 0], [0.24, 0.24], [0.27, 0.44], [0.1, 0.56], [0, 0.57]], 0, 0.86, 0, 12, 0, 0, 0, 1, 0.66).box("*plain", 0x8fb0c8, 0, 1.12, 0.15, 0.34, 0.22, 0.05).lathe("*plain", 0x6d8799, [[0.13, 0], [0.15, 0.12], [0.1, 0.25], [0, 0.28]], 0, 1.46, 0, 12).box("plain", 0x14181a, 0, 1.56, 0.14, 0.2, 0.04, 0.03); for (const s of [-1, 1]) b.ball("*plain", 0x8fb0c8, s * 0.27, 1.32, 0, 0.11, 0.09, 0.12, 8, 5); }],
  target: [0, 0, 0, (b) => { for (const [r, c] of [[0.42, 0xf0e8d4], [0.32, RED], [0.22, 0xf0e8d4], [0.12, RED]]) b.cyl("plain", c, 0, 1.4 - r * 0, 0.05 + (0.42 - r) * 0.05, r, 0.02, 20, r, E); }, "wall"],
  // The table with the radio, and the box of the siren at the door.
  radiodesk: [1.4, 0.62, 1.1, (b) => {
    for (const x of [-0.6, 0.6]) b.box("grain", OAK, x, 0, 0, 0.09, 0.72, 0.54); b.box("grain", HONEY, 0, 0.72, 0, 1.4, 0.06, 0.62);
    b.box("*plain", 0x4a5a4a, -0.15, 0.78, -0.08, 0.72, 0.36, 0.34).box("*plain", 0x2a332c, -0.15, 0.82, 0.095, 0.64, 0.28, 0.01).cyl("!plain", 0xffd88a, -0.32, 0.97, 0.1, 0.075, 0.02, 14, 0.075, E); for (let i = 0; i < 4; i++) b.cyl("*metal", STEEL, -0.12 + i * 0.09, 0.86, 0.11, 0.024, 0.03, 8, 0.024, E); b.box("!plain", 0x7aff8a, 0.1, 1.02, 0.102, 0.05, 0.03, 0.01).box("!plain", 0xff6a4a, 0.02, 1.02, 0.102, 0.05, 0.03, 0.01);
    b.rod("*metal", STEEL, -0.46, 1.14, -0.14, -0.6, 2.05, -0.2, 0.01, 4).ring("*plain", DARK, 0.44, 0.84, 0.04, 0.1, 0.022, 0.5, 0, 0, 14, 5).box("plain", 0xf2ead6, 0.4, 0.785, 0.2, 0.24, 0.008, 0.18, 0, 0.2).lathe("*metal", DARK, [[0.05, 0], [0.02, 0.03], [0.02, 0.18], [0.04, 0.24], [0, 0.26]], 0.42, 0.78, -0.16, 9);
  }],
  // The plans of the house on a stand.
  easel: [0, 0, 0, (b) => { for (const [x, z, X] of [[-0.36, 0.1, -0.1], [0.36, 0.1, 0.1], [0, -0.36, 0]]) b.bar("grain", 0x9a6a42, x, 0, z, X, 1.72, -0.06, 0.05); b.box("grain", 0x8a5a38, 0, 0.72, 0.07, 0.86, 0.05, 0.1).frame(0, 0.76, 0.05, -0.12, 0, 0, () => b.box("plain", 0x2f5f98, 0, 0, 0, 0.8, 0.86, 0.02).box("grain", OAK, 0, 0.86, 0, 0.86, 0.04, 0.04).sign("plan", 0, 0.03, 0.013, 0.74)); }],
  sirenbox: [0, 0, 0, (b) => { b.box("*plain", RED, 0, 1, 0.09, 0.3, 0.42, 0.16).box("*metal", STEEL, 0, 1.05, 0.175, 0.2, 0.3, 0.012).rod("*metal", GOLD, 0.02, 1.16, 0.18, 0.02, 1.36, 0.3, 0.02, 6).ball("*plain", RED, 0.02, 1.37, 0.31, 0.045, 0.045, 0.045, 8, 5).rod("*plain", DARK, 0, 1.42, 0.06, 0, 2.5, 0.06, 0.016, 5); }],
  // At the foot of a bed, right up to the wall: a chest with bands of iron, a blanket folded on it. d: how deep.
  trunk: [1, 0.24, 0.45, (b, o) => { const d = o.d || 0.24, w = o.w || 1, c = o.hex ?? 0x8a5f3c; b.box("grain", c, 0, 0.03, 0, w - 0.04, 0.29, d - 0.02).box("grain", c, 0, 0.32, 0, w, 0.07, d); for (const x of [-0.32 * w, 0.32 * w]) b.box("*metal", IRON, x, 0.03, 0, 0.06, 0.365, d + 0.012); b.box("*metal", GOLD, 0, 0.25, 0, 0.1, 0.1, d + 0.016).soft("fabric", o.cloth ?? 0xc8b48c, -0.05, 0.385, 0, w * 0.5, 0.09, d * 0.86, 0.03); }],
  // ---------- the garage ----------
  carbench: [1.7, 0.7, 0.95, (b, o) => {
    for (const x of [-0.72, 0.72]) for (const z of [-0.26, 0.26]) b.box("*metal", 0x5d6b73, x, 0, z, 0.08, 0.84, 0.08); b.box("*metal", 0x5d6b73, 0, 0.22, 0, 1.4, 0.05, 0.5).box("grain", HONEY, 0, 0.84, 0, 1.7, 0.08, 0.7);
    b.box("*plain", RED, -0.5, 0.92, -0.1, 0.44, 0.2, 0.24).box("*plain", 0xd85a48, -0.5, 1.12, -0.1, 0.46, 0.03, 0.26).box("*metal", 0x2f6f9a, 0.62, 0.92, 0.12, 0.18, 0.18, 0.28).rod("*metal", STEEL, 0.62, 1.02, 0.24, 0.62, 1.02, 0.44, 0.02, 6); for (let i = 0; i < 4; i++) b.cyl("*plain", [GOLD, GREEN, STEEL, 0xb5562c][i], -0.1 + i * 0.14, 0.92, -0.2, 0.05, 0.12 + (i % 2) * 0.05, 9);
    b.box("*metal", STEEL, 0.05, 0.925, 0.14, 0.34, 0.02, 0.05, 0, 0.4).box("*metal", STEEL, 0.1, 0.925, 0.22, 0.26, 0.02, 0.04, 0, -0.3).box("*plain", RED, -0.35, 0.27, 0, 0.4, 0.24, 0.4).cyl("*plain", 0x3c6a86, 0.3, 0.27, 0, 0.14, 0.28, 11);
    if (o.level > 1) { b.box("*metal", 0x6b767b, 0, 1.95, 0, 1.4, 0.1, 0.3).box("!plain", 0xffeec8, 0, 1.935, 0, 1.2, 0.012, 0.16); }
  }],
  // A chest with drawers and wheels, on it what the car can be painted with.
  toolchest: [0.9, 0.5, 1, (b, o) => { b.box("*plain", RED, 0, 0.1, 0, 0.9, 0.84, 0.48).box("*metal", DARK, 0, 0.94, 0, 0.94, 0.04, 0.52); for (let i = 0; i < 5; i++) b.box("*plain", 0xd0402e, 0, 0.14 + i * 0.16, 0.245, 0.84, 0.14, 0.015).box("*metal", STEEL, 0, 0.21 + i * 0.16, 0.26, 0.5, 0.025, 0.02); for (const x of [-0.36, 0.36]) b.cyl("plain", DARK, x, 0, 0.12, 0.05, 0.1, 8); if (o.paint) [0xe05a1c, 0xa8202a, 0x2a62b8, 0xe8e0cc, 0x64842c].forEach((c, i) => b.cyl("*metal", STEEL, -0.32 + i * 0.16, 0.98, wob(0.1), 0.06, 0.13, 10).cyl("*plain", c, -0.32 + i * 0.16, 1.11, 0, 0.056, 0.01, 10)); }],
  // Under the car: a pit with a lamp in it, stripes around it. hoist: two posts with arms that would carry it.
  pit: [0, 0, 0, (b, o) => {
    const w = 0.95, d = 3.6; b.box("plain", 0x15181a, 0, 0.004, 0, w, 0.004, d).box("!plain", 0xc88a3c, 0, 0.009, -d * 0.28, w * 0.5, 0.003, 0.3).box("!plain", 0xc88a3c, 0, 0.009, d * 0.28, w * 0.5, 0.003, 0.3);
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) b.box("*plain", i % 2 ? DARK : 0xf0b82c, s * (w / 2 + 0.05), 0, -d / 2 + (d * (i + 0.5)) / 12, 0.1, 0.02, d / 12);
    if (o.hoist) for (const s of [-1, 1]) { b.box("*plain", 0x2f6fa8, s * 1.42, 0, 0, 0.3, 2.5, 0.34).box("*plain", 0xf0b82c, s * 1.42, 0, 0, 0.36, 0.12, 0.5).box("*metal", DARK, s * 1.26, 0.4, 0, 0.04, 1.9, 0.16); for (const z of [-0.8, 0.8]) b.bar("*plain", 0x2f6fa8, s * 1.26, 0.12, 0, s * 0.62, 0.12, z, 0.1, 0.09); }
    if (o.hoist) b.box("*plain", 0x2f6fa8, 0, 2.5, 0, 3.14, 0.16, 0.3);
  }],
  engine: [0.7, 0.7, 1, (b) => { for (const x of [-0.24, 0.24]) b.bar("*metal", 0x3f6f9a, x, 0, -0.3, x * 0.7, 0.5, 0, 0.06).bar("*metal", 0x3f6f9a, x, 0, 0.3, x * 0.7, 0.5, 0, 0.06); b.box("*metal", 0x6d777c, 0, 0.5, 0, 0.5, 0.3, 0.44); for (const s of [-1, 1]) b.frame(s * 0.16, 0.78, 0, 0, 0, s * -0.5, () => b.box("*plain", RED, 0, 0, 0, 0.18, 0.2, 0.42)); b.cyl("*metal", 0x9aa6ac, 0, 0.92, 0, 0.16, 0.1, 12).cyl("*metal", 0xc9a24a, 0, 0.56, 0.24, 0.12, 0.05, 12, 0.12, E); }],
  bottles: [0.5, 0.3, 1.3, (b) => { for (const [x, c] of [[-0.13, 0x2f6fa8], [0.13, RED]]) b.lathe("*plain", c, [[0.11, 0], [0.11, 1], [0.06, 1.12], [0.03, 1.14], [0, 1.14]], x, 0.04, 0, 11).cyl("*metal", GOLD, x, 1.16, 0, 0.04, 0.1, 7); b.box("*metal", DARK, 0, 0, 0, 0.5, 0.05, 0.3); }],
  neon: [0, 0, 0, (b) => { b.box("plain", 0x16191b, 0, 1.55, 0.05, 1.5, 0.62, 0.05); for (const [x, y, w, r] of [[-0.3, 1.96, 0.56, 0.18], [0, 1.86, 0.3, -0.95], [0.3, 1.76, 0.56, 0.18]]) b.box("!plain", 0xffc42c, x, y - 0.05, 0.09, w, 0.08, 0.025, 0, 0, r); b.box("!plain", 0xff5a2a, 0, 2.12, 0.08, 1.4, 0.03, 0.02).box("!plain", 0xff5a2a, 0, 1.57, 0.08, 1.4, 0.03, 0.02); }, "wall"],
  flags: [0, 0, 0, (b, o) => { const w = o.w || 3; for (let i = 0; i < 10; i++) { const x = -w / 2 + (w * (i + 0.5)) / 10; b.box("fabric", i % 2 ? 0xf0e8d4 : 0x1f2223, x, 2.2 - Math.sin(((i % 5) / 4) * P) * 0.12, 0.06, w / 13, 0.2, 0.012, 0, 0, wob(0.1)); } }, "wall"],
};
void wheel;

// ---------- the four big ones ----------
// Each of them is one thing with a part that moves. work(on, clock): how busy its master is, true at a blow of the hammer or a
// stroke of the saw, spot: where that is, smoke: the top of its chimney, stock(n): how much lies in the storehouse, from 0 to 4.
const grp = (draw) => { const b = new Batch(); b.at(0, 0).on({ name: "thing" }, () => draw(b)); const g = b.mesh(); return g; };
const joint = (x, y, z, draw) => { const g = grp(draw); g.position.set(x, y, z); return g; };
const glowing = (list) => { const m = shine(list); m.material = m.material.clone(); return m; };
const BIG = {
  // The great furnace against the west wall, the sand before it, the ladle on its crane.
  smeltery() {
    const root = grp((b) => {
      const X = -0.74, Z = -2.15, S = -0.11, V = 0.42;
      b.box("rock", 0xb0a8a0, X, 0, Z + 0.1, 2.7, 0.16, 1.9).box("brick", 0xe0c8bc, X, 0, Z, 2.4, 1.3, 1.6).box("brick", 0xd0b4a6, X, 1.3, Z, 2.1, 0.7, 1.45).lathe("brick", 0xd8bcae, [[1.42, 0], [0.62, 0.75], [0, 0.75]], X, 2, Z, 4, 0, P / 4, 0, 1, 0.8);
      for (const y of [0.3, 1.24, 1.92]) b.box("*metal", IRON, X, y, Z, y > 1.5 ? 2.16 : 2.46, 0.1, y > 1.5 ? 1.5 : 1.66);
      const z = Z + 0.82; b.box("*metal", DARK, X, 0.2, z, 1.35, 1.0, 0.08).box("!plain", 0xb83206, X, 0.26, z + 0.05, 1.05, 0.8, 0.02).box("!plain", EMBER, X, 0.26, z + 0.06, 0.86, 0.56, 0.02).box("!plain", HOT, X, 0.26, z + 0.07, 0.62, 0.34, 0.02).box("!plain", 0xfff0c0, X, 0.26, z + 0.08, 0.36, 0.18, 0.02).box("*metal", 0x59646b, X, 1.24, z + 0.06, 1.2, 0.55, 0.06).box("*metal", GOLD, X, 1.46, z + 0.1, 0.44, 0.05, 0.04);
      for (const s of [-1, 1]) b.cyl("*metal", 0xb8703c, X + s * 1.32, 0.2, Z + 0.2, 0.13, 2.1, 10).ring("*metal", GOLD, X + s * 1.32, 1.1, Z + 0.2, 0.14, 0.025, 0, 0, 0, 12, 5);
      heap(b, "!plain", [EMBER, 0xe0480c, HOT], X, 0.17, z + 0.24, 0.9, 0.16, 8, 0.07);
      // The bed of sand with its moulds: white where metal has just run in, grey where it is cold.
      b.box("rock", 0xa89c94, S, 0, V, 2.0, 0.3, 1.3).box("dirt", 0xa08c78, S, 0.3, V, 1.84, 0.03, 1.14);
      for (let i = 0; i < 6; i++) { const u = S - 0.75 + i * 0.3; b.box("plain", 0x2a221c, u, 0.325, V + 0.07, 0.24, 0.012, 0.86).box(i < 4 ? "!plain" : "*metal", [0xfff0c0, HOT, EMBER, 0xb83206, 0x8a959b, 0xaab6bd][i], u, 0.333, V + 0.07, 0.17, 0.014, 0.78); }
      // A lip under its mouth: from there on the ladle carries it, and between furnace and sand one walks through.
      b.box("!plain", HOT, -0.44, 0.336, V - 0.47, 1.1, 0.014, 0.07).box("*metal", DARK, X, 0.42, z + 0.2, 0.3, 0.1, 0.34, 0.14);
      // The crane stands in the corner beside the furnace, its arm reaches over the sand.
      b.box("*plain", 0xe07a2a, -1.95, 0, -1.05, 0.18, 2.42, 0.18).box("*plain", 0xe07a2a, -1.12, 2.3, -0.56, 0.14, 0.16, 2.1, 0, 1.03).bar("*plain", 0xb85a1e, -1.95, 1.6, -1.05, -1.42, 2.28, -0.74, 0.08);
      bars(b, 0xaab6bd, S - 0.52, 0.02, 1.38, 3, 4, E); bars(b, 0xd0744a, S, 0.02, 1.38, 3, 2, E); bars(b, 0x7f9fbc, S + 0.52, 0.02, 1.38, 3, 3, E);
    });
    const ladle = joint(-0.25, 1.42, -0.18, (b) => b.lathe("*metal", 0x4a4340, [[0.2, -0.24], [0.28, 0.24], [0.25, 0.24], [0.2, 0.05], [0, 0.05]], 0, 0, 0, 12).ring("*metal", IRON, 0, 0.22, 0, 0.29, 0.03, 0, 0, 0, 14, 5).cyl("!plain", HOT, 0, 0.17, 0, 0.23, 0.02, 12)), chain = joint(-0.25, 1.66, -0.18, (b) => { for (let i = 0; i < 6; i++) b.box("*metal", STEEL, 0, i * 0.115, 0, i % 2 ? 0.05 : 0.02, 0.12, i % 2 ? 0.02 : 0.05); }), run = joint(0.05, 0.34, -0.18, (b) => b.cyl("!plain", HOT, 0, 0, 0, 0.028, 1.0, 7).ball("!plain", 0xfff0c0, 0, 0.01, 0, 0.12, 0.04, 0.12, 8, 4));
    const glow = glowing([[0xff6a1c, -0.74, 0.09, -0.8, 3.6, 2.6, true], [0xff7a24, -0.14, 0.35, 0.46, 3, 2.4, true], [0xff8a34, -0.74, 0.8, -1.15, 2.4, 2]]);
    root.add(ladle, chain, run, glow);
    Object.assign(root.userData, { work(on, clock) { run.visible = on > 0.5; ladle.rotation.z = -0.62 * on; glow.material.opacity = 0.4 + on * (0.36 + Math.sin(clock * 7) * 0.05 + Math.sin(clock * 17.3) * 0.03); }, smoke: [-0.74, 7.9, -2.3] });
    return root;
  },
  // The forge under its hood, the anvil in the middle, the great hammer with its red wheel.
  smithy() {
    const HX = -2.15, HZ = -1.19;
    const root = grp((b) => {
      const X = 0.86, Z = -3.87;
      b.box("rock", 0xb8b0a8, X, 0, Z, 1.46, 0.86, 1.1).box("*metal", DARK, X, 0.86, Z, 1.54, 0.09, 1.18).box("!plain", 0x8a2006, X, 0.95, Z, 1.1, 0.02, 0.76);
      heap(b, "!plain", [EMBER, HOT, 0xe0480c], X, 0.95, Z, 0.8, 0.5, 16, 0.09); heap(b, "plain", [0x1b1715, 0x2a2420], X, 0.95, Z, 0.94, 0.66, 10, 0.09); b.ball("!plain", 0xfff0c0, X, 0.99, Z + 0.03, 0.22, 0.06, 0.16, 8, 4);
      b.lathe("*metal", 0x5b5560, [[1.02, 0], [0.42, 0.75], [0, 0.75]], X, 1.72, Z - 0.05, 4, 0, P / 4, 0, 1, 0.7).box("*metal", 0xb8703c, X, 1.66, Z - 0.05, 1.5, 0.07, 1.08); for (const s of [-1, 1]) b.box("*metal", DARK, X + s * 0.68, 0.95, Z + 0.46, 0.06, 0.74, 0.06);
      b.box("rock", 0xb8b0a8, X, 2.45, Z - 0.1, 0.62, 0.6, 0.58);
      // The anvil on its stump, a barrel to quench in.
      b.lathe("bark", 0xe0b490, [[0.34, 0], [0.31, 0.52], [0, 0.52]], 0, 0, 0, 12).ring("*metal", IRON, 0, 0.42, 0, 0.325, 0.02, 0, 0, 0, 14, 5).box("*metal", 0x4d585f, 0, 0.52, 0, 0.42, 0.1, 0.3).box("*metal", 0x4d585f, 0, 0.62, 0, 0.24, 0.12, 0.18).box("*metal", 0x8d9aa1, -0.03, 0.74, 0, 0.62, 0.15, 0.24).lathe("*metal", 0x8d9aa1, [[0.09, 0], [0, 0.32]], 0.28, 0.82, 0, 9, 0, 0, -E).box("!plain", HOT, -0.1, 0.892, 0.01, 0.4, 0.03, 0.06, 0, 0.3);
      const BX = 0.93, BZ = -0.02; b.lathe("wood", 0xc09468, [[0.25, 0], [0.3, 0.34], [0.26, 0.66], [0.23, 0.66], [0.23, 0.6], [0, 0.6]], BX, 0, BZ, 12).cyl("*plain", 0x2f6a80, BX, 0.6, BZ, 0.23, 0.01, 12); for (const y of [0.16, 0.48]) b.ring("*metal", IRON, BX, y, BZ, 0.29, 0.018, 0, 0, 0, 14, 5); b.rod("*metal", 0x59666e, BX + 0.05, 0.4, BZ - 0.05, BX + 0.23, 1.05, BZ - 0.01, 0.018, 5);
      // The hammer: a frame of iron like a bent arm.
      b.box("*metal", 0x4a545c, HX, 0, HZ, 1.3, 0.26, 1.35).box("*plain", 0x4f8272, HX, 0.26, HZ - 0.4, 0.6, 1.95, 0.42).box("*plain", 0x4f8272, HX, 1.98, HZ, 0.52, 0.42, 1.1).box("*metal", 0x59666e, HX, 0.26, HZ + 0.32, 0.5, 0.42, 0.48).box("*metal", STEEL, HX, 0.68, HZ + 0.32, 0.42, 0.06, 0.4).box("!plain", HOT, HX + 0.05, 0.74, HZ + 0.34, 0.6, 0.07, 0.14).box("*metal", GOLD, HX, 2.12, HZ + 0.56, 0.36, 0.16, 0.02);
      for (const s of [-1, 1]) b.box("*plain", 0x3a6256, HX + s * 0.2, 1.4, HZ + 0.32, 0.08, 0.66, 0.34);
    });
    const ram = joint(HX, 1.05, HZ + 0.32, (b) => b.box("*metal", STEEL, 0, -0.02, 0, 0.26, 0.86, 0.26).box("*metal", 0x59666e, 0, -0.24, 0, 0.4, 0.22, 0.36)), wheel2 = joint(HX + 0.52, 0.95, HZ - 0.3, (b) => { b.ring("*plain", RED, 0, 0, 0, 0.5, 0.05, 0, 0, E, 20, 6).cyl("*metal", IRON, 0, -0.12, 0, 0.1, 0.24, 9, 0.1, 0, 0, E); for (let i = 0; i < 3; i++) b.box("*plain", RED, 0, -0.48, 0, 0.05, 0.96, 0.08, (i * P) / 3); });
    const glow = glowing([[0xff6a1c, 0.86, 0.09, -2.72, 3.6, 2.6, true], [0xffa050, 0.1, 0.095, 0.4, 3.4, 2, true], [0xff8a34, 0.86, 1.1, -3.32, 2, 1.5], [0xff7a24, HX, 0.85, HZ + 0.6, 1.2, 1]]);
    root.add(ram, wheel2, glow);
    let was = 0;
    Object.assign(root.userData, { work(on, clock) {
      const u = (clock * 0.9) % 1, up = on * (u < 0.72 ? (u / 0.72) ** 1.4 : Math.max(0, 1 - (u - 0.72) / 0.07));
      ram.position.y = 1.02 + up * 0.44;
      if (on) wheel2.rotation.x = clock * 3.4;
      glow.material.opacity = 0.42 + on * (0.28 + Math.sin(clock * 6.1) * 0.05 + Math.sin(clock * 15.7) * 0.03);
      const hit = on > 0.5 && was < 0.79 && u >= 0.79;
      was = u;
      return hit;
    }, spot: [HX, 0.8, HZ + 0.36], spark: [0xffd060, 0xffb040, 0xfff0b0], sound: "anvil", smoke: [0.86, 6.4, -3.82] });
    return root;
  },
  // The gang saw: a gate of beams with six blades, and the log that comes through it on its carriage.
  sawmill() {
    const root = grp((b) => {
      for (const z of [-0.28, 0.28]) b.box("*metal", 0x8f9aa0, 0, 0.34, z, 4.75, 0.07, 0.06);
      for (let i = 0; i < 8; i++) if (i !== 3 && i !== 4) b.box("wood", 0xb08a5c, -2.24 + i * 0.64, 0, 0, 0.13, 0.34, 0.8);
      for (const z of [-0.66, 0.66]) { b.box("wood", 0xc08a54, 0, 0, z, 0.95, 0.28, 0.32).box("*plain", 0x4f8a5c, 0, 0.28, z, 0.32, 1.72, 0.24).box("*metal", IRON, 0, 1.94, z, 0.38, 0.12, 0.3); for (const s of [-1, 1]) b.bar("*plain", 0x3a6a46, s * 0.42, 0.28, z, s * 0.1, 1.25, z, 0.09); }
      b.box("*plain", 0x4f8a5c, 0, 2, 0, 0.38, 0.22, 1.62).box("*metal", GOLD, 0.2, 2.05, 0, 0.012, 0.12, 0.8).cyl("*metal", 0x3f6f86, -0.62, 0.14, -0.86, 0.28, 0.5, 12, 0.28, 0, 0, E).box("*metal", GOLD, 0, 1.0, 0.79, 0.24, 0.16, 0.02);
      b.lathe("straw", 0xf8e0b0, [[0.6, 0], [0.32, 0.18], [0, 0.3]], 0.3, 0, 1.15, 10); for (let i = 0; i < 40; i++) b.box("wood", pick(FRESH), wob(5), 0.004, wob(3), 0.05 + rand() * 0.14, 0.012, 0.03, 0, rand() * 3);
    });
    const sash = joint(0, 0.98, 0, (b) => { for (const y of [-0.58, 0.54]) b.box("*metal", 0x7d8a90, 0, y, 0, 0.18, 0.1, 0.96); for (const z of [-0.45, 0.45]) b.box("*metal", 0x7d8a90, 0, -0.6, z, 0.12, 1.2, 0.07); for (let i = 0; i < 6; i++) b.box("*metal", 0xe6eef2, 0.02, -0.54, -0.3 + i * 0.12, 0.14, 1.08, 0.016); });
    const beam = joint(0, 0, 0, (b) => { log(b, -1.2, 0.64, 0, 0.26, 2); for (let i = 0; i < 4; i++) b.box("wood", FRESH[i], 0.9, 0.44, -0.2 + i * 0.135, 2.05, 0.4 - Math.abs(i - 1.5) * 0.07, 0.085); for (const x of [-1.9, -0.5]) b.box("*plain", RED, x, 0.38, 0, 0.17, 0.1, 0.82); });
    const wheel2 = joint(0, 0.62, 0.92, (b) => { b.ring("*plain", RED, 0, 0, 0, 0.46, 0.05, E, 0, 0, 20, 6).cyl("*metal", IRON, 0, -0.12, 0, 0.1, 0.24, 9, 0.1, E); for (let i = 0; i < 3; i++) b.box("*plain", RED, 0, -0.44, 0, 0.09, 0.88, 0.06, 0, 0, (i * P) / 3); });
    root.add(sash, beam, wheel2);
    let seen = 0;
    Object.assign(root.userData, { work(on, clock) {
      sash.position.y = 0.98 + (on ? Math.sin(clock * 11) * 0.2 : 0);
      if (on) wheel2.rotation.z = -clock * 11;
      const u = (clock * 0.07) % 1, far = u < 0.86 ? u / 0.86 : 1 - (u - 0.86) / 0.14;
      beam.position.x += ((on ? -0.3 + far * 0.65 : 0) - beam.position.x) * 0.2;
      const hit = on > 0.5 && Math.floor(clock * 2.2) !== seen;
      seen = Math.floor(clock * 2.2);
      return hit;
    }, spot: [0.35, 0.6, 0], spark: [0xf0d8a8, 0xe2c188, 0xfff0cc], sound: "handsaw" });
    return root;
  },
  // Racks along the walls and stacks in the middle: what lies there shows how full the storehouse is.
  barn(grade, fill) {
    const tops = grade ? [0.16, 0.86, 1.56, 2.26] : [0.16, 0.86, 1.56], places = [], add = (x, y, z, w, when) => places.push({ x, y, z, w, when });
    const root = grp((b) => {
      const rack = (x, z, n, turn) => b.frame(x, 0, z, 0, turn, 0, () => { const w = n * 0.82; for (const y of tops) b.box("wood", 0xc09a6c, 0, y - 0.05, 0, w, 0.05, 0.66); for (let i = 0; i <= n; i += 2) for (const v of [-0.3, 0.3]) b.box("*metal", 0x4f7a86, -w / 2 + Math.min(i, n) * 0.82 + (i ? (i >= n ? -0.04 : 0) : 0.04), 0, v, 0.07, grade ? 2.5 : 1.9, 0.07); });
      rack(0, -2.8, 10, 0); rack(-4, 0.2, 5, E); rack(1.9 + 1.6, 2.75, 2, 0);
      for (const x of [-1.6, 1.4]) for (let i = 0; i < 4; i++) b.box("wood", 0xb08a5c, x, 0, -0.75 + i * 0.32, 1.2, 0.11, 0.22);
    });
    apart(7701, () => {
      for (const y of tops) { for (let i = 0; i < 10; i++) add(-3.7 + i * 0.82, y, -2.8, 0.56, rand()); for (let i = 0; i < 5; i++) add(-4, y, 0.2 - 1.64 + i * 0.82, 0.54, rand()); for (let i = 0; i < 2; i++) add(3.1 + i * 0.82, y, 2.75, 0.54, rand()); }
      for (const x of [-1.6, 1.4]) { [[-0.29, -0.55], [0.29, -0.55], [-0.29, 0.05], [0.29, 0.05]].forEach(([u, v], i) => { add(x + u, 0.12, -0.02 + v, 0.52, 0.05 + i * 0.13); add(x + u * 0.96, 0.6, -0.02 + v * 0.96, 0.48, 0.5 + i * 0.1); }); add(x, 1.05, -0.27, 0.5, 0.92); }
      places.sort((a, b) => a.when - b.when);
    });
    const parts = [0, 1, 2, 3].map((q) => grp((b) => apart(7702 + q, () => places.forEach((o, i) => { if (Math.floor((i * 4) / places.length) === q) { b.at(o.x, o.z, wob(0.2), o.y); GOODS[Math.floor(rand() * GOODS.length)](b, o.w); } }))));
    root.add(...parts);
    const stock = (n) => parts.forEach((m, i) => (m.visible = i < n));
    stock(fill || 0);
    root.userData.stock = stock;
    return root;
  },
};
const GOODS = [
  (b, w) => { const h = w * 0.78, c = pick([0xf0d2a0, 0xdcb884, 0xe8c890]); b.box("wood", c, 0, 0, 0, w, h, w * 0.84); for (const y of [0.03, h - 0.09]) b.box("wood", 0xa8804c, 0, y, 0, w * 1.04, 0.06, w * 0.88); },
  (b, w) => { b.soft("canvas", pick([0xe8dcb4, 0xd8c898]), 0, 0, 0, w * 0.94, w * 0.66, w * 0.72, 0.14, 0, 0, wob(0.1)).ball("plain", 0x6a4a2a, 0, w * 0.68, 0, 0.06, 0.05, 0.06, 6, 4); },
  (b, w) => { const h = w * 0.66; b.box("*plain", pick([0xc09058, 0xb07f4a, 0xcfa06a]), 0, 0, 0, w * 0.92, h, w * 0.76).box("*plain", 0xe8d8b0, 0, h, 0, w * 0.16, 0.006, w * 0.76); },
  (b, w) => { b.cyl("*plain", pick([0x2f6f9a, RED, 0x4f7f4a, GOLD]), 0, 0, 0, w * 0.4, w * 1.02, 12).cyl("*metal", DARK, 0, w * 1.02, 0, w * 0.32, 0.015, 12).ring("*plain", STEEL, 0, w * 0.5, 0, w * 0.41, 0.014, 0, 0, 0, 14, 4); },
  (b, w) => bars(b, pick([0xaab6bd, 0xd0744a, 0x7f9fbc]), 0, 0, 0, 3, 3, wob(0.2)) && b,
  (b, w) => { b.box("*plain", 0xb08655, 0, 0, 0, w * 0.94, 0.05, w * 0.7); for (let i = 0; i < 6; i++) b.cyl("*plain", pick([0xc23a24, 0xd8902c, 0x4a7a4a, 0xe0d8c8]), ((i % 3) - 1) * w * 0.29, 0.05, (i > 2 ? 0.17 : -0.17) * w * 1.1, w * 0.12, 0.2, 9); },
  (b, w) => { for (let i = 0; i < 3; i++) b.box("wood", pick(FRESH), wob(0.03), i * 0.09, wob(0.04), w * 0.96, 0.075, w * 0.74); },
];
// grade: how good it is, fill: how much lies in the storehouse.
export const machine = (t, grade = 0, fill = 0) => apart(9100 + Object.keys(BIG).indexOf(t) * 37, () => BIG[t](grade, fill));
// What moves in them, in every picture. on: how busy they are in there, from 0 to 1. True at a blow of the hammer or a stroke
// of the saw.
export function stir(o, on, clock, dt) {
  o.busy = (o.busy ?? on) + (on - (o.busy ?? on)) * Math.min(1, dt * 2.5);
  return !!o.g.userData.work?.(o.busy < 0.02 ? 0 : o.busy, clock);
}
