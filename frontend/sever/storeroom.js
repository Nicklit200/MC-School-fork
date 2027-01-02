// The storehouse as he sees it when he walks in: boards, racks, a stall, rails and boxes, and in them everything he owns. Where nothing hangs
// the board is just a board: nothing tells him what he could have there. What he brings jumps out of his backpack to its place, one after the other, as soon as he stands in
// the room, and what he takes is gone from there. Where everything stands: storeplan.js, how each thing looks: storegoods.js.
import * as T from "three";
import { Batch, MAT } from "./batch.js";
import { apart } from "./dice.js";
import { kit } from "./props.js";
import { rareOf } from "./rarity.js";
import { play } from "./sound.js";
import { WINGS, inside } from "./plot.js";
import { ORDER, SIZE, createPlaces, planOf, roomOf, scene as contents, single, spotIn } from "./storeplan.js";
import { baked, clothes, draw, isWorn, scaleOf } from "./storegoods.js";
import { looks as lookOf, modsOf } from "./gunmods.js";

const P = Math.PI, E = P / 2, { abs, cos, hypot, max, min, sin } = Math, { pick, wob } = kit;
// Everything stands on the floor of the house.
const FLOOR = 0.1;
const OAK = 0x9a6a42, WALNUT = 0x5a3c28, PALE = 0xe0b67c, CREAM = 0xf0e3c8, IRON = 0x353c42, BRASS = 0xd6a850, FELT = 0x2f5146, WINE = 0x74241f, PEG = 0x3d6c68;

// ---------- the furniture ----------
// In the frame of a unit: x along it, z away from its back, as in storeplan.js.
const at = (b, q, u = 0, v = 0, y = 0) => { const [x, z] = spotIn(q, u, v); return b.at(x, z, q.turn, y); };
// Boards side by side, upright, each of them a little different.
const planks = (b, m, hexes, x, y, z, w, h, d, n) => { for (let i = 0; i < n; i++) b.box(m, hexes[i % hexes.length], x - w / 2 + (w * (i + 0.5)) / n, y, z, w / n - 0.006, h, d); };
const frame = (b, hex, x, y, z, w, h, t = 0.06, m = "grain") => { for (const s of [-1, 1]) b.box(m, hex, x + s * (w / 2 + t / 2), y - t, z, t, h + 2 * t, 0.06).box(m, hex, x, s > 0 ? y + h : y - t, z, w, t, 0.06); };
// An open box: four sides and a dark bottom.
function open(b, m, hex, x, y, z, w, h, d, dark = 0x2a2018, t = 0.022) {
  b.box(m, hex, x, y, z + d / 2 - t / 2, w, h, t).box(m, hex, x, y, z - d / 2 + t / 2, w, h, t).box("plain", dark, x, y + 0.004, z, w - 2 * t, 0.01, d - 2 * t);
  for (const s of [-1, 1]) b.box(m, hex, x + s * (w / 2 - t / 2), y, z, t, h, d - 2 * t);
}
const lampOver = (b, x, y, z, w) => b.box("*metal", BRASS, x, y + 0.03, z - 0.14, 0.03, 0.03, 0.3).box("*metal", BRASS, x, y, z, w, 0.045, 0.08).box("!plain", 0xffe0a0, x, y - 0.012, z, w * 0.94, 0.014, 0.055);

