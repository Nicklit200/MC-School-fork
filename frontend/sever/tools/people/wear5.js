// The two heavy ones of his five sets. The iron mask: what a man welds together who wants to walk into the crowd, no two plates of one kind, half
// of a saw blade on his head, a road sign on his shoulder, and behind the slits it glows. The special forces: everything fits, four green eyes
// before his own ones. And the badge on the sleeve of whoever wears a whole set. Cages like those of man.js, see cage.js.
import { mix, noise, smooth } from "../tracer.js";
import { half, hue, over, point, stroke } from "./cage.js";
import { bonesArm, bonesFoot, bonesHead, bonesPants, bonesTrunk } from "./man.js";
import { ARMY, CORNER, KNEE, PADS, SIDE, SLEEVE, add, arm, bar, box, follows, last, led, legs, onto, shaft, shoe, sky, sole, strap, under } from "./wear1.js";
import { FOOT, FOREARM, HANG, SHOULDER, above, bag, belt, belted, block, both, collar, cube, fit, flat, forward, behind, hang, head, inside, inward, lame, loop, nape, neckEnd, only, open, pair, plate, ring, shell, shine, shoulder, slab, sleeve, thin, tight, tongue } from "./wear2.js";
import { WOLF, brick, lay, leaf, many, spun, stud, trousers, wide } from "./wear4.js";

const { PI, abs, cos, floor, hypot, max, min, sign, sin } = Math, D = PI / 180, TUCKED = -0.045;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };
const other = (rows) => rows.map((r) => r.map(([x, y, z]) => [-x, y, z]));
// A place on a cage between four of its points.
const on = (rows, i, j, a, b, d = 0) => { const [p, q, r, s] = [rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]], n = unit(cross(add(r, p, -1), add(s, q, -1))), m = [0, 1, 2].map((c) => mix(mix(p[c], q[c], a), mix(s[c], r[c], a), b)), out = n[0] * m[0] + n[2] * m[2] < 0 ? -1 : 1; return add(m, n, d * out); };
const star = (n) => ({ j }) => floor(j / n);

// ====================================================================================================================================
// The iron mask
// ====================================================================================================================================
const STEEL = 0x87949c, DULL = 0x66727a, GLEAM = 0xdbe4e8, RUST = 0x8a4e2c, HOT = 0xf0600c, EMBER = 0xe84a08, SIGN = 0xe2b032, PITCH = 0x25272a, STRAPS = 0x47372a, QUILT = 0x554a40, SOOT = 0x15171a;
// What was cut out of something else: bright where it rubs, rusty where the rain stands, and once somebody went over it with the grinder.
// It runs down in streaks and stays at the lower edge. low: more of it here than elsewhere.
const rusty = (x, y, z, low = 0) => { const a = Math.atan2(x, z), n = noise(a * 9 + 3, y * 6.5, hypot(x, z) * 8) * 0.75 + noise(a * 23, y * 19, 5) * 0.25; return smooth(0.1, 0.5, n + low * 0.5) * (0.55 + 0.45 * smooth(0.2, 0.5, n + low * 0.5)); };
const iron = (hex = STEEL, { rust = 0.62, wide = 0.006, cuts = [] } = {}) => (rows) => {
  const base = shine(hex, GLEAM, { wide, k: 0.75, low: 0.78 })(rows), ys = rows.flat().map((p) => p[1]), lo = min(...ys), hi = max(...ys);
  return (s) => { const [x, y, z] = s.p, v = (y - lo) / (hi - lo || 1); let c = over(base(s), hue(RUST), rust * rusty(x, y, z, 0.5 - v)); for (const l of cuts) c = over(c, hue(GLEAM), 0.8 * stroke([x, y, 0], l.map(([a, b]) => [a, b, 0]), 0.0032)); return c; };
};

