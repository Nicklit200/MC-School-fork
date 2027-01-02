// His two knives. The first one he has split from a flint: dark like glass, struck into shape flake by flake, tied into a piece of a branch with a strip of cloth. The other one comes from the army: a black blade
// with a clipped point, a groove and a saw on its back, its edge ground bright, a guard, rings of leather pressed together, and a cord around them. Told as [along the handle, down to the edge].
import { TONE } from "./gunmetal.js";
import { die, mix, on, smooth, span } from "./bladeforge.js";

const { PI: P, abs, floor, max, min, sin } = Math;

// ---------- split from a stone ----------
const FLINT = 0x20262c, THIN = 0x39434a, BRANCH = 0x3a2415, CUT = 0x80603c, LINEN = 0x6d654f, THREAD = 0x7c2015;
export const BRANCHED = smooth([[-0.146, 0.03, 0.0175, 0.026], [-0.133, 0.0265, 0.0225, 0.0335], [-0.1, 0.0125, 0.0215, 0.0315], [-0.045, 0.0005, 0.019, 0.0275], [0.02, -0.002, 0.0192, 0.027], [0.08, 0.001, 0.0212, 0.0295], [0.118, 0.002, 0.0222, 0.031], [0.14, 0.002, 0.0195, 0.0275]], 44);
// Both its sides from the neck to the point, with small bites along them.
const BACK0 = smooth([[0.1, -0.027], [0.14, -0.031], [0.2, -0.0385], [0.3, -0.043], [0.4, -0.0405], [0.5, -0.0295], [0.57, -0.011], [0.612, 0.012]], 92), BELLY0 = smooth([[0.1, 0.031], [0.14, 0.036], [0.2, 0.05], [0.29, 0.0625], [0.39, 0.0625], [0.49, 0.0495], [0.57, 0.0285], [0.612, 0.012]], 92);
const bitten = (l, s, seed) => l.map(([y, z], i) => [y + (i && i < l.length - 1 ? 0.0012 * (die(i * 5 + seed) - 0.5) : 0), z - s * (0.0006 + 0.0031 * die(i * 3 + seed) ** 2) * span(i, 2, 8) * span(l.length - 1 - i, 0, 5)]);
export const STONE = { back: bitten(BACK0, -1, 11), belly: bitten(BELLY0, 1, 4) };
const TONGUE = [[0.085, 0.02], [0.05, 0.012], [0.045, -0.01], [0.085, -0.02]], LINE = [...STONE.back, ...STONE.belly.slice(0, -1).reverse(), ...TONGUE];
// Half as thick as it is: a ridge a little behind its middle, both sides fall away from it in a bow.
const RIDGE = [[0.04, 0.009], [0.12, 0.0125], [0.22, 0.0148], [0.42, 0.0138], [0.54, 0.0095], [0.612, 0.0008]];
const high = (y, z) => { const a = on(BACK0, y)[1], b = on(BELLY0, y)[1], m = mix(a, b, 0.44), t = min(1, z < m ? (m - z) / (m - a + 1e-4) : (z - m) / (b - m + 1e-4)); return 0.0009 + on(RIDGE, y)[1] * max(0, 1 - t ** 1.5); };
// Long flakes, side by side from both edges to the middle, and small ones along the edges: so somebody works who has patience.
const FLAKES = [[0, 12, 0.56, 2], [1, 13, 0.5, 9], [0, 21, 0.11, 5], [1, 23, 0.11, 13]].flatMap(([belly, n, t, k]) => Array.from({ length: n }, (_, i) => { const y = mix(0.114, 0.6, (i + 0.5 + 0.95 * (die(i + k) - 0.5)) / n), a = on(BACK0, y)[1], b = on(BELLY0, y)[1], m = mix(a, b, 0.44); return [y, mix(belly ? b : a, m, t * (1 + 1.1 * (die(i * 3 + k) - 0.5)))]; }));
// One turn of the strip around the neck, and the red thread along its edge.
const turn = (o, y, n = 1) => { o.strip("tape", LINEN, BRANCHED, y, y + 0.0275 * n, { wide: 0.0275, high: 0.0042, dirt: 0.12 }); for (let i = 0; i < n; i++) o.cord(THREAD, BRANCHED, y + 0.018 + 0.0275 * i, y + 0.0225 + 0.0275 * i, { r: 0.0017, swell: 0.0036 }); return o; };
export const KNIFE = {
  haft(o) {
// Carved with the first splinter of the same stone: one sees every cut.
    o.haft("oiled", BRANCH, BRANCHED, { n: 9, every: 0.021, crease: 0.24, ends: [CUT, CUT], wear: 1.4, swell: (y, w) => 0.0042 * (die(floor(y * 48 + 20) * 7 + floor(w * 1.433) * 31) - 0.62), soil: [[0.06, 0.03, 0.4]] });
    turn(o.own("roll", [0.08, 0, 0]), 0.053, 2);
    for (let i = 0; i < 2; i++) turn(o.own("+turn" + i, [0.121 + i * 0.027, 0, 0]), 0.107 + i * 0.0275);
  },
  flint(o) {
    const q = o.own("blade", [0.15, 0, 0]);
    q.knap(FLINT, LINE, high, { spots: FLAKES, size: () => 0.045, seed: 6, tilt: 0.2, flat: 0.16, scoop: 0.62, ridge: 0.17 });
    // Along both edges it is struck once more, in small bites: there it is so thin that light comes through.
    for (const [l, s] of o.far ? [] : [[STONE.back, 1], [STONE.belly, -1]]) q.both("flint", THIN, l.slice(4).map(([y, z], i) => { const w = (0.005 + 0.0045 * die(i * 7 + s)) * span(l.length - 5 - i, 0, 12), dip = i % 2 ? 0.0011 : 0; return [0, 0.5, 1].map((v) => { const at = z + s * w * v; return [max(0.0002, v ? high(y, at) + 0.0011 - dip * v : 0.0002), y, at, v < 1 ? 0.7 : 0.1]; }); }), { crease: 0.9 });
  },
};

