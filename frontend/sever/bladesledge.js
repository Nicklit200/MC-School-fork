// What is heavy and sits on a long handle: the sledgehammer, the pick, and the pick of titanium that nobody makes any more. A block of forged iron whose faces have been beaten wide and bright, held by blue tape and a
// wedge; an arc of steel that goes through a collar and ends in a point and in a chisel; and the same arc again, longer, in the colours titanium takes in the fire. Told as [along the handle, down to the edge].
import { dents, die, mix, on, slice, smooth, span } from "./bladeforge.js";

const { PI: P, abs, cos, max, min, sin } = Math;
const OAK = 0x4a3019, END = 0x85643c, BLUE = 0x1d3c5e, IRON = 0x2b3033, FACE = 0x8b979f, CORD = 0x4d4534;

// ---------- the sledgehammer ----------
const HANDLE = smooth([[-0.137, 0.005, 0.0188, 0.0248, 2.2], [-0.118, 0.0035, 0.022, 0.029, 2.2], [-0.088, 0.001, 0.0202, 0.0258, 2.2], [-0.03, 0, 0.0184, 0.0226, 2.2], [0.1, -0.001, 0.0176, 0.022, 2.2], [0.4, -0.001, 0.0174, 0.0224, 2.3], [0.62, 0, 0.0182, 0.0236, 2.3], [0.72, 0, 0.0196, 0.0256, 2.2], [0.8, 0, 0.0204, 0.0264, 2.2], [0.88, 0, 0.0204, 0.0264, 2.2]], 56);
// The head: where its middle is on the handle, and half of it, cut after cut from the eye to the face: [down, half as high, half as thick, how much of its corners is broken].
export const MID = 0.79, TOP = 0.846;
const HALF = [[0, 0.0562, 0.0536, 0.017], [0.034, 0.0562, 0.0536, 0.017], [0.046, 0.0548, 0.0518, 0.018], [0.056, 0.054, 0.0508, 0.0185], [0.095, 0.054, 0.0508, 0.0185], [0.108, 0.0552, 0.052, 0.018], [0.117, 0.0572, 0.054, 0.017], [0.1325, 0.0578, 0.0546, 0.017], [0.1385, 0.0556, 0.0524, 0.016], [0.1425, 0.0508, 0.0476, 0.014]];
const beaten = dents(0.026, 0.0011, 21), block = ([z, a, h, b], more) => slice(z, MID - a, MID + a, h, { b, n: 7, ...more });
// Its upper end is split in two, and the wedge drives both halves apart. d: 1 or -1, which of them.
const SPLIT0 = 0.838, SPLIT1 = 0.876, LEAN = 0.1;
export const half = (o, d) => {
  const rows = [SPLIT0, 0.849, 0.86, 0.869, SPLIT1].map((y, i) => { const k = [1, 1, 0.99, 0.965, 0.9][i], off = LEAN * (y - SPLIT0), [, , a, b] = on(HANDLE, y); return [...Array.from({ length: 9 }, (_, j) => { const w = (j / 8) * P; return [cos(w) * a * k, y, d * (off + sin(w) * b * k)]; }), [-a * k * 0.6, y, d * off], [a * k * 0.6, y, d * off]]; });
  o.web("oiled", OAK, rows, { round: true, crease: 0.9, wear: 0.5 });
  const end = rows.at(-1), c = [0, SPLIT1, d * (LEAN * (SPLIT1 - SPLIT0) + 0.011)];
  return o.web("oiled", END, [end, end.map(() => c)], { round: true, out: [0, 1, 0], wear: 0 });
};
export const SLEDGE = {
  plank(o) {
    o.haft("oiled", OAK, HANDLE, { n: 18, to: SPLIT0 + 0.002, ends: [END, null], soil: [[0.735, 0.025, 0.6], [0, 0.12, 0.18]], rub: 0.8 });
    half(o.own("near", [SPLIT0, 0, 0]), 1); half(o.own("far", [SPLIT0, 0, 0]), -1);
  },
  head(o) {
    const list = [...HALF.slice(1).reverse().map(([z, ...q]) => [-z, ...q]), ...HALF], inner = smooth(list.filter(([z]) => abs(z) < 0.12), 40), sides = (l) => l.map((c) => block(c, { dent: beaten }));
    o.billet("steel", IRON, sides(inner), { lids: [0, 0], rub: 1.1, dirt: 0.05 });
    // Both faces have struck a lot: bright, a little crowned, their rims beaten over.
    for (const s of [-1, 1]) {
      const rim = HALF.slice(6).map(([z, ...q]) => [s * z, ...q]), face = block([s * 0.1425, 0.0508, 0.0476, 0.014]), heart = [0, MID, s * 0.146], ring = (u) => face.map((p, i) => [0, 1, 2].map((c) => mix(heart[c], p[c], u) + (c === 2 && u < 1 ? s * 0.0009 * (die(i * 7 + u * 31) - 0.5) : 0)));
      o.billet("bare", FACE, (s > 0 ? rim : rim.reverse()).map((c) => block(c)), { lids: [0, 0], wear: 0.6, rub: 0.7 });
      o.web("bare", FACE, [1, 0.8, 0.55, 0.28, 0].map(ring), { round: true, out: [0, 0, s], wear: 0.3, dirt: 0.03 });
    }
    // So heavy it is.
    o.onto((y, z) => on(HALF, abs(z))[2], (q) => { for (const s of [-1, 1]) q.stamp("8 КГ", s < 0 ? 0.762 : 0.818, 0.072, 0.0165, 0, { side: s, kind: "bare", hex: 0x5d686f, fat: 0.17 }); });
  },
  // Blue tape below the head, and around the grip.
  tape(o) { const q = o.own("+neck", [0.69, 0, 0]), g = o.own("+grip", [0, 0, 0]); q.strip("poly", BLUE, HANDLE, 0.645, 0.738, { wide: 0.0185, high: 0.0024, rub: 2 }); g.strip("poly", BLUE, HANDLE, -0.092, 0.118, { wide: 0.0185, high: 0.0024, rub: 2 }); },
  wedge: (o) => o.own("wedge", [0.86, 0, 0]).slab("bare", 0x7b868d, [[0.8, -0.0009], [0.874, -0.0052, 0.0015], [0.8815, -0.0044, 0.0015], [0.8815, 0.0044, 0.0015], [0.874, 0.0052, 0.0015], [0.8, 0.0009]], 0.0375, { bevel: 0.0014, steps: 1 }),
};

