// The quiet farm: a house with an attic and a cellar, a barn with a hayloft, two sheds, a greenhouse,
// a hen house, fields and a pond.
import { rand } from "./models.js";
import { Batch } from "./batch.js";
import { FLOOR } from "./houses.js";
import { crops, pumpkin } from "./outdoor.js";
import { kit, stone, pad } from "./props.js";
import { lies } from "./wheels.js";
import { LANE } from "./combine.js";
import { bale, field } from "./cab.js";
import { open, waits } from "./people.js";

const P = Math.PI, E = P / 2, { pick, wob, legs } = kit;
const CREAM = 0xf2ead8, RED = 0xb8483a, WHITE = 0xf0ece2, GREEN = 0x5d7a62;

const legsOf = (b, hex, x, z, h, w = 0.16) => { for (const s of [-1, 1]) for (const q of z) b.soft("*plain", hex, s * x, 0, q, w, h, w, 0.05); };
// Things only a farm has.
const THINGS = {
  applebox: [0.6, 0.46, 0.4, (b) => { for (const s of [-1, 1]) for (const y of [0.02, 0.16]) b.box("wood", pick([0xd8b48c, 0xc8a078]), 0, y, s * 0.2, 0.58, 0.12, 0.025).box("wood", 0xc8a078, s * 0.28, y, 0, 0.025, 0.12, 0.4); b.box("wood", 0x9a7a5c, 0, 0.05, 0, 0.54, 0.1, 0.38); if (!b.bare) for (let i = 0; i < 15; i++) b.ball("*plain", pick([0xb8342a, 0xc84a30, 0xd8a83c]), -0.2 + (i % 5) * 0.1 + wob(0.02), 0.22 + (i % 2) * 0.03, -0.11 + Math.floor(i / 5) * 0.11, 0.055, 0.052, 0.055, 7, 5); }],
  arch: [0, 0, 0, (b, o, W) => { for (const s of [-1, 1]) { b.box("wood", 0xc0a080, s * 2.2, 0, 0, 0.24, 3.5, 0.24).geo("rock", 0xc0b8b0, stone(), s * 2.2, 0.12, 0.05, [0.34, 0.24, 0.34], 0, s); W.post(s * 2.2, 0, 0.14); } b.on({ tall: true }, () => { b.box("wood", 0xb89878, 0, 3.4, 0, 5.2, 0.22, 0.26); for (const s of [-1, 1]) { b.bar("wood", 0xb89878, s * 2.2, 2.7, 0, s * 1.55, 3.42, 0, 0.12).rod("*metal", 0x5a5450, s * 1.05, 3.4, 0, s * 1.05, 3.08, 0, 0.014, 4); } b.box("wood", 0xe0c09a, 0, 2.5, 0, 2.6, 0.58, 0.07).sign("farm", 0, 2.55, 0.04, 2.4, 0.48).sign("farm", 0, 2.55, -0.04, 2.4, 0.48, P); }); }],
  // The old boiler under the house. Its pipe goes straight up to the chimney.
  boiler: [1.3, 1.1, 2, (b) => b.on({ tall: true }, () => {
    b.box("brick", 0xb8a498, 0, 0, 0, 1.3, 0.28, 1.1).cyl("*metal", 0x6a5a50, 0, 0.28, 0, 0.5, 1.35, 18).lathe("*metal", 0x5e5048, [[0.5, 0], [0.36, 0.2], [0.14, 0.28], [0, 0.28]], 0, 1.63, 0, 18); for (const y of [0.42, 0.98, 1.52]) b.ring("*metal", 0x3a3230, 0, y, 0, 0.505, 0.022, 0, 0, 0, 18, 4);
    b.box("*metal", 0x2a2624, 0, 0.48, 0.47, 0.46, 0.42, 0.1).box("!plain", 0xff7a2a, 0, 0.58, 0.522, 0.3, 0.12, 0.012).rod("*metal", 0xa89888, 0.15, 0.82, 0.55, 0.25, 0.82, 0.55, 0.014, 5).cyl("*plain", 0xf0ece0, 0, 1.18, 0.5, 0.09, 0.03, 12, 0.09, P / 2).rod("plain", 0xb8342a, 0, 1.225, 0.52, 0.05, 1.26, 0.52, 0.007, 3);
    b.rod("*metal", 0x7a6a5e, 0, 1.86, 0, 0, 2.56, 0, 0.1, 9).ring("*metal", 0x3a3230, 0, 2.2, 0, 0.105, 0.02, 0, 0, 0, 12, 4).rod("*metal", 0x8a5a44, -0.46, 1.2, -0.1, -0.8, 1.2, -0.1, 0.04, 7).rod("*metal", 0x8a5a44, -0.78, 1.2, -0.1, -0.78, 0, -0.1, 0.04, 7);
  })],
  bed2: [1.2, 3, 0.5, (b, o) => {
    const w = o.w, d = o.d;
    for (const s of [-1, 1]) for (const y of [0, 0.16]) b.box("wood", pick([0xd8b890, 0xc4a27c]), s * (w / 2 - 0.03), y, 0, 0.06, 0.15, d).box("wood", pick([0xd8b890, 0xc4a27c]), 0, y, s * (d / 2 - 0.03), w, 0.15, 0.06);
    b.box("dirt", 0x9a8470, 0, 0, 0, w - 0.1, 0.27, d - 0.1);
    const tall = o.crop === "tomato", gap = tall ? 0.62 : 0.4;
    for (let z = -d / 2 + 0.35; z < d / 2 - 0.2; z += gap) for (let x = -w / 2 + 0.28; x < w / 2 - 0.15; x += tall ? w * 0.5 : 0.34) {
      if (tall) b.on({ vary: 0.1 }, () => { b.plant("tomato", 0xffffff, x, z, 0.62, 1.12 + wob(0.2), rand() * 3, 2, 0.05, 0.25).rod("wood", 0xd8b890, x, 0.2, z, x, 1.5, z, 0.014, 4); });
      else b.on({ vary: 0.18 }, () => b.plant(z < -d * 0.15 ? "tops" : z < d * 0.2 ? "vineleaf" : "tops", 0xffffff, x + wob(0.06), z + wob(0.06), 0.42, 0.34 + wob(0.1), rand() * 3, 2, 0.05, 0.25));
    }
  }],
  campsite: [0, 0, 0, (b, o, W) => {
    const c = 0xf0a860, h = 1.15, w = 0.85, d = 1.1;
    b.frame(-0.5, 0, -0.5, 0, 0, 0, () => {
      for (const s of [-1, 1]) b.face("canvas", c, s > 0 ? [[w, 0, d], [w, 0, -d], [0, h, -d], [0, h, d]] : [[-w, 0, -d], [-w, 0, d], [0, h, d], [0, h, -d]], 2, 1).face("canvas", c, s > 0 ? [[0, h, d], [0, h, -d], [w - 0.02, 0, -d], [w - 0.02, 0, d]] : [[0, h, -d], [0, h, d], [-w + 0.02, 0, d], [-w + 0.02, 0, -d]], 2, 1, 0.55);
      b.face("canvas", c, [[w, 0, -d], [-w, 0, -d], [0, h, -d]], 0, 1).face("canvas", c, [[-w, 0, d], [-w * 0.45, 0, d + 0.16], [0, h, d]], 0, 1).face("canvas", c, [[w * 0.45, 0, d + 0.16], [w, 0, d], [0, h, d]], 0, 1);
      b.box("canvas", 0x6a7a58, 0, 0, 0, w * 1.8, 0.03, d * 1.96).soft("fabric", 0x4a6a8a, -0.25, 0.03, -0.05, 0.56, 0.16, 1.7, 0.07).soft("fabric", 0xe0d8c4, -0.25, 0.12, -0.7, 0.4, 0.12, 0.26, 0.05);
      for (const [x, z] of [[-w - 0.4, d], [w + 0.4, d], [-w - 0.4, -d], [w + 0.4, -d]]) b.rod("plain", 0xe8e2d0, x, 0.02, z, Math.sign(x) * 0.02, h, Math.sign(z) * d, 0.007, 3);
    });
    const [X, Z] = W.world(-0.5, -0.5); W.solids.push({ x: X, z: Z, hw: w, hd: d, turn: o.turn || 0 });
    // The log by the fire: one sits on it and looks into the ashes.
    const [A, B] = W.world(1.2, 1.8), lies = (o.turn || 0) - 0.14; W.solids.push({ x: A, z: B, hw: 0.7, hd: 0.16, turn: lies, h: 0.35 }); W.seat("log", A, B, lies + P, { l: 1.45, y: 0.34 });
    for (let i = 0; i < 8; i++) { const a = i * 0.785; b.geo("rock", pick([0xa8a098, 0x8e8880]), stone(i), 1.25 + Math.cos(a) * 0.36, 0.05, 0.9 + Math.sin(a) * 0.36, [0.13, 0.09, 0.12], 0, a); }
    b.mark("soot", 0xffffff, 1.25, 0.9, 1.2, 1.2, 0, 0.9); for (let i = 0; i < 4; i++) b.rod("bark", 0x4a3a32, 1.25 + Math.cos(i * 1.6) * 0.26, 0.03, 0.9 + Math.sin(i * 1.6) * 0.26, 1.25 - Math.cos(i * 1.6) * 0.05, 0.2, 0.9, 0.035, 5);
    b.rod("bark", 0xd8bca4, 0.5, 0.16, 1.7, 1.9, 0.16, 1.9, 0.16, 8).sign("note", 0.62, 0.02, 0.62, 0.3, 0.3, 0.4, { lean: -P / 2 }).lathe("*metal", 0x8a9294, [[0.05, 0], [0.05, 0.1], [0.04, 0.1], [0.04, 0.01], [0, 0.01]], 0.85, 0.01, 0.45, 8); b.soft("canvas", 0x5a6a48, 0.62, 0, -0.35, 0.36, 0.46, 0.24, 0.08, -0.1, 0.4);
    W.lamp(...((q) => [q[0], 0.6, q[1]])(W.world(1.25, 0.9)), 0xff8a40, 5, 5, 0.4); b.box("!plain", 0xff6a20, 1.25, 0.05, 0.9, 0.16, 0.03, 0.14, 0, 0.6);
  }],
  can: [0, 0, 0, (b, o) => { const c = o.hex ?? 0x5a8a7a; b.lathe("*metal", c, [[0.13, 0], [0.13, 0.22], [0.1, 0.25], [0, 0.25]], 0, 0, 0, 10).rod("*metal", c, 0.1, 0.06, 0, 0.34, 0.28, 0, 0.022, 6).lathe("*metal", c, [[0.02, 0], [0.06, 0.05], [0, 0.05]], 0.34, 0.27, 0, 8, 0, 0, -0.8).ring("*metal", c, -0.1, 0.18, 0, 0.09, 0.012, P / 2, 0, 0, 12, 4); }],
  // Cut off like the walls, so nobody can hide behind it.
  chimney: [0.8, 0.8, 1.2, (b) => b.box("brick", 0xe0cfc6, 0, 0, 0, 0.78, 1.2, 0.78).box("brick", 0xc8b8ae, 0, 0, 0, 0.9, 0.12, 0.9).box("plain", 0x40372f, 0, 1.2, 0, 0.78, 0.004, 0.78).box("plain", 0x0c0a09, 0, 1.202, 0, 0.4, 0.004, 0.4).box("*metal", 0x3a3e40, 0, 0.5, 0.395, 0.26, 0.3, 0.02).box("*metal", 0x6a7276, 0.08, 0.63, 0.41, 0.03, 0.06, 0.02)],
  chips: [0, 0, 0, (b) => { for (let i = 0; i < 26; i++) b.box("grain", pick([0xe8c898, 0xd8b480, 0xf0d8b0]), wob(1.5), 0, wob(1.3), 0.06 + rand() * 0.1, 0.018, 0.04, 0, rand() * 3); for (let i = 0; i < 3; i++) b.cyl("bark", 0xd8b498, wob(0.9), -0.1, wob(0.9), 0.09, 0.42, 8, 0.09, P / 2, rand() * 3); }],
  cow: [0.9, 1.9, 1.5, (b) => {
    const c = 0xf0e8dc, d = 0x3a2c26;
    legsOf(b, c, 0.22, [-0.55, 0.5], 0.62, 0.15); legsOf(b, d, 0.22, [-0.55, 0.5], 0.1, 0.16);
    b.soft("fabric", c, 0, 0.52, 0, 0.66, 0.72, 1.6, 0.2).soft("fabric", d, 0.03, 0.72, -0.35, 0.68, 0.54, 0.56, 0.18).soft("fabric", d, -0.05, 0.84, 0.42, 0.6, 0.42, 0.42, 0.14).soft("fabric", 0xe0a8a0, 0, 0.42, -0.42, 0.3, 0.2, 0.32, 0.08);
    b.frame(0, 1.05, 0.72, 0.5, 0.35, 0, () => { b.soft("fabric", c, 0, -0.1, 0.18, 0.32, 0.36, 0.5, 0.1).soft("fabric", d, 0, -0.06, 0.52, 0.32, 0.34, 0.36, 0.1).soft("fabric", 0xe0b0a4, 0, -0.08, 0.72, 0.28, 0.22, 0.18, 0.07); for (const s of [-1, 1]) b.soft("fabric", d, s * 0.25, 0.14, 0.44, 0.24, 0.09, 0.12, 0.03, 0, 0, s * -0.3).rod("plain", 0xe8dcc0, s * 0.12, 0.26, 0.42, s * 0.2, 0.42, 0.46, 0.028, 6, 0.008).ball("plain", 0x101010, s * 0.162, 0.13, 0.6, 0.02, 0.026, 0.026, 6, 4); });
    b.rod("fabric", c, 0, 1.1, -0.8, 0.04, 0.55, -0.9, 0.025, 5).soft("fabric", d, 0.04, 0.38, -0.91, 0.08, 0.2, 0.08, 0.03);
  }],
  horse: [0.36, 0.8, 0.7, (b) => { for (const s of [-1, 1]) { b.bar("grain", 0xc8503c, s * 0.14, 0.05, -0.38, s * 0.14, 0.02, 0, 0.05).bar("grain", 0xc8503c, s * 0.14, 0.02, 0, s * 0.14, 0.05, 0.38, 0.05); for (const z of [-0.2, 0.2]) b.bar("grain", 0xe0b880, s * 0.14, 0.04, z * 1.3, s * 0.1, 0.32, z, 0.05); } b.soft("grain", 0xe0b880, 0, 0.3, 0, 0.24, 0.2, 0.56, 0.07).soft("fabric", 0x4a7f9a, 0, 0.47, -0.03, 0.26, 0.06, 0.26, 0.03).soft("grain", 0xe0b880, 0, 0.42, 0.26, 0.15, 0.32, 0.18, 0.05, 0.35).soft("grain", 0xe0b880, 0, 0.62, 0.42, 0.14, 0.15, 0.28, 0.05, 0.3).soft("fabric", 0x6a4430, 0, 0.5, 0.17, 0.06, 0.3, 0.08, 0.02, 0.35).rod("grain", 0xc8503c, -0.17, 0.62, 0.32, 0.17, 0.62, 0.32, 0.018, 5); }],
  // The way down from the yard: a stone rim and two leaves that lie open.
  hatch: [0, 0, 0, (b) => { b.box("concrete", 0xc8beae, 0.8, 0, 0.02, 0.26, 0.14, 3).box("concrete", 0xc0b6a6, 0.02, 0, -1.6, 1.82, 0.14, 0.26).box("concrete", 0xd0c6b6, 0, 0, 1.68, 1.7, 0.09, 0.46).box("plank", 0x7a8a72, -0.61, 0.12, 0, 0.05, 0.7, 2.8).frame(0.98, 0.1, 0, 0, 0, 0.1, () => b.box("plank", 0x7a8a72, 0.36, 0, 0, 0.7, 0.05, 2.8).ring("*metal", 0x3a3e40, 0.6, 0.08, 0.2, 0.08, 0.012, 0, 0, 0, 12, 4)); for (const z of [-1, 1]) b.box("wood", 0x8a9a82, -0.57, 0.16, z, 0.03, 0.62, 0.18).box("wood", 0x8a9a82, 1.34, 0.18, z, 0.64, 0.03, 0.18, 0, 0, 0.1); }],
  hose: [0, 0, 0, (b) => { for (let i = 0; i < 4; i++) b.ring("*plain", 0x3f7a4a, wob(0.05), 0.02 + i * 0.028, wob(0.05), 0.24 + wob(0.05), 0.018, 0, 0, 0, 16, 5); b.rod("*plain", 0x3f7a4a, 0.24, 0.02, 0, 0.75, 0.02, 0.5, 0.018, 5).rod("*metal", 0xc8a050, 0.75, 0.02, 0.5, 0.86, 0.03, 0.6, 0.026, 6); }],
  jerry: [0.36, 0.2, 0.5, (b, o) => { if (b.bare) return; const c = o.hex ?? 0xa83a2c; b.soft("*metal", c, 0, 0, 0, 0.34, 0.42, 0.17, 0.04).box("*metal", c, -0.03, 0.44, 0, 0.18, 0.025, 0.03).cyl("*metal", 0x2a2c2e, 0.12, 0.41, 0, 0.032, 0.06, 7); for (const s of [-1, 1]) b.bar("*metal", c, -0.12, 0.06, s * 0.09, 0.12, 0.34, s * 0.09, 0.025).bar("*metal", c, 0.12, 0.06, s * 0.09, -0.12, 0.34, s * 0.09, 0.025); }],
  ladder2: [0.7, 0.9, 1.9, (b) => { for (const s of [-1, 1]) b.bar("wood", 0xd8b48c, s * 0.3, 0, 0.42, s * 0.18, 1.9, 0, 0.07, 0.04).bar("wood", 0xc8a078, s * 0.26, 0, -0.42, s * 0.16, 1.86, -0.03, 0.05, 0.04); for (let i = 1; i < 7; i++) { const t = i / 7; b.box("wood", 0xd8b48c, 0, t * 1.9, 0.42 * (1 - t), 0.6 - t * 0.22, 0.03, 0.1); } b.lathe("wood", 0xb8946c, [[0.12, 0], [0.16, 0.2], [0.14, 0.2], [0, 0.14]], 0.02, 1.92, -0.02, 10); for (let i = 0; i < 5; i++) b.ball("*plain", 0xb8342a, 0.02 + Math.cos(i * 1.26) * 0.07, 2.1, -0.02 + Math.sin(i * 1.26) * 0.07, 0.05, 0.05, 0.05, 7, 4); }],
  // Whoever comes up the stairs behind this rail stays visible.
  loftrail: [0.12, 3.72, 1.3, (b, o, W) => b.on({ tall: true }, () => W.draw("stall", b, { l: 3.72 }))],
  pier: [0, 0, 0, (b) => { for (let i = 0; i < 24; i++) b.box("wood", pick([0xc8b49c, 0xb09a82, 0xd8c4aa]), wob(0.05), 0.19, -2.45 + i * 0.213, 1.62 + wob(0.08), 0.05, 0.19, 0, wob(0.02)); for (const s of [-1, 1]) { b.box("wood", 0x9a8470, s * 0.62, 0.08, 0, 0.1, 0.12, 5); for (const z of [-0.9, 0.8, 2.36]) { b.cyl("bark", 0xc8b09c, s * 0.8, 0, z, 0.085, z > 2 ? 0.86 : 0.62, 8).cyl("grain", 0xd8bc94, s * 0.8, z > 2 ? 0.86 : 0.62, z, 0.078, 0.01, 8); } b.rod("plain", 0xc8b890, s * 0.8, 0.52, 0.8, s * 0.8, 0.42, 1.6, 0.018, 4).rod("plain", 0xc8b890, s * 0.8, 0.42, 1.6, s * 0.8, 0.62, 2.36, 0.018, 4); } b.shade(1.6, 5, 0.6); }],
  pipe: [0, 0, 0, (b) => b.on({ tall: true }, () => { b.rod("*metal", 0xa8b4b8, 0, 6.9, -2.2, 0, 6.9, 2.1, 0.09, 8).rod("*metal", 0xa8b4b8, 0, 6.9, 0, -2.6, 0.4, 0.4, 0.1, 8).box("*metal", 0x7e8a8e, -2.6, 0, 0.4, 0.7, 0.6, 0.7); })],
  // Potatoes, or coal for the boiler.
  potatoes: [1.5, 1, 0.6, (b, o) => { const [heap, ...tones] = o.coal ? [0x34302e, 0x1c1c1e, 0x2a2a2c, 0x3a3838] : [0xb09070, 0x9a7044, 0x8a6038, 0xa87e50]; for (const s of [-1, 1]) for (const y of [0, 0.2]) b.box("wood", pick([0xc8a880, 0xb89470]), 0, y, s * 0.46, 1.5, 0.18, 0.05).box("wood", pick([0xc8a880, 0xb89470]), s * 0.72, y, 0, 0.05, 0.18, 0.88); b.lathe("dirt", heap, [[0.68, 0], [0.5, 0.13], [0.22, 0.22], [0, 0.24]], 0, 0.26, 0, 12, 0, 0, 0, 1, 0.62); for (let i = 0; i < 17; i++) { const a = i * 2.4, r = Math.sqrt(i / 17); b.ball("plain", pick(tones), Math.cos(a) * r * 0.62, 0.5 - r * r * 0.18, Math.sin(a) * r * 0.38, 0.08, 0.06, 0.066, 7, 4); } }],
  pots: [0.9, 0.9, 0.5, (b) => { for (const [x, z, r, n] of [[-0.25, -0.2, 0.17, 3], [0.2, -0.26, 0.14, 4], [0, 0.18, 0.19, 1], [0.34, 0.2, 0.12, 2]]) for (let i = 0; i < n; i++) { b.lathe("claytile", 0xe8b090, [[r * 0.68, 0], [r * 0.95, r * 1.25], [r * 1.08, r * 1.25], [r * 1.08, r * 1.55], [r * 0.9, r * 1.55], [0, r * 1.2]], x, i * r * 0.42, z, 11); if (i === n - 1 && n < 3) b.plant("fern", 0xf0f8d8, x, z, r * 3, r * 2.7, rand() * 3, 2, 0.1, i * r * 0.42 + r * 1.2); } }],
  potting: [1.7, 0.7, 0.9, (b) => { legs(b, "wood", 0xc8a880, 1.7, 0.66, 0.82, 0.08); b.box("wood", 0xd8b890, 0, 0.82, 0, 1.74, 0.05, 0.7).box("wood", 0xc4a27c, 0, 0.3, 0, 1.6, 0.04, 0.6).box("wood", 0xc4a27c, 0, 0.87, -0.33, 1.74, 0.42, 0.03); for (let i = 0; i < 5; i++) { const x = -0.66 + i * 0.26; b.lathe("claytile", 0xe8b090, [[0.05, 0], [0.075, 0.1], [0.085, 0.1], [0.085, 0.13], [0, 0.1]], x, 0.87, -0.12 + wob(0.1), 9).plant("vineleaf", 0xf0f8d8, x, -0.12, 0.2, 0.18, rand() * 3, 2, 0.05, 0.97); } b.lathe("dirt", 0xb09a84, [[0.24, 0], [0.15, 0.09], [0, 0.13]], 0.56, 0.87, 0.02, 9).box("*metal", 0xa8b0b2, 0.38, 0.88, 0.18, 0.07, 0.015, 0.16, 0, 0.7).rod("grain", 0xc87a4a, 0.44, 0.895, 0.24, 0.53, 0.895, 0.32, 0.016, 5); b.soft("canvas", 0xd0b890, -0.4, 0.34, 0, 0.5, 0.3, 0.4, 0.1).soft("canvas", 0xc8b088, 0.3, 0.34, 0.02, 0.46, 0.24, 0.4, 0.1); }],
  pumpkins: [0.9, 0.7, 0.5, (b) => { for (const [x, z, r] of [[-0.24, -0.08, 0.24], [0.24, -0.14, 0.19], [0.06, 0.2, 0.16], [0.42, 0.14, 0.12]]) pumpkin(b, x, z, r); }],
  ridge: [0, 0, 0, (b, o) => { const l = o.l, n = Math.round(l / 0.7), rows = []; for (let i = 0; i <= n; i++) { const x = -l / 2 + (l * i) / n, h = i && i < n ? 0.12 + wob(0.05) : 0, w = i && i < n ? 0.34 + wob(0.08) : 0.12; rows.push([[x, 0, w], [x, h * 0.75, w * 0.6], [x, h, 0], [x, h * 0.75, -w * 0.6], [x, 0, -w]]); } b.loft("dirt", 0x8f7660, rows, { closed: false, caps: false, crease: 0.2 }); }],
  rocker: [0.7, 0.9, 1.1, (b) => { const c = 0xf0ece2; for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) { const z = (v) => -0.5 + v * 0.2, y = (v) => 0.02 + (v - 2.5) ** 2 * 0.012; b.bar("grain", c, s * 0.28, y(i), z(i), s * 0.28, y(i + 1), z(i + 1), 0.045, 0.05); } b.bar("grain", c, s * 0.28, 0.06, 0.24, s * 0.27, 0.62, 0.22, 0.05).bar("grain", c, s * 0.28, 0.06, -0.24, s * 0.27, 1.16, -0.4, 0.05).box("grain", c, s * 0.29, 0.6, -0.04, 0.08, 0.035, 0.6); } b.box("grain", c, 0, 0.38, 0, 0.56, 0.035, 0.5, -0.06); for (let i = 0; i < 5; i++) b.bar("grain", c, -0.18 + i * 0.09, 0.42, -0.25, -0.18 + i * 0.09, 1.08, -0.39, 0.05, 0.02); b.box("grain", c, 0, 1.06, -0.39, 0.6, 0.12, 0.04, -0.15).soft("plaid", 0xffffff, 0, 0.42, 0.02, 0.48, 0.08, 0.44, 0.035, -0.06).soft("fabric", 0xc8705a, 0.05, 0.5, -0.2, 0.36, 0.34, 0.12, 0.05, -0.2); }],
  rod: [0, 0, 0, (b) => { b.rod("grain", 0xb8804c, 0, 0.12, 0, 0.5, 1.5, 1.7, 0.016, 5, 0.004).rod("plain", 0xe8e8e0, 0.5, 1.5, 1.7, 0.62, -0.18, 2.2, 0.003, 3).cyl("*metal", 0x5a6266, 0.05, 0.22, 0.12, 0.04, 0.04, 9, 0.04, 0, 0, P / 2).ball("*plain", 0xd83a2a, 0.62, -0.16, 2.2, 0.035, 0.04, 0.035, 7, 5); b.soft("*plain", 0x4a7f5a, -0.42, 0, -0.5, 0.34, 0.2, 0.22, 0.03).box("*metal", 0xb8c0c2, -0.42, 0.2, -0.5, 0.16, 0.02, 0.03); }],
  spill: [0, 0, 0, (b) => b.mark("oil", 0xffffff, 0, 0, 1.1, 1.1, rand() * 6, 0.85)],
  stallgate: [0.09, 1.1, 1, (b) => { b.box("wood", 0xd8b890, 0, 0, -0.52, 0.12, 1.3, 0.12); for (const y of [0.22, 0.52, 0.82]) b.box("wood", pick([0xd8b890, 0xc4a27c]), 0, y, 0, 0.045, 0.15, 1.06); b.bar("wood", 0xc4a27c, 0.03, 0.26, -0.46, 0.03, 0.94, 0.46, 0.03, 0.09).box("*metal", 0x4a4440, 0.04, 0.6, 0.5, 0.03, 0.14, 0.05); }],
  strawbed: [0, 0, 0, (b) => { b.face("straw", 0xf4e0b0, Array.from({ length: 12 }, (_, i) => { const a = i * -0.524, k = 0.86 + rand() * 0.16; return [Math.cos(a) * 1.55 * k, 0.012, Math.sin(a) * 1.3 * k]; }).reverse(), 0, 2); for (let i = 0; i < 20; i++) b.plant("hay", pick([0xf0d8a0, 0xe0c488, 0xf8e8c0]), wob(2.6), wob(2.1), 0.5, 0.2, rand() * 3, 1, 0, 0); }],
  tireswing: [0, 0, 0, (b, o, W) => { const [X, Z] = W.world(0, 0), g = W.own((q) => { q.rod("plain", 0xc8b080, 0, 0, 0, 0, -2, 0, 0.018, 4).ring("plain", 0x1d1e20, 0, -2.35, 0, 0.27, 0.11, 0, 0, P / 2, 16, 7); }, X, 2.9, Z, 0.4); W.movers.push((t) => g.rotation.set(Math.sin(t * 1.5) * 0.13, 0.4 + Math.sin(t * 0.4) * 0.3, Math.sin(t * 1.1) * 0.05)); }],
  toys: [0, 0, 0, (b) => { const c = [0xc8503c, 0x4a7f9a, 0xe0b040, 0x5a8a5c]; for (const [x, z, y] of [[-0.3, -0.1, 0], [-0.17, -0.08, 0], [-0.24, -0.09, 0.12], [0.35, 0.3, 0]]) b.box("*plain", pick(c), x, y, z, 0.115, 0.115, 0.115, 0, wob(0.5)); b.ball("*plain", 0xc8503c, 0.42, 0.13, -0.28, 0.13, 0.13, 0.13, 12, 8); for (let i = 0; i < 3; i++) { const x = -0.12 + i * 0.21; b.box("*plain", c[i], x, 0.05, 0.36, 0.17, i ? 0.07 : 0.12, 0.1, 0, 0.15); for (const q of [-0.05, 0.05]) b.cyl("plain", 0x2a2620, x + q, 0.02, 0.41, 0.028, 0.02, 8, 0.028, P / 2, 0.15); } b.soft("fabric", 0xb88a5c, -0.5, 0.02, 0.3, 0.2, 0.22, 0.17, 0.07).ball("fabric", 0xb88a5c, -0.5, 0.3, 0.3, 0.1, 0.1, 0.09, 9, 6); for (const s of [-1, 1]) b.ball("fabric", 0xb88a5c, -0.5 + s * 0.075, 0.38, 0.3, 0.035, 0.035, 0.03, 6, 4); }],
  vane: [0, 0, 0, (b, o, W) => { b.on({ name: "roof:barn" }, () => { b.rod("*metal", 0x3a3e40, 0, -0.1, 0, 0, 0.75, 0, 0.025, 5); for (const [x, z] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) b.rod("*metal", 0x3a3e40, 0, 0.3, 0, x, 0.3, z, 0.012, 4).ball("*metal", 0xc89a3c, x, 0.3, z, 0.035, 0.035, 0.035, 6, 4); }); }],
  web: [0, 0, 0, (b, o) => b.card("web", 0xffffff, (o.flip ? -1 : 1) * 0.42, o.y ?? 1.85, 0.03, 0.7, 0.7, 0, { flip: !!o.flip }), "wall"],
  windmill: [1.7, 1.7, 7, (b, o, W) => {
    b.on({ tall: true }, () => {
      const at = (s, q, y) => { const k = 0.85 - y * 0.098; return [s * k, y, q * k]; };
      for (const s of [-1, 1]) for (const q of [-1, 1]) b.bar("*metal", 0xa8aca8, ...at(s, q, 0), ...at(s, q, 7), 0.08);
      for (let i = 0; i < 5; i++) { const y = 0.2 + i * 1.42; for (const [s1, q1, s2, q2] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) b.bar("*metal", 0x949a98, ...at(s1, q1, y), ...at(s2, q2, y), 0.045).bar("*metal", 0x949a98, ...at(s1, q1, y), ...at(s2, q2, y + 1.3), 0.03); }
      b.box("wood", 0xb8a088, 0, 6.2, 0, 1.1, 0.06, 1.1);
    });
    b.rod("*metal", 0x7a8488, 0, 0, 0, 0, 6.8, 0, 0.03, 5).lathe("sheet", 0xb8c4c4, [[0.95, 0], [0.95, 0.62], [0.88, 0.62], [0.88, 0.42], [0, 0.42]], 1.9, 0, 0.5, 16); W.pool(1.9, 0.5, 0.88, 0.52, 0x2a4c50); W.solids.push({ x: W.world(1.9, 0.5)[0], z: W.world(1.9, 0.5)[1], hw: 0.85, hd: 0.85, turn: 0 });
    const [X, Z] = W.world(0, 0), head = W.own((q) => { q.box("*metal", 0x5a6266, 0, -0.14, -0.1, 0.26, 0.28, 0.6).rod("*metal", 0x5a6266, 0, 0, -0.3, 0, 0, -1.5, 0.03, 5).face("sheet", 0xc86a50, [[0, -0.45, -2.3], [0, -0.28, -1.4], [0, 0.28, -1.4], [0, 0.45, -2.3]], 2, 1).face("sheet", 0xc86a50, [[0, 0.45, -2.3], [0, 0.28, -1.4], [0, -0.28, -1.4], [0, -0.45, -2.3]], 2, 1); }, X, 7.05, Z, 0.6);
    const wheel = new Batch(); wheel.at(0, 0);
    for (let i = 0; i < 14; i++) wheel.frame(0, 0, 0, 0, 0, (i / 14) * 6.283, () => { const p = [[-0.09, 0.4, 0.03], [0.09, 0.4, -0.03], [0.25, 1.42, -0.08], [-0.25, 1.42, 0.08]]; wheel.face("sheet", i % 2 ? 0xe8ece6 : 0xd0d8d4, p, 0, 1).face("sheet", 0xb8c0bc, [...p].reverse(), 0, 1); });
    wheel.ring("*metal", 0x7a8488, 0, 0, 0, 1.12, 0.018, P / 2, 0, 0, 20, 4).ring("*metal", 0x7a8488, 0, 0, 0, 0.5, 0.018, P / 2, 0, 0, 16, 4).cyl("*metal", 0x5a6266, 0, -0.1, 0, 0.09, 0.2, 9, 0.09, P / 2);
    const w = wheel.mesh(); w.position.z = 0.32; head.add(w);
    W.movers.push((t, dt) => { w.rotation.z -= dt * (1.5 + Math.sin(t * 0.3) * 0.5); head.rotation.y = 0.6 + Math.sin(t * 0.17) * 0.22; });
  }],
};

