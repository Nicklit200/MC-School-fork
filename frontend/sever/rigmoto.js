// The motorcycle as it stands before him, node by node, see nodes.js: its own things from moto.js, each of them alone, where it belongs and
// with what holds it. The nose looks along +z, y 0 is the ground. In the yard it is the same drawing with coarser wheels.
import { FORE, HEAD, HUB, OLIVE, REAR, block, frame, tank, wheel } from "./moto.js";
import { box } from "./models.js";
import { rev } from "./fogsound.js";

const P = Math.PI, E = P / 2, { sin, cos } = Math;
const BLACK = 0x3a3d41, STEEL = 0xc4cccf, IRON = 0x868f93, LEATHER = 0x6a4028, CREAM = 0xe6dab2, CANVAS = 0xb0aa7c, STRAP = 0x4e3826, RUST = 0x8a5234;
const sides = (fn) => { fn(-1); fn(1); };
const pipe = (b, m, hex, r, n, ...pts) => { for (let i = 1; i < pts.length; i++) { b.rod(m, hex, ...pts[i - 1], ...pts[i], r, n); if (i > 1) b.ball(m, hex, ...pts[i - 1], r * 1.02, r * 1.02, r * 1.02, n, 5); } };
// A guard over a wheel, from one angle to the other, 0 looks forward: a sheet with turned down edges and a pale stripe.
function guard(b, z, r, from, to, w, hex) {
  const n = 14, ring = (i) => { const a = from + ((to - from) * i) / n, y = (q) => sin(a) * q + HUB, d = (q) => cos(a) * q + z; return [[-w / 2, y(r - 0.03), d(r - 0.03)], [-w * 0.42, y(r), d(r)], [w * 0.42, y(r), d(r)], [w / 2, y(r - 0.03), d(r - 0.03)], [w * 0.4, y(r - 0.012), d(r - 0.012)], [-w * 0.4, y(r - 0.012), d(r - 0.012)]]; };
  b.loft("*plain", hex, Array.from({ length: n + 1 }, (_, i) => ring(to > from ? i : n - i)).reverse(), { crease: 0.4 });
  for (let i = 0; i < n; i++) { const a = from + ((to - from) * i) / n, c = from + ((to - from) * (i + 1)) / n; b.bar("*plain", CREAM, 0, sin(a) * (r + 0.004) + HUB, cos(a) * (r + 0.004) + z, 0, sin(c) * (r + 0.004) + HUB, cos(c) * (r + 0.004) + z, 0.018, 0.006); }
}

