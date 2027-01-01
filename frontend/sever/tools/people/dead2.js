// The special ones of the dead and the three who rule a place. Each of them has to be known from above, in the dark, by his outline and by one
// colour: so everything here is large, and what shines is a piece of its own. What the common dead are made of: dead.js. Who wears what:
// crowd2.js. How they hold themselves, and what swells or is taken from them: brood.js and the files of the bosses; x1, x2, x3 are their joints
// in the order of more in crowd2.js. Slots of our own: arms, neck, spine, face, tank and so on. Not back: what is worn there is a bag for
// people3d.js, and no bag follows the measures of a body.
import { clamp, mix, smooth } from "../tracer.js";
import { blot, eight, half, over, point, stroke } from "./cage.js";
import { PIECES as DEAD } from "./dead.js";
import { PIECES as MAN, bonesArm, bonesFoot, bonesHand, bonesHead, bonesLeg, bonesPants, bonesTrunk } from "./man.js";

const { PI, abs, cos, hypot, max, min, sin } = Math;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };
const flat = (l) => l.map((r) => eight(r)), mirror = (rows) => rows.map((r) => r.map(([x, y, z]) => [-x, y, z])), left = (f) => ([x, y, z]) => f([-x, y, z]), warp = (rows, f) => rows.map((r) => r.map((v, i) => f(v, i)));
const like = (id) => DEAD.find((p) => p.id === id) || MAN.find((p) => p.id === id), rowsOf = (id) => like(id).rows(0), grey = (v) => [v, v, v];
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
// A strip on it along a line of [column, row, half its width], pointed at both ends. cols: [share of the width, how high] for every column. lie: it
// runs around the body, its width is counted in rows then, and -1 is the other side of him.
const strip = (R, line, cols, lie = 0) => line.map(([i, j, w]) => cols.map(([k, h]) => spot(R, lie ? i : i + k * w, lie ? j + k * w * lie : j, h)));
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
  { id: "arm-fore", for: "arms:fore", sides: true, size: [60, 64], soft: 0.3, rows: () => rowsOf("bare-forearm"), bones: bonesArm, paint: armPaint, tint: "skin" },
  // Nails that have gone on growing, one on every finger of a claw.
  { id: "nails", for: "nails:long", sides: true, size: [20, 60], soft: 0.1, rows: () => [[0.179, 0.682, 0.058], [0.2055, 0.662, 0.062], [0.2115, 0.65, 0.016], [0.2135, 0.662, -0.032]].flatMap(([x, y, z], i) => snake([[x, y + 0.012, z - 0.004, 0], [x, y, z, 0.0095], [x - 0.001, y - 0.045, z + (i ? 0.01 : 0.006), 0.008], [x - 0.004, y - 0.1, z + 0.002, 0]], 4)), bones: bonesHand, paint: ({ v }) => grey(0.95), tint: "nails" },
];
// The paws of somebody who walks on his hands: bent at the wrist, four toes forward.
const TOES = [-0.043, -0.0145, 0.0145, 0.043], paws = [
  { id: "paw", for: "hands:paw", size: [50, 40], rows: () => [...snake([[0.212, 0.85, 0.007, 0.021], [0.212, 0.8, 0.012, 0.033, 1.15], [0.212, 0.776, 0.045, 0.029, 1.6], [0.212, 0.771, 0.082, 0.02, 2.1]], 7, [0, 0, 1], PI / 2), point(7, [0.212, 0.768, 0.09])], paint: ({ p }) => skin(p, 0.3, 5), tint: "skin" },
  { id: "paw-toes", for: "hands:paw", size: [30, 90], rows: () => TOES.flatMap((x, i) => snake([[0.212 + x, 0.772, 0.06, 0], [0.212 + x, 0.774, 0.078, 0.0155], [0.212 + x * 1.3, 0.786, 0.122, 0.0145], [0.212 + x * 1.5, 0.762, 0.16, 0.011], [0.212 + x * 1.52, 0.757, 0.168, 0]], 5)), paint: ({ p }) => skin(p, 0.3 + 0.4 * smooth(0.12, 0.16, p[2]), 5), tint: "skin" },
  { id: "paw-nails", for: "hands:paw", size: [24, 90], rows: () => TOES.flatMap((x, i) => snake([[0.212 + x * 1.45, 0.766, 0.146, 0], [0.212 + x * 1.5, 0.767, 0.158, 0.0125], [0.212 + x * 1.62, 0.77, 0.205, 0.0095], [0.212 + x * 1.72, 0.742, 0.262, 0]], 4)), paint: () => [1, 0.98, 0.93], tint: "nails" },
].map((p) => ({ sides: true, soft: 0.2, bones: bonesHand, ...p }));
// Everything below the hem of torn shorts or of a dress.
const legs = [
  { id: "shorts", for: "legs:shorts", sides: true, size: [90, 80], soft: 0.3, rows: () => { const r = rowsOf("pants"); return [rag(r[0], 0.1, 2), ...r.slice(1)]; }, bones: bonesPants, paint: ({ p }) => over(CLOTH, SEAM, 0.5 * stroke([abs(p[0]), p[1], 0], [[0, 0.985, 0], [0.14, 0.985, 0]], 0.005) + 0.6 * smooth(0.64, 0.52, p[1])), tint: "legs" },
  { id: "leg-bare", for: "legs:shorts", sides: true, size: [60, 120], soft: 0.3, rows: () => rowsOf("bare-leg"), bones: bonesLeg, paint: like("bare-leg").paint, tint: "skin" },
  { id: "shank", for: "legs:shanks", sides: true, size: [50, 80], soft: 0.3, rows: () => rowsOf("bare-leg").slice(0, 7), bones: bonesLeg, paint: like("bare-leg").paint, tint: "skin" },
];

// ---------- the spitter ----------
// A body bent like a hook, and on it a neck like that of a bird. x1: the neck, x2: the sack below his chin.
const HUNCH = [...warp(rowsOf("ribs").slice(0, 7), ([x, y, z]) => { const k = smooth(1.12, 1.36, y) * smooth(0.03, -0.1, z); return [x * (1 - 0.06 * k), y + 0.02 * k, z - 0.055 * k]; }), half(1.475, [[0, 0.088], [0.05, 0.088], [0.108, 0.06], [0.142, 0.006], [0.128, -0.068], [0.064, -0.135, 1.465], [0, -0.14, 1.46]]), half(1.51, [[0, 0.07], [0.034, 0.064], [0.06, 0.04], [0.074, 0], [0.066, -0.046], [0.038, -0.082], [0, -0.09]])];
const NECK = [[0, 1.37, -0.03, 0.092, 1.25], [0, 1.455, 0.008, 0.08, 1.15], [0, 1.53, 0.036, 0.06], [0, 1.65, 0.052, 0.053], [0, 1.77, 0.05, 0.05], [0, 1.88, 0.056, 0.05], [0, 1.97, 0.068, 0.058], [0, 2.03, 0.072, 0.06]];
const bonesNeck = ([, y]) => [["torso", 1 - smooth(1.4, 1.53, y)], ["x1", smooth(1.4, 1.53, y)]];
const SPIN = [1.43, 1.51, 1.6, 1.69, 1.78, 1.87].map((y) => { let i = 0; while (NECK[i + 1][1] < y) i++; const t = (y - NECK[i][1]) / (NECK[i + 1][1] - NECK[i][1]); return [0, y, mix(NECK[i][2] - NECK[i][3], NECK[i + 1][2] - NECK[i + 1][3], t)]; });
// The sack lies on his throat like that of a frog. It swells around its joint: so it ends well below his chin, or he would vanish behind it.
const SACK = [[0, 1.392, 0.15, 0], [0, 1.405, 0.155, 0.1], [0, 1.45, 0.165, 0.185], [0, 1.54, 0.165, 0.232], [0, 1.64, 0.15, 0.218], [0, 1.72, 0.125, 0.158], [0, 1.775, 0.1, 0.085], [0, 1.79, 0.085, 0]];
const sack = () => SACK.map(([x, y, z, r], j) => (r ? Array.from({ length: 10 }, (_, k) => { const a = (k / 10) * 2 * PI, b = 1 + 0.05 * sin(2 * a + j) + 0.04 * sin(3 * a - j * 1.7); return [x + sin(a) * r * b * 1.06, y + 0.012 * sin(3 * a + j), z + cos(a) * r * b * (cos(a) > 0 ? 0.92 : 0.74)]; }) : point(10, [x, y, z])));
const BOILS = [[[-0.075, 1.385, -0.172], [-0.3, 0.55, -1], 0.088, 0.085], [[0.085, 1.29, -0.168], [0.35, 0.2, -1], 0.105, 0.1], [[-0.05, 1.2, -0.135], [-0.25, -0.1, -1], 0.075, 0.07], [[0.1, 1.43, -0.1], [0.5, 1, -0.55], 0.066, 0.06], [[-0.14, 1.28, -0.095], [-1, 0.2, -0.7], 0.05, 0.05]];
const BLISTERS = [[[0.12, 1.645, 0.31], [0.5, 0.35, 0.8], 0.05, 0.04], [[-0.13, 1.51, 0.335], [-0.55, 0.05, 0.9], 0.06, 0.045], [[0.215, 1.5, 0.19], [1, 0, 0.2], 0.045, 0.035], [[-0.19, 1.67, 0.15], [-1, 0.45, 0], 0.045, 0.035]];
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
  { id: "sack", for: "neck:bird", size: [90, 70], soft: 0.3, rows: sack, bones: on("x2"), deep: 0.5, paint: ({ p }) => { let d = 0; for (let i = 0; i < 5; i++) { const a = i * 1.35 - 2.5; d = max(d, stroke(p, [[sin(a) * 0.09, 1.77, 0.1 + cos(a) * 0.08], [sin(a + 0.15) * 0.21, 1.65, 0.15 + cos(a + 0.15) * 0.19], [sin(a - 0.1) * 0.232, 1.52, 0.165 + cos(a - 0.1) * 0.21]], 0.015)); } return over(over([0.5, 0.6, 0.42], [1, 1, 0.86], smooth(1.72, 1.48, p[1])), [0.2, 0.34, 0.14], 0.85 * d + 0.6 * smooth(1.68, 1.8, p[1])); }, tint: "sack" },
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

