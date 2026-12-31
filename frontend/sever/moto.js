// Pictures of the motorcycle: an old heavy one with two cylinders that stick out to both sides. Its four parts, the canister
// and the big spanner belong to it. All of it is drawn with a Batch, as everything in the big places is, and models.js takes
// the same drawings for the yard and for the icons. The nose looks along +z, a wheel turns around x.
import { rand } from "./dice.js";
import * as big from "./gromparts.js";

const P = Math.PI, E = P / 2, { sin, cos } = Math;
export const OLIVE = 0x6c7743, RED = 0x9a4334;
const RUBBER = 0x1c1d1f, STEEL = 0xb4bcbe, IRON = 0x7d8486, BLACK = 0x2c2e30, LEATHER = 0x4a3122, RUST = 0x8a5234, CREAM = 0xe6dab2, CANVAS = 0x9a946c, STRAP = 0x4e3826;
const sides = (fn) => { fn(-1); fn(1); };
// A row of tubes from point to point.
const pipe = (b, m, hex, r, ...pts) => { for (let i = 1; i < pts.length; i++) b.rod(m, hex, ...pts[i - 1], ...pts[i], r, 5); };

// ---------- its parts ----------
// knobs: the coarse tread, only for somebody who looks at it closely.
export function wheel(b, { knobs = false } = {}) {
  const R = 0.265, r = 0.072;
  b.ring("plain", RUBBER, 0, 0, 0, R, r, 0, 0, E, knobs ? 22 : 18, 6).ring("*metal", 0xc6cccc, 0, 0, 0, R - 0.066, 0.021, 0, 0, E, 16, 4);
  b.cyl("*metal", IRON, 0, -0.075, 0, 0.078, 0.15, 12, 0.078, 0, 0, E).cyl("*metal", STEEL, 0, -0.1, 0, 0.026, 0.2, 8, 0.026, 0, 0, E);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * 2 * P, q = a + (i % 2 ? 0.3 : -0.3); b.rod("*metal", 0xd4dada, i % 2 ? 0.05 : -0.05, sin(a) * 0.07, cos(a) * 0.07, 0, sin(q) * (R - 0.07), cos(q) * (R - 0.07), 0.006, 3); }
  if (knobs) for (let i = 0; i < 26; i++) { const a = (i / 26) * 2 * P; for (const s of [-1, 1]) { const c = a + s * 0.06; b.frame(s * 0.034, sin(c) * (R + r - 0.006), cos(c) * (R + r - 0.006), -c + E, 0, 0, () => b.box("plain", 0x2a2b2e, 0, -0.012, 0, 0.056, 0.024, 0.05)); } }
}
// Standing on its lower edge. It is dented where it hit the ground: a fold on one side, bare metal along it.
export function tank(b, hex = OLIVE, { dent = false } = {}) {
  const N = 12, ring = ([z, w, y0, y1]) => Array.from({ length: N }, (_, i) => { const a = -1.32 + (i / (N - 1)) * (P + 2.64), c = cos(a), s = sin(a); return [Math.sign(c) * Math.abs(c) ** 0.72 * w, (y0 + y1) / 2 + Math.sign(s) * Math.abs(s) ** 0.8 * ((y1 - y0) / 2), z]; });
  b.loft("*plain", hex, [[-0.32, 0.055, 0.03, 0.1], [-0.27, 0.09, 0.01, 0.15], [-0.12, 0.135, 0, 0.215], [0.06, 0.168, 0, 0.255], [0.2, 0.16, 0, 0.245], [0.29, 0.11, 0.02, 0.2], [0.325, 0.05, 0.06, 0.14]].map(ring), { crease: 0.5 });
  // Rubber for his knees, a pale stripe over the back, the cap.
  sides((s) => { b.soft("plain", 0x26241f, s * 0.143, 0.05, -0.03, 0.03, 0.12, 0.24, 0.012, 0, s * 0.18); b.bar("*plain", CREAM, s * 0.106, 0.208, -0.1, s * 0.13, 0.236, 0.2, 0.014, 0.012); });
  b.cyl("*metal", STEEL, 0, 0.246, 0.07, 0.047, 0.03, 14, 0.043).cyl("*metal", IRON, 0, 0.276, 0.07, 0.02, 0.014, 8);
  if (dent) b.soft("*metal", 0xc0c0b4, 0.158, 0.1, 0.12, 0.02, 0.07, 0.12, 0.009, 0, -0.1, 0.3).soft("metal", RUST, 0.128, 0.19, 0.2, 0.05, 0.03, 0.08, 0.01, 0, 0, -0.7);
}
// The case in the middle, a cylinder with its ribs to each side. y 0 is the bottom of the case.
export function block(b) {
  b.soft("*metal", 0x8c9294, 0, 0, 0, 0.27, 0.3, 0.4, 0.05).soft("*metal", IRON, 0, 0.27, -0.03, 0.18, 0.09, 0.26, 0.03).cyl("*metal", 0xa4abad, 0, 0.02, 0.215, 0.105, 0.06, 16, 0.09, E).cyl("*metal", IRON, 0, 0.095, 0.245, 0.04, 0.04, 8, 0.04, E);
  sides((s) => {
    b.cyl("*metal", 0x777d7f, s * 0.22, 0.09, 0.03, 0.074, 0.24, 12, 0.074, 0, 0, E);
    for (let i = 0; i < 5; i++) b.cyl("*metal", i % 2 ? 0xa2a9ab : 0xb6bdbf, s * (0.165 + i * 0.036), 0.202, 0.03, 0.112 - i * 0.004, 0.014, 11, 0.112 - i * 0.004, 0, 0, E);
    b.soft("*metal", 0xc2c8c8, s * 0.375, 0.105, 0.03, 0.08, 0.2, 0.21, 0.035).rod("*metal", 0xe8e4d8, s * 0.36, 0.24, 0.1, s * 0.36, 0.3, 0.16, 0.014, 6);
    // Air in behind, and the stump of the exhaust in front.
    b.rod("*metal", IRON, s * 0.27, 0.27, -0.03, s * 0.12, 0.33, -0.15, 0.028, 8).rod("*metal", 0xa88a68, s * 0.27, 0.16, 0.1, s * 0.26, 0.05, 0.18, 0.026, 8);
  });
}
// Two loops of tube, the fork in front, the guard over the rear wheel. The hubs stand at y 0.335, z 0.75 and -0.68.
export const HEAD = [0, 0.86, 0.44], FORE = 0.75, REAR = -0.68, HUB = 0.335;
const FRONT = FORE;
export function frame(b, hex = BLACK, { fork = true, guard = hex } = {}) {
  const m = "*plain";
  sides((s) => pipe(b, m, hex, 0.021, HEAD, [s * 0.11, 0.24, 0.31], [s * 0.11, 0.21, -0.26], [s * 0.115, 0.45, -0.42], [s * 0.115, 0.69, -0.5], [s * 0.07, 0.76, -0.12], HEAD));
  sides((s) => { pipe(b, m, hex, 0.018, [s * 0.115, 0.45, -0.42], [s * 0.115, HUB, REAR]); b.rod(m, hex, s * 0.115, 0.69, -0.5, s * 0.12, 0.7, -0.92, 0.016, 6).rod("*metal", STEEL, s * 0.128, HUB + 0.02, REAR, s * 0.128, 0.67, REAR + 0.1, 0.017, 7).ring("*metal", 0xc8cece, s * 0.128, 0.5, REAR + 0.05, 0.026, 0.008, -0.3, 0, 0, 8, 4); });
  b.cyl(m, hex, 0, 0.8, 0.45, 0.034, 0.17, 10, 0.034, -0.45).rod(m, hex, 0, 0.72, 0.4, 0, 0.76, -0.12, 0.024, 7);
  if (fork) forked(b, hex);
  if (guard) arc(b, guard, REAR, 0.37, 0.05, 2.45, 0.17);
}
function forked(b, hex) {
  sides((s) => { b.rod("*metal", STEEL, s * 0.098, 0.96, 0.42, s * 0.098, 0.6, 0.6, 0.019, 8).rod("*plain", hex, s * 0.098, 0.62, 0.59, s * 0.098, HUB, FRONT, 0.03, 8); });
  b.box("*metal", IRON, 0, 0.93, 0.42, 0.25, 0.03, 0.08, -0.45).box("*metal", IRON, 0, 0.7, 0.54, 0.25, 0.03, 0.07, -0.45);
}
// A guard over a wheel: from one angle to the other, 0 looks forward.
function arc(b, hex, z, r, from, to, w) {
  const n = 9, at = (i) => from + ((to - from) * i) / n;
  for (let i = 0; i < n; i++) { const a = at(i), c = at(i + 1), y = [sin(a) * r + HUB, sin(c) * r + HUB], q = [cos(a) * r + z, cos(c) * r + z]; b.bar("*plain", hex, 0, y[0], q[0], 0, y[1], q[1], w, 0.016); }
}
// ---------- the whole of it ----------
// What is missing is not there: engine, tank, wheels [front, rear]. load: the box and the bags. seat: 0 for a bare frame.
// only: "bar", everything that turns with the handlebar, or "body", all the rest, for somebody who rides it, see mounts.js.
export function motorcycle(b, { hex = OLIVE, engine = true, fuel = true, front = true, rear = true, load = true, lamp = true, bent = 0, dirt = 0, only = "" } = {}) {
  const iron = dirt ? 0x3c3430 : BLACK;
  if (only !== "bar") frame(b, iron, { guard: hex, fork: !only });
  if (rear) b.frame(0, HUB, REAR, 0, 0, 0, () => wheel(b));
  // Everything that turns with the handlebar.
  if (only !== "body") b.frame(...HEAD, 0, bent, 0, () => b.frame(-HEAD[0], -HEAD[1], -HEAD[2], 0, 0, 0, () => {
    if (only) forked(b, iron);
    if (front) b.frame(0, HUB, FRONT, 0, 0, 0, () => wheel(b));
    arc(b, hex, FRONT, 0.365, 0.35, 2.5, 0.16);
    pipe(b, "*metal", STEEL, 0.016, [-0.37, 1.06, 0.2], [-0.24, 1.08, 0.33], [-0.08, 1, 0.42], [0.08, 1, 0.42], [0.24, 1.08, 0.33], [0.37, 1.06, 0.2]);
    sides((s) => b.rod("plain", 0x26241f, s * 0.385, 1.056, 0.185, s * 0.27, 1.076, 0.3, 0.026, 8).rod("*metal", STEEL, s * 0.25, 1.075, 0.35, s * 0.36, 1.05, 0.26, 0.008, 5));
    // A round mirror on one side only.
    b.rod("*metal", STEEL, -0.27, 1.08, 0.31, -0.33, 1.24, 0.3, 0.008, 5).cyl("*metal", 0xd8e4e8, -0.33, 1.22, 0.3, 0.05, 0.02, 12, 0.05, E);
    if (lamp) b.lathe("*plain", hex, [[0, 0], [0.07, 0.02], [0.108, 0.09], [0.112, 0.16], [0, 0.16]], 0, 0.88, 0.5, 14, E).cyl("*plain", 0xfff2c4, 0, 0.785, 0.665, 0.1, 0.02, 14, 0.1, E).ring("*metal", 0xd8dede, 0, 0.88, 0.668, 0.104, 0.011, E, 0, 0, 14, 5);
  }));
  if (only === "bar") return;
  if (engine) b.frame(0, 0.2, 0.02, 0, 0, 0, () => block(b));
  if (fuel) b.frame(0, 0.745, 0.13, 0.04, 0, 0, () => tank(b, hex, { dent: dirt > 0 }));
  // The saddle on its springs.
  b.loft("plain", LEATHER, [[-0.56, 0.1, 0.8, 0.86], [-0.5, 0.155, 0.78, 0.9], [-0.34, 0.15, 0.78, 0.885], [-0.2, 0.085, 0.79, 0.88], [-0.15, 0.05, 0.8, 0.86]].map(([z, w, y0, y1]) => [[w * 0.8, y0, z], [w, (y0 + y1) / 2, z], [w * 0.7, y1, z], [-w * 0.7, y1, z], [-w, (y0 + y1) / 2, z], [-w * 0.8, y0, z]]), { crease: 0.4 });
  sides((s) => b.cyl("*metal", STEEL, s * 0.08, 0.7, -0.48, 0.022, 0.09, 7));
  // Down to the back on both sides, ending in a fat pot.
  if (engine || dirt) sides((s) => { pipe(b, "*metal", 0xa88a68, 0.024, [s * 0.26, 0.26, 0.2], [s * 0.19, 0.16, 0.08], [s * 0.18, 0.17, -0.35]); b.rod("*metal", 0xb4b8b4, s * 0.18, 0.17, -0.33, s * 0.2, 0.24, -1, 0.044, 9, 0.036); });
  if (load) {
    // A box of boards with a lid on the rack, a bag of canvas on each side: as much as a man can carry, twice.
    b.box("wood", 0xb08a5c, 0, 0.74, -0.86, 0.56, 0.3, 0.46).box("wood", 0xc8a070, 0, 1.04, -0.86, 0.6, 0.035, 0.5).box("*metal", BLACK, 0, 0.73, -0.86, 0.5, 0.02, 0.6);
    for (const z of [-0.98, -0.74]) b.box("plain", STRAP, 0, 0.735, z, 0.575, 0.345, 0.035);
    b.soft("fabric", CANVAS, 0, 1.075, -0.86, 0.5, 0.11, 0.17, 0.05, 0, 0.06).ring("plain", STRAP, -0.14, 1.13, -0.86, 0.076, 0.012, 0, 0, E, 10, 4).ring("plain", STRAP, 0.14, 1.13, -0.86, 0.076, 0.012, 0, 0, E, 10, 4);
    sides((s) => { b.soft("fabric", 0x8a8a60, s * 0.31, 0.36, -0.74, 0.19, 0.34, 0.46, 0.05).soft("fabric", CANVAS, s * 0.325, 0.55, -0.74, 0.21, 0.17, 0.48, 0.05); for (const z of [-0.86, -0.62]) b.box("plain", STRAP, s * 0.425, 0.42, z, 0.02, 0.22, 0.035).box("*metal", 0xc8b070, s * 0.438, 0.5, z, 0.012, 0.035, 0.045); });
  }
  if (!load) b.box("*metal", BLACK, 0, 0.73, -0.86, 0.3, 0.018, 0.4);
  // The lamp at the rear, the kick starter, the rests for his feet.
  b.cyl("*plain", 0xb82c20, 0, 0.6, -1.045, 0.035, 0.03, 9, 0.03, -E).rod("*metal", STEEL, 0.12, 0.32, -0.16, 0.24, 0.5, -0.24, 0.011, 5).rod("*metal", IRON, -0.24, 0.24, -0.14, 0.24, 0.24, -0.14, 0.015, 6);
}
// It stands on its side stand, a little askew.
export const parked = (b, o) => b.frame(0, 0, 0, 0, 0, 0.055, () => { motorcycle(b, o); b.rod("*metal", IRON, -0.12, 0.24, -0.02, -0.3, 0.016, -0.06, 0.014, 5); });
// What is left of one that hit something: it lies on its side, the front wheel is gone, the handlebar bent.
export function wrecked(b, { got = false } = {}) {
  b.frame(0.1, 0.3, 0, 0.05, 0, 1.42, () => b.frame(-0.42, -0.42, 0, 0, 0, 0, () => motorcycle(b, { fuel: !got, front: false, load: false, bent: 0.7, dirt: 1 })));
  b.frame(-0.75, 0.09, 1.15, 0, 0.4, E - 0.1, () => wheel(b));
}