// ---------- the mask ----------
// From the chin upwards, from its ridge outwards: [x, z, y]. Between the fourth row and the fifth one there is the slit.
const FACE = [
  wide([[0, 0.134, 1.486], [0.022, 0.126, 1.49], [0.048, 0.098, 1.5], [0.076, 0.05, 1.522]]), wide([[0, 0.16, 1.54], [0.03, 0.148, 1.542], [0.07, 0.102, 1.549], [0.102, 0.034, 1.56]]),
  wide([[0, 0.168, 1.6], [0.036, 0.152, 1.602], [0.08, 0.105, 1.608], [0.115, 0.028, 1.614]]), wide([[0, 0.165, 1.634], [0.032, 0.15, 1.63], [0.084, 0.106, 1.652], [0.12, 0.024, 1.658]]),
  wide([[0, 0.158, 1.66], [0.033, 0.142, 1.658], [0.085, 0.099, 1.686], [0.12, 0.022, 1.692]]), wide([[0, 0.15, 1.744], [0.044, 0.135, 1.744], [0.086, 0.099, 1.746], [0.12, 0.02, 1.748]]),
];
// A plate over his eyes, bent like a frown, and in the middle it goes down over his nose.
const BROW = [
  wide([[0, 0.182, 1.632], [0.03, 0.166, 1.655], [0.088, 0.116, 1.687], [0.127, 0.028, 1.694]]), wide([[0, 0.186, 1.69], [0.042, 0.165, 1.7], [0.092, 0.116, 1.718], [0.129, 0.026, 1.724]]), wide([[0, 0.164, 1.742], [0.046, 0.15, 1.746], [0.092, 0.108, 1.752], [0.127, 0.022, 1.754]]),
];
const NAPE = [[1.552, 0.118, 0.15], [1.6, 0.128, 0.162], [1.752, 0.124, 0.154]].map(([y, x, b]) => [84, 108, 132, 156, 180, 204, 228, 252, 276].map((a) => [sin(a * D) * x, y + (y < 1.58 ? 0.018 * abs(sin(a * D)) : 0), cos(a * D) * b + 0.004]));
// Half a saw blade stands on his head from his brow to his nape. Its teeth look backwards.
const BLADE = (() => { const mid = [-0.008, 1.716], at = (a, r, x) => [x, mid[1] + sin(a * D) * r, mid[0] + cos(a * D) * r], row = (a, r, set = 0) => [at(a, 0.09, -0.0065), at(a, r - 0.016, -0.0065 + set * 0.5), at(a, r, set - 0.0015), at(a, r, set + 0.0015), at(a, r - 0.016, 0.0065 + set * 0.5), at(a, 0.09, 0.0065)]; return Array.from({ length: 11 }, (_, k) => [row(12 + k * 14, 0.15), row(12 + k * 14 + 12.5, 0.182, k % 2 ? 0.0085 : -0.0085)]).flat().concat([row(167, 0.14)]); })();
const TEETH = [-0.045, -0.03, -0.015, 0, 0.015, 0.03, 0.045];
const RIVETS = [[0.028, 0.158, 1.73], [0.07, 0.132, 1.734], [0.112, 0.064, 1.738], [0.094, 0.07, 1.588], [0.062, 0.113, 1.524]].flatMap(([x, z, y]) => [-1, 1].map((s) => stud([s * x, y, z], [s * x * 0.9, 0.1, z * 0.75], 0.0068, 0.0065)));
const eyes = [[0, 1], [3, 4]].map(([, i]) => i), slit = (s) => s.j === 4 && (s.i === 2 || s.i === 5), glowing = (i, a0, a1, b0, b1) => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(([a, b]) => on(FACE, i, 3, a, b, 0.0022));
const quad = ([a, b, c, d]) => [[a, b], [d, c]];
const mask = [
  head("mask-plate", "mask", plate(FACE, ([x, y, z]) => [x * 0.95, y, z - 0.014]), (s) => (slit(s) || (s.j === 2 && (s.i === 3 || s.i === 4)) ? hue(SOOT) : over(iron(STEEL, { cuts: [[[-0.095, 1.625], [-0.05, 1.56]], [[-0.084, 1.63], [-0.044, 1.572]], [[0.05, 1.52], [0.075, 1.6]]] })(FACE)(s), hue(0x5d4a3a), 0.85 * smooth(0.0052, 0.003, abs(s.p[0])))), { ...open, away: [0, 1.62, 0], size: [110, 90], soft: 0.06, with: ["mask-plate*", "mask-teeth"], deep: 0.7 }),
  // It glows faintly, brightest in the middle.
  ...eyes.map((i, k) => head("mask-fire" + k, "mask", quad(glowing(i, 0.14, 0.9, 0.24, 0.74)), ({ a, b }) => over(hue(HOT), hue(0xffb040), 0.8 * smooth(0.5, 0.1, hypot((a - (k ? 0.35 : 0.65)) * 0.9, b - 0.5))), { ...open, away: [0, 1.66, 0], size: [18, 10], soft: 0, deep: 0, tint: "glow" })),
  head("mask-maw", "mask", quad([[-0.046, 1.548, 0.1435], [0.046, 1.548, 0.1435], [0.046, 1.596, 0.149], [-0.046, 1.596, 0.149]]).map((r) => [r[0], [0, r[0][1], r[0][2] + 0.0185], r[1]]), ({ b }) => over(hue(EMBER), hue(0x5a1606), smooth(0.05, 0.95, b)).map((v) => v * 0.55), { ...open, away: [0, 1.57, 0], size: [20, 10], soft: 0, deep: 0, tint: "glow" }),
  // Bars of iron before his mouth, long and short ones in turn.
  head("mask-teeth", "mask", many(TEETH.map((x, k) => brick([x, 1.5725 - (k % 2) * 0.003, 0.1715 - abs(x) * 0.44], [1, 0, -sign(x) * 0.42], [0, 1, 0.1], [0.0092, k % 2 ? 0.05 : 0.062, 0.011]))), (s) => hue(star(4)(s) % 2 ? 0xaab5bb : 0xc6d0d5), { size: [16, 70], soft: 0, deep: 0.5 }),
  head("mask-plate-brow", "mask", plate(BROW, ([x, y, z]) => [x * 0.94, y, z - 0.018]), iron(0x96a3aa, { cuts: [[[0.05, 1.7], [0.095, 1.745]], [[0.042, 1.71], [0.082, 1.752]]] })(BROW), { ...open, away: [0, 1.69, 0], size: [90, 40], soft: 0.06 }),
  head("mask-plate-dome", "mask", [loop(1.728, 1.7, 0.11, 0.134, 0.142), loop(1.73, 1.7, 0.119, 0.146, 0.153), loop(1.776, 1.764, 0.106, 0.126, 0.138), loop(1.814, 1.808, 0.068, 0.076, 0.092), point(12, [0, 1.828, -0.008])], ({ i, j, p }) => over(over(hue(DULL), hue(RUST), 0.5 * rusty(p[0], p[1], p[2], (1.77 - p[1]) * 4)), hue(GLEAM), j > 0 && i % 3 === 0 ? 0.16 : 0), { size: [90, 40], soft: 0.08 }),
  head("mask-plate-nape", "mask", plate(NAPE, inward(0.9, [0, null, 0])), iron(DULL)(NAPE), { ...open, away: [0, 1.65, 0], size: [90, 44] }),
  head("mask-blade", "mask", BLADE, ({ i, j, p }) => (i === 0 || i === 4 ? over(hue(0x9eabb2), hue(RUST), 0.7 * smooth(0.0, 0.3, noise(p[1] * 24, p[2] * 24, 3))) : hue(GLEAM)), { ...open, away: [0, 1.716, -0.008], size: [30, 110], soft: 0, deep: 0.3 }),
  head("mask-bolts", "mask", many(RIVETS), ({ j }) => hue(j % 4 > 1 ? GLEAM : 0x93a0a7), { size: [16, 90], soft: 0, deep: 0.3 }),
  // Leather around his neck, below all of it.
  { id: "mask-leather", for: "head:mask", size: [90, 34], soft: 0.2, bones: ([, y]) => { const t = smooth(1.49, 1.56, y); return [["torso", 1 - t], ["head", t]]; }, rows: () => [loop(1.456, 1.478, 0.13, 0.118, 0.142), loop(1.478, 1.506, 0.126, 0.122, 0.146), loop(1.53, 1.566, 0.104, 0.108, 0.136), loop(1.545, 1.6, 0.092, 0.092, 0.12)], paint: ({ i, j }) => hue(i % 2 ? STRAPS : 0x5a4230).map((v) => v * (j > 1 ? 0.7 : 1)) },
];