// ---------- the screamer ----------
// Somebody's long dress, and in it somebody whose mouth has been torn open down to his breastbone. He throws his head back: whoever looks down on
// him looks into it. x1: the mouth, and the jaw that hangs on it.
const GOWN = [
  half(0.985, [[0, 0.098], [0.056, 0.104], [0.118, 0.078], [0.142, 0.002], [0.124, -0.066], [0.056, -0.102], [0, -0.096]]),
  half(1.07, [[0, 0.07], [0.048, 0.078], [0.096, 0.058], [0.116, 0.002], [0.103, -0.058], [0.05, -0.092], [0, -0.086]]),
  half(1.2, [[0, 0.094], [0.055, 0.104], [0.114, 0.078], [0.138, 0.006], [0.126, -0.068], [0.06, -0.118], [0, -0.112]]),
  half(1.32, [[0, 0.126], [0.062, 0.14], [0.132, 0.112], [0.17, 0.012], [0.16, -0.082], [0.07, -0.152], [0, -0.148]]),
  half(1.42, [[0, 0.122, 1.36], [0.062, 0.13, 1.4], [0.136, 0.1, 1.435], [0.182, 0.016, 1.44], [0.17, -0.074, 1.43], [0.074, -0.15, 1.38], [0, -0.15, 1.33]]),
  half(1.42, [[0, 0.106, 1.355], [0.058, 0.114, 1.395], [0.126, 0.088, 1.43], [0.168, 0.014, 1.434], [0.156, -0.066, 1.424], [0.068, -0.136, 1.376], [0, -0.134, 1.326]]),
];
// Fourteen corners, every second one a fold that falls outwards and ends in a rag.
const SKIRT = [[0.2, 0.3, 0.255, 0.045], [0.36, 0.27, 0.225, 0.036], [0.54, 0.235, 0.19, 0.026], [0.74, 0.2, 0.155, 0.014], [0.92, 0.16, 0.116, 0.003], [1.02, 0.126, 0.088, 0]].map(([y, rx, rz, f], j) => Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * 2 * PI, out = i % 2 ? f : -f; return [sin(a) * (rx + out), j ? y : i % 2 ? 0.2 - 0.13 * ROUGH[i % 12] : 0.28 + 0.14 * ROUGH[i % 12], cos(a) * (rz + out) - 0.006]; }));
const bonesGown = (p) => { const [x, y] = p; if (y > 0.985) return bonesTrunk(p); const k = 0.76 * smooth(0.97, 0.7, y), s = smooth(-0.1, 0.1, x); return [["hips", 1 - k], ["thigh", k * s], ["thigh-", k * (1 - s)]]; };
const gownPaint = ({ p, n }) => over(over(CLOTH, SEAM, 0.8 * smooth(0.55, 0.16, p[1])), SOOT, 0.55 * blot(p, [0.05, 0.62, 0.16], [0.14, 0.2, 0.12]) + 0.4 * blot(p, [-0.1, 1.2, 0.1], [0.07, 0.12, 0.1]));
// One wide sleeve is left. It hangs in rags below his hand.
const WIDE = [[0.8, 0.216, -0.01, 0.056, 0.07, 0.07, 0.11], [0.93, 0.214, 0, 0.05, 0.058, 0.062, 0.084], [1.06, 0.212, 0.002, 0.044, 0.05, 0.052, 0.058], [1.16, 0.212, 0, 0.042, 0.047, 0.05, 0.05], [1.27, 0.212, 0.001, 0.046, 0.052, 0.056, 0.055], [1.36, 0.212, 0.002, 0.056, 0.064, 0.065, 0.063], [1.42, 0.2, 0.003, 0.052, 0.055, 0.058, 0.056]];
const sleeve = () => { const r = flat(WIDE); return [r[0].map(([x, y, z], i) => [x, y - [0.02, 0.05, 0.02, 0.12, 0.22, 0.1, 0.25, 0.06][i], z]), ...r.slice(1), point(8, [0.112, 1.476, 0])]; };
const GAUNT = warp(rowsOf("skull"), ([x, y, z]) => [x * 0.95, y > 1.64 ? 1.64 + (y - 1.64) * 1.16 : y, z - 0.012 * smooth(1.68, 1.78, y)]);
// An oval around his open mouth: how high the middle is, how wide, how tall, how far in front. Above it is narrower than below.
const oval = (cy, rx, ry, z, lie = 0.03) => Array.from({ length: 10 }, (_, i) => { const a = ((i + 0.5) / 10) * 2 * PI; return [sin(a) * rx * (1 - 0.12 * cos(a)), cy + cos(a) * ry, z - lie * abs(sin(a)) ** 2 + 0.01 * cos(a)]; });
const FANGS = [[-0.03, 1.588, -1, 0.036], [-0.012, 1.596, -1, 0.05], [0.01, 1.597, -1, 0.032], [0.029, 1.59, -1, 0.044], [-0.036, 1.432, 1, 0.03], [-0.016, 1.413, 1, 0.046], [0.006, 1.41, 1, 0.034], [0.03, 1.424, 1, 0.05], [-0.053, 1.52, 0.1, 0.022], [0.053, 1.5, 0.1, 0.022]];
const LOCKS = [[-0.088, 1.06, 0.03], [-0.06, 0.9, 0.034], [-0.028, 1.04, 0.032], [0.004, 0.84, 0.036], [0.034, 0.99, 0.032], [0.064, 0.88, 0.034], [0.09, 1.1, 0.03]];
const mane = () => [...LOCKS.map(([x, end, r], i) => [[x * 0.5, 1.73, -0.05, 0], [x * 0.95, 1.66, -0.085, r * 0.9, 1.3], [x * 1.2, 1.5, -0.125, r, 1.3], [x * 1.35, 1.36, -0.172, r * 0.95, 1.3], [x * 1.4, 1.16, -0.165, r * 0.7, 1.3], [x * 1.45 + 0.012 * sin(i * 2.3), end, -0.14, 0]]), ...[-1, 1].map((q) => [[q * 0.05, 1.74, 0.03, 0], [q * 0.083, 1.66, 0.03, 0.022, 1], [q * 0.105, 1.52, 0.05, 0.024, 1], [q * 0.118, 1.4, 0.115, 0.022, 1], [q * 0.108, 1.27, 0.138, 0.016, 1], [q * 0.1, q > 0 ? 1.06 : 1.14, 0.128, 0]])].flatMap((l, i) => snake(i % 2 ? [...l].reverse() : l, 5, [0, 0, 1]));
const hairy = ({ n, i, j }) => grey(0.74 + 0.22 * smooth(-0.2, 0.9, n[1]) + (((i * 7 + j * 13) % 5) / 4 - 0.5) * 0.16);
const screamer = [
  { id: "gown", for: "body:gown", size: [110, 80], soft: 0.3, rows: () => GOWN, bones: bonesTrunk, paint: gownPaint, tint: "body" },
  { id: "gown-skirt", for: "body:gown", size: [130, 120], soft: 0.15, rows: () => SKIRT, bones: bonesGown, paint: gownPaint, tint: "body" },
  { id: "gown-sleeve", for: "body:gown", size: [60, 100], soft: 0.25, rows: () => mirror(sleeve()), bones: left(bonesArm), paint: gownPaint, tint: "body" },
  { id: "gown-neck", for: "body:gown", size: [60, 50], soft: 0.35, rows: () => rowsOf("ribs").slice(5), bones: bonesTrunk, paint: like("ribs").paint, tint: "skin" },
  { id: "gaunt", for: "face:maw", size: [130, 120], soft: 0.3, rows: () => GAUNT, paint: ({ p: [x, y, z] }) => { const X = abs(x), front = smooth(0.02, 0.06, z); return over(over(skin([x, y, z], 0.3 * front * blot([X, y, 0], [0.06, 1.63, 0], [0.03, 0.05, 1]), 2), [0.1, 0.06, 0.08], front * 0.95 * blot([X, y, 0], [0.035, 1.668, 0], [0.032, 0.03, 1])), RAW, front * 0.9 * blot([X, y, 0], [0.02, 1.585, 0], [0.06, 0.045, 1])); }, bones: bonesHead, tint: "skin", reach: 0.06 },
  { ...like("eye"), id: "gaunt-eye", for: "face:maw" },
  { id: "maw", for: "face:maw", size: [60, 60], soft: 0.1, away: [0, 1.5, 0], rows: () => [oval(1.505, 0.06, 0.122, 0.096), oval(1.505, 0.056, 0.108, 0.142), oval(1.503, 0.042, 0.088, 0.12), point(10, [0, 1.5, 0.1])], bones: on("x1"), paint: ({ j, b }) => (j ? over([0.42, 0.08, 0.14], [0.1, 0.01, 0.04], j > 1 ? 1 : b) : over([0.5, 0.2, 0.2], [0.42, 0.08, 0.14], b)) },
  { id: "maw-fire", for: "face:maw", size: [30, 30], soft: 0.3, away: [0, 1.5, 0], rows: () => [oval(1.498, 0.036, 0.078, 0.116), oval(1.495, 0.022, 0.05, 0.132), point(10, [0, 1.49, 0.136])], bones: on("x1"), paint: ({ v }) => over([0.7, 0.6, 0.7], [1, 1, 1], v), tint: "maw" },
  { id: "maw-jaw", for: "face:maw", sides: true, size: [30, 60], soft: 0.15, away: [0, 1.56, 0.03], rows: () => [[0.06, 1.628, 0.012, 0.007, 0.016], [0.063, 1.53, 0.062, 0.009, 0.016], [0.05, 1.42, 0.118, 0.011, 0.016], [0, 1.384, 0.14, 0.011, 0.018]].map(([x, y, z, r, h], i) => { const [a, b] = i === 3 ? [0, 1] : [0.8, 0.6]; return [[x - a * r, y + h, z - b * r], [x + a * r, y + h, z + b * r], [x + a * r * 0.8, y - h, z + b * r * 0.6], [x - a * r, y - h, z - b * r]]; }), bones: ([, y]) => [["head", smooth(1.5, 1.61, y)], ["x1", 1 - smooth(1.5, 1.61, y)]], paint: ({ p }) => skin(p, 0.4, 4), tint: "skin" },
  { id: "maw-teeth", for: "face:maw", size: [20, 70], soft: 0.1, rows: () => FANGS.flatMap(([x, y, d, l]) => lump([x, y, 0.14 - 9 * x * x], [abs(d) < 0.5 ? -Math.sign(x) : 0, d, -0.12], [[l, 0], [0, 0.0085]], 4, 0.4)), bones: on("x1"), paint: ({ j, b }) => over([1, 0.98, 0.9], [0.7, 0.55, 0.42], j % 3 ? 1 : b), tint: "bone" },
  { id: "mane-cap", for: "hair:mane", size: [80, 50], soft: 0.1, rows: () => warp(rowsOf("locks-short"), ([x, y, z]) => [x * 0.98, y > 1.64 ? 1.642 + (y - 1.64) * 1.16 : y, z - 0.012 * smooth(1.68, 1.78, y)]), away: [0, 1.7, 0.02], bones: bonesHead, paint: hairy, tint: "hair", reach: 0.05 },
  { id: "mane", for: "hair:mane", size: [40, 230], soft: 0.15, rows: mane, bones: ([, y]) => [["torso", 1 - smooth(1.44, 1.62, y)], ["head", smooth(1.44, 1.62, y)]], paint: hairy, tint: "hair" },
];

// ---------- the leaper ----------
// He has forgotten how one walks upright. The head of a dog on the body of a man, a row of bones along his back, stripes like embers between the ribs.
const RIBS = rowsOf("ribs"), RIDGE = [[0.975, 0.1], [1.06, 0.13], [1.145, 0.155], [1.23, 0.175], [1.315, 0.185], [1.395, 0.175], [1.465, 0.15], [1.52, 0.11]];
const EMBER = [[0.45, 6.75, 0], [1.1, 6.5, 0.36], [2, 6, 0.3], [3, 5.3, 0], [0.45, 5.7, 0], [1.1, 5.45, 0.33], [2, 4.95, 0.3], [3.2, 4.2, 0], [0.45, 4.55, 0], [1.1, 4.15, 0.46], [2, 3.5, 0.46], [3.05, 2.75, 0], [0.45, 3.1, 0], [1.1, 2.6, 0.34], [1.9, 2.15, 0.3], [2.7, 1.7, 0]];
// Around the outside of an arm: corner 7 of 8 looks to the front, 5 to the back.
const SINGED = [[6.9, 4.55, 0], [6, 4.45, 0.2], [5.1, 4.3, 0.2], [4.1, 4.05, 0], [6.7, 3.85, 0], [6, 3.7, 0.16], [5.1, 3.5, 0.16], [4.3, 3.25, 0]];
// From the back of his head to his nose: [z, how high the middle is, half as wide, how far up, how far down].
const along = (l) => l.map(([z, y, w, u, d]) => Array.from({ length: 8 }, (_, k) => { const a = ((k + 0.5) / 8) * 2 * PI, c = cos(a) / 0.924, q = sin(a) / 0.924; return [c * w, y + q * (q > 0 ? u : d), z]; }));
const HOUND = along([[-0.09, 1.66, 0.03, 0.03, 0.035], [-0.055, 1.655, 0.062, 0.066, 0.055], [0.005, 1.66, 0.078, 0.082, 0.055], [0.06, 1.662, 0.074, 0.066, 0.05], [0.1, 1.648, 0.058, 0.044, 0.034], [0.14, 1.634, 0.042, 0.03, 0.026], [0.2, 1.624, 0.037, 0.026, 0.022], [0.245, 1.618, 0.03, 0.02, 0.018]]);
const CHOPS = along([[0, 1.592, 0.052, 0.018, 0.02], [0.07, 1.566, 0.044, 0.012, 0.018], [0.14, 1.54, 0.036, 0.01, 0.016], [0.205, 1.519, 0.029, 0.01, 0.014]]);
const BITE = [[0.027, 1.606, 0.222, -1, 0.062], [0.036, 1.606, 0.175, -1, 0.034], [0.039, 1.606, 0.135, -1, 0.028], [0.045, 1.61, 0.095, -1, 0.022], [0.02, 1.527, 0.198, 1, 0.056], [0.03, 1.54, 0.155, 1, 0.03], [0.034, 1.55, 0.115, 1, 0.024]];
const leaper = [
  { id: "ridge", for: "spine:ridge", size: [30, 110], soft: 0.1, rows: () => RIDGE.flatMap(([y, h], i) => { let j = 0; while (j < RIBS.length - 2 && RIBS[j + 1][0][1] < y) j++; const c = spot(RIBS, 0, j + (y - RIBS[j][0][1]) / (RIBS[j + 1][0][1] - RIBS[j][0][1])); return lump(c, [0, -0.34 + i * 0.03, -1], [[h, 0], [h * 0.45, 0.022, 0.6], [-0.03, 0.044, 0.62]], 4, 0, [1, 0, 0]); }), bones: bonesTrunk, paint: ({ j, b }) => over([1, 0.98, 0.9], [0.55, 0.42, 0.34], j % 4 === 1 ? smooth(0.2, 1, b) : j % 4 ? 1 : 0), tint: "bone" },
  { id: "stripes", for: "spine:ridge", ring: false, size: [20, 120], soft: 0.1, away: [0, 1.25, 0], rows: () => [1, -1].flatMap((q) => strip(RIBS, EMBER.map(([i, j, w]) => [q > 0 ? i : 12 - i, j, w]), [[-1, 0.005], [1, 0.005]], q)), bones: bonesTrunk, paint: () => [1, 0.96, 0.84], tint: "ember" },
  { id: "stripes-arm", for: "spine:ridge", ring: false, sides: true, size: [16, 50], soft: 0.1, away: [0.212, 1.3, 0], rows: () => strip(rowsOf("bare-arm"), SINGED, [[-1, 0.005], [1, 0.005]], 1), bones: bonesArm, paint: () => [1, 0.96, 0.84], tint: "ember" },
  { id: "hound", for: "face:hound", size: [70, 110], soft: 0.2, rows: () => [point(8, [0, 1.66, -0.1]), ...HOUND, point(8, [0, 1.617, 0.262])], bones: bonesHead, reach: 0.05, paint: ({ p: [x, y, z], n }) => { const X = abs(x); return over(over(over(skin([x, y, z], 0.5 * smooth(0.22, 0.26, z) + 0.35 * smooth(0.02, 0, X) * smooth(0.1, 0.16, z), 2), [0.12, 0.08, 0.08], smooth(0.235, 0.25, z) * smooth(1.6, 1.62, y)), [0.12, 0.07, 0.06], 0.95 * blot([X, y, z], [0.055, 1.688, 0.085], [0.03, 0.026, 0.035])), [0.3, 0.06, 0.06], smooth(-0.5, -0.8, n[1]) * smooth(0.02, 0.06, z)); }, tint: "skin" },
  { id: "chops", for: "face:hound", size: [50, 50], soft: 0.2, rows: () => [...CHOPS, point(8, [0, 1.516, 0.22])], bones: bonesHead, reach: 0.05, paint: ({ p, n }) => over(skin(p, 0.3, 4), [0.3, 0.06, 0.06], smooth(0.5, 0.8, n[1])), tint: "skin" },
  { id: "bite", for: "face:hound", sides: true, size: [20, 60], soft: 0.1, rows: () => BITE.flatMap(([x, y, z, d, l], i) => lump([x, y, z], [0.1, d, i % 4 ? 0 : 0.18], [[l, 0], [0, l > 0.04 ? 0.0105 : 0.009]], 4, 0.4)), bones: bonesHead, paint: () => [1, 0.98, 0.9], tint: "bone" },
  { id: "hound-eye", for: "face:hound", sides: true, ring: false, size: [16, 12], soft: 0, away: [0, 1.64, 0.04], rows: () => [[[0.03, 1.684, 0.1055], [0.044, 1.6765, 0.103], [0.06, 1.679, 0.088]], [[0.032, 1.697, 0.0975], [0.045, 1.697, 0.095], [0.061, 1.692, 0.083]]], bones: bonesHead, paint: () => [1, 1, 1], tint: "eyes" },
  // What is left of his ears lies back along his head.
  { id: "hound-ear", for: "face:hound", sides: true, size: [30, 30], soft: 0.15, rows: () => lump([0.058, 1.712, -0.005], [0.42, 0.5, -0.85], [[0.13, 0], [0.06, 0.022, 0.5], [-0.01, 0.03, 0.6]], 4, 0, [1, 0, 0]), bones: bonesHead, paint: ({ p }) => skin(p, 0.35, 6), tint: "skin" },
];