// ---------- small things ----------
export function canister(b, hex = 0xa8382a) {
  b.soft("*metal", hex, 0, 0, 0, 0.34, 0.42, 0.17, 0.04);
  for (const s of [-1, 1]) b.bar("*metal", hex, -0.12, 0.07, s * 0.089, 0.12, 0.35, s * 0.089, 0.024).bar("*metal", hex, 0.12, 0.07, s * 0.089, -0.12, 0.35, s * 0.089, 0.024);
  for (const z of [-0.045, 0, 0.045]) b.rod("*metal", hex, -0.13, 0.475, z, 0.03, 0.475, z, 0.011, 5);
  b.box("*metal", hex, -0.13, 0.41, 0, 0.018, 0.07, 0.11).box("*metal", hex, 0.03, 0.41, 0, 0.018, 0.07, 0.11).cyl("*metal", 0x34383a, 0.115, 0.41, 0, 0.034, 0.055, 9).cyl("*metal", CREAM, 0.115, 0.465, 0, 0.036, 0.016, 9);
}
// The handle points up, like that of everything he holds: below his hand, above the jaws.
export function spanner(b) {
  b.frame(0, 0, 0, 0, 0, 0, () => iron(b), 1);
}
function iron(b) {
  const c = 0xa8b2b6, d = 0x7f8a8e;
  b.box("*metal", d, 0, -0.14, 0, 0.034, 0.6, 0.062).box("*metal", c, 0, -0.14, 0.03, 0.044, 0.6, 0.012).box("*metal", c, 0, -0.14, -0.03, 0.044, 0.6, 0.012).ring("*metal", c, 0, -0.15, 0, 0.032, 0.014, 0, 0, E, 12, 5);
  b.box("*plain", 0xb8402c, 0, -0.06, 0, 0.05, 0.2, 0.076);
  // The head, the fixed jaw and the one that is turned with a wheel.
  b.soft("*metal", c, 0, 0.44, -0.012, 0.07, 0.15, 0.17, 0.02).soft("*metal", c, 0, 0.55, -0.075, 0.066, 0.2, 0.075, 0.016, -0.16).soft("*metal", 0xc6ced0, 0, 0.53, 0.072, 0.056, 0.15, 0.06, 0.014, 0.1).cyl("*metal", 0xd8b86a, 0, 0.475, 0.055, 0.026, 0.05, 10);
}

