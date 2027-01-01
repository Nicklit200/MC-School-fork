// What makes Галина of somebody: a headscarf full of flowers, a plait over her shoulder, a checked shirt, a quilted waistcoat
// and rubber boots up to the knee. And her pitchfork.
import * as T from "three";
import { ball, box, cone, cyl } from "./models.js";

const SCARF = 0xb8283c, EDGE = 0x8a1c30, HAIR = 0x8a5230, CREAM = 0xf3e6c4, WOOL = 0x8b6f33, SEAM = 0x5e4a20, BOOT = 0x2f7a4e;
// Five petals, flat, as they are printed on cloth.
const PETALS = new T.ShapeGeometry(new T.Shape(Array.from({ length: 25 }, (_, i) => { const a = (i / 25) * 2 * Math.PI, r = 0.5 * (0.58 + 0.42 * Math.abs(Math.cos(a * 2.5))); return new T.Vector2(Math.cos(a) * r, Math.sin(a) * r); })));
// k: the pieces of this part of her, w: how broad she is.
export function countrywoman(k, part, w = 1) {
  const deep = 0.66 * 1.15;
  if (part === "torso") {
    // Checks on the shirt where the waistcoat leaves it free, and what is under it.
    k.add("plain", ball, WOOL, [0, 0.31, 0.075], [0.37 * w, 0.2, 0.2]);
    // Quilted: one soft ring over the other, the thread between them is dark.
    for (const [y, r] of [[0.03, 0.196], [0.1, 0.192], [0.17, 0.194], [0.24, 0.2], [0.31, 0.207], [0.38, 0.206]]) k.add("plain", cyl, y % 0.14 < 0.05 ? 0x947839 : WOOL, [0, y, 0], [2 * r * w * 1.05, 0.058, 2 * r * deep * 1.12]).add("plain", cyl, SEAM, [0, y - 0.035, 0], [2 * r * w * 1.02, 0.016, 2 * r * deep * 1.09]);
    for (const i of [-1, 1]) k.add("plain", ball, WOOL, [i * 0.165 * w, 0.43, 0], [0.17, 0.1, 0.25]);
    // Open in front: the shirt, and two buttons that hold nothing.
    k.add("plain", box, 0x3f63a2, [0, 0.26, 0.163], [0.075, 0.36, 0.03], [0.02, 0, 0]);
    for (const y of [0.14, 0.24, 0.34]) k.add("plain", box, CREAM, [0, y, 0.179], [0.077, 0.02, 0.006], [0.02, 0, 0]);
    k.add("plain", box, CREAM, [0, 0.26, 0.18], [0.014, 0.35, 0.006], [0.02, 0, 0]);
    for (const [y, s] of [[0.12, 1], [0.2, 1]]) k.add("shiny", ball, 0xe8c860, [s * 0.065, y, 0.17], [0.03, 0.03, 0.02]);
    // Big pockets: seeds, twine, an apple.
    for (const i of [-1, 1]) k.add("plain", box, 0x7c622b, [i * 0.12 * w, 0.07, 0.158], [0.12, 0.13, 0.03], [0, i * 0.3, 0]).add("plain", box, SEAM, [i * 0.12 * w, 0.135, 0.168], [0.125, 0.02, 0.02], [0, i * 0.3, 0]);
    k.add("plain", ball, 0xd8402c, [-0.125 * w, 0.15, 0.17], [0.075, 0.07, 0.06]);
    // The plait comes from under the scarf and lies on her right side.
    for (let i = 0; i < 7; i++) k.add("plain", ball, i % 2 ? HAIR : 0x9a6038, [-0.085 - Math.sin(i * 0.5) * 0.03, 0.53 - i * 0.052, 0.06 + Math.min(1, i / 2.5) * 0.11], [0.072 - i * 0.004, 0.075, 0.066]);
    k.add("plain", ball, 0xf0c040, [-0.092, 0.17, 0.175], [0.05, 0.035, 0.045]);
  }
  if (part === "sleeve") for (const y of [-0.05, -0.12, -0.19]) k.add("plain", cyl, CREAM, [0, y, 0], [0.153 * Math.max(1, w), 0.018, 0.153 * Math.max(1, w)]);
  // Rolled up to the elbow.
  if (part === "arm") k.add("plain", cyl, 0x3f63a2, [0, 0.005, 0], [0.155, 0.065, 0.155]).add("plain", cyl, CREAM, [0, -0.026, 0], [0.158, 0.014, 0.158]);
  if (part === "head") {
    // The scarf covers all but her face and is tied under the chin. Seen from above it is all one sees of her.
    k.add("plain", ball, SCARF, [0, 0.182, -0.034], [0.268, 0.272, 0.27]).add("plain", ball, SCARF, [0, 0.05, -0.075], [0.21, 0.24, 0.18]).add("plain", ball, EDGE, [0, 0.165, -0.004], [0.25, 0.276, 0.19]);
    for (const i of [-1, 1]) k.add("plain", box, EDGE, [i * 0.098, 0.066, 0.036], [0.022, 0.14, 0.075], [0.3, 0, i * 0.38]).add("plain", cone, SCARF, [i * 0.055, -0.045, 0.098], [0.075, 0.13, 0.035], [0.35, 0, i * 0.75]);
    k.add("plain", ball, SCARF, [0, 0.004, 0.092], [0.06, 0.05, 0.05]).add("plain", ball, HAIR, [0, 0.24, 0.062], [0.15, 0.06, 0.1], [0.3, 0, 0]);
    // Big flowers with green leaves under them.
    for (const [a, b, hex, s] of [[2.9, 1.2, 0xfff2e2, 0.15], [0.75, 0.86, 0xffa0bc, 0.12], [-0.95, 0.8, 0xffd25a, 0.12], [2.05, 0.6, 0xffd25a, 0.13], [-2.15, 0.62, 0xffa0bc, 0.14], [3.14, 0.1, 0xffd25a, 0.13], [1.5, 0.16, 0xffa0bc, 0.11], [-1.55, 0.14, 0xfff2e2, 0.11]]) {
      const n = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], at = (r) => [n[0] * 0.134 * r, 0.182 + n[1] * 0.136 * r, -0.034 + n[2] * 0.135 * r];
      k.add("plain", PETALS, 0x3f8a4a, at(1.03), [s * 1.2, s * 1.2, 1], [-b, a, 0.6]).add("plain", PETALS, hex, at(1.06), [s, s, 1], [-b, a, 0]).add("plain", PETALS, hex === 0xffd25a ? 0xd8602c : 0xf6b62c, at(1.085), [s * 0.36, s * 0.36, 1], [-b, a, 0.3]);
    }
    for (const i of [-1, 1]) k.add("plain", ball, 0xe89a86, [i * 0.064, 0.108, 0.092], [0.045, 0.036, 0.024]);
    k.add("plain", box, 0xb84a44, [0, 0.063, 0.111], [0.06, 0.016, 0.018]);
  }
}
export const FACE = { who: "farmer", female: true, skin: 0xe2a98a, hairColor: HAIR, hair: 5, top: 0x3f63a2, bare: true, pants: 0x4a4038, boots: BOOT, wide: 1.13, more: countrywoman };

// Four tines on a long handle. The hand takes it at a third of its length: g: the pieces, all along y.
export function fork(g) {
  g.add("wood", cyl, 0xe8c896, [0, 0.4, 0], [0.05, 1.5, 0.05]).add("wood", cyl, 0xc09a68, [0, -0.36, 0], [0.062, 0.05, 0.062]);
  g.add("shiny", cyl, 0x7a868c, [0, 1.12, 0], [0.06, 0.2, 0.06]).add("shiny", box, 0x8a969c, [0, 1.225, 0], [0.31, 0.034, 0.034]);
  for (const x of [-0.145, -0.049, 0.049, 0.145]) g.add("shiny", box, 0xaab6bc, [x, 1.38, -0.012], [0.02, 0.3, 0.022], [-0.05, 0, 0]).add("shiny", cone, 0xd6dee2, [x, 1.57, -0.012], [0.024, 0.12, 0.024], [0.06, 0, 0]);
  return g;
}