// ---------- the listener ----------
// Where his eyes were the skin has closed. Ears like those of a bat, so wide that he can be told from above by them alone. x1: the one on the side of
// -x, x2: the other one.
const BLIND = [
  half(1.586, [[0, 0.118], [0.026, 0.112], [0.05, 0.088], [0.06, 0.048], [0.06, 0], [0.042, -0.046], [0, -0.058]]),
  half(1.61, [[0, 0.136, 1.604], [0.03, 0.128, 1.606], [0.055, 0.092, 1.616], [0.067, 0.046, 1.626], [0.067, 0], [0.047, -0.056], [0, -0.072]]),
  half(1.642, [[0, 0.13], [0.03, 0.124], [0.063, 0.1], [0.076, 0.05], [0.076, -0.006], [0.056, -0.072], [0, -0.092]]),
  half(1.664, [[0, 0.122], [0.034, 0.096], [0.058, 0.086], [0.075, 0.046], [0.079, -0.012], [0.06, -0.082], [0, -0.103]]),
  half(1.694, [[0, 0.134], [0.032, 0.131], [0.063, 0.1], [0.077, 0.044], [0.08, -0.017], [0.061, -0.087], [0, -0.111]]),
  half(1.743, [[0, 0.102], [0.028, 0.094], [0.052, 0.067], [0.066, 0.03], [0.069, -0.02], [0.054, -0.078], [0, -0.1]]),
  half(1.77, [[0, 0.058], [0.02, 0.053], [0.036, 0.036], [0.044, 0.012], [0.046, -0.018], [0.036, -0.052], [0, -0.068]]),
];
// The edge of a mouth from ear to ear, from one to the other: [x, height, z].
const GUMS = [[-0.069, 1.632, 0.03], [-0.065, 1.621, 0.06], [-0.054, 1.611, 0.09], [-0.04, 1.605, 0.113], [-0.024, 1.602, 0.128], [-0.008, 1.6, 0.134], [0.008, 1.6, 0.134], [0.024, 1.602, 0.128], [0.04, 1.605, 0.113], [0.054, 1.611, 0.09], [0.065, 1.621, 0.06], [0.069, 1.632, 0.03]];
const between = (l) => l.flatMap((v, i) => (i ? [add(l[i - 1], sub(v, l[i - 1]), 0.5), v] : [v])), saw = (l, long) => [l, l.map(([x, y, z], i) => [x * 0.985, y + (i % 2 ? long * (0.75 + 0.25 * sin(i * 2.7)) : long * 0.12), z])];
const LOW = GUMS.slice(1, 11).map(([x, , z]) => [x * 0.9, 1.516 + 9.5 * x * x, z - 0.01]);
// A shell with a thin edge: rows from the head outwards. [how far, how high the upper edge, how low the lower one, how deep the hollow].
const EAR = [[0, 0.035, 0.03, 0.012], [0.05, 0.085, 0.055, 0.03], [0.13, 0.135, 0.085, 0.045], [0.19, 0.118, 0.1, 0.048], [0.25, 0.17, 0.098, 0.044], [0.3, 0.13, 0.082, 0.036], [0.35, 0.15, 0.054, 0.024], [0.385, 0.085, 0.022, 0.012], [0.43, 0.12, -0.11, 0]];
const ear = () => EAR.map(([o, up, low, deep], j) => { const at = (y, z) => { const Y = y + o * 0.24, a = 0.5; return [0.062 + o, 1.655 + Y * cos(a) - z * sin(a) * 0.4, -0.012 + z * cos(a) - Y * sin(a) * 0.72 + o * 0.1]; }; return [at(-low, 0.03), at(-low * 0.55, 0.03 - deep * 0.8), at((up - low) * 0.35, 0.03 - deep), at(up * 0.62, 0.03 - deep * 0.8), at(up, 0.03), at(up * 0.6, 0.016 - deep * 0.9), at((up - low) * 0.35, 0.01 - deep), at(-low * 0.55, 0.016 - deep * 0.9)]; });
const earPaint = ({ i, a, v }) => (i < 4 ? over(over([0.5, 0.2, 0.2], [0.62, 0.34, 0.32], v), [0.16, 0.04, 0.05], clamp(1.1 - v * 2.6)).map((c) => c * (1 - 0.3 * smooth(0.14, 0, abs(a - 0.5)) * (i % 2))) : skin([0, 1.5, 0], 0.25, 3));
const listener = [
  { id: "blind", for: "face:blind", size: [120, 90], soft: 0.3, rows: () => [point(12, [0, 1.588, 0.03]), ...BLIND, point(12, [0, 1.78, -0.006])], bones: bonesHead, reach: 0.06, paint: ({ p: [x, y, z] }) => { const X = abs(x), f = smooth(0.03, 0.06, z); return over(over(skin([x, y, z], 0.2 * f, 2), [0.42, 0.26, 0.3], f * 0.85 * blot([X, y, 0], [0.037, 1.664, 0], [0.032, 0.025, 1])), [0.45, 0.16, 0.16], 0.8 * smooth(1.625, 1.6, y) * f); }, tint: "skin" },
  { id: "blind-nose", for: "face:blind", size: [24, 24], soft: 0.15, rows: () => lump([0, 1.636, 0.122], [0, 0.35, 1], [[0.022, 0], [0.03, 0.014], [0.012, 0.021], [-0.01, 0.024]], 6, 0.52), bones: bonesHead, paint: ({ j }) => (j ? skin([0, 1, 0], 0.2, 2) : [0.3, 0.12, 0.12]), tint: "skin" },
  { id: "grin", for: "face:blind", ring: false, size: [60, 30], soft: 0, away: [0, 1.56, -0.05], rows: () => [LOW.map(([x, y, z]) => [x * 1.02, y - 0.006, z]), LOW.map(([x, y, z], i) => [x * 0.9, mix(y, GUMS[i + 1][1], 0.5), z - 0.04]), GUMS.slice(1, 11).map(([x, y, z]) => [x * 0.97, y + 0.008, z - 0.006])], bones: bonesHead, paint: () => [0.17, 0.035, 0.045] },
  { id: "grin-jaw", for: "face:blind", sides: true, size: [30, 60], soft: 0.15, away: [0, 1.56, 0.03], rows: () => [[0.07, 1.634, 0.012, 0.007, 0.014], [0.066, 1.572, 0.05, 0.009, 0.015], [0.046, 1.522, 0.101, 0.011, 0.015], [0, 1.502, 0.126, 0.011, 0.017]].map(([x, y, z, r, h], i) => { const [a, b] = i === 3 ? [0, 1] : [0.8, 0.6]; return [[x - a * r, y + h, z - b * r], [x + a * r, y + h, z + b * r], [x + a * r * 0.8, y - h, z + b * r * 0.6], [x - a * r, y - h, z - b * r]]; }), bones: bonesHead, paint: ({ p }) => skin(p, 0.35, 4), tint: "skin" },
  { id: "grin-up", for: "face:blind", ring: false, size: [90, 12], soft: 0, away: [0, 1.6, -0.05], rows: () => saw(between(GUMS), -0.034), bones: bonesHead, paint: ({ v }) => over([1, 0.97, 0.88], [0.72, 0.6, 0.48], v), tint: "bone" },
  { id: "grin-low", for: "face:blind", ring: false, size: [80, 12], soft: 0, away: [0, 1.56, -0.05], rows: () => saw(between(LOW), 0.03), bones: bonesHead, paint: ({ v }) => over([0.72, 0.6, 0.48], [1, 0.97, 0.88], v), tint: "bone" },
  ...["ear-left", "ear-right"].map((id, i) => ({ id, for: "face:blind", size: [70, 80], soft: 0.15, rows: () => (i ? ear() : mirror(ear())), bones: on(i ? "x2" : "x1"), reach: 0.05, deep: 0.5, paint: earPaint, tint: "skin" })),
  { id: "knobs", for: "spine:knobs", size: [24, 90], soft: 0.1, rows: () => [1, 1.07, 1.14, 1.21, 1.28, 1.35, 1.42, 1.48].flatMap((y, i) => { let j = 0; while (j < RIBS.length - 2 && RIBS[j + 1][0][1] < y) j++; return lump(spot(RIBS, 0, j + (y - RIBS[j][0][1]) / (RIBS[j + 1][0][1] - RIBS[j][0][1])), [0, 0.2, -1], [[0.034, 0], [0.016, 0.018], [-0.02, 0.034]], 4, 0, [0, 1, 0]); }), bones: bonesTrunk, paint: ({ j, b }) => over([0.98, 0.96, 0.92], STAIN, j % 4 === 1 ? b : j % 4 ? 1 : 0), tint: "skin" },
];