// ---------- the nodes ----------
// The frame with the fork, a guard over each wheel, the bare handlebar with its mirror, the rests for his feet.
function chassis(b) {
  frame(b, BLACK, { guard: 0 });
  guard(b, REAR, 0.375, 0.05, 2.5, 0.17, OLIVE);
  guard(b, FORE, 0.372, 0.3, 2.55, 0.16, OLIVE);
  sides((s) => { b.rod("*metal", IRON, s * 0.09, HUB, FORE, s * 0.074, sin(0.55) * 0.345 + HUB, cos(0.55) * 0.345 + FORE, 0.0055, 6).rod("*metal", IRON, s * 0.09, HUB, FORE, s * 0.074, sin(2.35) * 0.345 + HUB, cos(2.35) * 0.345 + FORE, 0.0055, 6); });
  handlebar(b);
  for (const [a, c] of [[[0.11, 0.36, 0.33], [0.112, 0.43, 0.345]], [[-0.115, 0.52, -0.44], [-0.115, 0.6, -0.468]], [[0.115, 0.215, -0.08], [0.115, 0.214, 0.02]]]) b.rod("metal", RUST, ...a, ...c, 0.0222, 7);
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
    b.cyl("*metal", IRON, s * 0.075, 0.955, 0.42, 0.02, 0.06, 10, 0.02, -0.45);
  });
  // A round mirror on one side only.
  b.rod("*metal", STEEL, -0.27, 1.08, 0.31, -0.33, 1.235, 0.3, 0.0065, 7).cyl("*metal", 0x2c2e30, -0.33, 1.205, 0.292, 0.054, 0.02, 18, 0.05, E).cyl("*metal", 0xe8f2f6, -0.33, 1.21, 0.281, 0.047, 0.004, 18, 0.047, E);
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
// The lamp in front: a pot in the colour of the tank, a ring of bright metal, a pale glass. The red one at the end.
function lamps(b) {
  lamp(b);
  b.cyl("*metal", STEEL, 0, 0.588, -1.045, 0.043, 0.024, 14, 0.043, -E).cyl("*plain", 0xd03424, 0, 0.6, -1.062, 0.035, 0.03, 14, 0.028, -E);
}
function lamp(b) {
  b.lathe("*plain", OLIVE, [[0, 0], [0.05, 0.008], [0.085, 0.045], [0.106, 0.1], [0.112, 0.16], [0.1, 0.162]], 0, 0.88, 0.5, 26, E).ring("*metal", 0xe4eaea, 0, 0.88, 0.664, 0.107, 0.0105, E, 0, 0, 28, 7).lathe("*plain", 0xfff2c4, [[0.1, 0], [0.075, 0.018], [0.04, 0.028], [0, 0.031]], 0, 0.88, 0.66, 24, E);
  sides((s) => b.rod("*metal", IRON, s * 0.108, 0.88, 0.58, s * 0.1, 0.86, 0.47, 0.009, 7));
}
// His saddle on its springs.
function saddle(b) {
  b.loft("*plain", LEATHER, [[-0.56, 0.1, 0.8, 0.86], [-0.5, 0.155, 0.78, 0.9], [-0.34, 0.15, 0.78, 0.885], [-0.2, 0.085, 0.79, 0.88], [-0.15, 0.05, 0.8, 0.86]].map(([z, w, y0, y1]) => Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 2 * P, c = cos(a), n = sin(a); return [Math.sign(c) * Math.abs(c) ** 0.75 * w, (y0 + y1) / 2 + n * ((y1 - y0) / 2), z]; })), { crease: 0.2 });
  sides((s) => { for (let i = 0; i < 5; i++) b.ring("*metal", STEEL, s * 0.08, 0.708 + i * 0.017, -0.48, 0.022, 0.0055, 0.1, 0, 0, 12, 5); b.ball("*metal", 0xd08a50, s * 0.06, 0.895, -0.535, 0.009, 0.006, 0.009, 7, 4); });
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
// The battery in its box, a fuse box beside it, both lamps and the wires that lead to them.
function electrics(b) {
  lamps(b);
  battery(b);
  b.soft("*plain", 0x2a2d30, -0.128, 0.5, -0.38, 0.034, 0.07, 0.1, 0.008); for (const [i, hex] of [0xd8a02c, 0x3a78b8, 0xb8342a].entries()) b.box("*plain", hex, -0.149, 0.518, -0.41 + i * 0.03, 0.008, 0.032, 0.016);
  pipe(b, "plain", 0xb8302a, 0.0062, 6, [-0.1, 0.6, -0.16], [-0.062, 0.745, -0.1], [-0.05, 0.75, 0.2], [-0.045, 0.8, 0.42], [-0.04, 0.87, 0.51]); pipe(b, "plain", 0x2c66a4, 0.0062, 6, [0.105, 0.6, -0.2], [0.062, 0.742, -0.12], [0.05, 0.748, 0.2], [0.045, 0.8, 0.42], [0.04, 0.87, 0.51]);
  pipe(b, "plain", 0x2c66a4, 0.0062, 6, [0.11, 0.5, -0.38], [0.1, 0.66, -0.5], [0.06, 0.72, -0.72], [0.02, 0.68, -0.98], [0.01, 0.6, -1.04]);
}
function battery(b) {
  b.box("*metal", 0x59646a, 0, 0.425, -0.31, 0.2, 0.014, 0.19).soft("*plain", 0x23272b, 0, 0.439, -0.31, 0.17, 0.165, 0.155, 0.012).box("*plain", 0xd0382c, 0, 0.485, -0.31, 0.174, 0.06, 0.159).box("*plain", 0x3a4046, 0, 0.602, -0.31, 0.178, 0.016, 0.163);
  sides((s) => b.cyl("*metal", s < 0 ? 0xd8b060 : 0xc4cccf, s * 0.055, 0.616, -0.33, 0.012, 0.022, 10));
  pipe(b, "plain", 0xb8302a, 0.007, 6, [-0.055, 0.635, -0.33], [-0.09, 0.66, -0.25], [-0.1, 0.6, -0.16], [-0.08, 0.49, -0.1]); pipe(b, "plain", 0x1c1d1f, 0.007, 6, [0.055, 0.635, -0.33], [0.09, 0.655, -0.26], [0.105, 0.6, -0.2], [0.11, 0.5, -0.38]);
}
// The engine from moto.js with its exhaust, and what one sees of it only from so near: the screws of its covers, plugs with leads.
function engine(b) {
  b.frame(0, 0.2, 0.02, 0, 0, 0, () => {
    block(b);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * P; b.cyl("*metal", 0xe2e6e6, sin(a) * 0.088, 0.119 + cos(a) * 0.088, 0.244, 0.0075, 0.012, 6, 0.0075, E); }
    for (let i = 0; i < 4; i++) b.box("*metal", 0x5d666a, 0, 0.065 + i * 0.05, 0, 0.276, 0.01, 0.33);
    b.cyl("*metal", 0xe0ac3c, 0, 0.128, 0.268, 0.021, 0.008, 14, 0.021, E);
    sides((s) => {
      for (const [y, z] of [[-0.068, -0.068], [-0.068, 0.068], [0.068, -0.068], [0.068, 0.068]]) b.cyl("*metal", 0xe8ecec, s * 0.418, 0.198 + y, 0.03 + z, 0.0085, 0.014, 6, 0.0085, 0, 0, E);
      b.rod("plain", 0x17181a, s * 0.36, 0.3, 0.16, s * 0.3, 0.37, 0.12, 0.0065, 6).rod("plain", 0x17181a, s * 0.3, 0.37, 0.12, s * 0.12, 0.36, 0.02, 0.0065, 6);
      b.box("*plain", 0xb8342a, s * 0.417, 0.186, 0.03, 0.006, 0.022, 0.09);
    });
  });
}
// One on each side, where the air goes in: the bowl with its float below, the slide under a ribbed cap, the jet as a small screw of brass,
// the pleated filter behind, and the hose that comes from the tank.
function carburettor(b, which = [-1, 1]) {
  const BRASS = 0xd0a24e, GREY = 0xaab2b4;
  which.forEach((s) => {
    b.frame(s * 0.205, 0.512, -0.098, 0, 0, 0, () => {
      b.cyl("*metal", GREY, 0, 0, 0.045, 0.026, 0.11, 14, 0.026, -E).cyl("*metal", 0x868f93, 0, 0, 0.055, 0.034, 0.012, 14, 0.034, -E).cyl("*metal", 0x868f93, 0, 0, -0.055, 0.033, 0.012, 14, 0.033, -E);
      b.lathe("*metal", BRASS, [[0, -0.078], [0.012, -0.078], [0.013, -0.07], [0.026, -0.066], [0.03, -0.058], [0.03, -0.022], [0.034, -0.02], [0.034, -0.013], [0, -0.012]], 0, 0, -0.004, 16);
      b.lathe("*metal", GREY, [[0.023, 0.012], [0.023, 0.052], [0.028, 0.054], [0.028, 0.072], [0.02, 0.08], [0, 0.081]], 0, 0, -0.004, 16); for (let i = 0; i < 3; i++) b.ring("*metal", 0x6f787c, 0, 0.056 + i * 0.007, -0.004, 0.028, 0.0018, 0, 0, 0, 16, 4);
      // The jet and its spring, the lever on the shaft of the throttle.
      b.cyl("*metal", 0xf0c264, s * 0.026, 0.002, -0.02, 0.009, 0.026, 6, 0.009, 0, 0, s * -E).cyl("*metal", 0xe8d08a, s * 0.05, 0.002, -0.02, 0.005, 0.01, 8, 0.005, 0, 0, s * -E).bar("*metal", STEEL, s * 0.034, 0.02, 0.018, s * 0.036, -0.034, 0.034, 0.011, 0.004).ball("*metal", STEEL, s * 0.036, 0.02, 0.018, 0.008, 0.008, 0.008, 8, 5);
      // The filter: a drum of pleated paper between two discs of tin.
      b.cyl("*metal", 0xc8d0d2, 0, 0, -0.066, 0.043, 0.008, 20, 0.043, -E).cyl("*metal", 0xc8d0d2, 0, 0, -0.142, 0.045, 0.008, 20, 0.043, -E).cyl("plain", 0x9a4a24, 0, 0, -0.074, 0.036, 0.068, 16, 0.036, -E);
      for (let i = 0; i < 16; i++) { const q = (i / 16) * 2 * P; b.bar("plain", 0xd07840, sin(q) * 0.037, cos(q) * 0.037, -0.076, sin(q) * 0.037, cos(q) * 0.037, -0.14, 0.006, 0.006); }
    });
    pipe(b, "plain", 0x1a1b1d, 0.0085, 7, [s * 0.105, 0.755, 0.02], [s * 0.15, 0.69, -0.03], [s * 0.2, 0.625, -0.085], [s * 0.205, 0.585, -0.102]);
    for (const [x, y, z] of [[0.11, 0.747, 0.014], [0.204, 0.595, -0.1]]) b.ring("*metal", 0xe0ac3c, s * x, y, z, 0.0105, 0.003, 0, 0, 0, 12, 4);
  });
}
// From the engine to the rear wheel, on the side that he sees first: two sprockets and the toothed belt around them. On the other one a drum
// with its arm at each hub, the pedal and the rod to it. Two levers at the handlebar with their cables, the kick starter.
const DRIVE = [[HUB, REAR, 0.105], [0.345, -0.2, 0.052]];
function drive(b, all = true) {
  const X = -0.155, [[y0, z0, r0], [y1, z1, r1]] = DRIVE, len = Math.hypot(y1 - y0, z1 - z0), way = Math.atan2(y1 - y0, z1 - z0), tip = Math.asin((r0 - r1) / len);
  for (const [y, z, r] of DRIVE) {
    const n = Math.round(r * 150);
    b.cyl("*metal", 0x8a9396, X + 0.006, y, z, r - 0.012, 0.012, 22, r - 0.012, 0, 0, E).ring("*metal", 0xc2cacc, X, y, z, r - 0.014, 0.007, 0, 0, E, 24, 5).cyl("*metal", 0xe0ac3c, X + 0.012, y, z, r * 0.3, 0.03, 14, r * 0.3, 0, 0, E);
    for (let i = 0; i < n; i++) { const q = (i / n) * 2 * P; b.frame(X, y + sin(q) * (r - 0.006), z + cos(q) * (r - 0.006), -q, 0, 0, () => b.box("*metal", 0xaab3b6, 0, -0.005, 0, 0.012, 0.01, 0.012)); }
  }
  // The belt: around both wheels, and straight between them.
  const ring = []; for (let i = 0; i <= 12; i++) { const q = way + P / 2 + tip + ((P - 2 * tip) * i) / 12 + 2 * tip * (i / 12); ring.push([y0 + sin(q) * r0, z0 + cos(q) * r0]); } for (let i = 0; i <= 8; i++) { const q = way - P / 2 - tip + ((P + 2 * tip) * i) / 8 - 0 * i; ring.push([y1 + sin(q) * r1, z1 + cos(q) * r1]); }
  for (let i = 0; i < ring.length; i++) { const [ya, za] = ring[i], [yb, zb] = ring[(i + 1) % ring.length], m = Math.max(1, Math.round(Math.hypot(yb - ya, zb - za) / 0.045)); for (let j = 0; j < m; j++) { const u = j / m, w = (j + 0.94) / m; b.bar("plain", j % 2 ? 0x34363a : 0x222326, X, ya + (yb - ya) * u, za + (zb - za) * u, X, ya + (yb - ya) * w, za + (zb - za) * w, 0.03, 0.01); } }
  // For its picture that is enough: the levers are thin and far away.
  if (!all) return;
  for (const [z, x] of [[REAR, 0.108], [FORE, 0.112]]) { b.lathe("*metal", 0x9aa2a4, [[0, -0.018], [0.088, -0.018], [0.092, -0.01], [0.092, 0.012], [0.078, 0.018], [0, 0.02]], x, HUB, z, 24, 0, 0, -E); b.ring("*metal", 0x6f787c, x + 0.012, HUB, z, 0.07, 0.004, 0, 0, E, 24, 4).bar("*metal", IRON, x + 0.024, HUB, z, x + 0.026, HUB - 0.088, z + 0.018, 0.02, 0.008).ball("*metal", 0xe0ac3c, x + 0.028, HUB - 0.088, z + 0.018, 0.011, 0.011, 0.011, 8, 6); }
  b.rod("*metal", STEEL, 0.136, HUB - 0.088, REAR + 0.018, 0.2, 0.225, -0.2, 0.006, 7).bar("*metal", IRON, 0.2, 0.245, -0.2, 0.205, 0.232, -0.02, 0.018, 0.012).box("plain", 0x26241f, 0.205, 0.236, 0.01, 0.05, 0.014, 0.05);
  // The levers, and a cable from each of them.
  sides((s) => b.rod("*metal", STEEL, s * 0.24, 1.072, 0.356, s * 0.375, 1.046, 0.25, 0.0075, 8).ball("*metal", STEEL, s * 0.375, 1.046, 0.25, 0.011, 0.011, 0.011, 8, 6).box("*metal", 0x59646a, s * 0.243, 1.06, 0.345, 0.034, 0.03, 0.04, 0, s * 0.8));
  pipe(b, "plain", 0x17181a, 0.0055, 5, [-0.25, 1.07, 0.35], [-0.19, 1, 0.48], [-0.08, 0.9, 0.49], [-0.09, 0.74, 0.36], [-0.13, 0.5, 0.1]); pipe(b, "plain", 0x17181a, 0.0055, 5, [0.25, 1.07, 0.35], [0.2, 1.02, 0.47], [0.13, 0.86, 0.6], [0.135, 0.6, 0.68], [0.14, HUB - 0.08, FORE + 0.02]);
  b.rod("*metal", STEEL, 0.13, 0.32, -0.1, 0.235, 0.5, -0.19, 0.012, 8).rod("plain", 0x26241f, 0.225, 0.5, -0.19, 0.3, 0.505, -0.19, 0.017, 10);
}
const motor = (b) => { engine(b); exhaust(b); for (const [x, y, z, s] of [[-0.128, 0.27, 0.315, -1], [-0.128, 0.225, -0.22, -1], [0.128, 0.27, 0.315, 1], [0.128, 0.225, -0.22, 1]]) b.cyl("*metal", 0xe2e6e6, x, y, z, 0.021, 0.02, 6, 0.021, 0, 0, s * -E).cyl("*metal", 0xb9a06a, x + s * 0.018, y, z, 0.01, 0.014, 8, 0.01, 0, 0, s * -E); };
const rest = (b) => { saddle(b); luggage(b); };