// ---------- the armour ----------
const PANZER = "body:platevest";
const CHEST = [lame([[1.186, [0.192, 0.024], [0.09, 0.174], [0.15, 0.118, 0.022]], [1.258, [0.217, 0.01], [0.1, 0.196], [0.17, 0.127, 0.012]], [1.376, [0.206, 0.004], [0.1, 0.186], [0.168, 0.124, 0.004]], [1.444, [0.166, 0.006], [0.078, 0.148], [0.122, 0.108, -0.002]]]), lame([[1.096, [0.17, 0.016], [0.082, 0.158], [0.142, 0.103, 0.022]], [1.14, [0.184, 0.01], [0.087, 0.17], [0.157, 0.111, 0.018]], [1.222, [0.176, 0.006], [0.088, 0.164], [0.16, 0.114, 0.012]]]), lame([[1.01, [0.154, 0.014], [0.074, 0.143], [0.13, 0.095, 0.022]], [1.05, [0.166, 0.01], [0.078, 0.153], [0.142, 0.101, 0.018]], [1.13, [0.158, 0.006], [0.078, 0.148], [0.146, 0.102, 0.012]]])];
const BEHIND = [[both(1.172, [[0.088, -0.156], [0.144, -0.114]]), both(1.212, [[0.1, -0.168], [0.16, -0.116]]), both(1.37, [[0.102, -0.19], [0.166, -0.128]]), both(1.446, [[0.076, -0.16], [0.118, -0.13]])], [both(1.036, [[0.076, -0.132], [0.128, -0.092]]), both(1.072, [[0.088, -0.144], [0.144, -0.1]]), both(1.206, [[0.092, -0.15], [0.15, -0.108]])]];
const GREAT = [shell([[1.326, 1.35, 0.212, 0.124, 0.114], [1.426, 1.418, 0.21, 0.119, 0.117], [1.494, 1.47, 0.2, 0.08, 0.098], [1.538, 1.506, 0.128, 0.022, 0.066]]), shell([[1.198, 1.236, 0.212, 0.1, 0.095], [1.39, 1.388, 0.212, 0.108, 0.103]])];
// A sign from the side of a road, bent over his other shoulder.
const ROAD = other(shell([[1.218, 1.256, 0.212, 0.112, 0.105], [1.404, 1.394, 0.212, 0.12, 0.114], [1.48, 1.46, 0.203, 0.087, 0.1], [1.526, 1.496, 0.132, 0.022, 0.064]])), sides = (rows, back, tuck) => (l) => other(SHOULDER.fit(l)(plate(other(rows), back, tuck)));
const stripes = (s) => { const t = ((s.u * 1.9 + s.v * 2.3) % 1 + 1) % 1; return over(over(hue(SIGN), hue(PITCH), smooth(0.47, 0.53, t) * smooth(1, 0.94, t)), hue(RUST), 0.4 * rusty(s.p[0], s.p[1], s.p[2], 0.05)); };
// Spikes: where they stand and which way they look.
const SPIKES = [[[0.318, 1.41, 0.046], [0.9, 0.42, 0.34]], [[0.325, 1.412, -0.034], [0.92, 0.42, -0.24]], [[0.262, 1.486, 0.006], [0.5, 1, 0.02]]], spike = (p, v, r, l) => spun(p, v, [[-0.01, 0], [-0.008, r * 1.25], [0.006, r * 1.15], [0.008, r], [l, 0]], 6);
const GUARD = [[1.486, 0.128], [1.55, 0.144], [1.586, 0.148]].map(([y, x]) => [-0.078, -0.03, 0.026, 0.074].map((z, i) => [x + (i % 3 ? 0.012 : 0), y - (i % 3 ? 0 : 0.022), z]));
const BRACER = shell([[0.868, 0.868, 0.212, 0.052, 0.056], [0.98, 0.98, 0.212, 0.078, 0.076], [1.06, 1.036, 0.212, 0.08, 0.078]]);
const SKIRT = hang([[0.758, [0.007, 0.152], [0.06, 0.15], [0.094, 0.138]], [0.79, [0.007, 0.16], [0.075, 0.156], [0.112, 0.139]], [0.89, [0.007, 0.155], [0.078, 0.15], [0.118, 0.13]], [0.952, [0.007, 0.106], [0.075, 0.102], [0.112, 0.086]]]), FLANK = shell([[0.776, 0.76, 0.1, 0.114, 0.124], [0.86, 0.858, 0.1, 0.122, 0.136], [0.964, 0.96, 0.096, 0.07, 0.096]], [22, 58, 94, 126].map((a) => a * D));
// A heavy chain from one shoulder across his chest to the other hip.
const CHAIN = [[0.104, 1.446, 0.148], [0.085, 1.4, 0.19], [0.055, 1.348, 0.213], [0.02, 1.296, 0.226], [-0.014, 1.246, 0.224], [-0.05, 1.196, 0.203], [-0.084, 1.146, 0.184], [-0.112, 1.098, 0.158], [-0.138, 1.05, 0.126], [-0.158, 1.008, 0.084]];
const LINKS = CHAIN.slice(0, -1).flatMap((p, i) => [[p, CHAIN[i + 1], 0.02], [p, CHAIN[i + 1], 0.52]]).map(([p, q, t], i) => { const v = add(q, p, -1), c = add(p, v, t + 0.24), o = [c[0] * 0.5, 0.1, c[2]]; return brick(c, i % 2 ? o : cross(o, v), v, [0.021, 0.04, 0.009]); });
// A cogwheel on his back.
const COG = (() => { const c = [0, 1.296, -0.177], n = [0, 0.14, -1]; return many([spun(c, n, [[-0.004, 0], [-0.004, 0.058], [0.014, 0.058], [0.016, 0.05], [0.016, 0.024], [0.008, 0.022], [0.008, 0]], 12), ...Array.from({ length: 12 }, (_, i) => { const a = ((i + 0.5) / 12) * 2 * PI, x = unit(cross(n, [0, 1, 0])), y = unit(cross(x, n)), v = add(x.map((q) => q * cos(a)), y, sin(a)), b = brick(add(add(c, v, 0.063), n, 0.004), cross(v, n), v, [0.019, 0.019, 0.02]); return b.map((r) => Array.from({ length: 12 }, (_, k) => r[min(3, floor(k / 3))])); })]); })();
const clad = { for: PANZER };
const platevest = [
  { ...clad, id: "platevest-cloth", size: [100, 90], soft: 0.3, bones: (p) => (p[1] < 1.2 ? bonesTrunk(p) : [["torso", 1]]), paint: (s) => (s.j < 3 ? hue(0x2e241c) : over(hue(QUILT), [0, 0, 0], s.i % 2 ? 0.18 : 0)), with: ["platevest-cloth", "platevest-front*", "platevest-back*"], rows: (l) => fit(l)([...belt, ring(1.008, 0.014), ring(1.19, 0.02), ...above(0.011), neckEnd]) },
  // Quilted sleeves, fold over fold.
  { ...clad, id: "platevest-sleeve", sides: true, size: [64, 120], soft: 0.3, bones: bonesArm, paint: ({ j }) => (j < 1 ? hue(0x2a211a) : over(hue(QUILT), [0, 0, 0], j % 2 ? 0.26 : 0)), rows: (l) => thin(l)([sleeve(0.846, -0.004), ...[0.836, 0.886, 0.936, 0.986, 1.036].flatMap((y) => [sleeve(y, 0.011), sleeve(y + 0.026, 0.018)]), sleeve(1.09, [0.012, 0.014, 0.018, 0.012]), sleeve(1.116, 0.019), sleeve(1.15, 0.013), sleeve(1.178, 0.02), sleeve(1.21, 0.013), sleeve(1.34, 0.011), sleeve(1.404, 0.011), point(8, [0.12, 1.477, 0])]) },
  block("platevest-buckle", PANZER, [0, 0.973, 0.132], [0.07, 0.05, 0.016], 0x8f9aa0, { bones: only("hips") }),
  ...CHEST.map((rows, i) => slab("platevest-plate-front" + i, PANZER, rows, forward(i ? 0.036 : 0.052), (r) => { const f = iron([STEEL, DULL, 0x7a868d][i], i ? {} : { cuts: [[[0.03, 1.4], [0.11, 1.3]], [[0.045, 1.405], [0.118, 1.315]], [[-0.12, 1.25], [-0.06, 1.33]]] })(r); return (s) => over(f(s), hue(0x5d4a3a), i ? 0 : 0.85 * smooth(0.0058, 0.0034, abs(s.p[0]))); }, { size: [90, i ? 44 : 84], with: ["platevest-plate-front*", "platevest-chain"], tuck: +!!i })),
  ...BEHIND.map((rows, i) => slab("platevest-plate-back" + i, PANZER, rows, behind(0.045), iron(i ? DULL : STEEL), { size: [84, i ? 50 : 70], with: ["platevest-plate-back*", "platevest-cog"], tuck: i })),
  { ...clad, id: "platevest-cog", size: [50, 120], soft: 0, bones: bonesTrunk, rows: (l) => fit(l)(COG), paint: ({ j, p }) => over(hue(j < 7 ? (j > 3 ? 0x4b4f52 : 0x8b6a4a) : 0x9a7a58), hue(RUST), 0.6 * smooth(0, 0.3, noise(p[0] * 30, p[1] * 30, 1))), deep: 0.4 },
  { ...clad, id: "platevest-chain", size: [20, 190], soft: 0, bones: bonesTrunk, rows: (l) => fit(l)(many(LINKS)), paint: (s) => hue(star(4)(s) % 2 ? 0x8f9ba2 : 0xbac5ca), deep: 0.5 },
  { ...clad, id: "platevest-collar", size: [90, 34], soft: 0.08, bones: only("torso"), paint: ({ j, p }) => over(hue(j === 1 ? GLEAM : j ? SOOT : STEEL), hue(RUST), j ? 0 : 0.5 * rusty(p[0], p[1], p[2], 0.1)), rows: (l) => fit(l)(collar(FOOT, [[0, 0.118, 1.472], [0.055, 0.112, 1.486], [0.096, 0.07, 1.522], [0.112, -0.006, 1.542], [0.1, -0.074, 1.55], [0.058, -0.116, 1.556], [0, -0.124, 1.558]], 0.012, inside)) },
  { ...clad, id: "platevest-strap", sides: true, ...open, soft: 0.1, away: [0.1, 1.37, 0], size: [20, 44], bones: only("torso"), paint: flat(STRAPS), rows: (l) => fit(l)(shoulder(0.094, 0.142, [0.006, 0.026, 0.026, 0.006], [24, 66, 114, 158].map((a) => a * D))) },
  // On one side three plates with spikes on them and one that guards his neck, on the other one the sign.
  slab("platevest-plate-low", PANZER, GREAT[1], inward(0.82, [0.205, 1.35, 0]), iron(DULL), { ...SHOULDER, sides: false, tuck: 1 }),
  slab("platevest-plate-great", PANZER, GREAT[0], inward(0.84, [0.2, 1.36, 0]), iron(STEEL, { cuts: [[[0.28, 1.4], [0.31, 1.46]]] }), { ...SHOULDER, sides: false }),
  { ...clad, id: "platevest-spikes", size: [26, 60], soft: 0, bones: bonesArm, rows: (l) => SHOULDER.fit(l)(many(SPIKES.map(([p, v]) => spike(p, v, 0.015, 0.064)))), paint: ({ j, b }) => (j % 5 < 2 ? hue(DULL) : over(hue(0x9aa7ae), hue(0xf0f5f7), b * (j % 5 > 2 ? 1 : 0))), deep: 0.3 },
  slab("platevest-plate-guard", PANZER, GUARD, ([x, y, z]) => [x - 0.012, y, z * 0.96], iron(0x96a3aa), { ...SHOULDER, sides: false, away: [0.05, 1.52, 0], size: [40, 30], bones: only("torso") }),
  { ...clad, ...open, id: "platevest-plate-sign", away: [-0.2, 1.33, 0], size: [66, 74], bones: bonesArm, paint: (s) => over(stripes(s), hue(GLEAM), 0.7 * (s.i < 1 || s.j < 1 || s.i > 3 || s.j > 3 ? 1 : 0)), rows: sides(ROAD, inward(0.85, [0.203, 1.35, 0])) },
  { ...clad, id: "platevest-plate-bolts", size: [14, 40], soft: 0, bones: bonesArm, rows: (l) => other(SHOULDER.fit(l)(other(many([[-0.316, 1.36, 0.05], [-0.319, 1.36, -0.045], [-0.284, 1.285, 0.072]].map(([x, y, z]) => stud([x, y, z], [x + 0.2, 0.1, z], 0.009, 0.009)))))), paint: ({ j }) => hue(j % 4 > 1 ? GLEAM : DULL), deep: 0.3 },
  slab("platevest-plate-bracer", PANZER, BRACER, inward(0.7, [0.212, null, 0]), iron(DULL), FOREARM),
  ...[[0.9, 0.033, 0.032], [0.99, 0.0405, 0.036]].map(([y, o, f], i) => ({ ...clad, id: "platevest-thong" + i, sides: true, size: [44, 8], soft: 0.15, bones: only("low"), rows: (l) => thin(l)([sleeve(y - 0.011, [0.014, o, f, f]), sleeve(y + 0.011, [0.014, o + 0.001, f + 0.001, f + 0.001])]), paint: flat(STRAPS), deep: 0.3 })),
  tongue("platevest-tongue", PANZER, 0.77, 0.06, 0.131, STRAPS),
  slab("platevest-plate-skirt", PANZER, SKIRT, forward(0.02), iron(STEEL), { ...HANG, size: [40, 50], tuck: 1 }),
  slab("platevest-plate-flank", PANZER, FLANK, inward(0.84, [0.1, null, 0]), iron(DULL), { ...HANG, size: [56, 50], tuck: 1 }),
  ...pair("platevest", 0x352921, DULL),
];

