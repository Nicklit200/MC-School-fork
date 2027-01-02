// Things that fill the big places. Every one is drawn around the origin with its front to the south.
import * as T from "three";
import { apart, rand } from "./dice.js";
import { STANDS } from "./moto.js";
import { spare } from "./spare.js";

const P = Math.PI, sheet = new T.PlaneGeometry(1, 1), pick = (a) => a[Math.floor(rand() * a.length)], wob = (v) => (rand() - 0.5) * v;
const legs = (b, m, hex, w, d, h, t = 0.06) => { for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(m, hex, x * (w / 2 - t / 2), 0, z * (d / 2 - t / 2), t, h, t); return b; };
// A row of goods: the picture in front, its colours again on top. Shelves that can be searched are
// drawn bare, their goods follow later as things to take.
export function goods(b, name, x, y, z, w, h, d = 0.24) {
  if (b.bare) return;
  const span = Math.min(1, w / (h * 8)), a = rand() * (1 - span);
  b.box("plain", 0x3a332e, x, y, z - d / 2 - 0.004, w, h * 0.9, d).sign(name, x, y, z, w, h, 0, { part: [a, 0, a + span, 1] });
  b.card(name, 0xffffff, x, y + h * 0.9 + 0.003, z, w, d, 0, { lean: -P / 2, part: [a, 0.5, a + span, 0.78] });
}
const knob = (b, x, y, z, hex = 0xc8a868) => b.ball("*metal", hex, x, y, z, 0.026, 0.026, 0.026, 6, 4);
function doors(b, m, hex, x, y, z, w, h, n, side = 0.03) {
  for (let i = 0; i < n; i++) { const q = w / n, c = x - w / 2 + q * (i + 0.5); b.box(m, hex, c, y + side, z, q - side * 1.4, h - side * 2, 0.025); knob(b, c + (i % 2 ? -1 : 1) * (q / 2 - 0.08), y + h * 0.55, z + 0.03); }
}
function drawers(b, m, hex, x, y, z, w, h, cols, rows) {
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const q = w / cols, r = h / rows, c = x - w / 2 + q * (i + 0.5); b.box(m, hex, c, y + r * j + 0.02, z, q - 0.04, r - 0.04, 0.025); knob(b, c, y + r * (j + 0.5), z + 0.025); }
}
const cup = (b, x, y, z, hex = 0xe8e2d6) => b.lathe("*plain", hex, [[0.03, 0], [0.042, 0.08], [0.034, 0.08], [0.026, 0.02], [0, 0.02]], x, y, z, 7);
const plate = (b, x, y, z, hex = 0xf2eee4) => b.lathe("*plain", hex, [[0.05, 0], [0.12, 0.022], [0.07, 0.012], [0, 0.012]], x, y, z, 10);
const bottle = (b, x, y, z, hex, k = 1) => b.lathe("*plain", hex, [[0.036 * k, 0], [0.036 * k, 0.15 * k], [0.013 * k, 0.21 * k], [0.013 * k, 0.27 * k], [0, 0.27 * k]], x, y, z, 7);
const pot = (b, x, y, z, hex = 0x8c9498, r = 0.12) => b.lathe("*metal", hex, [[r, 0], [r, r * 1.1], [r * 1.06, r * 1.16], [r * 0.3, r * 1.3], [0, r * 1.3]], x, y, z, 10).ball("plain", 0x2a2826, x, y + r * 1.4, z, 0.022, 0.022, 0.022, 5, 3).bar("plain", 0x2a2826, x + r, y + r * 0.9, z, x + r + 0.13, y + r * 0.95, z, 0.025);
const book = (b, x, y, z, turn = 0, hex = pick([0x7a2c26, 0x2c4660, 0x46603e, 0xb08a48])) => b.box("fabric", hex, x, y, z, 0.18, 0.035, 0.25, 0, turn).box("plain", 0xeae4d2, x + 0.008, y + 0.006, z, 0.175, 0.023, 0.235, 0, turn);
const vase = (b, x, y, z, hex, flowers) => { b.lathe("*plain", hex, [[0.05, 0], [0.085, 0.07], [0.07, 0.15], [0.035, 0.2], [0.05, 0.23], [0, 0.2]], x, y, z, 9); for (let i = 0; i < 3; i++) b.plant("bloom", flowers, x + wob(0.05), z + wob(0.05), 0.3, 0.3, rand() * 3, 2, 0, y + 0.17); };
// The edge of a tyre is narrower than a finger: from far away it is not there.
const wheel = (b, x, y, z, r, w, rim = 0x9aa0a2, turn = P / 2) => b.lathe("plain", 0x1d1e20, spare() ? [[r * 0.55, -w * 0.46], [r * 0.99, -w * 0.46], [r * 0.99, w * 0.46], [r * 0.55, w * 0.46]] : [[r * 0.55, -w / 2], [r * 0.92, -w / 2], [r, -w * 0.32], [r, w * 0.32], [r * 0.92, w / 2], [r * 0.55, w / 2]], x, y, z, 14, 0, turn, P / 2).lathe("*metal", rim, [[0, -w * 0.4], [r * 0.58, -w * 0.4], [r * 0.58, w * 0.4], [0, w * 0.42]], x, y, z, 12, 0, turn, P / 2);
const cloth = (b, m, hex, w, d, y, drop = 0.2) => { b.box(m, hex, 0, y, 0, w, 0.012, d); for (const s of [-1, 1]) b.box(m, hex, 0, y - drop, (s * d) / 2, w, drop + 0.01, 0.012).box(m, hex, (s * w) / 2, y - drop, 0, 0.012, drop + 0.01, d); };
const cushion = (b, m, hex, x, y, z, rx = 0, ry = 0, s = 0.36) => b.soft(m, hex, x, y, z, s, s, 0.13, 0.06, rx, ry);
const leafy = (b, x, y, z, r, n, hexes, name = "clump", sway = 0.15) => { for (let i = 0; i < n; i++) { const a = i * 2.4, q = r * Math.sqrt((i + 0.5) / n); b.tuft(name, pick(hexes), x + Math.cos(a) * q, y + wob(r * 0.8), z + Math.sin(a) * q, r * 1.25, r * 1.25, 1, sway); } };
// Rough stones and a lily pad, shared by many places.
const stones = [];
export function stone(i = Math.floor(rand() * 5)) {
  return (stones[i % 5] ??= (() => {
    const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position, n = i % 5;
    // Corners that belong together move together.
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), v = 0.82 + 0.3 * Math.abs(Math.sin(x * 5.1 + n * 1.7) * Math.cos(y * 4.3 + n) + Math.sin(z * 6.7 - n * 2.3) * 0.5); p.setXYZ(k, x * v, y * v, z * v); }
    g.computeVertexNormals();
    return g;
  })());
}
let leaf;
export const pad = () => (leaf ??= new T.CircleGeometry(1, 11, 0.25, 5.8).rotateX(-P / 2));
export const kit = { legs, doors, drawers, cup, plate, bottle, pot, book, vase, wheel, cloth, cushion, leafy, goods, knob, pick, wob };

