// His axe: the one that hangs behind glass in every fire station. A slim handle of hickory that gets broad where the hand ends, a red head with a pick behind, its edge ground bright, and what the winters have left
// on it: paint that has chipped, leather around the grip, cord where the handle has split once, and a notch for every winter. Drawn with the brush of bladeforge.js, told as [along the handle, down to the edge].
import { TONE } from "./gunmetal.js";
import { dents, die, mix, on, slice, smooth, span } from "./bladeforge.js";

const { abs, max, min } = Math;
const HICKORY = 0x3f2513, END = 0x7d5630, RED = 0x6c190e, LEATHER = 0x261810, CORD = 0x5f5640;
// The handle: where its middle is, how thick it is across and to the edge, how square. His fist closes at the origin, and the foot keeps it from slipping off.
export const HAFT = smooth([[-0.137, 0.019, 0.0178, 0.031, 2.3], [-0.116, 0.0125, 0.0212, 0.0345, 2.3], [-0.085, 0.005, 0.0188, 0.0285, 2.2], [-0.03, 0, 0.0172, 0.0248, 2.1], [0.07, -0.003, 0.0168, 0.0245, 2.2], [0.22, -0.006, 0.0163, 0.0252, 2.4], [0.44, -0.005, 0.0163, 0.0265, 2.4], [0.6, -0.001, 0.0168, 0.0285, 2.3], [0.68, 0, 0.0175, 0.0295, 2.2], [0.76, 0, 0.0165, 0.0285, 2.1], [0.806, 0, 0.0155, 0.0268, 2]], 64);
// The head, cut after cut from the tip of the pick to the edge: [down, from, to, half as thick, how round its edge is].
const TOP = 0.0455, CUTS = smooth([[-0.2, 0.6635, 0.6685, 0.0012, 0], [-0.176, 0.6635, 0.6865, 0.0062, 0], [-0.13, 0.6645, 0.7095, 0.0112, 0], [-0.085, 0.6645, 0.7275, 0.015, 0], [-0.05, 0.6605, 0.7385, 0.0188, 0], [-0.03, 0.6575, 0.742, 0.0234, 0], [0, 0.656, 0.7435, 0.0262, 0], [0.03, 0.6575, 0.742, 0.0234, 0], [0.052, 0.6585, 0.742, 0.0178, 0.001], [0.09, 0.6525, 0.7435, 0.0122, 0.003], [0.135, 0.631, 0.752, 0.0094, 0.007], [0.175, 0.6005, 0.7645, 0.0076, 0.0125], [0.212, 0.566, 0.7775, 0.0056, 0.0185], [0.25, 0.544, 0.788, 0.0004, 0.024]], 78).map(([z, a, b, ...q]) => [z, a + TOP, b + TOP, ...q]);
const BARED = -0.156, GROUND = 0.2105, KEEN = 0.2425, dent = dents(0.021, 0.0008, 5), at = (z) => on(CUTS, z), cut = ([z, y0, y1, h, bow], more) => slice(z, y0, y1, h, { b: 0.0052, bow, n: 10, ...more }), row = (a, b) => [at(a), ...CUTS.filter(([z]) => z > a + 0.001 && z < b - 0.001), at(b)];
// How thick it is at a place, for what is painted on it.
const high = (y, z) => at(z)[3];
// A notch for every winter, on the side he looks at.
const YEARS = [0.352, 0.367, 0.382, 0.397, 0.412], notches = (y, w) => { const side = max(0, 1 - abs(w - 4.71) / 0.62); return side ? -0.0042 * min(1, side * 1.8) * max(0, ...YEARS.map((a) => 1 - abs(y - a) / 0.0042)) : 0; };
// Where the red has gone: along the ground edge, and where it has met stones.
const chipped = (y, z) => min(0.66, 0.16 + 0.3 * span(z, 0.1, GROUND) + 0.4 * span(z, GROUND - 0.018, GROUND) + 0.45 * span(-z, 0.09, -BARED));

// A place on its edge: s from below up, 0 to 1, v: 0 the edge itself, 1 where the grinding begins. He rubs along there at the table, see kits/tools.js.
export const rim = (s, v) => { const z = mix(0.25, GROUND, v), [, a, b, , bow] = at(z), t = 2 * s - 1; return [mix(a, b, s), z - bow * t * t]; };
// Rust and dried mud over the edge as long as nobody has ground it, from v to w.
export const crust = (o, v, w, seed) => { const rough = dents(0.011, 0.0016, seed), z = (u) => mix(0.2507, GROUND - 0.003, u); return o.billet("steel", 0x33231a, row(z(w), z(v)).map(([c, a, b, h, bow]) => cut([c, a - 0.0015, b + 0.0015, h + 0.0021 + 0.0005 * die(c * 900 + seed), bow], { b: 0.0008, n: 30, band: 0.001, dent: rough })), { wear: 0.25, dirt: 0.3 }); };

export const AXE = {
  haft(o) {
    o.haft("oiled", HICKORY, HAFT, { n: 20, ends: [END, END], swell: notches, stops: YEARS.flatMap((y) => [-0.0042, -0.0016, 0, 0.0016, 0.0042].map((d) => y + d)), rub: 0.8, soil: [[0.695, 0.02, 0.6], [0.12, 0.03, 0.35], [-0.08, 0.02, 0.4]] });
    o.strip("hide", LEATHER, HAFT, -0.082, 0.118, { wide: 0.0245, high: 0.0032 });
    for (const y of [-0.084, 0.108]) o.cord(CORD, HAFT, y, y + 0.015, { r: 0.0026 });
    // Here it has split once.
    o.cord(CORD, HAFT, 0.612, 0.692, { r: 0.0035 });
  },
  head(o) {
    o.billet("bare", 0x76828a, row(-0.2, BARED).map((c) => cut(c)), { lids: [1, 0], dirt: 0.06, rub: 0.7 });
    o.billet("paint", RED, row(BARED, GROUND).map((c) => cut(c, { dent }).map(([x, y, z]) => [x, y, z, chipped(y, z), 0.5 * max(0, 1 - abs(z) / 0.05) * (abs(x) < 0.02 ? 1 : 0)])), { lids: [0, 0], dirt: 0.08 });
    // Ground: first the long slope, dull from the stone, then the edge itself.
    o.billet("bare", 0x86949e, row(GROUND, KEEN).map((c) => cut(c, { b: 0.0016 })), { lids: [0, 0], wear: 0.5, down: true, rub: 0.5 });
    o.billet("bare", 0xc2d2de, row(KEEN, 0.25).map((c) => cut(c, { b: 0.0006 })), { lids: [0, 0], wear: 0.4, down: true });
    o.onto(high, (q) => { for (const s of [-1, 1]) q.stamp("ПЧ-7", s < 0 ? 0.712 : 0.776, 0.079, 0.0172, 0, { kind: "paint", hex: TONE.chalk, side: s, fat: 0.18 }); });
    // The wedge that holds it.
    o.own("wedge", [0.8, 0, 0]).slab("steel", TONE.slate, [[0.79, -0.019], [0.8085, -0.019], [0.8085, 0.019], [0.79, 0.019]], 0.0042, { bevel: 0.001 });
  },
};