// ---------- plates on his legs ----------
const CUISSE = shell([[0.55, 0.562, 0.098, 0.088, 0.096], [0.69, 0.69, 0.098, 0.105, 0.114], [0.812, 0.784, 0.1, 0.112, 0.116]], [-46, -12, 22, 60, 98].map((a) => a * D));
const GREAVE = [[0.128, 0.06, 0.076], [0.2, 0.066, 0.078], [0.33, 0.086, 0.09], [0.418, 0.08, 0.087]].map(([y, w, f]) => [-80, -42, 0, 42, 80].map((a) => { const s = sin(a * D), c = cos(a * D); return [0.097 + s * w, y + (y > 0.4 ? 0.016 * c : 0), c * (f + (a ? 0 : 0.014)) - 0.006]; }));
const COP = KNEE.map((r, j) => r.map(([x, y, z]) => { const X = x - 0.095, l = hypot(X, z) || 1, d = j ? 0.0095 : 0; return [0.095 + X * (1 + d / l), 0.47 + (y - 0.47) * (j ? 1.1 : 1), z * (1 + d / l)]; }));
// Between thigh and shin it turns by half of the angle, its rim gives way.
const bonesCop = ([, y, z]) => { const t = 0.5 + (z < 0.096 ? 0.36 * mix(-1, 1, smooth(0.4, 0.54, y)) : 0); return [["shin", 1 - t], ["thigh", t]]; };
const inGreaves = { for: "legs:greaves", sides: true };
const greaves = [
  ...trousers("greaves", ({ p, i }) => over(sky(hue(0x574739), p[1], 0.1, 0.95), [0, 0, 0], i % 3 === 1 ? 0.14 : 0), { belt: 0x2e241c, metal: RUST }),
  ...[0.6, 0.72].map((y, i) => ({ ...inGreaves, id: "greaves-strap" + i, ring: false, away: [0.097, y, 0], size: [60, 10], soft: 0.2, bones: bonesPants, rows: legs(strap(y, 0.098, -0.001, 0.071 + i * 0.011, 0.079 + i * 0.013, 0.085 + i * 0.011, 0.081 + i * 0.013, 0.013)), paint: flat(0x33261c), deep: 0.3 })),
  ...[0.19, 0.318].map((y, i) => ({ ...inGreaves, id: "greaves-thong" + i, ring: false, away: [0.095, y, 0], size: [60, 10], soft: 0.2, bones: bonesFoot, rows: legs(strap(y, 0.095, -0.005, 0.056 + i * 0.02, 0.058 + i * 0.022, 0.058 + i * 0.018, 0.066 + i * 0.028, 0.012)), paint: flat(0x33261c), deep: 0.3 })),
  { ...inGreaves, ...open, id: "greaves-plate-thigh", away: [0.1, 0.68, 0], size: [70, 64], bones: only("thigh"), paint: iron(STEEL, { cuts: [[[0.12, 0.62], [0.17, 0.71]]] })(CUISSE), rows: legs(plate(CUISSE, inward(0.86, [0.098, null, 0]))) },
  { ...inGreaves, ...open, id: "greaves-plate-shin", away: [0.095, 0.27, 0], size: [66, 74], bones: bonesFoot, paint: iron(0x7a868d, { rust: 0.9 })(GREAVE), rows: legs(plate(GREAVE, inward(0.86, [0.096, null, -0.004]))) },
  { ...inGreaves, id: "greaves-plate-knee", size: [56, 34], soft: 0, bones: bonesCop, rows: legs(COP), paint: ({ j, p }) => over(hue(j > 1 ? 0xa4b0b7 : DULL), hue(RUST), 0.45 * smooth(0.5, 0.42, p[1])), deep: 0.3 },
  { ...inGreaves, id: "greaves-plate-spike", size: [26, 24], soft: 0, bones: () => [["shin", 0.5], ["thigh", 0.5]], rows: legs(spike([0.095, 0.47, 0.104], [0, 0.12, 1], 0.014, 0.046)), paint: ({ j, b }) => (j < 2 ? hue(DULL) : over(hue(0x9aa7ae), hue(0xf0f5f7), j > 2 ? b : 0)), deep: 0.2 },
  { ...inGreaves, id: "greaves-plate-bolts", size: [14, 60], soft: 0, bones: (p) => (p[1] > 0.5 ? [["thigh", 1]] : [["shin", 1]]), rows: legs(many([[0.17, 0.78, 0.086], [0.18, 0.6, 0.058], [0.062, 0.6, 0.096], [0.152, 0.37, 0.066], [0.045, 0.37, 0.07], [0.142, 0.165, 0.046]].map(([x, y, z]) => stud([x, y, z], [x - 0.097, 0, z], 0.0085, 0.008)))), paint: ({ j }) => hue(j % 4 > 1 ? GLEAM : 0x8d9aa1), deep: 0.3 },
];

