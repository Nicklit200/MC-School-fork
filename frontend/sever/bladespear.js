// The spear he makes from a crooked branch and a blade, and the pitchfork of the farmer. A long dark shaft with the knots still in it, leather where both his hands lie, a leaf of steel that is let into the wood and
// tied with rope, and a red rag so that friends see him from afar. The fork: four slender tines that have been forged out of one piece. Told as [along the handle, down to the edge].
import { around, die, mix, on, smooth, span } from "./bladeforge.js";

const { PI: P, abs, cos, max, min, sin } = Math;
const BRANCH = 0x38241a, CUT = 0x7a5a38, LEATHER = 0x281a12, HEMP = 0x6c6248, RAG = 0x6e1a12;

// ---------- the spear ----------
// At the table there is no room for all of it: there the shaft is shorter by "more" between these two places, see tools.js in kits/.
export const STRETCH = { from: 0.12, to: 0.52, more: 0.72 };
const longer = (more) => (y) => y + more * span(y, STRETCH.from, STRETCH.to);
const SHAFT = smooth([[-0.125, 0.002, 0.0188], [-0.1, 0.001, 0.0198], [-0.03, 0.001, 0.0186], [0.12, 0, 0.018], [0.24, 0.002, 0.0176], [0.36, -0.001, 0.0172], [0.48, 0.0015, 0.0168], [0.58, 0, 0.0162], [0.63, 0, 0.0138]], 44), KNOTS = [[0.02, 4.1, 0.0026], [0.2, 4.9, 0.0034], [0.31, 1.6, 0.003], [0.405, 4.4, 0.003], [0.49, 2.4, 0.0026]];
const line = (more) => { const to = longer(more); return SHAFT.map(([y, z, r]) => [to(y), z, r, r]); };
const LEAF = smooth([[0.6, 0.0092], [0.626, 0.0102], [0.648, 0.0165], [0.668, 0.0282], [0.69, 0.0325], [0.718, 0.0322], [0.76, 0.0262], [0.81, 0.0176], [0.86, 0.0072], [0.892, 0.0001]], 40);
export const TURNS = [0.548, 0.567, 0.586, 0.605, 0.624];
// Where its edge is: s from the socket to the point, side: the upper or the lower one.
export const edgeOf = (s, side = 1) => { const y = mix(0.65, 0.892, s); return [y, side * on(LEAF, y)[1]]; };
export const SPEAR = {
  shaft(o, more = STRETCH.more) {
    const l = line(more), to = longer(more), knots = KNOTS.map(([y, w, d]) => [to(y), w, d]);
    o.haft("oiled", BRANCH, l, { n: 13, every: more ? 0.03 : 0.018, crease: 0.35, ends: [CUT, null], stops: knots.flatMap(([y]) => [-0.016, -0.007, 0, 0.007, 0.016].map((d) => y + d)), swell: (y, w) => 0.0012 * (die(Math.floor(y * 31) * 5 + Math.floor(w * 2.07) * 11) - 0.5) + knots.reduce((s, [a, b, d]) => { const t = abs(w - b), q = Math.hypot((y - a) / 0.015, min(t, 2 * P - t) / 0.75); return s + d * max(0, 1 - q * q); }, 0), soil: knots.map(([y]) => [y, 0.012, 0.35]), wear: 0.8 });
    o.strip("hide", LEATHER, l, -0.062, 0.1, { wide: 0.0245, high: 0.0032, n: 13 });
    for (const y of [-0.0645, 0.0905]) o.cord(HEMP, l, y, y + 0.0125, { r: 0.0024 });
    // A rag, so that friends know him from afar.
    const y0 = to(0.5), r = on(l, y0)[2];
    o.strip("tape", RAG, l, y0 - 0.013, y0 + 0.013, { wide: 0.0125, high: 0.0036, n: 12, dirt: 0.12 });
    for (const [s, long, z] of [[1, 0.1, 0.5], [-1, 0.078, 1]]) o.cable("tape", RAG, smooth([[-r, y0, -0.004], [-r - 0.0075, y0 - 0.004 + s * 0.006, 0.004], [-r - 0.005, y0 - 0.01 - 0.3 * long, 0.014 + z * 0.012], [-r + 0.004 - z * 0.004, y0 - 0.016 - 0.66 * long, 0.022 + z * 0.018], [-r, y0 - 0.018 - long, 0.021 + z * 0.031]], 12), (u) => mix(0.0062, 0.0096, u), { n: 6, flat: 0.2, crease: 0.5, dirt: 0.14 });
    // His other hand takes it here.
    if (more) { o.strip("hide", LEATHER, l, 0.4, 0.55, { wide: 0.0245, high: 0.0032, n: 13 }); for (const y of [0.3975, 0.5405]) o.cord(HEMP, l, y, y + 0.0125, { r: 0.0024 }); }
  },
  tip(o, more = STRETCH.more) {
    const s = o.own("point", [0.64 + more, 0, 0]), ridge = (y) => on([[0.6, 0.0062], [0.64, 0.0074], [0.69, 0.0072], [0.8, 0.0052], [0.87, 0.0026], [0.892, 0.0002]], y)[1];
    for (const side of [-1, 1]) s.ground({ back: (u) => [mix(0.6, 0.892, u) + more, 0], edge: (u) => { const y = mix(0.6, 0.892, u); return [y + more, side * on(LEAF, y)[1]]; }, thick: (u) => ridge(mix(0.6, 0.892, u)), grind: (u) => on(LEAF, mix(0.6, 0.892, u))[1] * mix(0.1, 0.96, span(u, 0.1, 0.24)), keen: (u) => 0.0042 * span(u, 0.14, 0.24), spine: false, n: 36, hue: { flat: 0x363d42, slope: 0x6d7a84, keen: 0xc2d2de }, stuff: { slope: "bare" }, stops: [0.1, 0.13, 0.17, 0.21, 0.24, 0.3], slopes: { rub: 0.6, dirt: 0.04 }, hollow: 0.16, nick: (u) => (side > 0 ? 0.0016 * max(0, 1 - abs(u - 0.52) / 0.012) : 0.0013 * max(0, 1 - abs(u - 0.7) / 0.012)) });
    // Turn beside turn of rope, and below it the rag.
    const l = line(more), to = (y) => y + more;
    TURNS.forEach((y, i) => { const q = o.own("turn" + i, [to(y), 0, 0]), lean = 0.0018 * (i % 2 ? 1 : -1), R = 0.005; for (const h of [-1, 1]) q.cable("cord", h > 0 ? HEMP : 0x5e553e, Array.from({ length: 21 }, (_, k) => { const w = (k / 20) * 2 * P, p = around(l, to(y), w, R * 0.86); return [p[0], to(y) + h * 0.0047 + lean * cos(w), p[2]]; }), R, { n: 7, ends: false }); });
  },
};