export const farm = {
  edge: 30,
  things: THINGS,
  start: [2, 28],
  // Only the gravel sounds like stone.
  hard: [0],
  paint: [["gravel", 0xc8b8a4], ["straw", 0xd8c090], ["dirt", 0xc9bda6]],
  turf: 9500,
  tufts: 1500,
  herbs: [["grass", 0xe8f0c8, 0.62, 0.42], ["meadow", 0xf4f0dc, 0.66, 0.5], ["hay", 0xf0e4c0, 0.6, 0.5], ["fern", 0xd8e8c0, 0.8, 0.5]],
  litter: 34,
  drift: { n: 26 },
  build(W, paint) {
    const { batch: b, put, fence } = W;
    // ---------- ground ----------
    paint.road(2, [[2, 46], [2, 30], [2.4, 20], [1.2, 11], [0.6, 3], [0.4, -3], [1.6, -10], [-2, -18], [-1, -30]], 2.7, 1.4);
    paint.road(2, [[0.6, 1], [6, -1.4], [12, -2.6]], 2.6, 1.2);
    paint.road(2, [[1, 5.5], [10, 5.6], [18, 9.6], [22, 9.8]], 2.4, 1.2);
    paint.road(2, [[0.4, 0], [-5, -1.6], [-10, -1.4], [-15, 1.4], [-18.4, 2]], 1.5, 1);
    paint.road(2, [[-15, 1], [-16, 8], [-17.4, 13.6]], 1.1, 0.9); paint.road(2, [[-0.4, -2.6], [-2.4, -3.8], [-3.15, -5.4]], 1, 0.8);
    paint.blob(0, 1.5, -0.6, 5.2); paint.blob(0, -6.5, -1.6, 2.6, 0.8); paint.blob(2, 12, -2.2, 5); paint.blob(2, 21, 11, 4.4); paint.blob(2, -9.6, 7, 3.4); paint.blob(2, 4, -7, 2.6, 0.7);
    paint.area(1, -29, -29, -18, -13.5, 0.8); paint.area(1, -18, -29, LANE.wheat + 0.4, -20.6, 0.8); paint.area(2, 8, 13, 27, 27.6, 0.8); paint.area(2, -12.4, 11.4, -3.2, 20.6, 0.55);

    // ---------- the farmhouse ----------
    // Down to the cellar from the pantry and from the yard, up to the attic from the living room.
    const house = W.house({
      id: "home", at: [-16, -14], skin: ["siding", CREAM], trim: WHITE, base: ["rock", 0xc8c0b8], map: "#a8785a",
      roof: { mat: ["shingle", 0xc8705a], rise: 2.7, over: 0.5, attic: true, chimneys: [[9, 4.5, 0.7, 3.4]] },
      rooms: [
        { name: "Кладовая", r: [0, 0, 4.6, 4.2], floor: ["floor", 0xc8a888], wall: ["plank", 0xdcc8a8] },
        { name: "Спальня", r: [4.6, 0, 9, 4.2], floor: ["floor", 0xd8b898], wall: ["damask", 0xe8d0c0] },
        { name: "Ванная", r: [9, 0, 12, 4.2], floor: ["tile", 0xc8dcdc], wall: ["tile", 0xe4f0ee] },
        { name: "Кухня", r: [0, 4.2, 5.4, 9.4], floor: ["checker", 0xffffff], wall: ["plaster", 0xf0e0b8] },
        { name: "Гостиная", r: [5.4, 4.2, 12, 9.4], floor: ["herring", 0xe8c8a0], wall: ["stripes", 0xb8c8a8] },
      ],
      stairs: [{ from: -1, at: [0.67, 0.2], go: "s", run: 2.9, look: "grain", hex: 0xa88058 }, { from: 0, at: [11.33, 8.26], go: "n", run: 2.76, look: "grain", hex: 0xb8906a }, { from: -1, at: [12.85, 5.4], go: "s", run: 2.9, w: 1.3, hex: 0xd0c4b0 }],
      h: {
        0: [["window", 7.9, 1.1, { shutter: GREEN, curtain: 0xc88a8a }]],
        4.2: [["door", 3.7, 1.2, { hex: 0xe8dcc4 }], ["door", 6.7, 1.2, { hex: 0xe8dcc4 }], ["door", 11, 1.2, { hex: 0xe8dcc4 }]],
        9.4: [["window", 2.6, 1.8, { shutter: GREEN, flowers: [0xe88a9a, 0xf4ecd8, 0xd86a50] }], ["door", 7.2, 1.25, { hex: 0x8a4a34, light: true, step: 0 }], ["window", 10, 1.7, { shutter: GREEN, flowers: [0xf0d070, 0xe88a9a] }]],
      },
      v: {
        0: [["window", 6.7, 1.3, { shutter: GREEN }]],
        4.6: [], 5.4: [["arch", 7, 1.5]],
        12: [["high", 1.6, 0.8], ["window", 6.6, 1.7, { shutter: GREEN }]],
      },
      porches: [{ r: [4.6, 9.52, 11.9, 11.7], high: 2.25, mat: ["shingle", 0xc8705a], rail: true, gaps: [1], step: 2.4 }],
      inside(p, f) {
        // Kitchen.
        p("fridge", 0.55, 4.72, 0); p("counter", 1.98, 4.68, 0, { w: 1.9, sink: -0.3 }); p("cupboard", 1.98, 4.2, 0, { w: 1.9 });
        p("stove", 0.47, 8.62, E); p("counter", 0.46, 6.02, E, { w: 1.7, loot: 0 }); p("table", 3.5, 7.3, E, { w: 1.5, cloth: "plaid", d: 0.95, loot: 0 });
        p("chair", 2.7, 7.2, E, { pad: 0xb85a44 }); p("chair", 2.7, 7.7, E, { pad: 0xb85a44 }); p("chair", 4.26, 6.95, -E, { pad: 0xb85a44 }); p("chair", 4.1, 7.71, -E - 0.3, { pad: 0xb85a44 });
        p("shelf", 0, 8.74, E, { w: 1, y: 1.66, goods: "jars" }); p("picture", 5.0, 4.2, 0, { art: "kitchen", w: 0.4, h: 0.54, frame: 0 }); p("picture", 0, 5.54, E, { art: "clock", w: 0.4, h: 0.4, y: 1.55, frame: 0 });
        p("mat", 1.8, 5.35, 0, { w: 1.3, hex: 0xb87a5a }); p("bucket", 4.95, 9.06, 0, { hex: 0x7a9aa8 }); p("sacks", 0.75, 9.1, 0.2, { n: 2, solid: 0, loot: 0 });
        // Living room.
        p("fireplace", 9, 4.6, 0); p("rug", 8.7, 6.4, 0, { w: 3, d: 2 }); p("sofa", 8.7, 8.84, P, { hex: 0x6f8a78, throw: true }); p("coffee", 9.21, 6.5, 0); p("armchair", 7.05, 6.35, 0.95, { hex: 0xa8643c });
        p("tv", 5.78, 4.81, E); p("ficus", 5.66, 8.92, 0); p("hooks", 5.4, 8.6, E); p("boots", 5.75, 8.35, E);
        p("picture", 10.04, 4.2, 0, { art: "still", w: 0.4 }); p("picture", 5.4, 5.2, E, { art: "family", w: 0.5, h: 0.4, y: 1.62 });
        p("mat", 7.2, 8.85, 0, { w: 1.1, d: 0.6, hex: 0x8a5a44 });
        // Pantry.
        p("rack", 3.3, 0.52, 0, { w: 2.5, goods: "jars" }); p("cask", 1.62, 0.52, 0); p("sacks", 4.14, 1.42, -E, { n: 3, loot: 0 }); p("crates", 4.04, 2.6, 0.1, { n: 1 }); p("web", 4.5, 0, 0, { flip: true });
        // Bedroom.
        p("bed", 5.48, 1.18, 0, { hex: 0xf0d8c8, high: 1.2 }); p("nightstand", 8.64, 2.47, -E, { loot: 0 }); p("nightstand", 6.49, 0.42, 0); p("wardrobe", 8.57, 3.38, -E, { top: true }); p("dresser", 8.29, 0.43, 0); p("mirror", 4.6, 3.1, E, { hex: 0x7a5236 }); p("rug", 7.3, 2.6, 0, { w: 1.6, d: 1.1, hex: 0xe8c8c0 }); p("picture", 5.48, 0, 0, { art: "still", w: 0.7, y: 1.62 });
        // Bathroom.
        p("bath", 9.95, 0.5, 0, { curtain: 0xa8ccd0 }); p("toilet", 9.42, 2.07, E); p("basin", 9.34, 2.55, E); p("mirror", 9, 2.55, E); p("washer", 11.54, 0.45, 0); p("mat", 10.2, 1.4, 0, { w: 0.9, d: 0.55, hex: 0x8ab8c0 }); p("bucket", 11.01, 0.36, 0); p("shelf", 9, 2, E, { w: 0.8, y: 1.52, goods: "medicine" });
        // A lamp over the way down from the yard.
        p("hanglamp", 12, 5.1, E, { y: 1.9 }); W.lamp(-16 + 12.6, 1.9, -14 + 5.4, 0xffb868, 10, 6);
        f("farmer", 9.6, 5.6); f("farmer", 2.2, 6.1); f("citizen", 7.6, 3.4); f("farmer", 2.5, 2.2);
      },
      above: [{
        high: 2.3,
        rooms: [
          { name: "Чердак", r: [5, 0, 12, 9.4], floor: ["plank", 0xb89c7c], wall: ["plank", 0xc8ac88], skirt: 0 },
          { name: "Кабинет деда", r: [0, 0, 5, 4.7], floor: ["herring", 0xb88a62], wall: ["damask", 0xa8b098] },
          { name: "Детская", r: [0, 4.7, 5, 9.4], floor: ["floor", 0xe8dcc8], wall: ["stripes", 0xc8dce0] },
        ],
        h: { 0: [], 4.7: [], 9.4: [] },
        v: { 0: [["window", 1.75, 1.1, { curtain: 0x7a5a40 }], ["window", 7.5, 0.9, { curtain: 0xd8b070 }]], 5: [["door", 2.9, 1.1, { hex: 0x7a4a34, lock: "bar" }], ["door", 7.2, 1.1, { hex: 0xe8dcc4 }]], 12: [["window", 3.2, 1.4]] },
        inside(p, f) {
          // Under the roof.
          p("chimney", 9, 4.5, 0); p("wardrobe", 5.81, 0.46, 0, { hex: 0x6a4a34, top: true }); p("suitcase", 7.2, 0.4, 0.15); p("suitcase", 7.95, 0.42, -0.3, { hex: 0x4a5a68, loot: 0 }); p("dresser", 9.2, 0.42, 0, { hex: 0x7a5a44, mirror: true, loot: 0 }); p("boxes", 10.4, 0.48, 0.1, { loot: 0 }); p("boxes", 11.4, 0.67, -0.7, { n: 2, loot: 0 });
          p("rocker", 5.85, 4.69, 1.2); p("tv", 5.4, 5.6, E, { loot: 0 }); p("crates", 5.56, 8.6, 0.1, { loot: 0 }); p("bike", 7.9, 8.92, E, { solid: 1, hex: 0x9a5a48 }); p("boxes", 9.21, 8.92, P, { loot: 0 }); p("barrel", 11.63, 8.87, 0, { hex: 0x6a7a80 }); p("lantern", 8.35, 4.9, 0, { lift: FLOOR }); p("web", 5.1, 0, 0, { y: 1.5 }); p("web", 11.88, 0, 0, { flip: true, y: 1.5 });
          // Grandfather nailed up his study.
          p("desk", 1.66, 0.6, 0, { hex: 0x7a4e34, pc: 0, lamp: true }); p("office", 1.61, 1.35, P, { hex: 0x5a3a2c }); p("safe", 0.56, 0.5, 0); p("lockers", 4.4, 0.37, 0, { n: 2, w: 0.84, hex: 0x5a4636, loot: "police", title: "Ружейный шкаф", once: "hunter", sure: { shotgun: 1 } }); p("bookshelf", 0.32, 3.81, E, { w: 1.5 });
          p("rug", 2.4, 2.9, 0, { w: 2, d: 1.5 }); p("armchair", 2.11, 4, 2.4, { hex: 0x6a4434 }); p("picture", 2.3, 0, 0, { art: "lake", w: 0.7, y: 1.55 });
          // Nursery.
          p("bed", 0.68, 5.88, 0, { w: 0.98, hex: 0xc8dcf0 }); p("dresser", 1.8, 5.08, 0, { hex: 0xe0d0b4 }); p("shelf", 3.7, 4.7, 0, { w: 0.9, y: 1.4, goods: "books" }); p("boxes", 4.4, 5.2, 0.1, { title: "Коробки с игрушками" }); p("rug", 2.7, 7.2, 0.1, { w: 1.7, d: 1.3, hex: 0xd8e8e8 }); p("toys", 2.7, 7.2, 0); p("horse", 3.56, 8.76, 0.7);
          p("bookshelf", 0.32, 8.74, E, { w: 0.9, hex: 0xe0d0b4, goods: ["books", null, "books", "books", null] }); p("picture", 1.3, 4.7, 0, { art: "lake", w: 0.5, hex: 1 });
          W.lamp(-16 + 8.3, 2, -14 + 4.6, 0xffc880, 15, 9, 0.2); W.lamp(-16 + 2.6, 2, -14 + 2.2, 0xffd8a0, 13, 7); W.lamp(-16 + 2.6, 2, -14 + 7, 0xffe0b0, 13, 7);
          f("farmer", 8.4, 7.6); f("citizen", 3.2, 6.6);
        },
      }],
      below: {
        trim: 0x8a7a68, post: ["rock", 0xa89e92],
        rooms: [
          { name: "Погреб", r: [0, -1.2, 5.2, 5.4], floor: ["paving", 0x9a9084], wall: ["rock", 0xc4bcb0], skirt: 0 },
          { name: "Котельная", r: [5.2, 3.4, 12, 9.4], floor: ["concrete", 0x9a948a], wall: ["brick", 0xc0aea0], skirt: 0 },
          { name: "Кладовая с припасами", r: [5.2, -1.2, 12, 3.4], floor: ["plank", 0xa88c6c], wall: ["rock", 0xccc4b6], skirt: 0 },
          { name: "Овощехранилище", r: [0, 5.4, 5.2, 9.4], floor: ["dirt", 0xb09a84], wall: ["plank", 0xa08c74], skirt: 0 },
          { name: "Спуск со двора", r: [12, 4, 13.66, 8.5], floor: ["concrete", 0x9a948a], wall: ["rock", 0xc4bcb0], skirt: 0 },
        ],
        h: { "-1.2": [], 3.4: [["door", 8.6, 1.2, { leaf: "metal", hex: 0x5a6a5e, lock: "saw" }]], 4: [], 5.4: [], 8.5: [], 9.4: [] },
        v: { 0: [], 5.2: [["arch", 4.6, 1.3], ["door", 7.6, 1.15, { leaf: "plank", hex: 0xa88464 }]], 12: [["arch", 4.7, 1.1]], 13.66: [] },
        inside(p, f) {
          for (const x of [2.3, 3.1, 4.78]) p("cask", x, -0.7, 0); p("shelf", 3.1, -1.2, 0, { w: 2.4, y: 1.4, goods: "jars" }); p("crates", 4.53, 1.2, 0.1); p("potatoes", 0.98, 4.78, 0); p("sacks", 2.32, 4.9, 0.1, { loot: 0 }); p("hanglamp", 1.5, -1.2, 0, { y: 1.9 });
          p("boiler", 10.27, 4.02, 0); p("woodpile", 7.7, 8.88, 0); p("potatoes", 11.32, 6.7, E, { coal: true }); p("barrel", 11.47, 8.93, 0, { hex: 0xa8543c }); p("barrel", 10.77, 8.95, 0, { hex: 0x5a7a5a }); p("toolbox", 6.9, 3.8, 0.2); p("tools", 7.5, 3.74, 0); p("chair", 8.9, 6.9, 2.4); p("lantern", 9.4, 7.3, 0, { lift: FLOOR }); p("hanglamp", 5.2, 6.1, E, { y: 1.9 });
          p("potatoes", 0.96, 6, 0); p("potatoes", 2.55, 6, 0); p("applebox", 4.72, 5.8, 0.1); p("sacks", 0.44, 8.72, E, { n: 3 }); p("boxes", 2.2, 8.9, P, { loot: 0 }); p("hanglamp", 3.7, 5.4, 0, { y: 1.9 });
          // Behind the grille: what one family put by for ten winters.
          p("rack", 7.08, -0.8, 0, { w: 3.4, goods: "jars", sure: { honey: 8 } }); p("rack", 10.32, -0.78, 0, { w: 2.9, goods: "tins" }); p("rack", 5.65, 1.91, E, { w: 2.88, goods: "jars" });
          p("table", 9, 1.4, 0, { w: 1.6, d: 0.8, set: 0, loot: "preserves" }); p("crates", 11.35, -0.03, 0.1, { loot: 0 }); p("cask", 10.14, 1.9, 0); p("cask", 11.48, 2.93, 0.5);
          for (const [x, z, k, hex] of [[2.8, 1.6, 0.2, 0xffd8a0], [8.6, 6.4, 0.45, 0xffb070], [2.6, 7.4, 0.3, 0xffd8a0]]) W.lamp(-16 + x, 2.1, -14 + z, hex, 15, 8, k);
          W.lamp(-16 + 8.6, 2.2, -14 + 1.5, 0xffe0b0, 26, 10); W.lamp(-16 + 12.85, 3.2, -14 + 7.2, 0xe0e4e0, 6, 6);
          f("farmer", 3.2, 2.4); f("farmer", 7.4, 6.4); f("sprinter", 3.4, 7.9);
        },
      },
    });
    // On the porch and around the house.
    put("rocker", -9.9, -3.98, 0.25); put("barrel", -4.6, -4.08, 0, { hex: 0x6a8a90 }); put("pumpkins", -5.43, -4.07, 0); put("milkcan", -10.61, -4.22); put("boots", -7.7, -3.85, 0.3);
    for (const [x, n] of [[-15.4, 7], [-12.9, 5]]) W.batch.at(x + 1, -4.05).on({ vary: 0.15 }, () => { for (let i = 0; i < n * 3; i++) b.plant("bloom", pick([0xe88aa0, 0xf4ecd8, 0xe8c050, 0xc87ac0]), wob(2.6), wob(0.5), 0.52, 0.48, rand() * 3, 2, 0.3); });
    W.hedge(-16.3, -3.31, -12.06, -3.31, { h: 0.55, w: 0.4 }); W.bush(-3.4, -12.8, { k: 1.2, flowers: 0xe8a0b0 }); W.bush(-3.3, -10.9, { flowers: 0xf0e0e8 }); W.bush(-16.9, -8, { k: 1.1 });
    put("laundry", -11.5, -17.4, 0.06); put("woodpile", -16.59, -11.6, -E); put("stump", -18.2, -9.6, 0, { axe: true }); put("chips", -18, -9.2); put("doghouse", -0.6, -5.1, 0.35); put("hatch", -3.15, -7.15, 0, { lift: 0 }); W.floor(-4, -8.9, -1.45, -5.24, 0.09, false); put("bench", -5.6, -15.43, P);
    put("well", 4.94, -6.09, 0.2); put("bucket", 5.7, -5.4, 0, { full: 0x54747c });

    // ---------- the red barn ----------
    // A tack room, a feed store behind boards and a hayloft that looks down into the barn.
    W.house({
      id: "barn", at: [7, -17.5], high: 3.2, skin: ["plank", RED], trim: WHITE, base: ["rock", 0xb8b0a8], map: "#a84a3a", post: ["grain", WHITE],
      roof: { type: "gambrel", axis: "z", mat: ["shingle", 0x8f8a86], rise: 4.1, over: 0.5, attic: true, cap: "metal", capHex: 0x6a6460 },
      rooms: [
        { name: "Амбар", r: [0, 3.6, 11.4, 12], floor: ["plank", 0xb8a48c], wall: ["plank", 0xc8a88c], skirt: 0 },
        { name: "Сбруйная", r: [0, 0, 4.6, 3.6], floor: ["plank", 0xa8947c], wall: ["plank", 0xb89878], skirt: 0 },
        { name: "Кормовая", r: [4.6, 0, 11.4, 3.6], floor: ["plank", 0xa8947c], wall: ["plank", 0xc8a88c], skirt: 0 },
      ],
      stairs: [{ from: 0, at: [5.4, 4.27], go: "e", run: 3.4, look: "grain", hex: 0xb08a62 }],
      h: { 0: [], 3.6: [["arch", 2.4, 2.4, { top: 2.5, trim: 0xb89474 }], ["door", 10.1, 1.2, { leaf: "plank", hex: 0xa87a50, trim: 0xb89474, lock: "bar" }]], 12: [["window", 2, 1.1], ["gate", 5.7, 3.3, { hex: 0xc0503f }], ["window", 9.4, 1.1]] },
      v: { 0: [["high", 0.95, 1], ["high", 5, 1], ["high", 7.8, 1], ["high", 10.6, 1]], 4.6: [], 11.4: [["door", 1.8, 1.2, { leaf: "plank", hex: 0xc0503f, step: 0, mat: 0, lock: "bar" }], ["window", 6.4, 1.2], ["door", 9.2, 1.2, { leaf: "plank", hex: 0xc0503f, step: 0, mat: 0 }]] },
      inside(p, f) {
        for (const z of [6.92, 9.76]) p("stall", 1.75, z, E, { l: 3.2, w: 0.12, d: 3.2 });
        for (const z of [7.8, 10.6]) { p("strawbed", 1.7, z, 0); p("trough", 0.47, z, E, { hay: z < 9 }); p("stallgate", 3.35, z - 1.4, 0); }
        p("cow", 1.83, 7.45, 1.63); p("milkcan", 0.42, 11.6, 0); p("milkcan", 0.31, 5.14, 0); p("milkcan", 0.31, 4.05, 0); p("stool", 2.17, 10.13, 0); p("bucket", 2.35, 9.8, 0, { full: 0xf4f0e4 }); p("trough", 0.43, 6.08, E);
        p("wagon", 8.1, 8.71, 0.12, { load: "pumpkins" }); p("bale", 6.7, 5.23, 0, { two: true }); p("bale", 7.9, 5.32, 0.1); p("workbench", 10.88, 6.6, -E); p("haypile", 10.12, 10.95, 0); p("crates", 4.05, 11.44, 0.1); p("sacks", 7.72, 11.51, 0.1, { loot: 0 }); p("tools", 9.12, 3.89, 0);
        p("hanglamp", 4.9, 3.6, 0, { y: 2 }); p("hanglamp", 11.4, 7.9, -E, { y: 2 }); p("web", 11.3, 3.6, 0, { flip: true });
        // Tack room.
        p("saddle", 1.1, 0.43, 0.2); p("saddle", 2.02, 0.39, -0.1); p("hooks", 3.6, 0, 0); p("boots", 3.6, 0.4, 0); p("wardrobe", 0.46, 2.92, E, { hex: 0x7a5a42, loot: "locker", title: "Шкаф конюха" }); p("bucket", 4.38, 2.9, 0);
        // The feed store: grain, tins and sackcloth.
        p("rack", 6.19, 0.48, 0, { w: 3.08 }); p("rack", 10.01, 0.48, 0, { w: 2.6, loot: "linen", title: "Стеллаж с мешковиной" }); p("sacks", 5.09, 1.27, E, { n: 4 }); p("sacks", 6.53, 3.02, 0.1, { n: 3, loot: 0 }); p("barrel", 7.4, 3.12, 0, { hex: 0x5a7a5a }); p("crates", 8.19, 3.01, E);
        W.lamp(7 + 8.2, 2.3, -17.5 + 1.9, 0xffc880, 14, 8, 0.2);
        f("brute", 6.4, 8.4); f("brute", 9.4, 2.1);
      },
      above: [{
        high: 2.4,
        rooms: [{ name: "Сеновал", r: [0, 0, 11.4, 4.96], floor: ["plank", 0xc0a684], wall: ["plank", 0xc8a88c], skirt: 0 }],
        h: { 0: [["window", 5.7, 1.2]], 4.96: [["arch", 5.7, 11, { top: 2.3, trim: 0xb89474 }]] }, v: { 0: [["high", 2.4, 1]], 11.4: [["high", 2.4, 1]] },
        inside(p, f) {
          for (const x of [1.98, 5.7, 9.42]) p("loftrail", x, 4.9, E);
          p("bale", 0.78, 0.5, 0, { two: true }); p("bale", 1.95, 0.5, 0, { two: true }); p("bale", 0.67, 1.15, 0.06); p("haypile", 3.71, 1.05, 0); p("bale", 10.92, 0.67, E, { two: true }); p("bale", 10.88, 2.74, E); p("bale", 10, 0.5, 0);
          p("strawbed", 9.6, 3, 0); p("strawbed", 3, 3.2, 0); p("fieldbed", 7.05, 0.48, E); p("lantern", 8.5, 0.6, 0, { lift: FLOOR }); p("crates", 8.9, 0.54, 0.1); p("suitcase", 5.72, 0.38, 0.1); p("sacks", 0.57, 4.28, E, { n: 3, loot: 0 });
          W.lamp(7 + 6.4, 2.1, -17.5 + 2.2, 0xffc070, 15, 9, 0.25);
          f("farmer", 3, 3);
        },
      }],
    });
    put("vane", 12.7, -11.5, 0.5, { lift: 7.35, solid: 0, shade: 0 });
    put("barrow", 9.32, -3.44, 2.4, { load: "straw" }); put("bale", 16.5, -4.82, 0.3); put("bale", 18, -3.26, 1.3); put("trough", 6.2, -3.9, 0.1); put("wagon", 3.6, -13.6, 0.35, { hay: true }); put("plough", 20.6, -4, 0.7);
    put("silo", 21.28, -15.48, -0.3); put("silo", 21.59, -10.88, -0.3); put("pipe", 21.6, -13);

    // ---------- machines ----------
    W.house({
      id: "shed", at: [17, 1], high: 2.9, skin: ["sheet", 0x9ab0b4], trim: 0x8a9698, base: ["concrete", 0xb8b2a8], map: "#7e9096", metal: true, post: ["metal", 0x7a8688],
      roof: { type: "shed", low: "north", mat: ["sheet", 0xa87058], rise: 0.7, over: 0.4 },
      rooms: [{ name: "Гараж для техники", r: [0, 0, 9, 6.6], floor: ["concrete", 0xc8c0b4], wall: ["sheet", 0xa8b4b4], skirt: 0 }],
      h: { 0: [["high", 2.2, 1.4], ["high", 6.8, 1.4]], 6.6: [["arch", 2.35, 4, { top: 2.5 }], ["arch", 6.65, 4, { top: 2.5 }]] },
      v: { 0: [["window", 4.6, 1.2, { broken: true }]], 9: [["high", 3.2, 1.4]] },
      inside(p, f) {
        const G = { guard: true };
        p("tractor", 2.4, 3.41, 0.08); p("workbench", 7.87, 0.6, 0); p("toolwall", 7.84, 0, 0, { w: 2 }); p("rack", 4.35, 0.48, 0, { w: 1.6, goods: "parts" }); p("barrel", 8.5, 2.28, 0, { hex: 0xa8543c }); p("barrel", 8.5, 2.98, 0); p("tires", 8.37, 3.72, 0.4, { loot: 0 }); p("toolbox", 6.93, 1.29, 0.4); p("bike", 6.03, 0.43, E, { solid: 1 });
        // The frame of the motorcycle, and those who stand around it as long as it is there.
        p("part", 5.15, 3.55, 0.3, { part: "frame", w: 1.1, d: 1.9 });
        if (lies(W.state, "frame")) { f("heavy", 6.7, 3.2, G); f("farmer", 4.4, 1.7, G); f("farmer", 6.4, 5.4, G); f("farmer", 7.6, 4.6, G); f("sprinter", 4.6, 5.6, G); }
         p("spill", 6.4, 3.8, 0); p("spill", 2.6, 5.2, 1); p("jerry", 7.67, 5.2, 0.3, { sure: { fuel: 1 } }); p("picture", 5.35, 0, 0, { art: "plateA", w: 0.5, h: 0.12, y: 1.5, frame: 0 });
      },
    });
    put("tank", 27.94, 3.4, 0.05); put("car", 24.4, 11.4, 0.5, { hex: 0x7f9a92, kind: "pickup", flat: true, bare: -1, tilt: 0.02 });
    // Its radiator stands before its nose: somebody has taken it out. «Гром» needs it, see grom.js.
    put("part", 27.73, 12.83, 0.7, { part: "radiator", w: 0.9, d: 0.5 });
    if (lies(W.state, "radiator")) for (const [k, x, z] of [["heavy", 28.6, 11.6], ["farmer", 25.4, 14.8], ["farmer", 28.4, 14.8], ["sprinter", 22.6, 14.2]]) W.foe(k, x, z, { guard: true });
     put("tires", 27.08, 8.66, 1); put("roundbale", 8.11, 9.39, 0.5); put("crates", 26.7, 6.3, 0.2); put("barrel", 28.4, 7.4, 0, { hex: 0x5a7a5a }); put("barrel", 20.4, 12.4, 0, { hex: 0xa8543c });

    // ---------- the tool shed ----------
    // Somebody boarded it up with everything a workshop needs.
    W.house({
      id: "tools", at: [10.4, 0.1], high: 2.5, skin: ["plank", 0x8a9a86], trim: 0xe0d8c8, base: ["rock", 0xb0a8a0], map: "#7a8a78", post: ["grain", 0xe0d8c8],
      roof: { type: "gable", axis: "z", mat: ["sheet", 0x9a6a54], rise: 1.3, over: 0.4 },
      rooms: [{ name: "Сарай с деталями", r: [0, 0, 4.8, 4.3], floor: ["plank", 0xa89884], wall: ["plank", 0xb8a68c], skirt: 0 }],
      h: { 0: [], 4.3: [["gate", 1.75, 2.3, { hex: 0x6a7f6a, top: 2.35, lock: "bar" }], ["window", 3.9, 0.9, { board: true, broken: true }]] },
      v: { 0: [], 4.8: [["high", 2, 1]] },
      inside(p, f) {
        p("rack", 1.58, 0.39, 0, { w: 2.5, goods: "parts", sure: { motor: 1 } }); p("rack", 3.75, 0.48, 0, { w: 1.7, goods: "parts" }); p("workbench", 0.49, 1.68, E, { loot: "parts" }); p("toolwall", 0, 2.3, E, { w: 1.8 });
        p("tires", 4.22, 1.3, 0.4, { n: 3, loot: 0 }); p("crates", 4.21, 3.74, 0.1); p("toolbox", 0.41, 2.96, 0.5, { loot: 0 }); p("spill", 2.4, 2.2, 0); p("hanglamp", 2.7, 0, 0, { y: 2.02 });
        W.lamp(10.4 + 2.5, 2.1, 0.1 + 1.9, 0xffd8a0, 13, 7); f("farmer", 3, 2.4);
      },
    });

    // ---------- the greenhouse ----------
    const pane = { metal: true, bars: 2 };
    W.house({
      id: "green", at: [-26, -5], high: 2.4, skin: ["brick", 0xe0c8bc], trim: WHITE, map: "#7aa890", post: ["metal", WHITE], plinth: 0.1,
      roof: { type: "glass", axis: "z", rise: 1.25 },
      rooms: [{ name: "Теплица", r: [0, 0, 6.4, 11], floor: ["paving", 0xc8c0b4], wall: ["brick", 0xe0c8bc], skirt: 0 }],
      h: { 0: [["shop", 1.7, 2.6, pane], ["shop", 4.7, 2.6, pane]], 11: [["shop", 1.35, 2, pane], ["door", 3.2, 1.3, { leaf: null, metal: true, step: 0 }], ["shop", 5.05, 2, pane]] },
      v: { 0: [1.5, 4.2, 6.9, 9.6].map((z) => ["shop", z, 2.4, pane]), 6.4: [1.5, 4.2, 6.9, 9.6].map((z, i) => ["shop", z, 2.4, { ...pane, broken: i === 2 }]) },
      inside(p, f) {
        f("farmer", 4.35, 6.4);
        // Two paths between three beds: the outer ones stand right at the glass.
        for (const x of [0.74, 5.66]) p("bed2", x, 3.94, 0, { w: 1.2, d: 7.6, crop: "tomato" });
        p("bed2", 3.2, 4.85, 0, { w: 1.3, d: 6, crop: "herbs" }); p("potting", 5.82, 10.05, -E); p("pots", 0.63, 10.44, 0); p("can", 2.2, 9.3, 0.6); p("bucket", 3.86, 0.55, 0); p("hose", 3.9, 8.8, 0); p("applebox", 1.48, 10.62, 0.2, { title: "Ящик с овощами", loot: "sack" }); p("crates", 3.2, 0.5, 0, { n: 1, d: 0.7 });
      },
    });

    // ---------- hens ----------
    W.house({
      id: "coop", at: [-14.6, 3.4], high: 2.2, skin: ["plank", 0xd8b070], trim: WHITE, base: ["wood", 0x9a8470], map: "#c8a060",
      roof: { mat: ["sheet", 0xb87858], rise: 1, over: 0.35 },
      rooms: [{ name: "Курятник", r: [0, 0, 4, 3.4], floor: ["straw", 0xf0e0c0], wall: ["plank", 0xc8b498], skirt: 0 }],
      h: { 0: [["high", 2, 0.9, { sill: 1.3, top: 1.8 }]], 3.4: [["window", 1.1, 0.9, { sill: 1, top: 1.75 }]] },
      v: { 4: [["door", 1.9, 1.15, { leaf: "plank", hex: 0xd8b070, step: 0, mat: 0 }]] },
      inside(p, f) { f("farmer", 2.3, 1.7); p("sacks", 0.68, 2.85, 0, { n: 3 }); p("coopnest", 1.08, 0.38, 0); p("perch", 0.95, 2.1, 0.2); p("hen", 1.48, 0.5, 0.4, { lift: 1.2 }); p("hen", 0.6, 2.2, 1.4, { lift: 0.72, hex: 0xe8e0d0 }); p("trough", 3.18, 2.95, 0, { w: 1.2 }); },
    });
    fence(-10.6, 3.2, -4.6, 3.2, "mesh"); fence(-4.6, 3.2, -4.6, 6.6, "mesh"); fence(-4.6, 8, -4.6, 10.4, "mesh"); fence(-4.6, 10.4, -14.6, 10.4, "mesh"); fence(-14.6, 10.4, -14.6, 6.8, "mesh");
    W.openings.push({ x: -4.6, z: 7.3, along: false });
    put("trough", -8, 9.99, 0); put("bucket", -6, 4.46, 0); put("stump", -11.6, 8.6, 0);
    for (const [x, z, hex] of [[-9.4, 5.2, 0xb8683c], [-6.2, 5.6, 0xe8e0d0], [-8.6, 8, 0x8a5a3a], [-6.4, 8.8, 0x3a3430], [-9.8, 7, 0xc87a44], [-12.9, 8.6, 0xe8e0d0]]) hen(W, x, z, hex);

    // ---------- fields ----------
    // Lanes lead through the corn to a hidden clearing, with ripe cobs on both sides.
    const ripe = [[10.4, 19.8], [11.6, 21], [15.2, 19.8], [16.2, 21], [22, 21], [12.8, 15.2], [14, 16.6], [12.8, 18.2], [14, 22.4], [12.8, 24], [14, 25.6], [23, 15], [24.2, 16.4], [23, 17.8], [24.2, 19.2], [12.8, 26.8]];
    for (let z = 14; z < 27.4; z += 0.86) for (let x = 9; x < 26.6; x += 0.56) if (Math.hypot(x - 19, z - 20.4) > 2.5 && !(Math.abs(z - 20.4) < 0.75 && x < 24.2) && Math.abs(x - 13.4) > 0.75 && !(Math.abs(x - 23.6) < 0.75 && z < 21) && !ripe.some((q) => Math.hypot(x - q[0], z - q[1]) < 0.5) && rand() < 0.95) crops.corn(b, x + wob(0.18), z + wob(0.2), 0.34);
    for (const [x, z] of ripe) W.node("maize", x, z);
    put("campsite", 19, 20.4, 0.5); put("suitcase", 19.5, 19.1, 0.9, { hex: 0x4a6a58, title: "Вещи туриста", sure: { med: 1 } });
    for (let z = 13.6; z < 27.6; z += 0.72) for (const x of [6.2, 7.1]) if (rand() < 0.93) crops.sun(b, x + wob(0.2), z + wob(0.2), 0.5);
    // The wheat, and in it the combine and the lane it is going to mow, see cab.js. It is drawn with dice of its own, but as many
    // as ever are thrown here: everything behind it stays where it was. Nobody has sat in it yet: then it has not driven either.
    const who = W.state.cast?.cab, done = !!who && (!waits(W.state, who) || open(W.state, who));
    field(W, crops, done);
    bale(W, done);
    for (let z = -28.6; z < -14; z += 0.52) for (let x = -28.7; x < -18.4; x += 0.5) if (Math.hypot(x + 21.8, z + 18.4) > 2.1 && Math.hypot(x + 20.3, z + 19) > 1.35 && !(z > -17.6 && x > -24.6 && x < -22.8)) for (let i = 0; i < 8; i++) rand();
    // It stands where it hides nothing of what goes on in the wheat.
    put("windmill", -24.6, -9, 0.5); put("toolbox", -20.4, -16.9, 0.4);
    for (const [x, z, t] of [[-26.45, -11.55, 0.4], [-21.46, -11.04, 1.2], [-16.4, -19.2, 0.2], [-11.2, -28, 1]]) put("roundbale", x, z, t);
    // The kitchen garden. Some of its cabbages and potatoes can be pulled out: they stand in the rows like all the others,
    // and nothing else moves because of them.
    const kale = [[-10.4, 0], [-7.5, 0], [-4.9, 0], [-9.1, 4], [-6, 4]], tuber = [[-11, 1], [-8.6, 1], [-5.4, 1], [-10, 3], [-6.4, 3], [-9.4, 5], [-4.6, 5]], row = (r) => 12.4 + r * 1.35, unused = new Batch();
    for (let r = 0; r < 6; r++) {
      const z = 12.4 + r * 1.35;
      put("ridge", -7.8, z, 0, { l: 8.4 });
      for (let x = -11.8; x < -3.8; x += [0.72, 0.42, 0.62, 0.5, 0.74, 0.42][r]) { const q = x + wob(0.1); [crops.cabbage, crops.tops, crops.tomato, crops.tops, crops.cabbage, crops.tops][r]([...kale, ...tuber].some(([x2, r2]) => r2 === r && Math.abs(x2 - q) < 0.42) ? unused : b, q, z); }
    }
    put("scarecrow", -7.6, 15.75, 0.35); put("barrow", -3.75, 13.4, 0.5); put("can", -2.8, 15.2, 1); put("tools", -13.05, 12.6, E); put("applebox", -3.44, 19.52, 0.3, { title: "Ящик с овощами", loot: "sack" });
    for (let i = 0; i < 26; i++) { const x = -8 + wob(9.4), z = 23.8 + wob(4.2); b.at(x, z).on({ vary: 0.16 }, () => { b.tuft("vineleaf", 0xf0f4d8, wob(0.8), 0.16, wob(0.8), 0.62, 0.62, 5, 0.1); }); if (i % 3 === 1) pumpkin(b, 0.2, 0.3, 0.11, 0, 0x8a9a4e); }
    for (const [x, z] of [[-12.2, 22.5], [-10.6, 24.7], [-9, 22.7], [-7.4, 25.2], [-6.2, 23], [-4.6, 25], [-12, 25.8], [-4, 22.4]]) W.node("patch", x, z);
    fence(-13.4, 11.48, -13.4, 20.9, "picket"); fence(-13.4, 20.9, -2, 20.9, "picket"); fence(-2, 20.9, -2, 17.4, "picket"); fence(-2, 15.9, -2, 11.2, "picket"); W.openings.push({ x: -2, z: 16.6, along: false });

    // ---------- orchard ----------
    // Every tree here bears apples that can be picked.
    for (const [x, z] of [[-12.59, -26.5], [-12.8, -19.6], [-8.6, -23.4], [-4, -27.2], [-4.4, -19.2], [3.4, -22.8], [7, -26.6]]) W.node("fruit", x, z);
    put("ladder2", -7.45, -21.9, 0.4); put("applebox", -6.6, -21.6, 0.3); put("applebox", -7.23, -21.03, 1.2); put("applebox", -10.6, -25.4, 0.6); put("applebox", 5.2, -25.2, -0.3); put("picnic", 11.6, -23.6, 0.25);
    for (const [x, z] of [[21.4, -24.4], [23, -25.4], [24.6, -24], [22.6, -22.8], [26, -25.6]]) put("hive", x, z, wob(0.6));
    fence(19.4, -21, 28.4, -21, "ranch"); fence(19.4, -21, 19.4, -28, "ranch");

    // ---------- the pond ----------
    const px = -21.4, pz = 20.6, R = (a) => 5.6 * (1 + 0.13 * Math.sin(2 * a + 0.8) + 0.07 * Math.sin(3 * a + 2.1) + 0.04 * Math.sin(5 * a));
    W.water(px, pz, R, 0.045, 0x1c4038);
    W.chart.push({ t: "area", hex: "#4a8a92b0", pts: Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * 6.283; return [px + Math.cos(a) * R(a), pz + Math.sin(a) * R(a)]; }) });
    const pier = [-20.2, 14.2, -18.6, 19.2];
    W.solids.push({ x: px, z: pz, hw: 7, hd: 7, turn: 0, test: (x, z, r) => { if (x > pier[0] + r * 0.6 && x < pier[2] - r * 0.6 && z > pier[1] - 1 && z < pier[3] - r * 0.6) return false; const dx = x - px, dz = z - pz; return Math.hypot(dx, dz) < R(Math.atan2(dz, dx)) - 0.35 + r; } });
    W.floor(pier[0], pier[1], pier[2], pier[3], 0.24);
    put("pier", -19.4, 16.7, 0, { lift: 0 });
    for (let i = 0; i < 44; i++) { const a = (i / 44) * 6.283 + wob(0.1), r = R(a) + wob(0.4), x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r; if (x > pier[0] - 0.3 && x < pier[2] + 0.3 && z < 18) continue; if (rand() < 0.62) W.rock(x, z, 0.22 + rand() * 0.34); if (rand() < 0.6) b.at(x + wob(0.7), z + wob(0.7)).on({ vary: 0.2 }, () => b.plant("reed", 0xffffff, 0, 0, 0.95, 1.55 + wob(0.5), rand() * 3, 2, 0.6)); }
    for (let i = 0; i < 9; i++) { const a = rand() * 6.283, r = R(a) * (0.35 + rand() * 0.45); b.at(px + Math.cos(a) * r, pz + Math.sin(a) * r).geo("plain", pick([0x4f7a44, 0x5e8a4e]), pad(), 0, 0.058, 0, [0.3, 1, 0.3], 0, rand() * 6, 0); if (i % 3 === 0) b.plant("bloom", 0xf8e8f0, 0.05, 0, 0.3, 0.2, 0, 2, 0, 0.06); }
    boat(W, -22.6, 18.4); put("bench", -16, 15.6, -1.2); put("bucket", -18.9, 14.9, 0); put("crates", -18.32, 14.59, 0.5, { n: 1, loot: "box", title: "Ящик рыбака" }); put("rod", -19.4, 18.9, 0);

    // ---------- the road ----------
    for (const [x1, z1, x2, z2] of [[4.38, 29.4, 4.38, 14], [-0.58, 29.4, -0.58, 22.2], [4.38, 11.4, 4.38, 7.6], [12.6, -2.9, 19.4, -2.4]]) fence(x1, z1, x2, z2, "ranch");
    // Whoever comes from the road finds his first pistol here.
    put("crates", 5.2, 26.1, -0.35, { title: "Ящик у ворот", once: "gate", sure: { pistol: 1 } }); put("lantern", 4.5, 25.6, 0);
    put("mailbox", -0.4, 27.6, E); put("arch", 1.9, 24.4, 0); for (const [x, z] of [[-2.05, 25], [-3.4, 5.2], [5.78, 11.62], [15, 9.8]]) put("pole", x, z, x > 0 ? E : 0.2, { lamp: x < -3 });

    // ---------- who is left, and what grows at the edges ----------
    const F = "farmer", C = "citizen", S = "sprinter", J = "leaper";
    for (const [x, z, list, r] of [[0, -1.8, [F, "bloater"], 2.2], [20.6, 9.6, [F, C], 1.6], [-7.4, 14.4, [F, J], 3], [-7.6, -24.8, [J, F], 3.4], [8.6, -25.4, [C], 1], [-18.4, 11.2, [C], 1]]) W.pack(x, z, list, r);
    W.foe(S, 13.4, 23.2); W.foe(F, 20.6, 19.4);
    for (const [x, z] of [[26.6, -27.8], [28.2, -26.6], [-27.4, 27.2], [-25.6, 28.4], [28.6, 27.6]]) W.foe("wolf", x, z);
    for (const [t, x, z] of [["oak", -17.9, -2.2], ["oak", 5.6, 2.2], ["oak", -28, 14.2], ["oak", 13.4, 10.6], ["oak", 27.8, -5], ["oak", -28.2, -7.4], ["oak", -14.8, 26.4], ["oak", 15.4, -27], ["tree", -28.6, 4], ["tree", 28.4, -14.6], ["rock", -28.34, -11.48], ["rock", 28.4, -13.4], ["rock", -10.6, 28.6], ["rock", 15.6, -21.4],
      ["stick", 9.4, 11.6], ["stick", -19.4, 9.2], ["stick", 3.4, -17.4], ["stick", -9.6, -18.4], ["pebble", 8.2, 2.7], ["pebble", -2.6, 9.4], ["pebble", 23.4, -6.4], ["pebble", -18.6, -7.4], ["bush", -26.6, 9.6], ["bush", 9.4, -20.2], ["bush", -14.6, -16.4], ["bush", 28.4, 2.6], ["bush", -6.6, 28.6]]) W.node(t, x, z);
    // Last of all, so that everything else keeps its number.
    for (const [x, r] of kale) W.node("kale", x, row(r));
    for (const [x, r] of tuber) W.node("tuber", x, row(r));
    W.lamp(-7, 2.1, -3.6, 0xffc27a, 9, 7); W.lamp(12.6, 2.4, -6.2, 0xffb868, 16, 9); W.lamp(21, 2.5, 3.4, 0xffd8a0, 9, 8);
    return house;
  },
};

