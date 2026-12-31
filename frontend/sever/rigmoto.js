// The motorcycle as it stands before him: its own things from moto.js, each of them alone, where it belongs and with what holds it.
// The bars of steel become what one bends out of them: handlebar, exhaust, the guard in front with its lamp, the rack with his box.
// The nose looks along +z, y 0 is the ground. In the yard it is the same drawing with coarser wheels.
import { FORE, HEAD, HUB, OLIVE, REAR, block, frame, tank, wheel } from "./moto.js";
import { box } from "./models.js";
import { rev } from "./fogsound.js";

const P = Math.PI, E = P / 2, { sin, cos } = Math;
const BLACK = 0x3a3d41, STEEL = 0xc4cccf, IRON = 0x868f93, LEATHER = 0x6a4028, CREAM = 0xe6dab2, CANVAS = 0xb0aa7c, STRAP = 0x4e3826, RUST = 0x8a5234, BLUE = 0x2f7cc4;
const sides = (fn) => { fn(-1); fn(1); };
const pipe = (b, m, hex, r, n, ...pts) => { for (let i = 1; i < pts.length; i++) { b.rod(m, hex, ...pts[i - 1], ...pts[i], r, n); if (i > 1) b.ball(m, hex, ...pts[i - 1], r * 1.02, r * 1.02, r * 1.02, n, 5); } };
// A guard over a wheel, from one angle to the other, 0 looks forward: a sheet with turned down edges and a pale stripe.
function guard(b, z, r, from, to, w, hex) {
  const n = 14, ring = (i) => { const a = from + ((to - from) * i) / n, y = (q) => sin(a) * q + HUB, d = (q) => cos(a) * q + z; return [[-w / 2, y(r - 0.03), d(r - 0.03)], [-w * 0.42, y(r), d(r)], [w * 0.42, y(r), d(r)], [w / 2, y(r - 0.03), d(r - 0.03)], [w * 0.4, y(r - 0.012), d(r - 0.012)], [-w * 0.4, y(r - 0.012), d(r - 0.012)]]; };
  b.loft("*plain", hex, Array.from({ length: n + 1 }, (_, i) => ring(to > from ? i : n - i)).reverse(), { crease: 0.4 });
  for (let i = 0; i < n; i++) { const a = from + ((to - from) * i) / n, c = from + ((to - from) * (i + 1)) / n; b.bar("*plain", CREAM, 0, sin(a) * (r + 0.004) + HUB, cos(a) * (r + 0.004) + z, 0, sin(c) * (r + 0.004) + HUB, cos(c) * (r + 0.004) + z, 0.018, 0.006); }
}