// ---------- whole clothes ----------
// Those who still wear a uniform: nothing hangs in rags on them. Shared by the police, the fireman and the three who rule a place.
const SMOOTH = rowsOf("shirt").map((r, j) => (j ? r : r.map(([x, , z]) => [x, 0.93, z]))), ARMS = mirror(rowsOf("shirt-sleeve")).map((r, j) => (j ? r : r.map(([x, , z]) => [x, 0.836, z]))).filter((_, j) => j !== 1), LEGS = [...mirror(rowsOf("pants-long")).map((r, j) => (j ? r : r.map(([x, , z]) => [0.095 + (x - 0.095) * 0.62, 0.12, z * 0.62]))), ...rowsOf("pants").slice(1).filter((_, j) => j !== 2)];
const clothPaint = ({ p }) => over(over(CLOTH, SEAM, 0.7 * smooth(0, 0.05, p[2]) * stroke([p[0], p[1], 0], [[0, 1.48, 0], [0, 0.9, 0]], 0.005)), SOOT, 0.4 * blot(p, [0.07, 1.06, 0.1], [0.11, 0.1, 0.12]));
const whole = [
  { id: "plain-shirt", for: "body:plain", size: [120, 100], soft: 0.3, rows: () => SMOOTH, bones: bonesTrunk, paint: clothPaint, tint: "body" },
  { id: "plain-sleeve", for: "sleeves:plain", sides: true, size: [60, 90], soft: 0.25, rows: () => ARMS, bones: bonesArm, paint: ({ p }) => over(CLOTH, SEAM, 0.7 * smooth(0.012, 0, abs(p[1] - 0.862)) + 0.3 * stroke([p[0] - 0.212, p[1], p[2]], [[-0.02, 1.13, 0.05], [0.03, 1.08, 0.04]], 0.014)), tint: "sleeves" },
  { id: "plain-neck", for: ["body:plain"], size: [60, 40], soft: 0.35, rows: () => rowsOf("gullet"), bones: bonesTrunk, paint: like("gullet").paint, tint: "skin" },
  { id: "trousers", for: "legs:trousers", sides: true, size: [80, 130], soft: 0.25, rows: () => LEGS, bones: bonesPants, paint: ({ p }) => over(CLOTH, SEAM, 0.55 * stroke([abs(p[0]), p[1], abs(p[2])], [[0.158, 0.98, 0], [0.152, 0.1, 0]], 0.006) + 0.45 * stroke([abs(p[0]) - 0.095, p[1], p[2]], [[-0.03, 0.45, 0.07], [0.04, 0.42, 0.06]], 0.016)), tint: "legs" },
  { id: "boot", for: "feet:boots", sides: true, size: [60, 50], soft: 0.2, rows: () => [point(8, [0.134, 0.016, 0.222]), ...rowsOf("shoe-right")], bones: bonesFoot, paint: ({ p }) => over(over(CLOTH, SEAM, 0.5 * stroke([0, p[1], p[2]], [[0, 0.07, 0.14], [0, 0.1, 0.07]], 0.006)), [0.35, 0.33, 0.32], smooth(0.026, 0.02, p[1])), tint: "feet" },
  { id: "boot-shaft", for: "feet:boots", sides: true, size: [50, 40], soft: 0.2, rows: () => flat([[0.07, 0.096, -0.004, 0.042, 0.044, 0.05, 0.05], [0.15, 0.095, -0.006, 0.046, 0.048, 0.051, 0.058], [0.25, 0.096, -0.008, 0.058, 0.06, 0.06, 0.074], [0.29, 0.096, -0.008, 0.058, 0.061, 0.06, 0.076]]), bones: bonesFoot, paint: ({ p }) => over(CLOTH, SEAM, 0.7 * smooth(0.01, 0, abs(p[1] - 0.262))), tint: "feet" },
  { id: "fist", for: "hands:fist", sides: true, size: [50, 44], soft: 0.25, rows: () => [point(8, [0.211, 0.728, 0.036]), ...rowsOf("hand-fist")], bones: bonesHand, paint: ({ p }) => { let d = 0; for (const t of [-0.021, 0, 0.021]) d = max(d, 0.6 * stroke([0, p[1], p[2]], [[0, 0.79, 0.036 + t], [0, 0.735, 0.036 + t]], 0.005)); return over(CLOTH, SEAM, d); }, tint: "hands" },
  { id: "fist-thumb", for: "hands:fist", sides: true, size: [20, 24], soft: 0.25, rows: () => rowsOf("thumb-fist"), bones: bonesHand, paint: () => [0.86, 0.86, 0.85], tint: "hands" },
  // The cuff of a glove, over the sleeve.
  { id: "cuff", for: "hands:fist", sides: true, size: [36, 20], soft: 0.2, rows: () => flat([[0.815, 0.212, 0.01, 0.026, 0.028, 0.032, 0.032], [0.835, 0.212, 0.008, 0.039, 0.041, 0.043, 0.042], [0.895, 0.212, 0.006, 0.043, 0.046, 0.049, 0.046]]), bones: bonesArm, paint: ({ v }) => over(CLOTH, SEAM, 0.5 * smooth(0.7, 0.8, v)), tint: "hands" },
  { id: "belt", for: "belt:yes", size: [90, 14], soft: 0.15, rows: () => [[0.968, 0.006], [0.97, 0.016], [1.022, 0.014], [1.024, 0.002]].map(([y, o]) => SMOOTH[1].map(([x, , z]) => { const l = hypot(x, z); return [x * (1 + o / l), y, z * (1 + o / l)]; })), bones: bonesTrunk, paint: () => [0.9, 0.9, 0.9], tint: "belt" },
  { id: "belt-buckle", for: "belt:yes", size: [20, 16], soft: 0.05, rows: () => lump([0, 0.996, 0.112], [0, 0, 1], [[0.016, 0], [0.016, 0.026, 1.35], [0, 0.03, 1.35]], 4, PI / 4, [0, 1, 0]), bones: bonesTrunk, paint: ({ j }) => (j > 1 ? [0.7, 0.7, 0.7] : [1, 1, 1]), tint: "buckle" },
];

// ---------- the one with the shield ----------
// The police of better days. x1: the shield, three panes of glass between dark edges. Half of his visor is gone. The glass stands in front of its
// joint, and his left arm is a little short (crowd2.js): so his fist stays behind it.
const AHEAD = 0.67, SHIELD = (() => { const X = [[-0.375, -0.115], [-0.2, 0], [0.2, 0], [0.375, -0.115]], ring = (y, k = 1, t = 0.034) => [...X.map(([x, z]) => [x * k - 0.04, 1 + y, AHEAD + z]), ...[...X].reverse().map(([x, z]) => [x * k - 0.04, 1 + y, AHEAD + z - t])]; return [ring(-0.655, 0.86, 0), ring(-0.655, 0.86), ring(-0.58), ring(0.13), ring(0.19), ring(0.215), ring(0.385), ring(0.575), ring(0.655, 0.84), ring(0.655, 0.84, 0)]; })();
const shieldPaint = ({ p: [x, y, z], i, n }) => {
  const X = x + 0.04, Y = y - 1, back = i > 3 && i < 7, edge = abs(X) > 0.352 - 0.9 * max(0, abs(Y) - 0.575) || abs(Y) > 0.618 || i === 3 || i === 7, NAVY = [0.1, 0.16, 0.27];
  if (edge) return NAVY;
  if (back) return over([0.16, 0.24, 0.36], [0.24, 0.36, 0.5], smooth(-0.6, 0.6, Y));
  if (Y > 0.215 && Y < 0.385) return over([0.16, 0.4, 0.72], [0.24, 0.52, 0.84], smooth(-0.35, 0.35, X));
  if (Y > 0.13 && Y < 0.19) return [0.93, 0.95, 0.96];
  // Glass: darker below, and the sky lies across it in two bands.
  const s = Y + X * 1.25, sky = (a, b) => smooth(a - 0.017, a + 0.017, s) * smooth(b + 0.017, b - 0.017, s);
  return over(over([0.3, 0.45, 0.6], [0.56, 0.72, 0.84], smooth(-0.6, 0.6, Y)), [0.8, 0.9, 0.96], 0.55 * (sky(-0.32, -0.06) + sky(0.02, 0.09) + sky(0.52, 0.66)));
};
const VISOR = [[-0.104, 0.05], [-0.086, 0.108], [-0.048, 0.146], [0, 0.158], [0.048, 0.146], [0.086, 0.108], [0.104, 0.05]];
const HELM = [
  half(1.598, [[0, 0.112, 1.694], [0.04, 0.104, 1.694], [0.082, 0.078, 1.69], [0.1, 0.03, 1.62], [0.1, -0.03, 1.598], [0.072, -0.096], [0, -0.118]]),
  half(1.6, [[0, 0.134, 1.694], [0.044, 0.126, 1.694], [0.092, 0.09, 1.69], [0.116, 0.034, 1.616], [0.116, -0.032, 1.592], [0.082, -0.112, 1.586], [0, -0.136, 1.586]]),
  half(1.7, [[0, 0.142, 1.724], [0.046, 0.132, 1.724], [0.092, 0.092, 1.72], [0.113, 0.034], [0.113, -0.034], [0.082, -0.112], [0, -0.136]]),
  half(1.772, [[0, 0.116], [0.041, 0.107], [0.081, 0.073], [0.098, 0.026], [0.097, -0.034], [0.071, -0.095], [0, -0.115]]),
  half(1.815, [[0, 0.07], [0.028, 0.065], [0.054, 0.044], [0.064, 0.012], [0.063, -0.026], [0.046, -0.062], [0, -0.076]]),
  point(12, [0, 1.832, -0.006]),
];
const PLATE = [
  [1.02, [[0, 0.104], [0.06, 0.112], [0.126, 0.084], [0.15, 0.004], [0.13, -0.07], [0.06, -0.11], [0, -0.104]]], [1.035, [[0, 0.126], [0.062, 0.134], [0.142, 0.102], [0.168, 0.004], [0.146, -0.086], [0.064, -0.132], [0, -0.126]]], [1.19, [[0, 0.138], [0.066, 0.15], [0.146, 0.114], [0.172, 0.008], [0.158, -0.09], [0.07, -0.15], [0, -0.144]]],
  [1.33, [[0, 0.158], [0.072, 0.172], [0.15, 0.132], [0.176, 0.014, 1.29], [0.172, -0.1], [0.078, -0.176], [0, -0.172]]], [1.43, [[0, 0.146], [0.07, 0.154], [0.128, 0.112, 1.45], [0.158, 0.014, 1.316], [0.146, -0.082, 1.45], [0.074, -0.166], [0, -0.166]]], [1.475, [[0, 0.118, 1.462], [0.058, 0.118], [0.104, 0.07, 1.5], [0.14, 0.014, 1.33], [0.112, -0.05, 1.5], [0.062, -0.13], [0, -0.136, 1.462]]],
  [1.46, [[0, 0.1, 1.452], [0.05, 0.1], [0.09, 0.06, 1.486], [0.12, 0.014, 1.33], [0.098, -0.044, 1.486], [0.054, -0.114], [0, -0.12, 1.452]]],
].map(([y, r]) => half(y, r));
const GUARD = lump([0.222, 1.395, 0.002], [0.72, 0.7, 0], [[0.07, 0], [0.062, 0.042], [0.026, 0.078], [-0.045, 0.094], [-0.05, 0.08]], 8, PI / 8, [0, 0, 1]).slice(0, 5);
const riot = [
  { id: "riot-plate", for: "body:riot", size: [110, 90], soft: 0.25, rows: () => PLATE, bones: bonesTrunk, paint: ({ p, v }) => over(CLOTH, SEAM, 0.5 * smooth(0.03, 0.02, v) + 0.6 * smooth(0.006, 0.002, abs(p[1] - 1.19)) + 0.5 * smooth(0, 0.05, abs(p[2])) * smooth(0.006, 0.002, abs(abs(p[0]) - 0.066))), tint: "trim" },
  // A bar without a word on it, before him and behind him.
  { id: "riot-plate-bars", for: "body:riot", ring: false, size: [40, 30], soft: 0.1, away: [0, 1.3, 0], rows: () => [[6, 3.3, 3.85], [0, 3.25, 3.95]].flatMap(([i, lo, hi]) => { const [a, b] = [lo, hi].map((j) => [-1.45, -1, 0, 1, 1.45].map((k) => spot(PLATE, i + k, j, 0.005))); return [a.map(() => a[0]), a, b, b.map(() => b[4])]; }), bones: bonesTrunk, paint: () => [0.86, 0.89, 0.91] },
  { id: "riot-guard", for: "body:riot", sides: true, size: [50, 40], soft: 0.2, rows: () => GUARD, bones: bonesArm, paint: ({ j }) => (j > 2 ? [0.62, 0.62, 0.62] : [0.95, 0.95, 0.95]), tint: "head" },
  { id: "riot-knee", for: "pads:yes", sides: true, size: [30, 30], soft: 0.15, rows: () => lump([0.098, 0.482, 0.052], [0, 0, 1], [[0.042, 0], [0.038, 0.036, 0.9], [0.008, 0.056, 0.95]], 6, PI / 6, [0, 1, 0]), bones: () => [["shin", 0.6], ["thigh", 0.4]], paint: ({ j }) => (j > 1 ? [0.6, 0.6, 0.6] : [0.95, 0.95, 0.95]), tint: "trim" },
  { id: "riot-helm", for: "head:riot", size: [90, 60], soft: 0.3, rows: () => HELM, bones: bonesHead, paint: ({ j }) => (j ? [0.95, 0.95, 0.95] : [0.3, 0.3, 0.3]), tint: "head" },
  { id: "riot-stripe", for: "head:riot", ring: false, size: [14, 60], soft: 0.2, away: [0, 1.7, 0], rows: () => [...[1.06, 2, 3, 4, 4.9].map((j) => [-0.34, 0, 0.34].map((k) => spot(HELM, 6 + k, j, 0.004))), ...[4.9, 4, 3, 2, 1.2].map((j) => [0.34, 0, -0.34].map((k) => spot(HELM, k, j, 0.004)))], bones: bonesHead, paint: () => [0.88, 0.91, 0.93] },
  { id: "riot-visor", for: "head:riot", ring: false, size: [60, 30], soft: 0.35, away: [0, 1.65, 0], rows: () => [VISOR.map(([x, z], i) => [x * 0.94, [1.612, 1.604, 1.63, 1.655, 1.69, 1.684, 1.692][i], z - 0.006]), VISOR.map(([x, z], i) => [x, 1.705, z]), VISOR.map(([x, z], i) => [x * 1.02, 1.728, z - 0.003])], bones: bonesHead, paint: ({ p, v }) => (v > 0.84 ? [0.1, 0.14, 0.2] : over([0.5, 0.72, 0.86], [0.12, 0.26, 0.42], smooth(0.1, 0.75, v)).map((c) => (abs(p[0] * 1.2 + p[1] - 1.6) < 0.018 ? min(1, c * 1.5) : c))) },
  { id: "shield", for: "shield:yes", size: [170, 140], soft: 0, rows: () => SHIELD, bones: on("x1"), deep: 0.2, paint: shieldPaint },
  { id: "shield-grip", for: "shield:yes", size: [20, 40], soft: 0.15, rows: () => snake([[0.84, -0.03, 0], [0.85, -0.06, 0.016], [0.93, -0.095, 0.016], [1.07, -0.095, 0.016], [1.15, -0.06, 0.016], [1.16, -0.03, 0]].map(([y, z, r]) => [-0.04, y + 0.12, AHEAD + z, r]), 5, [1, 0, 0]), bones: on("x1"), paint: () => [0.12, 0.13, 0.15] },
  // It leans outwards, past the edge of the shield.
  { id: "baton", for: "tool:baton", size: [20, 60], soft: 0.15, rows: () => snake([[-0.1, 0], [-0.095, 0.019], [0.03, 0.017], [0.09, 0.022], [0.44, 0.02], [0.446, 0]].map(([z, r]) => [0.212 + 0.5 * (z - 0.034), 0.772 - 0.13 * z, z, r]), 6), bones: () => [["hand", 1]], paint: ({ j }) => (j === 2 ? [0.7, 0.72, 0.74] : [0.11, 0.12, 0.14]) },
];

