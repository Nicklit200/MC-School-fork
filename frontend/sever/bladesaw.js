// What runs with a motor: the chainsaw and the saw with a disc for bars and grilles. Worn paint over black plastic, a bar of bright steel, rubber where his hands lie. Everything stays where it was: the grip is the
// middle of it, the bar points up along y, its upper side looks to -z. The chain that runs around the bar is in saw.js. Told as [along the handle, down], x across.
import { TONE } from "./gunmetal.js";
import { disc } from "./gunforge.js";
import { mix, smooth } from "./bladeforge.js";

const { PI: P, cos, sin } = Math;
const ORANGE = 0x8a3510, OCHRE = 0x84601a, BLACK = 0x191c1e, GREY = 0x2b3033, RUBBER = 0x15171a, CREAM = 0xa69f8b, RED = 0x701a10, STEEL = 0x6f7a82;

// ---------- the chainsaw ----------
const SHELL = [[0.112, -0.078, 0.02], [0.15, -0.112, 0.02], [0.31, -0.121, 0.03], [0.395, -0.08, 0.03], [0.428, -0.03, 0.02], [0.428, 0.14, 0.02], [0.392, 0.17, 0.02], [0.31, 0.181, 0.02], [0.15, 0.181, 0.02], [0.112, 0.17, 0.02]];
const TANK = [[0.058, -0.035, 0.015], [0.085, -0.058, 0.012], [0.122, -0.058], [0.122, 0.166], [0.085, 0.166, 0.012], [0.058, 0.15, 0.015]], COVER = [[0.235, -0.03, 0.01], [0.215, 0.135, 0.02], [0.24, 0.163, 0.01], [0.41, 0.163, 0.02], [0.442, 0.13, 0.02], [0.442, -0.005, 0.015], [0.4, -0.03, 0.01]];
const Z = 0.058, nose = (r) => Array.from({ length: 7 }, (_, i) => { const a = -P / 2 + (i / 6) * P; return [0.968 + cos(a) * r, Z + sin(a) * r]; });
export const CHAINSAW = {
  body(o) {
    o.slab("poly", GREY, TANK, 0.206, { bevel: 0.012, steps: 1, band: 0 }).slab("paint", ORANGE, SHELL, 0.236, { bevel: 0.028, steps: 1, band: 0.006, rub: 1.05, dirt: 0.05 });
    // Behind: the grip with its trigger, closed below by the guard for his hand.
    o.cable("rubber", RUBBER, smooth([[0, 0.108, 0.004], [0, 0.04, 0.002], [0, -0.055, 0], [0, -0.102, 0.016], [0, -0.126, 0.06], [0, -0.119, 0.112], [0, -0.085, 0.139], [0, 0, 0.147], [0, 0.104, 0.144]], o.far ? 12 : 20), (u) => mix(0.0262, 0.0195, Math.min(1, Math.max(0, (u - 0.34) * 6))), { n: 9, crease: 1.2 });
    // In front the hoop for his other hand, and the shield before it.
    o.cable("rubber", RUBBER, smooth([[-0.112, 0.29, 0.06], [-0.156, 0.29, 0.03], [-0.16, 0.29, -0.09], [-0.112, 0.29, -0.16], [0, 0.29, -0.167], [0.112, 0.29, -0.16], [0.16, 0.29, -0.09], [0.156, 0.29, 0.03], [0.112, 0.29, 0.06]], o.far ? 13 : 16), 0.0192, { n: 7, crease: 1.2 });
    o.web("poly", BLACK, [[0.39, -0.095, 0.082], [0.408, -0.145, 0.11], [0.43, -0.18, 0.11], [0.455, -0.208, 0.095]].map(([y, z, w]) => [[w, y - 0.006, z - 0.005], [w, y + 0.006, z + 0.005], [-w, y + 0.006, z + 0.005], [-w, y - 0.006, z - 0.005]]), { round: true, crease: 0.5 });
    // The bar, with its name on both sides.
    o.slab("bare", STEEL, [[0.4, Z - 0.064], ...nose(0.064), [0.4, Z + 0.064]], 0.017, { x: 0.02, bevel: 0.002, steps: 1, band: 0 });
    if (o.far) return o.slab("poly", BLACK, disc(0.265, 0.05, 0.094, 7), 0.03, { x: -0.13 });
    o.slab("poly", GREY, COVER, 0.04, { x: 0.128, bevel: 0.009, steps: 1, band: 0 });
    for (const s of [-1, 1]) o.stamp("СЕВЕР 50", s < 0 ? 0.545 : 0.735, Z - 0.0155, 0.031, 0.017, { x: 0.02, side: s, kind: "paint", hex: TONE.black, fat: 0.2 });
    o.pin("steel", TONE.slate, 0.968, Z, 0.012, 0.0195, { x: 0.02, seg: 9 });
    // A pale stripe over the top, and the lid of the tank.
    o.slab("paint", CREAM, [[0.17, -0.1165], [0.298, -0.1235], [0.298, -0.112], [0.17, -0.105]], 0.098, { bevel: 0.002, steps: 1, band: 0 });
    o.slab("paint", RED, [[0.064, 0.022], [0.052, 0.05, 0.006], [0.022, 0.046, 0.006], [0.012, 0.022]], 0.018, { bevel: 0.003, steps: 1, band: 0 });
    // On the left the starter with its slits and the handle of the cord, on the right two nuts on the cover of the clutch.
    const slit = (i) => { const a = (i / 6) * 2 * P, at = (r, w) => [0.265 + cos(a + w) * r, 0.05 + sin(a + w) * r]; return { pts: [at(0.036, -0.16), at(0.078, -0.13), at(0.078, 0.13), at(0.036, 0.16)], deep: 0.005, rim: 0.001, side: -1, plain: true, dirt: 0.8 }; };
    o.slab("poly", BLACK, disc(0.265, 0.05, 0.094, 16), 0.028, { x: -0.13, side: -1, bevel: 0.006, steps: 1, band: 0, pocket: Array.from({ length: 6 }, (_, i) => slit(i)) }).pin("bare", STEEL, 0.265, 0.05, 0.022, 0.01, { x: -0.147, seg: 10 });
    o.slab("paint", RED, [[0.236, 0.05, 0.007], [0.302, 0.05, 0.007], [0.302, 0.07, 0.007], [0.236, 0.07, 0.007]], 0.014, { x: -0.157, bevel: 0.004, steps: 1, band: 0 });
    for (const z of [0.03, 0.095]) o.pin("bare", STEEL, 0.315, z, 0.0125, 0.01, { x: 0.151, seg: 6 });
    // The hot exhaust, and the claws with which it holds on to a trunk.
    o.slab("steel", TONE.brown, [[0.4, -0.05, 0.01], [0.47, -0.042, 0.01], [0.47, 0.05, 0.01], [0.4, 0.06]], 0.1, { x: -0.05, bevel: 0.008, steps: 1, band: 0, dirt: 0.35 });
    o.slab("steel", TONE.slate, [[0.415, 0.0], [0.462, 0.004], [0.44, 0.022], [0.47, 0.04], [0.44, 0.058], [0.47, 0.076], [0.44, 0.094], [0.462, 0.116], [0.415, 0.12]], 0.008, { x: 0.046, bevel: 0.0015, steps: 1, band: 0 });
  },
};