// ---------- as rigview.js wants to have it ----------
const D = P / 180;
export const LIFT = 0.13;
// at: where he looks when he works on it, see: from where, clear: what stands in the way then and becomes glass. bits: what of it turns when he
// is through, each around its own middle. row, cell: in which order it grows, see grow.js: a wheel from its hub outwards and then all around.
export const rim = (y, z, box) => Math.max(Math.hypot(y, z), Math.min((box.max.y - box.min.y) * 0.45, 0.3));
const spin = (at) => ({ at, spin: true, batch: (b) => wheel(b, { knobs: true }), low: (b) => wheel(b) });
export const MOTO = {
  lift: LIFT, mid: [0, 0.58, 0.02], wide: 1.14, high: 1.5,
  nodes: [
    { id: "frame", at: [0, 0.6, 0.05], see: [64 * D, 0.16, 1.06], sound: "frame", bits: [{ batch: chassis }] },
    { id: "block", at: [0, 0.34, 0.02], see: [66 * D, 0.14, 1.75], sound: "block", bits: [{ batch: motor }] },
    { id: "carb", at: [-0.2, 0.53, -0.12], see: [104 * D, 0.2, 3.2], sound: "pedal", bits: [{ batch: (b) => carburettor(b) }], icon: (b) => carburettor(b, [-1]) },
    { id: "tyre", at: [0, HUB, 0.03], see: [78 * D, 0.1, 1.2], sound: "wheel", bits: [spin([0, HUB, REAR]), spin([0, HUB, FORE])], clear: ["seat"], row: (m, size, box) => (m.z > 0 ? 10 : 0) + rim(m.y - HUB, m.z - (m.z > 0 ? FORE : REAR), box), cell: (p) => Math.atan2(p.y - HUB, p.z - (p.z > 0 ? FORE : REAR)), icon: (b) => wheel(b, { knobs: true }) },
    { id: "gastank", at: [0, 0.86, 0.13], see: [56 * D, 0.3, 1.75], sound: "iron", bits: [{ batch: petrol }] },
    { id: "battery", at: [0, 0.66, -0.05], see: [52 * D, 0.2, 1.3], sound: "spark", lamp: true, shine: [0, 0.88, 0.7], bits: [{ batch: electrics }], icon: (b) => { battery(b); b.frame(0.02, -0.33, -0.52, 0, 0.5, 0, () => lamp(b)); } },
    { id: "drive", at: [-0.12, 0.4, -0.4], see: [84 * D, 0.1, 1.8], sound: "chain", clear: ["seat"], bits: [{ batch: (b) => drive(b) }], icon: (b) => drive(b, false) },
    { id: "seat", at: [0, 0.76, -0.7], see: [122 * D, 0.26, 1.35], sound: "seat", bits: [{ batch: rest }] },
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

// What it stands on in the yard.
export function trestle(b) { b.box("wood", 0xd8b078, 0, 0, 0.23, 0.62, 0.3, 0.15, 0, 0.05).box("wood", 0xc49a60, 0, 0, -0.19, 0.62, 0.3, 0.15, 0, -0.04).box("fabric", 0xc0583a, 0.24, 0.3, 0.235, 0.2, 0.02, 0.19, 0, 0.3); }
// It coughs, catches and runs: smoke from both pots, all of it trembles a little, and once he gives it the spurs.
export function starts({ t, dt, puff, shake }) {
  if (t < 0.9 || t > 3.3) return;
  const up = t > 1.7 && t < 2.5 ? 0.7 : 0.12;
  rev(up, 0.05);
  shake((0.4 + up) * dt * 60 * 0.05);
  if (Math.random() < dt * (10 + up * 26)) for (const s of [-1, 1]) puff([s * 0.2, 0.24, -1.02], 1, 0.9 + up);
}
export { HEAD };