// A hen that walks about and pecks.
function hen(W, x, z, hex) {
  const g = W.own((b) => W.draw("hen", b, { hex }), x, 0, z), s = { x, z, a: rand() * 6, t: rand() * 3, go: false };
  W.movers.push((t, dt, hero) => {
    const away = Math.hypot(hero.x - s.x, hero.z - s.z) < 1.5;
    if ((s.t -= dt) < 0 || (away && !s.run)) { s.go = away || !s.go; s.run = away; s.t = away ? 0.6 : 0.6 + Math.random() * 2.4; s.a = away ? Math.atan2(s.x - hero.x, s.z - hero.z) + Math.random() - 0.5 : s.a + (Math.random() - 0.5) * 3; }
    if (s.go) { const v = dt * (s.run ? 2.6 : 0.6), nx = s.x + Math.sin(s.a) * v, nz = s.z + Math.cos(s.a) * v; if (nx > -14.2 && nx < -5 && nz > 3.7 && nz < 10 && !W.hits(nx, nz, 0.14)) { s.x = nx; s.z = nz; } else s.a += 2.2; }
    g.position.set(s.x, W.floorAt(s.x, s.z) + (s.go ? Math.abs(Math.sin(t * (s.run ? 22 : 11))) * 0.03 : 0), s.z);
    g.rotation.set(!s.go && Math.sin(t * 2.3 + x * 9) > 0.35 ? 0.65 : 0, s.a, 0, "YXZ");
  });
}
function boat(W, x, z) {
  const g = W.own((b) => {
    const hull = [[-1.5, 0.42, 0.5], [-1, 0.56, 0.42], [0, 0.62, 0.4], [0.9, 0.5, 0.42], [1.45, 0.24, 0.5], [1.75, 0.03, 0.58]];
    b.loft("grain", 0x7fa0a8, hull.map(([p, w, h]) => [[w, h, p], [w * 0.9, 0.2, p], [w * 0.5, 0.02, p], [-w * 0.5, 0.02, p], [-w * 0.9, 0.2, p], [-w, h, p], [-w * 0.86, h - 0.02, p], [-w * 0.72, 0.16, p], [w * 0.72, 0.16, p], [w * 0.86, h - 0.02, p]]), { crease: 0.9 });
    b.box("wood", 0xd8b890, 0, 0.3, -0.7, 0.98, 0.04, 0.26).box("wood", 0xd8b890, 0, 0.3, 0.4, 1, 0.04, 0.26).rod("grain", 0xc8a070, 0.55, 0.45, -0.6, -0.5, 0.5, 1.1, 0.022, 5).box("grain", 0xc8a070, -0.56, 0.49, 1.24, 0.14, 0.02, 0.42, 0, -0.55);
  }, x, 0, z, 1.1);
  W.movers.push((t) => { g.position.y = -0.05 + Math.sin(t * 1.1) * 0.025; g.rotation.set(Math.sin(t * 0.9) * 0.03, 1.1 + Math.sin(t * 0.3) * 0.08, Math.sin(t * 1.3) * 0.04); });
}