// ---------- iron on his feet ----------
// Larger than the shoe below it by so much.
const grown = (r, d, up = 0) => { const x = r.reduce((a, p) => a + p[0], 0) / r.length, z = r.reduce((a, p) => a + p[2], 0) / r.length; return r.map(([X, y, Z]) => { const l = hypot(X - x, Z - z) || 1; return [X + ((X - x) / l) * d, y + up, Z + ((Z - z) / l) * d]; }); };
const HEAVY = [sole(0.044, 0.001), sole(0.072, 0.001, -0.002), grown(ARMY[2], 0.004, 0.008), grown(ARMY[3], 0.005, 0.01), shaft(0.156, 0.046, 0.064, 0.056, -0.004), shaft(0.212, 0.05, 0.054, 0.062), shaft(0.262, 0.059, 0.055, 0.074), shaft(0.278, 0.0635, 0.06, 0.08), shaft(0.279, 0.051, 0.047, 0.067)];
// A cap over his toes: the front half of the shoe again, a little larger, its edge sunk into the leather. from, to: which of the twelve corners.
const cap = (rows, d, from = 2, to = 9) => { const cut = rows.map((r) => r.slice(from, to + 1)), up = cut.map((r, j) => { const o = grown(rows[j], j > 2 ? d * 0.5 : d, j > 1 ? d * 0.8 : 0).slice(from, to + 1); return o.map((p, i) => (i === 0 || i === o.length - 1 ? add(r[i], [0, -0.002, 0]) : p)); }); return up; };
const TOE = [sole(0.046, 0.001), sole(0.074, 0.001, -0.002), grown(ARMY[2], 0.004, 0.008), last([[-0.014, 0.092, -0.02], [-0.02, 0.095, 0.0], [-0.026, 0.096, 0.05], [-0.024, 0.093, 0.102], [-0.018, 0.09, 0.138], [-0.008, 0.089, 0.15], [0.01, 0.089, 0.149], [0.022, 0.09, 0.135], [0.027, 0.093, 0.098], [0.027, 0.096, 0.048], [0.02, 0.095, 0.0], [0.014, 0.092, -0.02]])];
const inIron = { for: "feet:ironboots", bones: bonesFoot, sides: true };
const ironboots = [
  { ...inIron, id: "ironboots-upper", size: [104, 84], soft: 0.2, rows: shoe(HEAVY), paint: ({ p, j }) => sky(hue(j > 6 ? 0x66503e : 0x493b30), p[1], 0, 0.27), with: ["ironboots-*"] },
  { ...inIron, id: "ironboots-sole", size: [100, 26], soft: 0.06, rows: shoe(under(0.05, 0.01)), paint: ({ j }) => hue(j > 1 ? DULL : 0x3c4246), deep: 0.3 },
  { ...inIron, id: "ironboots-plate-toe", ring: false, away: [0.1, 0.04, 0.1], size: [80, 44], soft: 0.08, rows: shoe(cap(TOE, 0.0065)), paint: ({ p, j }) => over(hue(j > 2 ? 0xa9b5bb : STEEL), hue(RUST), 0.6 * smooth(0.07, 0.045, p[1])), deep: 0.4 },
  // Three plates up his instep, and bolts on the cap.
  ...[0.106, 0.13, 0.156].map((y, i) => ({ ...inIron, id: "ironboots-plate" + i, size: [30, 16], soft: 0, rows: shoe(bar(HEAVY, y, 0.037 - i * 0.002, 0.0125).map((r, j) => (j === 1 ? r.map((v) => [v[0], v[1] + 0.001, v[2] + 0.005]) : j === 2 ? r.map((v) => [v[0], v[1], v[2] + 0.007]) : r))), paint: () => hue(i % 2 ? DULL : 0x93a0a7), deep: 0.4 })),
  { ...inIron, id: "ironboots-plate-bolts", size: [14, 30], soft: 0, rows: shoe(many([[0.07, 0.078, 0.176], [0.112, 0.08, 0.196], [0.15, 0.077, 0.166]].map((p) => stud(p, [p[0] - 0.11, 0.6, p[2] - 0.1], 0.0075, 0.007)))), paint: ({ j }) => hue(j % 4 > 1 ? GLEAM : DULL), deep: 0.2 },
];

// ====================================================================================================================================
// The special forces
// ====================================================================================================================================
const KHAKI = 0xa89a72, SAGE = 0x747a54, EARTH = 0x655340, PALE = 0xcabd96, GRAPH = 0x48524f, EDGE = 0x8b9890, COYOTE = 0xa0865a, COYOTE2 = 0x836c46, BLACK = 0x272c2e, GOLD = 0xe4ae3c, GREEN = 0x16b848;
// Large soft patches in four colours: from far away he is no colour at all.
const camo = (low = 0.1, high = 1.5) => ({ p: [x, y, z] }) => { const n = noise(x * 12 + 7, y * 8.5, z * 12), m = noise(x * 13 + 31, y * 9 + 5, z * 13 + 2); return sky(over(over(over(hue(KHAKI), hue(SAGE), smooth(-0.03, 0.03, n)), hue(EARTH), smooth(0.15, 0.2, m)), hue(PALE), smooth(0.26, 0.31, -n)), y, low, high); };
const webbing = (hex) => shine(hex, EDGE, { wide: 0.0055, k: 0.7, low: 0.84 });