// ---------- the saw with a disc ----------
const Y1 = 0.72, Z1 = 0.02, rim = Array.from({ length: 14 }, (_, i) => [[0, 0.27], [0.34, 0.27], [0.37, 0.25], [0.43, 0.25]].map(([a, r]) => { const w = (i + a) * (P / 7); return [Y1 + cos(w) * r, Z1 + sin(w) * r]; })).flat();
export const CUTTER = {
  body(o) {
    o.haft("rubber", RUBBER, [[-0.172, 0, 0.0265, 0.0265], [-0.155, 0, 0.0335, 0.0335], [0.06, 0, 0.0298, 0.0298], [0.115, 0, 0.0415, 0.0415]], { n: 18, every: 0.02, relief: "ribs", ends: [BLACK, null] });
    o.slab("paint", OCHRE, [[0.1, -0.056, 0.02], [0.135, -0.082, 0.02], [0.3, -0.086, 0.02], [0.425, -0.062, 0.02], [0.425, 0.062, 0.02], [0.3, 0.086, 0.02], [0.135, 0.082, 0.02], [0.1, 0.056, 0.02]], 0.166, { bevel: 0.027, steps: 2, band: 0.005, rub: 1.05, dirt: 0.05 });
    o.slab("steel", TONE.graphite, [[0.41, -0.055], [0.56, -0.042], [0.75, -0.04, 0.02], [0.79, -0.02, 0.02], [0.79, 0.06, 0.02], [0.75, 0.08, 0.02], [0.56, 0.082], [0.41, 0.055]], 0.1, { bevel: 0.015, steps: 1, band: 0 });
    o.spike("rubber", RUBBER, [0, 0.5, -0.035], [0, 0.035, -0.27], o.far ? [[0.022, 0], [0.024, 0.27]] : [[0.017, 0], [0.017, 0.016], [0.026, 0.018], [0.026, 0.026], [0.0215, 0.032], [0.0205, 0.13], [0.0245, 0.25], [0.022, 0.272], [0, 0.274]], { seg: 10, relief: o.far ? "none" : "ribs" });
    // Steel with diamonds in its rim, a red label, a nut, and the guard on the side of his hand.
    o.slab("bare", STEEL, o.far ? disc(Y1, Z1, 0.268, 11) : rim, 0.0065, { x: 0.087, bevel: 0.001, steps: 1, band: 0 });
    if (!o.far) o.slab("paint", RED, disc(Y1, Z1, 0.108, 18), 0.0085, { x: 0.087, bevel: 0.001, steps: 1, band: 0 });
    const n = o.far ? 4 : 11;
    o.web("paint", RED, Array.from({ length: n + 1 }, (_, i) => { const a = P * (0.56 + (0.88 * i) / n); return [[0.057, 0.19], [0.057, 0.298], [0.12, 0.298], [0.12, 0.29], [0.064, 0.29], [0.064, 0.19]].map(([x, r]) => [x, Y1 + r * cos(a), Z1 + r * sin(a)]); }), { round: true, crease: 0.5, wear: 0.34, dirt: 0.06 });
    if (o.far) return;
    o.slab("poly", BLACK, [[0.325, -0.0865], [0.362, -0.0805], [0.362, 0.0805], [0.325, 0.0865]], 0.1685, { bevel: 0.027, steps: 2, band: 0 });
    o.bolt(Y1, Z1, 0.034, 0.012, { x: 0.096, kind: "bare", hex: 0x8a959c, high: 0.006 });
    // On one side its name, on the other what he knows from the table: a bolt of lightning on black, and slits for the air.
    o.stamp("СЕВЕР", 0.285, -0.0125, 0.0255, 0.166, { side: 1, kind: "paint", hex: TONE.black, fat: 0.18 });
    o.slab("poly", BLACK, disc(0.176, 0, 0.043, 16), 0.003, { x: -0.0837, side: -1, bevel: 0.0008, steps: 1, band: 0 }).slab("paint", 0xb9862a, [[0.008, -0.03], [-0.017, 0.005], [-0.002, 0.005], [-0.008, 0.03], [0.017, -0.006], [0.002, -0.006]].map(([a, b]) => [a + 0.176, b]), 0.0016, { x: -0.0856, side: -1, bevel: 0.0003, steps: 1, band: 0 });
    for (let i = 0; i < 4; i++) o.slab("poly", BLACK, [[-0.032, -0.0042], [0.032, -0.0042], [0.032, 0.0042], [-0.032, 0.0042]].map(([a, b]) => [0.268 + a * 0.95 + b * 0.33, -0.027 + i * 0.018 + b * 0.95 - a * 0.33]), 0.0016, { x: -0.0834, side: -1, bevel: 0.0003, steps: 1, band: 0 });
    o.slab("paint", RED, [[0.09, 0.034], [0.03, 0.03], [0.034, 0.044, 0.008], [0.084, 0.052, 0.008]], 0.018, { bevel: 0.003, steps: 1, band: 0 });
  },
};
