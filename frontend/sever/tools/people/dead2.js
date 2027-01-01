// The special ones of the dead and the three who rule a place. Each of them has to be known from above, in the dark, by his outline and by one
// colour: so everything here is large, and what shines is a piece of its own. What the common dead are made of: dead.js. Who wears what:
// crowd2.js. How they hold themselves, and what swells or is taken from them: brood.js and the files of the bosses; x1, x2, x3 are their joints
// in the order of more in crowd2.js. Slots of our own: arms, neck, back, face, and the kind itself.
import { clamp, mix, smooth } from "../tracer.js";
import { blot, eight, half, hue, over, point, stroke } from "./cage.js";
import { PIECES as DEAD, both } from "./dead.js";
import { bonesArm, bonesHand, bonesHead, bonesLeg, bonesPants, bonesTrunk, foot, tube } from "./man.js";

const { PI, abs, cos, hypot, max, min, sin } = Math;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };
const flat = (l) => l.map((r) => eight(r)), mirror = (rows) => rows.map((r) => r.map(([x, y, z]) => [-x, y, z])), left = (f) => ([x, y, z]) => f([-x, y, z]), warp = (rows, f) => rows.map((r) => r.map((v, i) => f(v, i)));
const like = (id) => DEAD.find((p) => p.id === id), rowsOf = (id) => like(id).rows(0), grey = (v) => [v, v, v];
const on = (...names) => () => names.map((n) => (Array.isArray(n) ? n : [n, 1]));

// ---------- forms ----------
// Two directions across a line.
const across = (t, up = [0, 0, 1]) => { const s = unit(cross(abs(t[0] * up[0] + t[1] * up[1] + t[2] * up[2]) > 0.96 ? [1, 0, 0] : up, t)); return [s, cross(t, s)]; };
// A tube along a line of points [x, y, z, r, how much wider than thick]: a neck, a hose, a horn. r = 0: it ends in a point there.
const snake = (pts, n, up, turn = 0) => pts.map((p, i) => { const t = unit(sub(pts[min(pts.length - 1, i + 1)], pts[max(0, i - 1)])), [s, f] = across(t, up); return Array.from({ length: n }, (_, k) => { const q = turn + (k / n) * 2 * PI; return add(add(p, s, cos(q) * p[3] * (p[4] ?? 1)), f, sin(q) * p[3]); }); });
// What sits on a body: c: where, d: which way it looks, then rows of [how high, how wide]. It begins with its tip and is closed below, so many of
// them one after the other are one cage: between two of them there is no field.
const lump = (c, d, rows, n = 6, turn = 0, up, wide = () => 1) => { const [s, f] = across(unit(d), up), D = unit(d); return [...rows.map(([h, r, w = 1]) => Array.from({ length: n }, (_, k) => { const q = turn + (k / n) * 2 * PI; return add(add(add(c, D, h), s, cos(q) * r * w * wide(k)), f, sin(q) * r * wide(k)); })), point(n, add(c, D, rows[rows.length - 1][0] - 0.004))]; };
// A place on a cage: column i, row j and whatever is between them, and so far out of it. With it a stripe or a wound follows the body.
const spot = (R, i, j, out = 0) => { const W = R[0].length, a = Math.floor(i), b = clamp(Math.floor(j), 0, R.length - 2), u = i - a, v = j - b, q = (c, r) => R[r][((c % W) + W) % W], l = (s, t, k) => add(s, sub(t, s), k), lo = l(q(a, b), q(a + 1, b), u), hi = l(q(a, b + 1), q(a + 1, b + 1), u); return add(l(lo, hi, v), unit(cross(sub(l(q(a + 1, b), q(a + 1, b + 1), v), l(q(a, b), q(a, b + 1), v)), sub(hi, lo))), out); };
// A strip on it along a line of [column, row, half as wide in columns], pointed at both ends. cols: [share of the width, how high] for every column.
const strip = (R, line, cols) => line.map(([i, j, w]) => cols.map(([k, h]) => spot(R, i + k * w, j, h)));
// A boil: a low crater, wide at its foot and never round, and in it what shines. o: [where, direction, how wide, how high].
const lumpy = (i) => (k) => 1 + 0.17 * sin(k * 2.1 + i * 1.7);
const rim = ([c, d, r, h], i) => lump(c, d, [[h * 0.15, 0], [h * 0.62, r * 0.62], [h * 0.3, r * 0.94], [-r * 0.3, r * 1.3]], 6, i, undefined, lumpy(i)), pus = ([c, d, r, h], i) => lump(c, d, [[h * 1.05, 0], [h * 0.9, r * 0.34], [h * 0.42, r * 0.66]], 6, i, undefined, lumpy(i));