// ---------- the pieces ----------
// The frame with the fork, the guard over the rear wheel, his saddle on its springs, the rests for his feet.
function chassis(b) {
  frame(b, BLACK, { guard: 0 });
  guard(b, REAR, 0.375, 0.05, 2.5, 0.17, OLIVE);
  for (const [a, c] of [[[0.11, 0.36, 0.33], [0.112, 0.43, 0.345]], [[-0.115, 0.52, -0.44], [-0.115, 0.6, -0.468]], [[0.115, 0.215, -0.08], [0.115, 0.214, 0.02]]]) b.rod("metal", RUST, ...a, ...c, 0.0222, 7);
  b.loft("*plain", LEATHER, [[-0.56, 0.1, 0.8, 0.86], [-0.5, 0.155, 0.78, 0.9], [-0.34, 0.15, 0.78, 0.885], [-0.2, 0.085, 0.79, 0.88], [-0.15, 0.05, 0.8, 0.86]].map(([z, w, y0, y1]) => Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 2 * P, c = cos(a), n = sin(a); return [Math.sign(c) * Math.abs(c) ** 0.75 * w, (y0 + y1) / 2 + n * ((y1 - y0) / 2), z]; })), { crease: 0.2 });
  sides((s) => { for (let i = 0; i < 5; i++) b.ring("*metal", STEEL, s * 0.08, 0.708 + i * 0.017, -0.48, 0.022, 0.0055, 0.1, 0, 0, 12, 5); b.ball("*metal", 0xd08a50, s * 0.06, 0.895, -0.535, 0.009, 0.006, 0.009, 7, 4); });
  b.cyl("*metal", STEEL, 0, 0.588, -1.045, 0.043, 0.024, 14, 0.043, -E).cyl("*plain", 0xd03424, 0, 0.6, -1.062, 0.035, 0.03, 14, 0.028, -E);
  b.rod("*metal", IRON, -0.25, 0.235, -0.14, 0.25, 0.235, -0.14, 0.012, 8); sides((s) => b.rod("plain", 0x26241f, s * 0.17, 0.235, -0.14, s * 0.26, 0.235, -0.14, 0.021, 10));
  // Where the axles will sit, and the head with a small shield.
  sides((s) => { b.box("*metal", IRON, s * 0.115, HUB - 0.03, REAR, 0.014, 0.06, 0.075).box("*metal", IRON, s * 0.098, HUB - 0.03, FORE, 0.05, 0.05, 0.05); });
  b.cyl("*metal", 0xe0ac3c, 0, 0.85, 0.485, 0.026, 0.01, 12, 0.026, E - 0.45);
}
function handlebar(b) {
  pipe(b, "*metal", STEEL, 0.015, 10, [-0.37, 1.06, 0.2], [-0.24, 1.08, 0.33], [-0.08, 1, 0.42], [0.08, 1, 0.42], [0.24, 1.08, 0.33], [0.37, 1.06, 0.2]);
  sides((s) => {
    b.rod("plain", 0x26241f, s * 0.392, 1.055, 0.178, s * 0.27, 1.076, 0.3, 0.0245, 12).rod("plain", 0x151412, s * 0.272, 1.076, 0.298, s * 0.262, 1.077, 0.308, 0.031, 12);
    for (let i = 0; i < 5; i++) { const u = i / 5; b.rod("plain", 0x3a3732, s * (0.378 - u * 0.09), 1.058 + u * 0.0155, 0.192 + u * 0.09, s * (0.37 - u * 0.09), 1.0595 + u * 0.0155, 0.2 + u * 0.09, 0.0262, 12); }
    b.rod("*metal", STEEL, s * 0.24, 1.072, 0.356, s * 0.375, 1.046, 0.25, 0.0065, 7).ball("*metal", STEEL, s * 0.375, 1.046, 0.25, 0.009, 0.009, 0.009, 7, 5).cyl("*metal", IRON, s * 0.075, 0.955, 0.42, 0.02, 0.06, 10, 0.02, -0.45);
  });
  // A round mirror on one side only, wires down to the engine.
  b.rod("*metal", STEEL, -0.27, 1.08, 0.31, -0.33, 1.235, 0.3, 0.0065, 7).cyl("*metal", 0x2c2e30, -0.33, 1.205, 0.292, 0.054, 0.02, 18, 0.05, E).cyl("*metal", 0xe8f2f6, -0.33, 1.21, 0.281, 0.047, 0.004, 18, 0.047, E);
  pipe(b, "plain", 0x17181a, 0.0055, 5, [-0.25, 1.07, 0.35], [-0.2, 1.02, 0.47], [-0.09, 0.92, 0.49], [-0.06, 0.78, 0.4]); pipe(b, "plain", 0x17181a, 0.0055, 5, [0.25, 1.07, 0.35], [0.19, 1, 0.48], [0.08, 0.9, 0.49], [0.06, 0.76, 0.38]);
}
// Down from the cylinders to the back on both sides, ending in a fat pot.
function exhaust(b) {
  sides((s) => {
    pipe(b, "*metal", 0xb08a62, 0.0235, 11, [s * 0.262, 0.262, 0.2], [s * 0.235, 0.2, 0.18], [s * 0.19, 0.165, 0.08], [s * 0.18, 0.168, -0.35]);
    b.lathe("*metal", 0xa4adb1, [[0.026, 0], [0.047, 0.07], [0.05, 0.12], [0.044, 0.6], [0.03, 0.68], [0.02, 0.68], [0.018, 0.6]], s * 0.18, 0.168, -0.33, 16, -E + 0.1, s * -0.02, 0);
    for (const u of [0.18, 0.48]) b.ring("*metal", 0x59646a, s * (0.182 + u * 0.01), 0.17 + u * 0.1, -0.33 - u * 0.99, 0.05, 0.006, -E + 0.1, 0, 0, 18, 5);
    b.bar("*metal", IRON, s * 0.182, 0.235, -0.58, s * 0.12, 0.42, -0.5, 0.022, 0.006);
  });
}
function front(b) {
  guard(b, FORE, 0.372, 0.3, 2.55, 0.16, OLIVE);
  sides((s) => { b.rod("*metal", IRON, s * 0.09, HUB, FORE, s * 0.074, sin(0.55) * 0.345 + HUB, cos(0.55) * 0.345 + FORE, 0.0055, 6).rod("*metal", IRON, s * 0.09, HUB, FORE, s * 0.074, sin(2.35) * 0.345 + HUB, cos(2.35) * 0.345 + FORE, 0.0055, 6); });
  // The lamp: a pot in the colour of the tank, a ring of bright metal, a pale glass.
  b.lathe("*plain", OLIVE, [[0, 0], [0.05, 0.008], [0.085, 0.045], [0.106, 0.1], [0.112, 0.16], [0.1, 0.162]], 0, 0.88, 0.5, 26, E).ring("*metal", 0xe4eaea, 0, 0.88, 0.664, 0.107, 0.0105, E, 0, 0, 28, 7).lathe("*plain", 0xfff2c4, [[0.1, 0], [0.075, 0.018], [0.04, 0.028], [0, 0.031]], 0, 0.88, 0.66, 24, E);
  sides((s) => b.rod("*metal", IRON, s * 0.108, 0.88, 0.58, s * 0.1, 0.86, 0.47, 0.009, 7));
}
// A box of boards with a lid on a rack, a rolled blanket on it, a bag of canvas on each side.
function luggage(b) {
  b.box("*metal", 0x59646a, 0, 0.73, -0.86, 0.5, 0.018, 0.6); sides((s) => b.rod("*metal", 0x59646a, s * 0.13, 0.735, -0.6, s * 0.12, 0.69, -0.5, 0.009, 7).rod("*metal", 0x59646a, s * 0.2, 0.735, -1.1, s * 0.12, HUB + 0.02, REAR, 0.009, 7));
  const tone = [0xd8ac70, 0xc89a5e, 0xe2ba80];
  for (let i = 0; i < 3; i++) { sides((s) => b.box("wood", tone[(i + (s > 0 ? 1 : 0)) % 3], 0, 0.748 + i * 0.098, -0.86 + s * 0.22, 0.56, 0.092, 0.018).box("wood", tone[(i + (s > 0 ? 2 : 0)) % 3], s * 0.272, 0.748 + i * 0.098, -0.86, 0.018, 0.092, 0.424)); }
  for (let i = 0; i < 4; i++) b.box("wood", tone[i % 3], 0, 1.043, -1.048 + i * 0.126, 0.6, 0.026, 0.12);
  sides((s) => sides((z) => { b.box("*metal", 0x59646a, s * 0.262, 0.745, -0.86 + z * 0.212, 0.05, 0.296, 0.05); for (let i = 0; i < 3; i++) b.ball("*metal", 0xc8d0d2, s * 0.29, 0.79 + i * 0.098, -0.86 + z * 0.2, 0.007, 0.007, 0.007, 6, 4); }));
  for (const z of [-0.98, -0.74]) { b.box("plain", STRAP, 0, 1.068, z, 0.61, 0.007, 0.034); sides((s) => b.box("plain", STRAP, s * 0.29, 0.76, z, 0.007, 0.31, 0.034)); }
  b.frame(0, 1.128, -0.86, 0, 0.05, E, () => b.lathe("fabric", CANVAS, [[0, -0.27], [0.05, -0.268], [0.062, -0.25], [0.066, 0], [0.062, 0.25], [0.05, 0.268], [0, 0.27]], 0, 0, 0, 16)); for (const x of [-0.15, 0.15]) b.ring("plain", STRAP, x, 1.128, -0.86, 0.068, 0.0085, 0, 0, E, 18, 5);
  sides((s) => { b.soft("fabric", 0xa8a878, s * 0.36, 0.36, -0.74, 0.17, 0.34, 0.46, 0.045).soft("fabric", CANVAS, s * 0.37, 0.56, -0.74, 0.185, 0.16, 0.48, 0.045); for (const z of [-0.86, -0.62]) b.box("plain", STRAP, s * 0.458, 0.44, z, 0.012, 0.22, 0.035).box("*metal", 0xe0b850, s * 0.466, 0.51, z, 0.008, 0.036, 0.046); });
}
// The tank from moto.js, with ribs on the rubber for his knees and a name on the side.
function petrol(b) {
  b.frame(0, 0.745, 0.13, 0.04, 0, 0, () => {
    tank(b, OLIVE);
    sides((s) => b.frame(s * 0.143, 0.05, -0.03, 0, s * 0.18, 0, () => { for (let i = 0; i < 7; i++) b.box("*plain", 0x5a5148, s * 0.0155, 0.012, -0.099 + i * 0.033, 0.006, 0.096, 0.017); }));
    sides((s) => b.cyl("*metal", 0xe0ac3c, s * 0.158, 0.13, 0.17, 0.026, 0.012, 16, 0.024, 0, s * 0.12, E));
  });
}
function battery(b) {
  b.box("*metal", 0x59646a, 0, 0.425, -0.31, 0.2, 0.014, 0.19).soft("*plain", 0x23272b, 0, 0.439, -0.31, 0.17, 0.165, 0.155, 0.012).box("*plain", 0xd0382c, 0, 0.485, -0.31, 0.174, 0.06, 0.159).box("*plain", 0x3a4046, 0, 0.602, -0.31, 0.178, 0.016, 0.163);
  sides((s) => b.cyl("*metal", s < 0 ? 0xd8b060 : 0xc4cccf, s * 0.055, 0.616, -0.33, 0.012, 0.022, 10));
  pipe(b, "plain", 0xb8302a, 0.007, 6, [-0.055, 0.635, -0.33], [-0.09, 0.66, -0.25], [-0.1, 0.6, -0.16], [-0.08, 0.49, -0.1]); pipe(b, "plain", 0x1c1d1f, 0.007, 6, [0.055, 0.635, -0.33], [0.09, 0.655, -0.26], [0.105, 0.6, -0.2], [0.11, 0.5, -0.38]);
}
// The engine from moto.js, and what one sees of it only from so near: the screws of its covers, two carburettors, plugs with leads.
function engine(b) {
  b.frame(0, 0.2, 0.02, 0, 0, 0, () => {
    block(b);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * P; b.cyl("*metal", 0xe2e6e6, sin(a) * 0.088, 0.119 + cos(a) * 0.088, 0.244, 0.0075, 0.012, 6, 0.0075, E); }
    for (let i = 0; i < 4; i++) b.box("*metal", 0x5d666a, 0, 0.065 + i * 0.05, 0, 0.276, 0.01, 0.33);
    b.cyl("*metal", 0xe0ac3c, 0, 0.128, 0.268, 0.021, 0.008, 14, 0.021, E);
    sides((s) => {
      b.lathe("*metal", 0xc99c4e, [[0, 0], [0.026, 0.002], [0.03, 0.03], [0.024, 0.06], [0.03, 0.066], [0.03, 0.075], [0, 0.077]], s * 0.225, 0.285, -0.085, 14).cyl("*metal", 0x59646a, s * 0.225, 0.262, -0.085, 0.017, 0.03, 10);
      for (const [y, z] of [[-0.068, -0.068], [-0.068, 0.068], [0.068, -0.068], [0.068, 0.068]]) b.cyl("*metal", 0xe8ecec, s * 0.418, 0.198 + y, 0.03 + z, 0.0085, 0.014, 6, 0.0085, 0, 0, E);
      b.rod("plain", 0x17181a, s * 0.36, 0.3, 0.16, s * 0.3, 0.37, 0.12, 0.0065, 6).rod("plain", 0x17181a, s * 0.3, 0.37, 0.12, s * 0.12, 0.36, 0.02, 0.0065, 6);
      b.box("*plain", 0xb8342a, s * 0.417, 0.186, 0.03, 0.006, 0.022, 0.09);
    });
  });
}
const steel = [handlebar, exhaust, front, luggage];
// Nuts: at the axles, where the engine hangs in the frame, at the tank and at the rests.
const NUTS = [[-0.125, HUB, REAR, -1], [-0.13, HUB, FORE, -1], [-0.128, 0.27, 0.315, -1], [-0.128, 0.225, -0.22, -1], [0.125, HUB, REAR, 1], [0.13, HUB, FORE, 1], [0.128, 0.27, 0.315, 1], [0.128, 0.225, -0.22, 1]];
const TAPES = [[[-0.11, 0.42, 0.342], [-0.105, 0.55, 0.37], 0.0225], [[0.115, 0.213, -0.02], [0.115, 0.212, -0.13], 0.0225]];