const DRAW = {
  // A dark wall of boards with three fields: green felt for blades and for guns, red in the middle for the rarest, and a small lamp over it.
  arms(b, q, { level, room: R }) {
    const fine = level > 3, top = R.top, w = q.w, L = -w / 2 + q.pole, hue = fine ? [0x4a3020, 0x53371f, 0x432b1c] : [0x7d5a3c, 0x866244, 0x735237];
    at(b, q);
    planks(b, "grain", hue, 0, 0, -0.03, w, top, 0.06, Math.round(w / 0.2));
    b.box("grain", fine ? WALNUT : OAK, 0, 0, 0.012, w, 0.16, 0.05);
    for (let i = 0; i < 3; i++) {
      const x = L + q.third * (i + 0.5), red = i === 1, fw = q.third - 0.1;
      b.box("fabric", red ? WINE : FELT, x, 0.27, 0.004, fw, top - 0.44, 0.022);
      frame(b, red && fine ? BRASS : OAK, x, 0.27, 0.012, fw, top - 0.44, red && fine ? 0.026 : 0.034, red && fine ? "*metal" : "grain");
    }
    // The long ones stand in a rack of their own.
    b.box("grain", OAK, -w / 2 + q.pole / 2, 0.12, 0.1, q.pole - 0.02, 0.07, 0.2).box("grain", OAK, -w / 2 + q.pole / 2, 1.3, 0.04, q.pole - 0.02, 0.06, 0.05);
  },
  // A board with holes.
  tools(b, q, { level, room: R }) {
    at(b, q);
    planks(b, "grain", level > 3 ? [0x4a3020, 0x53371f] : [0x7d5a3c, 0x866244], 0, 0, -0.03, q.w, R.top, 0.06, Math.round(q.w / 0.2));
    b.box("plain", PEG, 0, 0.3, 0.004, q.w - 0.12, R.top - 0.5, 0.022);
    frame(b, OAK, 0, 0.3, 0.012, q.w - 0.12, R.top - 0.5, 0.034);
    for (let i = 0; i < Math.round(q.w / 0.16) - 1; i++) for (let j = 0; j < 10; j++) b.box("plain", 0x254744, -q.w / 2 + 0.16 + i * 0.16, 0.42 + j * 0.17, 0.016, 0.018, 0.018, 0.001);
  },
  stand(b, q) { at(b, q, 0, q.d / 2); open(b, "grain", OAK, 0, 0, 0, q.w, 0.42, q.d, 0x1c1510, 0.035); b.box("grain", OAK, 0, 0.3, 0, 0.03, 0.12, q.d - 0.06).box("*metal", IRON, 0, 0.1, q.d / 2 + 0.004, q.w + 0.01, 0.05, 0.01).box("*metal", IRON, q.w / 2 + 0.004, 0.1, 0, 0.01, 0.05, q.d); },
  barrel(b, q) { at(b, q, 0, q.d / 2); const r = q.w / 2; b.lathe("wood", 0xd09a62, [[r * 0.82, 0], [r, q.h * 0.3], [r, q.h * 0.7], [r * 0.86, q.h], [r * 0.72, q.h], [r * 0.7, q.h * 0.72], [0, q.h * 0.7]], 0, 0, 0, 14); for (const y of [0.14, 0.44, 0.78]) b.lathe("*metal", IRON, [[r * (y === 0.44 ? 1.02 : 0.99), q.h * y], [r * (y === 0.44 ? 1.02 : 0.98), q.h * (y + 0.08)]], 0, 0, 0, 14); },
  // A long crate of the army, straw in it.
  crate(b, q) { at(b, q, 0, q.d / 2); open(b, "plank", 0x6f7a4c, 0, 0, 0, q.w, q.h, q.d, 0xb89a58, 0.03); for (const s of [-1, 1]) b.box("plank", 0x58633a, s * (q.w / 2 - 0.1), 0, q.d / 2 + 0.008, 0.07, q.h + 0.01, 0.018); b.box("plain", 0xe8d8a0, 0, q.h * 0.35, q.d / 2 + 0.002, 0.3, 0.05, 0.003); },
  // Steps like those of a stall at the market. Down in front crates, above them boards.
  food(b, q, { level }) {
    const paint = level > 3 ? [CREAM, 0x4c8a80] : [PALE, OAK], w = q.w;
    at(b, q);
    for (const s of [-1, 1]) for (let i = 0; i < q.steps.length; i++) { const [y, v, d] = q.steps[i], low = i + 1 < q.steps.length ? 0 : 0; b.box("grain", paint[1], s * (w / 2 - 0.02), low, v, 0.04, max(0.06, y - 0.02), d + 0.03); }
    q.steps.forEach(([y, v, d], i) => {
      const under = q.steps[i + 1]?.[0] ?? 0;
      if (i < q.steps.length - 1) b.box("grain", paint[0], 0, y - 0.035, v, w, 0.035, d + 0.03).box("plank", paint[0], 0, under, v + d / 2 - 0.01, w - 0.06, y - under - 0.035, 0.02).box("grain", paint[1], 0, y - 0.045, v + d / 2 + 0.018, w, 0.055, 0.016);
    });
    b.box("plank", paint[0], 0, q.steps[0][0], 0.02, w, 0.72, 0.03);
    // The bar for the hams.
    b.rod("*metal", 0x8a969c, -w / 2 + 0.1, 2.52, 0.2, w / 2 - 0.1, 2.52, 0.2, 0.014, 6); for (const s of [-1, 1]) b.box("*metal", IRON, s * (w / 2 - 0.12), 2.5, 0.1, 0.03, 0.04, 0.22);
  },
  // The rail with everything that hangs, pegs for what he wears on his head, a bench for his boots.
  wear(b, q, { level, room: R }) {
    const fine = level > 3, w = q.w;
    at(b, q);
    planks(b, "plank", fine ? [0xd8b488, 0xe0be94] : [0xb8946a, 0xc09c72], 0, 0, -0.03, w, R.top, 0.06, Math.round(w / 0.24));
    b.box("grain", OAK, 0, 0, 0.012, w, 0.14, 0.05);
    b.box("grain", OAK, 0, 1.98, 0.15, w, 0.035, 0.3);
    b.rod("*metal", fine ? BRASS : 0x9aa6ac, -w / 2 + 0.06, 1.9, 0.36, w / 2 - 0.06, 1.9, 0.36, 0.018, 7);
    for (const u of [-w / 2 + 0.05, 0, w / 2 - 0.05]) b.box("grain", OAK, u, 1.84, 0.2, 0.045, 0.14, 0.4).box("grain", OAK, u, 1.5, 0.02, 0.05, 0.5, 0.05);
    for (let i = 0; i < 4; i++) b.box("grain", i % 2 ? PALE : 0xd2a668, 0, 0.255, 0.46 + i * 0.09, w - 0.04, 0.035, 0.082);
    for (const u of [-w / 2 + 0.08, -w / 6, w / 6, w / 2 - 0.08]) b.box("grain", OAK, u, 0, 0.6, 0.06, 0.255, 0.34);
    b.box("plain", 0x2a211a, 0, 0.01, 0.56, w - 0.1, 0.24, 0.24);
  },
  ladder(b, q, { room: R }) { at(b, q, -q.w / 2); for (const v of [0.04, q.d - 0.04]) b.bar("grain", OAK, 0, 0, v, q.w, R.top + 0.34, v, 0.05, 0.06); for (let i = 1; i < 9; i++) b.box("grain", PALE, (q.w * i) / 9, ((R.top + 0.34) * i) / 9, q.d / 2, 0.045, 0.03, q.d - 0.06); },
  stool(b, q) { at(b, q, 0, q.d / 2); b.box("grain", OAK, 0, 0, 0, q.w - 0.06, q.h - 0.05, q.d - 0.06).box("grain", PALE, 0, q.h - 0.05, 0, q.w, 0.05, q.d); },
  wood(b, q) {
    at(b, q);
    const rows = q.d > 1 ? [[0.47, 0.9], [1.3, 0.66]] : [[q.d / 2, q.d - 0.1]];
    for (const [v, d] of rows) for (const s of [-1, 1]) b.box("grain", 0x8a6644, 0, 0, v + s * d * 0.34, q.w, 0.09, 0.1);
    // Posts between the stacks keep the logs where they are.
    if (q.d > 1) for (let i = 0; i <= 4; i++) for (const s of [-1, 1]) b.box("grain", 0x7a5638, -q.w / 2 + 0.01 + (i * (q.w - 0.02)) / 4, 0, 0.47 + s * 0.31, 0.03, 0.6, 0.05);
    else for (const s of [-1, 1]) for (const e of [-1, 1]) b.box("grain", 0x7a5638, s * (q.w / 2 - 0.02), 0, q.d / 2 + e * q.d * 0.3, 0.04, 0.52, 0.05);
  },
  metal(b, q) { at(b, q); b.box("plank", 0x7a6248, 0, 0, 0.53, q.w, 0.05, 1.04); for (const v of [1.18, 1.36, 1.54]) b.box("grain", 0x8a6644, 0, 0, v, q.w, 0.12, 0.11); },
  // A long bench with a box for every small part.
  parts(b, q, { level }) {
    at(b, q);
    b.box("grain", level > 3 ? 0x8a5f3e : 0xa88058, 0, 0.7, 0.34, q.w, 0.05, 0.66).box("grain", level > 3 ? 0x6e4a30 : 0x8a6644, 0, 0.6, 0.34, q.w - 0.1, 0.1, 0.58).box("grain", 0xb08a5e, 0, 0.75, 0.5, q.w, 0.08, 0.32);
    for (const s of [-1, 0, 1]) for (const v of [0.1, 0.58]) b.box("grain", 0x6e4a30, s * (q.w / 2 - 0.08), 0, v, 0.1, 0.62, 0.1);
    b.box("grain", 0x8a6644, 0, 0.18, 0.34, q.w - 0.2, 0.03, 0.5);
  },
  soft(b, q) { at(b, q); b.box("grain", 0xb98a5a, 0, 0.36, 0.31, q.w, 0.045, 0.6).box("grain", 0x8a6644, 0, 0.1, 0.31, q.w - 0.1, 0.03, 0.52); for (let i = 0; i <= 7; i++) b.box("grain", OAK, -q.w / 2 + 0.015 + (i * (q.w - 0.03)) / 7, 0, 0.31, 0.03, 0.58, 0.58); },
  iron(b, q) { at(b, q); b.box("grain", 0x8a6644, 0, 0, 0.2, q.w, 0.05, 0.4); for (let i = 0; i <= 3; i++) b.box("*metal", IRON, -q.w / 2 + 0.015 + (i * (q.w - 0.03)) / 3, 0, 0.08, 0.03, 0.8, 0.03); b.box("*metal", IRON, 0, 0.76, 0.08, q.w, 0.03, 0.03); },
  // A board on brackets, or a gallery with a rail: what is large stands up there.
  deck(b, q, { level }) {
    const y = q.air, w = q.w, d = q.d, fine = level > 3;
    at(b, q);
    planks(b, "grain", fine ? [0xa87c50, 0xb48858, 0x9c7248] : [0xb8905e, 0xc49c6a], 0, y, d / 2, w, 0.045, d, Math.round(w / 0.24));
    b.box("grain", fine ? WALNUT : OAK, 0, y - 0.11, d - 0.03, w, 0.14, 0.08);
    if (!fine) { for (let u = -w / 2 + 0.3; u < w / 2; u += 1.1) b.bar("grain", OAK, u, y - 0.32, 0.03, u, y - 0.04, d - 0.1, 0.05); return; }
    b.box("*metal", BRASS, 0, y - 0.035, d + 0.012, w, 0.018, 0.012);
    for (let i = 0, n = Math.round(w / 0.95); i <= n; i++) b.box("grain", WALNUT, -w / 2 + 0.04 + (i * (w - 0.08)) / n, y, d - 0.05, 0.055, 0.42, 0.055);
    for (const h of [0.2, 0.4]) b.box("grain", OAK, 0, y + h, d - 0.05, w, 0.03, 0.03);
  },
  // ---------- in the hall of the old house ----------
  shelf(b, q) {
    const w = q.w, old = !q.fresh, hex = old ? 0xccb898 : 0xa47446, post = old ? hex : 0x7a5232, m = old ? "wood" : "grain";
    at(b, q);
    for (const s of [-1, 1]) for (const v of [0.03, q.d - 0.03]) b.box(m, post, s * (w / 2 - 0.02), 0, v, 0.045, 1.02, 0.05);
    for (const y of [0.05, 0.46, 0.88]) b.box(m, hex, 0, y, q.d / 2, w, 0.04, q.d);
    b.bar(m, hex, -w / 2 + 0.03, 0.06, 0.01, w / 2 - 0.03, 0.96, 0.01, 0.05, 0.018);
    // A dark back, so that one sees what stands before it.
    if (!old) b.box("grain", 0x6a4830, 0, 0.06, 0.012, w - 0.05, 0.94, 0.02);
    // Somebody mended it with fresh wood.
    if (old) b.box("wood", 0xf0d09a, 0.06, 0.5, 0.01, w * 0.8, 0.09, 0.02, 0, 0, 0.07).box("wood", 0xf0d09a, w * 0.2, 0.885, q.d / 2, w * 0.3, 0.042, q.d + 0.01);
  },
  ground(b, q) { at(b, q); for (const v of [0.14, 0.5]) b.box("wood", 0x9a8068, 0, 0, v, q.w, 0.09, 0.09); },
  hooks(b, q, { level }) {
    const fine = level > 0, w = q.w, n = fine ? 8 : 5;
    at(b, q);
    // A few boards behind them, later a green field like the one in the great storehouse.
    if (fine) { b.box("fabric", FELT, 0, 0.84, -0.004, w - 0.06, 1.02, 0.022); frame(b, OAK, 0, 0.84, 0.01, w - 0.06, 1.02, 0.036); }
    else for (let i = 0; i < 4; i++) b.box("wood", [0xcbb698, 0xb8a284, 0xd6c2a4, 0xc0aa8c][i], wob(0.03), 0.84 + i * 0.235, 0, w + wob(0.05), 0.22, 0.02, 0, 0, wob(0.012));
    for (const y of fine ? [1.5, 1.66] : [1.56]) b.box(fine ? "grain" : "wood", fine ? OAK : 0xb0a08a, wob(0.01), y, 0.02, w, 0.14, 0.03, 0, 0, fine ? 0 : 0.012);
    for (let i = 0; i < n; i++) b.box("*metal", fine ? 0x8a969c : 0x8a5a3c, -w / 2 + (w * (i + 0.5)) / n, 1.55, 0.07, 0.02, 0.02, 0.1).box("*metal", fine ? 0x8a969c : 0x8a5a3c, -w / 2 + (w * (i + 0.5)) / n, 1.55, 0.12, 0.02, 0.05, 0.02);
  },
  rail(b, q, { level }) {
    const w = q.w;
    at(b, q);
    for (const s of [-1, 1]) b.box("grain", OAK, s * (w / 2 - 0.025), 0, 0.3, 0.05, 1.8, 0.05).box("grain", OAK, s * (w / 2 - 0.025), 0, 0.32, 0.05, 0.05, 0.56);
    b.rod("*metal", 0x9aa6ac, -w / 2, 1.76, 0.3, w / 2, 1.76, 0.3, 0.015, 7).box("grain", level ? PALE : OAK, 0, 1.94, 0.16, w, 0.035, 0.28).box("grain", level ? PALE : OAK, 0, 0.04, 0.34, w, 0.035, 0.36);
    for (const s of [-1, 1]) b.box("grain", OAK, s * (w / 2 - 0.025), 1.78, 0.2, 0.045, 0.18, 0.26);
  },
};
// What holds a pile, as long as it is empty as well: crates, boxes, a tray, a basket.
const BINS = [0x2f72b8, 0xd8452c, 0xe8b02c, 0x3f9a5a, 0x8a949a];
function holder(b, k, p, n) {
  const s = scaleOf(k || "stone", p), w = p.w, d = p.d;
  b.at(p.x, p.z, p.turn, p.y);
  if (p.unit === "parts" || (p.sort === "parts" && p.y > 0.6)) return void open(b, "*plain", BINS[(n * 2 + (n >> 2)) % 5], 0, 0, 0, w * 1.02, 0.075, d * 1.02, 0x1c2226, 0.014);
  if (["gourd", "potato", "cabbage", "apple", "corn"].includes(k)) return void (open(b, "plank", pick([0xc89a62, 0xbc8e58, 0xd2a66c]), 0, -0.1, 0, w, 0.24, d, 0x5a452e, 0.025), b.box("plank", 0xa87c48, 0, 0.03, d / 2 + 0.004, w + 0.01, 0.05, 0.012));
  if (k === "water" || k === "soda") return void (open(b, "*plain", k === "water" ? 0x2a6ab0 : 0xc8402a, 0, 0, 0, w, 0.1, d, 0x1c2226, 0.018), b.box("*plain", k === "water" ? 0x2a6ab0 : 0xc8402a, 0, 0, 0, w - 0.04, 0.07, 0.01));
  if (k === "egg") return void b.box("plain", 0xb8a894, 0, 0, 0, 0.52 * s, 0.035, 0.24 * s);
  if (k === "berry") return void b.lathe("wood", 0xd09a58, [[0.13, 0], [0.19, 0.075], [0.172, 0.075], [0, 0.03]], 0, 0, 0, 12, 0, 0, 0, 1, 0.74);
  if (p.unit === "metal" && p.y < 0.1) return void (open(b, "plank", pick([0x8a6a4a, 0x947252, 0x806040]), 0, -0.03, 0, w, 0.25, d, 0x241c16, 0.03), b.box("*metal", IRON, w / 2 - 0.05, -0.03, d / 2 + 0.004, 0.03, 0.25, 0.01).box("*metal", IRON, -w / 2 + 0.05, -0.03, d / 2 + 0.004, 0.03, 0.25, 0.01));
}
// A runner from the door to the show.
function carpet(b, level) {
  if (level < 3) return;
  const [x, from, to, w] = [1.1, -12.1, level > 3 ? -15.9 : -16.2, 1.24], mid = (from + to) / 2, l = from - to, [main, edge] = level > 3 ? [0x8f2f28, 0xe8c47c] : [0x6a4a3c, 0xb89a78];
  b.at(x, mid, 0, 0).box("fabric", main, 0, 0, 0, w, 0.022, l);
  for (const s of [-1, 1]) b.box("fabric", edge, s * (w / 2 - 0.07), 0, 0, 0.05, 0.025, l - 0.1).box("fabric", edge, 0, 0, s * (l / 2 - 0.06), w, 0.025, 0.05).box("fabric", edge, s * (w / 2 - 0.15), 0, 0, 0.016, 0.0245, l - 0.24);
}
// Everything that stands there when the storehouse is empty. which: "north", "west" or "" for what stands on the floor, or a question to
// every piece of it.
const wallOf = (q) => (q.id === "iron" || q.id === "soft" || q.id === "parts" ? "" : ["arms", "tools", "food", "wear", "deck", "hooks", "ladder"].includes(q.id) ? (q.turn ? "west" : "north") : "");
const RUNNER = { id: "carpet" };
export function furniture(level, which) {
  const b = new Batch(), plan = planOf(level), wants = typeof which === "function" ? which : (q) => wallOf(q) === which;
  b.base = FLOOR;
  apart(5300 + level, () => {
    for (const q of plan.units) if (wants(q)) {
      DRAW[q.id]?.(b, q, plan);
      if (q.id === "arms" && level > 2) { at(b, q); for (const i of level > 3 ? [0, 1, 2] : [1]) lampOver(b, -q.w / 2 + q.pole + q.third * (i + 0.5), plan.room.top - 0.06, 0.22, i === 1 ? q.third * 0.7 : q.third * 0.5); }
    }
    let n = 0;
    for (const [k, p] of [...plan.own].filter(([id, p]) => !id.includes("#") && p.form === undefined).concat(Object.entries(plan.free).flatMap(([sort, l]) => l.filter((p) => !p.form).map((p) => ["", { ...p, sort }])))) { n++; if (wants(plan.units.find((q) => q.id === p.unit && (q.id !== "deck" || q.turn === p.turn)) || {})) holder(b, k, p, n); }
    if (wants(RUNNER)) carpet(b, level);
  });
  return b.mesh();
}