// name: [width, depth, height, draw]. Without a width nobody bumps into it.
// Height above 1.3 also blocks the view of enemies. `wall` things hang on the nearest wall.
export const PROPS = {
  // Where a part of the motorcycle or of the car lies: what stands around it, see moto.js. The part itself comes and goes.
  part: [1, 1, 0.8, (b, o) => apart(771, () => STANDS[o.part].around(b))],
  // ---------- living rooms ----------
  bed: [1.5, 2.15, 0.7, (b, o) => {
    const w = o.w || 1.5, f = o.frame ?? 0x8a6244;
    b.box("grain", f, 0, 0.16, 0, w, 0.16, 2.1).box("grain", f, 0, 0, -1.03, w + 0.06, o.high || 1.05, 0.08).box("grain", f, 0, 0, 1.03, w + 0.06, 0.55, 0.07);
    for (const x of [-1, 1]) b.box("grain", f, x * (w / 2), 0, -1.03, 0.1, (o.high || 1.05) + 0.1, 0.11).box("grain", f, x * (w / 2), 0, 1.03, 0.1, 0.62, 0.1);
    b.soft("fabric", 0xe9e2d4, 0, 0.3, 0, w - 0.06, 0.24, 2, 0.07);
    for (let i = 0; i < (w > 1.2 ? 2 : 1); i++) b.soft("fabric", 0xf6f2e8, w > 1.2 ? (i - 0.5) * w * 0.46 : 0, 0.5, -0.76, w > 1.2 ? w * 0.42 : w * 0.7, 0.14, 0.38, 0.06, -0.12, wob(0.14));
    b.soft(o.cloth || "plaid", o.hex ?? 0xffffff, 0, 0.36, 0.26, w + 0.06, 0.23, 1.5, 0.06).soft("fabric", 0xefe8da, 0, 0.54, -0.44, w + 0.05, 0.07, 0.22, 0.03);
  }],
  wardrobe: [1.25, 0.6, 2.05, (b, o) => {
    const c = o.hex ?? 0x8a5f42;
    b.box("grain", c, 0, 0.06, 0, 1.2, 1.92, 0.56).box("grain", c, 0, 1.96, 0.02, 1.32, 0.09, 0.66).box("grain", c, 0, 0, 0, 1.24, 0.08, 0.58);
    doors(b, "grain", c, 0, 0.32, 0.285, 1.16, 1.62, 2); drawers(b, "grain", c, 0, 0.08, 0.285, 1.16, 0.24, 2, 1);
    for (const x of [-0.29, 0.29]) b.box("grain", c, x, 1.15, 0.305, 0.38, 0.62, 0.015).box("grain", c, x, 0.45, 0.305, 0.38, 0.5, 0.015);
    if (o.top) b.soft("canvas", 0xc8a878, -0.2, 2.05, 0, 0.6, 0.24, 0.4, 0.04).box("plain", 0x5a3c28, -0.2, 2.12, 0.205, 0.05, 0.12, 0.01);
  }],
  dresser: [1.15, 0.5, 0.9, (b, o) => {
    const c = o.hex ?? 0x9a6c4a;
    b.box("grain", c, 0, 0.06, 0, 1.1, 0.76, 0.46).box("grain", c, 0, 0.82, 0, 1.18, 0.05, 0.52); drawers(b, "grain", c, 0, 0.08, 0.235, 1.06, 0.72, 2, 3);
    if (o.mirror) b.box("grain", c, 0, 0.9, -0.2, 0.72, 0.86, 0.05).box("*plain", 0x9fb8bd, 0, 0.96, -0.17, 0.6, 0.74, 0.01);
    vase(b, -0.36, 0.87, 0, 0x6d8a9a, 0xe8b0b8); book(b, 0.3, 0.87, 0.02, 0.4);
    b.lathe("*plain", 0xd8a0a8, [[0.05, 0], [0.05, 0.06], [0, 0.08]], 0.08, 0.87, 0.08, 8);
  }],
  nightstand: [0.5, 0.44, 0.6, (b, o) => {
    const c = o.hex ?? 0x9a6c4a;
    b.box("grain", c, 0, 0.05, 0, 0.46, 0.5, 0.4).box("grain", c, 0, 0.55, 0, 0.52, 0.04, 0.46); drawers(b, "grain", c, 0, 0.08, 0.2, 0.42, 0.44, 1, 2);
    b.lathe("*plain", 0xb08a5c, [[0.08, 0], [0.03, 0.05], [0.02, 0.22], [0, 0.22]], 0, 0.59, -0.03, 8).lathe("!fabric", 0xf0c88c, [[0.15, 0], [0.09, 0.2], [0, 0.2]], 0, 0.76, -0.03, 10);
    book(b, 0.12, 0.59, 0.12, 0.6);
  }],
  table: [1.5, 0.9, 0.78, (b, o) => {
    const w = o.w || 1.5, d = o.d || 0.9, c = o.hex ?? 0xb08258;
    legs(b, "grain", c, w - 0.1, d - 0.1, 0.72, 0.08).box("grain", c, 0, 0.62, 0, w - 0.16, 0.1, d - 0.16).box("grain", c, 0, 0.72, 0, w, 0.05, d);
    if (o.cloth) cloth(b, o.cloth, o.clothHex ?? 0xffffff, w + 0.03, d + 0.03, 0.772);
    const y = o.cloth ? 0.785 : 0.77;
    if (o.set !== 0) { for (const [x, z] of [[-w * 0.28, d * 0.28], [w * 0.28, d * 0.24], [w * 0.26, -d * 0.27], [-w * 0.3, -d * 0.24]].slice(0, o.set || 4)) { plate(b, x, y, z); cup(b, x + 0.17, y, z - 0.05, pick([0xe8e2d6, 0xb85a44, 0x5a8a9a])); } if (!b.bare) vase(b, 0, y, 0, o.vase ?? 0x4d7f8a, pick([0xf2d070, 0xe89a9a, 0xf2f0ea])); }
  }],
  round: [1, 1, 0.76, (b, o) => {
    const c = o.hex ?? 0xa8764c;
    b.cyl(o.top || "grain", o.topHex ?? c, 0, 0.72, 0, 0.5, 0.04, 18).cyl("*metal", 0x3e4244, 0, 0.05, 0, 0.04, 0.68, 8).cyl("*metal", 0x3e4244, 0, 0, 0, 0.27, 0.05, 14, 0.22);
    if (o.set !== 0 && b.bare) plate(b, 0, 0.76, 0.3); else if (o.set !== 0) { plate(b, -0.18, 0.76, 0.14); cup(b, 0.12, 0.76, 0.2, 0xb85a44); cup(b, 0.2, 0.76, -0.14); if (o.vase) vase(b, 0, 0.76, 0, 0xe8e2d6, 0xe89a9a); else b.box("*metal", 0xb8bcbe, 0, 0.76, -0.04, 0.09, 0.1, 0.06); }
  }],
  chair: [0.44, 0.44, 0.9, (b, o) => {
    const c = o.hex ?? 0x9a6c48;
    legs(b, "grain", c, 0.42, 0.42, 0.44, 0.045).box("grain", c, 0, 0.43, 0, 0.45, 0.045, 0.44);
    if (o.pad) b.soft("fabric", o.pad, 0, 0.47, 0.01, 0.4, 0.06, 0.38, 0.025);
    for (const x of [-0.19, 0.19]) b.box("grain", c, x, 0.44, -0.2, 0.045, 0.52, 0.045, -0.08);
    for (const y of [0.62, 0.8]) b.box("grain", c, 0, y, -0.225, 0.36, 0.09, 0.025, -0.08);
  }],
  stool: [0.34, 0.34, 0.5, (b, o) => { for (let i = 0; i < 3; i++) b.rod("grain", 0x8a6244, Math.sin(i * 2.1) * 0.17, 0, Math.cos(i * 2.1) * 0.17, Math.sin(i * 2.1) * 0.1, 0.44, Math.cos(i * 2.1) * 0.1, 0.024, 5); b.cyl(o.pad ? "fabric" : "grain", o.pad ?? 0xb08258, 0, 0.43, 0, 0.18, 0.06, 12); }],
  barstool: [0.36, 0.36, 0.8, (b, o) => b.cyl("*metal", 0xb8bec0, 0, 0, 0, 0.2, 0.03, 12, 0.18).cyl("*metal", 0xb8bec0, 0, 0.03, 0, 0.028, 0.66, 7).ring("*metal", 0xb8bec0, 0, 0.26, 0, 0.14, 0.014, 0, 0, 0, 12, 4).cyl("fabric", o.hex ?? 0xa03c30, 0, 0.68, 0, 0.19, 0.09, 14, 0.175)],
  sofa: [2, 0.92, 0.85, (b, o) => {
    const c = o.hex ?? 0x5f7568, w = o.w || 2;
    b.soft("fabric", c, 0, 0.1, 0, w, 0.32, 0.88, 0.06).soft("fabric", c, 0, 0.34, -0.34, w - 0.1, 0.56, 0.24, 0.1, -0.12);
    for (const s of [-1, 1]) b.soft("fabric", c, s * (w / 2 - 0.12), 0.12, 0.02, 0.24, 0.52, 0.88, 0.1).box("grain", 0x5a3e2a, s * (w / 2 - 0.12), 0, 0.36, 0.08, 0.12, 0.08);
    const n = w > 1.7 ? 3 : 2, q = (w - 0.5) / n;
    for (let i = 0; i < n; i++) b.soft("fabric", c, -(w - 0.5) / 2 + q * (i + 0.5), 0.38, 0.08, q - 0.02, 0.16, 0.64, 0.05).soft("fabric", c, -(w - 0.5) / 2 + q * (i + 0.5), 0.5, -0.22, q - 0.03, 0.4, 0.18, 0.07, -0.18);
    cushion(b, "plaid", 0xffffff, -w / 2 + 0.44, 0.52, 0.02, -0.4, 0.35); cushion(b, "fabric", 0xc98f4a, w / 2 - 0.44, 0.52, 0.02, -0.4, -0.4);
    if (o.throw) b.soft("plaid", 0xd8c8a8, 0.1, 0.86, -0.38, 0.62, 0.06, 0.34, 0.02).soft("plaid", 0xd8c8a8, 0.1, 0.48, -0.14, 0.62, 0.42, 0.06, 0.02, -0.2);
  }],
  armchair: [0.92, 0.88, 0.85, (b, o) => {
    const c = o.hex ?? 0x8a5a3c;
    b.soft("fabric", c, 0, 0.1, 0, 0.9, 0.3, 0.84, 0.06).soft("fabric", c, 0, 0.34, -0.31, 0.78, 0.66, 0.24, 0.1, -0.14).soft("fabric", c, 0, 0.36, 0.08, 0.52, 0.16, 0.6, 0.05);
    for (const s of [-1, 1]) b.soft("fabric", c, s * 0.36, 0.12, 0.03, 0.2, 0.5, 0.82, 0.09).box("grain", 0x5a3e2a, s * 0.36, 0, 0.34, 0.07, 0.12, 0.07);
    cushion(b, "fabric", o.pad ?? 0xd8b070, 0, 0.5, -0.06, -0.35, 0.1, 0.34);
  }],
  coffee: [1.05, 0.56, 0.42, (b, o) => { const c = o.hex ?? 0x9a6c48; legs(b, "grain", c, 1, 0.52, 0.36, 0.06).box("grain", c, 0, 0.36, 0, 1.06, 0.045, 0.58).box("grain", c, 0, 0.12, 0, 0.9, 0.03, 0.44); book(b, -0.26, 0.405, 0.05, 0.3); book(b, -0.25, 0.44, 0.04, -0.2); cup(b, 0.16, 0.405, 0.1, 0xb85a44); b.sign("news", 0.32, 0.412, 0.16, 0.26, 0.32, 0, { lean: -P / 2, roll: 0.3 }); }],
  tv: [1.1, 0.5, 1.1, (b) => {
    b.box("grain", 0x7a5438, 0, 0.05, 0, 1.06, 0.42, 0.46).box("grain", 0x7a5438, 0, 0.47, 0, 1.12, 0.04, 0.5); doors(b, "grain", 0x7a5438, 0, 0.06, 0.235, 1.02, 0.4, 2);
    b.soft("*plain", 0x4a3a30, -0.06, 0.53, -0.02, 0.78, 0.56, 0.4, 0.04).soft("*plain", 0x26332f, -0.14, 0.58, 0.17, 0.52, 0.44, 0.05, 0.03);
    for (const y of [0.72, 0.86, 0.98]) b.cyl("*metal", 0xc8b890, 0.24, y, 0.19, 0.025, 0.02, 8, 0.025, P / 2);
    for (const s of [-1, 1]) b.rod("*metal", 0xb8bcbe, -0.06, 1.08, -0.05, -0.06 + s * 0.28, 1.42, -0.12, 0.008, 4);
    b.box("*plain", 0x2a2c2e, 0.42, 0.51, 0, 0.2, 0.06, 0.24);
  }],
  // n, step, d: how many boards, how far apart and how deep. open: without a back, as he builds it at home.
  bookshelf: [1.3, 0.38, 2.1, (b, o) => {
    const c = o.hex ?? 0x7a5236, w = o.w || 1.25, n = o.n || 5, e = o.step || 0.4, d = o.d || 0.34, h = n * e + 0.05;
    if (!o.open) b.box("grain", c, 0, 0, -0.16, w, h, 0.03); for (const s of [-1, 1]) b.box("grain", c, s * (w / 2 - 0.02), 0, 0, 0.045, h, d);
    for (let i = 0; i <= n; i++) b.box("grain", c, 0, i * e + (i ? 0 : 0.03), 0, w - 0.05, 0.035, d);
    for (let i = 0; i < n; i++) { const y = i * 0.4 + 0.045 + (i ? 0 : 0.02), k = (o.goods || ["books", "books", "folders", "books", "books"])[i]; if (!k) continue; const q = i % 2 ? w * 0.62 : w - 0.12; goods(b, k, i % 2 ? -(w - q) / 2 + 0.06 : 0, y, 0.12, q, 0.29); if (i % 2) vase(b, w * 0.3, y, 0.04, pick([0x4d7f8a, 0xb8683c, 0xd8c8a0]), 0xd8d0b0); }
  }],
  piano: [1.5, 0.62, 1.2, (b) => {
    const c = 0x4a2e20;
    b.box("*grain", c, 0, 0, -0.14, 1.46, 1.16, 0.32).box("*grain", c, 0, 1.16, -0.12, 1.54, 0.05, 0.4).box("*grain", c, 0, 0.6, 0.14, 1.46, 0.12, 0.34).box("plain", 0xf0ece0, 0, 0.72, 0.18, 1.28, 0.03, 0.18);
    for (let i = 0; i < 22; i++) if (i % 7 !== 2 && i % 7 !== 6) b.box("plain", 0x1a1a1c, -0.6 + i * 0.057, 0.745, 0.14, 0.028, 0.02, 0.1);
    for (const x of [-0.68, 0.68]) b.box("*grain", c, x, 0, 0.26, 0.08, 0.62, 0.08); b.sign("sheet1", 0, 0.86, 0.03, 0.24, 0.32, 0, { lean: -0.2 }); b.lathe("*metal", 0xc8a050, [[0.05, 0], [0.012, 0.03], [0.012, 0.16], [0, 0.16]], 0.5, 1.21, -0.1, 7).cyl("plain", 0xf0e6cc, 0.5, 1.37, -0.1, 0.014, 0.12, 6);
  }],
  floorlamp: [0.3, 0.3, 1.6, (b, o) => b.cyl("*metal", 0x5a4a38, 0, 0, 0, 0.15, 0.03, 12).cyl("*metal", 0x5a4a38, 0, 0.03, 0, 0.016, 1.3, 6).lathe("!fabric", o.hex ?? 0xe8b878, [[0.24, 0], [0.14, 0.28], [0, 0.28]], 0, 1.3, 0, 12)],
  rug: [0, 0, 0, (b, o) => b.geo("rug", o.hex ?? 0xffffff, sheet, 0, 0.014, 0, [o.w || 2.2, o.d || 1.6, 1], -P / 2).box("fabric", 0xd8c8a8, 0, 0, (o.d || 1.6) / 2 + 0.04, o.w || 2.2, 0.012, 0.09).box("fabric", 0xd8c8a8, 0, 0, -(o.d || 1.6) / 2 - 0.04, o.w || 2.2, 0.012, 0.09)],
  mat: [0, 0, 0, (b, o) => b.box("fabric", o.hex ?? 0x8aa09a, 0, 0, 0, o.w || 1, 0.02, o.d || 0.6)],
  fireplace: [1.8, 0.62, 2.5, (b, o, W) => {
    const c = 0xe0cfc6;
    b.box("brick", c, -0.64, 0, 0, 0.42, 1.1, 0.6).box("brick", c, 0.64, 0, 0, 0.42, 1.1, 0.6).box("brick", c, 0, 0.82, 0, 0.9, 0.28, 0.6).box("brick", 0x6a5a54, 0, 0, -0.24, 0.9, 0.84, 0.1).box("rock", 0xb0a8a4, 0, 0, 0.34, 1.86, 0.07, 0.62);
    b.box("grain", 0x7a4e30, 0, 1.1, 0.04, 1.9, 0.1, 0.72).box("brick", c, 0, 1.2, -0.06, 1.3, 1.36, 0.42);
    for (let i = 0; i < 4; i++) b.rod("bark", 0xc09a80, -0.26 + wob(0.1), 0.12 + (i % 2) * 0.1, -0.1 + (i >> 1) * 0.16, 0.26 + wob(0.1), 0.14 + (i % 2) * 0.12, -0.06 + (i >> 1) * 0.14, 0.055, 7);
    for (let i = 0; i < 9; i++) b.ball("!plain", pick([0xff8a2a, 0xff5a1a, 0xffb84a]), wob(0.5), 0.08 + rand() * 0.06, wob(0.26), 0.04 + rand() * 0.03, 0.03, 0.04, 5, 3);
    b.sign("lake", 0, 1.38, 0.17, 0.92); b.box("grain", 0x5a3a26, 0, 1.36, 0.155, 0.98, 0.7, 0.02);
    b.lathe("*metal", 0xc8a050, [[0.05, 0], [0.014, 0.03], [0.014, 0.2], [0, 0.2]], -0.7, 1.2, 0.16, 7).cyl("plain", 0xf0e6cc, -0.7, 1.4, 0.16, 0.016, 0.13, 6); b.sign("clock", 0.66, 1.21, 0.18, 0.26, 0.26); b.cyl("grain", 0x6a452c, 0.66, 1.2, 0.14, 0.15, 0.06, 14, 0.15, P / 2);
    for (let i = 0; i < 6; i++) b.rod("bark", 0xc8a48a, 1.12 + (i % 3) * 0.13, 0.09 + (i > 2) * 0.12, -0.24, 1.12 + (i % 3) * 0.13, 0.09 + (i > 2) * 0.12, 0.2, 0.06, 7);
    W.fire(b, 0, 0.3, 0.05);
  }],
  stove: [1.1, 0.72, 0.95, (b, o, W) => {
    b.box("*metal", 0x3e4346, 0, 0.12, 0, 1.06, 0.7, 0.66).box("*metal", 0x2a2d2f, 0, 0.82, 0, 1.14, 0.05, 0.74); legs(b, "*metal", 0x2a2d2f, 1, 0.6, 0.14, 0.07);
    b.box("*metal", 0x55595c, -0.24, 0.34, 0.335, 0.46, 0.34, 0.03).box("*metal", 0x55595c, 0.3, 0.44, 0.335, 0.36, 0.24, 0.03).box("!plain", 0xff8a3a, 0.3, 0.52, 0.352, 0.22, 0.05, 0.01); for (const x of [-0.24, 0.3]) b.rod("*metal", 0xc8b070, x - 0.12, 0.7, 0.37, x + 0.12, 0.7, 0.37, 0.014, 5);
    for (const [x, z] of [[-0.3, -0.12], [0.26, 0.1], [0.28, -0.2]]) b.cyl("*metal", 0x17191a, x, 0.868, z, 0.14, 0.012, 14);
    pot(b, -0.3, 0.88, -0.12, 0xa84a34, 0.15); b.lathe("*metal", 0x9aa4a8, [[0.1, 0], [0.11, 0.08], [0.05, 0.16], [0, 0.17]], 0.26, 0.88, 0.1, 10).rod("*metal", 0x9aa4a8, 0.34, 0.94, 0.1, 0.42, 1.03, 0.1, 0.016, 5);
    b.cyl("*metal", 0x303436, 0.36, 0.87, -0.24, 0.085, 1.7, 9);
  }],
  counter: [1.8, 0.62, 0.92, (b, o) => {
    const w = o.w || 1.8, c = o.hex ?? 0x7d9a92, n = Math.round(w / 0.45);
    b.box("grain", c, 0, 0.08, 0, w, 0.76, 0.56).box("plain", 0x2e2a28, 0, 0, -0.02, w - 0.04, 0.09, 0.5).box(o.top || "grain", o.topHex ?? 0xc9a070, 0, 0.84, 0.01, w + 0.03, 0.05, 0.64);
    doors(b, "grain", c, 0, 0.1, 0.29, w, 0.5, n); drawers(b, "grain", c, 0, 0.61, 0.29, w, 0.2, n, 1);
    if (o.sink !== undefined) { const x = o.sink; b.box("*metal", 0xb8c2c4, x, 0.885, 0.02, 0.6, 0.012, 0.44).box("plain", 0x5a6466, x, 0.895, 0.03, 0.48, 0.006, 0.32).cyl("*metal", 0xc8d0d2, x, 0.89, -0.2, 0.02, 0.24, 6).rod("*metal", 0xc8d0d2, x, 1.12, -0.2, x, 1.1, 0, 0.016, 6); plate(b, x - 0.08, 0.9, 0.04); plate(b, x - 0.06, 0.915, 0.05); }
    if (o.things !== 0) { const x = w / 2 - 0.3; b.box("grain", 0xe0b880, x, 0.89, 0.04, 0.36, 0.02, 0.24).ball("plain", 0xb8743a, x, 0.95, 0.04, 0.13, 0.07, 0.08, 9, 5); bottle(b, x - 0.32, 0.89, -0.16, 0x5a7a3a); bottle(b, x - 0.42, 0.89, -0.12, 0xb8903a, 0.8); for (let i = 0; i < 3; i++) b.cyl("*plain", [0xd86a4a, 0xe8c060, 0x6a9a9a][i], x + 0.02 + i * 0.12, 0.89, -0.2, 0.05, 0.13 - i * 0.02, 8); }
  }],
  cupboard: [0, 0, 0, (b, o) => { const w = o.w || 1.4, c = o.hex ?? 0x7d9a92; b.box("grain", c, 0, 1.42, 0.17, w, 0.62, 0.32).box("grain", c, 0, 2.04, 0.18, w + 0.06, 0.05, 0.38); doors(b, "grain", c, 0, 1.43, 0.335, w, 0.6, Math.round(w / 0.42)); }, "wall"],
  shelf: [0, 0, 0, (b, o) => { const w = o.w || 1, y = o.y || 1.45; b.box("grain", o.hex ?? 0x9a7048, 0, y, 0.13, w, 0.035, 0.25); for (const s of [-1, 1]) b.bar("*metal", 0x3e4244, s * (w / 2 - 0.12), y - 0.16, 0.02, s * (w / 2 - 0.12), y, 0.2, 0.025); goods(b, o.goods || "jars", 0, y + 0.035, 0.22, w - 0.08, 0.26, 0.2); }, "wall"],
  fridge: [0.76, 0.7, 1.75, (b, o) => { const c = o.hex ?? 0xdcd8c8; b.soft("*plain", c, 0, 0.05, 0, 0.72, 1.68, 0.62, 0.06).box("*plain", c, 0, 0.1, 0.315, 0.66, 1.02, 0.03).box("*plain", c, 0, 1.16, 0.315, 0.66, 0.5, 0.03); for (const [y, h] of [[0.8, 0.26], [1.22, 0.24]]) b.box("*metal", 0xb8bec0, -0.26, y, 0.35, 0.03, h, 0.03); b.sign("note2", 0.14, 1.3, 0.335, 0.17, 0.17).sign("sheet1", 0.12, 0.72, 0.335, 0.18, 0.24, 0, { roll: 0.06 }); b.box("plain", 0xb84a34, 0.2, 1.44, 0.335, 0.03, 0.03, 0.012); }],
  washer: [0.64, 0.6, 0.88, (b) => b.soft("*plain", 0xe4e4de, 0, 0.02, 0, 0.62, 0.84, 0.58, 0.03).cyl("*metal", 0xb0b8ba, 0, 0.26, 0.29, 0.2, 0.03, 18, 0.2, P / 2).cyl("*plain", 0x2e3e46, 0, 0.27, 0.305, 0.15, 0.02, 16, 0.14, P / 2).box("*plain", 0xb8c0c0, 0, 0.7, 0.29, 0.56, 0.11, 0.012).cyl("*metal", 0x8a9294, 0.2, 0.72, 0.3, 0.035, 0.03, 10, 0.03, P / 2)],
  bath: [1.7, 0.78, 0.6, (b, o) => {
    b.soft("*plain", 0xeeece4, 0, 0.04, 0, 1.66, 0.5, 0.74, 0.12).soft("*plain", 0xc4d2d4, 0, 0.5, 0, 1.4, 0.05, 0.5, 0.02).box("*plain", 0xf6f4ee, 0, 0.52, 0.34, 1.66, 0.04, 0.07).box("*plain", 0xf6f4ee, 0, 0.52, -0.34, 1.66, 0.04, 0.07); for (const s of [-1, 1]) b.box("*plain", 0xf6f4ee, s * 0.78, 0.52, 0, 0.1, 0.04, 0.74);
    b.cyl("*metal", 0xc8ced0, -0.66, 0.56, -0.24, 0.02, 0.2, 6).rod("*metal", 0xc8ced0, -0.66, 0.74, -0.24, -0.5, 0.7, -0.2, 0.018, 6);
    if (o.curtain) { b.rod("*metal", 0xb8bec0, -0.86, 2, 0.4, 0.86, 2, 0.4, 0.014, 5).soft("drape", o.curtain, -0.55, 0.3, 0.4, 0.6, 1.7, 0.08, 0.03); }
  }],
  toilet: [0.42, 0.66, 0.8, (b) => b.lathe("*plain", 0xeeece4, [[0.13, 0], [0.11, 0.16], [0.19, 0.36], [0.2, 0.4], [0, 0.4]], 0, 0, 0.08, 14, 0, 0, 0, 1, 1.25).lathe("*plain", 0xf8f6f0, [[0.21, 0], [0.21, 0.04], [0, 0.04]], 0, 0.4, 0.08, 14, 0, 0, 0, 1, 1.25).soft("*plain", 0xeeece4, 0, 0.38, -0.23, 0.42, 0.38, 0.18, 0.04).box("*metal", 0xc8ced0, 0, 0.76, -0.23, 0.07, 0.015, 0.05)],
  basin: [0.56, 0.44, 0.9, (b) => b.lathe("*plain", 0xeeece4, [[0.09, 0], [0.07, 0.6], [0.12, 0.7], [0, 0.7]], 0, 0, -0.04, 10).soft("*plain", 0xf4f2ea, 0, 0.7, 0, 0.56, 0.15, 0.42, 0.05).lathe("*plain", 0xb8c8ca, [[0.17, 0], [0, 0.002]], 0, 0.853, 0.02, 14, 0, 0, 0, 1.2, 0.85).cyl("*metal", 0xc8ced0, 0, 0.85, -0.15, 0.018, 0.13, 6).rod("*metal", 0xc8ced0, 0, 0.97, -0.15, 0, 0.94, -0.03, 0.014, 5).cyl("plain", 0xe0a8b0, 0.2, 0.85, -0.12, 0.03, 0.09, 7)],
  mirror: [0, 0, 0, (b, o) => b.box("grain", o.hex ?? 0xc8a878, 0, 1.2, 0.03, 0.56, 0.76, 0.04).box("*plain", 0xa8c2c8, 0, 1.25, 0.055, 0.46, 0.66, 0.01), "wall"],
  picture: [0, 0, 0, (b, o) => { const w = o.w || 0.62, h = o.h || w * 0.72; if (o.frame !== 0) b.box("grain", o.frame ?? 0x5a3a26, 0, (o.y || 1.5) - 0.03, 0.02, w + 0.06, h + 0.06, 0.03); b.sign(o.art || "lake", 0, o.y || 1.5, 0.042, w, h, 0, { roll: o.roll || 0, glow: o.glow || 0 }); }, "wall"],
  hooks: [0, 0, 0, (b) => { b.box("grain", 0x8a6244, 0, 1.62, 0.03, 1, 0.12, 0.03); for (let i = 0; i < 4; i++) b.rod("*metal", 0x4a4e50, -0.36 + i * 0.24, 1.66, 0.04, -0.36 + i * 0.24, 1.7, 0.12, 0.012, 4); b.soft("fabric", 0x4c5a48, -0.36, 0.72, 0.13, 0.36, 0.94, 0.16, 0.06).soft("fabric", 0x9a5238, -0.02, 0.88, 0.12, 0.32, 0.78, 0.14, 0.06).soft("fabric", 0xc8a86a, 0.38, 1.2, 0.1, 0.12, 0.5, 0.08, 0.03); }, "wall"],
  boots: [0, 0, 0, (b) => { for (const [x, c] of [[-0.2, 0x4a3424], [0.14, 0x3a4a3a]]) for (const s of [0, 0.13]) b.soft("plain", c, x + s, 0, 0.04, 0.1, 0.09, 0.28, 0.03).soft("plain", c, x + s, 0.05, -0.05, 0.1, 0.24, 0.12, 0.03); }],
  ficus: [0.4, 0.4, 1.2, (b, o) => { b.lathe(o.pot || "claytile", o.potHex ?? 0xe0b8a0, [[0.15, 0], [0.2, 0.3], [0.22, 0.32], [0.18, 0.32], [0, 0.29]], 0, 0, 0, 11).rod("bark", 0xd8c0a8, 0, 0.28, 0, 0.04, 0.9, 0.02, 0.022, 5).rod("bark", 0xd8c0a8, 0.02, 0.5, 0, -0.14, 0.86, 0.08, 0.016, 4); leafy(b, 0, 1.05, 0, 0.36, 9, [0x6f9a4c, 0x86ac58, 0x587f40]); }],
  boxes: [0.8, 0.6, 0.75, (b, o) => { const q = (x, y, z, s, t) => { const c = pick([0xb58a5c, 0xc49a6a, 0xa67c50]); b.box("plain", c, x, y, z, s * 1.2, s, s, 0, t).box("plain", 0xd8c090, x, y + s * 0.4, z, s * 1.206, s * 0.12, s * 1.006, 0, t).box("plain", 0xd8c090, x, y + 0.002, z, s * 0.12, s, s * 1.006, 0, t); }; q(-0.2, 0, 0, 0.4, wob(0.3)); q(0.28, 0, 0.06, 0.32, wob(0.8)); if (o.n !== 2) q(-0.12, 0.4, -0.02, 0.3, wob(1)); }],
  crates: [0.9, 0.8, 1, (b, o) => { const q = (x, y, z, s, t) => b.frame(x, y, z, 0, t, 0, () => { b.box("plank", 0xd9b48c, 0, 0.02, 0, s, s - 0.02, s); for (const e of [-1, 1]) for (const f of [-1, 1]) b.box("wood", 0xe2c49c, e * (s / 2), 0, f * (s / 2), 0.07, s, 0.07).box("wood", 0xe2c49c, 0, f > 0 ? s - 0.06 : 0, e * (s / 2 + 0.005), s, 0.07, 0.04).box("wood", 0xe2c49c, e * (s / 2 + 0.005), f > 0 ? s - 0.06 : 0, 0, 0.04, 0.07, s); }); q(0, 0, 0, 0.66, wob(0.4)); if (o.n !== 1) q(0.05, 0.66, 0.02, 0.44, wob(1.4)); }],
  suitcase: [0.6, 0.4, 0.3, (b, o) => { const c = o.hex ?? 0x7a4a30; b.soft("fabric", c, 0, 0.02, 0, 0.66, 0.2, 0.44, 0.03).box("plain", 0x2a2220, 0, 0.115, 0, 0.67, 0.012, 0.45).rod("plain", 0x2a2220, -0.09, 0.14, 0.26, 0.09, 0.14, 0.26, 0.012, 4); for (const s of [-1, 1]) b.box("plain", 0x2a2220, s * 0.2, 0.018, 0, 0.05, 0.208, 0.45).box("*metal", 0xc8b070, s * 0.2, 0.13, 0.226, 0.05, 0.04, 0.012); }],
  sacks: [1, 0.7, 0.6, (b, o) => { for (const [x, y, z, t] of [[-0.28, 0, 0, 0.1], [0.28, 0, 0.04, -0.2], [0, 0.2, 0, 0.3], [-0.3, 0, 0.34, 1.4]].slice(0, o.n || 4)) b.soft("canvas", pick([0xe8d4a8, 0xf2e2bc, 0xd8c498]), x, y, z, 0.62, 0.22, 0.4, 0.09, 0, t); }],
  barrel: [0.6, 0.6, 0.9, (b, o) => { const c = o.hex ?? 0x4f7480; b.lathe("metal", c, [[0.29, 0], [0.29, 0.28], [0.305, 0.3], [0.29, 0.32], [0.29, 0.58], [0.305, 0.6], [0.29, 0.62], [0.29, 0.88], [0.27, 0.88], [0.26, 0.86], [0, 0.86]], 0, 0, 0, 14).cyl("*metal", 0x3a3e40, 0.12, 0.86, 0.06, 0.035, 0.03, 7); }],
  cask: [0.7, 0.7, 0.9, (b) => { b.lathe("wood", 0xe6c49a, [[0.26, 0], [0.33, 0.24], [0.345, 0.45], [0.33, 0.66], [0.26, 0.9], [0.24, 0.9], [0.24, 0.86], [0, 0.86]], 0, 0, 0, 14); for (const [y, r] of [[0.12, 0.3], [0.3, 0.342], [0.56, 0.344], [0.76, 0.305]]) b.ring("*metal", 0x55504c, 0, y, 0, r, 0.014, 0, 0, 0, 14, 4); }],
  bucket: [0.3, 0.3, 0.3, (b, o) => { b.lathe("*metal", o.hex ?? 0xa8b0b2, [[0.11, 0], [0.155, 0.27], [0.165, 0.28], [0.14, 0.26], [0, 0.2]], 0, 0, 0, 11); if (o.full) b.cyl("*plain", o.full, 0, 0.2, 0, 0.14, 0.02, 10); }],
  milkcan: [0.4, 0.4, 0.75, (b) => b.lathe("*metal", 0xb0b8ba, [[0.17, 0], [0.18, 0.4], [0.1, 0.54], [0.1, 0.62], [0.13, 0.64], [0.12, 0.7], [0, 0.71]], 0, 0, 0, 12).ring("*metal", 0x8a9294, 0.17, 0.46, 0, 0.05, 0.01, P / 2, 0, 0, 8, 4)],
  toolbox: [0.5, 0.3, 0.3, (b) => b.box("*metal", 0xb03a2c, 0, 0, 0, 0.48, 0.2, 0.24).box("*metal", 0x8a2c22, 0, 0.2, 0, 0.5, 0.05, 0.26).rod("*metal", 0x3a3e40, -0.14, 0.3, 0, 0.14, 0.3, 0, 0.014, 5)],
  bin: [0.4, 0.4, 0.7, (b, o) => { b.lathe("*metal", o.hex ?? 0x5e6a64, [[0.17, 0], [0.2, 0.62], [0.215, 0.64], [0.18, 0.62], [0, 0.4]], 0, 0, 0, 12); b.ball("plain", 0x26282a, 0.02, 0.58, 0, 0.16, 0.12, 0.15, 7, 4); }],

  // ---------- workshops, barns ----------
  workbench: [2, 0.78, 0.95, (b, o) => {
    legs(b, "wood", 0xd8b890, 1.9, 0.7, 0.8, 0.12).box("wood", 0xe6cca4, 0, 0.8, 0, 2, 0.1, 0.78).box("wood", 0xc8a880, 0, 0.22, 0, 1.76, 0.05, 0.6);
    b.box("*metal", 0x3f6070, 0.72, 0.9, 0.16, 0.2, 0.18, 0.26).box("*metal", 0x3f6070, 0.72, 0.9, 0.36, 0.2, 0.18, 0.06).rod("*metal", 0xb8bec0, 0.72, 0.98, 0.36, 0.72, 0.98, 0.52, 0.018, 6).rod("*metal", 0xb8bec0, 0.6, 0.98, 0.52, 0.84, 0.98, 0.52, 0.012, 5);
    b.rod("grain", 0xb8864e, -0.6, 0.925, 0.1, -0.3, 0.925, -0.02, 0.018, 5).box("*metal", 0x8a9294, -0.28, 0.905, -0.03, 0.06, 0.05, 0.16, 0, 0.4); b.box("*metal", 0xb0b8ba, -0.05, 0.9, 0.18, 0.36, 0.015, 0.09, 0, 0.3);
    goods(b, "parts", 0, 0.27, 0.22, 1.6, 0.3, 0.4); if (!b.bare) b.soft("plain", 0xb84a34, 0.3, 0.9, -0.18, 0.26, 0.14, 0.16, 0.03);
  }],
  toolwall: [0, 0, 0, (b, o) => {
    const w = o.w || 1.8; b.box("plank", 0xb8a48a, 0, 1.1, 0.025, w, 0.92, 0.03);
    const hang = (x, m, hex, h, t) => b.box(m, hex, x, 1.9 - h, 0.06, t, h, 0.025);
    for (let i = 0; i < 9; i++) { const x = -w / 2 + 0.16 + (i * (w - 0.3)) / 8, h = 0.22 + ((i * 7) % 5) * 0.07; hang(x, i % 3 ? "*metal" : "grain", i % 3 ? 0x8f989b : 0xb8864e, h, 0.035 + (i % 2) * 0.02); if (i % 3 === 0) b.box("*metal", 0x6a7276, x, 1.88 - h, 0.06, 0.16, 0.07, 0.04); else b.ball("*metal", 0xb0b8ba, x, 1.9 - h, 0.065, 0.04, 0.04, 0.015, 7, 4); }
    b.ring("plain", 0x2a2826, w / 2 - 0.25, 1.36, 0.07, 0.13, 0.022, P / 2, 0, 0, 14, 5);
  }, "wall"],
  tools: [0.5, 0.3, 0.3, (b) => { for (const [x, t, k] of [[-0.18, 0.05, 0], [0, -0.08, 1], [0.18, 0.12, 2]]) b.frame(x, 0, -0.02, 0.16, 0, t, () => { b.rod("grain", 0xc8a070, 0, 0, 0, 0, 1.3, 0, 0.018, 5); if (k === 0) { b.box("*metal", 0x8a9294, 0, 1.24, 0, 0.2, 0.26, 0.02); } else if (k === 1) { b.box("*metal", 0x6a7276, 0, 1.28, 0, 0.3, 0.03, 0.03); for (let i = 0; i < 4; i++) b.rod("*metal", 0x8a9294, -0.13 + i * 0.087, 1.3, 0, -0.13 + i * 0.087, 1.58, 0.03, 0.01, 4); } else { b.box("grain", 0xc8a070, 0, 1.28, 0, 0.44, 0.04, 0.04); for (let i = 0; i < 9; i++) b.box("*metal", 0x8a9294, -0.2 + i * 0.05, 1.2, 0.02, 0.012, 0.1, 0.012); } }); }],
  bale: [1.1, 0.6, 0.55, (b, o) => { b.soft("straw", 0xffffff, 0, 0, 0, 1.08, 0.5, 0.56, 0.05); for (const x of [-0.28, 0.28]) b.box("plain", 0x8a5a34, x, 0, 0, 0.025, 0.51, 0.572); for (let i = 0; i < 6; i++) b.plant("hay", 0xf0d8a0, wob(1), wob(0.5) + 0.05, 0.34, 0.16, rand() * 3, 1, 0, 0.46); if (o.two) b.soft("straw", 0xf4e8d0, 0.05, 0.5, 0.02, 1.08, 0.48, 0.56, 0.05, 0, 0.12); }],
  roundbale: [1.4, 1.2, 1.4, (b) => { b.lathe("straw", 0xf4e6c4, [[0, -0.6], [0.66, -0.6], [0.72, -0.54], [0.72, 0.54], [0.66, 0.6], [0, 0.6]], 0, 0.7, 0, 18, 0, 0, P / 2); for (const x of [-0.3, 0, 0.3]) b.ring("plain", 0xd8c8a0, x, 0.7, 0, 0.722, 0.012, 0, 0, P / 2, 18, 4); for (const s of [-1, 1]) for (const r of [0.25, 0.46]) b.ring("straw", 0xb89a60, s * 0.602, 0.7, 0, r, 0.012, 0, 0, P / 2, 14, 4); }],
  haypile: [2.2, 1.7, 0.9, (b) => { b.lathe("straw", 0xfff2d8, [[1.05, 0], [0.95, 0.28], [0.66, 0.62], [0.3, 0.86], [0, 0.92]], 0, 0, 0, 15, 0, 0, 0, 1, 0.78); for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 0.2 + 0.9 * Math.sqrt(i / 46); b.plant("hay", pick([0xf0d8a0, 0xe0c488, 0xfae6b8]), Math.cos(a) * r, Math.sin(a) * r * 0.78, 0.5, 0.26, rand() * 3, 1, 0, Math.max(0, 0.86 * (1 - (r / 1.12) ** 1.7)) - 0.05); } b.frame(0.2, 0.5, 0.3, -0.5, 0.4, 0.2, () => { b.rod("grain", 0xc8a070, 0, 0, 0, 0, 1.2, 0, 0.018, 5); }); }],
  trough: [1.5, 0.5, 0.45, (b, o) => { b.box("plank", 0xc8b498, 0, 0.08, 0.21, 1.5, 0.34, 0.05, -0.15).box("plank", 0xc8b498, 0, 0.08, -0.21, 1.5, 0.34, 0.05, 0.15).box("wood", 0xc8a880, 0, 0.06, 0, 1.44, 0.05, 0.34); for (const s of [-1, 1]) b.box("wood", 0xd8b890, s * 0.74, 0, 0, 0.06, 0.44, 0.5); b.box(o.hay ? "straw" : "*plain", o.hay ? 0xffffff : 0x52707a, 0, 0.3, 0, 1.42, 0.03, 0.42); }],
  ladder: [0, 0, 0, (b, o) => b.frame(0, 0, 0.1, -0.2, 0, 0, () => { for (const s of [-1, 1]) b.box("grain", 0xb8895a, s * 0.24, 0, 0, 0.05, o.h || 2.6, 0.04); for (let i = 0; i < (o.h || 2.6) / 0.3 - 1; i++) b.rod("grain", 0xc89a68, -0.24, 0.25 + i * 0.3, 0, 0.24, 0.25 + i * 0.3, 0, 0.016, 5); })],
  stall: [0.12, 2.6, 1.3, (b, o) => { const l = o.l || 2.6; for (let i = 0; i < 3; i++) b.box("wood", 0xdcbc92, 0, 0.16 + i * 0.4, 0, 0.06, 0.28, l); for (const z of [-l / 2, 0, l / 2]) b.box("wood", 0xc8a478, 0, 0, z, 0.13, 1.4, 0.13); }],
  saddle: [0.8, 0.5, 1, (b) => { legs(b, "wood", 0xc8a478, 0.6, 0.44, 0.7, 0.07).box("wood", 0xc8a478, 0, 0.68, 0, 0.74, 0.1, 0.1); b.lathe("*plain", 0x7a4020, [[0.02, -0.26], [0.2, -0.24], [0.17, 0], [0.22, 0.24], [0.02, 0.28]], 0, 0.8, 0, 12, 0, 0, P / 2, 1, 1.1); }],
  lantern: [0, 0, 0, (b) => b.cyl("*metal", 0x5a4a38, 0, 0, 0, 0.09, 0.05, 9).cyl("!plain", 0xffc870, 0, 0.05, 0, 0.055, 0.16, 8).cyl("*metal", 0x5a4a38, 0, 0.21, 0, 0.08, 0.06, 9, 0.03).ring("*metal", 0x5a4a38, 0, 0.33, 0, 0.07, 0.007, P / 2, 0, 0, 10, 4)],
  hanglamp: [0, 0, 0, (b, o) => { const y = o.y || 1.75; b.rod("*metal", 0x4a4e50, 0, y + 0.3, 0, 0, y + 0.3, 0.26, 0.012, 5).rod("*metal", 0x4a4e50, 0, y + 0.3, 0.26, 0, y + 0.2, 0.26, 0.008, 4).cyl("!plain", o.hex ?? 0xffc870, 0, y + 0.02, 0.26, 0.06, 0.14, 8).cyl("*metal", 0x3a3e40, 0, y + 0.15, 0.26, 0.11, 0.06, 9, 0.03).cyl("*metal", 0x3a3e40, 0, y, 0.26, 0.07, 0.03, 8); }, "wall"],
  coopnest: [1.8, 0.5, 1.1, (b) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) { const x = -0.66 + i * 0.44, y = 0.14 + j * 0.46; b.box("plank", 0xcdb494, x, y, -0.22, 0.42, 0.42, 0.03).box("wood", 0xd8b890, x, y, 0, 0.42, 0.04, 0.46).box("wood", 0xd8b890, x + 0.22, y, 0, 0.03, 0.44, 0.46).lathe("straw", 0xffffff, [[0.19, 0.04], [0.17, 0.11], [0.08, 0.08], [0, 0.07]], x, y, 0.02, 9); if ((i + j) % 3) for (let k = 0; k < 2; k++) b.ball("*plain", 0xf0dcc0, x - 0.04 + k * 0.08, y + 0.11, 0.04 - k * 0.05, 0.04, 0.05, 0.04, 7, 5); } b.box("wood", 0xd8b890, 0, 1.06, 0, 1.84, 0.04, 0.54).box("wood", 0xd8b890, -0.89, 0.1, 0, 0.03, 0.98, 0.46); legs(b, "wood", 0xb8987a, 1.8, 0.48, 0.16, 0.07); }],
  perch: [0, 0, 0, (b) => { for (const s of [-1, 1]) b.bar("wood", 0xc8a478, s * 0.8, 0, -0.4, s * 0.8, 1, 0.3, 0.06); for (let i = 0; i < 3; i++) b.rod("bark", 0xe0c8b0, -0.85, 0.35 + i * 0.28, -0.16 + i * 0.2, 0.85, 0.35 + i * 0.28, -0.16 + i * 0.2, 0.025, 6); }],
  hen: [0, 0, 0, (b, o) => { const c = o.hex ?? 0xb8683c; b.ball("fabric", c, 0, 0.2, 0, 0.09, 0.09, 0.14, 9, 6).ball("fabric", c, 0, 0.33, 0.11, 0.05, 0.06, 0.05, 7, 5).box("plain", 0xe0a030, 0, 0.32, 0.165, 0.02, 0.02, 0.05).box("plain", 0xc03028, 0, 0.375, 0.11, 0.014, 0.045, 0.06).box("fabric", c, 0, 0.22, -0.14, 0.04, 0.14, 0.1, 0.5); for (const s of [-1, 1]) b.rod("plain", 0xe0a030, s * 0.035, 0, 0.01, s * 0.03, 0.13, 0, 0.007, 4).soft("fabric", c, s * 0.085, 0.15, -0.01, 0.03, 0.1, 0.17, 0.014); }],

  // ---------- shops and offices ----------
  gondola: [2, 0.9, 1.5, (b, o) => {
    const w = o.w || 2, list = o.goods || ["packs", "tins", "bottles", "jars"];
    b.box("*metal", 0xd8dad4, 0, 0.12, 0, w, 1.36, 0.05).box("*metal", 0xb8443a, 0, 1.48, 0, w + 0.04, 0.1, 0.12);
    for (const s of [-1, 1]) b.frame(0, 0, 0, 0, s > 0 ? 0 : P, 0, () => { for (let i = 0; i < 4; i++) { const y = 0.1 + i * 0.36, d = 0.42 - i * 0.05; b.box("*metal", 0xe4e4de, 0, y, d / 2, w, 0.03, d).box("*metal", 0xc8a040, 0, y - 0.03, d, w, 0.055, 0.015); if (!(o.gap && (i * 3 + (s > 0 ? 1 : 0)) % o.gap === 0)) goods(b, list[(i + (s > 0 ? 0 : 1)) % list.length], 0, y + 0.03, d - 0.02, w - 0.1, 0.27, d * 0.7); } });
    for (const s of [-1, 1]) b.box("*metal", 0xd8dad4, s * (w / 2), 0.02, 0, 0.04, 1.5, 0.12).box("*metal", 0xc4c6c0, s * (w / 2), 0, 0, 0.05, 0.12, 0.84);
  }],
  wallshelf: [2, 0.46, 2, (b, o) => {
    const w = o.w || 2, list = o.goods || ["medicine", "medicine", "bottles", "medicine", "jars"], c = o.hex ?? 0xe8ece8;
    b.box("*plain", c, 0, 0.05, -0.19, w, 1.95, 0.04).box("*plain", c, 0, 0, 0, w, 0.12, 0.42); for (const s of [-1, 1]) b.box("*plain", c, s * (w / 2), 0, 0, 0.04, 2, 0.44);
    for (let i = 0; i < 5; i++) { const y = 0.12 + i * 0.38; b.box("*plain", c, 0, y, 0, w - 0.04, 0.03, 0.4); if (list[i]) goods(b, list[i], 0, y + 0.03, 0.17, w - 0.12, 0.28, 0.3); }
  }],
  rack: [1.7, 0.6, 1.9, (b, o) => {
    const w = o.w || 1.7; for (const x of [-1, 1]) for (const z of [-1, 1]) b.box("*metal", 0x4e6470, x * (w / 2), 0, z * 0.27, 0.05, 1.9, 0.05);
    for (let i = 0; i < 4; i++) { const y = 0.12 + i * 0.56; b.box("*metal", 0xc88a3a, 0, y, 0.27, w, 0.08, 0.03).box("*metal", 0xc88a3a, 0, y, -0.27, w, 0.08, 0.03).box("wood", 0xc8b090, 0, y + 0.06, 0, w - 0.04, 0.03, 0.54); if (i < 3) { if (b.bare) continue; if (o.goods && i % 2 === 0) goods(b, o.goods, 0, y + 0.09, 0.2, w - 0.16, 0.36, 0.4); else for (let x = -w / 2 + 0.26; x < w / 2 - 0.1; x += 0.46) if (rand() < 0.85) { const s = 0.26 + rand() * 0.14; b.box("plain", pick([0xb58a5c, 0xc49a6a, 0xa67c50, 0x9a9484]), x, y + 0.09, wob(0.1), 0.38, s, 0.38, 0, wob(0.2)).box("plain", 0xd8c090, x, y + 0.09 + s, 0.0, 0.05, 0.004, 0.38); } } }
  }],
  checkout: [1.9, 0.72, 0.95, (b) => {
    b.box("*plain", 0xd8d4c8, 0, 0, 0, 1.84, 0.82, 0.66).box("*metal", 0xb8443a, 0, 0.5, 0.335, 1.84, 0.12, 0.02).box("*metal", 0x8a9294, 0, 0.82, 0, 1.92, 0.05, 0.74).box("plain", 0x1e2022, -0.36, 0.87, 0.02, 0.96, 0.02, 0.44);
    b.soft("*plain", 0x4a4e50, 0.6, 0.87, -0.05, 0.4, 0.14, 0.4, 0.03).box("*plain", 0x2a2c2e, 0.6, 0.98, -0.12, 0.3, 0.22, 0.05, -0.3).box("!plain", 0x4ac0a0, 0.6, 1.02, -0.09, 0.2, 0.1, 0.02, -0.3); goods(b, "packs", -0.5, 0.12, 0.34, 0.7, 0.24, 0.05);
  }],
  // Hollow, so that bottles stand inside behind the glass.
  cooler: [1.6, 0.72, 1.95, (b, o) => {
    const w = o.w || 1.6, c = 0xd8dcda, n = Math.round(w / 0.8); b.box("*plain", c, 0, 0, -0.33, w, 1.95, 0.06).box("*plain", c, 0, 0, -0.02, w, 0.25, 0.64).box("*plain", c, 0, 1.68, -0.02, w, 0.27, 0.68).box("plain", 0x2c383c, 0, 0.25, -0.295, w - 0.12, 1.43, 0.012);
    for (const s of [-1, 1]) b.box("*plain", c, s * (w / 2 - 0.03), 0.25, -0.02, 0.06, 1.43, 0.64);
    for (let i = 0; i < 4; i++) { if (i) b.box("*metal", 0xa8b0b2, 0, 0.245 + i * 0.35, -0.03, w - 0.12, 0.02, 0.5); goods(b, i % 2 ? "bottles" : "jars", 0, 0.268 + i * 0.35, 0.18, w - 0.2, 0.27, 0.32); }
    for (let i = 0; i < n; i++) { const q = (w - 0.06) / n, x = -w / 2 + 0.03 + q * (i + 0.5); b.glass(x, 0.22, 0.33, q - 0.06, 1.46, 0, 0xcfe8ea, 0.16).box("*metal", 0x8a9294, x + q / 2 - 0.07, 0.7, 0.35, 0.03, 0.5, 0.03).box("*metal", 0x6a7276, x - q / 2 + 0.02, 0.2, 0.32, 0.05, 1.5, 0.04); } b.box("*plain", 0x2f6ea0, 0, 1.7, 0.33, w, 0.24, 0.03);
  }],
  freezer: [1.6, 0.8, 0.9, (b) => { b.soft("*plain", 0xe4e8e6, 0, 0.04, 0, 1.56, 0.78, 0.76, 0.05).box("*metal", 0x8a9294, 0, 0.8, 0, 1.6, 0.05, 0.8).box("plain", 0x6a8088, 0, 0.845, 0, 1.42, 0.012, 0.62); b.pane(0xdff2f4, 0.35, [[-0.72, 0.87, 0.32], [0.05, 0.87, 0.32], [0.05, 0.87, -0.32], [-0.72, 0.87, -0.32]]); if (!b.bare) for (let i = 0; i < 9; i++) b.box("plain", pick([0xd86a4a, 0x4a8ab0, 0xe8d070, 0xe8e8e4]), -0.6 + (i % 5) * 0.28, 0.84, i > 4 ? 0.14 : -0.14, 0.2, 0.03, 0.18, 0, wob(0.6)); }],
  cart: [0.6, 0.95, 1, (b, o) => { const c = 0xa8b2b6; for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.rod("*metal", c, s * 0.25, 0.42 + i * 0.09, -0.36, s * 0.25, 0.42 + i * 0.09, 0.4, 0.008, 3); for (let i = 0; i < 5; i++) b.rod("*metal", c, -0.25, 0.42 + i * 0.11, 0.4, 0.25, 0.42 + i * 0.11, 0.4, 0.008, 3).rod("*metal", c, -0.2 + i * 0.1, 0.42, -0.36, -0.2 + i * 0.1, 0.42, 0.4, 0.008, 3); for (const s of [-1, 1]) { b.rod("*metal", c, s * 0.25, 0.42, -0.36, s * 0.25, 1, -0.46, 0.014, 5).rod("*metal", c, s * 0.25, 0.4, 0.36, s * 0.22, 0.14, 0.36, 0.014, 5).rod("*metal", c, s * 0.25, 0.42, -0.36, s * 0.22, 0.14, -0.36, 0.014, 5); for (const z of [-0.36, 0.36]) b.cyl("plain", 0x26282a, s * 0.22, 0.02, z, 0.065, 0.04, 9, 0.065, 0, 0, P / 2); } b.rod("plain", 0xb8443a, -0.27, 1, -0.46, 0.27, 1, -0.46, 0.022, 6); if (o.full) { b.box("plain", 0xc49a6a, -0.04, 0.45, 0.1, 0.3, 0.26, 0.24, 0, 0.3); b.box("plain", 0xd8d0b8, 0.08, 0.45, -0.16, 0.22, 0.32, 0.18, 0, -0.2); } }],
  pharmacy: [2.6, 0.66, 1.1, (b, o) => { const w = o.w || 2.6; b.box("*plain", 0xe8ece8, 0, 0, 0, w, 0.86, 0.56).box("*plain", 0x3a8a6a, 0, 0.62, 0.285, w, 0.12, 0.015).box("*plain", 0xc8d4d0, 0, 0.86, 0, w + 0.06, 0.05, 0.66).glass(-w * 0.18, 0.91, 0.22, w * 0.6, 0.62, 0, 0xcfe8e4, 0.2); b.soft("*plain", 0x4a4e50, w * 0.32, 0.91, -0.02, 0.36, 0.13, 0.34, 0.03).box("*plain", 0x2a2c2e, w * 0.32, 1.02, -0.1, 0.28, 0.2, 0.04, -0.3); goods(b, "medicine", -w * 0.2, 0.1, 0.3, w * 0.5, 0.36, 0.05); b.box("*metal", 0xc8ced0, w * 0.08, 0.91, 0, 0.26, 0.05, 0.2).box("*metal", 0xb0b8ba, w * 0.08, 0.98, 0, 0.3, 0.012, 0.22); }],
  desk: [1.5, 0.75, 1, (b, o) => {
    const c = o.hex ?? 0xa8825a; b.box("grain", c, 0, 0.72, 0, 1.5, 0.045, 0.75).box("grain", c, 0.52, 0, 0, 0.42, 0.72, 0.68).box("grain", c, -0.71, 0, 0, 0.05, 0.72, 0.68).box("grain", c, -0.1, 0.3, -0.32, 1.2, 0.42, 0.025);
    drawers(b, "grain", c, 0.52, 0.04, 0.345, 0.4, 0.66, 1, 3);
    if (o.pc !== 0) { b.soft("*plain", 0xc8c4b4, -0.1, 0.78, -0.12, 0.44, 0.36, 0.38, 0.04).box("*plain", 0xc8c4b4, -0.1, 0.765, -0.12, 0.3, 0.03, 0.28).sign("screen", -0.1, 0.83, 0.075, 0.34, 0.26, 0, { glow: o.on ? 0.6 : 0 }).box("*plain", 0xd8d4c4, -0.1, 0.765, 0.2, 0.42, 0.025, 0.15); }
    b.sign("sheet1", 0.34, 0.77, 0.16, 0.2, 0.27, 0, { lean: -P / 2, roll: 0.2 }).sign("sheet1", 0.42, 0.773, 0.05, 0.2, 0.27, 0, { lean: -P / 2, roll: -0.3 }); cup(b, 0.55, 0.765, -0.2, 0x5a8a9a); b.cyl("*plain", 0x3a3e40, -0.56, 0.765, -0.2, 0.04, 0.11, 7).rod("plain", 0xc84a34, -0.56, 0.8, -0.2, -0.53, 0.95, -0.21, 0.006, 3);
    if (o.lamp) b.cyl("*metal", 0x2f5a4a, 0.6, 0.765, 0.12, 0.07, 0.02, 9).rod("*metal", 0x2f5a4a, 0.6, 0.78, 0.12, 0.56, 1.08, -0.02, 0.012, 5).lathe("!plain", 0x9ad8a8, [[0.12, 0], [0.05, 0.09], [0, 0.09]], 0.54, 1.02, 0.04, 9);
  }],
  office: [0.56, 0.56, 1, (b, o) => { for (let i = 0; i < 5; i++) { const a = i * 1.257; b.rod("*metal", 0x3a3e40, 0, 0.12, 0, Math.sin(a) * 0.26, 0.07, Math.cos(a) * 0.26, 0.018, 5).ball("plain", 0x202224, Math.sin(a) * 0.26, 0.035, Math.cos(a) * 0.26, 0.035, 0.035, 0.035, 6, 4); } b.cyl("*metal", 0x3a3e40, 0, 0.1, 0, 0.025, 0.34, 6).soft("fabric", o.hex ?? 0x3e4a52, 0, 0.44, 0.02, 0.48, 0.1, 0.46, 0.04).soft("fabric", o.hex ?? 0x3e4a52, 0, 0.6, -0.22, 0.44, 0.48, 0.08, 0.035, -0.12); for (const s of [-1, 1]) b.box("plain", 0x26282a, s * 0.27, 0.66, 0.02, 0.05, 0.03, 0.26).rod("*metal", 0x3a3e40, s * 0.27, 0.48, 0.02, s * 0.27, 0.66, 0.02, 0.012, 4); }],
  files: [0.5, 0.6, 1.35, (b, o) => { const n = o.n || 1; for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * 0.5, c = o.hex ?? 0x7a8a84; b.box("*metal", c, x, 0, 0, 0.47, 1.32, 0.58); for (let i = 0; i < 4; i++) b.box("*metal", c, x, 0.04 + i * 0.32, 0.29, 0.43, 0.29, 0.025).box("*metal", 0xc8ced0, x, 0.2 + i * 0.32, 0.315, 0.14, 0.025, 0.025).box("plain", 0xf0ece0, x, 0.26 + i * 0.32, 0.304, 0.12, 0.05, 0.005); }  }],
  lockers: [1.6, 0.5, 1.85, (b, o) => { const n = o.n || 4, c = o.hex ?? 0x5e7a86; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.4; b.box("*metal", c, x, 0.06, 0, 0.39, 1.78, 0.46).box("*metal", c, x, 0.1, 0.235, 0.35, 1.7, 0.02); for (let k = 0; k < 4; k++) b.box("plain", 0x26343a, x, 1.5 + k * 0.05, 0.247, 0.2, 0.018, 0.004); b.box("*metal", 0xc8ced0, x + 0.12, 0.9, 0.255, 0.025, 0.12, 0.025); } }],
  safe: [0.7, 0.65, 0.95, (b) => b.soft("*metal", 0x3e4a44, 0, 0, 0, 0.68, 0.92, 0.62, 0.03).box("*metal", 0x4e5c54, 0, 0.08, 0.31, 0.56, 0.76, 0.04).cyl("*metal", 0xc8ced0, -0.08, 0.42, 0.34, 0.075, 0.04, 14, 0.06, P / 2).rod("*metal", 0xc8ced0, 0.14, 0.38, 0.36, 0.14, 0.56, 0.36, 0.016, 5)],
  seats: [2, 0.6, 0.85, (b, o) => { const n = o.n || 4, w = n * 0.5; b.box("*metal", 0x6a7276, 0, 0.36, 0, w, 0.05, 0.06); for (const s of [-1, 1]) b.box("*metal", 0x6a7276, s * (w / 2 - 0.2), 0, 0, 0.05, 0.38, 0.4); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.5; b.soft("*plain", o.hex ?? 0x4a7f8c, x, 0.41, 0.03, 0.44, 0.05, 0.42, 0.02).soft("*plain", o.hex ?? 0x4a7f8c, x, 0.5, -0.2, 0.44, 0.38, 0.05, 0.02, -0.16); } }],
  vending: [0.95, 0.8, 1.9, (b, o) => { b.soft("*plain", o.hex ?? 0xb03a30, 0, 0.04, 0, 0.92, 1.84, 0.76, 0.04).box("plain", 0x1a2226, -0.12, 0.5, 0.375, 0.58, 1.16, 0.02); for (let i = 0; i < 4; i++) goods(b, i % 2 ? "bottles" : "packs", -0.12, 0.54 + i * 0.28, 0.395, 0.52, 0.22, 0.01); b.glass(-0.12, 0.5, 0.41, 0.58, 1.16, 0, 0xcfe8ea, 0.16).box("*metal", 0x2a2c2e, 0.32, 0.9, 0.38, 0.18, 0.5, 0.02).box("!plain", 0x6ad8b0, 0.32, 1.26, 0.392, 0.12, 0.07, 0.01).box("plain", 0x1a1c1e, -0.12, 0.2, 0.385, 0.5, 0.18, 0.02); }],
  cells: [0, 0, 0, (b, o) => { const l = o.l || 2; for (const y of [0.05, 1.1, 2.1]) b.box("*metal", 0x4a5054, 0, y, 0, l, 0.07, 0.06); for (let i = 0; i <= l / 0.14; i++) b.rod("*metal", 0x6a7276, -l / 2 + i * 0.14, 0.05, 0, -l / 2 + i * 0.14, 2.15, 0, 0.018, 5); }],
  bunk: [0.85, 2, 0.55, (b) => { b.box("*metal", 0x5a6266, 0, 0.32, 0, 0.8, 0.06, 1.94); legs(b, "*metal", 0x5a6266, 0.78, 1.9, 0.34, 0.05); b.soft("fabric", 0x9aa4a0, 0, 0.38, 0, 0.76, 0.12, 1.88, 0.04).soft("fabric", 0xd8d8d0, 0, 0.48, -0.74, 0.52, 0.1, 0.32, 0.04).soft("fabric", 0x5a6a62, 0, 0.42, 0.42, 0.8, 0.12, 0.96, 0.03); }],
  board: [0, 0, 0, (b, o) => b.box("grain", 0x8a6244, 0, 1.12, 0.02, (o.w || 1.4) + 0.08, (o.w || 1.4) * 0.55 + 0.08, 0.03).sign(o.art || "cork", 0, 1.16, 0.042, o.w || 1.4, (o.w || 1.4) * 0.55), "wall"],
  coffeebar: [2.6, 0.7, 1.4, (b) => {
    b.box("plank", 0xb08c68, 0, 0, 0, 2.6, 0.98, 0.6).box("grain", 0x6a4428, 0, 0.98, 0.02, 2.7, 0.06, 0.76).box("*metal", 0xc8ced0, 0, 0.12, 0.34, 2.5, 0.03, 0.03);
    b.soft("*metal", 0xa83c30, -0.76, 1.04, -0.06, 0.66, 0.42, 0.42, 0.04).box("*metal", 0xc8ced0, -0.76, 1.12, 0.16, 0.5, 0.05, 0.12).box("*metal", 0xc8ced0, -0.76, 1.05, 0.14, 0.5, 0.02, 0.2); for (const x of [-0.9, -0.62]) { b.cyl("*metal", 0x3a3e40, x, 1.17, 0.18, 0.035, 0.06, 8); cup(b, x, 1.07, 0.18); } for (let i = 0; i < 5; i++) cup(b, -1 + i * 0.12, 1.46, -0.04, i % 2 ? 0xe8e2d6 : 0xd8c8a8);
    b.glass(0.55, 1.04, 0.2, 0.9, 0.36, 0, 0xd8eeee, 0.2).box("grain", 0x8a5c38, 0.55, 1.4, 0, 0.94, 0.03, 0.44); for (const s of [-1, 1]) b.box("grain", 0x8a5c38, 0.55 + s * 0.45, 1.04, 0, 0.03, 0.36, 0.42); for (let i = 0; i < 4; i++) { plate(b, 0.22 + i * 0.22, 1.05, 0.04); b.ball("plain", [0xc8803a, 0x6a3a24, 0xe0a860, 0xb85a4a][i], 0.22 + i * 0.22, 1.09, 0.04, 0.07, 0.05, 0.07, 8, 4); } b.soft("*plain", 0x4a4e50, 1.12, 1.04, 0, 0.3, 0.16, 0.32, 0.03);
  }],

  // ---------- the hospital ----------
  hospbed: [0.98, 2.1, 1, (b, o) => {
    const c = 0xc8ced0; b.box("*metal", c, 0, 0.42, 0, 0.86, 0.06, 2); for (const x of [-1, 1]) for (const z of [-1, 1]) b.rod("*metal", c, x * 0.4, 0.1, z * 0.9, x * 0.4, 0.44, z * 0.9, 0.02, 6).cyl("plain", 0x3a3e40, x * 0.4, 0, z * 0.9, 0.055, 0.04, 9, 0.055, 0, 0, P / 2);
    b.soft("*plain", 0x7fb0b0, 0, 0.5, -1.02, 0.92, 0.5, 0.05, 0.03).soft("*plain", 0x7fb0b0, 0, 0.46, 1.02, 0.92, 0.36, 0.05, 0.03);
    b.soft("fabric", 0xe4e6e0, 0, 0.48, 0.26, 0.84, 0.14, 1.4, 0.04).soft("fabric", 0xe4e6e0, 0, 0.56, -0.66, 0.84, 0.14, 0.72, 0.04, o.flat ? 0 : 0.32).soft("fabric", 0xf4f4ee, 0, o.flat ? 0.62 : 0.76, -0.78, 0.56, 0.12, 0.34, 0.05, o.flat ? 0 : 0.32);
    if (o.messy) b.soft("fabric", o.hex ?? 0x9ac0bc, 0.1, 0.6, 0.5, 0.9, 0.12, 0.8, 0.05, 0.06, 0.3); else b.soft("fabric", o.hex ?? 0x9ac0bc, 0, 0.52, 0.34, 0.9, 0.13, 1.24, 0.04);
    for (const s of [-1, 1]) for (const y of [0.62, 0.76]) b.rod("*metal", c, s * 0.46, y, -0.5, s * 0.46, y, 0.2, 0.012, 5); b.sign("sheet1", 0.1, 0.54, 1.05, 0.2, 0.26);
    if (o.blood) b.mark("blood", 0xffffff, 0.05, 0.2, 0.5, 0.5, 1, 0.8, 0.66);
  }],
  drip: [0.3, 0.3, 0.3, (b) => { for (let i = 0; i < 4; i++) b.rod("*metal", 0xb8bec0, 0, 0.1, 0, Math.sin(i * 1.571) * 0.22, 0.04, Math.cos(i * 1.571) * 0.22, 0.014, 4); b.rod("*metal", 0xc8ced0, 0, 0.08, 0, 0, 1.75, 0, 0.012, 5).rod("*metal", 0xc8ced0, -0.13, 1.75, 0, 0.13, 1.75, 0, 0.01, 4).soft("*plain", 0xd8ecf0, 0.11, 1.48, 0, 0.12, 0.24, 0.04, 0.02).soft("*plain", 0xd8a8a0, -0.11, 1.5, 0, 0.11, 0.22, 0.04, 0.02).rod("*plain", 0xe8f0f0, 0.11, 1.48, 0, 0.05, 0.9, 0.1, 0.005, 3); }],
  monitor: [0.5, 0.46, 1.3, (b) => { legs(b, "*metal", 0xb8bec0, 0.44, 0.4, 0.86, 0.03); for (const y of [0.18, 0.5, 0.84]) b.box("*metal", 0xd8dcda, 0, y, 0, 0.48, 0.025, 0.44); b.soft("*plain", 0xdcdcd4, 0, 0.87, 0, 0.4, 0.32, 0.28, 0.03).sign("pulse", 0, 0.91, 0.145, 0.3, 0.23, 0, { glow: 0.75 }); b.box("*plain", 0xc8d0d0, 0, 0.53, 0.02, 0.36, 0.16, 0.3).box("!plain", 0x7ad880, 0.12, 0.62, 0.175, 0.025, 0.02, 0.01); }],
  screenwall: [1.7, 0.3, 1.6, (b, o) => { const c = o.hex ?? 0xa9c6c0; for (let i = 0; i < 3; i++) b.frame(-0.58 + i * 0.58, 0, (i % 2) * 0.12, 0, i === 1 ? -0.2 : 0.2, 0, () => { for (const s of [-1, 1]) b.rod("*metal", 0xc8ced0, s * 0.29, 0.02, 0, s * 0.29, 1.66, 0, 0.014, 5); b.rod("*metal", 0xc8ced0, -0.29, 1.64, 0, 0.29, 1.64, 0, 0.012, 5).box("drape", c, 0, 0.28, 0, 0.55, 1.32, 0.02); }); }],
  curtainrail: [0, 0, 0, (b, o) => { const l = o.l || 2.2; b.rod("*metal", 0xc8ced0, -l / 2, 2.05, 0, l / 2, 2.05, 0, 0.014, 5).soft("drape", o.hex ?? 0xa9c6c0, -l / 2 + l * 0.2, 0.25, 0, l * 0.4, 1.8, 0.1, 0.03); }],
  wheelchair: [0.66, 0.9, 0.95, (b) => { for (const s of [-1, 1]) { b.ring("plain", 0x26282a, s * 0.29, 0.3, -0.1, 0.27, 0.022, 0, 0, P / 2, 18, 5).ring("*metal", 0xc8ced0, s * 0.32, 0.3, -0.1, 0.23, 0.01, 0, 0, P / 2, 16, 4); for (let i = 0; i < 6; i++) b.rod("*metal", 0xb0b8ba, s * 0.29, 0.3, -0.1, s * 0.29, 0.3 + Math.sin(i * 1.047) * 0.26, -0.1 + Math.cos(i * 1.047) * 0.26, 0.005, 3); b.cyl("plain", 0x26282a, s * 0.24, 0.05, 0.34, 0.08, 0.04, 10, 0.08, 0, 0, P / 2).rod("*metal", 0xb0b8ba, s * 0.25, 0.44, -0.24, s * 0.25, 0.95, -0.3, 0.014, 5).rod("*metal", 0xb0b8ba, s * 0.25, 0.44, -0.24, s * 0.25, 0.42, 0.26, 0.014, 5).rod("*metal", 0xb0b8ba, s * 0.25, 0.42, 0.26, s * 0.2, 0.12, 0.42, 0.014, 5).box("plain", 0x2e3234, s * 0.27, 0.64, -0.02, 0.06, 0.04, 0.32).box("*metal", 0x8a9294, s * 0.13, 0.1, 0.44, 0.16, 0.015, 0.14); } b.soft("plain", 0x2f4650, 0, 0.42, 0.02, 0.46, 0.05, 0.44, 0.02).soft("plain", 0x2f4650, 0, 0.5, -0.27, 0.46, 0.4, 0.04, 0.015, -0.1); }],
  gurney: [0.7, 2, 0.95, (b, o) => { for (const x of [-1, 1]) for (const z of [-1, 1]) b.rod("*metal", 0xb8bec0, x * 0.26, 0.08, z * 0.8, x * 0.26, 0.74, z * -0.5, 0.016, 5).cyl("plain", 0x3a3e40, x * 0.26, 0, z * 0.8, 0.07, 0.04, 9, 0.07, 0, 0, P / 2); b.box("*metal", 0xc8ced0, 0, 0.74, 0, 0.62, 0.04, 1.9).soft("plain", o.hex ?? 0x3e6f78, 0, 0.78, 0, 0.58, 0.09, 1.86, 0.03); if (o.body) { b.soft("fabric", 0xeef0ea, 0, 0.84, 0, 0.56, 0.2, 1.7, 0.09).ball("fabric", 0xeef0ea, 0, 0.98, -0.7, 0.14, 0.13, 0.15, 9, 6).soft("fabric", 0xeef0ea, 0, 0.94, 0.72, 0.3, 0.18, 0.16, 0.06); } else b.soft("fabric", 0xf0f0ea, 0, 0.86, -0.72, 0.46, 0.09, 0.28, 0.04); }],
  optable: [0.8, 2.1, 1, (b) => { b.box("*metal", 0x9aa4a8, 0, 0, 0, 0.6, 0.08, 1).box("*metal", 0xb0b8ba, 0, 0.08, 0, 0.3, 0.66, 0.42).box("*metal", 0xc8ced0, 0, 0.74, 0, 0.62, 0.05, 1.96).soft("plain", 0x2f4a54, 0, 0.79, 0.28, 0.6, 0.09, 1.3, 0.03).soft("plain", 0x2f4a54, 0, 0.8, -0.72, 0.5, 0.09, 0.5, 0.03, 0.1); for (const s of [-1, 1]) b.rod("*metal", 0xc8ced0, s * 0.34, 0.76, -0.5, s * 0.34, 0.76, 0.5, 0.014, 5); b.soft("fabric", 0x5a9a94, 0, 0.86, 0.4, 0.66, 0.05, 0.9, 0.02); b.mark("blood", 0xffffff, 0.02, 0.2, 0.4, 0.4, 0, 0.8, 0.92); }],
  oplamp: [0, 0, 0, (b) => { b.rod("*metal", 0xd8dcda, 0.5, 2.6, -0.3, 0.5, 2.1, -0.3, 0.035, 7).rod("*metal", 0xd8dcda, 0.5, 2.12, -0.3, 0, 1.96, 0, 0.025, 6).lathe("*plain", 0xe8ecea, [[0.36, 0], [0.32, 0.12], [0.1, 0.18], [0, 0.18]], 0, 1.76, 0, 18, 0.12); for (let i = 0; i < 6; i++) b.cyl("!plain", 0xf4f8e8, Math.sin(i * 1.047) * 0.2, 1.755, Math.cos(i * 1.047) * 0.2, 0.07, 0.012, 9); }],
  tray: [0.6, 0.42, 0.9, (b) => { legs(b, "*metal", 0xb8bec0, 0.54, 0.36, 0.84, 0.025).box("*metal", 0xd0d6d8, 0, 0.84, 0, 0.58, 0.025, 0.4).box("*metal", 0xd0d6d8, 0, 0.3, 0, 0.54, 0.02, 0.36).box("fabric", 0x5a9a94, 0, 0.866, 0, 0.5, 0.008, 0.32); for (let i = 0; i < 6; i++) b.box("*metal", 0xe4eaec, -0.18 + i * 0.07, 0.876, wob(0.03), 0.014, 0.01, 0.2 - (i % 3) * 0.04, 0, wob(0.2)); if (!b.bare) b.lathe("*metal", 0xc8ced0, [[0.05, 0], [0.08, 0.05], [0, 0.02]], 0.02, 0.32, 0, 9); }],
  xray: [1, 2.2, 1.9, (b) => { b.box("*plain", 0xdce0dc, 0, 0, 0, 0.7, 0.6, 1.9).soft("plain", 0x3a4a52, 0, 0.6, 0, 0.72, 0.09, 2, 0.03).box("*metal", 0xb0b8ba, -0.46, 0, -0.5, 0.14, 1.85, 0.2).box("*plain", 0xdce0dc, -0.1, 1.5, -0.5, 0.8, 0.14, 0.2).soft("*plain", 0xe8ecea, 0.16, 1.24, -0.5, 0.36, 0.3, 0.36, 0.04).box("plain", 0x26282a, 0.16, 1.2, -0.5, 0.22, 0.05, 0.22).box("!plain", 0xf0d060, 0.16, 1.38, -0.315, 0.1, 0.05, 0.01); }],
  lightbox: [0, 0, 0, (b) => { b.box("*metal", 0xc8ced0, 0, 1.2, 0.03, 0.98, 0.66, 0.05); for (const s of [-1, 1]) b.sign("bones", s * 0.24, 1.24, 0.06, 0.42, 0.57, 0, { glow: 0.5 }); }, "wall"],
  labbench: [2.2, 0.72, 1.3, (b, o) => {
    const w = o.w || 2.2; b.box("*plain", 0xdce4e2, 0, 0.06, 0, w, 0.78, 0.62).box("plain", 0x33383a, 0, 0, -0.02, w - 0.06, 0.07, 0.56).box("*plain", 0x3e4a4c, 0, 0.84, 0, w + 0.04, 0.05, 0.72); doors(b, "*plain", 0xc8d6d4, 0, 0.08, 0.315, w, 0.74, Math.round(w / 0.5));
    b.box("*metal", 0xc8ced0, 0, 1.28, -0.2, w, 0.03, 0.26); for (const s of [-1, 1]) b.rod("*metal", 0xc8ced0, s * (w / 2 - 0.05), 0.89, -0.2, s * (w / 2 - 0.05), 1.3, -0.2, 0.014, 5); goods(b, "bottles", 0, 1.31, -0.1, w - 0.2, 0.24, 0.18);
    b.box("*plain", 0xe8ecea, -w * 0.3, 0.89, 0, 0.2, 0.04, 0.26).rod("*plain", 0xe8ecea, -w * 0.3, 0.93, -0.08, -w * 0.3, 1.14, -0.06, 0.03, 6).rod("*plain", 0x2a2c2e, -w * 0.3, 1.2, -0.12, -w * 0.3, 1.02, 0.04, 0.028, 7);
    for (const [x, c] of [[-0.05, 0x7ad0b0], [0.12, 0xe8c050], [0.27, 0xd87a90]]) b.lathe("*plain", 0xd0e8ec, [[0.02, 0], [0.075, 0.01], [0.02, 0.13], [0.02, 0.19], [0, 0.19]], x, 0.89, 0.06, 9).cyl("*plain", c, x, 0.893, 0.06, 0.068, 0.045, 9, 0.046);
    b.box("grain", 0xc8a070, w * 0.34, 0.89, 0.04, 0.3, 0.05, 0.1); for (let i = 0; i < 5; i++) b.cyl("*plain", [0x7ad0b0, 0xd87a90, 0xe8c050, 0x80a8e0, 0xd8e8ec][i], w * 0.34 - 0.11 + i * 0.055, 0.92, 0.04, 0.014, 0.13, 6);
  }],
  medcab: [0.95, 0.42, 1.8, (b) => {
    const c = 0xe4eae8; b.box("*plain", c, 0, 0.05, 0, 0.92, 0.68, 0.4).box("*plain", c, 0, 0.73, -0.18, 0.92, 1.06, 0.04).box("*plain", c, 0, 1.73, 0, 0.92, 0.06, 0.4).box("plain", 0x3a4648, 0, 0.73, -0.155, 0.84, 1, 0.012); for (const s of [-1, 1]) b.box("*plain", c, s * 0.44, 0.73, 0, 0.04, 1, 0.4);
    for (let i = 0; i < 3; i++) { if (i) b.box("*metal", 0xc8d0d2, 0, 0.735 + i * 0.32, -0.02, 0.84, 0.015, 0.3); goods(b, i === 1 ? "bottles" : "medicine", 0, 0.75 + i * 0.32, 0.13, 0.8, 0.27, 0.24); } for (const s of [-1, 1]) b.glass(s * 0.22, 0.73, 0.2, 0.42, 1, 0, 0xcfe8e6, 0.14); doors(b, "*plain", 0xd4dedc, 0, 0.08, 0.2, 0.88, 0.6, 2);
  }],
  coldlockers: [2.6, 0.9, 1.9, (b) => { b.box("*metal", 0xb8c0c2, 0, 0, 0, 2.6, 1.88, 0.86); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const x = -0.97 + i * 0.646, y = 0.06 + j * 0.6; if (i === 2 && j === 1) { b.box("plain", 0x14181a, x, y, 0.42, 0.56, 0.52, 0.04).box("*metal", 0xc8ced0, x, y + 0.1, 0.9, 0.5, 0.04, 1).box("*metal", 0xc4cccc, x - 0.3, y, 0.7, 0.04, 0.52, 0.56, 0, 0.1).soft("plain", 0x33383a, x, y + 0.14, 0.9, 0.44, 0.22, 0.94, 0.08); continue; } b.box("*metal", 0xc4cccc, x, y, 0.44, 0.58, 0.54, 0.04).box("*metal", 0x8a9294, x + 0.18, y + 0.22, 0.48, 0.05, 0.14, 0.04).box("plain", 0xf0ece0, x - 0.08, y + 0.32, 0.464, 0.18, 0.09, 0.006); } }],
  stairs: [1.6, 2.4, 1.2, (b, o) => { const n = 9, w = o.w || 1.6; for (let i = 0; i < n; i++) b.box("concrete", 0xd8d4cc, 0, 0, 1.2 - (i + 0.5) * (2.4 / n), w, (i + 1) * 0.17, 2.4 / n); for (const s of [-1, 1]) { b.rod("*metal", 0x5a6266, s * (w / 2 - 0.06), 1, 1.15, s * (w / 2 - 0.06), 2.4, -1.1, 0.025, 6); for (let i = 0; i < 5; i++) b.rod("*metal", 0x5a6266, s * (w / 2 - 0.06), 0.1 + i * 0.34, 1.1 - i * 0.54, s * (w / 2 - 0.06), 1.03 + i * 0.335, 1.1 - i * 0.54, 0.012, 4); } }],
  aid: [1.2, 1.2, 1.1, (b, o) => {
    for (let i = 0; i < 5; i++) b.box("wood", 0xd8b890, -0.48 + i * 0.24, 0.1, 0, 0.18, 0.03, 1.15); for (const x of [-0.5, 0, 0.5]) b.box("wood", 0xb89474, x, 0, 0, 0.09, 0.1, 1.15);
    const n = b.bare ? 0 : o.n ?? 3; for (let k = 0; k < n; k++) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) if (k < n - 1 || rand() < 0.75) { const x = -0.27 + i * 0.54, z = -0.27 + j * 0.54, y = 0.13 + k * 0.34; b.box("grain", pick([0xd8b888, 0xc8a674, 0xe0c498]), x + wob(0.02), y, z + wob(0.02), 0.52, 0.33, 0.52, 0, wob(0.06)).box("plain", 0xe8dcc0, x, y + 0.331, z, 0.52, 0.002, 0.07); if (j) b.sign("redcross", x, y + 0.07, z + 0.272, 0.19, 0.19); if (i) b.sign("redcross", x + 0.272, y + 0.07, z, 0.19, 0.19, P / 2); }
  }],
  fieldbed: [0.75, 1.9, 0.5, (b, o) => { for (const z of [-0.7, 0, 0.7]) for (const s of [-1, 1]) b.bar("grain", 0x9a7048, s * 0.32, 0, z, -s * 0.28, 0.38, z, 0.035); for (const s of [-1, 1]) b.rod("grain", 0x9a7048, s * 0.33, 0.39, -0.95, s * 0.33, 0.39, 0.95, 0.02, 6); b.box("canvas", 0xb8b490, 0, 0.385, 0, 0.66, 0.025, 1.86).soft("fabric", o.hex ?? 0x6f7f68, 0, 0.41, 0.24, 0.7, 0.07, 1.2, 0.03).soft("fabric", 0xe4e4da, 0, 0.42, -0.72, 0.44, 0.1, 0.28, 0.04); }],
};