// ---------- colours ----------
// Everything that is his skin is painted bright and grey, his colour comes from the game.
const PALE = [0.9, 0.9, 0.88], STAIN = [0.6, 0.52, 0.5], RAW = [0.45, 0.12, 0.1], CLOTH = [0.93, 0.93, 0.92], SEAM = [0.58, 0.58, 0.58], SOOT = [0.3, 0.27, 0.26];
const spots = (p, seed, wide = 1) => { let v = 0; for (let i = 0; i < 9; i++) { const a = i * 2.4 + seed, y = (i * 0.618 + seed * 0.37) % 1; v = max(v, blot(p, [sin(a) * 0.13 * wide, 0.1 + y * 1.7, cos(a) * 0.1 * wide], [0.07 + (i % 3) * 0.03, 0.05 + (i % 4) * 0.03, 0.09].map((q) => q * wide))); } return v; };
const skin = (p, more = 0, seed = 1, wide = 1) => over(PALE, STAIN, clamp(0.5 * spots(p, seed, wide) + more));
// The edge of torn cloth: every corner hangs down by another length.
const ROUGH = [0.4, 1, 0.1, 0.75, 0.3, 0.95, 0.2, 0.85, 0.5, 1, 0.15, 0.7], rag = (r, long, seed = 0) => r.map(([x, y, z], i) => [x, y - long * ROUGH[(i + seed) % 12], z]);

// ---------- arms ----------
// Bare up to the shoulder. Those with a head of their own have their forearms from here as well.
const armPaint = ({ p }) => skin(p, 0.45 * stroke([abs(p[0]) - 0.212, p[1], p[2]], [[0.02, 1.3, 0.04], [0.02, 1.12, 0.036]], 0.012) + 0.35 * stroke([abs(p[0]) - 0.212, p[1], p[2]], [[0.012, 1.04, 0.03], [0, 0.84, 0.02]], 0.01), 3);
const arms = [
  { id: "arm-bare", for: "arms:bare", sides: true, size: [60, 80], soft: 0.3, rows: () => rowsOf("bare-arm"), bones: bonesArm, paint: armPaint, tint: "skin" },
];