// ---------- the pick ----------
const HELVE = smooth([[-0.137, 0.012, 0.018, 0.0295, 2.2], [-0.116, 0.008, 0.0213, 0.0328, 2.2], [-0.085, 0.003, 0.0188, 0.0274, 2.2], [-0.03, 0, 0.0174, 0.0244, 2.1], [0.07, -0.002, 0.0168, 0.0242, 2.2], [0.3, -0.004, 0.0166, 0.0248, 2.3], [0.52, -0.001, 0.0176, 0.0264, 2.3], [0.64, 0, 0.021, 0.0312, 2.4], [0.73, 0, 0.0232, 0.0345, 2.5], [0.823, 0, 0.0232, 0.0345, 2.5]], 56);
// The arc of steel: around this point of the handle, so wide, so far to each side. It is pulled through the handle along itself, see kits/tools.js.
export const HUB = [0.3, 0], BOW = 0.42, REACH = 0.68;
// One cut through it. u: from -1, the chisel, to 1, the point. high, thick: half of it in its middle.
function arc(u, { hub, bow, reach, high, thick }, dent) {
  const t = abs(u), w = u * reach, chisel = u < 0, a = max(0.0005, high * (1 - t ** (chisel ? 1.9 : 2.1))), h = chisel ? mix(thick, thick * 1.12, span(t, 0.6, 1)) * (1 - 0.16 * sin(P * min(1, t * 1.2))) : max(0.0005, thick * (1 - t ** 1.9)), c = min(a, h) * 0.42;
  // Beside every corner a second one where nobody rubs it any more.
  const e = min(0.005, (a - c) * 0.5), f = min(0.005, (h - c) * 0.5), ring = [[h, c - a], [h, c + e - a], [h, a - c - e], [h, a - c], [h - c, a], [h - c - f, a], [c + f - h, a], [c - h, a], [-h, a - c], [-h, a - c - e], [-h, c + e - a], [-h, c - a], [c - h, -a], [c + f - h, -a], [h - c - f, -a], [h - c, -a]];
  return ring.map(([x, p], i) => { const sunk = dent && i % 8 < 4 ? min(h * 0.3, dent(u * reach * bow, p)) : 0, r = bow - p; return [x - Math.sign(x) * sunk, hub[0] + r * cos(w), hub[1] + r * sin(w)]; });
}
export const horn = (u, { hub, bow, reach } = { hub: HUB, bow: BOW, reach: REACH }) => [hub[0] + bow * cos(u * reach), hub[1] + bow * sin(u * reach)];
function bowed(o, kind, hex, from, to, n, shape, more) { return o.web(kind, hex, Array.from({ length: n + 1 }, (_, i) => arc(mix(from, to, i / n), shape, more.dent)), { round: true, crease: 0.42, ...more }); }
// The iron around the end of the handle, and the bolt that holds the arc in it.
function collar(o, line, a, b, hex, kind = "steel") {
  o.haft(kind, hex, line, { from: a, to: b, n: 22, every: 0.03, brim: 0.002, swell: () => 0.0042, ends: [hex, hex], rub: 1.1 });
  for (const y of [a, b - 0.0105]) o.haft(kind, hex, line, { from: y, to: y + 0.0105, n: 22, every: 0.01, brim: 0.002, swell: () => 0.0066, ends: [hex, hex], rub: 1.2 });
  return o;
}
export const PICK = {
  haft(o) {
    o.haft("oiled", OAK, HELVE, { n: 20, ends: [END, END], soil: [[0.655, 0.025, 0.6], [0, 0.12, 0.18]], rub: 0.8 });
    o.cord(CORD, HELVE, -0.083, 0.116, { r: 0.0037 });
    collar(o, HELVE, 0.664, 0.776, IRON);
    o.own("peg", [0.72, 0, -0.03]).bolt(0.72, 0, 0.0108, 0.0575, { kind: "bare", hex: 0x6d777e, high: 0.0032 });
  },
  stone(o) {
    const s = o.own("sickle", [...HUB, 0]), shape = { hub: HUB, bow: BOW, reach: REACH, high: 0.0295, thick: 0.0205 };
    bowed(s, "steel", IRON, -0.74, 0.7, 44, shape, { dent: dents(0.022, 0.001, 33), rub: 1.1, dirt: 0.04 });
    // Both its ends are ground.
    bowed(s, "bare", 0x77838b, 0.7, 1, 12, shape, { wear: 0.6, rub: 0.7 }); bowed(s, "bare", 0x77838b, -1, -0.74, 12, shape, { wear: 0.6, rub: 0.7 });
  },
};