// ---------- coats ----------
// The upper half is the same for the fireman and for the commandant, what hangs below the belt is not. All of it goes along with his legs.
const COAT = [
  half(0.98, [[0, 0.104], [0.06, 0.112], [0.126, 0.083], [0.151, 0.004], [0.131, -0.069], [0.06, -0.107], [0, -0.101]]),
  half(1.06, [[0, 0.102], [0.06, 0.11], [0.122, 0.082], [0.146, 0.004], [0.13, -0.07], [0.061, -0.11], [0, -0.104]]),
  half(1.2, [[0, 0.126], [0.064, 0.138], [0.136, 0.104], [0.163, 0.008], [0.152, -0.08], [0.068, -0.138], [0, -0.132]]),
  half(1.33, [[0, 0.146], [0.068, 0.16], [0.146, 0.126], [0.184, 0.014], [0.174, -0.092], [0.076, -0.166], [0, -0.162]]),
  half(1.425, [[0, 0.136], [0.066, 0.145], [0.146, 0.112], [0.195, 0.016], [0.182, -0.082], [0.078, -0.162], [0, -0.162]]),
  half(1.485, [[0, 0.112], [0.058, 0.115], [0.126, 0.086], [0.166, 0.016], [0.154, -0.062], [0.072, -0.132], [0, -0.136]]),
  half(1.522, [[0, 0.1, 1.51], [0.046, 0.096], [0.078, 0.064], [0.097, 0.018], [0.089, -0.038], [0.05, -0.084], [0, -0.09]]),
];
// Rows of fourteen corners from the hem up: [how high, how wide, how deep, how much every second corner stands out]. tatter: how ragged the hem is.
const flare = (l, tatter, gap = 0) => l.map(([y, rx, rz, f], j) => Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * 2 * PI, out = i % 2 ? f : -f; return [sin(a) * (rx + out), y - (j ? 0 : tatter * ROUGH[(i * 5) % 12]) + (i ? 0 : gap * (1 - j / (l.length - 1))), cos(a) * (rz + out) - 0.004]; }));
// A band around a cage, from row j0 to row j1, so far out of it.
const girdle = (R, j0, j1, out) => [[j0, 0], [j0 + 0.04, out], [j1 - 0.04, out], [j1, 0]].map(([j, o]) => Array.from({ length: R[0].length }, (_, i) => spot(R, i, j, o)));
const wrist = ([y, x, z, ri, ro, rf, rb], k) => eight([y, x, z, ri + k, ro + k, rf + k, rb + k]);
// The fist is around its middle, so what he holds stands up when he stretches his arm out before him.
const inFist = (l, n = 6) => snake(l.map(([z, r, w]) => [0.212, 0.768 - 0.06 * z, z, r, w]), n);

// ---------- the fireman ----------
// He has changed sides. Silver once, burnt from below; a pane of gold before his face; two red bottles on his back. x1: the flame of his torch.
const foil = ({ p, n, j, i }) => over(over([0.84, 0.86, 0.88], [1, 1, 1], smooth(-0.2, 0.7, n[1] * 0.6 + n[2] * 0.5 + 0.25 * sin(i * 2.1 + j))), SOOT, 0.85 * smooth(0.86, 0.5, p[1]) + 0.5 * blot(p, [-0.1, 1.1, 0.12], [0.1, 0.14, 0.12]));
const HOOD = [
  half(1.46, [[0, 0.146, 1.43], [0.07, 0.15, 1.436], [0.15, 0.112, 1.462], [0.2, 0.016, 1.47], [0.186, -0.082, 1.462], [0.08, -0.164, 1.44], [0, -0.166, 1.436]]),
  half(1.53, [[0, 0.118], [0.054, 0.113], [0.1, 0.078], [0.118, 0.018], [0.108, -0.05], [0.058, -0.1], [0, -0.108]]),
  half(1.585, [[0, 0.136], [0.056, 0.126], [0.1, 0.086], [0.116, 0.02], [0.108, -0.05], [0.064, -0.104], [0, -0.116]]),
  half(1.68, [[0, 0.15], [0.06, 0.138], [0.106, 0.092], [0.123, 0.018], [0.116, -0.056], [0.07, -0.114], [0, -0.128]]),
  half(1.76, [[0, 0.14], [0.056, 0.128], [0.098, 0.084], [0.113, 0.014], [0.107, -0.054], [0.064, -0.108], [0, -0.12]]),
  half(1.825, [[0, 0.088], [0.038, 0.08], [0.068, 0.05], [0.078, 0.004], [0.074, -0.042], [0.044, -0.076], [0, -0.084]]),
  point(12, [0, 1.845, -0.004]),
];
const BOTTLE = (x) => [[0.985, 0], [0.985, 0.058], [1.01, 0.074], [1.39, 0.074], [1.445, 0.052], [1.465, 0.022], [1.5, 0.022], [1.5, 0]].map(([y, r]) => (r ? Array.from({ length: 8 }, (_, k) => { const a = ((k + 0.5) / 8) * 2 * PI; return [x + sin(a) * r, y, -0.236 + cos(a) * r]; }) : point(8, [x, y, -0.236])));
const burner = [
  { id: "foil-coat", for: "body:foil", size: [110, 90], soft: 0.2, rows: () => COAT, bones: bonesTrunk, paint: foil, tint: "body" },
  { id: "foil-skirt", for: "body:foil", size: [110, 50], soft: 0.15, rows: () => flare([[0.6, 0.232, 0.185, 0.016], [0.74, 0.206, 0.158, 0.01], [0.9, 0.174, 0.122, 0.003], [1.0, 0.148, 0.1, 0]], 0.13, 0.05), bones: bonesGown, paint: foil, tint: "body" },
  { id: "foil-sleeve", for: "sleeves:foil", sides: true, size: [60, 90], soft: 0.2, rows: () => ARMS, bones: bonesArm, paint: ({ n, i, j }) => over([0.84, 0.86, 0.88], [1, 1, 1], smooth(-0.2, 0.8, n[2] + 0.3 * sin(i * 1.7 + j))), tint: "body" },
  { id: "foil-legs", for: "legs:low", sides: true, size: [70, 90], soft: 0.25, rows: () => LEGS.slice(0, 6), bones: bonesPants, paint: ({ p }) => over(CLOTH, SOOT, 0.6 * smooth(0.5, 0.25, p[1])), tint: "legs" },
  { id: "hood", for: "head:hood", size: [110, 80], soft: 0.25, rows: () => HOOD, bones: ([, y]) => [["torso", 1 - smooth(1.5, 1.56, y)], ["head", smooth(1.5, 1.56, y)]], paint: foil, tint: "body" },
  { id: "hood-frame", for: "head:hood", ring: false, size: [50, 30], soft: 0.15, away: [0, 1.65, 0], rows: () => [[1.572, 0.004, 0.96], [1.585, 0.02, 1], [1.742, 0.02, 1.02], [1.755, 0.004, 0.98]].map(([y, o, k]) => [[-0.108, 0.06], [-0.094, 0.098], [-0.05, 0.134], [0, 0.146], [0.05, 0.134], [0.094, 0.098], [0.108, 0.06]].map(([x, z]) => [x * k * (1 + o), y, z + o])), bones: bonesHead, paint: () => [0.13, 0.125, 0.12] },
  // The light of his torch is always in the glass.
  { id: "hood-pane", for: "head:hood", ring: false, size: [50, 34], soft: 0.3, away: [0, 1.65, 0], rows: () => [[1.6, 0.027], [1.66, 0.033], [1.727, 0.027]].map(([y, o]) => [[-0.096, 0.09], [-0.05, 0.131], [0, 0.144], [0.05, 0.131], [0.096, 0.09]].map(([x, z]) => [x, y, z + o])), bones: bonesHead, paint: ({ p, v }) => { const s = p[0] * 1.1 + p[1]; return over(over([0.6, 0.34, 0.16], [1, 0.92, 0.66], smooth(0.1, 0.9, v)), [1, 1, 0.94], 0.8 * smooth(1.6, 1.608, s) * smooth(1.642, 1.634, s) + 0.7 * smooth(1.66, 1.665, s) * smooth(1.678, 1.673, s)); }, tint: "pane" },
  { id: "bottles", for: "tank:twin", size: [50, 100], soft: 0.35, rows: () => [...BOTTLE(-0.082), ...BOTTLE(0.082)], bones: on("torso"), paint: ({ j }) => (j % 8 > 4 ? [0.3, 0.28, 0.28] : [0.95, 0.95, 0.95]), tint: "bottle" },
  { id: "bottle-bands", for: "tank:twin", size: [60, 20], soft: 0.2, rows: () => [1.3, 1.1].flatMap((y) => { const r = (o, h) => [[-0.082, -1], [-0.02, -1], [0.02, -1], [0.082, -1], [0.16, -0.45], [0.16, 0.45], [0.082, 1], [-0.082, 1], [-0.16, 0.45], [-0.16, -0.45]].map(([x, z]) => [x * (1 + o * 2), h, -0.236 + z * (0.076 + o)]); return [point(10, [0, y, -0.236]), r(0, y), r(0.008, y + 0.006), r(0.008, y + 0.05), r(0, y + 0.056), point(10, [0, y + 0.056, -0.236])]; }), bones: on("torso"), paint: () => [1, 0.98, 0.9], tint: "band" },
  { id: "hose", for: "tank:twin", size: [20, 70], soft: 0.2, rows: () => snake([[0.082, 1.49, -0.236, 0], [0.09, 1.5, -0.234, 0.018], [0.17, 1.49, -0.24, 0.018], [0.222, 1.38, -0.225, 0.018], [0.222, 1.2, -0.17, 0.018], [0.17, 1.06, -0.07, 0.018], [0.13, 1.03, -0.03, 0]], 5), bones: on("torso"), paint: () => [0.13, 0.12, 0.12] },
  { id: "coat-band", for: "tank:twin", size: [90, 12], soft: 0.15, rows: () => girdle(COAT, 1.25, 1.62, 0.007), bones: bonesTrunk, paint: () => [1, 0.98, 0.9], tint: "band" },
  { id: "sleeve-band", for: "tank:twin", sides: true, size: [30, 12], soft: 0.15, rows: () => [[0.93, 0], [0.932, 0.008], [0.972, 0.008], [0.974, 0]].map(([y, k]) => wrist([y, 0.212, 0.004, 0.039, 0.043, 0.046, 0.042], k)), bones: bonesArm, paint: () => [1, 0.98, 0.9], tint: "band" },
  { id: "torch", for: "tool:torch", size: [24, 60], soft: 0.15, rows: () => inFist([[-0.11, 0], [-0.105, 0.02], [0.36, 0.022], [0.362, 0.03], [0.39, 0.052], [0.47, 0.056], [0.475, 0]]), bones: () => [["hand", 1]], paint: ({ j }) => (j > 2 ? [0.62, 0.44, 0.17] : [0.25, 0.2, 0.17]) },
  ...[["flame", "flame", 1, [[-0.02, 0.05], [0.04, 0.074], [0.12, 0.05]], 0.3], ["flame-core", "core", 0.6, [[0, 0.05], [0.05, 0.07], [0.11, 0.045]], 0.22]].map(([id, tint, k, l, end], n) => ({ id, for: "tool:torch", size: [30, 34], soft: 0.15, rows: () => [[0, 0, end], [0.085, 0.022, end * 0.7], [-0.08, -0.02, end * 0.6]].flatMap(([x, y, e], q) => snake([[0.212 + x * 0.4 * k, 0.738 + y, 0.46, 0], ...l.map(([z, r], i) => [0.212 + x * k * (0.5 + i * 0.3), 0.738 + y * k + 0.006 * i, 0.48 + z * (q ? 0.7 : 1), r * k * (q ? 0.55 : 1)]), [0.212 + x * k * 1.5 + (q ? 0 : 0.015), 0.738 + y * 1.6, 0.48 + e + n * 0.02, 0]], 5)), bones: on("x1"), paint: () => [1, 1, 1], tint })),
];