// ---------- as rigview.js wants to have it ----------
const D = P / 180, mix = (a, c) => a.map((v, i) => (v + c[i]) / 2);
export const LIFT = 0.13;
export const MOTO = {
  lift: LIFT, mid: [0, 0.58, 0.02], wide: 1.14, high: 1.5,
  pieces: [
    { k: "frame", at: [0, 0.55, 0], see: [64 * D, 0.16, 1.08], from: [0, 0.5, 0], how: "push", way: [0, 1], sound: "frame", batch: chassis },
    { k: "tyre", at: [0, HUB, REAR], see: [80 * D, 0.12, 1.35], from: [0, -0.3, -0.12], how: "push", way: [0, -1], sound: "wheel", spin: true, local: true, batch: (b) => wheel(b, { knobs: true }) },
    { k: "tyre", at: [0, HUB, FORE], see: [58 * D, 0.12, 1.35], from: [0, -0.3, 0.08], how: "push", way: [0, -1], sound: "wheel", spin: true, local: true, batch: (b) => wheel(b, { knobs: true }) },
    { k: "block", at: [0, 0.36, 0.02], see: [66 * D, 0.16, 1.5], from: [-0.62, 0.06, 0], how: "hold", sound: "block", batch: engine },
    { k: "gastank", at: [0, 0.86, 0.13], see: [56 * D, 0.3, 1.5], from: [0, 0.34, 0], how: "push", way: [0, 1], sound: "iron", batch: petrol },
    { k: "battery", at: [0, 0.52, -0.31], see: [84 * D, 0.2, 1.8], from: [-0.34, 0.04, 0], sound: "spark", batch: battery },
    ...steel.map((batch, i) => ({ k: "steel", at: [[0, 1.05, 0.33], [0, 0.2, -0.3], [0, 0.72, 0.72], [0, 0.8, -0.82]][i], see: [[34, 92, 40, 122][i] * D, [0.3, 0.08, 0.16, 0.26][i], [1.5, 1.35, 1.45, 1.25][i]], from: [[0, 0.3, -0.1], [0, -0.06, -0.44], [0, 0.3, 0.26], [0, 0.4, -0.2]][i], sound: ["bar", "iron", "iron", "wood"][i], lamp: i === 2, shine: [0, 0.88, 0.7], whole: true, batch })),
    ...NUTS.map(([x, y, z, s], i) => ({ k: "bolts", at: [x, y, z], see: [[82, 74, 70, 84, -76, -82, -72, -84][i] * D, 0.1, 2], from: [s * 0.24, 0, 0], sound: "nut", nut: s, small: true, local: true, draw: (b) => b.nut([0, 0, 0], s, 0.021) })),
    ...TAPES.map(([a, c, r], i) => { const m = mix(a, c); return { k: "tape", at: m, see: [[62, -70][i] * D, 0.14, 1.9], from: [0, 0.2, 0.1], sound: "tape", wind: true, small: true, local: true, draw: (b) => b.wound(a.map((v, j) => v - m[j]), c.map((v, j) => v - m[j]), r, BLUE) }; }),
  ],
};
// Two sawn blocks under the frame and a rack of iron: the wheels hang free. A rag and an oil can beside it.
export function blocks(b) {
  const y = -LIFT, wood = [0xc09a6a, 0xa8824e];
  for (const [z, t] of [[0.23, 0.05], [-0.19, -0.04]]) b.add("wood", box, wood[z > 0 ? 0 : 1], [0, y + 0.155, z], [0.62, 0.31, 0.15], [0, t, 0]).add("wood", box, 0x8a6a40, [0, y + 0.02, z], [0.72, 0.04, 0.19], [0, t, 0]);
  for (const s of [-1, 1]) b.rod("chrome", 0x59646a, [s * 0.33, y + 0.12, 0.3], [s * 0.33, y + 0.12, -0.27], 0.014, { n: 10 });
  b.add("canvas", box, 0xc0583a, [0.24, y + 0.318, 0.235], [0.2, 0.014, 0.19], [0, 0.3, 0]).add("canvas", box, 0xa84a30, [0.3, y + 0.24, 0.315], [0.15, 0.16, 0.014], [-0.06, 0.05, 0.04]);
  b.lathe("paint", 0x3f6e63, [[0.05, 0], [0.055, 0.02], [0.055, 0.06], [0.04, 0.09], [0.013, 0.105], [0, 0.106]], [0.5, y, -0.5], [0, 0, 0], 18).rod("chrome", 0xc9a24a, [0.5, y + 0.1, -0.5], [0.62, y + 0.2, -0.46], 0.007, { r2: 0.003, n: 8 });
}