// ---------- helmet ----------
const HIGHCUT = [
  half(1.7, [[0, 0.12, 1.726], [0.058, 0.106, 1.725], [0.1, 0.05, 1.73], [0.108, -0.004, 1.742], [0.1, -0.062, 1.716], [0.057, -0.12, 1.664], [0, -0.132, 1.654]]), half(1.7, [[0, 0.142, 1.721], [0.069, 0.124, 1.72], [0.113, 0.056, 1.726], [0.122, -0.004, 1.739], [0.113, -0.069, 1.711], [0.066, -0.136, 1.658], [0, -0.152, 1.648]]),
  half(1.7, [[0, 0.147, 1.757], [0.073, 0.126, 1.757], [0.117, 0.057, 1.761], [0.125, -0.006, 1.765], [0.115, -0.076, 1.752], [0.067, -0.141, 1.72], [0, -0.158, 1.714]]), loop(1.798, 1.792, 0.106, 0.122, 0.134), loop(1.829, 1.827, 0.066, 0.073, 0.084), point(12, [0, 1.842, -0.004]),
];
// Close to his head from the cheeks around the back: [x, z] from its edge to the middle behind.
const SOCK = [[1.47, [0.05, 0.074], [0.074, 0.042], [0.082, 0], [0.077, -0.044], [0.05, -0.08], [0, -0.094]], [1.535, [0.046, 0.072], [0.066, 0.044], [0.072, 0.002], [0.068, -0.04], [0.046, -0.07], [0, -0.086]], [1.595, [0.064, 0.056], [0.0745, 0.018], [0.0755, -0.03], [0.063, -0.066], [0.034, -0.087], [0, -0.094]], [1.65, [0.075, 0.054], [0.084, 0.012], [0.084, -0.04], [0.068, -0.082], [0.036, -0.108], [0, -0.116]], [1.716, [0.075, 0.054], [0.085, 0.006], [0.084, -0.046], [0.067, -0.088], [0.035, -0.113], [0, -0.121]]].map(([y, ...r]) => [...r.map(([x, z]) => [-x, y, z]), ...r.slice(0, -1).reverse().map(([x, z]) => [x, y, z])]);
const JAW = [
  wide([[0, 0.1, 1.468], [0.034, 0.094, 1.47], [0.068, 0.06, 1.476], [0.084, 0.02, 1.482]]), wide([[0, 0.134, 1.53], [0.03, 0.124, 1.531], [0.064, 0.08, 1.536], [0.079, 0.036, 1.542]]), wide([[0, 0.146, 1.578], [0.034, 0.13, 1.579], [0.068, 0.088, 1.583], [0.083, 0.04, 1.588]]),
  wide([[0, 0.156, 1.618], [0.027, 0.136, 1.617], [0.066, 0.096, 1.62], [0.085, 0.044, 1.624]]), wide([[0, 0.14, 1.648], [0.022, 0.126, 1.643], [0.062, 0.098, 1.641], [0.084, 0.05, 1.644]]),
];
// Four tubes, two that look ahead and two that look aside: where each of them begins, and which way it looks.
const TUBES = [[[0.0245, 1.669, 0.118], [0.05, -0.03, 1]], [[0.0665, 1.669, 0.098], [0.52, -0.03, 1]]];
const nvhelmet = [
  head("nvhelmet-shell", "nvhelmet", HIGHCUT, (s) => (s.j < 1 ? hue(BLACK) : s.j < 2 ? over(camo(1.6, 1.84)(s), hue(0x3b4036), 0.3) : camo(1.6, 1.84)(s)), { size: [120, 60], soft: 0.16, with: ["nvhelmet-shell", "nvhelmet-rail"] }),
  head("nvhelmet-sock", "nvhelmet", SOCK, ({ p }) => sky(hue(0x3c4443), p[1], 1.45, 1.7), { ring: false, away: [0, 1.6, 0], size: [70, 50], soft: 0.4 }),
  head("nvhelmet-jaw", "nvhelmet", plate(JAW, ([x, y, z]) => [x * 0.94, y, z - 0.012]), (s) => over(shine(0x3a4244, 0x93a19c, { wide: 0.005, k: 0.7 })(JAW)(s), hue(0x14181a), 0.9 * max(0, ...[1.556, 1.57, 1.584].map((y) => stroke([abs(s.p[0]), s.p[1], 0], [[0.03, y, 0], [0.056, y + 0.005, 0]], 0.0036)))), { ...open, away: [0, 1.56, 0], size: [80, 60], soft: 0.1 }),
  // On his ears he hears better than without them.
  head("nvhelmet-ears", "nvhelmet", spun([0.084, 1.652, -0.01], [1, 0.03, 0.02], [[0, 0], [0, 0.038], [0.014, 0.0395], [0.016, 0.034], [0.03, 0.03], [0.035, 0.014], [0.035, 0]], 8), ({ j }) => hue(j < 2 ? 0x202526 : j > 3 ? 0x6b7768 : 0x525d52), { sides: true, size: [44, 36], soft: 0.1, deep: 0.4 }),
  head("nvhelmet-rail", "nvhelmet", many([brick([0.1235, 1.75, -0.012], [0, 0.05, 1], [-0.05, 1, 0], [0.11, 0.022, 0.012]), brick([0.129, 1.751, 0.012], [0, 0.05, 1], [-0.05, 1, 0], [0.036, 0.03, 0.012])]), ({ j }) => hue(j < 4 ? BLACK : 0x3e4648), { sides: true, size: [20, 30], soft: 0, deep: 0.3 }),
  head("nvhelmet-mount", "nvhelmet", many([cube([0, 1.762, 0.149], [0.05, 0.05, 0.016], 0, 0.1), cube([0, 1.736, 0.163], [0.03, 0.03, 0.03]), cube([0, 1.709, 0.166], [0.034, 0.034, 0.024]), brick([0, 1.694, 0.156], [1, 0, 0], [0, 1, 0], [0.084, 0.015, 0.034]), brick([0.062, 1.694, 0.137], [1, 0, -0.5], [0, 1, 0], [0.06, 0.015, 0.034]), brick([-0.062, 1.694, 0.137], [1, 0, 0.5], [0, 1, 0], [0.06, 0.015, 0.034])]), ({ j }) => hue(j < 4 ? 0x3e4648 : j < 12 ? BLACK : 0x353c3e), { size: [24, 60], soft: 0, deep: 0.3 }),
  ...TUBES.flatMap(([p, v], i) => [
    head("nvhelmet-tube" + i, "nvhelmet", spun(p, v, [[0, 0], [0, 0.0165], [0.012, 0.0185], [0.04, 0.018], [0.0425, 0.0222], [0.071, 0.0228], [0.0715, 0.0178], [0.067, 0.0174], [0.067, 0]], 8), ({ j }) => hue(j > 5 ? 0x0c1410 : j === 4 || j === 3 ? 0x4c565a : 0x2f3638), { sides: true, size: [34, 36], soft: 0.14, deep: 0.35 }),
    head("nvhelmet-lens" + i, "nvhelmet", spun(p, v, [[0.0672, 0], [0.0672, 0.0172], [0.0712, 0.009], [0.0725, 0]], 8), ({ j, b }) => (j < 1 ? hue(GREEN) : over(hue(GREEN), hue(0x7dffa0), j > 1 ? 0.35 + 0.5 * b : 0.35 * b)), { sides: true, size: [20, 12], soft: 0.3, deep: 0, tint: "glow" }),
  ]),
  // A battery behind, so that it does not pull his head down, and his colour on it.
  head("nvhelmet-pack", "nvhelmet", many([cube([0, 1.716, -0.163], [0.078, 0.05, 0.026], 0, -0.12), cube([0, 1.716, -0.178], [0.056, 0.018, 0.01], 0, -0.12)]), ({ j }) => hue(j < 4 ? BLACK : GOLD), { size: [20, 20], soft: 0, deep: 0.3 }),
];