// ---------- the spitter ----------
// A body bent like a hook, and on it a neck like that of a bird. x1: the neck, x2: the sack below his chin.
const HUNCH = [...warp(rowsOf("ribs").slice(0, 7), ([x, y, z]) => { const k = smooth(1.12, 1.36, y) * smooth(0.03, -0.1, z); return [x * (1 - 0.06 * k), y + 0.02 * k, z - 0.055 * k]; }), half(1.475, [[0, 0.088], [0.05, 0.088], [0.108, 0.06], [0.142, 0.006], [0.128, -0.068], [0.064, -0.135, 1.465], [0, -0.14, 1.46]]), half(1.51, [[0, 0.07], [0.034, 0.064], [0.06, 0.04], [0.074, 0], [0.066, -0.046], [0.038, -0.082], [0, -0.09]])];
const NECK = [[0, 1.37, -0.03, 0.092, 1.25], [0, 1.455, 0.008, 0.08, 1.15], [0, 1.53, 0.036, 0.06], [0, 1.65, 0.052, 0.053], [0, 1.77, 0.05, 0.05], [0, 1.88, 0.056, 0.05], [0, 1.97, 0.068, 0.058], [0, 2.03, 0.072, 0.06]];
const bonesNeck = ([, y]) => [["torso", 1 - smooth(1.4, 1.53, y)], ["x1", smooth(1.4, 1.53, y)]];
const SPIN = [1.43, 1.51, 1.6, 1.69, 1.78, 1.87].map((y) => { let i = 0; while (NECK[i + 1][1] < y) i++; const t = (y - NECK[i][1]) / (NECK[i + 1][1] - NECK[i][1]); return [0, y, mix(NECK[i][2] - NECK[i][3], NECK[i + 1][2] - NECK[i + 1][3], t)]; });
// The sack hangs from his jaw down on his chest, full and heavy at the bottom.
const SACK = [[0, 1.4, 0.15, 0], [0, 1.415, 0.155, 0.1], [0, 1.47, 0.17, 0.185], [0, 1.56, 0.17, 0.225], [0, 1.66, 0.155, 0.2], [0, 1.77, 0.135, 0.13], [0, 1.87, 0.12, 0.075], [0, 1.95, 0.12, 0.045]];
const sack = () => SACK.map(([x, y, z, r], j) => (r ? Array.from({ length: 10 }, (_, k) => { const a = (k / 10) * 2 * PI, b = 1 + 0.05 * sin(2 * a + j) + 0.04 * sin(3 * a - j * 1.7); return [x + sin(a) * r * b * 1.06, y + 0.012 * sin(3 * a + j), z + cos(a) * r * b * (cos(a) > 0 ? 0.92 : 0.74)]; }) : point(10, [x, y, z])));
const BOILS = [[[-0.075, 1.385, -0.172], [-0.3, 0.55, -1], 0.088, 0.085], [[0.085, 1.29, -0.168], [0.35, 0.2, -1], 0.105, 0.1], [[-0.05, 1.2, -0.135], [-0.25, -0.1, -1], 0.075, 0.07], [[0.1, 1.43, -0.1], [0.5, 1, -0.55], 0.066, 0.06], [[-0.14, 1.28, -0.095], [-1, 0.2, -0.7], 0.05, 0.05]];
const BLISTERS = [[[0.12, 1.66, 0.27], [0.5, 0.35, 0.8], 0.05, 0.035], [[-0.13, 1.52, 0.31], [-0.55, 0.05, 0.9], 0.06, 0.04], [[0.19, 1.5, 0.19], [1, 0, 0.2], 0.045, 0.03], [[-0.16, 1.68, 0.14], [-1, 0.45, 0], 0.045, 0.03]];
const VEST = [
  rag(half(0.94, [[0, 0.104], [0.058, 0.11], [0.122, 0.082], [0.15, 0.004], [0.13, -0.068], [0.06, -0.104], [0, -0.098]]), 0.09, 3),
  half(1.02, [[0, 0.09], [0.058, 0.098], [0.118, 0.076], [0.143, 0.002], [0.126, -0.066], [0.058, -0.1], [0, -0.094]]),
  half(1.1, [[0, 0.072], [0.052, 0.082], [0.106, 0.064], [0.128, 0.002], [0.114, -0.064], [0.056, -0.1], [0, -0.092]]),
  half(1.24, [[0, 0.122], [0.06, 0.132], [0.128, 0.1], [0.156, 0.01], [0.146, -0.08], [0.066, -0.13, 1.19], [0, -0.126, 1.14]]),
  half(1.36, [[0, 0.13], [0.062, 0.142], [0.12, 0.112], [0.157, 0.04, 1.34], [0.166, -0.02, 1.28], [0.07, -0.135, 1.2], [0, -0.13, 1.145]]),
  half(1.46, [[0, 0.106, 1.41], [0.06, 0.112, 1.45], [0.1, 0.086, 1.475], [0.15, 0.046, 1.35], [0.17, -0.02, 1.285], [0.07, -0.136, 1.205], [0, -0.128, 1.15]]),
];
const glow1 = (p, list, far) => list.reduce((v, [c, , r]) => max(v, blot(p, c, [r * far, r * far, r * far])), 0);
const spitter = [
  { id: "hunch", for: "body:hunch", size: [110, 100], soft: 0.3, rows: () => HUNCH, bones: bonesTrunk, paint: ({ p }) => skin(p, 0.7 * smooth(0, -0.05, p[2]) * stroke([abs(p[0]), p[1], p[2]], [[0.05, 1.18, -0.12], [0.13, 1.3, -0.11]], 0.02) + 0.5 * smooth(0, 0.05, p[2]) * stroke([0, p[1], 0], [[0, 1.3, 0]], 0.02), 1).map((c, i) => c * mix(1, [0.66, 0.78, 0.5][i], glow1(p, BOILS, 2.4))), tint: "skin" },
  { id: "hunch-vest", for: "body:hunch", size: [90, 70], soft: 0.3, rows: () => VEST, bones: bonesTrunk, paint: ({ p, v }) => over(CLOTH, SEAM, 0.55 * smooth(0.97, 1, v) + 0.5 * blot(p, [-0.08, 1.02, 0.1], [0.1, 0.08, 0.2])), tint: "body" },
  { id: "bird-neck", for: "neck:bird", size: [60, 90], soft: 0.3, rows: () => snake(NECK, 8, [0, 0, 1], PI / 8), bones: bonesNeck, paint: ({ p, j, b }) => skin(p, 0.25 + 0.3 * abs(sin((p[1] - 1.38) * 26)) * smooth(-0.02, 0.06, p[2] - 0.03), 5), tint: "skin" },
  // Every joint of his neck stands out.
  { id: "bird-spine", for: "neck:bird", size: [28, 90], soft: 0.1, rows: () => SPIN.flatMap(([x, y, z], i) => lump([x, y, z + 0.004], [0, 0.55, -1], [[0.046 - i * 0.003, 0], [0.018, 0.02], [-0.014, 0.034]], 4, 0, [0, 1, 0])), bones: bonesNeck, paint: ({ b, j }) => over([0.96, 0.95, 0.9], STAIN, j % 4 === 1 ? b : j % 4 ? 1 : 0), tint: "skin" },
  { id: "sack", for: "neck:bird", size: [90, 70], soft: 0.3, rows: sack, bones: on("x2"), deep: 0.5, paint: ({ p }) => { let d = 0; for (let i = 0; i < 5; i++) { const a = i * 1.35 - 2.5; d = max(d, stroke(p, [[sin(a) * 0.06, 1.86, 0.11 + cos(a) * 0.05], [sin(a + 0.15) * 0.2, 1.66, 0.155 + cos(a + 0.15) * 0.18], [sin(a - 0.1) * 0.225, 1.53, 0.17 + cos(a - 0.1) * 0.2]], 0.016)); } return over(over([0.5, 0.6, 0.42], [1, 1, 0.86], smooth(1.78, 1.5, p[1])), [0.2, 0.34, 0.14], 0.85 * d + 0.7 * smooth(1.72, 1.92, p[1])); }, tint: "sack" },
  { id: "boils", for: "neck:bird", size: [48, 110], soft: 0.25, rows: () => BOILS.flatMap(rim), bones: bonesTrunk, paint: ({ j }) => [[0.34, 0.4, 0.17], [0.44, 0.5, 0.24], [0.74, 0.73, 0.56]][min(2, j % 5)], tint: "skin" },
  { id: "blisters", for: "neck:bird", size: [36, 90], soft: 0.25, rows: () => [...BOILS, ...BLISTERS].flatMap(pus), bones: (p) => (p[2] > 0.06 ? [["x2", 1]] : bonesTrunk(p)), paint: ({ j }) => (j % 4 ? [0.84, 0.9, 0.7] : [1, 1, 0.92]), tint: "pus" },
];