// ---------- trees, bushes, hedges ----------
const LEAVES = { green: [0x86a050, 0x9ab05c, 0x708c44], gold: [0xd8a83c, 0xe6bc50, 0xc48c34], red: [0xb8502e, 0xc86a36, 0x9a3e28], dark: [0x5e7c48, 0x4e6a3e, 0x6f8c52], olive: [0x96984e, 0xa8a65a, 0x7e8444] };
export function tree(b, x, z, o = {}) {
  const k = o.k || 0.9 + rand() * 0.25, kind = o.kind || "round", tones = LEAVES[o.tone || "green"], h = (o.h || 2.1) * k, lean = wob(0.12), turn = rand() * 6.3;
  b.at(x, z, turn, 0, 1);
  b.on({ vary: 0.12 }, () => {
    if (kind === "pine") {
      const H = 5.6 * k;
      b.rod("bark", 0xe0a888, 0, 0, 0, lean, H, 0, 0.2 * k, 7, 0.03);
      const n = o.far ? 5 : 8;
      for (let i = 0; i < n; i++) { const u = i / n, y = 1 + u * (H - 1.4), r = (1.75 - 1.4 * u) * k; for (let j = 0; j < (o.far ? 5 : 7); j++) { const a = (j / (o.far ? 5 : 7)) * 6.283 + i * 0.9; b.card("spruce", pick([0xb8d0a8, 0xa0bc98, 0xc8d8ac]), Math.sin(a) * 0.05, y, Math.cos(a) * 0.05, r * 1.05, r * 1.25, a, { lean: 1.75 - u * 0.5, up: 0.7, sway: 0.12 }); } }
      return;
    }
    if (kind === "bare") {
      b.rod("bark", 0xd8c8bc, 0, 0, 0, lean, h, 0, 0.16 * k, 7, 0.07);
      for (let i = 0; i < 5; i++) { const a = i * 1.257; b.rod("bark", 0xd0c0b4, lean * 0.7, h * (0.6 + i * 0.08), 0, Math.sin(a) * 0.8 * k, h * (1.05 + i * 0.09), Math.cos(a) * 0.8 * k, 0.05 * k, 5, 0.02); b.card("twigs", 0xffffff, Math.sin(a) * 0.35 * k, h * 0.85, Math.cos(a) * 0.35 * k, 2.2 * k, 2.4 * k, a, { up: 0.5, sway: 0.1 }); }
      return;
    }
    const birch = kind === "birch", R = (o.r || (birch ? 0.85 : 1.25)) * k, H = birch ? h * 1.7 : h;
    b.rod(birch ? "plain" : "bark", birch ? 0xe8e4d8 : 0xe8cdb8, 0, 0, 0, lean, H, 0, (birch ? 0.12 : 0.2) * k, 8, 0.07 * k);
    if (birch) for (let i = 0; i < 12; i++) { const a = i * 2.4, y = 0.2 + i * 0.27 * k; b.box("plain", 0x2a2725, Math.sin(a) * 0.1 * k + (lean * y) / H, y, Math.cos(a) * 0.1 * k, 0.12, 0.04, 0.07, 0, a); }
    else for (let i = 0; i < 3; i++) { const a = i * 2.1; b.rod("bark", 0xe0c4ae, lean * 0.6, h * 0.62, 0, Math.sin(a) * R * 0.55, h * 1.12, Math.cos(a) * R * 0.55, 0.08 * k, 6, 0.03); }
    // The crown: leafy bodies with loose leaves around them.
    const n = birch ? 5 : o.far ? 4 : 6;
    b.on({ tall: true }, () => {
      for (let i = 0; i < n; i++) {
        const a = i * 2.4, u = i / n, q = i ? R * (birch ? 0.38 : 0.6) : 0, y = birch ? H * (0.6 + u * 0.42) : h + R * (0.45 + (i % 3) * 0.28), r = R * (i ? 0.55 : birch ? 0.55 : 0.74) * (0.88 + rand() * 0.24), px = Math.sin(a) * q + lean, pz = Math.cos(a) * q;
        crown(b, px, y, pz, r, r * 0.84, tones, o.far ? 9 : 15, [lean, y - r * 0.4, 0], o.leaf);
        if (o.fruit) for (let j = 0; j < 4; j++) { const t = rand() * 6.3; b.ball("*plain", o.fruit, px + Math.cos(t) * r * 1.08, y - r * 0.2 + wob(r * 0.6), pz + Math.sin(t) * r * 1.08, 0.065, 0.065, 0.065, 7, 5); }
      }
    });
  });
}
// A dark body under a coat of leaves.
function crown(b, x, y, z, r, h, tones, n, mid, leaf = "clump") {
  b.on({ dark: b.dark * 0.62 }, () => b.ball("leafage", tones[0], x, y, z, r * 0.84, h * 0.84, r * 0.84, 8, 5));
  for (let i = 0; i < n; i++) {
    // Even spread over the upper two thirds of the body.
    const e = 1 - ((i + 0.5) / n) * 1.62, c = Math.sqrt(1 - e * e), t = i * 2.4 + rand() * 0.7, d = [Math.cos(t) * c, e, Math.sin(t) * c], k = 0.9 + rand() * 0.16;
    b.leaf(leaf, pick(tones), x + d[0] * r * k, y + d[1] * h * k, z + d[2] * r * k, [d[0] + wob(0.7), d[1] + wob(0.5) + 0.15, d[2] + wob(0.7)], r * (1.15 + rand() * 0.35), mid);
  }
}
export function bush(b, x, z, o = {}) {
  const k = o.k || 0.8 + rand() * 0.5, tones = LEAVES[o.tone || "dark"];
  b.at(x, z, rand() * 6.3).on({ vary: 0.14 }, () => {
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + rand(), r = 0.36 * k * (0.85 + rand() * 0.3), q = i ? 0.26 * k : 0; crown(b, Math.sin(a) * q, r * 0.62, Math.cos(a) * q, r, r * 0.85, tones, 7, [0, -0.1, 0]); }
    if (o.flowers) for (let i = 0; i < 7; i++) { const t = rand() * 6.3; b.plant("bloom", o.flowers, Math.cos(t) * 0.36 * k, Math.sin(t) * 0.36 * k, 0.34, 0.3, rand() * 3, 1, 0.2, 0.32 * k + rand() * 0.14); }
  });
}
export function hedge(b, x1, z1, x2, z2, o = {}) {
  const l = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(l / 0.8)), h = o.h || 0.9, w = o.w || 0.6, turn = Math.atan2(-(z2 - z1), x2 - x1), tones = LEAVES[o.tone || "dark"];
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; b.at(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, turn).on({ vary: 0.1 }, () => { b.on({ dark: 0.7 }, () => b.soft("leafage", tones[0], 0, 0, 0, l / n + 0.12, h * 0.94, w * 0.94, 0.14)); for (let j = 0; j < 9; j++) { const q = j % 3, p = wob(l / n) * 1.05; b.leaf("clump", pick(tones), p, q ? h * (0.3 + rand() * 0.62) : Math.min(h * 1.02, h * 0.94 + 0.05), q ? (q - 1.5) * w * 1.04 : wob(w), q ? [wob(0.6), 0.3, (q - 1.5) * 2] : [wob(0.6), 1, wob(0.6)], 0.5, [p, 0, 0], 0.08); } }); }
}