// ---------- plate carrier ----------
const CARRIER = "body:platecarrier";
const FRONTAL = [both(1.082, [[0.078, 0.15], [0.126, 0.128]]), both(1.118, [[0.092, 0.161], [0.147, 0.124]]), both(1.315, [[0.097, 0.192], [0.157, 0.14]]), both(1.395, [[0.085, 0.174], [0.129, 0.14]]), both(1.44, [[0.066, 0.15], [0.098, 0.126]])];
const DORSAL = [both(1.082, [[0.078, -0.136], [0.126, -0.112]]), both(1.118, [[0.092, -0.146], [0.147, -0.108]]), both(1.3, [[0.097, -0.174], [0.157, -0.126]]), both(1.395, [[0.085, -0.17], [0.129, -0.134]]), both(1.444, [[0.066, -0.15], [0.098, -0.128]])];
const WATER = [both(1.13, [[0.05, -0.188], [0.072, -0.166]]), both(1.158, [[0.06, -0.206], [0.086, -0.17]]), both(1.33, [[0.06, -0.216], [0.084, -0.18]]), both(1.392, [[0.046, -0.196], [0.064, -0.172]])];
const MAGS = [[-0.07, -0.2, 0.152], [0, 0, 0.1605], [0.07, 0.2, 0.152]];
const equipped = { for: CARRIER };
const platecarrier = [
  { ...equipped, id: "platecarrier-shirt", size: [120, 100], soft: 0.4, bones: (p) => (p[1] < 1.2 ? bonesTrunk(p) : [["torso", 1]]), paint: (s) => (s.j < 3 ? hue(BLACK) : camo(0.9, 1.5)(s)), with: ["platecarrier-shirt", "platecarrier-plate*", "platecarrier-strap"], rows: (l) => fit(l)([...belt, ring(1.02, 0.012), ring(1.1, 0.012), ...above(0.009), nape(1.478, 1.5, 0.078, 0.079, 0.088), nape(1.497, 1.527, 0.071, 0.076, 0.085), nape(1.496, 1.526, 0.063, 0.068, 0.077), neckEnd]) },
  { ...equipped, id: "platecarrier-sleeve", sides: true, size: [80, 150], soft: 0.3, bones: bonesArm, paint: (s) => (s.j < 1 ? hue(0x2c2a22) : s.j < 3 ? over(camo(0.8, 1.45)(s), hue(0x3b4036), 0.45) : camo(0.8, 1.45)(s)), rows: (l) => thin(l)([sleeve(0.846, -0.004), sleeve(0.828, 0.009), sleeve(0.866, 0.01), sleeve(0.87, 0.014), sleeve(1.0, 0.016), sleeve(1.05, [0.012, 0.013, 0.012, 0.018]), sleeve(1.088, [0.014, 0.016, 0.018, 0.013]), sleeve(1.12, [0.01, 0.01, 0.009, 0.012]), sleeve(1.2, 0.013), sleeve(1.3, 0.013), sleeve(1.38, 0.012), sleeve(1.43, 0.011), point(8, [0.12, 1.476, 0])]) },
  block("platecarrier-buckle", CARRIER, [0, 0.973, 0.131], [0.06, 0.044, 0.016], GOLD, { bones: only("hips") }),
  // Broad bands hold front and back together.
  { ...equipped, id: "platecarrier-side", sides: true, ...open, soft: 0.2, away: [0, 1.15, 0], size: [40, 30], bones: bonesTrunk, paint: ({ j, b }) => over(hue(GRAPH), hue(0x313836), abs(b - 0.5) < 0.1 && j === 1 ? 1 : 0), rows: (l) => fit(l)([[1.098, 0.004], [1.096, 0.019], [1.216, 0.019], [1.218, 0.004]].map(([y, d]) => [44, 70, 98, 126].map((a) => sidePoint(y, a, d)))) },
  slab("platecarrier-plate-front", CARRIER, FRONTAL, forward(0.04), webbing(GRAPH), { size: [96, 96], with: ["platecarrier-plate*", "platecarrier-strap", "platecarrier-mag*", "platecarrier-chest"] }),
  slab("platecarrier-plate-back", CARRIER, DORSAL, behind(0.04), webbing(GRAPH), { size: [90, 90], with: ["platecarrier-plate*", "platecarrier-water"] }),
  { ...equipped, id: "platecarrier-strap", sides: true, ...open, soft: 0.12, away: [0.1, 1.37, 0], size: [30, 70], bones: (p) => (p[1] < 1.2 ? bonesTrunk(p) : [["torso", 1]]), paint: flat(0x3c4543), rows: (l) => fit(l)(shoulder(0.072, 0.132, 0.024)) },
  // Three magazines, each of them looks out of its pouch.
  ...MAGS.map(([x, a, z], i) => bag("platecarrier-mag" + i, CARRIER, [x, 1.086, z], a, [0.031, 0.104, 0.036], COYOTE, 0xb59a6b)),
  { ...equipped, id: "platecarrier-magtops", size: [20, 60], soft: 0, bones: () => [["hips", 0.07], ["torso", 0.93]], rows: (l) => fit(l)(many(MAGS.map(([x, a, z]) => cube([x + sin(a) * 0.018, 1.2, z + 0.021], [0.046, 0.044, 0.022], a)))), paint: ({ j }) => hue(j % 4 > 1 ? 0x59646a : BLACK), deep: 0.3 },
  // A flat pouch before his chest with his sign in gold, and a radio on his shoulder.
  { ...equipped, id: "platecarrier-chest", size: [24, 40], soft: 0, bones: () => [["torso", 1]], rows: (l) => fit(l)(many([cube([-0.018, 1.322, 0.196], [0.112, 0.074, 0.026], 0, 0.2), cube([-0.018, 1.352, 0.194], [0.118, 0.028, 0.034], 0, 0.2), cube([-0.018, 1.3135, 0.2135], [0.062, 0.03, 0.006], 0, 0.2), cube([-0.018, 1.3135, 0.217], [0.05, 0.009, 0.005], 0, 0.2)])), paint: (s) => hue([COYOTE, 0xb59a6b, GOLD, BLACK][star(4)(s)]), deep: 0.3 },
  { ...equipped, id: "platecarrier-radio", size: [20, 60], soft: 0, bones: () => [["torso", 1]], rows: (l) => fit(l)(many([cube([0.112, 1.334, 0.166], [0.05, 0.092, 0.036], 0.5, 0.2), cube([0.1165, 1.388, 0.153], [0.016, 0.02, 0.016], 0.5, 0.2), brick([0.13, 1.47, 0.128], [1, 0, 0], [0.06, 1, -0.2], [0.006, 0.17, 0.006])])), paint: (s) => hue([0x39413f, 0x6d7a72, 0x1a1e20][star(4)(s)]), deep: 0.3 },
  slab("platecarrier-water", CARRIER, WATER, behind(0.03), webbing(0x566058), { size: [60, 60], with: ["platecarrier-water", "platecarrier-plate-back"] }),
  // The head of a wolf again, in gold.
  { ...equipped, id: "platecarrier-wolf", sides: true, ring: false, away: [0, 1.25, 0], size: [14, 26], soft: 0, bones: bonesTrunk, rows: (l) => fit(l)(WOLF.map((r) => r.map(([x, y]) => [x * 0.66, 1.25 + y * 0.66, -0.2135 - (y * 0.66 + 0.02) * 0.058 - 0.0035]))), paint: flat(GOLD), deep: 0 },
  // What he has behind his hips.
  ...[-1, 1].map((s, i) => bag("platecarrier-bag" + i, CARRIER, [s * 0.1, 0.948, -0.136], s > 0 ? PI - 0.5 : PI + 0.5, [0.042, 0.088, 0.04], COYOTE2, COYOTE)),
  slab("platecarrier-plate-elbow", CARRIER, [[1.02, 0.068, 0.05], [1.07, 0.079, 0.066], [1.132, 0.07, 0.054]].map(([y, r, w]) => [[-0.7, 0.55], [-0.24, 1], [0.6, 0.94], [1, 0.26]].map(([a, b]) => [0.212 + a * w, y, -0.002 - b * r])), inward(0.78, [0.212, null, 0]), shine(0x353c3e, EDGE, { wide: 0.005, k: 0.6 }), { sides: true, fit: thin, away: [0.212, 1.08, 0], size: [30, 30], bones: () => [["low", 0.5], ["up", 0.5]] }),
  ...pair("platecarrier", BLACK, COYOTE2),
].map((p) => (p.id.startsWith("platecarrier-bag") ? { ...p, bones: only("hips"), away: [0, 0.99, -0.05] } : p));
// A place on the side of his trunk, so far over his skin: as ring() measures it.
function sidePoint(y, a, d) { const r = ring(y, d), at = [36, 62, 90, 112, 140], [x, z] = [0, 2].map((c) => { let i = 0; while (i < 3 && a > at[i + 1]) i++; const t = (a - at[i]) / (at[i + 1] - at[i]); return mix(r[5 + i][c], r[6 + i][c], t); }); return [x, y, z]; }