// ---------- the pick of titanium ----------
// It was in the fire: blue around the collar, then violet, straw, and at its ends as pale as ice.
const COLOURS = [[0, 0.03, 0.12, 0.3], [0.22, 0.05, 0.18, 0.42], [0.42, 0.16, 0.13, 0.4], [0.58, 0.36, 0.2, 0.3], [0.7, 0.5, 0.38, 0.2], [0.84, 0.42, 0.52, 0.6], [1, 0.6, 0.74, 0.86]];
const LONGER = smooth([[-0.137, 0.01, 0.0185, 0.029, 2.2], [-0.116, 0.007, 0.022, 0.033, 2.2], [-0.085, 0.002, 0.02, 0.0285, 2.2], [0, 0, 0.0186, 0.0256, 2.2], [0.3, -0.002, 0.0182, 0.0262, 2.3], [0.56, 0, 0.0196, 0.029, 2.3], [0.7, 0, 0.0252, 0.037, 2.5], [0.79, 0, 0.0262, 0.0388, 2.5], [0.852, 0, 0.0258, 0.038, 2.5]], 56);
export const TITANPICK = {
  haft(o) {
    o.haft("oiled", 0x1f1714, LONGER, { n: 20, ends: [0x3c2d22, 0x3c2d22], rub: 0.9 });
    o.strip("hide", 0x17110f, LONGER, -0.088, 0.142, { wide: 0.0245, high: 0.0032 });
    for (const y of [-0.0985, 0.138]) o.haft("bare", 0x3c6ea0, LONGER, { from: y, to: y + 0.012, n: 20, every: 0.01, brim: 0.002, swell: () => 0.0052, ends: [0x3c6ea0, 0x3c6ea0] });
    collar(o, LONGER, 0.702, 0.842, 0x2f5f92, "bare");
    o.bolt(0.772, 0, 0.0128, 0.0665, { kind: "bare", hex: 0xa9c6da, high: 0.0036 });
  },
  head(o) {
    const shape = { hub: [0.152, 0], bow: 0.62, reach: 0.7, high: 0.0355, thick: 0.0225 }, hue = (x, y, z) => { const u = abs(Math.atan2(z, y - shape.hub[0])) / shape.reach, i = max(1, COLOURS.findIndex(([v]) => v >= u)), a = COLOURS[i - 1], b = COLOURS[i], k = span(u, a[0], b[0]); return [1, 2, 3].map((c) => mix(a[c], b[c], k)); };
    bowed(o, "bare", 0xffffff, -1, 1, 80, shape, { tone: hue, rub: 0.55, wear: 0.8 });
  },
};