// ---------- where they lie ----------
// The things as they are found: what stands around them all the time, and the part itself, which is gone once he has it.
// Everything is drawn in its real size, in the measures of the place.
export const STANDS = {
  // On two sawn blocks, a rag thrown over it.
  frame: {
    size: [1.1, 1.9], around(b) { for (const [z, t] of [[-0.42, 0.1], [0.34, -0.06]]) b.box("wood", 0xc09a6a, 0, 0, z, 0.62, 0.2, 0.17, 0, t); b.mark("oil", 0xffffff, 0.3, -0.2, 0.9, 0.9, 1, 0.7); b.soft("fabric", 0x9a5a3a, 0.62, 0, 0.66, 0.34, 0.05, 0.26, 0.02, 0, 0.5); },
    part(b) { b.frame(0, 0, 0, 0, 0, 0, () => frame(b, 0x5a4a34, { guard: OLIVE })); b.soft("fabric", 0xa89a78, 0, 0.72, -0.5, 0.36, 0.05, 0.4, 0.02, 0.06, 0.2); },
  },
  // One lies on the ground, the other one leans on it.
  tyre: {
    size: [0.9, 0.9], around(b) { b.box("wood", 0xb89468, 0, 0, 0, 0.9, 0.06, 0.8, 0, 0.1).mark("oil", 0xffffff, 0.1, 0.3, 0.8, 0.8, 2, 0.6); },
    part(b, n = 2) { b.frame(0, 0.145, 0.06, 0, 0, E, () => wheel(b, { knobs: true })); if (n > 1) b.frame(-0.18, 0.42, -0.2, 0.2, 0.7, 0.62, () => wheel(b, { knobs: true })); },
  },
  // The old one in the garage behind the blue gate: he leaves it there without its heart.
  block: {
    size: [0.85, 2.1], around(b) { parked(b, { hex: RED, engine: false, load: false, dirt: 1 }); for (const [x, z] of [[0.52, 0.42], [-0.6, -0.3]]) b.cyl("*metal", 0x8a6a3a, x, 0, z, 0.11, 0.05, 10, 0.12); },
    part(b) { b.frame(0, 0.2, 0.02, 0, 0, 0.055, () => block(b)); },
  },
  // And those of the car.
  ...big.STANDS,
};
// In a cupboard or on a shelf they have to be small.
export const small = {
  ...big.small,
  frame: (b) => b.frame(0, 0, 0, 0, 1.25, 0, () => b.frame(0, -0.2, 0, 0, 0, 0, () => frame(b, 0x5a4a34, { guard: OLIVE })), 0.26),
  gastank: (b) => b.frame(0, 0, 0, 0, 1.1, 0, () => tank(b, OLIVE, { dent: true }), 0.55),
  tyre: (b, n = 1) => { b.frame(0, 0.06, 0, 0, 0, E, () => wheel(b), 0.45); if (n > 1) b.frame(-0.03, 0.1, 0.02, 0, 0, E, () => wheel(b), 0.45); },
  block: (b) => b.frame(0, 0, 0, 0, 0.3, 0, () => block(b), 0.42),
  fuel: (b, n = 1) => { for (let i = 0; i < Math.min(2, n); i++) b.frame((i - (Math.min(2, n) - 1) / 2) * 0.12, 0, i * 0.03, 0, 1.2 + (rand() - 0.5) * 0.3, 0, () => canister(b, i ? 0x5f7050 : 0xa8382a), 0.62); },
};
// The same as icons: [drawing, how it is turned]. The nose points to the right.
export const ICONS = {
  frame: [(b) => frame(b, 0x5a4a34, { guard: OLIVE }), 1.2], gastank: [(b) => tank(b, OLIVE, { dent: true }), 0.75], tyre: [(b) => wheel(b, { knobs: true }), 0.75], block: [(b) => block(b), 0.15],
  fuel: [(b) => canister(b), -0.25], wrench: [(b) => spanner(b), 0], moto: [(b) => motorcycle(b), 1.05],
  ...big.ICONS,
};