// The same for the scene in which he builds it himself: piece by piece, each around its own middle. See worksite.js.
export function furnishings(level) {
  return [...planOf(level).units, RUNNER].map((q) => {
    const body = furniture(level, (v) => v === q), g = new T.Group(), { x = 1.1, z = -14, turn = 0 } = q;
    body.position.set(-x, -FLOOR, -z); body.updateMatrix();
    g.add(body); g.position.set(x, FLOOR, z);
    return { name: q.id, x, z, turn, g };
  }).filter((q) => q.g.children[0].children.length);
}

// ---------- the things ----------
// The same stuff as the house is made of, only that its shadow falls from both sides: what nobody sees of a thing is not there.
let stuff = null;
const solid = () => (stuff ??= Object.assign(MAT.solid.clone(), { onBeforeCompile: MAT.solid.onBeforeCompile, customProgramCacheKey: MAT.solid.customProgramCacheKey, shadowSide: T.DoubleSide }));
const meshOf = (g, m) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; return o; };
// Several drawings copied into one. What is ready needs no arithmetic any more, so this takes no time to speak of.
function joined(list) {
  let n = 0, m = 0;
  for (const s of list) { n += s.n; m += s.idx.length; }
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Float32Array(n * 2), tint = new Uint8Array(n * 4), idx = n < 65536 ? new Uint16Array(m) : new Uint32Array(m), g = new T.BufferGeometry();
  let v = 0, i = 0;
  for (const s of list) { pos.set(s.pos, v * 3); nor.set(s.nor, v * 4); uv.set(s.uv, v * 2); tint.set(s.tint, v * 4); for (let j = 0; j < s.idx.length; j++) idx[i + j] = s.idx[j] + v; v += s.n; i += s.idx.length; }
  for (const [name, a, size, norm] of [["position", pos, 3], ["normal", nor, 4, true], ["uv", uv, 2], ["tint", tint, 4, true], ["part", new Uint8Array(n * 4), 4]]) g.setAttribute(name, new T.BufferAttribute(a, size, !!norm));
  g.setIndex(new T.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}
function sewn(list) {
  const n = list.reduce((a, s) => a + s.n, 0), g = new T.BufferGeometry();
  for (const [name, size] of [["pos", 3], ["nor", 3], ["uv", 2]]) { const a = new Float32Array(n * size); let v = 0; for (const s of list) { a.set(s[name], v); v += s[name].length; } g.setAttribute({ pos: "position", nor: "normal" }[name] || name, new T.BufferAttribute(a, size)); }
  g.computeBoundingSphere();
  return g;
}
// What lies together is one drawing: the show on each wall, the food, the floor, the bench under the near wall, and what stands up on the gallery.
const GROUP = { arms: "arms", tools: "arms", stand: "arms", barrel: "arms", crate: "arms", food: "food", wear: "wear", stool: "wear", wood: "floor", metal: "floor", iron: "floor", ground: "floor", shelf: "floor", hooks: "arms", rail: "wear", parts: "near", soft: "near", deck: "deck" };

// For a picture in the window: the whole storehouse of a level with a good deal in it. Of the hall only the corner with the shelves.
const SAMPLE = { log: 40, plank: 40, birchplank: 30, stone: 30, iron: 20, coal: 20, copper: 14, ingot: 30, steel: 20, copperbar: 12, nails: 30, bolts: 20, tape: 8, wire: 9, cog: 6, spring: 6, cloth: 30, rope: 20, hide: 10, plastic: 12, water: 8, can: 8, jam: 6, apple: 12, corn: 9, gourd: 3, potato: 12, meat: 4, bandage: 7, med: 3, fuel: 2, wheel: 1, battery: 1, tyre: 1 };
const SHOWN = ["bat", "axe", "pick", "crowbar", "machete", "spear", "rifle", "shotgun", "pistol", "crossbow", "jacket", "vest", "jeans", "boots", "berets", "helmet", "cap", "pack"];
export function showroom(level) {
  const g = new T.Group(), few = level < 2, shown = (q) => !few || q.x < -1.5, take = Object.entries(SAMPLE).filter((_, i) => !few || i % 3 === 0), list = contents([...take.map(([k, n]) => ({ k, n: few ? Math.ceil(n / 4) : n })), ...(few ? SHOWN.filter((_, i) => i % 3 === 0) : SHOWN).map((k) => ({ k, n: 1 }))], level).filter(([, , p]) => shown(p)), cloth = [], rest = [];
  for (const m of [...furniture(level, shown).children]) g.add(m);
  for (const [k, i, p] of list) { const c = isWorn(k, p) && clothes(k, { ...p, y: p.y + FLOOR }); if (c) cloth.push(c); else rest.push(baked((b) => { b.base = FLOOR; draw(b, k, i, p); })); }
  if (rest.length) g.add(meshOf(joined(rest), solid()));
  if (cloth.length) g.add(meshOf(sewn(cloth), cloth[0].stuff));
  return g;
}

// ---------- a faint light behind what is rare ----------
const LIGHT = { 4: 0xb468ff, 5: 0xffb02e };
let halo = null;
const shine = () => (halo ??= new T.MeshBasicMaterial({ map: glowing(), vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
function glowing() {
  const c = document.createElement("canvas"), x = c.getContext("2d"), g = (c.width = c.height = 64, x.createRadialGradient(32, 32, 0, 32, 32, 32));
  for (const [t, a] of [[0, 1], [0.3, 0.62], [0.6, 0.2], [1, 0]]) g.addColorStop(t, "rgba(255,255,255," + a + ")");
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}
function halos(list) {
  const pos = [], uv = [], col = [], idx = [], hue = new T.Color();
  for (const [k, , p] of list) {
    const r = rareOf(k);
    if (r < 4) continue;
    const [wide, low, high] = SIZE[k] || [0.5, 0, 0.5], s = p.k || 1, lies = p.form === "along" || p.form === "flat", hangs = SIZE[k] && p.form !== "stuck" && p.form !== "lying", c = cos(p.turn), n = sin(p.turn);
    // Behind it on the wall, or around it on the ground.
    const w = hangs ? (lies ? low + high : wide) * s * 0.5 + 0.24 : 0.48, h = hangs ? (lies ? wide : low + high) * s * 0.5 + 0.24 : 0.48, mid = hangs ? (lies ? ((high - low) / 2) * s : 0) : 0, y = p.y + FLOOR + (hangs ? (lies ? 0 : ((high - low) / 2) * s) : p.form === "worn" ? -0.42 : 0.012), a = pos.length / 3, flat = !hangs && p.form !== "worn";
    hue.setHex(LIGHT[r]).multiplyScalar((r > 4 ? 0.36 : 0.3) * (hangs || p.form === "worn" ? 1 : 0.3));
    for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const u = mid + e * w, v = flat ? -f * h : -0.062; pos.push(p.x + u * c + v * n, y + (flat ? 0 : f * h), p.z - u * n + v * c); uv.push((e + 1) / 2, (f + 1) / 2); col.push(hue.r, hue.g, hue.b); }
    idx.push(a, a + 1, a + 2, a, a + 2, a + 3);
  }
  if (!idx.length) return null;
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeBoundingSphere();
  const m = new T.Mesh(g, shine());
  m.renderOrder = 2;
  return m;
}

// ---------- together ----------
// One number for all that lies there: it is another one as soon as something has come or gone.
const WORTH = Object.fromEntries(ORDER.map((k, i) => [k, ((i + 1) * 7919) % 99991])), worth = (list) => { let n = 0; for (const [i, o] of list.entries()) if (o) { n += (o.n || 1) * (WORTH[o.k] || 3); if (o.mods) for (const id of o.mods) n += (WORTH[id] || 11) * 0.01 * (i + 1); } return n; };
// What is on his guns is to be seen on the wall: the looks of all of a kind, in the order in which they lie there. Nothing as long as none of them has anything.
const looksOf = (list) => { const all = new Map(); if (list.some((o) => modsOf(o).length)) for (const o of list) if (o && single(o.k)) all.set(o.k, [...(all.get(o.k) || []), lookOf(o)]); return (k, i) => all.get(k)?.[i] || k; };
const FLY = 0.46, LAND = 0.2, LEAVE = 0.3;
const ease = (t) => t * t * (3 - 2 * t);
// s: the game, W: the house it stands in, root: where it hangs. Returns what the world asks of it: sync() after every change of his things, step()
// in every picture, true when something came to lie just now.
export function createStoreroom({ s, W, root, level }) {
  const g = new T.Group(), places = createPlaces(level), room = roomOf(level), here = new Map(), zones = new Map(), walls = { north: new T.Group(), west: new T.Group(), "": new T.Group() };
  const inHouse = level < 2 ? WINGS.house : [room.in[0] - 0.1, room.in[1] - 0.1, room.in[2] + 0.1, room.in[3] + 0.1];
  for (const [name, h] of Object.entries(walls)) { h.add(furniture(level, name)); g.add(h); }
  root.add(g);
  let seen = -1, glance = 0, coming = [], going = [], flying = [], wait = 0, gap = 0.1, pack = 1, glow = null, now = 0, k = 0, giver = null;
  const eye = { x: 0, z: 0 };
  const unitOf = (p) => planOf(level).units.find((q) => q.id === p.unit && (!["deck", "tools", "shelf"].includes(q.id) || abs(q.turn - p.turn) < 0.1)) || planOf(level).units.find((q) => q.id === p.unit);
  const zoneOf = (p) => { const wall = wallOf(unitOf(p)) || (p.form && p.form !== "pile" ? "north" : ""), key = (GROUP[p.unit] || "floor") + wall; if (!zones.has(key)) zones.set(key, { key, list: new Set(), stale: true, at: walls[wall], solid: null, cloth: null }); return zones.get(key); };
  // Worked out once: what one sees of this very piece.
  const ready = (o) => { if (!o.stamp) { if (isWorn(o.k, o.p)) o.cloth = clothes(o.k, { ...o.p, y: o.p.y + FLOOR }); o.stamp = o.cloth || baked((b) => { b.base = FLOOR; draw(b, o.k, o.i, o.p, o.look); }); } return o; };
  function weave(z) {
    z.stale = false;
    for (const name of ["solid", "cloth"]) {
      if (z[name]) { z[name].removeFromParent(); z[name].geometry.dispose(); z[name] = null; }
      const list = [...z.list].map(ready).filter((o) => !!o.cloth === (name === "cloth") && o.stamp.n);
      if (list.length) z.at.add((z[name] = name === "cloth" ? meshOf(sewn(list.map((o) => o.cloth)), list[0].cloth.stuff) : meshOf(joined(list.map((o) => o.stamp)), solid())));
    }
  }
  function light() {
    if (glow) { glow.removeFromParent(); glow.geometry.dispose(); }
    glow = halos([...here.values()].filter((o) => o.zone.list.has(o)).map((o) => [o.k, o.i, o.p]));
    if (glow) walls.north.add(glow);
  }
  // A piece for itself, as long as it is on its way.
  function loose(o) {
    const { p } = ready(o), all = [o, ...(o.with || []).map(ready)], m = o.cloth ? meshOf(sewn([o.cloth]), o.cloth.stuff) : meshOf(joined(all.map((v) => v.stamp)), solid()), h = new T.Group(), y = p.y + FLOOR - (p.form === "worn" ? 0.1 : 0);
    m.position.set(-p.x, -y, -p.z); m.updateMatrix(); m.frustumCulled = false;
    h.add(m); g.add(h);
    return Object.assign(o, { h, home: [p.x, y, p.z], t: 0 });
  }
  const drop = (o) => { if (o.h) { o.h.removeFromParent(); o.h.children[0].geometry.dispose(); o.h = null; } };
  const settle = (o) => { drop(o); for (const v of [o, ...(o.with || [])]) if (here.get(v.id) === v) o.zone.list.add(v); delete o.with; o.zone.stale = true; };
  // Does he stand in it just now?
  const looks = () => !s.zone && !(s.l > 0) && inside(s.x, s.z, inHouse);
  function sync(first) {
    seen = worth(s.chest);
    const next = new Map(contents(s.chest, level, places).map(([k, i, p]) => [k + "#" + i, [k, i, p]])), sees = !first && looks(), look = looksOf(s.chest);
    let any = false;
    // The gun that hangs there is another one now, or has something else on it.
    for (const [id, o] of here) if (next.has(id) && o.look !== look(o.k, o.i)) { o.look = look(o.k, o.i); o.stamp = o.cloth = null; o.zone.stale = any = true; }
    for (const [id, o] of here) if (!next.has(id)) {
      here.delete(id); any = true;
      if (single(o.k) || !o.i) places.leave(o.k, o.i);
      if (coming.includes(o)) { coming.splice(coming.indexOf(o), 1); continue; }
      if (!o.zone.list.has(o)) { const i = flying.indexOf(o); if (i >= 0 && !o.with?.length) { flying.splice(i, 1); drop(o); } continue; }
      o.zone.list.delete(o); o.zone.stale = true;
      if (sees && going.length < 24) going.push(loose(o));
    }
    for (const [id, [k, i, p]] of next) if (!here.has(id)) {
      const o = { id, k, i, p, look: look(k, i), zone: zoneOf(p) };
      here.set(id, o); any = true;
      if (first) o.zone.list.add(o); else coming.push(o);
    }
    // So many of them that he need not wait: then they follow each other faster, and several of a kind jump together.
    if (coming.length) { gap = min(0.11, 2.8 / coming.length); pack = Math.ceil(coming.length / 150); gap *= pack; }
    if (any) { for (const z of zones.values()) if (z.stale) weave(z); light(); }
    return any;
  }
  const spot = new T.Vector3();
  // From his backpack in an arc to its place, a little larger when it comes down, and still.
  function fly(o, dt) {
    o.t += dt;
    const [x, y, z] = o.home, u = min(1, o.t / FLY), e = ease(u), far = hypot(x - o.from[0], z - o.from[2]), up = (0.45 + far * 0.13) * 4 * u * (1 - u), v = max(0, min(1, (o.t - FLY) / LAND)), pop = sin(v * P);
    o.h.position.set(o.from[0] + (x - o.from[0]) * e, o.from[1] + (y - o.from[1]) * e + up + pop * 0.045, o.from[2] + (z - o.from[2]) * e);
    o.h.scale.setScalar(0.35 + 0.65 * ease(min(1, u * 1.5)) + pop * 0.13);
    o.h.rotation.y = (1 - e) * 2.2; o.h.rotation.z = (1 - e) * 0.5 + sin(v * P * 2) * 0.05;
    if (!o.down && u >= 1) { o.down = true; if (now - heard > 0.05) { heard = now; play(SOUND[GROUP[o.p.unit]] || "drop", 0.5); } }
    return v >= 1;
  }
  let heard = -1;
  function step(dt) {
    now += dt;
    // The people of the house take their meals from here, and the mine brings its ore, without asking him.
    if ((glance -= dt) < 0) { glance = 0.5; if (worth(s.chest) !== seen) sync(false); }
    // What hangs on a wall goes when the wall sinks before him.
    for (const name of ["north", "west"]) { const line = lines[name] ??= W?.houses.find((h) => h.id === "manor")?.lines.filter((l) => l.dir === (name === "north" ? "h" : "v") && abs(l.at - (name === "north" ? inHouse[1] : inHouse[0])) < 0.3)[0] || {}; walls[name].visible = line.now === undefined || line.now > line.high - 0.4; }
    if (glow) glow.material.opacity = 0.86 + sin(now * 1.9) * 0.14;
    const sees = looks();
    // In there the picture comes nearer and looks a little more at the show than at him. In the hall only when he stands before it.
    const show = !sees ? null : room ? [-0.1, room.in[1] + 2.5] : corners.find(([x, z]) => hypot(s.x - x, s.z - z) < 2.2);
    k += ((show ? 1 : 0) - k) * min(1, dt * 2.4);
    if (show) ["x", "z"].forEach((c, i) => { eye[c] += (max(-1.5, min(1.5, (show[i] - s[c]) * 0.34)) - eye[c]) * min(1, dt * 4); });
    let done = false;
    for (const o of going) {
      o.t += dt;
      const u = min(1, o.t / LEAVE), e = u * u, [x, y, z] = o.home;
      o.h.position.set(x + (s.x - x) * e, y + (1.1 - y) * e + sin(u * P) * 0.25, z + (s.z - z) * e); o.h.scale.setScalar(1 - 0.8 * e);
      if (u >= 1 || !sees) { o.gone = true; drop(o); }
    }
    going = going.filter((o) => !o.gone);
    if (!sees) { if (flying.length) { flying.forEach(settle); flying = []; done = true; } }
    else if (coming.length) {
      wait = max(-0.2, wait - dt);
      while (coming.length && wait <= 0) {
        wait += gap;
        const o = coming.shift();
        o.with = [];
        while (o.with.length + 1 < pack && coming[0]?.p === o.p) o.with.push(coming.shift());
        // Somebody else may have brought it, then it comes out of his arms.
        loose(o).from = giver && now < giver.t ? [giver.x, 0.75, giver.z] : [s.x, 1.15, s.z]; fly(o, 0); flying.push(o);
      }
    }
    if (flying.length) {
      for (const o of flying) if (!o.lies && fly(o, dt)) { o.lies = true; done = true; }
      // All that lie still become part of the picture at once, not one by one.
      const still = flying.filter((o) => o.lies);
      if (still.length && (still.length === flying.length || still.length > 20)) { still.forEach(settle); flying = flying.filter((o) => !o.lies); }
    }
    if (done) { for (const z of zones.values()) if (z.stale) weave(z); light(); }
    return done;
  }
  const lines = {}, corners = [[-2.9, -10.1], [2.6, -10.1]];
  sync(true);
  return {
    g, level, sync: () => sync(false), step, walls,
    // Where a thing lies or will lie, and who puts down something in the next moment: one of the people, see life.js.
    spot: (k) => { const p = places.of(k); return p && { x: p.x, z: p.z }; }, hands({ x, z }) { giver = { x, z, t: now + 1.2 }; },
    gaze: (at) => (k < 0.001 ? at : { x: at.x + eye.x * k, z: at.z + eye.z * k }), get near() { return 1 - 0.16 * k; },
    // For tests and pictures: what stands there now, and how many pieces are still on their way.
    get shown() { return [...here.values()].filter((o) => o.zone.list.has(o)).map((o) => o.id); }, get waiting() { return flying.reduce((n, o) => n + 1 + (o.with?.length || 0), coming.length); },
    clear() { for (const o of [...flying, ...going]) drop(o); g.removeFromParent(); g.traverse((m) => m.isMesh && m.geometry.dispose()); },
  };
}
const SOUND = { arms: "equip", food: "drop", wear: "rustle", floor: "drop", near: "drop", deck: "drop" };