// ---------- the one from the bunker ----------
// A coat down to his boots, a cape lined with red, the high cap of an officer, and for a face a mask with two green panes.
const LONGCOAT = flare([[0.2, 0.29, 0.25, 0.022], [0.38, 0.262, 0.222, 0.018], [0.58, 0.232, 0.188, 0.012], [0.78, 0.2, 0.15, 0.006], [0.93, 0.166, 0.118, 0], [1.0, 0.148, 0.1, 0]], 0.1, 0.16);
const CAPE = [[0.27, 0.32, -0.37, -0.17], [0.46, 0.305, -0.34, -0.148], [0.7, 0.285, -0.3, -0.122], [0.95, 0.262, -0.255, -0.098], [1.2, 0.244, -0.222, -0.072], [1.4, 0.222, -0.196, -0.04], [1.475, 0.178, -0.158, -0.016], [1.515, 0.11, -0.112, 0.0]].map(([y, w, z, e], j) => {
  const at = (k, o) => { const u = k / 2.5 - 1, fold = j < 5 ? (k % 2 ? -0.016 : 0.01) * (1 - j / 5) : 0; return [u * w, y - (j ? 0 : 0.16 * [0.2, 1, 0.35, 0.05, 0.8, 0.4][k]) - (j > 5 ? 0 : 0.02 * u * u), mix(z, e, abs(u) ** 2.2) + fold + o]; };
  return [...[0, 1, 2, 3, 4, 5].map((k) => at(k, 0)), ...[5, 4, 3, 2, 1, 0].map((k) => at(k, 0.014))];
});
const MASK = [
  half(1.5, [[0, 0.07], [0.034, 0.064], [0.058, 0.04], [0.068, 0.004], [0.06, -0.036], [0.034, -0.066], [0, -0.072]]), half(1.56, [[0, 0.1], [0.036, 0.088], [0.06, 0.056], [0.068, 0.012], [0.062, -0.032], [0.038, -0.06], [0, -0.066]]),
  half(1.606, [[0, 0.136], [0.04, 0.122], [0.068, 0.08], [0.078, 0.026], [0.074, -0.026], [0.052, -0.066], [0, -0.08]]), half(1.66, [[0, 0.142], [0.042, 0.13], [0.076, 0.092], [0.087, 0.036], [0.086, -0.018], [0.064, -0.076], [0, -0.096]]),
  half(1.716, [[0, 0.142], [0.04, 0.132], [0.076, 0.094], [0.088, 0.036], [0.087, -0.02], [0.065, -0.078], [0, -0.1]]), half(1.77, [[0, 0.11], [0.034, 0.1], [0.06, 0.07], [0.07, 0.024], [0.068, -0.024], [0.052, -0.068], [0, -0.084]]), point(12, [0, 1.79, 0]),
];
const GLASS = [0.053, 1.676, 0.118], GAZE = [0.42, 0.06, 1];
// The cap: a band, then a plate that is wider than his head and stands up in front.
const BANDCAP = [half(1.716, [[0, 0.15, 1.726], [0.044, 0.142, 1.724], [0.084, 0.102], [0.098, 0.038], [0.097, -0.024], [0.073, -0.088], [0, -0.112]]), half(1.722, [[0, 0.158, 1.732], [0.046, 0.149, 1.73], [0.09, 0.107], [0.105, 0.038], [0.104, -0.027], [0.078, -0.094], [0, -0.119]]), half(1.765, [[0, 0.162, 1.79], [0.046, 0.153, 1.788], [0.091, 0.109, 1.776], [0.106, 0.038], [0.105, -0.029], [0.079, -0.098], [0, -0.124]])];
const CROWN = [BANDCAP[2], half(1.8, [[0, 0.19, 1.85], [0.07, 0.178, 1.846], [0.132, 0.124, 1.826], [0.156, 0.036, 1.806], [0.152, -0.056, 1.792], [0.1, -0.13, 1.782], [0, -0.16, 1.78]]), half(1.82, [[0, 0.184, 1.888], [0.068, 0.172, 1.884], [0.13, 0.12, 1.858], [0.153, 0.036, 1.832], [0.15, -0.056, 1.812], [0.098, -0.128, 1.8], [0, -0.157, 1.797]]), half(1.83, [[0, 0.1, 1.87], [0.04, 0.094, 1.868], [0.076, 0.066, 1.856], [0.09, 0.02, 1.842], [0.088, -0.034, 1.828], [0.058, -0.076, 1.818], [0, -0.092, 1.814]]), point(12, [0, 1.846, 0])];
const green = ({ p, n }) => over(over(CLOTH, [0.72, 0.74, 0.72], 0.7 * smooth(0.5, 0.2, p[1])), SOOT, 0.5 * smooth(0.32, 0.18, p[1]) + 0.55 * smooth(0.004, 0.001, abs(p[0])) * smooth(0, 0.05, p[2]));
const commandant = [
  { id: "coat", for: "body:coat", size: [110, 90], soft: 0.3, rows: () => COAT, bones: bonesTrunk, paint: ({ p, n }) => { const q = [abs(p[0]), p[1], 0], f = smooth(0.02, 0.06, p[2]); const edge = p[1] < 1.4 ? mix(0.004, 0.112, smooth(1.2, 1.4, p[1])) : mix(0.112, 0.06, (p[1] - 1.4) / 0.08); return over(green({ p, n }), SEAM, f * 0.62 * smooth(edge, edge - 0.012, q[0]) * smooth(1.2, 1.22, p[1])); }, tint: "body" },
  { id: "coat-long", for: "body:coat", size: [110, 100], soft: 0.2, rows: () => LONGCOAT, bones: bonesGown, paint: green, tint: "body" },
  { id: "coat-sleeve", for: "body:coat", sides: true, size: [60, 90], soft: 0.3, rows: () => ARMS, bones: bonesArm, paint: ({ p }) => over(CLOTH, SEAM, 0.5 * stroke([p[0] - 0.212, p[1], p[2]], [[-0.02, 1.13, 0.05], [0.03, 1.08, 0.04]], 0.014)), tint: "body" },
  // Turned-back cuffs, like those of somebody who never lifts anything himself.
  { id: "coat-cuff", for: "body:coat", sides: true, size: [36, 24], soft: 0.15, rows: () => [[0.838, -0.004], [0.836, 0.01], [0.924, 0.018], [0.926, 0]].map(([y, k]) => wrist([y, 0.212, 0.006, 0.037, 0.04, 0.043, 0.04], k)), bones: bonesArm, paint: () => [0.72, 0.74, 0.72], tint: "body" },
  { id: "collar", for: "body:coat", size: [70, 20], soft: 0.15, rows: () => [half(1.475, [[0, 0.118, 1.43], [0.05, 0.12, 1.445], [0.1, 0.086, 1.478], [0.118, 0.018], [0.106, -0.05], [0.06, -0.106], [0, -0.114]]), half(1.5, [[0, 0.126, 1.436], [0.056, 0.134, 1.452], [0.112, 0.096, 1.49], [0.126, 0.018, 1.52], [0.114, -0.052, 1.525], [0.064, -0.11, 1.525], [0, -0.118, 1.525]]), half(1.54, [[0, 0.1, 1.455], [0.046, 0.11, 1.5], [0.088, 0.08, 1.535], [0.101, 0.018, 1.56], [0.092, -0.042, 1.566], [0.052, -0.088, 1.566], [0, -0.096, 1.566]]), half(1.53, [[0, 0.086, 1.45], [0.04, 0.094, 1.49], [0.076, 0.07, 1.525], [0.088, 0.018, 1.55], [0.08, -0.034, 1.556], [0.046, -0.076, 1.556], [0, -0.084, 1.556]])], bones: on("torso"), paint: () => [0.68, 0.7, 0.68], tint: "body" },
  { id: "cape", for: "cape:long", size: [120, 90], soft: 0.2, rows: () => CAPE, bones: ([x, y]) => { const t = smooth(0.86, 1.06, y), k = 0.34 * smooth(0.9, 0.5, y), q = smooth(-0.14, 0.14, x); return t > 0 ? [["hips", 1 - t], ["torso", t]] : [["hips", 1 - k], ["thigh", k * q], ["thigh-", k * (1 - q)]]; }, deep: 0.6, paint: ({ i, p, v }) => (i < 5 ? over([0.3, 0.365, 0.25], [0.17, 0.2, 0.15], smooth(0.5, 0, v)) : i === 5 || i === 11 ? [0.62, 0.17, 0.12] : over([0.62, 0.17, 0.12], [0.34, 0.08, 0.07], smooth(0.55, 0.05, v))) },
  { id: "boards", for: "body:coat", sides: true, size: [30, 26], soft: 0.1, rows: () => lump([0.152, 1.484, 0.004], [0.42, 1, 0], [[0.026, 0], [0.026, 0.05, 1.25], [0.006, 0.054, 1.25], [-0.02, 0.05, 1.25]], 4, PI / 4, [0, 0, 1]), bones: () => [["torso", 0.6], ["up", 0.4]], paint: ({ j }) => (j > 1 ? [0.66, 0.62, 0.62] : [1, 0.95, 0.95]), tint: "trim" },
  { id: "board-bars", for: "body:coat", sides: true, size: [16, 30], soft: 0.1, rows: () => [-0.026, 0.01].flatMap((o) => lump([0.152 + o, 1.51 - o * 0.42, 0.004], [0.42, 1, 0], [[0.014, 0], [0.014, 0.011, 3.6], [0, 0.012, 3.6]], 4, PI / 4, [1, 0, 0])), bones: () => [["torso", 0.6], ["up", 0.4]], paint: () => [1, 1, 1], tint: "brass" },
  { id: "strap", for: "body:coat", ring: false, size: [20, 90], soft: 0.15, away: [0, 1.25, 0], rows: () => strip(COAT, [[8.9, 5.4, 0.0], [8.85, 5.3, 0.3], [8, 4.2, 0.26], [7, 3.2, 0.24], [6, 2.35, 0.24], [5, 1.6, 0.26], [4, 0.9, 0.26], [3.6, 0.5, 0.0]], [[-1, 0.002], [-0.9, 0.01], [0.9, 0.01], [1, 0.002]]), bones: bonesTrunk, paint: ({ i }) => (i === 1 ? [0.95, 0.95, 0.95] : [0.6, 0.6, 0.6]), tint: "belt" },
  { id: "medals", for: "body:coat", size: [20, 50], soft: 0.1, rows: () => [[3.95, 3.62], [4.35, 3.66], [4.75, 3.7], [4.1, 3.2], [4.6, 3.24]].flatMap(([i, j]) => lump(spot(COAT, i, j), sub(spot(COAT, i, j, 1), spot(COAT, i, j)), [[0.014, 0], [0.013, 0.014], [0, 0.017]], 5, 0.3)), bones: bonesTrunk, paint: ({ j }) => [[0.85, 0.66, 0.25], [0.78, 0.22, 0.16], [0.84, 0.84, 0.8], [0.85, 0.66, 0.25], [0.7, 0.5, 0.2]][Math.floor(j / 4)] || [0.8, 0.6, 0.2] },
  { id: "mask", for: "face:mask", size: [90, 70], soft: 0.3, rows: () => MASK, bones: ([, y]) => [["torso", 1 - smooth(1.5, 1.56, y)], ["head", smooth(1.5, 1.56, y)]], reach: 0.05, paint: ({ p: [x, y, z] }) => over([0.17, 0.195, 0.2], [0.09, 0.1, 0.11], 0.8 * max(blot([abs(x), y, 0], [0.05, 1.676, 0], [0.05, 0.05, 1]) * smooth(0.04, 0.08, z), stroke([abs(x), y, 0], [[0.02, 1.61, 0], [0.066, 1.63, 0]], 0.01))) },
  { id: "mask-rims", for: "face:mask", sides: true, size: [30, 24], soft: 0.15, rows: () => lump(GLASS, GAZE, [[0.012, 0], [0.012, 0.034], [0.026, 0.041], [0.018, 0.051], [-0.02, 0.054]], 8, PI / 8), bones: bonesHead, paint: ({ j }) => (j ? [0.42, 0.45, 0.4] : [0.1, 0.12, 0.06]) },
  { id: "mask-panes", for: "face:mask", sides: true, size: [24, 16], soft: 0.3, rows: () => lump(GLASS, GAZE, [[0.03, 0], [0.027, 0.02], [0.016, 0.037]], 8, PI / 8), bones: bonesHead, paint: () => [1, 1, 1], tint: "eyes" },
  { id: "mask-filter", for: "face:mask", size: [36, 30], soft: 0.15, rows: () => lump([0, 1.604, 0.122], [0, -0.42, 1], [[0.088, 0], [0.084, 0.028], [0.088, 0.03], [0.088, 0.046], [0.034, 0.048], [0.03, 0.036], [-0.02, 0.042]], 9), bones: bonesHead, paint: ({ j }) => (j < 2 ? [0.1, 0.11, 0.1] : j < 4 ? [0.46, 0.5, 0.42] : [0.16, 0.18, 0.18]) },
  { id: "mask-breath", for: "face:mask", size: [20, 12], soft: 0.2, rows: () => lump([0, 1.604, 0.122], [0, -0.42, 1], [[0.094, 0], [0.0895, 0.026]], 9), bones: bonesHead, paint: () => [1, 1, 1], tint: "gas" },
  { id: "mask-hose", for: "face:mask", size: [20, 70], soft: 0.25, rows: () => snake([[0.03, 1.575, 0.17, 0], [0.04, 1.568, 0.178, 0.022], [0.094, 1.516, 0.212, 0.023], [0.116, 1.43, 0.214, 0.023], [0.098, 1.34, 0.196, 0.023], [0.07, 1.28, 0.17, 0.023], [0.06, 1.262, 0.15, 0]], 6), bones: ([, y]) => [["torso", 1 - smooth(1.42, 1.56, y)], ["head", smooth(1.42, 1.56, y)]], paint: ({ j, b }) => ((Math.floor(b * 3) + j) % 2 ? [0.12, 0.135, 0.14] : [0.2, 0.225, 0.23]) },
  // His gas: a cylinder over the cape, and one sees through two windows all round how much of it there is.
  { id: "gas", for: "cape:long", size: [50, 50], soft: 0.3, rows: () => [[1.06, 0, 0], [1.06, 0.06, 0], [1.085, 0.078, 0], [1.14, 0.078, 0], [1.14, 0.07, 0], [1.21, 0.07, 0], [1.21, 0.078, 0], [1.27, 0.078, 0], [1.27, 0.07, 0], [1.34, 0.07, 0], [1.34, 0.078, 0], [1.4, 0.078, 0], [1.44, 0.05, 0], [1.455, 0.022, 0], [1.49, 0.022, 0], [1.49, 0, 0]].map(([y, r]) => (r ? Array.from({ length: 8 }, (_, k) => { const a = ((k + 0.5) / 8) * 2 * PI; return [sin(a) * r, y, -0.285 + cos(a) * r]; }) : point(8, [0, y, -0.285]))), bones: on("torso"), paint: ({ j }) => (j > 12 ? [0.5, 0.42, 0.24] : j === 3 || j === 5 || j === 7 || j === 9 ? [0.18, 0.2, 0.17] : [0.46, 0.5, 0.42]) },
  { id: "gas-light", for: "cape:long", size: [40, 20], soft: 0.2, rows: () => [1.142, 1.272].flatMap((y) => { const r = (q, h) => Array.from({ length: 8 }, (_, k) => { const a = ((k + 0.5) / 8) * 2 * PI; return [sin(a) * q, h, -0.285 + cos(a) * q]; }); return [point(8, [0, y, -0.285]), r(0.074, y), r(0.074, y + 0.066), point(8, [0, y + 0.066, -0.285])]; }), bones: on("torso"), paint: () => [1, 1, 1], tint: "gas" },
  { id: "cap-band", for: "head:officer", size: [80, 14], soft: 0.2, rows: () => BANDCAP, bones: bonesHead, paint: () => [1, 0.96, 0.95], tint: "trim" },
  { id: "cap-crown", for: "head:officer", size: [90, 40], soft: 0.15, rows: () => CROWN, bones: bonesHead, reach: 0.05, paint: ({ j }) => (j > 1 ? [0.97, 0.97, 0.96] : j ? [0.7, 0.72, 0.7] : [0.8, 0.8, 0.8]), tint: "body" },
  { id: "cap-peak", for: "head:officer", size: [50, 20], soft: 0.3, rows: () => { const l = [[-0.1, 0.06], [-0.078, 0.116], [-0.04, 0.147], [0, 0.156], [0.04, 0.147], [0.078, 0.116], [0.1, 0.06]], out = [[-0.104, 0.07], [-0.088, 0.158], [-0.05, 0.206], [0, 0.22], [0.05, 0.206], [0.088, 0.158], [0.104, 0.07]]; return [[l, 1.726], [out, 1.7], [out, 1.692], [l, 1.714]].map(([q, y]) => q.map(([x, z]) => [x, y + (z < 0.1 ? 0.004 : 0) - 0.05 * x * x * 8, z])); }, ring: false, away: [0, 1.705, 0.12], bones: bonesHead, paint: ({ j, n }) => (j === 0 ? over([0.05, 0.055, 0.06], [0.3, 0.32, 0.34], smooth(0.2, 0.8, n[2])) : [0.05, 0.05, 0.055]) },
  { id: "cap-badge", for: "head:officer", size: [18, 18], soft: 0.15, rows: () => lump([0, 1.8, 0.166], [0, 0.45, 1], [[0.018, 0], [0.014, 0.018, 1.2], [-0.01, 0.028, 1.2]], 6, PI / 6), bones: bonesHead, paint: () => [1, 1, 1], tint: "brass" },
];