// ---------- in the yard ----------
// n(k): so many of a thing are on it.
export function yard(b, n) {
  b.box("wood", 0xd8b078, 0, 0, 0.23, 0.62, 0.3, 0.15, 0, 0.05).box("wood", 0xc49a60, 0, 0, -0.19, 0.62, 0.3, 0.15, 0, -0.04).box("fabric", 0xc0583a, 0.24, 0.3, 0.235, 0.2, 0.02, 0.19, 0, 0.3);
  b.frame(0, LIFT, 0, 0, 0, 0, () => {
    if (n("frame")) chassis(b);
    if (n("tyre")) b.frame(0, HUB, REAR, 0, 0, 0, () => wheel(b));
    if (n("tyre") > 1) b.frame(0, HUB, FORE, 0, 0, 0, () => wheel(b));
    if (n("block")) b.frame(0, 0.2, 0.02, 0, 0, 0, () => block(b));
    if (n("gastank")) b.frame(0, 0.745, 0.13, 0.04, 0, 0, () => tank(b, OLIVE));
    if (n("battery")) battery(b);
    steel.forEach((f, i) => n("steel") > i && f(b));
  });
}
// It coughs, catches and runs: smoke from both pots, all of it trembles a little, and once he gives it the spurs.
export function starts({ t, dt, puff, shake }) {
  if (t < 0.9 || t > 3.3) return;
  const up = t > 1.7 && t < 2.5 ? 0.7 : 0.12;
  rev(up, 0.05);
  shake((0.4 + up) * dt * 60 * 0.05);
  if (Math.random() < dt * (10 + up * 26)) for (const s of [-1, 1]) puff([s * 0.2, 0.24, -1.02], 1, 0.9 + up);
}
export { HEAD };