// ---------- from the army ----------
// So long is the straight part of its back, then the point is clipped. u: along it, from 0 at the guard to 1.
const Y0 = 0.108, CLIP = 0.408, TIP = [0.598, 0.0125], STRAIGHT = 0.58, TEETH = { from: 0.168, n: 11, pitch: 0.0182 };
const yOf = (u) => (u < STRAIGHT ? mix(Y0, CLIP, u / STRAIGHT) : mix(CLIP, TIP[0], (u - STRAIGHT) / (1 - STRAIGHT))), uOf = (y) => (STRAIGHT * (y - Y0)) / (CLIP - Y0);
// The saw is cut into the back: every tooth steep to the point and long to his hand.
const tooth = (y) => { const v = (y - TEETH.from) / TEETH.pitch; if (v < 0 || v >= TEETH.n) return 0; const f = v - floor(v); return 0.0085 * max(0, f < 0.06 ? f / 0.06 : 1 - (f - 0.06) / 0.66); };
const spine = (u) => { const y = yOf(u), v = span(u, STRAIGHT, 1); return [y, -0.034 + (TIP[1] + 0.034) * (v + 0.17 * sin(P * v) * v)]; }, CUTTING = smooth([[Y0, 0.0345], [0.17, 0.037], [0.27, 0.0395], [0.36, 0.041], [0.43, 0.0405], [0.49, 0.036], [0.54, 0.028], [0.575, 0.0195], TIP], 60), edge = (u) => [yOf(u), on(CUTTING, yOf(u))[1]];
const half = (u) => mix(0.0066, 0.0052, u) * (1 - 0.72 * span(u, 0.7, 1) ** 1.6);
// Where he puts the stone at the table: a place on the edge, s from 0 to 1, v: 0 the edge itself, 1 where the slope begins.
const slope = (u) => mix(0.0006, mix(0.0262, 0.034, span(u, 0.1, 0.6)), span(u, 0.07, 0.115)) * (1 - 0.1 * span(u, 0.75, 1));
export const whet = (s, v = 0) => { const [y, z] = edge(mix(0.1, 1, s)); return [y, z - 0.0045 * v]; };
// The edge as long as nobody has ground it: rough and brown, over both its slopes.
export const rough = (o) => o.both("steel", 0x33241b, Array.from({ length: 61 }, (_, i) => [-0.3, 0, 0.5, 1, 1.5, 2, 2.4].map((v, j) => { const s = i / 60, u = mix(0.1, 1, s), [y, z] = whet(s, v * (1 - 0.55 * span(s, 0.8, 1))), w = 0.0045 * max(0, v), h = half(u), deep = slope(u), x = w < 0.0046 ? w * 0.36 : 0.0016 + ((w - 0.0046) / (deep - 0.0046 + 1e-5)) * (h - 0.0016); return [j ? min(h + 0.0006, x) + 0.0011 + 0.0011 * die(i * 7 + j * 13) : 0.0002, y, z + (j ? 0 : 0.0008 * die(i * 3)), 0, 0.35 * die(i * 5 + j)]; })), { crease: 1.2, wear: 0 });
const GRIPPED = smooth([[-0.1, 0, 0.0212, 0.0292, 2.1], [-0.07, 0, 0.0226, 0.0312, 2.1], [-0.01, 0, 0.0236, 0.0324, 2.1], [0.05, 0, 0.0226, 0.0312, 2.1], [0.088, 0, 0.0208, 0.0288, 2.1]], 30), RING = 0.0134, LEATHERS = [0x2c1a10, 0x3a2416, 0x24150d];
export const ARMYKNIFE = {
  blade(o) {
    o.slab("steel", TONE.graphite, [[-0.13, -0.009], [Y0 + 0.004, -0.011], [Y0 + 0.004, 0.011], [-0.13, 0.009]], 0.0115, { bevel: 0.002 });
    o.ground({
      back: spine, edge, thick: half, grind: slope, keen: (u) => 0.0046 * span(u, 0.075, 0.12), notch: (u) => tooth(yOf(u)), grooves: [{ from: 0.05, to: 0.57, in: [0.0136, 0.0118], deep: 0.0027 }], n: 60, bevel: 0.0017, hue: { flat: TONE.graphite, slope: 0x7f8f9a, keen: 0xc4d6e2 },
      stops: Array.from({ length: TEETH.n }, (_, i) => [0, 0.03, 0.06, 0.4, 0.72, 0.999].map((f) => uOf(TEETH.from + (i + f) * TEETH.pitch))).flat().concat([STRAIGHT, STRAIGHT + 0.01, 0.07, 0.085, 0.1, 0.115]), slopes: { rub: 0.6, soot: [0.2, 0.108, 0.25] }, flats: { rub: 0.9 }, stuff: { slope: "bare" },
    });
    o.onto((y) => half(uOf(y)), (q) => { for (const s of [-1, 1]) q.stamp("СЕВЕР", s < 0 ? 0.15 : 0.2, -0.0045, 0.0094, 0, { side: s, kind: "bare", hex: 0x6a7379, fat: 0.13 }); }, 0.0004);
  },
  grip(o) {
    // Ring beside ring of leather, pressed together, three of them red.
    const n = 13, grooves = Array.from({ length: n + 1 }, (_, i) => -0.098 + i * RING), near = (y) => min(...grooves.map((g) => abs(y - g)));
    o.haft("hide", 0xffffff, GRIPPED, { n: 20, from: -0.1, to: 0.086, every: 0.02, ends: [null, null], brim: 0, swell: (y) => -0.0021 * max(0, 1 - near(y) / 0.0017), stops: grooves.flatMap((g) => [-0.0018, -0.0008, 0, 0.0008, 0.0018].map((d) => g + d)), wear: 0.4, tone: (x, y) => lin(LEATHERS[max(0, floor((y + 0.098) / RING)) % 3]), soil: grooves.map((g) => [g, 0.0018, 0.5]) });
    // The guard, bent a little forwards at both its ends, and the steel in which the tongue of the blade is riveted.
    o.slab("steel", TONE.slate, [[0.0865, -0.018, 0.01], [0.0885, -0.046, 0.02], [0.0965, -0.0605, 0.004], [0.1085, -0.0585, 0.005], [0.1085, -0.03, 0.02], [0.1085, 0.034, 0.02], [0.1105, 0.0645, 0.005], [0.0985, 0.0675, 0.005], [0.0885, 0.052, 0.02], [0.0865, 0.02, 0.01]], 0.037, { bevel: 0.0042, steps: 2 });
    o.haft("steel", TONE.slate, smooth([[-0.136, 0, 0.0195, 0.0268, 2.3], [-0.129, 0, 0.0235, 0.032, 2.3], [-0.109, 0, 0.0238, 0.0322, 2.3], [-0.099, 0, 0.0215, 0.0295, 2.2]], 16), { n: 18, every: 0.005, brim: 0.003, ends: [TONE.slate, TONE.slate] });
    for (const y of [-0.1005, 0.0825]) o.haft("brass", 0x6e4c24, GRIPPED, { from: max(-0.1, y), to: y + 0.0042, n: 20, swell: () => 0.0008, ends: [null, null], brim: 0, every: 0.01 });
    o.spike("bare", TONE.bare, [0, -0.1362, 0], [0, -1, 0], [[0.0068, 0], [0.006, 0.0022], [0, 0.0028]], { seg: 12 });
  },
  // Around its middle, turn beside turn: so it lies still in a wet hand.
  cord: (o) => o.own("+tie", [-0.006, 0, 0]).cord(0x444b2c, GRIPPED, -0.0585, 0.0475, { r: 0.0043, loose: 0.1 }),
};
const lin = (hex) => [16, 8, 0].map((s) => { const v = ((hex >> s) & 255) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