// ---------- the one from the trading city ----------
// A heavy man who has pushed trolleys all his life. An orange vest that shines, open before his belly, and yellow muffs: he has not heard anybody
// for years. The trolleys themselves: storekeeper.js.
const BARREL = [
  half(0.93, [[0, 0.122], [0.064, 0.128], [0.134, 0.095], [0.158, 0.004], [0.135, -0.07], [0.062, -0.106], [0, -0.1]]),
  half(1.0, [[0, 0.152], [0.072, 0.156], [0.142, 0.112], [0.165, 0.004], [0.139, -0.072], [0.062, -0.11], [0, -0.104]]),
  half(1.08, [[0, 0.178], [0.079, 0.18], [0.15, 0.126], [0.169, 0.004], [0.141, -0.074], [0.063, -0.113], [0, -0.107]]),
  half(1.19, [[0, 0.178], [0.079, 0.182], [0.152, 0.128], [0.172, 0.008], [0.15, -0.08], [0.067, -0.132], [0, -0.126]]),
  half(1.31, [[0, 0.152], [0.072, 0.162], [0.147, 0.124], [0.18, 0.014], [0.168, -0.087], [0.074, -0.156], [0, -0.152]]),
  ...SMOOTH.slice(5),
];
// Open in front: from one edge round his back to the other. Columns as in the cage below it, 6 would be the middle in front.
const ROUND = [6.62, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 17.38], open = (R, js, out) => js.map(([j, k = 1]) => ROUND.map((i) => spot(R, i, j, out * k)));
const JERKIN = open(BARREL, [[0.55, 0], [0.56], [1], [2], [3], [4], [5], [5.9], [5.95, 0]], 0.016), jerkin = (i, j, o) => spot(JERKIN, i, j, o);
const storekeeper = [
  { id: "barrel", for: "body:barrel", size: [110, 90], soft: 0.3, rows: () => BARREL, bones: bonesTrunk, paint: ({ p }) => over(clothPaint({ p }), SOOT, 0.6 * blot(p, [0.02, 1.12, 0.17], [0.07, 0.13, 0.1])), tint: "body" },
  { id: "barrel-neck", for: "body:barrel", size: [60, 40], soft: 0.35, rows: () => rowsOf("gullet"), bones: bonesTrunk, paint: like("gullet").paint, tint: "skin" },
  { id: "vest", for: "body:barrel", ring: false, size: [110, 80], soft: 0.2, away: [0, 1.2, 0], rows: () => JERKIN, bones: bonesTrunk, paint: ({ p, u, v }) => over(over(CLOTH, [0.66, 0.6, 0.58], smooth(0.03, 0.02, min(u, 1 - u)) + smooth(0.02, 0.01, v)), SOOT, 0.5 * blot(p, [-0.12, 1.28, -0.1], [0.1, 0.12, 0.1])), tint: "vest" },
  // Two bands around him, two over each shoulder.
  { id: "vest-bands", for: "body:barrel", ring: false, size: [100, 30], soft: 0.15, away: [0, 1.2, 0], rows: () => [[1.35, 1.95], [3.35, 3.85]].flatMap(([a, b]) => { const row = (j, o) => ROUND.map((_, i) => jerkin(i, j, o)), q = [row(a, 0.001), row(a + 0.05, 0.007), row(b - 0.05, 0.007), row(b, 0.001)]; return [q[0].map(() => q[0][6]), ...q, q[3].map(() => q[3][6])]; }).slice(1, -1), bones: bonesTrunk, paint: () => [1, 1, 0.94], tint: "band" },
  { id: "vest-braces", for: "body:barrel", ring: false, size: [20, 110], soft: 0.15, away: [0, 1.2, 0], rows: () => [1.25, 4.7, 7.3, 10.75].flatMap((i, n) => { const l = [3.85, 4.5, 5.1, 6, 6.85].map((j) => [-0.2, 0, 0.2].map((k) => jerkin(i + k * (n % 3 ? 1 : 1.1), j, 0.007))); return [l[0].map(() => l[0][1]), ...l, l[4].map(() => l[4][1])]; }), bones: bonesTrunk, paint: () => [1, 1, 0.94], tint: "band" },
  { id: "badge", for: "body:barrel", size: [24, 20], soft: 0, rows: () => lump(jerkin(10.9, 4.35, 0.002), sub(jerkin(10.9, 4.35, 1), jerkin(10.9, 4.35, 0)), [[0.014, 0], [0.014, 0.034, 1.3], [0, 0.036, 1.3]], 4, PI / 4, [0, 1, 0]), bones: bonesTrunk, paint: () => [0.94, 0.93, 0.88] },
  { id: "reader", for: "body:barrel", size: [24, 30], soft: 0.1, rows: () => lump([-0.172, 0.965, 0.05], [-1, 0.1, 0.35], [[0.046, 0], [0.046, 0.05, 0.6], [0, 0.056, 0.6], [-0.02, 0.05, 0.6]], 4, PI / 4, [0, 1, 0]), bones: bonesPants, paint: ({ j }) => (j ? [0.14, 0.15, 0.16] : [0.2, 0.5, 0.46]) },
  ...[-1, 1].map((q) => ({ id: "muff" + (q < 0 ? "-left" : "-right"), for: "ears:muffs", size: [30, 26], soft: 0.15, rows: () => lump([q * 0.082, 1.658, 0], [q, 0, 0], [[0.056, 0], [0.05, 0.034], [0.03, 0.054, 0.9], [0.004, 0.056, 0.9], [-0.004, 0.048, 0.9]], 8, PI / 8, [0, 1, 0]), bones: bonesHead, paint: ({ j }) => (j > 2 ? [0.16, 0.16, 0.17] : [1, 1, 1]), tint: "muffs" })),
  { id: "muff-arc", for: "ears:muffs&head:none", size: [20, 70], soft: 0.15, rows: () => [-105, -80, -48, -16, 16, 48, 80, 105].map((d, i) => { const a = (d * PI) / 180; return [[0, 0.02], [1, 0], [0, -0.02], [-1, 0]].map(([o, z]) => [sin(a) * (0.094 + o * 0.009), 1.664 + cos(a) * (0.12 + o * 0.009), z - 0.004]); }), bones: bonesHead, paint: () => [1, 1, 1], tint: "muffs" },
  // His beard hangs on the jaw, so the mouth stays open.
  { id: "beard", for: "beard:wild", sides: true, size: [50, 60], soft: 0.1, away: [0, 1.56, 0.03], rows: () => [[0.07, 1.64, 0.01, 0.05, 0.012], [0.066, 1.575, 0.058, 0.1, 0.02], [0.052, 1.55, 0.092, 0.07, 0.022], [0.032, 1.536, 0.12, 0.17, 0.022], [0.014, 1.53, 0.136, 0.1, 0.02], [0, 1.528, 0.14, 0.2, 0.02]].map(([x, y, z, hang, r], i) => { const a = i > 3 ? 0.1 : i > 1 ? 0.6 : 0.95, b = Math.sqrt(1 - a * a), k = i === 5 ? 0 : a; return [[x - k * 0.012, y + 0.012, z - b * 0.014], [x + k * r, y + 0.006, z + b * r], [x + k * r * 0.9, y - hang * 0.45, z + b * r * 1.1], [x * 0.94, y - hang, z - b * 0.004], [x - k * 0.014, y - 0.02, z - b * 0.018]]; }), bones: bonesHead, paint: ({ i, j }) => grey(0.72 + 0.2 * (((i * 3 + j * 5) % 4) / 3)), tint: "hair" },
  { id: "moustache", for: "beard:wild", sides: true, size: [20, 30], soft: 0.1, rows: () => snake([[0.002, 1.618, 0.142, 0.006], [0.016, 1.62, 0.146, 0.012, 0.8], [0.042, 1.607, 0.126, 0.011, 0.8], [0.064, 1.57, 0.092, 0]], 5), bones: bonesHead, paint: ({ i, j }) => grey(0.78 + 0.14 * ((i + j) % 2)), tint: "hair" },
];

