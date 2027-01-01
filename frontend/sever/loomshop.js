// What stands in the weaving room behind the workshop, level by level: the loom with its threads, a spinning wheel, wool and dry grass;
// then a sewing machine with a treadle, rolls of cloth, a mirror; in the end the great table for armour, a press, leather and plates.
// Everything is drawn around the origin with its front to the south, like the furniture in props.js. Where it stands: wings.js and
// plot.js, what is made there: data.js and sets.js.
import { Batch } from "./batch.js";
import { rand } from "./dice.js";
import { kit } from "./props.js";

const P = Math.PI, E = P / 2, { pick, wob } = kit, { sin, cos } = Math;
const OAK = 0x7a5434, HONEY = 0xd2a066, PALE = 0xe6c694, IRON = 0x2a2f33, STEEL = 0xb4bfc5, GOLD = 0xe0ac3c, RED = 0xc8503a, CREAM = 0xf2e6cc, TEAL = 0x3f7f78, SAND = 0xd8b070, MOSS = 0x7f8f4a, WINE = 0x8a3440, NIGHT = 0x3c5478, LEATHER = 0x8a5230;
const YARN = [RED, CREAM, TEAL, SAND, MOSS, WINE, NIGHT, 0xe88a4a];
// A cone of yarn, a ball of wool, a skein that hangs over a peg.
const cone = (b, x, y, z, hex, k = 1) => b.lathe("fabric", hex, [[0.055 * k, 0], [0.06 * k, 0.03 * k], [0.03 * k, 0.15 * k], [0.018 * k, 0.16 * k], [0, 0.16 * k]], x, y, z, 9).cyl("grain", PALE, x, y + 0.155 * k, z, 0.012 * k, 0.03 * k, 6);
const wool = (b, x, y, z, r, hex) => { b.ball("fabric", hex, x, y, z, r, r * 0.9, r, 9, 6); for (const t of [0.4, 1.5, 2.6]) b.ring("fabric", hex, x, y + r * 0.9, z, r * 0.94, r * 0.07, E * 0.8, t, 0, 12, 4); };
const skein = (b, x, y, z, hex, l = 0.44) => { for (const [u, k] of [[-0.022, 1], [0.022, 0.96]]) b.soft("fabric", hex, x + u, y - l * k, z, 0.05, l * k, 0.06, 0.022); b.box("fabric", CREAM, x, y - l * 0.62, z, 0.1, 0.03, 0.07); };
// A roll of cloth that looks out of a shelf with its end.
const roll = (b, x, y, z, r, l, hex, mat = "fabric") => b.cyl(mat, hex, x, y + r, z - l / 2, r, l, 12, r, E).cyl("grain", PALE, x, y + r, z - l / 2 - 0.012, r * 0.3, l + 0.024, 8, r * 0.3, E).ring(mat, CREAM, x, y + r, z + l / 2 + 0.002, r * 0.62, r * 0.05, E, 0, 0, 14, 4);
// How the strips of the cloth on the loom follow each other, from the beam backwards: [colour, how wide].
const WEFT = [[RED, 0.09], [CREAM, 0.03], [TEAL, 0.05], [CREAM, 0.03], [RED, 0.12], [SAND, 0.035], [NIGHT, 0.035], [SAND, 0.035], [RED, 0.06]];