// ---------- trousers and boots ----------
const SHIELD = [[0.4, 0.05, 0.062, 0.084], [0.432, 0.058, 0.068, 0.098], [0.505, 0.059, 0.072, 0.104], [0.556, 0.046, 0.07, 0.094]].map(([y, w, z0, z1]) => [[-1, 0], [-0.52, 1], [0.52, 1], [1, 0]].map(([a, k]) => [0.096 + a * w, y, k ? z1 : z0]));
const inTac = { for: "legs:tacpants", sides: true };
const tacpants = [
  ...trousers("tacpants", camo(0.05, 0.95), { belt: BLACK, metal: GOLD }),
  ...[0.412, 0.548].map((y, i) => ({ ...inTac, id: "tacpants-strap" + i, ring: false, away: [0.095, y, 0], size: [60, 8], soft: 0.2, bones: bonesPants, rows: legs(strap(y + (i ? 0 : 0.014), 0.0955, 0, 0.061 + i * 0.005, 0.064 + i * 0.008, 0.07 + i * 0.011, 0.073 - i * 0.001, 0.009)), paint: flat(BLACK), deep: 0.3 })),
  { ...inTac, ...open, id: "tacpants-plate-knee", away: [0.095, 0.47, 0], size: [44, 44], soft: 0.1, bones: bonesCop, paint: (s) => over(shine(0x3c4547, EDGE, { wide: 0.006, k: 0.75 })(SHIELD)(s), hue(COYOTE), s.i === 2 && s.j === 2 && abs(s.b - 0.5) < 0.22 ? 0.9 : 0), rows: legs(plate(SHIELD, ([x, y, z]) => [x, y, z - 0.02])) },
  // A pouch on each thigh, two straps hold it.
  ...[0.6, 0.66].map((y, i) => ({ ...inTac, id: "tacpants-belt" + i, ring: false, away: [0.097, y, 0], size: [60, 8], soft: 0.2, bones: bonesPants, rows: legs(strap(y, 0.098, -0.001, 0.071 + i * 0.006, 0.079 + i * 0.007, 0.085 + i * 0.006, 0.081 + i * 0.007, 0.0085)), paint: flat(BLACK), deep: 0.3 })),
  { ...inTac, id: "tacpants-pouch", size: [34, 50], soft: 0, bones: follows, rows: legs(box(PADS, bonesPants, SIDE, [[-0.046, 0.572], [0.042, 0.572], [0.046, 0.7], [-0.048, 0.7]], 0.024, 0.06)), paint: () => hue(COYOTE), deep: 0.6 },
  { ...inTac, id: "tacpants-flap", size: [34, 24], soft: 0, bones: follows, rows: legs(box(PADS, bonesPants, SIDE, [[-0.05, 0.66], [0, 0.648], [0.046, 0.66], [0.05, 0.712], [-0.052, 0.712]], 0.031, 0.05)), paint: () => hue(0xb59a6b), deep: 0.3 },
];
const SPEED = [sole(0.032, -0.005), sole(0.06, -0.004, -0.002), ARMY[2], ARMY[3], ...ARMY.slice(4)];
const inAssault = { for: "feet:assault", bones: bonesFoot, sides: true };
const assault = [
  { ...inAssault, id: "assault-upper", size: [110, 90], soft: 0.22, rows: shoe(SPEED), paint: ({ p, j }) => sky(hue(j > 5 ? COYOTE2 : j === 3 || j === 4 ? 0x8f7750 : COYOTE), p[1], 0, 0.27), with: ["assault-*"] },
  { ...inAssault, id: "assault-sole", size: [100, 24], soft: 0.08, rows: shoe(under(0.035, 0.007)), paint: ({ j }) => hue(j > 1 ? 0x2b2f30 : 0x1b1e20), deep: 0.3 },
  { ...inAssault, id: "assault-toe", ring: false, away: [0.1, 0.04, 0.1], size: [70, 26], soft: 0.1, rows: shoe(cap([sole(0.034, -0.004), sole(0.052, -0.003, -0.002), sole(0.066, -0.009, -0.002)], 0.004)), paint: () => hue(0x33393a), deep: 0.4 },
  ...[0.09, 0.114, 0.14, 0.168, 0.198, 0.23].map((y, i) => ({ ...inAssault, id: "assault-lace" + i, size: [14, 8], soft: 0, rows: shoe(bar(SPEED, y, 0.019)), paint: () => hue(BLACK), deep: 0.2 })),
  // A pad over his ankle.
  { ...inAssault, id: "assault-ankle", size: [22, 22], soft: 0, rows: shoe(many([spun([0.136, 0.118, -0.004], [1, 0.1, -0.1], [[-0.008, 0], [-0.006, 0.027], [0.006, 0.025], [0.01, 0.014], [0.01, 0]], 8)])), paint: ({ j }) => hue(j > 1 ? 0x4c565a : BLACK), deep: 0.3 },
];

// ====================================================================================================================================
// A badge on both sleeves for whoever wears one of the five sets from head to foot
// ====================================================================================================================================
// For each of them: the sleeve it lies on, how high, how large, its colour and what is on it.
const sleeveOf = { plain: SLEEVE, scout: [sleeve(1.046, [0.012, 0.014, 0.013, 0.018]), sleeve(1.09, [0.014, 0.016, 0.02, 0.014]), sleeve(1.13, [0.009, 0.009, 0.008, 0.011]), sleeve(1.25, 0.011), sleeve(1.36, 0.006)], iron: [sleeve(1.06, 0.018), sleeve(1.116, 0.019), sleeve(1.178, 0.02), sleeve(1.21, 0.013)], army: [sleeve(1.12, 0.01), sleeve(1.2, 0.013), sleeve(1.3, 0.013), sleeve(1.38, 0.012)], biker: [sleeve(1.1, 0.02), sleeve(1.196, 0.018), sleeve(1.258, 0.016)] };
const CREST = [[-0.5, 0.86], [0.5, 0.86], [0.52, 0.06], [0, -0.62], [-0.52, 0.06]], SIGNS = {
  // A paw, a leaf, a lightning, a gear's tooth, a star: a few corners each.
  plain: [[-0.26, 0.5], [0.26, 0.5], [0.26, 0.28], [0, -0.1], [-0.26, 0.28]], scout: [[0, 0.68], [0.26, 0.24], [0.06, -0.3], [-0.06, -0.3], [-0.26, 0.24]], biker: [[0.14, 0.7], [-0.24, 0.16], [0, 0.16], [-0.12, -0.34], [0.26, 0.3]], iron: [[-0.3, 0.62], [0, 0.4], [0.3, 0.62], [0.18, -0.06], [-0.18, -0.06]], army: [[0, 0.74], [0.3, 0.2], [0, -0.34], [-0.3, 0.2], [-0.15, 0.47]],
};
const badges = [["plain", 1.235, 0.052, 0xb9c6c0, 0x5d6663], ["scout", 1.15, 0.046, 0x62d66e, 0x1f3a24], ["biker", 1.155, 0.046, 0x4ea8ff, 0x17304a], ["iron", 1.14, 0.046, 0xbe74ff, 0x2e1c42], ["army", 1.262, 0.056, 0xffba36, 0x3d2c10]].flatMap(([id, y, size, colour, dark]) => {
  const R = sleeveOf[id], lie = (pts, d) => pts.map(([a, b]) => [a * size, y + b * size]), flatOn = (pts, high, slope) => box(R, bonesArm, CORNER, lie(pts), high, slope), base = { for: "set:" + id, sides: true, bones: follows, soft: 0 };
  return [{ ...base, id: "badge-" + id, size: [18, 14], rows: arm(flatOn(CREST, 0.006, 0.02)), paint: ({ j }) => hue(j < 1 ? colour : dark), deep: 0, rim: colour }, { ...base, id: "badge-" + id + "-sign", size: [14, 12], rows: arm(flatOn(SIGNS[id], 0.0095, 0.02)), paint: () => hue(colour), deep: 0, tint: "glow" }];
});

export const PIECES = [...mask, ...platevest, ...greaves, ...ironboots, ...nvhelmet, ...platecarrier, ...tacpants, ...assault, ...badges];