// ---------- the one from the airfield ----------
// A giant in a harness: belts as broad as a hand, a ring of steel on his breast, bare arms like tree trunks. The tractor itself: tug.js.
const SINGLET = [...COAT.slice(0, 5).map((r) => r.map(([x, y, z]) => [x * 1.02, y, z * (z > 0 ? 1.06 : 1)])), half(1.47, [[0, 0.118, 1.43], [0.064, 0.122, 1.45], [0.116, 0.09, 1.49], [0.15, 0.016, 1.495], [0.14, -0.064, 1.49], [0.074, -0.138, 1.47], [0, -0.142, 1.45]]), half(1.46, [[0, 0.1, 1.424], [0.056, 0.104, 1.444], [0.102, 0.078, 1.482], [0.136, 0.016, 1.486], [0.126, -0.054, 1.482], [0.066, -0.122, 1.464], [0, -0.126, 1.444]])];
// The belts turn where the body has an edge, or it would come through them, and every one of them is drawn from below upwards. Two cross his breast, two his back, and all meet in a ring of steel.
const STRAPS = [[[6.3, 2.2], [7, 2.75], [7.3, 3.05], [7.95, 4], [8.3, 4.6], [8.62, 5.08]], [[7.5, 0.25], [6.95, 1.05], [6.3, 1.9]], [[11.7, 2.4], [11.25, 3.02], [11, 3.45], [10.62, 4], [10.2, 4.6], [9.85, 5.08]], [[10.7, 0.25], [11.1, 1.05], [11.7, 2]]];
const belts = (cols) => [1, -1].flatMap((q) => STRAPS.flatMap((l) => { const r = l.map(([i, j]) => cols.map(([k, o]) => spot(SINGLET, q > 0 ? i + k : 12 - i - k, j, o))), all = [r[0].map(() => r[0][1]), ...r, r[r.length - 1].map(() => r[r.length - 1][1])]; return q > 0 ? all : all.map((v) => [...v].reverse()); }));
const LINK = [[0.16, 0.95, 0.045], [0.165, 0.905, 0.075], [0.15, 0.868, 0.108], [0.118, 0.84, 0.132], [0.078, 0.826, 0.146], [0.036, 0.828, 0.148], [-0.006, 0.846, 0.142], [-0.044, 0.88, 0.128], [-0.074, 0.925, 0.112]];
const HAT = [
  half(1.69, [[0, 0.13, 1.704], [0.045, 0.124, 1.702], [0.088, 0.088], [0.102, 0.03], [0.1, -0.03], [0.075, -0.095], [0, -0.118]]), half(1.69, [[0, 0.216, 1.692], [0.062, 0.198, 1.692], [0.116, 0.122, 1.688], [0.133, 0.032, 1.686], [0.13, -0.036, 1.686], [0.096, -0.124, 1.686], [0, -0.152, 1.686]]), half(1.704, [[0, 0.212, 1.706], [0.06, 0.194, 1.706], [0.113, 0.119, 1.702], [0.129, 0.032, 1.7], [0.126, -0.036, 1.7], [0.093, -0.12, 1.7], [0, -0.147, 1.7]]), half(1.712, [[0, 0.158, 1.722], [0.054, 0.147, 1.722], [0.1, 0.1], [0.115, 0.03], [0.113, -0.034], [0.085, -0.108], [0, -0.132]]), half(1.79, [[0, 0.142], [0.05, 0.132], [0.093, 0.088], [0.107, 0.026], [0.105, -0.034], [0.078, -0.1], [0, -0.122]]), half(1.848, [[0, 0.082], [0.032, 0.076], [0.06, 0.05], [0.069, 0.014], [0.067, -0.026], [0.05, -0.064], [0, -0.078]]), point(12, [0, 1.864, 0]),
];
const tug = [
  { id: "singlet", for: "body:harness", size: [110, 90], soft: 0.3, rows: () => SINGLET, bones: bonesTrunk, paint: ({ p, j }) => over(over(CLOTH, SEAM, j > 4 ? 0.6 : 0.3 * smooth(0, 0.05, p[2]) * stroke([abs(p[0]), p[1], 0], [[0.02, 1.27, 0], [0.13, 1.25, 0]], 0.02)), SOOT, 0.5 * blot(p, [-0.05, 1.1, 0.12], [0.12, 0.1, 0.12])), tint: "body" },
  { id: "bull-neck", for: "body:harness", size: [70, 50], soft: 0.35, rows: () => [half(1.42, [[0, 0.1], [0.06, 0.11], [0.13, 0.09], [0.18, 0.016], [0.168, -0.07], [0.074, -0.14], [0, -0.14]]), half(1.495, [[0, 0.088], [0.052, 0.09], [0.1, 0.066], [0.128, 0.014], [0.118, -0.05], [0.066, -0.108], [0, -0.114]]), half(1.535, [[0, 0.088], [0.04, 0.084], [0.07, 0.058], [0.083, 0.018], [0.078, -0.032], [0.048, -0.074], [0, -0.082]]), half(1.6, [[0, 0.084], [0.034, 0.08], [0.06, 0.056], [0.068, 0.022], [0.064, -0.02], [0.04, -0.05], [0, -0.06]])], bones: bonesTrunk, paint: ({ p }) => skin(p, 0.4 * smooth(0.02, 0, abs(p[0] - 0.03)) * smooth(0.03, 0.06, p[2]), 3), tint: "skin" },
  { id: "arm-strong", for: "arms:strong", sides: true, size: [70, 120], soft: 0.3, rows: () => rowsOf("arm"), bones: bonesArm, paint: ({ p }) => skin(p, 0.4 * stroke([p[0] - 0.212, p[1], p[2]], [[0.052, 1.31, -0.03], [0.046, 1.272, 0.02], [0.012, 1.262, 0.052], [-0.03, 1.29, 0.05]], 0.02) + 0.35 * stroke([p[0] - 0.212, p[1], p[2]], [[-0.012, 1.098, 0.044], [0.02, 1.0, 0.042]], 0.018), 3), tint: "skin" },
  { id: "belts", for: "body:harness", ring: false, size: [36, 170], soft: 0.15, away: [0, 1.2, 0], rows: () => belts([[-0.38, -0.004], [-0.31, 0.024], [0.31, 0.024], [0.38, -0.004]]), bones: bonesTrunk, paint: ({ i }) => (i === 1 ? [0.95, 0.94, 0.93] : [0.6, 0.58, 0.56]), tint: "belt" },
  { id: "belt-stripes", for: "body:harness", ring: false, size: [24, 130], soft: 0.15, away: [0, 1.2, 0], rows: () => belts([[-0.1, 0.0275], [0.1, 0.0275]]), bones: bonesTrunk, paint: () => [1, 1, 0.94], tint: "band" },
  { id: "girth", for: "body:harness", size: [90, 20], soft: 0.15, rows: () => [[0.962, 0.004], [0.966, 0.022], [1.036, 0.02], [1.04, 0.002]].map(([y, o]) => COAT[0].map(([x, , z]) => { const l = hypot(x, z); return [x * (1 + o / l), y, z * (1 + o / l) * (z > 0 ? 1.06 : 1)]; })), bones: bonesTrunk, paint: ({ v }) => over([0.95, 0.94, 0.93], [0.6, 0.58, 0.56], smooth(0.3, 0.2, abs(v - 0.5)) * 0), tint: "belt" },
  { id: "girth-buckle", for: "body:harness", size: [24, 20], soft: 0.05, rows: () => lump([0, 1.0, 0.128], [0, 0, 1], [[0.014, 0], [0.018, 0.036, 1.25], [0, 0.046, 1.25]], 4, PI / 4, [0, 1, 0]), bones: bonesTrunk, paint: ({ j }) => (j ? [1, 1, 1] : [0.66, 0.66, 0.66]), tint: "buckle" },
  { id: "steel-ring", for: "body:harness", size: [24, 70], soft: 0.3, rows: () => Array.from({ length: 11 }, (_, k) => { const a = (k / 10) * 2 * PI; return Array.from({ length: 5 }, (_, q) => { const b = (q / 5) * 2 * PI, r = 0.062 + cos(b) * 0.014; return [sin(a) * r, 1.212 + cos(a) * r, 0.176 + sin(b) * 0.014 + 0.014 * cos(a)]; }); }), bones: bonesTrunk, paint: () => [0.78, 0.81, 0.83] },
  { id: "chain", for: "body:harness", size: [24, 130], soft: 0.2, rows: () => LINK.flatMap(([x, y, z], i) => { const a = LINK[max(0, i - 1)], b = LINK[min(LINK.length - 1, i + 1)], t = unit(sub(b, a)), side = i % 2 ? [0, 0, 1] : [0.3, 1, 0.3]; return lump([x, y, z], unit(cross(t, cross(side, t))), [[0.0085, 0], [0.0085, 0.015, 1.9], [-0.0085, 0.015, 1.9]], 6, 0, cross(t, unit(cross(t, cross(side, t))))); }), bones: bonesPants, paint: () => [0.5, 0.54, 0.56] },
  { id: "arm-band", for: "body:harness", sides: true, size: [36, 14], soft: 0.15, rows: () => [[1.222, 0.002], [1.224, 0.01], [1.27, 0.01], [1.272, 0.002]].map(([y, k]) => wrist([y, 0.212, 0.001, 0.041, 0.047, 0.056, 0.055], k)), bones: bonesArm, paint: () => [1, 1, 0.94], tint: "band" },
  { id: "back-plate", for: "body:harness", size: [30, 24], soft: 0.1, rows: () => lump([0, 1.235, -0.15], [0, -0.04, -1], [[0.034, 0], [0.034, 0.024], [0.026, 0.05], [0.026, 0.068], [0, 0.076]], 8, PI / 8), bones: bonesTrunk, paint: ({ j }) => (j === 1 ? [0.4, 0.43, 0.45] : [0.76, 0.79, 0.81]) },
  { id: "hat", for: "head:hard", size: [100, 60], soft: 0.25, rows: () => HAT, bones: bonesHead, reach: 0.06, paint: ({ j }) => (j ? [0.97, 0.97, 0.96] : [0.3, 0.3, 0.3]), tint: "head" },
  { id: "hat-ridge", for: "head:hard", ring: false, size: [20, 50], soft: 0.15, away: [0, 1.7, 0], rows: () => [...[3.1, 3.5, 4, 5, 5.7].map((j, n) => [[-0.42, 0], [-0.3, 0.012], [0.3, 0.012], [0.42, 0]].map(([k, o]) => spot(HAT, 6 + k, j, n ? o : 0))), ...[5.7, 5, 4, 3.5, 3.1].map((j, n) => [[0.42, 0], [0.3, 0.012], [-0.3, 0.012], [-0.42, 0]].map(([k, o]) => spot(HAT, k, j, n < 4 ? o : 0)))], bones: bonesHead, paint: () => [1, 1, 1], tint: "head" },
  { id: "goggles", for: "face:goggles", size: [80, 20], soft: 0.2, rows: () => [[1.64, 0.002], [1.645, 0.018], [1.69, 0.02], [1.696, 0.002]].map(([y, o]) => half(y, [[0, 0.138 + o], [0.034, 0.131 + o], [0.064 + o * 0.6, 0.1 + o * 0.8], [0.075 + o * 0.6, 0.05], [0.075 + o * 0.5, -0.006], [0.056 + o * 0.4, -0.063 - o * 0.4], [0, -0.082 - o * 0.5]])), bones: bonesHead, reach: 0.05, paint: () => [0.15, 0.17, 0.18] },
  { id: "goggle-glass", for: "face:goggles", ring: false, size: [40, 14], soft: 0.2, away: [0, 1.66, 0], rows: () => [[1.651, 0.16], [1.669, 0.165], [1.686, 0.161]].map(([y, z]) => [[-0.066, -0.05], [-0.034, -0.008], [0, 0], [0.034, -0.008], [0.066, -0.05]].map(([x, d]) => [x * 1.06, y, z + d])), bones: bonesHead, paint: () => [1, 1, 1], tint: "eyes" },
];

export const PIECES = [...arms, ...paws, ...legs, ...spitter, ...bloater, ...screamer, ...leaper, ...listener, ...whole, ...riot, ...burner, ...commandant, ...storekeeper, ...tug].map((p) => ({ deep: 0.75, ...p }));
