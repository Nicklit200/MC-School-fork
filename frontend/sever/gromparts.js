// Pictures of what «Гром» needs to run again: the big engine, the radiator, the gearbox, the petrol pump, the wide wheels, and
// the drawing that shows how it all goes together. Drawn with a Batch like the parts of the motorcycle, in their real size; the
// shaft of the engine and the wheels look along z and x like in the car itself.
import { rand } from "./dice.js";

const P = Math.PI, E = P / 2, { sin, cos } = Math;
const IRON = 0x6f7679, STEEL = 0xb8c0c2, DARK = 0x2b2e31, RUBBER = 0x1c1d1f, BRASS = 0xc9a24a, RED = 0xb5301e, RUST = 0x8a5234, WOOD = 0xb08a5c;
const sides = (fn) => { fn(-1); fn(1); };

// Eight cylinders in two banks. y 0 is the bottom of the sump, its belt looks to +z. carb: with its carburettor and the filter on it.
export function v8(b, { dirt = 0, carb = true } = {}) {
  const m = "*metal", hex = dirt ? 0x7c746a : IRON;
  b.soft(m, DARK, 0, 0, -0.02, 0.26, 0.16, 0.5, 0.03).soft(m, hex, 0, 0.13, 0, 0.32, 0.24, 0.6, 0.03);
  sides((s) => b.frame(s * 0.13, 0.26, 0, 0, 0, s * -0.76, () => {
    b.soft(m, hex, 0, 0, 0, 0.19, 0.19, 0.58, 0.02).soft("*plain", RED, 0, 0.185, 0, 0.17, 0.07, 0.56, 0.028);
    // Ribs on the covers, plugs with their leads, and the manifold below.
    for (let i = 0; i < 3; i++) b.box(m, STEEL, -0.045 + i * 0.045, 0.252, 0, 0.012, 0.01, 0.46);
    for (let i = 0; i < 4; i++) { const z = -0.2 + i * 0.133; b.rod("plain", 0xe8e0d0, s * 0.09, 0.1, z, s * 0.15, 0.13, z, 0.012, 5).rod("*metal", dirt ? RUST : 0x9a8f86, s * 0.095, 0.05, z, s * 0.2, 0.0, z + 0.02, 0.026, 6); }
    b.rod("*metal", dirt ? RUST : 0x9a8f86, s * 0.2, 0, -0.24, s * 0.2, 0, 0.24, 0.034, 7);
  }));
  // Between them the intake with a big round filter on it.
  b.soft(m, 0x9aa2a4, 0, 0.35, 0, 0.24, 0.08, 0.44, 0.02);
  if (carb) b.cyl(m, DARK, 0, 0.43, 0.02, 0.07, 0.07, 12).cyl("*metal", 0xd8dede, 0, 0.49, 0.02, 0.17, 0.075, 20).cyl("plain", 0x22262a, 0, 0.505, 0.02, 0.173, 0.04, 20).cyl("*metal", STEEL, 0, 0.565, 0.02, 0.02, 0.025, 8);
  // In front the belt with its wheels and the fan.
  for (const [x, y, r] of [[0, 0.16, 0.085], [-0.15, 0.36, 0.055], [0.14, 0.3, 0.06], [0, 0.33, 0.05]]) b.cyl("*metal", STEEL, x, y, 0.3, r, 0.04, 14, r, E).cyl("plain", DARK, x, y, 0.335, r * 0.5, 0.012, 10, r * 0.5, E);
  for (const [a, c] of [[[-0.085, 0.16], [-0.205, 0.36]], [[0.085, 0.16], [0.2, 0.3]], [[-0.13, 0.41], [0.12, 0.36]]]) b.rod("plain", 0x17181a, ...a, 0.322, ...c, 0.322, 0.011, 4);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * P * 2; b.frame(0, 0.33, 0.37, 0, 0, a, () => b.box("*metal", 0x4a5054, 0, 0.03, 0, 0.055, 0.12, 0.012, 0, 0.5)); }
}
// What sits on it, seen from near: four barrels in one body with a bowl at each end, jets of brass, the lever of the throttle, two hoses, and
// the round filter on top. In the measures of the engine.
export function carburettor(b) {
  const m = "*metal", y = 0.43, z = 0.02;
  b.box(m, 0x868f93, 0, y, z, 0.15, 0.012, 0.19).soft(m, 0xb2a27c, 0, y + 0.012, z, 0.125, 0.05, 0.1, 0.012);
  for (const s of [-1, 1]) {
    b.soft(m, 0xb8bfc1, 0, y + 0.008, z + s * 0.075, 0.115, 0.045, 0.05, 0.012).cyl(m, BRASS, s * 0.03, y + 0.026, z + s * 0.099, 0.008, 0.012, 6, 0.008, s * E).cyl(m, BRASS, s * -0.03, y + 0.026, z + s * 0.099, 0.008, 0.012, 6, 0.008, s * E);
    b.cyl(m, 0xf0c264, s * 0.062, y + 0.03, z + 0.02, 0.0085, 0.022, 6, 0.0085, 0, 0, s * -E).cyl(m, 0xf0c264, s * 0.062, y + 0.03, z - 0.02, 0.0085, 0.022, 6, 0.0085, 0, 0, s * -E);
    b.rod("plain", RUBBER, s * 0.04, y + 0.03, z + s * 0.1, s * 0.075, y + 0.02, z + s * 0.15, 0.0125, 8).rod("plain", RUBBER, s * 0.075, y + 0.02, z + s * 0.15, s * 0.13, y - 0.02, z + s * 0.2, 0.0125, 8).ring(m, BRASS, s * 0.05, y + 0.027, z + s * 0.114, 0.014, 0.003, 0.4 * s, 0.6, 0, 12, 4);
  }
  b.bar(m, STEEL, 0.07, y + 0.05, z, 0.078, y - 0.012, z + 0.03, 0.014, 0.006).rod(m, STEEL, 0.078, y - 0.01, z + 0.03, 0.082, y - 0.012, z - 0.2, 0.0045, 6);
  b.cyl(m, 0xd8dede, 0, 0.49, z, 0.17, 0.012, 24).cyl("plain", 0x9a4a24, 0, 0.502, z, 0.146, 0.05, 24).cyl(m, 0xd8dede, 0, 0.552, z, 0.17, 0.014, 24, 0.165).cyl(m, STEEL, 0, 0.566, z, 0.02, 0.022, 8);
  for (let i = 0; i < 40; i++) { const a = (i / 40) * 2 * P; b.box("plain", 0xd07840, sin(a) * 0.148, 0.503, z + cos(a) * 0.148, 0.008, 0.048, 0.01, 0, a); }
}
// Standing upright: a tank above and below, fins between them.
export function radiator(b, { dirt = 0 } = {}) {
  const c = dirt ? 0x5a5a52 : 0x3a3e40;
  b.box("*metal", c, 0, 0, 0, 0.66, 0.06, 0.09).box("*metal", c, 0, 0.42, 0, 0.66, 0.07, 0.1).box("plain", 0x17191a, 0, 0.05, 0, 0.58, 0.38, 0.045);
  for (const x of [-0.31, 0.31]) b.box("*metal", c, x, 0, 0, 0.045, 0.49, 0.095);
  for (let i = 0; i < 15; i++) b.box("*metal", i % 3 ? 0x7d8588 : 0x9aa2a4, -0.266 + i * 0.038, 0.06, 0, 0.01, 0.36, 0.062);
  for (let i = 0; i < 6; i++) b.box("*metal", 0x585f62, 0, 0.09 + i * 0.056, 0, 0.56, 0.006, 0.064);
  b.cyl("*metal", BRASS, 0.12, 0.49, 0, 0.032, 0.03, 10).rod("plain", RUBBER, -0.24, 0.44, -0.03, -0.2, 0.42, -0.2, 0.034, 7).rod("plain", RUBBER, 0.24, 0.06, -0.03, 0.2, 0.05, -0.2, 0.034, 7);
}
// The bell in front, the case with its ribs, the lever on it.
export function gearbox(b, { dirt = 0 } = {}) {
  const c = dirt ? 0x8a8478 : 0x9aa2a4;
  b.frame(0, 0.19, 0, E, 0, 0, () => b.lathe("*metal", c, [[0, -0.42], [0.05, -0.42], [0.055, -0.2], [0.1, -0.18], [0.115, 0.08], [0.13, 0.12], [0.19, 0.26], [0.19, 0.29], [0, 0.29]], 0, 0, 0, 16));
  b.soft("*metal", c, 0, 0.05, -0.03, 0.25, 0.23, 0.26, 0.03);
  for (let i = 0; i < 4; i++) b.box("*metal", 0x7c8486, 0, 0.045, -0.13 + i * 0.065, 0.265, 0.245, 0.012);
  b.soft("*metal", 0x7c8486, 0, 0.27, -0.06, 0.12, 0.05, 0.14, 0.015).rod("*metal", STEEL, 0, 0.31, -0.06, 0.02, 0.56, -0.12, 0.011, 6).ball("plain", 0x1a1a1a, 0.021, 0.575, -0.123, 0.03, 0.03, 0.03, 9, 6);
  b.cyl("*metal", DARK, 0, 0.19, 0.29, 0.15, 0.03, 16, 0.15, E);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * P * 2; b.cyl("*metal", STEEL, sin(a) * 0.17, 0.19 + cos(a) * 0.17, 0.285, 0.012, 0.02, 6, 0.012, E); }
}
// Small: a round body with a lever, a glass on top, a pipe to each side.
export function pump(b) {
  b.soft("*metal", 0x9aa2a4, 0, 0, 0, 0.13, 0.05, 0.11, 0.012).cyl("*metal", 0x8a9294, 0, 0.045, 0, 0.07, 0.05, 14).cyl("*metal", BRASS, 0, 0.093, 0, 0.074, 0.014, 14).cyl("*plain", 0xe8c878, 0, 0.105, 0, 0.05, 0.075, 14).cyl("*metal", STEEL, 0, 0.18, 0, 0.054, 0.012, 14);
  b.rod("*metal", BRASS, 0.06, 0.07, 0, 0.17, 0.09, 0.02, 0.014, 7).rod("*metal", BRASS, -0.06, 0.07, 0, -0.17, 0.05, -0.02, 0.014, 7).cyl("*metal", STEEL, 0.17, 0.076, 0.02, 0.022, 0.03, 6, 0.022, 0, 0, E).cyl("*metal", STEEL, -0.185, 0.036, -0.02, 0.022, 0.03, 6, 0.022, 0, 0, E);
  b.box("*metal", 0x5d6568, 0, 0.02, 0.11, 0.035, 0.018, 0.14, 0.2);
}
// Wide and low, with five spokes. It turns around x.
export function wheel(b, { w = 0.27, low = false } = {}) {
  const R = 0.345, h = w / 2;
  b.lathe("plain", RUBBER, [[0.225, -h * 0.9], [0.29, -h], [0.33, -h * 0.9], [R, -h * 0.7], [R, h * 0.7], [0.33, h * 0.9], [0.29, h], [0.225, h * 0.9]], 0, 0, 0, low ? 16 : 26, 0, 0, E);
  for (const s of [-1, 1]) b.ring("plain", 0xe8e2d2, s * h * 0.985, 0, 0, 0.277, 0.006, 0, 0, E, low ? 16 : 26, 3);
  b.lathe("*metal", STEEL, [[0.23, -h * 0.92], [0.236, -h * 0.94], [0.214, -h * 0.8], [0.2, 0], [0.214, h * 0.8], [0.236, h * 0.94], [0.23, h * 0.92]], 0, 0, 0, low ? 14 : 22, 0, 0, E);
  for (const s of [-1, 1]) {
    b.cyl("*metal", 0x202326, s * h * 0.35, -0.01, 0, 0.2, 0.02, 16, 0.2, 0, 0, E);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * P * 2; b.bar("*metal", 0xc8cecf, s * h * 0.62, 0, 0, s * h * 0.66, cos(a) * 0.2, sin(a) * 0.2, 0.07, 0.03); }
    b.cyl("*metal", 0xd8dede, s * h * 0.6, -0.02, 0, 0.045, 0.05, 10, 0.045, 0, 0, E);
  }
}
// Blue paper with white lines, rolled up at one end. part: which piece of the engine is on it.
export function sheet(b, part = 1) {
  const c = 0x2b5f8f, line = 0xdcebf5;
  b.box("*plain", c, 0, 0, 0, 0.5, 0.006, 0.36).cyl("*plain", 0x3a75a8, 0.26, 0.026, -0.18, 0.028, 0.36, 12, 0.028, E).box("plain", 0xb8342a, 0.26, 0.045, 0.02, 0.06, 0.016, 0.03);
  for (const z of [-0.16, 0.16]) b.box("plain", line, -0.01, 0.006, z, 0.44, 0.002, 0.006);
  for (const x of [-0.225, 0.205]) b.box("plain", line, x, 0.006, 0, 0.006, 0.002, 0.32);
  if (part === 1) { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.box("plain", line, -0.1 + i * 0.06, 0.006, s * 0.065, 0.04, 0.002, 0.07, 0, s * 0.2); b.box("plain", line, 0, 0.006, 0, 0.3, 0.002, 0.012); }
  if (part === 2) { for (let i = 0; i < 5; i++) b.box("plain", line, -0.14 + i * 0.07, 0.006, 0, 0.012, 0.002, 0.2); for (const z of [-0.08, 0, 0.08]) b.box("plain", line, 0, 0.006, z, 0.34, 0.002, 0.012); }
  if (part === 3) { b.ring("plain", line, -0.03, 0.007, 0, 0.09, 0.004, 0, 0, 0, 22, 3).ring("plain", line, -0.03, 0.007, 0, 0.04, 0.004, 0, 0, 0, 16, 3); for (let i = 0; i < 6; i++) { const a = (i / 6) * P * 2; b.bar("plain", line, -0.03 + cos(a) * 0.04, 0.008, sin(a) * 0.04, -0.03 + cos(a + 0.5) * 0.09, 0.008, sin(a + 0.5) * 0.09, 0.008, 0.002); } }
}