// ---------- the pitchfork ----------
// His hand takes it at a third of its length. The socket of the tines is riveted onto it.
const POLE = smooth([[-0.385, 0.002, 0.0192], [-0.372, 0.002, 0.0208], [-0.2, 0, 0.0198], [0, 0, 0.0192], [0.4, 0.002, 0.0188], [0.8, 0, 0.0184], [1.06, 0, 0.0178], [1.12, 0, 0.0165]], 40).map(([y, z, r]) => [y, z, r, r]);
const TINE = (x) => smooth([[x * 0.12, 1.19, 0.001], [x * 0.62, 1.214, 0.002], [x * 0.96, 1.243, 0.004], [x, 1.285, 0.01], [x, 1.37, 0.021], [x, 1.46, 0.0215], [x, 1.55, 0.006], [x, 1.632, -0.027]], 26);
export const FORK = {
  pole(o) {
    o.haft("oiled", 0x4a3120, POLE, { n: 16, every: 0.04, ends: [CUT, null], soil: [[1.05, 0.03, 0.5], [0, 0.16, 0.16]], swell: (y, w) => 0.0006 * sin(w * 2 + y * 9) });
    for (const [a, b] of [[-0.09, 0.09], [0.36, 0.5]]) { o.strip("hide", LEATHER, POLE, a, b, { wide: 0.0255, high: 0.0031, n: 13 }); for (const y of [a - 0.0025, b - 0.0095]) o.cord(HEMP, POLE, y, y + 0.0125, { r: 0.0024 }); }
  },
  head(o) {
    const STEEL = 0x30363a;
    o.haft("steel", STEEL, smooth([[1.03, 0, 0.0232], [1.045, 0, 0.0228], [1.12, 0, 0.0208], [1.165, 0, 0.0165], [1.2, 0.001, 0.0128], [1.222, 0.002, 0.0118]], 20).map(([y, z, r]) => [y, z, r, r]), { n: 18, every: 0.012, ends: [STEEL, STEEL], brim: 0.0018 });
    for (const y of [1.032, 1.088]) o.haft("steel", STEEL, [[1.02, 0, 0.0232, 0.0232], [1.12, 0, 0.0212, 0.0212]], { from: y, to: y + 0.0085, n: 18, every: 0.01, brim: 0.0018, swell: () => 0.0022, ends: [STEEL, STEEL] });
    o.pin("bare", 0x737d83, 1.066, 0, 0.0052, 0.049);
    for (const x of [-0.132, -0.045, 0.045, 0.132]) { const l = TINE(x), r = (u) => mix(0.0088, 0.0066, span(u, 0, 0.6)) * (1 - 0.93 * span(u, 0.72, 1) ** 1.4); o.cable("steel", STEEL, l.slice(0, 19), (u) => r(u * 0.7), { n: 9, crease: 0.9, ends: false }); o.cable("bare", 0x8a96a0, l.slice(18), (u) => r(0.7 + 0.3 * u), { n: 9, crease: 0.9 }); }
  },
};