export const SHOP = {
  // ---------- a loom ----------
  // Two sides of beams, the warp from the beam at the back over the heddles to the one in front, the cloth growing on it, the batten that
  // beats it home, and two treads. level 2: it is the old one, it stands aside now, with another cloth on it.
  loom: [1.9, 1.44, 1.72, (b, o) => {
    const old = o.level > 1, wood = old ? 0xb98a5a : HONEY, dark = old ? 0x6e4a30 : 0xa87444, w = 0.62, front = 0.56, back = -0.58;
    for (const s of [-1, 1]) {
      const x = s * 0.84;
      for (const [z, h] of [[front + 0.06, 0.98], [back - 0.04, 1.08], [-0.1, 1.68]]) b.box("grain", wood, x, 0, z, 0.1, h, 0.12).box("grain", dark, x, 0, z, 0.15, 0.07, 0.17);
      b.box("grain", wood, x, 0.2, 0, 0.07, 0.12, 1.18).box("grain", wood, x, 0.8, 0, 0.08, 0.12, 1.24).bar("grain", dark, x, 0.3, front, x, 0.78, 0.05, 0.05, 0.07);
      // The wheel with teeth that holds the beam.
      b.cyl("grain", dark, x + s * 0.045, 0.9, front + 0.06, 0.1, 0.035, 12, 0.1, 0, 0, -s * E); for (let i = 0; i < 8; i++) b.box("grain", dark, x + s * 0.062, 0.9 + sin(i * 0.785) * 0.105 - 0.014, front + 0.06 + cos(i * 0.785) * 0.105, 0.03, 0.028, 0.028, i * 0.785);
    }
    // Across: the breast beam with what is woven already, the beam with the warp, the two on top.
    b.rod("grain", wood, -0.84, 0.93, front + 0.02, 0.84, 0.93, front + 0.02, 0.05, 9).rod("fabric", old ? TEAL : RED, -w, 0.56, front - 0.06, w, 0.56, front - 0.06, 0.1, 12).rod("grain", dark, -0.84, 0.56, front - 0.06, 0.84, 0.56, front - 0.06, 0.035, 7)
      .rod("fabric", CREAM, -w, 0.98, back, w, 0.98, back, 0.1, 12).rod("grain", dark, -0.84, 0.98, back, 0.84, 0.98, back, 0.04, 7)
      .box("grain", wood, 0, 1.58, -0.1, 1.78, 0.1, 0.13).box("grain", dark, 0, 1.68, -0.1, 1.94, 0.05, 0.19).box("grain", wood, 0, 0.1, back + 0.02, 1.7, 0.1, 0.08);
    // The warp: so many threads that one sees them one by one, and under them the other half.
    for (let i = 0; i < 34; i++) { const x = -w + 0.015 + (i * (w * 2 - 0.03)) / 33, up = i % 2; b.rod("plain", up ? 0xfff6e2 : 0xe6d6b4, x, 1.075, back, x, 1.01 + (up ? 0.05 : -0.05), -0.1, 0.0055, 3).rod("plain", up ? 0xfff6e2 : 0xe6d6b4, x, 1.01 + (up ? 0.05 : -0.05), -0.1, x, 0.975, 0.17, 0.0055, 3); }
    // The cloth in its stripes, over the beam and down to its roll.
    let z = front + 0.035;
    for (const [hex, d] of old ? WEFT.map(([h, d]) => [h === RED ? TEAL : h === TEAL ? SAND : h, d]) : WEFT) { b.box("fabric", hex, 0, 0.972, z - d / 2, w * 2, 0.012, d); z -= d; }
    b.box("fabric", old ? TEAL : RED, 0, 0.6, front + 0.072, w * 2, 0.36, 0.014).box("fabric", CREAM, 0, 0.82, front + 0.074, w * 2, 0.03, 0.016).box("fabric", SAND, 0, 0.72, front + 0.074, w * 2, 0.02, 0.016);
    // The heddles on their cords, and the batten with its comb.
    for (const [q, y] of [[-0.06, 0.03], [-0.15, -0.05]]) {
      b.box("grain", dark, 0, 1.24 + y, q, 1.36, 0.045, 0.03).box("grain", dark, 0, 0.8 + y, q, 1.36, 0.045, 0.03);
      for (let i = 0; i < 17; i++) b.rod("plain", 0xd8dcd4, -w + 0.03 + (i * (w * 2 - 0.06)) / 16, 0.84 + y, q, -w + 0.03 + (i * (w * 2 - 0.06)) / 16, 1.25 + y, q, 0.005, 3);
      for (const s of [-0.5, 0.5]) b.rod("plain", CREAM, s, 1.28 + y, q, s, 1.6, -0.1, 0.008, 4).rod("plain", CREAM, s * 0.5, 0.8 + y, q, s * 0.3, 0.2, 0.1, 0.007, 3);
    }
    b.frame(0, 1.56, 0.02, -0.2, 0, 0, () => { for (const s of [-1, 1]) b.box("grain", wood, s * 0.74, -0.72, 0, 0.06, 0.74, 0.05); b.box("grain", wood, 0, -0.5, 0, 1.54, 0.07, 0.06).box("grain", wood, 0, -0.76, 0, 1.54, 0.1, 0.08); for (let i = 0; i < 30; i++) b.box("plain", 0xc8b898, -0.6 + i * 0.0414, -0.66, 0, 0.008, 0.17, 0.02); });
    // The shuttle lies on the cloth, its thread runs to the edge.
    b.frame(0.2, 0.99, 0.3, 0, 0.3, 0, () => b.lathe("*plain", 0x9a5a34, [[0, -0.15], [0.022, -0.09], [0.03, 0], [0.022, 0.09], [0, 0.15]], 0, 0.02, 0, 8, 0, 0, E, 1, 1.2).rod("fabric", CREAM, -0.06, 0.035, 0, 0.06, 0.035, 0, 0.018, 7)); b.rod("plain", CREAM, 0.2, 1.01, 0.3, -w, 0.985, 0.18, 0.005, 3);
    for (const s of [-1, 1]) b.bar("grain", wood, s * 0.17, 0.16, front - 0.05, s * 0.14, 0.07, back + 0.1, 0.1, 0.035);
  }],
  // What the dummy stands on, see mannequin.js: a round foot of oak and a pole at its back.
  figurestand: [0.5, 0.5, 1.7, (b) => b.cyl("grain", OAK, 0, 0, 0, 0.3, 0.035, 18, 0.29).cyl("grain", HONEY, 0, 0.035, 0, 0.26, 0.018, 18, 0.25).rod("*metal", IRON, 0, 0.04, -0.17, 0, 0.98, -0.155, 0.014, 7).rod("*metal", IRON, 0, 0.97, -0.157, 0, 1.0, -0.06, 0.012, 6)],
  loomseat: [1.1, 0.32, 0.5, (b) => { for (const s of [-1, 1]) b.box("grain", 0xa87444, s * 0.44, 0, 0, 0.07, 0.44, 0.28); b.box("grain", HONEY, 0, 0.44, 0, 1.1, 0.055, 0.32).box("grain", 0xa87444, 0, 0.16, 0, 0.84, 0.06, 0.05).soft("fabric", TEAL, 0, 0.495, 0, 0.62, 0.05, 0.28, 0.02); }],
  // A wheel that turns by a tread, the thread runs from the wool on the distaff to the bobbin.
  spinwheel: [0.95, 0.5, 1.15, (b) => {
    const wood = 0xb47a48, dark = 0x8a5634, c = [-0.2, 0.66];
    b.bar("grain", wood, -0.44, 0.34, 0, 0.44, 0.5, 0, 0.18, 0.06); for (const [x, z, X] of [[-0.44, 0.16, -0.36], [-0.44, -0.16, -0.36], [0.46, 0.16, 0.34], [0.46, -0.16, 0.34]]) b.bar("grain", dark, x, 0, z * 1.25, X, 0.42, z * 0.4, 0.045);
    for (const s of [-1, 1]) b.bar("grain", dark, c[0] - 0.06, 0.38, s * 0.07, c[0], c[1] + 0.04, s * 0.07, 0.035);
    b.ring("grain", wood, c[0], c[1], 0, 0.3, 0.026, E, 0, 0, 22, 6).ring("grain", dark, c[0], c[1], 0, 0.265, 0.01, E, 0, 0, 22, 4).cyl("grain", dark, c[0], c[1], -0.05, 0.045, 0.1, 9, 0.045, E);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 2 * P; b.rod("grain", 0xd8a870, c[0] + cos(a) * 0.04, c[1] + sin(a) * 0.04, 0, c[0] + cos(a) * 0.28, c[1] + sin(a) * 0.28, 0, 0.011, 5); }
    // The bobbin with its thread, the cord that drives it, the distaff with white wool.
    b.box("grain", dark, 0.27, 0.48, 0, 0.05, 0.24, 0.05).box("grain", dark, 0.41, 0.5, 0, 0.05, 0.24, 0.05).rod("fabric", RED, 0.29, 0.7, 0, 0.4, 0.7, 0, 0.04, 9).rod("*metal", STEEL, 0.24, 0.7, 0, 0.5, 0.7, 0, 0.008, 5).rod("plain", CREAM, c[0], c[1] + 0.3, 0.01, 0.3, 0.74, 0.01, 0.005, 3).rod("plain", CREAM, c[0], c[1] - 0.3, 0.01, 0.3, 0.66, 0.01, 0.005, 3);
    b.rod("grain", dark, 0.3, 0.48, -0.08, 0.3, 1.02, -0.08, 0.014, 5).lathe("fabric", 0xfbf6ea, [[0.02, 0], [0.085, 0.06], [0.095, 0.17], [0.05, 0.3], [0.01, 0.35], [0, 0.35]], 0.3, 0.82, -0.08, 10).ring("fabric", RED, 0.3, 0.95, -0.08, 0.095, 0.01, 0, 0, 0, 12, 4).rod("plain", 0xfbf6ea, 0.34, 0.86, -0.06, 0.48, 0.72, 0, 0.006, 3);
    b.box("grain", wood, -0.16, 0.07, 0.06, 0.34, 0.03, 0.14).rod("grain", dark, -0.2, 0.09, 0.08, c[0] + 0.05, c[1] - 0.05, 0.08, 0.008, 4);
  }],
  // Baskets in a row: white wool, brown wool, dry grass.
  woolbaskets: [1.5, 0.5, 0.5, (b, o) => {
    const n = o.n || 3;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.5, k = i % 3;
      b.lathe("straw", [0xe8c088, 0xd8a868, 0xf0d09a][k], [[0.15, 0], [0.2, 0.16], [0.225, 0.3], [0.2, 0.3], [0.17, 0.12], [0, 0.1]], x, 0, wob(0.06), 13).ring("straw", 0xb8824a, x, 0.29, 0, 0.215, 0.016, 0, 0, 0, 14, 5);
      if (k < 2) for (let j = 0; j < 6; j++) { const a = j * 1.05, r = j ? 0.1 : 0; wool(b, x + cos(a) * r, 0.3 + (j ? wob(0.03) : 0.08), sin(a) * r, 0.085 + rand() * 0.02, k ? pick([0xa8805a, 0x8a6244, 0xc8a47c]) : pick([0xfbf6ea, 0xf0e8d4, 0xffffff])); }
      else for (let j = 0; j < 22; j++) { const a = rand() * 7, r = rand() * 0.14; b.rod("straw", pick([0xe6d27a, 0xc8bc62, 0xf0e09a, 0xa8b060]), x + cos(a) * r * 0.5, 0.16, sin(a) * r * 0.5, x + cos(a) * (r + 0.1), 0.42 + rand() * 0.18, sin(a) * (r + 0.1), 0.007, 3); }
    }
  }],
  // ---------- on the walls ----------
  yarnshelf: [0, 0, 0, (b, o) => {
    const w = o.w || 1.5, n = Math.round(w / 0.145);
    for (const y of [1.15, 1.5]) { b.box("grain", 0xa87444, 0, y, 0.12, w, 0.035, 0.22); for (const s of [-1, 1]) b.bar("grain", 0x8a5634, s * (w / 2 - 0.1), y - 0.14, 0.02, s * (w / 2 - 0.1), y, 0.2, 0.035); for (let i = 0; i < n; i++) cone(b, (i - (n - 1) / 2) * 0.14, y + 0.035, 0.12 + wob(0.02), YARN[(i * 3 + (y > 1.3 ? 1 : 0)) % YARN.length], 1.08); }
    b.soft("fabric", 0xfbf6ea, -w / 2 + 0.2, 1.86, 0.12, 0.3, 0.1, 0.2, 0.04).soft("fabric", RED, w / 2 - 0.24, 1.86, 0.12, 0.36, 0.07, 0.2, 0.03).soft("fabric", TEAL, w / 2 - 0.24, 1.93, 0.12, 0.34, 0.06, 0.19, 0.03).box("grain", 0xa87444, 0, 1.825, 0.12, w, 0.035, 0.22);
  }, "wall"],
  // Grass hangs upside down until it is dry.
  drygrass: [0, 0, 0, (b, o) => {
    const w = o.w || 1.5, n = Math.round(w / 0.3);
    b.rod("grain", 0x8a5634, -w / 2, 2.02, 0.12, w / 2, 2.02, 0.12, 0.022, 6);
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.3, hex = pick([0xd8c878, 0xb8b868, 0xe6d690]); b.lathe("straw", hex, [[0.02, 0], [0.05, -0.04], [0.045, -0.1], [0.12, -0.46], [0.13, -0.56], [0, -0.5]], x, 2, 0.13, 9).ring("plain", RED, x, 1.91, 0.13, 0.05, 0.011, 0, 0, 0, 9, 4); for (let j = 0; j < 7; j++) { const a = rand() * 7; b.rod("straw", pick([0xe6d27a, 0xa8b060, 0xf0e09a]), x + cos(a) * 0.06, 1.62, 0.13 + sin(a) * 0.05, x + cos(a) * 0.15, 1.36 + rand() * 0.1, 0.14 + sin(a) * 0.1, 0.006, 3); } }
  }, "wall"],
  skeins: [0, 0, 0, (b, o) => { const w = o.w || 1.5, n = Math.round(w / 0.17); b.box("grain", 0xa87444, 0, 1.66, 0.03, w, 0.11, 0.04); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.165; b.rod("grain", PALE, x, 1.71, 0.04, x, 1.74, 0.14, 0.012, 5); skein(b, x, 1.73, 0.1, YARN[(i * 5 + 2) % YARN.length], 0.38 + (i % 3) * 0.06); } }, "wall"],
  // Paper cut to measure: a sleeve, a back, a leg, and a drawing of a jacket.
  patterns: [0, 0, 0, (b) => {
    for (const [x, y, w, h, t] of [[-0.42, 1.25, 0.34, 0.5, 0.04], [0, 1.2, 0.42, 0.56, -0.03], [0.42, 1.28, 0.24, 0.48, 0.05]]) { b.box("plain", 0xf4ead2, x, y, 0.02, w, h, 0.008, 0, 0, t).box("plain", 0xc8503a, x, y + h - 0.02, 0.03, 0.03, 0.03, 0.02); for (const k of [0.3, 0.7]) b.box("plain", 0x5a7a9a, x, y + h * k, 0.026, w * 0.7, 0.008, 0.004, 0, 0, t); b.box("plain", 0x5a7a9a, x, y + 0.05, 0.026, 0.008, h * 0.8, 0.004, 0, 0, t); }
    b.rod("plain", 0xf0c84a, -0.66, 1.9, 0.04, 0.66, 1.86, 0.04, 0.014, 5).rod("plain", 0xf0c84a, 0.66, 1.86, 0.04, 0.68, 1.3, 0.05, 0.014, 5);
  }, "wall"],
  // ---------- sewing ----------
  // A black machine with gold on it, on a table of iron with a treadle. Red cloth runs under its needle.
  sewing: [1.25, 0.62, 1.1, (b) => {
    for (const s of [-1, 1]) {
      const x = s * 0.5;
      for (const z of [-0.22, 0.22]) b.bar("*metal", IRON, x, 0, z * 1.1, x, 0.7, z * 0.55, 0.045).ball("*metal", IRON, x, 0.02, z * 1.12, 0.035, 0.025, 0.035, 7, 4);
      b.bar("*metal", IRON, x, 0.12, -0.2, x, 0.62, 0.12, 0.03).bar("*metal", IRON, x, 0.12, 0.2, x, 0.62, -0.12, 0.03).ring("*metal", IRON, x, 0.37, 0, 0.1, 0.014, 0, 0, E, 14, 5);
      // The drawers, three on each side.
      b.box("grain", 0x8a5634, s * 0.45, 0.5, 0, 0.3, 0.22, 0.5); for (let i = 0; i < 2; i++) b.box("grain", 0xa86c40, s * 0.45, 0.515 + i * 0.1, 0.252, 0.27, 0.088, 0.02).ball("*metal", GOLD, s * 0.45, 0.56 + i * 0.1, 0.275, 0.014, 0.014, 0.014, 6, 4);
    }
    b.box("*metal", IRON, 0, 0.2, -0.06, 1, 0.03, 0.03).box("*metal", IRON, 0, 0.075, 0.03, 0.42, 0.025, 0.28); for (let i = 0; i < 5; i++) b.box("*metal", 0x4a5258, -0.15 + i * 0.075, 0.1, 0.03, 0.03, 0.008, 0.26);
    b.ring("*metal", IRON, 0.3, 0.34, 0.06, 0.17, 0.016, 0, 0, E, 18, 5); for (let i = 0; i < 4; i++) b.rod("*metal", IRON, 0.3, 0.34, 0.06, 0.3, 0.34 + sin(i * E + 0.4) * 0.16, 0.06 + cos(i * E + 0.4) * 0.16, 0.009, 4);
    b.rod("fabric", 0x6a4028, 0.3, 0.5, 0, 0.3, 0.98, -0.06, 0.008, 3).rod("fabric", 0x6a4028, 0.3, 0.5, 0.13, 0.3, 0.98, 0.04, 0.008, 3);
    b.box("grain", 0xb47a48, 0, 0.72, 0, 1.25, 0.045, 0.6).box("grain", 0xc88c56, 0, 0.765, 0, 1.19, 0.012, 0.54);
    // The machine: its bed, the arm, the head with the needle, the wheel, two lines of gold.
    b.soft("*plain", 0x14171a, 0.02, 0.775, -0.02, 0.56, 0.055, 0.2, 0.02).soft("*plain", 0x14171a, 0.2, 0.82, -0.02, 0.11, 0.3, 0.12, 0.04).soft("*plain", 0x14171a, 0.0, 1.02, -0.02, 0.5, 0.11, 0.12, 0.045).soft("*plain", 0x14171a, -0.2, 0.9, -0.02, 0.1, 0.22, 0.12, 0.04)
      .box("*metal", GOLD, 0, 1.065, 0.042, 0.32, 0.014, 0.006).box("*metal", GOLD, 0, 1.1, 0.04, 0.24, 0.008, 0.006).box("*metal", GOLD, 0.02, 0.8, 0.083, 0.46, 0.01, 0.006).ring("*metal", GOLD, 0.2, 0.96, 0.045, 0.03, 0.006, E, 0, 0, 10, 4)
      .rod("*metal", STEEL, -0.2, 0.9, -0.02, -0.2, 0.83, -0.02, 0.008, 5).box("*metal", STEEL, -0.2, 0.828, -0.01, 0.03, 0.012, 0.05).box("*metal", STEEL, -0.2, 0.828, -0.02, 0.1, 0.004, 0.14)
      .ring("*metal", STEEL, 0.31, 1.02, -0.02, 0.075, 0.016, 0, 0, E, 14, 6).cyl("*metal", 0x4a5258, 0.29, 1.02, -0.02, 0.03, 0.05, 9, 0.03, 0, 0, -E).rod("*metal", STEEL, 0.1, 1.12, -0.02, 0.1, 1.2, -0.02, 0.006, 4).rod("fabric", RED, 0.1, 1.125, -0.02, 0.1, 1.19, -0.02, 0.022, 8).rod("plain", RED, 0.1, 1.17, -0.02, -0.16, 1.12, 0.03, 0.003, 3);
    // The cloth, and what lies ready: shears, a pincushion, a tin of buttons.
    b.soft("fabric", RED, -0.34, 0.785, 0.02, 0.44, 0.03, 0.42, 0.014, 0, 0.1).soft("fabric", RED, -0.3, 0.42, 0.315, 0.38, 0.38, 0.03, 0.014, 0.05).soft("fabric", RED, -0.2, 0.8, 0.02, 0.14, 0.035, 0.16, 0.014);
    b.ball("fabric", TEAL, 0.5, 0.8, 0.16, 0.05, 0.035, 0.05, 9, 5); for (let i = 0; i < 6; i++) b.ball("*plain", pick([0xffffff, GOLD, RED]), 0.5 + wob(0.07), 0.84, 0.16 + wob(0.07), 0.008, 0.008, 0.008, 5, 3);
    b.bar("*metal", STEEL, 0.3, 0.782, 0.2, 0.44, 0.782, 0.26, 0.022, 0.006).bar("*metal", STEEL, 0.3, 0.784, 0.25, 0.44, 0.784, 0.21, 0.022, 0.006).ring("*metal", 0x23282b, 0.27, 0.785, 0.27, 0.025, 0.007, 0, 0, 0, 9, 4).ring("*metal", 0x23282b, 0.27, 0.785, 0.19, 0.025, 0.007, 0, 0, 0, 9, 4);
  }],
  // A shelf full of rolls, their ends to the room.
  clothrolls: [2.3, 0.46, 1.9, (b, o) => {
    const w = o.w || 2.3, n = Math.round(w / 0.25), rows = [0.1, 0.62, 1.14];
    for (const s of [-1, 1]) b.box("grain", 0x8a5634, s * (w / 2 - 0.03), 0, 0, 0.05, 1.86, 0.44); b.box("grain", 0x8a5634, 0, 0, -0.2, w, 1.86, 0.03).box("grain", 0xa87444, 0, 1.84, 0, w + 0.08, 0.05, 0.5);
    for (const [j, y] of rows.entries()) {
      b.box("grain", 0xa87444, 0, y - 0.05, 0, w - 0.06, 0.045, 0.43);
      for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.235, r = 0.1 + ((i * 7 + j * 3) % 3) * 0.008, hex = YARN[(i * 3 + j * 2) % YARN.length]; roll(b, x, y, 0.02, r, 0.42, hex, (i + j) % 4 === 2 ? "plaid" : "fabric"); if (j < 2 && i < n - 1) roll(b, x + 0.118, y + 0.19, 0.01, 0.092, 0.4, YARN[(i * 5 + j + 4) % YARN.length]); }
    }
    for (let i = 0; i < 4; i++) b.soft("fabric", YARN[(i * 3 + 1) % YARN.length], -w / 2 + 0.34, 1.52 + i * 0.07, 0.02, 0.42, 0.07, 0.34, 0.025, 0, wob(0.1)).soft(i % 2 ? "plaid" : "fabric", i % 2 ? 0xffffff : YARN[(i * 2 + 5) % YARN.length], w / 2 - 0.36, 1.52 + i * 0.065, 0.02, 0.44, 0.065, 0.34, 0.025, 0, wob(0.1));
  }],
  standmirror: [0.6, 0.4, 1.7, (b) => { for (const s of [-1, 1]) b.bar("grain", OAK, s * 0.3, 0, 0.16, s * 0.3, 1, -0.02, 0.045).bar("grain", OAK, s * 0.3, 0, -0.2, s * 0.3, 0.6, 0, 0.045); b.frame(0, 0.24, 0, -0.1, 0, 0, () => b.box("grain", 0x9a6a42, 0, 0, 0, 0.6, 1.44, 0.05).box("*plain", 0xa8c4cc, 0, 0.05, 0.028, 0.5, 1.34, 0.008).box("*plain", 0xd8ecf0, -0.1, 0.1, 0.034, 0.1, 1.2, 0.003, 0, 0, 0.16)); }],
  // ---------- armour ----------
  // An oak table with edges of iron. On it a vest half full of plates, a hide, a mask that waits for its straps, hammer and rivets.
  armortable: [2.2, 1.15, 0.95, (b) => {
    for (const x of [-0.94, 0.94]) for (const z of [-0.42, 0.42]) b.box("grain", 0x6a4630, x, 0, z, 0.14, 0.82, 0.14).box("*metal", IRON, x, 0, z, 0.16, 0.09, 0.16);
    b.box("grain", 0x6a4630, 0, 0.2, 0, 1.9, 0.07, 0.8).box("grain", 0xa8764a, 0, 0.82, 0, 2.2, 0.09, 1.15).box("*metal", IRON, 0, 0.815, 0.575, 2.22, 0.1, 0.02).box("*metal", IRON, 0, 0.815, -0.575, 2.22, 0.1, 0.02); for (const s of [-1, 1]) b.box("*metal", IRON, s * 1.1, 0.815, 0, 0.02, 0.1, 1.16);
    const y = 0.912;
    // Under it: sheets on their edge, a roll of kevlar, a box of scraps.
    for (let i = 0; i < 6; i++) b.box("*metal", i % 2 ? 0x8d9aa1 : 0xaab6bd, -0.66 + i * 0.045, 0.27, 0, 0.012, 0.42, 0.56, 0, 0, 0.1); b.rod("fabric", 0xe0b440, 0.1, 0.39, -0.3, 0.1, 0.39, 0.32, 0.11, 12).box("wood", 0xb08a5c, 0.62, 0.27, 0, 0.5, 0.24, 0.56); for (let i = 0; i < 9; i++) b.soft("fabric", pick([LEATHER, 0x6a3c22, 0xa86a40]), 0.62 + wob(0.36), 0.47 + rand() * 0.06, wob(0.4), 0.2, 0.05, 0.16, 0.02, wob(0.3), rand() * 3, wob(0.3));
    // The hide, the vest on it with its plates in rows.
    b.soft("fabric", 0xa86a40, -0.42, y, 0.02, 1.06, 0.018, 0.82, 0.008, 0, 0.06).soft("fabric", 0x8a5230, -0.9, y + 0.004, 0.2, 0.26, 0.016, 0.3, 0.007, 0, 0.5);
    b.soft("fabric", 0x4a3426, -0.42, y + 0.018, 0, 0.6, 0.05, 0.66, 0.02); for (let r = 0; r < 4; r++) for (let i = 0; i < 3; i++) if (r + i < 5) b.box("*metal", (r + i) % 2 ? 0x9aa8b0 : 0x83929b, -0.6 + i * 0.18, y + 0.066, -0.24 + r * 0.16, 0.165, 0.014, 0.15, 0, wob(0.03)).ball("*metal", GOLD, -0.6 + i * 0.18, y + 0.08, -0.29 + r * 0.16, 0.012, 0.008, 0.012, 6, 3);
    // The mask, dark, with slits that glow a little.
    b.frame(0.42, y, -0.24, -0.5, 0.3, 0, () => b.lathe("*metal", 0x6f7a80, [[0.15, 0], [0.165, 0.08], [0.15, 0.18], [0.1, 0.25], [0, 0.27]], 0, 0.02, 0, 9, 0, 0, 0, 1, 0.8).box("!plain", 0xd8501c, -0.055, 0.14, 0.112, 0.06, 0.014, 0.02, 0, 0, -0.16).box("!plain", 0xd8501c, 0.055, 0.14, 0.112, 0.06, 0.014, 0.02, 0, 0, 0.16).box("*metal", 0x59646b, 0, 0.03, 0.125, 0.1, 0.07, 0.02));
    // Hammer, punches, a tin of rivets, a light that stands on the table.
    b.box("grain", 0x9a6a42, 0.5, y, 0.24, 0.3, 0.028, 0.035, 0, 0.5).box("*metal", 0x59666e, 0.38, y, 0.17, 0.07, 0.06, 0.14, 0, 0.5).cyl("*metal", RED, 0.82, y, 0.26, 0.075, 0.06, 12); for (let i = 0; i < 9; i++) b.ball("*metal", GOLD, 0.82 + wob(0.09), y + 0.062, 0.26 + wob(0.09), 0.012, 0.009, 0.012, 5, 3);
    for (let i = 0; i < 4; i++) b.rod("*metal", STEEL, 0.66 + i * 0.045, y + 0.012, 0.02, 0.68 + i * 0.045, y + 0.012, 0.15, 0.009, 5);
    b.cyl("*metal", IRON, 0.9, y, -0.38, 0.09, 0.03, 12).rod("*metal", IRON, 0.9, y, -0.38, 0.96, y + 0.36, -0.42, 0.014, 5).rod("*metal", IRON, 0.96, y + 0.36, -0.42, 0.7, y + 0.5, -0.24, 0.014, 5).lathe("*metal", TEAL, [[0.11, 0], [0.05, 0.09], [0, 0.1]], 0.68, y + 0.42, -0.22, 10, 0.3, 0, 0.3).ball("!plain", 0xffe6b0, 0.68, y + 0.43, -0.2, 0.045, 0.035, 0.045, 7, 4);
  }],
  // A screw with a wheel on top presses leather and sheets into their shape.
  press: [0.95, 0.8, 2, (b) => {
    for (const s of [-1, 1]) b.box("*metal", 0x3f5a52, s * 0.38, 0, 0, 0.14, 1.5, 0.3).box("*metal", 0x2f453f, s * 0.38, 0, 0, 0.2, 0.1, 0.5);
    b.box("*metal", 0x3f5a52, 0, 0.5, 0, 0.9, 0.16, 0.56).box("*metal", 0x8d9aa1, 0, 0.66, 0, 0.56, 0.04, 0.46).box("*metal", 0x3f5a52, 0, 1.42, 0, 0.92, 0.2, 0.34).box("*metal", GOLD, 0, 1.48, 0.172, 0.4, 0.08, 0.01);
    b.rod("*metal", STEEL, 0, 0.94, 0, 0, 1.8, 0, 0.045, 10); for (let i = 0; i < 9; i++) b.ring("*metal", 0x8d9aa1, 0, 1 + i * 0.045, 0, 0.045, 0.008, 0.06, 0, 0, 10, 4);
    b.box("*metal", 0x59646b, 0, 0.84, 0, 0.5, 0.1, 0.42).soft("fabric", LEATHER, 0, 0.7, 0.02, 0.62, 0.03, 0.5, 0.012);
    b.ring("*metal", RED, 0, 1.84, 0, 0.36, 0.026, 0, 0, 0, 22, 6).cyl("*metal", RED, 0, 1.8, 0, 0.07, 0.08, 10); for (let i = 0; i < 4; i++) b.rod("*metal", RED, 0, 1.84, 0, cos(i * E + 0.5) * 0.36, 1.84, sin(i * E + 0.5) * 0.36, 0.018, 5); b.rod("grain", HONEY, cos(0.5) * 0.36, 1.84, sin(0.5) * 0.36, cos(0.5) * 0.36, 2, sin(0.5) * 0.36, 0.024, 7);
  }],
  // Straps, buckles, plates and shears on a board.
  platewall: [0, 0, 0, (b, o) => {
    const w = o.w || 2.4;
    b.box("grain", 0x8a6040, 0, 0.98, 0.015, w, 1.1, 0.025); for (const y of [0.96, 2.06]) b.box("grain", 0x6a4630, 0, y, 0.03, w + 0.06, 0.06, 0.05);
    const L = -w / 2;
    for (let i = 0; i < 6; i++) { const x = L + 0.14 + i * 0.105; b.box("fabric", [LEATHER, 0x5a3420, 0xa86a40][i % 3], x, 1.2 - (i % 3) * 0.06, 0.05, 0.045, 0.76 + (i % 3) * 0.06, 0.014).ring("*metal", i % 2 ? GOLD : STEEL, x, 1.2 - (i % 3) * 0.06, 0.062, 0.028, 0.007, E, 0, 0, 8, 4).rod("*metal", IRON, x, 1.98, 0.03, x, 1.98, 0.09, 0.008, 4); }
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) { const x = L + 0.95 + i * 0.22, y = 1.1 + r * 0.31; b.frame(x, y, 0.05, 0, 0, wob(0.05), () => b.box("*metal", (i + r) % 2 ? 0x9aa8b0 : 0x7d8b93, 0, 0, 0, 0.18, 0.25, 0.018).box("*metal", 0xc2cbd0, 0, 0.015, 0.011, 0.15, 0.22, 0.003)); b.ball("*metal", GOLD, x, y + 0.23, 0.066, 0.01, 0.01, 0.006, 5, 3); }
    const R = w / 2 - 0.26; b.bar("*metal", STEEL, R - 0.05, 1.5, 0.05, R + 0.02, 1.96, 0.05, 0.04, 0.008).bar("*metal", STEEL, R + 0.05, 1.5, 0.055, R - 0.02, 1.96, 0.055, 0.04, 0.008).ring("*metal", IRON, R - 0.075, 1.44, 0.055, 0.05, 0.012, E, 0, 0, 11, 4).ring("*metal", IRON, R + 0.075, 1.44, 0.055, 0.05, 0.012, E, 0, 0, 11, 4).soft("fabric", 0xe0b440, R, 1.06, 0.07, 0.34, 0.2, 0.06, 0.025);
  }, "wall"],
  // A hide stretched in a frame of poles, tied all around.
  hideframe: [1.5, 0.3, 1.6, (b) => b.frame(0, 0, 0.1, -0.16, 0, 0, () => {
    for (const s of [-1, 1]) b.rod("grain", 0x9a6a42, s * 0.68, 0, 0, s * 0.64, 1.62, 0, 0.032, 7); for (const y of [0.24, 1.5]) b.rod("grain", 0x9a6a42, -0.74, y, 0.02, 0.74, y, 0.02, 0.03, 7);
    b.soft("fabric", 0xc08a58, 0, 0.42, 0, 0.84, 0.9, 0.018, 0.008).soft("fabric", 0xb47c4c, 0, 0.5, 0.004, 0.6, 0.74, 0.018, 0.008); for (const [x, y, t] of [[-0.44, 1.22, 0.7], [0.44, 1.22, -0.7], [-0.42, 0.4, -0.7], [0.42, 0.4, 0.7]]) b.soft("fabric", 0xc08a58, x, y, 0, 0.22, 0.14, 0.016, 0.007, 0, 0, t);
    for (let i = 0; i < 6; i++) { const y = 0.5 + i * 0.15; for (const s of [-1, 1]) b.rod("plain", CREAM, s * 0.42, y, 0.008, s * 0.67, y + 0.04, 0, 0.006, 3); } for (let i = 0; i < 6; i++) { const x = -0.34 + i * 0.136; b.rod("plain", CREAM, x, 1.31, 0.008, x + 0.03, 1.5, 0.01, 0.006, 3).rod("plain", CREAM, x, 0.43, 0.008, x + 0.03, 0.25, 0.01, 0.006, 3); }
  })],
};
// What he works at on each level, as a thing of its own, for its picture in a window.
export const DESKS = { loom: "loom", loom2: "sewing", loom3: "armortable" };
export function exhibit(k) { const b = new Batch(); b.at(0, 0).on({ name: "thing" }, () => SHOP[DESKS[k]][3](b, {})); return b.mesh(); }