// ---------- where they lie ----------
// size: the ground they take. around: what stands there all the time, part: what is gone once he has it.
const pallet = (b, w = 1.1, d = 0.9) => { for (const z of [-0.4, 0, 0.4]) b.box("wood", 0x9a7a50, 0, 0, z * d, w, 0.07, 0.09); for (let i = 0; i < 5; i++) b.box("wood", i % 2 ? WOOD : 0xc09a6a, -w / 2 + ((i + 0.5) * w) / 5, 0.07, 0, w / 5 - 0.03, 0.035, d, 0, (rand() - 0.5) * 0.03); };
const oil = (b, x, z, r) => b.mark?.("oil", 0xffffff, x, z, r, r, 1, 0.7);
export const STANDS = {
  // On a pallet, a tarpaulin thrown back behind it, a chain still around it.
  v8: {
    size: [1.1, 1], around(b) { pallet(b); oil(b, 0.2, 0.2, 1.1); b.soft("fabric", 0x6f7f5a, -0.1, 0.1, -0.46, 0.9, 0.12, 0.2, 0.05, 0, 0.1).soft("fabric", 0x7d8d66, 0.42, 0.1, -0.3, 0.24, 0.07, 0.4, 0.03, 0, 0.5); },
    part(b) { b.frame(0, 0.12, 0.04, 0, 0.35, 0.03, () => v8(b, { dirt: 1 })); for (const x of [-0.12, 0.12]) b.ring("*metal", 0x4a5054, x, 0.75, 0.05, 0.035, 0.008, 0, 0.4, 0, 8, 4); },
  },
  // Beside an old pickup with an open bonnet: somebody has taken it out already.
  radiator: {
    size: [0.9, 0.5], around(b) { oil(b, 0.1, 0.1, 0.8); b.cyl("*metal", 0x6a7a84, 0.52, 0, 0.1, 0.12, 0.2, 10, 0.15).box("wood", 0xa88a5c, -0.1, 0, -0.14, 0.7, 0.08, 0.12, 0, 0.05); },
    part(b) { b.frame(-0.05, 0.02, 0.08, -0.3, 0.1, 0, () => radiator(b, { dirt: 1 })); },
  },
  // On two blocks before the bench of the workshop.
  gearbox: {
    size: [0.7, 0.95], around(b) { for (const z of [-0.26, 0.2]) b.box("wood", 0xc09a6a, 0, 0, z, 0.5, 0.12, 0.13, 0, z * 0.3); oil(b, 0, 0.1, 0.9); b.soft("fabric", 0x9a5a3a, 0.4, 0, 0.4, 0.3, 0.04, 0.22, 0.02, 0, 0.7); },
    part(b) { b.frame(0, 0.1, 0.02, 0.02, 0.12, 0, () => gearbox(b, { dirt: 1 })); },
  },
  // On a wooden box beside the ambulance it has been taken out of.
  pump: {
    size: [0.6, 0.6], around(b) { b.box("wood", 0xb89468, 0, 0, 0, 0.52, 0.36, 0.46).box("wood", 0x9a7a50, 0, 0.36, 0, 0.56, 0.03, 0.5).soft("fabric", 0xd8dcd6, 0.02, 0.39, 0, 0.4, 0.025, 0.34, 0.01, 0, 0.3); },
    part(b) { b.frame(0, 0.415, 0, 0, 0.5, 0, () => pump(b), 1.5); },
  },
  // Two lie on each other, one stands against them, one has rolled a little further.
  bigwheel: {
    size: [1.3, 1.1], around(b) { oil(b, 0.2, 0.3, 1.2); b.rod("*metal", 0x9a4334, 0.55, 0.03, -0.5, 0.1, 0.03, -0.62, 0.02, 6).rod("*metal", 0x9a4334, 0.33, 0.03, -0.75, 0.32, 0.03, -0.38, 0.018, 6); },
    part(b) {
      b.frame(-0.12, 0.14, -0.06, 0, 0, E, () => wheel(b, { low: true })).frame(-0.09, 0.42, -0.03, 0, 0.4, E, () => wheel(b, { low: true }));
      b.frame(0.42, 0.33, 0.2, 0, -0.5, -0.3, () => wheel(b, { low: true })).frame(-0.5, 0.14, 0.62, 0, 0, E, () => wheel(b, { low: true }));
    },
  },
};
// In a cupboard, on a shelf or in the boot they have to be small.
export const small = {
  v8: (b) => b.frame(0, 0, 0, 0, 0.4, 0, () => v8(b), 0.5),
  radiator: (b) => b.frame(0, 0.02, 0, -0.2, 0.2, 0, () => radiator(b), 0.55),
  gearbox: (b) => b.frame(0, 0, 0, 0, 0.7, 0, () => gearbox(b), 0.5),
  pump: (b) => b.frame(0, 0, 0, 0, 0.5, 0, () => pump(b), 1),
  bigwheel: (b, n = 1) => { for (let i = 0; i < Math.min(3, n); i++) b.frame((i % 2) * 0.02, 0.06 + i * 0.12, 0, 0, 0, E, () => wheel(b, { low: true }), 0.42); },
  plan: (b) => b.frame(0, 0, 0, 0, 0.4, 0, () => sheet(b, 1), 0.7), plan2: (b) => b.frame(0, 0, 0, 0, 0.4, 0, () => sheet(b, 2), 0.7), plan3: (b) => b.frame(0, 0, 0, 0, 0.4, 0, () => sheet(b, 3), 0.7),
};
// The same as icons: [drawing, how it is turned].
const flat = (n) => [(b) => b.frame(0, 0, 0, 0.75, 0, 0, () => sheet(b, n)), 0.2];
export const ICONS = {
  v8: [(b) => v8(b), 0.75], radiator: [(b) => radiator(b), 0.45], gearbox: [(b) => gearbox(b), 1.1], pump: [(b) => pump(b), 0.5], bigwheel: [(b) => wheel(b), 0.65], plan: flat(1), plan2: flat(2), plan3: flat(3),
};