// ---------- the bloater ----------
// As wide as he is tall to his shoulders. x1: the belly. It hangs over his belt, one side lower than the other.
const BULK = [[0.6, 0.12, 0.2, 0.12], [0.62, 0.34, 0.3, 0.22], [0.68, 0.46, 0.41, 0.29], [0.77, 0.5, 0.45, 0.31], [0.845, 0.475, 0.425, 0.3], [0.93, 0.53, 0.5, 0.33], [1.06, 0.5, 0.48, 0.31], [1.19, 0.42, 0.4, 0.27], [1.31, 0.3, 0.29, 0.2], [1.39, 0.15, 0.16, 0.1]];
const bulk = (a, t) => { const i = min(BULK.length - 2, Math.floor(t)), k = t - i, [y, w, f, b] = BULK[i].map((v, c) => mix(v, BULK[i + 1][c], k)), q = 1 + 0.035 * sin(2 * a + 0.8) + 0.03 * sin(3 * a + t * 1.4); return [sin(a) * w * q, y - 0.045 * sin(a) * smooth(1.2, 0.8, y) + 0.012 * sin(3 * a + t), 0.05 + cos(a) * (cos(a) > 0 ? f : b) * q]; };
const BELLY = [point(14, [0.0, 0.6, 0.1]), ...BULK.map((_, j) => Array.from({ length: 14 }, (_, k) => bulk((k / 14) * 2 * PI, j))), point(14, [0, 1.41, 0.05])];
// He will burst here: a rip from his breast down to the navel, and through it one sees the fire.
const RIP = [[0.3, 9.1, 0], [0.24, 8.5, 0.2], [0.36, 7.95, 0.34], [0.16, 7.3, 0.28], [0.22, 6.55, 0.4], [0.02, 5.9, 0.22], [0.1, 4.7, 0]];
const SORES = [[-0.78, 6.4, 0.13], [0.95, 6.9, 0.085], [1.35, 5.6, 0.125], [0.72, 3.9, 0.095], [-1.6, 5.5, 0.105], [-0.6, 3.4, 0.08], [2.35, 5.4, 0.095]].map(([a, t, r], i) => { const p = bulk(a, t); return [p, sub(p, [0, 0.9, 0.05]), r, r * (i % 2 ? 0.5 : 0.42)]; });
const bloater = [
  { id: "belly", for: "belly:burst", size: [150, 100], soft: 0.22, rows: () => BELLY, bones: on("x1"), deep: 0.9, paint: ({ p }) => over(skin(p, 0.5 * smooth(0.8, 0.64, p[1]), 2, 3.4), [0.72, 0.34, 0.26], 0.85 * max(glow1(p, SORES, 2.1), blot(p, [0.07, 1.16, 0.5], [0.2, 0.34, 0.3]))), tint: "skin" },
  { id: "rip", for: "belly:burst", ring: false, size: [36, 70], soft: 0.1, away: [0, 1, 0], rows: () => strip(BELLY, RIP, [[-1, -0.004], [-0.62, 0.022], [0.62, 0.022], [1, -0.004]]), bones: on("x1"), reach: 0.03, paint: ({ i }) => (i === 1 ? [0.22, 0.04, 0.02] : [0.46, 0.12, 0.07]) },
  { id: "rip-fire", for: "belly:burst", ring: false, size: [24, 60], soft: 0.1, away: [0, 1, 0], rows: () => strip(BELLY, RIP.map(([i, j, w], k) => [i, j + (k ? k === 6 ? 0.25 : 0 : -0.25), w * 0.66]), [[-1, 0.016], [0, 0.034], [1, 0.016]]), bones: on("x1"), paint: () => [1, 1, 0.9], tint: "pus" },
  { id: "sores", for: "belly:burst", size: [56, 150], soft: 0.2, rows: () => SORES.flatMap(rim), bones: on("x1"), paint: ({ j }) => [[0.26, 0.05, 0.03], [0.4, 0.09, 0.05], [0.56, 0.28, 0.17]][min(2, j % 5)] },
  { id: "embers", for: "belly:burst", size: [40, 130], soft: 0.15, rows: () => SORES.flatMap(pus), bones: on("x1"), paint: ({ j }) => (j % 4 ? [0.9, 0.8, 0.66] : [1, 1, 0.9]), tint: "pus" },
  // No neck any more: one roll of fat from ear to ear.
  { id: "wattle", for: "belly:burst", size: [70, 30], soft: 0.3, rows: () => [half(1.44, [[0, 0.11], [0.06, 0.112], [0.112, 0.07], [0.13, 0.01], [0.11, -0.05], [0.06, -0.09], [0, -0.1]]), half(1.5, [[0, 0.128], [0.06, 0.122], [0.1, 0.076], [0.112, 0.014], [0.096, -0.05], [0.056, -0.084], [0, -0.094]]), half(1.55, [[0, 0.11], [0.05, 0.1], [0.076, 0.07], [0.084, 0.02], [0.076, -0.04], [0.046, -0.07], [0, -0.08]]), half(1.6, [[0, 0.06], [0.03, 0.056], [0.05, 0.04], [0.056, 0.016], [0.05, -0.02], [0.03, -0.04], [0, -0.05]])], bones: ([, y]) => [["torso", 1 - smooth(1.47, 1.57, y)], ["head", smooth(1.47, 1.57, y)]], paint: ({ p }) => skin(p, 0.5 * stroke([0, p[1], 0], [[0, 1.535, 0]], 0.012), 3), tint: "skin" },
];

export const PIECES = [...arms, ...spitter, ...bloater].map((p) => ({ deep: 0.75, ...p }));
